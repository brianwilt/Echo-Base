import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

const hotelCounts = {
  'blue-mountain':1, tremblant:2, 'beaver-creek':6, 'deer-valley':2, 'park-city':4, snowmass:4, vail:2,
  'whistler-blackcomb':1, northstar:3, palisades:1, breckenridge:2, keystone:1, heavenly:2,
  stowe:1, verbier:1, rusutsu:1, tignes:1, 'jackson-hole':1, mammoth:1, steamboat:1, telluride:1,
  niseko:3, 'ski-arlberg':1, courchevel:5, 'val-gardena':1,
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
    for (const {ground:[x,y],name,program,category,access,lifts,url} of hotels) {
      assert.match(url,/^https:\/\/www\.(?:marriott|hyatt|ritzcarlton|ritzcarltonclub)\.com\//);
      assert.ok(program && access && lifts.length);
      if (program==='World of Hyatt') assert.ok(Number.isInteger(category) && category>=1 && category<=8, name);
      else assert.equal(category,undefined,name);
      for (const lift of lifts) {
        const parts = routes.lifts[lift];
        assert.ok(parts,name+' needs a mapped lift base for '+lift);
        const [[u,v]] = parts.reduce((a,b)=>a.length>b.length?a:b);
        assert.ok(Math.hypot(x-u,y-v)<2000,name+' too far from '+lift);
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
