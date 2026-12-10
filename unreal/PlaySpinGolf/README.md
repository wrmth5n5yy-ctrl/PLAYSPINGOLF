# PlaySpin Golf: Unreal desktop version (first build)

What's here
- `PlaySpinGolf.uproject`: Unreal Engine 5.8 project (Blueprint-only for now: no C++ needed to open it).
- `Import/PSG_Hole1-18.glb`: all 18 holes of the Meadow course, modelled in Blender from the web game's own terrain data
  (same hills, fairways, greens, bunkers, tees, water and tree positions as the website). The ground carries the web
  game's own painted texture (mown stripes, crisp fairway/green/bunker edges, back and forward tees); trees are
  three-blob broadleaves (stacked cones on conifer courses); flag, cup and tee markers are included.
- `Import/holes.json`: tee and pin positions.
- `Content/Python/build_course.py`: builds one level per hole (terrain, water, trees, flag, sun, sky, clouds, fog,
  sky light, and a player start on the tee facing the pin).

How to open it
1. Double-click `PlaySpinGolf.uproject` (or Unreal Editor > Browse > this file).
2. The first time it opens, the hole levels are built automatically (watch the Output Log for "PlaySpin Golf: done").
   To rebuild later: Tools > Execute Python Script > `Content/Python/build_course.py`.
3. Open `Content/Maps/Hole1` and press Play to walk/fly the hole.

What's next
- Gameplay (swing, ball flight using the web game's impact physics, scoring) needs C++. Install Visual Studio Community
  2022 with "Game development with C++", then the gameplay code can be added.
- Other courses: serve the web game (`python3 -m http.server 8123 -d public`), then
  `node unreal/blender/dump_course.mjs <dir> <courseId> 18` and `python unreal/blender/build_holes.py <dir>/course_dump.json
  unreal/PlaySpinGolf/Import` (Blender's Python, `bpy`). Rerun `build_course.py` in the editor afterwards.

## Gameplay (C++, `Source/PlaySpinGolf`)
- `PSGPhysics.h`: ball flight, bounce, roll and the impact model, ported from the web game's `client/game/00-physics.js`.
- `PSGGolfer`: the player pawn: mouse swing (hold left button, pull back for power, push forward to hit; sideways movement
  sets face and path, tempo sets strike quality), Q/E club, A/D aim, Z/C draw/fade, R/F spin, camera, scoring, penalties.
- `PSGHUD`: score, club, swing meter, launch monitor. `PSGGameMode` sets both as defaults.
- Surfaces come from `Import/PSG_HoleN_surface.txt` (the web game's surface grid), the ground from tracing the terrain mesh.
- Needs Visual Studio with "Desktop development with C++" / "Game development with C++" (MSVC + Windows SDK).
