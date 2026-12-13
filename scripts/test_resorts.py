"""Offline checks for Vail and Deer Valley. No network calls."""
from pathlib import Path
from unittest import TestCase
from unittest.mock import patch
import json
import re

from build import retain_vail_day
import deervalley
import parkcity


ROOT = Path(__file__).resolve().parents[1]


class AddedResorts(TestCase):
    def test_offline_assets_and_report_names(self):
        for resort, origin, counts in (("vail", [-106.351, 39.603], (277, 34)),
                                       ("deer-valley", [-111.484, 40.615], (234, 33))):
            with self.subTest(resort):
                folder = ROOT / "public/assets" / resort
                report = json.loads((ROOT / "scripts" / (resort + "-saved") / "report.json").read_text())
                catalog, features, routes = (json.loads((folder / (n + ".json")).read_text())
                                             for n in ("catalog", "features", "routes"))
                self.assertEqual(routes["origin"], origin)
                self.assertEqual((folder / "peaks.bin").stat().st_size, 2 * 401 * 402)
                for asset in ("local.webp", "peaks.webp", "forest.bin", "notes.json"):
                    self.assertGreater((folder / asset).stat().st_size, 0)
                for kind, count in zip(("trails", "lifts"), counts):
                    names = {item["name"] for item in catalog[kind]}
                    self.assertEqual(len(names), count)
                    self.assertEqual(names, {item["name"] for item in report[kind]})
                    self.assertEqual(count, len({re.sub("[^a-z0-9]", "", n.lower()) for n in names}))
                    self.assertTrue(set(routes[kind]) <= names)
                    for name, paths in routes[kind].items():
                        self.assertTrue(paths and all(paths), name)
                        if len(paths[0]) == 1:
                            self.assertIn(name, routes["estimated"])
                for kind in ("trails", "lifts", "parks"):
                    self.assertEqual(set(routes[kind]), {i["name"] for i in features[kind]})
                self.assertTrue(set(routes["parks"]) <= {i["name"] for i in report["parks"]})

    def test_deer_valley_grooming_and_holds(self):
        def trail(status, grooming):
            return dict(Name=grooming, StatusEnglish=status, TrailIcon="BlueBlueSquare", Grooming=grooming)
        area = dict(Name="Bald Mountain", Trails=[trail("open", g) for g in ("First Shift", "Second Shift", "No")]
                    + [trail("closed", "Yes")], Lifts=[dict(Name="Sterling Express", StatusEnglish="on_hold",
                                                           Status="On Hold", LiftType="High-Speed Quad")])
        with patch.object(deervalley, "feed", return_value={"MountainAreas": [area], "SnowReport": {}}), \
                patch.object(deervalley, "weather_alerts", return_value=[]):
            result = deervalley.report()
        self.assertEqual([t["groomed"] for t in result["trails"]], [True, True, False, False])
        self.assertEqual(result["lifts"][0]["status"], "on-hold")
        self.assertEqual(result["lifts"][0]["capacity"], 4)

    def test_vail_preview_preserves_actual_operations_after_close(self):
        active = dict(fetchedAt="2027-01-02T15:10:00-07:00",
                      lifts=[dict(status="open"), dict(status="closed")])
        report = dict(fetchedAt="2027-01-02T15:35:00-07:00",
                      lifts=[dict(status="scheduled", closes="15:30"), dict(status="closed")])
        retain_vail_day(report, active)
        self.assertEqual(report["lifts"][0]["status"], "scheduled")
        self.assertEqual(report["skiDay"], active)
        late = dict(fetchedAt="2027-01-02T19:00:00-07:00", lifts=report["lifts"])
        retain_vail_day(late, report)
        self.assertEqual(late["skiDay"], active)
        tomorrow = dict(fetchedAt="2027-01-03T19:00:00-07:00", lifts=report["lifts"])
        retain_vail_day(tomorrow, late)
        self.assertNotIn("skiDay", tomorrow)
        early = dict(fetchedAt="2027-01-02T15:20:00-07:00", lifts=report["lifts"])
        retain_vail_day(early, active)
        self.assertNotIn("skiDay", early)

    def test_vail_uses_summit_and_colorado_grid(self):
        html = ''.join(f'data-component-name="{name}"' for name in ["Vail Base Area", "Vail Summit"])
        html += 'FR.snowReportData = {}; FR.forecasts = [{},{"Date":"2026-12-13T13:00:00Z"}]'
        with patch.object(parkcity, "page", return_value=html) as page, \
                patch.object(parkcity, "nws_ski_hours", return_value={}) as hourly, \
                patch.object(parkcity, "daily", return_value=[{"date": "2026-12-13"}]):
            result = parkcity.forecast(vail=True)
        self.assertIn("www.vail.com", page.call_args.args[0])
        self.assertIn("GJT/174,119", hourly.call_args.args[1])
        self.assertNotIn("canyons", result)
        self.assertEqual(result["updatedAt"], "2026-12-13T13:00:00Z")
