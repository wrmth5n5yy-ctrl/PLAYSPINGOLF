# PLAYSPIN GOLF: progress record

Read this first in any new session. It says what is done, what is not, and how to build, test and ship.
Never redo a finished item. Add to the log at the bottom when you finish something.

## How to work on it
- Branch: `overhaul` (work), `main` (live). Cloudflare Workers Builds deploys `main` automatically to
  https://playspingolf.nrkhkw2y98.workers.dev/ (admin: `/admin`).
- Build: `cd engine && npm install` once, then `node build.mjs` from the repo root. `node build.mjs --check` fails if
  `public/index.html` is stale. Never edit `public/index.html` or `public/engine.js` by hand.
- Game source: `client/game/*.js` (32 files, one shared scope, joined in name order). `00-physics.js` opens the
  shared scope `(() => {` after the physics block, so edit inside files, never cut a file short.
- Engine source: `engine/src/` (Three.js r187). Props: `assets-src/props.py` (Blender, `bpy` 5.x) → `public/assets/props.glb`.
- Fonts: **Fredoka only**. The owner rejected every other font.

## Tests
- `node tests/swing-physics.mjs`: impact model. Checks pure-strike carries are unchanged (DR 250, 3W 225, 5I 190,
  7I 160, 9I 132, PW 110, SW 85), shape/face/path/strike effects, gear effect, and a 2,000-shot NaN sweep.
- Browser tests (headless Chrome with swiftshader, Playwright, page served by `python3 -m http.server` from `public/`):
  all six modes start and swing, physics sweep (510 shots across every course: no NaN, no stuck ball), camera modes,
  settings, swing-pad gestures. `window.__golf` exposes the hooks they use.
- `node tests/browser-modes.mjs [url] [shotDir]`: all six modes start and swing with no page errors (~1 min per mode).
- `node tests/surface-edges.mjs [url]`: the exact edge distances (`terrainFor.sd`) agree with `terrainFor` on holes from
  every course, the ball tees up on the tee box, tee heights are finite.
- `node tests/stats-profile.mjs [url] [shotDir]`: plays a 3-hole stroke round and range shots through the real flow,
  checks the lifetime statistics and renders every Profile & stats tab.
- Server flows (daily challenge, leaderboard, usernames, bans): `npx wrangler dev`.

## Done
| System | Where | Notes |
|---|---|---|
| Engine reconstructed as source, build pipeline | `engine/`, `build.mjs` | cache-busted `engine.js?v=` |
| Graphics presets Low/Medium/High/Ultra/Auto + hardware tier | `engine/src/quality.js` | Intel laptop GPUs start on Medium |
| Instanced grass, colour grading, GTAO on Ultra | `engine/src/grass.js`, `post.js` | bloom built but off |
| Heightfield terrain shared by physics + graphics | `02b-terrain.js` | bounce off terrain normal, slope roll, creep |
| Water following shorelines, tree LOD fixes | `engine/src/water.js`, `core.js` | |
| Camera modes: flyover, green view (B), free (F), hole-out orbit | `09b-camera-modes.js` | real-time dt |
| Audio: strike by club/quality, landing per surface, roll, ambience, volume | `07-audio.js` | |
| Settings: volume, sensitivity, grass, resolution, flyover | `14-ui.js` | saved in `sg2:set` |
| Scorecard Out/In | `16-rounds-flow.js` | |
| Blender props: rocks, shrubs, flower beds, tee markers, tee sign, bench, ball washer, golf cart, cart paths | `assets-src/props.py`, `engine/src/props.js` | |
| Christmas update, daily challenges, live leaderboard, usernames, bans, Road to Glory transfers/early graduation | worker + game | live |
| **Physically based impact model** (Dec 9) | `00-physics.js` `makeBall`, `impactProfile` | see below |
| Swing pad feedback: path arrow, face line, strike point; range face-vs-path chart | `18-swing-pad.js` `drawImpact` | |
| Sloping lies (uphill/downhill/ball above or below feet), in HUD, panel and aim preview | `00-physics.js`, `08-sims.js` `lieSlope` | |
| Crisp mown edges + first-cut band from signed-distance fields | `engine/src/edges.js`, ground shader in `core.js` | |
| **Profile & statistics screen** (Dec 10) | `30b-stats-profile.js`, `#prof` in `index.html` | menu button 📊 Profile & stats |
| **Course look** (Dec 10): real tee boxes, bunker lips + rake marks, exact edges, more tree species | see below | |

### Course look (Dec 10)
- Tee box: a 10 × 11 yd rounded rectangle lined up with the hole (`TEE`, `teeFrame`, `teeSD` in `02-course-geometry.js`),
  used by physics (`terrainFor`), the terrain (flat raised platform with a short bank, `02b-terrain.js`), the painted
  ground (cross-mown stripes, darker mown edge, sanded divots) and the grass blades. Was a radius-6 circle.
- Exact edges: `surfaceSD` (exposed as `terrainFor.sd`) gives true signed distances for short grass, green, fairway and
  sand in `terrainFor`'s precedence; `buildEdges` uses them for texels near any edge, so round greens, collars, bunkers
  and the tee have no half-yard stair steps. The edge texture's alpha is now the bunker distance. ~100 ms per hole load.
- Bunkers: crisp sand edge, a band of darker longer grass (the lip) outside, a cut-earth line and a shaded sand face
  under the lip inside, rake marks in swaths (colour + normal) that fade out with distance so they never shimmer.
### Profile & statistics (Dec 10)
- Main menu button **📊 Profile & stats** opens four tabs: Profile (name, Pass level, tokens earned, rounds, holes,
  average per 18 after 9+ holes, best 18, attributes, career line), Statistics (fairways, GIR, putts per hole, average
  and longest drive, holes in one, scoring / ball-striking / shot-shape bars, water and tree counts), Clubs (shots, average
  and longest carry on full swings, club speed, smash, pure %), Records (personal bests from the existing `sg2:best:*`
  keys, last 15 rounds, reset button).
- Lifetime numbers live in localStorage `sg3:stats` (separate from the save; this device only, not synced). Recorded by
  `statStart` (startRound), `statShot` (finishShot, all modes incl. range), `statHole` (holeOut), `statRound` (finalCard,
  once per round). Statistics start from zero for existing players (nothing was recorded before).
- Trees: species per tree (`TREE_SP`, `pickSpecies` in `core.js`, stable from its position). Broadleaf courses mix oak,
  ash and aspen (white bark, lighter crown); conifer courses add some aspen among the pines, with their own proportions.
  Medium/Low keep three species groups, so no extra draw calls there; High/Ultra get six. A course can limit species
  with `tree.sp` (cherry blossom keeps oak/ash only). Tree positions and hit radii unchanged.

### Impact model (swing mechanics)
The swing is turned into an impact, and the launch comes from the impact:
- Club speed = club's full-swing speed × √(power × lie) × tempo. Ball speed = club speed × smash factor.
- Per-club profile (`impactProfile`): smash (1.49 driver → 1.23 sand wedge), attack angle (+1.5° driver, down to −5°
  on wedges), how much the start line follows the face (85% driver, 75% irons), gear-effect strength (woods).
- Face angle (open/closed) from release point and timing; path (in-to-out/out-to-in) from the flick direction on the
  swing pad plus the draw/fade setting (the setting sets an intended face-to-path, start line stays on target).
- Dynamic loft and attack from the spin setting (more spin = steeper, more shaft lean) and strike height; an open face adds loft.
- Spin from spin loft; spin axis tilt from face-to-path over spin loft (draw/fade/hook/slice/push/pull fall out of it).
- Strike point: toe/heel from how much the downswing wobbles off a straight line; thin strikes from poor tempo.
  Off-centre and thin strikes lose smash; toe/heel strikes on woods add hook/slice spin (gear effect).
- Putter: face sets the start line (90% face), off-centre strikes lose speed.
- Pure, full, centred swings give exactly the old club distances, so the caddie, AI and course design stay calibrated.
- Shot panel shows shape, club speed, smash, face, path, face-to-path, attack, dynamic loft, spin axis, strike location.

## Not done yet (in priority order)
1. Menus: restructure the main menu (statistics and player profile screens are done). Needs the owner's direction on
   the layout first: it is the screen every player sees, and the run that built the stats screen left it as it was.
2. Player character swing animation tied to the impact numbers (needs a rigged model: build in Blender, export GLB).
3. Course look, next steps: fairway starts in a round cap right at the tee (a real course has rough/forward tees between),
   background forest (`Uv`) still uses one species, more conifer species (spruce/fir) would need new presets.
4. **Unreal desktop version** (owner chose this on Dec 9). Lives in `unreal/`. Done: `unreal/blender/build_holes.py` turns a
   terrain export of the web game (height + surface grids) into glTF holes; `unreal/PlaySpinGolf/` is a UE 5.8 project whose
   Python (`Content/Python/build_course.py`, auto-run on first open) builds one level per hole with sky, sun, fog and a
   player start. Holes 1-3 of Meadow exported. A copy is on the owner's PC in `Documents/PlaySpinGolf/Unreal`.
   NOT yet opened in Unreal, so the Python is untested there. Next: export the other holes (cloud can do it), better
   trees/grass materials, then gameplay in C++ once the owner installs Visual Studio 2022 (no compiler on the PC now).

## Decisions
- Keep it a browser game on Cloudflare; Three.js, not Unreal.
- Blender work runs in the cloud workspace (`/tmp/bvenv`, `bpy` from pip). The Blender MCP add-on is not installed
  in the owner's Blender 5.3.1, so local Blender control is limited to clicking its UI.
- Physics constants (`PH`) and club table are calibration anchors; change them only with the swing test updated.

## Known issues
- Dec 10 2026: course look + Profile & stats are on `overhaul` and every test passed, but this scheduled run was not
  permitted to push `main`, so they are NOT live yet. To deploy: fast-forward `main` to `overhaul` and push.
- Owner's PC: the Blender MCP add-on (needed for live Blender control) could not be installed: blender.org blocks automated
  downloads, and the PC's safety check refused starting a code-execution server from Blender's console. Use cloud Blender.
- Swiftshader tests run at ~5 fps, so timing-based tests need long waits.

## Log
- Dec 10 2026 (later): Profile & stats screen (profile, statistics, clubs, records tabs) with lifetime stats in
  `sg3:stats`; `tests/stats-profile.mjs`.
- Dec 10 2026: course look: rectangular raised tee boxes, exact stair-free edges, bunker lips + rake marks, oak/ash/aspen
  tree species; `tests/browser-modes.mjs`, `tests/surface-edges.mjs`.
- Dec 9 2026 (late): Unreal project scaffold + Blender-built holes 1-3; `window.__golf.terrainFor` test hook.
- Dec 9 2026 (night): swing pad feedback, sloping lies, crisp mown edges.
- Dec 9 2026: impact model, pad path/strike input, launch-monitor panel, `tests/swing-physics.mjs`, this file.
