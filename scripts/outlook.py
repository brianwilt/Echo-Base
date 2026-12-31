"""Append Open-Meteo ski days beyond the resort's own forecast."""
from datetime import datetime, timedelta
import json
from urllib.parse import parse_qs, urlencode, urlsplit
from urllib.request import urlopen
from urllib.error import HTTPError, URLError
from http.client import IncompleteRead
from time import sleep
from threading import Lock

from snowbowl import SKI_HOURS


model_requests = 0
_counter_lock = Lock()


def fetch_hourly(point_url, zone, elevation_feet):
    point = parse_qs(urlsplit(point_url).query)
    return hourly_at(point["lat"][0], point["lon"][0], zone, elevation_feet)


def hourly_at(lat, lon, zone, elevation_feet=None, past_days=5):
    global model_requests
    params = dict(latitude=lat, longitude=lon, past_days=past_days,
                  hourly="temperature_2m,wind_speed_10m,weather_code,snowfall",
                  timezone=zone.key, forecast_days=10, temperature_unit="fahrenheit",
                  wind_speed_unit="mph", precipitation_unit="inch")
    if elevation_feet:
        params["elevation"] = round(elevation_feet * 0.3048)
    url = "https://api.open-meteo.com/v1/forecast?" + urlencode(params)
    # Retry transient failures once. Never retry quotas or client errors.
    for attempt in range(2):
        try:
            with _counter_lock:
                model_requests += 1
            with urlopen(url, timeout=12) as response:
                data = json.load(response)
            break
        except (URLError, TimeoutError, ConnectionError, IncompleteRead) as error:
            if attempt or (isinstance(error, HTTPError) and error.code not in (502, 503, 504)):
                raise
            sleep(1)
    units = data["hourly_units"]
    if (units["temperature_2m"], units["wind_speed_10m"], units["snowfall"]) != ("°F", "mp/h", "inch"):
        raise ValueError("Unexpected hourly units")
    return data["hourly"]


def sky(codes, winds):
    if any(code >= 95 for code in codes):
        return "Thunderstorms"
    if any(71 <= code <= 77 or code in (85, 86) for code in codes):
        return "Snow"
    if any(code in (56, 57, 66, 67) for code in codes):
        return "Freezing rain"
    if any(51 <= code <= 65 or 80 <= code <= 82 for code in codes):
        return "Rain"
    if any(code in (45, 48) for code in codes):
        return "Fog"
    if any(wind >= 20 for wind in winds):
        return "Windy"
    if codes:
        return {0: "Sunny", 1: "Mostly sunny", 2: "Partly cloudy", 3: "Cloudy"}.get(
            max(codes, key=codes.count))


def reading(hourly, i):
    wind = hourly["wind_speed_10m"][i]
    return dict(temperature=hourly["temperature_2m"][i], wind=None if wind is None else f"{wind} mph")


def fill_missing_hours(days, hourly, now):
    index = {time: i for i, time in enumerate(hourly["time"])}
    for day in days:
        hours = list(day.get("skiHours") or [{}] * len(SKI_HOURS))
        for slot, hour in enumerate(SKI_HOURS):
            time = f"{day['date']}T{hour:02d}:00"
            if time not in index or hours[slot].get("temperature") is not None:
                continue
            sample = reading(hourly, index[time])
            if sample["temperature"] is not None:
                hours[slot] = dict(sample, model=True, archivedForecast=time <= now.isoformat()[:16])
        day["skiHours"] = hours


def recent_snow(hourly, now):
    """Five complete days ending at the most recent full hour, in inches."""
    # Open-Meteo timestamps are the ends of accumulation periods. Never
    # include future hours or turn gaps in the model history into zeroes.
    try:
        stop = hourly["time"].index(now.strftime("%Y-%m-%dT%H:00")) + 1
    except (KeyError, ValueError):
        return None
    if stop < 120:
        return None
    samples = hourly.get("snowfall", [])[stop-120:stop]
    if len(samples) != 120 or any(value is None or value < 0 for value in samples):
        return None
    return round(sum(samples), 3)


def model_days(hourly, dates):
    # Open-Meteo snow is the accumulation in the hour ending at each local time.
    # Use the same model for both sides of the 9 AM split, even on the first day.
    index = {time: i for i, time in enumerate(hourly["time"])}

    def snow(start, end):
        values = hourly["snowfall"][start+1:end+1]
        if not values or any(value is None or value < 0 for value in values):
            return None
        amount = round(sum(values), 4)
        return [amount, amount]

    result = []
    for date in dates:
        slots = [index[f"{date}T{hour:02d}:00"] for hour in SKI_HOURS]
        previous_close = index[f"{date - timedelta(days=1)}T16:00"]
        hours, codes, winds = [], [], []
        for i in slots:
            wind = hourly["wind_speed_10m"][i]
            code = hourly["weather_code"][i]
            if wind is not None:
                winds.append(wind)
            if code is not None:
                codes.append(code)
            hours.append(reading(hourly, i))
        if not any(hours[i]["temperature"] is not None for i in (0, 3, 7)):
            raise ValueError(f"No ski-hour temperatures for {date}")
        result.append(dict(date=date.isoformat(), extended=True, skiHours=hours,
                           dayWeather=sky(codes, winds), modelOvernight=snow(previous_close, slots[0]),
                           daySnow=snow(slots[0], slots[-1])))
    return result


def extend_forecast(data, previous, zone):
    now = datetime.now(zone)
    for key in ("days", "canyons"):
        if not data.get(key):
            continue
        last = max(day["date"] for day in data[key])
        dates = [now.date() + timedelta(days=i) for i in range(1, 10)]
        dates = [date for date in dates if date.isoformat() > last]
        if not dates and key != "days":
            continue
        point = data.get(key + "Nws") or data.get("windChillSourceUrl")
        stamp = key + "OutlookAt"
        try:
            hourly = fetch_hourly(point, zone, data.get("elevationFeet"))
            if key == "days":
                data["modelSnow5d"] = recent_snow(hourly, now)
            extended = model_days(hourly, dates)
            fill_missing_hours(data[key], hourly, now)
            data[key].extend(extended)
            data[stamp] = now.isoformat()
        except Exception as error:
            print(f"Open-Meteo unavailable for {point} ({error})")
            wanted = {date.isoformat() for date in dates}
            data[key].extend(day for day in previous.get(key, [])
                             if day.get("extended") and day["date"] in wanted)
            data[stamp] = previous.get(stamp)
            data[key + "OutlookSaved"] = True
