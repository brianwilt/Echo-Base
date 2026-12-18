"""Resort selector checks. No network access required."""
from datetime import datetime, timedelta, timezone
from unittest import TestCase

from build import remember_lifts, resort_stats
from zoneinfo import ZoneInfo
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

    def test_lifts_accumulate_across_shift_changes_and_closing(self):
        zone = ZoneInfo("America/Denver")

        def report(hour, *states):
            return dict(fetchedAt=f"2026-12-18T{hour}:00:00-07:00",
                        lifts=[dict(name=name, status=state) for name, state in zip("ABCD", states)])

        morning = report(10, "open", "on-hold", "closed", "expected")
        noon = report(12, "closed", "open", "open", "expected")
        remember_lifts(noon, morning, zone)
        evening = report(17, "scheduled", "closed", "scheduled", "closed")
        remember_lifts(evening, noon, zone)
        self.assertEqual(evening["operatedLifts"], ["A", "B", "C"])
        self.assertEqual(resort_stats(evening, {}, self.now)["open"], 3)
        self.assertEqual(evening["lifts"][0]["status"], "scheduled")

    def test_local_date_reset_and_stale_report(self):
        zone = ZoneInfo("America/Los_Angeles")
        previous = dict(fetchedAt="2026-12-18T13:00:00-08:00", lifts=[dict(name="A", status="open")])
        evening = dict(fetchedAt="2026-12-19T01:00:00Z", lifts=[dict(name="A", status="closed")])
        remember_lifts(evening, None, zone, previous)
        self.assertEqual(evening["operatedLifts"], ["A"])
        next_day = dict(fetchedAt="2026-12-19T08:02:00Z", lifts=evening["lifts"])
        remember_lifts(next_day, evening, zone, previous)
        self.assertEqual(next_day["operatedLifts"], [])
        tomorrow = datetime.fromisoformat(next_day["fetchedAt"])
        self.assertIsNone(resort_stats(evening, {}, tomorrow, zone)["open"])

    def test_duplicate_and_removed_lifts(self):
        earlier = dict(fetchedAt=self.now.isoformat(), operatedLifts=["A", "B"],
                       lifts=[dict(name="A", status="open"), dict(name="B", status="open")])
        current = dict(fetchedAt=self.now.isoformat(), lifts=[dict(name="B", status="open")])
        remember_lifts(current, earlier, timezone.utc)
        self.assertEqual(current["operatedLifts"], ["B"])
