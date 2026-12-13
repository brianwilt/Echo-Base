"""Ski access must follow wind holds but survive scenic-only shutdowns."""
import unittest

from snowbowl import lift_alert_effects, gondola_service_note


class LiftAlerts(unittest.TestCase):
    def effects(self, text):
        lifts = [{"name": name} for name in ("Arizona Gondola", "Grand Canyon Express", "Sunset")]
        return {key: value for key, value in lift_alert_effects(text, lifts).items() if value}

    def test_shared_hold(self):
        text = "Due to high winds on the mountain, the Arizona Gondola and the Grand Canyon Express Chairlift are on wind hold."
        self.assertEqual(self.effects(text), {"arizonagondola": "on-hold", "grandcanyonexpress": "on-hold"})

    def test_separate_services(self):
        self.assertEqual(self.effects("The Arizona Gondola is open and the Grand Canyon Express is closed."),
                         {"grandcanyonexpress": "closed"})
        text = "The Arizona Gondola is operating with chairs only and scenic rides are closed."
        self.assertEqual(self.effects(text), {})
        self.assertEqual(gondola_service_note(text), {"chairsOnly": True, "scenic": "closed"})
