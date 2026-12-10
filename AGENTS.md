# PLAYSPINGOLF contributor notes

- Keep PLAYSPINGOLF a browser game. Preserve existing modes, save data and player features.
- Edit sources, not built files: `engine/src/*` builds `public/engine.js`; `client/*` builds `public/index.html`. Run `node build.mjs` and commit the built files.
- Game code in `client/game/` is one shared scope split across files; declare things before files that use them at load time.
- Graphics work must respect the presets in `engine/src/quality.js` (-1 Ultra, 0 High, 1 Medium, 2 Low). Medium must run smoothly on integrated Intel laptop graphics.
- Don't push to `main` or deploy unless the owner asks; use a branch for review.
- Describe which files changed and how players will notice. Don't claim something was tested unless it was run.
- Roadmap and audit: `docs/ROADMAP.md`.
