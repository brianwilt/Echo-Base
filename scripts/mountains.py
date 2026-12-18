"""Public mountain reports and local ski-hour outlooks for the four additional maps."""
from datetime import datetime, timedelta
from html import unescape
import json
import re
from zoneinfo import ZoneInfo

import outlook
import parkcity
from snowbowl import retain_today

POINTS = {
    "jackson-hole": (43.597, -110.846),
    "big-sky": (45.285, -111.421),
    "whistler-blackcomb": (50.082, -122.946),
    "beaver-creek": (39.585, -106.511),
}
EPIC = {
    "whistler-blackcomb": "https://www.whistlerblackcomb.com/the-mountain/mountain-conditions/",
    "beaver-creek": "https://www.beavercreek.com/the-mountain/mountain-conditions/",
}
JACKSON = "https://jacksonhole-prod.zaneray.com/api/all.json"
BIG_SKY = "https://www.bigskyresort.com/api/reportpal?resortName=bs&useReportPal=true"


def zone(resort):
    return ZoneInfo("Etc/GMT+7") if resort == "whistler-blackcomb" else parkcity.UTAH


def point(resort):
    return ",".join(map(str, POINTS[resort])) if resort != "whistler-blackcomb" else None


def status(value):
    label = re.sub("[^a-z]+", "-", (value or "unknown").lower()).strip("-")
    if "hold" in label:
        return "on-hold"
    if "delay" in label:
        return "delayed"
    return label


def clean(text):
    return " ".join(unescape(re.sub(r"<[^>]+>", " ", text or "")).split())


def report(resort, previous=None):
    if resort in EPIC:
        url = EPIC[resort] + "terrain-and-lift-status.aspx"
        result = parkcity.terrain(parkcity.page(url), url, previous, point(resort))
        unique = {}
        for item in result["trails"]:
            # Expressway is a separate trail on each mountain. Keep both statuses.
            if item["name"] == "Expressway":
                item["name"] += " (Blackcomb)" if item["area"] == "7th Heaven" else " (Whistler)"
            if item["name"] == "Roughlock" and item["area"] == "Resort Skiways":
                item["name"] = "Roughlock (Skiway)"
            unique[item["name"]] = item
        result["trails"] = list(unique.values())
        return result

    if resort == "jackson-hole":
        result = jackson(json.loads(parkcity.page(JACKSON)))
    else:
        result = big_sky(json.loads(parkcity.page(BIG_SKY)))
    if not result["trails"] or not result["lifts"]:
        raise ValueError("Incomplete mountain report")
    result["parks"] = [r for r in result["trails"] if r["grade"] == "park"]
    alerts = parkcity.weather_alerts(point(resort))
    if alerts is None:
        alerts = [dict(a, saved=True) for a in (previous or {}).get("alerts", []) if a.get("weather")]
    for lift in result["lifts"]:
        if lift["status"] in ("on-hold", "delayed"):
            key = re.sub("[^a-z0-9]", "", lift["name"].lower())
            alerts.append(dict(title=lift["name"], text=lift["status"].replace("-", " "),
                               lifts={key: lift["status"]}))
    result["alerts"] = alerts
    return result


def jackson(data):
    grades = dict(GREEN_CIRCLE="green", BLUE_SQUARE="blue", DOUBLE_BLUE_SQUARE="blue",
                  BLACK_DIAMOND="black", DOUBLE_BLACK_DIAMOND="expert", TERRAIN_PARKS="park")
    trails, lifts = [], []
    for row in data["trails"].values():
        state = status(row.get("openingStatus"))
        trails.append(dict(name=row["name"], grade=grades[row["trailLevel"]], status=state,
                           doubleBlue=row["trailLevel"] == "DOUBLE_BLUE_SQUARE",
                           groomed=state == "open" and (row.get("groomingStatus") or "").startswith("Groomed")))
    for row in data["lifts"].values():
        kind = row["liftType"].lower()
        lifts.append(dict(name=row["name"], status=status(row.get("openingStatus")),
                          liftType=kind if kind in ("gondola", "tram") else "chairlift"))
    snow = data["snow"]
    updates = [clean(snow.get("psa")), clean(snow.get("detail"))]
    if str(snow.get("inversion")).lower() == "true":
        updates.insert(0, clean(snow.get("inversionMessage")))
    return dict(fetchedAt=data["respTimestamp"], sourceUrl="https://www.jacksonhole.com/mountain-report",
                trails=trails, lifts=lifts, mountainUpdate=list(filter(None, updates)))


def big_sky(data):
    grades = {"beginner": "green", "intermediate": "blue", "advanced intermediate": "blue",
              "advanced": "black", "expert": "expert", "high exposure": "expert"}
    trails, lifts = [], []
    for area in data["facilities"]["areas"]["area"]:
        for row in area["trails"]["trail"] or []:
            state = status(row["status"])
            level = row["difficulty"]
            trails.append(dict(name=row["name"], status=state, grade=grades[level], area=area["name"],
                               groomed=state == "open" and bool(row["groomed"]),
                               doubleBlue=level == "advanced intermediate", tripleBlack=level == "high exposure"))
        for row in (area["freestyleTerrain"]["parks"] or {}).get("park", []):
            trails.append(dict(name=row["name"], status=status(row["status"]), area=area["name"],
                               grade="park", groomed=False))
        for row in area["lifts"]["lift"] or []:
            kind = row["type"].lower()
            if "carpet" in row["name"].lower():
                kind = "conveyor"
            if "tram" in row["name"].lower():
                kind = "tram"
            lifts.append(dict(name=row["name"], status=status(row["status"]), area=area["name"],
                              liftType=kind, capacity=row.get("capacity"), closes=row.get("closeTime")))
    updates = [clean(row["text"]) for row in data["comments"]["comment"] if row.get("text")]
    return dict(fetchedAt=data["updated"], trails=trails, lifts=lifts,
                sourceUrl="https://www.bigskyresort.com/current-conditions", mountainUpdate=updates)


def snowfall(resort):
    if resort == "jackson-hole":
        data = json.loads(parkcity.page(JACKSON))
        snow = data["snow"]["midMountain"]
        fields = ["newSnowLast24H", "newSnowLast48H", "newSnowLast7D", "totalSnowDepth", "seasonTotalSnow"]
        values = [(snow.get(field) or {}).get("value") for field in fields]
        stamp = data["lastModified"]
    elif resort == "big-sky":
        data = json.loads(parkcity.page(BIG_SKY))
        snow = data["currentConditions"]["resortLocations"]["location"][0]
        fields = ["snow24Hours", "snow48Hours", "snow7Days", "base", "snowSeasonTotal"]
        values = [(snow.get(field) or {}).get("inches") for field in fields]
        stamp = data["updated"]
    else:
        snow = parkcity.field(parkcity.page(EPIC[resort] + "snow-and-weather-report.aspx"), "snowReportData")
        values = [(snow.get(field) or {}).get("Inches") for field in parkcity.TOTALS.values()]
        text = re.sub(r" [MP][SD]T$", "", snow["LastUpdatedText"])
        stamp = datetime.strptime(text, "Updated %B %d, %Y at %I:%M %p").replace(tzinfo=zone(resort)).isoformat()
    return dict(values={k: str(v) + "″" for k, v in zip(parkcity.TOTALS, values) if parkcity.inches(v)},
                updatedAt=stamp)


def forecast(resort, previous=None):
    previous = previous or {}
    now = datetime.now(zone(resort))
    hourly = outlook.hourly_at(*POINTS[resort], now.tzinfo, past_days=1)
    days = outlook.model_days(hourly, [now.date() + timedelta(days=i) for i in range(10)])
    for day in days[:5]:
        del day["extended"]
    retain_today(days, previous.get("days", []), now, {}, None)
    try:
        snow = snowfall(resort)
    except Exception as error:
        print(f"{resort}: snow report unavailable ({error})")
        snow = previous.get("reportedSnow")
    return dict(fetchedAt=now.isoformat(), updatedAt=now.isoformat(), sourceUrl="https://open-meteo.com/",
                source="Open-Meteo", days=days, daysOutlookAt=now.isoformat(), reportedSnow=snow)
