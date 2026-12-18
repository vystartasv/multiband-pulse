const PREFIX = self.registration.scope + 'multiband-pulse-';
const CACHE = PREFIX + 'v3';
const ASSETS = ['./', './index.html', './styles.css', './app.js', './signal.mjs', './bands.mjs', './msf.mjs', './pacific.mjs', './bpc.mjs', './lang.mjs', './manifest.webmanifest', './icon.svg'];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)));
  self.skipWaiting();
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith(PREFIX) && k !== CACHE).map((k) => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.match(e.request, { cacheName: CACHE }).then((hit) => hit || fetch(e.request)));
});
