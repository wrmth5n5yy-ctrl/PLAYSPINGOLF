# PLAY SPIN GOLF Ultra

2026-12-15 | Phase 1 baseline | ultra-local based on main 1588183

Codex owns specs, integration and QA. Claude owns scoped implementation batches. Read AGENTS.md first. Preserve pre-existing local physics, rendering, rounds, Studio UI, page and SEO work. Leave overhaul alone. No push or deployment.

## System map

- Node build.mjs joins client/css and client/game in filename order into client/index.html placeholders. All scripts share scope. Output is public/index.html with a hashed engine URL.
- engine/src/index.js bundles via esbuild into public/engine.js. Three.js 0.187.0 WebGL uses core, quality, post, grass, water, edges, props and golfer modules. Auto, Ultra, High, Medium, Low and emergency fallback already exist. Classic uses client/game/11-classic-renderer.js.
- assets-src contains Python generators for golfer and props. public/assets holds GLBs, day/sunset/night HDRs and texture maps. unreal is separate.
- client/game modules 01, 02 and 02b define courses, geometry and terrain. 00 handles custom swing physics, 18 captures input, 16 handles rounds and 20 drives frame updates. 03 owns save and shop data. Preserve storage keys, Fredoka and right swing pad.
- 24-co-op uses PeerJS 1.5.4 WebRTC with a player host and BroadcastChannel fallback. No authoritative room service identified in src/worker.js.
- wrangler.jsonc routes /api/* to the Cloudflare Worker with BANS KV. public/admin.html uses POST /api/admin. Keep /api/live, /api/inbox, /api/config, /api/modcheck, /api/daily, /api/name, /api/lb, /api/isbanned, /api/redeem, /api/checkout and /api/claim compatible. Preserve ADMIN_KEY, OWNER_UID, STRIPE_KEY and owner tools 23/25/27. Never log secrets.

## Baseline evidence

- Passed node build.mjs --page-only --check and node tests/swing-physics.mjs. engine/node_modules absent. Install engine dependencies before full build verification.
- tests/surface-edges.mjs initially could not resolve Playwright. Used NODE_PATH pointing to ../checks/node_modules and an in-memory Chrome channel override with ../preview.mjs on loopback port 4197. No test file edits.
- 51 generated holes (par 3/4/5 per course), 51 valid tees, 203898 samples, zero mismatches, nonfinite heights or page exceptions. This does not cover all scheduled holes or ball trajectories.
- Static preview showed HTTP 404s, repeated AudioContext gesture warnings and SwiftShader GPU stalls. Capture failed URLs and compare with Worker-backed preview before assigning causes. Hardware FPS and backend logs remain unverified.

## Roadmap

1. Establish repeatable course, console and frame-time baselines. Separate static-host failures from game errors.
2. Profile existing HDR, materials, shadows, water and foliage. Implement lighting, fog, wind, terrain transitions, instancing, LOD, culling and compression by preset. Build Yosemite, Zion, Scottish links and Fuji courses. Target 16.67 ms/frame on measured hardware.
3. Add authoritative round validation, synchronized shots, reconnect and avatars. Build scramble, alternate shot, team skins and quick chat. Add scheduled brackets, weather, ghosts, standings and in-game rewards. Exclude modified owner rounds.
4. Build authenticated course and event editors, moderation, roles, reports and health views. Test persistence and denial paths on isolated data.
5. Audit every control and route across menu, HUD, lobby, tournaments and admin. Run all 18 holes per course with collision, cup, stuck-ball and boundary tests. Verify browser and Worker logs, phone and laptop layouts, performance and save compatibility before release.

## Claude batch 01 — implemented and integrated

Claude Desktop wrote tests/course-baseline.mjs. Codex added an empty-list guard and browser event yields. Run from the repository with Playwright on NODE_PATH and a local preview, e.g. node tests/course-baseline.mjs http://127.0.0.1:4175/ chrome. Local comparison helper ../compare-courses.mjs runs the static preview and a Node adapter for the Worker with empty read-only KV, no credentials. It is outside the repo.

Both initial runs found 4 mismatches on Pebble 7 (seed 2705, first at -21.26, 127.32). Changed client/game/02-course-geometry.js surfaceSD to respect the ocean and beach before inland surfaces, preserving existing physics. Rebuilt the page. Swing checks, page consistency and 1200 synthetic shoreline probes passed. Static rerun passed 306/306 scheduled holes across 17 courses, 156592 comparisons and 80 near-edge exclusions. No page exceptions.

Static hosting lacks seven API paths. Local Worker adapter returned 503 for claim because Stripe is intentionally unconfigured. Chrome SwiftShader logged context loss, ReadPixels stalls and blocked autoplay. Geometry success does not certify GPU stability, performance or ball motion.

Next graphics batch should diagnose context loss and measure frame timing before adding rendering effects. Keep dynamic collision and recovery checks on the release checklist.

### Original scope

Read tests/surface-edges.mjs and the window.__golf exports first. Consult only courseHoles and makeHole definitions as needed. Create only tests/course-baseline.mjs. No production edits, network writes, commits or deploys.

- Accept a local base URL and optional browser channel. Use Playwright and the existing game API. Enumerate the actual scheduled 18 holes per course, report missing holes explicitly and retain reproducible course IDs, hole numbers and seeds.
- Check finite tee and cup heights, valid tee and green locations and agreement between signed distances and physics surfaces using deterministic sampling. Report missing hooks as coverage gaps. Do not simulate success with replacement physics.
- Capture failed request URLs without query strings, HTTP errors, console warnings and page errors separately. Emit compact JSON totals and first failing coordinates. Exit nonzero on incomplete coverage, geometry failures or page exceptions. Close browser in finally.
- Return changed path, invocation and measured results to Codex. Codex will rerun twice, compare geometry results and update this log. Dynamic shot tests follow separately.

Final local Worker rerun matched the static geometry totals exactly with zero mismatches and zero page exceptions. The claim 503 and graphics/audio warnings persisted.

## Ultra release candidate | 2026-12-16

- Installed the existing engine versions locally with pnpm. Fixed the Windows ESM path in build.mjs. Run node build.mjs and node build.mjs --check, then check git diff for both generated assets. No changes to Worker bindings, secret names, payment handlers or save keys.
- Claude produced four courses and engine/src/vistas.js. Integrated per-hole disposal, fixed negative color indexing on Zion, added terrain tuning, low-tier environment fallback, context recovery and Ultra screen-space light shafts. No claim of volumetric rendering or guaranteed frame rate.
- tests/course-baseline.mjs passed 21 courses, 378 scheduled holes, 193432 comparisons, 104 edge exclusions. tests/ball-stress.mjs passed 1890 motion, cup and boundary cases. tests/vistas.mjs rendered all four opening holes on Low. An extra Ultra run rendered Zion. tests/context-recovery.mjs verified a forced loss and restoration with Chrome ANGLE SwiftShader. Static-only hosting returns API 404s.
- Claude provided team modules. Integrated turn guards, host response ordering, moderation checks, team size checks, bounds and resume handling. tests/teams.mjs passed four clients on a local BroadcastChannel including lie selection, alternate turns, skins initialization and classic co-op. Remote PeerJS transport and disconnect recovery still need field verification. Casual rooms are host-managed and unranked.
- Pin Cup is a separate four-shot target event accessed from Challenges. Browser and Worker share src/pin.mjs. Worker recomputes landing distances, ranks best cards and seeds an eight-player knockout with cosmetic medals. Existing Player IDs are browser identifiers, not authenticated identities. Input verification cannot rule out scripts. Scores and admin data use the existing KV binding with ul: prefixes. Writes can take time to propagate. No cash prizes or paid entries.
- Owner HQ adds course wind, closure and per-hole par/pin controls, one-hole JSON import, a single scheduled Cup override, practice restrictions, leaderboard moderation, recent multiplayer presence and report resolution. Existing owner authentication remains in place. Room counts use recent client heartbeats. Reports are client observations, not a provider log stream.
- tests/ultra.mjs exercises a local Worker with an in-memory KV and random disposable admin key. Tests passed for owner access, admin pin edits, tournament restrictions, score recomputation, bracket, replay and swing controls on five viewport sizes. Interactive front-end checks passed on ten desktop and mobile sizes. No production mutations by tests.
- Browser tests require Playwright. For the new tests, pass the base URL and optional Chrome channel after the test path. Use a separate local preview. For the UI audit use PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH if necessary. DOM_AUDIT=1 skips the continuous render loop and stubs API calls for menu interaction checks.
- Release via fast-forward push to main as authorized. Verify the new /api/ultra/cup, home page engine hash and admin bundle once Cloudflare Builds finishes. Rollback should revert the release commit and rebuild without deleting KV data.
Final local UI audit covered 338 controls and reported no page exceptions. All 25 flagged controls passed a targeted recheck after handling selected controls, restoring shop state, tracking choice identity and validating room codes. This is not exhaustive testing of every conditional owner control.

## Hotfix and test upkeep | 2026-12-17

- Fixed (acedfd1, released): the Obsidian course crashed on load in the classic tree sprite builder, which expected three colour pairs where Obsidian lists two. Today's Daily Challenge uses Obsidian, so its start button threw. Sprites now reuse the available pairs.
- Fixed (acedfd1, released): the Pin Cup flight animation crashed on the first frame when the animation timestamp came before the start time, leaving the shot button disabled. Progress is now held at 0 or above.
- Tests: golfer-poses and golfer-swing now switch the golfer on, because the Dec 16 release made it hidden by default (Settings → Golfer). golfer-swing also dismisses the boot splash before pressing Space, and waits up to 15 s for the follow-through instead of sleeping 1.75 s, because the animation advances per rendered frame. The checks themselves are unchanged.
- Passing in Chrome on a static local copy: course-baseline, ball-stress, vistas, context-recovery, teams, ultra, browser-modes, frontend, menu-layout, stats-profile, surface-edges, swing-physics, golfer-poses (all clubs), golfer-swing. The UI audit checked 316 controls with no page errors; one Road to Glory click (Bomber archetype) was not checked because the audit tab closed at that moment.
- Open question for the owner: the golfer default changed from shown to hidden in the Dec 16 release. Confirm whether that was intended.

## Master directive, pass 1 | 2026-12-24 (branch phase1-2-physics, not released)

Backup tag: backup-2026-12-24-before-directive (main c455b2a).

- Physics (client/game/00-physics.js): drag and lift now depend on spin ratio and speed, fitted to 23 PGA/LPGA Tour TrackMan averages. Typical carry error fell from 21.6 to 4.4 yd. Bounce is Penner's landing model with contact friction, so check, spin-back and side kick come from spin. Putts skid then roll, the cup captures by speed and offset, and lip-outs exist. Full-swing club carries are unchanged.
- Greens: roll 0.60 is a true Stimp 10 (the old label overstated speed: 10 was really about 7). Slopes were scaled by 0.7 so break per foot is about the same.
- Thai Spinner and Tornado spin multipliers cut (they pulled back 18 to 44 yd in the new model); spin is capped.
- Graphics: natural plant colours, two-sided leaf and grass lighting, per-species leaf brightness, blossom and autumn tints, sky light on Low, spectators with bodies, fuller azaleas. Shader variants now have their own cache key.
- HUD: corner cards from 1181x600 up. Caddie head/tail wind label was reversed; fixed.
- Security (src/worker.js): /api/isbanned let a banned player ban any known ID by sending it with their own. Bans now spread only between a device and Player ID paired at first start (KV key dv:<uid>).
- Tests added: tests/flight-benchmark.mjs, tests/ban-link.mjs.

Known limits: rendering was checked on a software renderer only, so real frame rates are unmeasured. Ultra was not rendered. Driver carries about 12 yd short of the PGA average at tour speed; low long-iron shots land 4 to 9 degrees shallow.

Open for the security phase: Player IDs are not authenticated, so anyone who learns one can change that username, clear its gifts or post its score. Daily scores, tokens and Pass progress are trusted from the browser.

## PLAYSPIN Dynamics, simulation overhaul Phase 1 | 2026-12-31 (released to main 2026-12-31, commit 63b5c17)

Backup tag: backup-2026-12-31-before-dynamics. Builds on phase1-2-physics. Details, sources and limits: docs/PHYSICS.md.

- Physics split into five modules, `client/game/00-dyn-1-air.js` to `00-dyn-5-shot.js`. New drag and lift fit, midpoint integration, exact touchdown point.
- Air density from each course's elevation, temperature and weather. HUD shows temperature, and elevation from 1,000 ft. "Plays like" compares with sea level at 77 F.
- Wind bug: the ball felt 20% more wind than the HUD showed. The number shown is now the wind at 10 metres.
- Left-handed play (Settings → Plays): impact physics, sloping lies, strike display, shot names and the mirrored golfer.
- Cup bug: a lip-out could curl back in and count as holed. Capture is now decided once at the rim.
- Holing out from the air needed only to be within 16 inches; the ball now has to go in. Flagstick collisions added.
- Trees: trunk, leaves and branches, with no randomness, so the same shot repeats exactly.
- Physics lab (owner tools): sandbox only. Shot log of the last 100 shots, saved as CSV from the lab.
- Settings → Ball flight: Faster (as before, 1.5x) or Real time.
- Caddie fix: with trees on the line it always suggested the driver; it now picks by distance.
- Tests: new tests/dynamics.mjs (physics scenarios) and tests/dynamics-game.mjs (real game loop at 24, 60, 144 and uneven fps). Also passing in Chromium on a static copy: ball-stress, course-baseline, browser-modes, teams, surface-edges, menu-layout, stats-profile, frontend, golfer-swing, ultra. Not run: golfer-poses, vistas, context-recovery, ui-audit, real devices, real PeerJS connections.
- Club carries unchanged (250/225/190/160/132/110/85); ball speeds re-tuned to hold them.
- The Unreal desktop version still has the older physics.

## PLAYSPIN Precision, simulation overhaul Phase 2 | 2026-12-31

- `client/game/00-dyn-6-swing.js` reads the swing by distance and time, so mouse, phone and controller give the same result. Before, wobble and path depended on how often the device reported.
- Controller support (`20b-controller.js`): right stick swings, left stick aims, LB/RB club, D-pad fine aim and spin, X caddie advice, Y map, A tap swing, B cancel, Start pause. Menus still need mouse, touch or keys.
- After each swing: a tip, tempo ratio and swing score, and consistency from the third swing. Pace marker on the way down on Casual and Amateur.
- Difficulty names: Casual, Amateur, Competitive, Tour, Simulation, Legend (were Relaxed, Normal, Tour, Brutal, Elite, Legend). Values, order and saves unchanged.
- Fixes: V now takes the caddie's advice (it switched the view); the pad shows the power you hit during flight; a late tap swing is mirrored for left-handers.
- Tests: swing-input (made-up hands at 60 to 500 Hz), swing-devices (mouse, touch and a simulated controller in Chromium). No real controller or phone was used.
