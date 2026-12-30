const CACHE = 'snowbowl-static-134';
const ASSETS = [
  './orientation.js?v=134', './assets/orientation.json?v=134',
  './assets/private.svg?v=134', './assets/epic.svg?v=134', './assets/ikon.svg?v=134', './assets/power.svg?v=134',
  './resort.js?v=134', ...['park-city','deer-valley','vail','jackson-hole','big-sky','whistler-blackcomb','beaver-creek','snowmass','snowbasin','northstar','purgatory','palisades','snowbird','telluride','alta','brian-head','breckenridge','keystone','heavenly',
    'brighton','solitude','copper-mountain','buttermilk','aspen-highlands','arapahoe-basin','yellowstone-club'].flatMap(resort =>
    ['catalog.json','features.json','notes.json','routes.json','peaks.bin','forest.bin','local.webp','peaks.webp'].map(file=>'./assets/'+resort+'/'+file+'?v=134')),
  './', './index.html', './app.js?v=134', './style.css?v=134', './manifest.webmanifest', './icon.svg', './icon-192.png', './icon-512.png',
  './sprites.js?v=134', './lift-spacing.js?v=134', './cameos.js?v=134', './night.js?v=134', './assets/pixel-skiers.webp?v=84', './assets/mountain-crew.webp?v=85', './assets/blue-gondola.webp?v=86', './assets/rider-palettes.webp?v=87', './assets/wardrobe.webp?v=98',
  './assets/apres-ski.webp?v=88', './assets/lift-passengers.webp?v=88', './assets/sitting-snowboarders.webp?v=89',
  './terrain-3d.js?v=134', './map-gesture.js?v=134', './scenery.js?v=134', './assets/forest.bin?v=134', './assets/peaks.bin?v=134', './assets/peaks.webp?v=134', './assets/snowbowl.webp?v=134', './assets/routes.json?v=134',
  './assets/features.json?v=134', './assets/catalog.json?v=134', './assets/notes.json?v=134',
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
