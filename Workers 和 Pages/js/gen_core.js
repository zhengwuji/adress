/* 共享无 DOM 生成核心（UMD + CommonJS/ESM 双兼容）
 * 浏览器 <script>：window.GEN_CORE
 * Node / Cloudflare Pages Functions：import GEN from "./js/gen_core.js"
 * 供 js/app.js 与 Workers 和 Pages/functions/api/generate.js 共同复用，彻底消除双端生成逻辑漂移。
 */
(function (global) {
  "use strict";

  const UNIT_TYPES = ["Apt 4B", "Apt 12A", "Apt 3", "Apt 207", "Suite 100", "Ste 210", "Unit 5", "Unit 18", "#2", "#8C"];
  const GST_COUNTRIES = ["IN", "AU", "NZ", "CA"];

  /* 场景化预设：点击后由前端联动国家 / 州 / 免税州 / 账单模板 / 字段锁 / 邮箱别名 */
  const PRESETS = [
    {
      id: "us-taxfree",
      labelZh: "美国免税州海淘/注册",
      labelEn: "US tax-free shopping / signup",
      country: "US", state: "", city: "", taxFree: true, free: true,
      billingTpl: "google", emailAlias: "us01", locks: ["fullName"],
      descZh: "AK/DE/MT/NH/OR 五免税州随机，账单用 Google 模板",
      descEn: "Random among 5 no-sales-tax states, Google billing template"
    },
    {
      id: "jp-store",
      labelZh: "日区订阅/App Store",
      labelEn: "Japan subscription / App Store",
      country: "JP", state: "", city: "", taxFree: false, free: false,
      billingTpl: "apple", emailAlias: "jp", locks: ["email"],
      descZh: "日本真实城市地址 + Apple 账单模板",
      descEn: "Real Japanese city address + Apple billing template"
    },
    {
      id: "eu-vat",
      labelZh: "欧盟 VAT 账单",
      labelEn: "EU VAT billing",
      country: "DE", state: "", city: "", taxFree: false, free: false,
      billingTpl: "stripe", emailAlias: "eu", locks: ["fullName", "street"],
      descZh: "德国地址与 VAT 账单模板，锁定姓名与街道",
      descEn: "German address with EU billing layout, locks name and street"
    },
    {
      id: "uk-billing",
      labelZh: "英国 SaaS 账单",
      labelEn: "UK SaaS billing",
      country: "GB", state: "", city: "", taxFree: false, free: false,
      billingTpl: "stripe", emailAlias: "uk", locks: ["card"],
      descZh: "英国地址 + Stripe 账单模板，锁定测试卡",
      descEn: "UK address + Stripe billing template, locks test card"
    },
    {
      id: "cn-main",
      labelZh: "中国大陆测试",
      labelEn: "Mainland China testing",
      country: "CN", state: "", city: "", taxFree: false, free: false,
      billingTpl: "google", emailAlias: "cn", locks: [],
      descZh: "中国大陆真实省市区与门牌号",
      descEn: "Mainland Chinese province/city address and door number"
    },
    {
      id: "ca-shop",
      labelZh: "加拿大电商",
      labelEn: "Canada e-commerce",
      country: "CA", state: "", city: "", taxFree: false, free: false,
      billingTpl: "amazon", emailAlias: "ca", locks: ["city"],
      descZh: "加拿大地址与 Amazon 账单模板",
      descEn: "Canadian address with Amazon billing template"
    }
  ];

  function buildRng(CC, seedStr) {
    const rng = CC.mulberry32(CC.hashSeed(seedStr));
    const h = {
      rng,
      ri: (a, b) => Math.floor(rng() * (b - a + 1)) + a,
      coin: (p) => rng() < (p === undefined ? 0.5 : p),
      rand: (arr) => arr[Math.floor(rng() * arr.length)],
      digits: (n) => { let s = ""; for (let i = 0; i < n; i++) s += Math.floor(rng() * 10); return s; },
      dg: (n) => h.digits(n),
      D: (n) => h.digits(n)
    };
    return h;
  }

  function makeShortSeed(rng) {
    const r = typeof rng === "function" ? rng : Math.random;
    const chars = "abcdefghjkmnpqrstuvwxyz23456789";
    let s = "";
    for (let i = 0; i < 6; i++) s += chars[Math.floor(r() * chars.length)];
    return s;
  }

  function ascii(s) {
    return (s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Za-z]/g, "").toLowerCase();
  }

  function sanitizeAlias(alias) {
    return String(alias === undefined || alias === null ? "" : alias)
      .trim().replace(/^\+/, "").replace(/[^a-zA-Z0-9._-]/g, "").slice(0, 64);
  }

  /* 邮箱：支持自定义域名；Gmail / Googlemail 自动追加 +alias 子地址标签 */
  function makeEmail(loc, first, last, domain, alias, rng, opts) {
    const r = typeof rng === "function" ? rng : Math.random;
    const ri = (a, b) => Math.floor(r() * (b - a + 1)) + a;
    const d = String(domain || "example.com").trim().replace(/^@+/, "").toLowerCase() || "example.com";
    const lastAscii = loc && loc.asciiLast ? (loc.asciiLast[last] || ascii(last) || "user") : ascii(last) || "user";
    let local;
    if (loc && loc.asciiLast) {
      local = `${lastAscii}${ri(100, 9999)}`;
    } else {
      const f = ascii(first), l = ascii(last);
      if (!f && !l) {
        local = `user${ri(1000, 9999)}`;
      } else {
        const pat = ri(0, 3);
        if (pat === 0) local = `${f}.${l}${ri(100, 9999)}`;
        else if (pat === 1) local = `${f}${l}${ri(10, 999)}`;
        else if (pat === 2) local = `${f[0] || "u"}.${l}${ri(10, 999)}`;
        else local = `${f}_${l}${ri(10, 99)}`;
      }
    }
    const tag = sanitizeAlias(alias);
    const plusCapable = /^(gmail|googlemail)\.com$/i.test(d);
    if (tag && (plusCapable || (opts && opts.aliasAllDomains))) local += "+" + tag;
    return `${local}@${d}`;
  }

  /* 街道拼接：只拼门牌号与单元号，不触碰 DOM/网络；真实街道名（OSM）由调用方传入 base */
  function composeStreet(cc, meta, base, cityName, h, forceNumber, addUnit) {
    if (meta.num === "jp") {
      return `${h.ri(1, 9)}-${h.ri(1, 30)}-${h.ri(1, 20)} ${base || cityName}`;
    }
    const num = h.ri(1, 9999);
    if (!forceNumber && !h.coin(0.75)) return base;
    let out;
    switch (meta.num) {
      case "after": out = `${base} ${num}`; break;
      case "comma": out = `${base}, ${num}`; break;
      case "tr": out = `${base} No:${num}`; break;
      case "id": out = `${base} No.${num}`; break;
      case "cn": out = `${base}${num}号`; break;
      default: out = `${num} ${base}`;
    }
    if (cc === "US" && addUnit && h.coin(0.35)) out += " " + h.rand(UNIT_TYPES);
    return out;
  }

  function composeAddressStrings(cc, meta, street, cityName, stateShort, regionName, zip, fullName, countryDisplay, names) {
    const N = names || {};
    const fam = (N.FAMOUS_ZH && N.FAMOUS_ZH[cityName]) || cityName;
    let fullAddressNative = "", fullAddressEn = "", fullAddressZh = "";
    if (cc === "US") {
      fullAddressNative = `${street}, ${cityName}, ${stateShort} ${zip}, United States`;
      fullAddressEn = fullAddressNative;
      fullAddressZh = `美国 ${N.US_STATES && N.US_STATES[stateShort] ? N.US_STATES[stateShort].name : regionName} ${fam}市 ${street}，邮编 ${zip}`;
    } else if (cc === "CN") {
      fullAddressNative = `${regionName}${cityName}${street}`;
      const stripped = street.replace(/\d+号$/, "");
      const enMap = N.CN_STREETS_EN || {};
      const streetEn = enMap[stripped]
        ? `${street.match(/\d+号$/) ? "No. " + street.match(/\d+号$/)[0].replace("号", "") + " " : ""}${enMap[stripped]}`
        : street;
      const provEn = (N.CN_PROVINCES_EN && N.CN_PROVINCES_EN[regionName]) || regionName;
      fullAddressEn = `${streetEn}, ${cityName}, ${provEn} ${zip}, China`;
      fullAddressZh = `${regionName} ${cityName} ${street}，邮政编码 ${zip}`;
    } else if (cc === "JP") {
      fullAddressNative = `〒${zip} ${regionName} ${street}, Japan`;
      fullAddressEn = `${street}, ${regionName} ${zip}, Japan`;
      fullAddressZh = `日本 ${regionName} ${street}，邮编 ${zip}`;
    } else {
      fullAddressNative = `${street}, ${zip} ${cityName}, ${meta.name}`;
      fullAddressEn = `${street}, ${cityName}, ${regionName} ${zip}, ${meta.name}`;
      fullAddressZh = `${meta.zh} ${regionName} ${fam} ${street}，邮编 ${zip}`;
    }
    const cnDisplay = countryDisplay || meta.name;
    const addrBlock = cc === "US"
      ? `${fullName}\n${street}\n${cityName}, ${stateShort} ${zip}\nUnited States`
      : `${fullName}\n${street}\n${cityName} ${zip}\n${regionName}\n${cnDisplay}`;
    return { fullAddressNative, fullAddressEn, fullAddressZh, addrBlock };
  }

  function makeGstCode(cc, h) {
    const L = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
    const ltr = () => L[h.ri(0, 25)];
    const d = (n) => h.digits(n);
    if (cc === "IN") return d(2) + ltr() + ltr() + ltr() + ltr() + ltr() + d(4) + ltr() + d(1) + ltr() + d(1);
    if (cc === "AU") return d(2) + " " + d(3) + " " + d(3) + " " + d(3);
    if (cc === "NZ") return d(3) + "-" + d(3) + "-" + d(3);
    return d(9) + "RT" + d(4);
  }

  function zodiacOf(N, m, d, lang) {
    const list = (N && N.ZODIAC_SIGNS) || [];
    for (const z of list) {
      if ((m === z.m1 && d >= z.d1) || (m === z.m2 && d <= z.d2)) {
        return lang === "zh" ? `${z.zh} (${z.en})` : `${z.en} (${z.zh})`;
      }
    }
    return lang === "zh" ? "天蝎座 (Scorpio)" : "Scorpio (天蝎座)";
  }

  /**
   * 共享身份生成核心：无 DOM、无网络、无全局状态；相同 (cc, cdata, deps, opts.seed) 输出完全一致。
   * @param {string} cc 国家代码
   * @param {object} cdata 国家分包数据 { regions: {...} }
   * @param {object} deps { names, CC, ID }
   * @param {object} opts { seed, state, city, free, taxFree, house, unit, zip4, gst, billing, addrBlock,
   *                        emailDomain, emailAlias, lang, streetBase, locked, now, phoneFmt }
   */
  function generateIdentityCore(cc, cdata, deps, opts) {
    opts = opts || {};
    const N = deps.names, CC = deps.CC, ID = deps.ID;
    const meta = N.COUNTRIES[cc];
    if (!meta) throw new Error("unsupported country: " + cc);
    if (!cdata || !cdata.regions) throw new Error("missing country data: " + cc);
    const regions = cdata.regions;
    const lang = opts.lang === "zh" ? "zh" : "en";
    const explicitSeed = opts.seed !== undefined && opts.seed !== null && String(opts.seed).trim() !== "";
    const seedStr = explicitSeed ? String(opts.seed).trim() : makeShortSeed();
    const h = buildRng(CC, seedStr);

    /* 地区 / 城市 */
    const freeCodes = Object.keys(N.US_STATES || {}).filter((c) => N.US_STATES[c].free);
    let rkey = opts.state ? String(opts.state) : null;
    let cityName = opts.city ? String(opts.city) : null;
    if ((opts.free || opts.taxFree) && cc === "US" && freeCodes.length) rkey = h.rand(freeCodes);
    if (rkey && !regions[rkey]) {
      const hit = Object.keys(regions).find((k) => String(regions[k].n || "").toLowerCase() === rkey.toLowerCase());
      rkey = hit || null;
    }
    if (!rkey && cityName) {
      rkey = Object.keys(regions).find((k) => regions[k].cities.some((x) => x.n.toLowerCase() === cityName.toLowerCase())) || null;
    }
    if (!rkey || !regions[rkey]) rkey = h.rand(Object.keys(regions));
    const region = regions[rkey];
    const regionName = region.n || (cc === "US" && N.US_STATES[rkey] ? N.US_STATES[rkey].name : rkey);
    if (cityName && !region.cities.some((x) => x.n.toLowerCase() === cityName.toLowerCase())) cityName = null;
    const city = cityName
      ? region.cities.find((x) => x.n.toLowerCase() === cityName.toLowerCase())
      : h.rand(region.cities);

    /* 姓名 */
    const loc = N.LOCALES[meta.locale];
    const gender = h.coin(0.5) ? "Male" : "Female";
    const first = gender === "Male" ? h.rand(loc.m) : h.rand(loc.f);
    const last = h.rand(loc.l);
    let fullName = loc.order === "lf" ? `${last} ${first}` : `${first} ${last}`;
    const birthYear = h.ri(1965, 2004);
    const birthMonth = h.ri(1, 12);
    const birthDay = h.ri(1, 28);
    const dob = `${birthYear}-${String(birthMonth).padStart(2, "0")}-${String(birthDay).padStart(2, "0")}`;
    const nowYear = (opts.now ? new Date(opts.now) : new Date()).getFullYear();
    const age = nowYear - birthYear;
    const zodiac = zodiacOf(N, birthMonth, birthDay, lang);

    /* 地址 / 邮编 / 街道 */
    const forceNumber = opts.house === undefined ? true : !!opts.house;
    const addUnit = cc === "US" && !!opts.unit;
    const useZip4 = cc === "US" && !!opts.zip4;
    const zipBase = h.rand(city.z);
    let zip = useZip4 ? `${zipBase}-${String(h.ri(0, 9999)).padStart(4, "0")}` : zipBase;

    let base = null;
    if (typeof opts.streetBase === "function") base = opts.streetBase(city.n, regionName, rkey);
    else if (typeof opts.streetBase === "string" && opts.streetBase) base = opts.streetBase;
    if (!base && meta.num !== "jp") base = h.rand(meta.streets && meta.streets.length ? meta.streets : N.US_STREETS);
    let street = composeStreet(cc, meta, base, city.n, h, forceNumber, addUnit);

    let finalCity = city.n;
    let finalStateShort = (rkey !== regionName && /^[A-Za-z]{1,3}$/.test(rkey)) ? rkey : regionName;
    let finalRegionName = regionName;
    let location = { lat: city.c[0], lng: city.c[1] };

    /* 电话 / 邮箱 */
    const area = cc === "US" ? h.rand(N.AREA_CODES.US[rkey] || N.AREA_CODES.US.CA)
      : cc === "CA" ? h.rand(N.AREA_CODES.CA[regionName] || N.AREA_CODES.CA["Ontario"])
        : (meta.areas ? h.rand(meta.areas) : "");
    let localPhone = meta.phone(area, h);

    const rawDomain = String(opts.emailDomain || "").trim().replace(/^@+/, "").replace(/[^a-zA-Z0-9.-]/g, "");
    const domain = rawDomain && rawDomain.includes(".") ? rawDomain : h.rand(meta.email);
    let email = makeEmail(loc, first, last, domain, opts.emailAlias, h.rng);

    /* 卡 / 银行 / 证件 / 地域 */
    const brandKey = h.rand(CC.countryBrands(cc));
    const cardRaw = CC.makeNumber(brandKey, h.rng);
    let cardNumber = CC.groupNumber(cardRaw, brandKey);
    let cardExpiry = CC.makeExpiry(h.rng, opts.now ? new Date(opts.now) : new Date());
    let cardCvv = CC.makeCvv(brandKey, h.rng);
    let cardType = CC.DISPLAY[brandKey] || brandKey;
    const bankInfo = CC.makeBankInfo(cc, h.rng);
    const natId = ID.makeNationalId(cc, h.rng, { region: finalRegionName, dob, gender });
    const geo = ID.getGeoContext(cc, location.lat, location.lng, rkey);

    /* 字段锁（由调用方传入当前记录被锁定的值） */
    const L = opts.locked || {};
    if (L.fullName) fullName = L.fullName;
    if (L.street) street = L.street;
    if (L.city) {
      finalCity = L.city;
      finalStateShort = L.state || finalStateShort;
      finalRegionName = L.stateFull || finalRegionName;
      location = L.location || location;
    }
    if (L.zip) zip = L.zip;
    if (L.phoneLocal) localPhone = L.phoneLocal;
    if (L.email) email = L.email;
    if (L.cardNumber) {
      cardType = L.cardType || cardType;
      cardNumber = L.cardNumber;
      cardExpiry = L.cardExpiry || cardExpiry;
      cardCvv = L.cardCvv || cardCvv;
    }

    const nameParts = fullName.split(/\s+/);
    const firstName = loc.order === "lf" ? nameParts.slice(1).join(" ") : nameParts[0];
    const lastName = loc.order === "lf" ? nameParts[0] : nameParts.slice(1).join(" ");
    const countryEn = meta.name;
    const countryDisplay = lang === "zh" ? meta.zh : meta.name;

    const addrStrings = composeAddressStrings(cc, meta, street, finalCity, finalStateShort, finalRegionName, zip, fullName, countryDisplay, N);
    const phoneVariants = ID.formatPhoneVariants(localPhone, cc);

    const gstOn = opts.gst !== false && GST_COUNTRIES.indexOf(cc) >= 0;
    const billing = {
      template: typeof opts.billing === "string" && opts.billing ? opts.billing : (opts.billing === false ? "" : "google"),
      firstName: firstName || fullName,
      lastName: lastName || fullName,
      fullName,
      street,
      city: finalCity,
      region: finalRegionName,
      zip,
      country: countryDisplay,
      countryEn,
      countryCode: cc,
      gst: gstOn ? makeGstCode(cc, h) : ""
    };

    const phoneFmt = opts.phoneFmt || "local";
    const phone = phoneVariants[phoneFmt] || phoneVariants.local || localPhone;

    return {
      seed: seedStr,
      countryCode: cc,
      country: countryEn,
      countryZh: meta.zh,
      countryDisplay,
      fullName,
      firstName: firstName || fullName,
      lastName: lastName || fullName,
      gender,
      dob,
      age,
      zodiac,
      title: gender === "Male" ? h.rand(loc.tm) : h.rand(loc.tf),
      nationalId: natId.value,
      nationalIdLabelZh: natId.labelZh,
      nationalIdLabelEn: natId.labelEn,
      secondaryId: natId.secondaryValue || "",
      secondaryIdLabel: natId.secondaryLabel || "",
      secondaryIdLabelZh: natId.secondaryLabelZh || natId.secondaryLabel || "",
      secondaryIdLabelEn: natId.secondaryLabelEn || natId.secondaryLabel || "",
      street,
      city: finalCity,
      state: finalStateShort,
      stateFull: finalRegionName,
      zip,
      location,
      regionKey: rkey,
      phone: localPhone,
      phoneVariants,
      email,
      emailDomain: domain,
      emailAlias: sanitizeAlias(opts.emailAlias),
      fullAddress: addrStrings.fullAddressNative,
      variants: {
        native: addrStrings.fullAddressNative,
        en: addrStrings.fullAddressEn,
        zh: addrStrings.fullAddressZh
      },
      addrBlock: (typeof opts.addrBlock === "string" && opts.addrBlock)
        ? opts.addrBlock
        : ((opts.addrBlock === false || opts.addrBlock === 0) ? "" : addrStrings.addrBlock),
      billing,
      gst: billing.gst,
      brandKey,
      cardType,
      cardNumber,
      cardExpiry,
      cardCvv,
      bankAccount: bankInfo.account,
      swift: bankInfo.swift,
      geo
    };
  }

  const GEN_CORE = {
    VERSION: "1.0.0",
    UNIT_TYPES,
    GST_COUNTRIES,
    PRESETS,
    buildRng,
    makeShortSeed,
    ascii,
    sanitizeAlias,
    makeEmail,
    composeStreet,
    composeAddressStrings,
    makeGstCode,
    generateIdentityCore
  };

  global.GEN_CORE = GEN_CORE;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = GEN_CORE;
    module.exports.default = GEN_CORE;
  }
})(typeof window !== "undefined" ? window : globalThis);
