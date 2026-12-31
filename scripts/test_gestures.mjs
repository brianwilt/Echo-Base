import test from 'node:test';
import assert from 'node:assert/strict';
import {areaFlight, pairGesture, tapZoom, resortFrame, approachFrame} from '../public/map-gesture.js';

const start = [[140,410],[300,410]];
const move = (a,b) => pairGesture(start)([a,b]);

test('leveling the fingers during a pan changes position but never scale', () => {
  const step = pairGesture([[130,320],[250,410]]);
  assert.equal(step([[154,330],[274,420]]).mode,'pan');
  assert.deepEqual(step([[130,390],[320,390]]),
    {mode:'pan',factor:1,x:214,y:375,dx:11,dy:15});
  assert.equal(step([[180,410],[260,370]]).factor,1);
});

test('a staggered start or uneven pan does not lock a pinch', () => {
  const step = pairGesture(start);
  assert.equal(step([[152,410],[300,410]]),null);
  assert.equal(step([[152,410],[312,410]]).mode,'pan');
  assert.equal(move([155,410],[324,410]).mode,'pan');
});

test('vertical movement with staggered pointer events tilts without turning', () => {
  assert.equal(move([140,375],[300,410]),null);
  assert.deepEqual(move([140,330],[300,330]),{mode:'tilt',dy:-80});
  assert.deepEqual(move([145,465],[303,465]),{mode:'tilt',dy:55});
});

test('new contacts recognize pans, two-sided pinches and anchored pinches', () => {
  assert.deepEqual(move([215,410],[375,410]),{mode:'pan',factor:1,x:220,y:410,dx:75,dy:0});
  assert.deepEqual(move([120,465],[360,465]),{mode:'zoom',factor:1.5,x:220,y:410,dx:20,dy:55});
  assert.deepEqual(move([140,410],[380,410]),{mode:'zoom',factor:1.5,x:220,y:410,dx:40,dy:0});
  assert.equal(move([180,410],[260,410]).factor,.5);
  assert.equal(move(...start),null);
});

test('a diagonal pan stays continuous across the tilt threshold', () => {
  const step = pairGesture(start);
  assert.equal(step([[142,411],[302,411]]),null);
  assert.equal(step([[216,455],[376,455]]).mode,'pan');
  step([[216,504],[376,504]]);
  assert.deepEqual(step([[216,506],[376,506]]),
    {mode:'pan',factor:1,x:296,y:504,dx:0,dy:2});
  assert.deepEqual(step([[176,506],[416,506]]),
    {mode:'pan',factor:1,x:296,y:506,dx:0,dy:0});
});

test('a twist during a pinch keeps the zoom until the fingers move back', () => {
  const step = pairGesture(start);
  const twist = angle => [-1,1].map(i=>[220+i*89*Math.cos(angle),448+i*89*Math.sin(angle)]);
  const initial = step([[131,420],[309,420]]);
  assert.equal(initial.factor,178/160);
  assert.equal(step(twist(.31)).dy,28);
  const next = step(twist(.37));
  assert.equal(next.mode,'zoom');
  assert.ok(Math.abs(next.factor-1)<1e-10);
  assert.equal(next.dy,0);
  const back = step(start);
  assert.ok(Math.abs(initial.factor*back.factor-1)<1e-10);
  assert.equal(back.dy,-38);
});

test('tilt and rotation stay locked until a new pair starts', () => {
  const tilt = pairGesture(start);
  const turn = pairGesture(start);
  const spread = [[60,430],[380,430]];
  assert.deepEqual(tilt([[140,424],[300,424]]),{mode:'tilt',dy:14});
  assert.deepEqual(tilt(spread),{mode:'tilt',dy:6});
  assert.equal(turn([[138,395],[302,424]]).mode,'turn');
  assert.equal(turn(spread).mode,'turn');
  assert.equal(pairGesture(start)(spread).mode,'zoom');
});

test('twisting in either direction preserves finger order', () => {
  const clockwise = move([150,370],[290,450]);
  const counter = move([150,450],[290,370]);
  assert.equal(clockwise.mode,'turn');
  assert.equal(counter.mode,'turn');
  assert.ok(clockwise.turn>0);
  assert.equal(clockwise.turn,-counter.turn);
  assert.deepEqual(pairGesture([...start].reverse())([[290,450],[150,370]]),clockwise);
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

test('a wide resort fits at different angles and keeps room for map controls', () => {
  for (const [width,height] of [[440,956],[390,844],[915,650]]) {
    for (const [w,h] of [[1560,620],[786,1380]]) {
      const cx = width/2, cy = height/2;
      const points = [[-60,115],[-60+w,115+h],[0,230]];
      const fit = resortFrame(points,{width,height,cx,cy,project:p=>p});
      assert.ok(fit.zoom>0 && fit.zoom<.8);
      for (const [x,y] of points) {
        const px = cx+fit.x+(x-cx)*fit.zoom, py = cy+fit.y+(y-cy)*fit.zoom;
        assert.ok(px>=width*.05 && px<=width*.95);
        assert.ok(py>=height*.12 && py<=height*(width<height ? .81 : .88));
      }
    }
  }
});

test('zooming back out from a valley reaches the overview without pulling on pans or close-ups', () => {
  const frame = {x:8,y:-65,zoom:.47};
  const from = {x:-250,y:360,zoom:1.72};
  for (const zoom of [1.72,2,1.2]) {
    const target = {x:150,y:34,zoom};
    assert.deepEqual(approachFrame(from,target,frame),target);
  }
  const near = approachFrame(from,{x:120,y:80,zoom:.62},frame);
  assert.ok(near.x>frame.x && near.x<120);
  assert.deepEqual(approachFrame(near,{x:80,y:50,zoom:frame.zoom},frame),frame);
});
