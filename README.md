# PLAYSPINGOLF

Browser golf game served by a Cloudflare Worker. Plan and status: [docs/ROADMAP.md](docs/ROADMAP.md).

## Layout
- `engine/src/` 3D engine (Three.js r187): `core.js` (scene, terrain, trees, sky, shadows), `grass.js`, `post.js`, `quality.js`.
- `client/index.html`, `client/css/`, `client/game/` the game page. The game files share one scope and are joined in file-name order.
- `public/` what the Worker serves. `public/index.html` and `public/engine.js` are **built files**: edit the sources, then build.
- `public/admin.html` owner page. `src/worker.js` the server (bans, daily challenge, leaderboard, usernames, gifts, Stripe).

## Build
```sh
cd engine && npm install && cd ..
node build.mjs            # builds public/engine.js and public/index.html
node build.mjs --page-only  # only re-assembles the page (no engine rebuild)
```
The built files are committed, so Cloudflare deploys them as they are; no build runs on Cloudflare.

## Local preview
```sh
npx wrangler dev
```
