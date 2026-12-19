const CACHE_VER = "addr-c4307ad351";
const CORE_ASSETS = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./css/style.css",
  "./js/data/core_us.js",
  "./js/names.js",
  "./js/cc_core.js",
  "./js/id_core.js",
  "./js/gen_core.js",
  "./js/qr_core.js",
  "./js/app.js",
  "./icons/icon-192.png"
];

function safeBase() {
  // 例如 https://host/sub/sw.js -> https://host/sub/
  return new URL("./", self.location.href).href;
}

function countryUrl(cc) {
  return new URL("js/data/cc/" + String(cc).toUpperCase() + ".json", safeBase()).href;
}

function broadcast(msg) {
  return self.clients.matchAll({ includeUncontrolled: true, type: "window" }).then((list) => {
    list.forEach((c) => c.postMessage(msg));
  });
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_VER)
      .then((cache) => cache.addAll(CORE_ASSETS))
      .then(() => self.skipWaiting())
      .catch(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_VER).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("message", (event) => {
  const data = event.data || {};
  const reply = (msg) => {
    if (event.source && event.source.postMessage) event.source.postMessage(msg);
    else broadcast(msg);
  };

  if (data.type === "CACHE_ALL_COUNTRIES") {
    const countries = Array.isArray(data.countries) ? data.countries : [];
    const total = countries.length;
    let done = 0;
    let failed = 0;
    event.waitUntil((async () => {
      let cache = null;
      try { cache = await caches.open(CACHE_VER); } catch (e) { cache = null; }
      reply({ type: "CACHE_PROGRESS", done: 0, total: total, failed: 0, phase: "start" });
      for (let i = 0; i < countries.length; i++) {
        const cc = String(countries[i]).toUpperCase();
        const url = countryUrl(cc);
        try {
          const res = await fetch(url, { cache: "reload" });
          if (!res || !res.ok) throw new Error("HTTP " + (res ? res.status : "0"));
          if (cache) await cache.put(url, res.clone());
        } catch (e) {
          failed++;
        }
        done++;
        reply({ type: "CACHE_PROGRESS", done: done, total: total, failed: failed, country: cc });
      }
      reply({ type: "CACHE_PROGRESS", done: done, total: total, failed: failed, phase: "done" });
    })());
    return;
  }

  if (data.type === "GET_CACHE_STATUS") {
    const countries = Array.isArray(data.countries) ? data.countries : [];
    const total = countries.length;
    event.waitUntil((async () => {
      let cached = 0;
      try {
        const cache = await caches.open(CACHE_VER);
        for (const cc of countries) {
          const hit = await cache.match(countryUrl(cc), { ignoreSearch: true });
          if (hit) cached++;
        }
      } catch (e) { /* ignore */ }
      reply({ type: "CACHE_STATUS", cached: cached, total: total });
    })());
    return;
  }

  if (data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/")) return;

  // HTML 导航使用 Network-First，断网回退缓存
  if (req.mode === "navigate" || url.pathname.endsWith(".html") || url.pathname === "/") {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.ok) {
            const clone = res.clone();
            caches.open(CACHE_VER).then((c) => c.put(req, clone)).catch(() => {});
          }
          return res;
        })
        .catch(() => caches.match(req, { ignoreSearch: true }).then((r) => r || caches.match("./index.html")))
    );
    return;
  }

  // 静态资源与国家分包 JSON 使用 Stale-While-Revalidate；版本参数不命中同一缓存项
  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then((cached) => {
      const network = fetch(req).then((res) => {
        if (res && res.ok) {
          const clone = res.clone();
          caches.open(CACHE_VER).then((c) => c.put(req, clone)).catch(() => {});
        }
        return res;
      }).catch(() => cached);
      return cached || network;
    })
  );
});
