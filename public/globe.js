import {land, coast, borders} from './world.js?v=163';

const radians = Math.PI/180;
const clamp = (x,a,b) => Math.max(a,Math.min(x,b));
const world = [-51,22,1];
const regions = [
  ['World',world],['N. America',[-103,44,2.6]],['Canada',[-104,51,2.9]],['Europe',[8,46.5,8]],['Sweden',[13,62,16]],
  ['Japan',[139,39,9]],['East Asia',[123,40,6]],['Australia',[147.3,-36.7,35]],['New Zealand',[170,-44.4,22]],['Chile',[-70.31,-33.35,14]]
];
function vector([lon,lat]) {
  const r = Math.cos(lat*radians);
  return [r*Math.cos(lon*radians),r*Math.sin(lon*radians),Math.sin(lat*radians)];
}

export function projection([lon,lat,zoom],w,h) {
  const radius = .458*Math.min(w,h)*zoom;
  const sx = Math.sin(lon*radians), cx = Math.cos(lon*radians);
  const sy = Math.sin(lat*radians), cy = Math.cos(lat*radians);
  function project([x,y,z]) {
    const along = x*cx + y*sx;
    return [w/2+radius*(y*cx-x*sx), h/2+radius*(along*sy-z*cy), along*cy+z*sy];
  }
  return {radius,project,point:coords=>project(vector(coords))};
}

// Only the world overview uses counts. Fixed regions keep groups independent
// of the viewport edges and the order of the resort list.
function regionName([lon,lat]) {
  if (lat<0) return lon>160 ? 'New Zealand' : lon>0 ? 'Australia' : 'Chile';
  if (lon>90) return lon>132 ? 'Japan' : 'East Asia';
  if (lon>-30) return lat>58 ? 'Sweden' : 'Europe';
  return lon<-90 ? 'West' : 'East';
}

export function markers(rows, overview) {
  if (!overview) return rows.map(row=>({items:[row],coords:row.coords}));
  const regions=new Map();
  for (const row of rows) {
    const key=regionName(row.coords);
    if (!regions.has(key)) regions.set(key,[]);
    regions.get(key).push(row);
  }
  return Array.from(regions,([region,items])=>({
    region,items,coords:[mean(items,0),mean(items,1)]
  }));
}

// Hold the geography under the pinch midpoint (or wheel cursor) in place.
// Away from the rim the orthographic projection can be inverted directly.
export function moveView(view,w,h,dx,dy,factor,anchor) {
  const [lon,lat,z]=view, next=clamp(z*factor,1,2400);
  const r=.458*Math.min(w,h)*z;
  if (anchor && next!==z) {
    const x=(anchor[0]-w/2)/r, y=(h/2-anchor[1])/r;
    const u=(x+dx/r)*z/next, v=(y-dy/r)*z/next;
    if (x*x+y*y<.97 && u*u+v*v<.97) {
      const depth=Math.sqrt(1-x*x-y*y), after=Math.sqrt(1-u*u-v*v);
      const a=lat*radians;
      const sinLat=y*Math.cos(a)+depth*Math.sin(a);
      const b=Math.asin(clamp(sinLat/Math.hypot(v,after),-1,1))-Math.atan2(v,after);
      const beforeLon=Math.atan2(x,depth*Math.cos(a)-y*Math.sin(a));
      const afterLon=Math.atan2(u,after*Math.cos(b)-v*Math.sin(b));
      return [lon+(beforeLon-afterLon)/radians,clamp(b/radians,-85,85),next];
    }
  }
  return [lon-dx/(r*radians*Math.max(.22,Math.cos(lat*radians))),clamp(lat+dy/(r*radians),-85,85),next];
}

const mean = (rows,axis) => rows.reduce((sum,p)=>sum+p.coords[axis],0)/rows.length;
function fit(rows) {
  const x=mean(rows,0), y=mean(rows,1);
  if (rows.length===1) return [x,y,12];
  const spread=Math.max(...rows.map(p=>Math.hypot((p.coords[0]-x)*Math.cos(y*radians),p.coords[1]-y)));
  return spread>75 ? world : [x,y,clamp(38/Math.max(.01,spread),1,2400)];
}

export function createGlobe(root,rows,origins,showRows) {
  const canvas = root.querySelector('canvas'), ctx = canvas.getContext('2d');
  const stage = canvas.parentElement, layer = root.querySelector('.globe-pins');
  const regionsBar = root.querySelector('.globe-regions');
  const dots = rows.map(button=>({button,coords:origins[button.value],name:button.querySelector('.resort-name').textContent}));
  const geography = [land,coast,borders].map(lines=>lines.map(line=>line.map(vector)));
  const grid = [];
  for (let i=-180;i<180;i+=20) {
    grid.push(Array.from({length:91},(_,j)=>vector([i,j*2-90])));
    if (Math.abs(i)<90) grid.push(Array.from({length:181},(_,j)=>vector([j*2-180,i])));
  }
  let view=world, points=[], frame=0, flight=0, settle=0;
  let overview=true, pins=[];
  const pointers = new Map();
  const visible = () => root.closest('dialog').open && !root.hidden;
  let lastVisible;
  function redraw() {
    if (!frame && visible()) frame=requestAnimationFrame(draw);
  }
  function draw() {
    frame=0;
    const w=stage.clientWidth, h=stage.clientHeight;
    if (!visible() || !w || !h) return;
    const dpr=Math.min(2,devicePixelRatio);
    if (canvas.width!==Math.round(w*dpr) || canvas.height!==Math.round(h*dpr)) {
      canvas.width=Math.round(w*dpr); canvas.height=Math.round(h*dpr);
    }
    ctx.setTransform(dpr,0,0,dpr,0,0);
    ctx.clearRect(0,0,w,h);
    const map=projection(view,w,h);
    const radius=map.radius;

    ctx.save();
    ctx.beginPath(); ctx.arc(w/2,h/2,radius,0,2*Math.PI);
    ctx.strokeStyle='#88d9ff'; ctx.lineWidth=1.5;
    ctx.shadowColor='#4ba6ec'; ctx.shadowBlur=20; ctx.stroke(); ctx.shadowBlur=0;
    ctx.clip();
    ctx.fillStyle='#124f78'; ctx.fillRect(0,0,w,h);
    function paths(lines,fill,stroke,width) {
      ctx.beginPath();
      for (const line of lines) {
        let last,first,gap;
        for (const p of line) {
          const pt=map.project(p);
          if (last && (last[2]>=0)!==(pt[2]>=0)) {
            // Intersect the horizon instead of drawing the far side through the globe.
            const t=last[2]/(last[2]-pt[2]);
            const angle=Math.atan2(last[1]+(pt[1]-last[1])*t-h/2,last[0]+(pt[0]-last[0])*t-w/2);
            const x=w/2+radius*Math.cos(angle),y=h/2+radius*Math.sin(angle);
            if (pt[2]<0) {ctx.lineTo(x,y); gap=angle;}
            else {
              if (fill && gap!=null) ctx.arc(w/2,h/2,radius,gap,angle,Math.sin(angle-gap)<0);
              else ctx.moveTo(x,y);
              first ??= angle;
            }
          }
          if (pt[2]>=0) {
            if (last) ctx.lineTo(pt[0],pt[1]);
            else ctx.moveTo(pt[0],pt[1]);
          }
          last=pt;
        }
        if (fill) {
          if (last[2]<0 && gap!=null && first!=null) ctx.arc(w/2,h/2,radius,gap,first,Math.sin(first-gap)<0);
          ctx.closePath();
        }
      }
      if (fill) {ctx.fillStyle=fill;ctx.fill();}
      if (stroke) {ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke();}
    }
    paths(geography[0],'#56a79f');
    paths(grid,null,'#daefff35',.65);
    paths(geography[2],null,'#14425c90',.8);
    paths(geography[1],null,'#b6f5ecaa',.85);
    const light=ctx.createRadialGradient(w/2-radius*.3,h/2-radius*.38,0,w/2,h/2,radius);
    light.addColorStop(0,'#99e2ff4a');light.addColorStop(.66,'#04274a12');
    light.addColorStop(.95,'#02173387');light.addColorStop(1,'#92dfff80');
    ctx.fillStyle=light;ctx.fillRect(0,0,w,h);ctx.restore();
    drawMarkers(map,w,h);
  }

  function buildMarkers() {
    pins=markers(points,overview);
    for (const pin of pins) {
      const {items,region}=pin, one=items.length===1, row=items[0];
      const button=document.createElement('button');
      pin.button=button;
      button.hidden=true;
      pin.favorite=items.some(i=>i.button.nextElementSibling.getAttribute('aria-pressed')==='true');
      pin.priority=pin.favorite ? 2 : row.button.hasAttribute('aria-current') ? 1 : 0;
      pin.label=one ? row.name : region;
      button.type='button';
      button.className=one?'globe-point':'globe-group';
      button.classList.toggle('starred',pin.favorite);
      button.disabled=one && row.button.disabled;
      button.textContent=one ? (pin.favorite?'★':'') : items.length;
      button.setAttribute('aria-label',one?'Open '+row.name:'Zoom to '+items.length+' resorts in '+region);
      pin.tag=document.createElement('span');
      pin.tag.hidden=true;
      pin.tag.textContent=pin.label;
      button.append(pin.tag);
      button.onclick=e=>{
        if (!one) return go(fit(items));
        // A name or keyboard activation always opens that resort. Zoom into
        // overlapping touch targets instead of picking an arbitrary neighbor.
        if (e.detail && e.target!==pin.tag && view[2]<2400) {
          const near=pins.filter(p=>!p.button.hidden && Math.hypot(p.x-pin.x,p.y-pin.y)<23);
          if (near.length>1) {
            const target=fit(near);
            target[2]=clamp(target[2],view[2],Math.min(2400,view[2]*12));
            return go(target);
          }
        }
        row.button.click();
      };
    }
    pins.sort((a,b)=>b.priority-a.priority);
    layer.replaceChildren(...pins.map(pin=>pin.button).reverse());
  }

  function drawMarkers(map,w,h) {
    const moving=flight || settle || pointers.size;
    // Switch to dots early when approaching a region. On the way out keep
    // them anchored until the gesture ends, with a small dead band.
    if (overview ? view[2]>1.55 : !moving && view[2]<1.35) {
      overview=!overview;
      buildMarkers();
    }
    const visiblePins=[];
    for (const p of pins) {
      const [x,y,z]=map.point(p.coords);
      p.x=x; p.y=y;
      const hidden=z<=0 || x<0 || x>w || y<0 || y>h;
      p.button.hidden=hidden;
      if (hidden) continue;
      p.button.style.transform='translate('+x+'px,'+y+'px) translate(-50%,-50%)';
      visiblePins.push(p);
    }
    if (!moving) {
      const subset=overview ? points : visiblePins.map(p=>p.items[0]);
      const key=subset.map(row=>row.button.value).join('/');
      if (lastVisible!==key) {
        lastVisible=key;
        showRows(new Set(subset.map(row=>row.button)));
      }
      placeLabels(visiblePins,w,h);
    }
    // A short leader identifies which dot owns an offset name in dense valleys.
    if (!overview) {
      ctx.strokeStyle='#153d54';
      ctx.lineWidth=1.4;
      ctx.beginPath();
      for (const p of visiblePins) {
        if (p.tag.hidden) continue;
        const [dx,dy]=p.offset;
        ctx.moveTo(p.x,p.y);
        ctx.lineTo(p.x+Math.sign(dx)*Math.min(Math.abs(dx),21),p.y+dy);
      }
      ctx.stroke();
    }
  }

  function placeLabels(visiblePins,w,h) {
    ctx.font='bold 12px system-ui';
    const reserved=[[w-27,h-47,23,43]];
    for (const p of visiblePins) {
      const r=p.items.length>1 ? 19 : p.favorite ? 11 : 7;
      reserved.push([p.x,p.y,r,r]);
    }
    // Keep an existing label ahead of a newly visible peer at the same priority.
    visiblePins.sort((a,b)=>b.priority-a.priority || a.tag.hidden-b.tag.hidden);
    for (const p of visiblePins) {
      const half=ctx.measureText(p.label).width/2+7;
      const side=half+(p.favorite ? 16 : 12);
      const offsets=overview ? [[0,-32],[0,32]] :
        [[side,0],[-side,0],[0,-25],[0,25],[side,-22],[-side,22],[side,22],[-side,-22]];
      if (!overview && view[2]>10) offsets.push([0,39],[0,-39],[side,40],[-side,-40]);
      if (p.offset && !p.tag.hidden) offsets.unshift(p.offset);
      const slot=offsets.find(([dx,dy])=>{
        const x=p.x+dx,y=p.y+dy;
        return x>half+2 && x<w-half-2 && y>13 && y<h-13 &&
          !reserved.some(([a,b,u,v])=>Math.abs(a-x)<half+u+3 && Math.abs(b-y)<13+v);
      });
      p.tag.hidden=!slot;
      if (!slot) continue;
      p.offset=slot;
      const [dx,dy]=slot;
      reserved.push([p.x+dx,p.y+dy,half,11]);
      p.tag.style.left=dx+'px';
      p.tag.style.top=dy+'px';
    }
  }
  function go(target,animate=true,regionalJump=false) {
    cancelAnimationFrame(flight); flight=0;
    if (!animate || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      view=target;redraw();return;
    }
    const from=view, start=performance.now();
    const delta=target[0]-from[0];
    const dx=delta-360*Math.round(delta/360);
    function step(time) {
      const t=clamp((time-start)/600,0,1), u=t*t*(3-2*t);
      const far=regionalJump && Math.hypot(dx,from[1]-target[1])*from[2]>80;
      const zoom=far ? (t<.5 ? from[2]**(1-2*u) : target[2]**(2*u-1)) : from[2]*(target[2]/from[2])**u;
      view=[from[0]+dx*u,from[1]+(target[1]-from[1])*u,zoom];
      redraw();
      flight=t<1 && visible() ? requestAnimationFrame(step) : 0;
    }
    flight=requestAnimationFrame(step);
  }
  for (const [name,target] of regions) {
    const button=document.createElement('button');
    button.type='button';button.textContent=name;
    button.onclick=()=>go(target,true,true);
    regionsBar.append(button);
  }
  function adjust(dx,dy,factor,x,y) {
    const box=stage.getBoundingClientRect();
    const anchor=x==null ? null : [x-box.left,y-box.top];
    go(moveView(view,box.width,box.height,dx,dy,factor,anchor),false);
  }
  function position() {
    const [a,b=a]=pointers.values();
    return [(a.clientX+b.clientX)/2,(a.clientY+b.clientY)/2,Math.max(1,Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY))];
  }
  let start,drag;
  stage.addEventListener('pointerdown',e=>{
    if (e.button!==0) return;
    cancelAnimationFrame(flight); flight=0;
    pointers.set(e.pointerId,e);
    if (pointers.size===1) {start=position();drag=false;}
    else drag=true;
  });
  stage.addEventListener('pointermove',e=>{
    if (!pointers.has(e.pointerId)) return;
    const [x,y,d]=position();
    pointers.set(e.pointerId,e);
    const [a,b,n]=position();
    if (!drag && Math.hypot(a-start[0],b-start[1])<5) return;
    drag=true;
    for (const id of pointers.keys()) if (!stage.hasPointerCapture(id)) stage.setPointerCapture(id);
    adjust(a-x,b-y,n/d,x,y);
  });
  for (const event of ['pointerup','pointercancel','lostpointercapture','pointerleave']) {
    stage.addEventListener(event,e=>{
      if (event==='pointerleave' && stage.hasPointerCapture(e.pointerId)) return;
      if (event==='lostpointercapture' && e.target!==stage) return;
      if (pointers.delete(e.pointerId) && !pointers.size) redraw();
    });
  }
  stage.addEventListener('click',e=>{if(drag && e.detail) e.stopPropagation();},true);
  stage.addEventListener('wheel',e=>{
    e.preventDefault();
    clearTimeout(settle);
    settle=setTimeout(()=>{settle=0;redraw();},140);
    adjust(0,0,Math.exp(-e.deltaY*.003),e.clientX,e.clientY);
  },{passive:false});
  stage.addEventListener('keydown',e=>{
    const step={ArrowLeft:[30,0,1],ArrowRight:[-30,0,1],ArrowUp:[0,30,1],ArrowDown:[0,-30,1],'+':[0,0,2],'-':[0,0,.5]}[e.key];
    if (step) {e.preventDefault();adjust(...step);}
  });
  for (const button of root.querySelectorAll('[data-zoom]')) button.onclick=()=>adjust(0,0,+button.dataset.zoom);
  new ResizeObserver(redraw).observe(stage);
  root.closest('dialog').addEventListener('close',()=>{
    pointers.clear();cancelAnimationFrame(flight);clearTimeout(settle);
    flight=settle=0;
  });
  return function refresh(reset,search) {
    lastVisible=null;
    points=dots.filter(p=>p.button.parentElement.matchesFilter);
    if (reset) {
      clearTimeout(settle);settle=0;
      go(search && points.length ? fit(points) : world,false);
      overview=view[2]<1.5;
    }
    buildMarkers();
    redraw();
    regionsBar.querySelectorAll('button').forEach((b,i)=>{
      if (!i) return;
      const region=regions[i][0];
      b.hidden=!points.some(p=>region==='Canada' ? p.button.dataset.region==='Canada'
        : region==='N. America' ? p.coords[0]<-30 && p.coords[1]>0
        : regionName(p.coords)===region);
    });
  };
}
