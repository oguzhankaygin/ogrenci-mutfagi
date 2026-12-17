const CACHE = 'ogrenci-mutfagi-v3';
const DOSYALAR = [
  './', './index.html', './style.css', './app.js', './manifest.webmanifest', './sw.js',
  './data/malzemeler.json', './data/tarifler.json',
  './lib/veri.js', './lib/plan.js', './lib/alisveris.js', './lib/degistir.js', './lib/fiyat.js', './lib/claude.js', './lib/paylas.js', './lib/butce-aktar.js',
  './icons/mutfak.svg', './icons/mutfak-192.png', './icons/mutfak-512.png',
];
const adres = yol => new URL(yol, self.registration.scope).href;
const yerel = new Set(DOSYALAR.map(adres));

self.addEventListener('install', olay => {
  olay.waitUntil(caches.open(CACHE).then(cache => cache.addAll(DOSYALAR.map(yol => new Request(adres(yol), { cache: 'reload' })))));
});

self.addEventListener('activate', olay => {
  olay.waitUntil(caches.keys().then(keys => Promise.all(keys
    .filter(key => key.startsWith('ogrenci-mutfagi-v') && key !== CACHE)
    .map(key => caches.delete(key)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', olay => {
  const { request } = olay;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  url.search = '';
  if (!yerel.has(url.href)) return;
  olay.respondWith(caches.open(CACHE).then(async cache => (await cache.match(url.href)) ?? fetch(request)));
});
