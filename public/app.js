import {carrier, drawCarrier} from './lift-capacity.js?v=163';
import {
  largeMap, mapOnly, international, resortOrigins, resort, name as resortName, zone, state as resortState, origin,
  reportUrl, cameraUrl, forecastUrl, parkingUrl, parksUrl, trailMapUrl, resortCameras,
  landmarks, presets, startArea, parkCity, deerValley, vail, whistler, roads,
} from './resort.js?v=163';
import {defineSprites, mountainSpriteOpacity, mountainSprites} from './sprites.js?v=163';
import {installSky, snowbowlSunlight} from './night.js?v=163';

import {mapUrl, mapFile, savedMaps, prepareMap} from './map-cache.js?v=163';

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => Array.from(document.querySelectorAll(selector));
const svgNS = 'http://www.w3.org/2000/svg';
const assetQuery = new URL(import.meta.url).search;
const reportVersion = ['snowmass','val-gardena'].includes(resort) ? 'v2' : 'v1';
const cacheKey = resort + '-report-' + reportVersion;
const forecastCacheKey = resort + '-forecast-' + reportVersion;
const spritesPreferenceKey = 'snowbowl-sprites';
const openSnowUrl = 'https://opensnow.com/location/arizonasnowbowl/snow-summary?units=imperial';
const resortReportUrl = largeMap ? reportUrl : 'https://www.snowbowl.ski/the-mountain/weather-conditions-webcams/';
const snowbowlWebcamsUrl = resortReportUrl + 'webcams/';
const liftSpecsUrl = 'https://www.skiresort.com/en/ski-resort/arizona-snowbowl/ski-lifts/';
const gondolaLiftId = 'arizonagondola';
const liftCameras = largeMap ? resortCameras : {
  arizonagondola: {name: 'Arizona Gondola', video: 'PF7oFF3_qTE', ride: '7 min', specs: 'l108104/', base: [743.35, 548.14]},
  grandcanyonexpress: {name: 'Grand Canyon Express', video: 'TQwlCPGw-7s', ride: '6½ min', specs: 'l103461/', base: [799.95, 601.19]},
  hartprairie: {name: 'Hart Prairie', video: 'Uppii4hIVQs', ride: '8 min', specs: 'l97583/', base: [721.84, 653.46],
    title: 'Hart Prairie, Aspen, Big & Little Spruce webcam'},
};
const unavailableLifts = new Set(['closed', 'on-hold', 'delayed']);

const liftClock = new Intl.DateTimeFormat('en-GB', {timeZone: zone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23'});
// Snowbowl's published ski lift hours, used when the daily report has no hours.
const regularLiftHours = [9 * 60, 16 * 60];
const dailyLiftHours = /\blifts\b[^.!?]*?\b(?:open|operate|run)\s+from\s+(\d{1,2})(?::([0-5]\d))?\s*([ap])\.?m\.?\s*(?:[-–—]|to)\s*(\d{1,2})(?::([0-5]\d))?\s*([ap])\.?m\.?/i;
const grades = {unknown: 'Unrated', green: 'Easy', blue: 'Intermediate', red: 'Red run', black: 'Advanced', expert: 'Expert', park: 'Terrain park', lift: 'Lift'};
const mapLabelSymbols = {green: '●', blue: '■', expert: '◆◆'};
const gradeOrder = {green: 0, blue: 1, red: 1.5, black: 2, expert: 3, 'double-black': 3};
const liftStatusOrder = {open: 0, 'open-as-needed': 1, 'on-hold': 2, closed: 3};
const alphabetical = new Intl.Collator('en-US', {numeric: true, sensitivity: 'base'});
const parkSizes = {'22′': 'Superpipe', Mini: 'Mini pipe', XS: 'Extra small', S: 'Small', M: 'Medium', L: 'Large'};
const parkMapUrl = 'https://www.snowbowl.ski/wp-content/uploads/sites/9/2026/09/AZSBTrailMap_25-26_-Print_Fall-26-update-scaled.png';
const map = $('#map');
const board = $('#map-board');
const mapSpace = $('#map-space');
const phoneLayout = matchMedia('(max-width:760px), (max-width:1000px) and (max-height:560px) and (pointer:coarse)');
const sortButtons = $$('[data-sort]');
const focusButton = $('#map-focus');
const reportLabel = $('#report-status');
const reloadButton = $('#reload-app');
const spritesToggle = $('#sprites-toggle');
if (location.pathname.endsWith('/reload.html')) history.replaceState(history.state, '', './?resort=' + resort);
const layers = $('.layers');
document.addEventListener('pointerdown', event => {
  if (layers.open && !layers.contains(event.target)) layers.open = false;
});
layers.addEventListener('keydown', event => {
  if (event.key === 'Escape' && layers.open) {
    layers.open = false;
    layers.querySelector('summary').focus();
  }
});
const resortToggle = $('#resort-toggle');
const resortDialog = $('#resort-dialog');
const shortNames = {megeve:'Megève',laax:'Laax',serfaus:'Serfaus','crystal-mountain':'Crystal', snoqualmie:'Snoqualmie', northstar:'Northstar', palisades:'Palisades', 'copper-mountain':'Copper',
  'arapahoe-basin':'A-Basin', snowmass:'Aspen', 'val-gardena':'Sella Ronda',tignes:'Tignes',verbier:'Verbier','portes-du-soleil':'Portes du Soleil'};
resortToggle.textContent = shortNames[resort] ?? resortName;
resortToggle.setAttribute('aria-label', 'Choose resort, ' + resortName + ', ' + resortState);
resortDialog.addEventListener('click', event => {
  if (event.target !== resortDialog) return;
  const box = resortDialog.getBoundingClientRect();
  if (event.clientX < box.left || event.clientX > box.right ||
      event.clientY < box.top || event.clientY > box.bottom) resortDialog.close();
});
const resortRows = $$('#resort-choice [data-pass]');
const favoritesKey = 'echo-favorite-resorts';
const favoritesGroup = $('#resort-favorites');
const favoriteStatus = $('#favorite-status');
let favoriteTimer;
function readFavorites() {
  const saved = readStored(favoritesKey);
  return new Set(Array.isArray(saved) ? saved : []);
}
let favorites = readFavorites();
const favoritePlacements = new Map();
window.addEventListener('storage', event => {
  if (event.key !== favoritesKey && event.key !== null) return;
  const previous = favorites;
  favorites = readFavorites();
  for (const [id, place] of favoritePlacements) {
    if (previous.has(id) !== favorites.has(id)) place();
  }
  filterResorts(false);
});
const snowPeriod = $('#snow-period');
const statsKey = 'echo-resort-summary-day';
let stats = JSON.parse($('#resort-snapshot').textContent);
const cachedStats = readStored(statsKey);
if (cachedStats?.resorts && snapshotTime(cachedStats) > snapshotTime(stats)) stats = cachedStats;
const periodKey = 'echo-snow-period';
const rememberedPeriod = readStored(periodKey);
if ([...snowPeriod.options].some(option => option.value === rememberedPeriod)) snowPeriod.value = rememberedPeriod;

for (const button of resortRows) {
  const name = button.textContent;
  const row = element('div', 'resort-row');
  const star = element('button', 'resort-star');
  star.type = 'button';
  star.setAttribute('aria-label', 'Favorite ' + name);
  star.append(icon('favorite-star'));
  button.dataset.region = button.parentElement.querySelector('h3').textContent;
  // Keep the original position so removing a favorite restores the regional order.
  const home = document.createComment(button.value);
  button.replaceWith(home, row);
  row.append(button, star);

  function placeResort() {
    const pinned = favorites.has(button.value);
    star.setAttribute('aria-pressed', String(pinned));
    if (pinned) {
      const next = [...favoritesGroup.querySelectorAll('.resort-name')]
        .find(label => name.localeCompare(label.textContent) < 0);
      favoritesGroup.insertBefore(row, next?.closest('.resort-row') ?? null);
    } else if (row.parentElement === favoritesGroup) {
      home.after(row);
    }
  }
  favoritePlacements.set(button.value, placeResort);
  placeResort();
  star.addEventListener('click', event => {
    const adding = !favorites.has(button.value);
    if (adding) favorites.add(button.value);
    else favorites.delete(button.value);
    let message = adding ? 'Added to favorites' : 'Removed from favorites';
    try { localStorage.setItem(favoritesKey, JSON.stringify([...favorites])); }
    catch { message = 'Only saved for this session'; }
    placeResort();
    filterResorts(false);
    star.focus({preventScroll:event.detail !== 0});
    favoriteStatus.textContent = message;
    clearTimeout(favoriteTimer);
    favoriteTimer = setTimeout(() => { favoriteStatus.textContent = ''; }, 1600);
  });
  const badge = new Image();
  const pass = button.dataset.pass;
  badge.alt = {ikon:'Ikon Pass', epic:'Epic Pass', power:'Power Pass', private:'Private club', mountain:''}[pass];
  badge.src = './assets/' + pass + '.svg' + assetQuery;
  button.replaceChildren(badge, element('span', 'resort-name', button.textContent),
    element('span', 'resort-lifts'), element('span', 'resort-snow'), element('span', 'resort-base'));
  if (button.value === resort) button.setAttribute('aria-current', 'true');
  button.addEventListener('click', () => {
    resortDialog.close();
    if (button.value !== resort) navigateResort(button.value);
  });
}

function navigateResort(id) {
  const url = './?resort=' + id;
  // Switching mountains on a phone should not stack up swipe-back destinations.
  if (phoneLayout.matches || navigator.standalone || matchMedia('(display-mode: standalone)').matches) location.replace(url);
  else location.assign(url);
}

const switchStatus = $('#switch-status');
let statusTimer;
function showSwitchStatus(text) {
  clearTimeout(statusTimer);
  switchStatus.hidden = !text;
  switchStatus.textContent = text;
  if (text) statusTimer = setTimeout(()=>{ switchStatus.hidden = true; },3600);
}

let switching = false;
async function switchNeighbor(link) {
  if (switching || !resortRows.some(b=>b.value===link.id)) return;
  switching = true;
  showSwitchStatus('');
  const controller = new AbortController();
  const {signal} = controller;
  const cancel = ()=>{
    controller.abort();
    showSwitchStatus('');
  };
  const events = ['pointerdown','wheel','keydown','pagehide'];
  for (const name of events) window.addEventListener(name,cancel,true);
  const timeout = setTimeout(()=>controller.abort('timeout'),25000);
  const progress = setTimeout(()=>showSwitchStatus('Opening '+link.name+'…'),1100);
  let flight;
  try {
    if (!navigator.onLine && !(await savedMaps([link.id])).has(link.id)) throw new Error('Offline');
    if (signal.aborted) return;
    flight = terrainScene.depart(link);
    await Promise.all([prepareMap(link.id,signal),new Promise(resolve=>setTimeout(resolve,flight.duration))]);
    if (signal.aborted) return;
    showSwitchStatus('');
    try {
      sessionStorage.setItem('echo-map-flight', JSON.stringify({
        to:link.id, time:Date.now(),previewMode,previewUntil,...flight.snapshot()
      }));
    } catch { /* Navigation still works when session storage is disabled. */ }
    const restore = flight.restore;
    window.addEventListener('pageshow',event=>{ if (event.persisted) restore(); },{once:true});
    navigateResort(link.id);
  } catch {
    if (!signal.aborted || signal.reason==='timeout') {
      showSwitchStatus(navigator.onLine ? 'Couldn’t load '+link.name+'. Try again.' :
        'Open '+link.name+' online once to save its map.');
      flight?.restore();
    }
    controller.abort();
  } finally {
    clearTimeout(progress);
    clearTimeout(timeout);
    for (const name of events) window.removeEventListener(name,cancel,true);
    switching = false;
  }
}

function snowAmount(value) {
  if (typeof value === 'string') return value.replace(/[”"]$/, '″');
  if (!Number.isFinite(value)) return '—';
  if (value > 0 && value < 0.1) return '<0.1″';
  return Math.round(value * 10) / 10 + '″';
}

let summaryUnavailable = false;
function renderResortStats() {
  const period = snowPeriod.selectedOptions[0];
  $('#snow-label').textContent = period.dataset.label;
  $('#snow-source').hidden = period.value !== 'modelSnow5d';
  const stamp = $('#resort-stamp');
  const offline = !navigator.onLine;
  const old = summaryUnavailable || offline || snapshotMode(stats) === 'saved';
  stamp.textContent = offline ? 'Offline · saved maps only' : old && stats.fetchedAt ? 'Updated · ' + clock(stats.fetchedAt) : '';
  for (const button of resortRows) {
    const row = stats.resorts?.[button.value];
    const lift = button.querySelector('.resort-lifts');
    const snow = button.querySelector('.resort-snow');
    const base = button.querySelector('.resort-base');
    const liftsKnown = Number.isInteger(row?.open) && row.total > 0;
    lift.textContent = liftsKnown ? row.open : '—';
    if (liftsKnown) lift.append(element('span', '', '/' + row.total));
    snow.textContent = snowAmount(row?.[period.value]);
    base.textContent = snowAmount(row?.base);
    const name = button.querySelector('.resort-name').textContent;
    const lifts = liftsKnown ? row.open + ' of ' + row.total + ' lifts reported open during the ski day' : 'Lifts unavailable';
    button.setAttribute('aria-label', [name, button.querySelector('img').alt,
      lifts, period.text + ' ' + snow.textContent, 'Base ' + base.textContent]
      .filter(Boolean).join(', '));
  }
}

snowPeriod.addEventListener('change', () => {
  try { localStorage.setItem(periodKey, JSON.stringify(snowPeriod.value)); } catch {}
  renderResortStats();
});
async function syncOfflineChoices() {
  const saved = navigator.onLine ? null : await savedMaps(resortRows.map(b=>b.value));
  for (const b of resortRows) b.disabled = !navigator.onLine && b.value!==resort && !saved?.has(b.value);
  if (!globePanel.hidden) refreshGlobe(false);
}
for (const event of ['online','offline']) window.addEventListener(event,()=>{
  if (resortDialog.open) { renderResortStats(); syncOfflineChoices(); }
});
let lastStatsCheck = 0;
resortToggle.addEventListener('click', async () => {
  renderResortStats();
  favoriteStatus.textContent = '';
  resortDialog.showModal();
  filterResorts();
  syncOfflineChoices();
  if (!navigator.onLine || Date.now() - lastStatsCheck < 60000) return;
  try {
    const response = await fetch('./api/resorts.json' + snapshotQuery(), {cache:'no-store', signal:AbortSignal.timeout(8000)});
    if (!response.ok) throw new Error('Summary unavailable');
    const next = await response.json();
    if (!next.resorts || !snapshotTime(next)) throw new Error('Invalid summary');
    lastStatsCheck = Date.now();
    summaryUnavailable = false;
    if (snapshotTime(next) > snapshotTime(stats)) {
      stats = next;
      try { localStorage.setItem(statsKey, JSON.stringify(stats)); } catch {}
    }
  } catch {
    summaryUnavailable = true;
  }
  renderResortStats();
});
const passFilters = $$('.pass-filter button');
const resortSearch = $('#resort-search');
const globeToggle = $('#globe-toggle');
const globePanel = $('#resort-globe');
let refreshGlobe;
globeToggle.addEventListener('click', async () => {
  if (!refreshGlobe) {
    globeToggle.disabled = true;
    try {
      const {createGlobe} = await import('./globe.js' + assetQuery);
      refreshGlobe = createGlobe(globePanel, resortRows, resortOrigins, showResortRows);
    } catch {
      favoriteStatus.textContent = 'Globe unavailable';
      return;
    } finally { globeToggle.disabled = false; }
  }
  globePanel.hidden = !globePanel.hidden;
  globeToggle.setAttribute('aria-expanded', String(!globePanel.hidden));
  globeToggle.querySelector('span').textContent = globePanel.hidden ? 'Globe' : 'List';
  filterResorts();
});
const aliases = {
  'kicking-horse':'Golden British Columbia BC Canadian Rockies',
  kimberley:'British Columbia BC Canadian Rockies', nakiska:'Alberta Kananaskis',
  'mont-sainte-anne':'Québec Beaupré', stoneham:'Québec', 'le-massif':'Québec Charlevoix',
  cypress:'British Columbia BC Vancouver', panorama:'British Columbia BC Invermere',
  'red-mountain':'British Columbia BC Rossland', silverstar:'British Columbia BC Vernon',
  norquay:'Mount Norquay Banff SkiBig3 Canadian Rockies Alberta',
  highlands:'Boyne Highlands Harbor Springs', snowriver:'Indianhead Blackjack Jackson Creek Summit Black River Basin',
  'mt-brighton':'Mount Brighton', 'blue-mountain-pa':'Poconos Palmerton', camelback:'Poconos',
  'jack-frost':'JFBB Poconos', 'big-boulder':'JFBB Poconos', pico:'Killington Pico Peak',
  'snow-valley':'Running Springs San Bernardino', 'sierra-at-tahoe':'Lake Tahoe',
  'snow-space':'Salzburg Flachau Wagrain St Johann Alpendorf', salen:'Lindvallen Högfjället Tandådalen Hundfjället',
  hochzillertal:'Hochfügen Fügen Kaltenbach Zillertal', hintertux:'Hintertuxer Gletscher Zillertal',
  kaprun:'Maiskogel Alpin Card', 'zell-am-see':'Schmittenhöhe Alpin Card',
  disentis:'Andermatt Sedrun', montafon:'Silvretta', 'alpe-cimbra':'Folgaria Lavarone',
  ordino:'Grandvalira Resorts Vallnord', 'pal-arinsal':'Grandvalira Resorts Vallnord',
  'la-thuile':'Espace San Bernardo', monterosa:'Champoluc Gressoney Alagna', courmayeur:'Mont Blanc',
  kronplatz:'Plan de Corones', 'tre-cime':'Drei Zinnen Tre Cime Dolomiti',
  latemar:'Alpe Cermis Latemar Pampeago', 'san-martino':'Passo Rolle',
  plose:'Bressanone', 'alpe-lusia':'Falcade Moena', carezza:'Vigo di Fassa Val di Fassa',
  'falls-creek':'Victoria', hotham:'Mount Hotham Victoria', buller:'Mount Buller Victoria',
  'coronet-peak':'Queenstown NZ', remarkables:'Queenstown NZ', 'mt-hutt':'Mount Hutt Canterbury NZ',
  arai:'Lotte アライ', 'shiga-kogen':'志賀高原', 'mt-t':'谷川岳天神平', myoko:'妙高杉ノ原',
  appi:'安比高原', furano:'富良野 Hokkaido', nekoma:'猫魔', zao:'蔵王温泉', madarao:'斑尾高原',
  'lake-songhua':'Songhua Lake 松花湖', yunding:'Secret Garden Genting Snow Park 云顶', beidahu:'北大湖', yongpyong:'Yongpyeong 용평',

  'megeve':'Mont d’Arbois Le Bettex Jaillet Megève Saint-Gervais Les Contamines Combloux',
  'grand-massif':'Flaine Samoëns Morillon Les Carroz Sixt',
  'alpe-dhuez':'Alpe d’Huez Vaujany Oz Grand Domaine',
  'deux-alpes':'Jandri Venosc Vallée Blanche Les Deux Alpes',
  'les-sybelles':'Le Corbier Saint-Sorlin La Toussuire Saint-Jean-d’Arves',
  'via-lattea':'Sestriere Sauze Montgenèvre Pragelato Milky Way Vialattea Claviere France Sansicario Sauze d’Oulx',
  'schladming':'Planai Hauser Kaibling Hochwurzen Reiteralm Ski amadé 4 Berge',
  'serfaus':'Serfaus Fiss Ladis',
  'arosa':'Arosa Churwalden Rothorn Lenzerheide',
  'laax':'Laax Flims Vorab Weisse Arena',
  'andermatt':'Gütsch Gemsstock Milez Nätschen Gurschen',
  'baqueira':'Baqueira Beret Dossau Val d’Aran',
  'perisher':'Perisher Valley Blue Cow Ridge Smiggin Holes Guthega NSW',
  'thredbo':'Kosciuszko Merritts Cruiser New South Wales NSW',
  'zillertal':'Zell Gerlos Königsleiten Zell am Ziller',
  'mayrhofen':'Penken Ahorn Finkenberg Eggalm Hippach Zillertal',
  'snowmass':"Aspen Mountain Ajax Snowmass Aspen Highlands Buttermilk Highland Bowl Colorado",
  'verbier':"Verbier Nendaz Veysonnaz La Tzoumaz Siviez Bruson Verbier Four Valleys Thyon 4 Vallees",
  'tignes':"Tignes Val d’Isère Val Claret La Daille Le Fornet Val d Isere Espace Killy",
  'stowe':"Mansfield Spruce Peak Mount Mansfield Vermont",
  'kitzbuhel':"Hahnenkamm Fleckalm Horn Jochberg Panoramabahn Kitzski Kirchberg Kitzbuehel",
  'rusutsu':"East Mountain West Mountain Isola Hokkaido",
  'portes-du-soleil':"Morzine Avoriaz Les Gets Champéry Châtel Morgins Switzerland Les Crosets",
  'st-moritz':"Corviglia Corvatsch Celerina Diavolezza Lagalb Engadin Silvaplana",
  'hakuba':"Happo-One Goryu Hakuba 47 Iwatake Tsugaike Norikura Cortina Sanosaka Kashimayari Jiigatake Nagano Japan",
  'grandvalira':"Soldeu El Tarter Pas de la Casa Canillo Encamp ",
  'solden':"Giggijoch Gaislachkogl Tiefenbach Rettenbach Soelden Ötztal",
  'val-gardena':"Selva Corvara Arabba Canazei Colfosco La Villa Campitello Ortisei Santa Cristina Alpe di Siusi Marmolada Val Gardena Gröden Seiser Alm Dolomiti Superski Sellaronda Sella Ronda Groeden Seiseralm Alta Badia Val di Fassa Passo Pordoi",

  'lake-louise':'Banff Lake Louise SkiBig3 Canadian Rockies Alberta',
  'banff-sunshine':'Sunshine Village SkiBig3 Canadian Rockies Alberta',
  tremblant:'Mont-Tremblant Laurentides Laurentians Québec',
  'whistler-blackcomb':'British Columbia BC',
  'sun-valley':'Bald Mountain Baldy Dollar Mountain Ketchum',
  'mt-bachelor':'Mount Bachelor Bend',
  'crested-butte':'Mount Crested Butte Gunnison',
  'june-mountain':'June Lake',
  fernie:'British Columbia BC Canadian Rockies',
  revelstoke:'British Columbia BC Revy',
  schweitzer:'Sandpoint Schweitzer Mountain',
  'sun-peaks':'British Columbia BC Kamloops Tod Mountain Morrisey',
  'big-white':'British Columbia BC Kelowna Okanagan',
  'blue-mountain':'Ontario Collingwood Blue Mountains Toronto Georgian Bay',
  chamonix:'Chamonix Mont Blanc Brévent Flégère Grands Montets Les Houches Argentière Le Tour Balme Vallorcine',
  'crystal-mountain':'Seattle Crystal WA', 'stevens-pass':'Seattle Stevens WA',
  'mt-baker':'Seattle Mount Baker Mt Baker Bellingham WA',
  snoqualmie:'Seattle Snoqualmie Pass Alpental Summit West Summit Central Summit East Hyak WA',
  'big-bear':'Big Bear Mountain Resort Snow Summit Big Bear Lake Los Angeles BBMR', zermatt:'Breuil Cervinia Italy',
  niseko:'Hirafu Hanazono Annupuri',
  'courchevel':'Courchevel Méribel Val Thorens Les Menuires Orelle Trois Vallées Three Valleys Brides-les-Bains La Tania Les Trois Vallées 3 Valleys Moriond Le Praz',
  'paradiski':'La Plagne Les Arcs Vallandry Montalbert Villaroger Peisey Arc 1800 Belle Plagne',
  'ski-arlberg':'St. Anton Lech Zürs Warth Stuben Sankt Anton St Christoph Schröcken St Anton am Arlberg Zuers',
  'saalbach':'Skicircus Saalbach Hinterglemm Leogang Fieberbrunn',
  'skiwelt':'Ellmau Scheffau Brixen Westendorf Wilder Kaiser Brixental Söll Soell',
  'ischgl':'Ischgl Samnaun Gampen Switzerland Silvretta Arena',
  'campiglio':'Campiglio Pinzolo Folgarida Daolasa Dolomiti di Brenta Marilleva Val di Sole Val Rendena',
  'valle-nevado':'South America', 'park-city':'Canyons', 'winter-park':'Mary Jane',
};
for (const [passArea,ids] of [
  ['Skirama Dolomiti','campiglio tonale pejo paganella monte-bondone alpe-cimbra'],
  ['Dolomiti Superski','val-gardena cortina kronplatz tre-cime latemar san-martino gitschberg plose alpe-lusia civetta carezza'],
  ['Valle d’Aosta','courmayeur la-thuile monterosa pila zermatt'],
]) for (const id of ids.split(' ')) aliases[id] = (aliases[id] ?? '') + ' ' + passArea;

function searchKey(text) {
  return key(text.normalize('NFD').replace(/\p{M}/gu,'').normalize('NFC'));
}
function showResortRows(inView, resetScroll = true) {
  for (const group of $$('#resort-choice section')) {
    for (const row of group.querySelectorAll('.resort-row')) {
      row.hidden = !row.matchesFilter || (inView && !inView.has(row.querySelector('[data-pass]')));
    }
    group.hidden = !group.querySelector('.resort-row:not([hidden])');
  }
  const empty = $('#resort-empty');
  empty.hidden = !!$('#resort-choice section:not([hidden])');
  if (!empty.hidden) empty.textContent = inView && resortRows.some(b=>b.parentElement.matchesFilter)
    ? 'No resorts in view. Zoom out or choose a region.' : 'No resorts match these filters.';
  if (resetScroll) $('#resort-choice').scrollTop = 0;
}

function filterResorts(resetScroll = true) {
  const pass = passFilters.find(button=>button.getAttribute('aria-pressed') === 'true').value;
  const query = searchKey(resortSearch.value);
  for (const button of resortRows) {
    const name = button.querySelector('.resort-name').textContent;
    const matches = [name, button.dataset.region, aliases[button.value] ?? '']
      .some(text => searchKey(text).includes(query));
    button.parentElement.matchesFilter = matches && (pass === 'all' || button.dataset.pass === pass);
  }
  if (!globePanel.hidden) refreshGlobe(resetScroll,query);
  else showResortRows(null,resetScroll);
}
resortSearch.addEventListener('input', () => filterResorts());
for (const filter of passFilters) {
  filter.addEventListener('click', () => {
    for (const chip of passFilters) chip.setAttribute('aria-pressed', String(chip === filter));
    filterResorts();
  });
}

let forecastSide = 'days';
const bigBear = resort==='big-bear';
const aspen = resort==='snowmass';
const weatherSides = aspen ? {mountain:'Snowmass',ajax:'Ajax','aspen-highlands':'Highlands',buttermilk:'Buttermilk'}
  : bigBear ? {mountain:'Snow Summit',bear:'Bear Mountain'} : null;
let weatherArea = startArea;
function syncAreaForecast(side) {
  if (!weatherSides || side==='all') return;
  if (aspen) side = ({burn:'mountain',elk:'mountain',bowl:'aspen-highlands'})[side] ?? side;
  if (side===weatherArea || !weatherSides[side]) return;
  weatherArea = side;
  renderForecast();
}
if (largeMap) {
  document.title = 'Echo Base · ' + resortName;
  $('.location').textContent = (resortName + ', ' + resortState).toUpperCase();
  $('h1').textContent = parkCity ? 'Park City Mountain' : resortName;
  $('footer span').textContent = 'Trail information © ' + $('h1').textContent + '.';
  $('.terrain-guide a[download]').href = mapUrl(resort,'routes.json');
  $('#terrain-canvas').setAttribute('aria-label', '3D ' + resortName + ' trail map');
  reportLabel.textContent = 'Checking ' + resortName + '’s report…';
  if (whistler || international || ['snowmass','stowe',
      'crested-butte','kirkwood','okemo','sun-valley','mt-bachelor','schweitzer','taos','june-mountain',
      'wildcat','attitash','sunapee','mount-snow','hunter','stratton','sugarbush','sunday-river','seven-springs','loon',
      'sun-peaks','big-white','blue-mountain'].includes(resort)) {
    $('#dem-credit').hidden = false;
    $('.terrain-credit').firstChild.textContent = 'Copernicus · ESA WorldCover · ';
    $('.terrain-guide .terrain-source').textContent = 'Copernicus DEM GLO-30 · ESA WorldCover 2021';
    $('.terrain-guide .route-source').textContent = 'OpenSkiMap and local estimates';
    if (resort === 'zermatt') {
      $('.terrain-credit').firstChild.textContent = '© swisstopo · Copernicus · ESA · ';
      $('.terrain-guide .terrain-source').textContent = 'swissALTI3D © swisstopo · Copernicus DEM GLO-30 · ESA WorldCover 2021';
    }
  }
}

const areas = presets ?? (parkCity
  ? {mountain: {name: 'Mountain'}, all: {name: 'Both'}, canyons: {name: 'Canyons'}}
  : {mountain: {name: resortName}});
for (const [id, area] of Object.entries(areas)) {
  const button = element('button', '', area.name);
  button.dataset.village = id;
  button.setAttribute('aria-pressed', String(id === startArea));
  button.addEventListener('click', () => {
    clearSelection();
    syncAreaForecast(id);
    terrainScene?.village(id);
  });
  $('#village-views').append(button);
}

reloadButton.addEventListener('click', () => {
  if (!navigator.onLine) {
    reloadButton.textContent = 'Go online to reload';
    return;
  }
  const url = new URL('./reload.html', location.href);
  url.searchParams.set('resort',resort);
  url.searchParams.set('t', String(Date.now()));
  location.replace(url);
});
window.addEventListener('online', () => { reloadButton.textContent = 'Reload app'; });
let selected = null;
let viewBeforeSelection = null;
let phoneView = 'map';
let tab = 'trails';
const initialTrailFilter = mapOnly ? 'all' : 'open';
let trailFilter = initialTrailFilter;
if (mapOnly) {
  $('.run-filter').replaceChildren(element('span','private-label',international ? 'Map only' : resort==='mt-baker' ? 'Trail map' : 'Private · Map only'));
  $('.metrics').hidden = true;
  for (const button of $$('[data-tab=cameras], [data-phone-view=cameras]')) button.hidden = true;
  document.body.classList.add('map-only');
}
let sortColumn = 'difficulty';
let sortDirection = 1;
const defaultMapFilter = mapOnly ? 'all' : $('[data-runs][aria-pressed=true]').dataset.runs;
let mapFilter = defaultMapFilter;
let mapFilterChosen = false;
let spritesEnabled = readStored(spritesPreferenceKey) !== false;
spritesToggle.setAttribute('aria-pressed', String(spritesEnabled));
let report = readStored();
let reportRequest = null;
let dataMode = report ? 'saved' : 'unavailable';
let forecast = readStored(forecastCacheKey);
let forecastRequest = null;
let forecastMode = forecast ? 'saved' : 'unavailable';
let assets;
let catalog;
let notes;
// Each place has a position in the painting and local east/north metres
// for the terrain. Humphreys Peak lies beyond the illustrated map.
const features = {
  trails: new Map(), lifts: new Map(),
  places: largeMap ? landmarks : [
    {name: 'Agassiz Peak', kind: 'peak', art: [615,49], ground: [1661,-558], feet: 12356},
    {name: 'Humphreys Peak', kind: 'peak', ground: [1640,1715], feet: 12633},
    {name: 'Agassiz Lodge', kind: 'lodge', art: [731,574], ground: [-891,-37], side: -1},
    {name: 'Hart Prairie Lodge', kind: 'lodge', art: [756,617], ground: [-1297,-11], side: 0},
    {name: 'Fremont Bar/Restaurant', kind: 'lodge', art: [879,612], ground: [-1284,-174], side: 1},
    {name: 'Upper Bowl', kind: 'area', art: [521,122], ground: [1385,95]},
  ],
};
const parkFeatures = [];
let indexedReport, skiDayReport;
const labelAnchors = new Map();
let labelFrame = null;
let labelLayout = null;
let spriteScene;
let spriteDelay;
// The painted renderer is retained for development. No runtime switch.
const terrainMode = board.classList.contains('is-terrain-3d');

function key(name) {
  return name.toLowerCase().replace(/[^a-z0-9\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/g, '');
}

function svg(name, attrs = {}) {
  const node = document.createElementNS(svgNS, name);
  for (const [attr, value] of Object.entries(attrs)) node.setAttribute(attr, value);
  return node;
}

function element(tag, classes = '', content = '') {
  const node = document.createElement(tag);
  node.className = classes;
  node.textContent = content;
  return node;
}

function icon(name) {
  const node = svg('svg', {'aria-hidden': 'true'});
  node.append(svg('use', {href: '#' + name}));
  return node;
}

function readStored(storageKey = cacheKey) {
  try { return JSON.parse(localStorage.getItem(storageKey)); }
  catch { return null; }
}

function activeAlerts(snapshot = report) {
  const now = snapshot === report ? Date.now() : snapshotTime(snapshot);
  return (snapshot?.alerts ?? []).filter(alert => !alert.expiresAt || Date.parse(alert.expiresAt) > now);
}

function statusFor(item, kind, source = indexedReport) {
  const id = key(item.name);
  const reported = source[kind].get(id);
  if (kind === 'lifts' && reported?.status !== 'closed') {
    const alertStatus = activeAlerts(source.snapshot).map(alert => alert.lifts?.[id]).find(Boolean);
    if (alertStatus) return {...reported, status: alertStatus};
  }
  // Snowbowl omits the tree zones from its lift-by-lift trail list.
  // Use mapped access only while a zone has no direct resort status.
  const access = reported?.access ?? (item.zone && reported?.status ? undefined : item.access);
  if (kind === 'trails' && access && reported?.status !== 'closed') {
    const liftStatus = statusFor({name: access}, 'lifts', source).status;
    if (unavailableLifts.has(liftStatus)) {
      return {...reported, status: 'closed', groomed: false, inferredFromLift: true, access, liftStatus};
    }
  }
  if (kind === 'trails' && reported?.groomed && reported.status !== 'open') {
    return {...reported, groomed: false};
  }
  if (kind === 'trails' && !reported?.status && item.accessTrails?.length &&
      item.accessTrails.every(name => statusFor({name}, 'trails', source).status === 'closed')) {
    return {...reported, status: 'closed', inferredFromAccess: true};
  }
  return reported ?? {};
}

function skiLiftHours() {
  const hours = (report?.mountainUpdate ?? []).join(' ').match(dailyLiftHours);
  if (!hours) return regularLiftHours;
  const toMinutes = (hour, minute, period) => (Number(hour) % 12 + (period.toLowerCase() === 'p' ? 12 : 0)) * 60 + Number(minute ?? 0);
  const opens = toMinutes(...hours.slice(1, 4));
  const closes = toMinutes(...hours.slice(4, 7));
  return opens < closes ? [opens, closes] : regularLiftHours;
}

function liftHoursNow(date = new Date()) {
  const [opens, closes] = skiLiftHours();
  const [hour, minute] = liftClock.format(date).split(':').map(Number);
  return {opens, closes, now: hour * 60 + minute};
}

function liftDetailStatus(item) {
  const status = statusFor(item, 'lifts').status;
  if (dataMode !== 'live' || !navigator.onLine || !status || unavailableLifts.has(status)) return {status};
  const {opens, closes, now} = liftHoursNow();
  if (now < opens) {
    const openingHour = Math.floor(opens / 60);
    const openingMinute = opens % 60;
    const opening = `${openingHour % 12 || 12}${openingMinute ? ':' + String(openingMinute).padStart(2, '0') : ''}${openingHour < 12 ? 'am' : 'pm'}`;
    return {opening, status: 'scheduled'};
  }
  return {status: now >= closes ? 'closed' : status};
}

function indexReport() {
  function index(snapshot) {
    const source = {snapshot};
    for (const type of ['trails','lifts','parks']) {
      source[type] = new Map((snapshot?.[type] ?? []).map(item => [key(item.name), item]));
    }
    return source;
  }
  indexedReport = index(report);
  skiDayReport = report?.skiDay ? index(report.skiDay) : indexedReport;
}

function mapReport() {
  return dayPreview ? skiDayReport : indexedReport;
}

function automaticMapFilter() {
  if (!report || activeAlerts().some(a=>a.resortClosed)) return 'all';
  // Keep an overview available while the resort has no open terrain.
  if (largeMap && !report.trails.some(t=>t.status==='open') && !report.lifts.some(l=>l.status==='open')) return 'all';
  return defaultMapFilter;
}

function refreshReport(force = false) {
  if (reportRequest) return reportRequest;
  if (!navigator.onLine) {
    if (!mapFilterChosen) setMapFilter(automaticMapFilter());
    renderReport();
    return;
  }
  reportLabel.textContent = 'Checking ' + resortName + '’s report…';
  reportRequest = fetchReport(force).finally(() => {
    reportRequest = null;
    if (!mapFilterChosen) setMapFilter(automaticMapFilter());
    indexReport();
    renderReport();
    if (detailDialog.open && selected) {
      const lift = selected.type === 'lifts';
      const badge = $('#detail-body .state');
      if (!lift || !badge?.classList.contains(statusFor(selected.item, 'lifts').status)) openDetail();
    }
  });
  return reportRequest;
}

async function fetchReport(force) {
  try {
    const next = await fetchSnapshot('report', force);
    if (!next.trails?.length || !next.lifts?.length || !snapshotTime(next)) throw new Error('Empty report');
    if (snapshotTime(next) < snapshotTime(report)) return true;
    if (next.alerts == null && report?.alerts) {
      next.alerts = report.alerts;
      next.alertsSaved = true;
    }
    report = next;
    dataMode = snapshotMode(next);
    try { localStorage.setItem(cacheKey, JSON.stringify(report)); } catch {}
    return true;
  } catch {
    dataMode = report ? 'saved' : 'unavailable';
    return false;
  }
}

// Share a cache key across users for each publication window. A manual
// refresh still gets a new minute-level key when Pages has an older copy.
// Pages starts at :13. Allow time to collect and deploy before foreground checks.
function snapshotQuery(force=false, operations=false) {
  if (force) return '?refresh=' + Math.floor(Date.now()/60_000);
  const minutes = operations && !mapOnly ? 15 : 60;
  return '?window=' + Math.floor((Date.now()/60_000 - 20) / minutes);
}
async function fetchSnapshot(name, force) {
  const refresh = snapshotQuery(force, name === 'report');
  const result = await fetch('./api/' + (largeMap ? resort+'/' : '') + name + '.json' + refresh, {
    cache: 'no-store', signal: AbortSignal.timeout(11000),
  });
  if (!result.ok) throw new Error('Conditions unavailable');
  return result.json();
}

function snapshotMode(data) {
  const hour = Number(liftClock.format(new Date()).slice(0, 2));
  const limit = hour >= 8 && hour < 18 ? 90 : 270;
  const checked = Date.parse(data.checkedAt) || snapshotTime(data);
  return !data.stale && checked > Date.now() - limit * 60_000 ? 'live' : 'saved';
}

function snapshotTime(data) {
  return Date.parse(data?.fetchedAt) || 0;
}

function clock(iso) {
  return new Date(iso).toLocaleString('en-US', {
    timeZone: zone, month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit',
  });
}

function planDay(date) {
  return new Date(date+'T12:00:00Z').toLocaleDateString('en-US',{timeZone:zone,weekday:'short',month:'short',day:'numeric'});
}

function renderReportStatus() {
  const prefix = !navigator.onLine ? 'Offline' : dataMode === 'live' ? 'Checked' : 'Last checked';
  if (resort==='mt-baker' && report?.planDate) {
    const date = planDay(report.planDate);
    reportLabel.textContent = 'Lift plan · ' + date + ' · ' + prefix + ' ' + clock(report.checkedAt ?? report.fetchedAt);
    return;
  }
  reportLabel.textContent = resort==='mt-baker' ? 'Lift plan unavailable' : international ? 'Check resort for lift status' : mapOnly ? 'Private · No public operations report' : report ? `${prefix} · ${clock(report.checkedAt ?? report.fetchedAt)}`
    : navigator.onLine ? resortName + '’s report unavailable' : 'Offline · no saved report';
  $('#status-dot').classList.toggle('live', !mapOnly && navigator.onLine && dataMode === 'live');
}

function renderReport() {
  syncMapTime();
  renderReportStatus();
  const trails = report?.trails.map(item => statusFor(item, 'trails')) ?? [];
  const lifts = report?.lifts.map(item => statusFor(item, 'lifts')) ?? [];
  $('#trail-count').textContent = report ? `${trails.filter(t => t.status === 'open').length}/${trails.length}` : '—';
  $('#groom-count').textContent = report ? trails.filter(t => t.groomed).length : '—';
  $('#lift-count').textContent = report ? `${lifts.filter(lift => lift.status === 'open').length}/${lifts.length}` : '—';
  const alerts = activeAlerts();
  $('#map-alerts').hidden = !alerts.length;
  $('#suspension-label').hidden = !alerts.some(a=>a.resortClosed);
  if (tab === 'forecast') renderForecast();
  else if (tab === 'cameras') renderCameras();
  else renderCatalog();
  updateLayers();
}

function catalogItems(type) {
  const inMap = assets[type];
  const complete = new Map((catalog[type] ?? []).map(t => [key(t.name), t]));
  for (const trail of report?.[type] ?? []) complete.set(key(trail.name), trail);
  for (const feature of inMap) {
    const id = key(feature.name);
    const entry = complete.get(id);
    complete.set(id, {...entry, ...feature});
  }
  return Array.from(complete.values());
}

function stateBadge(status) {
  return element('span', 'state ' + (status ?? ''), status?.replaceAll('-', ' ') ?? 'Unknown');
}

function gondolaServiceNotice(snapshot) {
  const services = activeAlerts(snapshot).map(alert => alert.gondolaServices);
  return {
    scenic: services.find(service => service?.scenic)?.scenic,
    chairsOnly: services.some(service => service?.chairsOnly),
  };
}

function gondolaServiceBadges(ski, {showUnlisted = false, opening} = {}) {
  const {scenic, chairsOnly} = gondolaServiceNotice();
  const summary = element('div', 'gondola-services');
  const skiBadge = stateBadge(ski);
  if (opening) skiBadge.textContent = `Opens ${opening}`;
  skiBadge.prepend('Ski lift · ');
  summary.append(skiBadge);
  if (scenic || showUnlisted) {
    const scenicBadge = stateBadge(scenic);
    if (scenic === 'closed') scenicBadge.textContent = 'Unavailable';
    if (!scenic) scenicBadge.textContent = 'Status unlisted';
    scenicBadge.prepend('Scenic rides · ');
    summary.append(scenicBadge);
  }
  if (ski === 'open' && chairsOnly) summary.append(element('span', 'state', '6-seat chairs only'));
  return summary;
}

function sortValue(item, type) {
  const status = statusFor(item, type);
  if (type === 'lifts') return liftStatusOrder[status.status] ?? 4;
  switch (sortColumn) {
    case 'grooming': return status.groomed ? 1 : 0;
    case 'pitch': return notes.runs?.[key(item.name)]?.pitch?.short ?? null;
    default: return item.tripleBlack ? 3.5 : item.doubleBlue ? 1.5 : gradeOrder[item.grade] ?? 4;
  }
}

function compareListings(a, b, type) {
  const byName = alphabetical.compare(a.name, b.name);
  if (type === 'lifts') return sortValue(a, type) - sortValue(b, type) || byName;
  if (sortColumn === 'name') return sortDirection * byName;
  const aValue = sortValue(a, type);
  const bValue = sortValue(b, type);
  if (aValue === null || bValue === null) return Number(aValue === null) - Number(bValue === null) || byName;
  return sortDirection * (aValue - bValue) || byName;
}

function waitText(item) {
  if (!largeMap || item.status !== 'open' || !Number.isFinite(item.wait) || !navigator.onLine ||
      dataMode !== 'live' || snapshotMode(report) !== 'live' || snapshotTime(report) <= Date.now() - 30 * 60_000) return '';
  return item.wait + ' min';
}

function liftCarrier(item, status, snapshot = report) {
  return carrier(resort, item, status, !largeMap && gondolaServiceNotice(snapshot).chairsOnly);
}

function showCapacity(target, item, status) {
  const icon = liftCarrier(item, status);
  if (!icon) return;
  const canvas = element('canvas');
  canvas.width = 84;
  canvas.height = 66;
  const ctx = canvas.getContext('2d');
  ctx.scale(3,3);
  ctx.translate(14,11);
  drawCarrier(ctx, icon);
  target.append(canvas);
  target.classList.add('capacity');
  target.title = icon.label;
  target.setAttribute('aria-label', icon.label);
}

function renderCatalog() {
  for (const button of $$('[data-filter]')) {
    button.setAttribute('aria-pressed', String(button.dataset.filter === trailFilter));
  }
  renderListings('lifts', $('#lift-rows'), 'all');
  renderListings('trails', $('#catalog-rows'), trailFilter);
}

function renderListings(type, list, listingFilter) {
  const area = $('#area-filter').value;
  const displayed = catalogItems(type).filter(item => {
    const status = statusFor(item, type);
    if (area && area !== (status.area ?? item.area) && !(status.areas ?? item.areas)?.includes(area)) return false;
    if (listingFilter === 'all') return true;
    if (listingFilter === 'groomed') return status.groomed;
    return status.status === listingFilter;
  });
  displayed.sort((a, b) => compareListings(a, b, type));
  list.replaceChildren();
  if (!displayed.length) {
    const message = type === 'trails' && listingFilter === 'open' && !report
      ? 'Trail status unavailable. Choose All to see the trail list.'
      : 'No matching ' + (type === 'trails' ? 'trails.' : 'lifts.');
    list.append(element('p', 'empty', message));
    return;
  }
  for (const item of displayed) {
    const current = statusFor(item, type);
    const grade = type === 'lifts' ? 'lift' : item.grade === 'double-black' ? 'expert' : item.grade;
    const row = element('button', 'trail-row');
    row.type = 'button';
    row.classList.toggle('selected', selected?.item.name === item.name && selected?.type === type);
    row.dataset.key = key(item.name);
    row.dataset.type = type;
    const difficulty = element('i', 'grade ' + grade);
    difficulty.setAttribute('role', 'img');
    difficulty.setAttribute('aria-label', item.tripleBlack ? 'Triple black diamond' : item.doubleBlue ? 'Advanced intermediate' : grades[grade] ?? 'Trail');
    difficulty.classList.toggle('double-blue', Boolean(item.doubleBlue));
    difficulty.classList.toggle('triple-black', Boolean(item.tripleBlack));
    row.append(difficulty, element('strong', '', item.name));
    if (type === 'trails') {
      if (current.status === 'closed') {
        row.classList.add('is-closed');
        row.setAttribute('aria-description', current.inferredFromAccess || current.inferredFromLift ? 'Likely closed' : 'Closed');
      }
      const pitch = notes.runs?.[key(item.name)]?.pitch;
      const grooming = element('span', 'row-grooming', current.groomed ? 'Groomed' : '');
      const reading = element('span', 'row-pitch', pitch ? angleText(pitch.short) : '');
      if (pitch) {
        reading.title = 'Steepest 150 feet';
        reading.setAttribute('aria-label', angleText(pitch.short) + ' over the steepest 150 feet');
      }
      row.append(grooming, reading);
    } else {
      row.classList.add('lift-row');
      showCapacity(difficulty, item, current);
      if (row.dataset.key === gondolaLiftId) row.append(gondolaServiceBadges(current.status));
      else {
        const badge = stateBadge(current.status);
        if (current.midOnly) badge.textContent = 'Mid-station only';
        if (waitText(current)) {
          badge.textContent = waitText(current) + ' wait';
          badge.title = 'Reported ' + clock(report.fetchedAt);
        }
        row.append(badge);
      }
    }
    row.addEventListener('click', () => {
      if (item.grade === 'park') {
        const park = parkFeatures.find(entry => entry.park.name === item.name);
        if (park) {
          if (phoneLayout.matches) setPhoneView('map');
          terrainScene?.focusPark(item.name);
          park.open();
          return;
        }
      }
      select(item, type, true);
    });
    list.append(row);
  }
}

function sourceLink(source, url) {
  const anchor = element('a', 'source-link', source + ' ↗');
  anchor.href = url;
  anchor.target = '_blank';
  anchor.rel = 'noopener';
  return anchor;
}

function refreshForecast(force = false) {
  if (forecastRequest || !navigator.onLine) return forecastRequest;
  forecastRequest = fetchForecast(force).finally(() => {
    forecastRequest = null;
    if (tab === 'forecast') renderReportStatus();
    renderForecast();
  });
  renderForecast();
  return forecastRequest;
}

async function fetchForecast(force) {
  try {
    const next = await fetchSnapshot('forecast', force);
    if (!next.days?.length || !next.updatedAt || !snapshotTime(next)) throw new Error('Empty forecast');
    if (snapshotTime(next) < snapshotTime(forecast)) return true;
    forecast = next;
    forecastMode = snapshotMode(next);
    try { localStorage.setItem(forecastCacheKey, JSON.stringify(next)); } catch {}
    return true;
  } catch {
    forecastMode = forecast ? 'saved' : 'unavailable';
    return false;
  }
}

function snowInTenths(range) {
  if (!Array.isArray(range) || range.length !== 2 || !range.every(value => Number.isFinite(value) && value >= 0) || range[0] > range[1]) return null;
  return range.map(value => Math.round(value * 10));
}

function snowText(range) {
  if (!range) return '—';
  const [low, high] = range.map(value => value / 10);
  return low === high ? `${low}″` : `${low}–${high}″`;
}

function skiDaySnow(previousNight, daySnow) {
  const overnight = snowInTenths(previousNight);
  const daytime = snowInTenths(daySnow);
  if (!overnight && !daytime) return null;
  // Add at the displayed precision so both ends of the total match the two periods.
  const total = overnight && daytime ? overnight.map((amount, index) => amount + daytime[index]) : null;
  const list = element('dl', 'forecast-snow');
  list.setAttribute('aria-label', 'Forecast snowfall for the ski day');
  for (const [label, range, description] of [
    ['Overnight', overnight, 'Snow forecast for the night before this ski day'],
    ['Daytime', daytime, 'Snow forecast for the daytime period'],
    ['Total snow', total, 'Overnight and daytime snow combined'],
  ]) {
    const reading = element('div');
    const value = element('dd', '', snowText(range));
    value.title = range ? description : 'Forecast unavailable';
    reading.append(element('dt', '', label), value);
    list.append(reading);
  }
  return list;
}

function temperatureReading(value, unit = '°') {
  const temperature = value == null || value === '' ? NaN : Number(value);
  if (!Number.isFinite(temperature)) return element('span', '', '—');
  const reading = element('span', 'forecast-temp-reading', temperature + unit);
  reading.dataset.band = temperature <= 0 ? 'zero'
    : temperature < 20 ? 'violet'
    : temperature <= 32 ? 'blue'
    : temperature < 50 ? 'amber' : 'orange';
  return reading;
}

function feelsLikeTemperature(value, wind) {
  const temperature = value == null || value === '' ? NaN : Number(value);
  const speed = Number(/^\s*(?:[NSEW]{1,3}\s+)?(\d+(?:\.\d+)?)\s*mph\b/i.exec(wind ?? '')?.[1]);
  if (!Number.isFinite(temperature) || !Number.isFinite(speed)) return null;
  const air = Math.round(temperature);
  if (temperature > 50 || speed <= 3) return air;
  // National Weather Service wind chill for °F and sustained wind in mph.
  const windFactor = speed ** .16;
  const chill = Math.round(35.74 + .6215 * temperature - 35.75 * windFactor + .4275 * temperature * windFactor);
  return Math.min(air, chill);
}

function skiDayTemperatures(skiHours) {
  // The forecast API sends eight hourly slots in order from 9 AM through 4 PM.
  if (skiHours?.length !== 8) return null;
  const samples = [skiHours[0], skiHours[3], skiHours[7]];
  const air = samples.map(hour => Number.isFinite(hour?.temperature) ? Math.round(hour.temperature) : null);
  if (air.every(value => value === null)) return null;
  const chill = samples.map(hour => feelsLikeTemperature(hour?.temperature, hour?.wind));
  const table = element('table', 'forecast-day-temperatures');
  table.setAttribute('aria-label', 'Ski-hour temperatures in ' + resortState + ' time');
  const header = table.createTHead().insertRow();
  header.append(element('td'));
  for (const [index, time] of ['9 AM', 'Noon', '4 PM'].entries()) {
    const column = element('th', '', time);
    column.scope = 'col';
    const sample = samples[index];
    if (sample?.observedAt) {
      const source = element('small', 'forecast-reading-source', 'Observed');
      source.title = `Snowbowl station reading at ${clock(sample.observedAt)}`;
      column.append(source);
    } else if (sample?.archivedForecast) {
      column.append(element('small', 'forecast-reading-source', 'Forecast'));
    }
    header.append(column);
  }
  const body = table.createTBody();
  for (const [label, values] of [['Air temp', air], ['Feels like', chill]]) {
    if (values.every(value => value === null)) continue;
    const row = body.insertRow();
    const heading = element('th', '', label);
    heading.scope = 'row';
    row.append(heading);
    for (const value of values) row.insertCell().append(temperatureReading(value, '°F'));
  }
  return table;
}

function weatherReading(weather) {
  const type = /snow|flurr|sleet|blizzard|wintry mix/i.test(weather) ? 'snow'
    : /rain|shower|drizzle|thunder/i.test(weather) ? 'rain'
    : /wind|breez|gust/i.test(weather) ? 'wind'
    : /cloud|overcast|fog|mist/i.test(weather) ? 'cloud'
    : /sun|clear/i.test(weather) ? 'sun'
    : '';
  const row = element('div', 'forecast-weather');
  const mark = element('span', 'weather-icon ' + type);
  if (type) mark.append(icon('weather-' + type));
  row.append(mark, element('span', '', weather));
  return row;
}

function roadReport(alert) {
  if (largeMap) {
    const card = element('section','road-report');
    const head = element('div','forecast-heading');
    head.append(element('h3','','Roads & parking'), sourceLink(...roads),
      sourceLink('Parking',parkingUrl));
    card.append(head);
    if (aspen) {
      const travel = element('p','','The four mountains have separate bases. Take the bus between them. ');
      travel.append(sourceLink('RFTA routes','https://www.rfta.com/'));
      card.append(travel);
    }
    if (bigBear) {
      const travel = element('p','','No ski connection between bases. The free shuttle runs on select dates. ');
      travel.append(sourceLink('Shuttle schedule','https://www.bigbearmountainresort.com/transportation/shuttles'));
      card.append(travel);
    }
    for (const road of report?.roads ?? []) card.append(element('p','',road));
    return card;
  }
  const table = forecast?.reportedSnow;
  const notice = alert?.roadNotice || report?.roadNotice || table?.roadNotice;
  const fromTable = !alert && !report?.roadNotice && !!table?.roadNotice;
  const source = fromTable ? forecast : report;
  const published = alert ? alert.startsAt : fromTable ? table.updatedAt : forecast?.mountainUpdateAt;
  const saved = !navigator.onLine || (fromTable ? forecastMode : dataMode) !== 'live' ||
    (alert && report.alertsSaved);
  const checked = report?.roadNotice !== undefined && report.alerts != null &&
    !report.alertsSaved && report.mountainUpdate?.length && !saved;
  const card = element('section', 'road-report');
  const heading = element('div', 'forecast-heading');
  const title = element('h3', '', 'Snowbowl Road');
  title.prepend(icon('road-car'));
  heading.append(title, sourceLink('Snow report', resortReportUrl));
  card.append(heading);
  if (notice) {
    card.classList.add('has-notice');
    const stamp = Date.parse(published) <= snapshotTime(source) ? published : source.fetchedAt;
    const label = saved ? 'Saved notice' : stamp === published ? 'Posted' : 'Checked';
    card.append(element('small', '', label + ' · ' + clock(stamp) + (saved ? ' · Verify before driving' : '')),
      element('p', '', notice));
  } else {
    const status = checked ? 'No notice posted' : 'Status unconfirmed';
    card.append(element('p', '', '4WD or chains · ' + status));
  }
  return card;
}

function resortConditions(weather, name) {
  const snow = weather?.reportedSnow;
  const update = report?.areaUpdates?.[name] ?? report?.mountainUpdate ?? [];
  if (!snow && !update.length) return null;
  const card = element('section', 'resort-conditions');
  const heading = element('div', 'forecast-heading');
  heading.append(element('h3', '', name + ' report'), sourceLink(whistler || weatherSides ? 'Resort' : resortName, resortReportUrl));
  card.append(heading);
  if (snow && Object.keys(snow.values).length) {
    const totals = element('dl', 'resort-snow-totals');
    for (const [field, name] of [['last24', '24 hr'], ['last48', '48 hr'], largeMap ? ['last7', '7 days'] : ['last72', '72 hr'],
      ['base', 'Base'], ['season', 'Season']]) {
      const value = snow.values[field];
      if (!value) continue;
      const metric = element('div');
      metric.append(element('dt', '', name), element('dd', '', value));
      totals.append(metric);
    }
    card.append(totals);
    if (snow.conditions) card.append(element('p','',snow.conditions));
    if (snow.updatedAt) card.append(element('p', 'resort-report-time', `Updated ${clock(snow.updatedAt)}`));
  }
  if (update.length) {
    const note = element('section', 'resort-update');
    const title = element('h4', '', 'Mountain update');
    const published = weather?.mountainUpdateAt;
    if (published && Date.parse(published) <= Date.parse(report.fetchedAt)) {
      title.append(element('small', '', clock(published)));
    }
    note.append(title, ...update.map(paragraph => element('p', '', paragraph)));
    card.append(note);
  }
  return card;
}

function resortAlerts(alerts) {
  if (!alerts.length) return null;
  const section = element('section', 'resort-alerts');
  section.id = 'resort-alerts';
  const header = element('div', 'forecast-heading');
  header.append(element('h3', '', 'Resort alerts'), sourceLink(whistler ? 'Resort' : resortName, resortReportUrl));
  section.append(header);
  if (!navigator.onLine || dataMode !== 'live' || report.alertsSaved) {
    section.append(element('p', 'alert-saved', 'Last saved alerts'));
  }
  if (alerts.some(alert => Object.hasOwn(alert.lifts ?? {}, gondolaLiftId) || alert.gondolaServices?.scenic || alert.gondolaServices?.chairsOnly)) {
    section.append(gondolaServiceBadges(statusFor({name: 'Arizona Gondola'}, 'lifts').status));
  }
  for (const alert of alerts) {
    const notice = element('div', 'resort-notice');
    notice.append(element('strong', '', (alert.saved ? 'Saved · ' : '') + alert.title), element('p', '', alert.text));
    if (largeMap && alert.weather) notice.append(sourceLink('National Weather Service','https://forecast.weather.gov/MapClick.php?lat='+origin[1]+'&lon='+origin[0]));
    section.append(notice);
  }
  return section;
}

function weatherPicker(sides, selected, change) {
  const picker = element('div','weather-side');
  for (const [id,name] of Object.entries(sides)) {
    const button = element('button','',name);
    button.setAttribute('aria-pressed',String(id===selected));
    button.onclick = () => { change(id); renderForecast(); };
    picker.append(button);
  }
  return picker;
}

function renderForecast() {
  const weather = aspen && weatherArea!=='mountain' ? forecast?.areas?.[weatherArea]
    : bigBear && weatherArea==='bear' ? forecast?.bear : forecast;
  const panel = $('#forecast');
  const notices = activeAlerts();
  const road = notices.find(item => item.roadNotice);
  // Keep lift service badges even when a single notice covers both topics.
  const alerts = resortAlerts(notices.filter(item => item !== road ||
    Object.keys(item.lifts ?? {}).length || Object.keys(item.gondolaServices ?? {}).length));
  const sides = weatherSides;
  const picker = sides && weatherPicker(sides, weatherArea, id=>{ weatherArea=id; });
  const reportCard = resortConditions(weather, sides ? sides[weatherArea] : resortName);
  const header = element('div', 'forecast-heading');
  const sources = element('div', 'forecast-sources');
  const days = weather?.[forecastSide] ?? weather?.days ?? [];
  const nwsUrl = largeMap ? weather?.[forecastSide + 'Nws'] : weather?.windChillSourceUrl;
  sources.append(sourceLink(weather?.source === 'Open-Meteo' ? 'Open-Meteo' : largeMap ? resortName : 'OpenSnow', weather?.sourceUrl ?? (largeMap ? forecastUrl : openSnowUrl)));
  if (nwsUrl && days.some(day => !day.extended && day.skiHours?.some(hour => !hour?.model && hour?.temperature != null))) {
    const nws = sourceLink('NWS', nwsUrl);
    nws.title = 'National Weather Service ski-hours temperatures and wind chill';
    sources.append(nws);
  }
  if (weather?.observationSourceUrl && weather.days.some(day => day.skiHours?.some(hour => hour?.observedAt))) {
    const station = sourceLink('Station', weather.observationSourceUrl);
    station.title = 'Snowbowl weather station observations';
    sources.append(station);
  }
  header.append(element('h3', '', vail ? 'Vail Summit' : 'Mid-mountain'), sources);
  panel.replaceChildren(...[!international && roadReport(road), alerts, picker, reportCard, header].filter(Boolean));
  const freshness = element('p', 'forecast-freshness');
  if (!weather) {
    freshness.textContent = forecastRequest ? 'Checking the forecast…'
      : navigator.onLine ? 'Forecast unavailable' : 'Offline · no saved forecast';
    panel.append(freshness);
    return;
  }
  if (parkCity) panel.append(weatherPicker({days:'Mountain',canyons:'Canyons'},forecastSide,id=>{ forecastSide=id; }));
  const from = (weather.source === 'Open-Meteo' ? 'Checked ' : 'Source updated ') + clock(weather.updatedAt);
  const state = !navigator.onLine ? 'Offline · saved forecast' : forecastMode !== 'live' ? 'Saved forecast' : '';
  freshness.textContent = state ? state + ' · ' + from : from;
  if (days.some(day => day.skiHours?.some(hour => hour?.model))) {
    freshness.append(element('br'), 'Hourly gaps filled by ', sourceLink('Open-Meteo', 'https://open-meteo.com/'));
  }
  panel.append(freshness);
  const dateParts = new Intl.DateTimeFormat('en-US', {
    timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(new Date());
  const {year, month, day: dayOfMonth} = Object.fromEntries(dateParts.map(({type, value}) => [type, value]));
  const today = `${year}-${month}-${dayOfMonth}`;
  const forecastByDate = new Map(days.map(day => [day.date, day]));
  const firstExtended = days.find(day => day.extended && day.date >= today);
  for (const day of days) {
    if (day.date < today) continue;
    if (day === firstExtended) {
      const heading = element('div', 'forecast-heading');
      heading.append(element('h3', '', 'Extended outlook'), sourceLink('Open-Meteo', 'https://open-meteo.com/'));
      const saved = state || weather[forecastSide + 'OutlookSaved'];
      const stamp = weather[forecastSide + 'OutlookAt'];
      const checked = stamp ? (saved ? 'Saved ' : 'Checked ') + clock(stamp) + ' · ' : '';
      panel.append(heading, element('p', 'forecast-freshness', checked + 'Lower confidence this far out'));
    }
    const date = new Date(day.date + 'T12:00:00Z');
    const dateText = date.toLocaleDateString('en-US', {weekday: 'short', month: 'short', day: 'numeric', timeZone: zone});
    const isToday = day.date === today;
    const card = element('article', 'forecast-day');
    const title = element('div', 'forecast-day-title');
    title.append(element('h4', '', isToday ? 'Today · ' + dateText : dateText));
    card.append(title);
    const temperatures = skiDayTemperatures(day.skiHours);
    if (temperatures) {
      card.append(temperatures);
    } else if (day.high != null) {
      const high = element('div', 'forecast-day-high');
      high.append(element('span', '', 'Day high'), temperatureReading(day.high, '°F'));
      card.append(high);
    }
    if (day.dayWeather) {
      const reading = weatherReading(day.dayWeather);
      if (day.dayWeatherSource) reading.title = day.dayWeatherSource;
      card.append(reading);
    }
    const previousDate = new Date(date.valueOf() - 86_400_000).toISOString().slice(0, 10);
    const priorNight = (day.extended || weather.source === 'Open-Meteo') ? day.modelOvernight : day.overnight ?? forecastByDate.get(previousDate)?.nightSnow;
    const reported = weather.reportedSnow;
    const reportedToday = isToday && reported?.updatedAt?.slice(0, 10) === day.date && reported.values?.last24;
    if (reportedToday && !(snowInTenths(priorNight) && snowInTenths(day.daySnow))) {
      const snowfall = element('div', 'forecast-reported-snow');
      snowfall.append(element('span', '', 'Reported 24h snow'), element('strong', '', reportedToday));
      card.append(snowfall);
    } else {
      const snowfall = skiDaySnow(priorNight, day.daySnow);
      if (snowfall && day.overnight) {
        snowfall.querySelector('dt').textContent = 'Overnight';
        snowfall.querySelector('dd').title = 'Reported overnight snow';
        card.append(element('small','forecast-freshness','Reported overnight snow + daytime forecast'));
      }
      if (snowfall) card.append(snowfall);
    }
    panel.append(card);
  }
}

function angleText(value) {
  return Math.round(value) + '°';
}

function showElevation(body, type, name) {
  const elevation = terrainScene?.elevations.get(type+'/'+name);
  if (elevation) body.append(element('p', 'detail-elevation', 'Elevation ' + elevation));
}

function showRunNotes(body, item) {
  const guide = notes.runs?.[key(item.name)];
  if (!guide && largeMap) return;
  body.append(element('h3', 'notes-title', 'What to expect'));
  if (!guide) {
    body.append(element('p', '', 'No terrain notes yet for this run.'));
    return;
  }
  if (guide.feet) {
    const stats = [guide.feet >= 1000 ? (guide.feet/5280).toFixed(2) + ' mi' : guide.feet + ' ft'];
    if (guide.drop > 0) stats.push(guide.drop.toLocaleString() + ' ft vertical');
    if (guide.glades) stats.push('Glades');
    body.append(element('p','',stats.join(' · ')));
  }
  if (guide.pitch) {
    const pitch = guide.pitch;
    const profile = element('section', 'pitch-panel');
    profile.append(element('h4', '', pitch.comparison ?? 'Estimated pitch'));
    const readings = element('dl', 'pitch-readings');
    const angles = [['Steepest 150 ft', pitch.short], ['Steepest 500 ft', pitch.sustained]];
    for (const [name, angle] of angles) {
      if (angle == null) continue;
      const reading = element('div');
      reading.append(element('dt', '', name), element('dd', '', angleText(angle)));
      readings.append(reading);
    }
    const credit = element('p', 'pitch-source');
    credit.append(document.createTextNode(pitch.comparison ? `Compared with ${notes.blueCount} mapped ${resortName} blues. ` : 'Elevation estimate. '),
      sourceLink(pitch.derived ? (pitch.url?.includes('copernicus') ? 'Copernicus DEM' : 'USGS terrain') : 'Steep Seeker', pitch.url));
    profile.append(readings, credit);
    body.append(profile);
  }
  for (const {topic, text, quote, source, url} of guide.observations ?? []) {
    const observation = element('section', 'observation');
    observation.append(element('h4', '', topic), element('p', '', text));
    if (quote) {
      const block = element('blockquote', 'quote');
      block.append(element('q', '', quote));
      observation.append(block);
    }
    observation.append(sourceLink(source, url));
    body.append(observation);
  }
}

function makeLiftBaseMarker(id, camera, activate) {
  const [x, y] = camera.base;
  const label = `${camera.name} webcam`;
  const marker = svg('g', {class: 'lift-base-marker', 'data-key': id, role: 'button', tabindex: 0,
    'aria-label': label, transform: `translate(${x} ${y})`});
  const title = svg('title');
  title.textContent = label;
  marker.append(title, svg('circle', {class: 'lift-base-hit', r: 16}), svg('circle', {class: 'lift-base-dot', r: 5.5}));
  marker.addEventListener('click', activate);
  marker.addEventListener('keydown', event => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      activate(event);
    }
  });
  $('#lift-bases').append(marker);
  return marker;
}

function makeFeature(item, type) {
  const id = key(item.name);
  const group = svg('g', {class: `trail ${item.grade}`, 'data-key': id});
  group.append(svg('title'));
  group.firstChild.textContent = item.name;
  if (largeMap) {
    // Keep shared state hooks for resorts without a painted SVG map.
    const label = svg('text');
    label.textContent = (item.tripleBlack ? '◆◆◆ ' : item.grade === 'expert' ? '◆◆ ' : item.doubleBlue ? '■■ ' : '') + (item.mapLabel ?? item.name);
    const zoneHit = item.zone ? svg('g') : null;
    group.append(svg('path',{class:'groomed'}));
    features[type].set(id,{group,label,item,zoneHit});
    return;
  }
  const allPaths = item.paths.join(' ');
  if (allPaths) {
    for (const part of ['groomed', 'selection', 'halo', 'visible', 'hit']) {
      group.append(svg('path', {d: allPaths, class: part}));
    }
  }
  const [x, y, angle] = item.label;
  const label = svg('text', {x, y, 'text-anchor': 'middle', class: `map-label feature-label ${item.grade}`});
  mapLabelText(label, item.name, item.zone);
  label.setAttribute('data-key', id);
  const symbol = mapLabelSymbols[item.grade];
  if (symbol && (item.marker || item.grade === 'expert')) {
    const difficulty = svg('tspan', {class: 'label-difficulty', 'aria-hidden': 'true'});
    difficulty.textContent = symbol + ' ';
    label.prepend(difficulty);
  }
  label.classList.toggle('marker-label', Boolean(item.marker));
  label.classList.toggle('zone', Boolean(item.zone));
  const activate = event => {
    event.stopPropagation();
    if (!wasDragged) select(item, type, false);
  };
  group.addEventListener('click', activate);
  label.addEventListener('click', activate);
  let zoneHit = null;
  if (item.zone) {
    const [x0, y0, x1, y1] = item.bounds;
    zoneHit = svg('rect', {x: x0, y: y0, width: x1 - x0, height: y1 - y0,
      class: 'zone-hit', 'aria-hidden': 'true', 'data-key': id});
    zoneHit.addEventListener('click', activate);
    $('#zone-hit-areas').append(zoneHit);
    label.setAttribute('role', 'button');
    label.setAttribute('tabindex', '0');
    label.setAttribute('aria-label', item.name);
    label.addEventListener('keydown', event => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        select(item, type, false);
      }
    });
  }
  const camera = type === 'lifts' ? liftCameras[id] : null;
  const baseMarker = camera ? makeLiftBaseMarker(id, camera, activate) : null;
  features[type].set(id, {group, label, item, zoneHit, baseMarker});
  $(type === 'trails' ? '#trail-paths' : '#lift-paths').append(group);
  addMapLabel(label, x, y, angle, type === 'lifts' ? group.querySelector('.visible') : null);
}

function parkTrailStatus(park, source) {
  return park.hostTrail ? statusFor({name: park.hostTrail}, 'trails', source).status : undefined;
}

function makePark(park) {
  const [x, y] = park.badge ?? [0,0];
  const sizes = park.sizes.join('/');
  const width = 11 + sizes.length * 5.5;
  const path = svg('path', {d: park.path ?? '', class: 'park-shape', 'aria-hidden': 'true'});
  const name = park.name + ' · ' + sizes;
  const badge = svg('g', {class: 'park-badge', role: 'button', tabindex: 0, 'aria-label': name});
  const rect = svg('rect', {x: x - width / 2, y: y - 7, width, height: 14, rx: 6});
  const text = svg('text', {x, y, 'text-anchor': 'middle', 'dominant-baseline': 'central'});
  text.textContent = sizes;
  badge.append(rect, text);
  const open = () => {
    $('#detail-title').textContent = park.name;
    const body = $('#detail-body');
    const features = park.sizes.filter(size => parkSizes[size]).map(size => size + ' · ' + parkSizes[size]);
    const reported = statusFor(park, 'parks').status;
    const status = reported ? undefined : parkTrailStatus(park);
    const likelyClosed = status === 'closed';
    const reportName = dataMode === 'live' && navigator.onLine ? resortName + '’s trail report' : 'your saved trail report';
    const reason = reported ? `Park status from ${reportName}.`
      : status === 'open' || likelyClosed ? `${park.hostTrail} is marked ${status} in ${reportName}.`
        : 'A park status is unavailable in the trail report.';
    const badge = reported ? stateBadge(reported)
      : element('span', likelyClosed ? 'state closed' : 'state', likelyClosed ? 'Likely closed' : 'Park status unconfirmed');
    body.replaceChildren(
      badge, element('p', '', reason), ...(features.length ? [element('p', '', features.join('  /  '))] : []),
      sourceLink(largeMap ? resortName+' terrain parks' : reported ? 'Snowbowl park report' : 'Snowbowl terrain park map', largeMap ? parksUrl : reported ? resortReportUrl : parkMapUrl),
    );
    showElevation(body, 'parks', park.name);
    if (terrainMode) body.append(element('p', '', 'Approximate park location.'));
    if (largeMap && notes.runs[key(park.name)]?.observations) showRunNotes(body,park);
    $('#detail-dialog').showModal();
  };
  for (const target of [badge, path]) {
    target.addEventListener('click', event => {
      event.stopPropagation();
      if (!wasDragged) open();
    });
  }
  badge.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      open();
    }
  });
  $('#park-shapes').append(path);
  parkFeatures.push({park, path, badge, name, open});
  if (!largeMap) addMapLabel(badge, x, y, 0, path);
}

function mapLabelText(label, name, multiline = false) {
  const space = multiline ? name.lastIndexOf(' ') : -1;
  label.textContent = space < 0 ? name : name.slice(0, space);
  if (space >= 0) {
    const secondLine = svg('tspan', {x: label.getAttribute('x'), dy: 11});
    secondLine.textContent = name.slice(space);
    label.append(secondLine);
  }
}

function addMapLabel(label, x, y, angle = 0, shape = null) {
  const radians = angle * Math.PI / 180;
  const along = {x: Math.cos(radians), y: Math.sin(radians)};
  const across = {x: -along.y, y: along.x};
  let alternatives = [];
  if (shape) {
    if (label.classList.contains('lift')) {
      alternatives = alternativeLiftPositions(shape, x, y, across);
      label.classList.toggle('main-lift', alternatives.length >= 4);
    } else {
      alternatives = alternativeParkPositions(shape, x, y);
    }
  }
  labelAnchors.set(label, {x, y, angle, along, across, bounds: null, alternatives});
  $('#map-labels').append(label);
}

function alternativeLiftPositions(path, x, y, across) {
  const length = path.getTotalLength();
  const count = Math.max(2, Math.ceil(length / 20));
  const points = Array.from({length: count - 1}, (_, index) =>
    path.getPointAtLength(length * (index + 1) / count));
  const distanceToAnchor = point => Math.hypot(point.x - x, point.y - y);
  points.sort((a, b) => distanceToAnchor(a) - distanceToAnchor(b));
  const nearest = points[0];
  const lateralOffset = (x - nearest.x) * across.x + (y - nearest.y) * across.y;
  const offset = (Math.sign(lateralOffset) || 1) * Math.max(8, Math.min(16, Math.abs(lateralOffset)));
  return points.map(point => ({x: point.x + offset * across.x, y: point.y + offset * across.y}));
}

function alternativeParkPositions(path, x, y) {
  const box = path.getBBox();
  const points = [];
  for (let py = box.y + 4; py < box.y + box.height; py += 8) {
    for (let px = box.x + 4; px < box.x + box.width; px += 8) {
      if (path.isPointInFill(new DOMPoint(px, py))) points.push({x: px, y: py});
    }
  }
  return points.sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y));
}

function scheduleLabelPlacement(refresh = false) {
  if (terrainMode) return;
  if (refresh) labelLayout = null;
  if (labelFrame === null && labelAnchors.size) {
    labelFrame = requestAnimationFrame(placeLabels);
  }
}

function labelPriority(label) {
  if (label.classList.contains('is-selected')) return 0;
  if (label.classList.contains('main-lift')) return 1;
  if (label.classList.contains('park-badge')) return 2;
  if (label.classList.contains('lift')) return 3;
  if (label.classList.contains('zone')) return 4;
  if (label.classList.contains('poi')) return 5;
  if (label.classList.contains('is-closed')) return 8;
  if (label.classList.contains('area')) return 7;
  return 6;
}

// Project the rotated label onto an axis to check the actual letter area,
// without treating the empty corners of a rotated label as occupied.
function projectedRadius(box, axis) {
  return box.halfWidth * Math.abs(box.along.x * axis.x + box.along.y * axis.y)
    + box.halfHeight * Math.abs(box.across.x * axis.x + box.across.y * axis.y);
}

function labelsOverlap(a, b) {
  if (Math.abs(b.x - a.x) >= a.extentX + b.extentX || Math.abs(b.y - a.y) >= a.extentY + b.extentY) return false;
  return [a.along, a.across, b.along, b.across].every(axis =>
    Math.abs((b.x - a.x) * axis.x + (b.y - a.y) * axis.y) < projectedRadius(a, axis) + projectedRadius(b, axis),
  );
}

function placeLiftBaseMarkers(pixelsPerUnit) {
  const placed = [];
  const size = 1 / pixelsPerUnit;
  const halfWidth = 7 * size;
  const halfHeight = 9 * size;
  for (const [id, {baseMarker}] of features.lifts) {
    if (!baseMarker || baseMarker.classList.contains('hidden')) continue;
    const [x, y] = liftCameras[id].base;
    placed.push({x, y, halfWidth, halfHeight, extentX: halfWidth, extentY: halfHeight,
      along: {x: 1, y: 0}, across: {x: 0, y: 1}});
    baseMarker.setAttribute('transform', `translate(${x} ${y}) scale(${size})`);
  }
  return placed;
}

function placeLabels() {
  labelFrame = null;
  if (wasDragged && contacts.size) return;
  const pixelsPerUnit = map.clientWidth / view.width;
  if (!pixelsPerUnit) return;
  const phone = phoneLayout.matches;
  if (labelLayout?.pixelsPerUnit === pixelsPerUnit && labelLayout.phone === phone) return;
  labelLayout = {pixelsPerUnit, phone};
  // Keep the labels readable in the overview and compact when zoomed in.
  const minLabelSize = phone ? 1.24 : .86;
  const maxLabelSize = phone ? 1.8 : 1.55;
  const scale = Math.min(maxLabelSize / pixelsPerUnit, Math.max(minLabelSize / pixelsPerUnit, 1));
  const step = Math.min(12, 8 / pixelsPerUnit);
  const offsets = [[0, 0], [0, -step], [0, step], [-step, 0], [step, 0], [0, -1.65 * step], [0, 1.65 * step]];
  const liftOffsets = [...offsets, [-step, -1.65 * step], [step, -1.65 * step], [-step, 1.65 * step], [step, 1.65 * step],
    [0, -3.4 * step], [0, 3.4 * step], [-2.5 * step, -2.5 * step], [2.5 * step, -2.5 * step],
    [-2.5 * step, 2.5 * step], [2.5 * step, 2.5 * step]];
  const areaOffsets = [...liftOffsets, [-2.6 * step, 0], [2.6 * step, 0], [-2 * step, -2 * step], [2 * step, -2 * step],
    [-2 * step, 2 * step], [2 * step, 2 * step]];
  const visibleLabels = [...labelAnchors].filter(([label]) => !label.classList.contains('hidden'));
  // Reserve space for the main lifts before placing the short conveyors.
  visibleLabels.sort(([a, aAnchor], [b, bAnchor]) =>
    labelPriority(a) - labelPriority(b) || bAnchor.alternatives.length - aAnchor.alternatives.length);

  // Measure before moving labels so layout reads and writes stay separate.
  for (const [label, anchor] of visibleLabels) {
    if (!anchor.bounds) anchor.bounds = label.getBBox();
  }
  const placed = placeLiftBaseMarkers(pixelsPerUnit);
  for (const [label, {x, y, angle, along, across, bounds, alternatives}] of visibleLabels) {
    const park = label.classList.contains('park-badge');
    const area = park || label.classList.contains('zone') || label.classList.contains('poi');
    const localOffsets = area ? areaOffsets : alternatives.length ? liftOffsets : offsets;
    const candidates = localOffsets.map(([dx, dy]) => ({
      x: x + dx * along.x + dy * across.x, y: y + dx * along.y + dy * across.y,
    }));
    candidates.push(...alternatives);
    let position = null;
    const sizeLimit = park ? Math.min(1.3 / pixelsPerUnit, Math.max((phone ? .94 : .73) / pixelsPerUnit, .84)) : scale;
    const scales = area || alternatives.length ? [sizeLimit, .86 * sizeLimit] : [sizeLimit];
    for (const size of scales) {
      const padding = 1.75 * size + 1.1 / pixelsPerUnit;
      const centerX = (bounds.x + bounds.width / 2 - x) * size;
      const centerY = (bounds.y + bounds.height / 2 - y) * size;
      const dimensions = {along, across, halfWidth: bounds.width * size / 2 + padding,
        halfHeight: bounds.height * size / 2 + padding};
      const horizontal = projectedRadius(dimensions, {x: 1, y: 0});
      const vertical = projectedRadius(dimensions, {x: 0, y: 1});
      for (const candidate of candidates) {
        const box = {...dimensions, extentX: horizontal, extentY: vertical,
          x: candidate.x + centerX * along.x + centerY * across.x,
          y: candidate.y + centerX * along.y + centerY * across.y};
        if (!placed.some(other => labelsOverlap(box, other))) {
          placed.push(box);
          position = {...candidate, size};
          break;
        }
      }
      if (position) break;
    }
    label.classList.toggle('label-occluded', !position);
    if (position) {
      const transform = `translate(${position.x} ${position.y}) rotate(${angle}) scale(${position.size}) translate(${-x} ${-y})`;
      if (label.getAttribute('transform') !== transform) label.setAttribute('transform', transform);
    }
  }
}

function setMapFilter(mode) {
  mapFilter = mode;
  for (const option of $$('[data-runs]')) {
    option.setAttribute('aria-pressed', String(option.dataset.runs === mode));
  }
}

function matchesMapFilter(status) {
  return mapFilter === 'all' || (status.status === 'open' && (mapFilter === 'open' || status.groomed));
}

function updateLayers() {
  const source = mapReport();
  const liftsHidden = !$('#layer-lifts').checked;
  for (const type of ['trails', 'lifts']) {
    for (const [id, feature] of features[type]) {
      const {group, label, item, zoneHit, baseMarker} = feature;
      const status = statusFor(item, type, source);
      const isLift = type === 'lifts';
      if (isLift) feature.carrier = liftCarrier(item, status, source.snapshot);
      const held = isLift && status.status === 'on-hold';
      const isClosed = status.status === 'closed' || (!mapOnly && status.status === 'unknown') ||
        (isLift && (status.status === 'delayed' || status.status === 'expected' || (whistler && !status.status)));
      group.classList.toggle('is-held', held);
      group.classList.toggle('mid-only', Boolean(isLift && status.midOnly));
      const hidden = isLift ? liftsHidden || (mapFilter !== 'all' && isClosed) : !matchesMapFilter(status);
      baseMarker?.classList.toggle('hidden', hidden);
      const labelHidden = hidden || (type === 'trails' && !$('#layer-labels').checked);
      const active = selected?.type === type && key(selected.item.name) === id;
      group.classList.toggle('hidden', hidden || (type === 'trails' && !$('#layer-trails').checked));
      group.classList.toggle('is-selected', active);
      group.classList.toggle('is-closed', isClosed);
      const showGrooming = status.status === 'open' && Boolean(status.groomed);
      group.querySelector('.groomed')?.classList.toggle('hidden', !showGrooming);
      label.classList.toggle('hidden', labelHidden);
      zoneHit?.classList.toggle('hidden', labelHidden);
      if (item.zone) label.setAttribute('aria-label', item.name + (status.inferredFromAccess || status.inferredFromLift ? ' · Likely closed' : ''));
      label.classList.toggle('is-closed', isClosed);
      label.classList.toggle('is-selected', active);
      label.classList.toggle('is-groomed', showGrooming);
    }
  }
  $('#terrain').classList.toggle('hidden', !$('#layer-art').checked);
  $('#boundary').classList.toggle('hidden', !$('#layer-boundary').checked);
  const parksHidden = !$('#layer-parks').checked;
  $('#park-shapes').classList.toggle('hidden', parksHidden);
  for (const {park, path, badge, name} of parkFeatures) {
    const parkReport = statusFor(park, 'parks', source);
    const reported = parkReport.status;
    const status = reported ?? parkTrailStatus(park, source);
    const parkClosed = status === 'closed';
    const hidden = parksHidden || !matchesMapFilter({status, groomed: parkReport.groomed});
    for (const feature of [path, badge]) {
      feature.classList.toggle('is-closed', parkClosed);
      feature.classList.toggle('hidden', hidden);
    }
    const description = reported ? ' · ' + reported.replaceAll('-', ' ') : parkClosed ? ' · Likely closed' : '';
    badge.setAttribute('aria-label', name + description);
  }
  mapSpace.classList.toggle('blank', !$('#layer-art').checked);
  terrainScene?.render();
  scheduleLabelPlacement(true);
  scheduleMountainSprites();
}

function select(item, type, focus) {
  if (focus && phoneLayout.matches && phoneView !== 'map') setPhoneView('map');
  if (!selected && !terrainMode) {
    viewBeforeSelection = {x: view.x + view.width / 2, y: view.y + view.height * frame.center, scale: scaleNow()};
  }
  selected = {item, type};
  if (focus && terrainMode) terrainScene?.focus(type, item.name);
  else if (focus && item.bounds) focusFeature(item.bounds);
  focusButton.classList.toggle('hidden', !item.bounds);
  focusButton.lastElementChild.textContent = item.name + ' · Details';
  for (const row of $$('.trail-row')) {
    row.classList.toggle('selected', row.dataset.type === type && row.dataset.key === key(item.name));
  }
  updateLayers();
  openDetail();
}

function clearSelection() {
  terrainScene?.restore();
  if (!selected) return;
  selected = null;
  focusButton.classList.add('hidden');
  for (const row of $$('.trail-row.selected')) row.classList.remove('selected');
  if (viewBeforeSelection) {
    const {x, y, scale} = viewBeforeSelection;
    viewBeforeSelection = null;
    showView(x, y, scale);
  }
  updateLayers();
}

function cameraVideoId(id) {
  if (largeMap) return liftCameras[id].video;
  const video = report?.webcams?.[id];
  return /^[\w-]{11}$/.test(video) ? video : liftCameras[id].video;
}

function liftCameraPlayer(camera, video) {
  const hdRelay = resort === 'snowbasin' || resort === 'brian-head';
  const snapshot = !camera.embed && video.startsWith('https://');
  if (snapshot || resort === 'jackson-hole' || hdRelay || resort === 'snowmass') {
    const image = element('img', 'lift-camera');
    image.alt = camera.name + ' webcam snapshot';
    image.loading = 'lazy';
    const src = snapshot && ['sun-peaks','big-white'].includes(resort) ? video+'?minute='+Math.floor(Date.now()/60000) : video;
    image.src = snapshot ? src : hdRelay ? 'https://img.hdrelay.com/frames/' + video + '/default/last.jpg'
      : resort === 'snowmass' ? 'https://backend.roundshot.com/cams/' + video + '/medium'
      : 'https://cams.jacksonhole.com/webcam/' + video + '.jpg';
    return image;
  }
  const frame = element('iframe', 'lift-camera');
  frame.title = camera.title ?? camera.name + ' webcam';
  frame.referrerPolicy = 'strict-origin-when-cross-origin';
  frame.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
  frame.allowFullscreen = true;
  if (largeMap) frame.loading = 'lazy';
  if (camera.embed) frame.src = video;
  else if (deerValley || ['big-sky','winter-park','big-bear','snoqualmie','loon','sunday-river'].includes(resort)) frame.src = 'https://camstreamer.com/embed/'+video+'?autoplay=1&mute=1&playsinline=1&rel=0&controls=1';
  else if (resort === 'palisades') frame.src = 'https://relay.ozolio.com/pub.api?cmd=embed&oid='+video;
  else if (resort === 'telluride') frame.src = 'https://g1.ipcamlive.com/player/player.php?alias='+video;
  else if (largeMap && !['brighton','solitude','mammoth','sugarbush'].includes(resort)) frame.src = 'https://player.brownrice.com/embed/'+video;
  else frame.src = `https://www.youtube.com/embed/${video}?playsinline=1&rel=0&autoplay=1&mute=1`;
  return frame;
}

const cameraObservers = [];
function releaseCameras() {
  for (const observer of cameraObservers.splice(0)) observer.disconnect();
}

function renderCameras() {
  const panel = $('#cameras');
  if (panel.hidden) {
    releaseCameras();
    panel.replaceChildren();
    delete panel.dataset.feeds;
    return;
  }
  const feeds = Object.entries(liftCameras).map(([id, camera]) => ({camera, video: cameraVideoId(id)}));
  const signature = navigator.onLine ? feeds.map(({video}) => video).join(',') : 'offline';
  const ski = statusFor({name: 'Arizona Gondola'}, 'lifts').status;
  if (panel.dataset.feeds === signature) {
    panel.querySelector('.camera-lift-services')?.replaceChildren(gondolaServiceBadges(ski));
    return;
  }
  releaseCameras();
  panel.dataset.feeds = signature;
  if (!navigator.onLine) {
    panel.replaceChildren(element('p', 'empty', 'Live cameras are available when you’re online.'));
    return;
  }
  if (!feeds.length) {
    panel.replaceChildren(sourceLink(resortName + ' webcams', cameraUrl));
    return;
  }
  panel.replaceChildren(...feeds.map(({camera, video}) => {
    const card = element('section', 'camera-card');
    const heading = element('div', 'forecast-heading');
    const link = largeMap ? sourceLink(resortName, camera.url ?? cameraUrl) : sourceLink('YouTube', `https://www.youtube.com/watch?v=${video}`);
    link.setAttribute('aria-label', `Watch ${camera.name} on ${largeMap ? resortName : 'YouTube'}`);
    heading.append(element('h3', '', camera.name), link);
    card.append(heading);
    if (key(camera.name) === gondolaLiftId) {
      const services = element('div', 'camera-lift-services');
      services.append(gondolaServiceBadges(ski));
      card.append(services);
    }
    if (largeMap && 'IntersectionObserver' in window) {
      const slot = element('div','lift-camera');
      card.append(slot);
      const observer = new IntersectionObserver(([entry]) => {
        if (!card.isConnected) return observer.disconnect();
        if (entry.isIntersecting && !slot.firstChild) slot.append(liftCameraPlayer(camera,video));
        else if (!entry.isIntersecting) slot.replaceChildren();
      }, {root:panel, rootMargin:'100px'});
      observer.observe(card);
      cameraObservers.push(observer);
    } else card.append(liftCameraPlayer(camera, video));
    return card;
  }));
}

function showLiftDetails(body, item) {
  const id = key(item.name);
  for (const alert of activeAlerts()) {
    if (Object.hasOwn(alert.lifts ?? {}, id)) body.append(element('p', 'lift-alert', alert.text || alert.title));
  }
  const camera = liftCameras[id];
  if (largeMap) {
    const status = statusFor(item, 'lifts');
    const info = [];
    if (status.liftType) info.push(status.liftType==='gondola' ? 'Gondola' : status.liftType==='tram' ? 'Aerial tram' : ['conveyor','t-bar','poma','rope tow'].includes(status.liftType) ? status.liftType : 'Chairlift');
    const icon = liftCarrier(item, status);
    if (icon) info.push(icon.label);
    if (status.closes) {
      const [h,m] = status.closes.split(':');
      info.push('Closes ' + (Number(h)%12 || 12) + ':' + m + (Number(h)<12 ? ' AM' : ' PM'));
    }
    body.append(element('p','',info.join(' · ')));
    if (waitText(status)) body.append(element('p','',waitText(status) + ' wait · ' + clock(report.fetchedAt)));
    body.append(sourceLink(resortName+' lift report',resortReportUrl));
    if (camera) {
      const heading = element('div','forecast-heading');
      heading.append(element('h3','notes-title',camera.name),sourceLink('Cameras',camera.url ?? cameraUrl));
      body.append(heading);
      body.append(navigator.onLine ? liftCameraPlayer(camera,camera.video) : element('p','','Live webcam available when you’re online.'));
    }
    return;
  }
  const icon = liftCarrier(item, statusFor(item, 'lifts'));
  if (icon && id !== gondolaLiftId) body.append(element('p', 'lift-hardware', icon.label));
  if (!camera) return;
  if (id === gondolaLiftId) {
    const hardware = element('p', 'lift-hardware', '6-seat chairs and 8-seat gondola cabins.');
    body.append(hardware);
  }
  const header = element('div', 'lift-camera-heading');
  const ride = sourceLink(`Ride up ≈ ${camera.ride}`, liftSpecsUrl + camera.specs);
  ride.title = 'Published ride time once aboard';
  header.append(ride, sourceLink('Snowbowl webcams', snowbowlWebcamsUrl));
  body.append(header);
  if (!navigator.onLine) {
    body.append(element('p', '', 'Live webcam available when you’re online.'));
    return;
  }
  body.append(liftCameraPlayer(camera, cameraVideoId(id)));
}

function openHotel(name) {
  const hotel = features.places.find(p=>p.kind==='hotel' && p.name===name);
  if (!hotel || !terrainScene) return;
  clearSelection();
  $('#detail-title').textContent = name;
  const body = $('#detail-body');
  const program = element('div','hotel-program');
  const award = hotel.category ? 'Category '+hotel.category :
    hotel.program==='Ritz-Carlton Club' ? 'Club inventory' : 'Variable points';
  program.append(sourceLink(hotel.program,hotel.url),element('span','',award));
  const access = element('div','hotel-access',hotel.access);
  if (hotel.note) access.append(element('p','',hotel.note));
  body.replaceChildren(program,access,element('h3','notes-title','Show hotel and lift on map'));
  for (const {name:lift,metres} of terrainScene.hotelLifts(hotel)) {
    const button = element('button','hotel-pair',lift.replace(/\s+/g,' '));
    const feet = Math.round(metres * 3.28084 / 10)*10;
    const metric = Math.round(metres / 5)*5;
    button.append(element('span','',feet.toLocaleString('en-US')+' ft · '+metric.toLocaleString('en-US')+' m ›'));
    button.addEventListener('click',()=>{
      detailDialog.close();
      $('#layer-lifts').checked = true;
      updateLayers();
      terrainScene.flyToPlace(name,lift);
    });
    body.append(button);
  }
  body.append(element('p','hotel-note','Lift distances are straight lines from the hotel pin. Walking routes may be longer. Ski access depends on snow and lift service.'));
  detailDialog.showModal();
}

function openDetail() {
  if (!selected) return;
  const {item, type} = selected;
  const status = statusFor(item, type);
  $('#detail-title').textContent = item.name;
  const body = $('#detail-body');
  const meta = element('div', 'detail-meta');
  const grade = item.grade === 'double-black' ? 'expert' : item.grade;
  const difficulty = element('i', 'grade ' + (type === 'lifts' ? 'lift' : grade));
  difficulty.setAttribute('role', 'img');
  difficulty.setAttribute('aria-label', item.tripleBlack ? 'Triple black diamond' : item.doubleBlue ? 'Advanced intermediate' : grades[grade] ?? 'Trail');
  difficulty.classList.toggle('double-blue', Boolean(item.doubleBlue));
  difficulty.classList.toggle('triple-black', Boolean(item.tripleBlack));
  if (type === 'lifts') showCapacity(difficulty, item, status);
  const base = !largeMap && type === 'lifts' && liftCameras[key(item.name)] ? liftDetailStatus(item) : null;
  const opening = base?.opening;
  const badge = status.inferredFromAccess || status.inferredFromLift ? element('span', 'state closed', 'Likely closed')
    : stateBadge(base?.status ?? status.status ?? (item.zone && report ? 'status unlisted' : undefined));
  if (status.midOnly) badge.textContent = 'Mid-station only';
  if (type==='lifts' && report?.planDate && status.status) {
    badge.textContent += ' · ' + planDay(report.planDate);
  }
  if (opening) badge.textContent = 'Opens ' + opening;
  const statusDisplay = type === 'lifts' && key(item.name) === gondolaLiftId
    ? gondolaServiceBadges(base?.status ?? status.status, {showUnlisted: true, opening}) : badge;
  meta.append(difficulty, statusDisplay);
  if (item.tripleBlack) meta.append(element('span', 'state', 'Triple black · High exposure'));
  if (item.doubleBlue) meta.append(element('span', 'state', 'Double blue'));
  if (status.groomed) meta.append(element('span', 'state groomed', 'Groomed'));
  if (terrainScene?.estimated.has(item.name)) {
    meta.append(element('span', 'state', 'Estimated location'));
  }
  body.replaceChildren(meta);
  showElevation(body, type, item.name);
  if (largeMap) {
    if (status.area || item.area) body.append(element('p','',status.areas?.join(' · ') ?? status.area ?? item.area));
    if (!features[type].has(key(item.name))) {
      body.append(element('p','','Location unavailable on this map.'), sourceLink('Official trail map',trailMapUrl));
    }
  }
  if (type === 'trails') {
    if (status.inferredFromLift) {
      const when = dataMode === 'live' && navigator.onLine ? 'reports' : 'last reported';
      const lift = `Snowbowl ${when} ${status.access} as ${status.liftStatus.replaceAll('-', ' ')}.`;
      body.append(element('p', '', item.zone
        ? lift + ' This zone depends on that lift for access. Snowbowl does not report it separately.'
        : lift + ' Snowbowl lists it as this trail’s access lift.'));
    } else if (status.inferredFromAccess) {
      const trails = new Intl.ListFormat('en-US').format(item.accessTrails);
      const source = dataMode === 'live' && navigator.onLine ? 'Snowbowl’s report' : 'the saved Snowbowl report';
      body.append(element('p', '', `${trails} ${item.accessTrails.length === 1 ? 'is' : 'are'} marked closed in ${source}.`));
    }
    const access = status.access ?? item.access ?? catalog.trails.find(t => key(t.name) === key(item.name))?.access;
    if (access && !status.inferredFromLift) body.append(element('p', '', 'Access via ' + access));
    showRunNotes(body, item);
  } else showLiftDetails(body, item);
  const dialog = $('#detail-dialog');
  if (!dialog.open) dialog.showModal();
}

// The painting and paths share the original PDF's point coordinates.
const full = {x: 158, y: 0, width: 991, height: 864};
const mountainCenter = {x: full.x + full.width / 2, y: full.y + full.height / 2};
const surround = $('#terrain-surround');
const scenery = {x: surround.x.baseVal.value, y: surround.y.baseVal.value,
  width: surround.width.baseVal.value, height: surround.height.baseVal.value};
let view = {...full};
let renderedView = view;
let aspect = 1;
let frame = {height: 1, center: .5};
let fitWidth = full.width;
let openingView = view;
let wasDragged = false;
let gesture = null;
let gestureBounds = null;
let cameraFrame = null;
const contacts = new Map();

function paintView() {
  if (cameraFrame !== null) cancelAnimationFrame(cameraFrame);
  cameraFrame = null;
  renderedView = view;
  map.setAttribute('viewBox', `${view.x} ${view.y} ${view.width} ${view.height}`);
  map.style.removeProperty('transform');
  scheduleMountainSprites();
}

function scheduleMountainSprites() {
  clearTimeout(spriteDelay);
  const enabled = spritesEnabled && !document.hidden && (!phoneLayout.matches || phoneView === 'map');
  if (terrainMode) return terrainScene?.setSprites(enabled);
  if (!spriteScene) return;
  if (!enabled) {
    spriteScene.stop();
    return;
  }
  if (contacts.size && wasDragged) return;
  const width = mapSpace.clientWidth;
  if (!width) return;
  const pixelsPerUnit = width / view.width;
  const opacity = mountainSpriteOpacity(pixelsPerUnit, openingView.width / view.width, phoneLayout.matches);
  spriteScene.setOpacity(opacity);
  spriteDelay = setTimeout(() => {
    if (opacity < .005) spriteScene.stop();
    else spriteScene.show(renderedView, pixelsPerUnit, opacity);
  }, 150);
}

function paintGesture() {
  cameraFrame = null;
  // Move the already drawn map as one layer. Commit the SVG camera on release.
  const scale = renderedView.width / view.width;
  const pixelsPerUnit = gestureBounds.width / view.width;
  const x = (renderedView.x - view.x) * pixelsPerUnit;
  const y = (renderedView.y - view.y) * pixelsPerUnit;
  map.style.transform = `translate3d(${x}px, ${y}px, 0) scale(${scale})`;
  if (spritesEnabled) {
    spriteScene?.setOpacity(mountainSpriteOpacity(pixelsPerUnit, openingView.width / view.width, phoneLayout.matches));
  }
}

function showView(anchorX, anchorY, scale, fx = .5, fy = frame.center) {
  const width = fitWidth / Math.min(9, Math.max(1, scale));
  const height = width / aspect;
  // Allow room outside the trail map while keeping the painted surround in view.
  const edgeX = width / 2;
  const edgeY = height * frame.center;
  const minX = Math.max(full.x - edgeX, scenery.x);
  const minY = Math.max(full.y - edgeY, scenery.y);
  const maxX = Math.min(full.x + full.width - edgeX, scenery.x + scenery.width - width);
  const maxY = Math.min(full.y + full.height - edgeY, scenery.y + scenery.height - height);
  view = {
    x: Math.max(minX, Math.min(anchorX - width * fx, maxX)),
    y: Math.max(minY, Math.min(anchorY - height * fy, maxY)),
    width, height,
  };
  if (wasDragged && contacts.size) {
    if (cameraFrame === null) cameraFrame = requestAnimationFrame(paintGesture);
    return;
  }
  paintView();
  scheduleLabelPlacement();
}

function scaleNow() {
  return fitWidth / view.width;
}

function zoomAt(factor, fx = .5, fy = frame.center, panX = 0, panY = 0) {
  const anchorX = view.x + view.width * fx;
  const anchorY = view.y + view.height * fy;
  showView(anchorX, anchorY, scaleNow() * factor, fx + panX, fy + panY);
}

function focusFeature([x0, y0, x1, y1]) {
  const span = Math.max(x1 - x0, (y1 - y0) * aspect / frame.height, 265);
  showView((x0 + x1) / 2, (y0 + y1) / 2, Math.min(4.2, fitWidth / (span * 1.45)));
}

function gesturePosition() {
  const [a, b] = contacts.values();
  return b ? {x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, distance: Math.hypot(a.x - b.x, a.y - b.y)}
    : {x: a.x, y: a.y, distance: 0};
}

mapSpace.addEventListener('pointerdown', (event) => {
  if (!contacts.size) {
    wasDragged = false;
    gestureBounds = mapSpace.getBoundingClientRect();
    clearTimeout(spriteDelay);
  }
  contacts.set(event.pointerId, {x: event.clientX, y: event.clientY});
  gesture = gesturePosition();
  if (contacts.size > 1) wasDragged = true;
});
mapSpace.addEventListener('pointermove', (event) => {
  if (!contacts.has(event.pointerId)) return;
  contacts.set(event.pointerId, {x: event.clientX, y: event.clientY});
  const next = gesturePosition();
  const dx = next.x - gesture.x;
  const dy = next.y - gesture.y;
  if (!wasDragged && contacts.size === 1 && Math.hypot(dx, dy) < 4) return;
  wasDragged = true;
  board.classList.add('dragging');
  if (!mapSpace.hasPointerCapture(event.pointerId)) mapSpace.setPointerCapture(event.pointerId);
  const {left, top, width, height} = gestureBounds;
  const factor = next.distance && gesture.distance ? next.distance / gesture.distance : 1;
  // Keep the same map point under the fingers as their midpoint moves.
  zoomAt(factor, (gesture.x - left) / width, (gesture.y - top) / height, dx / width, dy / height);
  gesture = next;
});
for (const signal of ['pointerup', 'pointercancel', 'lostpointercapture', 'pointerleave']) {
  mapSpace.addEventListener(signal, (event) => {
    // Transferring implicit touch capture from an SVG child bubbles this event.
    if (signal === 'lostpointercapture' && event.target !== mapSpace) return;
    if (signal === 'pointerleave' && mapSpace.hasPointerCapture(event.pointerId)) return;
    if (!contacts.delete(event.pointerId)) return;
    if (contacts.size) {
      gesture = gesturePosition();
      return;
    }
    board.classList.remove('dragging');
    if (wasDragged) {
      paintView();
      scheduleLabelPlacement();
    } else scheduleMountainSprites();
  });
}
mapSpace.addEventListener('touchmove', event => {
  if (event.cancelable) event.preventDefault();
}, {passive: false});

function preventMapPageGestures(event) {
  if (!event.cancelable) return;
  // Safari claims edge swipes at touchstart. Reserve just the canvas edges,
  // leaving controls, lists and normal browser navigation outside it alone.
  const x = event.touches[0]?.clientX;
  const edge = event.type==='touchstart' && event.target.id==='terrain-canvas' &&
    (x<=24 || x>=window.innerWidth-24);
  if (edge || event.touches.length > 1) event.preventDefault();
}

function syncMapZoomGuard() {
  const protectMap = phoneLayout.matches && phoneView === 'map';
  for (const signal of ['touchstart', 'touchmove']) {
    if (protectMap) {
      document.addEventListener(signal, preventMapPageGestures, {capture: true, passive: false});
    } else {
      document.removeEventListener(signal, preventMapPageGestures, true);
    }
  }
}

// Safari can target the document when a pinch spans the map and a control.
for (const signal of ['gesturestart', 'gesturechange']) {
  document.addEventListener(signal, event => {
    if (event.cancelable && ((phoneLayout.matches && phoneView === 'map') || board.contains(event.target))) {
      event.preventDefault();
    }
  }, {capture: true, passive: false});
}
mapSpace.addEventListener('wheel', (event) => {
  event.preventDefault();
  const bounds = mapSpace.getBoundingClientRect();
  zoomAt(Math.exp(-event.deltaY * .0015), (event.clientX - bounds.left) / bounds.width, (event.clientY - bounds.top) / bounds.height);
}, {passive: false});
mapSpace.addEventListener('click', () => {
  if (!wasDragged) clearSelection();
});

const detailDialog = $('#detail-dialog');
let terrainScene;
const retryTerrain = $('#terrain-retry');
async function startTerrain() {
  const message = $('#terrain-status');
  message.hidden = !!$('#arrival-frame');
  retryTerrain.hidden = true;
  message.querySelector('span').textContent = 'Loading terrain…';
  try {
    const {createTerrain} = await import('./terrain-3d.js' + assetQuery);
    terrainScene = await createTerrain($('#terrain-canvas'), $('#terrain-labels'), assetQuery, features,
      parkFeatures, createSprites,
      (item, type) => {
        if (type==='neighbor') switchNeighbor(item);
        else if (type==='hotel') openHotel(item);
        else if (item) select(item,type,true);
        else clearSelection();
      });
    $('#find-family').hidden = false;
    const picker = $('#find-place');
    picker.hidden = false;
    $('#layer-roads').closest('label').hidden = !terrainScene.hasRoads;
    $('#layer-nearby').closest('label').hidden = !terrainScene.nearby.length;
    if (terrainScene.nearby.length) {
      const group = document.createElement('optgroup');
      group.label = 'Nearby resorts';
      for (const name of terrainScene.nearby) {
        group.append(new Option(resortName+' + '+name,'@nearby/'+name));
      }
      picker.insertBefore(group,picker.options[0].nextSibling);
    }
    $('.area-controls').hidden = false;
    setTimeout(() => $('.terrain-credit').classList.add('faded'), 5000);
    $('#show-location').disabled = $('#locate').disabled = false;
    if (selected && detailDialog.open) terrainScene.focus(selected.type, selected.item.name);
    scheduleMountainSprites();
    terrainScene.render();
    if (window.mapFlight) terrainScene.arrive(window.mapFlight);
    delete window.mapFlight;
    message.hidden = true;
    syncLocation();
  } catch (error) {
    console.warn(error);
    $('#arrival-frame')?.remove();
    message.hidden = false;
    // A failed module import can remain cached for the life of this page.
    if (error instanceof TypeError && /import|module/i.test(error.message)) retryTerrain.dataset.reload = 'true';
    message.querySelector('span').textContent = 'Couldn’t load the 3D map.';
    retryTerrain.hidden = false;
  }
}
retryTerrain.addEventListener('click', () => {
  if (retryTerrain.dataset.reload) location.reload();
  else startTerrain();
});
document.addEventListener('visibilitychange', scheduleMountainSprites);
detailDialog.addEventListener('close', () => {
  if (detailDialog.open) return;
  clearSelection();
  $('#detail-body').replaceChildren();
});
detailDialog.addEventListener('click', event => {
  if (event.target !== detailDialog) return;
  const within = ({left, top, right, bottom}) =>
    event.clientX >= left && event.clientX <= right && event.clientY >= top && event.clientY <= bottom;
  if (within(detailDialog.getBoundingClientRect()) || !within(mapSpace.getBoundingClientRect())) return;
  detailDialog.close();
});

// Persist only the opt-in. Each visible map session requests a fresh fix.
const locationKey = 'snowbowl-show-location';
const locate = $('#locate');
const showLocation = $('#show-location');
const locationStatus = $('#location-status');
showLocation.checked = readStored(locationKey) === true;
let gpsSession, messageTimeout;
function locationMessage(text, duration = 0) {
  clearTimeout(messageTimeout);
  locationStatus.hidden = !text;
  locationStatus.textContent = text;
  if (duration) messageTimeout = setTimeout(() => locationMessage(''), duration);
}
function fixMessage(coords, feet) {
  return 'Ground '+feet.toLocaleString('en-US')+' ft · GPS accuracy ±'+Math.ceil(coords.accuracy)+' m';
}
function locationButton(active) {
  locate.classList.toggle('active',active);
  locate.title = active ? 'Center on my location' : 'Show my location';
  locate.setAttribute('aria-label', locate.title);
}
function stopLocation() {
  const session = gpsSession;
  gpsSession = null;
  if (session?.watch != null) navigator.geolocation.clearWatch(session.watch);
  clearTimeout(session?.timer);
  terrainScene?.setLocation(null);
  locationButton(false);
  locationMessage('');
}
function disableLocation(reason = '') {
  showLocation.checked = false;
  try { localStorage.removeItem(locationKey); } catch {}
  stopLocation();
  if (reason) locationMessage(reason, 14000);
}
function syncLocation() {
  if (!terrainScene || !showLocation.checked || document.hidden || (phoneLayout.matches && phoneView !== 'map')) {
    stopLocation();
    return;
  }
  if (gpsSession) return;
  if (!navigator.geolocation) return disableLocation('Location unavailable. Open Echo Base in Safari over HTTPS.');
  const session = {center:true};
  gpsSession = session;
  locationMessage('Finding your location…');

  function retry(message) {
    // Preserve a recent fix during a brief dropout. The original expiry
    // timer still removes it, even if more low-quality readings arrive.
    if (session.fix) {
      session.interrupted = true;
      locationMessage('Last known position · Searching for GPS…');
      return;
    }
    locationMessage(message);
    session.timer ??= setTimeout(restart, 12000);
  }
  function restart() {
    if (session !== gpsSession) return;
    stopLocation();
    syncLocation();
    if (gpsSession) gpsSession.center = session.center;
  }
  function receive(fix) {
    if (session !== gpsSession) return;
    const {coords, timestamp} = fix;
    const age = Math.max(0, Date.now()-timestamp);
    if (age >= 45000) return retry('Waiting for a current GPS reading…');
    if (!(coords.accuracy >= 0 && coords.accuracy <= 250)) {
      return retry('Waiting for a better fix. Check that Precise Location is on.');
    }
    if (session.fix && timestamp < session.fix.timestamp) return;
    const feet = terrainScene.setLocation(coords, session.center);
    if (feet === false) {
      return disableLocation('Your location is outside the ' + resortName + ' map.');
    }
    if (!session.fix) {
      try { localStorage.setItem(locationKey, 'true'); } catch {}
    }
    if (session.center || !session.fix || session.interrupted) {
      locationMessage(fixMessage(coords, feet), 3500);
    }
    session.fix = fix;
    session.center = session.interrupted = false;
    locationButton(true);
    clearTimeout(session.timer);
    session.timer = setTimeout(restart, 45000-age);
  }
  function failed(error) {
    if (session !== gpsSession) return;
    if (error.code === 1) {
      disableLocation('Location blocked. Allow location for this site and check iPhone Settings → Privacy & Security → Location Services.');
    } else retry('No GPS fix yet. Retrying automatically…');
  }
  try {
    session.watch = navigator.geolocation.watchPosition(receive, failed,
      {enableHighAccuracy:true,maximumAge:0,timeout:20000});
  } catch {
    disableLocation('Location unavailable. Check location access for this site.');
  }
}
function requestLocation() {
  const fix = gpsSession?.fix;
  if (fix && Date.now()-fix.timestamp < 45000) {
    // A second tap should never remove the dot or restart permission prompts.
    const feet = terrainScene.setLocation(fix.coords, true);
    locationMessage(gpsSession.interrupted ? 'Last known position · Searching for GPS…'
      : fixMessage(fix.coords, feet), gpsSession.interrupted ? 0 : 3500);
    return;
  }
  showLocation.checked = true;
  syncLocation();
}
locate.addEventListener('click', requestLocation);
showLocation.addEventListener('change', () => showLocation.checked ? requestLocation() : disableLocation());
document.addEventListener('visibilitychange', syncLocation);
window.addEventListener('pagehide', stopLocation);
window.addEventListener('pageshow', syncLocation);
phoneLayout.addEventListener('change', syncLocation);

function resizeMap(reset = false) {
  if (terrainMode) return terrainScene?.render();
  const {top, width, height} = mapSpace.getBoundingClientRect();
  if (!width || !height) return;
  const previousX = view.x + view.width / 2;
  const previousY = view.y + view.height * frame.center;
  const previousScale = scaleNow();
  aspect = width / height;
  const controls = phoneLayout.matches ? $('.map-controls').getBoundingClientRect() : null;
  const frameTop = controls ? controls.bottom - top : 0;
  const frameBottom = controls ? $('.mobile-nav').getBoundingClientRect().top - top - 8 : height;
  frame = {
    height: Math.max(frameBottom - frameTop, height / 2) / height,
    center: (frameTop + frameBottom) / (2 * height),
  };
  const artworkWidthAtFrameHeight = full.height * aspect / frame.height;
  fitWidth = Math.min(Math.max(full.width, artworkWidthAtFrameHeight), scenery.width, scenery.height * aspect);
  if (!reset && view !== openingView) {
    showView(previousX, previousY, previousScale);
  } else {
    // Leave space around the resort inside the opening view.
    const openingHeight = controls ? .9 * frame.height : frame.height;
    const scale = controls ? fitWidth * openingHeight / (full.height * aspect) : 1;
    showView(mountainCenter.x, mountainCenter.y, scale);
    openingView = view;
  }
}
syncMapZoomGuard();
resizeMap();
new ResizeObserver(() => resizeMap()).observe(mapSpace);

function setReportTab(next, resetFilter = false) {
  const wasCameras = tab === 'cameras';
  tab = next;
  renderReportStatus();
  for (const choice of $$('[data-tab]')) choice.setAttribute('aria-pressed', String(choice.dataset.tab === tab));
  const showCatalog = tab === 'trails';
  const showCameras = tab === 'cameras';
  $('#listing-tools').hidden = !showCatalog || mapOnly;
  $('#catalog').hidden = !showCatalog;
  $('#forecast-stage').hidden = tab !== 'forecast';
  $('#cameras').hidden = !showCameras;
  $('.report-head').hidden = showCameras;
  if (wasCameras || showCameras) renderCameras();
  if (tab === 'forecast') renderForecast();
  if (showCatalog) {
    if (resetFilter) {
      trailFilter = initialTrailFilter;
      $('#catalog').scrollTop = 0;
    }
    renderCatalog();
  }
}

function setPhoneView(next) {
  if (next !== 'map') terrainScene?.resetGesture();
  phoneView = next;
  document.body.dataset.phoneView = next;
  syncLocation();
  syncMapZoomGuard();
  for (const button of $$('.mobile-nav button')) {
    button.setAttribute('aria-pressed', String(button.dataset.phoneView === next));
  }
  if (next === 'map') {
    if (tab === 'cameras') setReportTab('trails');
    resizeMap();
  } else setReportTab(next === 'list' ? 'trails' : next === 'conditions' ? 'forecast' : 'cameras');
  scheduleMountainSprites();
}

function enableConditionsPull() {
  const surface = $('#report');
  const stage = $('#forecast-stage');
  const panel = $('#forecast');
  const feedback = $('#conditions-refresh');
  let pull = null;
  let refreshing = false;
  let feedbackTimer;

  function moveFeed(offset, dragging = false) {
    stage.classList.toggle('is-pulling', dragging);
    stage.style.setProperty('--pull-offset', `${offset}px`);
  }

  function cancelPull() {
    if (pull) {
      feedback.textContent = '';
      moveFeed(0);
    }
    pull = null;
  }

  surface.addEventListener('touchstart', event => {
    cancelPull();
    if (stage.hidden || refreshing || panel.scrollTop > 1 || event.touches.length !== 1) return;
    clearTimeout(feedbackTimer);
    feedback.textContent = '';
    moveFeed(0);
    const {clientX, clientY} = event.touches[0];
    pull = {x: clientX, y: clientY, ready: false};
  }, {passive: true});

  surface.addEventListener('touchmove', event => {
    if (!pull) return;
    if (event.touches.length !== 1 || panel.scrollTop > 1) {
      cancelPull();
      return;
    }
    const touch = event.touches[0];
    const down = touch.clientY - pull.y;
    const sideways = Math.abs(touch.clientX - pull.x);
    if (Math.max(Math.abs(down), sideways) < 8) {
      pull.ready = false;
      feedback.textContent = '';
      moveFeed(0, true);
      return;
    }
    if (down <= sideways) {
      cancelPull();
      return;
    }
    if (event.cancelable) event.preventDefault();
    pull.ready = down >= 64;
    moveFeed(Math.min(108, down * .6), true);
    feedback.textContent = pull.ready ? 'Release to refresh' : 'Pull to refresh';
  }, {passive: false});

  surface.addEventListener('touchcancel', cancelPull);
  surface.addEventListener('touchend', async () => {
    if (!pull?.ready) {
      cancelPull();
      return;
    }
    pull = null;
    refreshing = true;
    moveFeed(44);
    feedback.textContent = 'Refreshing conditions…';
    try {
      if (!navigator.onLine) {
        feedback.textContent = 'Offline';
        return;
      }
      const priorReport = snapshotTime(report);
      const priorForecast = snapshotTime(forecast);
      // Let any in-flight check finish before retrieving the latest snapshots.
      await Promise.all([reportRequest, forecastRequest]);
      const [gotReport, gotForecast] = await Promise.all([refreshReport(true), refreshForecast(true)]);
      if (gotReport && gotForecast) {
        const updated = snapshotTime(report) > priorReport || snapshotTime(forecast) > priorForecast;
        feedback.textContent = updated ? 'Conditions refreshed' : 'No newer conditions yet';
      } else {
        feedback.textContent = 'Couldn’t refresh all conditions';
      }
    } catch {
      feedback.textContent = 'Couldn’t refresh conditions';
    } finally {
      refreshing = false;
      feedbackTimer = setTimeout(() => {
        moveFeed(0);
        feedback.textContent = '';
      }, 850);
    }
  }, {passive: true});
}

// Lighting follows the sun. Skiers and lift traffic also require open hours.
const lightingToggle = $('#lighting-toggle');
let duringSkiHours = false;
let nightMode = false;
let previewUntil = window.mapFlight?.previewUntil ?? 0;
let previewMode = window.mapFlight?.previewMode ?? null;
let dayPreview = false;
let mapTimeTimer;

function syncMapTime() {
  clearTimeout(mapTimeTimer);
  const date = new Date();
  const sun = snowbowlSunlight(date);
  const wasNight = nightMode;
  const wasPreview = dayPreview;
  if (date >= previewUntil) previewMode = null;
  nightMode = previewMode ? previewMode === 'night' : sun.night;
  dayPreview = previewMode === 'day';
  $('#exit-preview').hidden = !dayPreview;

  board.classList.toggle('night-mode', nightMode);
  lightingToggle.disabled = false;
  lightingToggle.querySelector('use').setAttribute('href', nightMode ? '#weather-sun' : '#moon');
  lightingToggle.title = nightMode ? 'Preview daytime conditions' : 'Switch to night view';
  lightingToggle.setAttribute('aria-label', lightingToggle.title);

  const {opens, closes, now} = liftHoursNow(date);
  const wasOpen = duringSkiHours;
  duringSkiHours = now >= opens && now < closes;
  const next = now < opens ? opens : duringSkiHours ? closes : 1440 + opens;
  const delay = (next - now) * 60000 - date.getSeconds() * 1000 - date.getMilliseconds();
  mapTimeTimer = setTimeout(syncMapTime, Math.min(delay, sun.next - date));
  if (wasPreview !== dayPreview) updateLayers();
  else if (wasOpen !== duringSkiHours || wasNight !== nightMode) {
    terrainScene?.render();
    scheduleMountainSprites();
  }
}

lightingToggle.addEventListener('click', () => {
  const sun = snowbowlSunlight(new Date());
  previewMode = nightMode ? 'day' : sun.night ? null : 'night';
  previewUntil = sun.next;
  syncMapTime();
});

$('#exit-preview').addEventListener('click', () => {
  previewMode = null;
  syncMapTime();
});

function createSprites(layer, terrain) {
  // Preview overrides the clock only. Every skier and moving lift still
  // needs an open status in the same report that draws the trail lines.
  const skiing = () => !nightMode && (dayPreview || duringSkiHours);
  const active = (feature, type) => skiing() &&
    !feature.group.classList.contains('hidden') && statusFor(feature.item, type, mapReport()).status === 'open';
  const liftPose = lift => largeMap ? (['gondola','tram'].includes(lift.liftType) ? 'gondola' : 'chair') : key(lift.name) === gondolaLiftId &&
    !gondolaServiceNotice(mapReport().snapshot).chairsOnly ? 'gondola' : 'chair';
  return mountainSprites(layer, svg, active, features, liftPose, terrain, () => !skiing());
}

async function load() {
  [assets, catalog, notes] = await Promise.all(
    ['features', 'catalog', 'notes'].map(async name => (await mapFile(resort,name+'.json')).json()),
  );
  indexReport();
  if (largeMap) {
    $('#layer-parks').closest('label').hidden = !assets.parks?.length;
    const areas = $('#area-filter');
    for (const area of new Set([...catalog.trails,...catalog.lifts].map(item=>item.area).filter(Boolean))) areas.add(new Option(area,area));
    areas.hidden = false;
    areas.addEventListener('change', renderCatalog);
  }
  if (!largeMap) $('#boundary').append(svg('path', {d: assets.boundary, class: 'boundary-line'}));
  for (const type of ['trails', 'lifts']) {
    for (const item of assets[type]) makeFeature(item, type);
  }
  installSky(svg, !terrainMode);
  if (terrainMode) {
    defineSprites($('#terrain-sprites'), svg);
  } else {
    mapSpace.inert = false;
    mapSpace.removeAttribute('aria-hidden');
    for (const image of $$('#terrain [data-href]')) image.setAttribute('href', image.dataset.href);
    $('#terrain-view').hidden = $('#terrain-status').hidden = true;
    spriteScene = createSprites($('#mountain-sprites'));
  }
  for (const park of assets.parks ?? []) makePark(park);
  for (const {name, kind, art} of features.places) {
    if (!art) continue;
    const [x,y] = art;
    const label = svg('text', {x, y, class: 'map-label ' + (kind === 'area' ? 'area' : 'poi'), 'text-anchor': 'middle'});
    mapLabelText(label, name, name === 'Fremont Bar/Restaurant');
    addMapLabel(label, x, y);
  }
  if (!navigator.onLine && report) dataMode = 'saved';
  renderReport();
  renderForecast();
  if (terrainMode) startTerrain();
  refreshReport();
  refreshForecast();
  window.addEventListener('online', () => refreshReport());
  window.addEventListener('online', () => refreshForecast());
  window.addEventListener('online', () => { if (tab === 'cameras') renderCameras(); });
  const refreshLiftDetail = () => {
    if (detailDialog.open && selected?.type === 'lifts') openDetail();
  };
  window.addEventListener('online', refreshLiftDetail);
  let lastWindow = snapshotQuery();
  let lastReport = snapshotQuery(false, true);
  const refreshOnResume = () => {
    if (document.visibilityState !== 'visible') return;
    syncMapTime();
    if (!navigator.onLine) return;
    const reportWindow = snapshotQuery(false, true);
    if (reportWindow !== lastReport) {
      lastReport = reportWindow;
      refreshReport();
    }
    const currentWindow = snapshotQuery();
    if (currentWindow !== lastWindow) {
      lastWindow = currentWindow;
      refreshForecast();
    }
  };
  document.addEventListener('visibilitychange', refreshOnResume);
  window.addEventListener('pageshow', event => { if (event.persisted) refreshOnResume(); });
  window.setInterval(refreshOnResume, 60_000);
  window.addEventListener('offline', () => {
    dataMode = report ? 'saved' : 'unavailable';
    forecastMode = forecast ? 'saved' : 'unavailable';
    renderReport();
    renderForecast();
    refreshLiftDetail();
  });
  $('#map-alerts').addEventListener('click', () => {
    if (phoneLayout.matches) setPhoneView('conditions');
    else setReportTab('forecast');
    $('#forecast').scrollTop = 0;
  });
  enableConditionsPull();
  for (const button of sortButtons) {
    button.addEventListener('click', () => {
      const column = button.dataset.sort;
      sortDirection = column === sortColumn ? -sortDirection : column === 'grooming' || column === 'pitch' ? -1 : 1;
      sortColumn = column;
      for (const choice of sortButtons) {
        const active = choice === button;
        const direction = sortDirection === 1 ? 'ascending' : 'descending';
        choice.setAttribute('aria-pressed', String(active));
        choice.title = choice.getAttribute('aria-label') + (active ? ' · ' + direction : '');
        if (active) choice.dataset.direction = direction;
        else delete choice.dataset.direction;
      }
      $('#catalog').scrollTop = 0;
      renderCatalog();
    });
  }
  for (const button of $$('[data-tab]')) {
    button.addEventListener('click', () => setReportTab(button.dataset.tab, true));
  }
  for (const button of $$('.mobile-nav button')) {
    button.addEventListener('click', () => {
      const next = button.dataset.phoneView;
      setPhoneView(next);
      // Only an explicit Map tap resets the view. List selections focus their own run.
      if (next === 'map') {
        clearSelection();
        syncAreaForecast(startArea);
        terrainScene?.reset();
      }
    });
  }
  phoneLayout.addEventListener('change', () => {
    if (phoneLayout.matches) setPhoneView(phoneView);
    else syncMapZoomGuard();
  });
  for (const button of $$('[data-filter]')) {
    button.addEventListener('click', () => {
      trailFilter = button.dataset.filter;
      $('#catalog').scrollTop = 0;
      renderCatalog();
    });
  }
  for (const input of $$('.layers input[id^=layer-]')) input.addEventListener('change', updateLayers);
  for (const button of $$('[data-runs]')) {
    button.addEventListener('click', () => {
      mapFilterChosen = true;
      setMapFilter(button.dataset.runs);
      updateLayers();
    });
  }
  spritesToggle.addEventListener('click', () => {
    spritesEnabled = !spritesEnabled;
    spritesToggle.setAttribute('aria-pressed', String(spritesEnabled));
    try { localStorage.setItem(spritesPreferenceKey, String(spritesEnabled)); } catch {}
    scheduleMountainSprites();
  });
  const circuit = $('#sella-circuit');
  circuit.hidden = resort!=='val-gardena';
  circuit.onchange = () => {
    layers.open = false;
    if (circuit.value) terrainScene?.village('mountain');
    terrainScene?.render();
  };
  const findPlace = $('#find-place');
  const hotels = $('#layer-hotels');
  hotels.closest('label').hidden = !features.places.some(place=>place.kind==='hotel');
  for (const [title,kinds] of [['Hotels',['hotel']], ['Villages & lodges',['town','lodge']], ['Peaks & areas',['peak','area']]]) {
    const group = document.createElement('optgroup');
    group.label = title;
    const places = features.places.filter(p=>kinds.includes(p.kind));
    for (const {name} of places.sort((a,b)=>a.name.localeCompare(b.name))) {
      group.append(new Option(name,name));
    }
    if (places.length) findPlace.append(group);
  }
  findPlace.addEventListener('change', () => {
    const name = findPlace.value;
    if (features.places.some(p=>p.name===name && p.kind==='hotel')) hotels.checked = true;
    findPlace.selectedIndex = 0;
    layers.open = false;
    clearSelection();
    if (name.startsWith('@nearby/')) {
      $('#layer-nearby').checked = true;
      terrainScene.village(name.slice('@nearby/'.length));
    } else terrainScene.flyToPlace(name);
    $('#terrain-canvas').focus({preventScroll:true});
    if (features.places.some(p=>p.name===name && p.kind==='hotel')) openHotel(name);
  });
  $('#find-family').addEventListener('click', () => {
    layers.open = false;
    if (!spritesEnabled) spritesToggle.click();
    terrainScene.findFamily();
    $('#terrain-canvas').focus({preventScroll:true});
  });
  focusButton.addEventListener('click', openDetail);
}
load().catch((error) => {
  console.error(error);
  $('#arrival-frame')?.remove();
  $('#terrain-status').hidden = false;
  reportLabel.textContent = 'Map data could not be loaded. Refresh to try again.';
  $('#terrain-status span').textContent = navigator.onLine ? 'Couldn’t load map data.' : 'Open this resort online once to save its map.';
  retryTerrain.dataset.reload = 'true';
  retryTerrain.hidden = false;
});

for (const button of $$('[data-dismiss]')) button.addEventListener('click', () => button.closest('dialog').close());

async function enableOffline() {
  if (!('serviceWorker' in navigator)) return;
  try {
    const previousController = navigator.serviceWorker.controller;
    if (previousController) {
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (navigator.serviceWorker.controller !== previousController) location.reload();
      }, {once: true});
    }
    const registration = await navigator.serviceWorker.register('./sw.js', {updateViaCache: 'none'});
    const checkForUpdate = () => {
      if (navigator.onLine && document.visibilityState === 'visible') registration.update().catch(() => {});
    };
    document.addEventListener('visibilitychange', checkForUpdate);
    window.addEventListener('online', checkForUpdate);
    window.addEventListener('pageshow', event => { if (event.persisted) checkForUpdate(); });
    if (previousController) checkForUpdate();
  } catch {}
}
enableOffline();
