const CACHE = 'snowbowl-static-109';
const ASSETS = [
  './resort.js?v=109', ...['catalog.json','features.json','notes.json','routes.json','peaks.bin','forest.bin','local.webp','peaks.webp'].map(file=>'./assets/park-city/'+file+'?v=109'),
  './', './index.html', './app.js?v=109', './style.css?v=109', './manifest.webmanifest', './icon.svg', './icon-192.png', './icon-512.png',
  './sprites.js?v=109', './cameos.js?v=109', './night.js?v=109', './assets/pixel-skiers.webp?v=84', './assets/mountain-crew.webp?v=85', './assets/blue-gondola.webp?v=86', './assets/rider-palettes.webp?v=87', './assets/wardrobe.webp?v=98',
  './assets/apres-ski.webp?v=88', './assets/lift-passengers.webp?v=88', './assets/sitting-snowboarders.webp?v=89',
  './terrain-3d.js?v=109', './map-gesture.js?v=109', './scenery.js?v=109', './assets/forest.bin?v=109', './assets/peaks.bin?v=109', './assets/peaks.webp?v=109', './assets/snowbowl.webp?v=109', './assets/routes.json?v=109',
  './assets/features.json?v=109', './assets/catalog.json?v=109', './assets/notes.json?v=109',
];
self.addEventListener('install', (event) => {
  const fresh = ASSETS.map(url => new Request(url, {cache: 'reload'}));
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(fresh)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then(keys => Promise.all(
    keys.filter(key => key.startsWith('snowbowl-static-') && key !== CACHE).map(key => caches.delete(key)),
  )).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  const relative = url.pathname.slice(new URL(self.registration.scope).pathname.length);
  if (relative.startsWith('api/')) return;
  if (request.mode === 'navigate') {
    if (relative === 'reload.html') {
      event.respondWith(fetch(request).then(response => {
        if (response.ok) return response;
        return caches.match('./index.html', {cacheName: CACHE}).then(saved => saved ?? response);
      }).catch(async error => {
        const saved = await caches.match('./index.html', {cacheName: CACHE});
        if (saved) return saved;
        throw error;
      }));
      return;
    }
    if (relative !== '' && relative !== 'index.html') return;
    event.respondWith(caches.match('./index.html', {cacheName: CACHE}).then(response => response ?? fetch(request)));
    return;
  }
  if (ASSETS.includes('./' + relative + url.search)) {
    event.respondWith(caches.match(request, {cacheName: CACHE}).then(response => response ?? fetch(request)));
  }
});
