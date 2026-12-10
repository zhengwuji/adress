# 真实地址一键填表助手（Chrome / Edge Manifest V3 扩展）

当目标网站开启严格 CSP（Content-Security-Policy）拦截书签脚本（Bookmarklet）时，可使用本扩展直接通过 `chrome.scripting` 绕过页面 CSP，一键自动填入地址与账单表单。

## 1 分钟安装步骤

1. 解压 `adress-autofill-mv3.zip`（或直接使用仓库内的 `extension/` 目录）。
2. 打开 Chrome 访问 `chrome://extensions/`（或 Edge 访问 `edge://extensions/`）。
3. 打开右上角 **「开发者模式」**。
4. 点击 **「加载已解压的扩展程序」**，选择解压后的目录即可。

## 使用方法

- **弹窗填表**：点击浏览器右上角扩展图标 → 选择国家或导入网页 JSON → 点击 **「⚡ 一键填入当前网页表单」**。
- **快捷键**：在任意结账/注册页按下 `Alt + Shift + F`。
- **右键菜单**：在网页输入框上右键 → 选择 **「⚡ 一键填入测试地址与账单信息」**。
