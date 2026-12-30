# Trail connectivity audit

This audit checks the complete 3D trail network, including closed trails. It ignores the current filters, grooming, lift status and neighboring resort previews. It is for finding map errors. Proximity does not establish safe access, open terrain, a legal crossing or a downhill route.

## First pass

Across 27 maps, 4,545 original line parts became 4,548. Another 160 placements were point markers. The original snapshot is commit e5f1884.

| Check | Before | After |
|---|---:|---:|
| Ends touching another trail line at map precision | 3,506 | 5,964 |
| Ends beyond both review thresholds | 967 | 939 |
| Parts with both ends flagged | 169 | 163 |
| Groups with no nearby terminal or lodge | 174 | 167 |
| Parts in those groups | 227 | 219 |

The exact-touch count includes small rounding and simplification fixes. Most were too small to see on a phone. A cluster can be a single part. Gaps and clusters overlap and should not be added together.

- [Counts by resort](counts.csv)
- [Review queue](review.csv) lists flagged endpoints and any remaining ends of isolated groups. Distances are horizontal metres to the nearest geometry, not suggestions for where to ski. Sort by isolated group size or gap to prioritize inspection. The original first and last point are called start and finish regardless of actual travel direction.
- [Repair history](repairs.csv) lists the changed endpoints, coordinates in the resort's local grid, and OpenStreetMap identifiers. For example, way/191557299 can be viewed at https://www.openstreetmap.org/way/191557299. A pipe separates multiple sources. Part numbers start at 1.

## How it works

Each endpoint is compared with every other trail polyline, including other parts of the same name. A gap requires more than 20 m to another line **and** more than 70 m to the nearest mapped terminal or lodge. These are screening tolerances for piste width, base plazas and approximate locations. Lodge proximity can hide a gap near a mid-mountain lodge. The graph joins parts through endpoints within 20 m of another line. A group is flagged if no part passes within 70 m of a terminal or lodge. Mid-line crossings alone never join paths. Lift cables, isolated symbols without a known station, park polygons, trail centers and list-only names do not make connections.

The checks are undirected. Two runs ending together can still lack a usable exit. Some hike-to, bowl and ski-out lines legitimately end away from other lines. Review the resort's current trail map, local signage and source geometry before making further edits. Never extend a line straight to its nearest neighbor based on a gap alone.

## Changes and evidence

The first pass compared Echo Base geometry with the detailed [OpenSkiMap](https://openskimap.org/) downhill data, © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) under ODbL 1.0, and the local elevation models. It preserved resort grades, filters and operating status. The source data may share ancestry with the original maps. These checks establish consistency with the mapped geometry, not independent on-site verification.

- **vertex** restores an original, shared junction on a simplified receiving line within 3.6 m. 1,520 of 2,391 such gaps were below one metre.
- **trace** follows a named source segment to its shared vertex. **retrace** replaces a line with the matching named way referenced by the prior trail guide, checking both junctions. These repaired 47 distinct existing runs. A negative length change means an overshoot was shortened.
- **add** supplies lines for three previously list-only trails. Both ends have shared source junctions. New and fully retraced lines use the local terrain model for estimated pitch and dimensions. Existing partial edits retain the original guide's measurements.
- **reverse** corrects three reversed parts where both the source direction and the elevation drop agreed. The coordinate is the corrected start.

For each trace, the prior gap is the distance to the nearest other trail before the repair, which might differ from the documented junction. Length changes are per edit for trace. For add and retrace the whole-line change appears on both endpoint rows, so count it only once.

## Repeat offline

Run `node scripts/audit_trails.mjs` to print the counts. After reviewing a geometry change, run `node scripts/audit_trails.mjs --write` and inspect the diff in counts.csv and review.csv. Record intentional changes to repaired junctions in repairs.csv. The scan generates diagnostics only and never edits the maps.

`npm test` checks the reports and the individual restored junctions before publication. The source traces were reviewed separately and are not downloaded by the tests or the app.
