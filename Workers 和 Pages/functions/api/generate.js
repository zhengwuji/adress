// Cloudflare Pages Functions: GET /api/generate
// 参数：country(默认US)、count(1-50，默认1)、seed、state、city、free=1、taxFree=1、house=1、zip4=1、unit=1、
//       emailDomain、emailAlias、gst=0/1、billing、lang=en/zh
// 零存储依赖：通过 env.ASSETS 读取静态分包 /js/data/cc/{CC}.json 边缘生成
// 生成核心与前端完全复用 js/gen_core.js，避免双端逻辑漂移
import ADDR_NAMES from "../../js/names.js";
import CC from "../../js/cc_core.js";
import ID from "../../js/id_core.js";
import GEN from "../../js/gen_core.js";

const CORS_HEADERS = {
  "Content-Type": "application/json; charset=utf-8",
  "Access-Control-Allow-Origin": "*",
  "Cache-Control": "no-store"
};

function generateOne(cc, cdata, params, seedStr) {
  const core = GEN.generateIdentityCore(cc, cdata, { names: ADDR_NAMES, CC, ID }, {
    seed: seedStr,
    state: params.state || "",
    city: params.city || "",
    free: !!params.free,
    taxFree: !!params.free,
    house: params.house !== false,
    unit: !!params.unit,
    zip4: !!params.zip4,
    emailDomain: params.emailDomain || "",
    emailAlias: params.emailAlias || "",
    gst: params.gst,
    billing: params.billing,
    lang: params.lang === "zh" ? "zh" : "en",
    now: params.now || undefined
  });

  // 前端展示型字段使用独立子种子派生，与 js/app.js 保持同一规则
  const rng = CC.mulberry32(CC.hashSeed(seedStr + "|profile"));
  const rand = (arr) => arr[Math.floor(rng() * arr.length)];

  return {
    seed: seedStr,
    countryCode: cc,
    country: core.country,
    countryZh: core.countryZh,
    profile: {
      fullName: core.fullName,
      firstName: core.firstName,
      lastName: core.lastName,
      gender: core.gender,
      dob: core.dob,
      age: core.age,
      zodiac: core.zodiac,
      nationalId: {
        type: core.nationalIdLabelEn,
        value: core.nationalId,
        secondaryType: core.secondaryIdLabel || null,
        secondaryValue: core.secondaryId || null
      },
      occupation: rand(ADDR_NAMES.OCCUPATIONS),
      company: rand(ADDR_NAMES.COMPANY_A) + " " + rand(ADDR_NAMES.COMPANY_B),
      email: core.email,
      emailDomain: core.emailDomain,
      emailAlias: core.emailAlias,
      phone: core.phoneVariants
    },
    address: {
      street: core.street,
      city: core.city,
      region: core.stateFull,
      regionCode: core.state,
      postalCode: core.zip,
      country: core.country,
      formatted: core.variants.en,
      formattedNative: core.variants.native,
      formattedZh: core.variants.zh,
      addrBlock: core.addrBlock,
      coordinates: { lat: core.location.lat, lng: core.location.lng }
    },
    geo: core.geo,
    card: {
      brand: core.cardType,
      number: core.cardNumber,
      expiry: core.cardExpiry,
      cvv: core.cardCvv
    },
    billing: core.billing,
    payment: {
      brand: core.cardType,
      number: core.cardNumber,
      expiry: core.cardExpiry,
      cvv: core.cardCvv,
      bankAccount: core.bankAccount,
      swift: core.swift,
      testDataOnly: true
    }
  };
}

function parseBool(v, dflt) {
  if (v === null || v === undefined || v === "") return dflt;
  const s = String(v).toLowerCase();
  if (s === "1" || s === "true" || s === "yes" || s === "on") return true;
  if (s === "0" || s === "false" || s === "no" || s === "off") return false;
  return dflt;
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
  const gstRaw = p.get("gst");
  const params = {
    state: (p.get("state") || "").trim() || null,
    city: (p.get("city") || "").trim() || null,
    free: parseBool(p.get("free"), false) || parseBool(p.get("taxFree"), false),
    house: parseBool(p.get("house"), true),
    zip4: parseBool(p.get("zip4"), false),
    unit: parseBool(p.get("unit"), false),
    gst: gstRaw === null || gstRaw === "" ? undefined : parseBool(gstRaw, true),
    billing: (p.get("billing") || "").trim() || undefined,
    emailDomain: (p.get("emailDomain") || "").trim() || "",
    emailAlias: (p.get("emailAlias") || "").trim() || "",
    lang: (p.get("lang") || "en").trim().toLowerCase() === "zh" ? "zh" : "en",
    now: (p.get("now") || "").trim() || undefined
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
