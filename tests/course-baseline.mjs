// Course baseline (PROGRESS.md batch 01): for every course, the scheduled 18 holes from courseHoles(c, 18)
// get finite tee/cup heights, a tee at (0,0), a green under the pin (h.px, h.py), and agreement between the
// edge distances (terrainFor.sd) and physics surfaces (terrainFor) on 512 deterministic samples per hole.
// Also records failed requests (no query strings), HTTP errors, console warnings/errors and page errors.
// Usage: serve public/ locally, then
//   NODE_PATH=../checks/node_modules node tests/course-baseline.mjs [baseUrl] [chromeChannel]
// Exit code 1 on missing hooks or holes, geometry failures or page exceptions.
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const base = process.argv[2] || 'http://localhost:8123/';
const channel = process.argv[3];
const strip = u => { try { const x = new URL(u); return x.origin + x.pathname; } catch { return String(u).split('?')[0]; } };
const net = { failed: [], http: [] }, consoleWarn = [], consoleErr = [], pageErr = [];
let b, res;
try {
  b = await chromium.launch({ ...(channel ? { channel } : {}), args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage();
  p.on('pageerror', e => pageErr.push(e.message));
  p.on('console', m => { const t = m.type(); if (t === 'warning') consoleWarn.push(m.text()); else if (t === 'error') consoleErr.push(m.text()); });
  p.on('requestfailed', r => net.failed.push(strip(r.url()) + ' ' + (r.failure()?.errorText || '')));
  p.on('response', r => { if (r.status() >= 400) net.http.push(r.status() + ' ' + strip(r.url())); });
  await p.goto(base);
  await p.waitForFunction(() => window.__golf && window.__golf.makeHole, null, { timeout: 60000 });
  res = await p.evaluate(async () => {
    const g = window.__golf, N = 18, S = 512, EDGE = 0.02;
    const need = ['COURSES', 'courseHoles', 'buildTerrain', 'hfAt', 'terrainFor'];
    const gaps = need.filter(k => !g[k]);
    if (g.terrainFor && typeof g.terrainFor.sd !== 'function') gaps.push('terrainFor.sd');
    if (!g.COURSES?.length) gaps.push('empty course list');
    if (gaps.length) return { gaps, courses: 0, holes: 0, missing: [], samples: 0, errors: 0, fails: [] };
    const SHORT = ['tee', 'green', 'fringe', 'fairway'];
    const rng = s => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const r2 = v => +v.toFixed(2), out = [0, 0, 0, 0];
    let holes = 0, samples = 0, errors = 0, skipped = 0; const missing = [], fails = [];
    for (const c of g.COURSES) {
      // Let the browser handle pending network and render events between courses.
      await new Promise(resolve => setTimeout(resolve, 0));
      let hs; try { hs = g.courseHoles(c, N); } catch (e) { missing.push({ c: c.id, holes: 'all', err: e.message }); continue; }
      if (hs.length < N) missing.push({ c: c.id, have: hs.length, missing: Array.from({ length: N - hs.length }, (_, k) => hs.length + k + 1) });
      hs.forEach((h, i) => {
        holes++;
        const id = { c: c.id, hole: i + 1, seed: c.seed + i * 131, par: h.par };
        let first = null; const fail = (kind, d) => { errors++; if (!first) first = { ...id, kind, ...d }; };
        try { g.buildTerrain(h); } catch (e) { fail('buildTerrain', { err: e.message }); fails.push(first); return; }
        const teeZ = g.hfAt(h, 0, 0), cupZ = g.hfAt(h, h.px, h.py);
        if (!Number.isFinite(teeZ)) fail('teeHeight', { z: teeZ });
        if (!Number.isFinite(cupZ)) fail('cupHeight', { x: r2(h.px), y: r2(h.py), z: cupZ });
        const tt = g.terrainFor(h, 0, 0), ct = g.terrainFor(h, h.px, h.py);
        if (tt !== 'tee') fail('teeSurface', { t: tt });
        if (ct !== 'green') fail('cupSurface', { x: r2(h.px), y: r2(h.py), t: ct });
        const R = rng(id.seed);
        for (let k = 0; k < S; k++) {
          const x = (R() * 2 - 1) * 100, y = -20 + R() * (h.len + 60), t = g.terrainFor(h, x, y);
          g.terrainFor.sd(h, x, y, out);
          if (out.some(v => !Number.isFinite(v))) { fail('sdNonFinite', { x: r2(x), y: r2(y), out: out.slice() }); continue; }
          if (Math.min(...out.map(Math.abs)) < EDGE) { skipped++; continue; }
          samples++;
          const ok = (out[0] > 0) === SHORT.includes(t) && (out[1] > 0) === (t === 'green') && (out[2] > 0) === (t === 'fairway') && (out[3] > 0) === (t === 'sand');
          if (!ok) fail('sdMismatch', { x: r2(x), y: r2(y), t, out: out.map(r2) });
        }
        if (first) fails.push(first);
      });
    }
    return { gaps: [], courses: g.COURSES.length, holes, expected: g.COURSES.length * N, missing, samples, skippedEdge: skipped, errors, fails };
  });
} catch (e) {
  pageErr.push('harness: ' + e.message);
} finally {
  if (b) await b.close();
}
const r = res || { gaps: ['evaluate failed'], holes: 0, missing: [], errors: 0, fails: [] };
const summary = {
  ...r,
  net: { failed: net.failed.length, http: net.http.length, failedUrls: [...new Set(net.failed)].slice(0, 20), httpErrors: [...new Set(net.http)].slice(0, 20) },
  console: { warnings: consoleWarn.length, errors: consoleErr.length, firstWarnings: [...new Set(consoleWarn)].slice(0, 5), firstErrors: [...new Set(consoleErr)].slice(0, 5) },
  pageErrors: pageErr,
};
const incomplete = r.gaps.length > 0 || r.missing.length > 0 || r.holes !== r.expected;
const fail = incomplete || r.errors > 0 || pageErr.length > 0;
console.log(JSON.stringify(summary));
console.log(fail ? `FAIL${incomplete ? ' (incomplete coverage)' : ''}` : 'course baseline OK');
process.exitCode = fail ? 1 : 0;
