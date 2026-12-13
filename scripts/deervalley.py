"""Read the public Deer Valley Mountain Report used on the resort website."""
from datetime import datetime
from functools import lru_cache
import json
import re
from threading import Lock
from urllib.parse import urlencode
from urllib.request import urlopen

from parkcity import UTAH, inches, weather_alerts
from snowbowl import MISSING_HOUR, nws_ski_hours, retain_today

URL = "https://www.deervalley.com/explore-the-mountain/mountain-report"
GRADES = {"GreenCircle": "green", "BlueSquare": "blue", "BlueBlueSquare": "blue",
          "BlackDiamond": "black", "DoubleBlackDiamond": "expert"}
CAPACITY = {"Double": 2, "Triple Chair": 3, "Quad Chair": 4, "High-Speed Quad": 4, "High-Speed 6 Chair": 6}
_lock = Lock()


@lru_cache(maxsize=1)
def _load():
    # Follow the public widget configuration at build time. Never publish the
    # widget configuration, request URL, or raw upstream payload.
    try:
        with urlopen("https://v4.mtnfeed.com/resorts/deer-valley.json", timeout=12) as response:
            widget = json.load(response)
        query = urlencode({"bearer_token": widget["bearerToken"], "resortId[]": widget["resortIds"][0]})
        with urlopen("https://mtnpowder.com/feed/v3.json?" + query, timeout=16) as response:
            return next(r for r in json.load(response)["Resorts"] if r["Name"] == "Deer Valley")
    except Exception:
        raise ValueError("Deer Valley mountain report unavailable") from None


def feed():
    with _lock:
        return _load()


def report(previous=None):
    data = feed()
    now = datetime.now(UTAH)
    trails, lifts, alerts = [], [], []
    for area in data["MountainAreas"]:
        for row in area["Trails"]:
            opened = row["StatusEnglish"] == "open"
            trails.append(dict(name=row["Name"], area=area["Name"], grade=GRADES.get(row["TrailIcon"], "unknown"),
                               status="open" if opened else "closed",
                               groomed=opened and row.get("Grooming") in ("Yes", "First Shift", "Second Shift")))
        for row in area["Lifts"]:
            status = row["StatusEnglish"].lower()
            if "hold" in status or "delay" in status:
                status = "on-hold" if "hold" in status else "delayed"
                alerts.append(dict(title=row["Name"], text=row["Status"]))
            elif status != "open":
                status = "closed"
            kind = row["LiftType"]
            item = dict(name=row["Name"], status=status, area=area["Name"],
                        liftType="gondola" if "Gondola" in kind else "chair", capacity=CAPACITY.get(kind))
            close = row.get("Hours", {}).get(now.strftime("%A"), {}).get("Close")
            if close and re.fullmatch(r"\d{1,2}:\d{2} [AP]M", close):
                item["closes"] = datetime.strptime(close, "%I:%M %p").strftime("%H:%M")
            lifts.append(item)
    if not trails or not lifts:
        raise ValueError("Incomplete lift and trail report")
    snow = data["SnowReport"]
    for field in ("Alert", "LiftNotification"):
        if snow.get(field) not in (None, "", "--"):
            alerts.append(dict(title="Deer Valley", text=snow[field]))
    weather = weather_alerts("40.621,-111.478")
    if weather is None:
        weather = [{**a, "saved": True} for a in (previous or {}).get("alerts", []) if a.get("weather")]
    roads = [row["Name"] + " · " + row["Status"] + (" · Chains required" if row["ChainsRequired"] == "Yes" else "")
             for row in data.get("Roads", []) if row["StatusEnglish"] != "open" or row["ChainsRequired"] == "Yes"]
    update = [line.strip() for line in snow.get("AdditionalText", "").splitlines() if line.strip() not in ("", "--")]
    return dict(fetchedAt=now.isoformat(), trails=trails, lifts=lifts, parks=[], alerts=alerts + weather,
                roads=roads, mountainUpdate=update, sourceUrl=URL)


def forecast(previous=None):
    data = feed()
    now = datetime.now(UTAH)
    snow, model = data["SnowReport"], data["Forecast"]
    mid = snow["MidMountainArea"]
    totals = {"last24": mid["Last24HoursIn"], "last48": mid["Last48HoursIn"], "last7": mid["Last7DaysIn"],
              "base": mid["BaseIn"], "season": snow["SeasonTotalIn"]}
    reported = dict(values={k: str(v)+"″" for k, v in totals.items() if inches(v)},
                    conditions=snow["BaseConditions"], updatedAt=datetime.fromisoformat(snow["LastUpdate"]).isoformat())
    hourly = nws_ski_hours([], "https://api.weather.gov/gridpoints/SLC/114,167/forecast/hourly", UTAH)
    days = []
    for key in ("OneDay", "TwoDay", "ThreeDay", "FourDay", "FiveDay"):
        row = model.get(key)
        if not row or not row.get("date"):
            continue
        date = row["date"]
        high = row.get("temp_high_f")
        day = dict(date=date, high=int(high) if re.fullmatch("-?[0-9]+", str(high)) else None,
                   dayWeather=row.get("skies"), daySnow=inches(row.get("forecasted_snow_day_in")),
                   nightSnow=inches(row.get("forecasted_snow_night_in")), skiHours=hourly.get(date, [MISSING_HOUR]*8))
        if date == reported["updatedAt"][:10]:
            day["overnight"] = inches(mid.get("SinceLiftsClosedIn"))
        days.append(day)
    if not days:
        raise ValueError("No Deer Valley forecast")
    retain_today(days, (previous or {}).get("days", []), now, {}, None)
    return dict(fetchedAt=now.isoformat(), updatedAt=datetime.fromisoformat(model["FeedSavedTime"]).isoformat(),
                reportedSnow=reported, sourceUrl=URL, mountainUpdateAt=reported["updatedAt"], days=days,
                daysNws="https://forecast.weather.gov/MapClick.php?lat=40.621&lon=-111.478")
