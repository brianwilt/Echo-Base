"""Road notices must reflect the resort's wording and effective dates."""
from datetime import datetime
import unittest

from snowbowl import ARIZONA, operational_alerts, reported_snow, road_notice


class RoadNotices(unittest.TestCase):
    def test_keep_qualifiers(self):
        for text in ("Chains or 4WD are recommended, but not required.",
                     "4-wheel drive is required on Snowbowl Road.",
                     "Snowbowl Rd is closed. Check back at noon.",
                     "Chains were required. The restriction has been lifted."):
            self.assertEqual(road_notice("Sunny skies!\n" + text), text)
        self.assertIsNone(road_notice("Heavy snow today. Take care on the drive."))

    def test_alert_body_and_expiry(self):
        raw = [{"target_area": {"area": "Everywhere"}, "headline": "Heads up",
                "content": "<p>4WD or chains required.</p>", "starts": "202612120700", "expires": "202612121200"}]
        now = datetime(2026, 12, 12, 8, tzinfo=ARIZONA)
        self.assertEqual(operational_alerts(raw, [], now)[0]["roadNotice"], "Heads up · 4WD or chains required.")
        for hour in (6, 12):
            self.assertEqual(operational_alerts(raw, [], now.replace(hour=hour)), [])

    def test_conditions_table(self):
        data = {"conditions_table": {"conditions_table_live": True, "table": [
            {"label": "4WD or chains", "value": "Required"}, {"field_type": "Base", "value": '19"'}]}}
        snow = reported_snow(data)
        self.assertEqual(snow["roadNotice"], "4WD or chains · Required")
        self.assertEqual(snow["values"]["base"], "19″")


if __name__ == "__main__":
    unittest.main()
