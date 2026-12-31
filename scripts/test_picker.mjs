import test from 'node:test';
import assert from 'node:assert/strict';
import {carrier} from '../public/lift-capacity.js';
import {projection,clusters} from '../public/globe.js';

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
  const pins = map=>['park-city','deer-valley'].map(id=>{
    const [x,y]=map.point(resortOrigins[id]);
    return {x,y,id};
  });
  assert.equal(clusters(pins(view))[0].items.length,2);
  assert.equal(clusters(pins(projection([-111.52,40.63,500],440,400))).length,2);
  const rows=Object.values(resortOrigins).map(coords=>{
    const [x,y,z]=view.point(coords);
    return {x,y,z};
  }).filter(p=>p.z>0);
  assert.equal(clusters(rows).flatMap(g=>g.items).length,rows.length);
});
