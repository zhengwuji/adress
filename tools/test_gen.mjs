/* 生成器不变量测试基线（Node 直跑，无需浏览器）
 * 用法: node tools/test_gen.mjs
 * 覆盖: 卡组织 BIN/长度/Luhn/分组不变量、校验器品牌识别往返、
 *       有效期与 CVV 规则（Amex 4 位 CID）、IBAN MOD97、ABA 校验和、种子 PRNG 确定性。 */
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const CC = require("../js/cc_core.js");
const ID = require("../js/id_core.js");
const NAMES = require("../js/names.js");

let passed = 0, failed = 0;
const problems = [];
function check(cond, msg) {
  if (cond) { passed++; return true; }
  failed++; problems.push(msg);
  return false;
}

/* mulberry32 独立实现，用于与 cc_core 内部交叉验证 */
function refMulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ---------- 1. 卡号生成不变量（每品牌 2000 张） ---------- */
const PREFIX_CHECK = {
  Visa: (n) => n.startsWith("4"),
  AmericanExpress: (n) => ["34", "37"].includes(n.slice(0, 2)),
  ChinaUnionPay: (n) => n.startsWith("62") && n.length >= 16 && n.length <= 19,
  DinersClub: (n) => ["36", "38", "39"].some((p) => n.startsWith(p)),
  Discover: (n) => ["6011", "65"].some((p) => n.startsWith(p)) || (/^64[4-9]/.test(n)),
  JCB: (n) => { const v = +n.slice(0, 4); return v >= 3528 && v <= 3589; },
  MasterCard: (n) => /^(5[1-5])/.test(n) || (+n.slice(0, 4) >= 2221 && +n.slice(0, 4) <= 2720),
  Maestro: (n) => ["5018", "5020", "5038", "6304", "6390", "6759", "6761", "6762", "6763", "0604", "56", "57", "58"].some((p) => n.startsWith(p)),
  RuPay: (n) => ["81", "82", "508"].some((p) => n.startsWith(p)),
  Mir: (n) => /^220[0-4]/.test(n),
  Troy: (n) => n.startsWith("9792"),
  UATP: (n) => n.startsWith("1"),
  Elo: (n) => /^(401178|401179|431274|438935|451416|457393|457631|457632|504175|506699|5067\d{2}|509\d{3}|627780|636297|636368|650[4-9]\d{2}|651[6-9]\d{2}|655[0-1]\d{2})/.test(n) &&
    !(n.startsWith("5067") && +n.slice(4, 6) > 78),
  Hipercard: (n) => /^(606282|3841)/.test(n),
  Dankort: (n) => n.startsWith("5019")
};
const rng = CC.mulberry32(20261112);
const N = 2000;
for (const brand of Object.keys(CC.RULES)) {
  const lens = new Set();
  for (let i = 0; i < N; i++) {
    const n = CC.makeNumber(brand, rng);
    lens.add(n.length);
    if (!check(CC.luhnValid(n), `${brand} luhn-fail ${n}`)) break;
    if (!check(PREFIX_CHECK[brand](n), `${brand} prefix-fail ${n}`)) break;
    // 分组还原必须等于原始号码（含银联余数尾组）
    const g = CC.groupNumber(n, brand);
    if (!check(g.replace(/\s/g, "") === n, `${brand} group-loss ${n} -> ${g}`)) break;
    // 校验器必须识别回同一品牌
    if (!check(CC.detectBrand(n) === brand, `${brand} detect-mismatch ${n} -> ${CC.detectBrand(n)}`)) break;
  }
  console.log(`${brand.padEnd(16)} lengths=[${[...lens].sort().join(",")}] ${N} ok`);
}

/* ---------- 2. 有效期与 CVV ---------- */
{
  const now = new Date();
  const yy = now.getFullYear();
  let badExp = 0, badCvv = 0;
  for (let i = 0; i < 5000; i++) {
    const m = /^(\d{2})\/(\d{2})$/.exec(CC.makeExpiry(rng, now));
    const mo = +m[1], yr = +m[2];
    if (mo < 1 || mo > 12 || yr - (yy % 100) < 1 || yr - (yy % 100) > 5) badExp++;
    if (!/^\d{4}$/.test(CC.makeCvv("AmericanExpress", rng))) badCvv++;
    if (!/^\d{3}$/.test(CC.makeCvv("Visa", rng))) badCvv++;
  }
  check(badExp === 0, `expiry out-of-range x${badExp}`);
  check(badCvv === 0, `cvv format x${badCvv}`);
  console.log(`expiry(MM/YY, +1~5y) & CVV(Amex 4 / other 3) ok`);
}

/* ---------- 3. IBAN MOD97 ---------- */
for (const cc of Object.keys(CC.IBAN_SPECS)) {
  for (let i = 0; i < 200; i++) {
    const iban = CC.makeIban(cc, rng);
    const spec = CC.IBAN_SPECS[cc];
    if (!check(iban && iban.length === spec[0], `${cc} iban-length ${iban && iban.length}`)) break;
    const body = iban.slice(4) + iban.slice(0, 4);
    let rem = 0;
    for (const ch of body) {
      const v = /[A-Z]/.test(ch) ? String(ch.charCodeAt(0) - 55) : ch;
      for (const d of v) rem = (rem * 10 + +d) % 97;
    }
    if (!check(rem === 1, `${cc} iban-mod97-fail ${iban}`)) break;
  }
  console.log(`IBAN ${cc} (len ${CC.IBAN_SPECS[cc][0]}) mod97 ok`);
}

/* ---------- 4. ABA 校验和 ---------- */
{
  let bad = 0;
  for (let i = 0; i < 500; i++) {
    const a = CC.makeAba(rng);
    const d = a.split("").map(Number);
    // 标准公式：3(d1+d4+d7) + 7(d2+d5+d8) + (d3+d6+d9) ≡ 0 (mod 10)
    const s = 3 * (d[0] + d[3] + d[6]) + 7 * (d[1] + d[4] + d[7]) + (d[2] + d[5] + d[8]);
    if (a.length !== 9 || s % 10 !== 0) bad++;
  }
  check(bad === 0, `ABA checksum x${bad}`);
  console.log("ABA routing checksum ok");
}

/* ---------- 5. 种子 PRNG 确定性 ---------- */
{
  const a = CC.mulberry32(CC.hashSeed("demo42"));
  const b = CC.mulberry32(CC.hashSeed("demo42"));
  const c = CC.mulberry32(CC.hashSeed("demo43"));
  const r = refMulberry32(CC.hashSeed("demo42"));
  const sa = Array.from({ length: 8 }, () => a()).join(",");
  const sb = Array.from({ length: 8 }, () => b()).join(",");
  const sc = Array.from({ length: 8 }, () => c()).join(",");
  const sr = Array.from({ length: 8 }, () => r()).join(",");
  check(sa === sb, "same-seed sequences differ");
  check(sa !== sc, "different seeds collide");
  check(sa === sr, "mulberry32 impl drift vs reference");
  console.log("seed PRNG determinism ok");
}

/* ---------- 6. validate() 完整路径 ---------- */
{
  const okCard = CC.validate("79927398713"); // 经典 Luhn 示例（13 位，Visa 前缀 7? 实际品牌应为 Unknown）
  check(typeof okCard.valid === "boolean" && okCard.brand !== undefined, "validate() shape");
  const known = CC.validate("4111111111111111");
  check(known.valid === true && known.brand === "Visa", `validate 4111... -> ${known.brand}/${known.valid}`);
  const bad = CC.validate("4111111111111112");
  check(bad.valid === false && bad.brand === "Visa", `validate bad-luhn -> ${bad.valid}`);
  const short = CC.validate("123");
  check(short.valid === false, "validate too-short");
  console.log("validate() path ok");
}

/* ---------- 7. ID_CORE 各国证件号算法不变量 ---------- */
{
  // US SSN & EIN
  for (let i = 0; i < 300; i++) {
    const ssn = ID.makeUsSsn(rng);
    const m = /^(\d{3})-(\d{2})-(\d{4})$/.exec(ssn);
    if (!check(m && +m[1] >= 1 && +m[1] <= 899 && +m[1] !== 666 && +m[2] >= 1 && +m[3] >= 1, `US SSN invalid ${ssn}`)) break;
    const ein = ID.makeUsEin(rng);
    if (!check(/^\d{2}-\d{7}$/.test(ein), `US EIN invalid ${ein}`)) break;
  }
  // CN 18 位身份证 MOD 11-2 + 生日/性别一致性
  for (let i = 0; i < 300; i++) {
    const g = i % 2 === 0 ? "Male" : "Female";
    const id = ID.makeCnId(rng, { region: "Guangdong", dob: "1995-08-19", gender: g });
    const okLen = /^\d{17}[\dX]$/.test(id);
    const okDob = id.slice(6, 14) === "19950819";
    const okSex = ((+id[16]) % 2 === 1) === (g === "Male");
    const okChk = ID.cnIdCheckDigit(id.slice(0, 17)) === id[17];
    if (!check(okLen && okDob && okSex && okChk, `CN ID invalid ${id}`)) break;
  }
  // CA SIN Luhn
  for (let i = 0; i < 200; i++) {
    const sin = ID.makeCaSin(rng).replace(/-/g, "");
    if (!check(sin.length === 9 && CC.luhnValid(sin), `CA SIN luhn fail ${sin}`)) break;
  }
  // BR CPF 双 MOD 11
  for (let i = 0; i < 200; i++) {
    const cpf = ID.makeBrCpf(rng).replace(/\D/g, "");
    const d = cpf.split("").map(Number);
    const c1 = (d.slice(0, 9).reduce((a, v, idx) => a + v * (10 - idx), 0) * 10) % 11 % 10;
    const c2 = (d.slice(0, 10).reduce((a, v, idx) => a + v * (11 - idx), 0) * 10) % 11 % 10;
    if (!check(cpf.length === 11 && c1 === d[9] && c2 === d[10], `BR CPF fail ${cpf}`)) break;
  }
  // DE Steuer-ID ISO 7064 MOD 11,10
  for (let i = 0; i < 200; i++) {
    const tid = ID.makeDeSteuerId(rng).replace(/\s/g, "");
    let prod = 10;
    for (let j = 0; j < 10; j++) {
      let sum = (+tid[j] + prod) % 10;
      if (sum === 0) sum = 10;
      prod = (2 * sum) % 11;
    }
    let chk = 11 - prod;
    if (chk === 10) chk = 0;
    if (!check(tid.length === 11 && chk === +tid[10], `DE Steuer-ID fail ${tid}`)) break;
  }
  // JP My Number MOD 11
  for (let i = 0; i < 200; i++) {
    const mn = ID.makeJpMyNumber(rng).replace(/-/g, "");
    let sum = 0;
    for (let n = 1; n <= 11; n++) sum += (+mn[11 - n]) * (n <= 6 ? n + 1 : n - 5);
    const rem = sum % 11;
    const chk = rem <= 1 ? 0 : 11 - rem;
    if (!check(mn.length === 12 && chk === +mn[11], `JP MyNumber fail ${mn}`)) break;
  }
  // AU TFN MOD 11
  const tfnW = [1, 4, 3, 7, 5, 8, 6, 9, 10];
  for (let i = 0; i < 200; i++) {
    const tfn = ID.makeAuTfn(rng).replace(/\s/g, "");
    const sum = tfn.split("").reduce((a, ch, idx) => a + (+ch) * tfnW[idx], 0);
    if (!check(tfn.length === 9 && sum % 11 === 0, `AU TFN fail ${tfn}`)) break;
  }
  // NL BSN 11-proef
  for (let i = 0; i < 200; i++) {
    const bsn = ID.makeNlBsn(rng);
    let sum = 0;
    for (let j = 0; j < 8; j++) sum += (+bsn[j]) * (9 - j);
    sum -= (+bsn[8]);
    if (!check(bsn.length === 9 && sum % 11 === 0, `NL BSN fail ${bsn}`)) break;
  }
  // TR TCKN
  for (let i = 0; i < 200; i++) {
    const tc = ID.makeTrTckn(rng);
    const d = tc.split("").map(Number);
    const d10 = (((d[0] + d[2] + d[4] + d[6] + d[8]) * 7 - (d[1] + d[3] + d[5] + d[7])) % 10 + 10) % 10;
    const d11 = d.slice(0, 10).reduce((a, b) => a + b, 0) % 10;
    if (!check(tc.length === 11 && d[9] === d10 && d[10] === d11, `TR TCKN fail ${tc}`)) break;
  }
  // 36 国地理上下文 & 电话 E.164 & 导出格式
  for (const cc of Object.keys(NAMES.COUNTRIES)) {
    const geo = ID.getGeoContext(cc, 34, -118, cc === "US" ? "CA" : null);
    if (!check(Boolean(geo.ianaTz && geo.acceptLanguage && geo.currency && geo.symbol), `geo missing ${cc}`)) break;
    const pv = ID.formatPhoneVariants("(415) 555-0199", cc);
    if (!check(pv.e164.startsWith("+") && /^\d+$/.test(pv.digits), `phone variants fail ${cc}`)) break;
  }
  // CSV 转义 / SQL 转义 / HTML 转义 / Bookmarklet
  const sampleRec = [{ id: "1", countryCode: "US", fullName: 'O\'Brien, "Bob"', street: "123 Main St", city: "Austin", stateFull: "Texas", zip: "78701", phone: "+15125550100", email: "a@b.com", nationalId: "123-45-6789", cardType: "Visa", cardNumber: "4242", cardExpiry: "12/30", cardCvv: "123" }];
  const csv = ID.toCsv(sampleRec, ["fullName"]);
  check(csv.includes('"O\'Brien, ""Bob"""'), "CSV quote escaping");
  const sql = ID.toSqlInserts(sampleRec, "users", ["fullName"]);
  check(sql.includes("'O''Brien, \"Bob\"'"), "SQL quote escaping");
  const md = ID.toMarkdownTable(sampleRec, ["fullName", "zip"]);
  check(md.includes("| Full Name | Postal Code |"), "Markdown header");
  check(ID.escHtml('<script>"x"</script>') === "&lt;script&gt;&quot;x&quot;&lt;/script&gt;", "HTML escaping");
  check(ID.buildBookmarkletCode(sampleRec[0]).startsWith("javascript:"), "Bookmarklet prefix");

  // 美国免税州列表严格限定为 AK/DE/MT/NH/OR（不含 PR/GU/VI/AS/MP）
  const freeCodes = Object.keys(NAMES.US_STATES).filter((c) => NAMES.US_STATES[c].free).sort();
  check(freeCodes.join(",") === "AK,DE,MT,NH,OR", `US tax-free states mismatch: ${freeCodes.join(",")}`);

  // 新增 P2：综合校验器（IBAN / 证件号 / 邮编）
  const goodIban = CC.makeIban("DE", rng);
  check(ID.validateAnyId(goodIban, "auto", "DE").valid === true, `validateIban good ${goodIban}`);
  const badIban = goodIban.slice(0, -1) + (goodIban.endsWith("0") ? "1" : "0");
  check(ID.validateAnyId(badIban, "iban", "DE").valid === false, `validateIban bad ${badIban}`);
  const goodCn = ID.makeCnId(rng, { region: "Beijing", dob: "1992-05-18", gender: "Female" });
  check(ID.validateAnyId(goodCn, "auto", "CN").valid === true, `validateCnId good ${goodCn}`);
  check(ID.validateAnyId(goodCn.slice(0, 17) + (goodCn[17] === "X" ? "0" : "X"), "cn_id", "CN").valid === false, "validateCnId bad");
  check(ID.validateAnyId(ID.makeUsSsn(rng), "auto", "US").valid === true, "validateUsSsn good");
  check(ID.validateAnyId("666-12-3456", "us_ssn", "US").valid === false, "validateUsSsn reserved 666");
  check(ID.validateAnyId(ID.makeCaSin(rng), "auto", "CA").valid === true, "validateCaSin good");
  check(ID.validateAnyId(ID.makeBrCpf(rng), "auto", "BR").valid === true, "validateBrCpf good");
  check(ID.validateAnyId("111.111.111-11", "br_cpf", "BR").valid === false, "validateBrCpf all-same");
  check(ID.validateAnyId(ID.makeDeSteuerId(rng), "auto", "DE").valid === true, "validateDeSteuerId good");
  check(ID.validateAnyId(ID.makeJpMyNumber(rng), "auto", "JP").valid === true, "validateJpMyNumber good");
  check(ID.validateAnyId(ID.makeNlBsn(rng), "nl_bsn", "NL").valid === true, "validateNlBsn good");
  check(ID.validateAnyId(ID.makeTrTckn(rng), "tr_tckn", "TR").valid === true, "validateTrTckn good");
  check(ID.validatePostalCode("105-7521", "JP").valid === true, "validatePostal JP");
  check(ID.validatePostalCode("90210", "US").valid === true, "validatePostal US");
  check(ID.validatePostalCode("ABCDE", "US").valid === false, "validatePostal US bad");

  // 确定性虚拟头像 SVG
  const av1 = ID.generateAvatarSvg("demo42", "Male", "John Doe");
  const av2 = ID.generateAvatarSvg("demo42", "Male", "John Doe");
  const av3 = ID.generateAvatarSvg("demo43", "Female", "Jane Doe");
  check(av1.startsWith("<svg") && av1 === av2 && av1 !== av3, "Avatar SVG determinism");

  // 开发者代码片段生成
  const sn = ID.buildDevSnippets({ countryCode: "JP", seed: "s1", street: "1-2-3 Ginza", city: "Ginza", stateFull: "Tokyo To", zip: "104-0061", phone: "03-1234-5678", email: "a@b.com", billing: { firstName: "Ren", lastName: "Sato", countryEn: "Japan" } }, "https://adress-1kx.pages.dev", { emailDomain: "my.io" });
  check(sn.curl.includes("country=JP") && sn.curl.includes("emailDomain=my.io") && sn.fetchJs.includes("fetch(") && sn.python.includes("requests.get") && sn.playwright.includes("@playwright/test"), "Dev snippets generation");

  console.log("ID_CORE (SSN/CN-ID/SIN/CPF/Steuer-ID/MyNumber/TFN/BSN/TCKN + Validators + Avatar + Snippets + Geo + Export) ok");
}

/* ---------- 结果 ---------- */
console.log("\n========================================");
console.log(`passed=${passed} failed=${failed}`);
if (failed) { console.log(problems.slice(0, 20).join("\n")); process.exit(1); }
console.log("ALL TESTS PASSED");
