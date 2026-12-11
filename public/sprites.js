const outfits = [
  ['#183550', '#36c6c4', '#d5fff1'],
  ['#392952', '#ec626f', '#ffe2b1'],
  ['#293951', '#efb740', '#fff3a2'],
  ['#21384d', '#869aff', '#e8ecff'],
];

const skier = [
  '.....##....', '....####...', '....#o##...', '..#s##s#...',
  '.#...##s#..', '#...###.#..', '....#.##.#!', '...##..#.!.',
  '.#######!..', '.......!.!.',
];
const skierLean = [
  '.....##....', '....####...', '....#o##...', '...s###s#..',
  '..#s###s.#.', '.#..##....!', '#..##.#..!.', '..##...#.!.',
  '.#######...', '......!.!.!',
];
const skierFall = [
  '...........', '...........', '...........', '.....##....',
  '..oo.###...', '...#oo#.#..', '.#####ss###', '##..##....#',
  '...######..', '..........!',
];
const snowplow = [
  '....###....', '....#o#....', '...#####...', '..#s###s#..',
  '.#..###..#.', '#...#.#...#', '...##.##...', '...#...#...',
  '..##...##..', '.##.....##.',
];
const boarder = [
  '......###..', '......#o#..', '.....####..', '..##sss##..',
  '.#..#ss#.#.', '....####...', '....#..#...', '...##.##...',
  '.#########.', '##.......##',
];
const tucked = [
  '...........', '.......###.', '.......#o#.', '...sss###..',
  '..#ssss#...', '..###.##...', '.....##....', '....##.....',
  '..########.', '........!!.',
];
const chair = [
  '....###....', '.....#.....', '.....#.....', '.#########.',
  '.#..##...#.', '.#.####..#.', '.#######.#.', '.#.#s###.#.',
  '.#########.', '...##.##...', '...#...#...', '..###.###..',
];
const yeti = [
  '...#####...', '..#ooooo#..', '.#osooso#..', '.#oooooo#..',
  '.#osssso#..', '##oooooo##.', '#o#oooo#oo#', '#o#oooo#oo#',
  '.##oooo##..', '..#o#oo#...', '..#o#.o#...', '.###..###..',
];
const yetiStep = [
  '...#####...', '..#ooooo#..', '.#osooso#..', '.#oooooo#..',
  '.#osssso#..', '##oooooo##.', '#o#oooo#oo#', '..#oooo#o#.',
  '..#oooo##..', '...#o#oo#..', '..#o#.#o#..', '..###..###.',
];

const skiRoutes = [
  'Logjam', 'Lodge Run', 'Agassiz', 'Rattlesnake', 'Aspen Meadows', 'Lupine Lane',
  'Lower Bowl', 'Upper Casino', 'Wild Turkey', 'Lower Northstar', 'Round Up', 'Santa Fe',
  'Volcano', 'Frontier', 'Aspen', 'Southern Belle',
];
const chairRoutes = ['Grand Canyon Express', 'Hart Prairie', 'Sunset', 'Aspen'];
const clearings = [[628, 487], [846, 452], [583, 693], [607, 211]];
const downhillSpeed = {green: 8, blue: 14, black: 22, expert: 24};

function picture(rows, palette) {
  const pixels = new Map(Object.entries(palette).map(([ink, color]) => [ink, {color, paths: []}]));
  rows.forEach((row, y) => {
    [...row].forEach((ink, x) => pixels.get(ink)?.paths.push(`M${x} ${y}h1v1h-1z`));
  });
  return [...pixels.values()];
}

export function mountainSprites(layer, svg, greenlight, featureMaps) {
  const definitions = svg('defs');
  layer.append(definitions);
  function define(id, drawing, palette) {
    const frame = svg('g', {id: 'sprite-' + id, 'shape-rendering': 'crispEdges'});
    for (const {color, paths} of picture(drawing, palette)) {
      frame.append(svg('path', {d: paths.join(''), fill: color}));
    }
    definitions.append(frame);
  }
  outfits.forEach(([shadow, jacket, goggles], i) => {
    const palette = {'#': shadow, s: jacket, o: goggles, '!': '#f8fcff'};
    define('ski' + i, skier, palette);
    define('lean' + i, skierLean, palette);
    define('fall' + i, skierFall, palette);
    define('wedge' + i, snowplow, palette);
    define('board' + i, boarder, palette);
    define('tuck' + i, tucked, palette);
  });
  const creatureColors = {'#': '#243e58', o: '#f3f8ff', s: '#818acc'};
  define('yeti', yeti, creatureColors);
  define('yeti-step', yetiStep, creatureColors);
  define('chair', chair, {'#': '#273a50', s: '#f6be67'});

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
      allRoutes.push({type, feature, path, length, reverse, phase: Math.random(), outfit: allRoutes.length % outfits.length});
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
    const size = 2.15 / pixelsPerUnit;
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
        const node = svg('use', {'data-sprite': type === 'trails' ? 'skier' : 'chair',
          'data-grade': route.feature.item.grade, 'data-run': route.feature.item.name});
        layer.append(node);
        actors.push({route, node, start: inside[Math.floor(route.phase * inside.length)]});
      }
    }

    function place(node, frame, point, flip = 1) {
      const href = '#sprite-' + frame;
      if (node.getAttribute('href') !== href) node.setAttribute('href', href);
      node.setAttribute('transform',
        `translate(${point.x.toFixed(2)} ${point.y.toFixed(2)}) scale(${size * flip} ${size}) translate(-5.5 -10)`);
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
        let pose = stride > 0 ? 'lean' : 'ski';
        if (grade === 'green') pose = 'wedge';
        else if (grade === 'black' || grade === 'expert') pose = 'tuck';
        else if (route.outfit % 2) pose = 'board';
        if (fall) pose = 'fall';
        place(node, pose + route.outfit, point, facing);
      }
      if (!roaming && !reducedMotion.matches && now >= nextYeti) {
        const clearing = clearings.find(([x, y]) => visible({x: x - 18, y}) && visible({x: x + 18, y}));
        if (clearing) {
          const node = svg('use', {'data-sprite': 'yeti'});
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
          place(roaming.node, step ? 'yeti-step' : 'yeti', {x: x + (t - .5) * 36, y: y + 5 * t + step * size * .6});
          roaming.node.setAttribute('opacity', Math.min(1, t * 8, (1 - t) * 7));
        }
      }
    }

    draw();
    if (!reducedMotion.matches) timer = setInterval(draw, 80);
  }
  return {show, stop};
}
