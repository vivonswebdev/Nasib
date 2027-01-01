/* Nasib marche sans réseau après la première visite.
   Page : réseau d'abord (toujours la dernière version), copie gardée en secours.
   Script, style, polices : nom unique par version, donc copie d'abord. */
const CACHE = 'nasib-77febda77b', FILES = ["/", "/assets/style.dabde29560.css", "/assets/app.b5839ea42c.js", "/assets/el-messiri-latin-700-normal.51e58e5064.woff2", "/assets/el-messiri-arabic-700-normal.b383859ad0.woff2", "/assets/readex-pro-latin-wght-normal.36be8aaf0b.woff2", "/assets/readex-pro-arabic-wght-normal.4fbee90876.woff2", "/assets/amiri-quran-arabic-400-normal.c0cd15c8a7.woff2", "/manifest.webmanifest", "/icone.svg", "/icone-192.png"];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('nasib-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  if (e.request.mode === 'navigate') {
    if (u.pathname !== '/') return;
    e.respondWith(fetch(e.request).then(r => { if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put('/', copy)); } return r; }).catch(() => caches.match('/')));
  } else e.respondWith(caches.match(e.request).then(r => r || fetch(e.request)));
});
