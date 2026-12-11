# Map audit (December 2026)

Every hole of every course was generated exactly as a round makes it, plus closest-to-the-pin, long-drive, range and snow
variants, and checked in the running game. Repeat with the scripts in `tests/` (serve `public/` first):

| Script | What it checks |
|---|---|
| `tests/map-audit.mjs` | layout, terrain, water, decor, physics (tee shots, approaches, chips, putts read with the real break, dropped balls), and every camera (aim, flight frame by frame, flyover, green view, cup orbit) on all 391 holes |
| `tests/play-rounds.mjs` | plays every course from the first tee to the scorecard through the real round flow |
| `tests/props-collision.mjs` | balls rolled and flown at every cart, bench, ball washer, sign, rock and grandstand |
| `tests/map-render.mjs` | photographs holes in the real 3D engine (Medium) from the tee, beside the landing area and short of the green |
| `tests/memory.mjs` | heap and GPU object counts over repeated rounds |

## Result per course

Holes = 18 round holes + mode/snow variants. Mesh error = largest gap between the drawn ground and the ball's ground.
Putts = putts from all over each green that can be holed with the best read (break included).

| Course | Holes | Trees | Mesh error (yd) | Putts holeable | Played start to finish | Remaining audit notes |
|---|---|---|---|---|---|---|
| Meadow Links | 24 | 1890 | 0.000 | 322/322 | 18/18 | none |
| Desert Mesa | 23 | 1080 | 0.000 | 320/320 | 18/18 | none |
| Seaside Cliffs | 23 | 360 | 0.000 | 321/321 | 18/18 | none |
| Alpine Pines | 23 | 2700 | 0.000 | 322/322 | 18/18 | none |
| Autumn Ridge | 23 | 2250 | 0.000 | 319/319 | 18/18 | hole 4: aim camera at rough: camera inside a tree canopy; hole 15: aim camera at rough: camera inside a tree canopy |
| Magnolia National | 23 | 1260 | 0.000 | 320/320 | 18/18 | none |
| East Lake Classic | 23 | 1710 | 0.000 | 322/322 | 18/18 | none |
| Pebble Cliffs Links | 23 | 630 | 0.000 | 318/319 | 18/18 | hole 7: very steep fringe |
| Sawgrass Stadium | 23 | 1260 | 0.000 | 320/320 | 18/18 | none |
| Old Links Open | 23 | 90 | 0.000 | 320/320 | 18/18 | none |
| Sakura Gardens | 23 | 2331 | 0.000 | 322/322 | 18/18 | hole 3: aim camera at rough: camera inside a tree canopy; ctp 70: tee box not level |
| Obsidian Isle | 23 | 450 | 0.000 | 317/317 | 18/18 (crashed before the fix) | none |
| Palm Resort | 23 | 1260 | 0.000 | 322/322 | 18/18 | none |
| Highland Moor | 23 | 216 | 0.000 | 321/321 | 18/18 | none |
| Redwood Hollow | 23 | 3655 | 0.000 | 321/321 | 18/18 | hole 17: flight camera jumps (124 yd/s, 0.2 rad/s) |
| Aurora Fjords | 23 | 1620 | 0.000 | 322/322 | 18/18 | hole 2: cliff-like rough slope |
| North Pole Pines | 23 | 2520 | 0.000 | 320/320 | 18/18 | none |

Before the fixes the same audit reported over 6,000 problems (most of them the camera losing the ball behind trees and
the drawn ground not matching the ball's ground on every hole).

## What was wrong and what changed

- **Scenery covering the course.** The distant land mesh sat 2.5 yd below 0 under each hole; any hole lower than that
  (downhill holes, Alpine, Magnolia, Desert Mesa...) had tee boxes, greens, lakes and furniture hidden under it, so benches
  and signs looked sunk. The scenery now drops 40 yd under the hole and every hole fades to 0 at the edge of its own ground,
  so there is no step at the boundary.
- **Ball floating or sinking.** The ground mesh had a vertex every 1.2 yd while the ball used a 1-yd height map, up to
  0.5 yd apart at bunker lips and banks. The mesh now has a vertex on every height-map node with the same triangle split,
  and `hfAt` interpolates the same triangles: the drawn ground is the ball's ground (0.000 yd difference).
- **Putts not breaking the way the green looks.** Putts used a formula; the green surface had bunker lips and pond banks
  running into it. Putts now follow the green's actual surface, the surface is protected from lips and banks, and the
  caddie, green grid and break readout use the same slope.
- **Fringes, tees and banks.** The collar now sits flat on the green's plateau; banks widen to stay walkable whatever
  height they make up and run out long and gentle where the fairway feeds the green; tees are built last so nothing tilts
  them; very short holes keep green and tee at similar levels (no cliff between them); fairways steeper than a ball can
  stop on are relaxed; by the sea the land stays above the beach (Pebble Cliffs hole 5 had a 4-yd wall).
- **Water.** Lakes close enough for their banks to meet share a level; a lake's surface is lowered below all the dry
  ground the water mesh reaches and its bed re-carved, so water never floats above a green or bank; feature water is pushed
  off greens and fringes; par-3 ponds start past the fringe; finer water mesh for a smoother shoreline.
- **Objects.** Trees keep out of bunkers and their lips and stand on the lowest ground under their trunk; bunkers that
  ended up under water or on a green are removed; grandstands, crowds, tents and clubhouses are placed by their full
  footprint (never in bunkers, water, on fairways or through trees) and moved back from play rather than dropped; the
  cart path avoids trunks and bunkers and follows every yard of ground.
- **Ball physics.** Tree trunks, grandstands, crowds, tents, the clubhouse, carts, benches, ball washers, signs and rocks
  are solid: balls bounce off them and can never stop inside one. A low ball running into rising ground now lands instead
  of tunnelling under the slope.
- **Cameras.** Trees between the camera and the ball dissolve (dithered see-through), and leaves right at the lens fade,
  so the ball is never lost in foliage; the camera rises before passing through a canopy and climbs out smoothly; it lifts
  over rises that would hide the ball.
- **Crash.** Obsidian Isle crashed on loading (its theme has two tree colour sets, the sprite builder expected three):
  the course could not be played at all.
- **Other.** A round started during the boot screen now hides it; a hole whose texture was released is rebuilt instead
  of throwing; the build refuses to write a page whose game script does not parse.

## Known remaining items

- The few audit notes in the table: a camera that starts inside a canopy for its first frame (it climbs out over the
  next frames), one fringe bank on Pebble Cliffs hole 7 next to its feature water, a steep bank on Aurora Fjords hole 2 by
  a lake, a slightly sloped forward edge on one closest-to-the-pin tee.
- Close up and low over water, the shoreline still shows small steps.
- Performance was measured on the cloud machine's software renderer only. Hole terrain builds in about 0.2 s there; the
  ground mesh has about 40% more triangles than before. JS heap and GPU objects level off over repeated rounds.
