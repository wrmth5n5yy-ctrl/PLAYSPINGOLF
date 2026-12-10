// Checks that the exact surface distances the 3D ground uses for crisp edges (terrainFor.sd) agree with the physics
// surfaces (terrainFor) on holes from every course, that the ball tees up on the tee box, and that tee heights are finite.
// Usage: serve public/ on :8123, then node tests/surface-edges.mjs [baseUrl]
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
await p.goto(process.argv[2] || 'http://localhost:8123/');
await p.waitForFunction(() => window.__golf && window.__golf.makeHole, null, { timeout: 60000 });
const r = await p.evaluate(() => {
  const g = window.__golf, out = [0, 0, 0, 0]; let bad = 0, n = 0, teeOk = 0, holes = 0, nan = 0; const ex = [];
  g.COURSES.forEach((c, ci) => { for (const par of [3, 4, 5]) {
    const h = g.makeHole(c, { seed: 1000 + ci * 7 + par, par }); holes++;
    if (g.terrainFor(h, 0, 0) === 'tee') teeOk++;
    g.buildTerrain(h); for (let k = 0; k < 400; k++) { const x = (Math.random() - .5) * 20, y = (Math.random() - .5) * 20; if (!Number.isFinite(g.hfAt(h, x, y))) nan++; }
    for (let k = 0; k < 4000; k++) {
      const x = (Math.random() - .5) * 200, y = -20 + Math.random() * (h.len + 60), t = g.terrainFor(h, x, y);
      g.terrainFor.sd(h, x, y, out);
      const m = Math.min(...out.map(Math.abs)); if (m < 0.02) continue; // right on an edge
      n++;
      const sh = out[0] > 0, gr = out[1] > 0, fw = out[2] > 0, sa = out[3] > 0;
      const ok = sh === ['fairway', 'tee', 'fringe', 'green'].includes(t) && gr === (t === 'green') && fw === (t === 'fairway') && sa === (t === 'sand');
      if (!ok) { bad++; if (ex.length < 5) ex.push({ c: c.th.id, x: +x.toFixed(1), y: +y.toFixed(1), t, out: out.map(v => +v.toFixed(2)) }); }
    } } });
  return { holes, teeOk, samples: n, mismatches: bad, nanHeights: nan, ex };
});
console.log(JSON.stringify(r), errs.join(" | "));
const fail = r.mismatches || r.nanHeights || r.teeOk !== r.holes || errs.length; console.log(fail ? "FAIL" : "surface edges OK"); process.exitCode = fail ? 1 : 0;
await b.close();
