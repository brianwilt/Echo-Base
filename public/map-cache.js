// The page owns resort downloads so even the first, uncontrolled visit is saved.
// A map's revision depends only on that mountain's files, never the app release.
const versions = JSON.parse(document.querySelector('#map-revisions').textContent);
const root = id => './assets/' + (id === 'snowbowl' ? '' : id+'/');
const prefix = id => 'echo-map-' + id + ':';
const cacheName = id => prefix(id) + (versions[id] || 'local');
export const mapUrl = (id, file) => root(id) + file + '?map=' + (versions[id] || 'local');

function files(id) {
  return ['features.json','catalog.json','notes.json','routes.json','forest.bin','peaks.bin',
    'peaks.webp', id === 'snowbowl' ? 'snowbowl.webp' : 'local.webp'];
}

async function complete(cache,id) {
  const paths = new Set((await cache.keys()).map(request=>request.url));
  return files(id).every(file=>paths.has(new URL(mapUrl(id,file),document.baseURI).href));
}

export async function savedMaps(ids) {
  const saved = new Set();
  try {
    const names = new Set(await caches.keys());
    await Promise.all(ids.filter(id=>names.has(cacheName(id))).map(async id=>{
      if (await complete(await caches.open(cacheName(id)),id)) saved.add(id);
    }));
  } catch { /* Storage may be disabled. */ }
  return saved;
}

// Called only after the user chooses another resort. A failed download leaves
// the current scene live and retains any completed files for the next attempt.
export async function prepareMap(id,signal) {
  if ((await savedMaps([id])).has(id)) return;
  if (!navigator.onLine) throw new Error('Map is not saved');
  if (!('caches' in window)) return;
  await Promise.all(files(id).map(file=>mapFile(id,file,signal)));
}

export async function mapFile(id,file,signal) {
  const url = mapUrl(id,file);
  let cache;
  try {
    cache = await caches.open(cacheName(id));
    const hit = await cache.match(url);
    if (hit) return hit;
  } catch { /* Private browsing can deny Cache Storage. */ }
  const response = await fetch(url,{signal});
  if (!response.ok || response.headers.get('content-type')?.includes('text/html')) {
    throw new Error('Missing map file ' + file);
  }
  // Cache only a fully received, valid resource. A full disk must not break online use.
  const blob = await response.blob();
  if (!blob.size) throw new Error('Empty map file ' + file);
  if (file.endsWith('.json')) JSON.parse(await blob.text());
  if (cache) {
    try {
      await cache.put(url,new Response(blob));
      if (await complete(cache,id)) {
        for (const key of await caches.keys()) {
          if (key.startsWith(prefix(id)) && key!==cacheName(id)) await caches.delete(key);
        }
      }
    } catch { /* Online use still works if storage is full. */ }
  }
  return new Response(blob);
}

export async function mapImage(id,file) {
  const image = new Image();
  const src = URL.createObjectURL(await (await mapFile(id,file)).blob());
  try {
    image.src = src;
    await image.decode();
    return image;
  } finally {
    URL.revokeObjectURL(src);
  }
}
