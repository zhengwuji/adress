# 真实地址一键填表助手（Chrome / Edge Manifest V3 扩展）

当目标网站开启严格 CSP（Content-Security-Policy）拦截书签脚本（Bookmarklet）时，可使用本扩展直接通过 `chrome.scripting` 绕过页面 CSP，一键自动填入地址与账单表单。

当前版本：`1.1.0`。

## 1 分钟安装步骤

1. 解压 `adress-autofill-mv3.zip`（或直接使用仓库内的 `extension/` 目录）。
2. 打开 Chrome 访问 `chrome://extensions/`（或 Edge 访问 `edge://extensions/`）。
3. 打开右上角 **「开发者模式」**。
4. 点击 **「加载已解压的扩展程序」**，选择解压后的目录即可。
5. 修改扩展文件后，请在扩展管理页点击该扩展的 **刷新** 按钮重新加载。

## 核心功能

- **⚡ 生成并填入**：点击主按钮后，扩展会先向 API 拉取一份新的测试身份，缓存到最近历史，再立即填入当前网页表单。
- **一键填入当前网页**：直接使用弹窗中当前缓存的身份填表，不再请求 API。
- **国家/地区切换**：支持美国（US）、加拿大（CA）、英国（GB）、澳大利亚（AU）、德国（DE）、法国（FR）等数据源；切换后自动拉取对应国家的新身份。
- **单字段快捷复制**：姓名、街道、城市、州省、邮编、电话、邮箱、卡号共 8 个字段，点击按钮即复制到剪贴板，并在按钮上显示「✓ 已复制」。
- **最近 10 条缓存历史**：每次生成或导入的身份都会进入下拉历史，可随时切换并回填当前缓存。
- **JSON 导入**：支持粘贴网页端复制的 JSON（兼容扁平结构、带 `data` 包装和 `generate.js` 原始输出三种格式）。
- **API 设置**：折叠面板内可配置自定义生成接口（例如本地 `http://127.0.0.1:8790/api/generate`），支持保存时申请该域名的可选访问权限、连通性探测和恢复默认地址。

## 使用方法

- **弹窗生成并填表**：点击浏览器右上角扩展图标 → 点击 **「⚡ 生成并填入当前网页」**。
- **弹窗复用当前身份**：点击 **「填入当前缓存身份」**。
- **快捷键**：在任意结账/注册页按下 `Alt + Shift + F`，直接填入当前缓存身份。
- **右键菜单**：在网页输入框上右键 → 选择 **「⚡ 一键填入测试地址与账单信息」**。
- **快捷复制**：展开弹窗后点击对应字段按钮即可，复制成功会有 1 秒的按钮反馈与底部状态提示。

## 填表兼容性说明

- 通过 `chrome.scripting.executeScript` 注入，自动穿透页面的开放 **Shadow DOM**（递归收集 `shadowRoot` 中的表单控件）。
- 支持跨 iframe 填表：注入时启用 `allFrames: true`，按 frame 累加成功字段数；部分跨域 frame 无权限时会自动忽略，不影响其他 frame。
- `<select>` 匹配顺序：`value` 精确匹配 → 大小写不敏感匹配 → `textContent` 匹配 → 美国州缩写/全名互转 → 国家名/ISO2 互转。
- 字段规则覆盖 `given-name`、`family-name`、`address-line1/2`、`postal-code`、`address-level1/2`、`country-name`、`tel`、`email`、`organization`、`cc-number`、有效期、CVV 等常见 `autocomplete` 标记与同名输入。
- 有效期输入兼容 `MM/YY`、`MM / YY`（占位符含空格）、单独 2 位 `YY` 与 4 位 `YYYY`。

## API 设置

- 默认接口：`https://adress-1kx.pages.dev/api/generate`，已写入 `host_permissions`，无需额外授权。
- 自定义接口：展开 **「⚙ API 设置」**，填入完整生成接口地址后点击 **「保存并授权」**。扩展会通过 `chrome.permissions.request` 申请该域名（`协议://主机/*`）的可选访问权限；只有授权成功后才会保存。
- **探测连通性**：对当前输入框中的地址发起一次 `count=1` 的生成请求并显示耗时与 HTTP 状态；自定义域名需先保存并授权。
- **恢复默认**：点击后 API 地址恢复为默认值。
- 本地接口示例：先运行仓库根目录 `python server.py`，再在设置中填入 `http://127.0.0.1:8790/api/generate` 并保存授权。

## 本地服务 API 摘要

- `GET /api/health`：返回 `{"ok": true, "port": 8790, "updater": true}`。
- `GET /api/generate?country=US&count=1&seed=xxx`：生成测试身份数据。
- `GET /api/update/status`、`POST /api/update`（兼容带 query 的请求路径）：更新相关接口。
- 静态文件仅按站点白名单提供；`.git/`、`server.py`、`tools/`、`.env`、`*.txt`、除 `extension/adress-autofill-mv3.zip` 外的 `*.zip`、`Workers 和 Pages/` 等非站点文件统一返回 404。

## 自定义 API 请求格式

- 默认服务返回 `{ "ok": true, "data": [ ... ] }`，扩展同时兼容 `{ "profile": {...} }` 或直接返回单个身份对象。
- 字段命名同时兼容网页端与 `generate.js` 原始结构（如 `name: { first, last }` 或 `firstName` / `lastName`、`address: { street, city, state, zip }`、`cc: { number, expiry, cvv }` 等），扩展会在读取时统一标准化。
