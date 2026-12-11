# Echo Base

Echo Base is an offline-friendly ski map for Arizona Snowbowl. Terrain artwork is credited to Arizona Snowbowl. Conditions are collected from the public Snowbowl resort report, its OpenSnow forecast feed, and the National Weather Service.

GitHub Pages serves the app and read-only conditions snapshots. A workflow on standard public runners refreshes the snapshots roughly every 10 minutes during ski hours and hourly otherwise, subject to GitHub scheduling. Pull-to-refresh loads the latest published snapshot. GitHub can pause scheduled workflows in public repositories after 60 days without repository activity.

To build locally, run `python3 scripts/build.py` from a clean checkout and serve `dist/` with a static server. The build requires Python 3 and curl. No application credentials or secrets are required.
