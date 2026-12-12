# Echo Base

Echo Base is an offline-friendly ski map for Arizona Snowbowl. Terrain artwork is credited to Arizona Snowbowl. Conditions are collected from the public Snowbowl resort report, its OpenSnow forecast feed, and the National Weather Service.

GitHub Pages serves the app and read-only conditions snapshots. A workflow on standard public runners refreshes the snapshots roughly every 10 minutes during ski hours and hourly otherwise, subject to GitHub scheduling. Pull-to-refresh loads the latest published snapshot. GitHub can pause scheduled workflows in public repositories after 60 days without repository activity.

To build locally, run `python3 scripts/build.py` from a clean checkout and serve `dist/` with a static server. The build requires Python 3 and curl. No application credentials or secrets are required.

## Offline 3D map

The app opens directly in 3D and requires WebGL 2 for the map. List, Conditions and Cameras can still open if terrain loading fails. After the first successful online installation, the map and saved reports work offline. Live video requires a connection.

The painted 2D map is archived in the source tree. The published build excludes its images and has no view switch. To work on it locally, serve `public/` and remove `is-terrain-3d` from the board in your local copy of `index.html`. Both renderers use the same feature and status data.

The terrain uses USGS 3DEP elevations and USDA NAIP aerial imagery from The National Map. The snow cover is simulated for illustration and does not represent current conditions. Run `python3 scripts/terrain_mesh.py` with NumPy, SciPy and Pillow to rebuild the committed height field and aerial textures. Run `python3 scripts/forest.py` afterward to rebuild the illustrative [forest positions](public/assets/forest.bin) from the cached NAIP texture, elevation grid and ODbL route data below. This file uses signed little-endian 16-bit east/north pairs in metres and is shared under the same ODbL license. Individual trees, lodge shapes, heights and lighting are artistic estimates. The site uses WebGL 2 and makes no runtime requests to a map service.

[3D route data](public/assets/routes.json) © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) via [Steep Seeker](https://steepseeker.com/), with local estimates, available under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Coordinates are metres east and north of the file's longitude/latitude origin, using 90,880 m and 110,946 m per degree respectively. The estimated list identifies added or approximated locations. All routes are illustrative. Follow posted signs on the mountain.

In 3D, drag to pan, pinch to zoom, slide two fingers vertically to tilt, and twist to rotate. Shift-drag or right-drag orbits on desktop. The yellow outline uses [OpenStreetMap winter sports area 956148607](https://www.openstreetmap.org/way/956148607). The outline is adjusted around the mapped upper bowls, Rustler, Tinhorn and Bambi. It is an illustration of the trail area. Check posted resort boundaries and closures. Park footprints are approximate and use the same status logic as the 2D map.
