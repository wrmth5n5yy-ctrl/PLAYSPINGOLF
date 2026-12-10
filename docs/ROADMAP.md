# PLAYSPINGOLF overhaul roadmap

Goal: a browser golf simulator that looks and plays like a premium golf game, on a Lenovo Yoga class laptop
(integrated Intel graphics) at a steady frame rate, while every existing mode, save and player feature keeps working.

## 1. Audit (December 2026)

### What the game is built from
| Part | Where | State |
|---|---|---|
| 3D engine | `engine/src/` → `public/engine.js` | Three.js r187, WebGL2. HDR sky (day/sunset/night), PBR grass and sand textures, procedural trees (4 species + billboard LODs), mountain panoramas, shadows, ACES tone mapping, frame-rate governor. **Its source had been lost**; only a minified bundle shipped. It is now reconstructed as source (`engine/src/core.js`) and renders identically. Short names in `core.js` are the original build's; rename as each system is touched. |
| Game | `client/game/*.js` → `public/index.html` | ~9,000 lines, previously one inline script. Now 32 files joined in order (they still share one scope). |
| Classic renderer | `client/game/11-classic-renderer.js` | 2D/2.5D fallback for very old devices (the "Classic" graphics option). |
| Server | `src/worker.js` | Cloudflare Worker: bans, daily challenge, leaderboard, usernames, gifts, owner tools, Stripe. |

### Physics (`client/game/00-physics.js`): better than it looks
- Already simulated: drag, spin vector with Magnus lift (capped lift coefficient), wind that weakens near the ground,
  spin decay, spin-dependent bounce and check per surface (green/fringe/fairway/rough/sand), rolling resistance,
  green slope fields that make putts break, weather (wet ground, rain, snow), shot types, swing tempo and clubface timing.
- Missing: **the ground is flat everywhere except the invisible green slopes.** The engine draws a flat plane
  (`heightAt` returns 0), so greens break without visibly sloping, and there are no hills, mounds, elevated greens or
  uphill/downhill lies. This is the single biggest gap for both realism and looks.

### Visual gaps seen in screenshots
1. Flat terrain (above).
2. Large uniform colour fields; tee and green edges are soft bright blobs instead of mown edges.
3. Grass blades only existed in the rough and were too sparse to read.
4. Trees are a handful of repeated models with uniform spacing.
5. "Ultra" graphics setting never reached the 3D engine (fixed in stage 1).
6. No ambient occlusion, no colour grading; the image reads flat and lime-green.

## 2. Stages

### Stage 1: foundation + first visual pass (done)
- Engine reconstructed as maintainable source with npm Three.js; build script (`node build.mjs`).
- Game split into 32 source files; page rebuilt byte-for-byte identical before any change.
- Graphics presets Low / Medium / High / Ultra + Auto with hardware detection (Intel laptop GPUs start on Medium,
  dedicated GPUs on High, phones on Low/Medium, software renderers on Low); the Auto governor still steps down if frames get slow.
  The setting now really drives the engine (it didn't before).
- New grass system (`engine/src/grass.js`): instanced, wind-animated blades on rough, fringe, tee and fairway,
  per-course colours, edge fade so the patch never pops. 0 / 42k / 110k / 170k blades by preset.
- Post-processing (`engine/src/post.js`): colour grading (tames the lime green, filmic contrast, vignette) on Medium+,
  ground-truth ambient occlusion on Ultra. Bloom is built but off: the HDR sky makes it haze the frame.

### Stage 2: real terrain (done)
One heightfield shared by the renderer and the physics, so what you see is what the ball does.
- `terrain.js` heightfield per hole: rolling fairways, mounds in the rough, elevated and tiered greens, bunker faces
  and lips, tee boxes raised, water sunk below its banks. Built from the existing hole data (path, greens, bunkers, water).
- Greens: visual slope from the same field the putting physics uses (`slopeAt` becomes the heightfield gradient).
- Physics: ball bounces off the terrain normal, rolls downhill, stops on slopes realistically; uphill/downhill/sidehill
  lies change launch. Caddie "plays like" distance includes elevation.
- Putting view: slope grid driven by the heightfield; green camera.
- Edge cases to test: ball in water, sand, out of bounds, steep slopes, rolling off greens, ball stuck, restarting a hole.

### Stage 3: course look (partly done)
Done: shoreline-following water with depth shading, shallows and foam; distant tree canopies no longer vanish; per-tree colour variation.
Still to do:
- Mown edges and stripes with crisp transitions (signed-distance mask instead of a blurred texture), first cut, collars.
- Bunker sand with lips and rakes marks; water shader with reflections, waves, shoreline foam and depth colour.
- Tree variety: more species, scale/colour/rotation variation, clustering, undergrowth, shrubs, rocks, flowers.
- Course furniture: cart paths, bridges, tee markers, signage, distance plates.
- Sky and light: per-time-of-day grading presets, cloud shadows.

### Stage 4: camera (done)
Done: hole flyover (skippable, setting), green-reading view (B / 👁), free camera (F / 🎥) with ground and tree collision, hole-out orbit, every camera kept out of trees and terrain.
Original plan:
Address camera with adjustment, ball-follow flight camera with landing-zone framing, green camera, cinematic
replay angles on holes-out, free camera with terrain collision. All damped, no snapping.

### Stage 5: interface and audio (partly done)
Done: Out/In subtotals on 18-hole scorecards; working settings for grass density, render resolution, volume, aim sensitivity, hole flyover; club- and contact-specific strike sounds, landing sounds by surface, rolling sound, wind/bird/water ambience.
Still to do: menu restructure, statistics/profile screens, mown-edge masks, course furniture.
Original plan:
Menu restructure (Play, Practice, Courses, Settings, Profile, Statistics), HUD pass (club, distance to pin/target,
lie, wind), full 18-hole scorecard with front/back nine, settings for grass density, shadows, resolution, sensitivities, volume.
Audio by event: strike by club and quality, landing by surface, roll, cup, wind and birds ambience, water.

### Unreal Engine and Blender
Unreal can no longer export to the web (HTML5 export was removed in UE 4.24), so an Unreal build would be a separate desktop game, not this website.
Blender can make better course assets (trees, clubhouse, bridges, carts, signage) exported as glTF and loaded by the engine; it needs the owner's PC online with the Blender connection.

### Stage 6: golfer and animation
The old 3D golfer was removed at the owner's request. A new one returned on Dec 10 2026 (it was on the to-do list in
docs/PROGRESS.md): Blender-built rig, procedural swing driven by the swing input and the shot; Settings → Golfer hides it.

## 3. Rules for every stage
- Test before shipping: `node build.mjs`, then the headless checks (all panels, all six modes, every graphics preset,
  Classic fallback), plus screenshots of each visual change on a fixed seed at Medium and Ultra.
- Medium must stay smooth on integrated Intel graphics; heavy effects go to High/Ultra only.
- No setting in the UI that does nothing.
- Ship on a branch first; the live site (`main`) changes only when the owner approves.
