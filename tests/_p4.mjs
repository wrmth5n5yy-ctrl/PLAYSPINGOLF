import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
const p = await b.newPage();
await p.addInitScript(() => { localStorage.setItem('sg2:set', JSON.stringify({ quality: 2, sound: false })); localStorage.setItem('sg2:fe:seen','1'); });
await p.goto('http://localhost:8123/'); await p.waitForFunction(() => window.__golfT, null, { timeout: 120000 });
console.log(JSON.stringify(await p.evaluate(() => {
  const G = window.__golf, out = [];
  const look = (h, kind, thr) => { G.buildTerrain(h); const pts = []; for (let y = -60; y < h.len + 90; y++) for (let x = -200; x < 200; x++) { if (G.terrainFor(h, x, y) !== kind) continue; const g = G.hfGrad(h, x, y), m = Math.hypot(g.x, g.y); if (m > thr && !h.bunkers.some(b => Math.hypot(b.x - x, b.y - y) < b.r + 3) ) pts.push([x, y, +m.toFixed(2), +(Math.hypot(x - h.gx, y - h.gy) - h.gr).toFixed(1), Math.round(Math.hypot(x, y)), Math.round(Math.min(99, ...h.water.map(w => Math.hypot(x - w.x, y - w.y) - w.r)))]); } return pts; };
  { const c = G.COURSES[2], h = G.courseHoles(c, 13)[12]; G.buildTerrain(h); const row = []; for (let x = 30; x <= 60; x += 1) row.push([x, +G.hfAt(h, x, 372).toFixed(2), G.terrainFor(h, x, 372)[0]]);
    out.push(['cliffs13', h.sea, h.gx, h.gy, h.gr, h.greenZ, h.teeZ, h.water.map(w => [Math.round(w.x), Math.round(w.y), Math.round(w.r), +w.z.toFixed(2)]), h.bunkers.map(b => [Math.round(b.x), Math.round(b.y), Math.round(b.r)]), row]); }
  return out;
})));
await b.close();
