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

  /* ================= 6. 一键填表 Bookmarklet 代码生成（兼容 Google / Apple / Stripe / Amazon / PayPal） ================= */
  function splitStreetLines(street) {
    const s = String(street || "").trim();
    const m = s.match(/^(.*?)\s+((?:Apt|Suite|Ste|Unit|#)\s*[A-Za-z0-9-]+)$/i);
    return m ? { line1: m[1].trim(), line2: m[2].trim() } : { line1: s, line2: "" };
  }

  function buildBookmarkletCode(rec) {
    const sl = splitStreetLines(rec.street || "");
    const expParts = String(rec.cardExpiry || "").split("/");
    const data = {
      firstName: rec.billing ? rec.billing.firstName : "",
      lastName: rec.billing ? rec.billing.lastName : "",
      fullName: rec.fullName || "",
      street: rec.street || "",
      line1: sl.line1,
      line2: sl.line2,
      city: rec.city || "",
      state: rec.stateFull || rec.state || "",
      stateShort: rec.state || "",
      zip: rec.zip || "",
      country: rec.billing ? rec.billing.countryEn : (rec.country || ""),
      countryCode: rec.countryCode || "",
      phone: rec.phone || "",
      email: rec.email || "",
      username: rec.username || "",
      password: rec.password || "",
      company: rec.company || "",
      cardNumber: (rec.cardNumber || "").replace(/\s/g, ""),
      cardExpiry: rec.cardExpiry || "",
      expMonth: expParts[0] || "",
      expYear: expParts[1] ? "20" + expParts[1] : "",
      cardCvv: rec.cardCvv || ""
    };
    const jsonStr = JSON.stringify(data);
    return `javascript:(function(){var d=${jsonStr};var rules=[[/(first|given)[_-]?name|fname/i,d.firstName],[/(last|family|sur)[_-]?name|lname/i,d.lastName],[/full[_-]?name|^name$|cardholder|cc-name|recipient/i,d.fullName],[/address[_-]?line[_-]?2|addr2|line2|apt|suite|unit|building/i,d.line2],[/street|address[_-]?line[_-]?1|address[_-]?1|addr1|billing[_-]?address|line1|street-address/i,d.line1||d.street],[/city|locality|town|address-level2/i,d.city],[/state|province|region|prefecture|address-level1/i,d.state],[/zip|postal|postcode|pincode|cep|eircode/i,d.zip],[/country/i,d.country],[/phone|tel|mobile/i,d.phone],[/email|e-mail/i,d.email],[/user[_-]?name|login/i,d.username],[/pass(word)?|pwd/i,d.password],[/company|org/i,d.company],[/card[_-]?num|cc-number|pan/i,d.cardNumber],[/exp[_-]?month|cc-exp-month/i,d.expMonth],[/exp[_-]?year|cc-exp-year/i,d.expYear],[/exp(iry|iration)?|cc-exp/i,d.cardExpiry],[/cvv|cvc|csc|security[_-]?code/i,d.cardCvv]];var setIn=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;var setTa=Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set;var n=0;document.querySelectorAll('input,textarea,select').forEach(function(el){if(el.disabled||el.readOnly||el.type==='hidden'||el.type==='submit'||el.type==='button')return;var key=[el.name,el.id,el.autocomplete,el.placeholder,el.getAttribute('aria-label')].join(' ');for(var i=0;i<rules.length;i++){if(rules[i][0].test(key)&&rules[i][1]){if(el.tagName==='INPUT'&&setIn){setIn.call(el,rules[i][1]);}else if(el.tagName==='TEXTAREA'&&setTa){setTa.call(el,rules[i][1]);}else{el.value=rules[i][1];}el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));n++;break;}}});alert('Auto-filled '+n+' field(s)');})();`;
  }

  /* ================= 7. 综合校验器（IBAN / 各国证件号 / 36 国邮编） ================= */
  const IBAN_LEN = {
    AD: 24, AE: 23, AT: 20, BE: 16, BR: 29, CH: 21, DE: 22, DK: 18, ES: 24,
    FI: 18, FR: 27, GB: 22, IE: 22, IT: 27, NL: 18, NO: 15, PL: 28, PT: 25,
    SE: 24, TR: 26
  };

  function validateIban(raw) {
    const s = String(raw || "").replace(/\s+/g, "").toUpperCase();
    if (!/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(s)) {
      return { valid: false, kind: "iban", labelZh: "IBAN 国际银行账号", labelEn: "IBAN", detailZh: "格式不符合 IBAN 规范（需为 2 位国家码 + 2 位校验位 + 账号）", detailEn: "Invalid IBAN structure", normalized: s };
    }
    const cc = s.slice(0, 2);
    if (IBAN_LEN[cc] && s.length !== IBAN_LEN[cc]) {
      return { valid: false, kind: "iban", labelZh: "IBAN 国际银行账号", labelEn: "IBAN", detailZh: `${cc} 国家 IBAN 应为 ${IBAN_LEN[cc]} 位，当前 ${s.length} 位`, detailEn: `${cc} IBAN must be ${IBAN_LEN[cc]} chars (got ${s.length})`, normalized: s };
    }
    const rearr = s.slice(4) + s.slice(0, 4);
    let rem = 0;
    for (let i = 0; i < rearr.length; i++) {
      const code = rearr.charCodeAt(i);
      const chunk = code >= 65 ? String(code - 55) : rearr[i];
      for (let j = 0; j < chunk.length; j++) rem = (rem * 10 + Number(chunk[j])) % 97;
    }
    const ok = rem === 1;
    return {
      valid: ok, kind: "iban", labelZh: "IBAN 国际银行账号", labelEn: "IBAN",
      detailZh: ok ? `国家 ${cc} · 长度 ${s.length} 位 · ISO 7064 Mod 97-10 校验通过` : `Mod 97 余数为 ${rem}（应为 1），校验位无效`,
      detailEn: ok ? `Country ${cc} · ${s.length} chars · ISO 7064 Mod 97-10 valid` : `Mod 97 remainder ${rem} (expected 1)`,
      normalized: s.replace(/(.{4})/g, "$1 ").trim()
    };
  }

  function validateCnId(raw) {
    const s = String(raw || "").replace(/\s+/g, "").toUpperCase();
    if (!/^\d{17}[\dX]$/.test(s)) {
      return { valid: false, kind: "cn_id", labelZh: "中国 18 位身份证", labelEn: "China 18-digit ID", detailZh: "需为 17 位数字 + 1 位校验位（0-9/X）", detailEn: "Must be 17 digits + check char (0-9/X)", normalized: s };
    }
    const y = Number(s.slice(6, 10)), m = Number(s.slice(10, 12)), d = Number(s.slice(12, 14));
    const dt = new Date(y, m - 1, d);
    const dateOk = y >= 1900 && y <= 2099 && dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
    if (!dateOk) {
      return { valid: false, kind: "cn_id", labelZh: "中国 18 位身份证", labelEn: "China 18-digit ID", detailZh: `出生日期 ${y}-${s.slice(10, 12)}-${s.slice(12, 14)} 无效`, detailEn: "Invalid birth date segment", normalized: s };
    }
    const expected = cnIdCheckDigit(s.slice(0, 17));
    const ok = s[17] === expected;
    const sexZh = Number(s[16]) % 2 === 1 ? "男" : "女";
    const sexEn = Number(s[16]) % 2 === 1 ? "Male" : "Female";
    return {
      valid: ok, kind: "cn_id", labelZh: "中国 18 位身份证", labelEn: "China 18-digit ID",
      detailZh: ok ? `MOD 11-2 校验通过 · 行政码 ${s.slice(0, 6)} · 生日 ${y}-${s.slice(10, 12)}-${s.slice(12, 14)} · 性别 ${sexZh}` : `校验位错误（应为 ${expected}，当前 ${s[17]}）`,
      detailEn: ok ? `MOD 11-2 valid · Area ${s.slice(0, 6)} · DOB ${y}-${s.slice(10, 12)}-${s.slice(12, 14)} · ${sexEn}` : `Invalid check digit (expected ${expected}, got ${s[17]})`,
      normalized: s
    };
  }

  function validateUsSsn(raw) {
    const digitsOnly = String(raw || "").replace(/[-\s]/g, "");
    if (!/^\d{9}$/.test(digitsOnly)) {
      return { valid: false, kind: "us_ssn", labelZh: "美国 SSN", labelEn: "US SSN", detailZh: "需为 9 位数字（AAA-GG-SSSS）", detailEn: "Must be 9 digits (AAA-GG-SSSS)", normalized: digitsOnly };
    }
    const area = Number(digitsOnly.slice(0, 3)), group = Number(digitsOnly.slice(3, 5)), serial = Number(digitsOnly.slice(5));
    const ok = area !== 0 && area !== 666 && area < 900 && group !== 0 && serial !== 0;
    const fmt = `${digitsOnly.slice(0, 3)}-${digitsOnly.slice(3, 5)}-${digitsOnly.slice(5)}`;
    return {
      valid: ok, kind: "us_ssn", labelZh: "美国 SSN", labelEn: "US SSN",
      detailZh: ok ? `符合 SSA 号段规范（Area ${digitsOnly.slice(0, 3)}）` : "触发 SSA 保留禁用号段（000 / 666 / 9xx 或全零分组）",
      detailEn: ok ? `Valid SSA structure (Area ${digitsOnly.slice(0, 3)})` : "Reserved/invalid SSA area, group, or serial",
      normalized: fmt
    };
  }

  function validateCaSin(raw) {
    const d = String(raw || "").replace(/[-\s]/g, "");
    if (!/^\d{9}$/.test(d)) {
      return { valid: false, kind: "ca_sin", labelZh: "加拿大 SIN", labelEn: "Canada SIN", detailZh: "需为 9 位数字", detailEn: "Must be 9 digits", normalized: d };
    }
    const ok = luhnCheckDigit(d.slice(0, 8)) === d[8] && d[0] !== "0" && d[0] !== "8";
    return {
      valid: ok, kind: "ca_sin", labelZh: "加拿大 SIN", labelEn: "Canada SIN",
      detailZh: ok ? "Luhn 模 10 校验通过" : "Luhn 校验失败或首位为保留数字（0/8）",
      detailEn: ok ? "Valid Luhn-10 check digit" : "Invalid Luhn check digit or reserved prefix",
      normalized: `${d.slice(0, 3)}-${d.slice(3, 6)}-${d.slice(6)}`
    };
  }

  function validateBrCpf(raw) {
    const d = String(raw || "").replace(/[.\-\s]/g, "");
    if (!/^\d{11}$/.test(d) || /^(\d)\1{10}$/.test(d)) {
      return { valid: false, kind: "br_cpf", labelZh: "巴西 CPF", labelEn: "Brazil CPF", detailZh: "需为 11 位非全同数字", detailEn: "Must be 11 non-identical digits", normalized: d };
    }
    let s1 = 0; for (let i = 0; i < 9; i++) s1 += Number(d[i]) * (10 - i);
    const c1 = (s1 * 10) % 11 === 10 ? 0 : (s1 * 10) % 11;
    let s2 = 0; for (let i = 0; i < 10; i++) s2 += Number(d[i]) * (11 - i);
    const c2 = (s2 * 10) % 11 === 10 ? 0 : (s2 * 10) % 11;
    const ok = Number(d[9]) === c1 && Number(d[10]) === c2;
    return {
      valid: ok, kind: "br_cpf", labelZh: "巴西 CPF", labelEn: "Brazil CPF",
      detailZh: ok ? "双 MOD 11 校验位通过" : `校验位不匹配（应为 ${c1}${c2}）`,
      detailEn: ok ? "Dual MOD-11 check digits valid" : `Check digits mismatch (expected ${c1}${c2})`,
      normalized: `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`
    };
  }

  function validateDeSteuerId(raw) {
    const d = String(raw || "").replace(/[-\s]/g, "");
    if (!/^[1-9]\d{10}$/.test(d)) {
      return { valid: false, kind: "de_tax", labelZh: "德国 Steuer-ID", labelEn: "Germany Steuer-ID", detailZh: "需为 11 位且首位非 0", detailEn: "Must be 11 digits, non-zero start", normalized: d };
    }
    let prod = 10;
    for (let i = 0; i < 10; i++) {
      let sum = (Number(d[i]) + prod) % 10;
      if (sum === 0) sum = 10;
      prod = (2 * sum) % 11;
    }
    let check = 11 - prod;
    if (check === 10) check = 0;
    const ok = Number(d[10]) === check;
    return {
      valid: ok, kind: "de_tax", labelZh: "德国 Steuer-ID", labelEn: "Germany Steuer-ID",
      detailZh: ok ? "ISO 7064 MOD 11,10 校验通过" : `校验位不匹配（应为 ${check}）`,
      detailEn: ok ? "ISO 7064 MOD 11,10 valid" : `Check digit mismatch (expected ${check})`,
      normalized: `${d.slice(0, 2)} ${d.slice(2, 5)} ${d.slice(5, 8)} ${d.slice(8)}`
    };
  }

  function validateJpMyNumber(raw) {
    const d = String(raw || "").replace(/[-\s]/g, "");
    if (!/^\d{12}$/.test(d)) {
      return { valid: false, kind: "jp_mynumber", labelZh: "日本 My Number", labelEn: "Japan My Number", detailZh: "需为 12 位数字", detailEn: "Must be 12 digits", normalized: d };
    }
    let sum = 0;
    for (let n = 1; n <= 11; n++) {
      const p = Number(d[11 - n]);
      const q = n <= 6 ? n + 1 : n - 5;
      sum += p * q;
    }
    const rem = sum % 11;
    const expected = rem <= 1 ? 0 : 11 - rem;
    const ok = Number(d[11]) === expected;
    return {
      valid: ok, kind: "jp_mynumber", labelZh: "日本 My Number", labelEn: "Japan My Number",
      detailZh: ok ? "加权 MOD 11 校验位通过" : `校验位错误（应为 ${expected}）`,
      detailEn: ok ? "Weighted MOD-11 check digit valid" : `Check digit mismatch (expected ${expected})`,
      normalized: `${d.slice(0, 4)}-${d.slice(4, 8)}-${d.slice(8)}`
    };
  }

  function validateNlBsn(raw) {
    const d = String(raw || "").replace(/[-\s.]/g, "");
    if (!/^\d{9}$/.test(d)) {
      return { valid: false, kind: "nl_bsn", labelZh: "荷兰 BSN", labelEn: "Netherlands BSN", detailZh: "需为 9 位数字", detailEn: "Must be 9 digits", normalized: d };
    }
    let sum = 0;
    for (let i = 0; i < 8; i++) sum += Number(d[i]) * (9 - i);
    sum -= Number(d[8]);
    const ok = sum > 0 && sum % 11 === 0;
    return {
      valid: ok, kind: "nl_bsn", labelZh: "荷兰 BSN", labelEn: "Netherlands BSN",
      detailZh: ok ? "11-proof 加权校验通过" : "11-proof 校验失败",
      detailEn: ok ? "Valid 11-proof check" : "Failed 11-proof check",
      normalized: d
    };
  }

  function validateTrTckn(raw) {
    const d = String(raw || "").replace(/[-\s]/g, "");
    if (!/^[1-9]\d{10}$/.test(d)) {
      return { valid: false, kind: "tr_tckn", labelZh: "土耳其 TCKN", labelEn: "Turkey TCKN", detailZh: "需为 11 位且首位非 0", detailEn: "Must be 11 digits, non-zero start", normalized: d };
    }
    const a = d.split("").map(Number);
    const odd = a[0] + a[2] + a[4] + a[6] + a[8];
    const even = a[1] + a[3] + a[5] + a[7];
    const c10 = ((odd * 7 - even) % 10 + 10) % 10;
    const c11 = (a.slice(0, 10).reduce((x, y) => x + y, 0)) % 10;
    const ok = a[9] === c10 && a[10] === c11;
    return {
      valid: ok, kind: "tr_tckn", labelZh: "土耳其 TCKN", labelEn: "Turkey TCKN",
      detailZh: ok ? "第 10/11 位双校验通过" : `校验位错误（应为 ${c10}${c11}）`,
      detailEn: ok ? "Dual check digits valid" : `Check digits mismatch (expected ${c10}${c11})`,
      normalized: d
    };
  }

  const POSTAL_REGEX = {
    US: /^\d{5}(?:-\d{4})?$/, CA: /^[A-Z]\d[A-Z](?:\s?\d[A-Z]\d)?$/i,
    GB: /^(?:[A-Z]{1,2}\d[A-Z\d]?(?:\s?\d[A-Z]{2})?)$/i, IE: /^[A-Z]\d[A-Z\d](?:\s?[A-Z\d]{4})?$/i,
    CN: /^\d{6}$/, JP: /^\d{3}-\d{4}$/, KR: /^\d{5}$/, IN: /^\d{6}$/,
    DE: /^\d{5}$/, FR: /^\d{5}(?:\s+CEDEX(?:\s+\d+)?)?$/i, IT: /^\d{5}$/, ES: /^\d{5}$/,
    PT: /^\d{4}-\d{3}$/, NL: /^\d{4}(?:\s?[A-Z]{2})?$/i, BE: /^\d{4}$/,
    AT: /^\d{4}$/, CH: /^\d{4}$/, PL: /^\d{2}-\d{3}$/, SE: /^\d{3}\s?\d{2}$/,
    NO: /^\d{4}$/, DK: /^\d{4}$/, RU: /^\d{6}$/, TR: /^\d{5}$/,
    BR: /^\d{5}-\d{3}$/, MX: /^\d{5}$/, AR: /^([A-Z]\d{4}[A-Z]{3}|\d{4})$/i,
    CL: /^\d{7}$/, CO: /^\d{6}$/, AU: /^\d{4}$/, NZ: /^\d{4}$/,
    MY: /^\d{5}$/, ID: /^\d{5}$/, TH: /^\d{5}$/, PH: /^\d{4}$/,
    ZA: /^\d{4}$/, AE: /^(\d{5}(?:\s\d{5})?|00000)$/
  };

  const POSTAL_EXPECTED = {
    US: "5 位数字或 ZIP+4（12345 / 12345-6789）| 5 digits or ZIP+4 (12345 / 12345-6789)",
    CA: "A1A 1A1（或 3 位 FSA 如 X0B）", GB: "AA9 9AA / A9A 9AA（或外码如 AB33）", IE: "A65 F4E2 / D02 X285（或路由码如 D08）",
    CN: "6 位数字 | 6 digits", JP: "123-4567", KR: "5 位数字 | 5 digits",
    IN: "6 位数字 | 6 digits", DE: "5 位数字 | 5 digits", FR: "5 位数字 | 5 digits",
    IT: "5 位数字 | 5 digits", ES: "5 位数字 | 5 digits", PT: "1234-567",
    NL: "1234 AB 或 4 位数字（如 7741）", BE: "4 位数字 | 4 digits", AT: "4 位数字 | 4 digits", CH: "4 位数字 | 4 digits",
    PL: "12-345", SE: "123 45", NO: "4 位数字 | 4 digits", DK: "4 位数字 | 4 digits",
    RU: "6 位数字 | 6 digits", TR: "5 位数字 | 5 digits", BR: "12345-678",
    MX: "5 位数字 | 5 digits", AR: "A1234BCD 或 1234 | A1234BCD or 1234", CL: "7 位数字 | 7 digits",
    CO: "6 位数字 | 6 digits", AU: "4 位数字 | 4 digits", NZ: "4 位数字 | 4 digits",
    MY: "5 位数字 | 5 digits", ID: "5 位数字 | 5 digits", TH: "5 位数字 | 5 digits",
    PH: "4 位数字 | 4 digits", ZA: "4 位数字 | 4 digits", AE: "5 位数字（或 5 位 + 5 位）| 5 digits (or 5 + 5)"
  };

  function validatePostalCode(raw, cc) {
    const s = String(raw || "").trim();
    const code = (cc || "US").toUpperCase();
    const rx = POSTAL_REGEX[code];
    if (!rx) {
      return {
        valid: false, kind: "postal", labelZh: `${code} 邮编`, labelEn: `${code} Postal`, expected: "",
        detailZh: "暂不支持该国家邮编规则", detailEn: "Unsupported country code",
        messageZh: `暂不支持 ${code} 的邮编校验`, messageEn: `Postal validation is not supported for ${code}`,
        normalized: s
      };
    }
    const ok = rx.test(s);
    const expected = POSTAL_EXPECTED[code] || "";
    return {
      valid: ok, kind: "postal", labelZh: `${code} 邮编格式`, labelEn: `${code} Postal Code`,
      expected,
      detailZh: ok ? `符合 ${code} 官方邮编格式` : `不符合 ${code} 邮编格式规范（示例：${String(expected).split("|")[0].trim()}）`,
      detailEn: ok ? `Matches ${code} postal format` : `Does not match ${code} postal pattern (expected: ${expected})`,
      messageZh: ok ? `✓ ${code} 邮编格式有效` : `✗ 不符合 ${code} 邮编格式，应为：${expected}`,
      messageEn: ok ? `✓ Valid ${code} postal code` : `✗ Invalid ${code} postal code; expected: ${expected}`,
      normalized: s.toUpperCase()
    };
  }

  /* ================= 7.5 电话 / E.164 校验（覆盖 36 国） ================= */
  const PHONE_RULES = {};
  function defPhoneRule(cc, min, max, re, expectedZh, expectedEn) {
    PHONE_RULES[cc] = {
      min, max, re: re || null,
      expectedZh: expectedZh || `${min}–${max} 位本地号码（可带区号）`,
      expectedEn: expectedEn || `${min}–${max} digit national number (area code allowed)`
    };
  }
  defPhoneRule("US", 10, 10, /^[2-9]\d{2}[2-9]\d{6}$/, "10 位号码，区号与局号首位 2–9（如 2125551234）", "10 digits, area/exchange first digit 2-9 (e.g. 2125551234)");
  defPhoneRule("CA", 10, 10, /^[2-9]\d{2}[2-9]\d{6}$/, "10 位号码，区号与局号首位 2–9（如 4165551234）", "10 digits, area/exchange first digit 2-9 (e.g. 4165551234)");
  defPhoneRule("MX", 10, 11, null, "10–11 位本地号码（可含区号）", "10-11 digit national number (area code allowed)");
  defPhoneRule("BR", 10, 11, null, "10–11 位本地号码（手机 11 位、固话 10 位）", "10-11 digits (11 for mobile, 10 for landline)");
  defPhoneRule("AR", 10, 11, null, "10–11 位本地号码（可含区号）", "10-11 digit national number (area code allowed)");
  defPhoneRule("CL", 9, 10, null, "9–10 位本地号码（手机 9 位）", "9-10 digits (9 for mobile)");
  defPhoneRule("CO", 8, 11, null, "8–11 位本地号码（固定电话 8 位）", "8-11 digits (8 for landline)");
  defPhoneRule("GB", 9, 12, null, "9–12 位本地号码（手机通常 10 位）", "9-12 digits (mobile typically 10)");
  defPhoneRule("IE", 7, 9, null, "7–9 位本地号码（手机 9 位）", "7-9 digits (mobile 9)");
  defPhoneRule("FR", 9, 9, null, "9 位本地号码（0X XX XX XX XX）", "9 digits (0X XX XX XX XX)");
  defPhoneRule("BE", 7, 9, null, "7–9 位本地号码（手机 9 位）", "7-9 digits (mobile 9)");
  defPhoneRule("NL", 9, 9, null, "9 位本地号码（06 XXXX XXXX）", "9 digits (06 XXXX XXXX)");
  defPhoneRule("DE", 8, 11, null, "8–11 位本地号码（手机 11 位）", "8-11 digits (mobile 11)");
  defPhoneRule("AT", 8, 11, null, "8–11 位本地号码（手机 11 位）", "8-11 digits (mobile 11)");
  defPhoneRule("CH", 9, 9, null, "9 位本地号码（07X XXX XX XX）", "9 digits (07X XXX XX XX)");
  defPhoneRule("IT", 8, 10, null, "8–10 位本地号码（保留前导 0）", "8-10 digits (keep leading 0)");
  defPhoneRule("ES", 9, 9, null, "9 位本地号码（6/7/9 开头）", "9 digits (starting 6/7/9)");
  defPhoneRule("PT", 8, 9, null, "8–9 位本地号码（手机 9 位）", "8-9 digits (mobile 9)");
  defPhoneRule("PL", 9, 9, null, "9 位本地号码", "9 digits");
  defPhoneRule("SE", 8, 10, null, "8–10 位本地号码（手机 10 位）", "8-10 digits (mobile 10)");
  defPhoneRule("NO", 8, 8, null, "8 位本地号码", "8 digits");
  defPhoneRule("DK", 9, 9, null, "9 位本地号码", "9 digits");
  defPhoneRule("RU", 10, 10, null, "10 位本地号码（可带 +7）", "10 digits (may include +7)");
  defPhoneRule("TR", 10, 10, null, "10 位本地号码（05XX XXX XX XX）", "10 digits (05XX XXX XX XX)");
  defPhoneRule("CN", 10, 12, null, "10–12 位本地号码（含区号或 11 位手机）", "10-12 digits (area code or 11-digit mobile)");
  defPhoneRule("JP", 9, 10, null, "9–10 位本地号码（090-XXXX-XXXX）", "9-10 digits (090-XXXX-XXXX)");
  defPhoneRule("KR", 8, 10, null, "8–10 位本地号码（010-XXXX-XXXX）", "8-10 digits (010-XXXX-XXXX)");
  defPhoneRule("MY", 8, 9, null, "8–9 位本地号码（01X-XXX XXXX）", "8-9 digits (01X-XXX XXXX)");
  defPhoneRule("ID", 9, 11, null, "9–11 位本地号码（08XX-XXXX-XXXX）", "9-11 digits (08XX-XXXX-XXXX)");
  defPhoneRule("TH", 10, 10, null, "10 位本地号码（08X-XXX-XXXX）", "10 digits (08X-XXX-XXXX)");
  defPhoneRule("PH", 8, 10, null, "8–10 位本地号码（09XX XXX XXXX）", "8-10 digits (09XX XXX XXXX)");
  defPhoneRule("IN", 10, 10, null, "10 位本地号码（手机 6–9 开头）", "10 digits (mobile starts 6-9)");
  defPhoneRule("AE", 8, 9, null, "8–9 位本地号码（可带 +971）", "8-9 digits (may include +971)");
  defPhoneRule("ZA", 10, 10, null, "10 位本地号码（0XX XXX XXXX）", "10 digits (0XX XXX XXXX)");
  defPhoneRule("NZ", 8, 9, null, "8–9 位本地号码（02X XXX XXXX）", "8-9 digits (02X XXX XXXX)");
  defPhoneRule("AU", 9, 9, null, "9 位本地号码（04XX XXX XXX）", "9 digits (04XX XXX XXX)");

  function validatePhoneNumber(phone, cc) {
    const code = String(cc || "US").toUpperCase();
    const rule = PHONE_RULES[code];
    const raw = String(phone === undefined || phone === null ? "" : phone).trim();
    const allDigits = raw.replace(/\D/g, "");
    const dial = DIAL_CODES[code] || "";
    const expected = rule ? rule.expectedZh : "";
    if (!rule) {
      return { valid: false, e164: "", digits: allDigits, expected: "", messageZh: `暂不支持 ${code} 的电话格式校验`, messageEn: `Phone validation is not supported for ${code}` };
    }
    if (!raw || !allDigits) {
      return { valid: false, e164: "", digits: "", expected, messageZh: "请输入电话号码", messageEn: "Enter a phone number" };
    }
    let national;
    let intlDigits = null;
    if (raw.startsWith("+")) {
      if (!allDigits.startsWith(dial)) {
        return { valid: false, e164: "", digits: allDigits, expected, messageZh: `国际号码需以 +${dial} 开头`, messageEn: `International number must start with +${dial}` };
      }
      intlDigits = allDigits;
      national = allDigits.slice(dial.length);
    } else if (allDigits.startsWith("00") && allDigits.length > dial.length + 3) {
      intlDigits = allDigits.replace(/^00/, "");
      if (!intlDigits.startsWith(dial)) {
        return { valid: false, e164: "", digits: allDigits, expected, messageZh: `国际号码需以 ${dial} 开头`, messageEn: `International number must start with ${dial}` };
      }
      national = intlDigits.slice(dial.length);
    } else {
      national = allDigits;
      if (code !== "IT") national = national.replace(/^0+/, "");
      if ((code === "US" || code === "CA") && national.length === 11 && national.startsWith("1")) national = national.slice(1);
    }
    const e164 = "+" + dial + national;
    if (!national) {
      return { valid: false, e164: "", digits: "", expected, messageZh: `缺少 ${code} 本地号码`, messageEn: `Missing ${code} national number` };
    }
    const lenOk = national.length >= rule.min && national.length <= rule.max;
    const reOk = !rule.re || rule.re.test(national);
    const totalDigits = e164.replace(/\D/g, "").length;
    const valid = lenOk && reOk && totalDigits >= 7 && totalDigits <= 15;
    if (!valid) {
      return {
        valid: false, e164: "", digits: national, expected,
        messageZh: `✗ 不符合 ${code} 电话格式，应为：${rule.expectedZh}`,
        messageEn: `✗ Invalid ${code} phone number; expected: ${rule.expectedEn}`
      };
    }
    return {
      valid: true, e164, digits: national, expected,
      messageZh: `✓ ${code} 电话格式有效（E.164：${e164}）`,
      messageEn: `✓ Valid ${code} phone number (E.164: ${e164})`
    };
  }

  /* ================= 7.6 vCard 3.0 / Playwright & Cypress 夹具导出 ================= */
  function vcardEsc(s) {
    return String(s === undefined || s === null ? "" : s)
      .replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/\r/g, "")
      .replace(/;/g, "\\;").replace(/,/g, "\\,");
  }

  function vcardFold(line) {
    const s = String(line);
    if (s.length <= 75) return s;
    const parts = [];
    let pos = 0;
    parts.push(s.slice(0, 73));
    pos = 73;
    while (pos < s.length) {
      parts.push(" " + s.slice(pos, pos + 72));
      pos += 72;
    }
    return parts.join("\r\n");
  }

  /* 标准 vCard 3.0（.vcf）：FN/N/ADR/TEL/EMAIL/ORG/NOTE */
  function utf8ByteLength(s) {
    try {
      if (typeof TextEncoder !== "undefined") return new TextEncoder().encode(String(s)).length;
    } catch (e) { /* ignore */ }
    return unescape(encodeURIComponent(String(s))).length;
  }

  function toVCard(record, opts) {
    const r = record || {};
    const b = r.billing || {};
    const full = r.fullName || [b.firstName, b.lastName].filter(Boolean).join(" ") || "Unknown";
    let first = b.firstName || "";
    let last = b.lastName || "";
    if (!first && !last) {
      const parts = String(full).trim().split(/\s+/);
      last = parts.length > 1 ? parts.pop() : "";
      first = parts.join(" ");
    }
    const pv = r.phoneVariants || {};
    const tel = pv.e164 || (/^\+/.test(String(r.phone || "")) ? r.phone : (r.phone ? String(r.phone).replace(/[^\d+]/g, "") : ""));
    const country = r.country || b.countryEn || r.countryCode || "";
    const street = r.street || b.street || "";
    const city = r.city || b.city || "";
    const region = r.stateFull || b.region || r.state || "";
    const zip = r.zip || b.zip || "";
    const compact = !!(opts && opts.compact);
    const maxBytes = compact ? Math.max(120, Number(opts && opts.maxBytes) || 271) : 0;
    if (compact) {
      // 紧凑模式：用于二维码（QR v10-L 最多 271 字节），只保留核心联系字段并在预算内逐步加入可选行
      const stateShort = (r.state && String(r.state).length <= 3) ? String(r.state) : (r.stateCode || b.state || "");
      const ccShort = r.countryCode || "";
      const buildLines = (withAdr, withOrg) => {
        const out = [
          "BEGIN:VCARD",
          "VERSION:3.0",
          "FN:" + vcardEsc(full),
          "N:" + vcardEsc(last) + ";" + vcardEsc(first) + ";;;"
        ];
        if (withOrg && r.company) out.push("ORG:" + vcardEsc(r.company));
        if (tel) out.push("TEL;TYPE=CELL:" + vcardEsc(tel));
        if (r.email) out.push("EMAIL;TYPE=INTERNET:" + vcardEsc(r.email));
        if (withAdr) out.push("ADR;TYPE=HOME,POSTAL:;;" + vcardEsc(street) + ";" + vcardEsc(city) + ";" + vcardEsc(stateShort) + ";" + vcardEsc(zip) + ";" + vcardEsc(ccShort || country));
        out.push("END:VCARD");
        return out;
      };
      const render = (lines) => lines.map(vcardFold).join("\r\n") + "\r\n";
      // 先尝试完整紧凑版（含 ADR + ORG），超预算时依次去掉 ORG、ADR
      for (const combo of [[true, true], [true, false], [false, false]]) {
        const text = render(buildLines(combo[0], combo[1]));
        if (utf8ByteLength(text) <= maxBytes || combo[0] === false) return text;
      }
      return render(buildLines(false, false));
    }
    const noteParts = [];
    if (r.seed) noteParts.push(`Seed: ${r.seed}`);
    if (r.countryCode) noteParts.push(`Country: ${r.countryCode}`);
    if (r.nationalIdLabelEn && r.nationalId) noteParts.push(`${r.nationalIdLabelEn}: ${r.nationalId}`);
    if (r.dob) noteParts.push(`DOB: ${r.dob}`);
    noteParts.push("Fictional test data only");
    const lines = [
      "BEGIN:VCARD",
      "VERSION:3.0",
      "FN:" + vcardEsc(full),
      "N:" + vcardEsc(last) + ";" + vcardEsc(first) + ";;" + vcardEsc(r.title || "") + ";",
      r.company ? "ORG:" + vcardEsc(r.company) + (r.department ? ";" + vcardEsc(r.department) : "") : null,
      tel ? "TEL;TYPE=CELL,VOICE:" + vcardEsc(tel) : null,
      r.email ? "EMAIL;TYPE=INTERNET:" + vcardEsc(r.email) : null,
      "ADR;TYPE=HOME,POSTAL:;;" + vcardEsc(street) + ";" + vcardEsc(city) + ";" + vcardEsc(region) + ";" + vcardEsc(zip) + ";" + vcardEsc(country),
      "NOTE:" + vcardEsc(noteParts.join(" | ")),
      "END:VCARD"
    ].filter(Boolean);
    return lines.map(vcardFold).join("\r\n") + "\r\n";
  }

  function toPlaywrightFixture(records, meta) {
    meta = meta || {};
    const list = Array.isArray(records) ? records : (records ? [records] : []);
    const fixtures = list.map((r) => {
      r = r || {};
      const b = r.billing || {};
      const pv = r.phoneVariants || {};
      let first = b.firstName || "";
      let last = b.lastName || "";
      if (!first && !last && r.fullName) {
        const parts = String(r.fullName).trim().split(/\s+/);
        last = parts.length > 1 ? parts.pop() : "";
        first = parts.join(" ");
      }
      return {
        seed: r.seed || "",
        countryCode: r.countryCode || "",
        fullName: r.fullName || "",
        firstName: first,
        lastName: last,
        gender: r.gender || "",
        dob: r.dob || "",
        nationalId: r.nationalId || "",
        company: r.company || "",
        street: r.street || b.street || "",
        city: r.city || b.city || "",
        state: r.state || b.state || "",
        stateFull: r.stateFull || b.region || "",
        zip: r.zip || b.zip || "",
        country: r.country || b.countryEn || "",
        phone: r.phone || pv.local || "",
        phoneE164: pv.e164 || "",
        email: r.email || "",
        fullAddress: r.fullAddress || (r.variants && r.variants.native) || "",
        cardType: r.cardType || "",
        cardNumber: r.cardNumber || "",
        cardExpiry: r.cardExpiry || "",
        cardCvv: r.cardCvv || "",
        bankAccount: r.bankAccount || "",
        swift: r.swift || ""
      };
    });
    const env = {
      generator: "addr-generator",
      testDataOnly: true,
      count: fixtures.length,
      generatedAt: meta.generatedAt || new Date().toISOString(),
      origin: meta.origin || "",
      title: meta.title || ""
    };
    const format = String(meta.format || "ts").toLowerCase();
    if (format === "json") {
      return JSON.stringify({ meta: env, fixtures }, null, 2);
    }
    const name = String(meta.name || "IDENTITY_FIXTURES").replace(/[^A-Za-z0-9_$]/g, "_") || "IDENTITY_FIXTURES";
    const header = [
      "// Auto-generated by Address Generator — fictional test data only.",
      "// Usage (Playwright): import { " + name + " } from './fixtures/identities';",
      "// Usage (Cypress):   import { " + name + " } from '../fixtures/identities';",
      "export const FIXTURE_META = " + JSON.stringify(env, null, 2) + " as const;",
      "export const " + name + " = " + JSON.stringify(fixtures, null, 2) + " as const;",
      "export type IdentityFixture = (typeof " + name + ")[number];",
      "export function fixtureBySeed(seed: string): IdentityFixture | undefined {",
      "  return " + name + ".find((f) => f.seed === seed);",
      "}",
      ""
    ];
    return header.join("\n");
  }

  function validateAnyId(raw, kind, cc) {
    const s = String(raw || "").trim();
    if (!s) return { valid: false, kind: kind || "auto", labelZh: "未输入", labelEn: "Empty", detailZh: "请输入 IBAN、证件号或邮编", detailEn: "Enter an IBAN, ID, or postal code", normalized: "" };
    const k = kind || "auto";
    if (k === "iban") return validateIban(s);
    if (k === "cn_id") return validateCnId(s);
    if (k === "us_ssn") return validateUsSsn(s);
    if (k === "ca_sin") return validateCaSin(s);
    if (k === "br_cpf") return validateBrCpf(s);
    if (k === "de_tax") return validateDeSteuerId(s);
    if (k === "jp_mynumber") return validateJpMyNumber(s);
    if (k === "nl_bsn") return validateNlBsn(s);
    if (k === "tr_tckn") return validateTrTckn(s);
    if (k === "postal") return validatePostalCode(s, cc);
    // auto 识别
    const clean = s.replace(/\s+/g, "").toUpperCase();
    if (/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(clean)) return validateIban(s);
    if (/^\d{17}[\dX]$/.test(clean)) return validateCnId(s);
    if (/^\d{3}\.\d{3}\.\d{3}-\d{2}$/.test(s)) return validateBrCpf(s);
    if (/^\d{4}-\d{4}-\d{4}$/.test(s) || /^\d{12}$/.test(clean)) return validateJpMyNumber(s);
    if (/^\d{3}-\d{2}-\d{4}$/.test(s)) return validateUsSsn(s);
    if (/^\d{3}-\d{3}-\d{3}$/.test(s)) return validateCaSin(s);
    if (/^\d{2}\s\d{3}\s\d{3}\s\d{3}$/.test(s)) return validateDeSteuerId(s);
    if (/^\d{11}$/.test(clean)) {
      if (cc === "BR") return validateBrCpf(s);
      if (cc === "TR") return validateTrTckn(s);
      const deRes = validateDeSteuerId(s);
      if (deRes.valid) return deRes;
      const trRes = validateTrTckn(s);
      if (trRes.valid) return trRes;
      return validateBrCpf(s);
    }
    if (/^\d{9}$/.test(clean)) {
      if (cc === "NL") return validateNlBsn(s);
      if (cc === "CA") return validateCaSin(s);
      return validateUsSsn(s);
    }
    return validatePostalCode(s, cc);
  }

  /* ================= 8. 确定性虚拟头像（纯本地 SVG，零外链） ================= */
  function hashSeed32(str) {
    let h = 2166136261 >>> 0;
    const s = String(str || "seed");
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return h;
  }

  function generateAvatarSvg(seed, gender, fullName) {
    const h = hashSeed32(`${seed}|${gender}|${fullName}`);
    const palettes = [
      ["#2563eb", "#60a5fa", "#dbeafe"],
      ["#4f46e5", "#818cf8", "#e0e7ff"],
      ["#0284c7", "#38bdf8", "#e0f2fe"],
      ["#0d9488", "#2dd4bf", "#ccfbf1"],
      ["#7c3aed", "#a78bfa", "#ede9fe"],
      ["#db2777", "#f472b6", "#fce7f3"],
      ["#d97706", "#fbbf24", "#fef3c7"],
      ["#059669", "#34d399", "#d1fae5"]
    ];
    const skins = ["#f8d5b8", "#f1c29b", "#e0a97e", "#c98b5b", "#f6d8c0"];
    const hairs = ["#1e293b", "#3f2e21", "#5c3d28", "#78350f", "#334155", "#4c1d95"];
    const pal = palettes[h % palettes.length];
    const skin = skins[(h >>> 4) % skins.length];
    const hair = hairs[(h >>> 8) % hairs.length];
    const isFemale = String(gender || "").toLowerCase().startsWith("f");
    const initials = String(fullName || "A").trim().split(/\s+/).map((w) => w[0] || "").join("").slice(0, 2).toUpperCase() || "A";
    const gid = "av" + (h & 0xffff).toString(16);
    const hairBack = isFemale
      ? `<path d="M34 52 C34 26 94 26 94 52 L96 86 C96 92 84 94 84 86 L84 56 L44 56 L44 86 C44 94 32 92 32 86 Z" fill="${hair}"/>`
      : `<path d="M38 50 C38 28 90 28 90 50 C90 42 82 36 64 36 C46 36 38 42 38 50 Z" fill="${hair}"/>`;
    const hairTop = isFemale
      ? `<path d="M38 48 C40 28 88 28 90 48 C82 38 72 36 64 40 C55 36 45 38 38 48 Z" fill="${hair}"/>`
      : `<path d="M39 46 C42 27 86 27 89 46 C81 37 52 35 39 46 Z" fill="${hair}"/>`;
    const glasses = (h >>> 12) % 3 === 0
      ? `<g stroke="#1e293b" stroke-width="2" fill="rgba(255,255,255,.22)"><rect x="46" y="51" width="15" height="10" rx="4"/><rect x="67" y="51" width="15" height="10" rx="4"/><line x1="61" y1="56" x2="67" y2="56"/></g>`
      : "";
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width="128" height="128" role="img" aria-label="${escHtml(fullName || "Avatar")}"><defs><linearGradient id="${gid}" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${pal[0]}"/><stop offset="100%" stop-color="${pal[1]}"/></linearGradient></defs><rect width="128" height="128" rx="64" fill="url(#${gid})"/><circle cx="104" cy="24" r="26" fill="rgba(255,255,255,.12)"/><circle cx="22" cy="108" r="22" fill="rgba(255,255,255,.1)"/>${hairBack}<path d="M24 128 C26 98 44 88 64 88 C84 88 102 98 104 128 Z" fill="${pal[2]}"/><rect x="56" y="74" width="16" height="18" rx="7" fill="${skin}"/><circle cx="64" cy="56" r="22" fill="${skin}"/>${hairTop}<circle cx="54" cy="56" r="2.3" fill="#0f172a"/><circle cx="74" cy="56" r="2.3" fill="#0f172a"/><path d="M57 66 Q64 71 71 66" stroke="#7c2d12" stroke-width="2.2" fill="none" stroke-linecap="round"/>${glasses}<circle cx="102" cy="102" r="16" fill="#0f172a" fill-opacity=".72"/><text x="102" y="107" text-anchor="middle" font-family="system-ui,sans-serif" font-size="12" font-weight="700" fill="#fff">${escHtml(initials)}</text></svg>`;
  }

  /* ================= 9. 开发者代码片段生成（cURL / JS Fetch / Python / Playwright） ================= */
  function buildDevSnippets(rec, origin, opts) {
    const base = (origin && origin.startsWith("http") ? origin : "https://adress-1kx.pages.dev").replace(/\/$/, "");
    const cc = (rec && rec.countryCode) || "US";
    const seed = (rec && rec.seed) || "demo42";
    const q = new URLSearchParams({ country: cc, seed });
    if (opts && opts.state) q.set("state", opts.state);
    if (opts && opts.city) q.set("city", opts.city);
    if (opts && opts.zip4 && cc === "US") q.set("zip4", "1");
    if (opts && opts.unit && cc === "US") q.set("unit", "1");
    if (opts && opts.emailDomain) q.set("emailDomain", opts.emailDomain);
    const apiUrl = `${base}/api/generate?${q.toString()}`;
    const b = (rec && rec.billing) || {};
    const sl = splitStreetLines((rec && rec.street) || "");
    return {
      apiUrl,
      curl: `curl -s "${apiUrl}" | jq .`,
      fetchJs: `const res = await fetch("${apiUrl}");\nconst { data } = await res.json();\nconsole.log(data.profile.fullName, data.address.formatted, data.payment.number);`,
      python: `import requests\n\nr = requests.get("${apiUrl}", timeout=10)\ndata = r.json()["data"]\nprint(data["profile"]["fullName"], data["address"]["formatted"])`,
      playwright: `// Playwright 自动填表测试脚本（基于当前 Seed=${seed}）\nimport { test } from '@playwright/test';\n\ntest('fill billing form', async ({ page }) => {\n  const d = ${JSON.stringify({
        firstName: b.firstName || "",
        lastName: b.lastName || "",
        street: sl.line1 || "",
        apt: sl.line2 || "",
        city: (rec && rec.city) || "",
        state: (rec && rec.stateFull) || "",
        zip: (rec && rec.zip) || "",
        country: b.countryEn || "",
        phone: (rec && rec.phone) || "",
        email: (rec && rec.email) || ""
      }, null, 2)};\n  await page.goto('https://example.com/checkout');\n  await page.getByLabel(/first name/i).fill(d.firstName);\n  await page.getByLabel(/last name/i).fill(d.lastName);\n  await page.getByLabel(/address/i).first().fill(d.street);\n  await page.getByLabel(/city/i).fill(d.city);\n  await page.getByLabel(/zip|postal/i).fill(d.zip);\n  await page.getByLabel(/email/i).fill(d.email);\n});`
    };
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
    splitStreetLines, buildBookmarkletCode,
    validateIban, validateCnId, validateUsSsn, validateCaSin, validateBrCpf,
    validateDeSteuerId, validateJpMyNumber, validateNlBsn, validateTrTckn,
    validatePostalCode, validatePhoneNumber, validateAnyId,
    POSTAL_REGEX, POSTAL_EXPECTED, PHONE_RULES,
    toVCard, toPlaywrightFixture,
    generateAvatarSvg, buildDevSnippets
  };

  global.ID_CORE = ID_CORE;
  if (typeof module !== "undefined" && module.exports) module.exports = ID_CORE;
})(typeof window !== "undefined" ? window : globalThis);
