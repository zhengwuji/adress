/* 真实地址一键填表助手 - 扩展共享逻辑（background.js 与 popup.js 共用） */

const DEFAULT_API_BASE = "https://adress-1kx.pages.dev/api/generate";

const US_STATE_MAP = {
  AL: "Alabama", AK: "Alaska", AZ: "Arizona", AR: "Arkansas", CA: "California",
  CO: "Colorado", CT: "Connecticut", DE: "Delaware", DC: "District of Columbia",
  FL: "Florida", GA: "Georgia", HI: "Hawaii", ID: "Idaho", IL: "Illinois",
  IN: "Indiana", IA: "Iowa", KS: "Kansas", KY: "Kentucky", LA: "Louisiana",
  ME: "Maine", MD: "Maryland", MA: "Massachusetts", MI: "Michigan", MN: "Minnesota",
  MS: "Mississippi", MO: "Missouri", MT: "Montana", NE: "Nebraska", NV: "Nevada",
  NH: "New Hampshire", NJ: "New Jersey", NM: "New Mexico", NY: "New York",
  NC: "North Carolina", ND: "North Dakota", OH: "Ohio", OK: "Oklahoma", OR: "Oregon",
  PA: "Pennsylvania", RI: "Rhode Island", SC: "South Carolina", SD: "South Dakota",
  TN: "Tennessee", TX: "Texas", UT: "Utah", VT: "Vermont", VA: "Virginia",
  WA: "Washington", WV: "West Virginia", WI: "Wisconsin", WY: "Wyoming",
  AS: "American Samoa", GU: "Guam", MP: "Northern Mariana Islands",
  PR: "Puerto Rico", UM: "United States Minor Outlying Islands",
  VI: "U.S. Virgin Islands"
};

const US_STATE_ALIASES = {
  "washington dc": "DC",
  "washington d c": "DC",
  "washingtondc": "DC",
  "us virgin islands": "VI",
  "u s virgin islands": "VI",
  "virgin islands": "VI",
  "virgin islands us": "VI",
  "northern mariana islands": "MP",
  "commonwealth of the northern mariana islands": "MP",
  "american samoa": "AS",
  "puerto rico": "PR"
};

const COUNTRY_DEFINITIONS = {
  US: { name: "United States", aliases: ["USA", "U.S.A.", "United States of America", "America", "美国"] },
  CA: { name: "Canada", aliases: ["加拿大"] },
  MX: { name: "Mexico", aliases: ["México", "墨西哥"] },
  BR: { name: "Brazil", aliases: ["Brasil", "巴西"] },
  AR: { name: "Argentina", aliases: ["阿根廷"] },
  CL: { name: "Chile", aliases: ["智利"] },
  CO: { name: "Colombia", aliases: ["哥伦比亚"] },
  PE: { name: "Peru", aliases: ["Perú", "秘鲁"] },
  VE: { name: "Venezuela", aliases: ["委内瑞拉"] },
  GB: { name: "United Kingdom", aliases: ["UK", "U.K.", "Great Britain", "Britain", "England", "英国"] },
  IE: { name: "Ireland", aliases: ["爱尔兰"] },
  FR: { name: "France", aliases: ["法国"] },
  BE: { name: "Belgium", aliases: ["比利时"] },
  NL: { name: "Netherlands", aliases: ["The Netherlands", "Holland", "荷兰"] },
  LU: { name: "Luxembourg", aliases: ["卢森堡"] },
  DE: { name: "Germany", aliases: ["Deutschland", "德国"] },
  AT: { name: "Austria", aliases: ["Österreich", "奥地利"] },
  CH: { name: "Switzerland", aliases: ["Schweiz", "Suisse", "瑞士"] },
  IT: { name: "Italy", aliases: ["Italia", "意大利"] },
  ES: { name: "Spain", aliases: ["España", "西班牙"] },
  PT: { name: "Portugal", aliases: ["葡萄牙"] },
  PL: { name: "Poland", aliases: ["Polska", "波兰"] },
  CZ: { name: "Czechia", aliases: ["Czech Republic", "捷克"] },
  SK: { name: "Slovakia", aliases: ["斯洛伐克"] },
  HU: { name: "Hungary", aliases: ["匈牙利"] },
  RO: { name: "Romania", aliases: ["罗马尼亚"] },
  BG: { name: "Bulgaria", aliases: ["保加利亚"] },
  GR: { name: "Greece", aliases: ["希腊"] },
  HR: { name: "Croatia", aliases: ["克罗地亚"] },
  SI: { name: "Slovenia", aliases: ["斯洛文尼亚"] },
  RS: { name: "Serbia", aliases: ["塞尔维亚"] },
  UA: { name: "Ukraine", aliases: ["乌克兰"] },
  RU: { name: "Russia", aliases: ["Russian Federation", "俄罗斯"] },
  TR: { name: "Türkiye", aliases: ["Turkey", "Turkiye", "土耳其"] },
  CN: { name: "China", aliases: ["People's Republic of China", "PRC", "中国"] },
  HK: { name: "Hong Kong", aliases: ["Hong Kong SAR", "中国香港", "香港"] },
  TW: { name: "Taiwan", aliases: ["中国台湾", "台湾"] },
  MO: { name: "Macao", aliases: ["Macau", "澳门"] },
  JP: { name: "Japan", aliases: ["日本"] },
  KR: { name: "South Korea", aliases: ["Korea", "Republic of Korea", "韩国"] },
  SG: { name: "Singapore", aliases: ["新加坡"] },
  MY: { name: "Malaysia", aliases: ["马来西亚"] },
  ID: { name: "Indonesia", aliases: ["印度尼西亚"] },
  TH: { name: "Thailand", aliases: ["泰国"] },
  PH: { name: "Philippines", aliases: ["菲律宾"] },
  VN: { name: "Vietnam", aliases: ["Viet Nam", "越南"] },
  IN: { name: "India", aliases: ["印度"] },
  PK: { name: "Pakistan", aliases: ["巴基斯坦"] },
  BD: { name: "Bangladesh", aliases: ["孟加拉国"] },
  LK: { name: "Sri Lanka", aliases: ["斯里兰卡"] },
  NP: { name: "Nepal", aliases: ["尼泊尔"] },
  AE: { name: "United Arab Emirates", aliases: ["UAE", "U.A.E.", "阿联酋"] },
  SA: { name: "Saudi Arabia", aliases: ["沙特阿拉伯"] },
  QA: { name: "Qatar", aliases: ["卡塔尔"] },
  KW: { name: "Kuwait", aliases: ["科威特"] },
  BH: { name: "Bahrain", aliases: ["巴林"] },
  OM: { name: "Oman", aliases: ["阿曼"] },
  IL: { name: "Israel", aliases: ["以色列"] },
  JO: { name: "Jordan", aliases: ["约旦"] },
  LB: { name: "Lebanon", aliases: ["黎巴嫩"] },
  EG: { name: "Egypt", aliases: ["埃及"] },
  MA: { name: "Morocco", aliases: ["摩洛哥"] },
  DZ: { name: "Algeria", aliases: ["阿尔及利亚"] },
  TN: { name: "Tunisia", aliases: ["突尼斯"] },
  ZA: { name: "South Africa", aliases: ["南非"] },
  NG: { name: "Nigeria", aliases: ["尼日利亚"] },
  KE: { name: "Kenya", aliases: ["肯尼亚"] },
  GH: { name: "Ghana", aliases: ["加纳"] },
  ET: { name: "Ethiopia", aliases: ["埃塞俄比亚"] },
  AU: { name: "Australia", aliases: ["澳大利亚", "澳洲"] },
  NZ: { name: "New Zealand", aliases: ["新西兰"] },
  FJ: { name: "Fiji", aliases: ["斐济"] }
};

const ISO2_TO_COUNTRY_NAME = {};
const COUNTRY_NAME_TO_ISO2 = {};
const _countryLookup = new Map();

function _normalizePlaceName(value) {
  return String(value == null ? "" : value)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/&/g, " and ")
    .replace(/[.'’]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

function _compactPlaceName(value) {
  return _normalizePlaceName(value).replace(/[^a-z0-9\u4e00-\u9fff]+/g, "");
}

for (const [code, def] of Object.entries(COUNTRY_DEFINITIONS)) {
  ISO2_TO_COUNTRY_NAME[code] = def.name;
  const names = [def.name, ...def.aliases, code];
  for (const name of names) {
    COUNTRY_NAME_TO_ISO2[name] = code;
    COUNTRY_NAME_TO_ISO2[name.toLowerCase()] = code;
    _countryLookup.set(_normalizePlaceName(name), code);
    _countryLookup.set(_compactPlaceName(name), code);
  }
}
for (const [code, name] of Object.entries(US_STATE_MAP)) {
  _countryLookup.set(_normalizePlaceName(name), code);
}

const _stateNameToCode = {};
for (const [code, name] of Object.entries(US_STATE_MAP)) {
  _stateNameToCode[_normalizePlaceName(name)] = code;
  _stateNameToCode[_compactPlaceName(name)] = code;
}
for (const [alias, code] of Object.entries(US_STATE_ALIASES)) {
  _stateNameToCode[_normalizePlaceName(alias)] = code;
  _stateNameToCode[_compactPlaceName(alias)] = code;
}

function _stateCodeOf(value) {
  if (value == null) return null;
  const raw = String(value).trim();
  if (!raw) return null;
  const upper = raw.toUpperCase();
  if (US_STATE_MAP[upper]) return upper;
  const key = _normalizePlaceName(raw);
  if (_stateNameToCode[key]) return _stateNameToCode[key];
  const compact = _compactPlaceName(raw);
  if (_stateNameToCode[compact]) return _stateNameToCode[compact];
  return null;
}

function _countryCodeOf(value) {
  if (value == null) return null;
  const raw = String(value).trim();
  if (!raw) return null;
  const upper = raw.toUpperCase();
  if (ISO2_TO_COUNTRY_NAME[upper]) return upper;
  const key = _normalizePlaceName(raw);
  if (_countryLookup.has(key)) return _countryLookup.get(key);
  const compact = _compactPlaceName(raw);
  if (_countryLookup.has(compact)) return _countryLookup.get(compact);
  return null;
}

function normalizeApiBase(value) {
  const raw = String(value == null ? "" : value).trim();
  if (!raw) return DEFAULT_API_BASE;
  try {
    const url = new URL(raw);
    if (url.protocol !== "http:" && url.protocol !== "https:") return DEFAULT_API_BASE;
    url.hash = "";
    return url.toString();
  } catch (_) {
    return DEFAULT_API_BASE;
  }
}

function buildGenerateUrl(apiBase, country = "US", options = {}) {
  const base = normalizeApiBase(apiBase);
  const cc = String(country || "US").trim() || "US";
  const params = new URLSearchParams();
  if (cc === "US_FREE" || options.free) {
    params.set("country", "US");
    params.set("free", "1");
  } else {
    params.set("country", cc);
  }
  if (options.count) params.set("count", String(options.count));
  if (options.seed) params.set("seed", String(options.seed));
  if (options.zip4) params.set("zip4", "1");
  if (options.unit) params.set("unit", "1");
  return `${base}?${params.toString()}`;
}

function _parseExpiry(expiry) {
  const text = String(expiry == null ? "" : expiry).trim();
  if (!text) return { month: "", year: "" };
  let match = text.match(/^(\d{1,2})\s*[\/\-.]\s*(\d{2,4})$/);
  if (match) {
    const month = match[1].padStart(2, "0");
    const year = match[2].length === 2 ? `20${match[2]}` : match[2];
    return { month, year };
  }
  match = text.match(/^(\d{4})\s*[\/\-.]\s*(\d{1,2})$/);
  if (match) return { month: match[2].padStart(2, "0"), year: match[1] };
  if (/^\d{1,2}$/.test(text)) return { month: text.padStart(2, "0"), year: "" };
  if (/^\d{4}$/.test(text)) return { month: "", year: text };
  return { month: "", year: "" };
}

function _normalizeYear(value) {
  const digits = String(value == null ? "" : value).replace(/\D/g, "");
  if (!digits) return "";
  if (digits.length === 2) return `20${digits}`;
  if (digits.length > 4) return digits.slice(0, 4);
  return digits;
}

function _normalizePhone(phone) {
  if (!phone) return "";
  if (typeof phone === "object") {
    return String(phone.local || phone.e164 || phone.international || phone.national || phone.raw || "");
  }
  return String(phone);
}

function _countryDisplayName(value, code) {
  const raw = String(value == null ? "" : value).trim();
  const iso = String(code || "").trim().toUpperCase() || _countryCodeOf(raw);
  if (raw && !(ISO2_TO_COUNTRY_NAME[raw.toUpperCase()] && raw.toUpperCase() === raw)) {
    if (raw.length > 2 || !iso) return raw;
  }
  if (iso && ISO2_TO_COUNTRY_NAME[iso]) return ISO2_TO_COUNTRY_NAME[iso];
  return raw;
}

function normalizeProfile(raw) {
  if (!raw || typeof raw !== "object") return null;
  if (!raw.profile && !raw.billing && raw.data && typeof raw.data === "object") {
    raw = Array.isArray(raw.data) ? raw.data[0] : raw.data;
    if (!raw || typeof raw !== "object") return null;
  }
  const b = raw.billing || {};
  const p = raw.profile && raw.address ? raw.profile : {};
  const a = raw.profile && raw.address ? raw.address : {};
  const pay = raw.payment || {};

  const firstName = p.firstName || b.firstName || raw.firstName || "";
  const lastName = p.lastName || b.lastName || raw.lastName || "";
  const fullName = p.fullName || b.fullName || raw.fullName ||
    [firstName, lastName].filter(Boolean).join(" ");

  const expirySource = pay.expiry || raw.cardExpiry || "";
  const parsedExpiry = _parseExpiry(expirySource);
  const expMonth = String(pay.expMonth || raw.expMonth || parsedExpiry.month || "").trim().padStart(2, "0");
  let expYear = _normalizeYear(pay.expYear || raw.expYear || parsedExpiry.year);
  if (expYear.length === 2) expYear = `20${expYear}`;

  const rawState = a.region || b.region || raw.stateFull || raw.state || "";
  const stateCode = String(a.regionCode || raw.stateCode || b.stateCode || _stateCodeOf(rawState) || "").toUpperCase();
  const countryCode = String(a.countryCode || b.countryCode || raw.countryCode || _countryCodeOf(a.country || b.countryEn || raw.country) || "").toUpperCase();
  const country = _countryDisplayName(a.country || b.countryEn || raw.country || b.country || "", countryCode);
  const phone = _normalizePhone(p.phone || raw.phone || b.phone);
  const street = a.street || b.street || raw.street || raw.line1 || "";

  return {
    firstName,
    lastName,
    fullName,
    street,
    city: a.city || b.city || raw.city || "",
    state: rawState,
    stateCode,
    zip: a.postalCode || b.zip || raw.zip || raw.postalCode || "",
    country,
    countryCode,
    phone,
    email: p.email || raw.email || b.email || "",
    company: p.company || raw.company || b.company || "",
    cardNumber: String(pay.number || raw.cardNumber || "").replace(/\s+/g, ""),
    cardExpiry: expMonth && expYear ? `${expMonth}/${expYear.slice(-2)}` : String(expirySource || "").trim(),
    expMonth: expMonth === "0" || expMonth === "00" ? "" : expMonth,
    expYear,
    cardCvv: String(pay.cvv || raw.cardCvv || ""),
    gst: raw.gst || b.gst || ""
  };
}

function _optionText(option) {
  return String(option && option.textContent != null ? option.textContent : "");
}

function matchSelectOption(selectEl, value, extraCandidates = []) {
  if (!selectEl) return null;
  let options = [];
  if (selectEl.options && typeof selectEl.options.length === "number") {
    options = Array.from(selectEl.options);
  } else if (typeof selectEl.querySelectorAll === "function") {
    options = Array.from(selectEl.querySelectorAll("option"));
  }
  if (!options.length) return null;

  const extras = Array.isArray(extraCandidates) ? extraCandidates : [extraCandidates];
  const candidates = [value, ...extras]
    .filter((v) => v !== undefined && v !== null && String(v).trim() !== "")
    .map((v) => String(v));
  if (!candidates.length) return null;

  // 1) option.value 精确匹配
  for (const candidate of candidates) {
    for (const option of options) {
      if (String(option.value) === candidate) return option.value;
    }
  }

  // 2) option.value 大小写不敏感匹配
  const lower = (s) => String(s == null ? "" : s).trim().toLowerCase();
  for (const candidate of candidates) {
    const want = lower(candidate);
    for (const option of options) {
      if (lower(option.value) === want) return option.value;
    }
  }

  // 3) textContent 匹配（折叠空白、大小写不敏感）
  const textKey = (s) => String(s == null ? "" : s).replace(/\s+/g, " ").trim().toLowerCase();
  for (const candidate of candidates) {
    const want = textKey(candidate);
    for (const option of options) {
      if (textKey(_optionText(option)) === want) return option.value;
    }
  }

  // 4) 美国州缩写 ↔ 全名互转匹配
  for (const candidate of candidates) {
    const state = _stateCodeOf(candidate);
    if (!state) continue;
    for (const option of options) {
      if (_stateCodeOf(option.value) === state || _stateCodeOf(_optionText(option)) === state) {
        return option.value;
      }
    }
  }

  // 5) 国家名 ↔ ISO2 互转匹配
  for (const candidate of candidates) {
    const country = _countryCodeOf(candidate);
    if (!country) continue;
    for (const option of options) {
      if (_countryCodeOf(option.value) === country || _countryCodeOf(_optionText(option)) === country) {
        return option.value;
      }
    }
  }

  return null;
}

function setNativeValue(el, val) {
  if (!el) return false;
  const value = val == null ? "" : String(val);
  let setter = null;
  try {
    if (el.tagName === "SELECT" && typeof HTMLSelectElement !== "undefined") {
      setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value")?.set;
    } else if (el.tagName === "TEXTAREA" && typeof HTMLTextAreaElement !== "undefined") {
      setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")?.set;
    } else if (typeof HTMLInputElement !== "undefined") {
      setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
    }
  } catch (_) {
    setter = null;
  }
  if (setter) setter.call(el, value);
  else el.value = value;
  return el.value === value;
}

/**
 * 在页面上下文执行的自包含填表函数（chrome.scripting.executeScript 只序列化函数体，
 * 因此 DOM 递归、select 匹配与国家/州映射都在函数内部实现）。
 */
function injectAutoFill(d) {
  if (!d || typeof d !== "object") return 0;

  const US_TO_FULL = {
    AL: "Alabama", AK: "Alaska", AZ: "Arizona", AR: "Arkansas", CA: "California",
    CO: "Colorado", CT: "Connecticut", DE: "Delaware", DC: "District of Columbia",
    FL: "Florida", GA: "Georgia", HI: "Hawaii", ID: "Idaho", IL: "Illinois",
    IN: "Indiana", IA: "Iowa", KS: "Kansas", KY: "Kentucky", LA: "Louisiana",
    ME: "Maine", MD: "Maryland", MA: "Massachusetts", MI: "Michigan", MN: "Minnesota",
    MS: "Mississippi", MO: "Missouri", MT: "Montana", NE: "Nebraska", NV: "Nevada",
    NH: "New Hampshire", NJ: "New Jersey", NM: "New Mexico", NY: "New York",
    NC: "North Carolina", ND: "North Dakota", OH: "Ohio", OK: "Oklahoma", OR: "Oregon",
    PA: "Pennsylvania", RI: "Rhode Island", SC: "South Carolina", SD: "South Dakota",
    TN: "Tennessee", TX: "Texas", UT: "Utah", VT: "Vermont", VA: "Virginia",
    WA: "Washington", WV: "West Virginia", WI: "Wisconsin", WY: "Wyoming",
    AS: "American Samoa", GU: "Guam", MP: "Northern Mariana Islands",
    PR: "Puerto Rico", UM: "United States Minor Outlying Islands",
    VI: "U.S. Virgin Islands"
  };

  const COUNTRY_ALIASES = {
    US: ["United States", "United States of America", "USA", "America", "美国"],
    CA: ["Canada", "加拿大"], MX: ["Mexico", "墨西哥"], BR: ["Brazil", "巴西"],
    AR: ["Argentina", "阿根廷"], CL: ["Chile", "智利"], CO: ["Colombia", "哥伦比亚"],
    PE: ["Peru", "秘鲁"], VE: ["Venezuela", "委内瑞拉"],
    GB: ["United Kingdom", "UK", "Great Britain", "England", "英国"],
    IE: ["Ireland", "爱尔兰"], FR: ["France", "法国"], BE: ["Belgium", "比利时"],
    NL: ["Netherlands", "Holland", "荷兰"], LU: ["Luxembourg", "卢森堡"],
    DE: ["Germany", "德国"], AT: ["Austria", "奥地利"], CH: ["Switzerland", "瑞士"],
    IT: ["Italy", "意大利"], ES: ["Spain", "西班牙"], PT: ["Portugal", "葡萄牙"],
    PL: ["Poland", "波兰"], CZ: ["Czechia", "Czech Republic", "捷克"],
    SK: ["Slovakia", "斯洛伐克"], HU: ["Hungary", "匈牙利"], RO: ["Romania", "罗马尼亚"],
    BG: ["Bulgaria", "保加利亚"], GR: ["Greece", "希腊"], HR: ["Croatia", "克罗地亚"],
    SI: ["Slovenia", "斯洛文尼亚"], RS: ["Serbia", "塞尔维亚"], UA: ["Ukraine", "乌克兰"],
    RU: ["Russia", "Russian Federation", "俄罗斯"], TR: ["Türkiye", "Turkey", "土耳其"],
    CN: ["China", "PRC", "中国"], HK: ["Hong Kong", "中国香港"],
    TW: ["Taiwan", "中国台湾"], MO: ["Macao", "Macau", "澳门"],
    JP: ["Japan", "日本"], KR: ["South Korea", "Korea", "韩国"],
    SG: ["Singapore", "新加坡"], MY: ["Malaysia", "马来西亚"],
    ID: ["Indonesia", "印度尼西亚"], TH: ["Thailand", "泰国"],
    PH: ["Philippines", "菲律宾"], VN: ["Vietnam", "Viet Nam", "越南"],
    IN: ["India", "印度"], PK: ["Pakistan", "巴基斯坦"],
    BD: ["Bangladesh", "孟加拉国"], LK: ["Sri Lanka", "斯里兰卡"],
    NP: ["Nepal", "尼泊尔"], AE: ["United Arab Emirates", "UAE", "阿联酋"],
    SA: ["Saudi Arabia", "沙特阿拉伯"], QA: ["Qatar", "卡塔尔"],
    KW: ["Kuwait", "科威特"], BH: ["Bahrain", "巴林"], OM: ["Oman", "阿曼"],
    IL: ["Israel", "以色列"], JO: ["Jordan", "约旦"], LB: ["Lebanon", "黎巴嫩"],
    EG: ["Egypt", "埃及"], MA: ["Morocco", "摩洛哥"], DZ: ["Algeria", "阿尔及利亚"],
    TN: ["Tunisia", "突尼斯"], ZA: ["South Africa", "南非"], NG: ["Nigeria", "尼日利亚"],
    KE: ["Kenya", "肯尼亚"], GH: ["Ghana", "加纳"], ET: ["Ethiopia", "埃塞俄比亚"],
    AU: ["Australia", "澳大利亚"], NZ: ["New Zealand", "新西兰"], FJ: ["Fiji", "斐济"]
  };

  const norm = (v) => String(v == null ? "" : v)
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/&/g, " and ").replace(/[.'’]/g, "")
    .replace(/\s+/g, " ").trim().toLowerCase();
  const compact = (v) => norm(v).replace(/[^a-z0-9\u4e00-\u9fff]+/g, "");

  const stateLookup = new Map();
  for (const [code, name] of Object.entries(US_TO_FULL)) {
    stateLookup.set(norm(code), code);
    stateLookup.set(norm(name), code);
    stateLookup.set(compact(name), code);
  }
  for (const [alias, code] of Object.entries({
    "washington dc": "DC", "washington d c": "DC", "us virgin islands": "VI",
    "u s virgin islands": "VI", "virgin islands": "VI", "northern mariana islands": "MP"
  })) {
    stateLookup.set(norm(alias), code);
    stateLookup.set(compact(alias), code);
  }
  const countryLookup = new Map();
  for (const [code, names] of Object.entries(COUNTRY_ALIASES)) {
    for (const name of [code, ...names]) {
      countryLookup.set(norm(name), code);
      countryLookup.set(compact(name), code);
    }
  }
  const stateCodeOf = (v) => {
    if (v == null || String(v).trim() === "") return null;
    const up = String(v).trim().toUpperCase();
    if (US_TO_FULL[up]) return up;
    return stateLookup.get(norm(v)) || stateLookup.get(compact(v)) || null;
  };
  const countryCodeOf = (v) => {
    if (v == null || String(v).trim() === "") return null;
    const up = String(v).trim().toUpperCase();
    if (COUNTRY_ALIASES[up]) return up;
    return countryLookup.get(norm(v)) || countryLookup.get(compact(v)) || null;
  };

  const lower = (v) => String(v == null ? "" : v).trim().toLowerCase();
  const textKey = (v) => String(v == null ? "" : v).replace(/\s+/g, " ").trim().toLowerCase();

  function pickOption(selectEl, value, extraCandidates) {
    const options = selectEl.options ? Array.from(selectEl.options) : [];
    if (!options.length) return null;
    const candidates = [value, ...(Array.isArray(extraCandidates) ? extraCandidates : [extraCandidates])]
      .filter((v) => v !== undefined && v !== null && String(v).trim() !== "")
      .map((v) => String(v));
    if (!candidates.length) return null;
    for (const candidate of candidates) {
      for (const option of options) if (String(option.value) === candidate) return option.value;
    }
    for (const candidate of candidates) {
      const want = lower(candidate);
      for (const option of options) if (lower(option.value) === want) return option.value;
    }
    for (const candidate of candidates) {
      const want = textKey(candidate);
      for (const option of options) if (textKey(option.textContent) === want) return option.value;
    }
    for (const candidate of candidates) {
      const code = stateCodeOf(candidate);
      if (!code) continue;
      for (const option of options) {
        if (stateCodeOf(option.value) === code || stateCodeOf(option.textContent) === code) return option.value;
      }
    }
    for (const candidate of candidates) {
      const code = countryCodeOf(candidate);
      if (!code) continue;
      for (const option of options) {
        if (countryCodeOf(option.value) === code || countryCodeOf(option.textContent) === code) return option.value;
      }
    }
    return null;
  }

  function setValue(el, value) {
    const text = value == null ? "" : String(value);
    try {
      let setter = null;
      if (el.tagName === "SELECT") setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value")?.set;
      else if (el.tagName === "TEXTAREA") setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")?.set;
      else setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
      if (setter) setter.call(el, text);
      else el.value = text;
    } catch (_) {
      el.value = text;
    }
    try {
      if (el._valueTracker && typeof el._valueTracker.setValue === "function") el._valueTracker.setValue("");
    } catch (_) { /* ignore */ }
    try {
      el.dispatchEvent(new Event("input", { bubbles: true, composed: true }));
      el.dispatchEvent(new Event("change", { bubbles: true, composed: true }));
    } catch (_) { /* ignore */ }
  }

  // 递归收集 document 以及所有开放的 Shadow DOM 内的表单控件
  const elements = [];
  const seenElements = new Set();
  const seenRoots = new Set();
  function collect(root) {
    if (!root || seenRoots.has(root)) return;
    seenRoots.add(root);
    try {
      root.querySelectorAll("input, textarea, select").forEach((el) => {
        if (!seenElements.has(el)) {
          seenElements.add(el);
          elements.push(el);
        }
      });
    } catch (_) { /* ignore */ }
    try {
      root.querySelectorAll("*").forEach((node) => {
        if (node.shadowRoot) collect(node.shadowRoot);
      });
    } catch (_) { /* ignore */ }
  }
  collect(typeof document !== "undefined" ? document : null);

  const firstName = d.firstName || "";
  const lastName = d.lastName || "";
  const fullName = d.fullName || [firstName, lastName].filter(Boolean).join(" ");
  const street = String(d.street || "").trim();
  const unitMatch = street.match(/^(.*?)(?:,\s*|\s+)((?:Apt|Apartment|Suite|Ste|Unit|#)\s*[A-Za-z0-9-]+)\s*$/i);
  const line1 = unitMatch ? unitMatch[1].trim() : street;
  const line2 = unitMatch ? unitMatch[2].trim() : "";
  const stateCode = String(d.stateCode || stateCodeOf(d.state) || "").toUpperCase();
  const countryCode = String(d.countryCode || countryCodeOf(d.country) || "").toUpperCase();

  const phone = typeof d.phone === "object" && d.phone
    ? (d.phone.local || d.phone.e164 || d.phone.international || d.phone.raw || "")
    : (d.phone || "");
  const email = d.email || "";
  const company = d.company || "";
  const cardNumber = String(d.cardNumber || "").replace(/\s+/g, "");
  const cardCvv = String(d.cardCvv || "");

  let expMonth = String(d.expMonth || "").trim();
  let expYear = String(d.expYear || "").trim();
  const expiryText = String(d.cardExpiry || "").trim();
  if (!expMonth || !expYear) {
    let m = expiryText.match(/^(\d{1,2})\s*[\/\-.]\s*(\d{2,4})$/);
    if (m) {
      if (!expMonth) expMonth = m[1].padStart(2, "0");
      if (!expYear) expYear = m[2].length === 2 ? `20${m[2]}` : m[2];
    } else {
      m = expiryText.match(/^(\d{4})\s*[\/\-.]\s*(\d{1,2})$/);
      if (m) {
        if (!expYear) expYear = m[1];
        if (!expMonth) expMonth = m[2].padStart(2, "0");
      }
    }
  }
  expMonth = expMonth.replace(/\D/g, "").padStart(2, "0").slice(-2);
  if (expMonth === "00") expMonth = "";
  expYear = expYear.replace(/\D/g, "");
  if (expYear.length === 2) expYear = `20${expYear}`;
  const year2 = expYear ? expYear.slice(-2) : "";
  const monthNames = ["January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"];

  const rules = [
    { val: firstName, rx: /(?:^|[\s_-])(?:first|given)[\s_-]*name\b|\bfname\b|firstname/i },
    { val: lastName, rx: /(?:^|[\s_-])(?:last|family|sur)[\s_-]*name\b|\blname\b|lastname|familyname/i },
    { val: company, rx: /\bcompany\b|organization|\borg\b|business[\s_-]*name|companyname/i },
    { val: email, rx: /e-?mail|emailaddress|email[\s_-]*address/i },
    { val: phone, rx: /\bphone\b|telephone|mobile|\btel\b|cellphone|phonenumber/i },
    { val: line2, rx: /address[\s_-]*line[\s_-]*2|addressline2|addr2|\bline2\b|apt|apartment|suite|unit|building/i },
    { val: line1 || street, rx: /street|address[\s_-]*line[\s_-]*1|addressline1|address1\b|addr1\b|billing[\s_-]*address|\bline1\b|street[\s_-]*address/i },
    { val: d.city || "", rx: /\bcity\b|locality|\btown\b|address[\s_-]*level[\s_-]*2|addresslevel2|suburb/i },
    { kind: "country", val: d.country || "", rx: /\bcountry\b|countryname|country[\s_-]*region/i },
    { kind: "state", val: d.state || "", rx: /\bstate\b|province|prefecture|address[\s_-]*level[\s_-]*1|addresslevel1|\bregion\b/i },
    { val: d.zip || "", rx: /\bzip\b|zipcode|postal|postcode|post[\s_-]*code|pincode|eircode|\bcep\b/i },
    { val: fullName, rx: /full[\s_-]*name|fullname|\bcc-name\b|cardholder|card[\s_-]*holder|recipient|(?:^|\s)name(?:\s|$)/i },
    { val: cardNumber, rx: /card[\s_-]*num|cardnumber|cc-number|credit[\s_-]*card|creditcard|\bpan\b/i },
    { kind: "expMonth", val: expMonth, rx: /cc-exp-month|exp(?:iry|iration)?[\s_-]*month|expmonth|exp[\s_-]*mm(?!\s*\/)|card[\s_-]*month/i },
    { kind: "expYear", val: expYear, rx: /cc-exp-year|exp(?:iry|iration)?[\s_-]*year|expyear|exp[\s_-]*yy|card[\s_-]*year/i },
    { val: expiryText || (expMonth && year2 ? `${expMonth}/${year2}` : ""), rx: /\bcc-exp\b|exp(?:iry|iration|ires)?\b|valid[\s_-]*(?:thru|through|until)|mm[\s_-]*[\/-][\s_-]*yy/i, kind: "expiry" },
    { val: cardCvv, rx: /\bcvv\b|\bcvc\b|\bcsc\b|security[\s_-]*code|card[\s_-]*code/i }
  ];

  function fieldKey(el) {
    const parts = [
      el.name, el.id, el.getAttribute("autocomplete"), el.getAttribute("placeholder"),
      el.getAttribute("aria-label"), el.getAttribute("data-field"), el.getAttribute("data-testid")
    ].filter(Boolean).map(String);
    return parts.join(" ")
      .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
      .replace(/[_]+/g, " ")
      .toLowerCase();
  }

  function expiryFor(el) {
    const hint = [el.getAttribute("placeholder"), el.getAttribute("aria-label"), el.name, el.id]
      .filter(Boolean).join(" ");
    if (/\bmm\s+\/\s+yy\b|\bmm\s+\/\s+yyyy\b|\d{1,2}\s+\/\s+\d{1,2}/i.test(hint)) {
      return `${expMonth} / ${expYear.length === 4 && /yyyy/i.test(hint) ? expYear : year2}`;
    }
    if (/yyyy/i.test(hint) && expYear.length === 4) return `${expMonth}/${expYear}`;
    return expMonth && year2 ? `${expMonth}/${year2}` : expiryText;
  }

  function yearFor(el) {
    const hint = [el.getAttribute("placeholder"), el.getAttribute("aria-label"), el.name, el.id]
      .filter(Boolean).join(" ");
    if (/yyyy/i.test(hint)) return expYear;
    if (/\byy\b|\(yy\)|exp[\s_-]*yy|card[\s_-]*year/i.test(hint)) return year2;
    if (Number(el.maxLength) === 2) return year2;
    return expYear;
  }

  let filled = 0;
  for (const el of elements) {
    if (!el || el.disabled || el.readOnly) continue;
    const tag = String(el.tagName || "").toUpperCase();
    if (tag !== "INPUT" && tag !== "TEXTAREA" && tag !== "SELECT") continue;
    const type = String(el.type || "").toLowerCase();
    if (tag === "INPUT" && ["hidden", "submit", "button", "reset", "file", "image", "checkbox", "radio"].includes(type)) continue;

    const key = fieldKey(el);
    if (!key.trim()) continue;

    for (const rule of rules) {
      if (!rule.rx.test(key)) continue;
      let value = rule.val;
      if (rule.kind === "expiry" && tag === "INPUT") value = expiryFor(el);
      if (/cc-exp-year|exp(?:iry|iration)?[\s_-]*year|expyear/.test(key) && tag === "INPUT") value = yearFor(el);
      if (value === undefined || value === null || String(value).trim() === "") break;

      if (tag === "SELECT") {
        let extras = [];
        if (rule.kind === "state") extras = [d.state, stateCode];
        else if (rule.kind === "country") extras = [d.country, countryCode];
        else if (rule.kind === "expMonth" && expMonth) {
          const monthNumber = Number(expMonth);
          extras = [expMonth, String(monthNumber), monthNames[monthNumber - 1] || ""];
        } else if (rule.kind === "expYear" && expYear) extras = [expYear, year2];
        const picked = pickOption(el, value, extras);
        if (picked === null) break;
        setValue(el, picked);
        filled++;
        break;
      }

      setValue(el, value);
      filled++;
      break;
    }
  }
  return filled;
}

function _historySignature(profile) {
  if (!profile) return "";
  return [profile.countryCode, profile.fullName, profile.street, profile.cardNumber]
    .join("|").toLowerCase();
}

function createHistoryEntry(profile, country) {
  return {
    id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
    savedAt: new Date().toISOString(),
    country: country || "US",
    profile
  };
}

function appendHistory(history, profile, country, limit = 10) {
  const old = Array.isArray(history) ? history.filter((item) => item && item.profile) : [];
  const signature = _historySignature(profile);
  const deduped = signature
    ? old.filter((item) => _historySignature(item.profile) !== signature)
    : old;
  return [createHistoryEntry(profile, country), ...deduped].slice(0, limit);
}

// 供非扩展环境（如 Node 测试）显式引用
if (typeof globalThis !== "undefined") {
  globalThis.AddressAutoFillShared = {
    DEFAULT_API_BASE,
    US_STATE_MAP,
    ISO2_TO_COUNTRY_NAME,
    COUNTRY_NAME_TO_ISO2,
    normalizeProfile,
    matchSelectOption,
    setNativeValue,
    injectAutoFill,
    normalizeApiBase,
    buildGenerateUrl,
    createHistoryEntry,
    appendHistory
  };
}
