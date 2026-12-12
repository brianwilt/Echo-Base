"""Build the GitHub Pages map and collect the two public conditions snapshots."""

from argparse import ArgumentParser
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime
import json
from pathlib import Path
from shutil import copytree, ignore_patterns
from urllib.error import URLError
from urllib.request import urlopen
from zoneinfo import ZoneInfo

from snowbowl import forecast, report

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


def collect(destination, name, base):
    previous = previous_snapshot(base, name)
    try:
        if name == "report":
            data = report(force=True)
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
    built_at = datetime.now(ZoneInfo("America/Phoenix"))
    build_label = f"Built {built_at:%b} {built_at.day}, {built_at.hour % 12 or 12}:{built_at:%M %p} AZ"
    index = args.output / "index.html"
    stamp = f'<time id="app-built-at" datetime="{built_at.isoformat()}">{build_label}</time>'
    html = index.read_text(encoding="utf-8").replace('<time id="app-built-at"></time>', stamp)
    index.write_text(html, encoding="utf-8")
    (args.output / "reload.html").write_text(html, encoding="utf-8")
    (args.output / ".nojekyll").touch()
    destination = args.output / "api"
    destination.mkdir()
    with ThreadPoolExecutor(max_workers=2) as pool:
        results = list(pool.map(
            lambda name: collect(destination, name, args.published_base.rstrip("/")),
            ("report", "forecast"),
        ))
    if not all(results):
        raise SystemExit("Could not populate both conditions snapshots. The existing deployment stays live.")


if __name__ == "__main__":
    main()
