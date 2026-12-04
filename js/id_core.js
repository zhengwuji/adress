/* 身份证件号 / 地理上下文 / 支付沙箱卡 / 导出格式化纯逻辑模块
 * 浏览器与 Node 共用（不触碰 DOM），所有随机性由调用方注入 rng，保证 seed 可复现。
 * 注意：所有生成的证件号/税号/沙箱卡号均严格遵循公开格式与校验位算法，
 *       不对应任何真实个人或账户，仅供开发表单校验与沙箱测试使用。 */
(function (global) {
  "use strict";

  const ri = (rng, a, b) => Math.floor(rng() * (b - a + 1)) + a;
  const pick = (rng, arr) => arr[Math.floor(rng() * arr.length)];
  const digits = (rng, n) => { let s = ""; for (let i = 0; i < n; i++) s += ri(rng, 0, 9); return s; };

  function luhnCheckDigit(prefix) {
    let sum = 0, dbl = true;
    for (let i = prefix.length - 1; i >= 0; i--) {
      let d = +prefix[i];
      if (dbl) { d *= 2; if (d > 9) d -= 9; }
      sum += d; dbl = !dbl;
    }
    return String((10 - (sum % 10)) % 10);
  }

  /* ================= 1. 各国合规格式测试证件号/税号 ================= */

  /* 美国 SSN：避开 000 / 666 / 900-999，组码 01-99，序列号 0001-9999 */
  function makeUsSsn(rng) {
    let area;
    do { area = ri(rng, 1, 899); } while (area === 666);
    const group = ri(rng, 1, 99);
    const serial = ri(rng, 1, 9999);
    return `${String(area).padStart(3, "0")}-${String(group).padStart(2, "0")}-${String(serial).padStart(4, "0")}`;
  }

  /* 美国 EIN（雇主识别号）：使用 IRS 有效前缀 */
  const EIN_PREFIXES = ["10","12","20","22","26","27","30","32","35","36","37","38","41","42","43","45","46","47","48","52","54","56","58","61","62","64","65","68","71","72","74","75","77","81","82","83","84","85","86","87","88","91","92","93","94","95","98","99"];
  function makeUsEin(rng) {
    return `${pick(rng, EIN_PREFIXES)}-${digits(rng, 7)}`;
  }

  /* 中国 18 位身份证号：ISO 7064:1983 MOD 11-2，联动省/市行政码、生日与性别 */
  const CN_AREA_CODES = {
    "Beijing": "110105", "北京市": "110105",
    "Tianjin": "120101", "天津市": "120101",
    "Hebei": "130102", "河北省": "130102",
    "Shanxi": "140105", "山西省": "140105",
    "Inner Mongolia": "150102", "内蒙古自治区": "150102",
    "Liaoning": "210102", "辽宁省": "210102",
    "Jilin": "220102", "吉林省": "220102",
    "Heilongjiang": "230103", "黑龙江省": "230103",
    "Shanghai": "310101", "上海市": "310101",
    "Jiangsu": "320102", "江苏省": "320102",
    "Zhejiang": "330102", "浙江省": "330102",
    "Anhui": "340102", "安徽省": "340102",
    "Fujian": "350102", "福建省": "350102",
    "Jiangxi": "360102", "江西省": "360102",
    "Shandong": "370102", "山东省": "370102",
    "Henan": "410102", "河南省": "410102",
    "Hubei": "420102", "湖北省": "420102",
    "Hunan": "430102", "湖南省": "430102",
    "Guangdong": "440103", "广东省": "440103",
    "Guangxi": "450102", "广西壮族自治区": "450102",
    "Hainan": "460105", "海南省": "460105",
    "Chongqing": "500103", "重庆市": "500103",
    "Sichuan": "510104", "四川省": "510104",
    "Guizhou": "520102", "贵州省": "520102",
    "Yunnan": "530102", "云南省": "530102",
    "Tibet": "540102", "西藏自治区": "540102",
    "Shaanxi": "610102", "陕西省": "610102",
    "Gansu": "620102", "甘肃省": "620102",
    "Qinghai": "630102", "青海省": "630102",
    "Ningxia": "640104", "宁夏回族自治区": "640104",
    "Xinjiang": "650102", "新疆维吾尔自治区": "650102"
  };
  const CN_ID_WEIGHTS = [7, 9, 10, 5, 8, 4, 2, 1, 6, 3, 7, 9, 10, 5, 8, 4, 2];
  const CN_ID_CODES = ["1", "0", "X", "9", "8", "7", "6", "5", "4", "3", "2"];

  function cnIdCheckDigit(body17) {
    let sum = 0;
    for (let i = 0; i < 17; i++) sum += (+body17[i]) * CN_ID_WEIGHTS[i];
    return CN_ID_CODES[sum % 11];
  }

  function makeCnId(rng, opts) {
    opts = opts || {};
    const area = CN_AREA_CODES[opts.region] || pick(rng, Object.values(CN_AREA_CODES));
    const dobStr = (opts.dob || "1992-06-15").replace(/-/g, "").slice(0, 8);
    const seq2 = digits(rng, 2);
    const isMale = opts.gender !== "Female";
    const sexDigit = isMale ? pick(rng, ["1", "3", "5", "7", "9"]) : pick(rng, ["0", "2", "4", "6", "8"]);
    const body17 = area + dobStr + seq2 + sexDigit;
    return body17 + cnIdCheckDigit(body17);
  }

  /* 英国 NINO：遵守 HMRC 禁用字母和前缀 */
  const NINO_FIRST = "ABCEGHJKLMNOPRSTWXYZ";
  const NINO_SECOND = "ABCEGHJKLMNPRSTWXYZ";
  const NINO_BAD_PREFIX = new Set(["BG", "GB", "NK", "KN", "TN", "NT", "ZZ"]);
  function makeGbNino(rng) {
    let pre;
    do {
      pre = NINO_FIRST[ri(rng, 0, NINO_FIRST.length - 1)] + NINO_SECOND[ri(rng, 0, NINO_SECOND.length - 1)];
    } while (NINO_BAD_PREFIX.has(pre));
    const suffix = pick(rng, ["A", "B", "C", "D"]);
    return `${pre} ${digits(rng, 2)} ${digits(rng, 2)} ${digits(rng, 2)} ${suffix}`;
  }

  /* 加拿大 SIN：9 位 Luhn 校验，首位避开 0 和 8 */
  function makeCaSin(rng) {
    const first = pick(rng, ["1", "2", "3", "4", "5", "6", "7", "9"]);
    const body = first + digits(rng, 7);
    const full = body + luhnCheckDigit(body);
    return `${full.slice(0, 3)}-${full.slice(3, 6)}-${full.slice(6, 9)}`;
  }

  /* 德国 Steuer-ID：11 位，前 10 位含一个出现 2 次的数字，末位 ISO 7064 MOD 11,10 */
  function makeDeSteuerId(rng) {
    const pool = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"];
    // 洗牌选 9 个不同数字，挑 1 个重复两次（共 10 位），确保首位非 0
    for (let i = pool.length - 1; i > 0; i--) {
      const j = ri(rng, 0, i);
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    const chosen = pool.slice(0, 9);
    const dup = chosen[ri(rng, 0, 8)];
    const ten = chosen.concat([dup]);
    for (let i = ten.length - 1; i > 0; i--) {
      const j = ri(rng, 0, i);
      [ten[i], ten[j]] = [ten[j], ten[i]];
    }
    if (ten[0] === "0") {
      const nz = ten.findIndex((x) => x !== "0");
      [ten[0], ten[nz]] = [ten[nz], ten[0]];
    }
    let prod = 10;
    for (let i = 0; i < 10; i++) {
      let sum = (+ten[i] + prod) % 10;
      if (sum === 0) sum = 10;
      prod = (2 * sum) % 11;
    }
    let check = 11 - prod;
    if (check === 10) check = 0;
    const full = ten.join("") + String(check);
    return `${full.slice(0, 2)} ${full.slice(2, 5)} ${full.slice(5, 8)} ${full.slice(8, 11)}`;
  }

  /* 巴西 CPF：11 位，双 MOD 11 校验位，避开全相同数字 */
  function makeBrCpf(rng) {
    let d;
    do {
      d = Array.from({ length: 9 }, () => ri(rng, 0, 9));
    } while (d.every((x) => x === d[0]));
    let s1 = 0;
    for (let i = 0; i < 9; i++) s1 += d[i] * (10 - i);
    const c1 = (s1 * 10) % 11 % 10;
    d.push(c1);
    let s2 = 0;
    for (let i = 0; i < 10; i++) s2 += d[i] * (11 - i);
    const c2 = (s2 * 10) % 11 % 10;
    d.push(c2);
    const s = d.join("");
    return `${s.slice(0, 3)}.${s.slice(3, 6)}.${s.slice(6, 9)}-${s.slice(9, 11)}`;
  }

  /* 日本 My Number（个人番号）：12 位，总务省 MOD 11 算法 */
  function makeJpMyNumber(rng) {
    const body = String(ri(rng, 1, 9)) + digits(rng, 10);
    let sum = 0;
    for (let n = 1; n <= 11; n++) {
      const p = +body[11 - n];
      const q = n <= 6 ? n + 1 : n - 5;
      sum += p * q;
    }
    const rem = sum % 11;
    const check = rem <= 1 ? 0 : 11 - rem;
    const s = body + String(check);
    return `${s.slice(0, 4)}-${s.slice(4, 8)}-${s.slice(8, 12)}`;
  }

  /* 法国 NIR (INSEE)：13 位 + 2 位 MOD 97 补数 */
  function makeFrNir(rng, opts) {
    opts = opts || {};
    const sex = opts.gender === "Female" ? "2" : "1";
    const dob = (opts.dob || "1992-06-15").split("-");
    const yy = (dob[0] || "1992").slice(-2);
    const mm = (dob[1] || "06").padStart(2, "0");
    const dept = String(ri(rng, 1, 95)).padStart(2, "0");
    const comm = String(ri(rng, 1, 990)).padStart(3, "0");
    const ord = String(ri(rng, 1, 999)).padStart(3, "0");
    const num13 = sex + yy + mm + dept + comm + ord;
    const key = String(97 - (Number(num13) % 97)).padStart(2, "0");
    return `${sex} ${yy} ${mm} ${dept} ${comm} ${ord} ${key}`;
  }

  /* 澳洲 TFN：9 位权重 MOD 11 校验 */
  const AU_TFN_W = [1, 4, 3, 7, 5, 8, 6, 9, 10];
  function makeAuTfn(rng) {
    for (let tries = 0; tries < 200; tries++) {
      const d = [ri(rng, 1, 9)];
      for (let i = 1; i < 8; i++) d.push(ri(rng, 0, 9));
      let sum = 0;
      for (let i = 0; i < 8; i++) sum += d[i] * AU_TFN_W[i];
      // 找 d[8] 满足 (sum + d[8] * 10) % 11 === 0  =>  d[8] ≡ sum (mod 11)
      const d8 = sum % 11;
      if (d8 <= 9) {
        const s = d.join("") + String(d8);
        return `${s.slice(0, 3)} ${s.slice(3, 6)} ${s.slice(6, 9)}`;
      }
    }
    return "123 456 782";
  }

  /* 西班牙 DNI：8 位数字 + MOD 23 校验字母 */
  const ES_DNI_LETTERS = "TRWAGMYFPDXBNJZSQVHLCKE";
  function makeEsDni(rng) {
    const n = ri(rng, 10000000, 99999999);
    return `${n}-${ES_DNI_LETTERS[n % 23]}`;
  }

  /* 荷兰 BSN：9 位 11-proef 算法 */
  function makeNlBsn(rng) {
    for (let tries = 0; tries < 200; tries++) {
      const d = [ri(rng, 1, 9)];
      for (let i = 1; i < 8; i++) d.push(ri(rng, 0, 9));
      let sum = 0;
      for (let i = 0; i < 8; i++) sum += d[i] * (9 - i);
      const d8 = sum % 11;
      if (d8 <= 9) return d.join("") + String(d8);
    }
    return "111222333";
  }

  /* 瑞典 Personnummer：YYMMDD-NNNC（10 位 Luhn） */
  function makeSePin(rng, opts) {
    opts = opts || {};
    const dob = (opts.dob || "1992-06-15").replace(/-/g, "").slice(2, 8);
    const b2 = digits(rng, 2);
    const sexD = opts.gender === "Female" ? pick(rng, ["0", "2", "4", "6", "8"]) : pick(rng, ["1", "3", "5", "7", "9"]);
    const body9 = dob + b2 + sexD;
    return `${dob}-${b2}${sexD}${luhnCheckDigit(body9)}`;
  }

  /* 波兰 PESEL：11 位加权校验 */
  const PL_W = [1, 3, 7, 9, 1, 3, 7, 9, 1, 3];
  function makePlPesel(rng, opts) {
    opts = opts || {};
    const parts = (opts.dob || "1992-06-15").split("-");
    const year = +parts[0] || 1992;
    let month = +parts[1] || 6;
    if (year >= 2000) month += 20;
    const yy = String(year).slice(-2);
    const mm = String(month).padStart(2, "0");
    const dd = (parts[2] || "15").padStart(2, "0");
    const seq = digits(rng, 3);
    const sexD = opts.gender === "Female" ? pick(rng, ["0", "2", "4", "6", "8"]) : pick(rng, ["1", "3", "5", "7", "9"]);
    const body10 = yy + mm + dd + seq + sexD;
    let sum = 0;
    for (let i = 0; i < 10; i++) sum += (+body10[i]) * PL_W[i];
    const check = (10 - (sum % 10)) % 10;
    return body10 + String(check);
  }

  /* 土耳其 T.C. Kimlik No：11 位双校验算法 */
  function makeTrTckn(rng) {
    const d = [ri(rng, 1, 9)];
    for (let i = 1; i < 9; i++) d.push(ri(rng, 0, 9));
    const odd = d[0] + d[2] + d[4] + d[6] + d[8];
    const even = d[1] + d[3] + d[5] + d[7];
    const d10 = ((odd * 7 - even) % 10 + 10) % 10;
    const d11 = (odd + even + d10) % 10;
    return d.join("") + String(d10) + String(d11);
  }

  /* 印度 PAN：5 字母 + 4 数字 + 1 字母 */
  function makeInPan(rng) {
    const L = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
    const ch = () => L[ri(rng, 0, 25)];
    return ch() + ch() + ch() + "P" + ch() + digits(rng, 4) + ch();
  }

  /* 韩国 RRN（住民登录番号格式） */
  function makeKrRrn(rng, opts) {
    opts = opts || {};
    const parts = (opts.dob || "1992-06-15").split("-");
    const year = +parts[0] || 1992;
    const yymmdd = String(year).slice(-2) + (parts[1] || "06") + (parts[2] || "15");
    const gCode = year >= 2000 ? (opts.gender === "Female" ? "4" : "3") : (opts.gender === "Female" ? "2" : "1");
    return `${yymmdd}-${gCode}${digits(rng, 6)}`;
  }

  /* 统一入口：根据国家返回 { labelZh, labelEn, value, secondaryLabel, secondaryValue } */
  function makeNationalId(cc, rng, opts) {
    opts = opts || {};
    switch (cc) {
      case "US": return { labelZh: "SSN (测试)", labelEn: "SSN (Test)", value: makeUsSsn(rng), secondaryLabel: "EIN", secondaryValue: makeUsEin(rng) };
      case "CN": return { labelZh: "身份证号 (测试)", labelEn: "Resident ID (Test)", value: makeCnId(rng, opts) };
      case "GB": return { labelZh: "NINO (测试)", labelEn: "NINO (Test)", value: makeGbNino(rng) };
      case "CA": return { labelZh: "SIN (测试)", labelEn: "SIN (Test)", value: makeCaSin(rng) };
      case "DE": return { labelZh: "Steuer-ID (测试)", labelEn: "Steuer-ID (Test)", value: makeDeSteuerId(rng) };
      case "BR": return { labelZh: "CPF (测试)", labelEn: "CPF (Test)", value: makeBrCpf(rng) };
      case "JP": return { labelZh: "My Number (测试)", labelEn: "My Number (Test)", value: makeJpMyNumber(rng) };
      case "FR": return { labelZh: "NIR/INSEE (测试)", labelEn: "NIR/INSEE (Test)", value: makeFrNir(rng, opts) };
      case "AU": return { labelZh: "TFN (测试)", labelEn: "TFN (Test)", value: makeAuTfn(rng) };
      case "ES": return { labelZh: "DNI (测试)", labelEn: "DNI (Test)", value: makeEsDni(rng) };
      case "NL": return { labelZh: "BSN (测试)", labelEn: "BSN (Test)", value: makeNlBsn(rng) };
      case "SE": return { labelZh: "Personnummer", labelEn: "Personnummer", value: makeSePin(rng, opts) };
      case "PL": return { labelZh: "PESEL (测试)", labelEn: "PESEL (Test)", value: makePlPesel(rng, opts) };
      case "TR": return { labelZh: "T.C. Kimlik", labelEn: "T.C. Kimlik No", value: makeTrTckn(rng) };
      case "IN": return { labelZh: "PAN (测试)", labelEn: "PAN (Test)", value: makeInPan(rng) };
      case "KR": return { labelZh: "RRN (测试)", labelEn: "RRN (Test)", value: makeKrRrn(rng, opts) };
      default: {
        const prefix = cc + "-";
        return { labelZh: "税号/证件 (测试)", labelEn: "Tax / National ID", value: prefix + digits(rng, 3) + "-" + digits(rng, 4) + "-" + digits(rng, 3) };
      }
    }
  }

  /* ================= 2. 电话多格式转换（本地 / E.164 / 纯数字） ================= */
  const DIAL_CODES = {
    US: "1", CA: "1", MX: "52", BR: "55", AR: "54", CL: "56", CO: "57",
    GB: "44", IE: "353", FR: "33", BE: "32", NL: "31", DE: "49", AT: "43",
    CH: "41", IT: "39", ES: "34", PT: "351", PL: "48", SE: "46", NO: "47",
    DK: "45", RU: "7", TR: "90", CN: "86", JP: "81", KR: "82", MY: "60",
    ID: "62", TH: "66", PH: "63", IN: "91", AE: "971", ZA: "27", NZ: "64", AU: "61"
  };

  function formatPhoneVariants(localPhone, cc) {
    const raw = String(localPhone || "");
    const dial = DIAL_CODES[cc] || "1";
    const onlyDigits = raw.replace(/\D/g, "");
    let national = onlyDigits;
    if (raw.trim().startsWith("+")) {
      return { local: raw, e164: "+" + onlyDigits, digits: onlyDigits };
    }
    // 多数国家本地拨号带前导 0，转 E.164 时去掉单个前导 0（意大利固定电话等保留也没关系，这里按通用规则处理）
    if (cc !== "IT" && national.startsWith("0")) national = national.replace(/^0+/, "");
    const e164 = "+" + dial + national;
    return { local: raw, e164, digits: onlyDigits };
  }

  /* ================= 3. 地理/时区/语言/货币上下文 ================= */
  const US_STATE_TZ = {
    // Eastern
    CT: ["America/New_York", "UTC-05:00"], DE: ["America/New_York", "UTC-05:00"], DC: ["America/New_York", "UTC-05:00"],
    FL: ["America/New_York", "UTC-05:00"], GA: ["America/New_York", "UTC-05:00"], IN: ["America/Indiana/Indianapolis", "UTC-05:00"],
    KY: ["America/New_York", "UTC-05:00"], ME: ["America/New_York", "UTC-05:00"], MD: ["America/New_York", "UTC-05:00"],
    MA: ["America/New_York", "UTC-05:00"], MI: ["America/Detroit", "UTC-05:00"], NH: ["America/New_York", "UTC-05:00"],
    NJ: ["America/New_York", "UTC-05:00"], NY: ["America/New_York", "UTC-05:00"], NC: ["America/New_York", "UTC-05:00"],
    OH: ["America/New_York", "UTC-05:00"], PA: ["America/New_York", "UTC-05:00"], RI: ["America/New_York", "UTC-05:00"],
    SC: ["America/New_York", "UTC-05:00"], VT: ["America/New_York", "UTC-05:00"], VA: ["America/New_York", "UTC-05:00"],
    WV: ["America/New_York", "UTC-05:00"],
    // Central
    AL: ["America/Chicago", "UTC-06:00"], AR: ["America/Chicago", "UTC-06:00"], IL: ["America/Chicago", "UTC-06:00"],
    IA: ["America/Chicago", "UTC-06:00"], KS: ["America/Chicago", "UTC-06:00"], LA: ["America/Chicago", "UTC-06:00"],
    MN: ["America/Chicago", "UTC-06:00"], MS: ["America/Chicago", "UTC-06:00"], MO: ["America/Chicago", "UTC-06:00"],
    NE: ["America/Chicago", "UTC-06:00"], ND: ["America/Chicago", "UTC-06:00"], OK: ["America/Chicago", "UTC-06:00"],
    SD: ["America/Chicago", "UTC-06:00"], TN: ["America/Chicago", "UTC-06:00"], TX: ["America/Chicago", "UTC-06:00"],
    WI: ["America/Chicago", "UTC-06:00"],
    // Mountain
    AZ: ["America/Phoenix", "UTC-07:00"], CO: ["America/Denver", "UTC-07:00"], ID: ["America/Boise", "UTC-07:00"],
    MT: ["America/Denver", "UTC-07:00"], NM: ["America/Denver", "UTC-07:00"], UT: ["America/Denver", "UTC-07:00"],
    WY: ["America/Denver", "UTC-07:00"],
    // Pacific
    CA: ["America/Los_Angeles", "UTC-08:00"], NV: ["America/Los_Angeles", "UTC-08:00"],
    OR: ["America/Los_Angeles", "UTC-08:00"], WA: ["America/Los_Angeles", "UTC-08:00"],
    // Non-contiguous & territories
    AK: ["America/Anchorage", "UTC-09:00"], HI: ["Pacific/Honolulu", "UTC-10:00"],
    PR: ["America/Puerto_Rico", "UTC-04:00"], VI: ["America/St_Thomas", "UTC-04:00"],
    GU: ["Pacific/Guam", "UTC+10:00"], MP: ["Pacific/Saipan", "UTC+10:00"], AS: ["Pacific/Pago_Pago", "UTC-11:00"]
  };

  const COUNTRY_CTX = {
    US: { tz: "America/New_York", utc: "UTC-05:00", lang: "en-US,en;q=0.9", currency: "USD", symbol: "$" },
    CA: { tz: "America/Toronto", utc: "UTC-05:00", lang: "en-CA,en;q=0.9,fr-CA;q=0.7", currency: "CAD", symbol: "CA$" },
    MX: { tz: "America/Mexico_City", utc: "UTC-06:00", lang: "es-MX,es;q=0.9,en;q=0.6", currency: "MXN", symbol: "MX$" },
    BR: { tz: "America/Sao_Paulo", utc: "UTC-03:00", lang: "pt-BR,pt;q=0.9,en;q=0.6", currency: "BRL", symbol: "R$" },
    AR: { tz: "America/Argentina/Buenos_Aires", utc: "UTC-03:00", lang: "es-AR,es;q=0.9,en;q=0.6", currency: "ARS", symbol: "ARS$" },
    CL: { tz: "America/Santiago", utc: "UTC-04:00", lang: "es-CL,es;q=0.9,en;q=0.6", currency: "CLP", symbol: "CLP$" },
    CO: { tz: "America/Bogota", utc: "UTC-05:00", lang: "es-CO,es;q=0.9,en;q=0.6", currency: "COP", symbol: "COP$" },
    GB: { tz: "Europe/London", utc: "UTC+00:00", lang: "en-GB,en;q=0.9", currency: "GBP", symbol: "£" },
    IE: { tz: "Europe/Dublin", utc: "UTC+00:00", lang: "en-IE,en;q=0.9", currency: "EUR", symbol: "€" },
    FR: { tz: "Europe/Paris", utc: "UTC+01:00", lang: "fr-FR,fr;q=0.9,en;q=0.7", currency: "EUR", symbol: "€" },
    BE: { tz: "Europe/Brussels", utc: "UTC+01:00", lang: "nl-BE,fr-BE;q=0.8,en;q=0.6", currency: "EUR", symbol: "€" },
    NL: { tz: "Europe/Amsterdam", utc: "UTC+01:00", lang: "nl-NL,nl;q=0.9,en;q=0.8", currency: "EUR", symbol: "€" },
    DE: { tz: "Europe/Berlin", utc: "UTC+01:00", lang: "de-DE,de;q=0.9,en;q=0.7", currency: "EUR", symbol: "€" },
    AT: { tz: "Europe/Vienna", utc: "UTC+01:00", lang: "de-AT,de;q=0.9,en;q=0.7", currency: "EUR", symbol: "€" },
    CH: { tz: "Europe/Zurich", utc: "UTC+01:00", lang: "de-CH,fr-CH;q=0.8,en;q=0.6", currency: "CHF", symbol: "CHF " },
    IT: { tz: "Europe/Rome", utc: "UTC+01:00", lang: "it-IT,it;q=0.9,en;q=0.7", currency: "EUR", symbol: "€" },
    ES: { tz: "Europe/Madrid", utc: "UTC+01:00", lang: "es-ES,es;q=0.9,en;q=0.7", currency: "EUR", symbol: "€" },
    PT: { tz: "Europe/Lisbon", utc: "UTC+00:00", lang: "pt-PT,pt;q=0.9,en;q=0.7", currency: "EUR", symbol: "€" },
    PL: { tz: "Europe/Warsaw", utc: "UTC+01:00", lang: "pl-PL,pl;q=0.9,en;q=0.7", currency: "PLN", symbol: "zł" },
    SE: { tz: "Europe/Stockholm", utc: "UTC+01:00", lang: "sv-SE,sv;q=0.9,en;q=0.8", currency: "SEK", symbol: "kr " },
    NO: { tz: "Europe/Oslo", utc: "UTC+01:00", lang: "nb-NO,nb;q=0.9,en;q=0.8", currency: "NOK", symbol: "kr " },
    DK: { tz: "Europe/Copenhagen", utc: "UTC+01:00", lang: "da-DK,da;q=0.9,en;q=0.8", currency: "DKK", symbol: "kr " },
    RU: { tz: "Europe/Moscow", utc: "UTC+03:00", lang: "ru-RU,ru;q=0.9,en;q=0.6", currency: "RUB", symbol: "₽" },
    TR: { tz: "Europe/Istanbul", utc: "UTC+03:00", lang: "tr-TR,tr;q=0.9,en;q=0.7", currency: "TRY", symbol: "₺" },
    CN: { tz: "Asia/Shanghai", utc: "UTC+08:00", lang: "zh-CN,zh;q=0.9,en;q=0.7", currency: "CNY", symbol: "¥" },
    JP: { tz: "Asia/Tokyo", utc: "UTC+09:00", lang: "ja-JP,ja;q=0.9,en;q=0.7", currency: "JPY", symbol: "¥" },
    KR: { tz: "Asia/Seoul", utc: "UTC+09:00", lang: "ko-KR,ko;q=0.9,en;q=0.7", currency: "KRW", symbol: "₩" },
    MY: { tz: "Asia/Kuala_Lumpur", utc: "UTC+08:00", lang: "ms-MY,en-MY;q=0.9", currency: "MYR", symbol: "RM" },
    ID: { tz: "Asia/Jakarta", utc: "UTC+07:00", lang: "id-ID,id;q=0.9,en;q=0.7", currency: "IDR", symbol: "Rp" },
    TH: { tz: "Asia/Bangkok", utc: "UTC+07:00", lang: "th-TH,th;q=0.9,en;q=0.7", currency: "THB", symbol: "฿" },
    PH: { tz: "Asia/Manila", utc: "UTC+08:00", lang: "en-PH,fil-PH;q=0.9", currency: "PHP", symbol: "₱" },
    IN: { tz: "Asia/Kolkata", utc: "UTC+05:30", lang: "en-IN,hi-IN;q=0.8", currency: "INR", symbol: "₹" },
    AE: { tz: "Asia/Dubai", utc: "UTC+04:00", lang: "ar-AE,en-AE;q=0.9", currency: "AED", symbol: "AED " },
    ZA: { tz: "Africa/Johannesburg", utc: "UTC+02:00", lang: "en-ZA,en;q=0.9", currency: "ZAR", symbol: "R" },
    NZ: { tz: "Pacific/Auckland", utc: "UTC+12:00", lang: "en-NZ,en;q=0.9", currency: "NZD", symbol: "NZ$" },
    AU: { tz: "Australia/Sydney", utc: "UTC+10:00", lang: "en-AU,en;q=0.9", currency: "AUD", symbol: "A$" }
  };

  function getGeoContext(cc, lat, lng, regionKey) {
    const base = COUNTRY_CTX[cc] || COUNTRY_CTX.US;
    let tz = base.tz, utc = base.utc;
    if (cc === "US" && regionKey && US_STATE_TZ[regionKey]) {
      tz = US_STATE_TZ[regionKey][0];
      utc = US_STATE_TZ[regionKey][1];
    } else if (cc === "CA" && typeof lng === "number") {
      if (lng < -115) { tz = "America/Vancouver"; utc = "UTC-08:00"; }
      else if (lng < -102) { tz = "America/Edmonton"; utc = "UTC-07:00"; }
      else if (lng < -88) { tz = "America/Winnipeg"; utc = "UTC-06:00"; }
      else if (lng > -67) { tz = "America/Halifax"; utc = "UTC-04:00"; }
    } else if (cc === "AU" && typeof lng === "number") {
      if (lng < 129) { tz = "Australia/Perth"; utc = "UTC+08:00"; }
      else if (lng < 141) { tz = "Australia/Adelaide"; utc = "UTC+09:30"; }
    } else if (cc === "RU" && typeof lng === "number") {
      if (lng > 130) { tz = "Asia/Vladivostok"; utc = "UTC+10:00"; }
      else if (lng > 95) { tz = "Asia/Krasnoyarsk"; utc = "UTC+07:00"; }
      else if (lng > 70) { tz = "Asia/Novosibirsk"; utc = "UTC+07:00"; }
      else if (lng > 55) { tz = "Asia/Yekaterinburg"; utc = "UTC+05:00"; }
    }
    return {
      timezone: `${tz} (${utc})`,
      ianaTz: tz,
      utcOffset: utc,
      acceptLanguage: base.lang,
      currency: base.currency,
      symbol: base.symbol
    };
  }

  /* ================= 4. 支付网关官方沙箱测试卡 ================= */
  const SANDBOX_CARDS = {
    Stripe: [
      { brand: "Visa", number: "4242 4242 4242 4242", cvc: "424", exp: "12/34", tag: "ok", zh: "支付成功（最常用）", en: "Success (Standard)" },
      { brand: "MasterCard", number: "5555 5555 5555 4444", cvc: "555", exp: "12/34", tag: "ok", zh: "Mastercard 支付成功", en: "Mastercard Success" },
      { brand: "AmericanExpress", number: "3782 822463 10005", cvc: "1234", exp: "12/34", tag: "ok", zh: "Amex 4 位安全码成功", en: "Amex Success (4-digit CVC)" },
      { brand: "Visa", number: "4000 0025 0000 3155", cvc: "123", exp: "12/34", tag: "3ds", zh: "强制触发 3D Secure 2 认证", en: "3D Secure 2 Required" },
      { brand: "Visa", number: "4000 0000 0000 9995", cvc: "123", exp: "12/34", tag: "warn", zh: "余额不足 (Insufficient Funds)", en: "Insufficient Funds" },
      { brand: "Visa", number: "4000 0000 0000 0069", cvc: "123", exp: "12/34", tag: "bad", zh: "卡片已过期 (Expired Card)", en: "Expired Card" },
      { brand: "Visa", number: "4000 0000 0000 0127", cvc: "123", exp: "12/34", tag: "bad", zh: "CVC 校验失败 (Incorrect CVC)", en: "Incorrect CVC" },
      { brand: "Visa", number: "4000 0000 0000 0002", cvc: "123", exp: "12/34", tag: "bad", zh: "通用拒绝 (Generic Decline)", en: "Generic Decline" }
    ],
    Braintree: [
      { brand: "Visa", number: "4111 1111 1111 1111", cvc: "123", exp: "12/30", tag: "ok", zh: "Visa 沙箱成功", en: "Visa Valid (Success)" },
      { brand: "MasterCard", number: "5105 1051 0510 5100", cvc: "123", exp: "12/30", tag: "ok", zh: "Mastercard 沙箱成功", en: "Mastercard Valid" },
      { brand: "AmericanExpress", number: "3714 496353 98431", cvc: "1234", exp: "12/30", tag: "ok", zh: "Amex 沙箱成功", en: "Amex Valid" },
      { brand: "Discover", number: "6011 1111 1111 1117", cvc: "123", exp: "12/30", tag: "ok", zh: "Discover 沙箱成功", en: "Discover Valid" },
      { brand: "Visa", number: "4000 0000 0000 0341", cvc: "123", exp: "12/30", tag: "bad", zh: "处理器拒绝 (Processor Declined)", en: "Processor Declined" },
      { brand: "Visa", number: "4012 8888 8888 1881", cvc: "999", exp: "12/30", tag: "warn", zh: "CVV 不匹配 (Gateway Reject)", en: "CVV Verification Fail" }
    ],
    Adyen: [
      { brand: "Visa", number: "4111 1111 1111 1111", cvc: "737", exp: "03/30", tag: "ok", zh: "Adyen Visa 授权成功", en: "Visa Authorised" },
      { brand: "MasterCard", number: "5500 0000 0000 0004", cvc: "737", exp: "03/30", tag: "ok", zh: "Adyen Mastercard 授权成功", en: "Mastercard Authorised" },
      { brand: "Visa", number: "4917 6100 0000 0000", cvc: "737", exp: "03/30", tag: "3ds", zh: "3DS2 Challenge 流程", en: "3DS2 Challenge Flow" },
      { brand: "Visa", number: "4500 6000 0000 0061", cvc: "737", exp: "03/30", tag: "bad", zh: "发卡行拒绝 (Refused)", en: "Refused by Issuer" }
    ]
  };

  /* ================= 5. 安全转义与多格式导出（CSV / SQL / Markdown） ================= */
  function escHtml(s) {
    return String(s === undefined || s === null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function csvCell(v) {
    const s = String(v === undefined || v === null ? "" : v);
    if (/[",\r\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
    return s;
  }

  const EXPORT_COLUMNS = [
    { key: "id", label: "ID", sql: "id", default: true },
    { key: "countryCode", label: "Country", sql: "country_code", default: true },
    { key: "fullName", label: "Full Name", sql: "full_name", default: true },
    { key: "gender", label: "Gender", sql: "gender", default: true },
    { key: "dob", label: "Birthday", sql: "birth_date", default: true },
    { key: "street", label: "Street", sql: "street", default: true },
    { key: "city", label: "City", sql: "city", default: true },
    { key: "stateFull", label: "Region", sql: "region", default: true },
    { key: "zip", label: "Postal Code", sql: "postal_code", default: true },
    { key: "phone", label: "Phone", sql: "phone", default: true },
    { key: "email", label: "Email", sql: "email", default: true },
    { key: "nationalId", label: "National ID", sql: "national_id", default: true },
    { key: "cardType", label: "Card Brand", sql: "card_brand", default: true },
    { key: "cardNumber", label: "Card Number", sql: "card_number", default: true },
    { key: "cardExpiry", label: "Expiry", sql: "card_expiry", default: true },
    { key: "cardCvv", label: "CVV", sql: "card_cvv", default: true },
    { key: "bankAccount", label: "Bank Account", sql: "bank_account", default: false },
    { key: "swift", label: "SWIFT/BIC", sql: "swift_bic", default: false },
    { key: "username", label: "Username", sql: "username", default: false },
    { key: "password", label: "Password", sql: "password", default: false },
    { key: "timezone", label: "Timezone", sql: "timezone", default: false },
    { key: "seed", label: "Seed", sql: "seed", default: false }
  ];

  function pickCols(selectedKeys) {
    if (!selectedKeys || !selectedKeys.length) return EXPORT_COLUMNS;
    const set = new Set(selectedKeys);
    const list = EXPORT_COLUMNS.filter((c) => set.has(c.key));
    return list.length ? list : EXPORT_COLUMNS;
  }

  function toCsv(records, selectedKeys) {
    const cols = pickCols(selectedKeys);
    const header = cols.map((c) => csvCell(c.label)).join(",");
    const rows = (records || []).map((r) => cols.map((c) => csvCell(r[c.key])).join(","));
    return "\uFEFF" + [header].concat(rows).join("\n");
  }

  function sqlVal(v) {
    if (v === undefined || v === null || v === "") return "NULL";
    return `'${String(v).replace(/'/g, "''")}'`;
  }

  function toSqlInserts(records, tableName, selectedKeys) {
    const tbl = (tableName || "mock_identities").replace(/[^a-zA-Z0-9_]/g, "");
    const cols = pickCols(selectedKeys);
    const colNames = cols.map((c) => c.sql).join(", ");
    const lines = (records || []).map((r) => {
      const vals = cols.map((c) => sqlVal(r[c.key])).join(", ");
      return `INSERT INTO ${tbl} (${colNames}) VALUES (${vals});`;
    });
    return lines.join("\n");
  }

  function toMarkdownTable(records, selectedKeys) {
    const cols = pickCols(selectedKeys);
    const escMd = (v) => String(v === undefined || v === null ? "" : v).replace(/\|/g, "\\|").replace(/\r?\n/g, " ");
    const head = "| " + cols.map((c) => c.label).join(" | ") + " |";
    const sep = "| " + cols.map(() => "---").join(" | ") + " |";
    const rows = (records || []).map((r) => "| " + cols.map((c) => escMd(r[c.key])).join(" | ") + " |");
    return [head, sep].concat(rows).join("\n");
  }

  /* ================= 6. 一键填表 Bookmarklet 代码生成 ================= */
  function buildBookmarkletCode(rec) {
    const data = {
      firstName: rec.billing ? rec.billing.firstName : "",
      lastName: rec.billing ? rec.billing.lastName : "",
      fullName: rec.fullName || "",
      street: rec.street || "",
      city: rec.city || "",
      state: rec.stateFull || rec.state || "",
      stateShort: rec.state || "",
      zip: rec.zip || "",
      country: rec.billing ? rec.billing.countryEn : (rec.country || ""),
      phone: rec.phone || "",
      email: rec.email || "",
      username: rec.username || "",
      password: rec.password || "",
      company: rec.company || "",
      cardNumber: (rec.cardNumber || "").replace(/\s/g, ""),
      cardExpiry: rec.cardExpiry || "",
      cardCvv: rec.cardCvv || ""
    };
    const jsonStr = JSON.stringify(data);
    return `javascript:(function(){var d=${jsonStr};var rules=[[/(first|given)[_-]?name|fname/i,d.firstName],[/(last|family|sur)[_-]?name|lname/i,d.lastName],[/full[_-]?name|^name$|cardholder|cc-name/i,d.fullName],[/street|address[_-]?1|addr1|billing[_-]?address|line1/i,d.street],[/city|locality|town/i,d.city],[/state|province|region|prefecture/i,d.state],[/zip|postal|postcode|pincode/i,d.zip],[/country/i,d.country],[/phone|tel|mobile/i,d.phone],[/email|e-mail/i,d.email],[/user[_-]?name|login/i,d.username],[/pass(word)?|pwd/i,d.password],[/company|org/i,d.company],[/card[_-]?num|cc-number|pan/i,d.cardNumber],[/exp(iry|iration)?|cc-exp/i,d.cardExpiry],[/cvv|cvc|csc|security[_-]?code/i,d.cardCvv]];var set=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;var n=0;document.querySelectorAll('input,textarea,select').forEach(function(el){if(el.disabled||el.readOnly||el.type==='hidden'||el.type==='submit'||el.type==='button')return;var key=[el.name,el.id,el.autocomplete,el.placeholder,el.getAttribute('aria-label')].join(' ');for(var i=0;i<rules.length;i++){if(rules[i][0].test(key)&&rules[i][1]){if(el.tagName==='INPUT'&&set){set.call(el,rules[i][1]);}else{el.value=rules[i][1];}el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));n++;break;}}});alert('Auto-filled '+n+' field(s)');})();`;
  }

  const ID_CORE = {
    makeUsSsn, makeUsEin, makeCnId, cnIdCheckDigit, makeGbNino, makeCaSin,
    makeDeSteuerId, makeBrCpf, makeJpMyNumber, makeFrNir, makeAuTfn,
    makeEsDni, makeNlBsn, makeSePin, makePlPesel, makeTrTckn, makeInPan, makeKrRrn,
    makeNationalId,
    DIAL_CODES, formatPhoneVariants,
    COUNTRY_CTX, US_STATE_TZ, getGeoContext,
    SANDBOX_CARDS,
    escHtml, csvCell, EXPORT_COLUMNS, toCsv, toSqlInserts, toMarkdownTable,
    buildBookmarkletCode
  };

  global.ID_CORE = ID_CORE;
  if (typeof module !== "undefined" && module.exports) module.exports = ID_CORE;
})(typeof window !== "undefined" ? window : globalThis);
