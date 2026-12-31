import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

const hotelCounts = {
  tremblant:2, 'beaver-creek':3, 'deer-valley':2, 'park-city':4, snowmass:1, vail:1,
  'whistler-blackcomb':1, northstar:1, palisades:1, breckenridge:2, keystone:1, heavenly:1,
};
const newCameras = {breckenridge:3, keystone:5, heavenly:4};
for (const [id, count] of Object.entries(hotelCounts)) {
  test(id+' places', async () => {
    globalThis.location = {search:'?resort='+id};
    const map = await import('../public/resort.js?resort='+id);
    assert.equal(map.resort, id);
    const names = new Set(map.landmarks.map(p=>p.name));
    assert.equal(names.size, map.landmarks.length);
    if (id==='vail') assert.ok(names.has('Lionshead') && names.has('Vail Village'));
    const hotels = map.landmarks.filter(p=>p.kind==='hotel');
    assert.equal(hotels.length, count);
    const data = new URL('../public/assets/'+id+'/routes.json', import.meta.url);
    const routes = JSON.parse(await readFile(data, 'utf8'));
    const paths = Object.values(routes.lifts).flat();
    for (const {ground:[x,y],name,program,access,lifts,url} of hotels) {
      assert.match(url,/^https:\/\/www\.(?:marriott|hyatt|ritzcarlton)\.com\//);
      assert.ok(program && access && lifts.length);
      for (const lift of lifts) {
        assert.ok(routes.lifts[lift],name+' needs a mapped lift base for '+lift);
      }
      assert.ok(paths.some(path=>path.some(([a,b])=>Math.hypot(a-x,b-y)<3000)),
        name+' must be near the resort');
    }
    if (id in newCameras) {
      assert.deepEqual(map.origin,routes.origin);
      assert.deepEqual(map.metresPerDegree,routes.metresPerDegree);
      assert.equal(Object.keys(map.presets).length,4);
      assert.equal(new Set(Object.values(map.resortCameras).map(c=>c.video)).size,newCameras[id]);
    }
  });
}
