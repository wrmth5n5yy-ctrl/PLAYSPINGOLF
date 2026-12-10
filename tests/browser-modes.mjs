// Browser smoke test: every mode starts, swings (the ball leaves the tee), and the page throws no errors.
// Takes ~1 min per mode on swiftshader.
// Usage: serve public/ (python3 -m http.server 8123 -d public) then: node tests/browser-modes.mjs [baseUrl] [shotDir]
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const base = process.argv[2] || 'http://localhost:8123/';
const shots = process.argv[3] || null;
const MODES = ['stroke', 'match', 'ctp', 'drive', 'tour', 'range'];
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let fail = 0;
for (const mode of MODES) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = [];
  page.on('pageerror', e => errs.push(e.message));
  page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::|favicon|404|WebSocket|fetch/i.test(m.text())) errs.push('console: ' + m.text()); });
  await page.goto(base, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__golf && window.__golf.startRound, null, { timeout: 60000 });
  await page.evaluate(m => { const g = window.__golf; g.S.mode = m; g.S.course = 0; g.startRound(); }, mode);
  await page.waitForFunction(() => window.__golf.S.hole && window.__golf.S.state !== 'loading', null, { timeout: 90000 });
  await page.waitForTimeout(1500);
  const before = await page.evaluate(() => ({ st: window.__golf.S.state, x: window.__golf.S.ball.x, y: window.__golf.S.ball.y }));
  await page.evaluate(() => { const g = window.__golf; g.S.state = 'aim'; g.doSwing(0.9, 0, 1); });
  let moved = null;
  for (let i = 0; i < 60 && !moved; i++) {
    await page.waitForTimeout(500);
    moved = await page.evaluate(b => { const S = window.__golf.S; const f = S.flying; const d = f ? Math.hypot(f.x - b.x, f.y - b.y) : Math.hypot(S.ball.x - b.x, S.ball.y - b.y); return d > 5 ? Math.round(d) : null; }, before);
  }
  if (shots) await page.screenshot({ path: `${shots}/mode-${mode}.png` });
  const ok = !errs.length && moved;
  if (!ok) fail++;
  console.log(`${ok ? 'PASS' : 'FAIL'} ${mode}: ball left the tee (${moved ?? 'no'} yd when first checked)${errs.length ? ' errors: ' + errs.slice(0, 3).join(' | ') : ''}`);
  await page.close();
}
await browser.close();
console.log(fail ? `${fail} mode(s) failed` : 'all modes passed');
process.exit(fail ? 1 : 0);
