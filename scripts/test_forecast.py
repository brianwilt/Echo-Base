"""Date matching between OpenSnow weekdays and NWS ski hours."""
from datetime import datetime
import unittest

from snowbowl import forecast_days


class ForecastDates(unittest.TestCase):
    def test_midnight_keeps_last_night_and_this_week(self):
        rows = [{"day": "Friday", "night_precip_snow": 2}]
        rows.extend({"day": name} for name in ("Saturday", "Sunday", "Monday", "Tuesday", "Wednesday"))
        hours = {f"2026-12-{day}": [{"temperature": day}] * 8 for day in range(12, 17)}
        for stamp in ("2026-12-12T06:59:00+00:00", "2026-12-12T07:46:13+00:00"):
            with self.subTest(stamp=stamp):
                days = forecast_days(rows, datetime.fromisoformat(stamp), hours)
                self.assertEqual(days[0]["date"], "2026-12-11")
                self.assertEqual(days[0]["nightSnow"], [2, 2])
                self.assertEqual([d["date"] for d in days[1:]], list(hours))
                self.assertEqual([d["skiHours"] for d in days[1:]], list(hours.values()))

    def test_daytime_without_last_night_across_new_year(self):
        rows = [{"day": day} for day in ("Thursday", "Friday", "Saturday")]
        days = forecast_days(rows, datetime.fromisoformat("2026-12-31T15:00:00+00:00"), {})
        self.assertEqual([d["date"] for d in days], ["2026-12-31", "2027-01-01", "2027-01-02"])


if __name__ == "__main__":
    unittest.main()
