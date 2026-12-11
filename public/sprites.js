const skiRoutes = [
  'Logjam', 'Lodge Run', 'Agassiz', 'Rattlesnake', 'Aspen Meadows', 'Lupine Lane',
  'Lower Bowl', 'Upper Casino', 'Wild Turkey', 'Lower Northstar', 'Round Up', 'Santa Fe',
  'Volcano', 'Frontier', 'Aspen', 'Southern Belle',
];
const chairRoutes = ['Grand Canyon Express', 'Hart Prairie', 'Sunset', 'Aspen'];
const clearings = [[628, 487], [846, 452], [583, 693], [607, 211]];
const downhillSpeed = {green: 8, blue: 14, black: 22, expert: 24};
const atlas = './assets/pixel-skiers.webp?v=84';
const cellSize = 64;
const poses = ['wedge', 'wedge-step', 'carve', 'board', 'tuck', 'fall', 'chair', 'yeti', 'yeti-step'];

export function mountainSprites(layer, svg, greenlight, featureMaps) {
  const definitions = svg('defs');
  layer.append(definitions);
  const atlasSize = cellSize * 3;
  poses.forEach((pose, index) => {
    const frame = svg('symbol', {id: 'sprite-' + pose, viewBox: `0 0 ${cellSize} ${cellSize}`, overflow: 'hidden'});
    frame.append(svg('image', {
      href: atlas, x: -(index % 3) * cellSize, y: -Math.floor(index / 3) * cellSize,
      width: atlasSize, height: atlasSize, 'image-rendering': 'pixelated',
    }));
    definitions.append(frame);
  });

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
      const reverse = type === 'lifts' ? end.y > start.y : name === 'Lodge Run' || end.y < start.y;
      allRoutes.push({type, feature, path, length, reverse, phase: Math.random(), snowboard: allRoutes.length % 2 === 1});
    }
  }

  let timer = null;
  let actors = [];
  let nextYeti = performance.now() + 12000 + Math.random() * 18000;
  let roaming;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

  function stop() {
    clearInterval(timer);
    timer = null;
    for (const {node} of actors) node.remove();
    actors = [];
    roaming?.node.remove();
    roaming = null;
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
    for (const type of ['trails', 'lifts']) {
      const candidates = allRoutes.filter(route => route.type === type && greenlight(route.feature, type))
        .map(route => {
          const steps = Array.from({length: 13}, (_, step) => step / 12);
          const inside = steps.filter(progress => visible(pointOn(route, progress)));
          return {route, inside};
        }).filter(({inside}) => inside.length);
      for (const {route, inside} of candidates.slice(0, type === 'trails' ? 4 : 3)) {
        const node = svg('use', {width: cellSize, height: cellSize,
          'data-sprite': type === 'trails' ? 'skier' : 'chair', 'data-grade': route.feature.item.grade,
          'data-run': route.feature.item.name});
        layer.append(node);
        actors.push({route, node, start: inside[Math.floor(route.phase * inside.length)]});
      }
    }

    function place(node, pose, point, flip = 1, lean = 0) {
      const href = '#sprite-' + pose;
      if (node.getAttribute('href') !== href) node.setAttribute('href', href);
      const anchor = pose === 'chair' ? 8 : 58;
      const spriteSize = pose === 'chair' ? size * .85 : pose.startsWith('yeti') ? size * 1.1 : size;
      node.setAttribute('transform', `translate(${point.x.toFixed(2)} ${point.y.toFixed(2)}) ` +
        `rotate(${lean.toFixed(1)}) scale(${spriteSize * flip} ${spriteSize}) translate(-32 -${anchor})`);
    }

    function draw() {
      const now = performance.now();
      const elapsed = reducedMotion.matches ? 0 : (now - sceneStart) / 1000;
      for (const {route, node, start} of actors) {
        const grade = route.feature.item.grade;
        const speed = route.type === 'lifts' ? 6 : downhillSpeed[grade];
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
        point.x += stride * (grade === 'green' ? 3.2 : grade === 'blue' ? 2.3 : 1.4);
        const facing = point.x > pointOn(route, Math.min(1, progress + .025)).x ? -1 : 1;
        let pose = route.snowboard ? 'board' : 'carve';
        if (grade === 'green') pose = stride > 0 ? 'wedge' : 'wedge-step';
        else if (grade === 'black' || grade === 'expert') pose = 'tuck';
        if (fall) pose = 'fall';
        place(node, pose, point, facing, fall ? 0 : stride * 5);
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
