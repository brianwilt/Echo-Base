// Positions are in CSS pixels.
function pairDelta([a,b],[c,d]) {
  const ax = c[0]-a[0], ay = c[1]-a[1], bx = d[0]-b[0], by = d[1]-b[1];
  const dx = (ax+bx)/2, dy = (ay+by)/2;
  const ux = b[0]-a[0], uy = b[1]-a[1], vx = d[0]-c[0], vy = d[1]-c[1];
  const span = Math.max(1,Math.hypot(ux,uy)), distance = Math.hypot(vx,vy);
  const turn = Math.atan2(ux*vy-uy*vx,ux*vx+uy*vy);
  return {ax,ay,bx,by,dx,dy,ux,uy,span,distance,turn};
}

function pairMode({ax,ay,bx,by,dx,dy,ux,uy,span,distance,turn}) {
  const spread = Math.abs(distance-span);
  const twist = Math.abs(turn)*Math.min(span,distance)/2;
  const vertical = Math.abs(dy);
  const parallel = ay*by>0 && Math.min(Math.abs(ay),Math.abs(by)) >= vertical*.5;

  // A pan can start with one pointer arriving a frame before the other.
  // Require more travel from a lone finger, while still allowing anchored pinches.
  const oneStill = Math.min(Math.hypot(ax,ay),Math.hypot(bx,by)) < 3;
  if (spread >= (oneStill ? 16 : 7) && spread >= twist*1.1 &&
      spread >= Math.hypot(dx,dy)*.8) return 'zoom';
  if (parallel && vertical>=12 && vertical>Math.abs(dx)*1.25 && vertical>twist*2) {
    return 'tilt';
  }
  // A delayed second pointer during a tilt briefly looks like a rotation.
  // For small turns require both fingers to move across the original axis.
  const opposing = (ux*ay-uy*ax)*(ux*by-uy*bx)<0;
  if (twist>=9 && Math.abs(turn)>=(opposing ? Math.PI/22 : Math.PI/8) &&
      twist>Math.hypot(dx,dy)*.75) return 'turn';
  if (Math.abs(dx)>=7 && ax*bx>0 && Math.abs(dx)>=vertical*.8) return 'pan';
  return null;
}

// Each new pair gets its own lock. Accumulate movement until the first clear
// gesture, then apply only that gesture's deltas until a finger lifts.
export function pairGesture(start) {
  let last = start, mode = null;
  return current => {
    const delta = pairDelta(last,current);
    mode ??= pairMode(delta);
    if (!mode) return null;
    const [a,b] = last;
    const {dx,dy,span,distance,turn} = delta;
    last = current;
    if (mode==='tilt') return {mode,dy};
    if (mode==='turn') return {mode,turn};
    // Only a pinch can change scale. Clamp near-overlapping contacts.
    const factor = mode==='zoom' ? Math.max(8,distance)/Math.max(8,span) : 1;
    return {mode,factor,x:(a[0]+b[0])/2,y:(a[1]+b[1])/2,dx,dy};
  };
}

// Fly between points on the mountain. Interpolating screen offsets directly
// would swing the camera away from the resort when the bearing changes.
export function areaFlight(from, to, camera, pivotAt) {
  const anchor = pose => {
    const view = camera(pose);
    const point = pivotAt(view, view.width/2, view.height/2);
    const [x,y] = view.project(point);
    return {point, x:x-view.width/2, y:y-view.height/2};
  };
  const start = anchor(from), end = anchor(to);
  const view = camera(from);
  const span = Math.hypot(...end.point.map((v,i)=>v-start.point[i]));
  // Increase the visible ground span on longer flights, even from a close-up.
  const lift = .55 * span * view.scale / (from.zoom * Math.min(view.width,view.height));
  const turn = (to.yaw-from.yaw)%360;
  const bearing = turn - (Math.abs(turn)>180 ? Math.sign(turn)*360 : 0);
  return progress => {
    if (progress<=0) return from;
    if (progress>=1) return to;
    const t = progress*progress*(3-2*progress);
    const mix = (a,b) => a+(b-a)*t;
    const zoom = 1/(mix(1/from.zoom,1/to.zoom)+4*t*(1-t)*lift);
    const pose = {yaw:from.yaw+bearing*t, pitch:mix(from.pitch,to.pitch), zoom,
      x:0, y:0, labelView:t<.5 ? from.labelView : to.labelView};
    const point = start.point.map((v,i)=>mix(v,end.point[i]));
    const [x,y] = camera(pose).project(point);
    pose.x = view.width/2 + mix(start.x,end.x) - x;
    pose.y = view.height/2 + mix(start.y,end.y) - y;
    return pose;
  };
}

// Scale and screen offsets must ease together to lock the tapped point in place.
export function tapZoom(from, to) {
  return progress => {
    if (progress>=1) return to;
    const t = 1-(1-progress)**2;
    const mix = key => from[key]+(to[key]-from[key])*t;
    return {...from, zoom:mix('zoom'), x:mix('x'), y:mix('y')};
  };
}

// Fit the terrain at the current bearing and tilt. The projection is linear
// in zoom once those two angles are fixed, even with perspective enabled.
export function resortFrame(points, {width,height,project,cx,cy}) {
  let left=Infinity, top=Infinity, right=-Infinity, bottom=-Infinity;
  for (const point of points) {
    const [x,y] = project(point);
    left = Math.min(left,x);
    top = Math.min(top,y);
    right = Math.max(right,x);
    bottom = Math.max(bottom,y);
  }
  const portrait = height>width;
  const zoom = Math.min(width*.88/(right-left),height*(portrait ? .66 : .74)/(bottom-top));
  return {zoom,x:(cx-(left+right)/2)*zoom,y:(cy-(top+bottom)/2)*zoom-(portrait ? height*.028 : 0)};
}

// Ease toward the full outline only on the last stretch of a zoom out.
// Panning and zooming in keep their normal anchor under the fingers.
export function approachFrame(from, to, frame) {
  if (to.zoom>=from.zoom || to.zoom>=2*frame.zoom) return to;
  const t = (from.zoom-to.zoom)/(from.zoom-frame.zoom)*(2-to.zoom/frame.zoom);
  return {...to,x:to.x+(frame.x-to.x)*t,y:to.y+(frame.y-to.y)*t};
}
