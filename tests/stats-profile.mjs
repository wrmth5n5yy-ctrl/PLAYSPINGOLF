// Plays a 3-hole stroke round and a few range shots through the real game flow (swings, physics stepped in-page,
// finishShot, hole-outs, scorecard), then checks the lifetime statistics and renders every Profile & stats tab.
// Usage: serve public/ on :8123, then node tests/stats-profile.mjs [baseUrl] [shotDir]
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const base = process.argv[2] || 'http://localhost:8123/', shots = process.argv[3] || null;
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 1280, height: 800 } }); const errs = [];
p.on('pageerror', e => errs.push(e.message));
await p.goto(base);
await p.waitForFunction(() => window.__golf && window.__golf.startRound, null, { timeout: 60000 });
await p.evaluate(() => localStorage.removeItem('sg3:stats'));
await p.reload(); await p.waitForFunction(() => window.__golf && window.__golf.startRound, null, { timeout: 60000 });
const play = async (mode, n) => p.evaluate(async ([mode, n]) => {
  const g = window.__golf, S = g.S; g.S.mode = mode; g.S.course = 0; g.S.nHoles = n; g.startRound();
  const wait = () => new Promise(r => { const k = () => (S.state !== 'loading' && S.hole ? r() : setTimeout(k, 50)); k(); });
  await wait(); let swings = 0;
  for (let guard = 0; guard < 120; guard++) {
    if (S.state === 'holeover') { // like a player: wait for the result card, then press Next
      await new Promise(r => { let t = 0; const k = () => (document.getElementById('overlay').classList.contains('show') || t++ > 100 ? r() : setTimeout(k, 50)); k(); });
      if (S.hi >= S.round.holes.length - 1) { g.finalCard ? g.finalCard() : null; break; } document.getElementById('overlay').classList.remove('show'); g.startHole(S.hi + 1); await wait(); continue; }
    if (mode === 'range' && swings >= n) break;
    S.state = 'aim'; g.doSwing(S.sug && S.sug.pw ? S.sug.pw : 1, (Math.random() - .5) * .2, .9); swings++;
    const ball = S.flying; let k = 0; while (ball && !ball.done && k++ < 40000) g.stepBall(ball, 1 / 120);
    if (S.flying === ball) g.finishShot();
    if (mode === 'range') { S.state = 'aim'; }
  }
  return swings;
}, [mode, n]);
const sw1 = await play('stroke', 3);
const sw2 = await play('range', 6);
const st = await p.evaluate(() => JSON.parse(JSON.stringify(window.__golf.STATS)));
await p.evaluate(() => { document.getElementById('overlay').classList.remove('show'); window.__golf.openMenu(); });
const tabs = {};
for (const t of ['profile', 'stats', 'clubs', 'records']) {
  await p.evaluate(t => window.__golf.profOpen(t), t);
  await p.waitForTimeout(400);
  tabs[t] = await p.evaluate(() => document.getElementById('profBody').innerText.length);
  if (shots) await p.screenshot({ path: `${shots}/prof-${t}.png`, timeout: 120000 });
}
const checks = {
  roundRecorded: st.done.stroke === 1 && st.recent.length === 1 && st.recent[0].n === 3,
  holes: st.holes === 3,
  rangeShotsCounted: Object.values(st.clubs).reduce((a, c) => a + c.n, 0) >= sw1 + sw2 - 1,
  started: st.started.stroke === 1 && st.started.range === 1,
  tabsRender: Object.values(tabs).every(n => n > 40),
  noErrors: !errs.length,
};
console.log(JSON.stringify({ swings: [sw1, sw2], holes: st.holes, strokes: st.strokes, par: st.par, sc: st.sc, clubs: Object.keys(st.clubs), tabs, errs: errs.slice(0, 3) }));
const ok = Object.values(checks).every(Boolean); console.log(ok ? 'stats & profile OK' : 'FAIL ' + JSON.stringify(checks));
await b.close(); process.exitCode = ok ? 0 : 1;
