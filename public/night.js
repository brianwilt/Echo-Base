import {largeMap,zone,origin} from './resort.js?v=142';
// NOAA solar equations with the resort's current UTC offset.
// Use the resort's calendar day even if the phone is in another time zone.
export function snowbowlSunlight(date) {
  const minute = 60000, day = 1440 * minute, offset = largeMap ?
    ((date.getUTCHours()-Number(new Intl.DateTimeFormat('en-GB',{timeZone:zone,hour:'2-digit',hourCycle:'h23'}).format(date))+36)%24-12)*60 : 7*60;
  const midnight = Math.floor((date - offset*minute)/day)*day + offset*minute;
  const rad = Math.PI/180, latitude = origin[1]*rad, longitude = origin[0];
  function events(start) {
    const year = new Date(start).getUTCFullYear();
    const jan1 = Date.UTC(year,0,1);
    const phase = 2*Math.PI*(start - offset*minute - jan1)/(Date.UTC(year+1,0,1)-jan1);
    const {cos,sin} = Math;
    const equation = 229.18*(.000075 + .001868*cos(phase) - .032077*sin(phase)
      - .014615*cos(2*phase) - .040849*sin(2*phase));
    const declination = .006918 - .399912*cos(phase) + .070257*sin(phase)
      - .006758*cos(2*phase) + .000907*sin(2*phase) - .002697*cos(3*phase) + .00148*sin(3*phase);
    const halfDay = 4/rad*Math.acos((cos(90.833*rad) - sin(latitude)*sin(declination)) /
      (cos(latitude)*cos(declination)));
    const noon = 720 - 4*longitude - equation - offset;
    return {rise:start + Math.round(noon-halfDay)*minute, set:start + Math.round(noon+halfDay)*minute};
  }
  const {rise,set} = events(midnight);
  if (date < rise) return {night:true, next:rise};
  if (date < set) return {night:false, next:set};
  return {night:true, next:events(midnight+day).rise};
}

// These sky layers live behind the map markings. The 2D silhouette follows
// the painting in print coordinates. In 3D the mesh itself hides the sky.
const skyline = 'M-603 -889 H1949 V260 L1250 246 1160 243 1120 230 1082 229 1060 217 1043 222 1016 210 944 226 920 216 860 174 795 138 750 106 712 74 691 64 680 50 655 34 644 28 621 46 578 62 556 62 502 83 455 94 417 83 390 94 362 88 351 103 327 110 302 125 229 130 193 105 158 129 107 138 48 157 0 170 -603 265Z';

function sky(svg, painted) {
  const id = painted ? 'print' : 'relief';
  const layer = svg(painted ? 'g' : 'svg', {class:'night-sky','aria-hidden':'true'});
  const defs = svg('defs');
  layer.append(defs);
  const gradient = (name, type, attrs, stops) => {
    const fill = svg(type,{id:id+name,...attrs});
    for (const [offset,color,opacity=1] of stops) {
      fill.append(svg('stop',{offset,'stop-color':color,'stop-opacity':opacity}));
    }
    defs.append(fill);
    return 'url(#'+id+name+')';
  };
  const fill = gradient('dusk','linearGradient',painted ?
    {gradientUnits:'userSpaceOnUse',x1:0,x2:0,y1:-185,y2:251} : {x1:0,x2:0,y1:0,y2:.39},[
    [0,'#060e27'],[.36,'#13274c'],[.71,'#395186'],[1,'#b99abb'],
  ]);
  if (painted) {
    layer.append(svg('rect',{x:-603,y:-889,width:2552,height:2708,fill:'#091942',opacity:.49}));
    const clip = svg('clipPath',{id:'painted-ridge'});
    clip.append(svg('path',{d:skyline}));
    defs.append(clip);
  } else {
    layer.id = 'relief-sky';
    layer.setAttribute('preserveAspectRatio','none');
  }
  const stars = svg('g', painted ? {'clip-path':'url(#painted-ridge)'} : {});
  layer.append(stars);
  stars.append(svg('rect',painted ? {x:-603,y:-889,width:2552,height:1200,fill} : {width:'100%',height:'100%',fill}));
  let seed = 157;
  const random = () => (seed = seed*16807 % 2147483647)/2147483647;
  // A fixed star field stays still during a pan. Group faint stars into paths.
  for (let i=0;i<3;i++) {
    const count = (painted ? 1550 : 2200)/[1,4,19][i];
    const radius = [.88,1.4,1.7][i];
    let d = '';
    for (let j=0;j<count;j++) {
      const x = Math.round(painted ? -603+random()*2552 : random()*2200);
      const y = Math.round(painted ? -889+random()*1140 : random()*1200);
      d += 'M'+x+' '+y+(i===2 ? 'l.65 2.6 2.3 .5 -2.3 .5 -.65 2.6 -.65 -2.6 -2.3 -.5 2.3 -.5Z' :
        'h'+radius+'v'+radius+'h-'+radius+'Z');
    }
    stars.append(svg('path',{d,fill:'#f3f8ff',opacity:[.67,.91,.95][i]}));
  }
  const glow = gradient('moonlight','radialGradient',{},[
    [0,'#fffad9',.55],[.3,'#dceaff',.27],[.64,'#aecfff',.09],[1,'#92bcff',0],
  ]);
  const lunar = gradient('moon','radialGradient',{cx:'.32',cy:'.3',r:'.75'},[
    [0,'#fffff6'],[.8,'#fff2cd'],[1,'#eedebc'],
  ]);
  const moon = svg('g',{class:'moon'});
  moon.append(svg('circle',{r:77,fill:glow}),svg('circle',{r:18,fill:lunar}));
  for (const [cx,cy,r] of [[-8,-6,4],[-2,-9,2],[-11,2,1.8],[3,7,3.5],[8,4,2.1],[-3,12,1.5]]) {
    moon.append(svg('circle',{cx,cy,r,fill:'#bdb39c',opacity:.24}));
  }
  moon.append(svg('path',{d:'M-2 -17.9 A18 18 0 0 1 3 17.75 C18 11 16 -10 -2 -17.9',fill:'#8c90a9',opacity:.36}));
  stars.append(moon);
  if (painted) moon.setAttribute('transform','translate(808 46) scale(1.13)');
  else {
    const resize = () => {
      const {clientWidth:w,clientHeight:h} = layer.parentElement;
      if (!w || !h) return;
      layer.setAttribute('viewBox','0 0 '+w+' '+h);
      const portrait = w<h;
      moon.setAttribute('transform','translate('+w*(portrait ? .79 : .41)+' '+h*(portrait ? .066 : .044)+') scale('+Math.min(1,w/490,h/850)+')');
    };
    new ResizeObserver(resize).observe(document.querySelector('#terrain-view'));
  }
  if (painted) {
    const glow = gradient('windows','radialGradient',{},[
      [0,'#ffb849',.55],[.36,'#ffad3d',.31],[1,'#ffbb5d',0],
    ]);
    // Window rows follow the painted façades of Agassiz, Hart and Fremont.
    for (const [x,y,angle,count] of [[730,555,-6,9],[766,628,-16,9],[848,602,13,6]]) {
      const row = svg('g',{transform:'translate('+x+' '+y+') rotate('+angle+')'});
      row.append(svg('ellipse',{cy:1.1,rx:count*2.45,ry:count*1.52,fill:glow}));
      for (let i=0;i<count;i++) row.append(svg('rect',{
        x:(i-count/2)*1.85,y:-.8,width:1.2,height:1.65,rx:.16,
        fill:i%3 ? '#ffedaa' : '#ffb349',
      }));
      layer.append(row);
    }
  }
  return layer;
}

export function installSky(svg, painted = true) {
  if (painted) document.querySelector('#terrain').append(sky(svg,true));
  document.querySelector('#terrain-view').prepend(sky(svg,false));
}

// Original 32-pixel characters. Draw each pose once, then reuse it in both maps.
export function defineNightSprites(defs,svg) {
  const ink = '#131f34', snow = '#fff9df', shadow = '#6597bb';
  function pose(name,step,draw) {
    const frame = svg('symbol',{id:'sprite-'+name+'-'+step,viewBox:'0 0 32 32'});
    const path = (d,fill,stroke=ink,width=1.25) =>
      frame.append(svg('path',{d,fill,stroke,'stroke-width':width,'stroke-linejoin':'round'}));
    const patch = (d,fill) => path(d,fill,'none');
    frame.append(svg('ellipse',{cx:16,cy:29,rx:11,ry:1.5,fill:'#1b376a',opacity:.27}));
    draw(path,patch,step);
    // Keep the small animals legible against dark aerial imagery.
    const edges = [...frame.querySelectorAll('path')].filter(p=>p.getAttribute('stroke')===ink);
    frame.prepend(...edges.map(p=>svg('path',{d:p.getAttribute('d'),fill:'none',
      stroke:'#f5fbff','stroke-width':4,'stroke-linejoin':'round'})));
    defs.append(frame);
  }
  // Both beats of the DJ animation share an outfit for the whole session.
  const djKits = [
    ['#ff499f','#56ffdf','#9d77ff'], ['#ff9135','#88ecff','#ff4775'],
    ['#27dcb4','#ffdb52','#2589ff'], ['#886dff','#a2ff56','#ff9654'],
  ];
  const [jacket,neon,beanie] = djKits[Math.floor(Math.random()*djKits.length)];
  for (const step of [0,1]) {
    pose('dj',step,(path,patch)=>{
      const vinyl = '#181535';
      // Headphones, a pom-pom beanie and a hand on the mixer.
      path('M8 21v-5l5-3h7l4 4v4z',jacket);
      path(step ? 'M8 18l-5-4v-4h3v2l5 3z' : 'M9 15l-4 4 3 3 4-4z',jacket);
      path(step ? 'M3 11V7h3v4z' : 'M5 19h4v3H5z',snow);
      path('M10 8h12v5l-3 3h-6l-3-3z','#f7ae72');
      path('M10 8h12v4H10z',vinyl);
      patch('M12 9h3v2h-3zM17 9h3v2h-3z',neon);
      path('M9 8V6l4-3h6l4 3v2zM14 3V1h4v2z',beanie);
      path('M7 9h3v5H7zM22 9h3v5h-3z',neon);
      // Twin decks and a little spectrum display on the front of the booth.
      path('M2 19h28v10H2z',vinyl);
      path('M1 18h30v4H1z','#67628d');
      for (const x of [8,24]) {
        path('M'+(x-4)+' 19h8v2h-8z',ink);
        patch('M'+(x-1)+' 19h2v1h-2z',neon);
      }
      path(step ? 'M21 17h4v3h-4z' : 'M17 17h4v3h-4z',snow);
      for (let i=0;i<8;i++) {
        const h = 1+(i*3+step*2)%5;
        patch('M'+(5+3*i)+' 28v-'+h+'h2v'+h+'z',i%2 ? neon : jacket);
      }
    });
    pose('pajamas',step,(path,patch)=>{
      const red = '#db344d', wool = '#fff0d7';
      // Bunny slippers and alternating steps.
      for (const x of [step ? 8 : 10, step ? 18 : 16]) {
        path('M'+x+' 22h6v5h2v2h-8z',red);
        path('M'+x+' 27h4v-2h1v1h2v-1h1v2h1v3h-9z','#ff9fa9');
        patch('M'+(x+6)+' 27h1v1h-1z',ink);
      }
      path('M9 13h13l2 4v6h-2v2H10v-1H8v-7z',red);
      patch('M9 16h14v2H9zM9 20h14v2H9zM11 24h10v1H11z',wool);
      path('M10 15H7l-2 3v5h4v-3h2z',red);
      patch('M6 19h4v2H6z',wool);
      path('M5 22h4v3H5zM23 17h4v4h-4z',snow);
      path('M10 7h12l2 3v4l-3 2h-2v1h-7v-2H9v-2H7v-3h2z',snow);
      path('M14 9h9v5h-2v1h-6v-1h-2v-4z','#76cfeb');
      patch('M15 11h3v1h-3zM20 11h3v1h-3zM18 13h2v1h-2z',ink);
      path('M5 8V5l4-2h4V2h5v1h3v2h2v3H10V6H8v2z',red);
      patch('M12 3h3v2h-3zM16 5h3v2h-3z',wool);
      path('M9 7h15v3H9zM3 7h4v4H3z',snow);
    });
    pose('waddle',step,(path,patch)=>{
      const orange = '#ff982b';
      path(step ? 'M9 25h6v4H7zM17 25h6v3h-6z' : 'M10 25h5v3H9zM17 25h5l3 4h-8z',orange);
      path('M7 22l3-12 3-4h7l4 4v5l2 8-4 3H11z','#223054');
      patch('M12 23l3-7-1-4 3-2h5v6l2 7-3 2h-7z',snow);
      path('M8 16l-5 5 3 1 5-4zM22 13h6l-5 3z',orange);
      path('M9 12l1-4 4-3h6l4 4v2z','#38cebc');
      path('M10 10h9v4h-9z','#387f98');
      patch('M14 11h4v2h-4zM20 11h2v2h-2z',ink);
      path('M11 17l-3 6h3l4-5z','#263956');
    });
    pose('bernard',step,(path,patch)=>{
      const chestnut = '#bb542a', ear = '#703727';
      // White blaze, floppy ears and a little oak keg on a red collar.
      path(step ? 'M7 21h4v8H6zM15 21h3l5 7h-5z' :
        'M7 21h4l4 7h-5zM15 21h4l-1 8h-5z','#beaa98');
      path(step ? 'M7 17L2 11v5l4 5z' : 'M7 19l-5-4 1 6 4 1z',snow);
      path('M5 18l4-4h8l3-4h5v10l-5 5H7z',snow);
      patch('M6 19l3-4h6v4l-3 3H7z',chestnut);
      path(step ? 'M6 21h4l3 6v2H9zM17 22h4v7h-6z' :
        'M6 21h4l-2 8H4zM17 22h3l4 7h-5z',snow);
      path('M16 10l3-4h7l3 4v4l2 1-1 3H19z',chestnut);
      path('M17 8l-4 3v6h4l3-8z',ear);
      patch('M23 7h2l1 6h4v4h-8v-4h2z',snow);
      patch('M21 10h2v2h-2zM27 10h1v2h-1zM28 13h3v2h-3z',ink);
      path('M17 17h10v3H17z','#ee3448');
      path('M17 21l2-2h8l2 2v4l-2 1h-8l-2-2z','#d28943');
      patch('M19 20h8v1h-8z','#ffcb72');
      patch('M19 20h1.5v6H19zM25 20h1.5v6H25z',ink);
    });
    pose('bear',step,(path,patch)=>{
      const fur = '#3d3740';
      path(step ? 'M8 21h4l3 8H9zM19 19h4l-1 9h-5z' : 'M8 20h4l-2 8H5zM18 20h4l4 8h-5z','#211e2c');
      path('M3 18l3-4h4v-2h7l3 2h2v-3h3v3l3 2v3h3v3l-3 2h-5l-2-2h-2v2H8l-4-2z',fur);
      patch('M5 18l3-3h4v-2h5v2h-4v1H9v2z','#71616a');
      path(step ? 'M5 20h5l-2 7h2v2H4zM17 20h4l2 7h2v2h-6z' :
        'M5 20h5l2 7h2v2H8zM17 20h4l-2 7h2v2h-6z',fur);
      path('M19 16v-4h3v3',fur);
      patch('M24 20h6v2h-2v1h-4z','#e3aa74');
      patch('M24 17h2v2h-2z',snow);
      patch('M29 19h2v2h-2zM25 17h1v2h-1z',ink);
    });
    pose('deer',step,(path,patch)=>{
      const fur = '#bc723b';
      path(step ? 'M8 20l4 8h2M17 20l-3 8h2' : 'M8 20l-3 8h2M17 20l4 8h2','none','#543425',2);
      path(step ? 'M9 20l-2 4-4 5h2M16 20l2 4 5 5h2' : 'M6 20l5 9h2M18 20l-3 9h2','none',ink,2.5);
      path('M4 17l4-2h9l4-6h4l2 3h3v3h-6l-3 5-4 2H7l-3-2z',fur);
      patch('M7 20h10l3-1-3 2H8zM21 16l3-4 2 2h-3l-2 5zM5 17h3v3H5z',snow);
      path('M4 19l-2-4 4 1 1 2',snow);
      path('M22 10l-5-3 1 4 4 1M24 10l3-4 1 3-3 3',fur);
      path('M22 10l-2-4h-3V3m3 3V2m4 8 1-5h3V2m-3 3V1','none','#603720',1.55);
      patch('M24 11h1.6v1.6H24zM28 12h2v2h-2z',ink);
    });
    pose('fox',step,(path,patch)=>{
      path('M13 22L7 18H1l4 5 7 2z','#8c8793');
      patch('M2 19h4l-1 3z',ink);
      path(step ? 'M13 22l-3 7h2M21 22l4 7h2M16 22l2 6M23 22l-4 6' :
        'M13 22l3 7h2M21 22l-1 7h2M16 22l-4 6M23 22l4 6','none',ink,2);
      path('M10 22l4-4h6l2-2-1-5 4 3 3-3v6l3 2-3 2h-3l-3 4H12z','#d86629');
      patch('M11 22l3-3h7l2-2-1-3 3 3-2 3-6 1-4 2z','#9ba8b9');
      patch('M14 23h7l2-3 2-2 4 2h-4l-3 4h-8z',snow);
      patch('M25 16h2v2h-2zM29 18h2v2h-2z',ink);
    });
  }
}

// A pair of anchors for each clearing, in map points and in terrain metres.
const habitats = [
  ['pajamas',638,440,-195,-57], ['deer',523,361,353,74],
  ['bear',735,351,275,-362], ['fox',498,502,-428,209],
  ['deer',683,532,-780,97], ['bear',849,463,-814,-434],
  ['bernard',779,651,-1348,-52], ['fox',593,752,-1390,275],
  ['deer',936,531,-1040,-590], ['bear',449,628,-1020,367],
  ['fox',555,236,919,-99], ['deer',689,261,688,-411],
  ['bear',431,413,125,303], ['fox',782,403,-242,-473],
  ['penguin',712,744,-1432,222],
];

function mountainHabitats(terrain) {
  const sites = [];
  const species = ['deer','fox','bear','deer','bernard'];
  for (const route of terrain.routes) {
    if (route.type !== 'trails' || route.track !== undefined) continue;
    const [x,y] = route.points[Math.floor(route.points.length/2)];
    if (sites.some(site => Math.hypot(x-site[3],y-site[4]) < 780)) continue;
    const kind = sites.length === 0 ? 'pajamas' : sites.length === 1 ? 'penguin' : species[sites.length % species.length];
    sites.push([kind,0,0,x+36,y-34]);
  }
  return sites;
}

export function nightWalkers(layer,svg,terrain,place,visible) {
  // Distribute wildlife along each resort's own slopes. Keep a single
  // yeti and penguin family, even across the two sides of Park City.
  const sites = largeMap && terrain ? mountainHabitats(terrain) : habitats;
  const animals = sites.flatMap(([kind,x,y,east,north])=>
    Array.from({length:kind==='penguin' ? 3 : 1},(_,index)=>({
      index,kind,x,y,ground:[east,north],phase:Math.random()*Math.PI*2,
      speed:kind==='fox' ? .54 : kind==='bear' ? .21 : .32,
      node:svg('use',{width:64,height:64,'data-sprite':kind==='pajamas' ? 'yeti' : kind,'data-night':kind}),
    })));
  function clear() {
    for (const {node} of animals) node.remove();
  }
  function draw(now) {
    for (const a of animals) {
      const [x,y] = terrain ? terrain.position(a.ground) : [a.x,a.y];
      if (!visible({x,y},30)) { a.node.remove(); continue; }
      if (!a.node.parentNode) layer.append(a.node);
      if (a.kind==='penguin') {
        // Follow the leader across Aspen Meadows, sliding on the fast leg.
        const t = now/1000*.68-a.index*.28;
        const step = Math.floor(t*9)&1;
        const slide = Math.cos(t)>.63;
        const point = {x:x+Math.sin(t)*22, y:y+a.index*7+Math.sin(t)*4-step*.65};
        place(a.node,slide ? 'penguin' : 'waddle-'+step,point,
          Math.cos(t)>0 ? 1 : -1,slide ? 0 : step ? 8 : -8);
        continue;
      }
      const t = a.phase + now/1000*a.speed;
      const step = Math.floor(Math.sin(t)*10) & 1;
      const point = {x:x+Math.sin(t)*19,y:y+Math.sin(t*2)*2-step*.5};
      place(a.node,a.kind+'-'+step,point,Math.cos(t)>0 ? 1 : -1);
    }
  }
  return {draw,clear};
}
