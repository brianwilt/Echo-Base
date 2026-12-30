"""Confirm every restored junction still exists in the delivered terrain data."""
import csv
import json
from pathlib import Path
from unittest import TestCase

ROOT = Path(__file__).resolve().parents[1]


class TrailRepairs(TestCase):
    def test_source_junctions(self):
        maps = {}
        seen = set()
        with (ROOT / "docs/trails/repairs.csv").open(encoding="utf-8") as file:
            for row in csv.DictReader(file):
                resort, name = row["resort"], row["trail"]
                if resort not in maps:
                    directory = ROOT / "public/assets"
                    if resort != "snowbowl":
                        directory /= resort
                    routes = json.loads((directory / "routes.json").read_text())["trails"]
                    features = json.loads((directory / "features.json").read_text())["trails"]
                    maps[resort] = routes, {f["name"] for f in features}
                routes, names = maps[resort]
                with self.subTest(resort=resort, name=name, end=row["end"]):
                    key = resort, name, row["part"], row["end"]
                    self.assertNotIn(key, seen)
                    seen.add(key)
                    self.assertIn(name, names)
                    line = routes[name][int(row["part"]) - 1]
                    point = [int(row["x_east_m"]), int(row["y_north_m"])]
                    self.assertTrue(row["source"])
                    if row["action"] == "reverse":
                        self.assertEqual(line[0], point)
                        continue
                    self.assertTrue(row["other_source"])
                    index = {"start": 0, "finish": -1}[row["end"]]
                    self.assertEqual(line[index], point)
                    target = row["junction_with"]
                    self.assertIn(target, names)
                    self.assertTrue(any(point in b for b in routes[target]
                                        if b is not line), target)
        self.assertTrue(seen)
