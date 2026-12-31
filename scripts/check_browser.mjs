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
  assert.equal(await page.locator('#resort-choice button:enabled').count(),2);
  const search=page.locator('#resort-search');
  const matches=page.locator('#resort-choice button:visible');
  for (const term of ['Snow Summit', 'Bear Mountain', 'Los Angeles', 'Big Bear Mountain Resort', 'big bear']) {
    await search.fill(term);
    assert.equal(await matches.getAttribute('value'),'big-bear',term);
  }
  await page.click('.pass-filter [value=epic]');
  assert.ok(await page.isVisible('#resort-empty'));
  await page.click('.pass-filter [value=all]');
  for (const term of ['Banff','SkiBig3','Alberta']) {
    await search.fill(term);
    assert.deepEqual(await matches.evaluateAll(nodes=>nodes.map(n=>n.value).sort()),
      ['banff-sunshine','lake-louise']);
  }
  await search.fill('Canada');
  assert.deepEqual(await page.locator('#resort-choice h3:visible').allTextContents(),['Canada']);
  assert.deepEqual(await matches.evaluateAll(nodes=>nodes.map(n=>n.value)),
    ['banff-sunshine','big-white','blue-mountain','fernie','lake-louise','tremblant','revelstoke','sun-peaks','whistler-blackcomb']);
  await page.click('.pass-filter [value=epic]');
  assert.deepEqual(await matches.evaluateAll(nodes=>nodes.map(n=>n.value)),['fernie','whistler-blackcomb']);
  await page.click('.pass-filter [value=all]');
  await search.fill('British Columbia');
  assert.deepEqual(await matches.evaluateAll(nodes=>nodes.map(n=>n.value)),['big-white','fernie','revelstoke','sun-peaks','whistler-blackcomb']);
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
    ['hakuba','niseko','rusutsu']);
  for (const [query,id] of [['Quebec','tremblant'],['Ontario','blue-mountain'],['Kamloops','sun-peaks'],['Kelowna','big-white'],['Les Houches','chamonix'],
    ['Brevent','chamonix'],['Sunshine Village','banff-sunshine'],['Les Arcs','paradiski'],['La Plagne','paradiski'],
    ['Courchevel','courchevel'],['Meribel','courchevel'],['St. Anton','ski-arlberg'],
    ['Hinterglemm','saalbach'],['Samnaun','ischgl'],['Ellmau','skiwelt'],
    ['Pinzolo','campiglio'],['Seiser Alm','val-gardena'],['Sellaronda','val-gardena'],
    ['Ajax','snowmass'],['Buttermilk','snowmass'],['Aspen Highlands','snowmass'],
    ['Val d’Isere','tignes'],['Kitzbuhel','kitzbuhel'],['Spruce Peak','stowe']]) {
    await search.fill(query);
    assert.equal(await matches.getAttribute('value'),id,query);
  }
  assert.equal(downloads.length,16,'search downloaded map assets');
  await visit('park-city');
  // The hotel card and its lift comparison must also work offline.
  await page.locator('details.layers summary').click();
  await page.selectOption('#find-place','Hyatt Centric Park City');
  assert.equal(await page.locator('#detail-title').textContent(),'Hyatt Centric Park City');
  assert.match(await page.locator('.hotel-program').innerText(),/Category 8/);
  assert.match(await page.locator('.hotel-access').innerText(),/Ski-in\/ski-out/);
  assert.match(await page.locator('.hotel-pair').first().innerText(),/ft · [\d,]+ m/);
  await page.locator('.hotel-pair').first().click();
  assert.match(await page.locator('.hotel-lift').getAttribute('aria-label'),/Sunrise Gondola/);
  assert.deepEqual(errors,[]);
  console.log('Verified two selective downloads, reuse and offline navigation');
} finally {
  await browser?.close();
  server.close();
}
