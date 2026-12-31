import {land, coast, borders} from './world.js?v=160';

const radians = Math.PI/180;
const clamp = (x,a,b) => Math.max(a,Math.min(x,b));
const world = [-51,22,1];
const regions = [
  ['World',world],['N. America',[-103,44,2.6]],['Europe',[7,46,10]],
  ['Japan',[139,39,9]],['Australia',[148.35,-36.4,115]],['Chile',[-70.31,-33.35,14]]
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

// Keep all destinations reachable, including pairs that share a valley.
export function clusters(points) {
  const groups = points.map(p=>({x:p.x,y:p.y,items:[p]}));
  for (let i=0;i<groups.length;i++) {
    const a = groups[i];
    for (let j=i+1;j<groups.length;j++) {
      const b = groups[j];
      if (Math.hypot(a.x-b.x,a.y-b.y)>=41) continue;
      const share = b.items.length/(a.items.length+b.items.length);
      a.x += (b.x-a.x)*share;
      a.y += (b.y-a.y)*share;
      a.items.push(...b.items);
      groups.splice(j,1);
      i=-1;
      break;
    }
  }
  return groups;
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
  let view=world, points=[], frame=0, flight=0, radius=1;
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
    radius=map.radius;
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
    const onscreen=[];
    for (const row of points) {
      const [x,y,z]=map.point(row.coords);
      if (z>0 && x>5 && y>5 && x<w-5 && y<h-5) onscreen.push({...row,x,y});
    }
    const subset=view[2]>1.3 ? onscreen : points;
    const key=subset.map(row=>row.button.value).join('/');
    if (lastVisible!==key) {
      lastVisible=key;
      showRows(new Set(subset.map(row=>row.button)));
    }
    const groups=clusters(onscreen);
    const reserved=groups.map(g=>[g.x,g.y,20,20]);
    ctx.font='bold 12px system-ui';
    const buttons=[];
    for (const {items,x,y} of groups) {
      const one=items.length===1, row=items[0];
      const button=document.createElement('button');
      button.className=one?'globe-point':'globe-group';
      button.type='button';
      button.style.left=x+'px';button.style.top=y+'px';
      const favorite=items.some(i=>i.button.nextElementSibling.getAttribute('aria-pressed')==='true');
      button.classList.toggle('starred',favorite);
      button.disabled=one && row.button.disabled;
      button.textContent=one ? (favorite?'★':'') : items.length;
      button.setAttribute('aria-label',one?'Open '+row.name:'Zoom to '+items.length+' resorts, '+items.slice(0,3).map(i=>i.name).join(', '));
      button.onclick=()=>{
        if (one) row.button.click();
        else go(fit(items));
      };
      const sameRegion=items.every(i=>i.button.dataset.region===row.button.dataset.region);
      const label=one ? row.name : view[2]<1.3 ? regionName(items) : sameRegion ? row.button.dataset.region : '';
      if (label) {
        const dx=ctx.measureText(label).width/2+7;
        const tx=clamp(x,dx+4,w-dx-4);
        for (const yOffset of [-31,31]) {
          const ty=y+yOffset;
          if (ty<13 || ty>h-13 || reserved.some(([a,b,u,v],i)=>i!==buttons.length && Math.abs(a-tx)<dx+u && Math.abs(b-ty)<11+v)) continue;
          reserved.push([tx,ty,dx,11]);
          const tag=document.createElement('span');
          tag.textContent=label;tag.style.left=(tx-x)+'px';tag.style.top=yOffset+'px';
          button.append(tag); break;
        }
      }
      buttons.push(button);
    }
    layer.replaceChildren(...buttons);
  }
  function regionName(items) {
    const lon=mean(items,0);
    return lon>120 ? (mean(items,1)<0?'Australia':'Japan') : lon>-20?'Europe':lon<-90?'West':'East';
  }
  function go(target,animate=true) {
    cancelAnimationFrame(flight);
    if (!animate || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      view=target;redraw();return;
    }
    const from=view, start=performance.now();
    const delta=target[0]-from[0];
    const dx=delta-360*Math.round(delta/360);
    function step(time) {
      const t=clamp((time-start)/600,0,1), u=t*t*(3-2*t);
      const far=Math.hypot(dx,from[1]-target[1])*from[2]>80;
      const zoom=far ? (t<.5 ? from[2]**(1-2*u) : target[2]**(2*u-1)) : from[2]*(target[2]/from[2])**u;
      view=[from[0]+dx*u,from[1]+(target[1]-from[1])*u,zoom];
      redraw();
      if (t<1 && visible()) flight=requestAnimationFrame(step);
    }
    flight=requestAnimationFrame(step);
  }
  for (const [name,target] of regions) {
    const button=document.createElement('button');
    button.type='button';button.textContent=name;
    button.onclick=()=>go(target);
    regionsBar.append(button);
  }
  function adjust(dx,dy,factor) {
    const [lon,lat,z]=view;
    const scale=radius*radians;
    go([lon-dx/(scale*Math.max(.22,Math.cos(lat*radians))),clamp(lat+dy/scale,-85,85),clamp(z*factor,1,2400)],false);
  }
  function position() {
    const [a,b=a]=pointers.values();
    return [(a.clientX+b.clientX)/2,(a.clientY+b.clientY)/2,Math.max(1,Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY))];
  }
  let start,drag;
  stage.addEventListener('pointerdown',e=>{
    if (e.button!==0) return;
    cancelAnimationFrame(flight);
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
    adjust(a-x,b-y,n/d);
  });
  for (const event of ['pointerup','pointercancel','lostpointercapture','pointerleave']) {
    stage.addEventListener(event,e=>{
      if (event==='pointerleave' && stage.hasPointerCapture(e.pointerId)) return;
      if (event==='lostpointercapture' && e.target!==stage) return;
      pointers.delete(e.pointerId);
    });
  }
  stage.addEventListener('click',e=>{if(drag && e.detail) e.stopPropagation();},true);
  stage.addEventListener('wheel',e=>{
    e.preventDefault();adjust(0,0,Math.exp(-e.deltaY*.003));
  },{passive:false});
  stage.addEventListener('keydown',e=>{
    const step={ArrowLeft:[30,0,1],ArrowRight:[-30,0,1],ArrowUp:[0,30,1],ArrowDown:[0,-30,1],'+':[0,0,2],'-':[0,0,.5]}[e.key];
    if (step) {e.preventDefault();adjust(...step);}
  });
  for (const button of root.querySelectorAll('[data-zoom]')) button.onclick=()=>adjust(0,0,+button.dataset.zoom);
  new ResizeObserver(redraw).observe(stage);
  root.closest('dialog').addEventListener('close',()=>{pointers.clear();cancelAnimationFrame(flight);});
  return function refresh(reset,search) {
    lastVisible=null;
    points=dots.filter(p=>p.button.parentElement.matchesFilter);
    if (reset) go(search && points.length ? fit(points) : world,false);
    else redraw();
    regionsBar.querySelectorAll('button').forEach((b,i)=>{
      if (!i) return;
      const [lon,lat]=regions[i][1];
      b.hidden=!points.some(p=>Math.abs(p.coords[0]-lon)<45 && Math.abs(p.coords[1]-lat)<32);
    });
  };
}
