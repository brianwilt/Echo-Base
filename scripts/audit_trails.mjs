// Offline geometry QA. All routes use local east/north coordinates in metres.
import {readFile, readdir, writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';

const assets = new URL('../public/assets/',import.meta.url);
const docs = new URL('../docs/trails/',import.meta.url);
const read = async file => JSON.parse(await readFile(file,'utf8'));
const trailRadius = 20, stationRadius = 70;

function distance2([x,y],[a,b]) {
  return (x-a)**2+(y-b)**2;
}

// Test the entire polyline. A junction can land in the middle of a long
// segment. Two paths merely crossing in the middle are not evidence of access.
export function distanceToLine(p, line) {
  let best = Infinity;
  for (let i=1;i<line.length;i++) {
    const a=line[i-1], b=line[i], x=b[0]-a[0], y=b[1]-a[1];
    const u=p[0]-a[0], v=p[1]-a[1];
    const t=Math.min(1, Math.max(0,(u*x+v*y)/(x*x+y*y || 1)));
    best=Math.min(best,(u-x*t)**2+(v-y*t)**2);
  }
  return Math.sqrt(best);
}

export function inspect(routes, lodges=[]) {
  const lines=[], points=[], stations=[];
  // Graded connectors can join two named trails even when the source has no name.
  const unnamed=Object.entries(routes.unnamed ?? {}).map(([grade,parts])=>['Unnamed '+grade,parts]);
  for (const [name,parts] of [...Object.entries(routes.trails),...unnamed]) {
    parts.forEach((line,i)=>{
      if (!line.length || line.some(p=>p.length!==2 || !p.every(Number.isFinite))) {
        throw Error('Invalid trail geometry for '+name);
      }
      if (line.length===1) return points.push(name);
      const xs=line.map(p=>p[0]), ys=line.map(p=>p[1]);
      lines.push({name,part:i+1,line,ends:[],adjacent:new Set(),
        minX:Math.min(...xs),maxX:Math.max(...xs),minY:Math.min(...ys),maxY:Math.max(...ys)});
    });
  }
  for (const [name,parts] of Object.entries(routes.lifts)) {
    for (const part of parts) {
      // A lone symbol is not a known terminal unless marked as a station.
      if (part.length===1 && !/station/i.test(name)) continue;
      for (const p of [part[0],part.at(-1)]) stations.push({name,p,kind:'terminal'});
    }
  }
  for (const {name,ground} of lodges) stations.push({name,p:ground,kind:'lodge'});
  for (const item of lines) {
    for (const [end,p] of [['start',item.line[0]],['finish',item.line.at(-1)]]) {
      const [x,y]=p;
      let distance=Infinity, near='', stationDistance=Infinity, station;
      for (const s of stations) {
        const d=Math.sqrt(distance2(p,s.p));
        if (d<stationDistance) { stationDistance=d; station=s; }
      }
      for (const other of lines) {
        if (item===other) continue;
        const range=Math.max(distance,trailRadius);
        if (other.minX>x+range || other.maxX<x-range || other.minY>y+range || other.maxY<y-range) continue;
        const d=distanceToLine(p,other.line);
        if (d<distance) { distance=d; near=other.name; }
        if (d<=trailRadius) {
          item.adjacent.add(other);
          other.adjacent.add(item);
        }
      }
      const gap=distance>trailRadius && stationDistance>stationRadius;
      item.ends.push({end,p,distance,near,stationDistance,station,gap});
    }
  }
  // Look for whole groups with no apparent connection to any station or
  // lodge. This tests undirected proximity, never skiability or open status.
  let groups=0;
  for (const first of lines) {
    if (first.component) continue;
    const component=new Set([first]);
    let anchored=false;
    for (const item of component) {
      item.component=component;
      for (const other of item.adjacent) component.add(other);
      if (item.ends.some(e=>e.stationDistance<=stationRadius) ||
          stations.some(s=>distanceToLine(s.p,item.line)<=stationRadius)) anchored=true;
    }
    if (!anchored) groups++;
    for (const item of component) item.isolated=!anchored;
  }
  const ends=lines.flatMap(l=>l.ends);
  return {lines,points,stations,stats:{parts:lines.length,points:points.length,
    touching:ends.filter(e=>e.distance<1e-6).length,gaps:ends.filter(e=>e.gap).length,
    both:lines.filter(l=>l.ends.every(e=>e.gap)).length,groups,
    isolated:lines.filter(l=>l.isolated).length}};
}

export async function allMaps() {
  const ids=['snowbowl'];
  for (const entry of await readdir(assets,{withFileTypes:true})) {
    if (entry.isDirectory() && (await readdir(new URL(entry.name+'/',assets))).includes('routes.json')) ids.push(entry.name);
  }
  const maps={};
  for (const id of ids.sort()) {
    globalThis.location={search:'?resort='+id};
    const map=await import('../public/resort.js?resort='+id);
    if (map.resort!==id) throw Error('Unknown map '+id);
    const dir=id==='snowbowl'? assets : new URL(id+'/',assets);
    const routes=await read(new URL('routes.json',dir));
    // Snowbowl places are defined separately in app.js.
    const lodges=id==='snowbowl' ? [
      {name:'Agassiz Lodge',ground:[-891,-37]}, {name:'Hart Prairie Lodge',ground:[-1297,-11]},
      {name:'Fremont Bar/Restaurant',ground:[-1284,-174]},
    ] : map.landmarks.filter(p=>p.kind==='lodge');
    maps[id]={routes,name:map.name,lodges,...inspect(routes,lodges)};
  }
  return maps;
}

const csvField = v => /[",\n]/.test(v) ? '"'+String(v).replaceAll('"','""')+'"' : v;
export function report(maps) {
  const issues=[['resort','trail','part','end','reason','east_m','north_m','nearest_trail','gap_m','nearest_station_or_lodge','distance_m','isolated_group_size']];
  const counts=[['resort','line_parts','point_only','touching_ends','flagged_ends','both_ends_flagged','isolated_groups','isolated_parts']];
  for (const [id,map] of Object.entries(maps)) {
    counts.push([id,...Object.values(map.stats)]);
    for (const l of map.lines) {
      for (const e of l.ends) {
        if (!e.gap && !l.isolated) continue;
        issues.push([id,l.name,l.part,e.end,e.gap?'gap':'group only',...e.p,e.near,e.distance.toFixed(1),
          e.station?.name??'',e.stationDistance.toFixed(1),l.isolated?l.component.size:'']);
      }
    }
  }
  const csv=rows=>rows.map(r=>r.map(csvField).join(',')).join('\n')+'\n';
  return {'counts.csv':csv(counts),'review.csv':csv(issues)};
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url) {
  const maps=await allMaps();
  const files=report(maps);
  process.stdout.write(files['counts.csv']);
  if (process.argv.includes('--write')) {
    for (const [name,data] of Object.entries(files)) await writeFile(new URL(name,docs),data);
  }
}
