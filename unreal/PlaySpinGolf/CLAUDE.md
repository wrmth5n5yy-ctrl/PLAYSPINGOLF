# PlaySpin Golf desktop (Unreal) - notes for Claude in the editor

This is the desktop version of PLAYSPINGOLF, a browser golf game. The website (repo root: `client/`, `engine/`,
`public/`) is the main game; this Unreal project is a separate Windows build. Never change files outside `unreal/`.

- Engine: Unreal Engine 5.8, C++ module `Source/PlaySpinGolf` (`PSGPhysics.h` ball physics ported from the web
  game's `client/game/00-physics.js`; `PSGGolfer` swing and camera; `PSGHUD`; `PSGGameMode`).
- Holes: `Import/PSG_Hole1-18.glb` plus `Import/holes.json` (tees, pins) and `Import/PSG_HoleN_surface.txt` (surface grid).
  `Content/Python/build_course.py` builds one level per hole in `Content/Maps/`.
- Keep ball physics matching the web game: change both or neither.
- Font: Fredoka (`Import/UI/Fredoka-600.ttf`); the owner does not want it replaced.
- Prefer the UnrealClaude MCP tools (`unreal_*`, `unreal_ue`) over editing .uasset files; see
  `Plugins/UnrealClaude/CLAUDE.md.default` for how to call them.
- Ask before deleting levels or assets.
