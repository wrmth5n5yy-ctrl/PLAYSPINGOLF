# PlaySpin Golf: Unreal desktop version (first build)

What's here
- `PlaySpinGolf.uproject`: Unreal Engine 5.8 project (Blueprint-only for now: no C++ needed to open it).
- `Import/PSG_Hole1-3.glb`: the first three holes of the Meadow course, modelled in Blender from the web game's own
  terrain and surface data (same hills, fairways, greens, bunkers, water and tree positions as the website).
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
- All 18 holes and the other courses: run `unreal/blender/build_holes.py` on more exported holes.
