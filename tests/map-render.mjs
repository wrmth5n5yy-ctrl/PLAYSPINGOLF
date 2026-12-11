// Visual pass: loads every hole of the chosen courses in the real 3D engine (Medium graphics) and photographs it from
// the tee, from beside the landing area and from short of the green, then puts each course on one contact sheet.
// Software rendering is slow, so frames are only taken once the hole has finished loading.
// Usage: serve public/, then node tests/map-render.mjs [baseUrl] [outDir] [courseIds,comma] [holes e.g. 1-18]
import { createRequire } from 'module';
import fs from 'fs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const base = process.argv[2] || 'http://localhost:8123/';
const outDir = process.argv[3] || '/tmp/map-render';
const only = process.argv[4] ? process.argv[4].split(',') : null;
const HS = (process.argv[5] || '1-18').includes('-') ? (([a, b]) => Array.from({ length: b - a + 1 }, (_, k) => a + k))((process.argv[5] || '1-18').split('-').map(Number)) : process.argv[5].split(',').map(Number);
fs.mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-dev-shm-usage'] });
const page = await browser.newPage({ viewport: { width: 800, height: 450 } });
await page.addInitScript(() => { try { localStorage.setItem('sg2:set', JSON.stringify({ quality: 1, sound: false, flyOn: false, resMul: .75 })); localStorage.setItem('sg2:fe:seen', '1'); } catch (e) { } });
const errs = []; page.on('pageerror', e => errs.push(e.message));
await page.goto(base);
// photograph the course, not the HUD (the 2D overlay with the ball, aim line and pin label stays)
await page.addStyleTag({ content: 'body > *:not(#cv3):not(#cv):not(script) { visibility: hidden !important }' }).catch(() => {}); await page.waitForFunction(() => window.__golf && window.__golfT && window.G3D, null, { timeout: 180000 });
const courses = await page.evaluate(() => window.__golf.COURSES.map(c => c.id));
const report = {};
for (const cid of courses) {
  if (only && !only.includes(cid)) continue;
  report[cid] = [];
  await page.evaluate((cid) => { const G = window.__golf, S = G.S; S.course = G.COURSES.findIndex(c => c.id === cid); S.mode = G.COURSES[S.course].tour ? 'tour' : 'stroke'; S.nHoles = 18; S.flyOn = false; S.wxSel = 1; S.tmSel = 2; { const c = G.COURSES[S.course], SV = G.SAVE; if (SV.bp && SV.bp.maps) SV.bp.maps[c.id] = true; if (SV.courses) SV.courses[c.id] = true; } G.startRound(); }, cid);
  for (const hn of HS) { const i = hn - 1;
    const has = await page.evaluate((i) => i < window.__golf.S.round.holes.length, i); if (!has) break;
    await page.evaluate((i) => { if (window.__golf.S.hi !== i) window.__golfStartHole(i); }, i);
    await page.waitForFunction((i) => window.__golf.S.hi === i && window.__golf.S.state === 'aim' && window.__golf.S.hole && window.__golf.S.hole.tex, i, { timeout: 120000 }).catch(() => {});
    // wait for the engine to finish building the hole (grass, trees, props)
    // the engine builds the hole on the next frames: let it start, then wait until nothing is left loading
    await page.waitForTimeout(4000);
    await page.waitForFunction(() => { const l = window.G3D.loading && window.G3D.loading(); return !l || !l.total || l.done >= l.total; }, null, { timeout: 120000 }).catch(() => {});
    await page.waitForTimeout(1500);
    const mem = await page.evaluate(() => { const i = window.G3D.info && window.G3D.info(); return { geos: i && i.geos, tex: i && i.tex, heapMB: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null }; });
    const views = await page.evaluate(() => {
      const G = window.__golf, h = G.S.hole, z = (x, y) => G.hfAt(h, x, y), P = h.path, n = P.length;
      const mid = P[Math.round(n * .55)], m2 = P[Math.min(n - 1, Math.round(n * .55) + 2)], dx = m2[0] - mid[0], dy = m2[1] - mid[1], L = Math.hypot(dx, dy) || 1;
      const look = (x, y, cz, tx, ty, tz) => ({ x, y, z: cz, yaw: Math.atan2(tx - x, ty - y), pitch: Math.atan2(cz - tz, Math.hypot(tx - x, ty - y)) });
      const sx = mid[0] - dy / L * 75, sy = mid[1] + dx / L * 75;
      const gA = Math.atan2(h.gx - P[n - 3][0], h.gy - P[n - 3][1]), ax = h.gx - Math.sin(gA) * 38, ay = h.gy - Math.cos(gA) * 38;
      return [
        look(-Math.sin(Math.atan2(P[3][0], P[3][1])) * 9, -Math.cos(Math.atan2(P[3][0], P[3][1])) * 9, z(0, 0) + 4.5, P[Math.round(n * .5)][0], P[Math.round(n * .5)][1], z(P[Math.round(n * .5)][0], P[Math.round(n * .5)][1])),
        look(sx, sy, z(sx, sy) + 38, mid[0], mid[1], z(mid[0], mid[1])),
        look(ax, ay, z(ax, ay) + 7, h.px, h.py, z(h.px, h.py)),
      ];
    });
    for (let v = 0; v < views.length; v++) {
      await page.evaluate((o) => { window.__camOv = o; }, views[v]);
      await page.waitForTimeout(1800);
      await page.screenshot({ path: `${outDir}/${cid}-${String(i + 1).padStart(2, '0')}-${v}.jpg`, quality: 70, type: 'jpeg' });
    }
    await page.evaluate(() => { window.__camOv = null; });
    report[cid].push({ hole: i + 1, ...mem });
    console.log(cid, 'hole', i + 1, 'photographed');
  }
}
fs.writeFileSync(`${outDir}/report.json`, JSON.stringify({ report, errs }, null, 1));
if (errs.length) console.log('page errors:', errs.slice(0, 5));
await browser.close();
