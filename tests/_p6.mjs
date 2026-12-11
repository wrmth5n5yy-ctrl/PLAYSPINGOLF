import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 800, height: 450 } });
await p.addInitScript(() => { localStorage.setItem('sg2:set', JSON.stringify({ quality: 1, sound: false, flyOn: false, resMul: .75 })); localStorage.setItem('sg2:fe:seen','1'); });
await p.goto('http://localhost:8123/'); await p.waitForFunction(() => window.__golfT && window.G3D, null, { timeout: 180000 });
await p.addStyleTag({ content: 'body > *:not(#cv3):not(#cv):not(script) { visibility: hidden !important }' });
await p.evaluate(() => { const G = window.__golf, S = G.S; S.course = 5; S.mode = 'tour'; S.flyOn = false; S.wxSel = 1; S.tmSel = 2; G.startRound(); });
await p.waitForFunction(() => window.__golf.S.state === 'aim', null, { timeout: 120000 });
await p.waitForTimeout(8000);
await p.evaluate(() => window.__golfStartHole(8));
for (const t of [3, 10, 25]) {
  await p.waitForTimeout(t * 1000);
  const info = await p.evaluate(() => { const G = window.__golf, h = G.S.hole, l = window.G3D.loading(); return { hi: G.S.hi, st: G.S.state, l, info: window.G3D.info(), teeZ: h.teeZ, hz: G.hfAt(h, 0, 0), heightAt: window.G3D.heightAt(0, 0), heightAt2: window.G3D.heightAt(9, -5) , hf: G.hfAt(h, 9, -5)}; });
  console.log(t, JSON.stringify(info));
  await p.evaluate(() => { const h = window.__golf.S.hole, P = h.path, a = Math.atan2(P[3][0], P[3][1]); window.__camOv = { x: -Math.sin(a) * 9, y: -Math.cos(a) * 9, z: window.__golf.hfAt(h, 0, 0) + 4.5, yaw: a, pitch: .2 }; });
  await p.waitForTimeout(2500);
  await p.screenshot({ path: `/tmp/aug9-${t}.jpg`, type: 'jpeg', quality: 70 });
}
await b.close();
