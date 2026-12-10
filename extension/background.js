const API_BASE = "https://adress-1kx.pages.dev/api/generate";

function normalizeProfile(raw) {
  if (!raw) return null;
  if (raw.profile && raw.address) {
    const p = raw.profile;
    const a = raw.address;
    const pay = raw.payment || {};
    const exp = String(pay.expiry || "").split("/");
    return {
      firstName: p.firstName || "",
      lastName: p.lastName || "",
      fullName: p.fullName || "",
      street: a.street || "",
      city: a.city || "",
      state: a.region || "",
      zip: a.postalCode || "",
      country: a.country || raw.country || "",
      phone: (p.phone && (p.phone.local || p.phone.e164)) || "",
      email: p.email || "",
      company: p.company || "",
      cardNumber: String(pay.number || "").replace(/\s/g, ""),
      cardExpiry: pay.expiry || "",
      expMonth: exp[0] || "",
      expYear: exp[1] ? "20" + exp[1] : "",
      cardCvv: pay.cvv || ""
    };
  }
  const b = raw.billing || {};
  const exp = String(raw.cardExpiry || "").split("/");
  return {
    firstName: b.firstName || "",
    lastName: b.lastName || "",
    fullName: raw.fullName || "",
    street: raw.street || b.street || "",
    city: raw.city || b.city || "",
    state: raw.stateFull || b.region || raw.state || "",
    zip: raw.zip || b.zip || "",
    country: b.countryEn || raw.country || "",
    phone: raw.phone || "",
    email: raw.email || "",
    company: raw.company || "",
    cardNumber: String(raw.cardNumber || "").replace(/\s/g, ""),
    cardExpiry: raw.cardExpiry || "",
    expMonth: exp[0] || "",
    expYear: exp[1] ? "20" + exp[1] : "",
    cardCvv: raw.cardCvv || ""
  };
}

function injectAutoFill(d) {
  const street = String(d.street || "").trim();
  const m = street.match(/^(.*?)\s+((?:Apt|Suite|Ste|Unit|#)\s*[A-Za-z0-9-]+)$/i);
  const line1 = m ? m[1].trim() : street;
  const line2 = m ? m[2].trim() : "";
  const rules = [
    [/(first|given)[_-]?name|fname/i, d.firstName],
    [/(last|family|sur)[_-]?name|lname/i, d.lastName],
    [/full[_-]?name|^name$|cardholder|cc-name|recipient/i, d.fullName],
    [/address[_-]?line[_-]?2|addr2|line2|apt|suite|unit|building/i, line2],
    [/street|address[_-]?line[_-]?1|address[_-]?1|addr1|billing[_-]?address|line1|street-address/i, line1 || street],
    [/city|locality|town|address-level2/i, d.city],
    [/state|province|region|prefecture|address-level1/i, d.state],
    [/zip|postal|postcode|pincode|cep|eircode/i, d.zip],
    [/country/i, d.country],
    [/phone|tel|mobile/i, d.phone],
    [/email|e-mail/i, d.email],
    [/company|org/i, d.company],
    [/card[_-]?num|cc-number|pan/i, d.cardNumber],
    [/exp[_-]?month|cc-exp-month/i, d.expMonth],
    [/exp[_-]?year|cc-exp-year/i, d.expYear],
    [/exp(iry|iration)?|cc-exp/i, d.cardExpiry],
    [/cvv|cvc|csc|security[_-]?code/i, d.cardCvv]
  ];
  const setIn = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
  const setTa = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")?.set;
  let filled = 0;
  document.querySelectorAll("input, textarea, select").forEach((el) => {
    if (el.disabled || el.readOnly || el.type === "hidden" || el.type === "submit" || el.type === "button") return;
    const key = [el.name, el.id, el.autocomplete, el.placeholder, el.getAttribute("aria-label")].join(" ");
    for (const [rx, val] of rules) {
      if (rx.test(key) && val) {
        if (el.tagName === "INPUT" && setIn) setIn.call(el, val);
        else if (el.tagName === "TEXTAREA" && setTa) setTa.call(el, val);
        else el.value = val;
        el.dispatchEvent(new Event("input", { bubbles: true }));
        el.dispatchEvent(new Event("change", { bubbles: true }));
        filled++;
        break;
      }
    }
  });
  return filled;
}

async function ensureProfile(country = "US") {
  const stored = await chrome.storage.local.get(["profile", "country"]);
  if (stored.profile) return stored.profile;
  const res = await fetch(`${API_BASE}?country=${encodeURIComponent(stored.country || country)}`);
  const json = await res.json();
  const norm = normalizeProfile(json.data);
  if (norm) await chrome.storage.local.set({ profile: norm });
  return norm;
}

async function fillTab(tabId, profile) {
  const data = profile || (await ensureProfile());
  if (!data || !tabId) return 0;
  const results = await chrome.scripting.executeScript({
    target: { tabId },
    func: injectAutoFill,
    args: [data]
  });
  return results?.[0]?.result ?? 0;
}

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: "adress-autofill",
    title: "⚡ 一键填入测试地址与账单信息",
    contexts: ["editable", "page"]
  });
});

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId === "adress-autofill" && tab?.id) {
    try { await fillTab(tab.id); } catch (_) { /* restricted page */ }
  }
});

chrome.commands.onCommand.addListener(async (command) => {
  if (command !== "autofill-active-tab") return;
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (tab?.id) {
    try { await fillTab(tab.id); } catch (_) { /* restricted page */ }
  }
});

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  (async () => {
    try {
      if (msg.type === "FILL_ACTIVE_TAB") {
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
        if (!tab?.id) return sendResponse({ ok: false, error: "No active tab" });
        const n = await fillTab(tab.id, msg.profile);
        return sendResponse({ ok: true, filled: n });
      }
      sendResponse({ ok: false, error: "Unknown message" });
    } catch (err) {
      sendResponse({ ok: false, error: String(err.message || err) });
    }
  })();
  return true;
});
