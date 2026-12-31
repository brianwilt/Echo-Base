import test from 'node:test';
import assert from 'node:assert/strict';
import {carrier} from '../public/lift-capacity.js';
import {projection,markers,moveView} from '../public/globe.js';

test('Lift badges use riders per carrier, with no guesses from names or throughput',()=>{
  assert.equal(carrier('vail',{name:'Game Creek Express #7'}).count,6);
  assert.equal(carrier('other',{name:'Express #7',liftType:'quad'}).count,4);
  assert.equal(carrier('other',{name:'Chair 6',liftType:'chairlift'}),undefined);
  assert.equal(carrier('other',{name:'X',liftType:'gondola'},{capacity:2400}),undefined);
  assert.equal(carrier('other',{name:'Carpet',liftType:'conveyor'},{capacity:1}),undefined);
  assert.equal(carrier('park-city',{name:'Red Pine Gondola',liftType:'gondola'},{capacity:10}).label,'10 riders per cabin');
  const az={name:'Arizona Gondola'};
  assert.equal(carrier('snowbowl',az).count,'6/8');
  assert.equal(carrier('snowbowl',az,{},true).count,6);
});

test('Globe shows only the front hemisphere and separates neighboring resorts on zoom',async()=>{
  globalThis.location={search:''};
  const {resortOrigins}=await import('../public/resort.js');
  const view=projection([-111.52,40.63,1],440,400);
  assert.deepEqual(view.point([-111.52,40.63]).slice(0,2).map(Math.round),[220,200]);
  assert.ok(view.point([68.48,-40.63])[2]<0);
  const rows=Object.values(resortOrigins).map(coords=>({coords}));
  const world=markers(rows,true);
  assert.equal(world.flatMap(g=>g.items).length,rows.length);
  assert.equal(new Set(world.map(g=>g.region)).size,world.length);
  const local=markers(rows,false);
  assert.deepEqual(local.map(pin=>pin.coords),Object.values(resortOrigins));
  assert.ok(local.every(pin=>pin.items.length===1));
});

test('An off-center resort follows a moving pinch midpoint when zooming in or out',()=>{
  const vail=[-106.351,39.603], view=[-107.65,39,19];
  const [x,y]=projection(view,420,396).point(vail);
  for (const scale of [1.8,.65]) {
    const moved=moveView(view,420,396,-8,15,scale,[x,y]);
    const [u,v]=projection(moved,420,396).point(vail);
    assert.ok(Math.hypot(u-x+8,v-y-15)<.01);
  }
});
