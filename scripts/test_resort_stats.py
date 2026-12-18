"""Resort selector checks. No network access required."""
from datetime import datetime, timedelta, timezone
from unittest import TestCase

from build import resort_stats
from outlook import recent_snow


class ResortStatsTests(TestCase):
    def setUp(self):
        self.now = datetime(2026, 12, 18, 15, 46, tzinfo=timezone.utc)
        hour = self.now.replace(minute=0)
        self.hourly = dict(time=[(hour + timedelta(hours=i)).strftime("%Y-%m-%dT%H:00")
                                 for i in range(-120, 2)],
                           snowfall=[0] * 122)

    def test_past_120_hours_only(self):
        self.hourly["snowfall"][0] = 50
        self.hourly["snowfall"][1] = 0.2
        self.hourly["snowfall"][120] = 1.1
        self.hourly["snowfall"][121] = 30
        self.assertEqual(recent_snow(self.hourly, self.now), 1.3)

    def test_preserve_zero_and_missing(self):
        self.assertEqual(recent_snow(self.hourly, self.now), 0)
        self.assertIsNone(recent_snow(self.hourly, self.now - timedelta(hours=2)))
        self.hourly["snowfall"][50] = None
        self.assertIsNone(recent_snow(self.hourly, self.now))

    def test_count_actual_lifts_excluding_holds(self):
        operations = dict(
            lifts=[dict(name="Grand Canyon Express", status="open"), dict(name="Sunset", status="open"),
                   dict(name="A", status="scheduled"), dict(name="B", status="closed")],
            alerts=[dict(lifts={"grandcanyonexpress": "on-hold"}),
                    dict(lifts={"sunset": "closed"}, expiresAt="2026-12-18T13:00:00Z")],
            skiDay=dict(lifts=[dict(name="Extra", status="open")]))
        weather = dict(reportedSnow=dict(values=dict(base="52″", last24="0″")), modelSnow5d=3.35)
        row = resort_stats(operations, weather, self.now)
        self.assertEqual((row["open"], row["total"]), (1, 4))
        self.assertEqual((row["base"], row["last24"], row["modelSnow5d"]), ("52″", "0″", 3.35))
        self.assertIsNone(row["last7"])

    def test_closed_lifts_and_unavailable_snow(self):
        operations = dict(lifts=[dict(name="A", status="closed")], alerts=None, stale=True)
        row = resort_stats(operations, dict(reportedSnow=None), self.now)
        self.assertEqual((row["open"], row["total"]), (0, 1))
        self.assertTrue(row["stale"])
        self.assertIsNone(row["modelSnow5d"])
        self.assertIsNone(row["base"])
