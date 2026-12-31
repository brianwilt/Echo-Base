import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

test('Zermatt frames the Matterhorn summit and the village together', async () => {
  globalThis.location = {search:'?resort=zermatt'};
  const {presets,landmarks} = await import('../public/resort.js?view=matterhorn');
  const peak = landmarks.find(p => p.name==='Matterhorn');
  assert.equal(Object.values(presets).at(-1),presets.matterhorn);
  assert.deepEqual(presets.matterhorn.target,peak.ground);
  assert.ok(presets.matterhorn.pitch < presets.italy.pitch);
  assert.deepEqual(presets.matterhorn.frameBase,landmarks.find(p => p.name==='Zermatt').ground);
  assert.ok(presets.matterhorn.screenY < .3);
  // The first row of the elevation file contains the axis for both dimensions.
  const file = await readFile(new URL('../public/assets/zermatt/peaks.bin',import.meta.url));
  const grid = new Int16Array(file.buffer,file.byteOffset,file.byteLength/2);
  const axis = grid.subarray(0,401);
  const [east,north] = peak.ground;
  let summit = 0;
  for (const [j,y] of axis.entries()) {
    if (Math.abs(y-north)>100) continue;
    for (const [i,x] of axis.entries()) {
      if (Math.hypot(x-east,y-north)<100) summit = Math.max(summit,2500+grid[401*(j+1)+i]/10);
    }
  }
  assert.ok(Math.abs(summit-4478)<5);
});

test('Niseko uses the Japanese calendar day east of UTC', async () => {
  globalThis.location = {search:'?resort=niseko'};
  const {snowbowlSunlight} = await import('../public/night.js');
  const noon = new Date('2026-12-31T12:00:00+09:00');
  const midnight = new Date('2026-12-31T00:00:00+09:00');
  const dawn = snowbowlSunlight(midnight);
  assert.equal(dawn.night,true);
  assert.ok(dawn.next > +midnight && dawn.next < +noon);
  const afternoon = snowbowlSunlight(noon);
  assert.equal(afternoon.night,false);
  assert.ok(afternoon.next > +noon && afternoon.next < +noon+12*3600000);
});

test('Big Bear defaults to Snow Summit and both existing map links still work', async () => {
  for (const id of ['big-bear','snow-summit','bear-mountain']) {
    globalThis.location = {search:'?resort='+id};
    const map = await import('../public/resort.js?destination='+id);
    assert.equal(map.resort,'big-bear');
    assert.equal(map.startArea,id==='bear-mountain' ? 'bear' : 'mountain');
    assert.deepEqual(Object.values(map.presets).map(v=>v.name),['Snow Summit','Both','Bear Mountain']);
    assert.equal(Object.keys(map.resortCameras).length,8);
  }
  const data = JSON.parse(await readFile(new URL('../public/assets/big-bear/routes.json',import.meta.url)));
  const report = JSON.parse(await readFile(new URL('big-bear-saved/report.json',import.meta.url)));
  assert.equal(data.boundaries.length,2);
  assert.equal(Object.keys(data.lifts).length,18);
  assert.deepEqual(Object.keys(data.lifts).sort(),report.lifts.map(l=>l.name).sort());
  assert.notDeepEqual(data.lifts['Bear Mountain · Chair 3'],data.lifts['Snow Summit · Chair 3']);
});

test('Maps agree with their local coordinates, time zone and selector links', async () => {
  const html = await readFile(new URL('../public/index.html',import.meta.url),'utf8');
  for (const [,id,display] of html.matchAll(/<button value="([^"]+)" data-pass="[^"]+">([^<]+)<\/button>/g)) {
    if (id==='snowbowl') continue;
    globalThis.location = {search:'?resort='+id};
    const map = await import('../public/resort.js?resort='+id);
    const data = JSON.parse(await readFile(new URL('../public/assets/'+id+'/routes.json',import.meta.url)));
    assert.equal(map.resort,id);
    assert.deepEqual(map.origin,data.origin,id);
    assert.doesNotThrow(()=>new Intl.DateTimeFormat('en-US',{timeZone:map.zone}),id);
    if (map.international) {
      assert.equal(map.name,display);
      assert.equal(map.mapOnly,true);
      assert.deepEqual(map.metresPerDegree,data.metresPerDegree,id);
      assert.ok(map.presets.mountain.target);
      assert.ok(map.landmarks.length>=3);
    }
  }
});

test('Every offline resource requested with the app version is precached', async () => {
  const html = await readFile(new URL('../public/index.html',import.meta.url),'utf8');
  const worker = await readFile(new URL('../public/sw.js',import.meta.url),'utf8');
  const version = html.match(/src="\.\/app\.js(\?v=\d+)"/)[1];
  const dynamic = ['app.js','terrain-3d.js','assets/orientation.json',
    ...['ikon','epic','power','private','mountain'].map(pass=>'assets/'+pass+'.svg')];
  for (const name of dynamic) assert.ok(worker.includes("'./"+name+version+"'"),name+version);
});

test('Lift lines and terminal dots use a distinct color from red runs', async () => {
  const css = await readFile(new URL('../public/style.css',import.meta.url),'utf8');
  const color = name=>css.match(new RegExp('--'+name+':(#[a-f0-9]{6})'))[1];
  assert.notEqual(color('lift'),color('red-run'));
  assert.ok(/\.lift-base:not\(\.lift-hold\)::before\{[^}]*background:var\(--lift\)/.test(css));
  assert.ok(/\.grade\.lift\{[^}]*background:var\(--lift\)/.test(css));
  assert.ok(/\.grade\.red\s*\{[^}]*background:var\(--red-run\)/.test(css));
});

test('Aspen Snowmass shares one map and preserves individual mountain links and weather', async () => {
  for (const id of ['snowmass','ajax','aspen-highlands','buttermilk']) {
    globalThis.location = {search:'?resort='+id};
    const map = await import('../public/resort.js?destination='+id);
    assert.equal(map.resort,'snowmass');
    assert.equal(map.startArea,id==='snowmass' ? 'mountain' : id);
    assert.ok(map.presets[map.startArea].target);
  }
  const data = JSON.parse(await readFile(new URL('../public/assets/snowmass/routes.json',import.meta.url)));
  assert.equal(data.boundaries.length,4);
  assert.ok(data.lifts['Silver Queen Gondola']);
  const weather = JSON.parse(await readFile(new URL('snowmass-saved/forecast.json',import.meta.url)));
  assert.deepEqual(Object.keys(weather.areas).sort(),['ajax','aspen-highlands','buttermilk']);
});

test('Both Sella Ronda directions reach all four valleys on the Val Gardena map', async () => {
  globalThis.location = {search:'?resort=sella-ronda'};
  const map = await import('../public/resort.js?destination=sella-ronda');
  assert.equal(map.resort,'val-gardena');
  const {circuits} = JSON.parse(await readFile(new URL('../public/assets/val-gardena/routes.json',import.meta.url)));
  for (const color of ['green','orange']) {
    const points = circuits[color].flat();
    for (const [x,y] of [[0,2620],[7991,1679],[8281,-4256],[1551,-4752]]) {
      assert.ok(points.some(([u,v])=>Math.hypot(x-u,y-v)<1800),color+' near '+[x,y]);
    }
  }
});
