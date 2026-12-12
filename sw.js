// 44 is hot : garde l'app sur le téléphone pour qu'elle s'ouvre sans réseau.
// - La page (index.html) : réseau d'abord, copie locale si pas de réseau.
// - Table Ciqual et scanner : copie locale d'abord, rafraîchie en arrière-plan.
// - Tout le reste (Open Food Facts…) passe directement par le réseau.
const CACHE = '44-is-hot-v1';
const SHELL = ['./', './index.html', './ciqual.json', './zxing.min.js'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;

  const isAsset = /\/(ciqual\.json|zxing\.min\.js)$/.test(url.pathname);
  if (isAsset) {
    e.respondWith(caches.open(CACHE).then(async c => {
      const hit = await c.match(url.pathname);
      const fresh = fetch(req).then(r => { if (r.ok) c.put(url.pathname, r.clone()); return r; }).catch(() => hit);
      return hit || fresh;
    }));
    return;
  }

  const isPage = req.mode === 'navigate' || /\/(index\.html)?$/.test(url.pathname);
  if (isPage) {
    e.respondWith(fetch(req).then(r => {
      if (r.ok && !url.searchParams.has('check')) { const copy = r.clone(); caches.open(CACHE).then(c => c.put('./index.html', copy)); }
      return r;
    }).catch(async () => (await caches.match('./index.html')) || (await caches.match('./')) || Response.error()));
  }
});
