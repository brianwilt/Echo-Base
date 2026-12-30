import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {orientationLayer} from '../public/orientation.js';

const contexts = JSON.parse(await readFile(new URL('../public/assets/orientation.json',import.meta.url)));
const id = name => name.split(' · ')[0].toLowerCase().replaceAll(' ','-');
const pairs = key => contexts[key].nearby?.map(n=>id(n.name)) ?? [];

test('Every neighboring map has reciprocal, non-interactive context', () => {
  for (const [resort, data] of Object.entries(contexts)) {
    assert.ok(data.roads.length>0, resort);
    for (const other of data.nearby ?? []) {
      const neighbor = id(other.name);
      assert.notEqual(resort, neighbor);
      assert.ok(pairs(neighbor).includes(resort), resort+' / '+neighbor);
      assert.deepEqual(Object.keys(other).sort(),['area','at','lifts','name','places']);
      assert.ok(other.area.length>=3 && other.lifts.length);
      for (const line of other.lifts) assert.ok(line.length>=2);
    }
  }
  assert.ok(pairs('big-sky').includes('yellowstone-club'));
  assert.ok(pairs('park-city').includes('deer-valley'));
  assert.ok(contexts['park-city'].roads.some(r=>r.name==='Main St'));
  assert.deepEqual(pairs('vail'), []);
  assert.equal(contexts.vail.toward.name,'Beaver Creek');
});

test('Neighbor layer never emits sprites or hit targets and respects visibility', () => {
  const controls = {nearby:{checked:true},roads:{checked:false},lifts:{checked:true},hotels:{checked:false}};
  const data = contexts['big-sky'];
  const layer = orientationLayer(data,p=>p,controls);
  const [x,y] = data.nearby[0].at;
  const view = {width:440,height:956,scale:.04,project:([u,v])=>[220+(u-x)*.04,450+(v-y)*.04]};
  const labels = [];
  const ctx = new Proxy({measureText:t=>({width:t.length*8}),fillText:t=>labels.push(t)},
    {get:(obj,key)=>obj[key] ?? (()=>{})});
  assert.deepEqual(Object.keys(layer).sort(),['labels','lines','neighbors']);
  layer.lines(ctx,view,false);
  layer.labels(ctx,view,[{x:220,y:450,dx:100,dy:10,opacity:1}]);
  assert.deepEqual(labels,['Yellowstone Club · Private']);
  controls.nearby.checked = false;
  layer.labels(ctx,view,[]);
  assert.equal(labels.length,1);
});

test('Snowbowl Road passes Hart Prairie then follows the bends to Agassiz', () => {
  const [road] = contexts.snowbowl.roads;
  const [path] = road.paths;
  assert.equal(road.paths.length,1);
  const near = ([x,y],[a,b]) => Math.hypot(x-a,y-b)<25;
  const entry = path.findIndex(p=>near(p,[-1443,-206]));
  assert.ok(entry>=0);
  const base = path.slice(entry);
  // Parking rows and the old service spur extend south of the main drive.
  assert.ok(base.every(([,y])=>y>=-230));
  let last = 0;
  for (const bend of [[-1292,-70],[-1207,43],[-1083,-111],[-1031,48]]) {
    const next = base.findIndex(p=>near(p,bend));
    assert.ok(next>last,'Missing or misplaced bend at '+bend);
    last=next;
  }
  assert.ok(near(base.at(-1),[-924,-53]));
});
