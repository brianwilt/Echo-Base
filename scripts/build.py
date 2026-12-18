"""Build the GitHub Pages map and collect the resorts’ public conditions snapshots."""

from argparse import ArgumentParser
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime
import json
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


def previous_snapshot(base, name):
    if base:
        try:
            with urlopen(f"{base}/api/{name}.json", timeout=8) as response:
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


def collect(destination, name, base):
    previous = previous_snapshot(base, name)
    resort, _, kind = name.rpartition("/")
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
    except Exception as error:
        print(f"{name}: public upstream unavailable ({error})")
        if not previous:
            return False
        data = {**previous, "stale": True}
    if kind == "forecast" and resort not in mountains.POINTS and not data.get("stale"):
        extend_forecast(data, previous or {}, parkcity.UTAH if resort else ARIZONA)
    filename = destination / f"{name}.json"
    filename.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"{name}: {data['fetchedAt']}" + (" (saved)" if data.get("stale") else ""))
    return True


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=SOURCE / "dist")
    parser.add_argument("--published-base", default="")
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
    index.write_text(html, encoding="utf-8")
    (args.output / "reload.html").write_text(html, encoding="utf-8")
    (args.output / ".nojekyll").touch()
    destination = args.output / "api"
    snapshots = ["report", "forecast"]
    for resort in ("park-city", "vail", "deer-valley", *mountains.POINTS):
        (destination / resort).mkdir(parents=True)
        snapshots.extend([resort + "/report", resort + "/forecast"])
    with ThreadPoolExecutor(max_workers=4) as pool:
        results = list(pool.map(
            lambda name: collect(destination, name, args.published_base.rstrip("/")),
            snapshots,
        ))
    if not all(results):
        raise SystemExit("Could not populate all conditions snapshots. The existing deployment stays live.")


if __name__ == "__main__":
    main()
