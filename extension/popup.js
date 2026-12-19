const $ = (id) => document.getElementById(id);

let currentProfile = null;
let historyEntries = [];

function setStatus(text, kind = "") {
  const box = $("status");
  box.textContent = text || "";
  box.className = "status" + (kind ? ` ${kind}` : "");
}

function setBusy(btn, busy) {
  if (!btn) return;
  btn.disabled = !!busy;
}

function displayName(profile) {
  if (!profile) return "";
  return profile.fullName || [profile.firstName, profile.lastName].filter(Boolean).join(" ");
}

function normalizeHistory(raw) {
  if (!Array.isArray(raw)) return [];
  const out = [];
  for (const item of raw) {
    let entry = null;
    if (item && item.profile) {
      const profile = normalizeProfile(item.profile);
      if (profile) {
        entry = {
          id: item.id || `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
          savedAt: item.savedAt || new Date().toISOString(),
          country: item.country || profile.countryCode || "US",
          profile
        };
      }
    } else {
      const profile = normalizeProfile(item);
      if (profile) {
        entry = {
          id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
          savedAt: new Date().toISOString(),
          country: profile.countryCode || "US",
          profile
        };
      }
    }
    if (entry && (entry.profile.fullName || entry.profile.street)) out.push(entry);
    if (out.length >= 10) break;
  }
  return out;
}

function renderPreview(p) {
  const box = $("preview");
  box.textContent = "";
  if (!p) {
    box.textContent = "尚未缓存身份，点击「刷新地址」或「生成并填入」获取";
    return;
  }
  const lines = [
    ["姓名", displayName(p)],
    ["地址", [p.street, p.city, [p.state, p.zip].filter(Boolean).join(" ")].filter(Boolean).join(", ")],
    ["国家", p.country],
    ["电话", p.phone],
    ["邮箱", p.email],
    ["测试卡", p.cardNumber ? `${p.cardNumber.slice(0, 4)} **** ${p.cardNumber.slice(-4)} (${p.cardExpiry || "--"})` : "--"]
  ];
  for (const [key, value] of lines) {
    const div = document.createElement("div");
    const b = document.createElement("b");
    b.textContent = key + "：";
    div.appendChild(b);
    div.appendChild(document.createTextNode(value || "--"));
    box.appendChild(div);
  }
}

function historyLabel(entry, index) {
  const p = entry.profile;
  const date = new Date(entry.savedAt);
  const timeText = Number.isNaN(date.getTime())
    ? ""
    : date.toLocaleString("zh-CN", { month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" });
  const country = p.countryCode || entry.country || "";
  const card = p.cardNumber ? ` · ••${p.cardNumber.slice(-4)}` : "";
  return `${index + 1}. ${timeText}${timeText && country ? " · " : ""}${country} · ${displayName(p) || p.street || "未命名"}${card}`;
}

function renderHistory(history, selectedId = "") {
  const select = $("selHistory");
  const entries = normalizeHistory(history);
  historyEntries = entries;
  select.textContent = "";
  const placeholder = document.createElement("option");
  placeholder.value = "";
  placeholder.textContent = entries.length ? `最近缓存（${entries.length}/10）` : "暂无历史记录";
  select.appendChild(placeholder);

  let selectedIndex = -1;
  entries.forEach((entry, index) => {
    const option = document.createElement("option");
    option.value = String(index);
    option.textContent = historyLabel(entry, index);
    if (selectedId && entry.id === selectedId) selectedIndex = index;
    select.appendChild(option);
  });
  if (selectedIndex >= 0) select.value = String(selectedIndex);
  else select.value = "";
}

async function copyText(text) {
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch (_) { /* fall through to execCommand */ }
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    ta.remove();
    return ok;
  } catch (_) {
    return false;
  }
}

function getCopyValue(profile, field) {
  if (!profile) return "";
  switch (field) {
    case "fullName": return displayName(profile);
    case "street": return profile.street || "";
    case "city": return profile.city || "";
    case "state": return profile.state || profile.stateCode || "";
    case "zip": return profile.zip || "";
    case "phone": return profile.phone || "";
    case "email": return profile.email || "";
    case "cardNumber": return profile.cardNumber || "";
    default: return "";
  }
}

async function handleCopy(btn) {
  const field = btn.getAttribute("data-copy");
  const label = btn.textContent;
  const value = getCopyValue(currentProfile, field);
  if (!value) {
    setStatus(`当前没有可复制的${label}`, "error");
    return;
  }
  const ok = await copyText(value);
  if (!ok) {
    setStatus("复制失败，请重试", "error");
    return;
  }
  if (btn._resetTimer) clearTimeout(btn._resetTimer);
  btn.classList.add("copied");
  btn.textContent = "✓ 已复制";
  setStatus(`✓ 已复制${label}`, "success");
  btn._resetTimer = setTimeout(() => {
    btn.classList.remove("copied");
    btn.textContent = label;
    btn._resetTimer = null;
  }, 1000);
}

async function fetchNew() {
  const btn = $("btnFetch");
  if (btn.disabled) return;
  setBusy(btn, true);
  setStatus("正在生成新身份…");
  try {
    const country = $("selCc").value;
    const resp = await chrome.runtime.sendMessage({ type: "GENERATE_PROFILE", country });
    if (!resp || !resp.ok) throw new Error((resp && resp.error) || "生成失败");
    currentProfile = normalizeProfile(resp.profile);
    renderPreview(currentProfile);
    renderHistory(resp.history || [], (resp.history && resp.history[0] && resp.history[0].id) || "");
    setStatus("✓ 已生成并缓存最新身份", "success");
  } catch (err) {
    setStatus(`获取失败：${String((err && err.message) || err)}`, "error");
  } finally {
    setBusy(btn, false);
  }
}

async function generateAndFill() {
  const btn = $("btnGenerateFill");
  if (btn.disabled) return;
  setBusy(btn, true);
  setStatus("正在生成新身份并填入当前网页…");
  try {
    const country = $("selCc").value;
    const resp = await chrome.runtime.sendMessage({ type: "GENERATE_AND_FILL", country });
    if (!resp || !resp.ok) throw new Error((resp && resp.error) || "生成失败");
    currentProfile = normalizeProfile(resp.profile);
    renderPreview(currentProfile);
    renderHistory(resp.history || [], (resp.history && resp.history[0] && resp.history[0].id) || "");
    setBusy(btn, false);
    if (resp.filled > 0) setStatus(`✓ 已生成新身份并填充 ${resp.filled} 个表单字段`, "success");
    else setStatus("已生成新身份，但当前页面没有匹配到可填字段", "error");
  } catch (err) {
    setStatus(`生成并填入失败：${String((err && err.message) || err)}`, "error");
  } finally {
    setBusy(btn, false);
  }
}

async function fillCurrent() {
  const btn = $("btnFill");
  if (btn.disabled) return;
  if (!currentProfile) {
    setStatus("当前没有缓存身份，请先生成或导入", "error");
    return;
  }
  setBusy(btn, true);
  setStatus("正在填入当前网页…");
  try {
    const resp = await chrome.runtime.sendMessage({ type: "FILL_ACTIVE_TAB", profile: currentProfile });
    if (!resp || !resp.ok) throw new Error((resp && resp.error) || "不支持当前页面");
    if (resp.filled > 0) setStatus(`✓ 已自动填充 ${resp.filled} 个表单字段`, "success");
    else setStatus("当前页面没有匹配到可填字段", "error");
  } catch (err) {
    setStatus(`填充失败：${String((err && err.message) || err)}`, "error");
  } finally {
    setBusy(btn, false);
  }
}

function parseApiInput() {
  const raw = $("apiBaseInput").value.trim() || DEFAULT_API_BASE;
  let url;
  try {
    url = new URL(raw);
  } catch (_) {
    throw new Error("API 地址格式不正确");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error("API 地址只支持 http/https");
  }
  if (!url.hostname) throw new Error("API 地址缺少主机名");
  url.hash = "";
  url.search = "";
  const isDefault = url.origin === new URL(DEFAULT_API_BASE).origin;
  // Chrome 的 host 匹配模式不支持端口号；按主机名授权即可覆盖该主机的所有端口（含 8790）。
  return { apiBase: url.toString(), originPattern: `${url.protocol}//${url.hostname}/*`, isDefault };
}

async function saveApiBase() {
  const btn = $("btnSaveApi");
  if (btn.disabled) return;
  let parsed;
  try {
    parsed = parseApiInput();
  } catch (err) {
    setStatus(String((err && err.message) || err), "error");
    return;
  }
  setBusy(btn, true);
  try {
    if (!parsed.isDefault) {
      const granted = await chrome.permissions.request({ origins: [parsed.originPattern] });
      if (!granted) throw new Error("未授予该地址的访问权限");
    }
    const apiBase = normalizeApiBase(parsed.apiBase);
    await chrome.storage.local.set({ apiBase });
    $("apiBaseInput").value = apiBase;
    setStatus(`✓ 已保存 API：${apiBase}`, "success");
  } catch (err) {
    setStatus(`保存失败：${String((err && err.message) || err)}`, "error");
  } finally {
    setBusy(btn, false);
  }
}

async function resetApiBase() {
  await chrome.storage.local.set({ apiBase: DEFAULT_API_BASE });
  $("apiBaseInput").value = DEFAULT_API_BASE;
  setStatus("✓ 已恢复默认 API", "success");
}

async function probeApi() {
  const btn = $("btnProbeApi");
  if (btn.disabled) return;
  let parsed;
  try {
    parsed = parseApiInput();
  } catch (err) {
    setStatus(String((err && err.message) || err), "error");
    return;
  }
  setBusy(btn, true);
  setStatus("正在探测 API 连通性…");
  try {
    if (!parsed.isDefault) {
      const has = await chrome.permissions.contains({ origins: [parsed.originPattern] });
      if (!has) throw new Error("请先点击「保存并授权」授予该域名访问权限");
    }
    const url = buildGenerateUrl(parsed.apiBase, "US", { count: 1 });
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    const started = performance.now();
    let res;
    let text;
    try {
      res = await fetch(url, { cache: "no-store", signal: controller.signal });
      text = await res.text();
    } finally {
      clearTimeout(timer);
    }
    const elapsed = Math.round(performance.now() - started);
    let json = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch (_) {
      throw new Error(`返回非 JSON（HTTP ${res.status}）`);
    }
    if (!res.ok || (json && json.ok === false)) {
      throw new Error((json && json.error) || `HTTP ${res.status}`);
    }
    if (!json || (!json.data && !json.profile && json.ok !== true)) {
      throw new Error("响应格式不符合生成接口");
    }
    setStatus(`✓ API 连通 · ${elapsed} ms · HTTP ${res.status}`, "success");
  } catch (err) {
    if (err && err.name === "AbortError") setStatus("探测失败：请求超时", "error");
    else setStatus(`探测失败：${String((err && err.message) || err)}`, "error");
  } finally {
    setBusy(btn, false);
  }
}

async function importJson() {
  const btn = $("btnImport");
  if (btn.disabled) return;
  let profile;
  try {
    const obj = JSON.parse($("jsonIn").value.trim());
    profile = normalizeProfile(obj);
    if (!profile || (!profile.fullName && !profile.street)) throw new Error("无效 JSON");
  } catch (_) {
    setStatus("JSON 解析失败，请粘贴网页复制的 JSON", "error");
    return;
  }
  setBusy(btn, true);
  try {
    const stored = await chrome.storage.local.get(["history", "country"]);
    let country = stored.country || $("selCc").value || "US";
    if (profile.countryCode && $("selCc").querySelector(`option[value="${profile.countryCode}"]`)) {
      country = profile.countryCode;
    }
    const history = appendHistory(stored.history, profile, country, 10);
    await chrome.storage.local.set({ profile, country, history });
    currentProfile = profile;
    if ($("selCc").querySelector(`option[value="${country}"]`)) $("selCc").value = country;
    renderPreview(profile);
    renderHistory(history, history[0] && history[0].id);
    setStatus("✓ 已导入自定义身份", "success");
  } catch (err) {
    setStatus(`导入失败：${String((err && err.message) || err)}`, "error");
  } finally {
    setBusy(btn, false);
  }
}

async function selectHistory() {
  const select = $("selHistory");
  if (select.value === "") return;
  const index = Number(select.value);
  const entry = Number.isInteger(index) ? historyEntries[index] : null;
  if (!entry) return;
  currentProfile = entry.profile;
  if ($("selCc").querySelector(`option[value="${entry.country}"]`)) $("selCc").value = entry.country;
  await chrome.storage.local.set({ profile: currentProfile, country: entry.country || "US" });
  renderPreview(currentProfile);
  setStatus(`✓ 已切换到缓存身份：${displayName(currentProfile) || currentProfile.street}`, "success");
}

async function init() {
  const stored = await chrome.storage.local.get(["profile", "country", "history", "apiBase"]);
  $("apiBaseInput").value = stored.apiBase || DEFAULT_API_BASE;

  if (stored.country && $("selCc").querySelector(`option[value="${stored.country}"]`)) {
    $("selCc").value = stored.country;
  }

  currentProfile = normalizeProfile(stored.profile);
  let entries = normalizeHistory(stored.history);
  if (currentProfile && (currentProfile.fullName || currentProfile.street)) {
    const exists = entries.some((entry) => {
      const p = entry.profile;
      return (p.countryCode || "") === (currentProfile.countryCode || "") &&
        (p.fullName || "") === (currentProfile.fullName || "") &&
        (p.street || "") === (currentProfile.street || "") &&
        (p.cardNumber || "") === (currentProfile.cardNumber || "");
    });
    if (!exists) {
      entries = appendHistory(entries, currentProfile, stored.country || "US", 10);
      await chrome.storage.local.set({ history: entries });
    }
    renderPreview(currentProfile);
    renderHistory(entries, "");
  } else {
    currentProfile = null;
    renderHistory(entries, "");
    await fetchNew();
  }

  $("btnFetch").addEventListener("click", fetchNew);
  $("selCc").addEventListener("change", fetchNew);
  $("btnGenerateFill").addEventListener("click", generateAndFill);
  $("btnFill").addEventListener("click", fillCurrent);
  $("selHistory").addEventListener("change", selectHistory);
  $("copyGrid").addEventListener("click", (event) => {
    const btn = event.target.closest("button[data-copy]");
    if (btn) handleCopy(btn);
  });
  $("btnSaveApi").addEventListener("click", saveApiBase);
  $("btnProbeApi").addEventListener("click", probeApi);
  $("btnResetApi").addEventListener("click", resetApiBase);
  $("btnImport").addEventListener("click", importJson);
}

init().catch((err) => {
  setStatus(`初始化失败：${String((err && err.message) || err)}`, "error");
});
