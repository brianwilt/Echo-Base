const skiRoutes = [
  'Logjam', 'Lodge Run', 'Agassiz', 'Rattlesnake', 'Aspen Meadows', 'Lupine Lane',
  'Lower Bowl', 'Upper Casino', 'Wild Turkey', 'Lower Northstar', 'Round Up', 'Santa Fe',
  'Volcano', 'Frontier', 'Southern Belle', 'Sundance', 'Midway Catwalk', 'Tiger',
  'Northstar', 'Meadows', 'Lower Santa Fe', 'Sunset Boulevard', 'Jeep Trail', 'Hart Prairie',
];
const chairRoutes = ['Grand Canyon Express', 'Hart Prairie', 'Sunset', 'Aspen'];
const clearings = [[628, 487], [846, 452], [583, 693], [607, 211]];
const downhillSpeed = {green: 8, blue: 14, black: 22, expert: 24};
const cellSize = 64;
const sheets = [
  ['./assets/pixel-skiers.webp?v=84', ['wedge', 'wedge-step', 'carve', 'board', 'tuck', 'fall', 'chair', 'yeti', 'yeti-step']],
  ['./assets/mountain-crew.webp?v=85', ['kid', 'kid-step', 'patrol', 'sunset-carve', 'pine-board', 'berry-tuck', 'dog', 'dog-step', 'penguin']],
];

export function mountainSprites(layer, svg, greenlight, featureMaps) {
  const definitions = svg('defs');
  layer.append(definitions);
  const atlasSize = cellSize * 3;
  for (const [atlas, poses] of sheets) {
    poses.forEach((pose, index) => {
      const frame = svg('symbol', {id: 'sprite-' + pose, viewBox: `0 0 ${cellSize} ${cellSize}`, overflow: 'hidden'});
      frame.append(svg('image', {
        href: atlas, x: -(index % 3) * cellSize, y: -Math.floor(index / 3) * cellSize,
        width: atlasSize, height: atlasSize, 'image-rendering': 'pixelated',
      }));
      definitions.append(frame);
    });
  }

  const allRoutes = [];
  for (const [type, names] of [['trails', skiRoutes], ['lifts', chairRoutes]]) {
    for (const name of names) {
      const feature = featureMaps[type].get(name.toLowerCase().replace(/[^a-z0-9]/g, ''));
      const path = feature?.item.paths.map(d => svg('path', {d}))
        .reduce((longest, segment) => !longest || segment.getTotalLength() > longest.getTotalLength() ? segment : longest, null);
      if (!path) continue;
      const length = path.getTotalLength();
      if (length < 25) continue;
      const start = path.getPointAtLength(0);
      const end = path.getPointAtLength(length);
      // Lodge Run descends toward Agassiz Lodge, to the right in the artwork.
      const reverse = type === 'lifts' ? end.y > start.y : name !== 'Lodge Run' && end.y < start.y;
      allRoutes.push({type, feature, path, length, reverse, phase: Math.random(), color: Math.random() < .5,
        snowboard: allRoutes.length % 2 === 1});
    }
  }

  let timer = null;
  let actors = [];
  let nextYeti = performance.now() + 12000 + Math.random() * 18000;
  let nextSidekick = performance.now() + 7000 + Math.random() * 9000;
  let roaming;
  let sidekick;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

  function stop() {
    clearInterval(timer);
    timer = null;
    for (const {node} of actors) node.remove();
    actors = [];
    roaming?.node.remove();
    sidekick?.node.remove();
    roaming = null;
    sidekick = null;
    layer.setAttribute('visibility', 'hidden');
  }

  function show(view, pixelsPerUnit) {
    stop();
    if (view.width > 330) return;
    layer.setAttribute('visibility', 'visible');
    const visible = ({x, y}) => x >= view.x - 5 && x <= view.x + view.width + 5 &&
      y >= view.y - 5 && y <= view.y + view.height + 5;
    const size = 37 / (cellSize * pixelsPerUnit);
    const sceneStart = performance.now();
    function pointOn(route, progress) {
      return route.path.getPointAtLength(route.length * (route.reverse ? 1 - progress : progress));
    }
    function addActor(route, start, role, alternate = route.color) {
      const node = svg('use', {width: cellSize, height: cellSize,
        'data-sprite': route.type === 'trails' ? 'skier' : 'chair', 'data-grade': route.feature.item.grade,
        'data-run': route.feature.item.name, 'data-character': role});
      layer.append(node);
      actors.push({route, node, start, role, alternate});
    }
    let greenSpace;
    for (const type of ['trails', 'lifts']) {
      const candidates = allRoutes.filter(route => route.type === type && greenlight(route.feature, type))
        .map(route => {
          const steps = Array.from({length: 13}, (_, step) => step / 12);
          const inside = steps.filter(progress => visible(pointOn(route, progress)));
          return {route, inside};
        }).filter(({inside}) => inside.length)
        .slice(0, type === 'trails' ? 6 : 3);
      const patrol = candidates.find(({route}) => route.feature.item.name === 'Agassiz') ??
        candidates.find(({route}) => route.type === 'trails' && route.feature.item.grade !== 'green' &&
          route.feature.item.name !== 'Logjam' && !route.snowboard);
      for (const candidate of candidates) {
        const {route, inside} = candidate;
        const green = route.feature.item.grade === 'green';
        const character = candidate === patrol ? 'patrol' : green && (!greenSpace || route.color) ? 'kid' : 'rider';
        addActor(route, inside[Math.floor(route.phase * inside.length)], character);
        if (green && inside.length >= 5 && !greenSpace) greenSpace = candidate;
      }
    }
    if (greenSpace) {
      const {route, inside} = greenSpace;
      const index = Math.floor(route.phase * inside.length);
      const companion = index < inside.length / 2 ? inside.at(-1) : inside[0];
      if (Math.abs(companion - inside[index]) * route.length * pixelsPerUnit >= 42) {
        addActor(route, companion, 'kid', !route.color);
      }
    }

    function place(node, pose, point, flip = 1, lean = 0) {
      const href = '#sprite-' + pose;
      if (node.getAttribute('href') !== href) node.setAttribute('href', href);
      const anchor = pose === 'chair' ? 8 : 58;
      const spriteSize = pose.startsWith('yeti') ? size * 1.1 :
        /^(kid|dog|penguin|chair)/.test(pose) ? size * .85 : size;
      node.setAttribute('transform', `translate(${point.x.toFixed(2)} ${point.y.toFixed(2)}) ` +
        `rotate(${lean.toFixed(1)}) scale(${spriteSize * flip} ${spriteSize}) translate(-32 -${anchor})`);
    }

    function draw() {
      const now = performance.now();
      const elapsed = reducedMotion.matches ? 0 : (now - sceneStart) / 1000;
      for (const {route, node, start, role, alternate} of actors) {
        const grade = route.feature.item.grade;
        const speed = route.type === 'lifts' ? 6 : downhillSpeed[grade] * (role === 'kid' ? .72 : role === 'patrol' ? .81 : 1);
        const passed = start + elapsed * speed / route.length;
        const progress = passed % 1;
        const point = pointOn(route, progress);
        node.setAttribute('visibility', visible(point) ? 'visible' : 'hidden');
        if (!visible(point)) continue;
        if (route.type === 'lifts') {
          place(node, 'chair', point);
          continue;
        }
        const stride = Math.sin((elapsed + route.phase) * (grade === 'green' ? 2.8 : 4.2));
        const fall = route.feature.item.name === 'Logjam' && elapsed > 7 && Math.floor(passed) % 3 === 2 &&
          progress > .53 && progress < .61;
        const before = pointOn(route, Math.max(0, progress - .025));
        const after = pointOn(route, Math.min(1, progress + .025));
        const facing = after.x < before.x ? -1 : 1;
        point.x += stride * (grade === 'green' ? 1 : grade === 'blue' ? 2.3 : 1.4);
        let pose = route.snowboard ? (alternate ? 'pine-board' : 'board') : (alternate ? 'sunset-carve' : 'carve');
        if (grade === 'green') pose = role === 'kid' && alternate ?
          (stride > 0 ? 'kid' : 'kid-step') : (stride > 0 ? 'wedge' : 'wedge-step');
        else if (grade === 'black' || grade === 'expert') pose = alternate ? 'berry-tuck' : 'tuck';
        if (role === 'patrol') pose = 'patrol';
        if (fall) pose = 'fall';
        node.setAttribute('opacity', Math.max(.12, Math.min(1, progress * 30, (1 - progress) * 30)));
        place(node, pose, point, facing, fall ? 0 : stride * 5);
      }
      if (!sidekick && greenSpace && !reducedMotion.matches && now >= nextSidekick) {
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
          const facing = pointOn(route, to).x < pointOn(route, from).x ? -1 : 1;
          point.y += 13;
          place(node, penguin ? 'penguin' : Math.floor(t * 25) % 2 ? 'dog-step' : 'dog', point, facing);
          node.setAttribute('opacity', Math.min(1, t * 7, (1 - t) * 7));
        }
      }
      if (!roaming && !reducedMotion.matches && now >= nextYeti) {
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

    draw();
    if (!reducedMotion.matches) timer = setInterval(draw, 80);
  }
  return {show, stop};
}
