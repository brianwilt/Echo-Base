import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {neighborId, orientationLayer, strokeBoundary} from '../public/orientation.js';

const contexts = JSON.parse(await readFile(new URL('../public/assets/orientation.json',import.meta.url)));
const html = await readFile(new URL('../public/index.html',import.meta.url),'utf8');
const pairs = key => contexts[key].nearby?.map(n=>neighborId(n.name)) ?? [];

test('All neighboring names and I-70 destinations open real resort maps', () => {
  for (const [resort, data] of Object.entries(contexts)) {
    assert.ok(data.roads.length>0, resort);
    for (const tag of [...(data.nearby ?? []), ...(data.toward ? [data.toward] : [])]) {
      assert.ok(html.includes('<button value="'+neighborId(tag.name)+'" data-pass='),tag.name);
    }
    for (const other of data.nearby ?? []) {
      const neighbor = neighborId(other.name);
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

test('Only the visible resort tag gets a target, including after avoiding a collision', () => {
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
  const hits = [];
  layer.labels(ctx,view,[{x:220,y:450,dx:100,dy:10,opacity:1}],hits);
  assert.equal(hits.length,1);
  assert.equal(hits[0].r.id,'yellowstone-club');
  assert.equal(hits[0].y,420);
  hits.length = 0;
  layer.labels(ctx,view,[{x:220,y:450,dx:100,dy:60,opacity:1}],hits);
  assert.equal(hits.length,0);
  assert.deepEqual(labels,['Yellowstone Club · Private']);
  controls.nearby.checked = false;
  layer.labels(ctx,view,[],hits);
  assert.equal(hits.length,0);
  assert.equal(labels.length,1);
});

test('Selected and neighboring outlines match in daylight and at night, separate from gray roads', () => {
  const controls = {nearby:{checked:true},roads:{checked:true},lifts:{checked:false}};
  const layer = orientationLayer(contexts['park-city'],p=>p,controls);
  const strokes = [];
  const ctx = new Proxy({stroke(){strokes.push([this.strokeStyle,this.lineWidth]);}},
    {get:(obj,key)=>obj[key] ?? (()=>{})});
  for (const night of [false,true]) {
    strokeBoundary(ctx,night,{});
    const outline = strokes.splice(0);
    assert.equal(outline.length,2);
    layer.lines(ctx,{project:p=>p,scale:.15},night);
    for (const neighbor of layer.neighbors) assert.deepEqual(strokes.splice(0,2),outline,neighbor.name);
    assert.equal(strokes.length,4);
    for (const [color] of strokes.splice(0)) {
      const rgb = color.slice(1,7).match(/../g).map(c=>parseInt(c,16));
      assert.ok(Math.max(...rgb)-Math.min(...rgb)<30,color);
    }
  }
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

test('I-70 signs pan with one road point, even at edges and label collisions', () => {
  for (const id of ['vail','beaver-creek']) {
    const data = contexts[id], {at,direction,name} = data.toward;
    assert.ok(data.roads[0].paths[0].some(([x,y])=>x===at[0] && y===at[1]));
    const controls = {nearby:{checked:false},roads:{checked:true}};
    const layer = orientationLayer(data,p=>p,controls);
    function draw(offset, obstacle, scale=.07) {
      const placed = obstacle ? [obstacle] : [];
      const labels = [];
      let angle;
      const ctx = new Proxy({measureText:()=>({width:90}),rotate:a=>{angle=a;},
        fillText:text=>labels.push({text,angle,...placed.at(-1)})},
        {get:(obj,key)=>obj[key] ?? (()=>{})});
      const project = ([x,y])=>[offset+(x-at[0])*scale,398-(y-at[1])*scale];
      const hits = [];
      layer.labels(ctx,{width:440,height:956,scale,project},placed,hits);
      if (labels.some(l=>l.text==='I-70 · '+name && l.opacity>.55)) {
        assert.deepEqual(hits.map(h=>h.r.id),[neighborId(name)]);
        assert.ok(hits[0].r.sign);
      } else assert.deepEqual(hits,[]);
      return labels.find(l=>l.text==='I-70 · '+name);
    }
    for (const x of [-12,24,120,220,396,444]) {
      const sign = draw(x);
      assert.equal(sign.x,x);
      assert.equal(sign.y,420);
      assert.equal(Math.sign(Math.cos(sign.angle)),Math.sign(direction[0]-at[0]));
    }
    assert.equal(draw(-100),undefined);
    assert.equal(draw(220,{x:220,y:420,dx:40,dy:10,opacity:1}),undefined);
    const partial = draw(220,{x:220,y:437,dx:40,dy:10,opacity:1},.14);
    assert.equal(partial.x,220);
    assert.ok(partial.opacity>0 && partial.opacity<1);
  }
});
