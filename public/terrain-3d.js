import {drawCarrier} from './lift-capacity.js?v=163';
import {mapFile, mapImage} from './map-cache.js?v=163';
import {orientationLayer, strokeBoundary} from './orientation.js?v=163';
import {areaFlight, pairGesture, tapZoom, resortFrame, approachFrame} from './map-gesture.js?v=163';
import {largeMap, international, metresPerDegree, presets, startArea, patrol, meadow, landmarks, vail, deerValley, resort} from './resort.js?v=163';
const originY = largeMap ? 0 : -100, originZ = largeMap ? 2500 : 3290;
const depthRange = largeMap ? 26000 : 5200;


import {batchSize,scenery} from './scenery.js?v=163';

const projection = `
uniform vec3 rightAxis, upAxis, awayAxis;
uniform vec2 scale, offset;
out float depth;
void project(vec3 position) {
  vec3 p = position - vec3(0., ${originY}., ${originZ}.);
  depth = dot(p,awayAxis);
  float w = 1. + depth / ${depthRange}.;
  vec2 screen = vec2(dot(p,rightAxis),dot(p,upAxis));
  gl_Position = vec4(screen*scale + offset*w, depth/${largeMap ? 65000 : 15500}., w);
}`;

const vertexShader = `#version 300 es
${projection}
in vec3 position;
in vec2 gradient;
out vec3 ground;
out vec2 slope;
void main() {
  ground = position;
  slope = gradient;
  project(position);
}`;

const sceneryVertex = `#version 300 es
${projection}
layout(location=0) in vec3 position;
layout(location=1) in vec4 tint;
uniform vec4 roots[${batchSize}];
uniform bool night;
out vec3 paint;
void main() {
  bool pine = tint.a>1.;
  vec4 root = pine ? roots[int(tint.a)-2] : vec4(0.,0.,0.,1.);
  project(root.xyz + position*root.w);
  paint = tint.rgb;
  if (pine) {
    paint *= .77 + .025*root.w;
    if (!night) paint = mix(paint,vec3(.78,.87,.92),.18);
  }
  if (night) {
    paint = paint*vec3(.43,.55,.76)+vec3(.02,.035,.095);
    if (!pine && tint.a>0.) paint = mix(vec3(.91,.36,.08),vec3(1.,.86,.49),tint.a);
    else if (!pine && tint.r > tint.b) paint += vec3(.15,.045,.005);
  }
  float haze = smoothstep(600.,4500.,depth/${largeMap ? 3 : 1}.);
  paint = mix(paint,night ? vec3(.23,.33,.56) : vec3(.71,.85,.96),.67*haze);
}`;

const sceneryFragment = `#version 300 es
precision highp float;
in vec3 paint;
out vec4 color;
void main() { color = vec4(paint,1.); }`;

const fragmentShader = `#version 300 es
precision highp float;
uniform sampler2D regional, local;
uniform bool imagery, night;
uniform vec3 lodge[3];
in vec3 ground;
in vec2 slope;
in float depth;
out vec4 color;
void main() {
  vec2 delta = ground.xy / vec2(${metresPerDegree[0]}., -${metresPerDegree[1]}.);
  vec2 uv = ${largeMap ? '(delta + vec2(.08))/.16' : '(delta + vec2(.029,.029))/vec2(.061,.05)'};
  vec2 edge = min(uv, 1.-uv);
  // Quiet fine canopy texture at overview scale. The original resolution
  // returns as the camera approaches the snow, without a separate blur pass.
  float bias = night ? 0. : .95;
  vec3 wide = texture(regional, ${largeMap ? '(delta + vec2(.21))/.42' : '(delta + vec2(.074,.084))/.17'},bias).rgb;
  vec3 photo = mix(wide, texture(local, uv, bias).rgb, smoothstep(.0,.07,min(edge.x,edge.y)));
  // Estimate open ground from NAIP reflectance. Preserve detail in the canopy.
  float level = dot(photo,vec3(.48,.4,.12));
  // The Little Cottonwood Canyon flight captured snow cover even in the lower forest.
  ${resort === "snowbird" || resort === "alta" ? "level = smoothstep(.22,.98,level)*.64;" : ""}
  float snow = smoothstep(.235,.45,level + .5*(photo.r-photo.g));
  snow = max(snow, smoothstep(3440.,3610.,ground.z)*.94);
  vec3 trees = mix(vec3(.022,.105,.175),vec3(.32,.53,.56),level*2.85);
  // Lift the dark blue-green forest shadows before blending in snow.
  if (!night) trees = mix(trees,vec3(.78,.87,.92),.145);
  vec3 ice = mix(vec3(.65,.8,.965),vec3(.98,.985,.99),smoothstep(.21,.71,level));
  vec3 surface = imagery ? mix(trees,ice,snow) : vec3(.89,.95,1.);
  vec3 n = normalize(vec3(-slope*1.4,1.));
  float light = dot(n,normalize(vec3(-.42,-.78,.54)));
  surface *= mix(vec3(.51,.69,.94),vec3(1.12,1.07,1.03),smoothstep(-.27,.91,light));
  ${resort === 'zermatt' ? `
  // Light the Horn's east face, with exposed stone on the steeper walls.
  float alpine = smoothstep(2830.,3500.,ground.z)*(1.-smoothstep(1350.,2700.,distance(ground.xy,vec2(-1890.,46.))));
  if (alpine > 0.) {
    vec3 normal = normalize(vec3(-slope,1.));
    float relief = texture(local, uv*vec2(2.2,1.4)+vec2(.0,ground.z*.00027)).r;
    float detail = (level-.73)*1.4 + (relief-.74)*.55;
    float sun = smoothstep(-.15,.89,dot(normal,normalize(vec3(.98,-.16,.48)))+.54*detail);
    float rock = smoothstep(.77,1.7,length(slope)-detail*1.7);
    vec3 shade = mix(vec3(.51,.67,.88),vec3(.15,.20,.31),rock);
    vec3 lightFace = mix(vec3(1.07,1.04,.99),vec3(.73,.61,.51),rock);
    surface = mix(surface,mix(shade,lightFace,sun)+.23*detail,alpine);
  }
  ` : ''}
  float haze = smoothstep(600.,7100.,depth/${largeMap ? 3 : 1}.);
  float horizon = smoothstep(5150.,6550.,max(abs(ground.x),abs(ground.y))/${resort==='courchevel' ? '2.65' : largeMap ? '2.3' : '1.'});
  if (night) {
    surface = surface * vec3(.46,.56,.72) + vec3(.01,.02,.07);
    surface = mix(surface,vec3(.26,.34,.54),.7*haze);
    if (imagery${largeMap ? '' : ' && ground.x < -760. && abs(ground.y)<300.'}) {
      for (int i=0;i<3;i++) {
        vec2 d = (ground.xy-lodge[i].xy)/vec2(43.,52.);
        float lightPool = exp2(-dot(d,d)*1.55);
        surface = mix(surface,vec3(1.,.69,.34),lightPool*.72);
      }
    }
  } else {
    // Lower the contrast of the backdrop under the white trail casings.
    if (imagery) surface = mix(surface,vec3(.65,.735,.80),${resort === "zermatt" ? ".21*(1.-alpine)" : ".21"});
    surface = mix(surface,vec3(.71,.85,.96),.65*haze);
  }
  // The night sky contains the moon and stars. Keep haze in the surface
  // color so no sky can show through the distant mountains.
  color = vec4(surface,night ? 1. : 1.-horizon);
}`;

function buildProgram(gl,vertexShader,fragmentShader) {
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
const nightGrooming = {green:'#53f7a0', blue:'#61dfff', red:'#ff83b8', black:'#e0e4fc', expert:'#e0e4fc'};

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

// Sample the underlying terrain in metres, before the camera exaggerates relief.
// Round to tens of feet to reflect the resolution of the local grid.
const terrainFeet = metres => Math.round(metres / 3.048) * 10;
const feetText = feet => feet.toLocaleString('en-US');
function elevationRange(parts) {
  let low = Infinity, high = -Infinity;
  for (const part of parts) {
    for (const point of part) {
      low = Math.min(low, point[2]);
      high = Math.max(high, point[2]);
    }
  }
  if (!Number.isFinite(low)) return;
  const min = terrainFeet(low), max = terrainFeet(high);
  return (min === max ? feetText(min) : feetText(min)+'–'+feetText(max))+' ft';
}

function renderer(gl, field, images, forest, lodges) {
  const {vertices,triangles} = field;
  const objects = buildProgram(gl,sceneryVertex,sceneryFragment);
  const drawScenery = scenery(gl,objects,field,forest,lodges);
  const program = buildProgram(gl,vertexShader,fragmentShader);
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
  gl.uniform3fv(uniform('lodge[0]'),lodges.flat());
  function cameraUniforms(shader) {
    const loc = name=>gl.getUniformLocation(shader,name);
    const rightAxis = loc('rightAxis'), upAxis = loc('upAxis'), awayAxis = loc('awayAxis');
    const scaling = loc('scale'), offset = loc('offset'), moonlight = loc('night');
    return ({right,up,away,scale,cx,cy,width,height},night)=>{
      gl.useProgram(shader);
      gl.uniform3fv(rightAxis,right);
      gl.uniform3fv(upAxis,up);
      gl.uniform3fv(awayAxis,away);
      gl.uniform2f(scaling,2*scale/width,2*scale/height);
      gl.uniform2f(offset,2*cx/width-1,1-2*cy/height);
      gl.uniform1i(moonlight,night);
    };
  }
  const terrainCamera = cameraUniforms(program), objectCamera = cameraUniforms(objects);
  const artwork = uniform('imagery');
  return (view,night)=>{
    const visible = document.querySelector('#layer-art').checked;
    gl.viewport(0,0,gl.canvas.width,gl.canvas.height);
    terrainCamera(view,night);
    gl.uniform1i(artwork,visible);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.drawElements(gl.TRIANGLES,triangles.length,gl.UNSIGNED_INT,0);
    if (visible) {
      objectCamera(view,night);
      drawScenery(view);
    }
  };
}

// The overlay and the terrain use identical camera axes, including perspective.
function camera(width,height,{yaw,pitch,zoom,x,y}) {
  const s = Math.sin(yaw*rad), c = Math.cos(yaw*rad);
  const a = Math.sin(pitch*rad), b = Math.cos(pitch*rad);
  const right = [c,-s,0], up = [s*a,c*a,b], away = [s*b,c*b,-a];
  const portrait = height > width;
  const scale = largeMap ? (portrait ? Math.min(width/7870,height/13900) : Math.min(width/13750,height/8200))*zoom
    : Math.min(width/(portrait ? 1630 : 1940),height/(portrait ? 3120 : 2550))*zoom;
  const cx = width/2+x, cy = height*(largeMap ? .50 : portrait ? .404 : .425)+y;
  function perspective([east,north,z]) {
    const depth = east*away[0]+(north-originY)*away[1]+(z-originZ)*away[2];
    return scale/(1+depth/depthRange);
  }
  function project(point) {
    const [east,north,z] = point;
    const dot = axis => east*axis[0]+(north-originY)*axis[1]+(z-originZ)*axis[2];
    const k = perspective(point);
    return [cx+k*dot(right), cy-k*dot(up)];
  }
  return {right,up,away,scale,cx,cy,width,height,project,perspective};
}

const distance = ([x,y],[u,v]) => Math.hypot(x-u,y-v);

// Geographic points stay fixed for the lifetime of each actor. Reproject them
// when the camera moves, leaving animation ticks independent of WebGL draws.
function terrainCrowd(routes, field, createSprites) {
  const layer = document.querySelector('#terrain-sprites');
  const carpets = new Set(['Little Spruce', 'Big Spruce', 'Sunshine']);
  const tracks = [];
  const metres = 2.6;
  function track(route, path, lane) {
    const {feature,type,lift} = route;
    const {name} = feature.item;
    const points = [];
    let length = 0;
    for (let i=1; i<path.length; i++) {
      const a = path[i-1], b = path[i], span = distance(a,b);
      const count = Math.ceil(span/(largeMap ? 24 : 10));
      length += span;
      for (let j=0; j<count; j++) points.push(field.point([
        a[0]+(b[0]-a[0])*j/count, a[1]+(b[1]-a[1])*j/count,
      ]));
    }
    if (!points.length) return;
    points.push(field.point(path.at(-1)));
    tracks.push({feature,type,points,length:length/metres,phase:Math.random(),
      track:lane,carpet:lift && (carpets.has(name) || ['conveyor','t-bar','poma','rope tow','tow'].includes(feature.item.liftType)),catwalk:!lift && (name.includes('Catwalk') || name==='Ridgeway' || (largeMap && /Access|Cutoff|Traverse|Road/.test(name))),
      samples:points.map(()=>({x:0,y:0}))});
  }
  for (const route of routes) {
    const path = route.primary;
    if (route.feature.item.zone && route.lift) continue;
    if (route.feature.item.zone && path.length===1) {
      // These areas have a center but no surveyed route. Give the skiers
      // a short downhill animation without drawing a fictitious trail.
      const [x,y] = path[0];
      const dx = field.point([x+35,y])[2]-field.point([x-35,y])[2];
      const dy = field.point([x,y+35])[2]-field.point([x,y-35])[2];
      const length = Math.hypot(dx,dy) || 1;
      track(route,[58,0,-58].map(t=>[x+t*dx/length,y+t*dy/length]));
    } else track(route,path);
    if (route.feature.item.name===meadow) {
      for (const [i,offset] of [30,57,83,-28].entries()) {
        track(route,path.map(([x,y],j)=>[x,y+offset*Math.sin(Math.PI*j/path.length)]),i);
      }
    }
  }
  const lodges = largeMap ? {
    'Agassiz Lodge': [3460,-315,710,565],
    'Hart Prairie Lodge': [-650,3535,737,635],
    'Fremont Bar/Restaurant': [-2410,2630,847,615,1.48],
  } : {
    'Agassiz Lodge': [-848,6,710,565],
    'Hart Prairie Lodge': [-1246,22,737,635],
    'Fremont Bar/Restaurant': [-1329,-152,847,615,1.48],
  };
  if (presets) {
    for (const [i,anchor] of Object.values(lodges).entries()) anchor.splice(0,2,...landmarks[i].ground);
  }
  const clearings = (patrol ? landmarks.slice(0,4).map(p=>p.ground) : vail ? [[-2785,1720],[-1600,1330],[-3200,4050],[-2000,2700]]
    : deerValley ? [[340,2110],[-1610,510],[2870,1330],[-430,530]]
    : largeMap ? [[-2630,2700],[3110,-623],[1750,-1600],[-1580,2180]]
    : [[-750,216],[-1320,240],[652,-86],[-1012,-211]]).map(field.point);
  let project;
  const positions = {
    routes:tracks, meadow, patio:vail ? [-1500,1500] : presets ? landmarks[2].ground : largeMap ? [-2390,2705] : [-1206,-22],
    patrolRuns:patrol ?? (vail ? ['Gopher Hill','Swingsville','Born Free - Lower','Game Trail','Avanti - Upper'] :
      deerValley ? ['Success','Wide West','Birdseye','Green Monster (Lower)','Ontario (Lower)'] :
      largeMap ? ['Bonanza','Mellow Moose','Homerun (Lower)','Chicane','Georgeanna','Silver Skis','Pine Draw'] :
        ['Hart Prairie','Agassiz','Logjam','Lodge Run','Wild Turkey','Rattlesnake','Lower Northstar']),
    position:xy=>project(field.point(xy)),
    projectTrack({points,samples}) {
      for (let i=0;i<points.length;i++) {
        const p = samples[i];
        [p.x,p.y] = project(points[i]);
      }
    },
    guest(name,x,y) {
      const [east,north,u,v,spacing=2] = lodges[name];
      const [px,py] = project(field.point([east-(y-v)*spacing,north-(x-u)*spacing]));
      return {x:px,y:py};
    },
    clearings:()=>clearings.map(project),
    clearing:i=>project(clearings[i]),
  };
  const scene = createSprites(layer,positions);
  let running = false;
  function stop() {
    if (running) scene.stop();
    running = false;
  }
  function update(view) {
    const pixels = view.scale*metres;
    project = point => {
      const [x,y] = view.project(point);
      return [x/pixels,y/pixels];
    };
    const width = view.width/pixels, height = view.height/pixels;
    layer.setAttribute('viewBox', '0 0 '+width+' '+height);
    scene.show({x:0,y:0,width,height},pixels,1);
    running = true;
  }
  return {update,stop,familyAnchor:scene.familyAnchor};
}

// Sample the long edges as well as the vertices so the boundary hugs the ridges.
function drape(points,field) {
  const result = [];
  for (let i=0;i<points.length;i++) {
    const a = points[i], b = points[(i+1)%points.length];
    const n = Math.ceil(distance(a,b)/18);
    for (let j=0;j<n;j++) result.push(field.point([a[0]+(b[0]-a[0])*j/n,a[1]+(b[1]-a[1])*j/n]));
  }
  return result;
}

function polygon(points,project) {
  const path = new Path2D();
  points.forEach((point,i)=>{
    const [x,y] = project(point);
    if (i) path.lineTo(x,y);
    else path.moveTo(x,y);
  });
  path.closePath();
  return path;
}

// Solve for the entire mountain at a few zoom levels, always in the home
// orientation. No screen-edge tests or placement searches during gestures.
function labelPlanner(ctx,orientation) {
  let key, plan;
  const fractions = [.5,.35,.65,.22,.78,.1,.9];
  function hotelOffsets(dx) {
    // Cascade Village sits on the right edge of Vail's Front Side.
    if (vail) return [[14-dx,-45], [14-dx,-125], [14-dx,60]];
    // These properties are almost in line from Peak 8. Fan their leaders apart.
    if (resort==='breckenridge') return [[-dx-6,48],[dx+6,48],[0,92]];
    return [[0,-47],[-dx-14,0],[dx+14,0],[0,47],[-dx+12,-56],[dx-12,-56],[0,-87],[0,87]];
  }
  function lodgeOffsets(side,dx) {
    // Keep the two base lodges clear of the lift bases and park badges.
    const below = [[28,36],[36,43],[0,44],[12,56]];
    const beside = [0,18,-18,32,-32].map(d=>[(side || -1)*(dx+(largeMap ? 24 : 12)),d]);
    return side ? [...beside,...below] : [...below,...beside];
  }
  const carrierExtra = r => !r.held && r.feature.carrier ? r.feature.carrier.width-12 : 0;
  function layout(home, entries, font) {
    const nextKey = [home.width,home.height,home.right[0],...entries.map(r=>r.id+(r.feature?.carrier?.width || '')+(r.pairSide ? r.pairSide.x+','+r.pairSide.y : '')+(r.kind && r.active ? '*' : r.paired ? '+' : '')+(r.held ? 'h' : r.closed ? 'c' : r.groomed ? 'g' : 'o'))].join('/');
    if (nextKey===key) return plan;
    key = nextKey;
    plan = new Map();
    ctx.font = font;
    const rows = entries.map(r=>{
      const pts = r.primary.map(home.project);
      const length = pts.slice(1).reduce((d,p,i)=>d+distance(p,pts[i]),0);
      const priority = r.paired ? 19000 : (r.closed ? -10000 : 0) + length + (
        r.kind && r.active ? 20000 :
        r.kind==='hotel' ? 5100 : r.kind==='peak' ? 5000 : r.kind==='town' ? 4900 :
        r.park ? 3500 : r.kind ? 3200 : r.lift ? 2500 : r.groomed ? 1200 : r.feature.zoneHit ? 1800 : 0
      );
      const rows = r.text.split('\n');
      if (r.elevation) rows.push(r.elevation);
      const w = Math.max(...rows.map(line=>ctx.measureText(line).width))+
        (r.kind==='hotel' ? 35 : r.lift ? 32 + carrierExtra(r) : r.park ? 12 : r.groomed ? 23 : 6);
      return {...r,pts,length,priority,w,h:r.kind==='hotel' ? 37 : r.lift ? 23 : 17+14*(rows.length-1)};
    }).sort((a,b)=>b.priority-a.priority);
    for (const level of [1,1.5,2.2,3.2,4.6,6.5,8.5,...(largeMap ? [12,17,24,34] : [])]) {
      const occupied = rows.filter(r=>r.lift).map(r=>({
        x:r.pts[0][0]*level,y:r.pts[0][1]*level,dx:r.held ? 11 : 8,dy:r.held ? 11 : 8,
      }));
      function reserve(slot) {
        occupied.push({...slot,x:slot.px*level+slot.ox,y:slot.py*level+slot.oy});
      }
      for (const slot of plan.values()) reserve(slot);
      for (const r of rows) {
        // Short carpets can remain below the length threshold even at maximum zoom.
        if (plan.has(r.id) || (level<4.6 && r.pts.length>1 && r.length*level<(r.lift?50:36))) continue;
        const {pts,w,h} = r;
        search: for (const fraction of pts.length===1 ? [0] : fractions) {
          const index = Math.round((pts.length-1)*fraction);
          const [px,py] = pts[index];
          const before = pts[Math.max(0,index-2)], after = pts[Math.min(pts.length-1,index+2)];
          let angle = r.lift ? 0 : Math.atan2(after[1]-before[1],after[0]-before[0]);
          if (Math.abs(angle)>Math.PI/2) angle -= Math.sign(angle)*Math.PI;
          angle = clamp(angle,-1.22,1.22);
          const a = Math.sin(angle), b = Math.cos(angle);
          const dx = (w*Math.abs(b)+h*Math.abs(a))/2, dy = (w*Math.abs(a)+h*Math.abs(b))/2;
          let shifts = pts.length===1 ? [0] : [-10,10];
          if (r.feature?.zoneHit && pts.length===1) shifts = [0,14,-14];
          // Piste sectors often share their anchor with the bottom of a lift.
          if (international && r.kind==='area') shifts = [0,32,-32,48,-48];
          if (r.kind==='peak') shifts = py<60 ? [47,16,-19] : [-19,20,-52];
          if (resort==='zermatt' && r.id==='Matterhorn') shifts = [-39,-52,-25];
          if (r.park) shifts = [0,12,-12,20,-20];
          if (r.lift) shifts = level>=4.6 ? [0,-17,17,-29,29] : [0];
          // Frame paired labels on opposite sides of the two terminals.
          // Keep those offsets stable throughout the flight and subsequent pans.
          const offsets = r.pairSide ? [[r.pairSide.x*Math.max(0,dx+6-home.width*.26),r.pairSide.y*(r.lift ? 37 : 47)]]
            : r.kind==='hotel' ? hotelOffsets(dx)
            : r.kind==='lodge' || r.kind==='town' ? lodgeOffsets(r.side,dx) : shifts.map(d=>[-d*a,d*b]);
          const clear = ([ox,oy]) => !occupied.some(o=>
            Math.abs(px*level+ox-o.x)<dx+o.dx+3 && Math.abs(py*level+oy-o.y)<dy+o.dy+2);
          // Keep the hotel visible even on phones where the lift markers
          // leave no free slot at the planner's lowest zoom.
          const village = international && (r.kind==='area' || r.kind==='town');
          const offset = offsets.find(clear) ?? (village ? [0,32] :
            r.kind && r.active || vail && r.kind==='hotel' || r.paired ? offsets[0] : null);
          if (offset) {
            const [ox,oy] = offset;
            const slot = {index,w,h,px,py,angle,dx,dy,ox,oy,level};
            plan.set(r.id,slot);
            reserve(slot);
            break search;
          }
        }
      }
    }
    return plan;
  }
  return (entries,home,view,zoom)=>{
    const font = 'bold '+(view.width<600 ? 13 : 12)+'px system-ui, sans-serif';
    const slots = layout(home,entries,font);
    const hits = [], placed = [];
    ctx.clearRect(0,0,view.width,view.height);
    ctx.font = font;
    ctx.lineJoin = ctx.lineCap = 'round';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const byId = new Map(entries.map(r=>[r.id,r]));
    for (const [id,slot] of slots) {
      const r = byId.get(id);
      const {index,w,h,angle,dx,dy,ox,oy,level} = slot;
      const [px,py] = view.project(r.primary[index]);
      // Let the lodge leader start at the edge of the building as its
      // footprint grows. The label stays on the same side during a turn.
      let ax = 0, ay = 0;
      if (r.kind==='lodge' && document.querySelector('#layer-art').checked) {
        const metres = view.perspective(r.primary[0]);
        if (Math.abs(ox)>Math.abs(oy)) ax = Math.sign(ox)*metres*29;
        else ay = metres*27;
      }
      const x = px+ax+ox, y = py+ay+oy;
      // Fade in additional names progressively. A partial label stays attached
      // to the same point even as it passes under controls or off the screen.
      let opacity = r.active || level===1 ? 1 : clamp((zoom/level-.83)/.17,0,1);
      // At valley-wide scales lead with the villages and peaks. Bring the
      // short lift and trail names back gradually as their lines spread out.
      if (international && !r.kind && !r.active && zoom<1) {
        opacity *= clamp((zoom-.65)/.35,0,1);
      }
      if (!r.active) {
        for (const o of placed) {
          const gap = Math.max(Math.abs(x-o.x)-dx-o.dx,Math.abs(y-o.y)-dy-o.dy);
          if (gap<0) opacity = Math.min(opacity,1-o.opacity*clamp(-gap/12,0,1));
        }
      }
      if (!opacity) continue;
      placed.push({x,y,dx,dy,opacity});
      if (x+dx<0 || y+dy<0 || x-dx>view.width || y-dy>view.height) continue;
      ctx.save();
      ctx.translate(x,y);
      ctx.rotate(angle);
      ctx.globalAlpha = opacity*(r.closed && !r.park ? .52 : 1);
      if (r.park) {
        ctx.fillStyle = r.closed ? '#536671' : '#98520b';
        ctx.strokeStyle = '#ffedd7';
        ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.roundRect(-w/2,-h/2,w,h,7); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 11px system-ui,sans-serif';
      } else if (r.kind==='hotel') {
        const purple = '#572d85';
        ctx.strokeStyle = '#fff';
        ctx.fillStyle = purple;
        ctx.beginPath(); ctx.moveTo(-ox,-oy); ctx.lineTo(0,0);
        ctx.lineWidth = 5; ctx.stroke();
        ctx.strokeStyle = purple; ctx.lineWidth = 2.5; ctx.stroke();
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(-ox,-oy,5,0,2*Math.PI); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.roundRect(-dx,-dy,w,h,9); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#fff';
        const bed = -dx+8;
        ctx.beginPath(); ctx.moveTo(bed,-5); ctx.lineTo(bed,5);
        ctx.moveTo(bed,2); ctx.lineTo(bed+14,2); ctx.lineTo(bed+14,5); ctx.stroke();
        ctx.beginPath(); ctx.arc(bed+3.7,-1.5,1.9,0,2*Math.PI); ctx.fill();
        ctx.beginPath(); ctx.roundRect(bed+7,-4,8,5,1.5); ctx.fill();
        ctx.translate(9,0);
      } else if (r.lift) {
        ctx.fillStyle = r.active ? '#ffdb66' : r.held ? '#5b6875' : '#112d45';
        ctx.beginPath(); ctx.roundRect(-w/2,-h/2,w,h,6); ctx.fill();
        ctx.fillStyle = r.active ? '#17283e' : '#fff';
        ctx.save();
        const extra = carrierExtra(r);
        ctx.translate(-w/2+13+extra/2,0);
        ctx.strokeStyle = r.active || r.held ? ctx.fillStyle : '#ffa441';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        if (r.held) {
          ctx.roundRect(-4.5,-5,3,10,1); ctx.roundRect(1.5,-5,3,10,1); ctx.fill();
        } else if (r.feature.carrier) {
          drawCarrier(ctx,r.feature.carrier,r.active);
        } else {
          ctx.moveTo(-6,-4); ctx.lineTo(6,-7);
          ctx.moveTo(0,-5.5); ctx.lineTo(0,5);
          ctx.roundRect(-5,-2,10,7,2); ctx.stroke();
        }
        ctx.restore();
        ctx.translate(8+extra/2,0);
      } else if (r.groomed) {
        // Match the Groomers icon, with a snow-white edge over busy terrain.
        const left = -w/2+3;
        ctx.beginPath();
        for (let i=0;i<3;i++) {
          ctx.moveTo(left+3.6*i,3.5);
          ctx.lineTo(left+3.6*i+5,-3.5);
        }
        ctx.strokeStyle = r.active ? '#ffdb66' : '#f3fbff';
        ctx.lineWidth = 4.6;
        ctx.stroke();
        ctx.strokeStyle = r.color;
        ctx.lineWidth = 1.8;
        ctx.stroke();
        ctx.translate(8.5,0);
      } else if (r.kind==='lodge' || r.kind==='town') {
        // A short leader points to the building without obscuring its entrance.
        ctx.beginPath();
        ctx.moveTo(-ox,-oy);
        ctx.lineTo(clamp(-ox,-dx,dx),clamp(-oy,-dy,dy));
        ctx.strokeStyle = '#f3fbff'; ctx.lineWidth = 4; ctx.stroke();
        ctx.strokeStyle = '#183b4e'; ctx.lineWidth = 1.5; ctx.stroke();
        ctx.beginPath(); ctx.arc(-ox,-oy,3.5,0,Math.PI*2);
        ctx.fillStyle = '#183b4e'; ctx.fill();
        ctx.strokeStyle = '#f3fbff'; ctx.lineWidth = 1.5; ctx.stroke();
      }
      const rows = r.text.split('\n');
      if (r.elevation) rows.push(r.elevation);
      rows.forEach((line,i)=>{
        const y = (i-(rows.length-1)/2)*14;
        if (r.elevation && i===rows.length-1) ctx.font = '600 11px system-ui, sans-serif';
        if (!r.lift && !r.park && r.kind!=='hotel') {
          ctx.lineWidth = 3.4;
          ctx.strokeStyle = r.active ? '#ffdb66' : '#f3fbff';
          ctx.strokeText(line,0,y);
          ctx.fillStyle = r.color || '#183b4e';
        }
        ctx.fillText(line,0,y);
      });
      ctx.restore();
      if ((!r.kind || r.kind==='hotel') && opacity>.5) hits.push({r,x,y,w,h,angle});
      if (r.kind==='hotel' && opacity>.5) hits.push({r,x:px,y:py,w:14,h:14,angle:0});
    }
    orientation?.labels(ctx,view,placed,hits);
    return hits;
  };
}

// Adjacent loading areas can project to the same pixel. Move the two
// markers apart equally until their white rims clear, then reconnect them
// to their actual terminals. As the camera zooms in, the offset falls to zero.
function spaceLiftBases(lines, project, stroke, scale) {
  const bases = [];
  for (const line of lines) {
    if (!line.lift || line.hidden) continue;
    const [x,y] = project(line.primary[0]);
    line.base = [x,y];
    bases.push(line);
  }
  for (let pass=0;pass<4;pass++) {
    let moved = false;
    for (let i=1;i<bases.length;i++) {
      const a = bases[i].base;
      for (let j=0;j<i;j++) {
        const b = bases[j].base;
        const gap = 14*scale + (bases[i].held ? 4 : 0) + (bases[j].held ? 4 : 0);
        if (Math.abs(a[0]-b[0])>=gap || Math.abs(a[1]-b[1])>=gap) continue;
        const d = distance(a,b);
        if (d>=gap-.05) continue;
        const shift = (gap-d)/2;
        const dx = d ? (a[0]-b[0])*shift/d : shift;
        const dy = d ? (a[1]-b[1])*shift/d : 0;
        a[0]+=dx; a[1]+=dy;
        b[0]-=dx; b[1]-=dy;
        moved = true;
      }
    }
    if (!moved) break;
  }
  for (const r of bases) {
    const terminal = project(r.primary[0]);
    if (distance(terminal,r.base)<4) continue;
    const leader = new Path2D();
    leader.moveTo(...terminal);
    leader.lineTo(...r.base);
    stroke(leader,r.held ? '#677684' : r.color,3,r.closed ? .5 : 1);
  }
}

function drawRoutes(ctx, view, routes, places, parks, outlines, drawLabels, home, zoom, night, orientation, unnamed, circuit) {
  const {project,width,height} = view;
  // A resort-wide view can contain several hundred paths. Keep fine runs distinct.
  const lineScale = largeMap ? clamp(view.scale*4,.57,1) : 1;
  const lines = [], parkAreas = [];
  ctx.clearRect(0,0,width,height);
  ctx.lineJoin = ctx.lineCap = 'round';
  orientation?.lines(ctx,view,night);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  function stroke(path,color,size,alpha=1) {
    ctx.strokeStyle = color;
    ctx.globalAlpha = alpha;
    ctx.lineWidth = size * lineScale;
    ctx.stroke(path);
    ctx.globalAlpha = 1;
  }
  for (const r of routes) {
    const {group,label} = r.feature;
    r.held = r.lift && group.classList.contains('is-held');
    const active = group.classList.contains('is-selected');
    // A selected base is useful for planning even when closed. Preserve its
    // closed styling, the user's run filter, and the lift layer toggle.
    const paired = r.paired && document.querySelector('#layer-lifts').checked;
    const hidden = group.classList.contains('hidden') && !active && !paired;
    const named = !label.classList.contains('hidden') || active || paired;
    if (hidden && !named) {
      if (r.target) r.target.hidden = true;
      continue;
    }
    const closed = group.classList.contains('is-closed') && !active;
    const path = new Path2D();
    for (const part of group.classList.contains('mid-only') ? r.parts.slice(0,1) : r.parts) {
      path.moveTo(...project(part[0]));
      for (let i=1; i<part.length; i++) path.lineTo(...project(part[i]));
    }
    const groomed = label.classList.contains('is-groomed');
    lines.push({...r, active, closed, hidden, named, path, groomed});
  }
  for (const park of parks) {
    if (park.feature.path.classList.contains('hidden')) {
      park.target.hidden = true;
      continue;
    }
    const closed = park.feature.path.classList.contains('is-closed');
    const path = polygon(park.points,project);
    parkAreas.push({...park,closed,path});
  }
  // Keep the chosen lift name beside its loading point when the upper cable is offscreen.
  const captions = lines.filter(r=>r.named).map(r=>r.paired ? {...r,primary:[r.primary[0]]} : r);
  const hits = drawLabels([...places,...parkAreas,...captions],home,view,zoom);
  if (document.querySelector('#layer-boundary').checked) {
    for (const outline of outlines) strokeBoundary(ctx, night, polygon(outline,project));
    // Foreshortening can project the far edge onto a nearer trail. Knock
    // out just the outline underneath, including under translucent closures.
    const clearance = new Path2D();
    for (const line of lines) if (!line.hidden) clearance.addPath(line.path);
    ctx.globalCompositeOperation = 'destination-out';
    stroke(clearance,'black',9);
    ctx.globalCompositeOperation = 'source-over';
    // Names sit on a separate canvas. Leave room for their rotated text.
    for (const {x,y,w,h,angle} of hits) {
      ctx.save();
      ctx.translate(x,y);
      ctx.rotate(angle);
      ctx.clearRect(-w/2-1,-h/2-1,w+2,h+2);
      ctx.restore();
    }
  }
  // Unnamed graded pistes supply continuity without inventing list entries or hit targets.
  if (unnamed.length && document.querySelector('#layer-trails').checked) {
    for (const {parts,color} of unnamed) {
      const path = new Path2D();
      for (const part of parts) {
        path.moveTo(...project(part[0]));
        for (let i=1; i<part.length; i++) path.lineTo(...project(part[i]));
      }
      stroke(path,'#f7fcff',5.2,.98);
      stroke(path,color,3);
    }
  }
  for (const {path,closed} of parkAreas) {
    ctx.fillStyle = closed ? '#70839388' : '#ffc04d9c';
    ctx.fill(path);
    stroke(path,closed ? '#677482' : '#cf8612',1.4,.9);
  }
  lines.sort((a,b) => a.active-b.active || b.closed-a.closed || a.lift-b.lift || a.groomed-b.groomed);
  for (const r of lines) {
    if (r.hidden || !r.groomed) continue;
    if (night) {
      // Bright shoulders over dark snow, under the usual difficulty line.
      // Two flat strokes avoid a blur pass on every pan and pinch.
      const tint = nightGrooming[r.feature.item.grade] ?? nightGrooming.black;
      stroke(r.path,tint,19,.22);
      stroke(r.path,tint,14,.83);
    } else stroke(r.path,r.color,largeMap ? 16 : 14,.60);
  }
  for (const r of lines) {
    if (r.hidden) continue;
    if (r.active) stroke(r.path,'#ffd755',10);
    if (!r.closed) stroke(r.path,'#f7fcff',r.lift ? 5.6 : r.groomed ? 7.5 : 5.2,.98);
    stroke(r.path,r.held ? '#677684' : r.color,r.groomed ? 4 : 3,r.closed ? .5 : 1);
  }
  if (circuit) {
    // OSM route members include lifts and walking links. Keep each member
    // separate, since their ordering need not be contiguous.
    const path = new Path2D();
    for (const part of circuit.parts) {
      path.moveTo(...project(part[0]));
      for (let i=1; i<part.length; i++) path.lineTo(...project(part[i]));
    }
    stroke(path,'#132643',14,.85);
    stroke(path,'white',11);
    stroke(path,circuit.color,7);
  }
  const baseScale = international ? clamp(zoom,.52,1) : 1;
  spaceLiftBases(lines,project,stroke,baseScale);
  const targets = [];
  for (const r of [...lines,...parkAreas]) {
    if (!r.target) continue;
    const {zoneHit,badge,label} = r.feature;
    // Use the same filtered lift as the line, including selection and hold state.
    const hit = !r.lift && hits.find(h=>h.r.id===r.id);
    const anchor = r.primary[r.lift ? 0 : Math.floor(r.primary.length/2)];
    const [x,y] = r.base ?? (badge && hit ? [hit.x,hit.y] : project(anchor));
    const filtered = r.lift ? r.hidden : (badge || label).classList.contains('hidden');
    const hidden = filtered || x<0 || x>width || y<0 || y>height;
    r.target.hidden = hidden;
    if (hidden) continue;
    r.target.style.transform = 'translate('+(x-16)+'px,'+(y-16)+'px)' +
      (r.lift && baseScale<1 ? ' scale('+baseScale+')' : '');
    if (r.lift) {
      r.target.classList.toggle('lift-hold', r.held);
      r.target.classList.toggle('is-closed', r.closed);
      const status = r.held ? ' · On hold' : r.closed ? ' · Closed' : '';
      r.target.setAttribute('aria-label',r.feature.item.name + status + (r.feature.carrier ? ' · '+r.feature.carrier.label : ''));
    } else r.target.setAttribute('aria-label',(badge || label).getAttribute('aria-label'));
    if (badge) continue;
    const radius = r.held ? 20 : r.lift ? 16 : clamp(85*view.perspective(anchor),18,96);
    targets.push({r,x,y,radius});
    if (!r.lift && zoneHit && !hit && r.primary.length===1) {
      ctx.globalAlpha = label.classList.contains('is-closed') ? .52 : 1;
      ctx.beginPath(); ctx.arc(x,y,4,0,Math.PI*2);
      ctx.fillStyle=r.color; ctx.fill();
      ctx.strokeStyle='white'; ctx.lineWidth=1.6; ctx.stroke();
      ctx.globalAlpha=1;
    }
  }
  const links = hits.filter(hit=>hit.r.kind==='neighbor');
  function linkAt(x,y,extra=0) {
    return links.find(hit=>Math.abs(x-hit.x)<=hit.w/2+extra &&
      Math.abs(y-hit.y)<=Math.max(hit.h/2,extra ? 22 : 0))?.r;
  }
  function pick(x,y) {
    const link = linkAt(x,y);
    if (link) return link;
    // Keep a lift base or area center tappable even beside a line or park.
    const nearest = targets.map(t=>({...t,d:Math.hypot(t.x-x,t.y-y)})).sort((a,b)=>a.d-b.d);
    if (nearest[0]?.d<=9) return nearest[0].r;
    for (const hit of hits) {
      const dx = x-hit.x, dy = y-hit.y, c = Math.cos(hit.angle), s = Math.sin(hit.angle);
      if (Math.abs(dx*c+dy*s)<hit.w/2+3 && Math.abs(dy*c-dx*s)<hit.h/2+4) return hit.r;
    }
    const nearby = linkAt(x,y,4);
    if (nearby) return nearby;
    const liftBase = nearest.find(t=>t.r.lift && t.d<=t.radius);
    if (liftBase) return liftBase.r;
    ctx.save();
    ctx.resetTransform();
    for (const park of parkAreas) {
      if (ctx.isPointInPath(park.path,x,y)) { ctx.restore(); return park; }
    }
    const ordered = [...lines].reverse();
    for (const size of [8,24]) {
      if (size===24) {
        const zone = nearest.find(t=>t.r.feature.zoneHit && t.d<=t.radius);
        if (zone) { ctx.restore(); return zone.r; }
      }
      ctx.lineWidth = size;
      const hit = ordered.find(r => !r.hidden && ctx.isPointInStroke(r.path,x,y));
      if (hit) { ctx.restore(); return hit; }
    }
    ctx.restore();
  }
  return Object.assign(pick,{links,linkAt});
}

export async function createTerrain(canvas, overlay, version, features, parkFeatures, createSprites, select) {
  // The map draws only when the camera changes. Keep the completed frame
  // available to WebKit while it composites the moving SVG and label layers.
  const gl = canvas.getContext('webgl2',{alpha:true, premultipliedAlpha:false, antialias:false, preserveDrawingBuffer:true});
  if (!gl) throw new Error('3D terrain requires WebGL');
  const lineLayer = document.querySelector('#terrain-lines');
  const ctx = lineLayer.getContext('2d');
  const labels = overlay.getContext('2d');
  const load = file => mapFile(resort,file);
  const [field,data,forest,context,...images] = await Promise.all([
    load('peaks.bin').then(r=>r.arrayBuffer()).then(heightField),
    load('routes.json').then(r=>r.json()),
    load('forest.bin').then(r=>r.arrayBuffer()).then(buffer=>new Int16Array(buffer)),
    fetch('./assets/orientation.json'+version).then(r=>r.json()).then(all=>all[resort]).catch(()=>null),
    mapImage(resort,'peaks.webp'),
    mapImage(resort,largeMap ? 'local.webp' : 'snowbowl.webp'),
  ]);
  const orientation = context && orientationLayer(context, field.point, {
    roads:document.querySelector('#layer-roads'), nearby:document.querySelector('#layer-nearby'),
    lifts:document.querySelector('#layer-lifts'), hotels:document.querySelector('#layer-hotels'),
  });
  const circuitPicker = document.querySelector('#sella-circuit');
  const circuits = {};
  for (const [name,lines] of Object.entries(data.circuits ?? {})) {
    circuits[name] = {color:name==='orange' ? '#ff7700' : '#00aa50',
      parts:lines.map(line=>line.map(field.point))};
  }
  const drawLabels = labelPlanner(labels,orientation);
  const elevations = new Map();
  // Read once so cables, terminal dots and list swatches share a palette.
  const palette = getComputedStyle(canvas);
  const colors = {unknown:'#6b7c8f', green:'#008550', blue:'#086ab9', black:'#172737', expert:'#060e19',
    red:palette.getPropertyValue('--red-run').trim(), lift:palette.getPropertyValue('--lift').trim()};
  const unnamed = Object.entries(data.unnamed ?? {}).map(([grade,paths])=>({
    color:colors[grade], parts:paths.map(path=>path.map(field.point))
  }));
  const routes = [];
  for (const type of ['trails','lifts']) {
    for (const feature of features[type].values()) {
      const parts = data[type][feature.item.name].map(path=>path.map(field.point));
      elevations.set(type+'/'+feature.item.name,elevationRange(parts));
      const primary = parts.reduce((a,b)=>a.length>b.length?a:b);
      const text = feature.label.textContent;
      routes.push({feature,type,parts,primary,id:type+'/'+feature.item.name,text,lift:type==='lifts',color:colors[feature.item.grade]});
    }
  }
  const places = features.places.map(({name,kind,ground,side,feet,caption})=>{
    const text = kind==='peak' ? '▲ '+name : kind==='lodge' ? name.replace(/ (\S+)$/, '\n$1') : caption ?? name;
    const point = field.point(ground);
    const elevation = feetText(feet ?? terrainFeet(point[2]))+' ft';
    return {id:name,kind,side,text,elevation,primary:[point]};
  });
  const parks = parkFeatures.map(feature=>{
    const {name,sizes} = feature.park;
    const points = drape(data.parks[name],field);
    elevations.set('parks/'+name,elevationRange([points]));
    const center = [0,1].map(k=>points.reduce((sum,p)=>sum+p[k],0)/points.length);
    return {feature,id:name,park:true,points,text:sizes.join('/'),primary:[field.point(center)]};
  });
  // Reuse the painted map's accessible names. The canvas handles touch
  // so a one-finger drag can start on any of these keyboard targets.
  const targetLayer = document.querySelector('#terrain-targets');
  targetLayer.replaceChildren();
  function activate(route) {
    if (!route) markBase();
    if (route?.kind==='neighbor') select(route,'neighbor');
    else if (route?.kind==='hotel') select(route.id,'hotel');
    else if (route?.park) route.feature.open();
    else select(route?.feature.item,route?.type);
  }
  // Keyboard and VoiceOver targets mirror the drawn tags. Pointer gestures
  // always stay on the canvas, even when a drag begins on a resort name.
  const neighborButtons = new Map();
  function syncLinks(links) {
    for (const [id,button] of neighborButtons) button.hidden = !links.some(hit=>hit.r.id===id);
    for (const {r,x,y,w} of links) {
      let button = neighborButtons.get(r.id);
      if (!button) {
        button = document.createElement('button');
        button.className = 'neighbor-link';
        button.type = 'button';
        button.setAttribute('aria-label','Open '+r.name+' map');
        button.addEventListener('click',()=>activate(r));
        targetLayer.append(button);
        neighborButtons.set(r.id,button);
      }
      button.style.width = w+'px';
      button.style.height = '44px';
      button.style.transform = 'translate('+(x-w/2)+'px,'+(y-22)+'px)';
    }
  }
  for (const route of [...routes,...parks]) {
    const {zoneHit,badge} = route.feature;
    if (!route.lift && !zoneHit && !badge) continue;
    const button = document.createElement('button');
    button.type = 'button';
    button.hidden = true;
    if (route.lift) button.className = 'lift-base';
    button.addEventListener('click',()=>activate(route));
    targetLayer.append(button);
    route.target = button;
  }
  // Disconnected ski areas share the camera bounds, never a line between them.
  const rings = data.boundaries ?? [data.boundary];
  const outlines = rings.map(ring=>drape(ring,field));
  const boundary = outlines.flat();
  const bounds = rings.flat();
  const crowd = terrainCrowd(routes,field,createSprites);
  let sprites = false;
  function setSprites(enabled) {
    if (enabled===sprites) return;
    sprites = enabled;
    if (!enabled) crowd.stop();
    else render();
  }
  const lodges = largeMap ? places.slice(0,3).map(p=>p.primary[0]) : ['Agassiz Lodge','Hart Prairie Lodge','Fremont Bar/Restaurant']
    .map(name=>places.find(place=>place.id===name).primary[0]);
  let paint = renderer(gl,field,images,forest,lodges);
  const hotelLayer = document.querySelector('#layer-hotels');
  const withoutHotels = places.filter(p=>p.kind!=='hotel');
  const overview = () => {
    const portrait = canvas.clientHeight > canvas.clientWidth;
    if (presets) return {yaw:portrait ? presets.all.yaw : 180,pitch:portrait ? 65 : 55,zoom:1,x:0,y:0};
    if (largeMap) return {yaw:portrait ? 326 : 228,pitch:portrait ? 62 : 54,zoom:1,x:0,y:0};
    // Match Snowbowl's printed view, with the gondola nearly vertical and
    // room on the right for Sunset and the Fremont base area.
    return {yaw:102,pitch:portrait ? 18 : 16,zoom:1,x:-canvas.clientWidth*(portrait ? .06 : .015),y:0};
  };
  // Les 3 Vallées spans more than one screen even at the usual zoom floor.
  // Project its outline once per camera angle, never per pinch frame.
  let fitted;
  function fullResort(width,height,{yaw,pitch}) {
    if (!fitted || fitted.width!==width || fitted.height!==height ||
        fitted.yaw!==yaw || fitted.pitch!==pitch) {
      const base = camera(width,height,{yaw,pitch,zoom:1,x:0,y:0});
      fitted = {width,height,yaw,pitch,frame:resortFrame(boundary,base)};
    }
    return fitted.frame;
  }
  function initial(side = startArea) {
    const width = canvas.clientWidth, height = canvas.clientHeight;
    const neighbor = orientation?.neighbors.find(n=>n.name===side);
    if (neighbor && width && height) {
      // Fit the two outlines along the screen's long dimension.
      const [east,north] = neighbor.center;
      const yaw = Math.atan2(east,north)/rad - (height>width ? 0 : 90);
      const labelView = {...overview(),yaw,pitch:66};
      const {project,cx,cy} = camera(width,height,labelView);
      const points = [...boundary,...neighbor.area].map(project);
      const xs = points.map(p=>p[0]), ys = points.map(p=>p[1]);
      const left = Math.min(...xs), right = Math.max(...xs);
      const top = Math.min(...ys), bottom = Math.max(...ys);
      const zoom = Math.min(width*.88/(right-left),height*.73/(bottom-top));
      return {...labelView,labelView,zoom,x:(cx-(left+right)/2)*zoom,
        y:(cy-(top+bottom)/2)*zoom-height*.036};
    }
    if (presets && width && height) {
      const preset = presets[side];
      const labelView = side === 'all' ? overview() : {...overview(),yaw:preset.yaw,pitch:preset.pitch ?? 51};
      if (side==='all' && preset.fit) {
        return {...labelView,labelView,...fullResort(width,height,labelView)};
      }
      const {project,cx,cy} = camera(width,height,labelView);
      const portrait = height>width;
      const screenY = preset.screenY ?? (portrait ? .475 : .5);
      const screenX = preset.screenX ?? .5;
      let zoom = preset.zoom;
      let x, y;
      if (preset.target) {
        [x,y] = project(field.point(preset.target));
        if (preset.frameBase) {
          // Keep the village below the summit and above the area controls.
          const [,baseY] = project(field.point(preset.frameBase));
          if (baseY > y) zoom = Math.min(zoom,height*(.78-screenY)/(baseY-y));
        } else if (!portrait) zoom *= .84;
      } else {
        const points = boundary.concat((preset.fit ?? []).map(field.point)).map(project);
        const xs = points.map(p=>p[0]), ys = points.map(p=>p[1]);
        const left = Math.min(...xs), right = Math.max(...xs);
        const top = Math.min(...ys), bottom = Math.max(...ys);
        x = (left+right)/2;
        y = (top+bottom)/2;
        zoom = Math.min(width*.89/(right-left),height*.77/(bottom-top));
      }
      return {...labelView,labelView,zoom,
        x:(cx-x)*zoom+width*(screenX-.5),y:(cy-y)*zoom+height*(screenY-.5)};
    }
    if (!largeMap || side === 'all') return overview();
    const mountain = side === 'mountain';
    const labelView = {yaw:mountain ? 206 : 248,pitch:52,zoom:1,x:0,y:0};
    const pose = {...labelView,zoom:height>width ? 2.23 : 2.15,labelView};
    const target = field.point(mountain ? [2280,-2210] : [-2150,2420]);
    // Keep the hotel above the lower controls in the Canyons preset.
    const project = camera(width,height,labelView).project;
    const [x,y] = project(target);
    const lift = mountain ? 0 : height*.06;
    if (!mountain && width && height) {
      const [hx,hy] = project(places.find(p=>p.kind==='hotel').primary[0]);
      const margin = height>width ? Math.min(180,height*.22) : 38;
      pose.zoom = clamp(Math.min((height/2+lift-margin)/(hy-y),(width/2-78)/(hx-x)),.8,pose.zoom);
    }
    return {...pose,x:(width/2-x)*pose.zoom,y:(height/2-y)*pose.zoom-lift};
  }
  let state, previous, frame, hitTest;
  const view = (pose=state) => camera(canvas.clientWidth,canvas.clientHeight,pose);
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let transition;
  function travel(target, duration, path, area) {
    transition = null;
    if (!duration || !state || reduceMotion.matches || !canvas.clientWidth || !canvas.clientHeight ||
        ['x','y','pitch','yaw','zoom'].every(k=>state[k]===target[k])) {
      state = target;
    } else {
      transition = {sample:path(state,target,view,pivotAt), start:performance.now(), duration, area};
    }
    render();
  }
  const dot = document.querySelector('#location-dot');
  let position;
  function projectLocation(v) {
    if (!position) return;
    const [x,y] = v.project(position.point);
    dot.style.transform = 'translate3d('+(x-9)+'px,'+(y-9)+'px,0)';
    dot.style.setProperty('--accuracy',Math.max(32,2*position.accuracy*v.perspective(position.point))+'px');
    dot.hidden = false;
  }
  function center(point) {
    transition = null;
    const v = view();
    const [x,y] = v.project(point);
    state.x += v.width/2-x;
    state.y += v.height/2-y;
    render();
  }
  // Large connected ski areas can extend beyond the original GPS window.
  const eastLimit = Math.max(patrol ? 6100 : largeMap ? 5100 : 3000, ...bounds.map(([x])=>Math.abs(x)+100));
  const northLimit = Math.max(largeMap ? 5500 : 2300, ...bounds.map(([,y])=>Math.abs(y)+100));
  function setLocation(coords, recenter=false) {
    if (!coords) {
      position = null;
      dot.hidden = true;
      return;
    }
    // Same local coordinates as terrain_mesh.py. Use ground elevation, since
    // phone altitude can be missing or use a different vertical datum.
    const east = (coords.longitude-data.origin[0])*metresPerDegree[0];
    const north = (coords.latitude-data.origin[1])*metresPerDegree[1];
    if (!(Math.abs(east)<=eastLimit && Math.abs(north)<=northLimit)) return false;
    position = {point:field.point([east,north]),accuracy:coords.accuracy};
    state ??= initial();
    if (recenter) {
      state.zoom = Math.max(state.zoom,largeMap ? 8 : 2.5);
      center(position.point);
    } else projectLocation(view());
    return terrainFeet(position.point[2]);
  }
  function draw() {
    // Sample both pointers just before painting, without queuing a second frame.
    if (pair?.dirty) movePair();
    frame = 0;
    if (!canvas.clientWidth || !canvas.clientHeight || gl.isContextLost()) return;
    state ??= initial();
    if (transition) {
      const t = clamp((performance.now()-transition.start)/transition.duration,0,1);
      state = transition.sample(t);
      if (t===1) transition = null;
      else render();
    }
    const v = view();
    const density = Math.min(devicePixelRatio,2);
    for (const c of [canvas,lineLayer,overlay]) {
      const w = Math.round(v.width*density), h = Math.round(v.height*density);
      if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    }
    const night = document.querySelector('#map-board').classList.contains('night-mode');
    paint(v,night);
    ctx.setTransform(density,0,0,density,0,0);
    labels.setTransform(density,0,0,density,0,0);
    hitTest = drawRoutes(ctx,v,routes,hotelLayer.checked ? places : withoutHotels,parks,outlines,drawLabels,camera(v.width,v.height,state.labelView ?? overview()),state.zoom,night,orientation,unnamed,circuits[circuitPicker.value]);
    syncLinks(hitTest.links);
    if (sprites) crowd.update(v);
    projectLocation(v);
  }
  function render() {
    if (!frame) frame = requestAnimationFrame(draw);
  }
  // Use the loading terminal, never a point halfway along an overhead cable.
  const liftBases = new Map(routes.filter(r=>r.lift).map(r=>[r.feature.item.name,r.primary[0]]));
  function hotelLifts(hotel) {
    return hotel.lifts.filter(name=>liftBases.has(name)).map(name=>({
      name, metres:distance(hotel.ground,liftBases.get(name)),
    }));
  }
  function markBase(name,place,side) {
    for (const p of places) p.pairSide = p===place ? side : null;
    for (const r of routes) {
      if (!r.lift) continue;
      r.paired = !!side && r.feature.item.name===name;
      r.pairSide = r.paired ? {x:-side.x,y:-side.y} : null;
      r.target.classList.toggle('hotel-lift',r.paired);
    }
  }
  function flyToPlace(name,lift) {
    const place = places.find(p=>p.id===name);
    if (!place) return;
    resetGesture();
    previous = null;
    for (const p of places) p.active = p===place;
    const target = {...(state ?? initial()),zoom:largeMap ? 9 : 4,x:0,y:0};
    const base = liftBases.get(lift);
    if (base) target.zoom = 1;
    const v = view(target);
    const [x,y] = v.project(place.primary[0]);
    const [u,w] = base ? v.project(base) : [x,y];
    markBase(lift,place,base ? {x:x<u ? 1 : -1,y:y<w ? -1 : 1} : null);
    if (base) target.zoom = Math.min(17,v.width*.48/Math.abs(u-x),v.height*.46/Math.abs(w-y));
    const ratio = base ? target.zoom : 1;
    target.x = (v.cx-(x+u)/2)*ratio;
    target.y = (v.cy-(y+w)/2)*ratio;
    travel(target,1050,areaFlight);
    for (const button of document.querySelectorAll('[data-village]')) button.setAttribute('aria-pressed','false');
  }
  function village(side,instant=false) {
    markBase();
    for (const p of places) p.active = false;
    resetGesture();
    previous = null;
    // A second press on the destination finishes the flight immediately.
    // This works even when mobile Safari sends two standalone clicks.
    const skip = instant || transition?.area===side;
    travel(initial(side),skip ? 0 : 2000,areaFlight,side);
    if (largeMap) {
      for (const button of document.querySelectorAll('[data-village]')) {
        const active = button.dataset.village === side;
        button.setAttribute('aria-pressed', String(active));
        const bar = button.parentElement;
        if (active && bar.scrollWidth > bar.clientWidth) {
          bar.scrollLeft = button.offsetLeft + (button.offsetWidth-bar.clientWidth)/2;
        }
      }
    }
  }
  // The two resorts use different map origins. Carry the geographic point
  // under the departing camera across the page change, then land at home.
  function centered(point,yaw,pitch,zoom) {
    const pose = {yaw,pitch,zoom,x:0,y:0};
    const v = view(pose);
    const [x,y] = v.project(point);
    return {...pose,x:v.cx-x,y:v.cy-y,labelView:{...pose,zoom:1}};
  }
  function depart(link) {
    const before = state;
    const {center,sign} = link;
    const pose = centered(center,state.yaw,55,sign ? .92 : 1.18);
    const duration = reduceMotion.matches ? 0 : 980;
    if (duration) travel(pose,duration,areaFlight);
    return {
      duration,
      restore() { transition=null; state=before; render(); },
      snapshot() {
        if (!duration) return {};
        const image = document.createElement('canvas');
        const scale = Math.min(1,1440/Math.max(canvas.width,canvas.height));
        image.width = canvas.width*scale;
        image.height = canvas.height*scale;
        const ctx = image.getContext('2d');
        ctx.fillStyle = document.querySelector('#map-board').classList.contains('night-mode') ? '#101e3a' : '#a8d2ed';
        ctx.fillRect(0,0,image.width,image.height);
        // Only terrain and routes. The GPS marker is a separate DOM element.
        for (const layer of [canvas,lineLayer,overlay]) ctx.drawImage(layer,0,0,image.width,image.height);
        const coords = sign ? null : data.origin.map((v,i)=>v+center[i]/metresPerDegree[i]);
        return {image:image.toDataURL('image/jpeg',.87),coords,yaw:pose.yaw,zoom:pose.zoom};
      }
    };
  }
  function arrive(flight) {
    const cover = document.querySelector('#arrival-frame');
    if (!cover || reduceMotion.matches) { cover?.remove(); return; }
    const home = initial();
    if (flight.coords) {
      const local = flight.coords.map((v,i)=>(v-data.origin[i])*metresPerDegree[i]);
      state = centered(field.point(local),flight.yaw,55,flight.zoom);
    } else {
      // I-70 links span the gap between two non-overlapping terrain grids.
      state = {...home,zoom:home.zoom*.8,x:home.x*.8,y:home.y*.8};
    }
    render();
    requestAnimationFrame(()=>{
      cover.animate([{opacity:1},{opacity:0}],{duration:440,easing:'ease-in-out',fill:'forwards'})
        .finished.finally(()=>cover.remove());
      travel(home,950,areaFlight);
    });
  }
  function reset() { village(startArea,true); }
  // A distant valley can be more than one screen from the origin at unit zoom.
  const panRadius = Math.max(...bounds.map(([x,y])=>Math.hypot(x,y)));
  function zoomTarget(factor,x=canvas.clientWidth/2,y=canvas.clientHeight/2,dx=0,dy=0) {
    state ??= initial();
    const v = view();
    const fit = presets?.all?.fit && factor<1 ? fullResort(v.width,v.height,state) : null;
    const next = clamp(state.zoom*factor,Math.min(fit?.zoom ?? .8,state.zoom),largeMap ? 38 : 9);
    const ratio = next/state.zoom;
    const reach = international ? panRadius*v.scale*ratio/(1-panRadius/depthRange) : 0;
    const limitX = Math.max(v.width*next,reach), limitY = Math.max(v.height*next,reach);
    const target = {...state,zoom:next,
      x:clamp(state.x+(x-v.cx)*(1-ratio)+dx,-limitX,limitX),
      y:clamp(state.y+(y-v.cy)*(1-ratio)+dy,-limitY,limitY)};
    return fit ? approachFrame(state,target,fit) : target;
  }
  function zoom(...args) {
    transition = null;
    state = zoomTarget(...args);
    render();
  }
  function pivotAt(v,x,y) {
    // Rotate around the part of the resort under the fingers, even at high zoom.
    let anchor, best = Infinity;
    for (const {primary} of routes) {
      for (const point of primary) {
        const [px,py] = v.project(point);
        const d = (px-x)**2+(py-y)**2;
        if (d < best) { best = d; anchor = point; }
      }
    }
    if (orientation && document.querySelector('#layer-nearby').checked) {
      for (const neighbor of orientation.neighbors) for (const point of neighbor.area) {
        const [px,py] = v.project(point);
        const d = (px-x)**2+(py-y)**2;
        if (d < best) { best = d; anchor = point; }
      }
    }
    return anchor;
  }
  function orbit(dx,dy,anchor) {
    transition = null;
    const before = anchor && view().project(anchor);
    // Keep the camera on the ski side of the range with a gentle orbit.
    state.yaw = largeMap ? state.yaw-dx*.105 : clamp(state.yaw-dx*.105, 34, 149);
    state.pitch = clamp(state.pitch+dy*.07,largeMap ? Math.min(25,state.labelView?.pitch ?? 25) : 12,largeMap ? 77 : 66);
    if (anchor) {
      const after = view().project(anchor);
      state.x += before[0]-after[0];
      state.y += before[1]-after[1];
    }
    render();
  }
  function findFamily() {
    const target = field.point(crowd.familyAnchor());
    state = {...(presets ? initial() : overview()),pitch:38,zoom:largeMap ? 22 : 5.6};
    center(target);
  }
  function focusPark(name) {
    const park = parks.find(p=>p.id===name);
    if (!park) return;
    previous ??= {...(state ?? initial())};
    state = {...(presets ? initial() : overview()),zoom:15};
    center(park.primary[0]);
  }
  function focus(type,name) {
    markBase();
    const route = routes.find(r=>r.type===type && r.feature.item.name===name);
    if (!route) return;
    transition = null;
    state ??= initial();
    previous ??= {...state};
    Object.assign(state,{x:0,y:0,zoom:1});
    const v = view();
    const pts = route.parts.flat().map(v.project);
    const xs = pts.map(p=>p[0]), ys = pts.map(p=>p[1]);
    const left = Math.min(...xs), right = Math.max(...xs), top = Math.min(...ys), bottom = Math.max(...ys);
    state.zoom = clamp(Math.min(v.width*.66/(right-left),v.height*.55/(bottom-top)),1,largeMap ? 21 : 5);
    state.x = state.zoom*(v.cx-(left+right)/2);
    state.y = state.zoom*(v.cy-(top+bottom)/2);
    render();
  }
  function restore() { if (previous) state = previous; previous = null; render(); }
  const pointers = new Map();
  let start, pair, pendingTap, secondTap, mousePivot;
  const tapWindow = 300;
  function cancelTap() {
    clearTimeout(pendingTap?.timer);
    pendingTap = null;
  }
  // A first tap may land on a trail or lift. Give the second press a
  // chance to claim it before a detail dialog covers the map.
  function finishTap(point, event) {
    if (secondTap) {
      travel(zoomTarget(2,...point),260,tapZoom);
      return;
    }
    const route = hitTest(...point);
    pendingTap = {
      point, type:event.pointerType, time:event.timeStamp,
      timer:setTimeout(()=>{
        pendingTap = null;
        activate(route);
      },tapWindow),
    };
  }
  document.addEventListener('pointerdown',e=>{
    if (e.target !== canvas) cancelTap();
  },true);
  function resetGesture() {
    cancelTap();
    pointers.clear();
    start = pair = mousePivot = null;
    secondTap = false;
  }
  window.addEventListener('blur',resetGesture);
  window.addEventListener('pagehide',resetGesture);
  document.addEventListener('visibilitychange',resetGesture);
  // A system gesture can end the last touch without delivering pointerup.
  // Preserve a completed tap's timer when pointerup already ran normally.
  for (const type of ['touchend','touchcancel']) {
    window.addEventListener(type,e=>{
      if (!e.touches.length && pointers.size) resetGesture();
    },{capture:true,passive:true});
  }
  function local(e) {
    const rect = canvas.getBoundingClientRect();
    return [e.clientX-rect.left,e.clientY-rect.top];
  }
  function beginPair() {
    const [a,b] = pointers.values();
    pair = {step:pairGesture([a,b]),x:(a[0]+b[0])/2,y:(a[1]+b[1])/2};
  }
  function movePair() {
    pair.dirty = false;
    const motion = pair.step([...pointers.values()]);
    if (!motion) return;
    if (motion.mode==='zoom' || motion.mode==='pan') {
      zoom(motion.factor,motion.x,motion.y,motion.dx,motion.dy);
    } else {
      pair.pivot ??= pivotAt(view(),pair.x,pair.y);
      if (motion.mode==='turn') orbit(motion.turn/rad/.105,0,pair.pivot);
      else orbit(0,motion.dy*1.7,pair.pivot);
    }
  }
  canvas.addEventListener('pointerdown',e=>{
    // A new primary contact starts a fresh gesture, even if iOS dropped
    // every release signal from the previous one.
    if (e.isPrimary && pointers.size) resetGesture();
    transition = null;
    state ??= initial();
    const point = local(e);
    start = pointers.size || e.button!==0 ? null : point;
    secondTap = start && pendingTap?.type===e.pointerType &&
      e.timeStamp-pendingTap.time<=tapWindow &&
      distance(point,pendingTap.point)<=(e.pointerType==='touch' ? 30 : 8);
    cancelTap();
    pointers.set(e.pointerId,point);
    mousePivot = null;
    if (pointers.size===2) beginPair();
    else pair = null;
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch (error) {
      if (error.name !== 'NotFoundError') throw error;
      resetGesture();
    }
  });
  canvas.addEventListener('pointermove',e=>{
    const a = pointers.get(e.pointerId);
    if (!a) {
      if (e.pointerType==='mouse') canvas.style.cursor = hitTest?.linkAt(...local(e)) ? 'pointer' : '';
      return;
    }
    const b = local(e);
    if (start && distance(start,b)<5) return;
    start = null;
    pointers.set(e.pointerId,b);
    const dx = b[0]-a[0], dy = b[1]-a[1];
    if (pointers.size===2 && pair) {
      pair.dirty = true;
      render();
    } else if (pointers.size===1) {
      if (e.pointerType==='mouse' && (e.shiftKey || e.buttons===2)) {
        mousePivot ??= pivotAt(view(),...a);
        orbit(dx,dy,mousePivot);
      } else {
        mousePivot = null;
        zoom(1,...a,dx,dy);
      }
    }
  });
  for (const event of ['pointerup','pointercancel','lostpointercapture']) {
    window.addEventListener(event,e=>{
      if (!pointers.has(e.pointerId)) return;
      if (pair?.dirty && event==='pointerup') movePair();
      pair = null;
      pointers.delete(e.pointerId);
      if (pointers.size===2) beginPair();
      if (event==='pointerup' && start && distance(start,local(e))<5 && hitTest) {
        finishTap(start,e);
      }
      start = null;
    },true);
  }
  // Pointer events handle both mouse and touch. Ignore the extra browser
  // double-click event so the same gesture never zooms twice.
  canvas.addEventListener('dblclick',e=>e.preventDefault());
  canvas.addEventListener('contextmenu',e=>e.preventDefault());
  canvas.addEventListener('wheel',e=>{
    cancelTap();
    e.preventDefault();
    zoom(Math.exp(-e.deltaY*.0015),...local(e));
  },{passive:false});
  canvas.addEventListener('keydown',e=>{
    const actions = {
      ArrowUp:()=>orbit(0,40),ArrowDown:()=>orbit(0,-40),
      ArrowLeft:()=>orbit(40,0),ArrowRight:()=>orbit(-40,0),
      '+':()=>zoom(1.42),'-':()=>zoom(1/1.42),'0':reset,
    };
    if (Object.hasOwn(actions,e.key)) { cancelTap(); e.preventDefault(); actions[e.key](); }
  });
  canvas.addEventListener('webglcontextlost',e=>e.preventDefault());
  canvas.addEventListener('webglcontextrestored',()=>{ paint = renderer(gl,field,images,forest,lodges); render(); });
  new ResizeObserver(render).observe(canvas);
  return {depart,arrive,nearby:orientation?.neighbors.map(n=>n.name) ?? [],hasRoads:!!context,render,zoom,reset,resetGesture,village,flyToPlace,hotelLifts,focus,focusPark,restore,setSprites,findFamily,setLocation,elevations,estimated:new Set(data.estimated)};
}
