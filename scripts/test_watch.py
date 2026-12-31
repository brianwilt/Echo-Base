"""The faster path checks operations without calling the forecast providers."""
from datetime import datetime, timedelta
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

import health
import watch
from snowbowl import ARIZONA


class LiftWatchTests(unittest.TestCase):
    def setUp(self):
        self.now = datetime(2026, 12, 31, 10, 28, tzinfo=ARIZONA)
        self.stamp = (self.now - timedelta(minutes=15)).isoformat()
        self.lift = dict(name="Chair", status="open", closes="16:00")
        self.report = dict(checkedAt=self.stamp, fetchedAt=self.stamp, lifts=[self.lift],
                           trails=[dict(name="Run", status="open")], operatedLifts=["Chair"], alerts=[])
        self.day = dict(date="2026-12-31", skiHours=[dict(wind="10 mph")])
        self.weather = dict(days=[self.day])

    def test_only_local_storm_or_disruption_during_operations(self):
        def due():
            return watch.watching(self.report, self.weather, self.now)
        self.assertFalse(due())
        self.day['skiHours'] = [None, dict(wind='15 to 25 mph')]
        self.assertTrue(due())
        self.assertFalse(watch.watching(self.report, self.weather, self.now.replace(hour=7)))
        self.assertFalse(watch.watching(self.report, self.weather, self.now.replace(hour=16)))
        self.assertFalse(watch.watching(dict(self.report, mapOnly=True), self.weather, self.now))
        self.day.update(skiHours=[], daySnow=[1, 2], modelOvernight=[4, 4])
        self.assertTrue(due())
        self.day.pop("modelOvernight")
        self.day['nightSnow'] = [9, 12]
        self.assertFalse(due())  # Tonight belongs to tomorrow's ski day.
        self.weather['days'].insert(0, dict(date="2026-12-30", nightSnow=[4, 5]))
        self.assertTrue(due())
        self.day['date'] = '2027-01-01'
        self.assertFalse(due())
        self.report['alerts'] = [dict(title="High Wind Warning")]
        self.assertTrue(due())
        self.report['alerts'][0]['expiresAt'] = self.stamp
        self.assertFalse(due())
        for status in ('on-hold', 'delayed', 'closed'):
            self.lift['status'] = status
            self.assertTrue(due())
        self.report["operatedLifts"] = []
        self.assertFalse(due())

    @patch('watch.RESORTS', ('snowbowl', 'stowe'))
    @patch('build.mountains.report', side_effect=AssertionError)
    @patch('build.forecast', side_effect=AssertionError)
    @patch('build.report')
    def test_changed_closures_reopening_errors_and_quiet_checks(self, read, forecast, calm):
        snapshots = {'report': self.report, 'forecast': dict(days=[dict(self.day, daySnow=[6,6])]),
                     'stowe/report':self.report, 'stowe/forecast':self.weather}
        bundle = dict(snapshots=snapshots, fullAt=self.stamp)
        with TemporaryDirectory() as folder:
            def check(status):
                snapshots['report']['checkedAt'] = self.stamp
                read.return_value = dict(self.report, lifts=[dict(self.lift, status=status, wait=9)])
                return watch.update(bundle, self.now, Path(folder))
            self.assertFalse(check("open"))
            self.assertTrue(check("closed"))
            self.assertEqual(snapshots['report']['lifts'][0]['status'], 'closed')
            self.assertTrue(check("open"))
            self.assertTrue(check("on-hold"))
            read.side_effect = TimeoutError()
            self.assertFalse(check("open"))
            self.assertEqual(snapshots['report']['lifts'][0]['status'], 'on-hold')
            snapshots['report']['checkedAt'] = self.now.isoformat()
            read.reset_mock()
            self.assertFalse(watch.update(bundle, self.now, Path(folder)))
            read.assert_not_called()
        forecast.assert_not_called()
        calm.assert_not_called()
        self.assertEqual(bundle['fullAt'], self.stamp)
        self.assertIs(snapshots['forecast']['days'][0]['skiHours'], self.day['skiHours'])

    def test_extra_publication_cannot_mask_late_hourly_build(self):
        rows = {name:dict(reportChecked=self.stamp, forecastChecked=self.stamp,
                          reportSaved=False, forecastSaved=False) for name in health.RESORTS}
        summary = dict(fetchedAt=self.stamp, fullAt=(self.now-timedelta(hours=2)).isoformat(), resorts=rows)
        self.assertEqual(health.check(summary, self.now), ([], True))
