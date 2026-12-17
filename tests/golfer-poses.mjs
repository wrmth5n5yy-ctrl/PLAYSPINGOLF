// Golfer pose sheet: poses the 3D golfer at fixed swing phases (window.__golferPh) and photographs it face-on and
// down the line, for every club family. Checks the pose solver returns finite numbers and the club sole meets the ball
// at address and impact. Usage: serve public/ then: node tests/golfer-poses.mjs [baseUrl] [shotDir] [clubs]
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const base = process.argv[2] || 'http://localhost:8123/';
const shots = process.argv[3] || null;
const clubs = (process.argv[4] || 'DR,7I,SW,PT').split(',');
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 640, height: 720 } });
const errs = [];
page.on('pageerror', e => errs.push(e.message + (process.env.DBG ? e.stack : '')));
await page.goto(base, { waitUntil: 'load' });
await page.waitForFunction(() => window.__golf && window.__golf.startRound, null, { timeout: 60000 });
await page.evaluate(() => { window.__noGov = true; const g = window.__golf; g.S.mode = 'range'; g.S.course = 0; g.S.flyOn = false; g.S.golferOn = true; /* golfer is hidden by default since Dec 16 */ g.startRound(); });
await page.waitForFunction(() => window.__golf.S.hole && window.__golf.S.state !== 'loading', null, { timeout: 90000 });
await page.waitForFunction(() => window.G3D._golfer().loaded, null, { timeout: 60000 });
if (shots) await page.addStyleTag({ content: '#panel,#topbar,#pad,.hud,#inset,#mini,#windc,#cv,#toast,.toast{display:none!important}' });
const PHASES = [['address', { kind: 'back', u: 0 }], ['takeaway', { kind: 'back', u: 0.35 }], ['top', { kind: 'back', u: 1 }],
  ['downswing', { kind: 'down', u: 0.45, uTop: 1, w: 0.45 }], ['impact', { kind: 'thru', q: 0, uTop: 1 }], ['through', { kind: 'thru', q: 0.35, uTop: 1 }], ['finish', { kind: 'thru', q: 1, uTop: 1 }]];
const VIEWS = { faceon: (b, T, R) => ({ x: b.x + R.x * 3.6 + T.x * 0.2, y: b.y + R.y * 3.6 + T.y * 0.2, z: 1.0, yaw: Math.atan2(-R.x, -R.y), pitch: 0.02 }),
  dtl: (b, T, R) => ({ x: b.x - T.x * 3.8 - R.x * 0.7, y: b.y - T.y * 3.8 - R.y * 0.7, z: 1.2, yaw: Math.atan2(T.x, T.y), pitch: 0.06 }) };
let fail = 0;
for (const club of clubs) {
  for (const [pn, ph] of PHASES) {
    if (club === 'PT' && (pn === 'top' || pn === 'downswing' || pn === 'takeaway')) continue;
    const phx = club === 'PT' && pn === 'finish' ? { kind: 'thru', q: 0.8, uTop: 0.5 } : ph;
    for (const [vn, vf] of Object.entries(VIEWS)) {
      const info = await page.evaluate(({ club, phx, cam }) => {
        const g = window.__golf, S = g.S; S.club = ['DR', '3W', '5I', '7I', '9I', 'PW', 'SW', 'PT'].indexOf(club); S.state = 'aim';
        window.__golferPh = phx;
        const b = S.ball, a = S.aim * Math.PI / 180, T = { x: Math.sin(a), y: Math.cos(a) }, R = { x: T.y, y: -T.x };
        window.__camOv = eval('(' + cam + ')')(b, T, R);
        return null;
      }, { club, phx, cam: vf.toString() });
      await page.waitForTimeout(700);
      const d = await page.evaluate(() => { const i = window.G3D._golfer(); return i.debug ? { sole: i.debug.sole, want: i.debug.want, vis: i.visible } : null; });
      const ok = d && d.vis && Object.values(d.sole).every(Number.isFinite);
      let gap = null; if (d && (pn === 'address' || pn === 'impact')) gap = Math.hypot(d.sole.x - d.want.x, d.sole.y - d.want.y, d.sole.z - d.want.z);
      const okGap = gap == null || gap < 0.04;
      if (!ok || !okGap) fail++;
      if (vn === 'faceon') console.log(`${ok && okGap ? 'ok  ' : 'FAIL'} ${club} ${pn}${gap != null ? ` sole-to-ball ${(gap * 100).toFixed(1)} cm` : ''}`);
      if (shots) await page.screenshot({ path: `${shots}/golfer-${club}-${pn}-${vn}.png` });
    }
  }
}
await browser.close();
if (errs.length) { fail++; console.log('page errors: ' + errs.slice(0, 3).join(' | ')); }
console.log(fail ? `${fail} pose check(s) failed` : 'all golfer poses ok');
process.exit(fail ? 1 : 0);
