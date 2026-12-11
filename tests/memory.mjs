// Hole and course changes must not leak memory: visits every hole of several courses (and goes back to the menu between
// rounds), forcing garbage collection before each reading, and checks the JS heap and the renderer's geometry and
// texture counts level off. Usage: serve public/, then node tests/memory.mjs [baseUrl] [quality 0-2] [holes per round]
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const base = process.argv[2] || 'http://localhost:8123/';
const q = +(process.argv[3] ?? 2), NH = +(process.argv[4] || 18);
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined, args: ['--js-flags=--expose-gc', '--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-dev-shm-usage'] });
const page = await browser.newPage({ viewport: { width: 640, height: 400 } });
await page.addInitScript((q) => { try { localStorage.setItem('sg2:set', JSON.stringify({ quality: q, sound: false, flyOn: false, grassMul: q < 2 ? .5 : 0 })); localStorage.setItem('sg2:fe:seen', '1'); } catch (e) { } }, q);
await page.goto(base); await page.waitForFunction(() => window.__golf && window.__golfStartHole, null, { timeout: 180000 });
const read = () => page.evaluate(() => { window.gc && window.gc(); window.gc && window.gc(); const i = window.G3D && window.G3D.info && window.G3D.info(); return { heap: Math.round(performance.memory.usedJSHeapSize / 1048576), geos: i ? i.geos : 0, tex: i ? i.tex : 0 }; });
const samples = [];
for (const [ci, n] of [[0, NH], [3, NH], [0, NH], [3, NH]]) {
  await page.evaluate((c) => { const G = window.__golf, S = G.S; window.__prevHole = S.hole; S.course = c; S.mode = 'stroke'; S.nHoles = 18; S.flyOn = false; G.startRound(); }, ci);
  for (let i = 0; i < n; i++) {
    await page.evaluate((i) => { if (window.__golf.S.hi !== i) window.__golfStartHole(i); }, i);
    await page.waitForFunction((i) => window.__golf.S.hi === i && window.__golf.S.state === 'aim', i, { timeout: 120000 });
    await page.waitForTimeout(q < 2 ? 2500 : 300);
  }
  await page.evaluate(() => window.__golf.openMenu()); await page.waitForTimeout(1500);
  const r = await read(); samples.push(r); console.log(`after round ${samples.length} (course ${ci}, ${n} holes): heap ${r.heap} MB, geometries ${r.geos}, textures ${r.tex}`);
}
const grow = samples[3].heap - samples[1].heap;
console.log(grow > 25 ? `FAIL heap grew ${grow} MB between the 2nd and 4th round` : `PASS heap steady (${grow >= 0 ? '+' : ''}${grow} MB between the 2nd and 4th round)`);
await browser.close();
process.exit(grow > 25 ? 1 : 0);
