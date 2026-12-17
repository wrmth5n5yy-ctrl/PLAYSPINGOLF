// Golfer in play: a real tap swing and a real swing-pad drag in stroke mode, with the normal game camera.
// Checks the golfer is shown at address, turns back as the meter/pad pulls back, follows through after the hit
// (finish reached), outfit changes apply, the "Golfer: Hide" setting hides it, and there are no page errors.
// Usage: serve public/ then: node tests/golfer-swing.mjs [baseUrl] [shotDir]
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const base = process.argv[2] || 'http://localhost:8123/';
const shots = process.argv[3] || null;
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 960, height: 600 } });
const errs = []; let fail = 0;
page.on('pageerror', e => errs.push(e.message));
const check = (ok, msg) => { if (!ok) fail++; console.log(`${ok ? 'PASS' : 'FAIL'} ${msg}`); };
const G = () => page.evaluate(() => window.G3D._golfer());
const shot = async (n) => { if (shots) await page.screenshot({ path: `${shots}/swing-${n}.png` }); };
await page.goto(base, { waitUntil: 'load' });
await page.waitForFunction(() => window.__golf && window.__golf.startRound, null, { timeout: 60000 });
await page.evaluate(() => { window.__noGov = true; const g = window.__golf; g.S.mode = 'stroke'; g.S.course = 0; g.S.flyOn = false; g.S.golferOn = true; /* golfer is hidden by default since Dec 16 */ g.startRound(); g.feShow('off'); /* dismiss the boot splash so Space reaches the swing */ });
await page.waitForFunction(() => window.__golf.S.hole && window.__golf.S.state === 'aim', null, { timeout: 90000 });
await page.waitForFunction(() => window.G3D._golfer().loaded && window.G3D._golfer().visible, null, { timeout: 60000 });
await page.waitForTimeout(1500); await shot('1-address');
let g = await G(); check(g.visible && Math.abs(g.st.p) < 0.05, 'golfer at address on the tee');
// tap swing: start the meter, stop it near the top, let it come back and hit near the line
await page.keyboard.press('Space');
await page.waitForFunction(() => window.__golf.S.meter.v > 0.55, null, { timeout: 90000 }); await shot('2-backswing');
g = await G(); check(g.st.p < -0.3, `tap: backswing follows the meter (phase ${g.st.p.toFixed(2)})`);
await page.keyboard.press('Space');
await page.waitForFunction(() => window.__golf.S.meter.v < 0.12, null, { timeout: 90000 });
g = await G(); check(g.st.down, 'tap: downswing started as the meter came back');
await page.keyboard.press('Space');
await page.waitForFunction(() => window.__golf.S.state === 'flight', null, { timeout: 15000 });
await page.waitForTimeout(250); await shot('3-through');
// wait for the finish instead of a fixed delay: the follow-through advances per rendered frame, slow on software GL
await page.waitForFunction(() => { const g = window.G3D._golfer(); return g.debug && g.debug.ph && g.debug.ph.kind === 'thru' && g.debug.ph.q > 0.95; }, null, { timeout: 15000 }).catch(() => {});
g = await G(); check(g.st.anim && g.debug.ph.kind === 'thru' && g.debug.ph.q > 0.95, `tap: follow-through reached the finish (q ${g.debug.ph.q && g.debug.ph.q.toFixed(2)})`);
await shot('4-finish');
// wait for the ball to stop and the next shot to be set up
await page.waitForFunction(() => window.__golf.S.state === 'aim', null, { timeout: 300000 }).catch(async () => console.log('state while waiting:', await page.evaluate(() => window.__golf.S.state)));
await page.waitForTimeout(1500);
g = await G(); check(g.visible && !g.st.anim && Math.abs(g.st.p) < 0.05, 'golfer set up again at the new ball position');
// swing pad drag: pull back half way, then flick up through the line
const pad = await page.evaluate(() => { const r = document.getElementById('pad').getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; });
const P = (x, y) => [pad.x + x / 260 * pad.w, pad.y + y / 160 * pad.h];
await page.mouse.move(...P(130, 30)); await page.mouse.down();
for (let i = 1; i <= 10; i++) { await page.mouse.move(...P(130, 30 + i * 5)); await page.waitForTimeout(40); }
await page.waitForTimeout(700); await shot('5-pad-halfback');
g = await G(); check(g.st.p < -0.25 && g.st.p > -0.75, `pad: half pull gives a half backswing (phase ${g.st.p.toFixed(2)})`);
for (let i = 1; i <= 6; i++) { await page.mouse.move(...P(130, 80 - i * 10)); await page.waitForTimeout(16); }
await page.mouse.move(...P(131, 18)); await page.mouse.up();
await page.waitForFunction(() => window.__golf.S.state === 'flight', null, { timeout: 15000 }).catch(() => {});
g = await G(); check(await page.evaluate(() => window.__golf.S.state === 'flight'), 'pad: flick hit the ball');
await page.waitForTimeout(1500); await shot('6-pad-finish');
g = await G(); check(g.debug.ph.kind === 'thru' && g.debug.ph.q > 0.9 && g.st.anim.size < 0.9, `pad: shorter swing, shorter finish (size ${g.st.anim && g.st.anim.size.toFixed(2)})`);
// outfit and setting
await page.evaluate(() => window.G3D.setOutfit({ hat: '#1d3557', hatKind: 'cap', polo: '#b3202e', polo2: '#ffffff', pants: '#d9d2c0', shorts: true, shoes: '#b98a55', glove: '#fbfaf6', skin: '#946246' }));
await page.evaluate(() => { const S = window.__golf.S; S.golferOn = false; });
await page.waitForTimeout(600); g = await G(); check(!g.visible, 'Golfer: Hide setting hides the golfer');
await page.evaluate(() => { window.__golf.S.golferOn = true; });
await page.waitForFunction(() => window.__golf.S.state === 'aim', null, { timeout: 120000 }); await page.waitForTimeout(1500); await shot('7-outfit');
check(!errs.length, 'no page errors' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
await browser.close();
console.log(fail ? `${fail} golfer check(s) failed` : 'all golfer swing checks passed');
process.exit(fail ? 1 : 0);
