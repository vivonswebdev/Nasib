/* Nasib marche sans réseau après la première visite.
   Page : réseau d'abord (toujours la dernière version), copie gardée en secours.
   Script, style, polices : nom unique par version, donc copie d'abord. */
const CACHE = 'nasib-d806c1bb62', FILES = ["/", "/assets/style.0108e53986.css", "/assets/app.e1da955eb4.js", "/assets/cardo-latin-700-normal.6d6f2c12cf.woff2", "/assets/amiri-arabic-700-normal.bbbd0947c4.woff2", "/assets/readex-pro-latin-wght-normal.36be8aaf0b.woff2", "/assets/readex-pro-arabic-wght-normal.4fbee90876.woff2", "/assets/amiri-quran-arabic-400-normal.c0cd15c8a7.woff2", "/manifest.webmanifest", "/icone.svg", "/icone-192.png"];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('nasib-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  if (e.request.mode === 'navigate') {
    if (u.pathname !== '/') return;
    e.respondWith(fetch(e.request).then(r => { if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put('/', copy)); } return r; }).catch(() => caches.match('/')));
  } else e.respondWith(caches.match(e.request).then(r => r || fetch(e.request)));
});
