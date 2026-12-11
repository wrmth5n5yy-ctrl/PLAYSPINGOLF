// Map audit: generates every hole of every course exactly as rounds do (plus closest-to-the-pin, long-drive and range
// holes) inside the running game and checks it:
//   layout   - cup on the green, trees/decor/bunkers/water where they belong, tee and green flat enough, nothing off the map
//   terrain  - finite heights, slopes per surface, water never sitting above its banks, the visible ground mesh vs the
//              physics height map (what the ball rests on)
//   physics  - tee shots, approaches, chips, putts and dropped balls with the real stepBall(): every ball comes to rest,
//              never NaN, never at rest in water / inside a trunk / off the map, putts can be holed
//   camera   - aim, flight, flyover, green-view and cup-orbit cameras: never under the ground or inside a tree, the ball
//              stays in sight, no sudden jumps
// Usage: serve public/, then node tests/map-audit.mjs [baseUrl] [out.json] [courseIds,comma,separated]
import { createRequire } from 'module';
import fs from 'fs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const base = process.argv[2] || 'http://localhost:8123/';
const out = process.argv[3] || '/tmp/map-audit.json';
const only = process.argv[4] ? process.argv[4].split(',') : null;

const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
// classic renderer while auditing (the checks run on the game's own data; nothing here depends on what is drawn)
await page.addInitScript(() => { try { localStorage.setItem('sg2:set', JSON.stringify({ quality: 2, sound: false, grassMul: 0 })); localStorage.setItem('sg2:fe:seen', '1'); } catch (e) { } });
const errs = []; page.on('pageerror', e => errs.push(e.message));
await page.goto(base); await page.waitForFunction(() => window.__golf && window.__golfT, null, { timeout: 120000 });

await page.evaluate(() => {
  const G = window.__golf, T = window.__golfT, S = G.S;
  const RAD = Math.PI / 180;
  // the engine's ground mesh (core.js Nv): one vertex per integer yard inside the hole texture's rectangle, each 1-yard cell
  // split along its (x,y)-(x+1,y+1) diagonal. Rebuilt here from the height-map nodes, independently of hfAt's interpolation.
  function meshAt(h, x, y) {
    const t = h.tex, a = t.x0, u = a + t.w / T.PXY, l = t.y1, c = l - t.h / T.PXY;
    if (x < Math.ceil(a) || x > Math.floor(u) || y < Math.ceil(c) || y > Math.floor(l)) return null;
    const node = (i, j) => { const f = h.hf, gi = i - f.x0, gj = j - f.y0; if (gi < 0 || gj < 0 || gi >= f.nx || gj >= f.ny) return 0; return f.data[gj * f.nx + gi]; };
    const X = Math.floor(x), Y = Math.floor(y), uu = x - X, vv = y - Y, d00 = node(X, Y), d10 = node(X + 1, Y), d01 = node(X, Y + 1), d11 = node(X + 1, Y + 1);
    return vv >= uu ? d00 + (d11 - d01) * uu + (d01 - d00) * vv : d00 + (d10 - d00) * uu + (d11 - d10) * vv;
  }
  window.__meshAt = meshAt;
  const rnd = (s => () => { s = (s * 16807) % 2147483647; return s / 2147483647; })(12345);

  window.__auditHole = (h, tag) => {
    const iss = [], add = (k, msg, x, y, v) => iss.push({ k, msg, x: x !== undefined ? +x.toFixed(1) : undefined, y: y !== undefined ? +y.toFixed(1) : undefined, v: v !== undefined ? +(+v).toFixed(3) : undefined });
    const st = {};
    S.hole = h; G.buildTerrain(h); G.buildTexture(h);
    const tf = (x, y) => G.terrainFor(h, x, y), hz = (x, y) => G.hfAt(h, x, y);
    const hf = h.hf, tx = h.tex, tx0 = tx.x0, tx1 = tx.x0 + tx.w / T.PXY, ty1 = tx.y1, ty0 = tx.y1 - tx.h / T.PXY;
    // ---------- layout ----------
    const dPin = Math.hypot(h.px - h.gx, h.py - h.gy);
    if (!h.targets) {
      if (h.gr - dPin < 1.6) add('cup', 'cup within 1.6 yd of the green edge', h.px, h.py, h.gr - dPin);
      if (tf(h.px, h.py) !== 'green') add('cup', 'cup not on the putting surface: ' + tf(h.px, h.py), h.px, h.py);
      for (let a = 0; a < 6.28; a += .2) { const x = h.px + Math.cos(a) * 1.2, y = h.py + Math.sin(a) * 1.2; if (tf(x, y) !== 'green') { add('cup', 'putting surface broken next to the cup: ' + tf(x, y), x, y); break; } }
      let wg = 0; for (let k = 0; k < 400; k++) { const a = rnd() * 6.28, d = Math.sqrt(rnd()) * h.gr; if (G.terrainFor(h, h.gx + Math.cos(a) * d, h.gy + Math.sin(a) * d) === 'water') wg++; }
      if (wg) add('water', `water covers ${wg / 4}% of the green`, h.gx, h.gy, wg);
    }
    if (tf(0, 0) !== 'tee' && !h.targets) add('tee', 'ball does not start on the tee: ' + tf(0, 0), 0, 0);
    for (let k = 0; k < 60; k++) { const a = rnd() * 6.28, d = rnd() * 4; const s = tf(Math.cos(a) * d, Math.sin(a) * d); if (s === 'water' || s === 'sand') { add('tee', 'hazard on the tee: ' + s, Math.cos(a) * d, Math.sin(a) * d); break; } }
    // trees
    const TK = h.th.tree.kind;
    for (const t of h.trees) {
      const s = tf(t.x, t.y);
      if (s !== 'rough') add('tree', `tree trunk on ${s}`, t.x, t.y);
      for (const w of h.water) if (Math.hypot(t.x - w.x, t.y - w.y) < w.r + .8) { add('tree', 'tree in or on the edge of water', t.x, t.y); break; }
      for (const b of h.bunkers) if (Math.hypot(t.x - b.x, t.y - b.y) < b.r + .8) { add('tree', 'tree in a bunker', t.x, t.y); break; }
      if (t.x < tx0 + 2 || t.x > tx1 - 2 || t.y < ty0 + 2 || t.y > ty1 - 2) add('tree', 'tree off the edge of the course ground', t.x, t.y);
      // canopy hanging over the green or fairway (a ball on the putting line would roll under it; flags overhanging canopies near the green)
      if (Math.hypot(t.x - h.gx, t.y - h.gy) < h.gr + t.r * .78 + 1 && !h.targets) add('tree', 'canopy over the green', t.x, t.y);
      // trunk on a slope: lowest ground under the trunk footprint vs trunk base (floating root)
      // the engine stands each trunk on the lowest ground under its base (sampled every 60 degrees at 0.6 yd); check finer
      let base = hz(t.x, t.y); for (let a = 0; a < 6.28; a += 1.05) base = Math.min(base, hz(t.x + Math.cos(a) * .6, t.y + Math.sin(a) * .6)); base -= .05;
      let lo = 1e9; for (let a = 0; a < 6.28; a += .2) lo = Math.min(lo, hz(t.x + Math.cos(a) * .45, t.y + Math.sin(a) * .45));
      if (base - lo > .08) add('tree', 'trunk base floats above the ground on one side', t.x, t.y, base - lo);
    }
    for (let i = 0; i < h.trees.length; i++) for (let j = i + 1; j < h.trees.length; j++) { const a = h.trees[i], b = h.trees[j]; if (Math.hypot(a.x - b.x, a.y - b.y) < .9) add('tree', 'two trees in the same spot', a.x, a.y); }
    // decor: structures are checked over their whole footprint; azaleas as round beds
    for (const o of h.obst || []) {
      const rx = o.fy, ry = -o.fx; let bad = null;
      for (let u = -o.w2; u <= o.w2 + .01 && !bad; u += 1) for (let v = o.z0; v <= o.z1 + .01 && !bad; v += 1) {
        const x = o.x + rx * u + o.fx * v, y = o.y + ry * u + o.fy * v, s = tf(x, y);
        if (s !== 'rough') bad = `${o.k} partly on ${s}`;
        else if (h.trees.some(t => Math.hypot(t.x - x, t.y - y) < Math.max(t.r * .5, .8))) bad = `${o.k} built through a tree`;
        else if (T.distPath(T.fwPath(h), x, y) < h.fw / 2 + 1) bad = `${o.k} on the edge of the fairway`;
        else if (x < tx0 || x > tx1 || y < ty0 || y > ty1) bad = `${o.k} off the course ground`;
      }
      if (bad) add('decor', bad, o.x, o.y);
    }
    for (const d of h.decor || []) if (d.k === 'azalea') {
      const s = tf(d.x, d.y); if (s !== 'rough') add('decor', `azalea bed on ${s}`, d.x, d.y);
      if (Math.hypot(d.x - h.gx, d.y - h.gy) < h.gr + 4) add('decor', 'azalea bed on the green apron', d.x, d.y);
    }
    if ((h.decor || []).some(d => d.k !== 'azalea') && !(h.obst || []).length) add('decor', 'structures without collision footprints');
    // bunkers
    for (const b of h.bunkers) {
      if (Math.hypot(b.x, b.y) < b.r + 6) add('bunker', 'bunker on the tee', b.x, b.y);
      let sand = 0; for (let k = 0; k < 30; k++) { const a = rnd() * 6.28, d = Math.sqrt(rnd()) * b.r * .9; if (tf(b.x + Math.cos(a) * d, b.y + Math.sin(a) * d) === 'sand') sand++; }
      if (sand < 6 && !h.targets) add('bunker', `bunker almost entirely covered by another surface (${sand}/30 sand)`, b.x, b.y);
    }
    // water: surface must sit below the ground all around its shore; the lake must not swallow the fairway at the tee
    for (const w of h.water) {
      if (w.z === undefined) continue;
      // the water mesh reaches ~2 yd past the circles; where it stops the ground must already be above the water
      for (let a = 0; a < 6.28; a += .2) for (const dd of [1.0, 1.4, 1.8, 2.2]) {
        const x = w.x + Math.cos(a) * (w.r + dd), y = w.y + Math.sin(a) * (w.r + dd);
        const du = Math.min(...h.water.map(q => Math.hypot(x - q.x, y - q.y) - q.r)); if (du < dd - .05) continue; // (inside another circle of the lake)
        const g = hz(x, y); if (g < w.z - .01) { add('water', 'water surface above the dry ground around the lake', x, y, w.z - g); a = 9; break; }
      }
    }
    { const s = tf(0, 20); if (s === 'water' && !h.targets) add('water', 'water directly in front of the tee', 0, 20); }
    // map bounds: the textured ground vs the height map vs the play area
    if (hf.x0 > tx0 + .5 || hf.x0 + hf.nx - 1 < tx1 - .5) 0; // height map is wider than the texture (fine)
    for (const p of h.path) if (p[0] < tx0 + 30 || p[0] > tx1 - 30) { add('bounds', 'hole runs to the edge of the ground texture', p[0], p[1]); break; }
    // ---------- terrain ----------
    let bad = 0; for (let i = 0; i < hf.data.length; i++) if (!isFinite(hf.data[i])) bad++;
    if (bad) add('terrain', `${bad} non-finite heights`);
    const slopeMax = {}, slopeN = {}, meshErr = {}; let mErrMax = 0, mErrAt = null;
    for (let y = ty0 + 3; y < ty1 - 3; y += 2.3) for (let x = tx0 + 3; x < tx1 - 3; x += 2.3) {
      let s = tf(x, y); const g = G.hfGrad(h, x, y), m = Math.hypot(g.x, g.y);
      if ((s === 'fairway' || s === 'fringe') && h.bunkers.some(b => Math.hypot(b.x - x, b.y - y) < b.r + 3)) s += ' (bunker lip)';
      else if ((s === 'fairway' || s === 'fringe' || s === 'rough') && h.water.some(w => Math.hypot(w.x - x, w.y - y) < w.r + 5)) s += ' (water bank)';
      if (s === 'tee' && T.teeSD(h, x, y) > -1) s = 'tee (edge)';
      if (m > (slopeMax[s] || 0)) { slopeMax[s] = m; (window.__smaxAt = window.__smaxAt || {})[s] = [x, y]; } slopeN[s] = (slopeN[s] || 0) + 1;
      if (s !== 'water') { const mz = meshAt(h, x, y); if (mz !== null) { const e = Math.abs(mz - hz(x, y)); if (e > (meshErr[s] || 0)) meshErr[s] = e; if (e > mErrMax) { mErrMax = e; mErrAt = [x, y, s]; } } }
    }
    st.slopeMax = Object.fromEntries(Object.entries(slopeMax).map(([k, v]) => [k, +v.toFixed(3)]));
    st.meshErr = Object.fromEntries(Object.entries(meshErr).map(([k, v]) => [k, +v.toFixed(3)]));
    if (mErrMax > .06) add('mesh', `visible ground differs from the ball's ground by ${mErrMax.toFixed(2)} yd (${mErrAt[2]})`, mErrAt[0], mErrAt[1], mErrMax);
    if ((slopeMax.tee || 0) > .06) add('terrain', 'tee box not level', 0, 0, slopeMax.tee);
    // fairway steeper than a ball can stop on (fairway roll decel 2.6 vs 5/7 g * slope)
    if ((slopeMax.fairway || 0) > 2.6 * 1.15 / (10.72 * .714)) add('terrain', 'fairway slope too steep for a ball to stop', window.__smaxAt.fairway[0], window.__smaxAt.fairway[1], slopeMax.fairway);
    if ((slopeMax.fringe || 0) > .45) add('terrain', 'very steep fringe', window.__smaxAt.fringe[0], window.__smaxAt.fringe[1], slopeMax.fringe);
    if ((slopeMax.rough || 0) > .9) add('terrain', 'cliff-like rough slope', window.__smaxAt.rough[0], window.__smaxAt.rough[1], slopeMax.rough);
    // green: the height map tilt must match the putting break (the ball on the green follows slopeAt, the eye follows the mesh)
    if (!h.targets) {
      let worst = 0, wx = 0, wy = 0;
      for (let k = 0; k < 120; k++) { const a = rnd() * 6.28, d = Math.sqrt(rnd()) * (h.gr - 1.5), x = h.gx + Math.cos(a) * d, y = h.gy + Math.sin(a) * d;
        const g = G.hfGrad(h, x, y), b = T.slopeAt(h, x, y), bx = -b.x / 10.72, by = -b.y / 10.72; // slopeAt is the downhill pull in yd/s^2
        const e = Math.hypot(g.x - bx, g.y - by); if (e > worst) { worst = e; wx = x; wy = y; } }
      st.greenTiltErr = +worst.toFixed(3);
      if (worst > .03) add('green', 'green surface tilt does not match how putts break', wx, wy, worst);
    }
    // ---------- physics ----------
    const sim = (ball, max) => {
      const b = ball; b.start = { x: b.x, y: b.y }; b.t = 0; b.apex = 0; b.trail = []; b.side = []; b.n = 0; b.hit = new Set(); b.ox = b.x; b.oy = b.y; b.oz = b.z;
      b.club = b.club || T.CLUBS[0]; let minz = 0, nan = false, path = [];
      S.flying = b;
      while (!b.done && b.t < (max || 45)) { G.stepBall(b, 1 / 120); if (!isFinite(b.x + b.y + b.z)) { nan = true; break; } if (!b.done && b.z < minz) minz = b.z; if (b.n % 6 === 0) path.push([b.x, b.y, b.z, b.roll ? 1 : 0]); }
      S.particles = [];
      return { b, nan, minz, path, timeout: !b.done };
    };
    const atRestChecks = (r, what) => {
      const b = r.b;
      if (r.nan) return add('physics', what + ': ball position became NaN', b.start.x, b.start.y);
      if (r.timeout) add('physics', what + ': ball never came to rest', b.x, b.y, b.t);
      if (b.done === 'rest') {
        const s = tf(b.x, b.y);
        if (s === 'water') add('physics', what + ': ball at rest in water', b.x, b.y);
        for (const t of h.trees) { const tr = window.__golfT.trunkR(h, t) - .02; if (Math.hypot(b.x - t.x, b.y - t.y) < tr) { add('physics', what + ': ball at rest inside a tree trunk', b.x, b.y); break; } }
        for (const o of h.obst || []) if (G.boxPush ? 0 : 0) 0;
        for (const o of h.obst || []) { const dx = b.x - o.x, dy = b.y - o.y, al = dx * o.fx + dy * o.fy, lat = dx * o.fy - dy * o.fx; if (Math.abs(lat) < o.w2 - .02 && al > o.z0 + .02 && al < o.z1 - .02) { add('physics', what + `: ball at rest inside a ${o.k}`, b.x, b.y); break; } }
        for (const o of h.props || []) if (Math.hypot(b.x - o.x, b.y - o.y) < o.r - .02) { add('physics', what + `: ball at rest inside a ${o.k}`, b.x, b.y); break; }
        if (b.x < tx0 + 1 || b.x > tx1 - 1 || b.y < ty0 + 1 || b.y > ty1 - 1) add('physics', what + ': ball came to rest off the course ground', b.x, b.y);
        if (b.creep > 5.5) add('physics', what + ': ball crept downhill for 6 s before stopping', b.x, b.y, b.creep);
      }
      if (r.minz < -.02) add('physics', what + ': ball went below the ground', b.x, b.y, r.minz);
    };
    const shots = []; const toPin = (x, y) => Math.atan2(h.px - x, h.py - y) / RAD;
    S.wind = { x: 0, y: 0 };
    const clubFor = d => { const C = T.CLUBS.filter(c => !c.putter); for (let i = C.length - 1; i >= 0; i--) if ((C[i].carry || 0) * 1.08 >= d) return [C[i], Math.min(1, d / ((C[i].carry || d) * 1.08) + .05)]; return [C[0], 1]; };
    const shoot = (x, y, club, pw, aim, err, what) => {
      const lk = tf(x, y); if (lk === 'water') return null;
      const b = T.makeBall(club, pw, aim, err, T.lieMod(lk), { back: 0, side: 0 }, { x, y }, 1); b.club = club;
      const r = sim(b); atRestChecks(r, what); shots.push(r); return r;
    };
    if (!h.targets) {
      const first = h.par === 3 ? clubFor(Math.hypot(h.px, h.py)) : [T.CLUBS[0], 1];
      const aim0 = h.par === 3 ? toPin(0, 0) : Math.atan2(h.path[Math.round(h.path.length * .45)][0], h.path[Math.round(h.path.length * .45)][1]) / RAD;
      const lands = [];
      for (const da of [0, -5, 5, -11, 11, -20, 20]) for (const e of [0, .12]) { const r = shoot(0, 0, first[0], first[1], aim0 + da, e * (da < 0 ? -1 : 1), `tee shot (aim ${da > 0 ? '+' : ''}${da}°)`); if (r && r.b.done === 'rest') lands.push(r.b); }
      // approaches from where the tee shots finished, then chips from around the green
      for (const p of lands.slice(0, 8)) { const d = Math.hypot(h.px - p.x, h.py - p.y); if (d < 4) continue; if (tf(p.x, p.y) === 'green') continue; const [c, pw] = clubFor(d); shoot(p.x, p.y, c, pw, toPin(p.x, p.y) + (rnd() - .5) * 6, (rnd() - .5) * .1, 'approach'); }
      for (let k = 0; k < 8; k++) { const a = rnd() * 6.28, d = h.gr + 4 + rnd() * 14, x = h.gx + Math.cos(a) * d, y = h.gy + Math.sin(a) * d; const s = tf(x, y); if (s === 'water') continue; shoot(x, y, T.CLUBS[6], .35 + rnd() * .25, toPin(x, y), 0, 'chip from ' + s); }
      // putts: from all over the green at a sensible pace; the cup must be holeable and balls must stop on or near the green
      let holed = 0, putts = 0;
      for (let k = 0; k < 14; k++) {
        const a = rnd() * 6.28, d = Math.sqrt(rnd()) * (h.gr - .8), x = h.gx + Math.cos(a) * d, y = h.gy + Math.sin(a) * d; if (tf(x, y) !== 'green') continue;
        const dist = Math.hypot(h.px - x, h.py - y); if (dist < 1) continue;
        // read the putt like a player: aim and pace are searched with the real roll physics (break included)
        let best = null;
        for (const da of [-12, -8, -5, -3, -1.5, 0, 1.5, 3, 5, 8, 12]) for (const pw of [.4, .55, .7, .85, 1, 1.2, 1.45, 1.75, 2.1].map(f => Math.min(1, Math.sqrt(dist) * .085 * f))) {
          const b = T.makeBall(T.CLUBS[7], pw, toPin(x, y) + da, 0, T.LIES.green, { back: 0, side: 0 }, { x, y }, 1); b.club = T.CLUBS[7];
          const r = sim(b, 30); const e = r.b.done === 'holed' ? 0 : Math.hypot(r.b.x - h.px, r.b.y - h.py); if (!best || e < best.e) best = { e, r }; if (e === 0) break; }
        putts++; if (best.e === 0) holed++; atRestChecks(best.r, 'putt');
      }
      st.puttsHoled = `${holed}/${putts}`;
      if (putts && holed / putts < .5) add('green', `only ${holed} of ${putts} putts can be holed with the best read`, h.px, h.py, holed / putts);
    } else {
      for (const t of h.targets) { const [c, pw] = clubFor(Math.hypot(t.x, t.y)); shoot(0, 0, c, pw, Math.atan2(t.x, t.y) / RAD, 0, 'range shot'); }
    }
    // dropped balls all over the hole: they must settle
    for (let k = 0; k < 40; k++) {
      const x = tx0 + 8 + rnd() * (tx1 - tx0 - 16), y = ty0 + 8 + rnd() * (ty1 - ty0 - 16); const s = tf(x, y); if (s === 'water') continue;
      const a = rnd() * 6.28, sp = rnd() * 6; const b = { x, y, z: 0, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, vz: 0, wx: 0, wy: 0, wz: 0, roll: true, hx: 0, hy: 1, bounces: 0, club: T.CLUBS[3] };
      atRestChecks(sim(b), 'rolling ball on ' + s);
    }
    // ---------- cameras ----------
    window.__g3on = true; // camera code follows the 3D terrain
    const V = T.V, gz = (x, y) => G.hfAt(h, x, y);
    const camCheck = (ball, what, bz) => {
      // under ground (with the near plane: 0.4 yd around the lens), inside a canopy/trunk, ball hidden by terrain or a tree
      let under = 1e9; for (let a = 0; a < 6.28; a += .8) under = Math.min(under, V.z - gz(V.x + Math.cos(a) * .4, V.y + Math.sin(a) * .4)); under = Math.min(under, V.z - gz(V.x, V.y));
      if (under < .25) return add('camera', what + ': camera at or under the ground', V.x, V.y, under);
      // canopy shape: a cone for conifers (narrowing to the tip), an ellipsoid for broadleaf crowns
      const inCrown = (t, x, y, z) => { const base = gz(t.x, t.y), lo = base + t.h * h.th.tree.lo, top = base + t.h, d = Math.hypot(x - t.x, y - t.y); if (z < lo || z > top) return false;
        const u = (z - lo) / (top - lo); const R = TK === 'pine' ? t.r * .9 * (1 - u) : t.r * .9 * Math.sqrt(Math.max(0, 1 - (2 * u - 1) ** 2)); return d < R; };
      for (const t of h.trees) { const d = Math.hypot(V.x - t.x, V.y - t.y), base = gz(t.x, t.y); if (inCrown(t, V.x, V.y, V.z)) return add('camera', what + `: camera inside a tree canopy [Vz ${(V.z - base).toFixed(1)} above tree base, tree h ${t.h.toFixed(1)} lo ${(t.h * h.th.tree.lo).toFixed(1)} r ${t.r.toFixed(1)} d ${d.toFixed(1)} ball ${ball ? ball.x.toFixed(1) + ',' + ball.y.toFixed(1) : '-'}]`, V.x, V.y); if (d < .7 && V.z < base + t.h) return add('camera', what + ': camera inside a trunk', V.x, V.y); }
      if (!ball) return;
      const bzA = gz(ball.x, ball.y) + (bz || 0) + .05, L = Math.hypot(ball.x - V.x, ball.y - V.y);
      for (let k = 1; k < 40; k++) { const f = k / 40, x = V.x + (ball.x - V.x) * f, y = V.y + (ball.y - V.y) * f, z = V.z + (bzA - V.z) * f; if (L * (1 - f) < 1.5) break; if (gz(x, y) > z + .05) return add('camera', what + ': a rise hides the ball from the camera', ball.x, ball.y, gz(x, y) - z); }
      // trees between camera and ball dissolve in the engine (see-through tube, radius 2.4 yd, narrowing to 0 within 1.5 yd
      // of the lens and 0.35-2.2 yd of the ball): foliage only hides the ball where the tube is thin
      const vx = ball.x - V.x, vy = ball.y - V.y, vz = bzA - V.z, L3 = Math.hypot(vx, vy, vz);
      for (let k = 1; k < 60; k++) { const f = k / 60, dist = f * L3, end = (1 - f) * L3; if (end > 1.0 || end < .35) continue; // (foliage at the lens dissolves completely: see the engine's tree shader)
        const x = V.x + vx * f, y = V.y + vy * f, z = V.z + vz * f;
        for (const t of h.trees) { if (TK === 'bush') break; const d = Math.hypot(x - t.x, y - t.y); if (d > t.r) continue; const base = gz(t.x, t.y);
          const rr = 2.4 * Math.min(1, Math.max(0, (end - .35) / 1.85)) * Math.min(1, dist / 1.5);
          const ballIn = Math.hypot(ball.x - t.x, ball.y - t.y) < t.r && bzA > base + t.h * h.th.tree.lo - .5; // a ball flying through a canopy is in the leaves: nothing to fix
          if (!ballIn && z > base + t.h * h.th.tree.lo && z < base + t.h && d < t.r * .8 && rr < .3) return add('camera', what + ': foliage right next to the ball hides it', ball.x, ball.y); } }
    };
    S.state = 'aim'; G.CAM.mode = null;
    const restSpots = shots.filter(r => r.b.done === 'rest' && tf(r.b.x, r.b.y) !== 'water').map(r => ({ x: r.b.x, y: r.b.y })).concat([{ x: 0, y: 0 }]);
    for (const p of restSpots.slice(0, 18)) {
      S.ball = { x: p.x, y: p.y }; S.aim = toPin(p.x, p.y); S.club = tf(p.x, p.y) === 'green' ? 7 : 3; S.flying = null;
      T.setSnap(true); T.updateCam3(1 / 60); camCheck(p, 'aim camera at ' + tf(p.x, p.y));
    }
    // flight camera: follow a few shots frame by frame (30 fps), check each frame and the frame-to-frame motion
    let jump = 0, jumpAt = null;
    for (const r of shots.slice(0, 10)) {
      const b0 = r.b; if (!r.path.length) continue;
      S.ball = { x: b0.start.x, y: b0.start.y }; S.aim = toPin(b0.start.x, b0.start.y); S.club = b0.club === T.CLUBS[7] ? 7 : 0; S.state = 'aim'; T.setSnap(true); T.updateCam3(1 / 60);
      const b = { ...b0, x: b0.start.x, y: b0.start.y }; // replay the recorded path
      S.state = 'flight'; S.flying = b; let pv = null;
      for (let i = 0; i < r.path.length; i += 1) {
        const q = r.path[i]; b.x = q[0]; b.y = q[1]; b.z = q[2]; b.roll = !!q[3]; b.t = i * 6 / 120;
        T.updateCam3(6 / 120);
        if (i % 3 === 0) camCheck({ x: b.x, y: b.y }, 'flight camera', b.z);
        if (pv) { const mv = Math.hypot(V.x - pv[0], V.y - pv[1], V.z - pv[2]) / (6 / 120), rot = Math.abs(((V.yaw - pv[3] + 3 * Math.PI) % (2 * Math.PI)) - Math.PI) / (6 / 120); const j = Math.max(mv / 120, rot / 4); if (j > jump) { jump = j; jumpAt = [V.x, V.y, mv, rot]; } }
        pv = [V.x, V.y, V.z, V.yaw];
      }
    }
    st.camJump = +jump.toFixed(2); if (jump > 1) add('camera', `flight camera jumps (${jumpAt[2].toFixed(0)} yd/s, ${jumpAt[3].toFixed(1)} rad/s)`, jumpAt[0], jumpAt[1], jump);
    S.state = 'aim'; S.flying = null;
    // hole flyover, 30 fps
    if (!h.targets) {
      const CAM = G.CAM; CAM.mode = 'fly'; CAM.t = 0; CAM.dur = h.par === 3 ? 4.2 : 5.8; CAM.h = h; T.setSnap(true); let pv = null, fj = 0;
      for (let f = 0; f < 200 && CAM.mode === 'fly'; f++) { CAM.last = performance.now() - 1000 / 30; T.updateCam3(1 / 30); if (CAM.mode !== 'fly') break; if (f % 2 === 0) camCheck(null, 'flyover camera');
        if (pv) fj = Math.max(fj, Math.hypot(V.x - pv[0], V.y - pv[1], V.z - pv[2]) * 30); pv = [V.x, V.y, V.z]; }
      CAM.mode = null; st.flyMaxSpeed = +fj.toFixed(0); if (fj > 220) add('camera', `flyover camera moves ${fj.toFixed(0)} yd/s`, undefined, undefined, fj);
      // green view and cup orbit
      for (let k = 0; k < 4; k++) { const a = rnd() * 6.28, d = Math.sqrt(rnd()) * (h.gr - 1), x = h.gx + Math.cos(a) * d, y = h.gy + Math.sin(a) * d; S.ball = { x, y }; CAM.mode = 'green'; CAM.last = performance.now() - 33; T.setSnap(true); T.updateCam3(1 / 30); camCheck({ x, y }, 'green-reading camera'); }
      CAM.mode = 'orbit'; CAM.orbit = { x: h.px, y: h.py, t: 0, dur: 2.4, a0: rnd() * 6.28 }; T.setSnap(true);
      for (let f = 0; f < 80 && CAM.mode === 'orbit'; f++) { CAM.last = performance.now() - 1000 / 30; T.updateCam3(1 / 30); if (f % 4 === 0 && CAM.mode === 'orbit') camCheck({ x: h.px, y: h.py }, 'cup orbit camera', -.05); }
      CAM.mode = null;
    }
    window.__g3on = false;
    return { tag, par: h.par, len: Math.round(h.len), trees: h.trees.length, water: h.water.length, bunkers: h.bunkers.length, sea: !!h.sea, st, issues: iss };
  };
});

const courses = await page.evaluate(() => window.__golf.COURSES.map(c => c.id));
const report = { when: new Date().toISOString(), courses: {} };
for (const cid of courses) {
  if (only && !only.includes(cid)) continue;
  const t0 = Date.now();
  const res = await page.evaluate(async (cid) => {
    const G = window.__golf, c = G.COURSES.find(c => c.id === cid), out = [];
    G.S.course = G.COURSES.indexOf(c);
    const holes = G.courseHoles(c, c.defs ? c.defs.length : 18);
    holes.forEach((h, i) => { h.num = i + 1; h.wx = 'clear'; });
    for (let i = 0; i < holes.length; i++) { out.push(window.__auditHole(holes[i], `hole ${i + 1}`)); holes[i].tex = null; holes[i].hf = null; await new Promise(r => setTimeout(r, 0)); }
    // mode holes: closest to the pin, long drive, range
    const mk = (o, tag) => { const h = G.makeHole(c, o); h.wx = 'clear'; h.num = 1; const r = window.__auditHole(h, tag); h.tex = null; h.hf = null; return r; };
    [70, 130, 190].forEach((l, i) => out.push(mk({ seed: c.seed + 900 + i * 37, par: 3, len: l, dog: (i - 1) * 6 }, `ctp ${l}`)));
    out.push(mk({ seed: c.seed + 950, par: 4, len: 430, fw: 44, straight: true, dog: 9, noHaz: true }, 'long drive'));
    if (cid === 'meadow') out.push(mk({ seed: c.seed + 5, par: 4, len: 330, fw: 110, straight: true, dog: 0, noHaz: true, noTrees: true, range: true, targets: [[50, -26], [100, 22], [150, -20], [200, 24], [250, 0]].map(([d, x]) => ({ x, y: d, d })) }, 'range'));
    // snow variant of the first hole (different texture path)
    { const h = G.courseHoles(c, 1)[0]; h.wx = 'snow'; h.num = 1; out.push(window.__auditHole(h, 'hole 1 (snow)')); }
    return out;
  }, cid);
  report.courses[cid] = res;
  const n = res.reduce((a, r) => a + r.issues.length, 0);
  const kinds = {}; res.forEach(r => r.issues.forEach(i => { kinds[i.k] = (kinds[i.k] || 0) + 1; }));
  console.log(`${cid.padEnd(10)} ${res.length} holes  ${n} issues ${JSON.stringify(kinds)}  ${((Date.now() - t0) / 1000).toFixed(0)}s`);
  fs.writeFileSync(out, JSON.stringify(report, null, 1));
}
report.pageErrors = errs;
fs.writeFileSync(out, JSON.stringify(report, null, 1));
if (errs.length) console.log('page errors:', errs.slice(0, 5));
await browser.close();
