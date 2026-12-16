const CACHE = "colors-party-v2";
const FILES = ["./", "manifest.webmanifest", "icon-192.png", "icon-512.png", "video.js", "mp4-muxer.js", "fonts/unbounded.woff2", "fonts/onest.woff2"];
self.addEventListener("install", e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES))); });
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("colors-party") && k !== CACHE).map(k => caches.delete(k))))));
// Réseau d'abord (pour avoir la dernière version), cache si hors ligne.
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET" || !e.request.url.startsWith(self.registration.scope)) return;
  e.respondWith(fetch(e.request).then(r => {
    if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
    return r;
  }).catch(() => caches.match(e.request)));
});
