const CACHE = 'snowbowl-static-127';
const ASSETS = [
  './assets/epic.svg?v=127', './assets/ikon.svg?v=127', './assets/power.svg?v=127',
  './resort.js?v=127', ...['park-city','deer-valley','vail','jackson-hole','big-sky','whistler-blackcomb','beaver-creek','snowmass','snowbasin','northstar','purgatory','palisades','snowbird','telluride'].flatMap(resort =>
    ['catalog.json','features.json','notes.json','routes.json','peaks.bin','forest.bin','local.webp','peaks.webp'].map(file=>'./assets/'+resort+'/'+file+'?v=127')),
  './', './index.html', './app.js?v=127', './style.css?v=127', './manifest.webmanifest', './icon.svg', './icon-192.png', './icon-512.png',
  './sprites.js?v=127', './lift-spacing.js?v=127', './cameos.js?v=127', './night.js?v=127', './assets/pixel-skiers.webp?v=84', './assets/mountain-crew.webp?v=85', './assets/blue-gondola.webp?v=86', './assets/rider-palettes.webp?v=87', './assets/wardrobe.webp?v=98',
  './assets/apres-ski.webp?v=88', './assets/lift-passengers.webp?v=88', './assets/sitting-snowboarders.webp?v=89',
  './terrain-3d.js?v=127', './map-gesture.js?v=127', './scenery.js?v=127', './assets/forest.bin?v=127', './assets/peaks.bin?v=127', './assets/peaks.webp?v=127', './assets/snowbowl.webp?v=127', './assets/routes.json?v=127',
  './assets/features.json?v=127', './assets/catalog.json?v=127', './assets/notes.json?v=127',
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
