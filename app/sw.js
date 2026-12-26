/* Zihn AI service worker: приложение открывается без интернета (последняя сохранённая версия). */
const CACHE = 'zihn-app-v3';
self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(['/app/', '/app/icon-192.png'])).catch(() => {}));
});
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('zihn-app-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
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

/* Push-уведомления: уроки, ДЗ, баллы, оплата, заявки, новости */
self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (_) { d = { title: 'Zihn AI', body: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.title || 'Zihn AI', {
    body: d.body || '', tag: d.tag || undefined, renotify: !!d.tag,
    icon: '/app/icon-192.png', badge: '/app/icon-192.png', lang: 'ru',
    data: { url: d.url || '/app/' }, vibrate: [80, 40, 80],
  }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || '/app/', location.origin).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((ws) => {
    for (const w of ws) if (w.url.startsWith(location.origin + '/app')) { w.focus(); return w.navigate ? w.navigate(url).catch(() => {}) : undefined; }
    return self.clients.openWindow(url);
  }));
});
self.addEventListener('pushsubscriptionchange', (e) => {
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((ws) => ws.forEach((w) => w.postMessage({ zihnPush: 'resync' }))));
});
