"""Offline checks for public report adapters and matching static maps."""
from datetime import date, timedelta
import json
from pathlib import Path
import re
from unittest import TestCase
from unittest.mock import patch

import mountains

ROOT = Path(__file__).resolve().parents[1]


class MountainTests(TestCase):
    def test_map_and_saved_forecasts(self):
        worker = (ROOT / 'public/sw.js').read_text()
        picker = (ROOT / 'public/index.html').read_text()
        for resort in mountains.POINTS:
            with self.subTest(resort=resort):
                folder = ROOT / 'public/assets' / resort
                saved = ROOT / 'scripts' / (resort + '-saved')
                self.assertNotIn(f'assets/{resort}/', worker)
                self.assertIn(f'value="{resort}"', picker)
                self.assertEqual((folder / 'peaks.bin').stat().st_size, 2 * 401 * 402)
                for name in ('peaks.webp', 'local.webp', 'forest.bin', 'notes.json'):
                    self.assertGreater((folder / name).stat().st_size, 0)
                report = json.loads((saved / 'report.json').read_text())
                forecast = json.loads((saved / 'forecast.json').read_text())
                dates = [date.fromisoformat(row['date']) for row in forecast['days']]
                self.assertEqual(dates, [dates[0] + timedelta(days=i) for i in range(10)])
                for day in forecast['days']:
                    self.assertEqual(len(day['skiHours']), 8)
                catalog, features, routes = (json.loads((folder / (name + '.json')).read_text())
                                             for name in ('catalog', 'features', 'routes'))
                for kind in ('trails', 'lifts'):
                    names = {row['name'] for row in catalog[kind]}
                    self.assertEqual(len(catalog[kind]), len({re.sub('[^a-z0-9\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]', '', n.lower()) for n in names}))
                    self.assertTrue({row['name'] for row in report[kind]} <= names)
                    self.assertTrue(set(routes[kind]) <= names)
                    for paths in routes[kind].values():
                        self.assertTrue(paths and all(paths))
                for kind in ('trails', 'lifts', 'parks'):
                    self.assertEqual(set(routes[kind]), {row['name'] for row in features[kind]})
                self.assertTrue(all(row['status'] == 'open' for row in report['trails'] if row['groomed']))
                for grade, paths in routes.get('unnamed', {}).items():
                    self.assertIn(grade, ('green', 'blue', 'red', 'black', 'expert'))
                    self.assertTrue(all(len(path) >= 2 for path in paths))
                # The report includes parks in its trail count, the map stores polygons separately.
                mapped = set(routes['trails']) | set(routes['parks'])
                reported = {row['name'] for row in report['trails']}
                self.assertGreater(len(mapped & reported), len(reported) * .85)

    @patch('mountains.parkcity.weather_alerts', return_value=[])
    def test_private_map_has_no_operating_counts(self, _):
        from build import resort_stats
        from datetime import datetime
        report = mountains.report('yellowstone-club')
        self.assertTrue(report['mapOnly'])
        for item in report['trails'] + report['lifts']:
            self.assertEqual(item['status'], 'unknown')
            self.assertFalse(item['groomed'])
        stats = resort_stats(report, {}, datetime.fromisoformat(report['fetchedAt']))
        self.assertIsNone(stats['open'])
        self.assertIsNone(mountains.snowfall('yellowstone-club'))

    @patch('mountains.parkcity.weather_alerts', return_value=[])
    def test_brighton_park_and_run_are_separate(self, _):
        run = dict(name='Lower Majestic', status='Open', difficultyIcon='intermediate', groomed=True)
        park = dict(name='Lower Majestic', status='Closed')
        lift = dict(name='Majestic', type='Chair', status='Open')
        area = dict(name='Majestic', trails=dict(trail=[run]), lifts=dict(lift=[lift]),
                    freestyleTerrain=dict(parks=dict(park=[park])))
        feed = dict(facilities=dict(areas=dict(area=[area])), comments=dict(comment=[]), updated='2026-12-30')
        with patch('mountains.parkcity.page', return_value=json.dumps(feed)):
            report = mountains.report('brighton')
        self.assertEqual([t['name'] for t in report['trails']], ['Lower Majestic', 'Lower Majestic Park'])
        self.assertTrue(report['trails'][0]['groomed'])
        self.assertEqual(report['parks'][0]['status'], 'closed')

    def test_palisades_two_sides_and_mid_station(self):
        def area(name, status):
            run = dict(Name='Sun Bowl', StatusEnglish=status, TrailIcon='BlueSquare', Grooming='First Shift')
            return dict(Name=name, Trails=[run], Lifts=[])

        alpine = area('Summit Peak', 'closed')
        alpine['Lifts'].append(dict(Name='Treeline Cirque', StatusEnglish='Open to Mid Station Only',
                                    LiftType='High-Speed Quad'))
        data = mountains.palisades(dict(MountainAreas=[area('Headwall', 'open'), alpine], SnowReport={}))
        self.assertEqual([(t['name'], t['groomed']) for t in data['trails']],
                         [('Sun Bowl (Palisades)', True), ('Sun Bowl (Alpine)', False)])
        self.assertTrue(data['lifts'][0]['midOnly'])
        self.assertEqual(data['lifts'][0]['status'], 'open')

    def test_snowbird_winter_report(self):
        trails = """| Rothman Way | Lower Peruvian Gulch Trails | open | more_difficult | not_groomed |
| Rothman Way | Peruvian Gulch | open | more_difficult | groomed |"""
        lifts = "| Mineral Basin | Mineral Basin | expected | quad | N/A | 9 am - 3:30 pm | N/A |"
        result = mountains.snowbird(trails, lifts, '')
        self.assertEqual(len(result['trails']), 1)
        self.assertTrue(result['trails'][0]['groomed'])
        self.assertEqual(result['lifts'][0]['status'], 'expected')
        self.assertEqual(result['lifts'][0]['closes'], '15:30')
        snow = mountains.measured_snow('snowbird', '24 Hour Total: 0\nBase Depth: 55')
        self.assertEqual(snow['values'], {'last24': '0″', 'base': '55″'})

    def test_telluride_distinct_sections(self):
        html = """<tr><td><span class="tsr-report-app-icon-open"></span></td>
<td>Chondola</td><td>Meadows</td><td>9:00am - 4:00pm</td></tr>
<div class="tsr-report-app-trail-list-lift"><h4>Village Express</h4>
<p class="tsr-report-app-trail-list-trail" data-level="advanced_intermediate"
 data-closed="0" data-hold="0" data-groomed="1">Run &#8211; Upper</p>
<p class="tsr-report-app-trail-list-trail" data-level="intermediate"
 data-closed="1" data-hold="0" data-groomed="1">Run &#8211; Lower</p></div>"""
        data = mountains.telluride(html)
        self.assertEqual(data['lifts'][0]['liftType'], 'gondola')
        self.assertTrue(data['trails'][0]['doubleBlue'])
        self.assertEqual([(t['name'], t['groomed']) for t in data['trails']],
                         [('Run – Upper', True), ('Run – Lower', False)])

    def test_jackson_grooming_and_missing_status(self):
        rows = {str(i): dict(name=str(i), trailLevel='DOUBLE_BLUE_SQUARE', openingStatus=s,
                             groomingStatus='Groomed PM') for i, s in enumerate(['OPEN', 'CLOSED', None])}
        data = mountains.jackson(dict(trails=rows, lifts={}, snow={}, respTimestamp='now'))
        self.assertEqual([t['groomed'] for t in data['trails']], [True, False, False])
        self.assertEqual(data['trails'][-1]['status'], 'unknown')
        self.assertTrue(data['trails'][0]['doubleBlue'])

    def test_whistler_distinct_trails(self):
        row = dict(name='Expressway', area='7th Heaven', status='closed')
        other = dict(row, area='Big Red', status='open')
        with patch.object(mountains.parkcity, 'page', return_value=''), \
             patch.object(mountains.parkcity, 'terrain', return_value=dict(trails=[row, other])):
            data = mountains.report('whistler-blackcomb')
        self.assertEqual({r['name']: r['status'] for r in data['trails']},
                         {'Expressway (Blackcomb)': 'closed', 'Expressway (Whistler)': 'open'})

    def test_breckenridge_access_gates_are_not_runs(self):
        gate = dict(name='Lake Gate', status='closed', grade='unknown')
        trail = dict(gate, name='Gate Trail', grade='black')
        fixture = dict(trails=[gate, dict(gate, name='Bowl Gate', status='open'), trail],
                       mountainUpdate=['Wind advisory'])
        with patch.object(mountains.parkcity, 'page', return_value=''), \
             patch.object(mountains.parkcity, 'terrain', return_value=fixture):
            report = mountains.report('breckenridge')
        self.assertEqual(report['trails'], [trail])
        self.assertEqual(report['mountainUpdate'], [
            'Wind advisory', 'Access gates open · 1/2', 'Closed gates · Lake Gate'])

    def test_epic_forecast_zones(self):
        self.assertEqual(str(mountains.zone('heavenly')), 'America/Los_Angeles')
        for resort in ('breckenridge', 'keystone'):
            self.assertEqual(str(mountains.zone(resort)), 'America/Denver')

    def test_big_sky_high_exposure_and_tram(self):
        area = dict(name='Peak', freestyleTerrain={'parks': None},
                    lifts={'lift': [dict(name='Lone Peak Tram', status='On Hold', type='Gondola')]},
                    trails={'trail': [dict(name='Big Couloir', difficulty='high exposure',
                                           groomed=False, status='Open')]})
        data = mountains.big_sky(dict(facilities={'areas': {'area': [area]}}, comments={'comment': []},
                                      updated='now'))
        self.assertTrue(data['trails'][0]['tripleBlack'])
        self.assertEqual(data['lifts'][0]['liftType'], 'tram')
        self.assertEqual(data['lifts'][0]['status'], 'on-hold')

    def test_passes_and_regions(self):
        html = (ROOT / "public/index.html").read_text().split('id="resort-choice">')[1].split('</dialog>')[0]
        resorts = {}
        for state, group in re.findall(r"<h3>([^<]+)</h3>(.*?)</section>", html, re.S):
            for name, badge in re.findall(r'<button value="([^"]+)" data-pass="([^"]+)">', group):
                self.assertNotIn(name, resorts)
                self.assertTrue((ROOT / "public/assets" / (badge + ".svg")).is_file())
                resorts[name] = state, badge
        self.assertEqual(set(resorts), set(mountains.POINTS) | {"park-city", "vail", "deer-valley", "snowbowl"})
        self.assertEqual(resorts["palisades"], ("California", "ikon"))
        self.assertEqual(resorts["telluride"], ("Colorado", "epic"))
        self.assertEqual(resorts["brian-head"], ("Utah", "power"))
        self.assertEqual(resorts["snowbird"], ("Utah", "ikon"))
        self.assertEqual(resorts["heavenly"], ("California", "epic"))
        self.assertEqual(resorts["breckenridge"], ("Colorado", "epic"))
        self.assertEqual(resorts["keystone"], ("Colorado", "epic"))
        self.assertEqual(resorts["northstar"], ("California", "epic"))
        self.assertEqual(resorts["snowmass"], ("Colorado", "ikon"))
        self.assertEqual(resorts["snowbasin"], ("Utah", "ikon"))
        self.assertEqual(resorts["purgatory"], ("Colorado", "power"))
        self.assertEqual({name: badge for name, (region, badge) in resorts.items() if region == "Canada"},
                         {"banff-sunshine": "ikon", "lake-louise": "ikon", "tremblant": "ikon",
                          "whistler-blackcomb": "epic", "sun-peaks": "ikon", "blue-mountain": "ikon",
                          "big-white": "mountain", "fernie": "epic", "revelstoke": "ikon",
                          "kimberley": "epic", "kicking-horse": "epic", "nakiska": "epic",
                          "stoneham": "epic", "mont-sainte-anne": "epic", "red-mountain": "ikon",
                          "panorama": "ikon", "silverstar": "ikon", "norquay": "ikon",
                          "le-massif": "ikon", "cypress": "ikon"})
        for name in ("crested-butte", "kirkwood", "okemo", "crans-montana", "solden"):
            self.assertEqual(resorts[name][1], "epic")
        for name in ("schweitzer", "sun-valley", "mt-bachelor", "taos", "june-mountain", "ischgl", "grandvalira"):
            self.assertEqual(resorts[name][1], "ikon")

    def test_bachelor_winter_inventory_only(self):
        trails = """| Snow | SUMMIT | open | extreme | groomed_am |
| Progression | WOODWARD MOUNTAIN PARKS | closed | N/A | groomed_pm |
| Ride | DOWNHILL BIKE PARK | open | easiest | N/A |
| Loop | NORDIC + SNOWSHOE | open | easiest | groomed |"""
        lifts = """| Summit | EASTSIDE | wind hold | quad | 100 | 9 am - 4 pm |
| Summer | DOWNHILL BIKE PARK | open | quad | 100 | 8 am - 5 pm |"""
        data = mountains.snowbird(trails, lifts, "", bachelor=True)
        self.assertEqual([(t["name"], t["grade"], t["groomed"]) for t in data["trails"]],
                         [("Snow", "expert", True), ("Progression", "park", False)])
        self.assertEqual([lift["status"] for lift in data["lifts"]], ["on-hold"])

    def test_taos_embedded_report(self):
        payload = {"areas": [dict(name="Front Side", slopes=[
            dict(name="A", open=True, difficulty="intermediate", conditions="grooming-morning"),
            dict(name="B", open=False, difficulty="extreme-terrain", conditions="grooming-morning")],
            lifts=[dict(name="Gondolita", status="open"), dict(name="Zipper 1", status="on hold")])]}
        data = mountains.taos("<script>" + json.dumps(json.dumps(payload)) + "</script>")
        self.assertEqual([(t["grade"], t["groomed"]) for t in data["trails"]], [("blue", True), ("expert", False)])
        self.assertEqual([(t["liftType"], t["status"]) for t in data["lifts"]],
                         [("gondola", "open"), ("conveyor", "on-hold")])

    def test_sun_peaks_groomed_with_fresh_and_closures(self):
        def row(kind, name, icon):
            return (f'<article class="node-type-{kind} cat-tod-mountain cat-2-more-difficult">'
                    f'<span class="field--name-title">{name}</span><span class="icon-trail_2-ski"></span>'
                    f'<span class="icon-{icon}"></span></article>')

        html = ''.join(row('lift', f'Lift {i} Chairlift', 'close') for i in range(13))
        with self.assertRaises(ValueError):
            mountains.sun_peaks(html)
        html += row('trail', '5 Mile Upper', 'tick groomed-with-fresh')
        html += ''.join(row('trail', f'Run {i}', 'close') for i in range(150))
        data = mountains.sun_peaks(html)
        self.assertEqual(data['lifts'][0]['name'], 'Lift 0')
        self.assertEqual(data['trails'][0], dict(name='5 Mile Upper', area='Tod Mountain', grade='blue',
                                                 status='open', groomed=True))
        self.assertEqual(data['trails'][1]['status'], 'closed')
        self.assertFalse(data['trails'][1]['groomed'])

    def test_big_white_separate_grooming_and_lift_reports(self):
        ops = ''.join(f'<div class="columns open_icon"><strong>Lift {i}</strong></div>' for i in range(14))
        panel = '<div class="panel"><strong>Bullet Express Quad</strong>'
        for i, name in enumerate(['Nordic Trails', 'Ice Skating Rink', 'TELUS Park'] + [str(i) for i in range(110)]):
            icon = 'closed' if i == 3 else 'groomed'
            panel += (f'<div class="row run-line"><img src="/grooming/green_run.png">'
                      f'<div class="columns run-name">{name}</div><img src="/grooming/{icon}_icon.png"></div>')
        with self.assertRaises(ValueError):
            mountains.big_white(panel, '')
        data = mountains.big_white(panel, ops)
        self.assertEqual(len(data['trails']), 111)
        self.assertEqual(data['trails'][0]['grade'], 'park')
        self.assertTrue(data['trails'][0]['groomed'])
        self.assertEqual(data['trails'][1]['status'], 'closed')
        self.assertFalse(data['trails'][1]['groomed'])

    def test_bc_snow_uses_metric_observations(self):
        sun = '<!-- 24 Hr 88 cm --><h4>24 Hr</h4> 0 cm <h4>Mid Mountain</h4> 100 cm'
        white = 'New Snow (24hrs) 8&nbsp;cm Alpine snow Base 114 cm'
        self.assertEqual(mountains.bc_snow('sun-peaks', sun)['values'], {'last24':'0″','base':'39.4″'})
        self.assertEqual(mountains.bc_snow('big-white', white)['values'], {'last24':'3.1″','base':'44.9″'})

    def test_snowmass_individual_runs_and_uphill_exclusion(self):
        run = dict(name="Test", isOpen=True, isGroomed=True, difficulty="intermediate")
        areas = [dict(name="Uphill Routes", trails=[run]),
                 dict(name="Elk Camp", isOpen=False, trails=[run, dict(run, name="Other", isOpen=False)])]
        lift = dict(liftName="Elk Camp Gondola", area="Elk Camp", status="On Hold")
        data = mountains.snowmass(dict(areas=areas), dict(liftStatuses=[lift]))
        self.assertEqual([(r["status"], r["groomed"]) for r in data["trails"]], [("open", True), ("closed", False)])
        self.assertEqual(data["lifts"][0]["liftType"], "gondola")
        self.assertEqual(data["lifts"][0]["status"], "on-hold")

    def test_aspen_status_stays_with_its_mountain(self):
        def feed(name, slug):
            if name == "LiftStatus":
                return dict(liftStatuses=[dict(liftName=slug, area=slug, status="Open")])
            run = dict(name="Powerline", difficulty="intermediate", isOpen=slug == "snowmass", isGroomed=True)
            return dict(areas=[dict(name="Base", trails=[run])])

        with patch.object(mountains, "snowmass_feed", side_effect=feed):
            report = mountains.aspen_report()
        self.assertEqual(len(report["lifts"]), 4)
        self.assertEqual({t["name"]: t["groomed"] for t in report["trails"]}, {
            "Powerline": True, "Powerline (Ajax)": False, "Powerline (Highlands)": False,
            "Powerline (Buttermilk)": False})
        with patch.object(mountains, "snowmass", return_value=dict(trails=[], lifts=[])), \
                patch.object(mountains, "snowmass_feed", side_effect=feed):
            with self.assertRaises(ValueError):
                mountains.aspen_report()

    def test_snowbasin_read_icons_per_row(self):
        table = """<a class="accordion__toggle js-accordion__toggle extra">John Paul <span></span></a>
            <table class="mc__table mc-trails__table extra">
            <tr><td><span class="mc__icon-most-difficult"></span>Deane&#39;s</td>
            <td><span class="mc__icon-open"></span></td></tr>
            <tr><td><span class="mc__icon-easy"></span>Other</td>
            <td><span class="mc__icon-closed"></span><span class="mc__icon-groomed"></span></td></tr></table>"""
        a, b = mountains.snowbasin(table)["trails"]
        self.assertEqual((a["area"], a["name"], a["grade"], a["status"]), ("John Paul", "Deane's", "expert", "open"))
        self.assertFalse(b["groomed"])

    def test_purgatory_difficulty_and_parks(self):
        data = mountains.power_report("""
            <li class="m-filter-status m-filter-value-double-blue m-filter-value-open"><h4>Blue</h4></li>
            <li class="m-filter-status m-filter-value-double-black-extreme-terrain m-filter-value-closed">
            <h4>Chutes</h4></li>
            <li class="m-terrain-status-open"><h3>Horns</h3></li>""", mountains.PURGATORY)
        self.assertEqual([r["grade"] for r in data["trails"]], ["blue", "expert", "park"])
        self.assertTrue(data["trails"][0]["doubleBlue"])

    def test_brian_head_report_coverage(self):
        routes = json.loads((ROOT / "public/assets/brian-head/routes.json").read_text())
        report = json.loads((ROOT / "scripts/brian-head-saved/report.json").read_text())
        self.assertEqual({lift["name"] for lift in report["lifts"]}, set(routes["lifts"]))
        for row in report["trails"]:
            kind = "parks" if row["grade"] == "park" else "trails"
            self.assertIn(row["name"], routes[kind])
        for name, paths in routes["trails"].items():
            if len(paths[0]) == 1:
                self.assertIn(name, routes["estimated"])

    def test_brian_head_park_and_grooming(self):
        data = mountains.power_report("""
            <li class="m-lift-status-open"><h3>Blackfoot</h3></li>
            <h3 class="m-lift-header" role="button">Blackfoot</h3>
            <li class="m-filter-status m-filter-value-blue m-filter-value-open">
              <h4>Overtime/Giant Steps Terrain Park</h4></li>
            <li class="m-filter-status m-filter-value-green m-filter-value-closed m-filter-value-groomed">
              <h4>Heavenly Daze</h4></li>""", mountains.BRIAN_HEAD)
        self.assertEqual(data["sourceUrl"], mountains.BRIAN_HEAD)
        self.assertEqual(data["trails"][0]["grade"], "park")
        self.assertEqual(data["trails"][1]["area"], "Blackfoot")
        self.assertFalse(data["trails"][1]["groomed"])

    def test_brian_head_snow_totals(self):
        weather = dict(conditions_table=dict(conditions_table_live=True,
                       conditions_table_updated_at="December 30, 2026 5:56 am",
                       table=[dict(field_type="1 Week", value="3”"), dict(field_type="Base", value="30”")]))
        with patch("mountains.parkcity.page", return_value=json.dumps(weather)) as fetch:
            snow = mountains.snowfall("brian-head")
        self.assertIn("www.brianhead.com/", fetch.call_args.args[0])
        self.assertEqual(snow["values"], {"last7": "3″", "base": "30″"})
        self.assertEqual(snow["updatedAt"], "2026-12-30T05:56:00-07:00")

    def test_alta_shared_run_and_closed_groomer(self):
        shared = dict(id=12, name="Meadow", difficulty="blue", open=True, groomed=True)
        closed = dict(id=13, name="Other", difficulty="blue", open=False, groomed=True, status="Groomed")
        lifts = [dict(name="Collins", open=True, runs=[shared]),
                 dict(name="Wildcat", open=False, runs=[shared, closed])]
        gates = [dict(name="Sugarloaf Pass", open=True), dict(name="Keyhole", open=False)]
        data = mountains.alta(dict(liftStatus=dict(lifts=lifts, accessGates=gates)))
        self.assertEqual(len(data["trails"]), 2)
        self.assertEqual(data["trails"][0]["areas"], ["Collins", "Wildcat"])
        self.assertEqual(data["trails"][1]["status"], "closed")
        self.assertFalse(data["trails"][1]["groomed"])
        self.assertIn("Sugarloaf Pass", data["mountainUpdate"][0])
        self.assertNotIn("Keyhole", data["mountainUpdate"][0])

    def test_killington_gondola_and_duplicate_lift_cards(self):
        lift = """<div class="item lift-card lift-row" data-lift-status="expected" data-lift-type="Gondola">
            <div class="lift-name"><span class="lift-type"><i class="fa-cable-car"></i></span>K-1 Express Gondola</div></div>"""
        trail = """<div class="item trail-card trail-row" data-type="alpine_trail"
            data-difficulty="double_black" data-trail-status="open" data-filter-values="a|trail-feature::groomed">
            <span class="trail-name">Ovation</span></div>"""
        result = mountains.killington(lift + lift + trail)
        self.assertEqual(result['lifts'], [dict(name='K-1 Express Gondola', status='expected', liftType='gondola')])
        self.assertEqual(result['trails'], [dict(name='Ovation', grade='expert', status='open', groomed=True)])

    @patch('mtnfeed.urlopen')
    def test_big_bear_shared_feed_and_nightly_grooming(self, fetch):
        from io import BytesIO
        from urllib.parse import parse_qs, urlsplit
        import mtnfeed
        mtnfeed._load.cache_clear()
        self.addCleanup(mtnfeed._load.cache_clear)
        names = ['Bear Mountain', 'Snow Summit']
        rows = []
        for name in names:
            runs = [dict(Name=name+state, StatusEnglish=state, TrailIcon='BlueSquare', Grooming='Nightly')
                    for state in ['open', 'closed']]
            chair = dict(Name="Chair 3", LiftType="Quad", StatusEnglish="Open" if name=="Snow Summit" else "On Hold")
            rows.append(dict(Name=name, MountainAreas=[dict(Name=name, Trails=runs, Lifts=[chair])], SnowReport={}))
        fetch.side_effect = [BytesIO(json.dumps(data).encode()) for data in
                             [dict(resortIds=[1, 2], bearerToken='test'), dict(Resorts=rows)]]
        with patch('mountains.parkcity.weather_alerts', return_value=[]):
            result = mountains.report("big-bear")
        self.assertEqual([r['groomed'] for r in result['trails']], [True, False, True, False])
        self.assertEqual([r['name'] for r in result['lifts']], ['Snow Summit · Chair 3', 'Bear Mountain · Chair 3'])
        self.assertEqual(result['alerts'][0]['lifts'], {'bearmountainchair3': 'on-hold'})
        self.assertEqual(fetch.call_count, 2)
        self.assertEqual(parse_qs(urlsplit(fetch.call_args.args[0]).query)['resortId[]'], ['1', '2'])

    def test_international_status_is_never_inferred_from_terrain(self):
        from build import resort_stats
        from datetime import datetime
        for resort in mountains.MAP_ONLY.keys() - {'yellowstone-club'}:
            with self.subTest(resort=resort):
                data = mountains.report(resort)
                self.assertTrue(data['mapOnly'])
                self.assertTrue(all(r['status'] == 'unknown' and not r['groomed']
                                    for r in data['trails'] + data['lifts']))
                self.assertIsNone(resort_stats(data, {}, datetime.fromisoformat(data['fetchedAt']))['open'])

    def test_dated_mammoth_shutdown_overrides_open_rows_only_when_confirmed(self):
        notice = ("Wednesday, December 30, 2026 12:00 PM - Due to high winds, all operations at "
                  "Mammoth Mountain are suspended for the remainder of the day.")
        entry = dict(name="Broadway", status="open", groomed=True)
        data = dict(fetchedAt="2026-12-30T16:00:00-08:00", lifts=[dict(status="closed")],
                    trails=[entry], mountainUpdate=[])
        self.assertIsNone(mountains.mammoth_suspension(data))
        data['mountainUpdate'] = [notice.replace('30,', '29,')]
        self.assertIsNone(mountains.mammoth_suspension(data))
        data['mountainUpdate'] = [notice]
        data['lifts'][0]['status'] = 'open'
        self.assertIsNone(mountains.mammoth_suspension(data))
        self.assertTrue(entry['groomed'])
        data['lifts'][0]['status'] = 'closed'
        alert = mountains.mammoth_suspension(data)
        self.assertTrue(alert['resortClosed'])
        self.assertEqual(alert['expiresAt'], '2026-12-31T00:00:00-08:00')
        self.assertEqual(entry['status'], 'closed')
        self.assertFalse(entry['groomed'])


class DestinationCatalogTests(TestCase):
    def test_new_map_coordinates_and_coverage(self):
        html = (ROOT / 'public/index.html').read_text()
        self.assertGreaterEqual(len(mountains.DESTINATIONS), 92)
        for resort, (url, zone, coords) in mountains.DESTINATIONS.items():
            with self.subTest(resort=resort):
                self.assertEqual(mountains.MAP_ONLY[resort], url)
                self.assertTrue(url.startswith('https://'))
                self.assertEqual(str(mountains.zone(resort)), zone)
                self.assertIn(f'value="{resort}" data-pass=', html)
                path = ROOT / 'public/assets' / resort
                routes = json.loads((path / 'routes.json').read_text())
                lon, lat = routes['origin']
                self.assertLess(abs(coords[0]-lat), .2)
                self.assertLess(abs(coords[1]-lon), .25)
                self.assertTrue(routes['trails'] and routes['lifts'])
                grid = (path / 'peaks.bin').read_bytes()
                extent = int.from_bytes(grid[800:802], 'little', signed=True)
                for ring in routes.get('boundaries', [routes['boundary']]):
                    self.assertEqual(ring[0], ring[-1])
                    self.assertTrue(all(max(abs(x), abs(y)) < extent for x,y in ring))
                if resort in ('snowriver', 'shiga-kogen', 'salen'):
                    self.assertGreater(len(routes['boundaries']), 1)
