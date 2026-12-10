// Main menu: on desktop and phone sizes, TEE OFF is on screen without scrolling, the play tiles and account buttons are
// there, picking a mode/course updates the summary next to TEE OFF, the folded Conditions / Difficulty / Settings sections
// open, and TEE OFF starts the round. Usage: serve public/ then: node tests/menu-layout.mjs [baseUrl] [shotDir]
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const base = process.argv[2] || 'http://localhost:8123/';
const shots = process.argv[3] || null;
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let fail = 0; const check = (ok, msg) => { if (!ok) fail++; console.log(`${ok ? 'PASS' : 'FAIL'} ${msg}`); };
for (const [name, vp] of [['desktop', { width: 1366, height: 768 }], ['phone', { width: 390, height: 844 }]]) {
  const page = await browser.newPage({ viewport: vp }); const errs = [];
  await page.addInitScript(() => { try { if (!localStorage.getItem("sg2:set")) localStorage.setItem("sg2:set", JSON.stringify({ quality: 2, resMul: .7, grassMul: 0, sound: false })); } catch (e) { } }); // keeps the software renderer responsive
  page.on('pageerror', e => errs.push(e.message));
  await page.goto(base, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__golf && window.__golf.startRound, null, { timeout: 60000 });
  // the round setup screen is reached from the main menu with PLAY
  await page.evaluate(() => window.__golf.feShow("setup"));
  await page.waitForTimeout(1500);
  const inView = (sel) => page.evaluate(s => { const r = document.querySelector(s).getBoundingClientRect(); return r.width > 0 && r.top >= 0 && r.bottom <= innerHeight + 1; }, sel);
  check(await inView('#startBtn'), `${name}: TEE OFF on screen without scrolling`);
  // the clubhouse and the other ways to play live in the main menu hub now; the setup screen keeps to the round
  for (const id of ['mShop', 'mPass', 'mProf', 'mDaily', 'mCareer', 'mRtg', 'mCoop']) check(!(await page.isVisible('#' + id)), `${name}: #${id} left to the main menu`);
  check(await page.isVisible('#mBack'), `${name}: back to main menu shown`);
  await page.click('.mcard[data-id="match"]'); await page.click('.ccard[data-i="1"]');
  const sum = await page.textContent('#mSum'); check(/Match Play/.test(sum) && /Desert Mesa/.test(sum), `${name}: summary follows the picks ("${sum}")`);
  await page.evaluate(() => { document.getElementById('menu').scrollTop = 1e5; });
  check(await inView('#startBtn'), `${name}: TEE OFF still on screen after scrolling`);
  for (const [i, sel] of [[0, '#menu .seg-wx'], [1, '#menu .diffbox .dpre'], [2, '#menu .seg-gfx']]) {
    await page.click(`#menu details.msec:nth-of-type(${i + 1}) > summary`);
    check(await page.isVisible(sel), `${name}: folded section ${i + 1} opens (${sel})`);
  }
  if (shots) await page.screenshot({ path: `${shots}/menu-${name}-open.png` });
  await page.click('.mcard[data-id="stroke"]'); await page.click('.ccard[data-i="0"]');
  await page.click('#startBtn');
  await page.waitForFunction(() => window.__golf.S.hole && !window.__golf.S.menu && window.__golf.S.state !== 'loading', null, { timeout: 90000 }).catch(() => {});
  check(await page.evaluate(() => !window.__golf.S.menu && window.__golf.S.mode === 'stroke'), `${name}: TEE OFF starts the round`);
  check(!errs.length, `${name}: no page errors${errs.length ? ': ' + errs.slice(0, 2).join(' | ') : ''}`);
  await page.close();
}
await browser.close();
console.log(fail ? `${fail} menu check(s) failed` : 'menu checks passed');
process.exit(fail ? 1 : 0);
