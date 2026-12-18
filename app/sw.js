/* Zihn AI service worker: приложение открывается без интернета (последняя сохранённая версия). */
const CACHE = 'zihn-app-v1';
self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(['/app/', '/app/icon-192.png'])).catch(() => {}));
});
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin || !url.pathname.startsWith('/app/')) return;
  // страницы: сначала сеть, без интернета — сохранённая версия
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then((r) => { const c = r.clone(); caches.open(CACHE).then((x) => x.put('/app/', c)); return r; })
      .catch(() => caches.match('/app/')));
    return;
  }
  // скрипты, шрифты, картинки (имена с хешем не меняются): из кэша, иначе из сети
  e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((r) => {
    if (r.ok) { const c = r.clone(); caches.open(CACHE).then((x) => x.put(req, c)); }
    return r;
  })));
});
