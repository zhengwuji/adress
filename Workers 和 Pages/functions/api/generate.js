// Cloudflare Pages Functions: GET /api/generate
// 参数：country(默认US)、count(1-50，默认1)、seed、state、city、free=1、zip4=1、unit=1
// 零存储依赖：通过 env.ASSETS 读取静态分包 /js/data/cc/{CC}.json 边缘生成
import ADDR_NAMES from "../../js/names.js";
import CC from "../../js/cc_core.js";
import ID from "../../js/id_core.js";

const CORS_HEADERS = {
  "Content-Type": "application/json; charset=utf-8",
  "Access-Control-Allow-Origin": "*",
  "Cache-Control": "no-store"
};

function ascii(s) {
  return (s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Za-z]/g, "").toLowerCase();
}

function generateOne(cc, cdata, params, seedStr) {
  const rng = CC.mulberry32(CC.hashSeed(seedStr));
  // 同步 names.js 共享随机源，确保电话函数可复现
  if (globalThis.__ADDR_RNG) globalThis.__ADDR_RNG.rng = rng;

  const rand = (arr) => arr[Math.floor(rng() * arr.length)];
  const rint = (min, max) => Math.floor(rng() * (max - min + 1)) + min;
  const coin = (p = 0.5) => rng() < p;
  const dg = (n) => { let s = ""; for (let i = 0; i < n; i++) s += rint(0, 9); return s; };
  const H = { ri: rint, dg, rand, coin };

  const meta = ADDR_NAMES.COUNTRIES[cc];
  const regions = cdata.regions || {};
  const freeCodes = Object.keys(ADDR_NAMES.US_STATES).filter((c) => ADDR_NAMES.US_STATES[c].free);

  let rkey = params.state || null;
  let cityName = params.city || null;
  if (params.free && cc === "US") rkey = rand(freeCodes);
  if (rkey && !regions[rkey]) {
    rkey = Object.keys(regions).find((k) => (regions[k].n || "").toLowerCase() === rkey.toLowerCase()) || null;
  }
  if (!rkey && cityName) {
    rkey = Object.keys(regions).find((k) => regions[k].cities.some((x) => x.n.toLowerCase() === cityName.toLowerCase())) || null;
  }
  if (!rkey || !regions[rkey]) rkey = rand(Object.keys(regions));
  const region = regions[rkey];
  const regionName = region.n || (cc === "US" && ADDR_NAMES.US_STATES[rkey] ? ADDR_NAMES.US_STATES[rkey].name : rkey);
  if (cityName && !region.cities.some((x) => x.n.toLowerCase() === cityName.toLowerCase())) cityName = null;
  const city = cityName ? region.cities.find((x) => x.n.toLowerCase() === cityName.toLowerCase()) : rand(region.cities);

  const loc = ADDR_NAMES.LOCALES[meta.locale];
  const gender = coin(0.5) ? "Male" : "Female";
  const first = gender === "Male" ? rand(loc.m) : rand(loc.f);
  const last = rand(loc.l);
  const fullName = loc.order === "lf" ? `${last} ${first}` : `${first} ${last}`;
  const birthYear = rint(1965, 2004);
  const birthMonth = rint(1, 12);
  const birthDay = rint(1, 28);
  const dob = `${birthYear}-${String(birthMonth).padStart(2, "0")}-${String(birthDay).padStart(2, "0")}`;

  const zipBase = rand(city.z);
  const zip = (cc === "US" && params.zip4) ? `${zipBase}-${String(rint(0, 9999)).padStart(4, "0")}` : zipBase;

  const num = rint(1, 9999);
  const baseStreet = rand(meta.streets && meta.streets.length ? meta.streets : ADDR_NAMES.US_STREETS);
  let street;
  if (meta.num === "jp") street = `${rint(1, 9)}-${rint(1, 30)}-${rint(1, 20)} ${city.n}`;
  else if (meta.num === "after") street = `${baseStreet} ${num}`;
  else if (meta.num === "comma") street = `${baseStreet}, ${num}`;
  else if (meta.num === "tr") street = `${baseStreet} No:${num}`;
  else if (meta.num === "id") street = `${baseStreet} No.${num}`;
  else if (meta.num === "cn") street = `${baseStreet}${num}号`;
  else street = `${num} ${baseStreet}`;
  if (cc === "US" && params.unit && coin(0.35)) {
    street += " " + rand(["Apt 4B", "Apt 12A", "Suite 100", "Ste 210", "Unit 5", "#2"]);
  }

  const stateShort = (rkey !== regionName && /^[A-Za-z]{1,3}$/.test(rkey)) ? rkey : regionName;
  const area = cc === "US" ? rand(ADDR_NAMES.AREA_CODES.US[rkey] || ADDR_NAMES.AREA_CODES.US.CA)
    : cc === "CA" ? rand(ADDR_NAMES.AREA_CODES.CA[regionName] || ADDR_NAMES.AREA_CODES.CA["Ontario"])
    : (meta.areas ? rand(meta.areas) : "");
  const localPhone = meta.phone(area, H);
  const phoneVariants = ID.formatPhoneVariants(localPhone, cc);

  const customDomain = (params.emailDomain || "").trim().replace(/^@+/, "").replace(/[^a-zA-Z0-9.-]/g, "");
  const domain = customDomain && customDomain.includes(".") ? customDomain : rand(meta.email);
  const lastAscii = loc.asciiLast ? (loc.asciiLast[last] || ascii(last) || "user") : ascii(last) || "user";
  const fAscii = ascii(first);
  const email = loc.asciiLast ? `${lastAscii}${rint(100, 9999)}@${domain}` : `${fAscii || "u"}.${lastAscii}${rint(10, 999)}@${domain}`;

  const brandKey = rand(CC.countryBrands(cc));
  const cardRaw = CC.makeNumber(brandKey, rng);
  const bankInfo = CC.makeBankInfo(cc, rng);
  const natId = ID.makeNationalId(cc, rng, { region: regionName, dob, gender });
  const geo = ID.getGeoContext(cc, city.c[0], city.c[1], rkey);

  const nameParts = fullName.split(/\s+/);
  const firstName = loc.order === "lf" ? nameParts.slice(1).join(" ") : nameParts[0];
  const lastName = loc.order === "lf" ? nameParts[0] : nameParts.slice(1).join(" ");

  return {
    seed: seedStr,
    countryCode: cc,
    country: meta.name,
    countryZh: meta.zh,
    profile: {
      fullName,
      firstName: firstName || fullName,
      lastName: lastName || fullName,
      gender,
      dob,
      nationalId: { type: natId.labelEn, value: natId.value, secondaryType: natId.secondaryLabel || null, secondaryValue: natId.secondaryValue || null },
      occupation: rand(ADDR_NAMES.OCCUPATIONS),
      company: rand(ADDR_NAMES.COMPANY_A) + " " + rand(ADDR_NAMES.COMPANY_B),
      email,
      phone: phoneVariants
    },
    address: {
      street,
      city: city.n,
      region: regionName,
      regionCode: stateShort,
      postalCode: zip,
      country: meta.name,
      formatted: cc === "US"
        ? `${street}, ${city.n}, ${stateShort} ${zip}, United States`
        : cc === "JP"
          ? `〒${zip} ${regionName} ${street}, Japan`
          : `${street}, ${zip} ${city.n}, ${meta.name}`,
      coordinates: { lat: city.c[0], lng: city.c[1] }
    },
    geo,
    payment: {
      brand: CC.DISPLAY[brandKey] || brandKey,
      number: CC.groupNumber(cardRaw, brandKey),
      expiry: CC.makeExpiry(rng, new Date()),
      cvv: CC.makeCvv(brandKey, rng),
      bankAccount: bankInfo.account,
      swift: bankInfo.swift,
      testDataOnly: true
    }
  };
}

export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  const p = url.searchParams;
  const cc = (p.get("country") || "US").trim().toUpperCase();
  if (!ADDR_NAMES.COUNTRIES[cc]) {
    return Response.json({ ok: false, error: `Unsupported country: ${cc}`, supported: Object.keys(ADDR_NAMES.COUNTRIES) }, { status: 400, headers: CORS_HEADERS });
  }
  const count = Math.min(Math.max(parseInt(p.get("count") || "1", 10) || 1, 1), 50);
  const baseSeed = (p.get("seed") || "").trim();
  const params = {
    state: (p.get("state") || "").trim() || null,
    city: (p.get("city") || "").trim() || null,
    free: p.get("free") === "1",
    zip4: p.get("zip4") === "1",
    unit: p.get("unit") === "1",
    emailDomain: (p.get("emailDomain") || "").trim() || ""
  };

  let cdata;
  try {
    const assetUrl = new URL(`/js/data/cc/${cc}.json`, request.url);
    const res = await env.ASSETS.fetch(assetUrl);
    if (!res.ok) throw new Error("asset " + res.status);
    cdata = await res.json();
  } catch (e) {
    return Response.json({ ok: false, error: "Failed to load country dataset" }, { status: 500, headers: CORS_HEADERS });
  }

  const results = [];
  for (let i = 0; i < count; i++) {
    const seedStr = baseSeed ? (count === 1 ? baseSeed : `${baseSeed}-${i + 1}`) : `${Date.now().toString(36)}-${Math.floor(Math.random() * 1e6).toString(36)}-${i}`;
    results.push(generateOne(cc, cdata, params, seedStr));
  }

  return Response.json({
    ok: true,
    country: cc,
    count: results.length,
    testDataOnly: true,
    data: count === 1 ? results[0] : results
  }, { headers: CORS_HEADERS });
}
