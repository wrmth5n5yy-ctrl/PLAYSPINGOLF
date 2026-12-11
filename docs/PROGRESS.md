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
- `node tests/golfer-swing.mjs [url] [shotDir]`: the 3D golfer in a real tap swing and a real swing-pad drag (address,
  backswing follows the meter/pad, downswing, finish, set-up at the next ball, Golfer: Hide setting, outfit).
- `node tests/golfer-poses.mjs [url] [shotDir] [clubs]`: poses the golfer at fixed phases (`window.__golferPh`) per club,
  face-on and down-the-line screenshots; the club sole must be within 4 cm of the ball at address and impact.
- `node tests/menu-layout.mjs [url] [shotDir]`: main menu on desktop and phone sizes (TEE OFF on screen, tiles, summary,
  folded sections, starting a round).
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
| **Main menu restructure** (Dec 10) | `client/index.html` `#menu`, `client/css/zz-menu.css`, `15-menu.js` | see below |
| **Forward tees, fairway starts out in front, spruce/fir, species in the background forest** (Dec 10) | see below | |
| **Unreal: all 18 Meadow holes, textured ground, better trees** (Dec 10) | `unreal/blender/*`, `unreal/PlaySpinGolf/Import` | see below |
| **3D golfer with a swing driven by the shot** (Dec 10) | `assets-src/golfer.py`, `engine/src/golfer.js` | see below; Settings → Golfer: Show/Hide |

### Main menu (Dec 10)
- Header with Pro Shop / Fairway Pass / Profile & stats on the right; "Play" tiles for Daily Challenge, Career, Road to
  Glory and Play with friends; quick round: mode cards (one row on desktop), course cards, holes / CPU / assist;
  Conditions, Difficulty and Settings fold away (`<details>`, summary shows the current choice); a TEE OFF bar that
  stays on screen while scrolling, with a summary ("Stroke Play · Meadow Links · 9 holes · Normal") and the best record.
  Every button keeps its old id, so all existing handlers work. `tests/menu-layout.mjs` (desktop + phone).
### Course look, part 2 (Dec 10)
- Forward tee: a 7 × 7 yd box 13.5-20.5 yd ahead of the back tee (`TEE2`, `teeBoxSD` in `02-course-geometry.js`), its own
  raised level in `02b-terrain.js`, painted like the back tee. Not on the range.
- Fairway starts out in front of the tees: `fwPath(h)` trims the hole path by `FW0(h)` (42 yd on par 4/5, half the hole on
  par 3) with a rounded start; rough between the tees and the fairway. Used by `terrainFor`, `surfaceSD`, the painted
  ground and the terrain blend. Cart path, trees and props still follow the full path.
- Trees: spruce and fir presets made from the pine preset (`sp.Spruce`, `sp.Fir` in `core.js`) added to conifer
  courses on High/Ultra (Medium/Low unchanged). The background forest (`Uv`) now uses the same species mix (pale aspens,
  broadleaves among conifers, slim/tall outlines), with no extra draw calls on Medium.
### Unreal holes (Dec 10)
- `unreal/blender/dump_course.mjs <dir> [course] [holes] [step]` exports heights, surfaces, ponds, trees, pin and the web
  game's painted ground (JPEG) via `window.__golf` (now also exposes `buildTexture`, `courseHoles`).
- `build_holes.py`: terrain textured with that painted ground (crisp edges at any mesh density), decimated to 35%;
  broadleaf trees as three-blob crowns (stacked cones on conifer courses); flag, cup, tee markers; writes `holes.json`.
- All 18 Meadow holes exported to `unreal/PlaySpinGolf/Import` (~0.5-1.2 MB each, replaces the first three).

### 3D golfer (Dec 10)
- Model: `assets-src/golfer.py` (Blender, `bpy`) builds a stylised golfer (17-bone rig, ~7k triangles, one skinned mesh)
  and five club heads (driver, wood, iron, wedge, putter) + shaft + grip → `public/assets/golfer.glb` (460 KB). Materials
  `tint_*` / `hat_*` are recoloured from the apparel the player wears (polo, collar, trousers or shorts, shoes, glove,
  cap / visor / bucket hat, skin tone).
- Swing: no baked animation. `engine/src/golfer.js` solves the pose every frame (torso turn/tilt/side-bend, two-bone IK
  for arms and legs, hands set by the club's frame, club in a per-club swing plane). Backswing follows the meter or the
  swing pad (half pull = half swing); downswing hips first with late wrist release; the follow-through length comes from
  power, its speed from tempo, the exit direction from club path, hand roll from face angle, and Okay/Mishit strikes
  wobble out of the finish. Feet are planted on the terrain; per-club length, lie/plane, stance width, ball position and
  spine tilt; putts are a shoulder-rock pendulum. The club sole is placed on the ball at address and impact (< 1 cm).
- Client: `golfer3()` in `11-classic-renderer.js` passes state/meter/aim/club; `doSwing` records `S.swingFx`
  (power, face, path, strike quality, tempo). Setting `S.golferOn` saved in `sg2:set`. Not drawn in Classic graphics.
- Note: an older 3D golfer was removed at the owner's request before the overhaul (ROADMAP stage 6). This one is new;
  players can hide it in Settings.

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


### Unreal status (Dec 10, late morning)
- Builds and plays in UE 5.8 on the owner's PC (`Documents/PlaySpinGolf/Unreal/PlaySpinGolf`); `.uproject` is now associated
  with Unreal, so double-clicking it opens the project. To force a full C++ rebuild with the editor closed, append
  `-stale` to `BuildId` in `Binaries/Win64/UnrealEditor.modules`; reopening then prompts "rebuild?" (Live Coding cannot
  safely change struct layouts: it crashed in PSGHUD after FClub gained a field).
- Verified in game: full drive (156 mph / 1.49 smash / 11 deg / 2,583 rpm), tree knock-downs, camera collision, putting on
  slope physics (9 yd putt holed), hole-out message, Enter to the next hole, round score carried, wind/air/firmness HUD.
- Written, compiled and unit-checked off-device (`/tmp/phystest` style mock: g++ -Wshadow, carries within 0.3 yd), NOT yet
  confirmed in the editor after the last rebuild: wind + air density + firmness in the physics, deep rough (rough >6 yd
  from short grass), 14-club bag (DR 3W 4H 5I 6I 7I 8I 9I PW GW SW LW PT; V fitted to carries 250-70), wind-aware club
  pick, P/O test keys (editor only), "1 stroke" wording.
- Rebuild was in progress (clicked Yes on "rebuild modules") when the device disconnected.

### Visual target (owner's reference board: docs/reference/visual_target_board.png)
Golden-hour light with long shadows and sun flare through tall pines, soft haze in the trees, glassy ponds reflecting
sky and treeline, raked bunker sand with defined lips, tight mown stripes and crisp fairway/rough edges, cart paths,
clubhouse at dusk. Plan, in order:
1. `Content/Python/look_dev.py` (written, NOT yet run): golden-hour sun (13 deg, 4300 K, light shafts), volumetric fog,
   real-time sky light, unbound post-process (histogram exposure, bloom, vignette, warm white balance, AO, Lumen
   quality), reflective rippled water material `M_PSG_Water` using `Import/Textures/T_PSG_WaterRipples_N.png`.
   Also `build_course.fix_materials()` marks course materials for Nanite (SM6 is on; without the flag the default
   material shows in game). Run: `py import importlib, build_course, look_dev; build_course.fix_materials(); look_dev.apply_all()`
2. Pines: DONE in Blender (`unreal/blender/pines.py`, 3 variants ~4.6k tris, wired into `build_holes.py`: 70% pine /
   30% broadleaf). 18 holes rebuilt in `Import/Pines/` (copied to the owner's PC Dec 10 11:16); `build_course.py` prefers
   `Import/Pines` and clears `/Game/Holes/HoleN` before importing. NOT yet re-imported in Unreal: run
   `py import importlib, build_course, look_dev; importlib.reload(build_course); build_course.build_all(); look_dev.apply_all()`
   (build_all ends with fix_materials). The C++ build with wind/clubs/deep rough IS on the PC (DLL 10:34).
3. Grass: Nanite/instanced blade clumps per surface (fairway short + stripes, rough long, green very short), wind sway.
4. Bunkers: rake-pattern height + normal textures, lips; sand material with sparkle/roughness variation.
5. Terrain material: per-surface PBR (fairway/rough/fringe/green) instead of the painted ground texture; mowing stripes.
6. Cart paths, clubhouse, golf cart (Blender props exist for the web game: reuse), distant tree line.
7. Broadcast camera: tee shot follow, landing cam, green cam.

## Not done yet (in priority order)
1. Owner review of the Dec 10 changes: the new main menu layout, the 3D golfer's look, forward tees and the fairway start.
2. Unreal: opened and verified on the owner's PC on Dec 10 (all 3 levels build, Play starts on the tee facing the pin;
   fixed rotator order roll/pitch/yaw, movable lights, no baked lighting, auto exposure). Next: gameplay in C++ once Visual Studio 2022 is installed; other courses via `dump_course.mjs` + `build_holes.py`.
3. Golfer extras (optional): face detail / hair styles, other players' golfers in co-op.

## Decisions
- Keep it a browser game on Cloudflare; Three.js, not Unreal.
- Blender work runs in the cloud workspace (`/tmp/bvenv`, `bpy` from pip). The Blender MCP add-on is not installed
  in the owner's Blender 5.3.1, so local Blender control is limited to clicking its UI.
- Physics constants (`PH`) and club table are calibration anchors; change them only with the swing test updated.

## Known issues
- Owner's PC: the Blender MCP add-on (needed for live Blender control) could not be installed: blender.org blocks automated
  downloads, and the PC's safety check refused starting a code-execution server from Blender's console. Use cloud Blender.
- Swiftshader tests run at ~5 fps, so timing-based tests need long waits.
- `tests/golfer-swing.mjs`: the swing-pad flick check failed once in four runs on swiftshader (~2 fps; the flick is
  timing-based) and passed on rerun. If it fails again, rerun before treating it as a bug.

## Log
- Dec 10 2026 10:41: paused by the owner. Pending on the PC: confirm the C++ rebuild, run fix_materials + look_dev.apply_all,
  test wind/clubs in play, re-import holes with pines.
- Dec 10 2026: Unreal C++ gameplay written (Source/PlaySpinGolf); VS 2026 C++ workloads installed on the owner's PC;
  first compile failed on C4459 (locals G/K shadowing PSG constants in PSGHUD.cpp), fixed. Compiles and plays in UE 5.8:
  full driver = 156 mph ball / 104 mph club / 1.49 smash / 11 deg / 2,583 rpm (matches the web game); trees knock the ball
  down and it falls through; camera collision on; mouse deltas scaled x14 to pixels. Lumen needs mesh distance fields
  (set in DefaultEngine.ini, applies after an editor restart). Next: putting test, holing out + Enter to the next hole,
  aim/club UI polish, golfer character, sounds.
- Dec 10 2026: Unreal project opened and verified on the owner's PC; rotation and lighting fixes.
- Dec 10 2026 (late night): main menu restructure; forward tees + fairway start; spruce/fir + species in the
  background forest; golfer glances at the target at address; Unreal: dump tool, textured holes, all 18 Meadow holes.
- Dec 10 2026 (night): 3D golfer with a procedural swing driven by the input and the shot; `tests/golfer-swing.mjs`,
  `tests/golfer-poses.mjs`.
- Dec 10 2026 (later): Profile & stats screen (profile, statistics, clubs, records tabs) with lifetime stats in
  `sg3:stats`; `tests/stats-profile.mjs`. Merged to `main` and pushed on the owner's go-ahead.
- Dec 10 2026: course look: rectangular raised tee boxes, exact stair-free edges, bunker lips + rake marks, oak/ash/aspen
  tree species; `tests/browser-modes.mjs`, `tests/surface-edges.mjs`.
- Dec 9 2026 (late): Unreal project scaffold + Blender-built holes 1-3; `window.__golf.terrainFor` test hook.
- Dec 9 2026 (night): swing pad feedback, sloping lies, crisp mown edges.
- Dec 9 2026: impact model, pad path/strike input, launch-monitor panel, `tests/swing-physics.mjs`, this file.

### 2026-12-10 11:50 (local)
- Unreal: all 18 holes rebuilt with the new Blender pines (Import/Pines). The look-dev pass ran on all 18: golden-hour sun (4300 K, 13° elevation), volumetric height fog, real-time sky light, unbound post-process (exposure, bloom, vignette, lens flare, Lumen quality) and the new M_PSG_Water (panned ripple normals, roughness 0.035).
- Fixed look_dev.py: the sun softness property is `light_source_angle`, not `source_angle` (the only warning in that pass). Fixed on the PC too; re-run `look_dev.apply_all()` to apply it.
- Build note: the bForceNoPrecomputedLighting notice appears once per hole. Pressing Enter dismisses it; mouse clicks sometimes don't reach it.
- fix_materials reported 0 materials marked for Nanite. Check in play that the trees don't fall back to the default material.
- Next: play-test (wind, 14 clubs, deep rough, P/O keys), screenshots vs docs/reference/visual_target_board.png, then grass, bunker and terrain materials.

### 2026-12-10 12:50 (local): greens, ground, foliage, HUD
- **Greens and ground (done, on all 18 holes):** new `Content/Python/ground_material.py`. It builds one master turf material, M_PSG_Ground, plus one instance per hole.
  - Each instance uses a crisp surface mask: `Import/Textures/Masks`, made by `unreal/blender/make_masks.py` at 4 px per yard from signed distance fields.
  - Mask channels: R holds the green at 1.0 and the collar at 0.5; G is fairway and tee; B is sand. There is no alpha, because Unreal drops alpha when it compresses the texture.
  - Greens are a darker, smooth fine cut with a 3-yard checkerboard mow that shows most at low angles.
  - Each green has a collar ring and a real cup drawn at the pin: 10.8 cm, black, with a white liner.
  - Fairways have 5-yard stripes. Rough is mottled with blade normals. Sand has rake grooves.
  - Detail textures (`Import/Textures/Detail`) come from `make_detail_textures.py`.
  - A texture-parameter node needs a non-sRGB default texture, or the material fails to compile and Unreal draws a sand-like default.
  - Fast re-run after a colour tweak: `ground_material.apply_all(False)`.
- **Foliage (written; tested on Hole 1 only so far):**
  - `unreal/blender/foliage.py` builds `Import/Foliage/PSG_Foliage.glb`: 2 rough-grass clumps, a tall tuft, 3 bushes and 2 oaks, all real geometry. Vertex colour carries AO (R), wind sway weight (G) and dry tip tint (B).
  - `make_scatter.py` writes per-hole placements. Grass covers the rough within 30 yd of play and is densest at the cut line. Tufts go round trees and the outer rough. Bushes go round about a third of the trees.
  - `Content/Python/foliage_ue.py` builds M_PSG_Foliage (two-sided foliage shading, wind WPO, vertex AO) and places everything as HISM components on one `PSG_Foliage` actor per hole. It also replaces the old blob broadleaf trees (Crown_/Trunk_) with the oaks.
  - Run: `foliage_ue.apply_all(False)`.
- **HUD and flow (code written; needs a full C++ rebuild):**
  - PSGHUD.cpp is redone in broadcast style: scorebug, lie chip, wind compass, club card, segmented swing meter with a full-power zone, launch monitor (Tab), and help (H).
  - On-course overlays: a target ring at the club's carry, a yardage tag on the flag and a shot tracer.
  - Golfer additions:
    - Hole intro card, with the camera dropping in from high behind the tee.
    - A 2.4 s result beat after each shot (lie and what's left, carry and total), then an eased return to address.
    - A trailing chase camera that turns to follow the ball's direction.
    - New EPSGState::Result. The header changed, so do a full rebuild, not Live Coding.
- **Console note:** typing into Unreal's console through the clipboard stopped working. Put the step in `Content/Python/go.py` and type `py go.py` key by key.

### 2026-12-10 13:40 (local): turf colour, HUD live, Fab assets
- HUD and shot flow are rebuilt and working in play: intro card and drop-in camera, scorebug, wind compass, club card, segmented meter, flag yardage tag, shot tracer, trailing camera, result banner ("Fairway, 235 yd to the pin  Carry 119  Total 151").
  - Fix needed for this: static constexpr members can't sit inside an exported UCLASS (C2487). Moved to `namespace PSGTiming`.
- Look:
  - Haze thinned: fog density 0.0022, cooler inscatter, starts at 60 m.
  - Sun raised to 19° and 5200 K. The 13° / 4300 K backlight was turning all turf tan.
  - Vignette 0.2.
  - Turf specular now comes from the mask (rough 0.10, fairway 0.14, green 0.28). Fairway and grass blades darker green.
- Foliage placed on all 18 holes (15-40k blade clumps, 5-11k tufts, 50-100 bushes and 28-42 oaks per hole). The old blob broadleaf trees are gone.
- **Fab (owner approved the 4 items and accepting the Fab EULA):** Megascans Wild Grass, Ribbon Grass and Grass (Medium quality) are in /Game/Fab/Megascans/Plants. Megaplants Baltic Pine (Pinus sylvestris, UE 5.8) is in /Game/Megaplant_Library/Tree_Baltic_Pine.
  - The pine needs the experimental Procedural Vegetation Editor plus the PCG and DynamicWind plugins. They are added to PlaySpinGolf.uproject and load on the next restart.
  - Don't save the pine assets before the plugin loads.
  - Quixel's own listing says Megaplants and the PVE are experimental and not recommended for shipping.
- `Content/Python/fab_foliage.py` replaces our tufts with a 40% subsample of the Megascans grasses (30-80 cm, culled at 90 m). It has not been run yet; first test is on hole 1 via go.py.
- Unreal sometimes stops accepting injected mouse clicks (keys still work). It came back after the owner touched the PC. If stuck, ask them to click.

### 2026-12-10 16:15 (local): Unreal front end and game modes, written but NOT compiled
- New Unreal C++ (cloud only so far, not copied to the PC, not built):
  - PSGSession: courses, round config, scoring, AI field, career, challenges, profile/settings JSON
  - PSGUI: Fredoka, palette, sounds
  - PSGMenu: MainMenu game mode, cinematic camera, title/main menu and every sub-screen
  - Golfer round flow: formats, practice spots, challenges, stats, pause (M)
  - HUD: mode scorebug, leaderboard, pause menu, scorecard
- Assets in Import/UI (logo, Fredoka TTFs + OFL) and Import/Audio (synthesized ambience/swing/strike/putt/cup/land/UI).
- Still to do in Unreal: import those assets and create the MainMenu map (duplicate Hole1, GameMode override PSGMenuGameMode, GameDefaultMap); copy the source to the PC; full rebuild; test.
- Paused at the owner's request to overhaul the web game (button audit, Playwright suite, PLAYSPINGOLF branding).

### 2026-12-10 evening: web opening experience, button audit, branding
- **New front end** (client/game/15b-frontend.js, client/css/zz-fe.css), built into the game over the live 3D course:
  - Boot: studio card, then the PLAYSPIN GOLF mark assembles (tile, swirl, ball drop, flag, wordmark). Any key or click skips; returning players get a short version.
  - Title: letterboxed cinematic camera (fairway tracking shot, green orbit, crane over the trees, tee push-in) that cycles courses, course caption, ambience (wind, birds, water), "Press any key".
  - Main menu hub: Play, Quick Play, Career, Tournaments, Challenges, Practice, Road to Glory, Multiplayer, plus Profile & stats, Pro shop, Fairway Pass, Settings, Title screen. Live preview card with real data and a course picker; hover/select sounds; arrow keys, Enter, Esc.
  - Settings and Challenges dialogs. Round setup now has "Main menu" back and keeps to the round itself.
  - Every entry calls the game's existing functions; no placeholders.
- **Fixed:** a course-preview rebuild timer could fire just after TEE OFF and pull the started round back into the menu (setMenuHole now does nothing once a round is running).
- Fairway Pass "Next big reward" and "Go to my level" now highlight the level they jump to (before, at Lv 0 nothing visibly happened).
- Greens are mown in a 3-yard checkerboard; the collar has its own mown ring.
- PLAYSPINGOLF metadata: description, Open Graph tags, application name, manifest short name. Live URL stays playspingolf.nrkhkw2y98.workers.dev; no domain bought.
- **Tests (run in the cloud, software renderer):** tests/frontend.mjs (58 checks, all pass, screenshots at 6 sizes), tests/menu-layout.mjs pass, tests/browser-modes.mjs pass, tests/swing-physics.mjs pass.
- tests/ui-audit.mjs ran over hub, title, settings, challenges, setup, shop, pass, profile, daily, career, Road to Glory, co-op, in-round and pause. Remaining "DEAD" lines are already-selected options (clicking the current choice), caption labels, or false negatives checked by hand (career/RtG playing-style buttons and co-op Join with no code both work). Disabled "Pass Lv N" shop buttons are status labels.
- Not deployed; branch `overhaul`.

### 2026-12-11: every course map audited and fixed (web)
- See docs/MAP-AUDIT.md for the per-course results, every fix and what remains. New tests: tests/map-audit.mjs,
  play-rounds.mjs, props-collision.mjs, map-render.mjs, memory.mjs.
- Biggest finds: the far scenery covered any hole lying below -2.5 yd (tees/greens/lakes hidden, furniture looked sunk);
  the drawn ground and the ball's ground differed by up to 0.5 yd; Obsidian Isle crashed on load.
