import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {inspect, allMaps, report} from './audit_trails.mjs';

test('Only endpoints join paths, including other pieces of the same named trail',()=>{
  const {lines,points}=inspect({trails:{
    Run:[[[0,0],[500,0]],[[240,200],[240,0]]],
    Crossing:[[[400,200],[400,-200]]], Bowl:[[[400,200]]],
  },lifts:{Chair:[[[0,0],[0,700]]]}});
  assert.equal(lines[1].ends[1].distance,0);
  assert.equal(lines[1].isolated,false);
  assert.equal(lines[2].isolated,true);
  assert.deepEqual(points,['Bowl']);
});

test('An overhead cable cannot anchor an isolated chain, but a terminal or lodge can',()=>{
  const routes={trails:{A:[[[0,0],[100,0]]],B:[[[100,0],[200,0]]]},
    lifts:{Chair:[[[0,-400],[0,0],[0,400]]]}};
  const map=inspect(routes);
  assert.equal(map.stats.groups,1);
  assert.equal(map.stats.isolated,2);
  assert.equal(map.stats.gaps,2);
  assert.equal(inspect(routes,[{name:'Base',ground:[0,60]}]).stats.groups,0);
  routes.lifts.Chair[0][0]=[0,-60];
  assert.equal(inspect(routes).stats.groups,0);
});

test('Each resort matches the reviewed connectivity report',async()=>{
  const files=report(await allMaps());
  for(const [name,current] of Object.entries(files)) {
    const saved=await readFile(new URL('../docs/trails/'+name,import.meta.url),'utf8');
    if(current!==saved) {
      const a=current.split('\n'),b=saved.split('\n'),i=a.findIndex((v,i)=>b[i]!==v);
      assert.fail(name+' changed. Review the geometry before updating the baseline. First change: '+b[i]+' -> '+a[i]);
    }
  }
});
