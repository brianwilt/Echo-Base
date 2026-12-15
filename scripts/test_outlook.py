from datetime import datetime, timedelta
import unittest
from unittest.mock import patch

from outlook import extend_forecast
from snowbowl import ARIZONA


class OutlookTests(unittest.TestCase):
    def setUp(self):
        self.now = datetime(2026, 12, 26, 12, tzinfo=ARIZONA)
        clock = patch("outlook.datetime")
        clock.start().now.return_value = self.now
        self.addCleanup(clock.stop)
        midnight = self.now.replace(hour=0)
        self.dates = [(midnight + timedelta(days=i)).date().isoformat() for i in range(10)]
        self.hourly = dict(time=[(midnight + timedelta(hours=i)).isoformat()[:16] for i in range(240)],
                           temperature_2m=list(range(240)), wind_speed_10m=[10]*240,
                           weather_code=[0]*240, snowfall=[0]*240)
        self.data = dict(days=[dict(date=d) for d in self.dates[:5]], daysNws="mountain")

    @patch("outlook.fetch_hourly")
    def test_ski_day_boundary_and_hourly_fallback(self, fetch):
        fetch.return_value = self.hourly
        observed = dict(temperature=21, observedAt="2026-12-26T09:00:00-07:00")
        self.data["days"][0]["skiHours"] = [observed] + [{}]*7
        self.data["days"][4]["nightSnow"] = [8, 9]
        # Model day six excludes yesterday's 4 PM and includes today's 4 PM.
        for i in (112, 113, 129, 130, 136, 137):
            self.hourly["snowfall"][i] = 1
        self.hourly["weather_code"][130] = 73
        self.hourly["snowfall"][138] = None
        extend_forecast(self.data, {}, ARIZONA)
        days = self.data["days"]
        self.assertEqual([d["date"] for d in days], self.dates)
        self.assertEqual(days[0]["skiHours"][0], observed)
        self.assertTrue(days[0]["skiHours"][3]["archivedForecast"])
        self.assertEqual(days[1]["skiHours"][0]["temperature"], 33)
        self.assertEqual(days[4]["nightSnow"], [8, 9])
        self.assertEqual(days[5]["modelOvernight"], [2, 2])
        self.assertEqual(days[5]["daySnow"], [2, 2])
        self.assertEqual(days[5]["dayWeather"], "Snow")
        self.assertEqual(days[5]["skiHours"][7], dict(temperature=136, wind="10 mph"))
        self.assertIsNone(days[6]["modelOvernight"])
        self.assertEqual(days[6]["daySnow"], [0, 0])

    @patch("outlook.fetch_hourly")
    def test_sides_fail_independently_and_saved_dates_do_not_replace_resort(self, fetch):
        fetch.side_effect = [TimeoutError(), self.hourly]
        self.data.update(canyons=[dict(date=d) for d in self.dates[:4]], canyonsNws="canyons")
        previous = dict(days=[dict(date=d, extended=True) for d in self.dates[4:9]],
                        daysOutlookAt="2026-12-25T18:00:00-07:00")
        extend_forecast(self.data, previous, ARIZONA)
        self.assertEqual([day["date"] for day in self.data["days"]], self.dates[:9])
        self.assertFalse(self.data["days"][4].get("extended"))
        self.assertTrue(self.data["daysOutlookSaved"])
        self.assertEqual(self.data["daysOutlookAt"], previous["daysOutlookAt"])
        self.assertEqual([day["date"] for day in self.data["canyons"]], self.dates)

    @patch("outlook.fetch_hourly", return_value={})
    def test_invalid_feed_without_backup_keeps_resort_forecast(self, fetch):
        extend_forecast(self.data, {}, ARIZONA)
        self.assertEqual(self.data["days"], [dict(date=d) for d in self.dates[:5]])
