// Run against a local build, offline after the initial visits. No external accounts.
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {existsSync} from 'node:fs';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';

const site=resolve(process.argv[2] || 'dist');
const types={'.html':'text/html','.js':'text/javascript','.webp':'image/webp','.svg':'image/svg+xml',
  '.css':'text/css','.json':'application/json','.webmanifest':'application/manifest+json','.png':'image/png'};
const downloads=[];
const server=createServer(async (req,res)=>{
  const path=new URL(req.url,'http://localhost').pathname;
  const file=resolve(site,'.'+(path==='/' ? '/index.html' : path));
  if(!file.startsWith(site+'/')) return res.writeHead(403).end();
  try {
    const body=await readFile(file);
    if (/^\/assets\/[^/]+\//.test(path) || /[?&]map=/.test(req.url)) downloads.push(path);
    res.writeHead(200,{'Content-Type':types[extname(file)] || 'application/octet-stream','Cache-Control':'no-store'});
    res.end(body);
  } catch { res.writeHead(404).end(); }
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const root='http://127.0.0.1:'+server.address().port+'/';
let browser;
try {
  browser=await chromium.launch({executablePath:process.env.CHROME_BIN ||
    (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : '/usr/bin/google-chrome'),
    args:['--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
  const page=await browser.newPage({viewport:{width:440,height:956},isMobile:true,hasTouch:true});
  page.setDefaultTimeout(50000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  const visit=async id=>{
    await page.goto(root+'?resort='+id,{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>navigator.serviceWorker.controller &&
      document.querySelector('#terrain-status').hidden && document.querySelector('#terrain-canvas').width>0);
    assert.equal(await page.locator('#resort-choice [aria-current=true]').getAttribute('value'),id);
  };
  await visit('park-city');
  assert.equal(downloads.length,8,downloads.join(', '));
  assert.ok(downloads.every(f=>f.startsWith('/assets/park-city/')));
  await visit('snowbowl');
  assert.equal(downloads.length,16);
  assert.ok(downloads.slice(8).every(f=>/^\/assets\/[^/]+$/.test(f)));
  await visit('park-city');
  assert.equal(downloads.length,16,'a repeat visit downloaded map assets');
  await page.context().setOffline(true);
  await visit('snowbowl');
  await page.locator('#resort-toggle').click();
  await page.waitForFunction(()=>document.querySelector('#resort-choice [value=vail]').disabled);
  assert.equal(await page.locator('#resort-choice [data-pass]:enabled').count(),2);
  const search=page.locator('#resort-search');
  const matches=page.locator('#resort-choice [data-pass]:visible');
  // The globe and capacity labels work without a fresh report or extra resort downloads.
  await page.click('#globe-toggle');
  await page.waitForSelector('.globe-group:visible');
  await search.fill('Colorado');
  await page.waitForSelector('.globe-point span:visible');
  assert.equal(await page.locator('.globe-group').count(),0);
  assert.equal(await page.locator('.globe-point:visible').count(),await matches.count());
  // During a gesture the same markers should move with their fixed label offsets.
  const stable=await page.evaluate(async()=>{
    const stage=document.querySelector('.globe-stage');
    const labels=[...stage.querySelectorAll('.globe-point span:not([hidden])')];
    const offsets=labels.map(tag=>tag.style.cssText);
    const rows=document.querySelector('#resort-choice');
    rows.scrollTop=70;
    const before=rows.scrollTop;
    stage.dispatchEvent(new WheelEvent('wheel',{clientX:215,clientY:370,deltaY:-430}));
    await new Promise(requestAnimationFrame);
    return before>0 && rows.scrollTop===before && labels.length>0 &&
      labels.every((tag,i)=>tag.isConnected && !tag.hidden && tag.style.cssText===offsets[i]);
  });
  assert.ok(stable);
  await search.fill('Megève');
  const unsaved=page.locator('.globe-point');
  await unsaved.waitFor();
  assert.ok(await unsaved.isDisabled());
  await search.fill('Park City');
  await page.waitForSelector('.globe-point:enabled');
  assert.equal(await matches.getAttribute('value'),'park-city');
  await page.click('#globe-toggle');
  assert.equal(downloads.length,16);
  for (const term of ['Snow Summit', 'Bear Mountain', 'Los Angeles', 'Big Bear Mountain Resort', 'big bear']) {
    await search.fill(term);
    assert.equal(await matches.getAttribute('value'),'big-bear',term);
  }
  await page.click('.pass-filter [value=epic]');
  assert.ok(await page.isVisible('#resort-empty'));
  await page.click('.pass-filter [value=all]');
  for (const term of ['Banff','SkiBig3']) {
    await search.fill(term);
    assert.deepEqual(await matches.evaluateAll(nodes=>nodes.map(n=>n.value).sort()),
      ['banff-sunshine','lake-louise','norquay']);
  }
  for (const [term,ids] of [
    ['Quebec',['le-massif','mont-sainte-anne','stoneham','tremblant']],
    ['Alberta',['banff-sunshine','lake-louise','nakiska','norquay']],
    ['Valle d’Aosta',['courmayeur','la-thuile','monterosa','pila','zermatt']],
  ]) {
    await search.fill(term);
    assert.deepEqual(await matches.evaluateAll(nodes=>nodes.map(n=>n.value).sort()),ids);
  }
  await search.fill('Canada');
  assert.deepEqual(await page.locator('#resort-choice h3:visible').allTextContents(),['Canada']);
  assert.deepEqual(await matches.evaluateAll(nodes=>nodes.map(n=>n.value)),
    ['banff-sunshine','big-white','blue-mountain','cypress','fernie','kicking-horse','kimberley','lake-louise',
      'le-massif','tremblant','mont-sainte-anne','norquay','nakiska','panorama','red-mountain','revelstoke',
      'silverstar','stoneham','sun-peaks','whistler-blackcomb']);
  await page.click('.pass-filter [value=epic]');
  assert.deepEqual(await matches.evaluateAll(nodes=>nodes.map(n=>n.value)),['fernie','kicking-horse','kimberley','mont-sainte-anne','nakiska','stoneham','whistler-blackcomb']);
  await page.click('.pass-filter [value=all]');
  await search.fill('British Columbia');
  assert.deepEqual(await matches.evaluateAll(nodes=>nodes.map(n=>n.value)),['big-white','cypress','fernie','kicking-horse','kimberley','panorama','red-mountain','revelstoke','silverstar','sun-peaks','whistler-blackcomb']);
  for (const [pass,ids] of [['epic',['solden','crans-montana','kirkwood','okemo','crested-butte','fernie']],
                            ['ikon',['grandvalira','ischgl','schweitzer','mt-bachelor','taos','june-mountain','sun-valley','revelstoke']]]) {
    await search.fill('');
    await page.click('.pass-filter [value='+pass+']');
    const visible = await matches.evaluateAll(nodes=>nodes.map(n=>n.value));
    for (const id of ids) assert.ok(visible.includes(id),id+' missing from '+pass);
  }
  await page.click('.pass-filter [value=all]');
  await search.fill('Dollar Mountain');
  assert.equal(await matches.getAttribute('value'),'sun-valley');
  await search.fill('Seattle');
  assert.deepEqual(await matches.evaluateAll(nodes=>nodes.map(n=>n.value).sort()),
    ['crystal-mountain','mt-baker','snoqualmie','stevens-pass']);
  await search.fill('Alpental');
  assert.equal(await matches.getAttribute('value'),'snoqualmie');
  await search.fill('Japan');
  assert.deepEqual(await matches.evaluateAll(nodes=>nodes.map(n=>n.value).sort()),
    ['appi','arai','furano','hakuba','madarao','mt-t','myoko','nekoma','niseko','rusutsu','shiga-kogen','zao']);
  for (const [query,id] of [['Laurentides','tremblant'],['志賀高原','shiga-kogen'],['용평','yongpyong'],['松花湖','lake-songhua'],['Ontario','blue-mountain'],['Kamloops','sun-peaks'],['Kelowna','big-white'],['Les Houches','chamonix'],
    ['Brevent','chamonix'],['Sunshine Village','banff-sunshine'],['Les Arcs','paradiski'],['La Plagne','paradiski'],
    ['Courchevel','courchevel'],['Meribel','courchevel'],['St. Anton','ski-arlberg'],
    ['Hinterglemm','saalbach'],['Samnaun','ischgl'],['Ellmau','skiwelt'],
    ['Pinzolo','campiglio'],['Seiser Alm','val-gardena'],['Sellaronda','val-gardena'],
    ['Ajax','snowmass'],['Buttermilk','snowmass'],['Aspen Highlands','snowmass'],
    ['Val d’Isere','tignes'],['Kitzbuhel','kitzbuhel'],['Spruce Peak','stowe']]) {
    await search.fill(query);
    assert.equal(await matches.getAttribute('value'),id,query);
  }
  // Stars work offline independently of map availability, without opening a resort.
  const star = id => page.locator('#resort-choice [value="'+id+'"] + .resort-star');
  const favorites = page.locator('#resort-favorites [data-pass]:visible');
  const pinned = () => favorites.evaluateAll(nodes=>nodes.map(n=>n.value));
  await search.fill('Vail');
  assert.ok(await page.isDisabled('[data-pass][value=vail]'));
  await star('vail').tap();
  assert.deepEqual(await pinned(),['vail']);
  assert.equal(await matches.count(),1);
  await search.fill('Snowbowl');
  await star('snowbowl').tap();
  await search.fill('');
  assert.deepEqual(await pinned(),['snowbowl','vail']);
  await page.click('.pass-filter [value=epic]');
  assert.deepEqual(await pinned(),['vail']);
  await search.fill('Colorado');
  assert.deepEqual(await pinned(),['vail']);
  await search.fill('Arizona');
  assert.ok(await page.isVisible('#resort-empty'));
  assert.ok(await page.isHidden('#resort-favorites'));
  assert.equal(downloads.length,16,'favoriting downloaded a map');
  await visit('snowbowl');
  await page.locator('#resort-toggle').click();
  assert.deepEqual(await pinned(),['snowbowl','vail']);
  assert.equal(await star('snowbowl').getAttribute('aria-pressed'),'true');
  assert.equal(await matches.first().getAttribute('value'),'snowbowl');
  await star('vail').tap();
  assert.equal(await star('vail').getAttribute('aria-pressed'),'false');
  assert.equal(await page.locator('[value=vail][data-pass]').evaluate(b=>b.closest('section').querySelector('h3').textContent),'Colorado');
  await star('snowbowl').tap();
  assert.ok(await page.isHidden('#resort-favorites'));
  await page.locator('#resort-choice [value=snowbowl]').tap();
  assert.ok(await page.isHidden('#resort-dialog'));
  await page.locator('#resort-toggle').click();
  assert.deepEqual(await pinned(),[]);
  assert.equal(downloads.length,16,'search downloaded map assets');
  await visit('park-city');
  // The hotel card and its lift comparison must also work offline.
  await page.locator('details.layers > summary').click();
  await page.selectOption('#find-place','Hyatt Centric Park City');
  assert.equal(await page.locator('#detail-title').textContent(),'Hyatt Centric Park City');
  assert.match(await page.locator('.hotel-program').innerText(),/Category 8/);
  assert.match(await page.locator('.hotel-access').innerText(),/Ski-in\/ski-out/);
  assert.match(await page.locator('.hotel-pair').first().innerText(),/ft · [\d,]+ m/);
  await page.locator('.hotel-pair').first().click();
  assert.match(await page.locator('.hotel-lift').getAttribute('aria-label'),/Sunrise Gondola/);
  // The mobile edge guard belongs only to the map, not nearby controls.
  assert.deepEqual(await page.evaluate(()=>{
    function blocked(selector,x) {
      const target=document.querySelector(selector);
      const touch=new Touch({identifier:1,target,clientX:x,clientY:280});
      return !target.dispatchEvent(new TouchEvent('touchstart',{touches:[touch],cancelable:true,bubbles:true}));
    }
    return [blocked('#terrain-canvas',5),blocked('#terrain-canvas',innerWidth-5),
      blocked('#terrain-canvas',140),blocked('#resort-toggle',innerWidth-5)];
  }),[true,true,false,false]);

  await page.emulateMedia({reducedMotion:'reduce'});
  await page.locator('details.layers > summary').click();
  await page.selectOption('#find-place','@nearby/Deer Valley');
  const tag=page.getByRole('button',{name:'Open Deer Valley map'});
  await tag.waitFor();
  const box=await tag.boundingBox();
  const tapName=()=>page.touchscreen.tap(box.x+box.width/2,box.y+box.height/2);
  const historySize=await page.evaluate(()=>history.length);
  await tapName();
  await page.waitForSelector('#switch-status:visible');
  assert.match(await page.locator('#switch-status').innerText(),/Deer Valley.*online/);
  assert.equal(downloads.length,16);
  await page.context().setOffline(false);
  await tapName();
  await page.waitForURL('**/?resort=deer-valley');
  await page.waitForFunction(()=>document.querySelector('#terrain-status').hidden &&
    document.querySelector('#terrain-canvas').width>300);
  assert.equal(await page.evaluate(()=>history.length),historySize);
  assert.equal(downloads.length,24,downloads.join(', '));
  assert.ok(downloads.slice(16).every(f=>f.startsWith('/assets/deer-valley/')));
  // A pinch out from the Resort overview used to make its scale unreachable.
  await visit('courchevel');
  const allLiftsVisible=()=>page.waitForFunction(()=>{
    const lifts=[...document.querySelectorAll('#terrain-targets .lift-base')];
    return lifts.length>0 && lifts.every(b=>!b.hidden);
  });
  await page.click('[data-village="all"]');
  await allLiftsVisible();
  assert.ok(await page.locator('.lift-base[aria-label*="per cabin"]').count()>0);
  assert.ok(await page.locator('.lift-base[aria-label*="per chair"]').count()>0);
  const surface=page.locator('#terrain-canvas');
  await surface.press('+');
  await page.waitForFunction(()=>document.querySelector('#terrain-targets .lift-base[hidden]'));
  await surface.press('-');
  await allLiftsVisible();
  await page.click('[data-village="valthorens"]');
  await page.waitForFunction(()=>document.querySelector('#terrain-targets .lift-base[hidden]'));
  await surface.dispatchEvent('wheel',{clientX:150,clientY:420,deltaY:2500});
  await allLiftsVisible();
  assert.deepEqual(errors,[]);
  console.log('Verified selective downloads, offline navigation, favorites, edge touches, resort links and Les 3 Vallées zoom');
} finally {
  await browser?.close();
  server.close();
}
