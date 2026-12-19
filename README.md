# 真实地址与身份生成器 (Realistic Worldwide Address & Identity Generator)

一个纯前端的**全球真实地址与数字身份生成器**，支持全球 **36 个国家/地区** 的真实住宅与商业地址，完美对齐国际标准与主流电商/外贸支付表单规范。内置完整虚拟身份画像、银行测试数据（IBAN/ABA/SWIFT）、信用卡批量生成器与校验器、IP 区域归属地精准生成、Google/高德双地图引擎与火星坐标纠偏。

> 零后端存储依赖，无需配置数据库，生成逻辑 100% 在浏览器本地运行。可直接双击 `index.html` 使用，或一键部署至 Cloudflare Pages。

---

## ✨ 核心功能与亮点

- 🌐 **全球 36 国按需分包加载**：首屏仅加载核心包 `js/data/core_us.js`（~251KB，体积直降 74%），切换国家毫秒级按需拉取 `js/data/cc/{CC}.json`，`file://` 离线打开自动回退全量包。
- 📍 **智能 IP 区域预选与地理闭环**：支持自动识别代理/公网出口 IP 或手动输入 IPv4/IPv6，自动匹配同省同城真实地址、**IANA 时区 + UTC 偏移**、**`Accept-Language`** 与**36 国本地货币**。
- 🪪 **各国合规格式测试证件号**：内置美国 SSN/EIN、中国 18 位身份证（ISO 7064 MOD 11-2 且联动省/生日/性别）、英国 NINO、加拿大 SIN（Luhn）、德国 Steuer-ID（MOD 11,10）、巴西 CPF（双 MOD 11）、日本 My Number、法国 NIR、澳洲 TFN、西班牙 DNI、荷兰 BSN、波兰 PESEL、土耳其 TCKN 等（仅用于表单校验测试）。
- 💳 **15 品牌真实 IIN 测试卡 + 支付网关沙箱卡 + 校验器**：覆盖 Visa / MasterCard / AmericanExpress / ChinaUnionPay(银联) / JCB / DinersClub / Discover / Maestro / RuPay / Mir / Troy / UATP / Elo / Hipercard / Dankort **15 品牌**，新增 **Stripe / Braintree / Adyen 官方沙箱测试卡** Tab，内置 Luhn/IIN 校验器与 IBAN/ABA/SWIFT 银行账号。
- 🎯 **场景化预设模板 (Presets)**：内置 6 个一键场景（美国免税州海淘/注册 `us-taxfree`、日区订阅/App Store `jp-store`、欧盟 VAT 账单 `eu-vat`、英国 SaaS 账单 `uk-billing`、中国大陆测试 `cn-main`、加拿大电商 `ca-shop`），自动联动国家/地区/免税州/账单模板/字段锁/邮箱别名；支持把当前配置保存为自定义 Preset（`localStorage`）并删除。
- 📧 **Gmail `+alias` 子地址标签**：自定义邮箱域名旁新增 Alias 输入框（持久化 + URL 参数 `?emailAlias=us01`）；当域名为 `gmail.com` / `googlemail.com` 时自动把 `john.smith12@gmail.com` 变为 `john.smith12+us01@gmail.com`。
- 🔳 **零依赖二维码生成器 (`js/qr_core.js`)**：纯前端标准 QR Code（UTF-8 Byte 模式、Version 1–10 自动选择、ECC M/L、Reed-Solomon、8 种掩码罚分择优、定位/对齐/时序/格式/版本信息），Seed 栏「二维码」按钮弹出分享链接 QR 与 vCard 联系人 QR 两个 Tab，支持下载 SVG。
- 🧾 **vCard 与自动化测试夹具**：单条身份卡片与批量结果均支持下载标准 vCard 3.0（`.vcf`，含 FN/N/ADR/TEL/EMAIL/ORG/NOTE）；批量/单条可复制或下载 Playwright / Cypress 直接可用的 Fixture（TypeScript / JSON，含 `fixtureBySeed`）。
- 🌐 **多国家混合批量生成**：批量弹窗新增国家范围选择「当前国家 / 多国家混合」，随机覆盖多国；批量导出新增 `.vcf` 与 Playwright Fixture。
- ✅ **多合一校验器升级**：原有卡号 / 证件号校验之外新增 **36 国邮编校验**（CA/GB/IE 等兼容 FSA/外码/路由码/CEDEX）与 **36 国电话 E.164 校验**（自动去 `0`、`00`/`+` 国际前缀处理，返回 `e164`/`digits`）。
- 📴 **PWA 全量离线包预缓存**：Service Worker 监听 `CACHE_ALL_COUNTRIES`，逐国缓存全部 36 个 `js/data/cc/{CC}.json` 并实时回传 `CACHE_PROGRESS`；页面提供「离线缓存 36 国」按钮、进度条与已缓存数量查询。
- 🧩 **共享生成核心抽离**：`js/gen_core.js`（UMD + ESM 双兼容）统一前端与 Cloudflare Pages Function 的生成逻辑，彻底消除双端漂移；`js/qr_core.js` 为同级零依赖 UMD/ESM 模块；Cloudflare Pages 端通过 `.assetsignore` 排除仅本地 `file://` 回退使用的 `js/countries_data.js`，节省约 985 KB 部署体积。
- 🧩 **Chrome / Edge Manifest V3 自动填表扩展增强**：`extension/` 提供 `chrome.scripting` 绕过页面 CSP 的一键填入（弹窗、快捷键 `Alt+Shift+F`、右键菜单、导入网页 JSON、测试卡填充），并可通过 `tools/sync_pages.py` 一键同步最新生成的扩展包（本仓库的合并流程统一执行）。
- 🔒 **字段锁定 & 可复现 Seed 分享链接**：支持锁定全名/街道/城市/邮编/电话/邮箱/测试卡后仅刷新其余字段；可视化 Seed 栏一键复现并复制分享链接。
- 📋 **Google 账单地址表单 + 一键填表 Bookmarklet**：点击任意输入格直接复制；新增零安装 **⚡ 一键填表书签**，拖到浏览器书签栏即可在外部网页自动填充表单。
- 🌙 **深色模式 & 电话多格式切换**：支持浅色/深色模式一键切换（自动跟随系统）；电话支持 **本地 / E.164 / 纯数字** 一键切换复制。
- 🚀 **REST JSON API (`GET /api/generate`)**：Cloudflare Pages Functions 与本地 `server.py` 均提供标准 JSON 接口（支持 `country`、`count`、`seed`、`state`、`city`、`free=1`、`zip4=1`、`unit=1`）；批量生成支持自定义字段勾选并导出 **CSV / JSON / SQL `INSERT` / Markdown 表格**。
- 🛠️ **工程自动化脚本**：`python tools/split_data.py` 生成按需分包，`python tools/sync_pages.py` 一键哈希校验同步至 `Workers 和 Pages/`，`node tools/test_gen.mjs` 跑 130,000+ 项数学不变量与模块单测（含共享生成核心、QR 标准结构/往返解码、BIN、36 国邮编/电话、vCard/Playwright 夹具与 Pages Function 直接调用）。
- 👤 **完整数字身份与虚拟指纹**：
  - **基本生理信息**：全名、性别、生日、年龄、星座、头发颜色、血型、身高/体重/BMI 计算、最高学历。
  - **就业与财务**：职业、所属公司、部门级别、合理币种预估月薪、银行支票账户、模拟消费交易明细。
  - **银行测试数据（按国家格式）**：IBAN（MOD97 校验位真实有效，16 国）、美国 ABA 路由号（校验和有效）、加拿大 transit+institution、英国、印度 IFSC、澳洲 BSB、新西兰、日本、中国 CNAPS、巴西、墨西哥 CLABE、南非、韩国，附 SWIFT/BIC 码。
  - **信用卡品牌跟随国家**：中国身份出银联、日本出 JCB、俄罗斯出 Mir、印度出 RuPay、土耳其出 Troy 等，Luhn 合法。
  - **网络与安全指纹**：用户名、随机强密码（大小写+数字+特殊字符）、密保问题与真实回答、操作系统、最新主流桌面/移动端 User-Agent、虚拟文档 IP、MAC 地址、UUID。
- 💳 **信用卡批量生成器**（对齐 BetterBugs.io 并增强）：
  - **15 品牌**：Visa / MasterCard / AmericanExpress（15 位，4 位 CID）/ ChinaUnionPay（16-19 位）/ JCB / DinersClub / Discover / Maestro / RuPay / Mir / Troy / UATP / Elo / Hipercard / Dankort，全部真实 IIN 号段 + Luhn 校验位补齐。
  - **自定义 BIN 生成**：6–8 位 BIN 前缀 + 数量 + 「按 BIN 生成」，自动识别卡组织并补齐长度与 Luhn 校验位，复用品牌卡面渲染与复制/CSV 导出（`USAddressGen.generateByBin('411111', 5)`）。
  - 1-10 张批量生成，Amex 4 位 CID、其余 3 位 CVV，有效期 1-5 年（MM/YY），随机持卡人姓名（跟随所选国家语料）。
  - 品牌配色卡面可视化，任意字段点击复制；支持 **复制全部** 与 **CSV 导出**。
- 🛡️ **信用卡校验器**：粘贴任意卡号（12-19 位）即时校验 Luhn 有效性并按 IIN 号段识别卡组织，边输入边校验。
- 🎲 **种子可复现生成（Seed Mode）**：`USAddressGen.generate({ seed: "demo42" })` 相同种子产出完全一致的身份集，QA 自动化测试可固定数据重放。
- 📋 **Google 账单地址表单（逐字段复制）**：同构对齐 Google / Stripe 账单表单，点击任意输入格直接复制，支持一键复制整表与标准多行地址块（含美/英/加/印等国 GSTIN/税号）。
- 🗺️ **双地图引擎与火星坐标纠偏**：
  - 支持 **Google Maps**、**高德地图 (AMap)** 与 **OpenStreetMap** 三大引擎切换。
  - 内置 **WGS-84 转 GCJ-02（火星坐标系）算法**，精准纠正国内地图坐标偏移，并提供一键高德/谷歌外部导航链接。
- 🔤 **多语言展示与中文拼音对照**：
  - 地址卡片支持 **原语言 (Native)**、**English (拼音)** 与 **中文对照** 实时切换。
  - 针对中国地址提供标准英文拼音邮政规范（如 `No. 88 South Zhongguancun Street, Haidian District, Beijing, 100081, China`）。
- 🔍 **可搜索 Combobox 下拉选择器**：支持关键词即时模糊搜索州/省与城市，并显示实时可用数量统计（如 `匹配 15 / 56 州`）。
- 🌍 **按大洲分类国家导航**：支持按北美洲、欧洲、东亚/东南亚、中东/南亚、大洋洲、拉美/非洲分类筛选，一键无缝换国。
- ⭐ **收藏夹与最近历史记录**：基于 `localStorage` 离线持久化存储，支持单条地址加星收藏、恢复最近 20 条历史生成记录、单独复制或批量导出。
- 📦 **批量生成与 CSV / JSON 导出**：可一次性随机生成 5/10/20/50 条真实地址，支持在线表格预览与一键导出 UTF-8 CSV / JSON。
- 🇺🇸 **美国地址细节增强**：ZIP+4 扩展邮编、可开关的 Apt/Suite/Unit 公寓单元号。
- ⚡ **全局快捷键与交互优化**：
  - 按 **空格键 (Space)** 立即重新随机生成；
  - 页面任意字段文本 **双击 (Double Click)** 快速复制。

---

## 🚀 运行方式

### 方式一（本地服务，推荐）
```bash
python server.py
# 打开 http://127.0.0.1:8790/
```
提供本地静态资源托管与数据更新接口（`/api/ping`、`/api/client-context`、`/api/update`）。

### 方式二（静态 HTTP 服务）
```bash
python -m http.server 8790
# 打开 http://127.0.0.1:8790/
```

### 方式三（纯前端直接打开）
直接双击根目录下的 `index.html`（通过 `file://` 打开，全部生成功能、收藏夹与导出功能 100% 完整可用）。

---

## ☁️ Cloudflare Pages / Workers 部署

项目包含完整的 Cloudflare Pages 部署目录 `Workers 和 Pages/`：
1. 本地目录：`Workers 和 Pages/`
2. 包含 Pages Functions 接口：
   - `GET /api/client-context`：利用 Cloudflare 边缘环境自动读取访问者的 IP、国家、省份、城市与经纬度。
   - `GET /api/zip/{CC}`：GeoNames 邮编数据代理转发与边缘缓存。
   - `GET /api/gaz`：美国人口普查 ZCTA 坐标表代理。
   - `GET /api/ping`：更新服务状态探测。

### 部署命令
```bash
cd "Workers 和 Pages"
npx wrangler pages deploy . --project-name=adress --branch=main
```

---

## 🛠️ URL 参数与控制台 API

### URL 参数
| 参数 | 说明 | 示例 |
|------|------|------|
| `country` | 国家代码（36 国） | `?country=DE`、`?country=JP` |
| `state` | 地区（美国用州缩写，其他国家支持名称或代码） | `?country=US&state=CA`、`?country=IN&state=Delhi` |
| `city` | 城市名 | `?city=Los Angeles` |
| `house` | 1=强制门牌号，0=允许无门牌号 | `?house=1` |
| `free` / `taxFree` | 1=仅限美国免税州 (AK/DE/MT/NH/OR) | `?free=1` |
| `zip4` | 1=美国 ZIP+4 扩展邮编 | `?country=US&zip4=1` |
| `billing` | 账单表单模板（google / apple / amazon / stripe / paypal 等） | `?billing=apple` |
| `emailDomain` | 自定义邮箱域名 | `?emailDomain=gmail.com` |
| `emailAlias` | Gmail `+alias` 子地址标签（自定义域名可编程开启） | `?emailDomain=gmail.com&emailAlias=us01` |
| `gst` | 0/1 控制印度/澳洲/新西兰/加拿大 GST/HST 税号字段 | `?country=IN&gst=0` |
| `count` | 批量生成 1–50 条 | `?country=US&count=5` |
| `cards` | 深链批量生成测试卡（品牌:数量，1-10） | `?cards=JCB:5`、`?cards=ChinaUnionPay` |
| `seed` | 种子模式，相同 seed 复现相同身份集 | `?seed=demo42`、`?country=JP&seed=demo42` |
| `unit` | 0=关闭美国公寓/单元号 | `?country=US&unit=0` |

### JavaScript 控制台 API
页面全局挂载 `USAddressGen` 对象：
```javascript
USAddressGen.generate()                      // 随机生成
USAddressGen.generate({ state: 'CA' })       // 指定地区生成
USAddressGen.generate({ taxFree: true })     // 免税州生成
USAddressGen.generate({ seed: 'demo42' })    // 种子可复现生成
USAddressGen.setCountry('JP')                // 切换国家
USAddressGen.generateCards('JCB', 5)         // 批量生成 5 张 JCB 测试卡
USAddressGen.generateByBin('411111', 5)      // 按自定义 BIN 前缀批量生成（Luhn 合法）
USAddressGen.validateCard('37726726799758')  // 校验卡号: { valid, brand, formatted }
USAddressGen.validatePostal('90210', 'US')   // 36 国邮编校验 { valid, expected, messageZh, messageEn }
USAddressGen.validatePhone('4155550199', 'US') // 36 国电话/E.164 校验 { valid, e164, digits, ... }
USAddressGen.toVCard(USAddressGen.last)      // vCard 3.0 (.vcf) 文本
USAddressGen.toPlaywrightFixture([USAddressGen.last], { format: 'ts' }) // Playwright/Cypress 夹具
USAddressGen.cacheAllCountries()             // 触发 SW 预缓存全部 36 国分包（返回 Promise）
USAddressGen.setAmapKey('你的高德Key')        // 本地配置高德地图 Key（仓库不存放任何密钥）
USAddressGen.cards                           // 当前批量生成的卡片数组
USAddressGen.getFavorites()                  // 获取所有收藏夹数据
USAddressGen.exportFavoritesCsv()            // 导出收藏夹 CSV
USAddressGen.last                            // 获取最近一次生成的完整数据对象
```

### 测试基线
```bash
node tools/test_gen.mjs   # 卡组织/IBAN/ABA/PRNG 不变量 + gen_core/qr_core/BIN/36 国校验/vCard/Playwright/Pages Function 直接调用测试（无需浏览器）
```

---

## 🔐 安全说明
仓库内**不存放任何第三方服务密钥**：高德地图 Key 仅保存在访问者浏览器本地 `localStorage`（控制台 `USAddressGen.setAmapKey(...)` 或 URL 参数 `?amapkey=...` 配置），未配置时自动回退 Google Maps / OpenStreetMap 引擎。

---

## 📜 免责声明
本工具生成的所有个人姓名、生日、地址、电话、邮箱、卡号、银行账号、密码及网络指纹均为**随机虚构数据**：
- 卡号仅通过 Luhn 校验位算法生成，银行账号/IBAN/SWIFT 仅符合格式与校验位规则，均没有真实银行账户关联，**不可用于任何真实交易**。
- 请勿将本工具用于任何违法欺诈、伪造个人身份或其他非法用途。仅供软件开发测试、表单布局验证及风控测试使用。
