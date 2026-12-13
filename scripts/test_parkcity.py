import json
from datetime import datetime
from pathlib import Path
import unittest
from unittest.mock import patch

import parkcity as pc


class ParkCityTests(unittest.TestCase):
    def test_catalog_matches_map(self):
        folder = Path(__file__).resolve().parents[1] / "public/assets/park-city"
        catalog, features, routes = (json.loads((folder / (n + ".json")).read_text())
                                     for n in ["catalog", "features", "routes"])
        for kind in ("trails", "lifts", "parks"):
            self.assertEqual({item["name"] for item in features[kind]}, set(routes[kind]))
        self.assertEqual({item["name"] for item in catalog["trails"]}, set(routes["trails"]) | set(routes["parks"]))
        self.assertEqual({item["name"] for item in catalog["lifts"]}, set(routes["lifts"]))
        self.assertEqual(len(routes["trails"]), 342)
        self.assertEqual(len(routes["parks"]), 7)
        self.assertEqual(len(routes["lifts"]), 43)
        for side in ("CV", "MV"):
            path = routes["lifts"]["Quicksilver " + side + " Side"][0]
            self.assertGreater(len(path), 1)
        for kind in ("trails", "lifts"):
            for name, paths in routes[kind].items():
                if len(paths[0]) == 1:
                    self.assertIn(name, routes["estimated"])

    def test_terrain_feed(self):
        lift = dict(Name="Test", Type="quad", Mountain="Area", WaitTimeInMinutes=0)
        raw = dict(Date="2026-12-13T09:00:00-07:00", IsSuccessful=True,
                   GroomingAreas=[dict(Name="Area", Trails=[
                       dict(Name="Test Park", Difficulty="TerrainPark", IsOpen=False, IsGroomed=True)])],
                   Lifts=[dict(lift, Status="Open"), dict(lift, Name="Other", Status="On Hold")])
        html = "FR.TerrainStatusFeed = {}; FR.TerrainStatusFeed = " + json.dumps(raw) + ";"
        with patch.object(pc, "page", return_value=html), patch.object(pc, "weather_alerts", return_value=[]):
            data = pc.report()
        self.assertFalse(data["parks"][0]["groomed"])
        self.assertEqual(data["lifts"][0]["wait"], 0)
        self.assertNotIn("wait", data["lifts"][1])
        self.assertEqual(data["alerts"][0]["lifts"], {"other": "on-hold"})

    def test_ski_hours_in_daylight_time(self):
        site = dict(ForecastData=[dict(Date="2026-03-15T06:00:00Z", HighTempStandard=30,
                                      WeatherShortDescription="Snow", SnowFallDayStandard="1-2",
                                      SnowFallNightStandard="0")],
                    HourlyForecastData=[dict(Date="2026-03-15T15:00:00Z", TempStandard=13, WindSpeed=12)])
        day = pc.daily(site, {}, [], datetime(2026, 3, 15, 9, tzinfo=pc.UTAH))[0]
        self.assertEqual(day["skiHours"][0]["temperature"], 13)
        self.assertEqual(day["daySnow"], [1, 2])
        self.assertEqual(day["nightSnow"], [0, 0])
        self.assertIsNone(pc.inches("unavailable"))
        site["HourlyForecastData"] = []
        late = pc.daily(site, {}, [day], datetime(2026, 3, 15, 21, tzinfo=pc.UTAH))[0]
        self.assertEqual(late["skiHours"][0]["temperature"], 13)


if __name__ == "__main__":
    unittest.main()
