from datetime import datetime, timedelta
from io import BytesIO
import json
import unittest
from unittest.mock import patch
from urllib.error import HTTPError

import health
from build import forecast_window, already_checked, collect, refresh_slot, validate_snapshot
from pathlib import Path
from tempfile import TemporaryDirectory
import outlook
from snowbowl import ARIZONA


class MonitorTests(unittest.TestCase):
    def setUp(self):
        self.now = datetime(2026,12,30,11,0,tzinfo=ARIZONA)
        self.summary = dict(fetchedAt=self.now.isoformat(), resorts={
            id: dict(reportChecked=self.now.isoformat(), forecastChecked=self.now.isoformat(),
                     reportSaved=False, forecastSaved=False) for id in health.RESORTS})

    def test_invalid_feed_cannot_replace_last_good_snapshot(self):
        row = dict(name="Example",status="closed")
        data = dict(trails=[row], lifts=[row], fetchedAt=self.now.isoformat())
        validate_snapshot(data,"report")
        for broken in (dict(trails=[]),dict(lifts=[{}]),dict(fetchedAt="not a timestamp")):
            with self.assertRaises(ValueError):
                validate_snapshot({**data,**broken},"report")
        with self.assertRaises(ValueError):
            validate_snapshot(dict(days=[],fetchedAt=self.now.isoformat()),"forecast")

    def test_local_refresh_windows(self):
        expected = [0]*4 + [4]*4 + list(range(8, 17)) + [17]*3 + [20]*4
        for hour, slot in enumerate(expected):
            self.assertEqual(refresh_slot(self.now.replace(hour=hour, minute=59)),
                             self.now.replace(hour=slot))
        self.assertEqual(len(set(expected)), 13)

    def test_catalog_forecasts_are_shared_and_staggered(self):
        import mountains
        hours = [self.now.replace(hour=h) for h in range(24)]
        slots = set()
        for key in mountains.DESTINATIONS:
            self.assertIn(key, mountains.MAP_ONLY)
            windows = [forecast_window(key, h) for h in hours]
            self.assertEqual(windows[0], hours[0])
            self.assertIn(len(set(windows)), (6, 7))
            self.assertTrue(all(timedelta() <= h-w < timedelta(hours=4) for h,w in zip(hours,windows)))
            slots.add(windows[12].hour)
        self.assertEqual(len(slots), 4)
        self.assertEqual(forecast_window('vail', self.now), refresh_slot(self.now))

    def test_late_lifts_continue_hourly_through_close(self):
        for hour, status, reuse in [(18, 'open', False), (19, 'on-hold', False),
                                    (19, 'closed', True), (21, 'open', False), (22, 'open', True)]:
            now = self.now.replace(hour=hour, minute=13)
            stamp = (now-timedelta(hours=1)).isoformat()
            lift = dict(name="Night lift", status=status, closes="20:30")
            data = dict(checkedAt=stamp, fetchedAt=stamp, trails=[lift], lifts=[lift])
            self.assertEqual(already_checked(data, 'report', now), reuse)

    def test_reuse_rejects_failed_checks_and_rolls_over_at_midnight(self):
        stamp = self.now.replace(hour=20).isoformat()
        previous = dict(fetchedAt=stamp, checkedAt=stamp, updatedAt=stamp,
                        days=[dict(date=self.now.date().isoformat())])
        evening = self.now.replace(hour=23, minute=59)
        self.assertTrue(already_checked(previous, "forecast", evening))
        self.assertFalse(already_checked(previous, "forecast", evening+timedelta(minutes=1)))
        self.assertFalse(already_checked(previous, "forecast", self.now))
        for change in (dict(stale=True), dict(days=[]), dict(fetchedAt="invalid"), dict(checkedAt=None)):
            self.assertFalse(already_checked({**previous, **change}, "forecast", evening))

    def test_same_publish_reuses_evening_but_refreshes_daytime(self):
        now = self.now.replace(hour=17, minute=13)  # 7:13 PM in Vermont
        row = dict(name="Example", status="open")
        previous = dict(trails=[row], lifts=[row], fetchedAt=self.now.isoformat(),
                        checkedAt=(now-timedelta(hours=1)).isoformat())
        self.assertFalse(already_checked(previous, 'report', now))
        with TemporaryDirectory() as tmp, patch('build.previous_snapshot', return_value=previous), \
                patch('build.mountains.report') as fetch:
            (Path(tmp)/"stowe").mkdir()
            self.assertTrue(collect(Path(tmp), "stowe/report", "test", now))
            fetch.assert_not_called()
            self.assertEqual(json.loads((Path(tmp)/"stowe/report.json").read_text()), previous)

    def test_alert_threshold_is_distinct_from_recovery(self):
        def result(minutes):
            problems, late = health.check(self.summary,self.now+timedelta(minutes=minutes))
            return bool(problems),late
        self.assertEqual(result(5),(False,False))
        self.assertEqual(result(80),(False,False))
        self.assertEqual(result(81),(False,True))
        self.assertEqual(result(719),(False,True))
        self.assertEqual(result(720),(True,True))
        # Age at 11 AM Arizona time must have the same threshold as at 11 PM.
        for minutes in (719,720):
            self.summary["fetchedAt"] = (self.now-timedelta(minutes=minutes)).isoformat()
            problems,late = health.check(self.summary,self.now)
            self.assertEqual(len(problems),int(minutes == 720))
            self.assertTrue(late)

    def test_fallback_does_not_hide_behind_fresh_build(self):
        row = self.summary['resorts']['vail']
        row['forecastSaved'] = True
        logs = []
        self.assertFalse(health.check(self.summary,self.now,logs.append)[0])
        self.assertEqual(len(logs),1)
        for minutes in (35,173,719):
            row['forecastChecked'] = (self.now-timedelta(minutes=minutes)).isoformat()
            self.assertEqual(health.check(self.summary,self.now,logs.append),([],False))
        row['forecastChecked'] = (self.now-timedelta(hours=12)).isoformat()
        problems,late = health.check(self.summary,self.now,logs.append)
        self.assertIn("vail forecast",problems[0])
        self.assertFalse(late)
        del self.summary['resorts']['vail']
        with self.assertRaises(ValueError):
            health.check(self.summary,self.now)

    def test_report_timeout_is_independent_of_fallback_flag(self):
        row = self.summary['resorts']['snowbowl']
        row['reportChecked'] = (self.now-timedelta(hours=12)).isoformat()
        problems,late = health.check(self.summary,self.now)
        self.assertIn('snowbowl report',problems[0])
        self.assertFalse(late)
        row['reportChecked'] = self.now.isoformat()
        self.assertEqual(health.check(self.summary,self.now),([],False))

    @patch('health.gh')
    def test_does_not_duplicate_running_or_recent_work(self,api):
        job = dict(event='schedule',status='in_progress',created_at=(self.now-timedelta(minutes=15)).isoformat())
        api.return_value = dict(workflow_runs=[job])
        health.recover('org/app',self.now)
        self.assertEqual(api.call_count,1)
        job['status']='completed'
        health.recover('org/app',self.now)
        self.assertEqual(api.call_count,3)
        self.assertIn('dispatches',api.call_args.args[0])
        job['created_at']=self.now.isoformat()
        health.recover('org/app',self.now)
        self.assertEqual(api.call_count,4)

    @patch('health.gh')
    def test_incident_is_deduplicated_and_closed(self,api):
        api.return_value=[]
        health.incident('owner/app',['late'],'link')
        details=api.call_args.kwargs['data']
        self.assertEqual(details['assignees'],['owner'])
        api.return_value=[dict(details,user=dict(login='github-actions[bot]'),state='open',number=5)]
        health.incident('owner/app',['late'],'link')
        self.assertEqual(api.call_count,3)
        health.incident('owner/app',[],'link')
        self.assertEqual(api.call_args.kwargs['data']['state'],'closed')

    @patch('outlook.sleep')
    @patch('outlook.urlopen')
    def test_retry_only_transient_forecast_errors(self,fetch,sleep):
        data=dict(hourly_units=dict(temperature_2m='°F',wind_speed_10m='mp/h',snowfall='inch'),hourly={'ok':True})
        fetch.side_effect=[TimeoutError(),BytesIO(json.dumps(data).encode())]
        self.assertTrue(outlook.hourly_at(1,2,ARIZONA)['ok'])
        self.assertEqual(sleep.call_count,1)
        fetch.side_effect=HTTPError('https://example.invalid',429,'quota',{},None)
        with self.assertRaises(HTTPError):
            outlook.hourly_at(1,2,ARIZONA)
        self.assertEqual(fetch.call_count,3)
