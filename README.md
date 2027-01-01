# Echo Base

Echo Base is an offline-friendly app with [192 destination maps](docs/destinations.md) across North America, Europe, Asia, Australia, New Zealand and Chile. Snowbowl terrain artwork is credited to Arizona Snowbowl. Snowbowl conditions are collected from the public Snowbowl resort report, its OpenSnow forecast feed, and the National Weather Service.

GitHub Pages serves a shared app shell and read-only condition snapshots. Only the mountain you open downloads its eight terrain and trail files. Revisit a map offline after it finishes loading. The device caches each resort independently using a revision derived from its files, so a shell update does not invalidate unchanged maps. Browser storage can be cleared or evicted. While offline the picker dims unavailable mountains. Reports and forecasts stay in local storage and cameras require a connection.

Tap the star beside a resort to pin it in **Favorites** at the top of the picker. Tap it again to return it to its region. Search and pass filters include favorites. Stars are stored in this browser or installed app and disappear if you clear its site data. Open a map once while online to download it for offline use.

Choose **Globe** beside the resort search box to spin the globe or jump to a region. Counts appear only in the world overview. Zoom in to see each resort at its own location. Tap overlapping dots to zoom closer, or tap a name to open that resort. Favorites get priority for labels. The list updates after you finish moving the globe. Search and pass filters apply to both views. The globe uses [Natural Earth](https://www.naturalearthdata.com/) public-domain geography and local map origins. It works offline and does not request terrain files.

Lift icons show riders per chair or cabin where known. The numbers come from resort reports, explicit chair types and [OpenSkiMap](https://openskimap.org/) occupancy data matched by carrier type and both terminals within 35 m. See the [offline lookup](public/lift-capacity.js) © OpenStreetMap contributors, ODbL 1.0. Arizona Gondola normally shows 6/8 for chairs and cabins and switches to 6 during a chairs-only advisory. Operating restrictions can change the actual boarding limit.

In [Zermatt](https://brianwilt.github.io/Echo-Base/?resort=zermatt), choose **Cervinia** for the Italian side or **Matterhorn** for a view across Zermatt village and the ski runs toward the summit. Summit relief uses [swissALTI3D](https://www.swisstopo.admin.ch/en/height-model-swissalti3d) © swisstopo, 2024. The 2 m survey is sampled onto the map’s 35 m grid near the summit and blended into the regional Copernicus terrain. Lighting, rock and snow are illustrative.

## Publishing and monitoring

The public repository uses standard GitHub-hosted Linux runners and no paid service or personal access token. Keep the repository public for this setup. The app never calls a workflow or the forecast provider directly. Opening the app, returning to it and pulling down use shared published data. While visible, the app checks the shared report every 15 minutes and the forecast hourly. Pull to refresh retrieves the latest published copy.

- **Publish Echo Base** runs at 13 minutes past each hour, on pushes and on manual requests. GitHub can delay or drop scheduled jobs or pause schedules after 60 days without repository activity. A resort may update less frequently than the app checks.
- Four workers check reports and forecasts at 8 AM through 5 PM hourly, then 8 PM, midnight and 4 AM in each resort’s time zone. This targets 13 checks per local day. Reported late lifts extend hourly operations checks through closing. A delayed job checks any missed window on its next run. Extra builds reuse successful checks within a window and preserve their timestamps. Missing or failed snapshots are retried on the next publish. The 137 maps without operations feeds use a local catalog. The newest 92 use staggered four-hour forecast windows plus a local midnight check. They make no resort requests.
- At minutes 28, 43 and 58, a smaller job checks operations for resorts with possible disruptions. It uses the published local ski-day forecast, including 25 mph or stronger wind and at least 6 inches of possible snow across the preceding night and daytime. Either threshold qualifies. Current holds, delays, early closures of previously operating lifts and relevant alerts also qualify. Checks stop at reported closing time, with a 4 PM fallback. A surprise closure at a calm resort may take until the next regular check to detect.
- The extra jobs use a compressed copy of the public snapshots. They make no Open-Meteo requests. Unchanged operations, source timestamps and new wait estimates alone do not trigger an extra deployment. A status change rebuilds the site with the new reports, retaining the previous forecast and last full check time. The browser never downloads the combined archive.
- The Actions summary reports collection time and Open-Meteo HTTP requests including retries. Collection above five minutes or 150 requests triggers a warning. The full build has eight minutes. [Open-Meteo’s noncommercial free API](https://open-meteo.com/en/pricing) allows 10,000 weighted calls per day. Requests covering more than two weeks count fractionally higher. A commercial launch requires reviewing these terms.
- **Check Echo Base** verifies the public HTML and the checked times of both feeds for all resorts after a publish and independently at 38 minutes past the hour. When the deployment is over 80 minutes old, the scheduled check can request one recovery run if there is no recent or active publish. A recovery publish cannot dispatch another recovery. Both timers depend on Actions availability.
- A failed production run, unreachable site or missing data raises an incident. The monitor raises a stale-data incident after 12 hours without a successful publication or a successful check of an individual report or forecast, day or night. A brief fallback generates a warning and keeps the previous timestamp. A successful check means the source was reachable, not that a resort posted a new report. Alerts reuse a single GitHub issue assigned to the owner and close it after recovery. Delivery follows GitHub notification preferences. Only public status information belongs in alerts.
- To investigate, check the [Actions runs](https://github.com/brianwilt/Echo-Base/actions), the [public summary](https://brianwilt.github.io/Echo-Base/api/resorts.json) and the individual source timestamp. **Publish Echo Base → Run workflow** triggers a refresh. For a single retry after a failed source check use the same workflow. Do not clear saved data.
- The configured publish workflow checks the offline test suites before deployment. Pushes and pull requests additionally test a mobile Chrome visit, two resort downloads and offline reopening. The repository may also have legacy branch publishing enabled. In that case the custom publish waits for that job on push.

Run `npm test` with Python 3.11+ and Node 20+. Build with `python3 scripts/build.py` in a clean checkout with curl and serve `dist/` using a static server. To run the browser check, use `npm ci --ignore-scripts`, then `node scripts/check_browser.mjs dist` with Chrome or Chromium installed. Set `CHROME_BIN` for a nonstandard executable path.

## Northeast maps

Epic adds [Mount Snow](https://www.mountsnow.com/), [Hunter Mountain](https://www.huntermtn.com/), [Attitash](https://www.attitash.com/), [Wildcat](https://www.skiwildcat.com/), [Mount Sunapee](https://www.mountsunapee.com/) and [Seven Springs](https://www.7springs.com/). Ikon adds [Stratton](https://www.stratton.com/), [Sugarbush](https://www.sugarbush.com/mountain/conditions), [Loon Mountain](https://www.loonmtn.com/mountain-report) and [Sunday River](https://www.sundayriver.com/mountain-report). Each includes public lift and trail status and a ten-day forecast. Some runs appear only in the list. Estimated lines include runs split at junctions and areas aligned to mapped lifts using the [Hunter](https://www.huntermtn.com/the-mountain/about-the-mountain/trail-map.aspx) and [Seven Springs](https://www.7springs.com/the-mountain/about-the-mountain/trail-map.aspx) trail maps.

## Epic and Ikon additions

The picker badges identify pass partners. Check [Epic](https://www.epicpass.com/regions.aspx) and [Ikon](https://www.ikonpass.com/en/shop-passes/ikon-pass) for eligible products, day limits and reservation requirements. Sölden appears under Epic, and Ischgl and Grandvalira appear under Ikon.

These counts compare the bundled downhill reports with the map. A marker identifies an area with no verified line. List-only entries still have resort status. Select a trail for estimated location flags. Sun Valley includes Bald and Dollar Mountains on one download.

| Map | Pass | Report | Lines | Area markers | Parks | List only | Matched lifts |
|---|---|---|---:|---:|---:|---:|---:|
| [Crested Butte](https://brianwilt.github.io/Echo-Base/?resort=crested-butte) | Epic | [Operations](https://www.skicb.com/the-mountain/mountain-conditions/lift-and-terrain-status.aspx) | 115 | 35 | 1 | 17 | 15/15 |
| [Kirkwood](https://brianwilt.github.io/Echo-Base/?resort=kirkwood) | Epic | [Operations](https://www.kirkwood.com/the-mountain/mountain-conditions/terrain-and-lift-status.aspx) | 75 | 10 | 0 | 6 | 12/12 |
| [Fernie](https://brianwilt.github.io/Echo-Base/?resort=fernie) | Epic | [Official site](https://skifernie.com/conditions/snow-report/) | 137 | 0 | 0 | — | 10 mapped |
| [Okemo](https://brianwilt.github.io/Echo-Base/?resort=okemo) | Epic | [Operations](https://www.okemo.com/the-mountain/mountain-conditions/lift-and-terrain-status.aspx) | 123 | 0 | 5 | 2 | 21/21 |
| [Crans-Montana](https://brianwilt.github.io/Echo-Base/?resort=crans-montana) | Epic | [Official site](https://www.crans-montana.ch/en/etat_des_pistes_et_installations) | 52 | 0 | 1 | — | 22 mapped |
| [Sun Valley](https://brianwilt.github.io/Echo-Base/?resort=sun-valley) | Ikon | [Operations](https://www.sunvalley.com/the-mountain/mountain-report) | 116 | 0 | 0 | 19 | 17/17 |
| [Mt. Bachelor](https://brianwilt.github.io/Echo-Base/?resort=mt-bachelor) | Ikon | [Operations](https://www.mtbachelor.com/the-mountain/mountain-report/) | 105 | 10 | 6 | 10 | 14/14 |
| [Revelstoke](https://brianwilt.github.io/Echo-Base/?resort=revelstoke) | Ikon | [Official site](https://www.revelstokemountainresort.com/mountain/conditions/lifts-grooming/) | 67 | 0 | 1 | — | 7 mapped |
| [Schweitzer](https://brianwilt.github.io/Echo-Base/?resort=schweitzer) | Ikon | [Operations](https://www.schweitzer.com/mountain-info/mountain-report) | 94 | 3 | 2 | 16 | 10/10 |
| [Taos Ski Valley](https://brianwilt.github.io/Echo-Base/?resort=taos) | Ikon | [Operations](https://www.skitaos.com/weather) | 80 | 13 | 0 | 8 | 12/13 |
| [June Mountain](https://brianwilt.github.io/Echo-Base/?resort=june-mountain) | Ikon | [Operations](https://www.junemountain.com/mountain-information/mountain-report) | 28 | 10 | 2 | 0 | 7/7 |

Fernie, Crans-Montana and Revelstoke use the offline map inventory and ten-day forecast. Check the resort links for operations. For Taos, the public per-run list can be shorter than the headline total. The app counts only individually reported trails. Kirkwood, Schweitzer and Mt. Bachelor exclude separate cross-country inventories.

Routes use OpenStreetMap contributors via OpenSkiMap under ODbL, with Copernicus DEM and ESA WorldCover for terrain. Boundaries approximate the extent of mapped skiing. Area labels, park locations and some upper/lower divisions are estimates checked against [Crested Butte](https://www.skicb.com/the-mountain/about-the-mountain/trail-maps.aspx), [Kirkwood](https://www.kirkwood.com/the-mountain/about-the-mountain/trail-map.aspx), [Schweitzer](https://www.schweitzer.com/mountain-info/maps), [Taos](https://www.skitaos.com/) and [June Mountain](https://www.junemountain.com/mountain-information/trail-map). Follow posted boundaries and closures.

## Washington

Search for **Seattle** to see all four. Each map downloads separately. Snoqualmie includes Alpental, Summit West, Summit Central and Summit East. Its downhill report excludes Nordic and uphill trails. The separate Alpental outline indicates that switching areas requires ground transportation. Snow totals use the Alpental station.

| Map | Resort report | Runs and parks mapped | Lifts mapped |
| --- | --- | ---: | ---: |
| [Crystal Mountain](https://brianwilt.github.io/Echo-Base/?resort=crystal-mountain) | [Mountain report](https://www.crystalmountainresort.com/the-mountain/mountain-report-and-webcams) | 80 / 86 | 11 / 11 |
| [Stevens Pass](https://brianwilt.github.io/Echo-Base/?resort=stevens-pass) | [Lifts and terrain](https://www.stevenspass.com/the-mountain/mountain-conditions/lift-and-terrain-status.aspx) | 46 / 49 | 14 / 14 |
| [The Summit at Snoqualmie](https://brianwilt.github.io/Echo-Base/?resort=snoqualmie) | [Mountain report](https://www.summitatsnoqualmie.com/mountain-report) | 91 / 102 | 25 / 25 |
| [Mt. Baker](https://brianwilt.github.io/Echo-Base/?resort=mt-baker) | [Snow report and dated lift plan](https://www.mtbaker.us/snow-report/) | 29 selected runs | 10 / 10 |

Baker lists planned operations separately from confirmed openings. Trail status and grooming are unknown. The map omits backcountry routes. All four maps are for orientation. Mapped trails may have gaps, particularly at Crystal. Check posted signs, closures and the resort map. Some section breaks, runs and park locations are estimated from the [Summit](https://www.summitatsnoqualmie.com/trail-maps) and [Stevens Pass](https://www.stevenspass.com/the-mountain/about-the-mountain/trail-maps.aspx) trail maps.

## Aspen Snowmass and the Sella Ronda

[Aspen Snowmass](https://brianwilt.github.io/Echo-Base/?resort=snowmass) opens on Snowmass. Tap **All four** to see the layout or jump to Ajax, Highlands or Buttermilk. These four ski areas have separate bases. Use the [RFTA bus](https://www.rfta.com/) between mountains. The lift and run totals cover all four. Conditions shows each mountain’s weather and snow report separately. The picker uses Snowmass for snow depth and recent snow. The combined map has 394 run and park entries and 32 lift lines. Additional report entries, including three carpets, appear in the list only.

[Val Gardena · Sella Ronda](https://brianwilt.github.io/Echo-Base/?resort=val-gardena) opens on the circuit. Under **Layers**, select [orange clockwise](https://www.openstreetmap.org/relation/1819421) or [green counterclockwise](https://www.openstreetmap.org/relation/1819422). Both include lift and walking segments from OpenStreetMap. The orange line has a roughly 9 m gap near Selva. These routes are for orientation. Check signs, closures and last lifts for the return to your valley.

## December coverage expansion

The six additional US maps use public resort operations reports. Snow Summit and Bear Mountain share a single upstream widget request. Each has its own lift and trail names, grooming and boundary. The 41 international maps below show terrain and local forecasts. Openings and grooming are unknown on those maps. Check the linked resort before skiing.

| Map | Operations source or official site | Runs and parks mapped | Lifts mapped |
| --- | --- | ---: | ---: |
| [Mammoth Mountain](https://brianwilt.github.io/Echo-Base/?resort=mammoth) | [Conditions](https://www.mammothmountain.com/on-the-mountain/mountain-report) | 159 / 184 | 25 / 25 |
| [Big Bear](https://brianwilt.github.io/Echo-Base/?resort=big-bear) | [Conditions](https://www.bigbearmountainresort.com/mountain-information) | 57 / 61 | 18 / 18 |
| [Steamboat](https://brianwilt.github.io/Echo-Base/?resort=steamboat) | [Conditions](https://www.steamboat.com/the-mountain/mountain-report) | 182 / 187 | 22 / 24 |
| [Winter Park](https://brianwilt.github.io/Echo-Base/?resort=winter-park) | [Conditions](https://www.winterparkresort.com/the-mountain/mountain-report) | 158 / 172 | 24 / 26 |
| [Killington](https://brianwilt.github.io/Echo-Base/?resort=killington) | [Conditions](https://killington.com/lifts-and-trails-status) | 166 / 171 | 18 / 19 |
| [Sun Peaks](https://brianwilt.github.io/Echo-Base/?resort=sun-peaks) | [Lifts and trails](https://www.sunpeaksresort.com/ski-ride/weather-conditions-cams/lifts-trail-status) | 147 / 157 | 13 / 13 |
| [Big White](https://brianwilt.github.io/Echo-Base/?resort=big-white) | [Grooming](https://www.bigwhite.com/grooming-report) and [lifts](https://www.bigwhite.com/lift-status-hours) | 108 / 116 | 14 / 14 |
| [Blue Mountain](https://brianwilt.github.io/Echo-Base/?resort=blue-mountain) | [Mountain report](https://www.bluemountain.ca/mountain/mountain-report) | 52 / 60 | 11 / 11 |
| [Lake Louise](https://brianwilt.github.io/Echo-Base/?resort=lake-louise) | [Official report](https://www.skilouise.com/explore-winter/winter-ski-ride/lift-runs-parks-status/) | 159 | 13 |
| [Banff Sunshine](https://brianwilt.github.io/Echo-Base/?resort=banff-sunshine) | [Official report](https://www.skibanff.com/the-mountain/mountain-report/lifts-trails-report) | 134 | 13 |
| [Mont Tremblant](https://brianwilt.github.io/Echo-Base/?resort=tremblant) | [Official report](https://www.tremblant.ca/mountain-village/mountain-report) | 117 | 14 |
| [Chamonix](https://brianwilt.github.io/Echo-Base/?resort=chamonix) | [Official report](https://www.montblancnaturalresort.com/en/info-live) | 115 | 49 |
| [Megève · Évasion Mont-Blanc](https://brianwilt.github.io/Echo-Base/?resort=megeve) | [Official site](https://forfait.megeve.com/) | 227 | 100 |
| [Grand Massif](https://brianwilt.github.io/Echo-Base/?resort=grand-massif) | [Official site](https://www.grand-massif.com/) | 148 | 64 |
| [Alpe d’Huez](https://brianwilt.github.io/Echo-Base/?resort=alpe-dhuez) | [Official site](https://www.alpedhuez.com/) | 135 | 73 |
| [Les 2 Alpes](https://brianwilt.github.io/Echo-Base/?resort=deux-alpes) | [Official site](https://www.les2alpes.com) | 81 | 45 |
| [Les Sybelles](https://brianwilt.github.io/Echo-Base/?resort=les-sybelles) | [Official site](https://www.sybelles.ski/) | 134 | 64 |
| [Via Lattea](https://brianwilt.github.io/Echo-Base/?resort=via-lattea) | [Official site](https://www.vialattea.it) | 258 | 76 |
| [Schladming](https://brianwilt.github.io/Echo-Base/?resort=schladming) | [Official site](https://www.schladming-dachstein.at/de/aktivitaeten/skifahren/4berge-skischaukel) | 108 | 46 |
| [Serfaus–Fiss–Ladis](https://brianwilt.github.io/Echo-Base/?resort=serfaus) | [Official site](https://www.serfaus-fiss-ladis.at/de/winter) | 111 | 39 |
| [Arosa Lenzerheide](https://brianwilt.github.io/Echo-Base/?resort=arosa) | [Official site](https://arosalenzerheide.swiss/en) | 153 | 46 |
| [Flims Laax Falera](https://brianwilt.github.io/Echo-Base/?resort=laax) | [Official site](https://www.laax.com/) | 102 | 36 |
| [Andermatt–Sedrun](https://brianwilt.github.io/Echo-Base/?resort=andermatt) | [Official site](https://andermatt-sedrun-disentis.ch) | 76 | 18 |
| [Baqueira Beret](https://brianwilt.github.io/Echo-Base/?resort=baqueira) | [Official site](https://www.baqueira.es/) | 120 | 35 |
| [Perisher](https://brianwilt.github.io/Echo-Base/?resort=perisher) | [Official site](https://www.perisher.com.au/) | 85 | 41 |
| [Thredbo](https://brianwilt.github.io/Echo-Base/?resort=thredbo) | [Official site](https://www.thredbo.com.au/) | 53 | 15 |
| [Zillertal Arena](https://brianwilt.github.io/Echo-Base/?resort=zillertal) | [Official site](https://www.zillertalarena.com/) | 97 | 44 |
| [Mayrhofen](https://brianwilt.github.io/Echo-Base/?resort=mayrhofen) | [Official site](https://www.zillertal.at/en/winter/holidays/ski-areas/ski-und-gletscherwelt-3000.html) | 93 | 43 |
| [Les 3 Vallées](https://brianwilt.github.io/Echo-Base/?resort=courchevel) | [Official site](https://www.les3vallees.com/en) | 354 | 142 |
| [Paradiski](https://brianwilt.github.io/Echo-Base/?resort=paradiski) | [Official site](https://paradiski.com/) | 269 | 146 |
| [Ski Arlberg](https://brianwilt.github.io/Echo-Base/?resort=ski-arlberg) | [Official site](https://www.skiarlberg.at/) | 183 | 85 |
| [Saalbach Skicircus](https://brianwilt.github.io/Echo-Base/?resort=saalbach) | [Official site](https://www.saalbach.com/) | 149 | 74 |
| [SkiWelt](https://brianwilt.github.io/Echo-Base/?resort=skiwelt) | [Official site](https://www.skiwelt.at/) | 201 | 77 |
| [Ischgl – Samnaun](https://brianwilt.github.io/Echo-Base/?resort=ischgl) | [Official site](https://www.ischgl.com/) | 99 | 47 |
| [Madonna di Campiglio](https://brianwilt.github.io/Echo-Base/?resort=campiglio) | [Official site](https://www.campigliodolomiti.it/en) | 116 | 58 |
| [Stowe](https://brianwilt.github.io/Echo-Base/?resort=stowe) | [Official site](https://www.stowe.com/the-mountain/mountain-conditions/terrain-and-lift-status.aspx) | 117 / 130 | 11 / 11 |
| [Verbier · 4 Vallées](https://brianwilt.github.io/Echo-Base/?resort=verbier) | [Official site](https://verbier4vallees.ch/en) | 100 | 70 |
| [Tignes – Val d’Isère](https://brianwilt.github.io/Echo-Base/?resort=tignes) | [Official site](https://en.tignes.net/skiing/ski-area) | 163 | 81 |
| [Kitzbühel](https://brianwilt.github.io/Echo-Base/?resort=kitzbuhel) | [Official site](https://www.kitzski.at/) | 138 | 62 |
| [Rusutsu](https://brianwilt.github.io/Echo-Base/?resort=rusutsu) | [Official site](https://rusutsu.com/en/) | 27 | 18 |
| [Portes du Soleil](https://brianwilt.github.io/Echo-Base/?resort=portes-du-soleil) | [Official site](https://www.portesdusoleil.com/) | 300 | 181 |
| [St. Moritz](https://brianwilt.github.io/Echo-Base/?resort=st-moritz) | [Official site](https://www.engadin.ch/en/) | 75 | 47 |
| [Hakuba Valley](https://brianwilt.github.io/Echo-Base/?resort=hakuba) | [Official site](https://www.hakubavalley.com/en/) | 94 | 92 |
| [Grandvalira](https://brianwilt.github.io/Echo-Base/?resort=grandvalira) | [Official site](https://www.grandvalira.com/en) | 121 | 51 |
| [Sölden](https://brianwilt.github.io/Echo-Base/?resort=solden) | [Official site](https://www.soelden.com/en) | 60 | 37 |
| [Val Gardena · Sella Ronda](https://brianwilt.github.io/Echo-Base/?resort=val-gardena) | [Official site](https://www.dolomitisuperski.com/en/) | 370 | 178 |
| [Zermatt](https://brianwilt.github.io/Echo-Base/?resort=zermatt) | [Official site](https://www.matterhornparadise.ch/en/information/lifts-and-pistes) | 135 | 51 |
| [Cortina d’Ampezzo](https://brianwilt.github.io/Echo-Base/?resort=cortina) | [Official site](https://www.dolomitisuperski.com/en/areas/cortina-d-ampezzo) | 64 | 28 |
| [Niseko United](https://brianwilt.github.io/Echo-Base/?resort=niseko) | [Official site](https://www.niseko.ne.jp/en/niseko-lift-status/) | 69 | 27 |
| [Valle Nevado](https://brianwilt.github.io/Echo-Base/?resort=valle-nevado) | [Official site](https://www.vallenevado.com/en/mountain-report/) | 36 | 15 |

The Canada section also includes Banff Sunshine, Fernie, Lake Louise, Mont Tremblant, Revelstoke and Whistler Blackcomb. Search by province, Banff or SkiBig3 to narrow the list.

Sun Peaks, Big White and Blue Mountain (Ontario) use public operating reports. Counts above show matches with the initial alpine reports. Some runs appear only in the list. Extra mapped paths have unknown status. Section splits at trail junctions and park outlines are estimates. The [Blue Mountain ski map](https://www.bluemountain.ca/about-us/maps) places Grove beside lower Badlands. Big White groups the beginner lifts in one row and reports the ice rink and Nordic trails separately from the alpine runs counted here. Snow totals from [Sun Peaks](https://www.sunpeaksresort.com/ski-ride/weather-conditions-cams/weather-snow-report) and [Big White](https://www.bigwhite.com/daily-snow-report) are converted from centimetres. Cameras require internet access.

Chamonix has one picker entry and separate outlines for Brévent–Flégère, Grands Montets, Balme–Vallorcine and Les Houches. These outlines are approximate. Do not assume a connection between areas. The Chamonix forecast represents the Planpraz side. Check official signs and reports for restrictions, especially on ungroomed expert terrain.

The Alpine expansion prioritizes [historically busy ski areas](https://snowbrains.com/the-9-busiest-ski-resorts-in-the-world-by-visitor-numbers/). Linked areas share an entry. Search for Les Arcs or La Plagne to find Paradiski, or Courchevel, Méribel or Val Thorens to find Les 3 Vallées. Swipe across the area buttons to see more villages. Each map uses one local forecast point, so weather can vary across valleys. Counts exclude unnamed connections, which are drawn and included in the geometry audit. Terrain and route files download only when you visit a map.

US denominators use the resort report at import. International counts describe the mapped inventory only. Map coverage does not imply a connected or navigable route. The [connectivity audit](docs/trails/counts.csv) flags gaps for review, particularly at Mammoth. Section divisions and terrain park footprints are estimates. Red runs use the local intermediate grade where applicable. Check the resort’s own grading and signage.

Geometry and derived data in each [resort folder](public/assets/) use [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) via [OpenSkiMap](https://openskimap.org/) and, in the US, [Steep Seeker](https://steepseeker.com/). OSM-derived databases are available under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Many US maps use [USGS 3DEP](https://www.usgs.gov/3d-elevation-program) and USDA NAIP imagery. US roads use Census TIGER/Line. New US maps and international terrain contain modified Copernicus DEM GLO-30 data and [ESA WorldCover 2021](https://esa-worldcover.org/en/data-access) © ESA WorldCover project 2021 / Contains modified Copernicus Sentinel data (2021), CC BY 4.0. The winter coloring is illustrative. [Mammoth's winter maps](https://www.mammothmountain.com/on-the-mountain/winter-trail-map) informed park locations.

## Resort picker and additional mountains

Choose a resort at top right. [Big Bear](https://brianwilt.github.io/Echo-Base/?resort=big-bear) opens at Snow Summit. Use **Snow Summit**, **Both** or **Bear Mountain** to move around the same offline map. The two mountains have separate conditions and no connecting lift or trail. Shuttle areas near the bases are approximate. Check the [resort shuttle schedule](https://www.bigbearmountainresort.com/transportation/shuttles) for service dates and stops. The picker combines lift counts and shows a shared snow reading only when both agree. Resorts are grouped by state, province or country. Filter by [Epic Pass](https://www.epicpass.com/regions.aspx), [Ikon Pass](https://www.ikonpass.com/en/destinations) or [Power Pass](https://www.thepowerpass.ski/). Logos identify the pass family. Access days, reservations and restrictions vary by pass and date. The area buttons below the map frame the whole resort or fly to individual zones. Select **All** to explore closed terrain. Open each resort online once to save its report and forecast on this device.

The picker compares daily lift service, snowfall and base depth. **Lifts today** counts distinct lifts reported open during each resort’s local calendar day. A lift stays in the count after closing or going on hold. The map and lift list still use the latest status. A lift that opens and closes between observations can be missed. Tap the snowfall heading to switch between an [Open-Meteo](https://open-meteo.com/) mid-mountain estimate over the last 120 completed hours and resort-reported 24-hour or seven-day totals. Snow and base depths use inches. A dash means the source did not supply that figure. The build includes a copy of the summary for offline use. Opening the picker online checks for a newer copy of `api/resorts.json`.

| Map | Official report | Route data |
| --- | --- | --- |
| [Jackson Hole](https://brianwilt.github.io/Echo-Base/?resort=jackson-hole) | [Mountain report](https://www.jacksonhole.com/mountain-report) | [Routes](public/assets/jackson-hole/routes.json) |
| [Big Sky](https://brianwilt.github.io/Echo-Base/?resort=big-sky) | [Current conditions](https://www.bigskyresort.com/current-conditions) | [Routes](public/assets/big-sky/routes.json) |
| [Whistler Blackcomb](https://brianwilt.github.io/Echo-Base/?resort=whistler-blackcomb) | [Lift and terrain status](https://www.whistlerblackcomb.com/the-mountain/mountain-conditions/terrain-and-lift-status.aspx) | [Routes](public/assets/whistler-blackcomb/routes.json) |
| [Beaver Creek](https://brianwilt.github.io/Echo-Base/?resort=beaver-creek) | [Lift and terrain status](https://www.beavercreek.com/the-mountain/mountain-conditions/terrain-and-lift-status.aspx) | [Routes](public/assets/beaver-creek/routes.json) |
| [Snowmass](https://brianwilt.github.io/Echo-Base/?resort=snowmass) | [Conditions](https://www.aspensnowmass.com/four-mountains/snowmass/snow-and-grooming-report) | [Routes](public/assets/snowmass/routes.json) |
| [Snowbasin](https://brianwilt.github.io/Echo-Base/?resort=snowbasin) | [Conditions](https://www.snowbasin.com/the-mountain/mountain-report/) | [Routes](public/assets/snowbasin/routes.json) |
| [Northstar California](https://brianwilt.github.io/Echo-Base/?resort=northstar) | [Conditions](https://www.northstarcalifornia.com/the-mountain/mountain-conditions/terrain-and-lift-status.aspx) | [Routes](public/assets/northstar/routes.json) |
| [Purgatory](https://brianwilt.github.io/Echo-Base/?resort=purgatory) | [Conditions](https://www.purgatory.ski/mountain/weather-conditions-webcams/) | [Routes](public/assets/purgatory/routes.json) |
| [Palisades Tahoe](https://brianwilt.github.io/Echo-Base/?resort=palisades) | [Conditions](https://www.palisadestahoe.com/mountain-information/mountain-report) | [Routes](public/assets/palisades/routes.json) |
| [Telluride](https://brianwilt.github.io/Echo-Base/?resort=telluride) | [Conditions](https://tellurideskiresort.com/snow-report/) | [Routes](public/assets/telluride/routes.json) |
| [Brian Head](https://brianwilt.github.io/Echo-Base/?resort=brian-head) | [Conditions](https://www.brianhead.com/weather-conditions-webcams/) | [Routes](public/assets/brian-head/routes.json) |
| [Alta](https://brianwilt.github.io/Echo-Base/?resort=alta) | [Conditions](https://www.alta.com/lift-terrain-status) | [Routes](public/assets/alta/routes.json) |
| [Snowbird](https://brianwilt.github.io/Echo-Base/?resort=snowbird) | [Conditions](https://www.snowbird.com/the-mountain/mountain-report/lift-trail-report/) | [Routes](public/assets/snowbird/routes.json) |
| [Breckenridge](https://brianwilt.github.io/Echo-Base/?resort=breckenridge) | [Lift and terrain status](https://www.breckenridge.com/the-mountain/mountain-conditions/terrain-and-lift-status.aspx) | [Routes](public/assets/breckenridge/routes.json) |
| [Keystone](https://brianwilt.github.io/Echo-Base/?resort=keystone) | [Lift and terrain status](https://www.keystoneresort.com/the-mountain/mountain-conditions/terrain-and-lift-status.aspx) | [Routes](public/assets/keystone/routes.json) |
| [Heavenly](https://brianwilt.github.io/Echo-Base/?resort=heavenly) | [Lift and terrain status](https://www.skiheavenly.com/the-mountain/mountain-conditions/terrain-and-lift-status.aspx) | [Routes](public/assets/heavenly/routes.json) |
| [Brighton](https://brianwilt.github.io/Echo-Base/?resort=brighton) | [Mountain report](https://www.brightonresort.com/conditions) | [Routes](public/assets/brighton/routes.json) |
| [Solitude](https://brianwilt.github.io/Echo-Base/?resort=solitude) | [Mountain report](https://www.solitudemountain.com/mountain-and-village/conditions-and-maps) | [Routes](public/assets/solitude/routes.json) |
| [Copper Mountain](https://brianwilt.github.io/Echo-Base/?resort=copper-mountain) | [Mountain report](https://www.coppercolorado.com/the-mountain/trail-lift-info/winter-trail-report/) | [Routes](public/assets/copper-mountain/routes.json) |
| [Arapahoe Basin](https://brianwilt.github.io/Echo-Base/?resort=arapahoe-basin) | [Mountain report](https://www.arapahoebasin.com/snow-report/) | [Routes](public/assets/arapahoe-basin/routes.json) |
| [Aspen Mountain (Ajax)](https://brianwilt.github.io/Echo-Base/?resort=ajax) | [Mountain report](https://www.aspensnowmass.com/four-mountains/aspen-mountain/snow-and-grooming-report) | [Routes](public/assets/snowmass/routes.json) |
| [Buttermilk](https://brianwilt.github.io/Echo-Base/?resort=buttermilk) | [Mountain report](https://www.aspensnowmass.com/four-mountains/buttermilk/snow-and-grooming-report) | [Routes](public/assets/snowmass/routes.json) |
| [Aspen Highlands](https://brianwilt.github.io/Echo-Base/?resort=aspen-highlands) | [Mountain report](https://www.aspensnowmass.com/four-mountains/aspen-highlands/snow-and-grooming-report) | [Routes](public/assets/snowmass/routes.json) |
| [Yellowstone Club](https://brianwilt.github.io/Echo-Base/?resort=yellowstone-club) | [Private club](https://yellowstoneclub.com/) | [Routes](public/assets/yellowstone-club/routes.json) |

The build fetches public resort snow totals where available and a ten-day [Open-Meteo](https://open-meteo.com/) outlook at a representative mid-mountain point. Local ski hours, wind chill and snow calculations use the same conventions as the other resorts. The app counts individual trail sections and parks, so totals can differ from resort headlines. Jackson Hole area groups use the closest mapped lift top to the start of a trail. This grouping indicates proximity only. Palisades Tahoe includes Alpine and lists the two directions of the Base to Base Gondola separately. Alta uses the five lifts in its operations report. Shared runs count once and appear under each serving lift. The initial Dec 18 report uses Alta’s [daily lift announcement](https://www.alta.com/stories/our-89th-winter) for service before the first observation. Snowbird’s winter report excludes the hiking and biking sectors. Lifts marked expected do not count as open.

The camera tab uses snapshots for Jackson Hole, Snowbasin, Snowbird, Alta, Brian Head and Snowmass. Telluride combines IP Cam Live snapshots and a player. Palisades Tahoe uses Ozolio, Big Sky uses CamStreamer and several others use Brownrice. Brighton and Solitude use YouTube streams. Copper Mountain, Arapahoe Basin, Buttermilk and Aspen Highlands use camera snapshots.

The route files use metres east and north of each listed origin and include the metres per degree. Route geometry and derived data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) via [OpenSkiMap](https://openskimap.org/) and, for the US, [Steep Seeker](https://www.steepseeker.com/), under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Earlier US maps use USGS 3DEP elevation and USDA NAIP imagery. Whistler uses a resampled [Copernicus DEM GLO-30](https://dataspace.copernicus.eu/explore-data/data-collections/copernicus-contributing-missions/collections-description/COP-DEM) grid and simulated winter ground cover derived from [ESA WorldCover 2021](https://esa-worldcover.org/) © ESA WorldCover project 2021 / Contains modified Copernicus Sentinel data (2021) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Copernicus DEM contains modified Copernicus data, original source © DLR e.V. 2010–2014 and © Airbus Defence and Space GmbH.

Trail sections, pitches, park footprints and area markers are estimates. The magenta outline encloses mapped geometry. Use official maps, posted closures and signs on the mountain. Unmatched report entries remain available from List, and lifts without a reported status are marked unknown. Selected trail descriptions summarize the linked PeakRankings reviews.

## Nearby mountains and roads

Choose **Layers → Find a place** and select a pair such as **Park City + Deer Valley** or **Big Sky + Yellowstone Club · Private** to frame both mountains. The selected resort keeps its normal filters, trail interaction and sprites. Magenta outlines mark both ski areas. Orange lines and dots identify lifts at the selected resort. Neighbors have a gray tint, gray lifts and a few landmarks. Roads use gray lines with a dark edge. Tap a neighboring resort’s name or an I-70 destination sign to fly to its full map. The destination downloads on selection and works offline once saved. On phones, switching resorts replaces the current history entry to avoid accidental swipe-backs. Reduce Motion skips the flight. A shared view does not indicate connecting trails, public access or a shared pass. Vail and Beaver Creek use directional signs on I-70 instead of a combined view.

Toggle **Nearby resorts** and **Main roads** separately in Layers. Roads provide orientation only. For Park City’s Main Street, search for Old Town. [Offline map context](public/assets/orientation.json) includes simplified roads from [US Census Bureau TIGER/Line 2025](https://www2.census.gov/geo/tiger/TIGER2025/ROADS/) and the [Canadian National Road Network](https://ftp.maps.canada.ca/pub/nrcan_rncan/vector/geobase_nrn_rrn/bc/). Contains information licensed under the [Open Government Licence – Canada](https://open.canada.ca/en/open-government-licence-canada). Snowbowl’s upper access road uses [OpenStreetMap](https://www.openstreetmap.org/copyright) geometry (© OpenStreetMap contributors, ODbL 1.0), checked against [Snowbowl’s base area map](https://www.snowbowl.ski/the-mountain/parking-information/) and USDA NAIP imagery. It shows the approach past Hart Prairie to Agassiz without the parking loops. Neighboring ski areas use the route data credited above.

Yellowstone Club is private. Its map shows terrain, a trail list and weather. The club has no public lift or grooming report in Echo Base. No open counts, public cameras or simulated operating status are inferred. Some areas on [Brighton](https://www.brightonresort.com/trail-maps) and [Aspen Highlands](https://www.aspensnowmass.com/four-mountains/aspen-highlands/trail-maps) are shown as approximate points based on their published maps.

## Finding a place

Tap a purple hotel label to check its ski access and compare nearby lift bases. Select a lift to frame the hotel and lift together. Distances measure a straight line from the published property location to a mapped loading point. Access depends on snow and operations.

Open **Layers → Find a place** to center the map on a hotel, village, lodge or peak. In Vail, try Lionshead or Vail Village. Turn off **Hotels** to hide the purple pins. Selecting a hotel turns them back on. The coordinates are bundled with the offline map and indicate the property, which may be some distance from its entrance or ski access.

Hotel details are available offline. Lift distances use the property pin and the mapped base in feet and metres. Separate walking estimates use [OpenStreetMap pedestrian routing](https://routing.openstreetmap.de/) or a property’s description. Winter entrances, stairs, snow cover and operating schedules can change access. The Aspen Highlands pin uses [City of Aspen address points](https://maps.cityofaspen.com/server/rest/services/Aspen/AspenEditEnabled/FeatureServer/0) for 75 Prospector Road.

Numbered award categories come from the [World of Hyatt directory](https://www.hyatt.com/explore-hotels) in December 2026. Marriott Bonvoy and Hyatt’s Mr & Mrs Smith partners have variable pricing. The Ritz-Carlton Club at Aspen Highlands has separate club inventory. Follow the property link to confirm current rates and availability.

| Resort | Property sources |
| --- | --- |
| Aspen | [W Aspen](https://www.marriott.com/en-us/hotels/asewh-w-aspen/overview/) |
| Aspen | [The St. Regis Aspen Resort](https://www.marriott.com/en-us/hotels/asexr-the-st-regis-aspen-resort/overview/) |
| Stowe | [The Lodge at Spruce Peak](https://www.hyatt.com/destination-by-hyatt/en-US/btvdh-the-lodge-at-spruce-peak) |
| Verbier | [W Verbier](https://www.marriott.com/en-us/hotels/gvawh-w-verbier/overview/) |
| Rusutsu | [The Westin Rusutsu Resort](https://www.marriott.com/en-us/hotels/ctswi-the-westin-rusutsu-resort/overview/) |
| Val d’Isère | [Experimental Chalet Val d’Isère](https://www.hyatt.com/mr-and-mrs-smith/m1557-experimental-chalet-val-disere) |
| Aspen Highlands | [The Ritz-Carlton Club, Aspen Highlands](https://www.ritzcarltonclub.com/accommodations/ritz-carlton-club-destinations/aspen-highlands-colorado/) |
| Beaver Creek | [Park Hyatt Beaver Creek](https://www.hyatt.com/park-hyatt/en-US/beave-park-hyatt-beaver-creek-resort-and-spa), [The Ritz-Carlton, Bachelor Gulch](https://www.ritzcarlton.com/en/hotels/whrrz-the-ritz-carlton-bachelor-gulch/overview/), [Westin Riverfront Resort & Spa](https://www.marriott.com/en-us/hotels/egeav-the-westin-riverfront-resort-and-spa-avon-vail-valley/overview/), [Beaver Creek Lodge, Autograph Collection](https://www.marriott.com/en-us/hotels/egeak-beaver-creek-lodge-autograph-collection/overview/), [The Residences at Mountain Lodge](https://www.hyatt.com/hyatt-vacation-club/en-US/beash-the-residences-at-mountain-lodge), [The Westin Riverfront Mountain Villas](https://www.marriott.com/en-us/hotels/egewr-the-westin-riverfront-mountain-villas-beaver-creek-mountain/overview/) |
| Breckenridge | [Marriott’s Mountain Valley Lodge](https://www.marriott.com/en-us/hotels/qkbvi-marriotts-mountain-valley-lodge-at-breckenridge/overview/), [Residence Inn Breckenridge](https://www.marriott.com/en-us/hotels/qkbri-residence-inn-breckenridge/overview/) |
| Les 3 Vallées | [Portetta](https://www.hyatt.com/mr-and-mrs-smith/m0213-portetta), [Ultima Hotel Courchevel](https://www.hyatt.com/mr-and-mrs-smith/m1880-ultima-hotel-courchevel), [Le Fitz Roy](https://www.hyatt.com/mr-and-mrs-smith/m0422-le-fitz-roy), [Le Val Thorens](https://www.hyatt.com/mr-and-mrs-smith/m0540-le-val-thorens), [M Lodge & Spa](https://www.hyatt.com/mr-and-mrs-smith/m0622-m-lodge) |
| Deer Valley | [Grand Hyatt Deer Valley](https://www.hyatt.com/grand-hyatt/en-US/slcgp-grand-hyatt-deer-valley), [St. Regis Deer Valley](https://www.marriott.com/en-us/hotels/slcxr-the-st-regis-deer-valley/overview/) |
| Heavenly | [Marriott’s Timber Lodge](https://www.marriott.com/en-us/hotels/rnotl-marriotts-timber-lodge/overview/), [Marriott Grand Residence Club, Lake Tahoe](https://www.marriott.com/en-us/hotels/rnogr-marriott-grand-residence-club-lake-tahoe/overview/) |
| Jackson Hole | [Caldera House](https://www.hyatt.com/mr-and-mrs-smith/m0402-caldera-house) |
| Keystone | [Hyatt Place Keystone / Dillon](https://www.hyatt.com/hyatt-place/en-US/denzk-hyatt-place-keystone-dillon) |
| Mammoth Mountain | [The Westin Monache Resort, Mammoth](https://www.marriott.com/en-us/hotels/mmhwi-the-westin-monache-resort-mammoth/overview/) |
| Niseko United | [Park Hyatt Niseko Hanazono](https://www.hyatt.com/park-hyatt/en-US/ctsph-park-hyatt-niseko-hanazono), [Moxy Niseko Village](https://www.marriott.com/en-us/hotels/ctsox-moxy-niseko-village/overview/), [Higashiyama Niseko Village, a Ritz-Carlton Reserve](https://www.ritzcarlton.com/en/hotels/ctsrz-higashiyama-niseko-village-a-ritz-carlton-reserve/overview/) |
| Northstar California | [The Ritz-Carlton, Lake Tahoe](https://www.ritzcarlton.com/en/hotels/rnorz-the-ritz-carlton-lake-tahoe/overview/), [One Village Place Residences](https://www.hyatt.com/hyatt-vacation-club/en-US/tvlsv-one-village-place-residences), [Hyatt Vacation Club at Northstar Lodge](https://www.hyatt.com/hyatt-vacation-club/en-US/tvlsn-hyatt-vacation-club-at-northstar-lodge) |
| Palisades Tahoe | [Everline Resort & Spa](https://www.hyatt.com/destination-by-hyatt/en-US/rnodh-everline-resort-and-spa-lake-tahoe) |
| Park City | [Hyatt Place Park City](https://www.hyatt.com/hyatt-place/en-US/slczp-hyatt-place-park-city), [Marriott’s MountainSide](https://www.marriott.com/en-us/hotels/slcms-marriotts-mountainside/overview/), [Marriott’s Summit Watch](https://www.marriott.com/en-us/hotels/slcvi-marriotts-summit-watch/overview/), [Hyatt Centric Park City](https://www.hyatt.com/hyatt-centric/en-US/slcpc-hyatt-centric-park-city) |
| Ski Arlberg | [Rote Wand Gourmet Hotel](https://www.marriott.com/en-us/hotels/innrw-rote-wand-gourmet-hotel-a-member-of-design-hotels/overview/) |
| Snowmass | [Viewline Resort Snowmass](https://www.marriott.com/en-us/hotels/aseak-viewline-resort-snowmass-autograph-collection/overview/) |
| Steamboat | [Sheraton Steamboat Resort Villas](https://www.marriott.com/en-us/hotels/hdnss-sheraton-steamboat-resort-villas/overview/) |
| Telluride | [Dunton Town House](https://www.hyatt.com/mr-and-mrs-smith/m0325-dunton-town-house) |
| Blue Mountain | [The Westin Trillium House](https://www.marriott.com/en-us/hotels/yyzth-the-westin-trillium-house-blue-mountain/overview/) · [Resort location](https://www.bluemountain.ca/plan-your-trip/lodging/westin) |
| Mont Tremblant | [Le Westin Tremblant](https://www.marriott.com/en-us/hotels/ymywi-le-westin-tremblant/overview/), [Residence Inn Mont Tremblant Manoir Labelle](https://www.marriott.com/en-us/hotels/ymymt-residence-inn-mont-tremblant-manoir-labelle/overview/) |
| Vail | [Grand Hyatt Vail](https://www.hyatt.com/grand-hyatt/en-US/egegh-grand-hyatt-vail-resort-and-spa), [Austria Haus](https://www.hyatt.com/destination-by-hyatt/en-US/denda-austria-haus) |
| Val Gardena | [Gardena Grödnerhof Hotel & Spa](https://www.hyatt.com/mr-and-mrs-smith/m2086-gardena-grodnerhof-hotel-and-spa) |
| Whistler Blackcomb | [Westin Resort & Spa, Whistler](https://www.marriott.com/en-us/hotels/ysewi-the-westin-resort-and-spa-whistler/overview/) |

## Breckenridge, Keystone and Heavenly

Under Epic, choose Breckenridge or Keystone in Colorado, or Heavenly in California for both sides of the state line. Heavenly uses Pacific time. Breckenridge reports access gates separately from ski trails. The mountain update shows gate counts and names the closed gates during partial openings. Cameras require an internet connection.

## Brian Head

Find Brian Head under Utah or filter by Power Pass. The map starts at Giant Steps. Choose Resort for both mountains, Navajo for the beginner area or Wildflower for the blues on the back of Navajo. The [winter map](https://www.brianhead.com/trail-map/) supplies peak elevations and the reference for estimated trail sections and park positions. Seven entries use estimated area markers. The trail list follows the spelling in the operations report, including Dark Hallow (Dark Hollow on the winter map).

The resort lists Overtime/Giant Steps Terrain Park among Blackfoot’s blue trails. It appears once as a park. Navajo Progressive Park has no separate operating status in the report. Its visibility follows Navajo Connector and its details flag the status as unconfirmed. Check [park updates](https://www.brianhead.com/terrain-parks/) and on-mountain signs. The four [webcam snapshots](https://www.brianhead.com/weather-conditions-webcams/webcams/) need internet access. [PeakRankings](https://www.peakrankings.com/content/brian-head) is the source for selected terrain and crowd notes.

## Vail and Deer Valley

Use the top-right resort picker or open `?resort=vail` or `?resort=deer-valley`. Park City remains the default until a resort is chosen. Open each mountain online once to save its conditions and weather. The preset buttons change the viewing angle and scale, keeping the selected trail filter. The Resort button fits the entire mapped area. Select All at the top to include closed terrain.

Vail opens on the Front Side with shortcuts to the Back Bowls and Blue Sky Basin. [Vail terrain](https://www.vail.com/the-mountain/mountain-conditions/terrain-and-lift-status.aspx), [summit weather](https://www.vail.com/the-mountain/mountain-conditions/snow-and-weather-report.aspx) and [cameras](https://www.vail.com/the-mountain/mountain-conditions/mountain-cams.aspx) use the resort’s public reports and Brownrice players. Deer Valley opens on Snow Park with shortcuts to Empire and East Village. The [Deer Valley Mountain Report](https://www.deervalley.com/explore-the-mountain/mountain-report) supplies conditions, road restrictions, mid-mountain snow totals, forecast and lift hours. Its [cameras](https://www.deervalley.com/explore-the-mountain/webcams) use CamStreamer. NWS supplies forecast wind, temperatures and weather alerts for both resorts. The build keeps each resort’s previous snapshot on a feed failure. Only the normalized public data reaches the app.

The static build fills missing hourly temperatures and extends each resort forecast through the tenth local day using [Open-Meteo](https://open-meteo.com/) data under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The outlook uses the same forecast coordinates as the NWS links, including both Park City locations and Vail Summit. Echo Base summarizes hourly weather codes, calculates wind chill, and adds snowfall from the previous 4 PM to 9 AM and from 9 AM to 4 PM. The extended outlook is a model estimate. Each device saves it with the existing offline forecast.

[Deer Valley routes](public/assets/deer-valley/routes.json) and [Vail routes](public/assets/vail/routes.json), pitch data and derived forest positions © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) via [Steep Seeker](https://www.steepseeker.com/) and [OpenSkiMap](https://openskimap.org/), with local estimates under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Ground coordinates use metres east and north of each route file’s longitude and latitude origin. The conversion uses 85,800 and 111,050 m/degree for Vail, 84,600 and 111,050 for Deer Valley. Each 401 × 401 grid uses USGS 3DEP terrain, with USDA NAIP aerial imagery. Split sections without their own pitch readings use the terrain grid. The estimated list flags section breaks, point locations and park footprints. Entries without reliable geometry remain in the list and link to the official map. Follow signs and posted closures. The yellow envelope is illustrative.

## Park City Mountain

Echo Base opens on the Mountain side of Park City by default. Use the top-right resort picker or open `?resort=park-city` or `?resort=snowbowl`. The last explicit choice is saved on this device. Open each mountain online once for its own saved conditions. The service worker installs all eight maps. The three map shortcuts fit Mountain Village, both sides, or Canyons Village. Use All areas in the list to filter by the resort’s reporting areas.

The [Park City lift and terrain report](https://www.parkcitymountain.com/the-mountain/mountain-conditions/terrain-and-lift-status.aspx) provides openings, grooming, lifts, and occasional wait estimates. A lift hold does not automatically close every run in its reporting area. Some have alternate access. The app uses individual run status and calls out the Quicksilver connection separately. Lift waits are snapshot estimates and are hidden offline and when stale. Weather uses the two mid-mountain feeds on the [resort weather page](https://www.parkcitymountain.com/the-mountain/mountain-conditions/snow-and-weather-report.aspx), supplemented by NWS hourly grids and active NWS weather alerts at the resort. All ski hours are local to Utah. Live [camera players](https://www.parkcitymountain.com/the-mountain/mountain-conditions/mountain-cams.aspx) are hosted by Brownrice.

The [Park City routes](public/assets/park-city/routes.json), derived forest positions and pitch data are credited to [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) via [Steep Seeker](https://www.steepseeker.com/interactive-map/UT/Park%20City), with local estimates under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Park City uses 84,600 and 111,050 metres per degree around 111.549° W, 40.654° N. The 401 × 401 height field uses USGS 3DEP, with USDA NAIP textures covering 0.16° and 0.42° squares. The magenta outline is a buffered envelope of the mapped paths. Park footprints and split points are estimates. Point-only locations are flagged. Follow the [official trail map](https://www.parkcitymountain.com/the-mountain/about-the-mountain/trail-map.aspx) and posted signs. Blue run comparisons use quartiles of estimated maximum pitch over 150 feet, which do not account for width, obstacles or snow conditions.

## Snowbowl and shared 3D controls

The app opens directly in 3D and requires WebGL 2 for the map. List, Conditions and Cameras can still open if terrain loading fails. After the first successful online installation, the map and saved reports work offline. Live video requires a connection.

The painted 2D map is archived in the source tree. The published build excludes its images and has no view switch. To work on it locally, serve `public/` and remove `is-terrain-3d` from the board in your local copy of `index.html`. Both renderers use the same feature and status data.

The terrain uses USGS 3DEP elevations and USDA NAIP aerial imagery from The National Map. The snow cover is simulated for illustration and does not represent current conditions. Run `python3 scripts/terrain_mesh.py` with NumPy, SciPy and Pillow to rebuild the committed height field and aerial textures. Run `python3 scripts/forest.py` afterward to rebuild the illustrative [forest positions](public/assets/forest.bin) from the cached NAIP texture, elevation grid and ODbL route data below. This file uses signed little-endian 16-bit east/north pairs in metres and is shared under the same ODbL license. Individual trees, lodge shapes, heights and lighting are artistic estimates. The site uses WebGL 2 and makes no runtime requests to a map service.

[3D route data](public/assets/routes.json) © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) via [Steep Seeker](https://steepseeker.com/), with local estimates, available under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Coordinates are metres east and north of the file's longitude/latitude origin, using 90,880 m and 110,946 m per degree respectively. The estimated list identifies added or approximated locations. All routes are illustrative. Follow posted signs on the mountain.

In 3D, drag to pan, pinch to zoom, slide two fingers vertically to tilt, and twist to rotate. Shift-drag or right-drag orbits on desktop. The magenta outline uses [OpenStreetMap winter sports area 956148607](https://www.openstreetmap.org/way/956148607). The outline is adjusted around the mapped upper bowls, Rustler, Tinhorn and Bambi. It is an illustration of the trail area. Check posted resort boundaries and closures. Park footprints are approximate and use the same status logic as the 2D map.
