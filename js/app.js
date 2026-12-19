/* 美国与全球真实地址生成器 - 核心逻辑（全功能增强版 v2.0）
 * 数据：js/data/core_us.js（首屏 US + 36国索引，~251KB）+ js/data/cc/{CC}.json 按需加载
 *       file:// 离线打开时自动回退 js/countries_data.js
 * 模块：js/names.js（36国语料）+ js/cc_core.js（15品牌卡号/银行/PRNG）+ js/id_core.js（证件号/时区/沙箱卡/导出）
 */
(function () {
  "use strict";

  const DATA = window.ADDR_COUNTRIES || (window.ADDR_COUNTRIES = {});
  const STATS_MAP = window.ADDR_COUNTRY_STATS || {};
  const N = window.ADDR_NAMES;
  const META = N.COUNTRIES;
  const LOCALES = N.LOCALES;
  const CC = window.CC_CORE;
  const ID = window.ID_CORE;
  const GEN = window.GEN_CORE;
  const QR = window.QR_CORE;

  const $ = (id) => document.getElementById(id);
  const RNG = window.__ADDR_RNG || (window.__ADDR_RNG = { rng: Math.random });
  const rngf = () => RNG.rng();
  const coin = (p) => (RNG.rng() < (p === undefined ? 0.5 : p));
  const rand = (arr) => arr[Math.floor(RNG.rng() * arr.length)];
  const rint = (min, max) => Math.floor(RNG.rng() * (max - min + 1)) + min;
  const H = { ri: rint, dg: (n) => { let s = ""; for (let i = 0; i < n; i++) s += rint(0, 9); return s; }, rand, coin };
  const flagOf = (cc) => String.fromCodePoint(...[...cc.toUpperCase()].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65));

  function makeShortSeed() {
    return GEN.makeShortSeed(Math.random);
  }

  /* ================= i18n 字典 ================= */
  const I18N = {
    zh: {
      "doc.title": "真实地址生成器 - 随机生成真实多国地址、账单表单与数字指纹",
      "brand": "真实地址生成器",
      "nav.home": "首页", "nav.about": "关于", "nav.api": "API指南", "nav.faq": "常见问题", "nav.lang": "语言",
      "nav.fav": "收藏夹", "nav.hist": "历史记录", "nav.batch": "批量生成", "nav.install": "安装应用",
      "hero.badge": "生成真实格式地址，包含街道、城市、地区、邮编与数字指纹",
      "hero.title": "真实地址生成器",
      "hero.sub": "全球36国真实住宅与商业地址 · 智能IP归属地匹配 · 账单表单与一键填表 · 开发与沙箱测试",
      "hero.f1": "内置36国真实城市/邮编（按需加载提速74%）",
      "hero.f_ip": "支持根据代理IP智能匹配同区域真实地址与时区",
      "hero.f2": "Google账单表单对齐 + 一键填表书签 + 合规证件号",
      "hero.f3": "Google Maps / 高德 / OSM 引擎与 15 品牌沙箱卡",
      "hero.cardTitle": "地址信息", "hero.states": "可用州", "hero.cities": "可用城市",
      "hero.country": "国家/地区", "hero.randomCountry": "随机国家",
      "ip.title": "IP 区域预选生成",
      "ip.desc": "智能解析当前代理/公网 IP 或手动输入 IPv4/IPv6，自动匹配同城同省真实地址",
      "ip.detect": "识别当前 IP",
      "ip.placeholder": "输入 IPv4 或 IPv6 地址（留空直接识别当前网络出口）",
      "ip.gen": "按 IP 区域生成",
      "card.basic": "基本信息", "card.addr": "地址信息", "card.job": "就业与财务信息",
      "card.digital": "网络与数字指纹",
      "card.credit": "信用卡测试信息", "card.map": "地图位置", "card.quick": "快速操作",
      "card.filter": "筛选选项", "card.hot": "热门城市", "card.billing": "账单地址表单",
      "billing.firstName": "First name 名", "billing.lastName": "Last name 姓",
      "billing.address": "Billing address 账单地址", "billing.city": "City 城市",
      "billing.state": "State/Province 州/省",
      "billing.country": "Country/Region 国家/地区",
      "billing.gst": "GSTIN (optional) 税号（可选）",
      "billing.bookmarklet": "⚡ 一键填表书签",
      "billing.fill": "一键填入", "billing.filled": "表单已按当前信息填入",
      "billing.copyForm": "复制整张表单", "billing.copyBlock": "复制地址块",
      "billing.hint": "点击任意字段可直接复制；顺序与 Google 账单地址表单一致，可逐格粘贴。",
      "billing.tipZip": "邮编（Google 表单中按国家显示 ZIP / PIN / Postal code）",
      "billing.tipGst": "GSTIN 为按格式随机生成的虚构税号，仅用于表单格式校验",
      "f.fullName": "全名：", "f.gender": "性别：", "f.dob": "生日：", "f.age": "年龄：",
      "f.zodiac": "星座：", "f.nationalId": "证件号：", "f.title": "称谓：", "f.hair": "头发颜色：",
      "f.blood": "血型：", "f.body": "身材/BMI：", "f.edu": "最高学历：",
      "f.occupation": "职业：", "f.company": "公司：", "f.dept": "部门/性质：",
      "f.salary": "预估月薪：", "f.account": "银行账户：", "f.trans": "模拟交易：",
      "f.username": "用户名：", "f.password": "强密码：", "f.secQ": "密保问题：",
      "f.secA": "密保答案：", "f.timezone": "时区：", "f.acceptLang": "语言头：", "f.currency": "货币：",
      "f.os": "操作系统：", "f.ua": "User-Agent：",
      "f.docIp": "虚拟 IP：", "f.mac": "MAC 地址：", "f.uuid": "UUID：", "f.url": "个人主页：",
      "f.country": "国家：", "f.street": "街道：", "f.city": "城市：", "f.zip": "邮编：",
      "f.phone": "电话：", "f.email": "邮箱：", "f.fullAddr": "单行地址：",
      "f.cardType": "卡片组织：", "f.cardNumber": "卡号：", "f.cardExpiry": "有效期：", "f.cardCvv": "安全码：",
      "f.bankAccount": "银行账号：", "f.swift": "SWIFT/BIC：",
      "phone.local": "本地", "phone.digits": "纯数字",
      "seed.title": "Seed 可复现种子", "seed.share": "复制分享链接", "seed.placeholder": "输入 Seed 复现相同身份", "seed.apply": "复现",
      "cval.title": "综合校验器", "cval.tabCard": "信用卡 (Luhn / IIN)", "cval.tabId": "证件号 / IBAN / 邮编",
      "cval.placeholder": "输入卡号（可含空格，12-19 位）", "cval.check": "校验",
      "cval.valid": "✓ 有效卡号", "cval.invalid": "✗ 无效卡号", "cval.brand": "品牌", "cval.unknown": "未识别品牌",
      "cval.hint": "基于 Luhn 算法与 IIN 号段识别卡组织", "cval.copied": "已复制!",
      "idval.auto": "自动识别", "idval.cnId": "中国 18 位身份证", "idval.postal": "当前国家邮编",
      "idval.placeholder": "输入 IBAN、各国证件号或邮编进行校验",
      "idval.useNat": "填入当前证件号", "idval.useBank": "填入当前银行账号/IBAN", "idval.useZip": "填入当前邮编",
      "idval.hint": "纯本地算法校验：支持 ISO 7064 Mod 97-10 (IBAN)、GB 11643 (中国身份证)、Luhn、双 MOD 11 及 36 国邮编格式",
      "reroll.profile": "换身份", "reroll.addr": "换地址", "reroll.card": "换卡",
      "flt.emailDomain": "自定义邮箱域名（可选）", "flt.emailDomainPh": "如 yourdomain.com（留空随机）",
      "flt.unit": "美国地址附加公寓/单元号", "flt.unitHint": "启用后部分美国地址追加 Apt/Suite/Unit 单元号，更贴近真实账单地址",
      "flt.zip4": "美国邮编使用 9 位 ZIP+4", "flt.zip4Hint": "默认输出标准 5 位邮编（兼容性最高），勾选后输出 ZIP+4 格式",
      "addr.native": "原语言", "addr.en": "English (拼音)", "addr.zh": "中文对照",
      "map.cfgAmap": "⚙ 配置高德 Key", "map.openGmaps": "在 Google Maps 中查看 ↗", "map.openAmap": "在高德地图查看 ↗",
      "q.copyAll": "复制全部", "q.copyCompact": "复制精简 8 项", "q.random": "随机生成 (Space)", "q.taxFree": "随机免税地址",
      "q.fav": "收藏此地址", "q.batch": "批量生成与导出", "q.export": "JSON", "q.exportCsv": "CSV", "q.snippets": "代码", "q.regen": "重新生成",
      "q.taxFreeTip": "当前国家不支持免税地址（仅美国支持 AK/DE/MT/NH/OR）",
      "flt.state": "选择州", "flt.city": "选择城市", "flt.anyState": "-- 搜索或选择州/省 --", "flt.anyCity": "-- 搜索或选择城市 --",
      "flt.house": "仅生成包含门牌号的地址", "flt.houseHint": "启用后生成街道地址中包含数字的地址（如：123 Main St）",
      "flt.osm": "使用 OpenStreetMap 真实街道名", "flt.osmHint": "启用后联网查询所选城市的真实街道名（如谷歌地图所示），失败时自动回退内置街道库",
      "hot.collapse": "✓ 收起列表", "hot.expand": "▸ 展开列表",
      "toast.copied": "已复制", "toast.copyAll": "已复制全部信息", "toast.copyCompact": "已复制精简 8 项信息", "toast.exported": "JSON 已导出",
      "toast.rerolled": "已局部刷新该区块",
      "toast.exportedCsv": "CSV 已导出", "toast.exportedSql": "SQL 已导出", "toast.exportedMd": "Markdown 已导出",
      "toast.copyFail": "复制失败，请手动复制", "toast.favAdded": "⭐ 已加入收藏夹", "toast.favRemoved": "已从收藏夹移除",
      "toast.ipSuccess": "✓ 已按 IP 归属匹配区域并生成地址", "toast.ipFail": "IP 区域解析失败，请检查网络或更换 IP",
      "toast.shareCopied": "✓ 已复制可复现分享链接", "toast.locked": "🔒 字段已锁定", "toast.unlocked": "🔓 字段已解锁",
      "toast.loadingCc": "正在按需加载该国家数据…", "toast.loadCcFail": "加载国家数据失败，请重试",
      "cgen.title": "信用卡批量生成器", "cgen.type": "卡片组织：", "cgen.count": "生成数量：", "cgen.generate": "生成",
      "cgen.modeRandom": "随机 Luhn 生成", "cgen.modeSandbox": "支付网关沙箱卡 (Stripe / Braintree / Adyen)",
      "sandbox.hint": "点击任意卡号直接复制 · 均为官方沙箱联调专用测试卡",
      "cgen.cvv": "CVV:", "cgen.valid": "有效期：", "cgen.copied": "已复制!", "cgen.clickCopy": "点击复制",
      "cgen.errType": "卡片组织无效", "cgen.errMax": "一次最多只能生成 10 张信用卡", "cgen.errMin": "请至少生成 1 张信用卡",
      "cgen.note": "卡号按 Luhn 校验位算法生成，有效期 1-5 年、随机持卡人姓名与 CVV，未关联任何金融机构，仅用于开发测试。",
      "cgen.copyAll": "复制全部", "cgen.exportCsv": "导出 CSV", "cgen.copiedAll": "已复制全部卡片信息", "cgen.exported": "卡号 CSV 已导出", "cgen.empty": "请先生成信用卡",
      "src.osm": "街道来源：OpenStreetMap 真实街道（该城市已缓存 {n} 条街道）",
      "src.pool": "街道来源：内置街道库（OSM 查询中/不可用，重新生成可获取真实街道）",
      "src.jp": "街道来源：日本街区式编号（丁目-番-号）",
      "map.amapKeyHint": "<b>高德地图 Key 未配置</b><br>点击下方「⚙ 配置高德 Key」输入你的高德 Web 服务 Key（仅存于本机浏览器），<br>或切换至 Google Maps / OpenStreetMap 引擎。",
      "update.btn": "更新数据", "update.version": "数据版本",
      "foot.disclaimer": "本工具生成的所有身份信息、地址、电话、邮箱、证件号、卡号及网络指纹均为随机虚构数据，仅供软件开发、表单测试与沙箱联调使用，请勿用于伪造身份或其他非法用途。",
      "foot.src": "数据来源：GeoNames (CC BY 4.0)、US Census ZCTA Gazetteer、OpenStreetMap (ODbL)",
      "modal.about": "关于本工具", "modal.api": "API 使用指南", "modal.faq": "常见问题", "modal.update": "更新数据",
      "modal.fav": "已收藏地址", "modal.hist": "最近生成历史", "modal.batch": "批量地址生成器",
      "modal.amap": "配置高德地图 Key", "modal.bookmarklet": "⚡ 一键填表书签 & 浏览器扩展", "modal.snippets": "开发者代码片段",
      "labels": {
        fullName: "全名", gender: "性别", dob: "生日", age: "年龄", zodiac: "星座", nationalId: "证件号", secondaryId: "税号",
        title: "称谓", hair: "头发颜色", bloodType: "血型", bodyStats: "身材/BMI", education: "最高学历",
        occupation: "职业", company: "公司", department: "部门", salary: "预估月薪", accountDisplayName: "银行账户",
        transactionDesc: "模拟交易", username: "用户名", password: "强密码", securityQuestion: "密保问题",
        securityAnswer: "密保答案", timezone: "时区", acceptLanguage: "语言头", currency: "货币",
        os: "操作系统", userAgent: "User-Agent", docIp: "虚拟 IP", macAddress: "MAC 地址", uuid: "UUID",
        personalUrl: "个人主页", country: "国家", street: "街道", city: "城市", state: "州", stateFull: "州全名",
        zip: "邮编", phone: "电话", email: "邮箱", fullAddress: "完整地址", cardType: "卡片组织", cardNumber: "卡号",
        cardExpiry: "有效期", cardCvv: "安全码", bankAccount: "银行账号", swift: "SWIFT/BIC"
      }
    },
    en: {
      "doc.title": "Realistic Address Generator - Worldwide Address, Billing Form & Digital Fingerprint",
      "brand": "Address Generator",
      "nav.home": "Home", "nav.about": "About", "nav.api": "API Guide", "nav.faq": "FAQ", "nav.lang": "Language",
      "nav.fav": "Favorites", "nav.hist": "History", "nav.batch": "Batch Gen", "nav.install": "Install App",
      "hero.badge": "Realistic worldwide identities, residential addresses & digital fingerprints",
      "hero.title": "Realistic Address Generator",
      "hero.sub": "Real 36-country residential & business addresses · IP geo-targeting · Auto-fill Bookmarklet · Sandbox testing",
      "hero.f1": "Real cities & postal codes across 36 countries (on-demand loading)",
      "hero.f_ip": "Smart geo-targeting matching IP region, timezone & locale",
      "hero.f2": "Google Billing Form + Auto-fill Bookmarklet + Valid-format IDs",
      "hero.f3": "Google Maps / AMap / OSM + 15-brand & Gateway Sandbox cards",
      "hero.cardTitle": "Address Info", "hero.states": "States", "hero.cities": "Cities",
      "hero.country": "Country/Region", "hero.randomCountry": "Random country",
      "ip.title": "IP Region Geo-Targeting",
      "ip.desc": "Resolve current proxy/client IP or enter custom IPv4/IPv6 to match local addresses",
      "ip.detect": "Use Current IP",
      "ip.placeholder": "Enter IPv4 or IPv6 (leave blank to auto-detect current exit IP)",
      "ip.gen": "Generate by IP",
      "card.basic": "Basic Profile", "card.addr": "Address Info", "card.job": "Employment & Finance",
      "card.digital": "Digital Persona & Security",
      "card.credit": "Test Card Info", "card.map": "Map Location", "card.quick": "Quick Actions",
      "card.filter": "Filter Options", "card.hot": "Popular Cities", "card.billing": "Billing Address Form",
      "billing.firstName": "First name", "billing.lastName": "Last name",
      "billing.address": "Billing address", "billing.city": "City",
      "billing.state": "State/Province",
      "billing.country": "Country/Region",
      "billing.gst": "GSTIN (optional)",
      "billing.bookmarklet": "⚡ Auto-fill Bookmarklet",
      "billing.fill": "Fill form", "billing.filled": "Form filled from current record",
      "billing.copyForm": "Copy whole form", "billing.copyBlock": "Copy address block",
      "billing.hint": "Click any field to copy it; the field order matches the Google billing address form.",
      "billing.tipZip": "Postal code (shown as ZIP / PIN / Postal code depending on country)",
      "billing.tipGst": "GSTIN is a randomly generated fictional tax number for form testing",
      "f.fullName": "Full Name:", "f.gender": "Gender:", "f.dob": "Birthday:", "f.age": "Age:",
      "f.zodiac": "Zodiac:", "f.nationalId": "National ID:", "f.title": "Title:", "f.hair": "Hair Color:",
      "f.blood": "Blood Type:", "f.body": "Body/BMI:", "f.edu": "Education:",
      "f.occupation": "Occupation:", "f.company": "Company:", "f.dept": "Department:",
      "f.salary": "Salary:", "f.account": "Account:", "f.trans": "Transaction:",
      "f.username": "Username:", "f.password": "Password:", "f.secQ": "Security Q:",
      "f.secA": "Security A:", "f.timezone": "Timezone:", "f.acceptLang": "Accept-Lang:", "f.currency": "Currency:",
      "f.os": "OS:", "f.ua": "User-Agent:",
      "f.docIp": "Mock IP:", "f.mac": "MAC Address:", "f.uuid": "UUID:", "f.url": "Profile URL:",
      "f.country": "Country:", "f.street": "Street:", "f.city": "City:", "f.zip": "Postal Code:",
      "f.phone": "Phone:", "f.email": "Email:", "f.fullAddr": "Single Line:",
      "f.cardType": "Card Network:", "f.cardNumber": "Card No.:", "f.cardExpiry": "Expires:", "f.cardCvv": "CVV:",
      "f.bankAccount": "Bank Account:", "f.swift": "SWIFT/BIC:",
      "phone.local": "Local", "phone.digits": "Digits",
      "seed.title": "Reproducible Seed", "seed.share": "Share Link", "seed.placeholder": "Enter seed to reproduce", "seed.apply": "Apply",
      "cval.title": "All-in-One Validator", "cval.tabCard": "Card (Luhn / IIN)", "cval.tabId": "ID / IBAN / Postal",
      "cval.placeholder": "Enter card number (12-19 digits, spaces allowed)", "cval.check": "Validate",
      "cval.valid": "✓ Valid card number", "cval.invalid": "✗ Invalid card number", "cval.brand": "Brand", "cval.unknown": "Unknown brand",
      "cval.hint": "Luhn check + IIN range brand detection", "cval.copied": "Copied!",
      "idval.auto": "Auto Detect", "idval.cnId": "China 18-digit ID", "idval.postal": "Current Country Postal",
      "idval.placeholder": "Enter IBAN, National ID, or Postal Code",
      "idval.useNat": "Use Current ID", "idval.useBank": "Use Current Bank/IBAN", "idval.useZip": "Use Current Postal",
      "idval.hint": "Local checksum validation: ISO 7064 Mod 97-10 (IBAN), GB 11643 (CN ID), Luhn, Dual MOD 11 & 36-country postal rules",
      "reroll.profile": "Reroll", "reroll.addr": "Reroll", "reroll.card": "Reroll",
      "flt.emailDomain": "Custom Email Domain (optional)", "flt.emailDomainPh": "e.g. yourdomain.com (blank = random)",
      "flt.unit": "Add apartment/unit number (US)", "flt.unitHint": "Some US addresses get an Apt/Suite/Unit suffix, closer to real billing addresses",
      "flt.zip4": "Use 9-digit ZIP+4 (US)", "flt.zip4Hint": "Defaults to standard 5-digit ZIP for best form compatibility",
      "addr.native": "Native", "addr.en": "English (Pinyin)", "addr.zh": "Chinese",
      "map.cfgAmap": "⚙ AMap Key", "map.openGmaps": "Open in Google Maps ↗", "map.openAmap": "Open in AMap ↗",
      "q.copyAll": "Copy All", "q.copyCompact": "Copy Top 8", "q.random": "Random Generate (Space)", "q.taxFree": "Random Tax-Free Address",
      "q.fav": "Bookmark", "q.batch": "Batch Generator", "q.export": "JSON", "q.exportCsv": "CSV", "q.snippets": "Code", "q.regen": "Regenerate",
      "q.taxFreeTip": "Tax-free states not supported for this country (US only: AK/DE/MT/NH/OR)",
      "flt.state": "Select State", "flt.city": "Select City", "flt.anyState": "-- Search or Select Region --", "flt.anyCity": "-- Search or Select City --",
      "flt.house": "Only addresses with house numbers", "flt.houseHint": "Generate street addresses containing a number (e.g. 123 Main St)",
      "flt.osm": "Use OpenStreetMap real street names", "flt.osmHint": "Fetch real street names of the selected city online; falls back to the built-in pool on failure",
      "hot.collapse": "✓ Collapse list", "hot.expand": "▸ Expand list",
      "toast.copied": "Copied", "toast.copyAll": "All info copied", "toast.copyCompact": "Compact 8 fields copied", "toast.exported": "JSON exported",
      "toast.rerolled": "Section rerolled",
      "toast.exportedCsv": "CSV exported", "toast.exportedSql": "SQL exported", "toast.exportedMd": "Markdown exported",
      "toast.copyFail": "Copy failed, please copy manually", "toast.favAdded": "⭐ Added to favorites", "toast.favRemoved": "Removed from favorites",
      "toast.ipSuccess": "✓ Generated address matching detected IP region", "toast.ipFail": "Failed to resolve IP location",
      "toast.shareCopied": "✓ Shareable seed link copied", "toast.locked": "🔒 Field locked", "toast.unlocked": "🔓 Field unlocked",
      "toast.loadingCc": "Loading country data…", "toast.loadCcFail": "Failed to load country data",
      "cgen.title": "Credit Card Generator", "cgen.type": "Card Type:", "cgen.count": "Number of Cards:", "cgen.generate": "Generate",
      "cgen.modeRandom": "Random Luhn Generator", "cgen.modeSandbox": "Gateway Sandbox Cards (Stripe / Braintree / Adyen)",
      "sandbox.hint": "Click any card to copy · Official sandbox testing numbers",
      "cgen.cvv": "CVV:", "cgen.valid": "Valid Thru:", "cgen.copied": "Copied!", "cgen.clickCopy": "Click to copy",
      "cgen.errType": "Invalid card type selected.", "cgen.errMax": "You can generate a maximum of 10 credit cards at a time.", "cgen.errMin": "Please enter at least 1 card to generate",
      "cgen.note": "Numbers are generated with Luhn's algorithm, expiry 1-5 years from today, dummy cardholder names and CVV (Amex 4-digit CID). NOT connected to any financial institution — for development & testing only.",
      "cgen.copyAll": "Copy All", "cgen.exportCsv": "Export CSV", "cgen.copiedAll": "All cards copied", "cgen.exported": "Cards CSV exported", "cgen.empty": "Generate some cards first",
      "src.osm": "Street source: OpenStreetMap real streets ({n} cached for this city)",
      "src.pool": "Street source: built-in street pool (OSM pending/unavailable, regenerate to try again)",
      "src.jp": "Street source: Japanese district-block format (chome-ban-go)",
      "map.amapKeyHint": "<b>AMap key not configured</b><br>Click <b>⚙ AMap Key</b> below to save your AMap Web key locally in this browser,<br>or switch to Google Maps / OpenStreetMap.",
      "update.btn": "Update data", "update.version": "Data version",
      "foot.disclaimer": "All names, addresses, phone numbers, emails, IDs, card numbers and network fingerprints are fictional, for development and testing only.",
      "foot.src": "Data sources: GeoNames (CC BY 4.0), US Census ZCTA Gazetteer, OpenStreetMap (ODbL)",
      "modal.about": "About", "modal.api": "API Guide", "modal.faq": "FAQ", "modal.update": "Update Data",
      "modal.fav": "Saved Favorites", "modal.hist": "Recent History", "modal.batch": "Batch Address Generator",
      "modal.amap": "Configure AMap Key", "modal.bookmarklet": "⚡ Auto-fill Bookmarklet & Extension", "modal.snippets": "Developer Code Snippets",
      "labels": {
        fullName: "Full Name", gender: "Gender", dob: "Birthday", age: "Age", zodiac: "Zodiac", nationalId: "National ID", secondaryId: "Tax ID",
        title: "Title", hair: "Hair Color", bloodType: "Blood Type", bodyStats: "Body/BMI", education: "Education",
        occupation: "Occupation", company: "Company", department: "Department", salary: "Salary", accountDisplayName: "Account",
        transactionDesc: "Transaction", username: "Username", password: "Password", securityQuestion: "Security Question",
        securityAnswer: "Security Answer", timezone: "Timezone", acceptLanguage: "Accept-Language", currency: "Currency",
        os: "OS", userAgent: "User-Agent", docIp: "Mock IP", macAddress: "MAC Address", uuid: "UUID",
        personalUrl: "Profile URL", country: "Country", street: "Street", city: "City", state: "State", stateFull: "State Name",
        zip: "ZIP", phone: "Phone", email: "Email", fullAddress: "Full Address", cardType: "Card Type", cardNumber: "Card No.",
        cardExpiry: "Expires", cardCvv: "CVV", bankAccount: "Bank Account", swift: "SWIFT/BIC"
      }
    }
  };

  /* Track B 新增 i18n 键（中英双语） */
  Object.assign(I18N.zh, {
    "seed.qr": "二维码",
    "preset.title": "场景化预设",
    "preset.save": "保存当前配置为预设",
    "preset.saved": "✓ 已保存自定义预设",
    "preset.deleted": "已删除自定义预设",
    "preset.applied": "✓ 已应用预设：",
    "preset.savePrompt": "给这个预设起个名字（留空则自动命名）",
    "preset.deleteConfirm": "确认删除这个自定义预设？",
    "preset.mine": "自定义",
    "flt.emailAlias": "邮箱 +alias 子地址标签（可选）",
    "flt.emailAliasPh": "如 us01（Gmail 生成 name+us01@gmail.com）",
    "offline.cacheAll": "离线缓存 36 国数据",
    "offline.idle": "未检查离线缓存",
    "offline.checking": "正在查询离线缓存…",
    "offline.progress": "正在缓存离线数据：{done}/{total}（失败 {failed}）",
    "offline.done": "✓ 离线缓存完成：{done}/{total}（失败 {failed}）",
    "offline.cached": "已缓存 {cached}/{total} 个国家数据",
    "offline.caching": "正在缓存…",
    "offline.unsupported": "当前环境未启用 Service Worker，无法离线缓存",
    "offline.ready": "当前离线缓存：已缓存 {cached}/{total} 国",
    "cgen.bin": "自定义 BIN 前缀（6-8 位）",
    "cgen.binGenerate": "按 BIN 生成",
    "cgen.binInvalid": "请输入 6-8 位数字 BIN 前缀",
    "cgen.binHint": "补全卡号并通过 Luhn 校验，自动识别卡组织",
    "qr.title": "二维码",
    "qr.tabShare": "分享链接 QR",
    "qr.tabVcard": "vCard 联系人 QR",
    "qr.shareHint": "扫码即可在另一台设备打开当前 Seed 的可复现链接",
    "qr.vcardHint": "扫码即可将当前身份保存为联系人名片",
    "qr.downloadSvg": "下载 SVG",
    "qr.copied": "✓ 已复制二维码内容",
    "qr.noData": "暂无数据，请先生成身份",
    "qr.downloaded": "SVG 已下载",
    "batch.scope": "国家范围：",
    "batch.scopeCurrent": "当前国家",
    "batch.scopeMulti": "多国家混合（随机覆盖多国）",
    "batch.vcard": "下载 vCard (.vcf)",
    "batch.playwright": "下载 Playwright Fixture",
    "batch.copyPw": "复制 Fixture",
    "batch.pwCopied": "✓ 已复制 Playwright Fixture",
    "batch.vcardExported": "vCard 已导出",
    "batch.pwExported": "Playwright Fixture 已导出",
    "batch.multiHint": "多国家混合会对每个随机国家按需加载数据后生成",
    "card.vcard": "下载 vCard (.vcf)",
    "toast.vcard": "✓ vCard 已下载",
    "cval.tabPostal": "邮编校验 (36国)",
    "cval.tabPhone": "电话 E.164",
    "postal.placeholder": "输入邮编，例如 10001 / SW1A 1AA / K1A 0B1",
    "postal.useZip": "填入当前邮编",
    "postal.hint": "覆盖全部 36 国邮编正则校验，并给出格式提示",
    "postal.expected": "期望格式：",
    "phone.placeholder": "输入电话号码，例如 +1 212 555 0123 / 13800138000",
    "phone.usePhone": "填入当前电话",
    "phone.hint": "覆盖全部 36 国电话格式校验并输出标准 E.164",
    "phone.e164": "E.164：",
    "phone.digitsLabel": "纯数字：",
    "phone.expected": "期望格式："
  });
  Object.assign(I18N.en, {
    "seed.qr": "QR Code",
    "preset.title": "Scenario Presets",
    "preset.save": "Save current config as preset",
    "preset.saved": "✓ Custom preset saved",
    "preset.deleted": "Custom preset deleted",
    "preset.applied": "✓ Preset applied: ",
    "preset.savePrompt": "Name this preset (leave empty for auto name)",
    "preset.deleteConfirm": "Delete this custom preset?",
    "preset.mine": "Custom",
    "flt.emailAlias": "Email +alias sub-address tag (optional)",
    "flt.emailAliasPh": "e.g. us01 (Gmail becomes name+us01@gmail.com)",
    "offline.cacheAll": "Cache all 36 countries offline",
    "offline.idle": "Offline cache not checked",
    "offline.checking": "Checking offline cache…",
    "offline.progress": "Caching offline data: {done}/{total} (failed {failed})",
    "offline.done": "✓ Offline cache complete: {done}/{total} (failed {failed})",
    "offline.cached": "{cached}/{total} countries cached",
    "offline.caching": "Caching…",
    "offline.unsupported": "Service Worker is not available here; offline caching is disabled",
    "offline.ready": "Offline cache: {cached}/{total} countries cached",
    "cgen.bin": "Custom BIN prefix (6-8 digits)",
    "cgen.binGenerate": "Generate by BIN",
    "cgen.binInvalid": "Enter a 6-8 digit BIN prefix",
    "cgen.binHint": "Completes the number, passes Luhn, auto-detects the card brand",
    "qr.title": "QR Code",
    "qr.tabShare": "Share Link QR",
    "qr.tabVcard": "vCard Contact QR",
    "qr.shareHint": "Scan to open the reproducible Seed link on another device",
    "qr.vcardHint": "Scan to save the current identity as a contact card",
    "qr.downloadSvg": "Download SVG",
    "qr.copied": "✓ QR content copied",
    "qr.noData": "Generate an identity first",
    "qr.downloaded": "SVG downloaded",
    "batch.scope": "Country scope:",
    "batch.scopeCurrent": "Current country",
    "batch.scopeMulti": "Multi-country mix (random countries)",
    "batch.vcard": "Download vCard (.vcf)",
    "batch.playwright": "Download Playwright Fixture",
    "batch.copyPw": "Copy Fixture",
    "batch.pwCopied": "✓ Playwright Fixture copied",
    "batch.vcardExported": "vCard exported",
    "batch.pwExported": "Playwright Fixture exported",
    "batch.multiHint": "Multi-country mix loads each random country's dataset on demand",
    "card.vcard": "Download vCard (.vcf)",
    "toast.vcard": "✓ vCard downloaded",
    "cval.tabPostal": "Postal Code (36 countries)",
    "cval.tabPhone": "Phone E.164",
    "postal.placeholder": "Postal code, e.g. 10001 / SW1A 1AA / K1A 0B1",
    "postal.useZip": "Use current postal code",
    "postal.hint": "Validates postal codes for all 36 countries and shows the expected format",
    "postal.expected": "Expected: ",
    "phone.placeholder": "Phone number, e.g. +1 212 555 0123 / 13800138000",
    "phone.usePhone": "Use current phone",
    "phone.hint": "Validates phone format for all 36 countries and outputs E.164",
    "phone.e164": "E.164: ",
    "phone.digitsLabel": "Digits: ",
    "phone.expected": "Expected: "
  });

  let lang = localStorage.getItem("addr_lang") || "zh";
  const t = (k) => (I18N[lang] && I18N[lang][k]) || I18N.zh[k] || k;

  /* ================= 工具函数 ================= */
  function digits(n) {
    let s = "";
    for (let i = 0; i < n; i++) s += rint(0, 9);
    return s;
  }

  function ascii(s) {
    return GEN.ascii(s);
  }

  function makePassword() {
    const u = "ABCDEFGHJKLMNPQRSTUVWXYZ";
    const l = "abcdefghijkmnopqrstuvwxyz";
    const d = "23456789";
    const s = "!@#$%^&*";
    let p = [rand(u), rand(u), rand(l), rand(l), rand(l), rand(d), rand(d), rand(s), rand(u), rand(l), rand(d), rand(s)];
    for (let i = p.length - 1; i > 0; i--) {
      const j = rint(0, i);
      [p[i], p[j]] = [p[j], p[i]];
    }
    return p.join("");
  }

  function makeUuid() {
    return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, function (c) {
      const r = Math.floor(RNG.rng() * 16) | 0, v = c === "x" ? r : (r & 0x3 | 0x8);
      return v.toString(16);
    });
  }

  function makeMac() {
    const hex = "0123456789ABCDEF";
    const pair = () => hex[rint(0, 15)] + hex[rint(0, 15)];
    return `${pair()}:${pair()}:${pair()}:${pair()}:${pair()}:${pair()}`;
  }

  function getZodiac(m, d) {
    const list = N.ZODIAC_SIGNS || [];
    for (const z of list) {
      if ((m === z.m1 && d >= z.d1) || (m === z.m2 && d <= z.d2)) {
        return lang === "zh" ? `${z.zh} (${z.en})` : `${z.en} (${z.zh})`;
      }
    }
    return lang === "zh" ? "天蝎座 (Scorpio)" : "Scorpio (天蝎座)";
  }

  /* ================= 火星坐标转换 (WGS-84 -> GCJ-02) ================= */
  function transformLat(x, y) {
    let ret = -100.0 + 2.0 * x + 3.0 * y + 0.2 * y * y + 0.1 * x * y + 0.2 * Math.sqrt(Math.abs(x));
    ret += (20.0 * Math.sin(6.0 * x * Math.PI) + 20.0 * Math.sin(2.0 * x * Math.PI)) * 2.0 / 3.0;
    ret += (20.0 * Math.sin(y * Math.PI) + 40.0 * Math.sin(y / 3.0 * Math.PI)) * 2.0 / 3.0;
    ret += (160.0 * Math.sin(y / 12.0 * Math.PI) + 320 * Math.sin(y * Math.PI / 30.0)) * 2.0 / 3.0;
    return ret;
  }
  function transformLon(x, y) {
    let ret = 300.0 + x + 2.0 * y + 0.1 * x * x + 0.1 * x * y + 0.1 * Math.sqrt(Math.abs(x));
    ret += (20.0 * Math.sin(6.0 * x * Math.PI) + 20.0 * Math.sin(2.0 * x * Math.PI)) * 2.0 / 3.0;
    ret += (20.0 * Math.sin(x * Math.PI) + 40.0 * Math.sin(x / 3.0 * Math.PI)) * 2.0 / 3.0;
    ret += (150.0 * Math.sin(x / 12.0 * Math.PI) + 300.0 * Math.sin(x / 30.0 * Math.PI)) * 2.0 / 3.0;
    return ret;
  }
  function wgs84ToGcj02(lat, lng) {
    const a = 6378245.0, ee = 0.00669342162296594323;
    if (lng < 72.004 || lng > 137.8347 || lat < 0.8293 || lat > 55.8271) return [lat, lng];
    let dLat = transformLat(lng - 105.0, lat - 35.0);
    let dLng = transformLon(lng - 105.0, lat - 35.0);
    const radLat = lat / 180.0 * Math.PI;
    let magic = Math.sin(radLat);
    magic = 1 - ee * magic * magic;
    const sqrtMagic = Math.sqrt(magic);
    dLat = (dLat * 180.0) / ((a * (1 - ee)) / (magic * sqrtMagic) * Math.PI);
    dLng = (dLng * 180.0) / (a / sqrtMagic * Math.cos(radLat) * Math.PI);
    return [lat + dLat, lng + dLng];
  }

  /* ================= 按需国家数据加载（支持 HTTP 拆包 + file:// 全量回退） ================= */
  function normalizeCountryData(cc, payload) {
    if (!payload) return payload;
    const R = payload.regions || {};
    Object.keys(R).forEach((k) => {
      if (!R[k].n) R[k].n = (cc === "US" && N.US_STATES[k] && N.US_STATES[k].name) ? N.US_STATES[k].name : k;
    });
    return payload;
  }

  Object.keys(DATA).forEach((cc) => normalizeCountryData(cc, DATA[cc]));

  let fullBundlePromise = null;
  const ccLoading = {};

  function loadFullBundleFallback() {
    if (fullBundlePromise) return fullBundlePromise;
    fullBundlePromise = new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = "js/countries_data.js?v=20261205a";
      s.onload = () => {
        const loaded = window.ADDR_COUNTRIES || {};
        Object.keys(loaded).forEach((cc) => {
          DATA[cc] = normalizeCountryData(cc, loaded[cc]);
        });
        resolve(DATA);
      };
      s.onerror = () => reject(new Error("fallback bundle failed"));
      document.head.appendChild(s);
    });
    return fullBundlePromise;
  }

  async function ensureCountryData(cc) {
    if (DATA[cc]) return DATA[cc];
    if (ccLoading[cc]) return ccLoading[cc];
    const isHttp = location.protocol === "http:" || location.protocol === "https:";
    ccLoading[cc] = (async () => {
      if (isHttp) {
        try {
          const res = await fetchWithTimeout(`js/data/cc/${encodeURIComponent(cc)}.json?v=20261205a`, {}, 8000);
          if (res.ok) {
            const payload = await res.json();
            DATA[cc] = normalizeCountryData(cc, payload);
            return DATA[cc];
          }
        } catch (e) { /* 回退全量包 */ }
      }
      await loadFullBundleFallback();
      if (!DATA[cc]) throw new Error("country not found: " + cc);
      return DATA[cc];
    })().finally(() => { delete ccLoading[cc]; });
    return ccLoading[cc];
  }

  /* ================= 账单地址表单辅助 ================= */
  const ZIP_LABELS = {
    US: "ZIP code", CA: "Postal code", GB: "Postcode", IE: "Eircode",
    IN: "PIN code", JP: "Postal code", CN: "Postal code", KR: "Postal code",
    BR: "CEP", MX: "Postal code", AR: "Postal code", CL: "Postal code",
    DE: "Postal code", FR: "Postal code", IT: "Postal code", ES: "Postal code",
    PT: "Postal code", NL: "Postal code", BE: "Postal code", AT: "Postal code",
    CH: "Postal code", PL: "Postal code", SE: "Postal code", NO: "Postal code",
    DK: "Postal code", RU: "Postal code", TR: "Postal code",
    MY: "Postcode", ID: "Postal code", TH: "Postal code", PH: "Postal code",
    AE: "Postal code", ZA: "Postal code", NZ: "Postcode", AU: "Postcode",
    CO: "Postal code"
  };

  const GST_COUNTRIES = ["IN", "AU", "NZ", "CA"];
  const GST_LABELS = {
    IN: ["GSTIN (optional)", "GSTIN (optional) 税号（可选）"],
    AU: ["ABN (optional)", "ABN (optional) 税号（可选）"],
    NZ: ["GST number (optional)", "GST number (optional) 税号（可选）"],
    CA: ["GST/HST number (optional)", "GST/HST number (optional) 税号（可选）"]
  };

  function makeGst(cc) {
    const L = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
    const ltr = () => L[rint(0, 25)];
    if (cc === "IN") return digits(2) + ltr() + ltr() + ltr() + ltr() + ltr() + digits(4) + ltr() + digits(1) + ltr() + digits(1);
    if (cc === "AU") return digits(2) + " " + digits(3) + " " + digits(3) + " " + digits(3);
    if (cc === "NZ") return digits(3) + "-" + digits(3) + "-" + digits(3);
    return digits(9) + "RT" + digits(4);
  }

  /* ================= OSM 真实街道 ================= */
  const OSM_KEY = "addr_osm_streets_v1";
  const OSM_MAX_ENTRIES = 40;
  const OSM_MAX_BYTES = 450 * 1024;
  let osmCache = {};
  try { osmCache = JSON.parse(localStorage.getItem(OSM_KEY) || "{}") || {}; } catch (e) { osmCache = {}; }
  function osmCacheBytes(obj) {
    try {
      const str = JSON.stringify(obj);
      if (typeof TextEncoder !== "undefined") return new TextEncoder().encode(str).length;
      return str.length * 2;
    } catch (e) { return Infinity; }
  }
  /* 容量上限：最多 40 个城市，且序列化后不超过 450KB；超出时按最旧/最久未使用优先淘汰 */
  function pruneOsmCache() {
    const keys = Object.keys(osmCache);
    while (keys.length > OSM_MAX_ENTRIES) delete osmCache[keys.shift()];
    while (keys.length > 1 && osmCacheBytes(osmCache) > OSM_MAX_BYTES) delete osmCache[keys.shift()];
  }
  function saveOsm() {
    pruneOsmCache();
    try { localStorage.setItem(OSM_KEY, JSON.stringify(osmCache)); }
    catch (e) {
      /* localStorage 配额仍不足：继续淘汰最旧条目后重试，直至写入成功或仅剩一条 */
      const keys = Object.keys(osmCache);
      while (keys.length > 0) {
        delete osmCache[keys.shift()];
        try { localStorage.setItem(OSM_KEY, JSON.stringify(osmCache)); return; } catch (e2) { /* continue */ }
      }
      try { localStorage.removeItem(OSM_KEY); } catch (e3) { /* ignore */ }
    }
  }
  const inflight = {};

  async function fetchWithTimeout(url, opts, ms = 6000) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), ms);
    try { return await fetch(url, Object.assign({ signal: ctrl.signal }, opts)); }
    finally { clearTimeout(timer); }
  }

  async function fetchRealStreets(cityName, regionName, cc) {
    const base = "https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=" + cc.toLowerCase();
    let geo = [];
    try {
      const res1 = await fetchWithTimeout(base + "&city=" + encodeURIComponent(cityName) + "&state=" + encodeURIComponent(regionName), {}, 5000);
      if (!res1.ok) throw new Error("nominatim: HTTP " + res1.status);
      geo = await res1.json();
      if (!geo.length) {
        const res2 = await fetchWithTimeout(base + "&city=" + encodeURIComponent(cityName), {}, 5000);
        if (!res2.ok) throw new Error("nominatim: HTTP " + res2.status);
        geo = await res2.json();
      }
    } catch (e) { /* fallback */ }
    if (!geo.length) throw new Error("nominatim: not found");
    const g = geo[0];
    const areaId = g.osm_type === "relation" ? 3600000000 + g.osm_id
      : g.osm_type === "way" ? 2400000000 + g.osm_id : null;
    if (!areaId) throw new Error("nominatim: no area id");
    const q = `[out:json][timeout:20];way(area:${areaId})["highway"~"^(residential|primary|secondary|tertiary|unclassified|living_street)$"]["name"];out tags 400;`;
    const endpoints = [
      "https://overpass-api.de/api/interpreter",
      "https://overpass.kumi.systems/api/interpreter",
      "https://overpass.private.coffee/api/interpreter"
    ];
    let json = null;
    for (const ep of endpoints) {
      try {
        const res = await fetchWithTimeout(ep,
          { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: "data=" + encodeURIComponent(q) }, 10000);
        if (!res.ok) throw new Error("overpass: HTTP " + res.status);
        json = await res.json();
        break;
      } catch (e) { /* next */ }
    }
    if (!json) throw new Error("overpass: all endpoints failed");
    const names = [];
    const seen = {};
    (json.elements || []).forEach((el) => {
      const nm = el.tags && el.tags.name;
      if (nm && nm.length < 60 && !seen[nm]) { seen[nm] = 1; names.push(nm); }
    });
    if (names.length < 5) throw new Error("overpass: too few streets");
    return names.slice(0, 200);
  }

  function getRealStreets(cityName, regionName, cc, onReady) {
    const key = cc + "|" + cityName;
    if (osmCache[key]) {
      /* LRU：命中后把该城市移到队尾（最新） */
      const hit = osmCache[key];
      delete osmCache[key];
      osmCache[key] = hit;
      return hit;
    }
    if (inflight[key]) return null;
    inflight[key] = true;
    fetchRealStreets(cityName, regionName, cc)
      .then((names) => {
        if (osmCache[key]) delete osmCache[key];
        osmCache[key] = names;
        saveOsm();
        if (onReady) onReady(names.length);
      })
      .catch(() => { if (onReady) onReady(0); })
      .finally(() => { delete inflight[key]; });
    return null;
  }

  /* ================= 国家/地区与交互状态 ================= */
  let currentCountry = "US";
  let currentAddrLang = "native"; // "native" | "en" | "zh"
  let currentMapType = "google";  // "google" | "amap" | "osm"
  let currentPhoneFmt = "local";  // "local" | "e164" | "digits"
  let currentContinent = "all";
  let currentSandboxGw = "Stripe";
  const lockedFields = new Set();

  const ALL_CC_KEYS = Object.keys(Object.keys(STATS_MAP).length ? STATS_MAP : (Object.keys(DATA).length ? DATA : META));
  const CC_LIST = ALL_CC_KEYS.filter((cc) => META[cc]).sort((a, b) => {
    const pa = N.POPULAR_CC.indexOf(a), pb = N.POPULAR_CC.indexOf(b);
    return (pa === -1 ? 99 : pa) - (pb === -1 ? 99 : pb) || a.localeCompare(b);
  });

  const US_HOT_ORDER = ["New York", "Los Angeles", "Chicago", "Houston", "Phoenix", "Philadelphia",
    "San Antonio", "San Diego", "Dallas", "San Jose", "Austin", "Seattle", "Denver", "Boston",
    "Washington", "Las Vegas"];

  function regionLabel() { const l = META[currentCountry].regionLabel; return lang === "zh" ? l[0] : l[1]; }
  function countryName(cc) { const m = META[cc]; return lang === "zh" ? m.zh : m.name; }
  function countryStats(cc) {
    if (DATA[cc] && DATA[cc].regions) {
      const r = DATA[cc].regions;
      return { regions: Object.keys(r).length, cities: Object.values(r).reduce((a, b) => a + b.cities.length, 0) };
    }
    if (STATS_MAP[cc]) return STATS_MAP[cc];
    return { regions: 0, cities: 0 };
  }

  /* ================= 收藏夹与历史记录存储 ================= */
  const FAV_KEY = "addr_favorites_v2";
  const HIST_KEY = "addr_history_v2";

  function getFavorites() {
    try { return JSON.parse(localStorage.getItem(FAV_KEY) || "[]"); } catch (e) { return []; }
  }
  function saveFavorites(arr) {
    try { localStorage.setItem(FAV_KEY, JSON.stringify(arr)); updateFavBadge(); } catch (e) { }
  }
  function getHistory() {
    try { return JSON.parse(localStorage.getItem(HIST_KEY) || "[]"); } catch (e) { return []; }
  }
  function addHistory(rec) {
    try {
      let h = getHistory();
      h = [rec].concat(h.filter((x) => x.id !== rec.id)).slice(0, 20);
      localStorage.setItem(HIST_KEY, JSON.stringify(h));
    } catch (e) { }
  }
  function updateFavBadge() {
    const cnt = getFavorites().length;
    const badge = $("navFavBadge");
    if (badge) badge.textContent = cnt;
    const heroBtn = $("heroFavBtn");
    if (heroBtn && current) {
      const isFav = getFavorites().some((x) => x.id === current.id);
      heroBtn.classList.toggle("active", isFav);
    }
  }

  /* ================= 生成逻辑（拆分纯函数 buildRecord，彻底隔离 DOM 副作用） ================= */
  const FREE_CODES = Object.keys(N.US_STATES).filter((c) => N.US_STATES[c].free);
  let current = null;
  let streetSource = "pool";

  function pickArea(cc, rkey, region) {
    if (cc === "US") return rand(N.AREA_CODES.US[rkey] || N.AREA_CODES.US.CA);
    if (cc === "CA") return rand(N.AREA_CODES.CA[region.n] || N.AREA_CODES.CA["Ontario"]);
    const m = META[cc];
    return m.areas ? rand(m.areas) : "";
  }

  /* 地址生成逻辑已抽离至 js/gen_core.js；前端仅负责 OSM 街道获取、DOM 选项与渲染 */
  function resolveStreetBase(cc, cityName, regionName, allowOsm) {
    const meta = META[cc];
    streetSource = "pool";
    if (meta.num === "jp") { streetSource = "jp"; return null; }
    let base = null;
    if (allowOsm && $("chkOsm") && $("chkOsm").checked) {
      const cached = getRealStreets(cityName, regionName, cc, onStreetsCached);
      if (cached) { base = rand(cached); streetSource = "osm"; }
    }
    if (!base) {
      base = rand(meta.streets && meta.streets.length ? meta.streets : N.US_STREETS);
      if (streetSource === "pool") streetSource = meta.streets && meta.streets.length ? "local" : "pool";
    }
    return base;
  }

  function onStreetsCached(n) {
    if (current && n > 0 && $("streetSrc")) { $("streetSrc").textContent = t("src.osm").replace("{n}", n); }
  }

  const EMAIL_ALIAS_KEY = "addr_custom_email_alias";
  function getCustomEmailDomain() {
    const raw = ($("customEmailDomain") ? $("customEmailDomain").value : localStorage.getItem("addr_custom_email_domain") || "").trim();
    const cleaned = raw.replace(/^@+/, "").replace(/[^a-zA-Z0-9.-]/g, "");
    return cleaned && cleaned.includes(".") ? cleaned : "";
  }

  function getCustomEmailAlias() {
    const el = $("customEmailAlias");
    let raw;
    if (el) raw = el.value;
    else { try { raw = localStorage.getItem(EMAIL_ALIAS_KEY) || ""; } catch (e) { raw = ""; } }
    return GEN.sanitizeAlias(raw);
  }

  function persistEmailAlias() {
    const el = $("customEmailAlias");
    try { localStorage.setItem(EMAIL_ALIAS_KEY, GEN.sanitizeAlias(el ? el.value : "")); } catch (e) { /* ignore */ }
  }

  function makeEmail(loc, first, last) {
    const domain = getCustomEmailDomain() || rand(META[currentCountry].email);
    return GEN.makeEmail(loc, first, last, domain, getCustomEmailAlias(), rngf);
  }

  function composeAddressStrings(cc, meta, street, cityName, stateShort, regionName, zip, fullName, countryDisplay) {
    return GEN.composeAddressStrings(cc, meta, street, cityName, stateShort, regionName, zip, fullName, countryDisplay, N);
  }

  /* 纯数据生成：无 DOM 渲染与历史副作用；核心生成走 js/gen_core.js，单次与批量生成共用 */
  function buildRecord(opts) {
    opts = opts || {};
    const cc = opts.country || currentCountry;
    const meta = META[cc], cdata = DATA[cc];
    if (!cdata || !cdata.regions) return null;

    const explicitSeed = opts.seed !== undefined && opts.seed !== null && String(opts.seed).trim() !== "";
    const seedStr = explicitSeed ? String(opts.seed).trim() : makeShortSeed();

    const forceNumber = opts.house !== undefined ? !!opts.house : ($("chkHouse") ? $("chkHouse").checked : true);
    const addUnit = cc === "US" && (opts.unit !== undefined ? !!opts.unit : ($("chkUnit") ? $("chkUnit").checked : false));
    const useZip4 = cc === "US" && (opts.zip4 !== undefined ? !!opts.zip4 : ($("chkZip4") ? $("chkZip4").checked : false));
    const allowOsm = opts.allowOsm !== false;
    const stateOpt = opts.state !== undefined ? opts.state : ($("selState") ? $("selState").value : "");
    const cityOpt = opts.city !== undefined ? opts.city : ($("selCity") ? $("selCity").value : "");
    const freeOpt = !!(opts.taxFree || opts.free);

    const useLocks = !explicitSeed && !opts.ignoreLocks && current && current.countryCode === cc;
    const locks = {};
    if (useLocks) {
      if (lockedFields.has("fullName")) locks.fullName = current.fullName;
      if (lockedFields.has("street")) locks.street = current.street;
      if (lockedFields.has("city")) {
        locks.city = current.city;
        locks.state = current.state;
        locks.stateFull = current.stateFull;
        locks.location = current.location;
      }
      if (lockedFields.has("zip")) locks.zip = current.zip;
      if (lockedFields.has("phone")) locks.phoneLocal = current.phoneVariants ? current.phoneVariants.local : current.phone;
      if (lockedFields.has("email")) locks.email = current.email;
      if (lockedFields.has("card")) {
        locks.cardType = current.cardType;
        locks.cardNumber = current.cardNumber;
        locks.cardExpiry = current.cardExpiry;
        locks.cardCvv = current.cardCvv;
      }
    }

    const activeTpl = $("bfTplTabs") ? $("bfTplTabs").querySelector(".active") : null;
    const billingTpl = opts.billing !== undefined ? opts.billing : (activeTpl ? (activeTpl.getAttribute("data-bf-tpl") || "google") : "google");

    RNG.rng = CC.mulberry32(CC.hashSeed(seedStr + "|street"));
    let core;
    try {
      core = GEN.generateIdentityCore(cc, cdata, { names: N, CC: CC, ID: ID }, {
        seed: seedStr,
        state: stateOpt || "", city: cityOpt || "",
        free: freeOpt, taxFree: freeOpt,
        house: forceNumber, unit: addUnit, zip4: useZip4,
        emailDomain: opts.emailDomain !== undefined ? opts.emailDomain : getCustomEmailDomain(),
        emailAlias: opts.emailAlias !== undefined ? opts.emailAlias : getCustomEmailAlias(),
        gst: opts.gst,
        billing: billingTpl,
        lang: lang,
        streetBase: function (cityName, regionName) { return resolveStreetBase(cc, cityName, regionName, allowOsm); },
        locked: locks
      });
    } catch (e) { return null; }
    if (!core) return null;

    /* 前端专属展示字段：以独立子种子派生，保证同 Seed 完全可复现 */
    RNG.rng = CC.mulberry32(CC.hashSeed(seedStr + "|profile"));
    const loc = LOCALES[meta.locale];
    const fullName = core.fullName, gender = core.gender;
    const first = core.firstName, last = core.lastName;
    const geoCtx = core.geo;

    const userHandle = (ascii(first)[0] || "u") + ascii(last) + rint(10, 99);
    const secQObj = rand(N.SECURITY_QUESTIONS);
    const secAnswer = lang === "zh" ? rand(secQObj.ansZh) : rand(secQObj.ansEn);
    const heightCm = gender === "Male" ? rint(170, 188) : rint(158, 175);
    const weightKg = gender === "Male" ? rint(64, 88) : rint(48, 68);
    const bmi = (weightKg / ((heightCm / 100) ** 2)).toFixed(1);
    const bloodType = rand(N.BLOOD_TYPES);
    const eduObj = rand(N.EDUCATION_LEVELS);
    const deptObj = rand(N.DEPARTMENTS);
    const salaryVal = `${geoCtx.symbol}${rint(3200, 9600).toLocaleString()}${lang === "zh" ? " / 月" : " / mo"}`;
    const accountDisplayName = `${fullName} · ${lang === "zh" ? "支票账户" : "Checking Account"}`;
    const transactionDesc = rand(N.TRANSACTION_DESCS);

    const recordId = "addr_" + cc + "_" + seedStr + "_" + rint(100, 999);

    return {
      id: recordId,
      countryCode: cc,
      fullName, gender,
      title: core.title,
      dob: core.dob,
      age: core.age, zodiac: core.zodiac,
      nationalId: core.nationalId,
      nationalIdLabelZh: core.nationalIdLabelZh,
      nationalIdLabelEn: core.nationalIdLabelEn,
      secondaryId: core.secondaryId || "",
      secondaryIdLabel: core.secondaryIdLabel || "",
      hair: rand(N.HAIR),
      bloodType,
      bodyStats: `${heightCm} cm / ${weightKg} kg (BMI: ${bmi})`,
      education: lang === "zh" ? eduObj.zh : eduObj.en,
      occupation: rand(N.OCCUPATIONS),
      company: rand(N.COMPANY_A) + " " + rand(N.COMPANY_B),
      department: lang === "zh" ? deptObj.zh : deptObj.en,
      salary: salaryVal,
      accountDisplayName,
      transactionDesc,
      username: userHandle,
      password: makePassword(),
      securityQuestion: lang === "zh" ? secQObj.zh : secQObj.en,
      securityAnswer: secAnswer,
      timezone: geoCtx.timezone,
      ianaTz: geoCtx.ianaTz,
      acceptLanguage: geoCtx.acceptLanguage,
      currency: geoCtx.currency,
      os: rand(N.OPERATING_SYSTEMS),
      userAgent: rand(N.USER_AGENTS),
      docIp: `198.51.100.${rint(2, 250)}`,
      macAddress: makeMac(),
      uuid: makeUuid(),
      personalUrl: `https://github.com/${userHandle}`,
      country: core.countryDisplay,
      street: core.street, city: core.city, state: core.state, stateFull: core.stateFull, zip: core.zip,
      phone: core.phoneVariants[currentPhoneFmt] || core.phone,
      phoneVariants: core.phoneVariants,
      email: core.email,
      fullAddress: core.fullAddress,
      variants: {
        native: core.variants.native,
        en: core.variants.en,
        zh: core.variants.zh
      },
      addrBlock: core.addrBlock,
      billing: core.billing,
      cardType: core.cardType, cardNumber: core.cardNumber, cardExpiry: core.cardExpiry, cardCvv: core.cardCvv,
      bankAccount: core.bankAccount, swift: core.swift,
      location: core.location,
      seed: seedStr,
      generatedAt: new Date().toISOString()
    };
  }

  function generate(opts) {
    const rec = buildRecord(opts);
    if (!rec) return null;
    current = rec;
    addHistory(current);
    render();
    updateFavBadge();
    return current;
  }

  /* ================= 渲染 ================= */
  const FIELD_IDS = [
    "fullName", "gender", "dob", "age", "zodiac", "nationalId", "secondaryId",
    "title", "hair", "blood", "body", "edu",
    "occupation", "company", "dept", "salary", "account", "trans", "bankAccount", "swift",
    "username", "password", "secQ", "secA", "timezone", "acceptLang", "currency",
    "os", "ua", "docIp", "mac", "uuid", "url",
    "country", "street", "city", "state", "stateFull", "zip", "phone", "email", "fullAddr",
    "cardType", "cardNumber", "cardExpiry", "cardCvv"
  ];

  function currentPhoneDisplay() {
    if (!current) return "--";
    if (current.phoneVariants) return current.phoneVariants[currentPhoneFmt] || current.phoneVariants.local;
    return current.phone || "--";
  }

  function render() {
    if (!current) return;

    const phoneVal = currentPhoneDisplay();
    current.phone = phoneVal;

    const valMap = {
      fullName: current.fullName, gender: current.gender, dob: current.dob,
      age: `${current.age} ${lang === "zh" ? "岁" : "yrs"}`, zodiac: current.zodiac,
      nationalId: current.nationalId, secondaryId: current.secondaryId,
      title: current.title, hair: current.hair, blood: current.bloodType,
      body: current.bodyStats, edu: current.education,
      occupation: current.occupation, company: current.company, dept: current.department,
      salary: current.salary, account: current.accountDisplayName, trans: current.transactionDesc,
      bankAccount: current.bankAccount, swift: current.swift,
      username: current.username, password: current.password,
      secQ: current.securityQuestion, secA: current.securityAnswer,
      timezone: current.timezone, acceptLang: current.acceptLanguage, currency: current.currency,
      os: current.os, ua: current.userAgent, docIp: current.docIp,
      mac: current.macAddress, uuid: current.uuid, url: current.personalUrl,
      country: current.country, street: current.street, city: current.city,
      state: current.state, stateFull: current.stateFull, zip: current.zip,
      phone: phoneVal, email: current.email,
      fullAddr: (current.variants && current.variants[currentAddrLang]) || current.fullAddress,
      cardType: current.cardType, cardNumber: current.cardNumber,
      cardExpiry: current.cardExpiry, cardCvv: current.cardCvv
    };

    FIELD_IDS.forEach((k) => {
      const el = $("f-" + k);
      if (el) el.textContent = valMap[k] || "--";
    });

    // 动态更新证件号标签与第二税号行（如美国 EIN）
    const lblNat = $("lblNationalId");
    if (lblNat) {
      const lb = lang === "zh" ? (current.nationalIdLabelZh || "证件号") : (current.nationalIdLabelEn || "National ID");
      lblNat.textContent = lb + (lang === "zh" ? "：" : ":");
    }
    const secRow = $("rowSecondaryId");
    if (secRow) {
      secRow.hidden = !current.secondaryId;
      if (current.secondaryId && $("lblSecondaryId")) {
        $("lblSecondaryId").textContent = (current.secondaryIdLabel || "Tax ID") + (lang === "zh" ? "：" : ":");
      }
    }

    $("heroCity").textContent = current.city + ", " + (currentCountry === "US" ? current.state : currentCountry);
    $("heroAddr").textContent = (current.variants && current.variants[currentAddrLang]) || current.fullAddress;
    if ($("heroSeedBadge")) $("heroSeedBadge").textContent = "#" + (current.seed || "--");
    if ($("seedInput") && document.activeElement !== $("seedInput")) $("seedInput").value = current.seed || "";

    renderMap();
    renderAvatar();
    renderBilling();
    renderLockButtons();

    const key = currentCountry + "|" + current.city;
    const srcEl = $("streetSrc");
    if (srcEl) {
      srcEl.textContent = META[currentCountry].num === "jp" ? t("src.jp")
        : osmCache[key] ? t("src.osm").replace("{n}", osmCache[key].length) : t("src.pool");
    }
  }

  function renderLockButtons() {
    document.querySelectorAll(".lk[data-lock]").forEach((btn) => {
      const k = btn.dataset.lock;
      const locked = lockedFields.has(k);
      btn.classList.toggle("locked", locked);
      const use = btn.querySelector("use");
      if (use) use.setAttribute("href", locked ? "#i-lock" : "#i-unlock");
    });
  }

  function renderMap() {
    if (!current) return;
    const lat = current.location.lat;
    const lng = current.location.lng;
    const frame = $("mapFrame");
    const gLink = $("gmapsLink");
    const aLink = $("amapLink");

    const [gcjLat, gcjLng] = wgs84ToGcj02(lat, lng);
    const qAddr = encodeURIComponent(current.fullAddress);

    if (gLink) gLink.href = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(lat + "," + lng)}`;
    if (aLink) {
      aLink.href = `https://uri.amap.com/marker?position=${gcjLng.toFixed(6)},${gcjLat.toFixed(6)}&name=${qAddr}&coordinate=gaode&callnative=0`;
      // 显示高德外链按钮：地图引擎选高德，或当前国家为中国大陆
      aLink.style.display = (currentMapType === "amap" || currentCountry === "CN") ? "inline-block" : "none";
    }

    if (currentMapType === "google") {
      // P0 修复：必须移除 srcdoc，否则 iframe 会被之前的高德提示页永久覆盖
      frame.removeAttribute("srcdoc");
      frame.src = `https://maps.google.com/maps?q=${encodeURIComponent(lat + "," + lng)}&z=15&hl=${lang === "zh" ? "zh-CN" : "en"}&output=embed`;
    } else if (currentMapType === "amap") {
      const aKey = localStorage.getItem("addr_amap_key") || "";
      if (aKey) {
        frame.removeAttribute("srcdoc");
        frame.src = `https://m.amap.com/picker/?center=${gcjLng.toFixed(6)},${gcjLat.toFixed(6)}&radius=1000&key=${encodeURIComponent(aKey)}`;
      } else {
        frame.removeAttribute("src");
        frame.srcdoc = `<!DOCTYPE html><html><body style="display:flex;align-items:center;justify-content:center;height:100%;margin:0;background:#f8fafc;font-family:system-ui"><div style="text-align:center;color:#64748b;font-size:13.5px;line-height:1.9;padding:24px">${t("map.amapKeyHint")}</div></body></html>`;
      }
    } else {
      frame.removeAttribute("srcdoc");
      const d = 0.008;
      frame.src = `https://www.openstreetmap.org/export/embed.html?bbox=${(lng - d).toFixed(5)}%2C${(lat - d).toFixed(5)}%2C${(lng + d).toFixed(5)}%2C${(lat + d).toFixed(5)}&layer=mapnik&marker=${lat.toFixed(5)}%2C${lng.toFixed(5)}`;
    }
  }

  /* ================= 确定性虚拟头像 ================= */
  function renderAvatar() {
    if (!current) return;
    const box = $("avatarPreview");
    if (box) box.innerHTML = ID.generateAvatarSvg(current.seed || current.id, current.gender, current.fullName);
    if ($("avatarName")) $("avatarName").textContent = current.fullName || "--";
    if ($("avatarMeta")) $("avatarMeta").textContent = `${current.title || ""} · ${current.gender || ""} · ${current.age || ""}${lang === "zh" ? "岁" : "y"} · ${current.countryCode || ""}`;
  }

  function downloadAvatarSvg() {
    if (!current) return;
    const svg = ID.generateAvatarSvg(current.seed || current.id, current.gender, current.fullName);
    downloadFile(svg, `avatar-${current.countryCode}-${current.seed || "id"}.svg`, "image/svg+xml;charset=utf-8");
    toast(t("toast.copied").replace("已复制", "SVG 已下载"));
  }

  function downloadAvatarPng() {
    if (!current) return;
    const svg = ID.generateAvatarSvg(current.seed || current.id, current.gender, current.fullName);
    const blob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      const c = document.createElement("canvas");
      c.width = 256; c.height = 256;
      const ctx = c.getContext("2d");
      ctx.drawImage(img, 0, 0, 256, 256);
      URL.revokeObjectURL(url);
      c.toBlob((pngBlob) => {
        if (!pngBlob) return;
        const a = document.createElement("a");
        a.href = URL.createObjectURL(pngBlob);
        a.download = `avatar-${current.countryCode}-${current.seed || "id"}.png`;
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 3000);
        toast(lang === "zh" ? "PNG 头像已下载" : "Avatar PNG downloaded");
      }, "image/png");
    };
    img.onerror = () => { URL.revokeObjectURL(url); downloadAvatarSvg(); };
    img.src = url;
  }

  /* ================= 账单地址表单（多平台模板：Google / Apple ID / Stripe / Amazon / PayPal） ================= */
  let currentBillingTpl = localStorage.getItem("addr_billing_tpl") || "google";
  if (!["google", "apple", "stripe", "amazon", "paypal"].includes(currentBillingTpl)) currentBillingTpl = "google";

  function billingValue(k) {
    if (!current) return "";
    const b = current.billing || {};
    const sl = ID.splitStreetLines(b.street || current.street || "");
    if (k === "state") return b.region || "";
    if (k === "country") return b.countryEn || "";
    if (k === "fullName") return current.fullName || "";
    if (k === "line1") return sl.line1 || b.street || "";
    if (k === "line2") return sl.line2 || "";
    if (k === "phone") return currentPhoneDisplay();
    if (k === "email") return current.email || "";
    if (k === "cardNumber") return current.cardNumber || "";
    if (k === "cardExpCvv") return `${current.cardExpiry || ""} · ${current.cardCvv || ""}`;
    if (k === "cardExpiry") return current.cardExpiry || "";
    if (k === "cardCvv") return current.cardCvv || "";
    return b[k] || "";
  }

  function billingTemplateFields() {
    const zipEn = zipLabelEn();
    const zipLb = zipLabelText();
    const gstEn = gstLabelEn();
    const gstLb = gstLabelText();
    const hasGst = !!(current && current.billing && current.billing.gst);
    const L = (en, zh) => (lang === "zh" ? `${en} ${zh}` : en);
    if (currentBillingTpl === "apple") {
      return [
        { key: "firstName", label: L("First name", "名"), en: "First name", ac: "given-name" },
        { key: "lastName", label: L("Last name", "姓"), en: "Last name", ac: "family-name" },
        { key: "line1", label: L("Street Address 1", "街道地址1"), en: "Street Address 1", ac: "address-line1", full: true },
        { key: "line2", label: L("Street Address 2 (Optional)", "公寓/楼层（可选）"), en: "Street Address 2", ac: "address-line2", full: true },
        { key: "city", label: L("City", "城市"), en: "City", ac: "address-level2" },
        { key: "state", label: L("State/Province", "州/省"), en: "State/Province", ac: "address-level1" },
        { key: "zip", label: zipLb, en: zipEn, ac: "postal-code" },
        { key: "phone", label: L("Phone Number", "电话号码"), en: "Phone Number", ac: "tel" },
        { key: "country", label: L("Country/Region", "国家/地区"), en: "Country/Region", ac: "country-name", full: true }
      ];
    }
    if (currentBillingTpl === "stripe") {
      return [
        { key: "email", label: L("Email", "邮箱"), en: "Email", ac: "email", full: true },
        { key: "cardNumber", label: L("Card number", "卡号"), en: "Card number", ac: "cc-number", full: true },
        { key: "cardExpiry", label: L("MM / YY", "有效期"), en: "MM / YY", ac: "cc-exp" },
        { key: "cardCvv", label: L("CVC", "安全码"), en: "CVC", ac: "cc-csc" },
        { key: "fullName", label: L("Cardholder name", "持卡人姓名"), en: "Cardholder name", ac: "cc-name", full: true },
        { key: "street", label: L("Billing address", "账单地址"), en: "Billing address", ac: "street-address", full: true },
        { key: "city", label: L("City", "城市"), en: "City", ac: "address-level2" },
        { key: "state", label: L("State/Province", "州/省"), en: "State/Province", ac: "address-level1" },
        { key: "zip", label: zipLb, en: zipEn, ac: "postal-code" },
        { key: "country", label: L("Country or region", "国家/地区"), en: "Country or region", ac: "country-name" }
      ];
    }
    if (currentBillingTpl === "amazon") {
      return [
        { key: "fullName", label: L("Full name", "收件人全名"), en: "Full name", ac: "name", full: true },
        { key: "phone", label: L("Phone number", "联系电话"), en: "Phone number", ac: "tel", full: true },
        { key: "line1", label: L("Address Line 1", "街道地址"), en: "Address Line 1", ac: "address-line1", full: true },
        { key: "line2", label: L("Apt, suite, unit (Optional)", "单元/门牌（可选）"), en: "Address Line 2", ac: "address-line2", full: true },
        { key: "city", label: L("City", "城市"), en: "City", ac: "address-level2" },
        { key: "state", label: L("State/Province", "州/省"), en: "State/Province", ac: "address-level1" },
        { key: "zip", label: zipLb, en: zipEn, ac: "postal-code" },
        { key: "country", label: L("Country/Region", "国家/地区"), en: "Country/Region", ac: "country-name" }
      ];
    }
    if (currentBillingTpl === "paypal") {
      return [
        { key: "firstName", label: L("First name", "名"), en: "First name", ac: "given-name" },
        { key: "lastName", label: L("Last name", "姓"), en: "Last name", ac: "family-name" },
        { key: "line1", label: L("Street address", "街道地址"), en: "Street address", ac: "address-line1", full: true },
        { key: "line2", label: L("Apt., ste., bldg. (Optional)", "公寓/套房（可选）"), en: "Apt/Suite", ac: "address-line2", full: true },
        { key: "city", label: L("City", "城市"), en: "City", ac: "address-level2" },
        { key: "state", label: L("State/Province", "州/省"), en: "State/Province", ac: "address-level1" },
        { key: "zip", label: zipLb, en: zipEn, ac: "postal-code" },
        { key: "phone", label: L("Mobile phone", "手机号"), en: "Mobile phone", ac: "tel" },
        { key: "country", label: L("Country/Region", "国家/地区"), en: "Country/Region", ac: "country-name", full: true }
      ];
    }
    // 默认 Google 账单地址表单
    const rows = [
      { key: "firstName", label: L("First name", "名"), en: "First name", ac: "given-name" },
      { key: "lastName", label: L("Last name", "姓"), en: "Last name", ac: "family-name" },
      { key: "street", label: L("Billing address", "账单地址"), en: "Billing address", ac: "address-line1", full: true },
      { key: "city", label: L("City", "城市"), en: "City", ac: "address-level2" },
      { key: "state", label: L("State/Province", "州/省"), en: "State/Province", ac: "address-level1" },
      { key: "zip", label: zipLb, en: zipEn, ac: "postal-code", tip: t("billing.tipZip") },
      { key: "country", label: L("Country/Region", "国家/地区"), en: "Country/Region", ac: "country-name" }
    ];
    if (hasGst) rows.push({ key: "gst", label: gstLb, en: gstEn, full: true, info: true });
    return rows;
  }

  function billingFormText() {
    return billingTemplateFields()
      .map((f) => ({ en: f.en, val: billingValue(f.key) }))
      .filter((x) => x.val)
      .map((x) => `${x.en}: ${x.val}`).join("\n");
  }

  function zipLabelEn() {
    const cc = currentCountry;
    if (cc === "IN") return "PIN code";
    return ZIP_LABELS[cc] || "Postal code";
  }

  function zipLabelText() {
    const en = zipLabelEn();
    return lang === "zh" ? `${en} 邮编` : en;
  }

  function fieldLabel(k) {
    const map = lang === "zh"
      ? { firstName: "名", lastName: "姓", fullName: "全名", street: "账单地址", line1: "街道地址", line2: "公寓/楼层", city: "城市", state: "州/省", zip: "邮编", country: "国家/地区", phone: "电话", email: "邮箱", cardNumber: "卡号", cardExpiry: "有效期", cardCvv: "安全码", gst: "税号" }
      : { firstName: "First name", lastName: "Last name", fullName: "Full name", street: "Billing address", line1: "Address Line 1", line2: "Address Line 2", city: "City", state: "State/Province", zip: "Postal code", country: "Country/Region", phone: "Phone", email: "Email", cardNumber: "Card number", cardExpiry: "Expiry", cardCvv: "CVC", gst: "Tax ID" };
    return map[k] || k;
  }

  function gstLabelEn() {
    const pair = GST_LABELS[currentCountry];
    return pair ? pair[0] : "GSTIN (optional)";
  }

  function gstLabelText() {
    const pair = GST_LABELS[currentCountry];
    return pair ? pair[lang === "zh" ? 1 : 0] : t("billing.gst");
  }

  function renderBilling() {
    if (!current) return;
    const grid = $("bfGrid");
    if (!grid) return;
    const fields = billingTemplateFields();
    grid.innerHTML = fields.map((f) => {
      const val = billingValue(f.key);
      const cls = "bf-field" + (f.full ? " full" : "");
      const titleAttr = f.tip ? ` title="${ID.escHtml(f.tip)}"` : "";
      const acAttr = f.ac ? ` autocomplete="${ID.escHtml(f.ac)}"` : "";
      const infoHtml = f.info ? `<span class="bf-info" title="GST / GSTIN"><svg><use href="#i-info"/></svg></span>` : "";
      return `<label class="${cls}" data-copy-field="${ID.escHtml(f.key)}"${titleAttr}><span class="bf-label">${ID.escHtml(f.label)}</span><input type="text" id="bf-${ID.escHtml(f.key)}" value="${ID.escHtml(val)}" placeholder="--"${acAttr} readonly tabindex="-1">${infoHtml}</label>`;
    }).join("");
    document.querySelectorAll("#bfTplTabs button").forEach((b) => {
      b.classList.toggle("active", b.dataset.bfTpl === currentBillingTpl);
    });
  }

  /* ================= 按区块局部重随（换身份 / 换地址 / 换卡） ================= */
  function rerollSection(section) {
    if (!current) return generate();
    const fresh = buildRecord({ ignoreLocks: true, allowOsm: section === "addr" });
    if (!fresh) return;
    if (section === "profile") {
      [
        "fullName", "gender", "title", "dob", "age", "zodiac",
        "nationalId", "nationalIdLabelZh", "nationalIdLabelEn", "secondaryId", "secondaryIdLabel",
        "hair", "bloodType", "bodyStats", "education",
        "occupation", "company", "department", "salary", "accountDisplayName", "transactionDesc",
        "username", "password", "securityQuestion", "securityAnswer", "email", "personalUrl"
      ].forEach((k) => { current[k] = fresh[k]; });
      current.billing.firstName = fresh.billing.firstName;
      current.billing.lastName = fresh.billing.lastName;
      current.addrBlock = composeAddressStrings(
        current.countryCode, META[current.countryCode], current.street, current.city,
        current.state, current.stateFull, current.zip, current.fullName, current.country
      ).addrBlock;
    } else if (section === "addr") {
      [
        "street", "city", "state", "stateFull", "zip", "phone", "phoneVariants",
        "fullAddress", "variants", "addrBlock", "location", "timezone", "ianaTz"
      ].forEach((k) => { current[k] = fresh[k]; });
      current.billing.street = fresh.billing.street;
      current.billing.city = fresh.billing.city;
      current.billing.region = fresh.billing.region;
      current.billing.zip = fresh.billing.zip;
      current.billing.gst = fresh.billing.gst;
      const comp = composeAddressStrings(
        current.countryCode, META[current.countryCode], current.street, current.city,
        current.state, current.stateFull, current.zip, current.fullName, current.country
      );
      current.addrBlock = comp.addrBlock;
    } else if (section === "card") {
      ["cardType", "cardNumber", "cardExpiry", "cardCvv", "bankAccount", "swift"].forEach((k) => { current[k] = fresh[k]; });
    }
    render();
    toast(t("toast.rerolled"));
  }

  function updateCountryUI() {
    const st = countryStats(currentCountry);
    const lb = regionLabel();
    $("statStates").textContent = st.regions;
    $("statCities").textContent = st.cities;
    $("lblStatRegions").textContent = t("hero.states") === "可用州" && currentCountry === "US" ? "可用州"
      : lang === "zh" ? `可用${lb}` : lb + "s";
    $("lblState").textContent = lb + (lang === "zh" ? "：" : ":");
    $("lblStateFull").textContent = (lang === "zh" ? lb + "全名：" : "Full " + lb + ":");
    $("lblRegionFilter").textContent = (lang === "zh" ? "选择" : "Select ") + lb;
    $("heroCountry").textContent = `${countryName(currentCountry)} ${flagOf(currentCountry)}`;
    const supportsTaxFree = currentCountry === "US";
    $("btnTaxFree").disabled = !supportsTaxFree;
    $("btnTaxFree").title = supportsTaxFree ? "" : t("q.taxFreeTip");
    renderHotCities();
  }

  /* ================= 复制 / 导出 / 分享 / 收藏 ================= */
  async function copyText(txt) {
    try { await navigator.clipboard.writeText(txt); return true; }
    catch (e) {
      try {
        const ta = document.createElement("textarea");
        ta.value = txt; ta.style.cssText = "position:fixed;opacity:0";
        document.body.appendChild(ta); ta.select();
        const ok = document.execCommand("copy");
        ta.remove();
        return ok;
      } catch (e2) { return false; }
    }
  }

  function flash(btn) {
    if (!btn) return;
    btn.classList.add("done");
    setTimeout(() => btn.classList.remove("done"), 900);
  }

  function toast(msg) {
    const el = $("toast");
    if (!el) return;
    el.textContent = msg; el.hidden = false;
    clearTimeout(el._t);
    el._t = setTimeout(() => { el.hidden = true; }, 1900);
  }

  function downloadFile(content, filename, mime) {
    const blob = new Blob([content], { type: mime });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 3000);
  }

  function buildShareUrl() {
    if (!current) return location.href;
    const base = location.origin && location.origin !== "null"
      ? location.origin + location.pathname
      : location.href.split("?")[0];
    const p = new URLSearchParams();
    p.set("country", current.countryCode);
    if ($("selState") && $("selState").value) p.set("state", $("selState").value);
    if ($("selCity") && $("selCity").value) p.set("city", $("selCity").value);
    if (current.seed) p.set("seed", current.seed);
    if ($("chkZip4") && $("chkZip4").checked && current.countryCode === "US") p.set("zip4", "1");
    if ($("chkUnit") && $("chkUnit").checked && current.countryCode === "US") p.set("unit", "1");
    if ($("chkHouse") && !$("chkHouse").checked) p.set("house", "0");
    const dom = getCustomEmailDomain();
    if (dom) p.set("emailDomain", dom);
    const alias = getCustomEmailAlias();
    if (alias) p.set("emailAlias", alias);
    return `${base}?${p.toString()}`;
  }

  function copyCompactText() {
    if (!current) return "";
    const L = I18N[lang].labels;
    const c = current;
    const addr = (c.variants && c.variants[currentAddrLang]) || c.fullAddress;
    return [
      `${L.fullName}: ${c.fullName}`,
      `${L.fullAddress}: ${addr}`,
      `${L.zip}: ${c.zip}`,
      `${L.phone}: ${currentPhoneDisplay()}`,
      `${L.email}: ${c.email}`,
      `${L.cardNumber}: ${c.cardNumber}`,
      `${L.cardExpiry}: ${c.cardExpiry}`,
      `${L.cardCvv}: ${c.cardCvv}`
    ].join("\n");
  }

  async function copyShareLink() {
    const url = buildShareUrl();
    const ok = await copyText(url);
    toast(ok ? t("toast.shareCopied") : t("toast.copyFail"));
  }

  function copyAllText() {
    const L = I18N[lang].labels;
    const c = current;
    const lb = regionLabel();
    const natLb = lang === "zh" ? (c.nationalIdLabelZh || L.nationalId) : (c.nationalIdLabelEn || L.nationalId);
    const lines = [
      `=== ${L.fullName} ===`,
      `${L.fullName}: ${c.fullName}`, `${L.gender}: ${c.gender}`, `${L.dob}: ${c.dob} (${L.age}: ${c.age})`,
      `${L.zodiac}: ${c.zodiac}`, `${natLb}: ${c.nationalId}`
    ];
    if (c.secondaryId) lines.push(`${c.secondaryIdLabel || L.secondaryId}: ${c.secondaryId}`);
    lines.push(
      `${L.bloodType}: ${c.bloodType}`, `${L.bodyStats}: ${c.bodyStats}`, `${L.education}: ${c.education}`, "",
      `=== ${L.occupation} ===`,
      `${L.occupation}: ${c.occupation}`, `${L.company}: ${c.company}`, `${L.department}: ${c.department}`,
      `${L.salary}: ${c.salary}`, `${L.accountDisplayName}: ${c.accountDisplayName}`, `${L.transactionDesc}: ${c.transactionDesc}`,
      `${L.bankAccount}: ${c.bankAccount}`, `${L.swift}: ${c.swift}`, "",
      `=== ${L.country} & ${L.street} ===`,
      `${L.country}: ${c.country}`, `${L.street}: ${c.street}`, `${L.city}: ${c.city}`,
      `${lb}: ${c.state} (${c.stateFull})`, `${L.zip}: ${c.zip}`, `${L.phone}: ${currentPhoneDisplay()}`, `${L.email}: ${c.email}`,
      `${L.fullAddress}: ${(c.variants && c.variants[currentAddrLang]) || c.fullAddress}`, "",
      `=== ${L.username} & ${L.password} ===`,
      `${L.username}: ${c.username}`, `${L.password}: ${c.password}`,
      `${L.securityQuestion}: ${c.securityQuestion} -> ${c.securityAnswer}`,
      `${L.timezone}: ${c.timezone}`, `${L.acceptLanguage}: ${c.acceptLanguage}`, `${L.currency}: ${c.currency}`,
      `${L.os}: ${c.os}`, `${L.userAgent}: ${c.userAgent}`,
      `${L.docIp}: ${c.docIp} · ${L.macAddress}: ${c.macAddress}`, `${L.uuid}: ${c.uuid}`, "",
      `=== ${L.cardType} ===`,
      `${L.cardType}: ${c.cardType}`, `${L.cardNumber}: ${c.cardNumber}`, `${L.cardExpiry}: ${c.cardExpiry} (CVV: ${c.cardCvv})`
    );
    return lines.join("\n");
  }

  function exportJson(list) {
    const data = list || current;
    if (!data) return;
    const prefix = Array.isArray(data) ? `batch_addresses_${currentCountry}` : `address_${currentCountry}_${current.zip.replace(/\s/g, "")}`;
    downloadFile(JSON.stringify(data, null, 2), `${prefix}_${Date.now()}.json`, "application/json");
    toast(t("toast.exported"));
  }

  function exportCsv(list, cols) {
    const items = list || (current ? [current] : []);
    if (!items.length) return;
    downloadFile(ID.toCsv(items, cols), `addresses_${currentCountry}_${Date.now()}.csv`, "text/csv;charset=utf-8;");
    toast(t("toast.exportedCsv"));
  }

  function exportSql(list, cols) {
    const items = list || (current ? [current] : []);
    if (!items.length) return;
    downloadFile(ID.toSqlInserts(items, "mock_identities", cols), `addresses_${currentCountry}_${Date.now()}.sql`, "text/sql;charset=utf-8;");
    toast(t("toast.exportedSql"));
  }

  function exportMarkdown(list, cols) {
    const items = list || (current ? [current] : []);
    if (!items.length) return;
    downloadFile(ID.toMarkdownTable(items, cols), `addresses_${currentCountry}_${Date.now()}.md`, "text/markdown;charset=utf-8;");
    toast(t("toast.exportedMd"));
  }

  function toggleFavorite() {
    if (!current) return;
    let favs = getFavorites();
    const idx = favs.findIndex((x) => x.id === current.id);
    if (idx >= 0) {
      favs.splice(idx, 1);
      saveFavorites(favs);
      toast(t("toast.favRemoved"));
    } else {
      favs.unshift(current);
      saveFavorites(favs);
      toast(t("toast.favAdded"));
    }
    updateFavBadge();
  }

  /* ================= IP 区域识别与生成 ================= */
  async function fetchIpLocation(targetIp) {
    targetIp = (targetIp || "").trim();
    if (!targetIp) {
      try {
        const cf = await (await fetchWithTimeout("/api/client-context", {}, 3000)).json();
        if (cf && cf.ok && cf.country) {
          return { ip: cf.ip, countryCode: cf.country.toUpperCase(), region: cf.region || "", city: cf.city || "", source: "Cloudflare" };
        }
      } catch (e) { }
    }
    const url1 = targetIp ? `https://ipwhois.app/json/${encodeURIComponent(targetIp)}` : "https://ipwhois.app/json/";
    try {
      const res = await (await fetchWithTimeout(url1, {}, 4500)).json();
      if (res && res.success !== false && res.country_code) {
        return { ip: res.ip, countryCode: res.country_code.toUpperCase(), region: res.region || "", city: res.city || "", source: "ipwhois" };
      }
    } catch (e) { }
    const url2 = targetIp ? `https://ipapi.co/${encodeURIComponent(targetIp)}/json/` : "https://ipapi.co/json/";
    try {
      const res2 = await (await fetchWithTimeout(url2, {}, 4500)).json();
      if (res2 && res2.country_code) {
        return { ip: res2.ip, countryCode: res2.country_code.toUpperCase(), region: res2.region || "", city: res2.city || "", source: "ipapi" };
      }
    } catch (e) { }
    throw new Error("IP lookup failed");
  }

  async function generateByIp(customIp) {
    const badge = $("ipStatusBadge");
    if (badge) {
      badge.hidden = false;
      badge.className = "ip-status-badge warning";
      badge.textContent = lang === "zh" ? "正在定位 IP 归属地…" : "Detecting IP region…";
    }
    try {
      const loc = await fetchIpLocation(customIp);
      const cc = loc.countryCode;
      if (META[cc]) {
        await ensureCountryData(cc);
        currentCountry = cc;
        localStorage.setItem("addr_country", cc);
        initCountrySelect();
        initFlagChips();
        updateCountryUI();
      }
      await ensureCountryData(currentCountry);

      let matchedState = "";
      let matchedCity = "";
      const cdata = DATA[currentCountry];
      if (cdata && cdata.regions) {
        const regKeys = Object.keys(cdata.regions);
        const searchReg = (loc.region || "").toLowerCase();
        if (searchReg) {
          // 先精确匹配（代码/全名），未命中再降级为包含匹配
          const hitKey = regKeys.find((k) => k.toLowerCase() === searchReg || cdata.regions[k].n.toLowerCase() === searchReg)
            || regKeys.find((k) => k.toLowerCase().includes(searchReg) || cdata.regions[k].n.toLowerCase().includes(searchReg));
          if (hitKey) {
            matchedState = hitKey;
            const regObj = cdata.regions[hitKey];
            const searchCity = (loc.city || "").toLowerCase();
            if (searchCity) {
              const hitCity = regObj.cities.find((c) => c.n.toLowerCase() === searchCity)
                || regObj.cities.find((c) => c.n.toLowerCase().includes(searchCity));
              if (hitCity) matchedCity = hitCity.n;
            }
          }
        }
      }

      if (window._combos) {
        window._combos.selectState(matchedState);
        window._combos.selectCity(matchedCity);
      }

      const opt = {};
      if (matchedState) opt.state = matchedState;
      if (matchedCity) opt.city = matchedCity;
      generate(opt);

      if (badge) {
        badge.className = "ip-status-badge";
        const regStr = [countryName(currentCountry), current.state, current.city].filter(Boolean).join(" ");
        badge.textContent = `✓ ${loc.ip} · ${regStr}`;
      }
      toast(t("toast.ipSuccess"));
    } catch (err) {
      if (badge) {
        badge.className = "ip-status-badge error";
        badge.textContent = lang === "zh" ? "IP 解析失败，请检查输入或网络" : "IP lookup failed";
      }
      toast(t("toast.ipFail"));
    }
  }

  /* ================= 可搜索 Combobox（P0 修复 + 键盘 ↑/↓/Enter/Esc 导航） ================= */
  let cityOptions = [];

  function initComboboxes() {
    const stInput = $("comboStateInput");
    const stBtn = $("comboStateBtn");
    const stList = $("comboStateList");

    const ctInput = $("comboCityInput");
    const ctBtn = $("comboCityBtn");
    const ctList = $("comboCityList");

    let stIdx = -1;
    let ctIdx = -1;

    function highlightOpt(listEl, idx) {
      const opts = listEl.querySelectorAll(".combo-opt");
      opts.forEach((el, i) => el.classList.toggle("kbd-active", i === idx));
      if (idx >= 0 && opts[idx]) opts[idx].scrollIntoView({ block: "nearest" });
    }

    function bindKbd(inputEl, listEl, getIdx, setIdx) {
      inputEl.addEventListener("keydown", (e) => {
        if (listEl.hidden) {
          if (e.key === "ArrowDown") { inputEl.focus(); listEl.hidden = false; }
          return;
        }
        const opts = listEl.querySelectorAll(".combo-opt");
        if (!opts.length) return;
        if (e.key === "ArrowDown") {
          e.preventDefault();
          const next = (getIdx() + 1) % opts.length;
          setIdx(next);
          highlightOpt(listEl, next);
        } else if (e.key === "ArrowUp") {
          e.preventDefault();
          const prev = (getIdx() - 1 + opts.length) % opts.length;
          setIdx(prev);
          highlightOpt(listEl, prev);
        } else if (e.key === "Enter") {
          e.preventDefault();
          const target = opts[getIdx() >= 0 ? getIdx() : 0];
          if (target) target.click();
        } else if (e.key === "Escape") {
          listEl.hidden = true;
          inputEl.setAttribute("aria-expanded", "false");
        }
      });
    }

    function renderStateList(filterText = "") {
      const regs = (DATA[currentCountry] && DATA[currentCountry].regions) || {};
      const keys = Object.keys(regs);
      const ft = filterText.trim().toLowerCase();
      const matched = keys.filter((k) => {
        const name = regs[k].n.toLowerCase();
        return !ft || k.toLowerCase().includes(ft) || name.includes(ft);
      });

      stIdx = -1;
      stList.innerHTML = "";
      const anyOpt = document.createElement("div");
      anyOpt.className = "combo-opt" + ($("selState").value === "" ? " selected" : "");
      anyOpt.innerHTML = `<span>${ID.escHtml(t("flt.anyState"))}</span><span class="opt-count">${keys.length}</span>`;
      anyOpt.onclick = () => selectState("");
      stList.appendChild(anyOpt);

      matched.forEach((k) => {
        const reg = regs[k];
        const opt = document.createElement("div");
        opt.className = "combo-opt" + ($("selState").value === k ? " selected" : "");
        const label = (k !== reg.n && /^[A-Za-z]{1,3}$/.test(k)) ? `${reg.n} (${k})` : reg.n;
        opt.innerHTML = `<span>${ID.escHtml(label)}</span><span class="opt-count">${reg.cities.length}</span>`;
        opt.onclick = () => selectState(k);
        stList.appendChild(opt);
      });

      if (!matched.length) {
        stList.innerHTML = `<div class="combo-empty">${lang === "zh" ? "无匹配州/省" : "No matching region"}</div>`;
      }
    }

    function selectState(val) {
      val = val || "";
      $("selState").value = val;
      const regs = (DATA[currentCountry] && DATA[currentCountry].regions) || {};
      stInput.value = val ? (regs[val] ? regs[val].n : val) : "";
      stList.hidden = true;
      stInput.setAttribute("aria-expanded", "false");
      // 切换州时，如果当前城市不属于新州，自动清空城市
      if (val && $("selCity").value && regs[val] && !regs[val].cities.some((c) => c.n === $("selCity").value)) {
        $("selCity").value = "";
        ctInput.value = "";
      }
      populateCities();
      persistFilters();
    }

    function populateCities() {
      const st = $("selState").value;
      const allRegs = (DATA[currentCountry] && DATA[currentCountry].regions) || {};
      const regs = (st && allRegs[st]) ? { [st]: allRegs[st] } : allRegs;
      let allCities = [];
      Object.keys(regs).forEach((k) => {
        regs[k].cities.forEach((c) => allCities.push(c));
      });
      cityOptions = allCities;
      renderCityList("");
    }

    function renderCityList(filterText = "") {
      const ft = filterText.trim().toLowerCase();
      const matched = cityOptions.filter((c) => !ft || c.n.toLowerCase().includes(ft) || (N.FAMOUS_ZH[c.n] && N.FAMOUS_ZH[c.n].includes(ft)));

      ctIdx = -1;
      ctList.innerHTML = "";
      const anyOpt = document.createElement("div");
      anyOpt.className = "combo-opt" + ($("selCity").value === "" ? " selected" : "");
      anyOpt.innerHTML = `<span>${ID.escHtml(t("flt.anyCity"))}</span><span class="opt-count">${cityOptions.length}</span>`;
      anyOpt.onclick = () => selectCity("");
      ctList.appendChild(anyOpt);

      matched.slice(0, 80).forEach((c) => {
        const opt = document.createElement("div");
        opt.className = "combo-opt" + ($("selCity").value === c.n ? " selected" : "");
        const zh = N.FAMOUS_ZH[c.n];
        const label = lang === "zh" && zh ? `${c.n} · ${zh}` : c.n;
        opt.innerHTML = `<span>${ID.escHtml(label)}</span><span class="opt-count">${ID.escHtml(c.z[0])}</span>`;
        opt.onclick = () => selectCity(c.n);
        ctList.appendChild(opt);
      });

      if (!matched.length) {
        ctList.innerHTML = `<div class="combo-empty">${lang === "zh" ? "无匹配城市" : "No matching city"}</div>`;
      }
    }

    function selectCity(val) {
      val = val || "";
      $("selCity").value = val;
      ctInput.value = val;
      ctList.hidden = true;
      ctInput.setAttribute("aria-expanded", "false");
      persistFilters();
    }

    stInput.onfocus = () => { renderStateList(""); stList.hidden = false; stInput.setAttribute("aria-expanded", "true"); ctList.hidden = true; };
    stInput.oninput = () => {
      if (!stInput.value.trim()) $("selState").value = "";
      renderStateList(stInput.value);
      stList.hidden = false;
    };
    stBtn.onclick = (e) => {
      e.stopPropagation();
      const open = stList.hidden;
      stList.hidden = !open;
      stInput.setAttribute("aria-expanded", String(open));
      ctList.hidden = true;
      if (open) { renderStateList(""); stInput.focus(); }
    };

    ctInput.onfocus = () => { populateCities(); renderCityList(""); ctList.hidden = false; ctInput.setAttribute("aria-expanded", "true"); stList.hidden = true; };
    ctInput.oninput = () => {
      if (!ctInput.value.trim()) $("selCity").value = "";
      renderCityList(ctInput.value);
      ctList.hidden = false;
    };
    ctBtn.onclick = (e) => {
      e.stopPropagation();
      const open = ctList.hidden;
      ctList.hidden = !open;
      ctInput.setAttribute("aria-expanded", String(open));
      stList.hidden = true;
      if (open) { populateCities(); renderCityList(""); ctInput.focus(); }
    };

    bindKbd(stInput, stList, () => stIdx, (v) => { stIdx = v; });
    bindKbd(ctInput, ctList, () => ctIdx, (v) => { ctIdx = v; });

    document.addEventListener("click", (e) => {
      if ($("comboStateWrap") && !$("comboStateWrap").contains(e.target)) { stList.hidden = true; stInput.setAttribute("aria-expanded", "false"); }
      if ($("comboCityWrap") && !$("comboCityWrap").contains(e.target)) { ctList.hidden = true; ctInput.setAttribute("aria-expanded", "false"); }
    });

    window._combos = { selectState, selectCity, populateCities };
  }

  function syncCombos() {
    if (!window._combos) return;
    const regs = (DATA[currentCountry] && DATA[currentCountry].regions) || {};
    const stVal = $("selState").value;
    const ctVal = $("selCity").value;
    $("comboStateInput").value = stVal ? (regs[stVal] ? regs[stVal].n : stVal) : "";
    $("comboCityInput").value = ctVal || "";
    window._combos.populateCities();
  }

  /* ================= 控件初始化 ================= */
  function initCountrySelect() {
    const sel = $("selCountry");
    sel.innerHTML = "";
    CC_LIST.forEach((cc) => {
      const o = document.createElement("option");
      o.value = cc;
      o.textContent = lang === "zh" ? `${META[cc].zh} ${META[cc].name} (${cc})` : `${META[cc].name} (${cc})`;
      sel.appendChild(o);
    });
    sel.value = currentCountry;
  }

  function initContinentTabs() {
    const wrap = $("continentTabs");
    if (!wrap) return;
    wrap.innerHTML = "";
    const conts = [
      { id: "all", zh: "全部", en: "All" },
      { id: "na", zh: "北美洲", en: "N. America" },
      { id: "eu", zh: "欧洲", en: "Europe" },
      { id: "ea", zh: "亚洲", en: "Asia" },
      { id: "sa", zh: "中东/南亚", en: "MidEast" },
      { id: "oc", zh: "大洋洲", en: "Oceania" },
      { id: "la", zh: "拉美/非洲", en: "LatAm/Africa" }
    ];
    conts.forEach((c) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "continent-chip" + (c.id === currentContinent ? " active" : "");
      b.textContent = lang === "zh" ? c.zh : c.en;
      b.onclick = () => {
        currentContinent = c.id;
        document.querySelectorAll(".continent-chip").forEach((el) => el.classList.remove("active"));
        b.classList.add("active");
        initFlagChips();
      };
      wrap.appendChild(b);
    });
  }

  function initFlagChips() {
    const wrap = $("countryChips");
    wrap.innerHTML = "";
    let list = N.POPULAR_CC;
    if (currentContinent !== "all" && N.CONTINENTS[currentContinent]) {
      list = N.CONTINENTS[currentContinent].cc;
    }
    list.forEach((cc) => {
      if (!META[cc]) return;
      const b = document.createElement("button");
      b.className = "flag-chip" + (cc === currentCountry ? " active" : "");
      b.type = "button";
      b.textContent = flagOf(cc);
      b.title = countryName(cc) + " (" + cc + ")";
      b.addEventListener("click", () => setCountry(cc));
      wrap.appendChild(b);
    });
  }

  function renderHotCities() {
    const wrap = $("hotCities");
    wrap.innerHTML = "";
    const collapsed = wrap.classList.contains("collapsed");
    let pairs = [];
    const hot = (DATA[currentCountry] && DATA[currentCountry].hot) || [];
    if (currentCountry === "US") {
      US_HOT_ORDER.forEach((n) => {
        const hit = hot.find((x) => x.n === n);
        if (hit) pairs.push(hit);
      });
      hot.forEach((x) => { if (pairs.length < 16 && !pairs.some((p) => p.n === x.n)) pairs.push(x); });
    } else pairs = hot.slice(0, 16);
    pairs.forEach((p, i) => {
      const b = document.createElement("button");
      b.className = "hot-chip" + (i >= 4 ? " extra" : "");
      if (collapsed && i >= 4) b.classList.add("collapsed-hide");
      b.innerHTML = '<svg><use href="#i-pin"/></svg>';
      const zh = N.FAMOUS_ZH[p.n];
      b.appendChild(document.createTextNode(lang === "zh" && zh ? zh : p.n));
      b.title = p.n + ", " + (((DATA[currentCountry] && DATA[currentCountry].regions[p.r]) || {}).n || p.r);
      b.addEventListener("click", () => {
        if (window._combos) {
          window._combos.selectState(p.r);
          window._combos.selectCity(p.n);
        }
        persistFilters();
        generate();
        window.scrollTo({ top: document.querySelector(".main").offsetTop - 80, behavior: "smooth" });
      });
      wrap.appendChild(b);
    });
  }

  function persistFilters() {
    localStorage.setItem("addr_filters_" + currentCountry, JSON.stringify({
      state: $("selState").value, city: $("selCity").value,
      house: $("chkHouse").checked, osm: $("chkOsm").checked,
      unit: $("chkUnit") ? $("chkUnit").checked : undefined,
      zip4: $("chkZip4") ? $("chkZip4").checked : undefined
    }));
  }

  function restoreFilters() {
    // P0 修复：先清空旧国家筛选值，再按新国家缓存恢复
    $("selState").value = "";
    $("selCity").value = "";
    try {
      const f = JSON.parse(localStorage.getItem("addr_filters_" + currentCountry) || "{}");
      const regs = (DATA[currentCountry] && DATA[currentCountry].regions) || {};
      if (f.state && regs[f.state]) $("selState").value = f.state;
      if (f.city) $("selCity").value = f.city;
      if (typeof f.house === "boolean") $("chkHouse").checked = f.house;
      if (typeof f.osm === "boolean") $("chkOsm").checked = f.osm;
      if (typeof f.unit === "boolean" && $("chkUnit")) $("chkUnit").checked = f.unit;
      if (typeof f.zip4 === "boolean" && $("chkZip4")) $("chkZip4").checked = f.zip4;
    } catch (e) { }
    syncCombos();
  }

  async function setCountry(cc, opts) {
    if (!META[cc]) return;
    if (cc === currentCountry && DATA[cc]) { if (opts && opts.regenerate) generate(); return; }
    if (!DATA[cc]) toast(t("toast.loadingCc"));
    try {
      await ensureCountryData(cc);
    } catch (e) {
      toast(t("toast.loadCcFail"));
      return;
    }
    // 切换国家时清除与地理强绑定的字段锁
    ["street", "city", "zip", "phone"].forEach((k) => lockedFields.delete(k));
    currentCountry = cc;
    localStorage.setItem("addr_country", cc);
    initCountrySelect();
    initFlagChips();
    restoreFilters();
    updateCountryUI();
    persistFilters();
    generate();
  }

  /* ================= 主题切换 (Dark Mode) ================= */
  function toggleTheme() {
    const isDark = document.documentElement.getAttribute("data-theme") === "dark";
    const next = isDark ? "light" : "dark";
    if (next === "dark") document.documentElement.setAttribute("data-theme", "dark");
    else document.documentElement.removeAttribute("data-theme");
    localStorage.setItem("addr_theme", next);
  }

  /* ================= i18n 渲染 ================= */
  function applyI18n() {
    document.documentElement.lang = lang === "zh" ? "zh-CN" : "en";
    document.title = t("doc.title");
    document.querySelectorAll("[data-i18n]").forEach((el) => {
      const v = t(el.getAttribute("data-i18n"));
      if (v) el.textContent = v;
    });
    document.querySelectorAll("[data-i18n-placeholder]").forEach((el) => {
      const v = t(el.getAttribute("data-i18n-placeholder"));
      if (v) el.placeholder = v;
    });
    initCountrySelect();
    initContinentTabs();
    initFlagChips();
    updateCountryUI();
    renderSandboxCards();
    const collapsed = $("hotCities").classList.contains("collapsed");
    $("hotToggle").textContent = collapsed ? t("hot.expand") : t("hot.collapse");
    if (current) render();
    updateVersionUI();
    updateFavBadge();
    renderPresetBar();
    initValidatorCountrySelects();
  }

  function dataBuildTime() { return window.ADDR_DATA_BUILD_TIME || "-"; }
  function updateVersionUI() {
    $("dataVersion").textContent = t("update.version") + ": " + dataBuildTime();
  }

  /* ================= 模态框逻辑 ================= */
  function openModal(title, html) {
    $("modalBody").innerHTML = `<h3>${ID.escHtml(title)}</h3>` + html;
    $("modalMask").hidden = false;
  }
  function closeModal() { $("modalMask").hidden = true; }

  function openAmapKeyModal() {
    const curKey = localStorage.getItem("addr_amap_key") || "";
    const html = `
      <p>${lang === "zh"
        ? "本工具不在源码仓库存放任何 API Key。你可以填入自己的高德开放平台 Web 端 Key（仅保存在当前浏览器的 <code>localStorage</code> 中），即可在地图区切换至高德引擎并自动使用火星坐标（GCJ-02）纠偏。"
        : "No secrets are stored in this repository. Save your own AMap Web key locally in <code>localStorage</code> to enable AMap preview."}</p>
      <div style="display:flex;gap:8px;margin:14px 0">
        <input type="text" id="amapKeyInput" class="cval-input" value="${ID.escHtml(curKey)}" placeholder="${lang === "zh" ? "粘贴你的高德 Web Key…" : "Paste your AMap Web Key…"}">
        <button class="btn solid" id="btnSaveAmapKey">${lang === "zh" ? "保存并生效" : "Save"}</button>
      </div>
      <div style="display:flex;justify-content:space-between;align-items:center">
        <span style="font-size:12px;color:var(--muted)">${curKey ? (lang === "zh" ? "当前状态：已配置" : "Status: Configured") : (lang === "zh" ? "当前状态：未配置" : "Status: Not configured")}</span>
        ${curKey ? `<button class="mini-action danger" id="btnClearAmapKey">${lang === "zh" ? "清除本地 Key" : "Clear Key"}</button>` : ""}
      </div>
    `;
    openModal(t("modal.amap"), html);
    $("btnSaveAmapKey").onclick = () => {
      const k = $("amapKeyInput").value.trim();
      window.USAddressGen.setAmapKey(k);
      if (k) {
        currentMapType = "amap";
        document.querySelectorAll("#mapTabs button").forEach((x) => x.classList.toggle("active", x.dataset.mapType === "amap"));
        renderMap();
        toast(lang === "zh" ? "✓ 高德 Key 已保存" : "✓ AMap Key saved");
      }
      closeModal();
    };
    if ($("btnClearAmapKey")) {
      $("btnClearAmapKey").onclick = () => {
        window.USAddressGen.setAmapKey("");
        toast(lang === "zh" ? "已清除高德 Key" : "AMap Key cleared");
        closeModal();
      };
    }
  }

  function openBookmarkletModal() {
    if (!current) return;
    const code = ID.buildBookmarkletCode(current);
    const label = lang === "zh" ? `⚡ 填入 ${current.fullName} (${current.countryCode})` : `⚡ Fill ${current.fullName} (${current.countryCode})`;
    const html = `
      <p>${lang === "zh"
        ? "无需安装浏览器插件！将下方蓝色按钮<b>直接拖拽到浏览器书签栏</b>，然后打开任意注册/结账页面点一下书签，即可自动填充姓名、账单地址、邮编、电话、邮箱与测试卡号（兼容 React / Vue 受控表单）。"
        : "Zero-install auto-fill! <b>Drag the blue button below to your bookmarks bar</b>, then click it on any signup or checkout page to fill fields automatically."}</p>
      <div class="bm-drag-box">
        <a class="bm-drag-btn" id="bmDragLink" href="#">${ID.escHtml(label)}</a>
        <span style="font-size:12px;color:var(--muted)">${lang === "zh" ? "← 按住鼠标拖到浏览器书签栏" : "← Drag to your bookmarks bar"}</span>
      </div>
      <div style="display:flex;gap:8px;margin-top:10px">
        <button class="btn soft" id="btnCopyBmCode"><svg style="width:14px;height:14px"><use href="#i-copy"/></svg><span>${lang === "zh" ? "复制控制台填表脚本" : "Copy Console Auto-fill Script"}</span></button>
      </div>
      <p style="font-size:12px;color:var(--muted);margin-top:10px">${lang === "zh"
        ? "提示：书签里打包了当前这一套生成数据；每次重新生成新身份后，再次打开本弹窗复制脚本或拖入即可更新。"
        : "Tip: This bookmarklet bundles the current identity snapshot."}</p>
      <div class="ext-card">
        <h4>${lang === "zh" ? "🧩 Chrome / Edge Manifest V3 自动填表扩展（绕过严格 CSP 拦截）" : "🧩 Chrome / Edge Manifest V3 Auto-fill Extension (Bypass Strict CSP)"}</h4>
        <p>${lang === "zh"
          ? "如果目标网站开启了严格 CSP 拦截书签脚本，可下载内置扩展包：解压后打开 <code>chrome://extensions</code> → 开启右上角「开发者模式」→ 点击「加载已解压的扩展程序」选择目录，按 <code>Alt+Shift+F</code> 或右键菜单即可任意页面一键填表。"
          : "For strict-CSP sites that block bookmarklets: download and unzip, open <code>chrome://extensions</code>, enable Developer Mode, click Load unpacked, then press <code>Alt+Shift+F</code> or right-click to autofill."}</p>
        <div style="display:flex;gap:8px;margin-top:8px;flex-wrap:wrap">
          <a class="btn solid" href="extension/adress-autofill-mv3.zip" download="adress-autofill-mv3.zip" style="text-decoration:none">${lang === "zh" ? "⬇ 下载 Chrome / Edge 扩展包 (.zip)" : "⬇ Download MV3 Extension (.zip)"}</a>
          <button type="button" class="btn soft" id="btnCopyExtJson">${lang === "zh" ? "复制当前身份 JSON（供扩展导入）" : "Copy Identity JSON for Extension"}</button>
        </div>
      </div>
    `;
    openModal(t("modal.bookmarklet"), html);
    // 直接通过 DOM 属性赋值 href，避免 innerHTML 对 javascript: 的潜在转义问题
    const link = $("bmDragLink");
    if (link) {
      link.setAttribute("href", code);
      link.addEventListener("click", (e) => { e.preventDefault(); toast(lang === "zh" ? "请按住按钮拖到书签栏使用" : "Drag this button to your bookmarks bar"); });
    }
    $("btnCopyBmCode").onclick = async () => {
      const ok = await copyText(code.replace(/^javascript:/, ""));
      toast(ok ? t("toast.copied") : t("toast.copyFail"));
    };
    const btnExtJson = $("btnCopyExtJson");
    if (btnExtJson) {
      btnExtJson.onclick = async () => {
        const ok = await copyText(JSON.stringify(current, null, 2));
        toast(ok ? t("toast.copied") : t("toast.copyFail"));
      };
    }
  }

  function openSnippetsModal() {
    if (!current) return;
    const origin = (location.origin && location.origin !== "null") ? location.origin : "https://adress-1kx.pages.dev";
    const sn = ID.buildDevSnippets(current, origin, {
      state: $("selState") ? $("selState").value : "",
      city: $("selCity") ? $("selCity").value : "",
      zip4: $("chkZip4") && $("chkZip4").checked,
      unit: $("chkUnit") && $("chkUnit").checked,
      emailDomain: getCustomEmailDomain()
    });
    const tabs = [
      { id: "curl", label: "cURL" },
      { id: "fetchJs", label: "JavaScript (fetch)" },
      { id: "python", label: "Python (requests)" },
      { id: "playwright", label: "Playwright 自动填表" }
    ];
    let activeKey = "curl";
    const html = `
      <p style="font-size:12.5px;color:var(--muted);margin:0 0 8px">${lang === "zh"
        ? `基于当前条件实时生成（国家 <code>${ID.escHtml(current.countryCode)}</code> · Seed <code>${ID.escHtml(current.seed)}</code>）：`
        : `Generated from current selection (Country <code>${ID.escHtml(current.countryCode)}</code> · Seed <code>${ID.escHtml(current.seed)}</code>):`}</p>
      <div class="code-tabs" id="snipTabs">
        ${tabs.map((x, i) => `<button type="button" class="code-tab${i === 0 ? " active" : ""}" data-snip="${x.id}">${ID.escHtml(x.label)}</button>`).join("")}
      </div>
      <textarea id="snipCodeArea" class="code-block" readonly spellcheck="false"></textarea>
      <div style="display:flex;gap:8px;margin-top:10px">
        <button type="button" class="btn solid" id="btnCopySnip"><svg style="width:14px;height:14px"><use href="#i-copy"/></svg><span>${lang === "zh" ? "复制当前代码" : "Copy Code"}</span></button>
        <a class="btn soft" href="${ID.escHtml(sn.apiUrl)}" target="_blank" rel="noopener" style="text-decoration:none">${lang === "zh" ? "在浏览器中预览 API JSON ↗" : "Preview API JSON ↗"}</a>
      </div>
    `;
    openModal(t("modal.snippets"), html);
    const area = $("snipCodeArea");
    const syncCode = () => { if (area) area.value = sn[activeKey] || ""; };
    syncCode();
    document.querySelectorAll("#snipTabs button").forEach((b) => {
      b.addEventListener("click", () => {
        document.querySelectorAll("#snipTabs button").forEach((x) => x.classList.remove("active"));
        b.classList.add("active");
        activeKey = b.dataset.snip;
        syncCode();
      });
    });
    $("btnCopySnip").onclick = async () => {
      const ok = await copyText(sn[activeKey] || "");
      toast(ok ? t("toast.copied") : t("toast.copyFail"));
    };
  }

  function openFavoritesModal() {
    const favs = getFavorites();
    if (!favs.length) {
      openModal(t("modal.fav"), `<p style="text-align:center;padding:24px 0;color:var(--muted)">${lang === "zh" ? "暂无收藏记录。点击生成结果上的 ⭐ 即可收藏优质地址。" : "No saved favorites yet. Click the ⭐ star button to save realistic addresses."}</p>`);
      return;
    }
    let rows = favs.map((f, i) => `
      <tr>
        <td><b>${flagOf(f.countryCode)} ${ID.escHtml(f.country)}</b></td>
        <td><b>${ID.escHtml(f.fullName)}</b></td>
        <td>${ID.escHtml(f.city)}, ${ID.escHtml(f.state)}</td>
        <td><code style="font-size:11px">${ID.escHtml(f.zip)}</code></td>
        <td>
          <div class="act-btn-group">
            <button class="mini-action" onclick="window.USAddressGen.loadFavorite(${i})">${lang === "zh" ? "载入" : "Load"}</button>
            <button class="mini-action" onclick="window.USAddressGen.copyFavorite(${i})">${lang === "zh" ? "复制" : "Copy"}</button>
            <button class="mini-action danger" onclick="window.USAddressGen.deleteFavorite(${i})">${lang === "zh" ? "删除" : "Del"}</button>
          </div>
        </td>
      </tr>
    `).join("");

    const html = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;flex-wrap:wrap;gap:8px">
        <span>${lang === "zh" ? "共收藏 " + favs.length + " 条真实地址" : favs.length + " saved addresses"}</span>
        <div style="display:flex;gap:8px">
          <button class="btn soft" onclick="window.USAddressGen.exportFavoritesCsv()">CSV</button>
          <button class="btn soft" onclick="window.USAddressGen.exportFavoritesSql()">SQL</button>
          <button class="btn ghost" onclick="window.USAddressGen.clearFavorites()">${lang === "zh" ? "清空" : "Clear"}</button>
        </div>
      </div>
      <div class="fav-table-wrap">
        <table class="fav-table">
          <thead><tr><th>${lang === "zh" ? "国家" : "Country"}</th><th>${lang === "zh" ? "姓名" : "Name"}</th><th>${lang === "zh" ? "城市/地区" : "City/State"}</th><th>${lang === "zh" ? "邮编" : "ZIP"}</th><th>${lang === "zh" ? "操作" : "Action"}</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    `;
    openModal(t("modal.fav"), html);
  }

  function openHistoryModal() {
    const hist = getHistory();
    if (!hist.length) {
      openModal(t("modal.hist"), `<p style="text-align:center;padding:24px 0;color:var(--muted)">${lang === "zh" ? "暂无生成历史" : "No recent history"}</p>`);
      return;
    }
    let rows = hist.map((h, i) => `
      <tr>
        <td><b>${flagOf(h.countryCode)} ${ID.escHtml(h.country)}</b></td>
        <td>${ID.escHtml(h.fullName)}</td>
        <td>${ID.escHtml(h.city)}, ${ID.escHtml(h.state)}</td>
        <td><code>#${ID.escHtml(h.seed || "-")}</code></td>
        <td><button class="mini-action" onclick="window.USAddressGen.loadHistory(${i})">${lang === "zh" ? "重新载入" : "Restore"}</button></td>
      </tr>
    `).join("");

    const html = `
      <p style="margin:0 0 10px;font-size:12.5px;color:var(--muted)">${lang === "zh" ? "记录最近生成的 20 条地址（批量生成不会污染历史记录），点击即可恢复：" : "Last 20 generated addresses (batch runs excluded). Click to restore:"}</p>
      <div class="fav-table-wrap">
        <table class="fav-table">
          <thead><tr><th>${lang === "zh" ? "国家" : "Country"}</th><th>${lang === "zh" ? "姓名" : "Name"}</th><th>${lang === "zh" ? "城市" : "City"}</th><th>Seed</th><th>${lang === "zh" ? "操作" : "Action"}</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    `;
    openModal(t("modal.hist"), html);
  }

  function openBatchModal() {
    const colChecks = ID.EXPORT_COLUMNS.map((c) => `
      <label><input type="checkbox" class="batch-col-chk" value="${c.key}" ${c.default ? "checked" : ""}>${ID.escHtml(c.label)}</label>
    `).join("");

    const html = `
      <div class="batch-grid">
        <div class="batch-row">
          <label><b>${lang === "zh" ? "生成数量：" : "Count:"}</b>
            <select id="batchCount">
              <option value="5">5</option>
              <option value="10" selected>10</option>
              <option value="20">20</option>
              <option value="50">50</option>
            </select>
          </label>
          <label><b>${lang === "zh" ? "国家范围：" : "Country scope:"}</b>
            <select id="batchScope">
              <option value="current">${lang === "zh" ? "当前国家（" + currentCountry + "）" : "Current country (" + currentCountry + ")"}</option>
              <option value="multi">${lang === "zh" ? "多国家混合（随机覆盖多国）" : "Multi-country mix"}</option>
            </select>
          </label>
          <button class="btn solid" id="btnRunBatch">${lang === "zh" ? "立即生成" : "Generate Now"}</button>
        </div>
        <div id="batchScopeHint" style="font-size:12px;color:var(--muted)"></div>
        <div style="font-size:12px;color:var(--muted)">${lang === "zh" ? "勾选导出字段（作用于 CSV / SQL / Markdown）：" : "Select columns for CSV / SQL / Markdown:"}</div>
        <div class="export-cols" id="batchCols">${colChecks}</div>
      </div>
      <div id="batchResultArea">
        <p style="color:var(--muted);font-size:13px">${lang === "zh" ? "纯内存极速批量生成，不重载地图且不覆盖历史记录；支持 CSV / JSON / SQL INSERT / Markdown / vCard / Playwright Fixture 导出与复制。" : "In-memory fast batch generation. Supports CSV, JSON, SQL INSERT, Markdown, vCard and Playwright fixture export."}</p>
      </div>
    `;
    openModal(t("modal.batch"), html);

    const getSelectedCols = () => Array.from(document.querySelectorAll(".batch-col-chk:checked")).map((el) => el.value);

    const syncScopeHint = () => {
      const hint = $("batchScopeHint");
      if (!hint) return;
      hint.textContent = ($("batchScope") && $("batchScope").value === "multi") ? t("batch.multiHint") : "";
    };
    if ($("batchScope")) $("batchScope").addEventListener("change", syncScopeHint);
    syncScopeHint();

    $("btnRunBatch").onclick = async () => {
      const cnt = parseInt($("batchCount").value, 10) || 10;
      const scope = $("batchScope") ? $("batchScope").value : "current";
      const runBtn = $("btnRunBatch");
      const list = [];
      if (scope === "multi") {
        // 多国家混合：随机覆盖多国，逐个确保对应分包已加载
        runBtn.disabled = true;
        runBtn.textContent = lang === "zh" ? "加载多国数据中…" : "Loading country data…";
        const others = CC_LIST.filter((c) => c !== currentCountry).slice().sort(() => Math.random() - 0.5);
        const countries = [currentCountry].concat(others).slice(0, Math.max(1, Math.min(cnt, CC_LIST.length)));
        for (let k = 0; k < countries.length; k++) {
          const c = countries[k];
          try { await ensureCountryData(c); } catch (e) { /* 单个国家失败则跳过 */ }
          runBtn.textContent = (lang === "zh" ? "加载数据 " : "Loading ") + (k + 1) + "/" + countries.length + "…";
        }
        const usable = countries.filter((c) => DATA[c] && DATA[c].regions);
        for (let i = 0; i < cnt; i++) {
          const cc = usable.length ? usable[i % usable.length] : currentCountry;
          const rec = buildRecord({
            ignoreLocks: true, allowOsm: false, country: cc,
            state: cc === currentCountry ? undefined : "",
            city: cc === currentCountry ? undefined : ""
          });
          if (rec) list.push(rec);
        }
        runBtn.disabled = false;
        runBtn.textContent = lang === "zh" ? "立即生成" : "Generate Now";
      } else {
        for (let i = 0; i < cnt; i++) {
          // P0 修复：调用纯函数 buildRecord，不触发 DOM/iframe 重载也不冲刷历史记录
          const rec = buildRecord({ ignoreLocks: true, allowOsm: false });
          if (rec) list.push(rec);
        }
      }
      let previewRows = list.slice(0, 10).map((r, i) => `
        <tr>
          <td>${i + 1}</td>
          <td>${ID.escHtml(r.countryCode || "")}</td>
          <td><b>${ID.escHtml(r.fullName)}</b></td>
          <td>${ID.escHtml(r.street)}</td>
          <td>${ID.escHtml(r.city)}, ${ID.escHtml(r.state)}</td>
          <td>${ID.escHtml(r.zip)}</td>
          <td><code>${ID.escHtml(r.nationalId)}</code></td>
        </tr>
      `).join("");

      $("batchResultArea").innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;flex-wrap:wrap;gap:8px">
          <strong style="color:var(--blue-600)">✓ ${lang === "zh" ? `已生成 ${list.length} 条真实地址（预览前 10 条）` : `Generated ${list.length} records (preview 10)`}</strong>
          <div style="display:flex;gap:6px;flex-wrap:wrap">
            <button class="btn soft" id="btnBatchCsv">CSV</button>
            <button class="btn soft" id="btnBatchJson">JSON</button>
            <button class="btn soft" id="btnBatchSql">SQL</button>
            <button class="btn soft" id="btnBatchMd">Markdown</button>
            <button class="btn ghost" id="btnBatchCopySql">${lang === "zh" ? "复制 SQL" : "Copy SQL"}</button>
            <button class="btn soft" id="btnBatchVcard">${ID.escHtml(t("batch.vcard"))}</button>
            <button class="btn soft" id="btnBatchPwTs">${lang === "zh" ? "下载 Playwright Fixture" : "Download Playwright Fixture"}</button>
            <button class="btn soft" id="btnBatchPwJson">${lang === "zh" ? "下载 Fixture JSON" : "Download Fixture JSON"}</button>
            <button class="btn ghost" id="btnBatchCopyPw">${ID.escHtml(t("batch.copyPw"))}</button>
          </div>
        </div>
        <div class="batch-table-wrap">
          <table class="batch-table">
            <thead><tr><th>#</th><th>${lang === "zh" ? "国家" : "CC"}</th><th>${lang === "zh" ? "姓名" : "Name"}</th><th>${lang === "zh" ? "街道" : "Street"}</th><th>${lang === "zh" ? "城市/地区" : "City"}</th><th>${lang === "zh" ? "邮编" : "ZIP"}</th><th>${lang === "zh" ? "证件号" : "ID"}</th></tr></thead>
            <tbody>${previewRows}</tbody>
          </table>
        </div>
      `;
      $("btnBatchCsv").onclick = () => exportCsv(list, getSelectedCols());
      $("btnBatchJson").onclick = () => exportJson(list);
      $("btnBatchSql").onclick = () => exportSql(list, getSelectedCols());
      $("btnBatchMd").onclick = () => exportMarkdown(list, getSelectedCols());
      $("btnBatchCopySql").onclick = async () => {
        const ok = await copyText(ID.toSqlInserts(list, "mock_identities", getSelectedCols()));
        toast(ok ? t("toast.copied") : t("toast.copyFail"));
      };
      $("btnBatchVcard").onclick = () => exportVcard(list, "identities");
      $("btnBatchPwTs").onclick = () => exportPlaywrightFixture(list, { name: "IDENTITY_FIXTURES", format: "ts" });
      $("btnBatchPwJson").onclick = () => exportPlaywrightFixture(list, { name: "identity-fixtures", format: "json" });
      $("btnBatchCopyPw").onclick = async () => {
        const code = ID.toPlaywrightFixture(list, { name: "IDENTITY_FIXTURES", format: "ts", title: t("doc.title") });
        const ok = await copyText(code);
        toast(ok ? t("batch.pwCopied") : t("toast.copyFail"));
      };
    };
  }

  function openUpdateModal() {
    const served = location.protocol === "http:" || location.protocol === "https:";
    if (!served) {
      const cmd = "python tools/update_data.py";
      openModal(t("modal.update"), `
        <p>${lang === "zh"
          ? "当前以 <code>file://</code> 方式打开，浏览器无法直接重建数据。请在项目目录运行以下命令（会重新下载 GeoNames 最新数据并重建 <code>js/countries_data.js</code>），完成后刷新页面即可："
          : "The page was opened via <code>file://</code>, run the command below to update datasets:"}
        </p><pre>${cmd}</pre>
        <button class="btn soft" id="btnCopyCmd"><svg><use href="#i-copy"/></svg><span>复制命令 / Copy command</span></button>`);
      $("btnCopyCmd").addEventListener("click", async () => { await copyText(cmd); toast(t("toast.copied")); });
      return;
    }
    openModal(t("modal.update"), `
      <p id="updHint">${lang === "zh" ? "正在连接更新服务…" : "Connecting to the updater…"}</p>
      <pre id="updLog" style="max-height:300px;overflow:auto"></pre>`);
    startUpdate();
  }

  async function startUpdate() {
    const hint = $("updHint"), log = $("updLog");
    try {
      const ping = await fetch("/api/ping");
      if (!ping.ok) throw new Error("no updater");
      const p = await ping.json().catch(() => ({}));
      if (p.cf) {
        hint.innerHTML = lang === "zh" ? "检测到 Cloudflare 部署，正在打开在线数据更新页…" : "Opening the online updater…";
        setTimeout(() => { location.href = "/update.html"; }, 600);
        return;
      }
    } catch (e) {
      hint.innerHTML = lang === "zh"
        ? "当前 HTTP 服务不带更新接口。请改用 <code>python server.py</code> 启动，或在命令行运行 <code>python tools/update_data.py</code>。"
        : "This server has no updater endpoint. Start with <code>python server.py</code> or run <code>python tools/update_data.py</code>.";
      return;
    }
    try {
      const r = await fetch("/api/update", { method: "POST" });
      if (r.status === 409) { hint.textContent = lang === "zh" ? "更新已在进行中…" : "Update already running…"; }
      else if (!r.ok) throw new Error("start failed");
      else hint.textContent = lang === "zh" ? "正在重新下载 GeoNames 数据（约 1-3 分钟）…" : "Re-downloading GeoNames data…";
    } catch (e) {
      hint.textContent = lang === "zh" ? "更新启动失败。" : "Failed to start the update.";
      return;
    }
    const timer = setInterval(async () => {
      try {
        const s = await (await fetch("/api/update/status")).json();
        log.textContent = (s.log || []).join("\n");
        log.scrollTop = log.scrollHeight;
        if (!s.running && s.started) {
          clearInterval(timer);
          if (s.ok) {
            hint.textContent = lang === "zh" ? "✓ 数据已更新，正在刷新页面…" : "✓ Data updated, reloading…";
            setTimeout(() => location.reload(), 1200);
          } else {
            hint.textContent = lang === "zh" ? "✗ 更新失败，请查看上方日志。" : "✗ Update failed.";
          }
        }
      } catch (e) { }
    }, 800);
  }

  /* ================= 信用卡批量生成器 & 支付网关沙箱卡 ================= */
  const CC_STYLES = {
    Visa:            { cls: "cc-visa",    mark: "<span class='mark-visa'>VISA</span>" },
    MasterCard:      { cls: "cc-master",  mark: "<span class='mark-mc'><i></i><i></i></span>" },
    AmericanExpress: { cls: "cc-amex",    mark: "<span class='mark-amex'>AMEX</span>" },
    ChinaUnionPay:   { cls: "cc-upay",    mark: "<span class='mark-up'><i></i><i></i><i></i></span>" },
    DinersClub:      { cls: "cc-diners",  mark: "<span class='mark-dc'><i></i></span>" },
    Discover:        { cls: "cc-discover",mark: "<span class='mark-disc'>DISC<i>O</i>VER</span>" },
    JCB:             { cls: "cc-jcb",     mark: "<span class='mark-jcb'><i>J</i><i>C</i><i>B</i></span>" },
    Maestro:         { cls: "cc-maestro", mark: "<span class='mark-maestro'>Maestro</span>" },
    RuPay:           { cls: "cc-rupay",   mark: "<span class='mark-rupay'>RuPay</span>" },
    Mir:             { cls: "cc-mir",     mark: "<span class='mark-mir'>MIR</span>" },
    Troy:            { cls: "cc-troy",    mark: "<span class='mark-troy'>troy</span>" },
    UATP:            { cls: "cc-uatp",    mark: "<span class='mark-uatp'>UATP</span>" },
    Elo:             { cls: "cc-elo",     mark: "<span class='mark-elo'>elo</span>" },
    Hipercard:       { cls: "cc-hiper",   mark: "<span class='mark-hiper'>Hipercard</span>" },
    Dankort:         { cls: "cc-dankort", mark: "<span class='mark-dankort'>Dankort</span>" }
  };
  let ccCards = [];

  function ccCardName() {
    const meta = META[currentCountry] || META.US;
    const loc = LOCALES[meta.locale] || LOCALES.en;
    const first = rand(coin(0.5) ? loc.m : loc.f);
    const last = rand(loc.l);
    return loc.order === "lf" ? `${last} ${first}` : `${first} ${last}`;
  }

  function generateCards(type, count) {
    if (!CC.RULES[type]) { toast(t("cgen.errType")); return []; }
    if (count > 10) { toast(t("cgen.errMax")); return []; }
    if (!count || count < 1) { toast(t("cgen.errMin")); return []; }
    RNG.rng = Math.random;
    const style = CC_STYLES[type] || { cls: "cc-misc", mark: "" };
    ccCards = [];
    for (let i = 0; i < count; i++) {
      let num;
      try { num = CC.makeNumber(type, rngf); } catch (e) { continue; }
      ccCards.push({
        type,
        label: CC.DISPLAY[type] || type,
        number: num,
        numberFmt: CC.groupNumber(num, type),
        name: ccCardName(),
        validThrough: CC.makeExpiry(rngf, new Date()),
        cvv: CC.makeCvv(type, rngf),
        cls: style.cls,
        mark: style.mark
      });
    }
    ccRender();
    return ccCards;
  }

  function ccCardText(c) {
    return `${c.label} | ${c.numberFmt} | CVV ${c.cvv} | ${c.validThrough} | ${c.name}`;
  }

  function ccCopyAll() {
    if (!ccCards.length) { toast(t("cgen.empty")); return; }
    copyText(ccCards.map(ccCardText).join("\n")).then((ok) => {
      toast(ok ? t("cgen.copiedAll") : t("toast.copyFail"));
      if (ok) flash($("cgenCopyAll"));
    });
  }

  function ccExportCsv() {
    if (!ccCards.length) { toast(t("cgen.empty")); return; }
    const headers = ["Brand", "Number", "CVV", "Valid Thru", "Cardholder"];
    const rows = ccCards.map((c) => [ID.csvCell(c.label), ID.csvCell(c.numberFmt), ID.csvCell(c.cvv), ID.csvCell(c.validThrough), ID.csvCell(c.name)]);
    const csvContent = "\uFEFF" + [headers.join(",")].concat(rows.map((e) => e.join(","))).join("\n");
    downloadFile(csvContent, "test_cards_" + ccCards[0].type + "_" + ccCards.length + "_" + Date.now() + ".csv", "text/csv;charset=utf-8;");
    toast(t("cgen.exported"));
  }

  function ccRender() {
    const grid = $("cgenGrid");
    if (!grid) return;
    grid.innerHTML = ccCards.map((c, i) => `
      <div class="ccard ${c.cls}" data-i="${i}">
        <div class="ccard-head"><span class="ccard-brand">${ID.escHtml(c.label)}</span><span class="ccard-chip"></span></div>
        <div class="cc-copy ccard-num" data-field="number" title="${ID.escHtml(c.numberFmt)}">${ID.escHtml(c.numberFmt)}<span class="ccard-tip">${t("cgen.clickCopy")}</span></div>
        <div class="ccard-row">
          <span class="cc-copy ccard-kv" data-field="cvv"><i>${t("cgen.cvv")}</i> ${ID.escHtml(c.cvv)}<span class="ccard-tip">${t("cgen.clickCopy")}</span></span>
          <span class="cc-copy ccard-kv" data-field="validThrough"><i>${t("cgen.valid")}</i> ${ID.escHtml(c.validThrough)}<span class="ccard-tip">${t("cgen.clickCopy")}</span></span>
        </div>
        <div class="ccard-foot">
          <span class="cc-copy ccard-name" data-field="name">${ID.escHtml(c.name)}<span class="ccard-tip">${t("cgen.clickCopy")}</span></span>
          <span class="ccard-mark">${c.mark}</span>
        </div>
      </div>`).join("");
  }

  function ccCopyHandler(e) {
    const wrap = e.target.closest(".cc-copy");
    if (!wrap) return;
    const holder = wrap.closest(".ccard");
    const card = holder && ccCards[+holder.dataset.i];
    if (!card) return;
    const raw = card[wrap.dataset.field];
    if (!raw) return;
    copyText(raw).then((ok) => {
      const tip = wrap.querySelector(".ccard-tip");
      if (!ok) { toast(t("toast.copyFail")); return; }
      if (tip) {
        tip.textContent = t("cgen.copied");
        wrap.classList.add("copied");
        setTimeout(() => { wrap.classList.remove("copied"); tip.textContent = t("cgen.clickCopy"); }, 2000);
      } else {
        toast(t("toast.copied"));
      }
    });
  }

  function renderSandboxCards() {
    const grid = $("sandboxGrid");
    if (!grid) return;
    const list = ID.SANDBOX_CARDS[currentSandboxGw] || [];
    const tagLabels = {
      ok: lang === "zh" ? "成功" : "Success",
      "3ds": "3DS2",
      warn: lang === "zh" ? "警告/拒付" : "Warning",
      bad: lang === "zh" ? "拒绝/失败" : "Decline"
    };
    grid.innerHTML = list.map((c, idx) => `
      <div class="sandbox-card" data-sb-idx="${idx}" title="${t("cgen.clickCopy")}">
        <div class="sb-top">
          <span class="sb-brand">${ID.escHtml(CC.DISPLAY[c.brand] || c.brand)}</span>
          <span class="sb-tag ${c.tag === "3ds" ? "t3ds" : c.tag}">${ID.escHtml(tagLabels[c.tag] || c.tag)}</span>
        </div>
        <div class="sb-num mono">${ID.escHtml(c.number)}</div>
        <div class="sb-desc">${ID.escHtml(lang === "zh" ? c.zh : c.en)}</div>
        <div class="sb-meta mono"><span>EXP: ${ID.escHtml(c.exp)}</span><span>CVC: ${ID.escHtml(c.cvc)}</span></div>
      </div>
    `).join("");
  }

  /* ================= 信用卡校验器 ================= */
  function runValidator() {
    const input = $("cvalInput"), out = $("cvalResult");
    if (!input || !out) return;
    const raw = input.value.trim();
    if (!raw) { input.focus(); return; }
    const res = CC.validate(raw);
    const known = res.brand !== "Unknown";
    out.innerHTML = `
      <span class="cval-badge ${res.valid ? "ok" : "bad"}">${res.valid ? t("cval.valid") : t("cval.invalid")}</span>
      <span class="cval-chip">${t("cval.brand")}: <b>${ID.escHtml(known ? CC.DISPLAY[res.brand] : t("cval.unknown"))}</b></span>
      ${known ? `<span class="cval-chip">${ID.escHtml(res.formatted)}</span>` : ""}
      <span class="cval-len">${res.digits.length} digit(s)</span>`;
    out.classList.toggle("show", true);
    if (res.valid) toast(t("cval.valid") + (known ? " · " + CC.DISPLAY[res.brand] : ""));
    else toast(t("cval.invalid"));
  }

  function bindCgen() {
    if (!$("cgenBtn")) return;
    const run = () => {
      const qty = parseInt($("cgenQty").value || "0", 10);
      generateCards($("cgenType").value, isNaN(qty) ? 0 : qty);
    };
    $("cgenBtn").addEventListener("click", run);
    $("cgenType").addEventListener("change", () => {
      $("cgenQty").value = "1";
      ccCards = []; ccRender();
    });
    $("cgenGrid").addEventListener("click", ccCopyHandler);
    if ($("cgenCopyAll")) $("cgenCopyAll").addEventListener("click", ccCopyAll);
    if ($("cgenExportCsv")) $("cgenExportCsv").addEventListener("click", ccExportCsv);
    // 自定义 6-8 位 BIN 前缀生成：补齐长度 + Luhn 校验 + 自动识别卡组织
    if ($("cgenBinBtn")) {
      $("cgenBinBtn").addEventListener("click", generateBinCards);
      if ($("cgenBin")) {
        $("cgenBin").addEventListener("keydown", (e) => {
          if (e.key === "Enter") { e.preventDefault(); generateBinCards(); }
        });
        $("cgenBin").addEventListener("input", () => {
          const clean = $("cgenBin").value.replace(/\D/g, "").slice(0, 8);
          if (clean !== $("cgenBin").value) $("cgenBin").value = clean;
        });
      }
    }

    // 切换 随机 Luhn 生成 / 支付网关沙箱卡
    document.querySelectorAll("#cgenModeTabs button").forEach((b) => {
      b.addEventListener("click", () => {
        document.querySelectorAll("#cgenModeTabs button").forEach((x) => x.classList.remove("active"));
        b.classList.add("active");
        const isSb = b.dataset.cgenMode === "sandbox";
        $("cgenRandomPanel").hidden = isSb;
        $("cgenSandboxPanel").hidden = !isSb;
        if (isSb) renderSandboxCards();
      });
    });

    document.querySelectorAll("#sandboxGatewayTabs button").forEach((b) => {
      b.addEventListener("click", () => {
        document.querySelectorAll("#sandboxGatewayTabs button").forEach((x) => x.classList.remove("active"));
        b.classList.add("active");
        currentSandboxGw = b.dataset.gw;
        renderSandboxCards();
      });
    });

    if ($("sandboxGrid")) {
      $("sandboxGrid").addEventListener("click", async (e) => {
        const cardEl = e.target.closest(".sandbox-card");
        if (!cardEl) return;
        const card = (ID.SANDBOX_CARDS[currentSandboxGw] || [])[+cardEl.dataset.sbIdx];
        if (!card) return;
        const ok = await copyText(card.number.replace(/\s/g, ""));
        if (ok) { toast(`${t("toast.copied")} · ${card.number} (CVC ${card.cvc})`); flash(cardEl); }
      });
    }

    document.addEventListener("keydown", (e) => {
      if (e.key !== "Enter") return;
      if (!(e.target.closest && e.target.closest("#cgenRandomPanel"))) return;
      e.preventDefault();
      run();
    });

    if ($("cvalBtn")) {
      $("cvalBtn").addEventListener("click", runValidator);
      $("cvalInput").addEventListener("keydown", (e) => {
        if (e.key === "Enter") { e.preventDefault(); runValidator(); }
      });
      $("cvalInput").addEventListener("input", () => {
        const v = $("cvalInput").value.replace(/[^\d]/g, "");
        if (v.length >= 12) runValidator();
        else { const out = $("cvalResult"); out.classList.remove("show"); }
      });
    }

    // 综合校验器 Tab（信用卡 / 证件·IBAN·邮编 / 邮编 36 国 / 电话 E.164）
    const valPanels = { card: "cvalPanel", id: "idvalPanel", postal: "postalvalPanel", phone: "phonevalPanel" };
    document.querySelectorAll("#valModeTabs button").forEach((b) => {
      b.addEventListener("click", () => {
        document.querySelectorAll("#valModeTabs button").forEach((x) => x.classList.remove("active"));
        b.classList.add("active");
        const mode = b.dataset.valMode || "card";
        Object.keys(valPanels).forEach((k) => {
          const el = $(valPanels[k]);
          if (el) el.hidden = k !== mode;
        });
      });
    });

    function runIdValidator() {
      const inp = $("idvalInput");
      const out = $("idvalResult");
      const kind = $("idvalKind") ? $("idvalKind").value : "auto";
      if (!inp || !out) return;
      const raw = inp.value.trim();
      if (!raw) { out.classList.remove("show"); return; }
      const r = ID.validateAnyId(raw, kind, currentCountry);
      const badge = r.valid
        ? `<span class="cval-badge ok">✓ ${lang === "zh" ? "校验通过" : "Valid"}</span>`
        : `<span class="cval-badge bad">✗ ${lang === "zh" ? "校验未通过" : "Invalid"}</span>`;
      const typeLabel = lang === "zh" ? r.labelZh : r.labelEn;
      const detail = lang === "zh" ? r.detailZh : r.detailEn;
      out.innerHTML = `${badge}<div class="cval-meta"><b>${ID.escHtml(typeLabel)}</b> · ${ID.escHtml(detail)}${r.normalized ? ` · <button type="button" class="cval-chip" data-copy-val="${ID.escHtml(r.normalized)}">${ID.escHtml(r.normalized)}</button>` : ""}</div>`;
      out.classList.add("show");
      const chip = out.querySelector(".cval-chip");
      if (chip) {
        chip.addEventListener("click", async () => {
          const ok = await copyText(chip.dataset.copyVal);
          if (ok) toast(t("toast.copied"));
        });
      }
    }

    if ($("idvalBtn")) {
      $("idvalBtn").addEventListener("click", runIdValidator);
      $("idvalInput").addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); runIdValidator(); } });
      $("idvalKind").addEventListener("change", () => { if ($("idvalInput").value.trim()) runIdValidator(); });
      if ($("btnFillIdNat")) $("btnFillIdNat").addEventListener("click", () => {
        if (!current || !current.nationalId) return;
        $("idvalKind").value = "auto";
        $("idvalInput").value = current.nationalId;
        runIdValidator();
      });
      if ($("btnFillIdBank")) $("btnFillIdBank").addEventListener("click", () => {
        if (!current || !current.bankAccount) return;
        $("idvalKind").value = /^[A-Z]{2}\d{2}/.test(current.bankAccount.replace(/\s+/g, "")) ? "iban" : "auto";
        $("idvalInput").value = current.bankAccount;
        runIdValidator();
      });
      if ($("btnFillIdZip")) $("btnFillIdZip").addEventListener("click", () => {
        if (!current || !current.zip) return;
        $("idvalKind").value = "postal";
        $("idvalInput").value = current.zip;
        runIdValidator();
      });
    }

    // 36 国邮编校验器
    if ($("postalvalBtn")) {
      $("postalvalBtn").addEventListener("click", runPostalValidator);
      $("postalvalInput").addEventListener("input", runPostalValidator);
      $("postalvalInput").addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); runPostalValidator(); } });
      if ($("postalvalCountry")) $("postalvalCountry").addEventListener("change", () => { if ($("postalvalInput").value.trim()) runPostalValidator(); });
      if ($("btnFillPostalZip")) $("btnFillPostalZip").addEventListener("click", () => {
        if (!current || !current.zip) return;
        if ($("postalvalCountry")) $("postalvalCountry").value = current.countryCode;
        $("postalvalInput").value = current.zip;
        runPostalValidator();
      });
    }
    // 电话 E.164 校验器
    if ($("phonevalBtn")) {
      $("phonevalBtn").addEventListener("click", runPhoneValidator);
      $("phonevalInput").addEventListener("input", runPhoneValidator);
      $("phonevalInput").addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); runPhoneValidator(); } });
      if ($("phonevalCountry")) $("phonevalCountry").addEventListener("change", () => { if ($("phonevalInput").value.trim()) runPhoneValidator(); });
      if ($("btnFillPhone")) $("btnFillPhone").addEventListener("click", () => {
        if (!current) return;
        const v = (current.phoneVariants && (current.phoneVariants.e164 || current.phoneVariants.intl)) || current.phone || "";
        if (!v) return;
        if ($("phonevalCountry")) $("phonevalCountry").value = current.countryCode;
        $("phonevalInput").value = v;
        runPhoneValidator();
      });
    }
  }

  /* ================= Track B：场景预设 / 二维码 / vCard / BIN / 校验器 / 离线缓存 ================= */

  /* ---- 场景化预设（内置 6 个 + 自定义本地 Preset） ---- */
  const CUSTOM_PRESET_KEY = "addr_custom_presets_v1";
  let activePresetId = "";

  function getCustomPresets() {
    try {
      const raw = JSON.parse(localStorage.getItem(CUSTOM_PRESET_KEY) || "[]");
      return Array.isArray(raw) ? raw.filter((p) => p && p.id && p.country && META[String(p.country).toUpperCase()]) : [];
    } catch (e) { return []; }
  }

  function saveCustomPresets(list) {
    try { localStorage.setItem(CUSTOM_PRESET_KEY, JSON.stringify(list.slice(0, 30))); } catch (e) { /* ignore */ }
  }

  function allPresets() {
    const builtin = ((GEN && GEN.PRESETS) || []).map((p) => Object.assign({ builtin: true }, p));
    const custom = getCustomPresets().map((p) => Object.assign({ builtin: false }, p));
    return builtin.concat(custom);
  }

  function presetLabel(p) {
    return lang === "zh" ? (p.labelZh || p.labelEn || p.id) : (p.labelEn || p.labelZh || p.id);
  }

  function renderPresetBar() {
    const bar = $("presetBar");
    if (!bar) return;
    bar.innerHTML = allPresets().map((p) => {
      const id = ID.escHtml(p.id);
      const tip = ID.escHtml(lang === "zh" ? (p.descZh || "") : (p.descEn || ""));
      return `<span class="preset-pill${p.id === activePresetId ? " active" : ""}" title="${tip}">`
        + `<button type="button" class="preset-apply" data-preset-apply="${id}">${ID.escHtml(presetLabel(p))}</button>`
        + (p.builtin ? "" : `<button type="button" class="preset-x" data-preset-del="${id}" aria-label="${lang === "zh" ? "删除预设" : "Delete preset"}">×</button>`)
        + `</span>`;
    }).join("");
    bar.querySelectorAll("[data-preset-apply]").forEach((b) => {
      b.addEventListener("click", () => applyPresetById(b.getAttribute("data-preset-apply")));
    });
    bar.querySelectorAll("[data-preset-del]").forEach((b) => {
      b.addEventListener("click", (e) => {
        e.stopPropagation();
        if (!window.confirm(t("preset.deleteConfirm"))) return;
        const delId = b.getAttribute("data-preset-del");
        saveCustomPresets(getCustomPresets().filter((p) => p.id !== delId));
        if (activePresetId === delId) activePresetId = "";
        renderPresetBar();
        toast(t("preset.deleted"));
      });
    });
  }

  function saveCurrentPreset() {
    if (!current) return;
    const name = (window.prompt(t("preset.savePrompt"), lang === "zh" ? "我的预设" : "My preset") || "").trim();
    if (!name) return;
    const stateVal = $("selState") ? $("selState").value : "";
    const freeStates = ["AK", "DE", "MT", "NH", "OR"];
    const p = {
      id: "custom-" + Date.now().toString(36) + "-" + Math.floor(Math.random() * 46656).toString(36),
      labelZh: name.slice(0, 40),
      labelEn: name.slice(0, 40),
      descZh: "自定义预设",
      descEn: "Custom preset",
      country: currentCountry,
      state: stateVal,
      city: $("selCity") ? $("selCity").value : "",
      taxFree: currentCountry === "US" && freeStates.indexOf(current.state) >= 0,
      free: currentCountry === "US" && freeStates.indexOf(current.state) >= 0,
      billingTpl: currentBillingTpl,
      emailAlias: getCustomEmailAlias(),
      emailDomain: getCustomEmailDomain(),
      house: $("chkHouse") ? $("chkHouse").checked : true,
      unit: $("chkUnit") ? $("chkUnit").checked : false,
      zip4: $("chkZip4") ? $("chkZip4").checked : false,
      locks: Array.from(lockedFields),
      custom: true
    };
    const list = getCustomPresets();
    list.push(p);
    saveCustomPresets(list);
    activePresetId = p.id;
    renderPresetBar();
    toast(t("preset.saved"));
  }

  async function applyPresetById(id) {
    const p = allPresets().find((x) => x.id === id);
    if (!p) return;
    activePresetId = id;
    renderPresetBar();
    const cc = String(p.country || currentCountry).toUpperCase();
    if (META[cc] && cc !== currentCountry) {
      await setCountry(cc);
    } else if (META[cc] && !DATA[cc]) {
      try { await ensureCountryData(cc); } catch (e) { /* ignore */ }
    }
    if ($("chkHouse")) $("chkHouse").checked = p.house !== undefined ? !!p.house : true;
    if ($("chkUnit")) $("chkUnit").checked = !!p.unit;
    if ($("chkZip4")) $("chkZip4").checked = !!p.zip4;
    const regions = (DATA[currentCountry] && DATA[currentCountry].regions) || {};
    const stateVal = p.state && regions[p.state] ? p.state : "";
    if (window._combos) {
      window._combos.selectState(stateVal);
      window._combos.selectCity(p.city || "");
    }
    if ($("customEmailAlias")) {
      $("customEmailAlias").value = p.emailAlias || "";
      persistEmailAlias();
    }
    if ($("customEmailDomain")) {
      const dom = p.emailDomain || "";
      $("customEmailDomain").value = dom;
      try {
        if (dom) localStorage.setItem("addr_custom_email_domain", dom);
        else localStorage.removeItem("addr_custom_email_domain");
      } catch (e) { /* ignore */ }
    }
    lockedFields.clear();
    (Array.isArray(p.locks) ? p.locks : []).forEach((k) => lockedFields.add(k));
    renderLockButtons();
    if (p.billingTpl) {
      currentBillingTpl = p.billingTpl;
      try { localStorage.setItem("addr_billing_tpl", p.billingTpl); } catch (e) { /* ignore */ }
    }
    persistFilters();
    generate({
      state: stateVal,
      city: p.city || "",
      taxFree: !!p.taxFree,
      free: !!p.taxFree,
      billing: p.billingTpl || currentBillingTpl,
      emailAlias: p.emailAlias || ""
    });
    toast(t("preset.applied") + " · " + presetLabel(p));
  }

  /* ---- vCard / Playwright 导出 ---- */
  function exportVcard(list, filenamePrefix) {
    const items = Array.isArray(list) ? list : (list ? [list] : (current ? [current] : []));
    if (!items.length) return;
    const text = items.map((r) => ID.toVCard(r)).join("\r\n");
    downloadFile(text, `${filenamePrefix || "contacts"}_${Date.now()}.vcf`, "text/vcard;charset=utf-8");
    toast(t("toast.vcard"));
  }

  function exportPlaywrightFixture(list, opts) {
    const items = Array.isArray(list) ? list : (list ? [list] : (current ? [current] : []));
    if (!items.length) return "";
    const meta = Object.assign({
      name: "IDENTITY_FIXTURES",
      format: "ts",
      title: t("doc.title") || "Address Generator",
      origin: (location.origin && location.origin !== "null") ? location.origin : ""
    }, opts || {});
    const code = ID.toPlaywrightFixture(items, meta);
    const isJson = String(meta.format).toLowerCase() === "json";
    const base = String(meta.name || "identities").replace(/[^A-Za-z0-9_$.-]/g, "_");
    downloadFile(code, base + (isJson ? ".json" : ".fixture.ts"), isJson ? "application/json;charset=utf-8" : "text/typescript;charset=utf-8");
    toast(t("batch.pwExported"));
    return code;
  }

  /* ---- 二维码弹窗（分享链接 QR / vCard 联系人 QR） ---- */
  function openQrModal(initialTab) {
    if (!current) { toast(t("qr.noData")); return; }
    let tab = initialTab === "vcard" ? "vcard" : "share";
    let lastSvg = "";
    const html = `
      <div class="seg-tabs qr-tabs" id="qrTabs">
        <button type="button" class="seg-tab" data-qr-tab="share">${ID.escHtml(t("qr.tabShare"))}</button>
        <button type="button" class="seg-tab" data-qr-tab="vcard">${ID.escHtml(t("qr.tabVcard"))}</button>
      </div>
      <div class="qr-stage" id="qrStage"></div>
      <div class="qr-meta" id="qrMeta"></div>
      <div class="qr-actions">
        <button type="button" class="btn solid" id="btnQrDownload">${ID.escHtml(t("qr.downloadSvg"))}</button>
        <button type="button" class="btn soft" id="btnQrCopy">${ID.escHtml(t("q.copyAll"))}</button>
      </div>`;
    openModal(t("qr.title"), html);
    // vCard 二维码用紧凑版（≤271 字节，适配 Version 10-L）；复制按钮仍给完整 vCard
    const textFor = (which, forQr) => {
      if (which !== "vcard") return buildShareUrl();
      if (!forQr) return ID.toVCard(current);
      try { return ID.toVCard(current, { compact: true, maxBytes: 271 }); }
      catch (e) { return ID.toVCard(current); }
    };
    const renderQr = () => {
      const text = textFor(tab, true);
      lastSvg = "";
      // 先试 M，内容偏长时降级到 L（仍无法容纳才显示错误）
      for (const ec of ["M", "L"]) {
        try { lastSvg = QR.toSvg(text, { ecc: ec, margin: 4 }); if (lastSvg) break; }
        catch (e) { lastSvg = ""; }
      }
      $("qrStage").innerHTML = lastSvg || `<p>${ID.escHtml(lang === "zh" ? "内容过长，无法生成二维码" : "Content too long for QR")}</p>`;
      const hint = tab === "vcard" ? t("qr.vcardHint") : t("qr.shareHint");
      $("qrMeta").textContent = hint + " — " + text.slice(0, 180).replace(/\r?\n/g, " / ") + (text.length > 180 ? "…" : "");
      document.querySelectorAll("#qrTabs button").forEach((b) => b.classList.toggle("active", b.getAttribute("data-qr-tab") === tab));
    };
    document.querySelectorAll("#qrTabs button").forEach((b) => {
      b.addEventListener("click", () => { tab = b.getAttribute("data-qr-tab"); renderQr(); });
    });
    $("btnQrDownload").onclick = () => {
      if (!lastSvg) { toast(t("qr.noData")); return; }
      downloadFile('<?xml version="1.0" encoding="UTF-8"?>\n' + lastSvg, "qr_" + tab + "_" + (current.seed || "card") + ".svg", "image/svg+xml;charset=utf-8");
      toast(t("qr.downloaded"));
    };
    $("btnQrCopy").onclick = async () => {
      const ok = await copyText(textFor(tab, false));
      toast(ok ? t("qr.copied") : t("toast.copyFail"));
    };
    renderQr();
  }

  /* ---- 信用卡按自定义 BIN 前缀生成 ---- */
  function generateBinCards() {
    const binRaw = ($("cgenBin") ? $("cgenBin").value : "").replace(/\D/g, "");
    const qtyRaw = parseInt($("cgenBinQty") ? $("cgenBinQty").value : "1", 10);
    const qty = Math.min(Math.max(isNaN(qtyRaw) ? 1 : qtyRaw, 1), 20);
    if (binRaw.length < 6 || binRaw.length > 8) { toast(t("cgen.binInvalid")); return []; }
    let list;
    try {
      list = CC.generateCardsByBin(binRaw, qty, rngf);
    } catch (e) { toast(t("cgen.binInvalid")); return []; }
    ccCards = list.map((c) => {
      const style = CC_STYLES[c.brand] || { cls: "cc-misc", mark: "" };
      return {
        type: c.brand,
        label: c.cardType,
        number: c.number,
        numberFmt: c.formatted,
        name: c.holderName,
        validThrough: c.expiry,
        cvv: c.cvv,
        cls: style.cls,
        mark: style.mark
      };
    });
    ccRender();
    return ccCards;
  }

  /* ---- 36 国邮编 / 电话 E.164 校验器 ---- */
  function fillValCountry(sel, prefer) {
    if (!sel) return;
    const cur = prefer || sel.value || currentCountry;
    sel.innerHTML = CC_LIST.map((cc) => {
      const label = lang === "zh" ? `${META[cc].zh} ${META[cc].name} (${cc})` : `${META[cc].name} (${cc})`;
      return `<option value="${ID.escHtml(cc)}">${ID.escHtml(label)}</option>`;
    }).join("");
    sel.value = CC_LIST.indexOf(cur) >= 0 ? cur : (CC_LIST.indexOf(currentCountry) >= 0 ? currentCountry : "US");
  }

  function initValidatorCountrySelects() {
    fillValCountry($("postalvalCountry"), $("postalvalCountry") ? $("postalvalCountry").value : "");
    fillValCountry($("phonevalCountry"), $("phonevalCountry") ? $("phonevalCountry").value : "");
  }

  function runPostalValidator() {
    const inp = $("postalvalInput"), out = $("postalvalResult"), sel = $("postalvalCountry");
    if (!inp || !out) return;
    const raw = inp.value.trim();
    if (!raw) { out.classList.remove("show"); out.innerHTML = ""; return; }
    const cc = sel ? sel.value : currentCountry;
    const r = ID.validatePostalCode(raw, cc);
    out.innerHTML = `<span class="cval-badge ${r.valid ? "ok" : "bad"}">${r.valid
      ? "✓ " + (lang === "zh" ? "邮编格式有效" : "Valid postal code")
      : "✗ " + (lang === "zh" ? "邮编格式无效" : "Invalid postal code")}</span>`
      + `<span class="cval-chip">${ID.escHtml(cc)}</span>`
      + (r.normalized ? `<span class="cval-chip mono">${ID.escHtml(r.normalized)}</span>` : "")
      + `<div class="cval-meta"><b>${ID.escHtml(t("postal.expected"))}</b> ${ID.escHtml(r.expected || "")}`
      + (r.messageZh ? " · " + ID.escHtml(lang === "zh" ? r.messageZh : r.messageEn) : "") + `</div>`;
    out.classList.add("show");
  }

  function runPhoneValidator() {
    const inp = $("phonevalInput"), out = $("phonevalResult"), sel = $("phonevalCountry");
    if (!inp || !out) return;
    const raw = inp.value.trim();
    if (!raw) { out.classList.remove("show"); out.innerHTML = ""; return; }
    const cc = sel ? sel.value : currentCountry;
    const r = ID.validatePhoneNumber(raw, cc);
    out.innerHTML = `<span class="cval-badge ${r.valid ? "ok" : "bad"}">${r.valid
      ? "✓ " + (lang === "zh" ? "电话格式有效" : "Valid phone")
      : "✗ " + (lang === "zh" ? "电话格式无效" : "Invalid phone")}</span>`
      + `<span class="cval-chip">${ID.escHtml(cc)}</span>`
      + (r.e164 ? `<span class="cval-chip mono">${ID.escHtml(t("phone.e164") + r.e164)}</span>` : "")
      + `<span class="cval-len">${ID.escHtml(t("phone.digitsLabel"))}${ID.escHtml(String(r.digits || ""))}</span>`
      + `<div class="cval-meta"><b>${ID.escHtml(t("phone.expected"))}</b> ${ID.escHtml(r.expected || "")}`
      + (r.messageZh ? " · " + ID.escHtml(lang === "zh" ? r.messageZh : r.messageEn) : "") + `</div>`;
    out.classList.add("show");
  }

  /* ---- PWA 离线包预缓存（36 国按需分包） ---- */
  function setOfflineStatus(text) {
    const el = $("offlineStatus");
    if (el) el.textContent = text;
  }

  function swPostMessage(msg) {
    if (!("serviceWorker" in navigator)) return false;
    const ctrl = navigator.serviceWorker.controller;
    if (ctrl) { ctrl.postMessage(msg); return true; }
    navigator.serviceWorker.ready.then((reg) => {
      const target = reg.active || navigator.serviceWorker.controller;
      if (target) target.postMessage(msg);
    }).catch(() => {});
    return true;
  }

  function queryOfflineCache() {
    if (!("serviceWorker" in navigator)) { setOfflineStatus(t("offline.unsupported")); return; }
    setOfflineStatus(t("offline.checking"));
    swPostMessage({ type: "GET_CACHE_STATUS", countries: CC_LIST });
  }

  function cacheAllCountries() {
    if (!("serviceWorker" in navigator)) { setOfflineStatus(t("offline.unsupported")); toast(t("offline.unsupported")); return; }
    const prog = $("offlineProgress");
    if (prog) prog.hidden = false;
    const bar = $("offlineProgressBar");
    if (bar) bar.style.width = "0%";
    setOfflineStatus(t("offline.progress").replace("{done}", "0").replace("{total}", String(CC_LIST.length)).replace("{failed}", "0"));
    swPostMessage({ type: "CACHE_ALL_COUNTRIES", countries: CC_LIST });
  }

  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.addEventListener("message", (ev) => {
      const d = ev.data || {};
      if (d.type === "CACHE_PROGRESS") {
        const bar = $("offlineProgressBar");
        if (bar && d.total) bar.style.width = Math.round((Number(d.done) / Number(d.total)) * 100) + "%";
        const msg = t("offline.progress").replace("{done}", String(d.done)).replace("{total}", String(d.total)).replace("{failed}", String(d.failed));
        setOfflineStatus(msg);
        if (d.phase === "done") {
          const doneMsg = t("offline.done").replace("{done}", String(d.done)).replace("{total}", String(d.total)).replace("{failed}", String(d.failed));
          setOfflineStatus(doneMsg);
          toast(doneMsg);
        }
      } else if (d.type === "CACHE_STATUS") {
        const key = Number(d.cached) >= Number(d.total) ? "offline.ready" : "offline.cached";
        setOfflineStatus(t(key).replace("{cached}", String(d.cached)).replace("{total}", String(d.total)));
      }
    });
  }

  /* ================= 全局 API ================= */
  async function restoreRecord(rec) {
    if (!rec) return;
    if (rec.countryCode && META[rec.countryCode]) {
      await ensureCountryData(rec.countryCode).catch(() => {});
      currentCountry = rec.countryCode;
      localStorage.setItem("addr_country", rec.countryCode);
    }
    current = rec;
    initCountrySelect();
    initFlagChips();
    updateCountryUI();
    syncCombos();
    render();
    updateFavBadge();
    closeModal();
  }

  window.USAddressGen = {
    generate,
    buildRecord,
    setCountry,
    ensureCountryData,
    generateCards(type, count) {
      if (type !== undefined && type !== null && !CC.RULES[type]) { toast(t("cgen.errType")); return []; }
      const ty = CC.RULES[type] ? type : ($("cgenType") ? $("cgenType").value : "Visa");
      const n = typeof count === "number" ? count : 1;
      return generateCards(ty, n);
    },
    validateCard(numStr) { return CC.validate(numStr); },
    generateByBin(prefix, n) {
      try { return CC.generateCardsByBin(prefix, typeof n === "number" ? n : parseInt(n || 1, 10) || 1, Math.random); }
      catch (e) { return []; }
    },
    validatePostal(postal, cc) { return ID.validatePostalCode(postal, cc || currentCountry); },
    validatePhone(phone, cc) { return ID.validatePhoneNumber(phone, cc || currentCountry); },
    toVCard(rec) { return ID.toVCard(rec || current || {}); },
    toPlaywrightFixture(recs, meta) { return ID.toPlaywrightFixture(recs || (current ? [current] : []), meta || {}); },
    get presets() { return GEN.PRESETS; },
    cacheAllCountries() { return cacheAllCountries(); },
    setAmapKey(k) {
      if (k) localStorage.setItem("addr_amap_key", String(k));
      else localStorage.removeItem("addr_amap_key");
      renderMap();
    },
    get amapConfigured() { return !!localStorage.getItem("addr_amap_key"); },
    get cards() { return ccCards; },
    get country() { return currentCountry; },
    get last() { return current; },
    setLang(l) { lang = l === "en" ? "en" : "zh"; localStorage.setItem("addr_lang", lang); applyI18n(); },
    get lang() { return lang; },
    toggleTheme,
    billingValue,
    billingFormText,
    get billing() { return current ? current.billing : null; },
    get addrBlock() { return current ? current.addrBlock : ""; },
    countries: CC_LIST.length,
    stats(cc) { return countryStats(cc || currentCountry); },
    getFavorites,
    loadFavorite(idx) {
      const fav = getFavorites()[idx];
      if (fav) restoreRecord(fav).then(() => toast((lang === "zh" ? "已载入" : "Loaded") + " · " + fav.fullName));
    },
    copyFavorite(idx) {
      const fav = getFavorites()[idx];
      if (fav) { copyText(fav.addrBlock || fav.fullAddress); toast(t("toast.copied")); }
    },
    deleteFavorite(idx) {
      let favs = getFavorites();
      favs.splice(idx, 1);
      saveFavorites(favs);
      openFavoritesModal();
    },
    clearFavorites() {
      saveFavorites([]);
      openFavoritesModal();
    },
    exportFavoritesCsv() { exportCsv(getFavorites()); },
    exportFavoritesSql() { exportSql(getFavorites()); },
    loadHistory(idx) {
      const h = getHistory()[idx];
      if (h) restoreRecord(h);
    }
  };

  /* ================= 事件绑定 ================= */
  function bind() {
    $("btnGen").addEventListener("click", () => generate());
    $("btnRegen").addEventListener("click", () => generate());
    $("btnTaxFree").addEventListener("click", () => {
      if (currentCountry !== "US") return;
      generate({ taxFree: true });
    });
    document.querySelectorAll("#taxQuickBar [data-tax-preset]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const preset = btn.dataset.taxPreset;
        if (preset === "US") {
          if (currentCountry !== "US") await setCountry("US");
          generate({ taxFree: true });
        } else if (preset === "CA_AB") {
          if (currentCountry !== "CA") await setCountry("CA");
          if (window._combos) { window._combos.selectState("AB"); window._combos.selectCity(""); }
          generate({ state: "AB" });
        } else if (preset === "AE" || preset === "CH") {
          if (currentCountry !== preset) await setCountry(preset);
          else generate();
        }
        toast(lang === "zh" ? `已切换免税/低税区 · ${btn.textContent.trim()}` : `Switched · ${btn.textContent.trim()}`);
      });
    });
    $("btnCopyAll").addEventListener("click", async (e) => {
      const ok = await copyText(copyAllText());
      toast(ok ? t("toast.copyAll") : t("toast.copyFail"));
      flash(e.currentTarget);
    });
    if ($("btnCopyCompact")) {
      $("btnCopyCompact").addEventListener("click", async (e) => {
        const ok = await copyText(copyCompactText());
        toast(ok ? t("toast.copyCompact") : t("toast.copyFail"));
        flash(e.currentTarget);
      });
    }
    if ($("btnCodeSnippets")) $("btnCodeSnippets").addEventListener("click", openSnippetsModal);
    if ($("btnRerollProfile")) $("btnRerollProfile").addEventListener("click", () => rerollSection("profile"));
    if ($("btnRerollAddr")) $("btnRerollAddr").addEventListener("click", () => rerollSection("addr"));
    if ($("btnRerollCard")) $("btnRerollCard").addEventListener("click", () => rerollSection("card"));
    if ($("btnAvatarSvg")) $("btnAvatarSvg").addEventListener("click", downloadAvatarSvg);
    if ($("btnAvatarPng")) $("btnAvatarPng").addEventListener("click", downloadAvatarPng);

    // 自定义邮箱域名持久化与即时刷新
    if ($("customEmailDomain")) {
      $("customEmailDomain").value = localStorage.getItem("addr_custom_email_domain") || "";
      $("customEmailDomain").addEventListener("change", () => {
        const v = $("customEmailDomain").value.trim().replace(/^@+/, "");
        $("customEmailDomain").value = v;
        if (v) localStorage.setItem("addr_custom_email_domain", v);
        else localStorage.removeItem("addr_custom_email_domain");
        if (current) rerollSection("profile");
      });
    }

    // 邮箱 +alias 子地址标签持久化与即时刷新（Gmail/Googlemail 生效）
    if ($("customEmailAlias")) {
      try { $("customEmailAlias").value = localStorage.getItem(EMAIL_ALIAS_KEY) || ""; } catch (e) { /* ignore */ }
      $("customEmailAlias").addEventListener("change", () => {
        persistEmailAlias();
        if (current) rerollSection("profile");
      });
    }

    // 所有数据行的字段值文本支持点击直接复制
    document.querySelectorAll(".row").forEach((row) => {
      const valEl = row.querySelector(".val");
      const cpBtn = row.querySelector(".cp[data-copy]");
      if (!valEl || !cpBtn) return;
      valEl.classList.add("copyable");
      valEl.title = lang === "zh" ? "点击直接复制" : "Click to copy";
      valEl.addEventListener("click", async () => {
        if (!current) return;
        const k = cpBtn.dataset.copy;
        const v = k === "phone" ? currentPhoneDisplay()
          : k === "fullAddress" ? ((current.variants && current.variants[currentAddrLang]) || current.fullAddress)
          : current[k];
        if (!v || v === "--") return;
        const ok = await copyText(String(v));
        if (ok) { toast(`${t("toast.copied")} · ${String(v).slice(0, 32)}`); flash(valEl); flash(cpBtn); }
        else toast(t("toast.copyFail"));
      });
    });

    // PWA 安装提示监听
    let deferredInstallPrompt = null;
    window.addEventListener("beforeinstallprompt", (e) => {
      e.preventDefault();
      deferredInstallPrompt = e;
      if ($("navInstallBtn")) $("navInstallBtn").hidden = false;
    });
    if ($("navInstallBtn")) {
      $("navInstallBtn").addEventListener("click", async () => {
        if (!deferredInstallPrompt) return;
        deferredInstallPrompt.prompt();
        await deferredInstallPrompt.userChoice;
        deferredInstallPrompt = null;
        $("navInstallBtn").hidden = true;
      });
    }
    $("btnExport").addEventListener("click", () => exportJson());
    $("btnExportCsv").addEventListener("click", () => exportCsv([current]));
    $("btnUpdate").addEventListener("click", openUpdateModal);
    $("btnRandCountry").addEventListener("click", () => setCountry(rand(CC_LIST.filter((c) => c !== currentCountry))));
    if ($("themeBtn")) $("themeBtn").addEventListener("click", toggleTheme);

    // Seed 复现与分享链接
    if ($("btnApplySeed")) {
      $("btnApplySeed").addEventListener("click", () => {
        const s = $("seedInput").value.trim();
        if (!s) { generate(); return; }
        generate({ seed: s });
        toast((lang === "zh" ? "✓ 已按 Seed 复现：" : "✓ Reproduced seed: ") + s);
      });
    }
    if ($("seedInput")) {
      $("seedInput").addEventListener("keydown", (e) => {
        if (e.key === "Enter") { e.preventDefault(); $("btnApplySeed").click(); }
      });
    }
    if ($("btnShareLink")) $("btnShareLink").addEventListener("click", copyShareLink);
    if ($("btnHeroShare")) $("btnHeroShare").addEventListener("click", copyShareLink);
    if ($("btnQr")) $("btnQr").addEventListener("click", () => openQrModal("share"));
    if ($("btnVcard")) $("btnVcard").addEventListener("click", () => exportVcard(current, "contact"));
    if ($("btnPresetSave")) $("btnPresetSave").addEventListener("click", saveCurrentPreset);
    if ($("btnCacheAll")) $("btnCacheAll").addEventListener("click", cacheAllCountries);

    // 高德 Key 可视化配置 & 一键填表 Bookmarklet
    if ($("btnAmapKey")) $("btnAmapKey").addEventListener("click", openAmapKeyModal);
    if ($("btnBookmarklet")) $("btnBookmarklet").addEventListener("click", openBookmarkletModal);

    // 收藏与批量
    $("btnFav").addEventListener("click", toggleFavorite);
    $("heroFavBtn").addEventListener("click", toggleFavorite);
    $("navFavBtn").addEventListener("click", openFavoritesModal);
    $("navHistBtn").addEventListener("click", openHistoryModal);
    $("navBatchBtn").addEventListener("click", (e) => { e.preventDefault(); openBatchModal(); });
    $("btnBatch").addEventListener("click", openBatchModal);

    // IP 定位生成
    $("btnDetectIp").addEventListener("click", () => { $("ipInput").value = ""; generateByIp(""); });
    $("btnGenIp").addEventListener("click", () => generateByIp($("ipInput").value));
    $("ipInput").addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); $("btnGenIp").click(); } });

    // 字段锁
    document.querySelectorAll(".lk[data-lock]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const k = btn.dataset.lock;
        if (lockedFields.has(k)) { lockedFields.delete(k); toast(t("toast.unlocked")); }
        else { lockedFields.add(k); toast(t("toast.locked")); }
        renderLockButtons();
      });
    });

    // 电话格式切换
    document.querySelectorAll("#phoneFmtTabs button").forEach((b) => {
      b.addEventListener("click", () => {
        document.querySelectorAll("#phoneFmtTabs button").forEach((x) => x.classList.remove("active"));
        b.classList.add("active");
        currentPhoneFmt = b.dataset.phoneFmt;
        if (current) {
          const v = currentPhoneDisplay();
          current.phone = v;
          if ($("f-phone")) $("f-phone").textContent = v;
        }
      });
    });

    // 账单地址复制
    $("heroAddr").addEventListener("click", async () => {
      const ok = await copyText((current.variants && current.variants[currentAddrLang]) || current.fullAddress);
      toast(ok ? t("toast.copied") : t("toast.copyFail"));
    });
    $("heroBlock").addEventListener("click", async (e) => {
      if (!current) return;
      const ok = await copyText(current.addrBlock || current.fullAddress);
      toast(ok ? t("toast.copied") : t("toast.copyFail"));
      if (ok) flash(e.currentTarget);
    });

    // 账单表单多平台模板切换与事件委托点击复制
    document.querySelectorAll("#bfTplTabs button").forEach((b) => {
      b.addEventListener("click", () => {
        currentBillingTpl = b.dataset.bfTpl || "google";
        localStorage.setItem("addr_billing_tpl", currentBillingTpl);
        renderBilling();
      });
    });
    if ($("bfGrid")) {
      $("bfGrid").addEventListener("click", async (e) => {
        const f = e.target.closest("[data-copy-field]");
        if (!f || !current) return;
        e.preventDefault();
        const field = f.getAttribute("data-copy-field");
        const val = field === "gst" ? (current.billing.gst || "") : billingValue(field);
        if (!val) return;
        const ok = await copyText(val);
        if (ok) { toast(t("toast.copied") + " · " + fieldLabel(field) + "：" + val); flash(f); }
      });
    }
    $("btnFillForm").addEventListener("click", () => { if (current) renderBilling(); toast(t("billing.filled")); });
    $("btnCopyForm").addEventListener("click", async (e) => {
      if (!current) return;
      const ok = await copyText(billingFormText());
      toast(ok ? t("toast.copied") : t("toast.copyFail"));
      if (ok) flash(e.currentTarget);
    });
    $("btnCopyAddrBlock").addEventListener("click", async (e) => {
      if (!current) return;
      const ok = await copyText(current.addrBlock || current.fullAddress);
      toast(ok ? t("toast.copied") : t("toast.copyFail"));
      if (ok) flash(e.currentTarget);
    });

    // 多语言地址切换 Tab
    document.querySelectorAll("#addrLangTabs button").forEach((b) => {
      b.addEventListener("click", () => {
        document.querySelectorAll("#addrLangTabs button").forEach((x) => x.classList.remove("active"));
        b.classList.add("active");
        currentAddrLang = b.dataset.addrLang;
        render();
      });
    });

    // 地图引擎切换 Tab
    document.querySelectorAll("#mapTabs button").forEach((b) => {
      b.addEventListener("click", () => {
        document.querySelectorAll("#mapTabs button").forEach((x) => x.classList.remove("active"));
        b.classList.add("active");
        currentMapType = b.dataset.mapType;
        renderMap();
      });
    });

    // 双击快速复制
    document.addEventListener("dblclick", async (e) => {
      const valEl = e.target.closest(".row .val, strong");
      if (valEl && valEl.textContent && valEl.textContent !== "--") {
        const ok = await copyText(valEl.textContent.trim());
        if (ok) toast(t("toast.copied") + ": " + valEl.textContent.trim());
      }
    });

    // 复制按钮点击
    document.querySelectorAll(".cp").forEach((b) => {
      b.addEventListener("click", async () => {
        const k = b.getAttribute("data-copy");
        let txt = current[k] || "";
        if (k === "fullAddress") txt = (current.variants && current.variants[currentAddrLang]) || current.fullAddress;
        if (k === "phone") txt = currentPhoneDisplay();
        if (!txt) return;
        const ok = await copyText(txt);
        if (ok) { toast(t("toast.copied")); flash(b); }
      });
    });

    // 空格键快捷重新生成
    document.addEventListener("keydown", (e) => {
      if (e.key === " " && !["INPUT", "TEXTAREA", "SELECT", "BUTTON"].includes(e.target.tagName) && $("modalMask").hidden) {
        e.preventDefault();
        generate();
      }
    });

    $("chkHouse").addEventListener("change", persistFilters);
    $("chkOsm").addEventListener("change", persistFilters);
    if ($("chkUnit")) $("chkUnit").addEventListener("change", persistFilters);
    if ($("chkZip4")) $("chkZip4").addEventListener("change", persistFilters);
    $("selCountry").addEventListener("change", (e) => setCountry(e.target.value));

    bindCgen();
    initValidatorCountrySelects();
    renderPresetBar();

    $("hotToggle").addEventListener("click", () => {
      const grid = $("hotCities");
      grid.classList.toggle("collapsed");
      grid.querySelectorAll(".extra").forEach((el) => el.classList.toggle("collapsed-hide", grid.classList.contains("collapsed")));
      $("hotToggle").textContent = grid.classList.contains("collapsed") ? t("hot.expand") : t("hot.collapse");
    });

    $("langBtn").addEventListener("click", (e) => {
      e.stopPropagation();
      $("langMenu").hidden = !$("langMenu").hidden;
    });
    document.addEventListener("click", () => { $("langMenu").hidden = true; });
    document.querySelectorAll("#langMenu button").forEach((b) => {
      b.addEventListener("click", () => window.USAddressGen.setLang(b.dataset.lang));
    });

    $("navAbout").addEventListener("click", (e) => { e.preventDefault(); openModal(t("modal.about"), MODALS.about()); });
    $("navApi").addEventListener("click", (e) => { e.preventDefault(); openModal(t("modal.api"), MODALS.api()); });
    $("navFaq").addEventListener("click", (e) => { e.preventDefault(); openModal(t("modal.faq"), MODALS.faq()); });
    $("modalX").addEventListener("click", closeModal);
    $("modalMask").addEventListener("click", (e) => { if (e.target === $("modalMask")) closeModal(); });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeModal(); });
  }

  const MODALS = {
    about: () => lang === "zh" ? `
      <p><b>真实地址生成器 v2.0</b> 是一款面向开发者、跨境测试与沙箱联调打造的全球真实地址与数字身份工具，内置全球 <b>${CC_LIST.length} 个国家/地区</b>（GeoNames + US Census）真实城市邮编数据，采用按需分包加载提速 74%。</p>
      <h4>核心特性</h4>
      <ul>
        <li><b>智能 IP 归属地与时区闭环</b>：识别代理/公网 IP 并自动匹配同城地址、IANA 时区、Accept-Language 与本地货币；</li>
        <li><b>各国合规测试证件号</b>：内置美国 SSN/EIN、中国 18 位身份证（MOD 11-2 联动生日性别）、英国 NINO、加拿大 SIN、巴西 CPF、德国 Steuer-ID、日本 My Number 等校验位算法；</li>
        <li><b>支付与银行测试套件</b>：15 个真实 IIN 号段品牌卡 + Stripe/Braintree/Adyen 官方沙箱测试卡 + 卡号校验器 + IBAN/ABA/IFSC/SWIFT；</li>
        <li><b>一键填表书签 &amp; 账单表单</b>：Google 账单表单逐格复制 + 零安装 Bookmarklet 一键填充外部网页；</li>
        <li><b>Seed 复现 &amp; REST API</b>：支持分享可复现链接，并提供 <code>GET /api/generate</code> JSON 接口与 CSV/JSON/SQL/Markdown 批量导出。</li>
      </ul>` : `
      <p><b>Realistic Address Generator v2.0</b> provides realistic worldwide residential addresses, valid-format test IDs, gateway sandbox cards, and REST API across <b>${CC_LIST.length} countries</b>.</p>`,
    api: () => {
      const origin = (location.origin && location.origin !== "null") ? location.origin : "https://adress-1kx.pages.dev";
      return lang === "zh" ? `
      <p>提供 <b>REST JSON API</b>、<b>URL 参数</b> 与 <b>JS 控制台 API</b> 三种调用方式：</p>
      <h4>1. REST JSON API（适用于 curl / Playwright / Postman）</h4>
      <pre>curl "${origin}/api/generate?country=US&amp;count=3&amp;seed=demo42"
curl "${origin}/api/generate?country=CN&amp;count=1"
curl "${origin}/api/generate?country=US&amp;free=1&amp;zip4=1"</pre>
      <h4>2. URL 快捷参数（打开页面即按条件复现）</h4>
      <table>
        <tr><th>参数</th><th>说明</th><th>示例</th></tr>
        <tr><td><code>country</code></td><td>国家代码（36 国）</td><td><code>?country=DE</code></td></tr>
        <tr><td><code>state</code> / <code>city</code></td><td>地区 / 城市</td><td><code>?country=US&amp;state=CA&amp;city=Los Angeles</code></td></tr>
        <tr><td><code>free</code></td><td>1=美国免税州</td><td><code>?free=1</code></td></tr>
        <tr><td><code>zip4</code></td><td>1=美国 9 位 ZIP+4</td><td><code>?zip4=1</code></td></tr>
        <tr><td><code>seed</code></td><td>种子模式，相同 seed 复现相同身份</td><td><code>?seed=demo42</code></td></tr>
        <tr><td><code>cards</code></td><td>深链批量生成测试卡（品牌:数量）</td><td><code>?cards=JCB:5</code></td></tr>
      </table>` : `
      <h4>1. REST JSON API</h4>
      <pre>curl "${origin}/api/generate?country=US&amp;count=3&amp;seed=demo42"</pre>
      <p>Supports <code>country</code>, <code>state</code>, <code>city</code>, <code>count</code> (1-50), <code>seed</code>, <code>free=1</code>, <code>zip4=1</code>, <code>unit=1</code>.</p>`;
    },
    faq: () => lang === "zh" ? `
      <h4>Q: 证件号（SSN / 身份证 / CPF）和卡号是真的吗？</h4>
      <p><b>不是。</b>它们严格遵循公开的格式与数学校验位算法（Luhn / MOD 11-2 / MOD 97）随机生成，仅用于表单正则校验与沙箱测试，不对应任何真实个人或账户。</p>
      <h4>Q: 如何使用「一键填表书签」？</h4>
      <p>点击账单表单右上角的「⚡ 一键填表书签」，把蓝色按钮直接拖到浏览器书签栏；之后在任何注册/结账页面点击该书签即可自动识别字段并填入。</p>
      <h4>Q: 如何保存高德地图 Key？</h4>
      <p>点击地图区底部的「⚙ 配置高德 Key」即可可视化输入并保存在本机 <code>localStorage</code>，不会上传至任何服务器。</p>` : `
      <h4>Q: Are IDs and card numbers real?</h4>
      <p><b>No.</b> All numbers follow public format &amp; checksum algorithms solely for form validation and sandbox testing.</p>`
  };

  /* ================= 启动 ================= */
  async function boot() {
    const p = new URLSearchParams(location.search);
    let cc = (p.get("country") || localStorage.getItem("addr_country") || "US").toUpperCase();
    if (!META[cc]) cc = "US";
    currentCountry = cc;

    initCountrySelect();
    initContinentTabs();
    initFlagChips();
    initComboboxes();
    bind();

    // 若初始国家非 US，按需拉取该国数据
    if (!DATA[cc]) {
      try { await ensureCountryData(cc); }
      catch (e) { currentCountry = "US"; }
    }

    restoreFilters();
    applyI18n();

    const hasUrlFilter = p.has("state") || p.has("city") || p.has("house") || p.has("free") || p.has("zip4");
    if (hasUrlFilter) {
      const rawState = (p.get("state") || "").trim();
      const regions = (DATA[currentCountry] && DATA[currentCountry].regions) || {};
      let stateVal = "";
      if (rawState) {
        if (regions[rawState.toUpperCase()]) stateVal = rawState.toUpperCase();
        else {
          const hit = Object.keys(regions).find((k) => regions[k].n.toLowerCase() === rawState.toLowerCase());
          if (hit) stateVal = hit;
        }
      }
      if (window._combos) {
        window._combos.selectState(stateVal);
        window._combos.selectCity(p.get("city") || "");
      }
      if (p.get("house") === "0") $("chkHouse").checked = false;
      if (p.get("house") === "1") $("chkHouse").checked = true;
      if (p.get("zip4") === "1" && $("chkZip4")) $("chkZip4").checked = true;
      if (p.get("zip4") === "0" && $("chkZip4")) $("chkZip4").checked = false;
    }
    if (p.get("unit") === "0" && $("chkUnit")) $("chkUnit").checked = false;
    if (p.get("unit") === "1" && $("chkUnit")) $("chkUnit").checked = true;
    if (p.get("amapkey")) localStorage.setItem("addr_amap_key", p.get("amapkey"));
    if (p.get("emailDomain") && $("customEmailDomain")) {
      const dom = p.get("emailDomain").trim().replace(/^@+/, "");
      $("customEmailDomain").value = dom;
      localStorage.setItem("addr_custom_email_domain", dom);
    }
    if (p.get("emailAlias") && $("customEmailAlias")) {
      const alias = GEN.sanitizeAlias(p.get("emailAlias"));
      $("customEmailAlias").value = alias;
      try { localStorage.setItem(EMAIL_ALIAS_KEY, alias); } catch (e) { /* ignore */ }
    }

    // 注册 PWA Service Worker（仅 http(s) 环境，file:// 安全跳过）
    if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost" || location.hostname === "127.0.0.1")) {
      navigator.serviceWorker.register("sw.js").then(() => {
        setTimeout(queryOfflineCache, 600);
      }).catch(() => {});
    }

    const opts = {};
    if (p.get("free") === "1") opts.taxFree = true;
    if (p.get("seed")) opts.seed = p.get("seed");
    if (hasUrlFilter && $("selState").value) opts.state = $("selState").value;
    if (hasUrlFilter && $("selCity").value) opts.city = $("selCity").value;

    generate(opts);

    // ?cards=BRAND:COUNT —— 深链直接批量生成测试卡（如 ?cards=JCB:5）
    const cardsParam = p.get("cards");
    if (cardsParam) {
      const m = /^([A-Za-z]+)(?::(\d{1,2}))?$/.exec(cardsParam.trim());
      if (m) {
        const key = Object.keys(CC.RULES).find((k) => k.toLowerCase() === m[1].toLowerCase());
        if (key) generateCards(key, Math.min(Math.max(parseInt(m[2] || "1", 10) || 1, 1), 10));
      }
    }
  }

  boot();
})();
