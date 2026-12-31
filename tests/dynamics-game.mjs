// The physics inside the running game: node tests/dynamics-game.mjs [url] [shots dir]   (NODE_PATH must reach Playwright)
// The browser's frame clock is replaced, so the real game loop runs at exactly 24, 60, 144 and an uneven rate.
import { createRequire } from 'node:module'; import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)('playwright'), url = process.argv[2] || 'http://localhost:8123/';
const br = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
try {
  const p = await br.newPage({ viewport: { width: 1280, height: 720 } }), errors = []; p.on('pageerror', e => errors.push(e.message));
  await p.addInitScript(() => { window.__noGL = true; let q = []; window.requestAnimationFrame = f => { q.push(f); return q.length; }; window.cancelAnimationFrame = () => { }; let t = performance.now(); window.__step = ms => { t += ms; const r = q; q = []; for (const f of r) f(t); }; });
  await p.goto(url); await p.waitForFunction(() => window.__golf);
  const out = await p.evaluate(async () => {
    const g = window.__golf, S = g.S, wait = ms => new Promise(r => setTimeout(r, ms)), R = {};
    S.sound = false; S.flyOn = false; S.mode = 'stroke'; S.course = 0; S.nHoles = 9; g.startRound(); for (let i = 0; i < 60 && S.state !== 'aim'; i++) { window.__step(16); await wait(20); }
    const h = S.hole, reset = (x, y, c, aim) => { S.state = 'aim'; S.flying = null; S.strokes = 0; S.ball = { x, y }; g.setClub(c); g.setSpin(0, 0); S.wind = { x: 3, y: -4 }; S.aim = aim; };
    const play = (next, fn) => { fn(); const b = S.flying; let n = 0; while (S.state === 'flight' && S.flying === b && n++ < 20000) window.__step(next(n)); return { x: b.x, y: b.y, carry: b.carry, total: Math.hypot(b.x - b.start.x, b.y - b.start.y), apex: b.apex, t: b.t, done: b.done, frames: n, hit: b.hit.size, land: b.landAng }; };
    // same swing at different frame rates
    R.fps = {}; for (const [k, f] of [['24', () => 1000 / 24], ['60', () => 1000 / 60], ['144', () => 1000 / 144], ['uneven', n => 5 + (n * 7919) % 41]]) R.fps[k] = play(f, () => { reset(0, 0, 0, 1.5); g.doSwing(.97, .05, .95); });
    S.realTime = true; R.fps['60 real time'] = play(() => 1000 / 60, () => { reset(0, 0, 0, 1.5); g.doSwing(.97, .05, .95); }); S.realTime = false;
    // left-handed: the same shot in the mirror (flat range, no wind)
    const log = () => g.SHOTLOG[g.SHOTLOG.length - 1]; R.logged = g.SHOTLOG.length;
    // tree: aim at one from 40 yd away, twice
    const t = h.trees.slice().sort((a, b) => a.y - b.y).find(t => t.y > 60 && g.terrainFor(h, t.x, t.y - 30) !== 'water'); if (t) { const go = () => play(() => 16, () => { reset(t.x, t.y - 30, 2, 0); S.wind = { x: 0, y: 0 }; g.doSwing(.9, 0, 1); }); R.tree = [go(), go()]; }
    // bunker and water on whichever holes have them
    for (const c of g.COURSES) { if (R.water && R.bunker) break; for (const q of g.courseHoles(c, 18)) {
      if (!R.water && q.water.length) { S.hole = q; g.buildTerrain(q); const w = q.water[0]; const b = { start: { x: w.x, y: w.y - 1 }, x: w.x, y: w.y, z: 3, vx: 0, vy: 0, vz: -5, wx: 0, wy: 0, wz: 0, hit: new Set(), trail: [], side: [], hx: 0, hy: 1, n: 0, t: 0, apex: 0 }; while (!b.done && b.n < 3000) g.stepBall(b, 1 / 120); R.water = b.done; q.hf = null; }
      if (!R.bunker && q.bunkers.length) { S.hole = q; g.buildTerrain(q); const k = q.bunkers[0], a = Math.atan2(q.px - k.x, q.py - k.y) * 180 / Math.PI; R.bunkerLie = g.terrainFor(q, k.x, k.y); R.bunker = g.flightSim(g.CLUBS[6], .8, a, { back: 0, side: 0 }, 'sand', { x: k.x, y: k.y }, { x: 0, y: 0 }).carry; q.hf = null; }
    } }
    S.hole = h;
    // the caddie's prediction against the real ball
    { reset(0, 0, 3, 0); S.wind = { x: 2, y: 3 }; const s = g.flightSim(g.CLUBS[3], .9, 0, { back: 0, side: 0 }, 'tee', { x: 0, y: 0 }, S.wind); const r = play(() => 16, () => g.doSwing(.9, 0, 1)); R.caddie = [s.carry, r.carry, s.end]; }
    // handedness in the game itself
    { const f = left => { S.lefty = left; const r = play(() => 16, () => { reset(0, 0, 3, 0); S.wind = { x: 0, y: 0 }; g.setSpin(0, left ? -.8 : .8); g.doSwing(.9, left ? -.1 : .1, 1, null, 0, { path: left ? 2 : -2, offH: 0 }); }); return { off: log().offline, face: log().face, path: log().path, hand: log().hand, shape: document.getElementById('shotdata').textContent.match(/Shape(Push fade|Pull draw|Straight|Push|Pull|Slice|Fade|Hook|Draw)/)?.[1] }; }; R.right = f(false); R.left = f(true); S.lefty = false; }
    // air changes with the course (trees out of the way)
    h.trees = [];
    R.air = {}; for (const id of ['sawgrass', 'alpine', 'mesa', 'northpole']) { S.course = g.COURSES.findIndex(c => c.id === id); g.refreshBuild(); R.air[id] = { ...S.air, carry: g.flightSim(g.CLUBS[0], 1, 0, { back: 0, side: 0, slope: {along:0,tilt:0} }, 'tee', { x: 0, y: 0 }, { x: 0, y: 0 }).carry, bar: g.CLUBS[0].carry }; }
    return R;
  });
  console.log(JSON.stringify(out, null, 1));
  const f = Object.values(out.fps); for (const r of f) { assert.equal(r.done, f[0].done); for (const k of ['x', 'y', 'carry', 'apex', 't']) assert(Math.abs(r[k] - f[0][k]) < 1e-9, k + ' depends on the frame rate'); } assert(new Set(f.map(r => r.frames)).size > 3, 'the frame rates really differed');
  assert(out.tree[0].hit > 0, 'hit the tree'); assert.equal(out.tree[0].x, out.tree[1].x); assert.equal(out.water, 'water'); assert.equal(out.bunkerLie, 'sand'); assert(out.bunker > 20);
  if (out.caddie[2] !== 'tree') assert(Math.abs(out.caddie[0] - out.caddie[1]) < .3, 'the caddie predicts the real carry');
  assert(out.air.alpine.carry > out.air.sawgrass.carry + 5 && out.air.northpole.carry < out.air.sawgrass.carry - 5, 'thin air is longer, cold air shorter'); assert(out.right.off > 0 && out.left.off < 0); assert.equal(out.left.shape, out.right.shape); assert.equal(out.left.hand, -1); assert.deepEqual(errors, []); console.log('game physics checks passed');
} finally { await br.close(); }
