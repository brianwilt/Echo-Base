const CACHE = 'snowbowl-static-136';
const ASSETS = [
  './orientation.js?v=136', './assets/orientation.json?v=136',
  './assets/private.svg?v=136', './assets/epic.svg?v=136', './assets/ikon.svg?v=136', './assets/power.svg?v=136',
  './resort.js?v=136', ...['park-city','deer-valley','vail','jackson-hole','big-sky','whistler-blackcomb','beaver-creek','snowmass','snowbasin','northstar','purgatory','palisades','snowbird','telluride','alta','brian-head','breckenridge','keystone','heavenly',
    'brighton','solitude','copper-mountain','buttermilk','aspen-highlands','arapahoe-basin','yellowstone-club'].flatMap(resort =>
    ['catalog.json','features.json','notes.json','routes.json','peaks.bin','forest.bin','local.webp','peaks.webp'].map(file=>'./assets/'+resort+'/'+file+'?v=136')),
  './', './index.html', './app.js?v=136', './style.css?v=136', './manifest.webmanifest', './icon.svg', './icon-192.png', './icon-512.png',
  './sprites.js?v=136', './lift-spacing.js?v=136', './cameos.js?v=136', './night.js?v=136', './assets/pixel-skiers.webp?v=84', './assets/mountain-crew.webp?v=85', './assets/blue-gondola.webp?v=86', './assets/rider-palettes.webp?v=87', './assets/wardrobe.webp?v=98',
  './assets/apres-ski.webp?v=88', './assets/lift-passengers.webp?v=88', './assets/sitting-snowboarders.webp?v=89',
  './terrain-3d.js?v=136', './map-gesture.js?v=136', './scenery.js?v=136', './assets/forest.bin?v=136', './assets/peaks.bin?v=136', './assets/peaks.webp?v=136', './assets/snowbowl.webp?v=136', './assets/routes.json?v=136',
  './assets/features.json?v=136', './assets/catalog.json?v=136', './assets/notes.json?v=136',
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
