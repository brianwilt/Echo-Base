"""Read and share a public resort widget response during a single build."""
from functools import lru_cache
import json
from threading import Lock
from urllib.parse import urlencode
from urllib.request import urlopen

_lock = Lock()


@lru_cache(maxsize=12)
def _load(slug):
    # Follow the public widget configuration at build time. Never publish the
    # widget configuration, request URL, or raw upstream payload.
    try:
        with urlopen(f"https://v4.mtnfeed.com/resorts/{slug}.json", timeout=12) as response:
            widget = json.load(response)
        ids = widget["resortIds"]
        if slug != "big-bear-mountain":
            ids = ids[:1]
        query = urlencode({"bearer_token": widget["bearerToken"], "resortId[]": ids}, doseq=True)
        with urlopen("https://mtnpowder.com/feed/v3.json?" + query, timeout=16) as response:
            return {r["Name"]: r for r in json.load(response)["Resorts"]}
    except Exception:
        raise ValueError(f"{slug} mountain report unavailable") from None


def feed(slug, name):
    with _lock:
        reports = _load(slug)
        if name not in reports:
            raise ValueError(f"{name} mountain report unavailable")
        return reports[name]
