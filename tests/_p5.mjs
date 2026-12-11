import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
const p = await b.newPage();
await p.addInitScript(() => { localStorage.setItem('sg2:set', JSON.stringify({ quality: 2, sound: false })); localStorage.setItem('sg2:fe:seen','1'); });
await p.goto('http://localhost:8123/'); await p.waitForFunction(() => window.__golfT, null, { timeout: 120000 });
console.log(JSON.stringify(await p.evaluate(() => {
  const G = window.__golf, out = {};
  for (const c of G.COURSES) { const hs = G.courseHoles(c, 18); let t = 0, tt = 0, mx = 0; for (const h of hs) { const a = performance.now(); G.buildTerrain(h); const m = performance.now() - a; t += m; mx = Math.max(mx, m); const b2 = performance.now(); G.buildTexture(h); tt += performance.now() - b2; h.tex = null; h.hf = null; } out[c.id] = [Math.round(t / hs.length), Math.round(mx), Math.round(tt / hs.length)]; }
  return out;
})));
await b.close();
