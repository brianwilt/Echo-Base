// These paths stay separate from the active resort's interactive route graph.
// They never receive trail status, hit targets, passengers or skiers.
function sample(path, point, loop=false) {
  const result = [point(path[0])];
  for (let i=1;i<path.length+Number(loop);i++) {
    const [x,y] = path[i-1], end = path[i%path.length];
    const dx = end[0]-x, dy = end[1]-y;
    const count = Math.ceil(Math.hypot(dx,dy)/80);
    for (let j=1;j<=count;j++) result.push(point([x+dx*j/count,y+dy*j/count]));
  }
  return result;
}

// Both resort footprints keep the same magenta stroke at any zoom.
export function strokeBoundary(ctx, night, path) {
  ctx.save();
  ctx.lineJoin = 'round';
  for (const [color, width] of [[night ? '#722252ed' : '#fff9fdf5', 4.2],
                                [night ? '#ff9bda' : '#c12888', 2.1]]) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    if (path) ctx.stroke(path);
    else ctx.stroke();
  }
  ctx.restore();
}

// Only a visible name is a link. Leave all adjacent runs and lifts decorative.
export const neighborId = name => name.split(' · ')[0].toLowerCase().replaceAll(' ','-');

export function orientationLayer(data, point, controls) {
  const neighbors = (data.nearby ?? []).map(nearby=>prepare({nearby,roads:[]},point,controls));
  const roads = prepare({roads:data.roads,toward:data.toward},point,controls);
  return {
    neighbors,
    lines(ctx,view,night) {
      if (controls.nearby.checked) for (const n of neighbors) n.lines(ctx,view,night);
      if (controls.roads.checked) roads.lines(ctx,view,night);
    },
    labels(ctx,view,placed,hits=[]) {
      if (controls.nearby.checked) for (const n of neighbors) n.labels(ctx,view,placed,hits);
      if (controls.roads.checked) roads.labels(ctx,view,placed,hits);
    },
  };
}

function prepare(data, point, controls) {
  const roads = data.roads.map(r=>({...r, at:point(r.at), paths:r.paths.map(p=>sample(p,point))}));
  const other = data.nearby;
  const area = other && sample(other.area,point,true);
  const lifts = other?.lifts.map(p=>sample(p,point));
  const center = other && point(other.at);
  const places = other?.places.map(([name,xy,kind])=>({name,at:point(xy),kind}));
  const sign = data.toward && {...data.toward,at:point(data.toward.at),direction:point(data.toward.direction)};

  function lines(ctx, view, night) {
    const {project} = view;
    function trace(points) {
      ctx.moveTo(...project(points[0]));
      for (let i=1;i<points.length;i++) ctx.lineTo(...project(points[i]));
    }
    function stroke(color,width) {
      ctx.strokeStyle=color;
      ctx.lineWidth=width;
      ctx.stroke();
    }
    ctx.save();
    if (other) {
      ctx.beginPath();
      trace(area);
      ctx.closePath();
      ctx.fillStyle=night ? '#a7bad045' : '#586e884f';
      ctx.fill();
      strokeBoundary(ctx, night);
      if (controls.lifts.checked) {
        ctx.beginPath();
        for (const path of lifts) trace(path);
        stroke('#eff5f9bf',3.2);
        stroke('#4e5b69df',1.55);
        ctx.beginPath();
        for (const path of lifts) {
          const [x,y] = project(path[0]);
          ctx.moveTo(x+2.7,y);
          ctx.arc(x,y,2.7,0,Math.PI*2);
        }
        ctx.fillStyle='#5b6573';
        ctx.fill();
        stroke('#f1f5fb',1.1);
      }
    }
    if (roads.length) {
      const scale = Math.max(.76,Math.min(1.32,view.scale*6));
      for (const main of [false,true]) {
        ctx.beginPath();
        for (const r of roads) if (!!r.main===main) for (const p of r.paths) trace(p);
        stroke(night ? '#1a2532cc' : '#404b56bf', (main ? 5.7 : 4.2)*scale);
        stroke(main ? (night ? '#b1bbc5' : '#bdc6ce') : (night ? '#939fa9' : '#dde2e6'), (main ? 3.4 : 2.2)*scale);
      }
    }
    ctx.restore();
  }

  // On the Mountain view the center of Deer Valley is offscreen, even
  // though a wide slice of its western slopes is visible. Anchor to that slice.
  function resortAnchor({project,width,height}) {
    const [x,y] = project(center);
    const top = 75, bottom = height - (height>width ? 150 : 78);
    if (x>66 && x<width-66 && y>top && y<bottom) return [x,y];
    let left=width, right=0, high=bottom, low=top;
    for (const p of area) {
      const [u,v] = project(p);
      if (u<0 || u>width || v<top || v>bottom) continue;
      left=Math.min(left,u); right=Math.max(right,u);
      high=Math.min(high,v); low=Math.max(low,v);
    }
    if (right-left<24 || low-high<24) return;
    return [Math.max(64,Math.min(width-64,(left+right)/2)),(high+low)/2];
  }

  // The active resort always gets first choice of label positions.
  function labels(ctx,view,placed,hits) {
    const {project,scale} = view;
    ctx.save();
    function tag(text,[x,y],style,direction) {
      const anchorY = y;
      if (direction) y += 22; // Fixed signpost below the road, clear of village names.
      const title = style==='resort', road = style==='road', poi = style==='poi';
      ctx.font = (title ? '750 14px' : '650 11px')+' system-ui,sans-serif';
      const dx = ctx.measureText(text).width/2+(direction ? 16 : title ? 16 : 5);
      const dy = title ? 13 : 9;
      if (x+dx<0 || x-dx>view.width || y+dy<0 || y-dy>view.height) return;
      let opacity = 1;
      for (const p of placed) {
        const gap = Math.max(Math.abs(p.x-x)-dx-p.dx-3, Math.abs(p.y-y)-dy-p.dy-2);
        if (gap>=0) continue;
        if (direction) {
          // Fade the sign in place as another label covers it.
          opacity = Math.min(opacity,1-p.opacity*Math.min(1,-gap/8));
        } else if (p.opacity>.4) return;
      }
      if (opacity<=0) return;
      placed.push({x,y,dx,dy,opacity});
      ctx.save();
      ctx.globalAlpha = opacity;
      ctx.translate(x,y);
      if (direction) {
        ctx.beginPath();
        ctx.moveTo(0,anchorY-y); ctx.lineTo(0,-dy);
        ctx.lineWidth=3.5; ctx.strokeStyle='#fff'; ctx.stroke();
        ctx.lineWidth=1.5; ctx.strokeStyle='#414e60'; ctx.stroke();
      }
      if (poi) {
        ctx.lineWidth=3.6;
        ctx.strokeStyle='#f5f9ff';
        ctx.strokeText(text,0,0);
        ctx.fillStyle='#465464';
      } else {
        ctx.beginPath();
        ctx.roundRect(-dx,-dy,dx*2,dy*2,title ? 8 : 5);
        ctx.fillStyle=road ? '#f0f3f6f5' : '#414e60f2';
        ctx.fill();
        ctx.lineWidth=1.25;
        ctx.strokeStyle=road ? '#74808b' : '#e4edf6';
        ctx.stroke();
        ctx.fillStyle=road ? '#344351' : '#fff';
      }
      if (direction) {
        const [u,v] = project(direction);
        ctx.save();
        ctx.translate(10-dx,0);
        ctx.rotate(Math.atan2(v-anchorY,u-x));
        ctx.beginPath();
        ctx.moveTo(-5,0);ctx.lineTo(5,0);ctx.moveTo(1,-4);ctx.lineTo(5,0);ctx.lineTo(1,4);
        ctx.lineWidth=1.7;ctx.stroke();
        ctx.restore();
        ctx.translate(6,0);
      }
      if (title || direction) {
        const name = title ? other.name : sign.name;
        if (opacity>.55) hits.push({x,y,w:dx*2,h:dy*2,angle:0,
          r:{kind:'neighbor',id:neighborId(name),name,center:title ? center : sign.direction,sign:!!direction}});
        if (title) {
          ctx.beginPath();
          ctx.moveTo(dx-13,-4); ctx.lineTo(dx-9,0); ctx.lineTo(dx-13,4);
          ctx.lineWidth=2; ctx.strokeStyle='#d5ecff'; ctx.stroke();
          ctx.translate(-5,0);
        }
      }
      ctx.fillText(text,0,0);
      ctx.restore();
      return true;
    }
    if (other) {
      const anchor = resortAnchor(view);
      if (anchor) {
        ctx.font='750 14px system-ui,sans-serif';
        const edge = 20+ctx.measureText(other.name).width/2;
        anchor[0] = Math.max(edge, Math.min(view.width-edge,anchor[0]));
        for (const offset of [0,-30,30]) {
          const y = anchor[1]+offset;
          if (y<75 || y>view.height-(view.height>view.width ? 150 : 78)) continue;
          if (tag(other.name,[anchor[0],y],'resort')) break;
        }
      }
      for (const p of places) {
        const hotel = p.kind==='hotel';
        if (hotel && !controls.hotels.checked) continue;
        const [x,y] = project(p.at);
        if (placed.some(p=>Math.abs(p.x-x)<p.dx+4 && Math.abs(p.y-y)<p.dy+4)) continue;
        ctx.beginPath(); ctx.arc(x,y,3,0,2*Math.PI);
        ctx.fillStyle='#fafcff'; ctx.fill();
        ctx.lineWidth=1.7;ctx.strokeStyle='#475666';ctx.stroke();
        if (scale>(hotel ? .13 : .046)) tag(p.name,[x,y-13],'poi');
      }
    }
    if (roads.length) {
      // The sign and arrow belong to one stretch of I-70. Let it pan off
      // screen instead of seeking the next unobstructed point on the road.
      if (sign) tag('I-70 · '+sign.name,project(sign.at),'direction',sign.direction);
      for (const r of roads) if ((!sign || !r.main) && (r.main || scale>.075)) tag(r.name,project(r.at),'road');
    }
    ctx.restore();
  }
  return {name:other?.name,area,center,lines,labels};
}
