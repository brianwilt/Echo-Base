"""Quarter-hour operations checks using only the last published forecast."""
from concurrent.futures import ThreadPoolExecutor
from datetime import date, datetime, timedelta
import json
import os
from pathlib import Path
import re
import sys
from tempfile import TemporaryDirectory

from build import ARIZONA, RESORTS, collect, mountains, previous_bundle, snapshot_name


def storm(weather, day):
    days = weather.get("days", [])
    today = next((row for row in days if row["date"] == day), {})
    if not today:
        return False
    for hour in today.get("skiHours") or []:
        wind = str((hour or {}).get("wind") or "")
        if any(float(speed) >= 25 for speed in re.findall(r"\d+(?:\.\d+)?", wind)):
            return True

    def upper(values):
        return max((v for v in values or [] if isinstance(v, (float, int))), default=0)

    yesterday = (date.fromisoformat(day) - timedelta(days=1)).isoformat()
    prior = next((row for row in days if row["date"] == yesterday), {})
    overnight = today.get("overnight") or today.get("modelOvernight") or prior.get("nightSnow")
    return upper(today.get("daySnow")) + upper(overnight) >= 6


def watching(report, weather, now):
    """Do not mistake routine nightly shutdown or seasonal closures for a disruption."""
    if report.get("mapOnly") or now.hour < 8:
        return False
    day = now.date().isoformat()
    lifts = report["lifts"]
    clock = now.strftime("%H:%M")
    active = [lift for lift in lifts if (lift.get("closes") or "16:00") > clock]
    if not active:
        return False
    if any(lift["status"] in ("on-hold", "delayed") for lift in active):
        return True
    if datetime.fromisoformat(report["fetchedAt"]).astimezone(now.tzinfo).date() == now.date():
        ran = set(report.get("operatedLifts", []))
        if any(lift["name"] in ran and lift["status"] == "closed" for lift in active):
            return True
    for alert in report.get("alerts") or []:
        if alert.get("expiresAt") and datetime.fromisoformat(alert["expiresAt"]) <= now:
            continue
        if alert.get("lifts") or re.search(r"\b(high wind|wind hold|wind advisory|blizzard|winter storm|snow squall)", alert.get("title") or "", re.I):
            return True
    return storm(weather, day) or storm(weather.get("bear") or {}, day)


def operations(data):
    # Ignore source timestamps, normal queue fluctuations and other cosmetic changes.
    return (sorted((item["name"], item["status"]) for item in data["lifts"]),
            sorted((item["name"], item["status"], bool(item.get("groomed"))) for item in data["trails"]),
            sorted((a.get("title") or "", a.get("text") or "", sorted((a.get("lifts") or {}).items()))
                   for a in data.get("alerts") or []))


def update(bundle, now, destination):
    snapshots = bundle["snapshots"]
    targets = []
    for resort in RESORTS:
        if resort in mountains.MAP_ONLY:
            continue
        key = snapshot_name(resort, "report")
        report = snapshots[key]
        # Delayed cron runs can land together. Avoid a second hit within ten minutes.
        if report.get("checkedAt") and (now - datetime.fromisoformat(report["checkedAt"])).total_seconds() < 600:
            continue
        zone = ARIZONA if resort == "snowbowl" else mountains.zone(resort)
        if watching(report, snapshots[snapshot_name(resort, "forecast")], now.astimezone(zone)):
            targets.append(key)

    def check(name):
        path = destination / f"{name}.json"
        path.parent.mkdir(exist_ok=True)
        collect(destination, name, "", now, snapshots, force=True)
        result = json.loads(path.read_text())
        if result.get("stale"):
            print(f"::warning::{name} quick check unavailable. Retaining last successful report.")
            return False
        changed = operations(result) != operations(snapshots[name])
        snapshots[name] = result
        return changed

    with ThreadPoolExecutor(max_workers=4) as pool:
        changes = sum(pool.map(check, targets))
    message = f"Checked {len(targets)} operations reports. {changes} changed. No forecast requests."
    print(message)
    if path := os.environ.get("GITHUB_STEP_SUMMARY"):
        with open(path, "a") as output:
            print(message, file=output)
    return changes > 0


def main(base, output):
    bundle = previous_bundle(base)
    now = datetime.now(ARIZONA)
    # Never replace the hourly publication with a previous release or an incomplete set.
    if not bundle or any(snapshot_name(r, k) not in bundle["snapshots"]
                         for r in RESORTS for k in ("report", "forecast")):
        print("Waiting for a complete hourly publication.")
        return
    if (now - datetime.fromisoformat(bundle["fullAt"])).total_seconds() > 90 * 60:
        print("Hourly publication overdue. Leaving recovery to the monitor.")
        return
    with TemporaryDirectory() as tmp:
        if update(bundle, now, Path(tmp)):
            output.write_text(json.dumps(bundle, separators=(",", ":"), ensure_ascii=False))
            with open(os.environ["GITHUB_OUTPUT"], "a") as stream:
                print("changed=true", file=stream)


if __name__ == "__main__":
    main(sys.argv[1], Path(sys.argv[2]))
