from datetime import datetime, timedelta
from io import BytesIO
import json
import unittest
from unittest.mock import patch
from urllib.error import HTTPError

import health
from build import recent_model, validate_snapshot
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

    def test_model_reuse_does_not_hide_stale_data_or_roll_into_tomorrow(self):
        stamp = self.now.isoformat()
        previous = dict(source="Open-Meteo", fetchedAt=stamp, updatedAt=stamp,
                        days=[dict(date=self.now.date().isoformat())])
        self.assertTrue(recent_model(previous, self.now+timedelta(minutes=54)))
        self.assertFalse(recent_model(previous, self.now+timedelta(minutes=55)))
        self.assertFalse(recent_model(previous, self.now-timedelta(minutes=1)))
        for change in (dict(stale=True), dict(days=[]), dict(fetchedAt="invalid"), dict(source="NWS")):
            self.assertFalse(recent_model({**previous, **change}, self.now))
        evening = self.now.replace(hour=23, minute=50)
        previous["fetchedAt"] = evening.isoformat()
        self.assertFalse(recent_model(previous, evening+timedelta(minutes=15)))

    def test_alert_threshold_is_distinct_from_recovery(self):
        def result(minutes):
            problems, late = health.check(self.summary,self.now+timedelta(minutes=minutes))
            return bool(problems),late
        self.assertEqual(result(5),(False,False))
        self.assertEqual(result(15),(False,True))
        self.assertEqual(result(31),(False,True))
        self.assertEqual(result(719),(False,True))
        self.assertEqual(result(720),(True,True))
        self.assertEqual(health.recovery_minutes(self.now.replace(hour=20)),65)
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
