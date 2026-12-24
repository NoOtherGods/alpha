// No Other Gods, offline (the shell, alpha 3.1): the public build installs this. The game is a few files; keep them, so it
// opens with no network. The page itself comes from the network when there is one (so an update shows on the next open)
// and from the store when there isn't. tools/public.js stamps VERSION with each build, which clears the old store.
const VERSION = "eb11b86346",
  STORE = "nog-" + VERSION,
  FILMS = "nogfilm-1", // the films' sound: big, and the same from one build to the next, so an update keeps it
  FILES = [
    "./",
    "index.html",
    "text.js?v=ec60d2974a",
    "manifest.webmanifest",
    "icons/icon-192.png",
    "icons/icon-512.png",
    "icons/apple-touch-icon.png",
  ];
self.addEventListener("install", e => {
  e.waitUntil(
    caches
      .open(STORE)
      .then(c => Promise.all(FILES.map(f => c.add(new Request(f, { cache: "reload" })).catch(() => {}))))
      .then(() => self.skipWaiting()),
  );
});
self.addEventListener("activate", e => {
  e.waitUntil(
    caches
      .keys()
      .then(k => Promise.all(k.filter(n => n.startsWith("nog-") && n !== STORE).map(n => caches.delete(n))))
      .then(() => self.clients.claim()),
  );
});
self.addEventListener("fetch", e => {
  const r = e.request;
  if (r.method !== "GET") return;
  const u = new URL(r.url),
    same = u.origin === location.origin,
    font = /fonts\.(googleapis|gstatic)\.com$/.test(u.hostname);
  if (!same && !font) return;
  if (/\/music\/[\w-]+\.mp3$/.test(u.pathname)) return; // the songs: 33 MB in all, so they're never kept here. With no network it's just quiet
  if (r.mode === "navigate") {
    // only the game's own page is kept: the last version (old/) and the test pages live under this one, and would take its place offline
    if (!/^(index\.html)?$/.test(u.pathname.slice(new URL("./", location.href).pathname.length))) return;
    // the page: the network first (an update), the store when offline
    e.respondWith(
      fetch(r)
        .then(res => {
          const copy = res.clone();
          caches.open(STORE).then(c => c.put("index.html", copy));
          return res;
        })
        .catch(() => caches.match("index.html").then(m => m || caches.match("./"))),
    );
    return;
  }
  // everything else (the words, the icons, the font): the store first, then the network, kept for next time
  e.respondWith(
    caches.match(r).then(
      m =>
        m ||
        fetch(r).then(res => {
          if (res.ok || res.type === "opaque") {
            const copy = res.clone();
            caches.open(/\.mp3$/.test(u.pathname) ? FILMS : STORE).then(c => c.put(r, copy));
          }
          return res;
        }),
    ),
  );
});
