"""Washington resort report and map checks, with no upstream requests."""
from datetime import datetime
import json
from pathlib import Path
from unittest import TestCase
from unittest.mock import patch

from build import resort_stats
import mountains


class WashingtonTests(TestCase):
    def test_baker_plan_never_counts_as_live(self):
        html = """<span class="conditions-update_ops_show_date ">December 31, 2026</span>
        <tr><th><span class="chair-num">1</span></th>
        <td class="lift-status status"><span class="status-icon status-open"></span></td></tr>
        <tr><th><span class="tow-num">WS</span></th>
        <td class="lift-status status"><span class="status-icon status-closed"></span></td></tr>"""
        report = mountains.baker_report(html)
        lifts = {r["name"]: r["status"] for r in report["lifts"]}
        self.assertEqual(report["planDate"], "2026-12-31")
        self.assertEqual(lifts["Chair 1"], "planned")
        self.assertEqual(lifts["White Salmon Tow"], "not-planned")
        self.assertEqual(lifts["Chair 2"], "unknown")
        self.assertTrue(all(t["status"] == "unknown" and not t["groomed"] for t in report["trails"]))
        self.assertIsNone(resort_stats(report, {}, datetime.fromisoformat(report["fetchedAt"]))["open"])
        with self.assertRaises(ValueError):
            mountains.baker_report(html.split("<tr>")[0])

    def test_snoqualmie_alpine_areas_only(self):
        area = dict(trails={"trail": [dict(name="Test run", status="closed", groomed=True,
                                          difficulty="novice", difficultyIcon="beginner")]},
                    freestyleTerrain={"parks": None}, lifts={"lift": []})
        names = ["Alpental", "Summit West", "Summit Central", "Summit East", "Nordic", "Uphill Travel"]
        data = dict(updated="2026-12-31T00:00:00Z", comments={"comment": []},
                    facilities={"areas": {"area": [dict(area, name=n) for n in names]}})
        trails = mountains.big_sky(data, snoqualmie=True)["trails"]
        self.assertEqual([row["area"] for row in trails], names[:4])
        self.assertTrue(all(row["grade"] == "green" and not row["groomed"] for row in trails))

    def test_snoqualmie_snow_station_and_missing_week(self):
        data = dict(updated="2026-12-31T00:00:00Z", currentConditions={"resortLocations": {"location": [
            dict(name="Nordic", base={"inches": "0"}), dict(name="Alpental", base={"inches": "53"},
                snow24Hours={"inches": "4"}, snow7Days={"inches": "0"})]}})
        with patch("mountains.parkcity.page", return_value=json.dumps(data)):
            report = mountains.snowfall("snoqualmie")
        self.assertEqual(report["values"], {"last24": "4″", "base": "53″"})

    def test_washington_lifts_and_separate_alpental_outline(self):
        root = Path(__file__).resolve().parents[1]
        for resort in ("crystal-mountain", "stevens-pass", "snoqualmie", "mt-baker"):
            report = json.loads((root / "scripts" / (resort + "-saved") / "report.json").read_text())
            routes = json.loads((root / "public/assets" / resort / "routes.json").read_text())
            self.assertEqual(set(routes["lifts"]), {lift["name"] for lift in report["lifts"]})
            self.assertEqual(str(mountains.zone(resort)), "America/Los_Angeles")
            if resort == "snoqualmie":
                north, south = routes["boundaries"]
                self.assertGreater(min(y for x, y in north), max(y for x, y in south))
