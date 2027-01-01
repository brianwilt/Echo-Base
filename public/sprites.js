import {layoutCables, cableRide} from './lift-spacing.js?v=163';
import {resort} from './resort.js?v=163';
import {createCameos, defineCameos} from './cameos.js?v=163';
import {defineNightSprites, nightWalkers} from './night.js?v=163';
const skiersOnly = resort === 'deer-valley' || resort === 'alta';

const carpetRoutes = new Set(['Little Spruce', 'Big Spruce', 'Sunshine']);
const clearings = [[628, 487], [846, 452], [583, 693], [607, 211]];
const downhillSpeed = {green: 8, blue: 14, black: 22, expert: 24};
const trailHalfWidth = {green: 7.6, blue: 8.2, black: 6.3, expert: 5.1};
const trailWidthOverrides = {'Lodge Run': 11, 'Logjam': 9.5, 'Midway Catwalk': 3.5, 'Round Up': 5};
const cellSize = 64;
const personSize = 13.5;
// The drawn figures occupy different fractions of their 64px cells.
// A Saint Bernard fills 48px vs 55px for a standing guest. At .60 of
// the guest's scale, its head reaches just over half the guest's height.
const lodgeScale = .73;
const wildlifeScale = {fox: .44, deer: .78, bear: .95, pajamas: 1.23, penguin: .5, bernard: .60};
const sittingPoses = ['sit-upright', 'sit-back', 'sit-binding', 'sit-wave'];
const guestFrames = ['mug-sip', 'mug-idle', 'pizza-bite', 'dance-left', 'dance-right', 'ski-walk', 'ski-walk-step', 'board-rest', 'wave'];
const sheets = [
  ['./assets/pixel-skiers.webp?v=84', 3, ['wedge', 'wedge-step', 'carve', 'board', 'tuck', 'fall', 'chair', 'yeti', 'yeti-step']],
  ['./assets/mountain-crew.webp?v=85', 3, ['kid', 'kid-step', 'patrol', 'sunset-carve', 'pine-board', 'berry-tuck', 'dog', 'dog-step', 'penguin']],
  ['./assets/blue-gondola.webp?v=86', 1, ['gondola']],
  ['./assets/apres-ski.webp?v=88', 3, guestFrames],
  ['./assets/lift-passengers.webp?v=88', 4,
    ['chair', 'gondola'].flatMap(pose => Array.from({length: 8}, (_, index) => `${pose}-${index}`))],
  ['./assets/sitting-snowboarders.webp?v=89', 2, sittingPoses],
];

// Small snow shoulders beside the painted trail lines.
const snowboardBreaks = [
  ['Logjam', [[554, 341], [566, 350], [578, 362]]],
  ['Aspen Meadows', [[587, 705], [600, 713], [676, 752], [689, 761]]],
  ['Hart Prairie', [[567, 622], [580, 627], [596, 632]]],
  ['Lodge Run', [[503, 541], [519, 545]]],
  ['Rattlesnake', [[843, 429], [853, 420]]],
  ['Agassiz', [[784, 517], [781, 535]]],
];

// Independent downhill tracks through the painted meadow, inside the open snow.
const meadowTracks = [
  ['M555 651 C530 661 495 687 471 714', 8],
  ['M578 655 C595 682 579 722 591 758 S619 803 630 826', 11],
  ['M619 658 C624 699 601 728 627 772 S655 800 664 834', 11],
  ['M657 679 C644 714 665 753 682 779 S690 807 689 837', 14],
  ['M700 724 C695 755 717 788 716 837', 12],
  ['M747 750 C735 776 755 803 746 838', 10],
];

// Paths for animation within areas the print map labels without a trail line.
const areaTracks = {
  'Big Bowl': 'M523 122 C520 143 526 158 526 175',
  'Larry’s Line': 'M601 116 C595 132 588 151 579 171',
  'Mo’s Bowl': 'M571 119 C570 142 562 172 548 189',
  Shiprocks: 'M448 153 C453 165 467 174 481 189',
  'Upper Sundance': 'M412 184 C438 207 472 224 495 244',
  'Little Spruce': 'M658 648 C665 659 673 671 681 687',
  'Big Spruce': 'M698 694 C704 713 721 732 720 750',
  'Fort Valley Glades': 'M978 427 C969 447 967 471 980 494',
  'North Rim Glades': 'M754 299 C755 318 736 337 739 354',
  'Canyon Country': 'M526 577 C522 595 520 625 507 643',
  Glades: 'M645 201 C634 212 618 231 623 245',
};

const lodges = [
  {name: 'Agassiz Lodge', night: [
    [708,565,'drink'], [722,572,'dance'], [695,572,'dance'], [686,558,'drink'], [721,554,'drink'], [704,582,'dance'],
  ], guests: [
    [704, 557, 'drink'], [718, 564, 'wave'], [696, 570, 'carry', 721, 569],
    [686,557,'board'], [725,579,'eat'],
  ]},
  {name: 'Hart Prairie Lodge', night: [
    [735,632,'dance'], [721,628,'drink'], [730,648,'drink'], [747,640,'dance'],
    [710,640,'drink'], [755,625,'dance'], [744,619,'drink'],
  ], guests: [
    [734, 632, 'eat'], [747, 639, 'drink'], [723, 625, 'carry', 749, 637], [735, 651, 'board'],
    [711,643,'drink'], [752,620,'wave'],
  ]},
  {name: 'Fremont Bar/Restaurant', night: [
    [847,617,'dj'], [830,620,'dance'], [864,621,'drink'],
    [840,633,'drink'], [855,635,'dance'], [875,635,'dance'], [820,634,'drink'],
    [839,650,'dance'], [861,651,'drink'],
  ], guests: [
    [840, 610, 'drink'], [863, 618, 'dance'], [851, 619, 'eat'], [821, 604, 'carry', 840, 619],
    [827,632,'wave'], [867,638,'board'], [844,638,'dance'],
  ]},
];
const guestPoses = {
  dj: ['dj-0', 'dj-1'],
  drink: ['mug-idle', 'mug-idle', 'mug-sip', 'mug-idle'],
  eat: ['pizza-bite'],
  dance: ['dance-left', 'dance-right'],
  carry: ['ski-walk', 'ski-walk-step'],
  board: ['board-rest'],
  wave: ['wave'],
};

const riderAtlas = './assets/rider-palettes.webp?v=87';
const riderPoses = [
  'wedge', 'wedge-step', 'carve', 'board', 'tuck', 'fall',
  'kid', 'kid-step', 'sunset-carve', 'pine-board', 'berry-tuck',
  'mogul-low', 'mogul-plant', 'mogul-pop', 'edge-check', 'jump-turn', 'deep-carve',
  'cruise', 'pizza', 'beginner-board',
];
// Row order matches scripts/wardrobe.cjs. Keep the original six rider palettes.
const outfits = 8;
const riderColors = 6 + outfits;
const wardrobe = [...riderPoses,...guestFrames,...sittingPoses,'patrol',
  ...['chair','gondola'].flatMap(pose=>Array.from({length:6},(_,i)=>pose+'-'+i))];

// Each style defines the stance on alternating edges, then an optional move.
const styles = {
  kid: [
    {poses: ['kid', 'kid-step'], pace: .69, turns: 2.5},
    {poses: ['pizza', 'wedge'], pace: .57, turns: 1.6},
    {poses: ['wedge', 'wedge-step'], pace: .82, turns: 2},
  ],
  green: [
    {poses: ['cruise', 'wedge-step'], pace: .93, turns: 1.6},
    {poses: ['beginner-board'], pace: 1.1, turns: 1.3},
    {poses: ['cruise'], pace: .86, turns: 2.2},
  ],
  blue: [
    {poses: ['carve'], pace: 1.13, turns: 2.8},
    {poses: ['sunset-carve', 'deep-carve'], pace: 1, turns: 3.4},
    {poses: ['board', 'pine-board'], pace: .9, turns: 1.7},
    {poses: ['carve', 'cruise'], pace: .86, turns: 2.1, move: 'edge-check'},
  ],
  steep: [
    {poses: ['mogul-low', 'mogul-plant'], pace: .83, turns: 5.1, move: 'mogul-pop'},
    {poses: ['jump-turn', 'mogul-plant'], pace: .74, turns: 3.1, move: 'edge-check'},
    {poses: ['deep-carve', 'carve'], pace: 1.08, turns: 2.6},
    {poses: ['tuck', 'berry-tuck'], pace: 1.24, turns: 1.8},
    {poses: ['pine-board', 'board'], pace: .95, turns: 2.2, move: 'edge-check'},
  ],
  patrol: [{poses: ['patrol'], pace: .81, turns: 2.1}],
  traverse: [
    {poses: ['beginner-board', 'pine-board'], pace: .8, turns: 1.45, scoot: true},
    {poses: ['cruise', 'wedge-step'], pace: 1.08, turns: 1.6},
  ],
};

// Alta and Deer Valley are ski-only.
if (skiersOnly) {
  for (const [name, choices] of Object.entries(styles)) {
    styles[name] = choices.filter(choice=>!choice.poses.some(pose=>pose.includes('board')));
  }
}

const randomBetween = (low, high) => low + Math.random() * (high - low);

function differentIndex(count, previous = -1) {
  const index = Math.floor(Math.random() * (count - Number(previous >= 0)));
  return index >= previous && previous >= 0 ? index + 1 : index;
}

function startDescent(actor, start, now) {
  const {route, role, descent: previous} = actor;
  const grade = route.feature.item.grade;
  const group = route.catwalk ? styles.traverse : styles[role] ?? styles[grade] ?? styles.steep;
  const styleIndex = route.catwalk && !previous ? actor.slot % group.length :
    group.length > 1 ? differentIndex(group.length, previous?.styleIndex) : 0;
  const style = group[styleIndex];
  const speed = (route.catwalk ? 4.7 : downhillSpeed[grade] ?? downhillSpeed.blue) * style.pace * randomBetween(.83, 1.2);
  const move = route.feature.item.name === 'Logjam' && Math.random() < .17 ? 'fall' : style.move;
  const eventAt = randomBetween(.3, .65);
  const duration = (1 - start) * route.length / speed;
  const jump = !route.catwalk && grade !== 'green' && role !== 'patrol' && duration > 2.5 &&
    (move === 'mogul-pop' || (!move && Math.random() < .2));
  actor.descent = {
    start, now, style, styleIndex, move, eventAt,
    duration,
    hopInterval: style.scoot ? randomBetween(2.1, 3.4) : 0,
    jump: jump ? {
      launch: eventAt * duration, airTime: randomBetween(.58, .87),
      flip: move !== 'mogul-pop' && Math.random() < (grade === 'blue' ? .13 : .29),
      pose: style.poses.includes('board') ? 'board' : 'mogul-pop',
    } : null,
    gap: randomBetween(.45, 2.3),
    palette: differentIndex(role==='patrol' ? outfits : riderColors, previous?.palette),
    phase: randomBetween(0, Math.PI * 2),
    turns: style.turns * randomBetween(.83, 1.17),
    lane: actor.lane * randomBetween(.12, .38),
    amplitude: randomBetween(.36, .61),
  };
}

function ramp(value, start, end) {
  const t = Math.min(1, Math.max(0, (value - start) / (end - start)));
  return t * t * (3 - 2 * t);
}

export function mountainSpriteOpacity(pixelsPerUnit, zoom, phone) {
  // About six CSS pixels per millimeter on a recent iPhone Pro Max.
  const minimum = phone ? 6 : 4;
  const height = personSize * .8 * pixelsPerUnit;
  return ramp(height, minimum, minimum + 6) * ramp(zoom, 1.23, 1.83);
}

function routePath(feature, svg, type) {
  const area = type === 'trails' && areaTracks[feature.item.name];
  if (area) return svg('path', {d: area});
  const pieces = feature.item.paths.map(d => svg('path', {d}));
  if (feature.item.name === 'Arizona Gondola') {
    const terminals = pieces.flatMap(piece => [piece.getPointAtLength(0), piece.getPointAtLength(piece.getTotalLength())])
      .sort((a, b) => b.y - a.y);
    return svg('path', {d: terminals.map(({x, y}, i) => `${i ? 'L' : 'M'}${x} ${y}`).join(' ')});
  }
  return pieces.reduce((longest, piece) =>
    !longest || piece.getTotalLength() > longest.getTotalLength() ? piece : longest, null);
}

function pointOn(route, progress) {
  // Sample each active route once. Animation only interpolates the nearby pair.
  if (!route.samples) {
    const count = Math.ceil(route.length / 3);
    route.samples = Array.from({length: count + 1}, (_, i) => route.path.getPointAtLength(
      route.length * (route.reverse ? 1 - i / count : i / count)));
  }
  const index = progress * (route.samples.length - 1);
  const start = Math.min(Math.floor(index), route.samples.length - 2);
  const [a, b] = [route.samples[start], route.samples[start + 1]];
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  return {x: a.x + dx * (index - start), y: a.y + dy * (index - start), dx, dy};
}

function actorKey(route, slot = 0) {
  return `${route.type}/${route.feature.item.name}/${route.track ?? ''}/${slot}`;
}

export function defineSprites(layer, svg) {
  const definitions = svg('defs');
  layer.append(definitions);
  defineNightSprites(definitions,svg);
  defineCameos(definitions,svg);
  for (const [atlas, columns, poses] of sheets) {
    poses.forEach((pose, index) => {
      const frame = svg('symbol', {id: 'sprite-' + pose, viewBox: `0 0 ${cellSize} ${cellSize}`, overflow: 'hidden'});
      frame.append(svg('image', {
        href: atlas, x: -(index % columns) * cellSize, y: -Math.floor(index / columns) * cellSize,
        width: cellSize * columns, height: cellSize * columns, 'image-rendering': 'pixelated',
      }));
      definitions.append(frame);
    });
  }

  wardrobe.forEach((pose,row)=>{
    for (let i=0;i<outfits;i++) {
      const index = row<riderPoses.length ? i+6 : i;
      const frame = svg('symbol',{id:'sprite-'+pose+'-'+index,viewBox:'0 0 64 64',overflow:'hidden'});
      frame.append(svg('image',{href:'./assets/wardrobe.webp?v=98',x:-i*cellSize,y:-row*cellSize,
        width:outfits*cellSize,height:wardrobe.length*cellSize,'image-rendering':'pixelated'}));
      definitions.append(frame);
    }
  });

  riderPoses.forEach((pose, row) => {
    for (let palette = 0; palette < 6; palette++) {
      const frame = svg('symbol', {id: `sprite-${pose}-${palette}`, viewBox: `0 0 ${cellSize} ${cellSize}`, overflow: 'hidden'});
      frame.append(svg('image', {
        href: riderAtlas, x: -(palette + 1) * cellSize, y: -row * cellSize,
        width: 7 * cellSize, height: riderPoses.length * cellSize, 'image-rendering': 'pixelated',
      }));
      definitions.append(frame);
    }
  });
}

function paintedRoutes(featureMaps, svg) {
  const routes = [];
  for (const type of ['trails', 'lifts']) {
    for (const feature of featureMaps[type].values()) {
      const {name} = feature.item;
      if (type === 'trails' && name === 'Aspen Meadows') {
        for (const [track, [d, width]] of meadowTracks.entries()) {
          const path = svg('path', {d});
          routes.push({type, feature, path, width, track, length: path.getTotalLength(), phase: Math.random()});
        }
        continue;
      }
      const path = routePath(feature, svg, type);
      const length = path?.getTotalLength() ?? 0;
      if (!length) continue;
      const start = path.getPointAtLength(0);
      const end = path.getPointAtLength(length);
      // Lodge Run descends toward Agassiz Lodge, to the right in the artwork.
      const reverse = type === 'lifts' ? end.y > start.y : name !== 'Lodge Run' && end.y < start.y;
      routes.push({
        type, feature, path, length, reverse, phase: Math.random(),
        carpet: type === 'lifts' && carpetRoutes.has(name),
        catwalk: type === 'trails' && (name.includes('Catwalk') || name === 'Ridgeway'),
      });
    }
  }

  return routes;
}

// Share the same atlas, physics and cast between both views. The 3D camera
// supplies projected samples in place of the static paths on the painting.
export function mountainSprites(layer, svg, isOpen, featureMaps, liftPose, terrain, isNight) {
  if (!terrain) defineSprites(layer, svg);
  const routes = terrain?.routes ?? paintedRoutes(featureMaps, svg);
  const wildlife = nightWalkers(layer,svg,terrain,place,visible);
  const cameos = terrain && createCameos(layer,svg,terrain,isOpen,pointOn,place,visible);
  const actors = new Map();
  const liftEpoch = performance.now();
  const lodgeGuests = new Map();
  // Assign once so that leaving and re-entering the viewport keeps the
  // same guests. Neighbors wear different outfits and dancers face both ways.
  function cast(spots) {
    const offset = differentIndex(outfits), direction = Math.random()<.5 ? -1 : 1;
    let dancers = 0;
    return spots.map(([x,y,activity,toX=x,toY=y],i)=>({
      x,y,toX,toY,activity,
      facing:activity==='dance' ? (dancers++%2 ? direction : -direction) : Math.random()<.5 ? -1 : 1,
      palette:activity==='dj' ? undefined : (offset+3*i)%outfits,
      phase:randomBetween(0,8), tempo:randomBetween(.8,1.25),
    }));
  }
  const lodgeScenes = lodges.map(({name,guests,night})=>({name,guests:cast(skiersOnly ? guests.filter(spot=>spot[2]!=='board') : guests),night:cast(night)}));
  const restingGroups = (skiersOnly ? [] : snowboardBreaks).flatMap(([name, spots]) => {
    const feature = featureMaps.trails.get(name.toLowerCase().replace(/[^a-z0-9\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/g, ''));
    if (!feature) return [];
    const firstPose = differentIndex(sittingPoses.length);
    const facing = Math.random() < .5 ? -1 : 1;
    const palette = differentIndex(outfits);
    const riders = spots.map(([x, y], index) => ({
      point: {x, y}, pose: sittingPoses[(firstPose + index) % sittingPoses.length],
      facing: index % 2 ? -facing : facing, palette:(palette+3*index)%outfits,
    }));
    const route = routes.find(r => r.feature === feature);
    return [{feature, riders, route}];
  });
  const steps = Array.from({length: 13}, (_, i) => i / 12);
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let timer;
  let view;
  let greenSpace;
  let size, liftSize;
  let layerOpacity = '0.00';
  let nextYeti = performance.now() + 12000 + Math.random() * 18000;
  let nextSidekick = performance.now() + 7000 + Math.random() * 9000;
  let nextLiftCameo = 0;
  // Passenger 7 is the yeti in both the chair and gondola sheets.
  const yetiSeat = 7;
  function yetiOnLift() {
    for (const actor of actors.values()) if (actor.passengers===yetiSeat) return true;
    return false;
  }
  let nightScene = false;
  let roaming;
  let sidekick;

  function visible({x, y}, padding = 5) {
    return x >= view.x - padding && x <= view.x + view.width + padding &&
      y >= view.y - padding && y <= view.y + view.height + padding;
  }

  function setOpacity(opacity) {
    const value = opacity.toFixed(2);
    if (value === layerOpacity) return;
    layerOpacity = value;
    layer.setAttribute('opacity', value);
  }

  function stop() {
    clearInterval(timer);
    timer = null;
    for (const {node} of actors.values()) node.remove();
    actors.clear();
    wildlife.clear();
    cameos?.clear();
    for (const {node} of lodgeGuests.values()) node.remove();
    lodgeGuests.clear();
    showSnowboardBreaks(0);
    roaming?.node.remove();
    sidekick?.node.remove();
    roaming = null;
    sidekick = null;
    layer.setAttribute('visibility', 'hidden');
    setOpacity(0);
  }

  function addActor(wanted, route, start, role, slot = 0) {
    const name = route.feature.item.name;
    const key = actorKey(route, slot);
    wanted.add(key);
    if (actors.has(key)) return;
    const node = svg('use', {width: cellSize, height: cellSize,
      'data-sprite': route.carpet ? 'carpet-rider' : route.type === 'trails' ? 'skier' : 'chair',
      'data-grade': route.feature.item.grade,
      'data-run': name, 'data-character': role});
    const createdAt = performance.now();
    const actor = {route, node, start, role, createdAt, slot, lane: slot % 2 ? -1 : 1};
    if (route.type === 'trails') startDescent(actor, start, createdAt);
    actors.set(key, actor);
    layer.append(node);
  }

  function show(nextView, pixelsPerUnit, opacity) {
    // Switch the whole cast together, even if closing time falls between
    // the 80 ms animation tick and a debounced map refresh.
    nightScene = isNight();
    view = nextView;
    // Keep a readable screen size at any resort's opening scale. Thin the
    // crowd in wide views instead of hiding the entire animation layer.
    const cellPixels = terrain ? 15 + 12 * Math.sqrt(pixelsPerUnit) : personSize * pixelsPerUnit;
    // Wildlife and lodge guests use smaller artwork than skiers.
    const minimum = terrain && nightScene ? 28 : 0;
    size = Math.max(minimum, Math.min(cellPixels, 40)) / (pixelsPerUnit * cellSize);
    liftSize = size * Math.min(1.47, 1 + .35 * pixelsPerUnit);
    const wide = terrain && pixelsPerUnit < .9;
    setOpacity(opacity);
    layer.setAttribute('visibility', 'visible');
    greenSpace = null;
    const wanted = new Set();
    // Allow room for the family at the lodge while the map is zoomed out.
    cameos?.update(Math.max(0, 13 / pixelsPerUnit - 8));
    // Skip projecting inactive trails, especially in the after-hours scene.
    const active = nightScene ? [] : routes.filter(route => isOpen(route.feature, route.type));
    if (terrain) for (const route of active) terrain.projectTrack(route);
    // Chairs and gondolas use the full cable, independent of the visible
    // stretch. The fractional slot stays the same across density changes.
    const lifts = active.filter(route => route.type==='lifts' && !route.carpet);
    for (const route of lifts) if (!route.samples) pointOn(route, 0);
    for (const {route, ...cable} of layoutCables(lifts,view,liftSize*cellSize)) {
      route.cable = cable;
      for (let i = 0; i < cable.count; i++) {
        const slot = i / cable.count;
        addActor(wanted, route, slot, 'rider', slot);
      }
    }
    const candidates = active.filter(route => route!==cameos?.meadow && (route.type==='trails' || route.carpet))
      .map(route => ({route, inside: steps.filter(progress => visible(pointOn(route, progress)))}))
      .filter(({inside}) => inside.length)
      .sort((a, b) => Number(actors.has(actorKey(b.route))) - Number(actors.has(actorKey(a.route))));
    const trails = candidates.filter(({route}) => route.type === 'trails' && route.track === undefined);
    // Favor longer runs on a resort-wide view, keeping some skiers even
    // when every run is short on screen.
    if (wide && trails.length > 18) {
      const short = ({route}) => Number(route.length * pixelsPerUnit < 55);
      trails.sort((a,b) => short(a) - short(b));
      const firstShort = trails.findIndex(short);
      trails.length = Math.min(32, firstShort < 0 ? trails.length : Math.max(12, firstShort));
    }
    const patrol = trails.find(({route}) => actors.get(actorKey(route))?.role === 'patrol') ??
      trails.find(({route}) => !actors.has(actorKey(route)) && route.feature.item.name === 'Agassiz') ??
      trails.find(({route}) => !actors.has(actorKey(route)) && route.feature.item.grade === 'blue' && !route.catwalk &&
        route.feature.item.name !== 'Logjam');
    let bonusRiders = wide ? 0 : 20;
    for (const candidate of trails) {
      const {route, inside} = candidate;
      const green = route.feature.item.grade === 'green';
      const span = inside.at(-1) - inside[0];
      const baseline = !wide && route.length >= 90 && span >= .3 ? 2 : 1;
      const projected = span * route.length * pixelsPerUnit;
      const capacity = Math.min(5, Math.floor(projected / (route.catwalk ? 120 : 92)));
      const extra = Math.max(0, Math.min(bonusRiders, capacity - baseline));
      const count = baseline + extra;
      bonusRiders -= extra;
      for (let slot = 0; slot < count; slot++) {
        const start = inside[0] + span * (slot + .18 + route.phase * .54) / count;
        const role = slot === 0 && candidate === patrol ? 'patrol' :
          green && (slot + Number(route.phase > .5)) % 2 ? 'kid' : 'rider';
        addActor(wanted, route, start, role, slot);
      }
      if (green && inside.length >= 5 && !greenSpace) greenSpace = candidate;
    }
    for (const {route, inside} of candidates.filter(({route}) => route.carpet)) {
      const start = inside[Math.floor(route.phase * inside.length)];
      const passengers = wide ? 1 : Math.min(3, Math.max(1, Math.floor(route.length / 13)));
      for (let slot = 0; slot < passengers; slot++) {
        addActor(wanted, route, (start + slot / passengers) % 1, slot % 2 ? 'kid' : 'rider', slot);
      }
    }
    let meadowSlots = 10;
    const meadows = wide ? [] : candidates.filter(({route}) => route.track !== undefined);
    for (const {route, inside} of meadows) {
      const spread = inside.at(-1) - inside[0];
      const start = inside[0] + spread * (.14 + route.phase * .32);
      addActor(wanted, route, start, route.track % 3 === 1 ? 'rider' : 'kid');
      meadowSlots--;
      if (inside.length >= 5 && !greenSpace) greenSpace = {route, inside};
    }
    for (const {route, inside} of meadows) {
      if (meadowSlots <= 0) break;
      const spread = inside.at(-1) - inside[0];
      if (spread * route.length * pixelsPerUnit < 65) continue;
      addActor(wanted, route, inside[0] + spread * (.7 + route.phase * .19),
        route.track % 3 === 1 ? 'kid' : 'rider', 1);
      meadowSlots--;
    }
    for (const [key, {node}] of actors) {
      if (wanted.has(key)) continue;
      node.remove();
      actors.delete(key);
    }
    if (sidekick && !isOpen(sidekick.route.feature, 'trails')) {
      sidekick.node.remove();
      sidekick = null;
    }
    if (nightScene) {
      roaming?.node.remove();
      roaming = null;
    } else wildlife.clear();
    showLodgeGuests(pixelsPerUnit, wide);
    showSnowboardBreaks(pixelsPerUnit);

    draw();
    if (!timer && !reducedMotion.matches) timer = setInterval(draw, 80);
  }

  function place(node, pose, point, flip = 1, lean = 0, palette, spin = 0, relativeSize) {
    const href = '#sprite-' + pose + (palette === undefined ? '' : '-' + palette);
    if (node.getAttribute('href') !== href) node.setAttribute('href', href);
    const lift = pose === 'chair' || pose === 'gondola';
    const anchor = lift ? 8 : 58;
    const spriteSize = relativeSize ? size * relativeSize :
      node.dataset.night ? size * lodgeScale * wildlifeScale[node.dataset.night] :
      node.dataset.activity==='dj' ? size * .62 :
      terrain && node.dataset.lodge ? size * lodgeScale :
      lift ? liftSize : pose.startsWith('yeti') ? size * 1.1 :
      /^(dog|penguin)/.test(pose) ? size * .63 :
      (pose.startsWith('kid') || node.dataset.character === 'kid') ? size * .85 : size;
    const tumble = spin ? `rotate(${spin.toFixed(1)} 0 ${(-26 * spriteSize).toFixed(2)}) ` : '';
    const transform = `translate(${point.x.toFixed(2)} ${point.y.toFixed(2)}) ` + tumble +
      `rotate(${lean.toFixed(1)}) scale(${spriteSize * flip} ${spriteSize}) translate(-32 -${anchor})`;
    if (node.getAttribute('transform') !== transform) node.setAttribute('transform', transform);
  }

  function drawActor(actor, now) {
    const {route, node, role} = actor;
    if (route.type === 'lifts') {
      if (route.carpet) {
        const elapsed = reducedMotion.matches ? 0 : (now-actor.createdAt)/1000;
        const ride = actor.start + elapsed * 4 / route.length;
        const progress = ride % 1;
        const point = pointOn(route, progress);
        if (!showActor(node,point)) return;
        const palette = (Math.floor(route.phase * riderColors) + actor.slot * 3 + Math.floor(ride)) % riderColors;
        const edge = Math.min(progress, 1 - progress) * route.length;
        node.setAttribute('opacity', reducedMotion.matches ? 1 : ramp(edge, 0, 4));
        const pose = role==='kid' ? 'pizza' : !skiersOnly && actor.slot%3===2 ? 'beginner-board' : 'cruise';
        place(node, pose, point, point.dx < 0 ? -1 : 1, 0, palette);
      } else {
        // A common clock keeps new vehicles in step with the existing ones.
        const elapsed = reducedMotion.matches ? 0 : (now-liftEpoch)/1000;
        const {point,lap} = cableRide(route.cable,actor.slot,elapsed);
        if (!showActor(node,point)) return;
        if (actor.lap !== lap) {
          const roll = Math.random();
          const cameo = now >= nextLiftCameo && roll < .13;
          const previous = actor.passengers < 6 ? actor.passengers : undefined;
          const yeti = cameo && roll < .03 && !roaming && !yetiOnLift();
          actor.passengers = yeti ? yetiSeat : cameo ? 6 : differentIndex(6, previous);
          if (cameo) nextLiftCameo = now + randomBetween(32000, 52000);
          actor.facing = Math.random()<.5 ? -1 : 1;
          actor.outfit = cameo ? undefined : differentIndex(outfits,actor.outfit);
          actor.lap = lap;
        }
        const seat = actor.outfit===undefined ? actor.passengers : actor.passengers+'-'+actor.outfit;
        place(node, liftPose(route.feature.item), point, actor.facing, 0, seat);
      }
      return;
    }
    let descent = actor.descent;
    const age = reducedMotion.matches ? 0 : (now - descent.now) / 1000;
    if (age > descent.duration + descent.gap) {
      startDescent(actor, 0, now);
      descent = actor.descent;
    } else if (age > descent.duration) {
      node.setAttribute('visibility', 'hidden');
      return;
    }
    const elapsed = reducedMotion.matches ? 0 : (now - descent.now) / 1000;
    const time = Math.min(1, elapsed / Math.max(.1, descent.duration));
    const {style, move, eventAt} = descent;
    const checking = move === 'edge-check' || move === 'fall';
    const checkWidth = checking ? .14 : 0;
    const delay = checking ? .58 * checkWidth * ramp(time, eventAt, eventAt + checkWidth) : 0;
    const progress = descent.start + (1 - descent.start) * (time - delay) / (1 - .58 * checkWidth);
    const point = pointOn(route, Math.min(1, progress));
    if (!showActor(node, point)) return;
    const turn = Math.sin(elapsed * descent.turns + descent.phase);
    const width = route.catwalk ? 3 : route.width ?? trailWidthOverrides[route.feature.item.name] ??
      trailHalfWidth[route.feature.item.grade] ?? trailHalfWidth.blue;
    const access = ramp(progress, 0, .09) * ramp(1 - progress, 0, .1);
    const carve = (turn * descent.amplitude + descent.lane) * width * access;
    const tangent = Math.hypot(point.dx, point.dy) || 1;
    point.x -= point.dy / tangent * carve;
    point.y += point.dx / tangent * carve;
    const midMove = move && !descent.jump && time > eventAt && time < eventAt + (checking ? .11 : .06);
    const airtime = descent.jump ? (elapsed - descent.jump.launch) / descent.jump.airTime : 0;
    const airborne = airtime > 0 && airtime < 1;
    const scoot = descent.hopInterval && !reducedMotion.matches ?
      (elapsed + descent.phase) % descent.hopInterval : 1;
    const hop = scoot < .55 ? Math.sin(Math.PI * scoot / .55) : 0;
    const pose = airborne ? descent.jump.pose : hop ? 'board' : midMove ? move :
      style.poses[Number(turn > 0) % style.poses.length];
    const skisRight = Math.abs(point.dx) > Math.abs(point.dy) * .7 ? point.dx > 0 : turn > -.42;
    const spinning = airborne && descent.jump.flip;
    if (airborne) point.y -= Math.sin(Math.PI * airtime) * (spinning ? 11 : 6);
    point.y -= hop * 3.2;
    node.setAttribute('opacity', reducedMotion.matches ? 1 : Math.min(1, progress * 27, (1 - progress) * 23));
    place(node, pose, point, skisRight ? 1 : -1, midMove ? 0 : turn * (route.catwalk ? 2 : 6) - hop * 8,
      descent.palette, spinning ? ramp(airtime, 0, 1) * 360 : 0);
  }

  function showActor(node, point) {
    // Keep the same actor moving just offscreen during a pan.
    const shown = point && visible(point, view.width * .35);
    const visibility = shown ? 'visible' : 'hidden';
    if (node.getAttribute('visibility') !== visibility) node.setAttribute('visibility', visibility);
    return shown;
  }

  function showSnowboardBreaks(pixelsPerUnit) {
    for (const {feature, riders, route} of restingGroups) {
      const onOpenRun = pixelsPerUnit >= .92 && isOpen(feature, 'trails');
      for (const [i, rider] of riders.entries()) {
        let point = rider.point;
        if (terrain && onOpenRun && route) {
          point = pointOn(route, .33 + .36 * i / riders.length);
          point.x += 8;
        }
        if (!onOpenRun || !visible(point, 12)) {
          rider.node?.remove();
          continue;
        }
        rider.node ??= svg('use', {width: cellSize, height: cellSize,
          'data-sprite': 'seated-boarder', 'data-run': feature.item.name});
        if (rider.node.parentNode !== layer) layer.append(rider.node);
        place(rider.node, rider.pose, point, rider.facing, 0, rider.palette);
      }
    }
  }

  function showLodgeGuests(pixelsPerUnit, wide) {
    const wanted = new Set();
    if (terrain || pixelsPerUnit >= .86) {
      for (const {name, guests, night} of lodgeScenes) {
        const party = nightScene;
        const cast = party ? night : guests;
        for (const [index,appearance] of cast.entries()) {
          if (wide && index > 1) break;
          const {x,y,activity,toX,toY,facing} = appearance;
          const locate = (x,y) => {
            const point = terrain ? terrain.guest(name,x,y) : {x,y};
            if (wide) {
              // Separate the two visible guests from each other and the lodge marker.
              point.x += (index ? 11 : -11) / pixelsPerUnit;
              point.y -= 5 / pixelsPerUnit;
            }
            return point;
          };
          const position = locate(x,y), destination = locate(toX,toY);
          if (!visible(position, 14) && !visible(destination, 14)) continue;
          const key = `${name}/${party}/${index}`;
          wanted.add(key);
          if (lodgeGuests.has(key)) {
            const guest = lodgeGuests.get(key);
            const reverse = activity === 'carry' && guest.facing < 0;
            guest.start = reverse ? destination : position;
            guest.end = reverse ? position : destination;
            continue;
          }
          const node = svg('use', {width: cellSize, height: cellSize,
            'data-sprite': 'lodge-guest', 'data-lodge': name, 'data-activity': activity});
          const walkBack = activity === 'carry' && facing < 0;
          const start = walkBack ? destination : position;
          const end = walkBack ? position : destination;
          lodgeGuests.set(key, {node, start, end, ...appearance});
          layer.append(node);
        }
      }
    }
    for (const [key, {node}] of lodgeGuests) {
      if (wanted.has(key)) continue;
      node.remove();
      lodgeGuests.delete(key);
    }
  }

  function drawLodgeGuest({node, activity, start, end, facing, phase, palette, tempo}, now) {
    const age = (reducedMotion.matches ? 0 : now / 1000 * tempo) + phase;
    const poses = guestPoses[activity];
    if (activity === 'carry') {
      const walk = age % 10;
      const t = Math.min(1, walk / 7.5);
      const point = {x: start.x + (end.x - start.x) * t, y: start.y + (end.y - start.y) * t};
      node.setAttribute('opacity', reducedMotion.matches ? 1 : Math.min(1, t * 8, (1 - t) * 8));
      place(node, poses[Math.floor(age * 4) % poses.length], point, end.x < start.x ? -1 : 1, 0, palette);
      return;
    }
    const beat = activity === 'dance' || activity === 'dj' ? 3 : .62;
    const pose = poses[Math.floor(age * beat) % poses.length];
    const lean = !reducedMotion.matches && activity === 'dance' ? Math.sin(age * 7) * 7 : 0;
    const bounce = activity==='dance' && !reducedMotion.matches ? Math.max(0,Math.sin(age*9))*1.4 : 0;
    place(node, pose, {x:start.x,y:start.y-bounce}, facing, lean, palette);
  }

  function drawCameos(now) {
    if (!sidekick && greenSpace && now >= nextSidekick) {
      const {route, inside} = greenSpace;
      const node = svg('use', {width: cellSize, height: cellSize, 'data-sprite': 'sidekick',
        'data-run': route.feature.item.name});
      layer.append(node);
      sidekick = {node, route, from: inside[1], to: inside.at(-2), start: now, penguin: Math.random() < .24};
      nextSidekick = now + 21000 + Math.random() * 23000;
    }
    if (sidekick) {
      const t = (now - sidekick.start) / 4600;
      if (t >= 1) {
        sidekick.node.remove();
        sidekick = null;
      } else {
        const {node, route, from, to, penguin} = sidekick;
        const point = pointOn(route, from + (to - from) * t);
        point.y += 13;
        place(node, penguin ? 'penguin' : Math.floor(t * 25) % 2 ? 'dog-step' : 'dog', point, point.dx < 0 ? -1 : 1);
        node.setAttribute('opacity', Math.min(1, t * 7, (1 - t) * 7));
      }
    }
    if (!roaming && now >= nextYeti && !yetiOnLift()) {
      const spots = terrain ? terrain.clearings() : clearings;
      const clearing = spots.find(([x, y]) => visible({x: x - 18, y}) && visible({x: x + 18, y}));
      if (clearing) {
        const node = svg('use', {width: cellSize, height: cellSize, 'data-sprite': 'yeti'});
        layer.append(node);
        roaming = {node, clearing: terrain ? spots.indexOf(clearing) : clearing, start: now};
      }
      nextYeti = now + 42000 + Math.random() * 55000;
    }
    if (roaming) {
      const t = (now - roaming.start) / 5200;
      if (t >= 1) {
        roaming.node.remove();
        roaming = null;
      } else {
        const [x, y] = terrain ? terrain.clearing(roaming.clearing) : roaming.clearing;
        const step = Math.floor(t * 26) % 2;
        place(roaming.node, step ? 'yeti-step' : 'yeti', {x: x + (t - .5) * 36, y: y + 5 * t + step * size * 3});
        roaming.node.setAttribute('opacity', Math.min(1, t * 8, (1 - t) * 7));
      }
    }
  }

  function draw() {
    if (layerOpacity === '0.00') return;
    const now = performance.now();
    for (const actor of actors.values()) drawActor(actor, now);
    for (const guest of lodgeGuests.values()) drawLodgeGuest(guest, now);
    if (nightScene) wildlife.draw(reducedMotion.matches ? 0 : now);
    else if (!reducedMotion.matches) drawCameos(now);
    cameos?.draw(reducedMotion.matches ? 0 : now);
  }

  return {show, stop, setOpacity, familyAnchor:cameos?.anchor};
}
