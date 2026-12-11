const skiRoutes = [
  'Logjam', 'Lodge Run', 'Agassiz', 'Rattlesnake', 'Aspen Meadows', 'Lupine Lane',
  'Lower Bowl', 'Upper Casino', 'Wild Turkey', 'Lower Northstar', 'Round Up', 'Santa Fe',
  'Volcano', 'Frontier', 'Southern Belle', 'Sundance', 'Midway Catwalk', 'Tiger',
  'Northstar', 'Meadows', 'Lower Santa Fe', 'Sunset Boulevard', 'Jeep Trail', 'Hart Prairie',
];
const liftRoutes = ['Arizona Gondola', 'Grand Canyon Express', 'Hart Prairie', 'Sunset', 'Aspen'];
const clearings = [[628, 487], [846, 452], [583, 693], [607, 211]];
const downhillSpeed = {green: 8, blue: 14, black: 22, expert: 24};
const trailHalfWidth = {green: 7.6, blue: 8.2, black: 6.3, expert: 5.1};
const trailWidthOverrides = {'Lodge Run': 11, 'Aspen Meadows': 10, 'Logjam': 9.5, 'Midway Catwalk': 3.5, 'Round Up': 5};
const cellSize = 64;
const personSize = 13.5;
const sheets = [
  ['./assets/pixel-skiers.webp?v=84', 3, ['wedge', 'wedge-step', 'carve', 'board', 'tuck', 'fall', 'chair', 'yeti', 'yeti-step']],
  ['./assets/mountain-crew.webp?v=85', 3, ['kid', 'kid-step', 'patrol', 'sunset-carve', 'pine-board', 'berry-tuck', 'dog', 'dog-step', 'penguin']],
  ['./assets/blue-gondola.webp?v=86', 1, ['gondola']],
];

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

function routePath(feature, svg) {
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

function actorKey(route, companion = false) {
  return `${route.type}/${route.feature.item.name}/${companion}`;
}

export function mountainSprites(layer, svg, isOpen, featureMaps, liftPose) {
  const definitions = svg('defs');
  layer.append(definitions);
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

  const routes = [];
  for (const [type, names] of [['trails', skiRoutes], ['lifts', liftRoutes]]) {
    for (const name of names) {
      const feature = featureMaps[type].get(name.toLowerCase().replace(/[^a-z0-9]/g, ''));
      const path = feature && routePath(feature, svg);
      const length = path?.getTotalLength() ?? 0;
      if (length < 25) continue;
      const start = path.getPointAtLength(0);
      const end = path.getPointAtLength(length);
      // Lodge Run descends toward Agassiz Lodge, to the right in the artwork.
      const reverse = type === 'lifts' ? end.y > start.y : name !== 'Lodge Run' && end.y < start.y;
      routes.push({type, feature, path, length, reverse, phase: Math.random(), color: Math.random() < .5,
        snowboard: routes.length % 2 === 1});
    }
  }

  const actors = new Map();
  const steps = Array.from({length: 13}, (_, i) => i / 12);
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let timer;
  let view;
  let greenSpace;
  let size;
  let layerOpacity = '0.00';
  let nextYeti = performance.now() + 12000 + Math.random() * 18000;
  let nextSidekick = performance.now() + 7000 + Math.random() * 9000;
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
    roaming?.node.remove();
    sidekick?.node.remove();
    roaming = null;
    sidekick = null;
    layer.setAttribute('visibility', 'hidden');
    setOpacity(0);
  }

  function addActor(wanted, route, start, role, alternate = route.color, companion = false) {
    const name = route.feature.item.name;
    const key = actorKey(route, companion);
    wanted.add(key);
    if (actors.has(key)) return;
    const node = svg('use', {width: cellSize, height: cellSize,
      'data-sprite': route.type === 'trails' ? 'skier' : 'chair', 'data-grade': route.feature.item.grade,
      'data-run': name, 'data-character': role});
    layer.append(node);
    actors.set(key, {route, node, start, role, alternate, createdAt: performance.now(), lane: companion ? -1 : 1});
  }

  function show(nextView, pixelsPerUnit, opacity) {
    view = nextView;
    size = Math.min(personSize, 40 / pixelsPerUnit) / cellSize;
    setOpacity(opacity);
    layer.setAttribute('visibility', 'visible');
    greenSpace = null;
    const wanted = new Set();
    for (const type of ['trails', 'lifts']) {
      const candidates = routes.filter(route => route.type === type && isOpen(route.feature, type))
        .map(route => ({route, inside: steps.filter(progress => visible(pointOn(route, progress)))}))
        .filter(({inside}) => inside.length)
        .sort((a, b) => Number(actors.has(actorKey(b.route))) - Number(actors.has(actorKey(a.route))))
        .slice(0, type === 'trails' ? 6 : 5);
      const patrol = candidates.find(({route}) => actors.get(actorKey(route))?.role === 'patrol') ??
        candidates.find(({route}) => !actors.has(actorKey(route)) && route.feature.item.name === 'Agassiz') ??
        candidates.find(({route}) => !actors.has(actorKey(route)) && route.type === 'trails' &&
          route.feature.item.grade !== 'green' && route.feature.item.name !== 'Logjam' && !route.snowboard);
      for (const candidate of candidates) {
        const {route, inside} = candidate;
        const green = route.feature.item.grade === 'green';
        const role = candidate === patrol ? 'patrol' : green && (!greenSpace || route.color) ? 'kid' : 'rider';
        addActor(wanted, route, inside[Math.floor(route.phase * inside.length)], role);
        if (green && inside.length >= 5 && !greenSpace) greenSpace = candidate;
      }
    }
    if (greenSpace) {
      const {route, inside} = greenSpace;
      const index = Math.floor(route.phase * inside.length);
      const companion = index < inside.length / 2 ? inside.at(-1) : inside[0];
      if (Math.abs(companion - inside[index]) * route.length * pixelsPerUnit >= 42) {
        addActor(wanted, route, companion, 'kid', !route.color, true);
      }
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

    draw();
    if (!timer && !reducedMotion.matches) timer = setInterval(draw, 80);
  }

  function place(node, pose, point, flip = 1, lean = 0) {
    const href = '#sprite-' + pose;
    if (node.getAttribute('href') !== href) node.setAttribute('href', href);
    const lift = pose === 'chair' || pose === 'gondola';
    const anchor = lift ? 8 : 58;
    const spriteSize = lift ? size * 1.47 : pose.startsWith('yeti') ? size * 1.1 :
      /^(kid|dog|penguin)/.test(pose) ? size * .85 : size;
    node.setAttribute('transform', `translate(${point.x.toFixed(2)} ${point.y.toFixed(2)}) ` +
      `rotate(${lean.toFixed(1)}) scale(${spriteSize * flip} ${spriteSize}) translate(-32 -${anchor})`);
  }

  function drawActor(actor, now) {
    const {route, node, start, role, alternate, lane, createdAt} = actor;
    const grade = route.feature.item.grade;
    const lift = route.type === 'lifts';
    const elapsed = reducedMotion.matches ? 0 : (now - createdAt) / 1000;
    const speed = lift ? 6 : downhillSpeed[grade] * (role === 'kid' ? .72 : role === 'patrol' ? .81 : 1);
    const passed = start + elapsed * speed / route.length;
    const progress = passed % 1;
    const point = pointOn(route, progress);
    // Retain avatars just offscreen so a quick pan can reveal them immediately.
    const onMap = visible(point, view.width * .35);
    node.setAttribute('visibility', onMap ? 'visible' : 'hidden');
    if (!onMap) return;
    if (lift) {
      place(node, liftPose(route.feature.item), point);
      return;
    }
    const stride = Math.sin((elapsed + route.phase) * (grade === 'green' ? 2.4 : 3.3));
    const width = trailWidthOverrides[route.feature.item.name] ?? trailHalfWidth[grade];
    const access = ramp(progress, 0, .13) * ramp(1 - progress, 0, .13);
    const fall = route.feature.item.name === 'Logjam' && elapsed > 7 && Math.floor(passed) % 3 === 2 &&
      progress > .53 && progress < .61;
    const carve = (stride * (grade === 'green' ? .43 : .65) + lane * .24) * width * access;
    const tangent = Math.hypot(point.dx, point.dy) || 1;
    point.x -= point.dy / tangent * carve;
    point.y += point.dx / tangent * carve;
    let pose = route.snowboard ? (alternate ? 'pine-board' : 'board') : (alternate ? 'sunset-carve' : 'carve');
    if (grade === 'green') pose = role === 'kid' && alternate ?
      (stride > 0 ? 'kid' : 'kid-step') : (stride > 0 ? 'wedge' : 'wedge-step');
    else if (grade === 'black' || grade === 'expert') pose = alternate ? 'berry-tuck' : 'tuck';
    if (role === 'patrol') pose = 'patrol';
    if (fall) pose = 'fall';
    node.setAttribute('opacity', Math.max(.12, Math.min(1, progress * 30, (1 - progress) * 30)));
    place(node, pose, point, point.dx < 0 ? -1 : 1, fall ? 0 : stride * 7);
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
    if (!roaming && now >= nextYeti) {
      const clearing = clearings.find(([x, y]) => visible({x: x - 18, y}) && visible({x: x + 18, y}));
      if (clearing) {
        const node = svg('use', {width: cellSize, height: cellSize, 'data-sprite': 'yeti'});
        layer.append(node);
        roaming = {node, clearing, start: now};
      }
      nextYeti = now + 42000 + Math.random() * 55000;
    }
    if (roaming) {
      const t = (now - roaming.start) / 5200;
      if (t >= 1) {
        roaming.node.remove();
        roaming = null;
      } else {
        const [x, y] = roaming.clearing;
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
    if (!reducedMotion.matches) drawCameos(now);
  }

  return {show, stop, setOpacity};
}
