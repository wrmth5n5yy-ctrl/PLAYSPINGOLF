// Front-end test: boot -> title -> hub, every hub entry, both modals, the setup screen and back, keyboard navigation,
// return to the hub after a round, and screenshots at several window sizes.
// Usage: serve public/ (python3 -m http.server 8123 -d public), then node tests/frontend.mjs [baseUrl] [shotDir]
// Clicks are dispatched as DOM clicks after checking the element is visible and top-most at its centre, because the
// software renderer used in CI draws only 1-2 frames a second and Playwright's pointer clicks time out against it.
import { createRequire } from 'module';
import fs from 'fs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const base = process.argv[2] || 'http://localhost:8123/';
const shotDir = process.argv[3] || null;
if (shotDir) fs.mkdirSync(shotDir, { recursive: true });

let fails = 0; const errs = [];
const ok = (c, m) => { console.log(`${c ? 'PASS' : 'FAIL'}  ${m}`); if (!c) fails++; };
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-dev-shm-usage'] });
const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 } });
// lowest settings so the software renderer keeps up; does not change what is being tested
await ctx.addInitScript(() => { try { localStorage.setItem('sg2:set', JSON.stringify({ quality: 2, resMul: .7, grassMul: 0, sound: false })); } catch (e) { } });
const page = await ctx.newPage();
page.on('pageerror', e => errs.push(e.message));
await page.goto(base, { waitUntil: 'load' });
await page.waitForFunction(() => window.__golf && window.__golf.startRound, null, { timeout: 120000 });

const screen = () => page.evaluate(() => ['boot', 'title', 'hub', 'setup'].find(s => document.body.classList.contains('fe-' + s)) || 'off');
const waitScreen = (s, t = 20000) => page.waitForFunction(s => document.body.classList.contains('fe-' + s), s, { timeout: t }).then(() => true, () => false);
const click = sel => page.evaluate(sel => {
  const el = document.querySelector(sel); if (!el) return 'missing';
  const r = el.getBoundingClientRect(); if (!r.width || !r.height) return 'hidden';
  const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
  if (!top || !(top === el || el.contains(top))) return 'covered by ' + (top ? top.id || top.className : 'nothing');
  el.click(); return 'ok';
}, sel);
const shot = async n => { if (shotDir) await page.screenshot({ path: `${shotDir}/${n}.png` }); };
const closeAny = () => page.evaluate(() => {
  for (const id of ['pClose', 'carClose', 'profClose', 'dailyClose', 'rtgClose', 'shClose', 'coClose']) { const p = document.getElementById(id); if (p && p.offsetParent) p.click(); }
  document.querySelectorAll('.fe-modal.show').forEach(m => m.classList.remove('show'));
});

ok(await screen() === 'boot', 'starts on the boot screen');
await shot('01-boot');
await page.keyboard.press('Space');
ok(await waitScreen('title', 5000), 'any key skips the boot sequence to the title');
await page.waitForTimeout(1500); await shot('02-title');
ok(await page.evaluate(() => getComputedStyle(document.getElementById('menu')).display === 'none'), 'round setup is hidden behind the title');
await page.keyboard.press('Enter');
ok(await waitScreen('hub', 5000), 'a key on the title opens the main menu');
await page.waitForTimeout(1200); await shot('03-hub');

const items = await page.evaluate(() => [...document.querySelectorAll('#feNav .fe-item, #feClub .fe-club')].map(b => b.dataset.fe));
ok(items.length === 13, `hub has 13 entries (${items.join(', ')})`);

// what each entry must do
const expect = {
  play: async () => (await screen()) === 'setup',
  quick: async () => page.evaluate(() => !window.__golf.S.menu),
  career: async () => page.evaluate(() => document.getElementById('career').classList.contains('show') || !!document.querySelector('#career.show, #carSign')),
  tour: async () => (await screen()) === 'setup' && await page.evaluate(() => window.__golf.S.mode === 'tour' && window.__golf.COURSES[window.__golf.S.course].tour),
  chal: async () => page.evaluate(() => document.getElementById('feChal').classList.contains('show')),
  practice: async () => page.evaluate(() => !window.__golf.S.menu && window.__golf.S.mode === 'range'),
  rtg: async () => page.evaluate(() => document.getElementById('rtg').classList.contains('show')),
  multi: async () => page.evaluate(() => document.getElementById('lobby').classList.contains('show')),
  prof: async () => page.evaluate(() => document.getElementById('prof').classList.contains('show')),
  shop: async () => page.evaluate(() => document.getElementById('shop').classList.contains('show')),
  pass: async () => page.evaluate(() => document.getElementById('pass').classList.contains('show')),
  set: async () => page.evaluate(() => document.getElementById('feSet').classList.contains('show')),
  title: async () => (await screen()) === 'title',
};
const backToHub = async () => {
  await closeAny();
  const s = await page.evaluate(() => window.__golf.S.menu);
  if (!s) await page.evaluate(() => window.__golf.openMenu());
  await page.evaluate(() => { const b = document.getElementById('mBack'); if (document.body.classList.contains('fe-setup') || document.body.classList.contains('fe-title')) (document.body.classList.contains('fe-setup') ? b : document.getElementById('fePress')).click(); });
  return waitScreen('hub', 30000);
};
for (const id of items) {
  const r = await click(`[data-fe="${id}"]`);
  if (r !== 'ok') { ok(false, `${id}: ${r}`); continue; }
  let good = false; for (let i = 0; i < 40 && !good; i++) { await page.waitForTimeout(250); good = await expect[id]().catch(() => false); }
  ok(good, `hub entry "${id}" does what it says`);
  if (['play', 'chal', 'set', 'career', 'multi'].includes(id)) await shot('04-' + id);
  ok(await backToHub(), `  and the player gets back to the main menu`);
}

// challenge modal: every option
for (const ch of ['ctp', 'drive', 'daily']) {
  await click('[data-fe="chal"]'); await page.waitForTimeout(300);
  ok(await click(`#feChal [data-ch="${ch}"]`) === 'ok', `challenge "${ch}" is clickable`);
  let good = false;
  for (let i = 0; i < 40 && !good; i++) { await page.waitForTimeout(250); good = await page.evaluate(ch => ch === 'daily' ? document.getElementById('daily').classList.contains('show') || !window.__golf.S.menu : !window.__golf.S.menu && window.__golf.S.mode === ch, ch); }
  ok(good, `challenge "${ch}" starts`);
  ok(await backToHub(), '  and returns to the main menu');
}

// settings modal: segment buttons change the setting and are saved
await click('[data-fe="set"]'); await page.waitForTimeout(300);
const before = await page.evaluate(() => localStorage.getItem('sg2:set'));
ok(await click('#feSet .seg-fly button:not(.on)') === 'ok', 'settings: hole flyover toggle clickable');
await page.waitForTimeout(300);
ok(before !== await page.evaluate(() => localStorage.getItem('sg2:set')), 'settings: change is saved');
await page.keyboard.press('Escape'); await page.waitForTimeout(200);
ok(!await page.evaluate(() => document.getElementById('feSet').classList.contains('show')), 'Esc closes the settings dialog');

// course carousel in the preview
await page.evaluate(() => document.querySelector('[data-fe="play"]').dispatchEvent(new MouseEvent('mouseenter')));
const c0 = await page.evaluate(() => window.__golf.S.course);
ok(await click('#feCourse .fe-cnext') === 'ok', 'course arrow clickable');
await page.waitForTimeout(400);
ok(c0 !== await page.evaluate(() => window.__golf.S.course), 'course arrow changes the selected course');

// keyboard navigation
await page.evaluate(() => document.querySelector('[data-fe="play"]').focus());
await page.keyboard.press('ArrowDown');
ok(await page.evaluate(() => document.querySelector('.fe-item.on')?.dataset.fe) === 'quick', 'arrow keys move through the menu');
await page.keyboard.press('ArrowUp');
await page.keyboard.press('Enter');
ok(await waitScreen('setup', 5000), 'Enter opens the focused entry');
await page.keyboard.press('Escape');
ok(await waitScreen('hub', 5000), 'Esc goes back from setup to the main menu');
await page.keyboard.press('Escape');
ok(await waitScreen('title', 5000), 'Esc from the main menu returns to the title');
await page.keyboard.press('Enter'); await waitScreen('hub', 5000);

// a round, then quit back: the hub comes back
await click('[data-fe="quick"]');
await page.waitForFunction(() => !window.__golf.S.menu, null, { timeout: 120000 }).catch(() => {});
await page.waitForFunction(() => !document.body.classList.contains('fe-on'), null, { timeout: 5000 }).catch(() => {});
ok(await screen() === 'off', 'front end hides during play');
await page.evaluate(() => window.__golf.openMenu());
ok(await waitScreen('hub', 10000), 'quitting a round returns to the main menu');

// layouts
for (const [w, h] of [[1920, 1080], [1366, 768], [1280, 720], [1024, 640], [900, 700], [800, 784], [800, 600], [640, 480], [412, 860]]) {
  await page.setViewportSize({ width: w, height: h }); await page.waitForTimeout(700);
  const bad = await page.evaluate(() => [...document.querySelectorAll('#feHub button')].filter(b => { const r = b.getBoundingClientRect(); return r.width && (r.right > innerWidth + 1 || r.left < -1); }).map(b => b.dataset.fe || b.className));
  const scroll = await page.evaluate(() => { const h = document.getElementById('feHub'); return h.scrollHeight > h.clientHeight + 2 ? getComputedStyle(h).overflowY : 'fits'; });
  ok(bad.length === 0 && (scroll === 'fits' || scroll === 'auto'), `layout ${w}x${h}: nothing off screen (${scroll})${bad.length ? ' ' + bad : ''}`);
  const overlap = await page.evaluate(() => { const els = ['.fe-hublogo', '#feNav', '#feClub', '#fePrev', '#feChip'].map(s => document.querySelector(s)).filter(e => e.getBoundingClientRect().height); const o = [];
    for (let i = 0; i < els.length; i++) for (let j = i + 1; j < els.length; j++) { const a = els[i].getBoundingClientRect(), b = els[j].getBoundingClientRect(); if (a.left < b.right - 2 && b.left < a.right - 2 && a.top < b.bottom - 2 && b.top < a.bottom - 2) o.push(els[i].id || els[i].className, els[j].id || els[j].className); } return o; });
  ok(overlap.length === 0, `layout ${w}x${h}: menu parts don't overlap${overlap.length ? ' (' + overlap.join(', ') + ')' : ''}`);
  await shot(`05-hub-${w}x${h}`);
}

ok(errs.length === 0, `no page errors${errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''}`);
await browser.close();
console.log(fails ? `\n${fails} failed` : '\nall passed');
process.exit(fails ? 1 : 0);
