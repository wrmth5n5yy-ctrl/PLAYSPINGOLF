// Exports a course from the web game for the Unreal version: per hole the height grid, surface grid, ponds, trees, pin and
// the game's own painted ground texture (JPEG), so the Blender builder (build_holes.py) makes the same holes.
// Usage: serve public/ (python3 -m http.server 8123 -d public), then
//   node unreal/blender/dump_course.mjs <outDir> [courseId=meadow] [holes=18] [step=2] [baseUrl]
// Writes <outDir>/course_dump.json and <outDir>/tex_<n>.jpg.
import { createRequire } from 'module';
import fs from 'fs'; import path from 'path';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const [outDir, courseId = 'meadow', nHoles = '18', step = '2', base = 'http://localhost:8123/'] = process.argv.slice(2);
if (!outDir) { console.error('usage: node dump_course.mjs <outDir> [courseId] [holes] [step] [baseUrl]'); process.exit(1); }
fs.mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
await page.goto(base, { waitUntil: 'load' });
await page.waitForFunction(() => window.__golf && window.__golf.courseHoles, null, { timeout: 60000 });
const n = await page.evaluate(({ id, n }) => {
  const g = window.__golf, c = g.COURSES.find(x => x.id === id); if (!c) throw new Error('no course ' + id);
  window.__dump = g.courseHoles(c, n); window.__dumpC = c; return window.__dump.length;
}, { id: courseId, n: +nHoles });
const SURF = ['rough', 'fairway', 'tee', 'fringe', 'green', 'sand', 'water'];
const out = [];
for (let i = 0; i < n; i++) {
  const d = await page.evaluate(({ i, st, SURF }) => {
    const g = window.__golf, h = window.__dump[i], c = window.__dumpC, th = h.th || c.th;
    g.buildTerrain(h); g.buildTexture(h);
    const hf = h.hf, x0 = hf.x0, y0 = hf.y0, nx = Math.floor((hf.nx - 1) / st) + 1, ny = Math.floor((hf.ny - 1) / st) + 1;
    const H = [], S = [];
    for (let j = 0; j < ny; j++) for (let k = 0; k < nx; k++) {
      const x = x0 + k * st, y = y0 + j * st; H.push(+g.hfAt(h, x, y).toFixed(3)); S.push(SURF.indexOf(g.terrainFor(h, x, y)));
    }
    const t = h.tex, PXY = t.c.width / t.w || 3;
    const col = (v) => Array.isArray(v) ? v[1] : v;
    return { n: i + 1, par: h.par, len: Math.round(h.len), nx, ny, x0, y0, st, h: H, s: S,
      water: h.water.map(w => w.z), trees: h.trees.map(t2 => [+t2.x.toFixed(2), +t2.y.toFixed(2), +t2.r.toFixed(2), +t2.h.toFixed(2)]),
      pin: [h.px, h.py], tee: [0, 0, g.hfAt(h, 0, 0)], kind: (th.tree && th.tree.kind) || 'broad',
      th: { rough: th.rough, fair: th.fair, tee: th.tee, green: col(th.gcol), sand: col(th.sand), water: col(th.water) },
      texRect: { x0: t.x0, y1: t.y1, wYd: t.c.width / 3, hYd: t.c.height / 3 }, jpg: t.c.toDataURL('image/jpeg', 0.88) };
  }, { i, st: +step, SURF });
  const file = `tex_${d.n}.jpg`; fs.writeFileSync(path.join(outDir, file), Buffer.from(d.jpg.split(',')[1], 'base64'));
  d.tex = file; delete d.jpg; out.push(d);
  console.log(`hole ${d.n}: par ${d.par}, ${d.len} yd, grid ${d.nx}x${d.ny}, ${d.trees.length} trees`);
}
fs.writeFileSync(path.join(outDir, 'course_dump.json'), JSON.stringify(out));
await browser.close();
