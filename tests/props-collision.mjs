// The 3D course furniture (cart, bench, ball washer, tee sign, rocks) registers footprints on the hole once the engine
// places it; balls rolled or flown straight at each piece must bounce off and never come to rest inside one.
// Usage: serve public/, then node tests/props-collision.mjs [baseUrl]
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const base = process.argv[2] || 'http://localhost:8123/';
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-dev-shm-usage'] });
const page = await browser.newPage({ viewport: { width: 640, height: 400 } });
await page.addInitScript(() => { try { localStorage.setItem('sg2:set', JSON.stringify({ quality: 1, sound: false, flyOn: false, grassMul: 0 })); localStorage.setItem('sg2:fe:seen', '1'); } catch (e) { } });
await page.goto(base); await page.waitForFunction(() => window.__golf && window.__golfT && window.G3D, null, { timeout: 180000 });
let fails = 0;
for (const course of [0, 5]) {
  await page.evaluate((c) => { const G = window.__golf, S = G.S; window.__prevHole = S.hole; S.course = c; S.mode = G.COURSES[c].tour ? 'tour' : 'stroke'; S.flyOn = false; G.startRound(); }, course);
  await page.waitForFunction(() => { const h = window.__golf.S.hole; return h && h !== window.__prevHole && h.props && h.props.length > 3; }, null, { timeout: 180000 }).catch(() => {});
  const r = await page.evaluate(() => {
    const G = window.__golf, S = G.S, h = S.hole, out = { course: G.COURSES[S.course].name, props: (h.props || []).map(p => p.k), obst: (h.obst || []).length, inside: 0, bounced: 0, tried: 0 };
    const targets = (h.props || []).concat((h.obst || []).map(o => ({ x: o.x, y: o.y, r: 1, k: o.k })));
    for (const p of targets) for (let a = 0; a < 6.28; a += .9) {
      // roll and fly balls at the object from 8 yd away
      for (const fly of [false, true]) {
        const sx = p.x + Math.cos(a) * 8, sy = p.y + Math.sin(a) * 8; const vx = -Math.cos(a) * 9, vy = -Math.sin(a) * 9;
        const b = { x: sx, y: sy, z: fly ? .6 : 0, vx, vy, vz: fly ? 1.5 : 0, wx: 0, wy: 0, wz: 0, roll: !fly, hx: 0, hy: 1, bounces: 0, club: { putter: false } };
        b.start = { x: sx, y: sy }; b.t = 0; b.apex = 0; b.trail = []; b.side = []; b.n = 0; b.hit = new Set(); b.ox = b.x; b.oy = b.y;
        S.flying = b; let minD = 1e9;
        for (let n = 0; n < 120 * 20 && !b.done; n++) { G.stepBall(b, 1 / 120); minD = Math.min(minD, Math.hypot(b.x - p.x, b.y - p.y)); }
        out.tried++;
        const inP = (h.props || []).some(q => Math.hypot(b.x - q.x, b.y - q.y) < q.r - .03), inO = (h.obst || []).some(o => { const dx = b.x - o.x, dy = b.y - o.y, al = dx * o.fx + dy * o.fy, lat = dx * o.fy - dy * o.fx; return Math.abs(lat) < o.w2 - .03 && al > o.z0 + .03 && al < o.z1 - .03; });
        if (inP || inO) out.inside++;
        if (Math.hypot(b.x - sx, b.y - sy) < 8 - (p.r || 1) && minD > (p.r || 1) - .2) out.bounced++;
      }
    }
    S.flying = null; return out;
  });
  const ok = r.props.length > 0 && r.inside === 0;
  if (!ok) fails++;
  console.log(`${ok ? 'PASS' : 'FAIL'} ${r.course} hole 1: ${r.props.length} solid props (${[...new Set(r.props)].join(', ')}), ${r.obst} structures, ${r.tried} balls, ${r.inside} came to rest inside, ${r.bounced} stopped short or bounced back`);
}
await browser.close();
process.exit(fails ? 1 : 0);
