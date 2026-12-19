importScripts("shared.js");

async function getApiBase() {
  const stored = await chrome.storage.local.get(["apiBase"]);
  return normalizeApiBase(stored.apiBase);
}

async function fetchJsonWithTimeout(url, timeoutMs = 15000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { cache: "no-store", signal: controller.signal });
    const text = await res.text();
    let json = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch (_) {
      throw new Error(`API 返回了非 JSON 内容（HTTP ${res.status}）`);
    }
    return { res, json };
  } finally {
    clearTimeout(timer);
  }
}

async function generateProfile(country = "US") {
  const apiBase = await getApiBase();
  const url = buildGenerateUrl(apiBase, country);
  let result;
  try {
    result = await fetchJsonWithTimeout(url);
  } catch (err) {
    if (err && err.name === "AbortError") throw new Error("请求 API 超时");
    throw err;
  }
  const { res, json } = result;
  if (!res.ok || (json && json.ok === false)) {
    const reason = json && json.error ? json.error : `HTTP ${res.status}`;
    throw new Error(reason);
  }
  const raw = json && json.data !== undefined ? json.data : json;
  const profile = normalizeProfile(raw);
  if (!profile || (!profile.fullName && !profile.street)) {
    throw new Error("API 返回的数据无法识别");
  }
  const stored = await chrome.storage.local.get(["history", "country"]);
  const resolvedCountry = String(country || stored.country || "US");
  const history = appendHistory(stored.history, profile, resolvedCountry, 10);
  await chrome.storage.local.set({ profile, country: resolvedCountry, history });
  return { profile, history };
}

async function ensureProfile(country = "US") {
  const stored = await chrome.storage.local.get(["profile", "country"]);
  const existing = normalizeProfile(stored.profile);
  if (existing && (existing.fullName || existing.street)) return existing;
  const result = await generateProfile(stored.country || country);
  return result.profile;
}

function sumFrameResults(results) {
  if (!Array.isArray(results)) return 0;
  return results.reduce((total, item) => {
    const n = Number(item && item.result);
    return total + (Number.isFinite(n) && n > 0 ? n : 0);
  }, 0);
}

async function fillTab(tabId, profile) {
  const data = profile ? normalizeProfile(profile) : await ensureProfile();
  if (!data || !tabId) return 0;

  // 优先注入所有 frame，按 frame 累加；个别跨域 frame 不可注入时回退到主 frame。
  try {
    const results = await chrome.scripting.executeScript({
      target: { tabId, allFrames: true },
      func: injectAutoFill,
      args: [data]
    });
    return sumFrameResults(results);
  } catch (_) {
    try {
      const results = await chrome.scripting.executeScript({
        target: { tabId },
        func: injectAutoFill,
        args: [data]
      });
      return sumFrameResults(results);
    } catch (_) {
      return 0;
    }
  }
}

async function getActiveTab() {
  const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
  return tabs && tabs[0] ? tabs[0] : null;
}

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: "adress-autofill",
      title: "⚡ 一键填入测试地址与账单信息",
      contexts: ["editable", "page"]
    });
  });
});

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId === "adress-autofill" && tab && tab.id) {
    try {
      await fillTab(tab.id);
    } catch (_) {
      /* restricted page */
    }
  }
});

chrome.commands.onCommand.addListener(async (command) => {
  if (command !== "autofill-active-tab") return;
  const tab = await getActiveTab();
  if (tab && tab.id) {
    try {
      await fillTab(tab.id);
    } catch (_) {
      /* restricted page */
    }
  }
});

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  (async () => {
    try {
      if (!msg || typeof msg !== "object") {
        return sendResponse({ ok: false, error: "Unknown message" });
      }

      if (msg.type === "FILL_ACTIVE_TAB") {
        const tab = await getActiveTab();
        if (!tab || !tab.id) return sendResponse({ ok: false, error: "No active tab" });
        const filled = await fillTab(tab.id, msg.profile);
        return sendResponse({ ok: true, filled });
      }

      if (msg.type === "GENERATE_PROFILE") {
        const stored = await chrome.storage.local.get(["country"]);
        const country = msg.country || stored.country || "US";
        const { profile, history } = await generateProfile(country);
        return sendResponse({ ok: true, profile, history });
      }

      if (msg.type === "GENERATE_AND_FILL") {
        const tab = await getActiveTab();
        if (!tab || !tab.id) return sendResponse({ ok: false, error: "No active tab" });
        const stored = await chrome.storage.local.get(["country"]);
        const country = msg.country || stored.country || "US";
        const { profile, history } = await generateProfile(country);
        const filled = await fillTab(tab.id, profile);
        return sendResponse({ ok: true, filled, profile, history });
      }

      return sendResponse({ ok: false, error: "Unknown message" });
    } catch (err) {
      return sendResponse({ ok: false, error: String((err && err.message) || err) });
    }
  })();
  return true;
});
