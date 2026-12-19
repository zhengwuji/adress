/* 生成器不变量测试基线（Node 直跑，无需浏览器）
 * 用法: node tools/test_gen.mjs
 * 覆盖: 卡组织 BIN/长度/Luhn/分组不变量、校验器品牌识别往返、
 *       有效期与 CVV 规则（Amex 4 位 CID）、IBAN MOD97、ABA 校验和、种子 PRNG 确定性。 */
import { createRequire } from "node:module";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
const require = createRequire(import.meta.url);
const CC = require("../js/cc_core.js");
const ID = require("../js/id_core.js");
const NAMES = require("../js/names.js");
const GEN = require("../js/gen_core.js");
const QR = require("../js/qr_core.js");
import GEN_ESM from "../js/gen_core.js";
import QR_ESM from "../js/qr_core.js";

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

/* ---------- 8. 共享生成核心 gen_core（UMD/ESM 双兼容 + 预设 + 邮箱 +alias + 核心生成） ---------- */
{
  check(GEN_ESM === GEN && typeof GEN.generateIdentityCore === "function", "gen_core ESM/CJS interop");
  check(QR_ESM === QR && typeof QR.toSvg === "function", "qr_core ESM/CJS interop");

  // ascii / sanitizeAlias / makeShortSeed
  check(GEN.ascii("José Müller") === "josemuller", `ascii accent strip -> ${GEN.ascii("José Müller")}`);
  check(GEN.ascii("O'Brien 123") === "obrien", "ascii strips punctuation");
  check(GEN.sanitizeAlias("+us 01!@xyz") === "us01xyz", `sanitizeAlias -> ${GEN.sanitizeAlias("+us 01!@xyz")}`);
  check(GEN.sanitizeAlias(null) === "", "sanitizeAlias null");
  const sdA = GEN.makeShortSeed(CC.mulberry32(123));
  const sdB = GEN.makeShortSeed(CC.mulberry32(123));
  check(sdA === sdB && /^[a-hj-km-np-z2-9]{6}$/.test(sdA), `makeShortSeed determinism/charset -> ${sdA}`);

  // composeStreet
  const hs = { ri: () => 5, coin: () => true, rand: () => "Apt 4B", rng: () => 0.5 };
  check(GEN.composeStreet("US", { num: "us" }, "Main St", "Austin", hs, true, false) === "5 Main St", "composeStreet US house");
  check(GEN.composeStreet("US", { num: "us" }, "Main St", "Austin", hs, true, true) === "5 Main St Apt 4B", "composeStreet US unit");
  check(GEN.composeStreet("JP", { num: "jp" }, "", "Ginza", hs, true, false) === "5-5-5 Ginza", "composeStreet JP");
  check(GEN.composeStreet("US", { num: "us" }, "Main St", "Austin", { ri: () => 5, coin: () => false, rand: () => "x" }, false, false) === "Main St", "composeStreet house=0 keeps base");
  check(GEN.composeStreet("DE", { num: "after" }, "Bahnhofstr.", "Berlin", hs, true, false) === "Bahnhofstr. 5", "composeStreet DE after");
  check(GEN.composeStreet("DE", { num: "comma" }, "Bahnhofstr.", "Berlin", hs, true, false) === "Bahnhofstr., 5", "composeStreet DE comma");
  check(GEN.composeStreet("CN", { num: "cn" }, "人民路", "北京", hs, true, false) === "人民路5号", "composeStreet CN");

  // makeEmail：Gmail +alias 子地址标签 / 自定义域名
  const g1 = GEN.makeEmail(null, "John", "Smith", "gmail.com", "us01", CC.mulberry32(42));
  const g2 = GEN.makeEmail(null, "John", "Smith", "gmail.com", "us01", CC.mulberry32(42));
  check(g1 === g2 && /@gmail\.com$/.test(g1) && /\+us01@gmail\.com$/.test(g1), `Gmail +alias -> ${g1}`);
  const gLocal = g1.split("+")[0];
  check(gLocal.length > 0 && !gLocal.includes("@"), "Gmail +alias keeps standard local part before +");
  // 示例形态：john.smith12@gmail.com + us01 -> john.smith12+us01@gmail.com（用 loc.asciiLast 固定本地段验证一次转换语义）
  const gFixed = GEN.makeEmail({ asciiLast: { Smith: "john.smith" } }, "John", "Smith", "gmail.com", "us01", () => 0);
  check(/^john\.smith100\+us01@gmail\.com$/.test(gFixed), `Gmail +alias transformation shape -> ${gFixed}`);
  check(/\+us01@googlemail\.com$/.test(GEN.makeEmail(null, "A", "B", "googlemail.com", "us01", CC.mulberry32(7))), "Googlemail +alias");
  const e1 = GEN.makeEmail(null, "John", "Smith", "my.io", "us01", CC.mulberry32(11));
  check(e1.endsWith("@my.io") && !e1.includes("+"), `custom domain no alias by default -> ${e1}`);
  const e2 = GEN.makeEmail(null, "John", "Smith", "my.io", "us01", CC.mulberry32(11), { aliasAllDomains: true });
  check(e2.endsWith("+us01@my.io"), `custom domain aliasAllDomains -> ${e2}`);
  check(GEN.makeEmail(null, "A", "B", "  @Example.COM ", "", CC.mulberry32(2)).endsWith("@example.com"), "email domain normalization");
  check(GEN.makeEmail(null, "A", "B", "gmail.com", "", CC.mulberry32(2)).indexOf("+") === -1, "empty alias not appended");

  // composeAddressStrings
  const usAddr = GEN.composeAddressStrings("US", { name: "United States", zh: "美国" }, "123 Main St", "Austin", "TX", "Texas", "78701", "John Smith", "United States", NAMES);
  check(usAddr.fullAddressNative === "123 Main St, Austin, TX 78701, United States", `US native address -> ${usAddr.fullAddressNative}`);
  check(usAddr.addrBlock === "John Smith\n123 Main St\nAustin, TX 78701\nUnited States", "US addrBlock");
  const jpAddr = GEN.composeAddressStrings("JP", { name: "Japan", zh: "日本" }, "1-2-3 Ginza", "Ginza", "Tokyo", "Tokyo To", "104-0061", "Ren Sato", "Japan", NAMES);
  check(jpAddr.fullAddressNative.includes("〒104-0061") && jpAddr.addrBlock.includes("Ren Sato"), "JP address strings");

  // PRESETS
  const pids = GEN.PRESETS.map((p) => p.id);
  for (const need of ["us-taxfree", "jp-store", "eu-vat", "uk-billing", "cn-main", "ca-shop"]) {
    check(pids.includes(need), `preset missing ${need}`);
  }
  check(GEN.PRESETS.length >= 6 && new Set(pids).size === pids.length, "presets count/unique");
  for (const p of GEN.PRESETS) {
    check(Boolean(p.id && p.labelZh && p.labelEn && NAMES.COUNTRIES[p.country] && p.billingTpl && Array.isArray(p.locks) && typeof p.emailAlias === "string" && typeof p.taxFree === "boolean"), `preset shape ${p.id}`);
  }
  check(GEN.PRESETS.find((p) => p.id === "us-taxfree").taxFree === true, "us-taxfree taxFree");
  check(GEN.PRESETS.find((p) => p.id === "jp-store").billingTpl === "apple", "jp-store billing");

  // generateIdentityCore：确定性 + 选项覆盖
  const US = require("../js/data/cc/US.json");
  const IN = require("../js/data/cc/IN.json");
  const deps = { names: NAMES, CC, ID };
  const NOW = "2026-06-15";
  const coreBase = GEN.generateIdentityCore("US", US, deps, { seed: "demo42", lang: "en", now: NOW, state: "CA", city: "Los Angeles", streetBase: "Main St" });
  const coreBase2 = GEN.generateIdentityCore("US", US, deps, { seed: "demo42", lang: "en", now: NOW, state: "CA", city: "Los Angeles", streetBase: "Main St" });
  check(JSON.stringify(coreBase) === JSON.stringify(coreBase2), "generateIdentityCore determinism");
  check(coreBase.seed === "demo42" && coreBase.state === "CA" && coreBase.city === "Los Angeles", `core state/city override -> ${coreBase.state}/${coreBase.city}`);
  check(coreBase.countryCode === "US" && coreBase.fullName && coreBase.email && /^1[2-9]\d{2}/.test(coreBase.phone.replace(/\D/g, "")) === false || /^\d{3}-\d{3}-\d{4}$/.test(coreBase.phone), "core US phone present");
  check(CC.luhnValid(coreBase.cardNumber.replace(/\D/g, "")), "core card Luhn");
  check(coreBase.billing && coreBase.billing.template === "google", "core default billing template");
  check(coreBase.addrBlock && coreBase.addrBlock.includes(coreBase.fullName), "core addrBlock");

  // 州/州全称 -> free/taxFree
  const freeCore = GEN.generateIdentityCore("US", US, deps, { seed: "free-1", now: NOW, taxFree: true });
  check(NAMES.US_STATES[freeCore.state] && NAMES.US_STATES[freeCore.state].free === true, `taxFree state -> ${freeCore.state}`);
  const freeCore2 = GEN.generateIdentityCore("US", US, deps, { seed: "free-2", now: NOW, free: true });
  check(NAMES.US_STATES[freeCore2.state] && NAMES.US_STATES[freeCore2.state].free === true, "free flag");
  // zip4
  const z4 = GEN.generateIdentityCore("US", US, deps, { seed: "zip4", now: NOW, zip4: true });
  check(/^\d{5}-\d{4}$/.test(z4.zip), `zip4 -> ${z4.zip}`);
  // house=0：至少能在部分种子下保留无门牌街道
  let noHouseFound = false, unitFound = false;
  for (let i = 0; i < 40; i++) {
    const h0 = GEN.generateIdentityCore("US", US, deps, { seed: `h0-${i}`, now: NOW, house: 0, streetBase: "Main St" });
    if (h0.street === "Main St") noHouseFound = true;
    const u1 = GEN.generateIdentityCore("US", US, deps, { seed: `h0-${i}`, now: NOW, house: 1, unit: 1, streetBase: "Main St" });
    if (/^Main St /.test(u1.street) === false && u1.street.startsWith("Main St ")) unitFound = true;
    if (!/^\d+ Main St/.test(u1.street)) check(false, `house=1 should force number -> ${u1.street}`);
    if (u1.street.includes("Apt") || u1.street.includes("Suite") || u1.street.includes("Unit") || /#\w/.test(u1.street)) unitFound = true;
  }
  check(noHouseFound, "house=0 can omit house number");
  check(unitFound, "unit=1 can append US apartment/unit");

  // emailDomain / emailAlias
  const emCore = GEN.generateIdentityCore("US", US, deps, { seed: "em1", now: NOW, emailDomain: "my.io", emailAlias: "tag9" });
  check(emCore.email.endsWith("@my.io") && !emCore.email.includes("+"), `core custom domain -> ${emCore.email}`);
  const gmCore = GEN.generateIdentityCore("US", US, deps, { seed: "em1", now: NOW, emailDomain: "gmail.com", emailAlias: "us01" });
  check(/\+us01@gmail\.com$/.test(gmCore.email), `core Gmail +alias -> ${gmCore.email}`);
  // gst / billing
  const in1 = GEN.generateIdentityCore("IN", IN, deps, { seed: "gst1", now: NOW });
  check(Boolean(in1.billing.gst) && in1.gst === in1.billing.gst, `IN GST default on -> ${in1.billing.gst}`);
  const in0 = GEN.generateIdentityCore("IN", IN, deps, { seed: "gst1", now: NOW, gst: false });
  check(in0.billing.gst === "" && in0.gst === "", "gst=false disables GST");
  const B = GEN.generateIdentityCore("US", US, deps, { seed: "bil1", now: NOW, billing: "apple" });
  check(B.billing.template === "apple", `billing template override -> ${B.billing.template}`);
  // addrBlock override / disable
  const ab = GEN.generateIdentityCore("US", US, deps, { seed: "ab1", now: NOW, addrBlock: "CUSTOM BLOCK" });
  check(ab.addrBlock === "CUSTOM BLOCK", "addrBlock string override");
  const ab0 = GEN.generateIdentityCore("US", US, deps, { seed: "ab1", now: NOW, addrBlock: false });
  check(ab0.addrBlock === "", "addrBlock=false disables");
  // locked values
  const lk = GEN.generateIdentityCore("US", US, deps, { seed: "lock1", now: NOW, locked: { fullName: "Locked Name", email: "locked@example.com", zip: "99999" } });
  check(lk.fullName === "Locked Name" && lk.email === "locked@example.com" && lk.zip === "99999", "locked fields preserved");

  // 每个预设国家都能生成有效身份
  for (const p of GEN.PRESETS) {
    const data = require(`../js/data/cc/${p.country}.json`);
    const r = GEN.generateIdentityCore(p.country, data, deps, {
      seed: "preset-" + p.id, now: NOW, taxFree: p.taxFree, free: p.free, billing: p.billingTpl, emailDomain: "gmail.com", emailAlias: p.emailAlias
    });
    check(r.countryCode === p.country && r.billing.template === p.billingTpl, `preset generate ${p.id}`);
    if (p.taxFree) check(NAMES.US_STATES[r.state] && NAMES.US_STATES[r.state].free === true, `preset taxfree ${p.id}`);
    check(r.email.endsWith("+" + p.emailAlias + "@gmail.com"), `preset alias ${p.id} -> ${r.email}`);
  }

  // buildRng helpers
  const br = GEN.buildRng(CC, "rng-seed");
  check(typeof br.rng === "function" && br.ri(1, 6) >= 1 && /^\d{5}$/.test(br.digits(5)), "buildRng helpers");
  console.log("GEN_CORE (UMD/ESM + email alias + presets + core identity) ok");
}

/* ---------- 9. 二维码 qr_core：标准结构 + 端到端解码往返 + SVG ---------- */
{
  const fmtM = (v) => QR.getNumDataCodewords(v, "M");
  const fmtL = (v) => QR.getNumDataCodewords(v, "L");
  const EXP_M = [null, 16, 28, 44, 64, 86, 108, 124, 154, 182, 216];
  const EXP_L = [null, 19, 34, 55, 80, 108, 136, 156, 194, 232, 274];
  for (let v = 1; v <= 10; v++) {
    check(fmtM(v) === EXP_M[v], `QR M capacity v${v}: ${fmtM(v)} != ${EXP_M[v]}`);
    check(fmtL(v) === EXP_L[v], `QR L capacity v${v}: ${fmtL(v)} != ${EXP_L[v]}`);
  }
  check(QR.getNumRawDataModules(1) === 208 && QR.getNumRawDataModules(10) === 2603 + 165, "raw data modules formula");
  check(JSON.stringify(QR.getAlignmentPatternPositions(1)) === "[]", "alignment v1 none");
  check(JSON.stringify(QR.getAlignmentPatternPositions(7)) === "[6,22,38]", "alignment v7");
  check(JSON.stringify(QR.getAlignmentPatternPositions(10)) === "[6,28,50]", "alignment v10");
  check(QR.ECC_PER_BLOCK.M[1] === 10 && QR.ECC_PER_BLOCK.L[1] === 7 && QR.NUM_BLOCKS.M[1] === 1, "ECC v1 tables");

  // Reed-Solomon 多项式不变量
  const divisor = QR.rsComputeDivisor(10);
  check(divisor.length === 10 && divisor.join(",") === "216,194,159,111,199,94,95,113,157,193", "RS degree-10 generator polynomial matches standard");
  check(QR.rsComputeDivisor(7).join(",") === "127,122,154,164,11,68,117", "RS degree-7 generator polynomial matches standard");
  const msg = [32, 91, 11, 120, 209, 114, 220, 77, 67, 64, 236, 17, 236];
  const rem = QR.rsComputeRemainder(msg, divisor);
  check(rem.length === 10 && rem.every((x) => x >= 0 && x <= 255), "RS remainder shape");
  const fullCw = msg.concat(rem);
  check(QR.rsComputeRemainder(fullCw, divisor).every((x) => x === 0), "RS codeword divisible by generator");
  check(QR.rsMultiply(0, 123) === 0 && QR.rsMultiply(1, 123) === 123 && QR.rsMultiply(2, 128) === 0x1D, "GF(256) multiply");

  // 结构校验
  function polyMod(v, gen, deg) {
    for (let i = 31 - Math.clz32(v); i >= deg; i--) if ((v >>> i) & 1) v ^= gen << (i - deg);
    return v;
  }
  function finderCell(dx, dy) {
    return dx === 0 || dx === 6 || dy === 0 || dy === 6 || (dx >= 2 && dx <= 4 && dy >= 2 && dy <= 4);
  }
  function checkStructure(m, label) {
    const size = m.size, ver = m.version;
    check(size === 17 + 4 * ver, `${label}: size formula ${size} vs ${17 + 4 * ver}`);
    // 定位图形（三角）
    for (const [ox, oy] of [[0, 0], [size - 7, 0], [0, size - 7]]) {
      for (let dy = 0; dy < 7; dy++) for (let dx = 0; dx < 7; dx++) {
        if (m.modules[oy + dy][ox + dx] !== finderCell(dx, dy)) { check(false, `${label}: finder mismatch at ${ox + dx},${oy + dy}`); return; }
      }
    }
    // 分隔符
    for (let i = 0; i < 8; i++) {
      if (m.modules[7][i] || m.modules[i][7] || m.modules[7][size - 1 - i] || m.modules[i][size - 8]) { check(false, `${label}: separator dark`); return; }
      if (m.modules[size - 8][i] || m.modules[size - 1 - i][7]) { check(false, `${label}: separator dark (bottom-left)`); return; }
    }
    // 时序图案
    for (let i = 8; i < size - 8; i++) {
      const want = i % 2 === 0;
      if (m.modules[6][i] !== want || m.modules[i][6] !== want) { check(false, `${label}: timing mismatch at ${i}`); return; }
    }
    // 暗模块
    if (m.modules[size - 8][8] !== true) { check(false, `${label}: dark module not dark`); return; }
    // 格式信息（两份副本）BCH(15,5) 校验 + mask/ecc 一致
    const readFmt = (raw) => (raw ^ 0x5412);
    let fa = 0, fb = 0;
    for (let i = 0; i < 6; i++) fa |= (m.modules[i][8] ? 1 : 0) << i;
    fa |= (m.modules[7][8] ? 1 : 0) << 6;
    fa |= (m.modules[8][8] ? 1 : 0) << 7;
    fa |= (m.modules[8][7] ? 1 : 0) << 8;
    for (let i = 9; i < 15; i++) fa |= (m.modules[8][14 - i] ? 1 : 0) << i;
    for (let i = 0; i < 8; i++) fb |= (m.modules[8][size - 1 - i] ? 1 : 0) << i;
    for (let i = 8; i < 15; i++) fb |= (m.modules[size - 15 + i][8] ? 1 : 0) << i;
    const f1 = readFmt(fa), f2 = readFmt(fb);
    if (f1 !== f2 || polyMod(f1, 0x537, 10) !== 0) { check(false, `${label}: format info invalid/copies differ (${fa.toString(2)} / ${fb.toString(2)})`); return; }
    const fdata = f1 >> 10;
    const eccMap = { M: 0, L: 1, Q: 3, H: 2 };
    if ((fdata >> 3) !== eccMap[m.ecc] || (fdata & 7) !== m.mask) { check(false, `${label}: format data mismatch ecc=${m.ecc} mask=${m.mask} got ${(fdata >> 3)}/${(fdata & 7)}`); return; }
    // 对齐图形
    if (ver >= 2) {
      const pos = QR.getAlignmentPatternPositions(ver);
      for (const ay of pos) for (const ax of pos) {
        if ((ax === 6 && ay === 6) || (ax === 6 && ay === size - 7) || (ax === size - 7 && ay === 6)) continue;
        for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
          const want = Math.max(Math.abs(dx), Math.abs(dy)) === 2 || (dx === 0 && dy === 0);
          if (m.modules[ay + dy][ax + dx] !== want) { check(false, `${label}: alignment mismatch at ${ax + dx},${ay + dy}`); return; }
        }
      }
    }
    // 版本信息（v>=7）
    if (ver >= 7) {
      let va = 0, vb = 0;
      for (let i = 0; i < 18; i++) {
        va |= (m.modules[Math.floor(i / 3)][size - 11 + (i % 3)] ? 1 : 0) << i;
        vb |= (m.modules[size - 11 + (i % 3)][Math.floor(i / 3)] ? 1 : 0) << i;
      }
      if (va !== vb || polyMod(va, 0x1F25, 12) !== 0 || (va >> 12) !== ver) { check(false, `${label}: version info invalid ${va.toString(2)}`); return; }
    }
    return true;
  }

  function maskBit(mask, x, y) {
    switch (mask) {
      case 0: return (x + y) % 2 === 0;
      case 1: return y % 2 === 0;
      case 2: return x % 3 === 0;
      case 3: return (x + y) % 3 === 0;
      case 4: return (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0;
      case 5: return ((x * y) % 2) + ((x * y) % 3) === 0;
      case 6: return (((x * y) % 2) + ((x * y) % 3)) % 2 === 0;
      case 7: return (((x + y) % 2) + ((x * y) % 3)) % 2 === 0;
    }
    return false;
  }
  function isFunc(x, y, size, ver) {
    if ((x < 9 && y < 9) || (x < 9 && y >= size - 8) || (x >= size - 8 && y < 9)) return true;
    if (x === 6 || y === 6) return true;
    const pos = QR.getAlignmentPatternPositions(ver);
    for (const ay of pos) for (const ax of pos) {
      if (ax === 6 && ay === 6) continue;
      if (ax === 6 && ay === size - 7) continue;
      if (ax === size - 7 && ay === 6) continue;
      if (Math.abs(x - ax) <= 2 && Math.abs(y - ay) <= 2) return true;
    }
    if (ver >= 7) {
      if (x < 6 && y >= size - 11 && y <= size - 9) return true;
      if (y < 6 && x >= size - 11 && x <= size - 9) return true;
    }
    return false;
  }
  function decodeQR(m) {
    const size = m.size, ver = m.version, ecl = m.ecc;
    const totalRaw = Math.floor(QR.getNumRawDataModules(ver) / 8);
    const totalData = QR.getNumDataCodewords(ver, ecl);
    const cw = [];
    let cur = 0, bits = 0;
    scan: for (let right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (let vert = 0; vert < size; vert++) {
        for (let j = 0; j < 2; j++) {
          const x = right - j;
          const upward = ((right + 1) & 2) === 0;
          const y = upward ? size - 1 - vert : vert;
          if (isFunc(x, y, size, ver)) continue;
          let b = m.modules[y][x] ? 1 : 0;
          if (maskBit(m.mask, x, y)) b ^= 1;
          cur = (cur << 1) | b; bits++;
          if (bits === 8) { cw.push(cur); cur = 0; bits = 0; if (cw.length === totalRaw) break scan; }
        }
      }
    }
    if (cw.length !== totalRaw) throw new Error(`codeword count ${cw.length} != ${totalRaw}`);
    const nBlocks = QR.NUM_BLOCKS[ecl][ver], eccLen = QR.ECC_PER_BLOCK[ecl][ver];
    const numShort = nBlocks - (totalRaw % nBlocks);
    const shortTotal = Math.floor(totalRaw / nBlocks);
    const shortData = shortTotal - eccLen, longData = shortData + 1;
    const blocks = Array.from({ length: nBlocks }, () => ({ data: [], ecc: [] }));
    let p = 0;
    for (let i = 0; i < longData; i++) for (let j = 0; j < nBlocks; j++) {
      if (i < (j < numShort ? shortData : longData)) blocks[j].data.push(cw[p++]);
    }
    for (let i = 0; i < eccLen; i++) for (let j = 0; j < nBlocks; j++) blocks[j].ecc.push(cw[p++]);
    if (p !== cw.length) throw new Error("deinterleave length mismatch");
    for (const b of blocks) {
      const r = QR.rsComputeRemainder(b.data, QR.rsComputeDivisor(eccLen));
      if (r.join(",") !== b.ecc.join(",")) throw new Error("Reed-Solomon block mismatch");
    }
    const data = [];
    for (const b of blocks) data.push(...b.data);
    if (data.length !== totalData) throw new Error("data codeword count mismatch");
    let bp = 0;
    const readBits = (n) => { let v = 0; for (let i = 0; i < n; i++) { v = (v << 1) | ((data[bp >> 3] >> (7 - (bp & 7))) & 1); bp++; } return v; };
    const mode = readBits(4);
    if (mode !== 4) throw new Error("not byte mode: " + mode);
    const len = readBits(ver <= 9 ? 8 : 16);
    const bytes = [];
    for (let i = 0; i < len; i++) bytes.push(readBits(8));
    return new TextDecoder().decode(new Uint8Array(bytes));
  }

  const cases = [
    ["HELLO", "M", 1],
    ["Hello, 世界! https://example.com/?a=1", "M", 0],
    ["x".repeat(100), "M", 0],
    ["测试".repeat(35), "M", 10],
    ["y".repeat(250), "L", 10],
    ["unicode ✓ café — " + "数据".repeat(20), "L", 0]
  ];
  for (const [text, ecc, wantVer] of cases) {
    const m = QR.encodeMatrix(text, { ecc });
    check(m.ecc === ecc && m.version >= 1 && m.version <= 10, `QR case ${JSON.stringify(text.slice(0, 12))} version ${m.version}`);
    if (wantVer) check(m.version === wantVer, `QR expected version ${wantVer} got ${m.version}`);
    if (!check(checkStructure(m, `QR(${text.slice(0, 10)})`) === true, "QR structure")) break;
    let decoded = "";
    try { decoded = decodeQR(m); } catch (e) { check(false, `QR decode threw: ${e.message}`); }
    check(decoded === text, `QR roundtrip mismatch: ${JSON.stringify(decoded.slice(0, 20))} != ${JSON.stringify(text.slice(0, 20))}`);
  }
  // 强制各掩码 + 指定版本
  for (let mk = 0; mk < 8; mk++) {
    const m = QR.encodeMatrix("MASK-" + mk, { ecc: "M", mask: mk, version: 3 });
    check(m.mask === mk && m.version === 3, `QR mask ${mk} applied`);
    check(checkStructure(m, `QR mask ${mk}`) === true, `QR mask structure ${mk}`);
    let d = "";
    try { d = decodeQR(m); } catch (e) { check(false, `QR mask ${mk} decode: ${e.message}`); }
    check(d === "MASK-" + mk, `QR mask ${mk} roundtrip`);
  }
  // 超长拒绝 / 不支持 ECC
  let threw = false; try { QR.encodeMatrix("z".repeat(400), { ecc: "M" }); } catch (e) { threw = true; }
  check(threw, "QR rejects data beyond v10");
  threw = false; try { QR.encodeMatrix("x", { ecc: "X" }); } catch (e) { threw = true; }
  check(threw, "QR rejects unsupported ECC level");
  // 额外支持 Q/H 也不应破坏结构（规范要求 M/L，Q/H 为兼容赠送）
  for (const e of ["Q", "H"]) {
    const mq = QR.encodeMatrix("extra-" + e, { ecc: e });
    check(checkStructure(mq, `QR ecc ${e}`) === true && decodeQR(mq) === "extra-" + e, `QR optional ECC ${e} roundtrip`);
  }
  // SVG
  const svg = QR.toSvg("A", { ecc: "M", title: 'Q<b>&"test"' });
  check(svg.startsWith("<svg xmlns=\"http://www.w3.org/2000/svg\"") && svg.endsWith("</svg>"), "SVG root");
  check(svg.includes("viewBox=\"0 0 29 29\"") && svg.includes("width=\"116\"") && svg.includes("height=\"116\""), `SVG viewBox/dim -> ${svg.slice(0, 200)}`);
  check(svg.includes("<rect width=\"29\" height=\"29\" fill=\"#ffffff\"/>") && svg.includes("<path d=\"M"), "SVG rect/path");
  check(svg.includes("<title>Q&lt;b&gt;&amp;&quot;test&quot;</title>"), "SVG title escaping");
  const dAttr = /<path d="([^"]+)"/.exec(svg);
  check(Boolean(dAttr) && /^[MmHhVvZz0-9,\- ]+$/.test(dAttr[1]), "SVG path commands valid");
  const svg0 = QR.toSvg("A", { ecc: "L", margin: 0, size: 200, dark: "#111111", light: "#fafafa" });
  check(svg0.includes("viewBox=\"0 0 21 21\"") && svg0.includes("width=\"200\"") && svg0.includes("fill=\"#111111\"") && svg0.includes("fill=\"#fafafa\""), "SVG margin/size/colors");
  globalThis.__testDecodeQR = decodeQR;
  console.log("QR_CORE (structure + RS + roundtrip + masks + SVG) ok");
}

/* ---------- 10. 卡号自定义 BIN 生成 ---------- */
{
  const rb = CC.mulberry32(20261220);
  const bins = [
    ["411111", "Visa", 16],
    ["555555", "MasterCard", 16],
    ["378282", "AmericanExpress", 15],
    ["601100", "Discover", 16],
    ["62284800", "ChinaUnionPay", 0],
    ["353011", "JCB", 16]
  ];
  for (const [bin, brand, len] of bins) {
    for (let i = 0; i < 60; i++) {
      const n = CC.makeNumberFromBin(bin, rb);
      if (!check(n.startsWith(bin) && CC.luhnValid(n) && CC.detectBrand(n) === brand, `BIN ${bin}: ${n} detected=${CC.detectBrand(n)}`)) break;
      if (len) { if (!check(n.length === len, `BIN ${bin} length ${n.length} != ${len}`)) break; }
      else { if (!check(n.length >= 16 && n.length <= 19, `BIN ${bin} unionpay length ${n.length}`)) break; }
      const g = CC.groupNumber(n, brand);
      if (!check(g.replace(/\s/g, "") === n, `BIN ${bin} group loss`)) break;
    }
  }
  check(CC.makeNumberFromBin("411111", rb, 19).length === 19 && CC.luhnValid(CC.makeNumberFromBin("411111", rb, 19)), "BIN targetLen override 19");
  let bad = false; try { CC.makeNumberFromBin("41111", rb); } catch (e) { bad = true; }
  check(bad, "BIN rejects <6 digits");
  bad = false; try { CC.makeNumberFromBin("411111111", rb); } catch (e) { bad = true; }
  check(bad, "BIN rejects >8 digits");
  const list = CC.generateCardsByBin("411111", 5, CC.mulberry32(3), "jane doe");
  check(list.length === 5, "generateCardsByBin count");
  for (const c of list) {
    check(c.bin === "411111" && c.brand === "Visa" && c.brandName === "Visa" && c.cardType === "Visa" && c.holderName === "JANE DOE", `BIN card meta ${JSON.stringify(c)}`);
    check(c.number.startsWith("411111") && CC.luhnValid(c.number) && c.formatted === CC.groupNumber(c.number, "Visa"), "BIN card number/format");
    check(/^\d{2}\/\d{2}$/.test(c.expiry) && /^\d{3}$/.test(c.cvv), "BIN card expiry/cvv");
  }
  check(CC.generateCardsByBin("411111", 99, CC.mulberry32(3)).length === 50, "generateCardsByBin clamps to 50");
  const amex = CC.generateCardsByBin("378282", 2, CC.mulberry32(4))[0];
  check(amex.brand === "AmericanExpress" && amex.length === 15 && /^\d{4}$/.test(amex.cvv) && amex.formatted === CC.groupNumber(amex.number, "AmericanExpress"), "BIN Amex 15 digits + 4 CVV");
  bad = false; try { CC.generateCardsByBin("12345", 2, rb); } catch (e) { bad = true; }
  check(bad, "generateCardsByBin rejects bad BIN");
  console.log("BIN custom generation ok");
}

/* ---------- 11. 36 国邮编 / 电话 E.164 校验 + vCard + Playwright Fixture ---------- */
{
  const allCC = Object.keys(NAMES.COUNTRIES);
  check(allCC.length === 36, `expected 36 countries, got ${allCC.length}`);
  const deps = { names: NAMES, CC, ID };
  let generatedOk = 0;
  const badPostal = [], badPhone = [];
  for (const cc of allCC) {
    let data;
    try { data = require(`../js/data/cc/${cc}.json`); } catch (e) { check(false, `missing dataset ${cc}`); continue; }
    const rec = GEN.generateIdentityCore(cc, data, deps, { seed: "v36-" + cc, now: "2026-06-15", lang: "en" });
    const p = ID.validatePostalCode(rec.zip, cc);
    if (!p || typeof p.valid !== "boolean" || typeof p.expected !== "string" || !p.messageZh || !p.messageEn) check(false, `postal result shape ${cc}`);
    if (!p.valid) badPostal.push(`${cc}:${rec.zip}`);
    const ph = ID.validatePhoneNumber(rec.phoneVariants.local || rec.phone, cc);
    if (!ph || typeof ph.valid !== "boolean" || typeof ph.e164 !== "string" || typeof ph.digits !== "string" || !ph.expected || !ph.messageZh || !ph.messageEn) check(false, `phone result shape ${cc}`);
    if (!ph.valid) badPhone.push(`${cc}:${rec.phone}(${ph.messageEn})`);
    if (p.valid && ph.valid) generatedOk++;
  }
  check(badPostal.length === 0, `postal validation failed for generated data: ${badPostal.join(", ")}`);
  check(badPhone.length === 0, `phone validation failed for generated data: ${badPhone.join(", ")}`);
  check(generatedOk === allCC.length, `36-country validators cover all: ${generatedOk}/${allCC.length}`);

  // 负例
  const negPostal = [["ABCDE", "US"], ["12345", "CA"], ["ABC", "AU"], ["1234", "DE"], ["12", "JP"], ["12345", "CN"], ["ZZZZ", "GB"]];
  for (const [v, cc] of negPostal) check(ID.validatePostalCode(v, cc).valid === false, `postal negative ${cc} ${v}`);
  const posPostal = [["90210", "US"], ["90210-1234", "US"], ["K1A 0B1", "CA"], ["X0B", "CA"], ["105-7521", "JP"], ["10115", "DE"], ["SW1A 1AA", "GB"], ["AB33", "GB"], ["D08", "IE"], ["D02 X285", "IE"], ["75008", "FR"], ["20611 CEDEX", "FR"], ["7741", "NL"], ["7741 AB", "NL"], ["2000", "AU"], ["100000", "CN"], ["27208 92836", "AE"]];
  for (const [v, cc] of posPostal) check(ID.validatePostalCode(v, cc).valid === true, `postal positive ${cc} ${v}`);
  check(typeof ID.validatePostalCode("90210", "ZZ").valid === "boolean" && ID.validatePostalCode("90210", "ZZ").valid === false, "postal unsupported country");

  const usPh = ID.validatePhoneNumber("4155550199", "US");
  check(usPh.valid === true && usPh.e164 === "+14155550199" && usPh.digits === "4155550199" && typeof usPh.expected === "string" && usPh.messageZh.length > 0 && usPh.messageEn.length > 0, `US phone local -> ${JSON.stringify(usPh)}`);
  const usPh2 = ID.validatePhoneNumber("+1 (415) 555-0199", "US");
  check(usPh2.valid === true && usPh2.e164 === "+14155550199", "US phone E.164");
  const gbPh = ID.validatePhoneNumber("020 7946 0958", "GB");
  check(gbPh.valid === true && gbPh.e164 === "+442079460958", `GB phone -> ${JSON.stringify(gbPh)}`);
  const dePh = ID.validatePhoneNumber("+49 30 123456", "DE");
  check(dePh.valid === true && dePh.e164 === "+4930123456", `DE phone -> ${JSON.stringify(dePh)}`);
  const badPhones = [["", "US"], ["abc", "US"], ["12345", "US"], ["+44 20 7946 0958", "US"], ["0000000000", "US"], ["4155550199", "ZZ"]];
  for (const [v, cc] of badPhones) check(ID.validatePhoneNumber(v, cc).valid === false, `phone negative ${cc} "${v}"`);

  // vCard 3.0
  const rec = {
    fullName: "John Smith", title: "Dr.", gender: "Male", dob: "1988-02-03", seed: "vc1", countryCode: "US", country: "United States",
    nationalIdLabelEn: "SSN", nationalId: "123-45-6789",
    phone: "415-555-0199", phoneVariants: { local: "415-555-0199", e164: "+14155550199", intl: "+1 415-555-0199", national: "(415) 555-0199" },
    email: "john.smith12+us01@gmail.com", street: "123 Main St", city: "Austin", state: "TX", stateFull: "Texas", zip: "78701",
    company: "Acme Corp", department: "R&D",
    billing: { firstName: "John", lastName: "Smith", street: "123 Main St", city: "Austin", region: "Texas", zip: "78701", countryEn: "United States" }
  };
  const vc = ID.toVCard(rec);
  check(vc.startsWith("BEGIN:VCARD\r\nVERSION:3.0\r\n"), "vCard header");
  check(vc.endsWith("END:VCARD\r\n"), "vCard footer");
  check(vc.includes("FN:John Smith\r\n") && vc.includes("N:Smith;John;;Dr.;\r\n"), `vCard FN/N -> ${vc.slice(0, 200)}`);
  check(vc.includes("ORG:Acme Corp;R&D\r\n"), "vCard ORG");
  check(vc.includes("TEL;TYPE=CELL,VOICE:+14155550199\r\n"), "vCard TEL E.164");
  check(vc.includes("EMAIL;TYPE=INTERNET:john.smith12+us01@gmail.com\r\n"), "vCard EMAIL");
  check(vc.includes("ADR;TYPE=HOME,POSTAL:;;123 Main St;Austin;Texas;78701;United States\r\n"), "vCard ADR");
  const vcUnfolded = vc.replace(/\r\n[ \t]/g, "");
  check(vcUnfolded.includes("NOTE:Seed: vc1 | Country: US | SSN: 123-45-6789 | DOB: 1988-02-03 | Fictional test data only\r\n"), "vCard NOTE (unfolded)");
  check(vc.split("\r\n").every((line) => line.length <= 75), "vCard 75-char folding respected");
  const vcEsc = ID.toVCard({ fullName: 'O\'Brien, "Bob"; Inc', phone: "+1 212 555 0100", email: "b@x.io" });
  check(vcEsc.includes('FN:O\'Brien\\, "Bob"\\; Inc'), `vCard escaping -> ${vcEsc}`);
  check(!/[^\r]\n/.test(vc), "vCard uses CRLF only");
  const vcMin = ID.toVCard({ fullName: "Solo Person", phone: "555", email: "s@x.io" });
  check(vcMin.includes("FN:Solo Person") && vcMin.includes("N:Person;Solo;;;") && vcMin.includes("END:VCARD"), "vCard minimal record");

  // vCard compact 模式（二维码用）：≤271 字节，可装入 QR v10-L 并往返解码
  const vcCompact = ID.toVCard(rec, { compact: true, maxBytes: 271 });
  const vcCompactBytes = Buffer.byteLength(vcCompact, "utf8");
  check(vcCompactBytes <= 271, `vCard compact fits v10-L (${vcCompactBytes} bytes)`);
  check(vcCompact.startsWith("BEGIN:VCARD\r\nVERSION:3.0\r\n") && vcCompact.endsWith("END:VCARD\r\n"), "vCard compact header/footer");
  check(vcCompact.includes("FN:John Smith\r\n") && vcCompact.includes("N:Smith;John;;;\r\n"), "vCard compact FN/N");
  check(vcCompact.includes("TEL;TYPE=CELL:+14155550199") && vcCompact.includes("EMAIL;TYPE=INTERNET:john.smith12+us01@gmail.com"), "vCard compact TEL/EMAIL");
  check(vcCompact.includes("123 Main St") && vcCompact.includes("78701") && vcCompact.includes(";TX;"), "vCard compact ADR (state code)");
  check(!vcCompact.includes("NOTE:") && vcCompact.split("\r\n").every((line) => line.length <= 75), "vCard compact omits NOTE + 75-char folding");
  const vcCompactQr = QR.encodeMatrix(vcCompact, { ecc: "L" });
  check(vcCompactQr.version <= 10 && globalThis.__testDecodeQR(vcCompactQr) === vcCompact, `vCard compact QR roundtrip (v${vcCompactQr.version}-L)`);
  // 极长 vCard 仍保持为纯文本返回（不抛异常），由调用方提示无法入码
  const vcLong = ID.toVCard({ fullName: "A".repeat(80) + " " + "B".repeat(80), phone: "+14155550199", email: "x@y.io", street: "S".repeat(120) }, { compact: true, maxBytes: 271 });
  check(vcLong.startsWith("BEGIN:VCARD") && vcLong.endsWith("END:VCARD\r\n"), "vCard compact over-budget still valid text");

  // Playwright / Cypress fixture
  const recs = [rec, Object.assign({}, rec, { fullName: "Jane Doe", seed: "vc2", email: "jane@example.com", phoneVariants: { local: "416-555-0100", e164: "+14165550100" }, billing: { firstName: "Jane", lastName: "Doe" } })];
  const ts = ID.toPlaywrightFixture(recs, { name: "IDENTITY_FIXTURES", format: "ts", title: "Demo", origin: "https://example.test", generatedAt: "2026-06-15T00:00:00.000Z" });
  check(ts.includes("export const FIXTURE_META = {") && ts.includes('"testDataOnly": true') && ts.includes('"count": 2'), "Playwright fixture meta");
  check(ts.includes("export const IDENTITY_FIXTURES = [") && ts.includes("export type IdentityFixture = (typeof IDENTITY_FIXTURES)[number];"), "Playwright fixture exports");
  check(ts.includes("export function fixtureBySeed(seed: string): IdentityFixture | undefined {") && ts.includes("f.seed === seed"), "Playwright fixtureBySeed");
  check(ts.includes('"phoneE164": "+14155550199"') && ts.includes('"email": "john.smith12+us01@gmail.com"'), "Playwright fixture fields");
  const tsCustom = ID.toPlaywrightFixture(recs, { name: "my fixtures-1", format: "ts", generatedAt: "2026-06-15T00:00:00.000Z" });
  check(tsCustom.includes("export const my_fixtures_1 = [") && tsCustom.includes("(typeof my_fixtures_1)[number]"), "Playwright fixture name sanitize");
  const jsonFx = ID.toPlaywrightFixture(recs, { name: "x", format: "json", title: "Demo", origin: "https://example.test", generatedAt: "2026-06-15T00:00:00.000Z" });
  let parsed = null;
  try { parsed = JSON.parse(jsonFx); } catch (e) { check(false, "Playwright JSON fixture is not valid JSON: " + e.message); }
  check(parsed && parsed.meta && parsed.meta.count === 2 && parsed.meta.testDataOnly === true && Array.isArray(parsed.fixtures) && parsed.fixtures.length === 2, "Playwright JSON fixture shape");
  check(parsed && parsed.fixtures[1].fullName === "Jane Doe" && parsed.fixtures[1].phoneE164 === "+14165550100", "Playwright JSON fixture contents");
  const cy = ID.toPlaywrightFixture(recs[0], { format: "ts", generatedAt: "2026-06-15T00:00:00.000Z" });
  check(cy.includes("// Usage (Cypress):") && cy.includes("export const IDENTITY_FIXTURES = ["), "Cypress import comment");
  console.log("36-country postal/phone validators + vCard + Playwright fixture ok");
}

/* ---------- 12. Pages Function generate.js 直接调用（共享 gen_core 无漂移） ---------- */
{
  const here = path.dirname(fileURLToPath(import.meta.url));
  const root = path.resolve(here, "..");
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "addr-api-test-"));
  try {
    const copy = (rel) => {
      const dst = path.join(tmp, rel);
      fs.mkdirSync(path.dirname(dst), { recursive: true });
      fs.copyFileSync(path.join(root, rel), dst);
    };
    // 部署根为 "Workers 和 Pages/"（Pages 项目根），测试夹具按同样结构镜像：
    //   tmp/functions/api/generate.js  -> ../../js/gen_core.js  =>  tmp/js/gen_core.js
    fs.mkdirSync(path.join(tmp, "functions/api"), { recursive: true });
    fs.copyFileSync(path.join(root, "Workers 和 Pages/functions/api/generate.js"), path.join(tmp, "functions/api/generate.js"));
    for (const f of ["js/names.js", "js/cc_core.js", "js/id_core.js", "js/gen_core.js", "js/data/cc/US.json", "js/data/cc/IN.json", "js/data/cc/JP.json"]) copy(f);
    const mod = await import(pathToFileURL(path.join(tmp, "functions/api/generate.js")).href);
    const assetsFetch = async (url) => {
      const u = new URL(String(url));
      const m = /^\/js\/data\/cc\/([A-Z]{2})\.json$/.exec(u.pathname);
      if (!m || !fs.existsSync(path.join(tmp, "js/data/cc", `${m[1]}.json`))) return new Response("not found", { status: 404 });
      return new Response(fs.readFileSync(path.join(tmp, "js/data/cc", `${m[1]}.json`)), { status: 200, headers: { "Content-Type": "application/json" } });
    };
    const env = { ASSETS: { fetch: assetsFetch } };
    const call = async (qs) => {
      const request = new Request("https://example.test/api/generate" + qs);
      const res = await mod.onRequestGet({ request, env });
      return { res, body: await res.json() };
    };
    const r1 = await call("?country=US&seed=api-demo&emailDomain=gmail.com&emailAlias=us01&state=CA&city=Los%20Angeles&billing=apple&now=2026-06-15&lang=zh");
    check(r1.res.status === 200 && r1.body.ok === true && r1.body.country === "US" && r1.body.testDataOnly === true, "API 200 basic");
    check(/\+us01@gmail\.com$/.test(r1.body.data.profile.email), `API Gmail +alias -> ${r1.body.data.profile.email}`);
    check(r1.body.data.address.regionCode === "CA" && r1.body.data.address.city === "Los Angeles" && r1.body.data.billing.template === "apple", "API state/city/billing");
    check(r1.body.data.profile.emailAlias === "us01" && r1.body.data.profile.emailDomain === "gmail.com", "API email alias echo");
    const r1b = await call("?country=US&seed=api-demo&emailDomain=gmail.com&emailAlias=us01&state=CA&city=Los%20Angeles&billing=apple&now=2026-06-15&lang=zh");
    check(JSON.stringify(r1.body) === JSON.stringify(r1b.body), "API deterministic with seed");
    const r2 = await call("?country=US&seed=multi&count=3&now=2026-06-15");
    check(r2.res.status === 200 && r2.body.ok && Array.isArray(r2.body.data) && r2.body.data.length === 3 && r2.body.data[0].seed === "multi-1" && r2.body.data[2].seed === "multi-3", "API count=3 array");
    const r3 = await call("?country=US&seed=tf&taxFree=1&zip4=1&now=2026-06-15");
    check(NAMES.US_STATES[r3.body.data.address.regionCode] && NAMES.US_STATES[r3.body.data.address.regionCode].free === true && /^\d{5}-\d{4}$/.test(r3.body.data.address.postalCode), "API taxFree + zip4");
    const r4 = await call("?country=US&seed=h0&house=0&now=2026-06-15");
    check(r4.res.status === 200 && r4.body.ok, "API house=0 accepted");
    const r5 = await call("?country=ZZ");
    check(r5.res.status === 400 && r5.body.ok === false && Array.isArray(r5.body.supported) && r5.body.supported.length === 36, "API unknown country 400");
    const r6 = await call("?country=JP&seed=jp1&emailAlias=jp&now=2026-06-15");
    check(r6.res.status === 200 && r6.body.ok && r6.body.data.countryCode === "JP", "API JP");
    // 缺分包 -> 500
    const r7 = await call("?country=IN");
    check(r7.res.status === 200 && r7.body.ok === true, "API IN direct load (present)");
    const envNoAssets = { ASSETS: { fetch: async () => new Response("nope", { status: 404 }) } };
    const resNo = await mod.onRequestGet({ request: new Request("https://example.test/api/generate?country=US"), env: envNoAssets });
    check(resNo.status === 500 && (await resNo.json()).ok === false, "API dataset failure 500");
    console.log("Pages Function generate.js direct invoke ok");
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

/* ---------- 结果 ---------- */
console.log("\n========================================");
console.log(`passed=${passed} failed=${failed}`);
if (failed) { console.log(problems.slice(0, 20).join("\n")); process.exit(1); }
console.log("ALL TESTS PASSED");
