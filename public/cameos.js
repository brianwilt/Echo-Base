// Small cutout figures. All poses share the same boot line (y=29).
const ink = '#101b30', white = '#fffdf2', red = '#ff3845';
const party = ['pack','blue','teal','camo','sage'];
const proportions = [1,.78,.74,.69,.96];


export function defineCameos(defs,svg) {
  function pose(name,paint) {
    const symbol = svg('symbol',{id:'sprite-'+name,viewBox:'0 0 32 32'});
    const path = (d,fill,stroke=ink,width=1.05) => symbol.append(svg('path',{
      d,fill,stroke,'stroke-width':width,'stroke-linejoin':'round','stroke-linecap':'round',
    }));
    const detail = (d,fill) => path(d,fill,'none');
    symbol.append(svg('ellipse',{cx:16,cy:29,rx:12,ry:1.5,fill:'#102e58',opacity:.32}));
    paint(path,detail,symbol);
    defs.append(symbol);
  }
  function curls(transform) {
    // Charcoal ears, silver curls, a white blaze and a nose over a pink tongue.
    const group = svg('g',{transform});
    const mark = (d,fill,stroke='none') => group.append(svg('path',{d,fill,stroke,'stroke-linejoin':'round'}));
    mark('M1 6V3h2V1h3V0h5v1h3v2h2v3h1v5h-3v2H4v-2H1V9H0V6z','#353d4b',ink);
    mark('M2 5V3h2V2h3V1h3v2H6v1H4v2zm10-2h2v2h-2zm2 4h2v3h-2z','#85929d');
    mark('M6 8h2V5h2v2h2v1h2v4h-2v2H7v-1H5V9h1z',white);
    mark('M4 5h3v2H4zm7 0h2v2h-2zM8 8h4v2H8zm0 3h4v3H8z',ink);
    mark('M5 5h1v1H5zm6 0h1v1h-1z',white);
    mark('M9 12h2v2H9z','#ff8190');
    return group;
  }

  for (const kit of party) {
    const adult = kit==='pack' || kit==='sage';
    const helmet = adult ? '#252a38' : kit==='teal' ? '#00c5b8' : '#009cf1';
    const shell = adult ? '#abcea8' : '#96d3ff';
    const shade = adult ? '#708b69' : '#5297d6';
    for (const action of ['ski','cocoa','wave',...(kit==='pack' ? ['passenger'] : [])]) {
      const skiing = action==='ski' || action==='passenger';
      pose(kit+'-'+action,(path,detail,symbol)=>{
        if (skiing) {
          path(adult ? 'M3 26l23 1 3-2-1 3H5zM2 29l25 1 3-2-1 3H5z' :
            'M2 25l24 2 3-2-1 4L3 27zM2 30l23-3 4 1-25 4z',adult ? '#d1e0e0' : '#24bdec');
          if (adult) path('M4 26l6-10m13 10 1-11','none',ink,.85);
        }
        // Longer legs and a separate bent knee keep the downhill pose readable.
        path(skiing ? 'M13 17h7l3 4-2 5h-3l1-4-2-2-2 3-1 5h-3l1-6z' :
          'M13 17h7l1 9h-3l-2-6-2 8h-3z','#29304a');
        if (kit==='camo') detail('M13 19h3v2h-2v2h-2zm5 0h2l2 3h-3zm-7 6h3v2h-3zm8-2h2v2h-2z',white);
        path('M11 26h3l2 2v1h-6zM18 25h3l2 2v1h-6z','#19243a');
        detail('M11 27h2v1h-2zm8-1h2v1h-2z',white);
        if (kit==='pack') {
          path('M9 9h6v9H8l-1-4z','#394455');
          detail('M8 13h3v2H8z','#869caf');
        }
        path('M12 11l2-3h6l2 3-2 7h-8z',shell);
        detail('M12 11l2-2h6l2 2z',adult ? '#d4e4c0' : '#f0fbff');
        detail('M13 12h1v4h6v2h-7zM18 11h1v5h-1z',shade);
        if (kit==='pack') detail('M14 10h1v3h5v-3h1v4h-7z','#27323b');
        path('M13 10l-3 3-2 4 3 1 4-6z',shell);
        path('M8 16l3 1-1 3H7z',ink);
        const wave = action==='wave';
        path(wave ? 'M21 10l2 2 1-6h3l-1 9-3 1-4-4z' :
          'M21 10l2 3 2-1 1 3-4 2-3-5z',shell);
        if (!adult && kit!=='teal') detail('M10 13l3 1-1 2-3-1zm10-1 2 3 2-1-2-3z',red);
        path(wave ? 'M24 7V3h3v4z' : 'M24 12h3v4h-3z',ink);
        if (action==='cocoa') {
          path('M23 13h5l-1 4h-3z','#ed5346');
          detail('M23 13h5v1h-5zm1-2V9h1v2zm3-1V7h1v3z',white);
        }
        path('M13 4l2-3h6l2 3v4l-2 2h-6l-2-2z',helmet);
        detail('M14 4l2-2h4v1h-4l-1 1z',adult ? '#798798' : '#96f7ff');
        path('M13 5l10-1v3l-2 2-2-1-3 1-2-1z',adult ? (kit==='pack' ? '#343346' : '#b47187') : '#ffcb2a');
        detail('M15 6h3l-2 2h-1zM21 5h1l-1 2h-1z',adult ? '#a6d6e9' : '#fffaa3');
        if (!adult) detail('M18 6h2l-2 2h-2z','#00c9cf');
        if (action==='passenger') {
          detail('M5 9h7l-2 5z',red);
          path('M6 12h6v2H6z','#64758a');
          symbol.append(curls('translate(3 3) scale(.55)'));
        }
      });
    }
  }

  for (const step of [0,1]) {
    for (const activity of ['ski','play']) {
      pose('doodle-'+activity+step,(path,detail,symbol)=>{
        if (activity==='ski') path('M1 26h26l3-2-1 4H3zM3 29h24l4-2-2 4H5z','#f04b49');
        path(step ? 'M8 19L1 15v-5h3l2 5 4 1z' : 'M9 19l-7 1-1-4 6-1z','#515868');
        path('M5 18l4-4h9l3-5 6 6-2 8H8z','#424954');
        path('M7 21h4l1 7H6zm11 0h5l2 7h-6z','#454e5a');
        detail('M6 25h5v3H6zm13-1h5v4h-5zm-2-10h7l-2 9h-4z',white);
        path('M14 13h13l-6 8z',red);
        detail('M16 15h9v1h-9zm4-1h2v5h-2z','#902442');
        symbol.append(curls('translate(12 '+(step ? 1 : 2)+')'));
      });
    }
    pose('patrol-sled-'+step,(path,detail)=>{
      path('M2 22h16v5H4z','#26334a');
      detail(step ? 'M4 25h3v2H4zm5 0h3v2H9z' : 'M6 25h3v2H6zm5 0h3v2h-3z','#7694ad');
      path('M22 23l3 5M17 28h11l3-2','none',ink,1.8);
      path('M2 16h9l5 3 6-6 6 3 2 6-6 2H3z','#dc1f38');
      path('M21 15l-2-6h4l4 6z','#68d5ef');
      detail('M25 17h3l1 3h-4z','#ffed88');
      path('M7 15l4-4 6 1 3 7-6 2-6-2z',red);
      path('M12 18l5-1 3 5-4 1zM15 12l3 2h4v2h-6z','#243148');
      path('M10 8l2-3h5l2 3v4h-8z','#eb3946');
      path('M13 8h7v3h-6z','#7ee6ff');
      detail('M10 13h2v2h2v2h-2v2h-2v-2H8v-2h2zM3 18h4v2H3z',white);
      detail(step ? 'M0 22h2v2H0zm2 6h3v1H2z' : 'M0 25h3v1H0zm1-5h2v1H1z','#dbfaff');
    });
  }
}

// Pick one real meadow lane, independent of the viewport. Reuse the existing
// projected samples and animation clock, including when the camera moves.
export function createCameos(layer,svg,terrain,isOpen,pointOn,place,visible) {
  const patio = terrain.parkCity ? [-2390,2705] : [-1206,-22];
  const meadow = terrain.routes.find(r=>r.feature.item.name===(terrain.parkCity ? 'Mellow Moose' : 'Aspen Meadows') && r.track===1);
  const skiing = () => meadow && isOpen(meadow.feature,'trails');
  const patrolRuns = new Set(terrain.parkCity ? ['Bonanza','Mellow Moose','Homerun (Lower)','Chicane','Georgeanna','Silver Skis','Pine Draw'] : ['Hart Prairie','Agassiz','Logjam','Lodge Run','Wild Turkey','Rattlesnake','Lower Northstar']);
  const routes = terrain.routes.filter(r=>r.type==='trails' && patrolRuns.has(r.feature.item.name));
  const family = svg('g',{'data-group':'family'});
  const actor = kind=>svg('use',{width:64,height:64,'data-sprite':kind});
  const people = party.map(kit=>svg('use',{width:64,height:64,'data-sprite':'family','data-kit':kit}));
  const pup = actor('bernedoodle');
  family.append(...people);
  const patrol = [actor('snowmobile'),actor('snowmobile')];
  const start = performance.now();
  const lap = 14500;
  let runs = [], slope, patioCenter, gathering;
  const project = xy => {
    const [x,y] = terrain.position(xy);
    return {x,y};
  };
  function update() {
    slope = skiing();
    family.dataset.scene = slope ? 'meadow' : 'lodge';
    if (!slope) {
      patioCenter = project(patio);
      gathering = people.map((_,i)=>project([patio[0]+(i%2 ? 5 : -5),patio[1]+(2-i)*21]));
    }
    runs = routes.filter(r=>isOpen(r.feature,'trails'));
  }
  function anchor() {
    if (!skiing()) return patio;
    return meadow.points[Math.floor(meadow.points.length*.48)];
  }
  function clear() {
    family.remove();
    for (const sled of patrol) sled.remove();
  }

  function drawFamily(time) {
    const cycle = time/lap+.38;
    const lapNumber = Math.floor(cycle);
    const t = cycle-lapNumber;
    const riding = slope && lapNumber%2===0;
    const lead = .42+t*.32;
    const {x,y} = slope ? pointOn(meadow,lead-.11) : patioCenter;
    if (!visible({x,y},70)) { family.remove(); return; }
    if (!family.parentNode) layer.append(family);
    if (riding) pup.remove();
    else if (!pup.parentNode) family.append(pup);

    family.setAttribute('opacity',slope ? Math.min(1,t*70,(1-t)*70) : 1);
    const beat = time/1000;
    for (let i=0;i<people.length;i++) {
      const person = people[i];
      if (slope) {
        const p = pointOn(meadow,lead-i*.055);
        const turn = Math.sin(beat*1.85-i*.88);
        const lane = (i%2 ? 6 : -6) + turn*4;
        const length = Math.hypot(p.dx,p.dy) || 1;
        p.x += lane*p.dy/length;
        p.y -= lane*p.dx/length;
        const action = riding && i===0 ? 'passenger' : 'ski';
        place(person,party[i]+'-'+action,p,Math.abs(p.dx)>Math.abs(p.dy) ? Math.sign(p.dx) : turn>0 ? 1 : -1,
          turn*8,undefined,0,proportions[i]);
        if (!riding && i===0) {
          // The dog passes the leader with a little hop on each turn.
          const skip = Math.max(0,Math.sin(beat*3));
          place(pup,'doodle-ski'+(Math.floor(beat*6)%2),
            {x:p.x+11,y:p.y+7+4*turn-skip*4},1,-skip*12,undefined,0,.55);
        }
      } else {
        const wave = Math.sin(beat*1.8-i*1.26)>.52;
        const hop = wave && i>0 && i<4 ? Math.max(0,Math.sin(beat*6-i))*1.8 : 0;
        const {x:px,y:py} = gathering[i];
        place(person,party[i]+(wave ? '-wave' : '-cocoa'),{x:px,y:py-hop},i<3 ? 1 : -1,
          wave ? -5 : 0,undefined,0,proportions[i]*.76);
      }
    }
    if (!slope) {
      const phase = beat*1.4;
      place(pup,'doodle-play'+(Math.floor(beat*6)%2),
        {x:x+Math.sin(phase)*13,y:y+10-Math.abs(Math.sin(phase*4))*1.6},
        Math.cos(phase)>0 ? 1 : -1,0,undefined,0,.44);
    }
  }

  function drawPatrol(time) {
    // Two patrol circuits, offset so they never share a trail. The runners
    // follow the uphill tangent and the track stays to one side of the line.
    for (const [i,sled] of patrol.entries()) {
      const circuit = time/38000+.25+i*.5;
      const t = (circuit%1)/.82;
      const route = runs.length && runs[(Math.floor(circuit)+i*Math.floor(runs.length/2))%runs.length];
      if (!route || (i && runs.length<4) || t>=1) { sled.remove(); continue; }
      const p = pointOn(route,.97-.94*t);
      if (!visible(p,20)) { sled.remove(); continue; }
      if (!sled.parentNode) layer.append(sled);
      const length = Math.hypot(p.dx,p.dy) || 1;
      p.x += 6*p.dy/length;
      p.y -= 6*p.dx/length;
      sled.setAttribute('data-run',route.feature.item.name);
      sled.setAttribute('opacity',Math.min(1,t*18,(1-t)*18));
      place(sled,'patrol-sled-'+(Math.floor(time/140)%2),p,p.dx>0 ? -1 : 1,
        Math.max(-18,Math.min(18,-p.dy/length*18))* (p.dx>0 ? -1 : 1),undefined,0,1.28);
    }
  }

  function draw(now) {
    const time = Math.max(0,now-start);
    drawPatrol(time);
    drawFamily(time);
  }
  return {draw,update,clear,anchor,meadow};
}
