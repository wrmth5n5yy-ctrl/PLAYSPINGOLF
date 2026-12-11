// Plays every hole of every course from the first tee shot to the last putt through the game's real round flow
// (doSwing -> stepBall -> finishShot -> holeOut -> nextHole -> scorecard). A simple bot aims with the caddie (which reads
// wind and green break), swings at the suggested power with a small random miss, and keeps going. The physics runs
// faster than real time; everything else (lies, penalties, scoring, hole changes) is the game's own code.
// Reports per course: holes completed, strokes, pick-ups, water balls, tree hits, shots stuck or never finishing.
// Usage: serve public/, then node tests/play-rounds.mjs [baseUrl] [courseIds,comma]
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const base = process.argv[2] || 'http://localhost:8123/';
const only = process.argv[3] ? process.argv[3].split(',') : null;
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage'] });
const page = await browser.newPage({ viewport: { width: 1000, height: 640 } });
await page.addInitScript(() => { try { localStorage.setItem('sg2:set', JSON.stringify({ quality: 2, sound: false, flyOn: false })); localStorage.setItem('sg2:fe:seen', '1'); } catch (e) { } });
const errs = []; page.on('pageerror', e => errs.push(e.message));
await page.goto(base); await page.waitForFunction(() => window.__golf && window.__golfT, null, { timeout: 120000 });
const courses = await page.evaluate(() => window.__golf.COURSES.map(c => c.id));
let fails = 0;
for (const cid of courses) {
  if (only && !only.includes(cid)) continue;
  const t0 = Date.now();
  const r = await page.evaluate(async (cid) => {
    const G = window.__golf, T = window.__golfT, S = G.S, sleep = ms => new Promise(r => setTimeout(r, ms));
    S.course = G.COURSES.findIndex(c => c.id === cid); S.mode = G.COURSES[S.course].tour ? 'tour' : 'stroke'; S.nHoles = 18; S.flyOn = false;
    // test profile: unlock Fairway Pass and shop courses so the round really is on this course
    { const c = G.COURSES[S.course], SV = G.SAVE; if (SV.bp && SV.bp.maps) SV.bp.maps[c.id] = true; if (SV.courses) SV.courses[c.id] = true; } 
    G.startRound(); if (G.COURSES[S.course].id !== cid) return { error: 'course did not start' };
    const res = { holes: [], stuck: 0, nonFinish: 0, maxStrokes: 0 };
    for (let guard = 0; guard < 4000; guard++) {
      if (S.menu) break;
      if (S.state === 'loading') { await sleep(30); continue; }
      if (S.state === 'aim') {
        const h = S.hole, hn = S.hi, before = { x: S.ball.x, y: S.ball.y };
        try { T.caddieAim(); } catch (e) { }
        T.computeCaddie(true); const pw = Math.min(1, Math.max(.03, (S.sug ? S.sug.pw : 1)));
        T.doSwing(pw, (Math.random() - .5) * .08, .95);
        const b = S.flying; let n = 0; while (b && !b.done && n < 120 * 60) { G.stepBall(b, 1 / 120); n++; }
        if (!b.done) { res.nonFinish++; b.done = 'rest'; }
        T.finishShot();
        const rec = res.holes[hn] || (res.holes[hn] = { hole: hn + 1, par: h.par, shots: 0, water: 0, trees: 0, ends: [] }); rec.shots++;
        if (b.done === 'water') rec.water++; if (b.hit && b.hit.size) rec.trees++;
        if (b.done === 'rest' && Math.hypot(b.x - before.x, b.y - before.y) < .05 && !b.club.putter) res.stuck++;
        await sleep(5); continue;
      }
      if (S.state === 'holeover') {
        const rec = res.holes[S.hi]; if (rec && rec.score === undefined) { rec.score = S.scores[S.hi]; if (rec.score >= rec.par + 6) res.maxStrokes++; }
        if (document.getElementById('overlay').classList.contains('show')) { const nx = document.getElementById('next'); if (nx) nx.click(); else break; }
        await sleep(60); continue;
      }
      await sleep(30);
    }
    const card = document.getElementById('ocard').innerText.slice(0, 80);
    return { ...res, n: res.holes.filter(h => h && h.score !== undefined).length, total: S.scores.reduce((a, b) => a + b, 0), par: S.round.holes.reduce((a, h) => a + h.par, 0), holesInRound: S.round.holes.length, card };
  }, cid);
  if (r.error) { fails++; console.log('FAIL', cid, r.error); continue; }
  const ok = r.n === r.holesInRound && r.nonFinish === 0 && r.stuck === 0;
  if (!ok) fails++;
  console.log(`${ok ? 'PASS' : 'FAIL'} ${cid.padEnd(10)} ${r.n}/${r.holesInRound} holes, ${r.total} strokes (par ${r.par}), pick-ups ${r.maxStrokes}, water ${r.holes.reduce((a, h) => a + (h ? h.water : 0), 0)}, tree hits ${r.holes.reduce((a, h) => a + (h ? h.trees : 0), 0)}, unfinished shots ${r.nonFinish}, stuck ${r.stuck}  ${((Date.now() - t0) / 1000) | 0}s  [${r.card.replace(/\n/g, ' ')}]`);
  await page.evaluate(() => { document.getElementById('overlay').classList.remove('show'); window.__golf.openMenu(); });
}
console.log(errs.length ? 'page errors: ' + errs.slice(0, 5).join(' | ') : 'no page errors');
await browser.close();
process.exit(fails || errs.length ? 1 : 0);
