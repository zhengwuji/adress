const API_BASE = "https://adress-1kx.pages.dev/api/generate";
const $ = (id) => document.getElementById(id);

function normalizeProfile(raw) {
  if (!raw) return null;
  if (raw.profile && raw.address) {
    const p = raw.profile, a = raw.address, pay = raw.payment || {};
    const exp = String(pay.expiry || "").split("/");
    return {
      firstName: p.firstName || "", lastName: p.lastName || "", fullName: p.fullName || "",
      street: a.street || "", city: a.city || "", state: a.region || "", zip: a.postalCode || "",
      country: a.country || raw.country || "",
      phone: (p.phone && (p.phone.local || p.phone.e164)) || "",
      email: p.email || "", company: p.company || "",
      cardNumber: String(pay.number || "").replace(/\s/g, ""),
      cardExpiry: pay.expiry || "", expMonth: exp[0] || "", expYear: exp[1] ? "20" + exp[1] : "",
      cardCvv: pay.cvv || ""
    };
  }
  const b = raw.billing || {};
  const exp = String(raw.cardExpiry || "").split("/");
  return {
    firstName: b.firstName || "", lastName: b.lastName || "", fullName: raw.fullName || "",
    street: raw.street || b.street || "", city: raw.city || b.city || "",
    state: raw.stateFull || b.region || raw.state || "", zip: raw.zip || b.zip || "",
    country: b.countryEn || raw.country || "", phone: raw.phone || "", email: raw.email || "",
    company: raw.company || "",
    cardNumber: String(raw.cardNumber || "").replace(/\s/g, ""),
    cardExpiry: raw.cardExpiry || "", expMonth: exp[0] || "", expYear: exp[1] ? "20" + exp[1] : "",
    cardCvv: raw.cardCvv || ""
  };
}

function renderPreview(p) {
  const box = $("preview");
  if (!p) { box.textContent = "尚未缓存身份，点击「刷新地址」获取"; return; }
  box.textContent = "";
  const lines = [
    ["姓名", p.fullName],
    ["地址", `${p.street}, ${p.city}, ${p.state} ${p.zip}`],
    ["国家", p.country],
    ["电话", p.phone],
    ["邮箱", p.email],
    ["测试卡", p.cardNumber ? `${p.cardNumber.slice(0, 4)} **** ${p.cardNumber.slice(-4)} (${p.cardExpiry})` : "--"]
  ];
  for (const [k, v] of lines) {
    const div = document.createElement("div");
    const b = document.createElement("b");
    b.textContent = k + "：";
    div.appendChild(b);
    div.appendChild(document.createTextNode(v || "--"));
    box.appendChild(div);
  }
}

async function fetchNew() {
  const v = $("selCc").value;
  const q = v === "US_FREE" ? "country=US&free=1" : `country=${encodeURIComponent(v)}`;
  $("status").textContent = "正在生成新身份…";
  try {
    const res = await fetch(`${API_BASE}?${q}`);
    const json = await res.json();
    const profile = normalizeProfile(json.data);
    await chrome.storage.local.set({ profile, country: v });
    renderPreview(profile);
    $("status").textContent = "✓ 已生成并缓存最新身份";
  } catch (e) {
    $("status").textContent = "获取失败，请检查网络";
  }
}

async function init() {
  const stored = await chrome.storage.local.get(["profile", "country"]);
  if (stored.country && $("selCc").querySelector(`option[value="${stored.country}"]`)) {
    $("selCc").value = stored.country;
  }
  if (stored.profile) renderPreview(stored.profile);
  else await fetchNew();

  $("btnFetch").addEventListener("click", fetchNew);
  $("selCc").addEventListener("change", fetchNew);
  $("btnFill").addEventListener("click", async () => {
    const { profile } = await chrome.storage.local.get(["profile"]);
    const resp = await chrome.runtime.sendMessage({ type: "FILL_ACTIVE_TAB", profile });
    if (resp && resp.ok) $("status").textContent = `✓ 已自动填充 ${resp.filled} 个表单字段`;
    else $("status").textContent = `填充失败：${(resp && resp.error) || "不支持当前页面"}`;
  });
  $("btnImport").addEventListener("click", async () => {
    try {
      const obj = JSON.parse($("jsonIn").value.trim());
      const profile = normalizeProfile(obj);
      if (!profile || !profile.fullName) throw new Error("无效 JSON");
      await chrome.storage.local.set({ profile });
      renderPreview(profile);
      $("status").textContent = "✓ 已导入自定义身份";
    } catch (e) {
      $("status").textContent = "JSON 解析失败，请粘贴网页复制的 JSON";
    }
  });
}

init();
