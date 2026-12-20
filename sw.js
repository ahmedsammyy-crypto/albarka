/* Service worker: يخلي الموقع يفتح حتى لو النت فاصل */
const VER = 'albarakah-v2';
const SHELL = [
  './', 'index.html', 'style.css', 'app.js', 'firebase-config.js',
  'manifest.json', 'logo.png',
  'icon-32.png', 'icon-180.png', 'icon-192.png',
  'icon-512.png', 'maskable-512.png'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VER).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== VER).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // اتصالات Firestore / Auth ماتتخزنش
  if (/googleapis\.com$/.test(url.hostname) && !/fonts\./.test(url.hostname)) return;
  if (/firestore|identitytoolkit|securetoken/.test(url.hostname + url.pathname)) return;

  const sameOrigin = url.origin === location.origin;
  const cdn = /(^|\.)gstatic\.com$/.test(url.hostname) || /fonts\.googleapis\.com$/.test(url.hostname);
  if (!sameOrigin && !cdn) return;

  // stale-while-revalidate
  e.respondWith(
    caches.open(VER).then(async cache => {
      const hit = await cache.match(req, { ignoreSearch: sameOrigin });
      const net = fetch(req).then(res => {
        if (res && (res.ok || res.type === 'opaque')) cache.put(req, res.clone());
        return res;
      }).catch(() => null);
      return hit || (await net) || (sameOrigin ? cache.match('index.html') : Response.error());
    })
  );
});
