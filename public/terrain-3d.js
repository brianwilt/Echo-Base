const vertexShader = `#version 300 es
in vec3 position;
in vec2 gradient;
uniform vec3 rightAxis, upAxis, awayAxis;
uniform vec2 scale, offset;
out vec3 ground;
out vec2 slope;
out float depth;
void main() {
  ground = position;
  slope = gradient;
  vec3 p = position - vec3(0., -100., 3290.);
  depth = dot(p,awayAxis);
  float w = 1. + depth / 5200.;
  vec2 screen = vec2(dot(p,rightAxis),dot(p,upAxis));
  gl_Position = vec4(screen*scale + offset*w, depth/15500., w);
}`;

const fragmentShader = `#version 300 es
precision highp float;
uniform sampler2D regional, local;
uniform bool imagery;
in vec3 ground;
in vec2 slope;
in float depth;
out vec4 color;
void main() {
  vec2 delta = ground.xy / vec2(90880., -110946.);
  vec2 uv = (delta + vec2(.029,.029))/vec2(.061,.05);
  vec2 edge = min(uv, 1.-uv);
  vec3 wide = texture(regional, (delta + vec2(.074,.084))/.17).rgb;
  vec3 photo = mix(wide, texture(local, uv).rgb, smoothstep(.0,.07,min(edge.x,edge.y)));
  // Estimate open ground from NAIP reflectance. Preserve detail in the canopy.
  float level = dot(photo,vec3(.48,.4,.12));
  float snow = smoothstep(.235,.45,level + .5*(photo.r-photo.g));
  snow = max(snow, smoothstep(3440.,3610.,ground.z)*.94);
  vec3 trees = mix(vec3(.022,.105,.175),vec3(.32,.53,.56),level*2.85);
  vec3 ice = mix(vec3(.65,.8,.965),vec3(.98,.985,.99),smoothstep(.21,.71,level));
  vec3 surface = imagery ? mix(trees,ice,snow) : vec3(.89,.95,1.);
  vec3 n = normalize(vec3(-slope*1.4,1.));
  float light = dot(n,normalize(vec3(-.42,-.78,.54)));
  surface *= mix(vec3(.51,.69,.94),vec3(1.12,1.07,1.03),smoothstep(-.27,.91,light));
  float haze = smoothstep(600.,7100.,depth);
  float horizon = smoothstep(5150.,6550.,max(abs(ground.x),abs(ground.y)));
  color = vec4(mix(surface,vec3(.71,.85,.96),.65*haze),1.-horizon);
}`;

function buildProgram(gl) {
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vertexShader], [gl.FRAGMENT_SHADER, fragmentShader]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  return program;
}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const rad = Math.PI / 180;
const colors = {green:'#008550', blue:'#086ab9', black:'#172737', expert:'#060e19', lift:'#dc412a'};

function heightField(buffer) {
  const n = 401;
  const axis = new Int16Array(buffer, 0, n);
  const samples = new Int16Array(buffer, n * 2);
  if (samples.length !== n*n) throw new Error('Incomplete elevation grid');
  const z = i => samples[i] / 10 + 2500;
  const vertices = new Float32Array(n*n*5);
  const triangles = new Uint32Array((n-1)*(n-1)*6);
  let t = 0;
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const i = x + n*y;
      const dx = x && x < n-1 ? (z(i+1)-z(i-1))/(axis[x+1]-axis[x-1]) : 0;
      const dy = y && y < n-1 ? (z(i+n)-z(i-n))/(axis[y+1]-axis[y-1]) : 0;
      vertices.set([axis[x],axis[y],z(i),dx,dy], i*5);
      if (x < n-1 && y < n-1) {
        triangles.set([i,i+1,i+n, i+n,i+1,i+n+1],t);
        t += 6;
      }
    }
  }
  function cell(v) {
    let a = 0, b = n-1;
    while (b-a > 1) {
      const mid = (a+b) >> 1;
      if (axis[mid] <= v) a = mid;
      else b = mid;
    }
    return [a,(v-axis[a])/(axis[b]-axis[a])];
  }
  function point([x,y]) {
    const [col,u] = cell(x), [row,v] = cell(y);
    const i = row*n+col;
    return [x,y,(1-v)*((1-u)*z(i)+u*z(i+1)) + v*((1-u)*z(i+n)+u*z(i+n+1))];
  }
  return {vertices,triangles,point};
}

function renderer(gl, {vertices,triangles}, images) {
  const program = buildProgram(gl);
  const uniform = name => gl.getUniformLocation(program, name);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);
  for (const [name, count, offset] of [['position',3,0],['gradient',2,12]]) {
    const attribute = gl.getAttribLocation(program, name);
    gl.enableVertexAttribArray(attribute);
    gl.vertexAttribPointer(attribute, count, gl.FLOAT, false, 20, offset);
  }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, triangles, gl.STATIC_DRAW);
  images.forEach((image,i) => {
    gl.activeTexture(gl.TEXTURE0+i);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,image);
    for (const param of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D,param,gl.CLAMP_TO_EDGE);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.uniform1i(uniform(i ? 'local' : 'regional'),i);
  });
  gl.enable(gl.DEPTH_TEST);
  return ({right,up,away,scale,cx,cy,width,height}) => {
    gl.viewport(0,0,gl.canvas.width,gl.canvas.height);
    gl.uniform3fv(uniform('rightAxis'),right);
    gl.uniform3fv(uniform('upAxis'),up);
    gl.uniform3fv(uniform('awayAxis'),away);
    gl.uniform2f(uniform('scale'),2*scale/width,2*scale/height);
    gl.uniform2f(uniform('offset'),2*cx/width-1,1-2*cy/height);
    gl.uniform1i(uniform('imagery'),document.querySelector('#layer-art').checked);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.drawElements(gl.TRIANGLES,triangles.length,gl.UNSIGNED_INT,0);
  };
}

// The overlay and the terrain use identical camera axes, including perspective.
function camera(width,height,{yaw,pitch,zoom,x,y}) {
  const s = Math.sin(yaw*rad), c = Math.cos(yaw*rad);
  const a = Math.sin(pitch*rad), b = Math.cos(pitch*rad);
  const right = [c,-s,0], up = [s*a,c*a,b], away = [s*b,c*b,-a];
  const portrait = height > width;
  const scale = Math.min(width/(portrait ? 1630 : 1940),height/(portrait ? 3120 : 2550))*zoom;
  const cx = width/2+x, cy = height*(portrait ? .404 : .425)+y;
  function project([east,north,z]) {
    const dot = axis => east*axis[0]+(north+100)*axis[1]+(z-3290)*axis[2];
    const k = scale/(1+dot(away)/5200);
    return [cx+k*dot(right), cy-k*dot(up)];
  }
  return {right,up,away,scale,cx,cy,width,height,project};
}

const distance = ([x,y],[u,v]) => Math.hypot(x-u,y-v);
const peaks = [['Agassiz Peak',[1661,-558]],['Humphreys Peak',[1640,1715]]];

function drawRoutes(ctx, view, routes, summits) {
  const {project,width,height} = view;
  const occupied = [], hits = [], lines = [];
  const origin = ctx.canvas.getBoundingClientRect();
  for (const control of document.querySelectorAll('.map-controls button,.layers summary,#terrain-toggle,.terrain-credit,.zoom,.mobile-nav')) {
    const rect = control.getBoundingClientRect();
    if (rect.width) occupied.push({x:rect.left-origin.left+rect.width/2,y:rect.top-origin.top+rect.height/2,
      dx:rect.width/2,dy:rect.height/2});
  }
  const phone = width < 600;
  ctx.clearRect(0,0,width,height);
  ctx.lineJoin = ctx.lineCap = 'round';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  function stroke(path,color,size,alpha=1) {
    ctx.strokeStyle = color;
    ctx.globalAlpha = alpha;
    ctx.lineWidth = size;
    ctx.stroke(path);
    ctx.globalAlpha = 1;
  }
  for (const r of routes) {
    const {group,label} = r.feature;
    const active = group.classList.contains('is-selected');
    const hidden = group.classList.contains('hidden') && !active;
    const named = !label.classList.contains('hidden') || active;
    if (hidden && !named) continue;
    const closed = group.classList.contains('is-closed') && !active;
    const path = new Path2D();
    let longest = [], length = -1;
    for (const part of r.parts) {
      const pts = part.map(project);
      let len = 0;
      path.moveTo(...pts[0]);
      for (let i=1; i<pts.length; i++) {
        path.lineTo(...pts[i]);
        len += distance(pts[i],pts[i-1]);
      }
      if (len > length) { length = len; longest = pts; }
    }
    const groomed = !!group.querySelector('.groomed:not(.hidden)');
    lines.push({...r, active, closed, hidden, named, path, groomed, length, pts:longest});
  }
  lines.sort((a,b) => a.active-b.active || b.closed-a.closed || a.lift-b.lift);
  for (const r of lines) {
    if (!r.hidden && r.groomed) stroke(r.path,r.color,11,.39);
  }
  for (const r of lines) {
    if (r.hidden) continue;
    if (r.active) stroke(r.path,'#ffd755',10);
    if (!r.closed) stroke(r.path,'#f7fcff',r.lift ? 4.4 : 5.2,.94);
    stroke(r.path,r.color,r.lift ? 2.4 : 3,r.closed ? .5 : 1);
    if (r.lift) {
      for (const p of [r.pts[0],r.pts.at(-1)]) {
        ctx.beginPath(); ctx.arc(...p,3.8,0,Math.PI*2);
        ctx.fillStyle = r.color; ctx.fill();
        ctx.strokeStyle = 'white'; ctx.lineWidth = 1.5; ctx.stroke();
      }
    }
  }
  function labelAt(text,x,y,angle,r) {
    const lift = r?.lift;
    ctx.font = 'bold '+(phone ? 13 : 12)+'px system-ui, sans-serif';
    const w = ctx.measureText(text).width + (lift ? 32 : 6);
    const h = lift ? 23 : 17;
    const a = Math.abs(Math.sin(angle)), b = Math.abs(Math.cos(angle));
    const dx = (w*b+h*a)/2, dy = (w*a+h*b)/2;
    if (x < dx || x > width-dx || y < dy || y > height-dy) return false;
    if (occupied.some(o => Math.abs(x-o.x)<dx+o.dx+3 && Math.abs(y-o.y)<dy+o.dy+2)) return false;
    occupied.push({x,y,dx,dy});
    ctx.save();
    ctx.translate(x,y);
    ctx.rotate(angle);
    if (r?.closed) ctx.globalAlpha = .52;
    if (lift) {
      ctx.fillStyle = r.active ? '#ffdb66' : '#112d45';
      ctx.beginPath(); ctx.roundRect(-w/2,-h/2,w,h,6); ctx.fill();
      ctx.fillStyle = r.active ? '#17283e' : '#fff';
      ctx.save();
      ctx.translate(-w/2+13,0);
      ctx.strokeStyle = ctx.fillStyle;
      ctx.lineWidth = 1.35;
      ctx.beginPath();
      ctx.moveTo(-6,-4); ctx.lineTo(6,-7);
      ctx.moveTo(0,-5.5); ctx.lineTo(0,5);
      ctx.roundRect(-5,-2,10,7,2); ctx.stroke();
      ctx.restore();
      ctx.translate(8,0);
    } else {
      ctx.lineWidth = 3.4;
      ctx.strokeStyle = r?.active ? '#ffdb66' : '#f3fbff';
      ctx.strokeText(text,0,0);
      ctx.fillStyle = r?.color || '#183b4e';
    }
    ctx.fillText(text,0,0);
    ctx.restore();
    if (r) hits.push({r,x,y,w,h,angle});
    return true;
  }
  for (const [name,point] of summits) {
    const [x,y] = project(point);
    if (!labelAt('▲ '+name,x,y-10,0) && y > 0 && y < height) {
      labelAt('▲ '+name,x,y+36,0);
    }
  }
  const priority = r => (r.active ? 1e5 : 0) + (r.closed ? -1e4 : 0) + (r.lift ? 2500 : 0) + r.length;
  for (const r of [...lines].sort((a,b)=>priority(b)-priority(a))) {
    if (!r.named) continue;
    const text = (r.feature.item.grade === 'expert' ? '◆◆ ' : '') + r.feature.item.name;
    if (r.pts.length === 1) { labelAt(text,...r.pts[0],0,r); continue; }
    if (!r.active && r.length < (r.lift ? 50 : 36)) continue;
    for (const fraction of [.5,.35,.65,.22,.78,.1,.9]) {
      const i = Math.round((r.pts.length-1)*fraction);
      const before = r.pts[Math.max(0,i-2)], after = r.pts[Math.min(r.pts.length-1,i+2)];
      let angle = r.lift ? 0 : Math.atan2(after[1]-before[1],after[0]-before[0]);
      if (Math.abs(angle)>Math.PI/2) angle -= Math.sign(angle)*Math.PI;
      const [x,y] = r.pts[i];
      const shifts = r.lift ? [0] : [-10,10];
      if (shifts.some(d => labelAt(text,x-d*Math.sin(angle),y+d*Math.cos(angle),angle,r))) break;
    }
  }
  return (x,y) => {
    for (const hit of hits) {
      const dx = x-hit.x, dy = y-hit.y, c = Math.cos(hit.angle), s = Math.sin(hit.angle);
      if (Math.abs(dx*c+dy*s)<hit.w/2+3 && Math.abs(dy*c-dx*s)<hit.h/2+4) return hit.r;
    }
    ctx.save();
    ctx.resetTransform();
    const ordered = lines.reverse();
    for (const size of [8,24]) {
      ctx.lineWidth = size;
      const hit = ordered.find(r => !r.hidden && ctx.isPointInStroke(r.path,x,y));
      if (hit) { ctx.restore(); return hit; }
    }
    ctx.restore();
  };
}

export async function createTerrain(canvas, overlay, version, features, select) {
  const gl = canvas.getContext('webgl2',{alpha:true, premultipliedAlpha:false, antialias:false});
  if (!gl) throw new Error('3D terrain requires WebGL');
  const ctx = overlay.getContext('2d');
  const url = file => './assets/'+file+version;
  async function load(file) {
    const response = await fetch(url(file));
    if (!response.ok) throw new Error('Missing terrain data');
    return response;
  }
  const images = ['peaks.webp','snowbowl.webp'].map(name => {
    const image = new Image();
    image.src = url(name);
    return image;
  });
  const [field,data] = await Promise.all([
    load('peaks.bin').then(r=>r.arrayBuffer()).then(heightField),
    load('routes.json').then(r=>r.json()),
    ...images.map(image=>image.decode()),
  ]);
  const routes = [];
  for (const type of ['trails','lifts']) {
    for (const feature of features[type].values()) {
      const parts = data[type][feature.item.name].map(path=>path.map(field.point));
      routes.push({feature,type,parts,lift:type==='lifts',color:colors[feature.item.grade]});
    }
  }
  const summits = peaks.map(([name,xy])=>[name,field.point(xy)]);
  let paint = renderer(gl,field,images);
  const initial = () => ({yaw:canvas.clientHeight > canvas.clientWidth ? 95 : 76,pitch:22,zoom:1,x:0,y:0});
  let state, previous, frame, hitTest;
  const view = () => camera(canvas.clientWidth,canvas.clientHeight,state);
  function draw() {
    frame = 0;
    if (!canvas.clientWidth || !canvas.clientHeight || gl.isContextLost()) return;
    state ??= initial();
    const v = view();
    const density = Math.min(devicePixelRatio,2);
    for (const c of [canvas,overlay]) {
      const w = Math.round(v.width*density), h = Math.round(v.height*density);
      if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    }
    paint(v);
    ctx.setTransform(density,0,0,density,0,0);
    hitTest = drawRoutes(ctx,v,routes,summits);
  }
  function render() {
    if (!frame) frame = requestAnimationFrame(draw);
  }
  function reset() { state = initial(); render(); }
  function zoom(factor,x=canvas.clientWidth/2,y=canvas.clientHeight/2,dx=0,dy=0) {
    state ??= initial();
    const v = view();
    const next = clamp(state.zoom*factor,.8,9);
    const ratio = next/state.zoom;
    state.zoom = next;
    state.x = clamp(state.x+(x-v.cx)*(1-ratio)+dx,-v.width*next,v.width*next);
    state.y = clamp(state.y+(y-v.cy)*(1-ratio)+dy,-v.height*next,v.height*next);
    render();
  }
  function orbit(dx,dy) {
    // Keep the camera on the ski side of the range with a gentle orbit.
    state.yaw = clamp(state.yaw-dx*.105, 34, 149);
    state.pitch = clamp(state.pitch+dy*.07,12,66);
    render();
  }
  function focus(type,name) {
    const route = routes.find(r=>r.type===type && r.feature.item.name===name);
    if (!route) return;
    state ??= initial();
    previous ??= {...state};
    Object.assign(state,{x:0,y:0,zoom:1});
    const v = view();
    const pts = route.parts.flat().map(v.project);
    const xs = pts.map(p=>p[0]), ys = pts.map(p=>p[1]);
    const left = Math.min(...xs), right = Math.max(...xs), top = Math.min(...ys), bottom = Math.max(...ys);
    state.zoom = clamp(Math.min(v.width*.66/(right-left),v.height*.55/(bottom-top)),1,5);
    state.x = state.zoom*(v.cx-(left+right)/2);
    state.y = state.zoom*(v.cy-(top+bottom)/2);
    render();
  }
  function restore() { if (previous) state = previous; previous = null; render(); }
  const pointers = new Map();
  let start;
  function local(e) {
    const rect = canvas.getBoundingClientRect();
    return [e.clientX-rect.left,e.clientY-rect.top];
  }
  canvas.addEventListener('pointerdown',e=>{
    start = pointers.size ? null : local(e);
    pointers.set(e.pointerId,local(e));
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove',e=>{
    const a = pointers.get(e.pointerId);
    if (!a || !state) return;
    const b = local(e);
    if (start && distance(start,b)<5) return;
    start = null;
    pointers.set(e.pointerId,b);
    const dx = b[0]-a[0], dy = b[1]-a[1];
    if (pointers.size===2) {
      const other = [...pointers.values()].find(p=>p!==b);
      zoom(distance(other,b)/Math.max(1,distance(other,a)),(other[0]+a[0])/2,(other[1]+a[1])/2,dx/2,dy/2);
    } else if (e.shiftKey || e.buttons===2) zoom(1,...a,dx,dy);
    else if (pointers.size===1) orbit(dx,dy);
  });
  for (const event of ['pointerup','pointercancel','lostpointercapture']) {
    canvas.addEventListener(event,e=>{
      if (!pointers.delete(e.pointerId)) return;
      if (event==='pointerup' && start && hitTest) {
        const route = hitTest(...start);
        select(route?.feature.item,route?.type);
      }
      start = null;
    });
  }
  canvas.addEventListener('contextmenu',e=>e.preventDefault());
  canvas.addEventListener('wheel',e=>{
    e.preventDefault();
    zoom(Math.exp(-e.deltaY*.0015),...local(e));
  },{passive:false});
  canvas.addEventListener('keydown',e=>{
    const actions = {
      ArrowUp:()=>orbit(0,40),ArrowDown:()=>orbit(0,-40),
      ArrowLeft:()=>orbit(40,0),ArrowRight:()=>orbit(-40,0),
      '+':()=>zoom(1.42),'-':()=>zoom(1/1.42),'0':reset,
    };
    if (Object.hasOwn(actions,e.key)) { e.preventDefault(); actions[e.key](); }
  });
  canvas.addEventListener('webglcontextlost',e=>e.preventDefault());
  canvas.addEventListener('webglcontextrestored',()=>{ paint = renderer(gl,field,images); render(); });
  new ResizeObserver(render).observe(canvas);
  return {render,zoom,reset,focus,restore,estimated:new Set(data.estimated)};
}
