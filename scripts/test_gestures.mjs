import test from 'node:test';
import assert from 'node:assert/strict';
import {areaFlight, pairMotion, tapZoom} from '../public/map-gesture.js';

const start = [[140,410],[300,410]];
const move = (a,b,previous) => pairMotion(start,[a,b],previous);

test('pinch recovers from an early vertical slide or twist', () => {
  const drift = move([140,424],[300,424]);
  assert.equal(drift.mode,'tilt');
  assert.deepEqual(move([60,430],[380,430],drift.mode),{mode:'zoom',factor:2,dx:0,dy:20});
  const wobble = move([138,395],[302,424]);
  assert.equal(wobble.mode,'turn');
  assert.equal(move([65,407],[375,413],wobble.mode).mode,'zoom');
});

test('vertical movement with staggered pointer events tilts without turning', () => {
  assert.equal(move([140,375],[300,410]).mode,null);
  assert.deepEqual(move([140,330],[300,330]),{mode:'tilt',dy:-80});
  assert.deepEqual(move([145,465],[303,465]),{mode:'tilt',dy:55});
});

test('two fingers can move sideways, zoom and return to their origin', () => {
  assert.deepEqual(move([215,410],[375,410]),{mode:'pan',factor:1,dx:75,dy:0});
  assert.deepEqual(move([120,465],[360,465]),{mode:'zoom',factor:1.5,dx:20,dy:55});
  assert.deepEqual(move([140,410],[380,410]),{mode:'zoom',factor:1.5,dx:40,dy:0});
  assert.equal(move([180,410],[260,410]).factor,.5);
  assert.equal(move(...start,'zoom').mode,null);
});

test('twisting in either direction preserves finger order', () => {
  const clockwise = move([150,370],[290,450]);
  const counter = move([150,450],[290,370]);
  assert.equal(clockwise.mode,'turn');
  assert.equal(counter.mode,'turn');
  assert.ok(clockwise.turn>0);
  assert.equal(clockwise.turn,-counter.turn);
  assert.deepEqual(pairMotion([...start].reverse(),[[290,450],[150,370]]),clockwise);
});

test('area flights rise, take the short turn and land on the exact preset', () => {
  const from = {x:200,y:0,zoom:2,yaw:350,pitch:52};
  const to = {x:-200,y:0,zoom:2,yaw:10,pitch:62};
  const camera = ({zoom,x,y}) => ({
    width:400, height:800, scale:zoom,
    project:([east,north])=>[200+x+zoom*east,400+y+zoom*north],
  });
  const flight = areaFlight(from,to,camera,v=>[v.project([0,0])[0]>200 ? -100 : 100,0,0]);
  assert.deepEqual(flight(0),from);
  const mid = flight(.5);
  assert.equal(mid.yaw,360);
  assert.equal(mid.pitch,57);
  assert.equal(mid.x,0);
  assert(mid.zoom<from.zoom && mid.zoom>0);
  assert.deepEqual(flight(1),to);
  assert.deepEqual(flight(1.2),to);
});

test('double-tap zoom keeps the tapped map point stationary throughout', () => {
  const from = {zoom:2,x:20,y:30,pitch:45,yaw:0};
  const to = {...from,zoom:4,x:-40,y:50};
  const sample = tapZoom(from,to);
  for (const t of [0,.1,.25,.5,.75,.9,1]) {
    const pose = sample(t);
    assert(Math.abs(pose.x+pose.zoom*30-80)<1e-9);
    assert(Math.abs(pose.y-pose.zoom*10-10)<1e-9);
  }
  assert(sample(.5).zoom>2 && sample(.5).zoom<4);
  assert.deepEqual(sample(1),to);
});
