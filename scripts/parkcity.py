"""Vail Resorts public trail and weather reports for Park City and Vail."""
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime
import json
import re
from subprocess import run
from zoneinfo import ZoneInfo

from snowbowl import MISSING_HOUR, SKI_HOURS, nws_data, nws_ski_hours, retain_today

UTAH = ZoneInfo("America/Denver")
BASE = "https://www.parkcitymountain.com/the-mountain/mountain-conditions/"
VAIL = "https://www.vail.com/the-mountain/mountain-conditions/"
STATUS = BASE + "terrain-and-lift-status.aspx"
WEATHER = BASE + "weather-report.aspx"
GRADES = {"Green": "green", "Blue": "blue", "Black": "black", "DoubleBlack": "expert", "TerrainPark": "park", "Extreme": "expert"}
TOTALS = {"last24": "TwentyFourHourSnowfall", "last48": "FortyEightHourSnowfall",
          "last7": "SevenDaySnowfall", "base": "BaseDepth", "season": "CurrentSeason"}
SITES = {"Mountain Village": ("112,169", "40.631", "-111.525"),
         "Canyons Village": ("111,170", "40.678", "-111.581")}


def page(url):
    return run(["curl", "-fsSL", "--max-time", "18", "--retry", "1", "--compressed", "-H", "Cache-Control: no-cache", "-H", "Accept: text/html",
                url], check=True, capture_output=True, timeout=40).stdout.decode()


def field(html, name):
    # Some pages first assign an empty object. Parse JSON only, never evaluate JS.
    matches = list(re.finditer(r"FR\." + name + r"\s*=\s*", html))
    if not matches:
        title = re.search(r"<title>([^<]*)", html, re.I)
        heading = re.sub(r"[^A-Za-z -]", "", title[1])[:64] if title else "untitled"
        raise ValueError(f"Missing {name} in {len(html)} characters ({heading})")
    last = matches[-1]
    return json.JSONDecoder().raw_decode(html[last.end():])[0]


def weather_alerts(point="40.654,-111.549"):
    # Fixed resort location. No client GPS data is collected.
    data = nws_data("https://api.weather.gov/alerts/active?point=" + point, [])
    if "features" not in data:
        return None
    notices = []
    for feature in data["features"]:
        event = feature.get("properties") or {}
        if event.get("status") != "Actual" or not event.get("expires"):
            continue
        notices.append(dict(title=event.get("event"), text=event.get("headline"),
                            expiresAt=event["expires"], weather=True))
    return notices


def report(previous=None, *, vail=False):
    url = VAIL + "terrain-and-lift-status.aspx" if vail else STATUS
    return terrain(page(url), url, previous, "39.606,-106.36" if vail else "40.654,-111.549")


def terrain(html, url, previous, point):
    raw = field(html, "TerrainStatusFeed")
    trails, parks, lifts, alerts = [], [], [], []
    for area in raw["GroomingAreas"]:
        for row in area["Trails"]:
            opened = row["IsOpen"]
            item = dict(name=row["Name"], area=area["Name"], grade=GRADES.get(row["Difficulty"], "unknown"),
                        status="open" if opened else "closed", groomed=bool(opened and row["IsGroomed"]))
            trails.append(item)
            if item["grade"] == "park":
                parks.append(item)
    for row in raw["Lifts"]:
        status = re.sub(r"[^a-z]+", "-", row["Status"].lower()).strip("-")
        item = dict(name=row["Name"], status=status, area=row["Mountain"], liftType=row["Type"],
                    capacity=row.get("Capacity"), closes=row.get("CloseTime"))
        wait = row.get("WaitTimeInMinutes")
        if status == "open" and isinstance(wait, (int, float)) and wait >= 0:
            item["wait"] = wait
        if "hold" in status or "delay" in status:
            item["status"] = "on-hold" if "hold" in status else "delayed"
            alerts.append(dict(title=item["name"], text=row["Status"], lifts={
                re.sub("[^a-z0-9]", "", item["name"].lower()): item["status"]}))
        lifts.append(item)
    if not raw["IsSuccessful"] or not trails or not lifts:
        raise ValueError("Incomplete terrain feed")
    weather = weather_alerts(point) if point else []
    if weather is None:
        weather = [alert for alert in (previous or {}).get("alerts", []) if alert.get("weather")]
        for alert in weather:
            alert["saved"] = True
    alerts.extend(weather)
    update = []
    connection = [item for item in lifts if item["name"].startswith(("Quicksilver MV Side", "Quicksilver CV Side"))]
    if len(connection)==2 and all(item["status"]=="closed" for item in connection):
        update.append("Quicksilver is closed on both sides. Check ground transportation before switching villages.")
    elif connection:
        update.append("Quicksilver connection · " + " · ".join(
            item["name"].replace("Quicksilver MV Side", "Mountain Village").replace("Quicksilver CV Side", "Canyons")
            + " " + item["status"].replace("-", " ") for item in connection))
    return dict(fetchedAt=raw["Date"], trails=trails, parks=parks, lifts=lifts, alerts=alerts,
                mountainUpdate=update, sourceUrl=url)


def inches(value):
    if value is None:
        return None
    match = re.fullmatch(r"(\d+(?:\.\d+)?)(?:\s*[-–]\s*(\d+(?:\.\d+)?))?", str(value).strip())
    if match:
        return [float(match[1]), float(match[2] or match[1])]


def local(iso):
    return datetime.fromisoformat(iso).astimezone(UTAH)


def daily(site, hourly, previous, now):
    days = []
    for row in site["ForecastData"]:
        date = local(row["Date"]).date().isoformat()
        days.append(dict(date=date, high=row["HighTempStandard"], dayWeather=row["WeatherShortDescription"],
                         daySnow=inches(row["SnowFallDayStandard"]), nightSnow=inches(row["SnowFallNightStandard"]),
                         skiHours=hourly.get(date, [MISSING_HOUR] * 8)))
    for row in site["HourlyForecastData"]:
        at = local(row["Date"])
        day = next((d for d in days if d["date"] == at.date().isoformat()), None)
        if day and at.hour in SKI_HOURS and row["TempStandard"] is not None:
            day["skiHours"][at.hour - 9] = {"temperature": row["TempStandard"], "wind": f"{row['WindSpeed']} mph"}
    retain_today(days, previous, now, {}, None)
    if not days:
        raise ValueError("No mid-mountain forecast")
    return days


def forecast(previous=None, *, vail=False):
    sites = {"Vail Summit": ("174,119", "39.606", "-106.36")} if vail else SITES
    office = "GJT" if vail else "SLC"
    url = VAIL + "snow-and-weather-report.aspx" if vail else WEATHER
    previous = previous or {}
    now = datetime.now(UTAH)
    with ThreadPoolExecutor(3) as pool:
        hours = {name: pool.submit(nws_ski_hours, [], f"https://api.weather.gov/gridpoints/{office}/{grid}/forecast/hourly", UTAH)
                 for name, (grid, _, _) in sites.items()}
        html = page(url)
    names = re.findall(r'data-component-name="([^"]+)"', html)
    if vail:
        names = [n for n in names if n.endswith((" Base Area", " Summit"))]
    else:
        names = [n for n in names if n in ("Canyons Village", "Mountain Village Base") or n.endswith(" Mid Mountain")]
    models = field(html, "forecasts")
    if len(models) != len(names):
        raise ValueError("Changed forecast locations")
    forecasts = dict(zip(names, models))
    snow = field(html, "snowReportData")
    totals = {key: str(snow[field_name]["Inches"]) + "″" for key, field_name in TOTALS.items()
              if inches(snow.get(field_name, {}).get("Inches"))}
    reported = dict(values=totals, conditions=snow.get("OverallSnowConditions"))
    try:
        stamp = re.sub(" M[DS]T$", "", snow["LastUpdatedText"])
        reported["updatedAt"] = datetime.strptime(stamp, "Updated %B %d, %Y at %I:%M %p").replace(tzinfo=UTAH).isoformat()
    except (TypeError, KeyError, ValueError):
        pass
    result = dict(fetchedAt=now.isoformat(), reportedSnow=reported, sourceUrl=url)
    for name, (_, lat, lon) in sites.items():
        site = forecasts[name if vail else name + " Mid Mountain"]
        key = "canyons" if name == "Canyons Village" else "days"
        days = daily(site, hours[name].result(), previous.get(key, []), now)
        if reported.get("updatedAt", "")[:10] == days[0]["date"]:
            days[0]["overnight"] = inches(snow["OvernightSnowfall"]["Inches"])
        result[key] = days
        result[key + "Nws"] = f"https://forecast.weather.gov/MapClick.php?lat={lat}&lon={lon}"
        if key == "days":
            result["updatedAt"] = site["Date"]
    return result
