#!/usr/bin/env python3
"""Adapt public Snowbowl and NWS feeds to the Echo Base data format."""
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from html import unescape
from html.parser import HTMLParser
import json
import re
from subprocess import SubprocessError, run
from time import monotonic
from urllib.parse import urlencode
from zoneinfo import ZoneInfo

REPORT_URL = "https://www.snowbowl.ski/the-mountain/weather-conditions-webcams/"
ALERTS_URL = "https://www.snowbowl.ski/wp-content/uploads/sites/9/m-json/alerts.json"
WEATHER_URL = "https://www.snowbowl.ski/wp-content/uploads/sites/9/m-json/weather.json"
OPEN_SNOW_URL = "https://opensnow.com/location/arizonasnowbowl/snow-summary?units=imperial"
OPEN_SNOW_ELEVATION_FEET = 10325
# National Weather Service forecast grid cell at the OpenSnow mid-mountain point.
NWS_HOURLY_URL = "https://api.weather.gov/gridpoints/FGZ/73,95/forecast/hourly"
NWS_GRID_URL = "https://api.weather.gov/gridpoints/FGZ/73,95"
NWS_FORECAST_URL = "https://forecast.weather.gov/MapClick.php?lat=35.3291&lon=-111.6934"
NWS_OBSERVATIONS_URL = "https://api.weather.gov/stations/AU373/observations"
NWS_STATION_URL = "https://www.weather.gov/wrh/timeseries?site=AU373"
SKI_HOURS = range(9, 17)
DAY_CARD_HOURS = (9, 12, 16)
MISSING_HOUR = {"temperature": None, "wind": None}
ARIZONA = ZoneInfo("America/Phoenix")
WEEKDAYS = ("Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday")
STATES = ("open", "closed", "on-hold", "open-as-needed", "scheduled", "delayed")
GRADES = ("green", "blue", "black", "double-black")
SNOW_FIELDS = {"24 Hour": "last24", "48 Hour": "last48", "72 Hour": "last72",
               "1 Week": "last7", "Base": "base", "Season Total": "season"}
CAMERA_NAMES = {
    "Arizona Gondola Camera": "arizonagondola",
    "Grand Canyon Express Camera": "grandcanyonexpress",
    "Hart Prairie, Aspen, Big & Little Spruce Camera": "hartprairie",
}
YOUTUBE_EMBED = re.compile(r"https://(?:www\.)?youtube(?:-nocookie)?\.com/embed/([\w-]{11})(?:[?#]|$)", re.ASCII)
OPERATION_ALERT = re.compile(r"\b(?:operations?|weather|winds?|closures?|safety|parking|roads?|terrain|lift (?:status|update))\b", re.I)
ROAD_NOTICE = re.compile(
    r"\b(?:snowbowl\s+(?:road|rd)|road\s+(?:conditions?|restrictions?|closures?|requirements?|updates?|closed|reopened)|"
    r"chains?|4\s*[x×]\s*4|[4a]\s*wd|(?:4|four|all)[\s-]*wheel[\s-]*drive|traction\s+(?:devices?|laws?))\b", re.I,
)
LIFT_NOUN = r"\s+(?:lift|chairlift|chair)\b"
SCENIC_RIDES = re.compile(r"\bscenic (?:gondola )?rides?\b", re.I)
GONDOLA_CHAIRS_ONLY = re.compile(
    r"\b(?:running|operating|using)\s+(?:(?:with|the)\s+)?"
    r"(?:only\s+(?:(?:6|six)[ -]?(?:seat|person|passenger)\s+)?chairs?|"
    r"(?:(?:6|six)[ -]?(?:seat|person|passenger)\s+)?chairs?\s+only)\b", re.I,
)
LIFT_SERVICE = re.compile(
    r"\s+(?:(?:is|are|remains?|has been|(?P<future>will be|will remain|will))\s+)?"
    r"(?:(?:currently|temporarily)\s+)?"
    r"(?P<state>on (?:a )?(?:(?:wind|weather) )?hold|(?:wind|weather) hold|closed|delayed|"
    r"(?:not |isn['’]t |aren['’]t |won['’]t )(?:be )?(?:open|available|operat\w*|running|run)|"
    r"unavailable|suspended|cancelled|canceled)\b", re.I,
)
_cached = None
_cached_at = 0
_forecast = None
_forecast_at = 0


class ReportParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.trails = []
        self.lifts = []
        self.parks = []
        self.webcams = {}
        self.camera_depth = 0
        self.camera_heading = None
        self.camera_name = None
        self.record = None
        self.target = None
        self.heading = None
        self.name = []
        self.access = None
        self.access_heading = None
        self.update_depth = 0
        self.message_depth = 0
        self.message = []

    def handle_starttag(self, tag, attrs):
        attributes = dict(attrs)
        classes = set(attributes.get("class", "").split())
        if tag == "div" and (self.camera_depth or "m-cam-item" in classes):
            self.camera_depth += 1
        if self.camera_depth and tag == "h3":
            self.camera_heading = []
        if self.camera_name and tag == "iframe":
            embed = YOUTUBE_EMBED.match(attributes.get("data-lazy-src") or attributes.get("src") or "")
            if embed:
                self.webcams[self.camera_name] = embed[1]
        if tag == "div" and (self.update_depth or "m-todays-report" in classes):
            self.update_depth += 1
            if "m-fs-reg" in classes and not self.message_depth:
                self.message_depth = self.update_depth
        if self.message_depth and tag == "br":
            self.message.append("\n")
        if tag == "h3" and attributes.get("role") == "button" and "m-lift-header" in classes:
            self.access_heading = []
        if tag == "li":
            lift = next((state for state in STATES if f"m-lift-status-{state}" in classes), None)
            park = next((state for state in STATES if f"m-terrain-status-{state}" in classes), None)
            if lift:
                self.record = {"status": lift}
                self.heading = "h3"
                self.target = self.lifts
            elif park:
                self.record = {"status": park}
                self.heading = "h3"
                self.target = self.parks
            elif "m-filter-status" in classes:
                get = lambda values: next((v for v in values if f"m-filter-value-{v}" in classes), None)
                self.record = {
                    "status": get(STATES),
                    "grade": get(GRADES + ("double-blue", "double-black-extreme-terrain")),
                    "groomed": "m-filter-value-groomed" in classes,
                    "access": self.access,
                }
                self.heading = "h4"
                self.target = self.trails
            else:
                return
        if self.record is not None and tag == self.heading:
            self.name = []

    def handle_data(self, data):
        if self.message_depth:
            self.message.append(data)
        if self.access_heading is not None:
            self.access_heading.append(data)
        if self.camera_heading is not None:
            self.camera_heading.append(data)
        if self.record is not None:
            self.name.append(data)

    def handle_endtag(self, tag):
        if self.message_depth and tag == "p":
            self.message.append("\n\n")
        if tag == "div" and self.update_depth:
            if self.update_depth == self.message_depth:
                self.message_depth = 0
            self.update_depth -= 1
        if tag == "h3" and self.access_heading is not None:
            self.access = " ".join("".join(self.access_heading).split())
            self.access_heading = None
        if tag == "h3" and self.camera_heading is not None:
            self.camera_name = CAMERA_NAMES.get(" ".join("".join(self.camera_heading).split()))
            self.camera_heading = None
        if tag == "div" and self.camera_depth:
            self.camera_depth -= 1
            if not self.camera_depth:
                self.camera_name = None
        if self.record is None:
            return
        if tag == self.heading:
            name = " ".join("".join(self.name).split())
            if name:
                self.target.append({"name": name, **self.record})
            self.record = None
        elif tag == "li":
            self.record = None


def alert_time(value):
    if value in (None, "", "197001010000", 197001010000):
        return None
    return datetime.strptime(str(value), "%Y%m%d%H%M").replace(tzinfo=ARIZONA)


def alert_service_clauses(text):
    return re.split(r"[.!?;]+\s*|\s+(?:but|while)\s+|,?\s+and\s+(?=(?:the\s+)?scenic\s)", text, flags=re.I)


def service_state(wording):
    state = wording.lower()
    return "on-hold" if state.endswith("hold") else "delayed" if state == "delayed" else "closed"


def gondola_service_note(text):
    result = {}
    for clause in alert_service_clauses(text):
        scenic = SCENIC_RIDES.search(clause)
        service = LIFT_SERVICE.match(clause, scenic.end()) if scenic else None
        if service and not re.search(r"\b(?:tomorrow|next (?:week|month))\b", clause, re.I):
            result["scenic"] = service_state(service["state"])
    for sentence in re.split(r"[.!?;]+\s*", text):
        if re.search(r"\b(?:Arizona|AZ) Gondola\b", sentence, re.I) and GONDOLA_CHAIRS_ONLY.search(sentence):
            result["chairsOnly"] = True
    return result


def lift_alert_effects(text, lifts):
    effects = {}
    # A shared predicate can apply to both summit lifts in a wind notice.
    pair = re.compile(
        rf"\s+(?:and|&)\s+(?:the\s+)?(?:(?:(?:Arizona|AZ)\s+)?Gondola|Grand Canyon Express)\b(?:{LIFT_NOUN})?",
        re.I,
    )
    for lift in lifts:
        name = lift["name"]
        slug = re.sub(r"[^a-z0-9]", "", name.lower())
        full_name = slug in ("arizonagondola", "grandcanyonexpress")
        alias = r"(?:(?:Arizona|AZ)\s+)?Gondola" if slug == "arizonagondola" else re.escape(name)
        suffix = f"(?:{LIFT_NOUN})?" if full_name else LIFT_NOUN
        for sentence in alert_service_clauses(text):
            matches = list(re.finditer(rf"\b{alias}\b{suffix}", sentence, re.I))
            if not matches:
                continue
            effects.setdefault(slug, None)
            if re.search(r"\b(?:scenic|sightseeing|foot passengers)\b", sentence, re.I):
                continue
            for mention in matches:
                partner = pair.match(sentence, mention.end()) if full_name else None
                service = LIFT_SERVICE.match(sentence, partner.end() if partner else mention.end())
                if service:
                    if service["future"] and not re.search(r"\b(?:today|this morning|this afternoon)\b", sentence, re.I):
                        continue
                    effects[slug] = service_state(service["state"])
    return effects


def road_notice(text):
    """Quote the resort, including qualifiers like 'may', 'not' and 'recommended'."""
    return " ".join(line for line in text.splitlines() if ROAD_NOTICE.search(line)) or None


def operational_alerts(raw, lifts, now):
    alerts = []
    for entry in raw:
        if not isinstance(entry, dict):
            continue
        target = entry.get("target_area")
        if not isinstance(target, dict) or target.get("area") != "Everywhere":
            continue
        title, text = (" ".join(unescape(re.sub(r"<[^>]+>", " ", str(entry.get(field) or ""))).split())
                       for field in ("headline", "content"))
        road = road_notice(" · ".join(filter(None, [title, text])))
        if not title or not (road or OPERATION_ALERT.search(title)):
            continue
        try:
            start, end = (alert_time(entry.get(field)) for field in ("starts", "expires"))
        except ValueError:
            continue
        if (start and now < start) or (end and now >= end):
            continue
        wording = f"{title}. {text}"
        alerts.append({"title": title, "text": text, "roadNotice": road, "startsAt": start.isoformat() if start else None,
                       "expiresAt": end.isoformat() if end else None, "lifts": lift_alert_effects(wording, lifts),
                       "gondolaServices": gondola_service_note(wording)})
    return sorted(alerts, key=lambda alert: alert["startsAt"] or "", reverse=True)


def fetch_alerts(force=False):
    try:
        now = int(datetime.now(timezone.utc).timestamp() * 1000)
        version = now if force else now // 300_000 * 300_000
        response = run(["curl", "-fLsS", "--max-time", "4", f"{ALERTS_URL}?nocache={version}"],
                       capture_output=True, check=True, timeout=5)
        alerts = json.loads(response.stdout)
        return alerts if isinstance(alerts, list) else None
    except (SubprocessError, ValueError):
        return None


def report(force=False):
    global _cached, _cached_at
    if not force and _cached is not None and monotonic() - _cached_at < 120:
        return _cached
    headers = ["-H", "Cache-Control: no-cache"] if force else []
    with ThreadPoolExecutor(max_workers=1) as pool:
        alerts_request = pool.submit(fetch_alerts, force)
        result = run(
            ["curl", "-fLsS", "--max-time", "8", *headers, REPORT_URL],
            capture_output=True, check=True, timeout=10,
        )
        raw_alerts = alerts_request.result()
    parser = ReportParser()
    parser.feed(result.stdout.decode("utf-8", errors="replace"))
    if not parser.trails or not parser.lifts:
        raise ValueError("The Snowbowl report did not contain trails and lifts")
    now = datetime.now(timezone.utc)
    update = [text for part in re.split(r"\n\s*\n", "".join(parser.message))
              if (text := " ".join(part.split()))]
    _cached = {
        "fetchedAt": now.isoformat(),
        "trails": parser.trails,
        "lifts": parser.lifts,
        "parks": parser.parks,
        "webcams": parser.webcams,
        "alerts": operational_alerts(raw_alerts, parser.lifts, now) if raw_alerts is not None else None,
        "mountainUpdate": update,
        "roadNotice": road_notice("\n".join(update)),
    }
    _cached_at = monotonic()
    return _cached


def nws_data(url, headers):
    try:
        result = run(
            ["curl", "-fLsS", "--max-time", "4", "-A", "Echo Base Snowbowl conditions", *headers, url],
            capture_output=True, check=True, timeout=5,
        )
        data = json.loads(result.stdout)
        return data if isinstance(data, dict) else {}
    except (SubprocessError, ValueError):
        return {}


def nws_ski_hours(headers, url=NWS_HOURLY_URL, zone=ARIZONA):
    """Get temperatures and sustained winds for the available hours of each local ski day."""
    periods = nws_data(url, headers).get("properties", {}).get("periods", [])
    if not isinstance(periods, list):
        return {}
    days = {}
    for period in periods:
        try:
            start = datetime.fromisoformat(period["startTime"])
            temperature, wind = period["temperature"], period["windSpeed"]
            if period["temperatureUnit"] != "F" or start.tzinfo is None:
                continue
        except (ValueError, KeyError, TypeError):
            continue
        local = start.astimezone(zone)
        if local.hour in SKI_HOURS and not local.minute and isinstance(temperature, (int, float)) and isinstance(wind, str):
            days.setdefault(local.date().isoformat(), {})[local.hour] = {"temperature": temperature, "wind": wind}
    return {date: [hours.get(hour, MISSING_HOUR) for hour in SKI_HOURS] for date, hours in days.items()}


def grid_value(series, at):
    for point in series.get("values", []):
        start, _, span = point.get("validTime", "").partition("/")
        duration = re.fullmatch(r"P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?)?", span)
        if not duration:
            continue
        try:
            begin = datetime.fromisoformat(start)
        except ValueError:
            continue
        days, hours, minutes = (int(value or 0) for value in duration.groups())
        if begin.tzinfo and begin <= at < begin + timedelta(days=days, hours=hours, minutes=minutes):
            return point.get("value")
    return None


def today_ski_history(now, headers):
    """Keep the three displayed ski-hour readings available after they pass."""
    today = now.astimezone(ARIZONA)
    targets = [today.replace(hour=hour, minute=0, second=0, microsecond=0) for hour in DAY_CARD_HOURS if hour <= today.hour]
    if not targets:
        return {}, None
    tolerance = timedelta(minutes=15)
    query = urlencode({
        "start": (targets[0] - tolerance).astimezone(timezone.utc).isoformat(),
        "end": min(now, targets[-1] + tolerance).astimezone(timezone.utc).isoformat(),
        "limit": 150,
    })
    features = nws_data(f"{NWS_OBSERVATIONS_URL}?{query}", headers).get("features", [])
    observations = []
    for feature in features if isinstance(features, list) else []:
        properties = feature.get("properties", {})
        air = properties.get("temperature") or {}
        wind = properties.get("windSpeed") or {}
        try:
            at = datetime.fromisoformat(properties["timestamp"])
        except (KeyError, TypeError, ValueError):
            continue
        if at.tzinfo and at <= now and air.get("unitCode") == "wmoUnit:degC" and isinstance(air.get("value"), (int, float)):
            speed = wind.get("value") if wind.get("unitCode") == "wmoUnit:km_h-1" else None
            observations.append((at, {
                "temperature": round(air["value"] * 1.8 + 32, 2),
                "wind": f"{speed / 1.609344:.2f} mph" if isinstance(speed, (int, float)) else None,
                "observedAt": at.isoformat(),
            }))
    history = {}
    for slot in targets:
        closest = min(observations, key=lambda entry: abs(entry[0] - slot), default=None)
        if closest and abs(closest[0] - slot) <= tolerance:
            history[slot.hour] = closest[1]
    grid = {}
    if len(history) < len(targets) or today.hour >= DAY_CARD_HOURS[-1]:
        grid = nws_data(NWS_GRID_URL, headers).get("properties", {})
        for slot in targets:
            if slot.hour in history:
                continue
            air = grid_value(grid.get("temperature", {}), slot)
            wind = grid_value(grid.get("windSpeed", {}), slot)
            if isinstance(air, (int, float)):
                history[slot.hour] = {
                    "temperature": round(air * 1.8 + 32, 2),
                    "wind": f"{wind / 1.609344:.2f} mph" if isinstance(wind, (int, float)) else None,
                    "archivedForecast": True,
                }
    cover = [grid_value(grid.get("skyCover", {}), slot) for slot in targets]
    sky = [value for value in cover if isinstance(value, (int, float))]
    if not sky:
        return history, None
    cloud = sum(sky) / len(sky)
    return history, "Sunny" if cloud <= 15 else "Partly cloudy" if cloud <= 55 else "Cloudy"


def retain_today(days, saved_days, local_now, history, sky):
    date = local_now.date().isoformat()
    saved = next((day for day in saved_days if day["date"] == date), {})
    day = next((day for day in days if day["date"] == date), None)
    if day is None and (history or saved or sky):
        day = {"date": date}
        days.append(day)
        days.sort(key=lambda item: item["date"])
    if day is None:
        return
    for field in ("high", "dayWeather", "dayWeatherSource", "daySnow", "nightSnow"):
        if day.get(field) is None and saved.get(field) is not None:
            day[field] = saved[field]
    if not day.get("dayWeather") and sky:
        day["dayWeather"] = sky
        day["dayWeatherSource"] = "NWS daytime sky forecast"
    hours = (day.get("skiHours") or [MISSING_HOUR] * len(SKI_HOURS)).copy()
    saved_hours = saved.get("skiHours") or [MISSING_HOUR] * len(SKI_HOURS)
    for index, hour in enumerate(SKI_HOURS):
        if hour > local_now.hour:
            continue
        earlier = saved_hours[index]
        sample = history.get(hour)
        if sample and sample.get("observedAt"):
            hours[index] = sample
        elif earlier.get("observedAt"):
            hours[index] = earlier
        elif readings := sample or (earlier if earlier.get("temperature") is not None else hours[index]):
            if readings.get("temperature") is not None:
                hours[index] = {**readings, "archivedForecast": True}
    if any(hour.get("temperature") is not None for hour in hours):
        day["skiHours"] = hours


def forecast_days(rows, updated, ski_hours):
    # OpenSnow gives weekdays only. After local midnight the first row can
    # still be yesterday's night, which supplies today's overnight snow.
    # Anchor all rows to one week so a leading Friday never sends Saturday
    # a week beyond its NWS temperatures.
    first_date = updated.astimezone(ARIZONA).date() - timedelta(days=1)
    days = []
    for row in rows[:6]:
        if row.get("day") not in WEEKDAYS:
            continue
        offset = (WEEKDAYS.index(row["day"]) - first_date.weekday()) % 7
        date = (first_date + timedelta(days=offset)).isoformat()
        if days and date <= days[-1]["date"]:
            continue
        days.append({
            "date": date,
            "high": row.get("temp_max"),
            "low": row.get("temp_min"),
            "dayWeather": row.get("day_forecast"),
            "nightWeather": row.get("night_forecast"),
            "daySnow": snow_range(row, "day"),
            "nightSnow": snow_range(row, "night"),
            "skiHours": ski_hours.get(date),
        })
    if not days:
        raise ValueError("The resort weather file did not contain dated forecasts")
    return days


def forecast(force=False, previous=None):
    global _forecast, _forecast_at
    if not force and _forecast is not None and monotonic() - _forecast_at < 300:
        return _forecast
    headers = ["-H", "Cache-Control: no-cache"] if force else []
    started = datetime.now(timezone.utc)
    with ThreadPoolExecutor(max_workers=2) as pool:
        nws_request = pool.submit(nws_ski_hours, headers)
        history_request = pool.submit(today_ski_history, started, headers)
        result = run(
            ["curl", "-fLsS", "--max-time", "8", *headers, WEATHER_URL],
            capture_output=True, check=True, timeout=10,
        )
        ski_hours = nws_request.result()
        history, sky = history_request.result()
    weather = json.loads(result.stdout)
    if weather.get("weather_provider") != "Open Snow" or not weather.get("forecast"):
        raise ValueError("The resort weather file did not contain an OpenSnow forecast")

    checked = datetime.now(timezone.utc)
    updated = datetime.fromtimestamp(weather["time"] / 1000, timezone.utc)
    days = forecast_days(weather["forecast"], updated, ski_hours)
    retain_today(days, (previous or _forecast or {}).get("days", []), started.astimezone(ARIZONA), history, sky)
    _forecast = {
        "source": "OpenSnow",
        "sourceUrl": OPEN_SNOW_URL,
        "windChillSourceUrl": NWS_FORECAST_URL,
        "observationSourceUrl": NWS_STATION_URL,
        "elevationFeet": OPEN_SNOW_ELEVATION_FEET,
        "updatedAt": updated.isoformat(),
        "fetchedAt": checked.isoformat(),
        "current": {
            "date": updated.astimezone(ARIZONA).date().isoformat(),
            "weather": weather.get("current_weather"),
            "temperature": weather.get("current_temperature"),
            "wind": weather.get("wind"),
            "night": "/night/" in (weather.get("icon") or ""),
        },
        "days": days,
        "reportedSnow": reported_snow(weather),
        "mountainUpdateAt": resort_time(weather.get("todays_report_updated")),
        "hourly": [{"time": hour["time"], "temperature": hour.get("temp"), "weather": hour.get("details")}
                   for hour in (weather.get("hourly") or [])[:5]
                   if hour.get("time") and (hour.get("temp") is not None or hour.get("details"))],
    }
    _forecast_at = monotonic()
    return _forecast


def resort_time(value, zone=ARIZONA):
    try:
        return datetime.strptime(value, "%B %d, %Y %I:%M %p").replace(tzinfo=zone).isoformat()
    except (TypeError, ValueError):
        return None


def reported_snow(weather, zone=ARIZONA):
    table = weather.get("conditions_table") or {}
    if not table.get("conditions_table_live"):
        return None
    values = {}
    road = None
    for row in table.get("table") or []:
        field = SNOW_FIELDS.get(row.get("field_type"))
        value = row.get("value")
        if not isinstance(value, str) or value.strip() in {"", "—", "-", "N/A"}:
            continue
        if field:
            values[field] = value.strip().replace('"', "″").replace("”", "″")
        elif ROAD_NOTICE.search(f"{row.get('field_type')} {row.get('label')} {value}"):
            label = row.get("label") or row.get("field_type")
            road = f"{label} · {value.strip()}" if label else value.strip()
    if not values and not road:
        return None
    return {
        "values": values,
        "roadNotice": road,
        "updatedAt": resort_time(table.get("conditions_table_updated_at") or weather.get("conditions_table_updated"), zone),
    }


def snow_range(row, period):
    expected = row.get(f"{period}_precip_snow")
    low = row.get(f"{period}_precip_snow_min", expected)
    high = row.get(f"{period}_precip_snow_max", expected)
    return [low, high] if isinstance(low, (int, float)) and isinstance(high, (int, float)) else None
