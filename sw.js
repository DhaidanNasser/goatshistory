// يعرض النسخة المحفوظة فورًا، ويجلب التحديث في الخلفية ليظهر عند الفتح التالي.
const PREFIX = 'goatshistory-';
const CACHE = PREFIX + 'v1';
const FILES = ['./', 'index.html', 'style.css', 'app.js', 'manifest.webmanifest',
  'icons/icon.svg', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE)
    .then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  // نفس النطاق github.io قد يضم تطبيقات أخرى، فلا نحذف إلا ذاكرة هذا التطبيق
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith(PREFIX) && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || !req.url.startsWith(self.registration.scope) || req.url.endsWith('/shared.json')) return;
  const fresh = fetch(req.url, { cache: 'no-cache' }).then(async res => {
    if (res.ok) await (await caches.open(CACHE)).put(req.url, res.clone());
    return res;
  });
  e.waitUntil(fresh.catch(() => {}));
  e.respondWith(caches.open(CACHE)
    .then(c => c.match(req, { ignoreSearch: true }))
    .then(hit => hit || fresh));
});
