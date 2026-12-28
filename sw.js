// يخلّي التطبيق يفتح بدون نت
const CACHE = "morajaati-v1";
const FILES = [
  "./",
  "css/style.css",
  "js/app.js",
  "js/store.js",
  "data/content.json",
  "manifest.webmanifest",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "fonts/readex-pro-arabic-wght-normal.woff2",
  "fonts/readex-pro-latin-wght-normal.woff2",
];
self.addEventListener("install", (e) =>
  e.waitUntil(
    caches
      .open(CACHE)
      .then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: "reload" }))))
      .then(() => self.skipWaiting()),
  ),
);
self.addEventListener("activate", (e) =>
  e.waitUntil(
    caches
      .keys()
      .then((k) => Promise.all(k.filter((x) => x.startsWith("morajaati-") && x !== CACHE).map((x) => caches.delete(x))))
      .then(() => self.clients.claim()),
  ),
);
const fresh = async (req) => {
  const r = await fetch(req, { cache: "no-cache" });
  if (r.ok) await (await caches.open(CACHE)).put(req.mode === "navigate" ? "./" : req.url, r.clone());
  return r;
};
self.addEventListener("fetch", (e) => {
  const req = e.request,
    u = new URL(req.url);
  if (req.method !== "GET" || u.origin !== location.origin) return;
  // المحتوى: من النت أول، وإذا ما في نت من المحفوظ
  if (u.pathname.endsWith("/data/content.json")) {
    e.respondWith(fresh(req).catch(() => caches.match(req)));
    return;
  }
  // باقي الملفات: من المحفوظ فوراً، والجديد بينزل بالخلفية للمرة الجاية
  const net = fresh(req).catch(() => null);
  e.respondWith(
    caches.match(req.mode === "navigate" ? "./" : req).then(async (c) => c || (await net) || Response.error()),
  );
  e.waitUntil(net);
});
