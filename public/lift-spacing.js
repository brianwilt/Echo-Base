// Measure the entire cable in the current projection. Sample intervals can
// vary with the terrain, route geometry and camera angle.
function measureCable(samples, view, vehicleSize) {
  let length = 0, inView = false;
  const left = view.x-vehicleSize, right = view.x+view.width+vehicleSize;
  const top = view.y-vehicleSize, bottom = view.y+view.height+vehicleSize;
  samples[0].distance = 0;
  for (let i=1; i<samples.length; i++) {
    const a = samples[i-1], b = samples[i];
    length += Math.hypot(b.x-a.x,b.y-a.y);
    b.distance = length;
    // Include segments crossing the screen even if both terminals are outside.
    if (Math.max(a.x,b.x)>=left && Math.min(a.x,b.x)<=right &&
        Math.max(a.y,b.y)>=top && Math.min(a.y,b.y)<=bottom) inView = true;
  }
  return inView ? length : 0;
}

function capacity(length, gap) {
  // Doubling inserts a new vehicle between every existing pair without
  // moving the others. Only the full cable length determines the count.
  return 2 ** Math.max(0, Math.floor(Math.log2(length/gap)));
}

function cablePoint(samples, progress) {
  let lo = 0, hi = samples.length-1;
  const distance = progress * samples[hi].distance;
  while (hi-lo > 1) {
    const mid = (hi+lo) >> 1;
    if (samples[mid].distance<=distance) lo = mid;
    else hi = mid;
  }
  const a = samples[lo], b = samples[hi];
  const t = (distance-a.distance)/(b.distance-a.distance || 1);
  return {x:a.x+(b.x-a.x)*t, y:a.y+(b.y-a.y)*t};
}

// Adjacent lifts can share almost the same projected path (for example,
// Eagle Bahn and Born Free). Alternate vehicles along their common stretch.
function parallel(a, b, size) {
  if (b.span < size*3 || b.span < a.span/2) return false;
  for (const t of [0,.5,1]) {
    const p = cablePoint(a.samples,t*b.span/a.span);
    const q = cablePoint(b.samples,t);
    if (Math.hypot(p.x-q.x,p.y-q.y)>size) return false;
  }
  return true;
}

export function layoutCables(routes, view, size) {
  const cables = [];
  if (!(size > 0)) return cables;
  for (const route of routes) {
    const span = measureCable(route.samples,view,size);
    if (!span || !Number.isFinite(span)) continue;
    const count = capacity(span,1.45*size);
    cables.push({route,samples:route.samples,span,count,offset:1/3,scale:1,length:route.length});
  }
  cables.sort((a,b)=>b.span-a.span);
  for (let i=0; i<cables.length; i++) {
    const a = cables[i];
    if (a.paired) continue;
    for (let j=i+1; j<cables.length; j++) {
      const b = cables[j];
      if (b.paired || !parallel(a,b,size)) continue;
      a.paired = b.paired = true;
      a.count = b.count = Math.max(2,capacity(a.span,2.25*size));
      b.offset += .5/a.count;
      b.length = a.length;
      b.scale = a.span/b.span;
      break;
    }
  }
  return cables;
}

export function cableRide(cable, slot, elapsed) {
  const ride = slot + cable.offset + elapsed * 6 / cable.length;
  const progress = (ride % 1) * cable.scale;
  // The shorter member of a pair unloads before the longer one.
  return {lap:Math.floor(ride),point:progress<1 ? cablePoint(cable.samples, progress) : null};
}
