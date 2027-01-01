"""Build the GitHub Pages map and collect the resorts’ public conditions snapshots."""

from argparse import ArgumentParser
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime
from hashlib import sha256
import gzip
import json
import os
from time import monotonic
import outlook
import re
from pathlib import Path
from shutil import copytree, ignore_patterns
from urllib.error import URLError
from urllib.request import urlopen

import parkcity
import mountains
import deervalley
from outlook import extend_forecast
from snowbowl import ARIZONA, forecast, report

SOURCE = Path(__file__).resolve().parents[1]


RESORTS = ("snowbowl", "park-city", "vail", "deer-valley", *mountains.POINTS)


def snapshot_name(resort, kind):
    return kind if resort == "snowbowl" else f"{resort}/{kind}"


def previous_bundle(base):
    """One compressed copy of the public JSON instead of a request per file."""
    if base:
        try:
            with urlopen(f"{base}/api/conditions.gz?t={int(datetime.now().timestamp())}", timeout=15) as response:
                raw = response.read()
            data = json.loads(gzip.decompress(raw) if raw.startswith(b"\x1f\x8b") else raw)
            if isinstance(data.get("snapshots"), dict) and data.get("fullAt"):
                return data
        except (OSError, EOFError, ValueError, AttributeError):
            print("No prior conditions bundle available.")
    return {}


def previous_snapshot(base, name):
    if base:
        try:
            with urlopen(f"{base}/api/{name}.json?prior={int(datetime.now().timestamp() // 600)}", timeout=8) as response:
                data = json.load(response)
                if isinstance(data, dict) and data.get("fetchedAt"):
                    return data
        except (URLError, TimeoutError, ValueError):
            pass
    return None


PREVIEW_FIELDS = ("fetchedAt", "trails", "lifts", "parks", "alerts", "mountainUpdate")


def retain_ski_day(data, previous, zone=ARIZONA):
    """Keep the last in-hours map for this local date after lifts stop."""
    if not previous:
        return
    candidate = previous.get("skiDay") or previous
    now = datetime.fromisoformat(data["fetchedAt"]).astimezone(zone)
    then = datetime.fromisoformat(candidate["fetchedAt"]).astimezone(zone)
    if then.date() != now.date():
        return
    # Match the resort's stated ski hours, defaulting to 9 AM to 4 PM.
    hours = re.search(
        r"\blifts\b[^.!?]*?\b(?:open|operate|run)\s+from\s+(\d{1,2})(?::(\d{2}))?\s*a\.?m\.?\s*"
        r"(?:[-–—]|to)\s*(\d{1,2})(?::(\d{2}))?\s*p\.?m",
        " ".join(candidate.get("mountainUpdate", [])), re.I,
    )
    opens, closes = 9 * 60, 16 * 60
    if hours:
        opens = int(hours[1]) * 60 + int(hours[2] or 0)
        closes = (int(hours[3]) % 12 + 12) * 60 + int(hours[4] or 0)
    if opens <= then.hour * 60 + then.minute < closes <= now.hour * 60 + now.minute:
        data["skiDay"] = {k: candidate[k] for k in PREVIEW_FIELDS if k in candidate}


def retain_vail_day(data, previous):
    """Vail switches running lifts to Scheduled for tomorrow before 4 PM."""
    now = datetime.fromisoformat(data["fetchedAt"]).astimezone(parkcity.UTAH)
    if any(lift["status"] == "open" for lift in data["lifts"]):
        return
    closing = max((lift["closes"] for lift in data["lifts"]
                   if lift["status"] == "scheduled" and re.fullmatch(r"\d\d:\d\d", lift.get("closes") or "")),
                  default="16:00")
    if now.strftime("%H:%M") < closing:
        return
    # Only replay verified operations from this same local day. The packaged
    # report can supply the first preview when the first build is after close.
    for candidate in (previous.get("skiDay"), previous,
                      json.loads((SOURCE / "scripts/vail-saved/report.json").read_text())):
        if not candidate or not any(lift["status"] == "open" for lift in candidate["lifts"]):
            continue
        then = datetime.fromisoformat(candidate["fetchedAt"]).astimezone(parkcity.UTAH)
        if then.date() == now.date() and then <= now:
            data["skiDay"] = {k: candidate[k] for k in PREVIEW_FIELDS if k in candidate}
            return


def validate_snapshot(data, kind):
    """Reject partial or malformed responses before they replace a usable snapshot."""
    if datetime.fromisoformat(data["fetchedAt"]).tzinfo is None:
        raise ValueError("Missing snapshot time zone")
    required = ("trails", "lifts") if kind == "report" else ("days",)
    for field in required:
        rows = data.get(field)
        if not isinstance(rows, list) or not rows:
            raise ValueError(f"Empty {field}")
        for row in rows:
            if field == "days":
                datetime.fromisoformat(row["date"])
            elif not row.get("name") or not row.get("status"):
                raise ValueError(f"Invalid {field} row")
    if kind == "forecast" and not data.get("updatedAt"):
        raise ValueError("Missing forecast timestamp")
    if kind == "forecast" and "bear" in data:
        validate_snapshot(data["bear"], kind)


def refresh_slot(now):
    """Start of the current resort-local window. Catch up if a scheduled run was late."""
    hour = now.hour
    if hour < 8 or hour >= 20:
        hour = hour // 4 * 4
    else:
        hour = min(hour, 17)
    return now.replace(hour=hour, minute=0, second=0, microsecond=0)


def forecast_window(resort, now):
    """Spread the new catalog forecasts across four hourly builds.

    Always turn over at local midnight, even when it falls between slots.
    Live operations and the forecasts driving hold alerts retain hourly checks.
    """
    if resort not in mountains.DESTINATIONS:
        return refresh_slot(now)
    offset = sha256(resort.encode()).digest()[0] % 4
    hour = max(0, now.hour - (now.hour - offset) % 4)
    return now.replace(hour=hour, minute=0, second=0, microsecond=0)


def already_checked(previous, kind, now, resort=None):
    if not previous or previous.get("stale"):
        return False
    try:
        validate_snapshot(previous, kind)
        # A resort's own report time can lag hours behind a successful request.
        stamp = datetime.fromisoformat(previous["checkedAt"])
        start = forecast_window(resort, now) if kind == "forecast" else refresh_slot(now)
        if kind == "report" and now.hour >= 18:
            # During night skiing keep checking through the first closing update.
            # Ignore lifts already closed for the day and missing or malformed hours.
            for lift in previous["lifts"]:
                closes = lift.get("closes") or ""
                if (lift["status"] in ("open", "scheduled", "on-hold", "delayed")
                        and re.fullmatch(r"(?:[01]\d|2[0-3]):[0-5]\d", closes)
                        and closes > "17:00"):
                    closing_hour = min(23, int(closes[:2]) + (closes[3:] != "00"))
                    start = max(start, start.replace(hour=min(now.hour, closing_hour)))
        return start <= stamp <= now
    except (ValueError, TypeError, KeyError):
        return False


def collect(destination, name, base, at=None, prior=None, force=False):
    resort, _, kind = name.rpartition("/")
    # Map-only reports are a local catalog. No reason to download yesterday's copy.
    static = resort in mountains.MAP_ONLY
    previous = (prior or {}).get(name)
    if static and kind == "report":
        previous = None
    elif not previous and not (static and prior):
        # The preceding release has no individual file for a new map.
        previous = previous_snapshot(base, name)
    # Older deployments only covered one of Aspen Snowmass’s four mountains.
    if resort == "snowmass" and previous and ("areas" if kind == "forecast" else "areaUpdates") not in previous:
        previous = None
    zone = mountains.zone(resort) if resort else ARIZONA
    now = (at or datetime.now(ARIZONA)).astimezone(zone)
    if not force and already_checked(previous, kind, now, resort):
        # Keep the actual timestamps for the app, the picker and the health check.
        (destination / f"{name}.json").write_text(json.dumps(previous, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
        return True
    if not previous and resort:
        # The first deployment has no previous snapshot. Keep the original
        # timestamp and stale flag if the resort is temporarily unavailable.
        previous = json.loads((SOURCE / "scripts" / (resort + "-saved") / (kind+".json")).read_text())
    try:
        if resort in mountains.POINTS:
            if kind == "report":
                data = mountains.report(resort, previous)
                retain_ski_day(data, previous, mountains.zone(resort))
            else:
                data = mountains.forecast(resort, previous)
        elif resort:
            if resort == "deer-valley":
                data = deervalley.report(previous) if kind == "report" else deervalley.forecast(previous)
            else:
                read = parkcity.report if kind == "report" else parkcity.forecast
                data = read(previous, vail=resort == "vail")
            if name == "vail/report":
                retain_vail_day(data, previous)
            elif kind == "report":
                retain_ski_day(data, previous, parkcity.UTAH)
        elif name == "report":
            data = report(force=True)
            retain_ski_day(data, previous)
            if data["alerts"] is None and previous and previous.get("alerts") is not None:
                data["alerts"] = previous["alerts"]
                data["alertsSaved"] = True
        else:
            data = forecast(force=True, previous=previous)
        validate_snapshot(data, kind)
    except Exception as error:
        print(f"{name}: public upstream unavailable ({type(error).__name__})")
        if not previous:
            return False
        data = {**previous, "stale": True}
        print(f"::warning::{name} unavailable. Keeping the last known snapshot.")
    if kind == "report":
        packaged = None
        if resort and "operatedLifts" not in (previous or {}):
            packaged = json.loads((SOURCE / "scripts" / (resort + "-saved") / "report.json").read_text())
        remember_lifts(data, previous, zone, packaged)
    if kind == "forecast" and resort not in mountains.POINTS and not data.get("stale"):
        extend_forecast(data, previous or {}, parkcity.UTAH if resort else ARIZONA)
    # Neither the fallback nor post-processing may publish a broken document.
    validate_snapshot(data, kind)
    if not data.get("stale"):
        data["checkedAt"] = datetime.now(ARIZONA).isoformat()
    filename = destination / f"{name}.json"
    filename.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"{name}: {data['fetchedAt']}" + (" (saved)" if data.get("stale") else ""))
    return True


def open_lift_names(operations, at):
    """Count only confirmed openings, respecting overrides at observation time."""
    alerts = [a for a in operations.get("alerts") or []
              if not a.get("expiresAt") or datetime.fromisoformat(a["expiresAt"]) > at]
    names = set()
    for lift in operations["lifts"]:
        if lift.get("status") == "closed":
            continue
        key = re.sub("[^a-z0-9]", "", lift["name"].lower())
        override = next((a["lifts"][key] for a in alerts if (a.get("lifts") or {}).get(key)), None)
        if (override or lift.get("status")) == "open":
            names.add(lift["name"])
    return names


def remember_lifts(report, previous, zone, packaged=None):
    """Accumulate distinct lifts for the picker without changing live statuses."""
    stamp = datetime.fromisoformat(report["fetchedAt"]).astimezone(zone)
    names = open_lift_names(report, stamp)
    names.update(report.get("operatedLifts", []))
    # The prior publication carries the running set. On migration or first
    # install, the preview and packaged report can supply earlier observations.
    for source in (previous, report.get("skiDay"), (previous or {}).get("skiDay"), packaged):
        if not source or not source.get("fetchedAt"):
            continue
        observed = datetime.fromisoformat(source["fetchedAt"]).astimezone(zone)
        if observed.date() == stamp.date() and observed <= stamp:
            names.update(source.get("operatedLifts", []))
            names.update(open_lift_names(source, observed))
    report["operatedLifts"] = sorted(names.intersection(lift["name"] for lift in report["lifts"]))


def resort_stats(operations, weather, now, zone=None):
    """Summarize the ski day. Live lift rows remain separate on the map."""
    lifts = operations["lifts"]
    operated = operations.get("operatedLifts")
    if operated is None:
        operated = open_lift_names(operations, now)
    count = None if operations.get("mapOnly") or operations.get("planDate") else len(operated)
    if zone and datetime.fromisoformat(operations["fetchedAt"]).astimezone(zone).date() < now.astimezone(zone).date():
        count = None  # A failed refresh must not describe yesterday’s lifts as today’s.
    totals = (weather.get("reportedSnow") or {}).get("values") or {}
    if weather.get("bear"):
        # Never sum snowfall across sites or present one mountain's readings as both.
        other = weather["bear"]
        bear_totals = (other.get("reportedSnow") or {}).get("values") or {}
        totals = {k: v for k, v in totals.items() if v == bear_totals.get(k)}
        if weather.get("modelSnow5d") != other.get("modelSnow5d"):
            weather = {**weather, "modelSnow5d": None}
    return dict(open=count, total=len(lifts), base=totals.get("base"),
                reportChecked=operations.get("checkedAt", operations.get("fetchedAt")),
                forecastChecked=weather.get("checkedAt", weather.get("fetchedAt")),
                reportSaved=bool(operations.get("stale")),
                forecastSaved=bool(weather.get("stale")),
                last24=totals.get("last24"), last7=totals.get("last7"), modelSnow5d=weather.get("modelSnow5d"),
                stale=bool(operations.get("stale") or weather.get("stale")))


def map_revisions(output, resorts):
    versions = {}
    for resort in resorts:
        folder = output / 'assets'
        if resort != 'snowbowl':
            folder /= resort
        digest = sha256()
        for file in ('features.json', 'catalog.json', 'notes.json', 'routes.json', 'peaks.bin',
                     'forest.bin', 'peaks.webp', 'snowbowl.webp' if resort == 'snowbowl' else 'local.webp'):
            digest.update(sha256((folder / file).read_bytes()).digest())
        versions[resort] = digest.hexdigest()[:16]
    return json.dumps(versions, sort_keys=True, separators=(',', ':'))


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=SOURCE / "dist")
    parser.add_argument("--published-base", default="")
    parser.add_argument("--prepared", type=Path, help="Validated operations-only refresh from watch.py")
    args = parser.parse_args()
    # A new build directory contains only the public site assets and generated JSON.
    # Retain the painted map sources in the repository only.
    copytree(SOURCE / "public", args.output, ignore=ignore_patterns(
        "terrain.webp", "terrain-overlay.webp", "terrain-surround.webp",
        "snowbowl-terrain-original.jpg", "snowbowl-markings.svg",
    ))
    built_at = datetime.now(ARIZONA)
    build_label = f"Built {built_at:%b} {built_at.day}, {built_at.hour % 12 or 12}:{built_at:%M %p} AZ"
    index = args.output / "index.html"
    stamp = f'<time id="app-built-at" datetime="{built_at.isoformat()}">{build_label}</time>'
    html = index.read_text(encoding="utf-8").replace('<time id="app-built-at"></time>', stamp)
    (args.output / ".nojekyll").touch()
    destination = args.output / "api"
    snapshots = ["report", "forecast"]
    resorts = RESORTS[1:]
    for resort in resorts:
        (destination / resort).mkdir(parents=True)
        snapshots.extend([resort + "/report", resort + "/forecast"])
    revisions = map_revisions(args.output, ('snowbowl', *resorts))
    html = html.replace('id="map-revisions">{}', 'id="map-revisions">' + revisions)
    # A terrain change refreshes the cached index, a conditions update does not.
    worker = args.output / "sw.js"
    worker.write_text(worker.read_text().replace("/*map-hash*/", sha256(revisions.encode()).hexdigest()[:12]))
    started = monotonic()
    base = args.published_base.rstrip("/")
    if args.prepared:
        bundle = json.loads(args.prepared.read_text())
        full_at = bundle["fullAt"]
        for name in snapshots:
            snapshot = bundle["snapshots"][name]
            validate_snapshot(snapshot, name.rpartition("/")[2])
            (destination / f"{name}.json").write_text(json.dumps(snapshot, ensure_ascii=False, separators=(",", ":")))
    else:
        full_at = built_at.isoformat()
        prior = previous_bundle(base).get("snapshots")
        with ThreadPoolExecutor(max_workers=4) as pool:
            if not all(pool.map(lambda name: collect(destination, name, base, built_at, prior), snapshots)):
                raise SystemExit("Could not populate conditions. The existing deployment stays live.")
    seconds = round(monotonic() - started)
    requests = outlook.model_requests
    summary = (f"Prepared conditions for {len(resorts)+1} maps in {seconds}s with 4 workers. "
               f"Made {requests} Open-Meteo HTTP requests including retries. "
               f"The entire build job has an 8-minute limit.")
    print(summary)
    if path := os.environ.get("GITHUB_STEP_SUMMARY"):
        with open(path, "a", encoding="utf-8") as output:
            print(summary, file=output)
    if seconds >= 300 or requests >= 150:
        print("::warning::Check refresh headroom. " + summary)
    # Only public report and forecast documents go into the next run's input.
    bundle = dict(fullAt=full_at, snapshots={
        name: json.loads((destination / f"{name}.json").read_text()) for name in snapshots})
    (destination / "conditions.gz").write_bytes(gzip.compress(
        json.dumps(bundle, separators=(",", ":"), ensure_ascii=False).encode(), compresslevel=4))

    # The installed app has all rows even before the first offline picker open.
    # Online, just this small file needs refreshing for the entire resort list.
    rows = {}
    for resort in ("snowbowl", *resorts):
        folder = destination if resort == "snowbowl" else destination / resort
        rows[resort] = resort_stats(json.loads((folder / "report.json").read_text()),
                                    json.loads((folder / "forecast.json").read_text()), built_at,
                                    ARIZONA if resort == "snowbowl" else mountains.zone(resort))
    summary = json.dumps(dict(fetchedAt=built_at.isoformat(), fullAt=full_at, resorts=rows), separators=(",", ":"))
    (destination / "resorts.json").write_text(summary, encoding="utf-8")
    html = html.replace('id="resort-snapshot">{}', 'id="resort-snapshot">' + summary.replace("<", r"\u003c"))
    index.write_text(html, encoding="utf-8")
    (args.output / "reload.html").write_text(html, encoding="utf-8")


if __name__ == "__main__":
    main()
