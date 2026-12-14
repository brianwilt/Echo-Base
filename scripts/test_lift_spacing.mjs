import test from 'node:test';
import assert from 'node:assert/strict';
import {layoutCables, cableRide} from '../public/lift-spacing.js';

const view = {x:0,y:0,width:400,height:800};
const line = (x,end=800) => ({length:end, samples:[0,1,1,7,26,end].map(y=>({x,y}))});
function positions(cable, time) {
  return Array.from({length:cable.count},(_,i)=>cableRide(cable,i/cable.count,time).point)
    .filter(Boolean).map(p=>p.y).sort((a,b)=>a-b);
}
function checkSpacing(points, gap, length) {
  assert(points.length>1);
  assert(points[0]>=0 && points[0]<=gap);
  assert(points.at(-1)<length && points.at(-1)>=length-gap);
  for (let i=1;i<points.length;i++) assert(Math.abs(points[i]-points[i-1]-gap)<1e-8);
}

test('vehicles fill the cable uniformly across irregular samples and repeated laps',()=>{
  const [cable] = layoutCables([line(100)],view,32);
  assert(cable.count>3);
  for (const time of [0, 3.5, 90, 132, 275, 4000]) {
    checkSpacing(positions(cable,time),800/cable.count,800);
  }
});

test('zooming fills midpoints and panning back keeps the same moving slots',()=>{
  const route = line(150);
  const [a] = layoutCables([route],view,36);
  const [b] = layoutCables([route],view,18);
  assert.equal(b.count,2*a.count);
  for (const y of positions(a,44)) assert(positions(b,44).includes(y));
  const [cropped] = layoutCables([route],{...view,y:360,height:50},36);
  assert.deepEqual(positions(cropped,44),positions(a,44));
  assert.equal(layoutCables([route],{...view,x:300},36).length,0);
});

test('two parallel lifts alternate without sending chairs past the shorter summit',()=>{
  const [long,short] = layoutCables([line(105,550),line(100)],view,32);
  const gap = 800/long.count;
  for (const time of [0,4,30,60,150,202,700]) {
    const chairs = positions(short,time);
    const cabins = positions(long,time);
    checkSpacing(chairs,gap,550);
    checkSpacing(cabins,gap,800);
    const shared = [...chairs,...cabins.filter(y=>y<550)].sort((a,b)=>a-b);
    checkSpacing(shared,gap/2,550);
  }
});

test('a cable crossing the viewport is populated even without a visible sample',()=>{
  const route = {length:1600, samples:[{x:-500,y:300},{x:1100,y:300}]};
  const [cable] = layoutCables([route],view,25);
  assert(cable.count>3);
  assert.equal(layoutCables([{length:0, samples:[{x:0,y:0}]}],view,25).length,0);
});
