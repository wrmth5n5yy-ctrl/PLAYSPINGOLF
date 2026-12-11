// ---------------- course geometry ----------------
COURSES.forEach(c => { c.th.id = c.id; c.th.mt = MT[c.id]; c.th.lake = LAKE[c.id]; });
function rng(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function spline(p, n) {
  const o = [];
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(p.length - 1, i + 2)];
    for (let j = 0; j < n; j++) {
      const t = j / n, t2 = t * t, t3 = t2 * t, f = k => 0.5 * ((2 * b[k]) + (-a[k] + c[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t2 + (-a[k] + 3 * b[k] - 3 * c[k] + d[k]) * t3);
      o.push([f(0), f(1)]);
    }
  }
  o.push(p[p.length - 1]); return o;
}
function distPath(path, x, y) {
  let best = 1e9;
  for (let i = 0; i < path.length - 1; i++) {
    const ax = path[i][0], ay = path[i][1], bx = path[i + 1][0], by = path[i + 1][1];
    const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1;
    const t = clamp(((x - ax) * dx + (y - ay) * dy) / l2, 0, 1);
    const d = Math.hypot(x - (ax + dx * t), y - (ay + dy * t));
    if (d < best) best = d;
  }
  return best;
}
// Tee box: a rounded rectangle 10 yd wide and 11 yd deep, lined up with the hole's opening direction (the same frame
// the 3D tee markers use). The ball tees up at the origin, 4 yd from the front edge. teeFrame(h) is cached per hole.
const TEE = { half: 5, back: 7, front: 4, round: 1.2 };
function teeFrame(h) {
  if (h._tee) return h._tee;
  const p = h.path || [[0, 0], [0, 1]], p0 = p[0], p1 = p[Math.min(2, p.length - 1)], l = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) || 1;
  const fx = (p1[0] - p0[0]) / l, fy = (p1[1] - p0[1]) / l;
  return (h._tee = { fx, fy, rx: fy, ry: -fx });
}
// forward tee: a smaller box 13.5-20.5 yd ahead of the back tee, with rough between it and the fairway (not on the range)
const TEE2 = { half: 3.5, at: 17, len: 3.5, round: 1 };
const boxSD = (lat, fwd, hw, hl, r) => { const qx = Math.abs(lat) - (hw - r), qy = Math.abs(fwd) - (hl - r); return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r; };
// signed distance in yards to the tee box edges (back tee and forward tee): negative inside
function teeBoxSD(h, x, y, fwdTee) {
  const f = teeFrame(h), lat = x * f.rx + y * f.ry, fwd = x * f.fx + y * f.fy;
  return fwdTee ? (h.targets ? 99 : boxSD(lat, fwd - TEE2.at, TEE2.half, TEE2.len, TEE2.round)) : boxSD(lat, fwd - (TEE.front - TEE.back) / 2, TEE.half, (TEE.front + TEE.back) / 2, TEE.round);
}
function teeSD(h, x, y) { return Math.min(teeBoxSD(h, x, y, false), teeBoxSD(h, x, y, true)); }
// the fairway starts out in front of the tees (a rounded start), not at the back tee: the hole's path trimmed by FW0(h) yards
const FW0 = (h) => h.targets ? 0 : h.par === 3 ? Math.min(80, h.len * 0.5) : 42;
function fwPath(h) {
  if (h._fwp && h._fwp.path === h.path) return h._fwp.p;
  const P = h.path, s0 = FW0(h); let p = P;
  if (s0 > 0 && P && P.length > 1) {
    let acc = 0; p = null;
    for (let i = 0; i < P.length - 1; i++) {
      const a = P[i], b = P[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (acc + l >= s0) { const t = (s0 - acc) / (l || 1); p = [[a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], ...P.slice(i + 1)]; break; }
      acc += l;
    }
    if (!p) p = P.slice(-2);
  }
  h._fwp = { path: h.path, p }; return p;
}
function terrainFor(h, x, y) {
  if (h.sea) { const d = (x - h.sea.x) * h.sea.side; if (d > 0) return 'water'; if (d > -7) return 'sand'; }
  for (const w of h.water) if ((x - w.x) ** 2 + (y - w.y) ** 2 < w.r * w.r) return 'water';
  const dg = Math.hypot(x - h.gx, y - h.gy);
  if (dg < h.gr) return 'green';
  for (const b of h.bunkers) if ((x - b.x) ** 2 + (y - b.y) ** 2 < b.r * b.r) return 'sand';
  if (dg < h.gr + 3.5) return 'fringe';
  if (x * x + y * y < 500 && teeSD(h, x, y) < 0) return 'tee';
  if (distPath(fwPath(h), x, y) < h.fw / 2) return 'fairway';
  return 'rough';
}
// Exact signed distances in yards (+ inside) to each surface edge, in the same precedence as terrainFor
// (water > green > sand > fringe > tee > fairway). out = [short grass, green, fairway, sand]. The 3D ground uses them
// for crisp, stair-free edges (engine/src/edges.js); the engine finds this as terrainFor.sd.
function surfaceSD(h, x, y, out) {
  let wat = -1e9, bun = -1e9;
  if (h.sea) { const d = (x - h.sea.x) * h.sea.side; wat = d; bun = Math.min(-d, d + 7); }
  for (const w of h.water) { const dx = x - w.x, dy = y - w.y; if (Math.abs(dx) < w.r + 8 && Math.abs(dy) < w.r + 8) wat = Math.max(wat, w.r - Math.hypot(dx, dy)); }
  for (const b of h.bunkers) { const dx = x - b.x, dy = y - b.y; if (Math.abs(dx) < b.r + 8 && Math.abs(dy) < b.r + 8) bun = Math.max(bun, b.r - Math.hypot(dx, dy)); }
  const dg = Math.hypot(x - h.gx, y - h.gy), g = h.gr - dg, fr = g + 3.5, te = x * x + y * y < 800 ? -teeSD(h, x, y) : -8, fa = h.fw / 2 - distPath(fwPath(h), x, y);
  out[0] = Math.min(-wat, Math.max(g, Math.min(-bun, Math.max(fr, te, fa))));
  out[1] = Math.min(-wat, g);
  out[2] = Math.min(-wat, -g, -bun, -fr, -te, fa);
  out[3] = Math.min(-wat, -g, bun);
  return out;
}
terrainFor.sd = surfaceSD;
// a lake is a cluster of overlapping circles (terrain queries stay simple)
function lakeBlob(h, w, R, n, away) {
  h.water.push(w);
  for (let k = 0; k < n; k++) {
    const a = away !== undefined ? away + (R() - .5) * 1.6 : R() * Math.PI * 2, d = w.r * (.55 + R() * .35), r2 = w.r * (.45 + R() * .35);
    const c = { x: w.x + Math.cos(a) * d, y: w.y + Math.sin(a) * d, r: r2 };
    if (Math.hypot(c.x - h.gx, c.y - h.gy) < h.gr + r2 + 5 || Math.hypot(c.x, c.y) < r2 + 16 || distPath(h.path, c.x, c.y) < h.fw / 2 + r2 * .3) continue;
    h.water.push(c);
  }
}
// Downhill pull on a putt (yd/s^2). It comes straight from the green's surface in the height map (built from the same
// designed tilt), so the break a player reads from the 3D green, the green grid and the caddie is the break the ball takes.
function slopeAt(h, x, y) {
  const f = h.path ? buildTerrain(h) : null; // cached; rebuilt only if the green speed setting changed
  if (f && !f.flat) { const g = hfGrad(h, x, y); return { x: -PH.G * g.x, y: -PH.G * g.y }; }
  const k = DIFF.green; return { x: k * (h.slx + 0.17 * Math.sin((y - h.gy) * 0.23 + h.ph1)), y: k * (h.sly + 0.17 * Math.sin((x - h.gx) * 0.23 + h.ph2)) };
}
// trunk radius at the ground in yards, matching the 3D trees (engine core.js il(): trunk radius x canopy scale r*tw)
function trunkR(h, t) { const tr = h.th.tree, k = tr.kind; return k === 'bush' ? 0 : t.r * (tr.tw || 2.7) * (k === 'pine' ? .045 : k === 'cactus' ? .088 : .06); }
// o: { seed, par, len?, fw?, dog?, noHaz?, noTrees?, range? }
function makeHole(course, o) {
  const g = course.gen, th = course.th, R = rng(o.seed), par = o.par;
  const len = o.len || (par === 3 ? 125 + R() * 60 : par === 4 ? 330 + R() * 90 : 470 + R() * 60) * g.len;
  const side = R() < .5 ? -1 : 1;
  const dog = o.dog !== undefined ? o.dog : par === 3 ? (R() - .5) * 24 : side * (24 + R() * 52);
  let ctrl;
  if (par === 3 || o.straight) ctrl = [[0, 0], [dog * .5, len * .5], [dog, len]];
  else if (par === 4) ctrl = [[0, 0], [dog * .1, len * .3], [dog, len * .64], [dog * .7, len]];
  else ctrl = [[0, 0], [-dog * .35, len * .28], [dog * .55, len * .66], [dog * .25, len]];
  const path = spline(ctrl, 14), green = ctrl[ctrl.length - 1];
  const h = { par, len, path, th, fw: o.fw || (par === 3 ? 18 * Math.max(.9, g.fw) : (24 + R() * 8) * g.fw), gx: green[0], gy: green[1], gr: 13 + R() * 4, bunkers: [], water: [], trees: [], targets: o.targets || null };
  const pa = R() * Math.PI * 2, pr = h.gr * clamp((0.12 + R() * 0.43) * DIFF.pin, .05, .86);
  h.px = h.gx + Math.cos(pa) * pr; h.py = h.gy + Math.sin(pa) * pr;
  const sa = R() * Math.PI * 2, sm = 0.1 + R() * 0.24;
  h.slx = Math.cos(sa) * sm; h.sly = Math.sin(sa) * sm; h.ph1 = R() * 6.28; h.ph2 = R() * 6.28;
  if (o.range) { h.slx = h.sly = 0; h.range = true; }
  const at = t => { const k = Math.round(t * (path.length - 1)), a = path[Math.max(0, k - 1)], b = path[Math.min(path.length - 1, k + 1)]; const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; return { x: path[k][0], y: path[k][1], nx: dy / l, ny: -dx / l }; };
  let minX = 1e9, maxX = -1e9; for (const p of path) { minX = Math.min(minX, p[0]); maxX = Math.max(maxX, p[0]); }
  if (g.sea && !o.noHaz) { const s = R() < .5 ? -1 : 1; h.sea = { side: s, x: s > 0 ? maxX + h.fw / 2 + 20 + R() * 26 : minX - h.fw / 2 - 20 - R() * 26 }; }
  if (!o.noHaz) {
    if (par === 3) { if (R() < g.pond3) { const r = 11 + R() * 4, s = R() < .5 ? -1 : 1, d = h.gr + r + 5; const w = { x: h.gx + s * (h.gr * .55), y: h.gy - d + 1, r }; lakeBlob(h, w, R, 2, Math.atan2(w.y - h.gy, w.x - h.gx)); } }
    else if (R() < g.water) {
      const t = 0.55 + R() * 0.2, p = at(t), s = R() < .5 ? -1 : 1, r = 9 + R() * 6, off = h.fw / 2 + r * .55;
      const w = { x: p.x + p.nx * off * s, y: p.y + p.ny * off * s, r };
      if (Math.hypot(w.x - h.gx, w.y - h.gy) > h.gr + r + 6 && terrainFor(h, w.x, w.y) !== 'water') lakeBlob(h, w, R, 2);
    }
    if (th.lake && R() < th.lake) {
      const t = .15 + R() * .6, p = at(t), s = R() < .5 ? -1 : 1, r = 15 + R() * 11, off = h.fw / 2 + r * .5 + 16 + R() * 28, w = { x: p.x + p.nx * off * s, y: p.y + p.ny * off * s, r };
      if (Math.hypot(w.x - h.gx, w.y - h.gy) > w.r + h.gr + 12 && Math.hypot(w.x, w.y) > r + 34 && !h.water.some(q => Math.hypot(q.x - w.x, q.y - w.y) < q.r + r + 4)) lakeBlob(h, w, R, 3);
    }
    const nb = 2 + Math.floor(R() * 2) + g.bk;
    for (let k = 0; k < nb; k++) {
      const a = R() * Math.PI * 2, r = 4.5 + R() * 3, d = h.gr + r * .6 + 2 + R() * 3, b = { x: h.gx + Math.cos(a) * d, y: h.gy + Math.sin(a) * d, r };
      if (!h.water.some(w => Math.hypot(w.x - b.x, w.y - b.y) < w.r + r + 1) && terrainFor(h, b.x, b.y) !== 'water') h.bunkers.push(b);
    }
    if (par > 3) for (let k = 0; k < 2 + g.fbk; k++) {
      const t = 0.36 + R() * 0.34, p = at(t), s = k % 2 ? 1 : -1, r = 5 + R() * 3, off = h.fw / 2 + r * .3 + 1, b = { x: p.x + p.nx * off * s, y: p.y + p.ny * off * s, r };
      if (!h.water.some(w => Math.hypot(w.x - b.x, w.y - b.y) < w.r + r + 1) && terrainFor(h, b.x, b.y) !== 'water') h.bunkers.push(b);
    }
  }
  if (o.feat && !o.noHaz) applyFeat(h, o.feat, R, at, minX, maxX);
  // a bunker that ended up mostly under water or on the green is not a bunker any more: remove it
  h.bunkers = h.bunkers.filter(b => { let n = 0; for (let k = 0; k < 24; k++) { const a = k * 2.39996, d = b.r * .9 * Math.sqrt((k + .5) / 24); if (terrainFor(h, b.x + Math.cos(a) * d, b.y + Math.sin(a) * d) === 'sand') n++; } return n >= 12; });
  h.nm = o.nm || '';
  const tt = th.tree;
  if (!o.noTrees) for (let n = 0; n < 700 && h.trees.length < g.trees; n++) {
    const t = R(), p = at(t), s = R() < .5 ? -1 : 1, lat = (h.fw / 2 + g.tmin + Math.pow(R(), 1.3) * g.tspread) * s;
    const x = p.x + p.nx * lat + (R() - .5) * 10, y = p.y + p.ny * lat + (R() - .5) * 10, r = tt.r[0] + R() * (tt.r[1] - tt.r[0]);
    if (terrainFor(h, x, y) !== 'rough') continue;
    if (Math.hypot(x - h.gx, y - h.gy) < h.gr + 10 || Math.hypot(x, y) < 32 || y < -10 || y > len + 40) continue;
    if (h.trees.some(q => Math.hypot(q.x - x, q.y - y) < (q.r + r) * .9)) continue;
    if (h.water.some(w => Math.hypot(w.x - x, w.y - y) < w.r + r)) continue;
    const tr = trunkR(h, { r }); // keep trunks and their roots out of bunkers and bunker lips
    if (h.bunkers.some(b => Math.hypot(b.x - x, b.y - y) < b.r + tr + 2.2)) continue;
    h.trees.push({ x, y, r, h: tt.h[0] + R() * (tt.h[1] - tt.h[0]), v: Math.floor(R() * 3) });
  }
  if (th.decor && !o.noTrees && !o.range) placeDecor(h, th, R, o);
  return h;
}
// signature hazards for tournament holes
function applyFeat(h, f, R, at, minX, maxX) {
  const p = h.path, n = p.length, a = p[n - 2], b = p[n - 1]; let dx = b[0] - a[0], dy = b[1] - a[1]; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
  const px = dy, py = -dx, G = { x: h.gx, y: h.gy };
  const chain = (cx, cy, half, r) => { const step = r * 1.4, m = Math.ceil(half / step); for (let k = -m; k <= m; k++) h.water.push({ x: cx + px * k * step, y: cy + py * k * step, r }); };
  if (f.front) chain(G.x - dx * (h.gr + f.front.d), G.y - dy * (h.gr + f.front.d), f.front.w || 26, f.front.r || 6);
  if (f.behind) chain(G.x + dx * (h.gr + f.behind.d), G.y + dy * (h.gr + f.behind.d), f.behind.w || 24, f.behind.r || 6);
  if (f.side) { const s = f.side.s || 1, r = f.side.r || 12, c = { x: G.x + px * s * (h.gr + r * .55 + (f.side.d || 2)), y: G.y + py * s * (h.gr + r * .55 + (f.side.d || 2)) - dy * (f.side.o || 0), r }; lakeBlob(h, c, R, 2, Math.atan2(py * s, px * s)); }
  if (f.island) { const m = 16; for (let k = 0; k < m; k++) { const ang = k / m * Math.PI * 2, rr = h.gr + 7.5; h.water.push({ x: G.x + Math.cos(ang) * rr, y: G.y + Math.sin(ang) * rr, r: 6.5 }); } }
  if (f.lake) { const t = f.lake.t, k = Math.round(t * (n - 1)), q = p[k], q0 = p[Math.max(0, k - 1)], q1 = p[Math.min(n - 1, k + 1)]; let ex = q1[0] - q0[0], ey = q1[1] - q0[1]; const el = Math.hypot(ex, ey) || 1; ex /= el; ey /= el; const s = f.lake.s || 1, r = f.lake.r || 16, off = h.fw / 2 + r * .55 + (f.lake.d || 8); lakeBlob(h, { x: q[0] + ey * s * off, y: q[1] - ex * s * off, r }, R, 3); }
  if (f.sea) { const s = f.sea.s; h.sea = { side: s, x: s > 0 ? maxX + h.fw / 2 + (f.sea.d || 18) : minX - h.fw / 2 - (f.sea.d || 18) }; }
  // water hugs the green but never covers the putting surface or its fringe: circles that would are pushed out
  for (const w of h.water) { const dx = w.x - G.x, dy = w.y - G.y, d = Math.hypot(dx, dy) || 1, need = h.gr + w.r + (f.island ? 1 : 4); if (d < need) { w.x = G.x + dx / d * need; w.y = G.y + dy / d * need; } }
}
// spectators, grandstands, azaleas...
// Each structure faces the nearest point of the hole's centre line (the 3D engine turns it the same way) and has a
// rectangular footprint: half width w2 across, z0..z1 along the facing direction, height hh. Footprints must sit on
// clear rough (no fairway, green, sand, water, trees) and become solid obstacles for the ball (see obstHit).
const DECOR_BOX = { stand: d => [-5.7, .9, 5.2], crowd: d => [-1.3, .5, 2.1], tent: d => [-.36 * d.w, .36 * d.w, d.h], club: d => [-.25 * d.w - .2, .25 * d.w + .2, d.h] };
function decorFace(h, d) { let r = 1e9, ox = 0, oy = 0; for (const p of h.path) { const c = (p[0] - d.x) ** 2 + (p[1] - d.y) ** 2; if (c < r) { r = c; ox = p[0]; oy = p[1]; } } const a = Math.atan2(ox - d.x, oy - d.y); d.fx = Math.sin(a); d.fy = Math.cos(a); return d; }
function decorBox(d) { const f = DECOR_BOX[d.k]; if (!f) return null; const [z0, z1, hh] = f(d); return { x: d.x, y: d.y, fx: d.fx, fy: d.fy, w2: d.w / 2 + .3, z0, z1, h: hh, k: d.k }; }
// point inside a box footprint -> push-out vector, else null
function boxPush(o, x, y, pad) {
  const dx = x - o.x, dy = y - o.y, along = dx * o.fx + dy * o.fy, lat = dx * o.fy - dy * o.fx;
  const p = pad || 0, gx = o.w2 + p - Math.abs(lat), gz0 = along - (o.z0 - p), gz1 = (o.z1 + p) - along;
  if (gx <= 0 || gz0 <= 0 || gz1 <= 0) return null;
  const m = Math.min(gx, gz0, gz1);
  if (m === gx) { const s = lat >= 0 ? 1 : -1; return { nx: o.fy * s, ny: -o.fx * s, d: gx }; }
  if (m === gz0) return { nx: -o.fx, ny: -o.fy, d: gz0 };
  return { nx: o.fx, ny: o.fy, d: gz1 };
}
function placeDecor(h, th, R, o) {
  const dc = th.decor, path = h.path, n = path.length, out = h.decor = [];
  const a = path[n - 2], b = path[n - 1]; let dx = b[0] - a[0], dy = b[1] - a[1]; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l; const px = dy, py = -dx;
  const FP = fwPath(h);
  // a structure fits where every point of its footprint (sampled every ~1.5 yd) is clear rough away from trees and play
  const fits = d => {
    const box = decorBox(decorFace(h, d)); if (!box) return true;
    const rx = box.fy, ry = -box.fx;
    for (let u = -box.w2; u <= box.w2 + .01; u += Math.max(1, box.w2 / 6)) for (let v = box.z0; v <= box.z1 + .01; v += Math.max(1, (box.z1 - box.z0) / 3)) {
      const x = d.x + rx * u + box.fx * v, y = d.y + ry * u + box.fy * v;
      if (terrainFor(h, x, y) !== 'rough') return false;
      if (Math.hypot(x - h.gx, y - h.gy) < h.gr + 5 || x * x + y * y < 15 * 15) return false;
      if (distPath(FP, x, y) < h.fw / 2 + 2) return false;
      if (h.water.some(w => Math.hypot(w.x - x, w.y - y) < w.r + 2)) return false;
      if (h.bunkers.some(q => Math.hypot(q.x - x, q.y - y) < q.r + 1.5)) return false;
      if (h.trees.some(t => Math.hypot(t.x - x, t.y - y) < Math.max(trunkR(h, t) + 1, t.r * .55))) return false;
      if (h.decor.some(e => e !== d && decorBox(e) && boxPush(decorBox(e), x, y, 1))) return false;
    }
    return true;
  };
  // try the spot, then a few spots further from the hole (structures back away from play rather than vanish)
  const tryAdd = (d, ox, oy) => { for (let k = 0; k < 7; k++) { const c = { ...d, x: d.x + ox * k * 3, y: d.y + oy * k * 3 }; if (fits(c)) { out.push(c); return true; } } return false; };
  const softFree = (x, y, r) => terrainFor(h, x, y) === 'rough' && !h.water.some(w => Math.hypot(w.x - x, w.y - y) < w.r + r) && Math.hypot(x - h.gx, y - h.gy) > h.gr + 4 + r && !h.bunkers.some(q => Math.hypot(q.x - x, q.y - y) < q.r + r) && !h.trees.some(t => Math.hypot(t.x - x, t.y - y) < trunkR(h, t) + r);
  if (dc.crowd) for (let k = 0; k < 4; k++) { const s = k % 2 ? 1 : -1, d = h.gr + 9 + R() * 10, along = 4 + R() * 12 + (k > 1 ? 20 : 0), x = h.gx + px * s * d + dx * along, y = h.gy + py * s * d + dy * along; tryAdd({ k: 'crowd', x, y, w: 11 + R() * 5, h: 2.6, v: k & 1 }, px * s, py * s); }
  if (dc.crowd) for (let k = 0; k < 2; k++) { const s = k ? 1 : -1, x = px * s * (h.fw / 2 + 9 + R() * 4) + R() * 4, y = 8 + R() * 14; const f = teeFrame(h); tryAdd({ k: 'crowd', x, y, w: 9 + R() * 4, h: 2.6, v: k }, f.rx * s, f.ry * s); }
  if (dc.stand && (o.finale || R() < .22)) { const s = R() < .5 ? 1 : -1, d = h.gr + 17, x = h.gx + px * s * d + dx * 6, y = h.gy + py * s * d + dy * 6; tryAdd({ k: 'stand', x, y, w: 24, h: 8, v: 0 }, px * s, py * s); }
  if (dc.tent && R() < .35) { const x = h.gx + dx * (h.gr + 22) + px * (R() - .5) * 14, y = h.gy + dy * (h.gr + 22) + py * (R() - .5) * 14; tryAdd({ k: 'tent', x, y, w: 14, h: 6, v: 0 }, dx, dy); }
  if (dc.club && (o.finale || o.first)) { const x = h.gx + dx * (h.gr + 38) + px * 10, y = h.gy + dy * (h.gr + 38) + py * 10; tryAdd({ k: 'club', x, y, w: 46, h: 16, v: 0 }, dx, dy); }
  if (dc.flowers) for (let k = 0; k < 26; k++) {
    const t = k < 12 ? .82 + R() * .18 : R(), kk = Math.round(t * (n - 1)), q = path[kk], s = R() < .5 ? 1 : -1, off = h.fw / 2 + 2.5 + R() * 9;
    const q0 = path[Math.max(0, kk - 1)], q1 = path[Math.min(n - 1, kk + 1)], ql = Math.max(1, Math.hypot(q1[0] - q0[0], q1[1] - q0[1])), x = q[0] + (q1[1] - q0[1]) / ql * s * off, y = q[1] - (q1[0] - q0[0]) / ql * s * off;
    const w = 5 + R() * 4, hh = 3.2 + R() * 2, v = Math.floor(R() * 3);
    if (softFree(x, y, w / 2) && !out.some(e => decorBox(e) && boxPush(decorBox(e), x, y, w / 2))) out.push({ k: 'azalea', x, y, w, h: hh, v });
  }
  h.obst = out.map(decorBox).filter(Boolean);
}
function courseHoles(course, n) {
  if (course.defs) return course.defs.slice(0, n).map((d, i) => makeHole(course, { seed: course.seed + i * 131, par: d.par, len: d.len, feat: d.feat, nm: d.nm, finale: i === course.defs.length - 1, first: i === 0 }));
  return Array.from({ length: n }, (_, i) => makeHole(course, { seed: course.seed + i * 131, par: course.pars[i % course.pars.length] }));
}

// ---- hole texture (pre-rendered, sampled by the 3D ground renderer and the map) ----
const rgbOf = hx => { const n = parseInt(hx.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
// lakes: soft shorelines + depth shading. water pixels get alpha 254 so the renderer can add ripples and reflections.
function waterPass(h, id, w, hh, X, Y) {
  const th = h.th, d = new Uint32Array(id.data.buffer), sh = rgbOf(th.water[1]), dp = rgbOf(th.water[2]), rim = rgbOf(th.water[0]), sand = rgbOf(th.sand[2]);
  let md = null, bd = null;
  if (h.water.length) {
    const m = document.createElement('canvas'); m.width = w; m.height = hh; const mg = m.getContext('2d'); mg.fillStyle = '#fff';
    for (const wt of h.water) { mg.beginPath(); mg.arc(X(wt.x), Y(wt.y), wt.r * PXY, 0, 7); mg.fill(); }
    const b = document.createElement('canvas'); b.width = w; b.height = hh; const bg = b.getContext('2d');
    if ('filter' in bg) bg.filter = 'blur(' + (4.5 * PXY) + 'px)'; bg.drawImage(m, 0, 0);
    md = mg.getImageData(0, 0, w, hh).data; bd = bg.getImageData(0, 0, w, hh).data;
  }
  const sea = h.sea, bx = sea ? Math.round(X(sea.x)) : 0, st = sea ? sea.side : 0, R = rng(7);
  for (let py = 0; py < hh; py++) for (let px = 0; px < w; px++) {
    const i = py * w + px;
    if (sea && ((st > 0 && px >= bx) || (st < 0 && px < bx))) { d[i] = (d[i] & 0x00ffffff) | 0xfe000000; continue; }
    if (!md) continue;
    const bl = bd[i * 4] / 255; if (bl < .03) continue;
    let c = d[i], r = c & 255, g = (c >> 8) & 255, b = (c >> 16) & 255;
    if (md[i * 4] > 127) {
      const t = Math.min(1, Math.max(0, (bl - .5) * 2.1)), n = (R() - .5) * 6;
      r = sh[0] + (dp[0] - sh[0]) * t + n; g = sh[1] + (dp[1] - sh[1]) * t + n; b = sh[2] + (dp[2] - sh[2]) * t + n;
      if (t < .12) { const f = 1 - t / .12; r += (rim[0] - r) * f * .7; g += (rim[1] - g) * f * .7; b += (rim[2] - b) * f * .7; }
      d[i] = 0xfe000000 | ((b < 0 ? 0 : b > 255 ? 255 : b | 0) << 16) | ((g < 0 ? 0 : g > 255 ? 255 : g | 0) << 8) | (r < 0 ? 0 : r > 255 ? 255 : r | 0);
    } else {
      const f = Math.min(.55, bl * 1.6);
      r = r + (sand[0] * .85 - r) * f; g = g + (sand[1] * .85 - g) * f; b = b + (sand[2] * .85 - b) * f;
      d[i] = 0xff000000 | ((b | 0) << 16) | ((g | 0) << 8) | (r | 0);
    }
  }
}
const SNOWC = { rough: '#f1f5fa', spD: 'rgba(110,140,175,.20)', spL: 'rgba(255,255,255,.55)', pD: 'rgba(130,160,195,.16)', pL: 'rgba(255,255,255,.35)', cut: '#c4e2cf', fair: '#8fcf9f', tee: '#86d29a', gcol: ['#7be39a', '#5ccf84'], collar: '#a8dcb8', sand: ['#cfc8b2', '#ece6d4', '#ddd5bd'], water: ['#d6eef8', '#7dbfe0', '#2f78a8'] };
const snowTh = th => th.snowV || (th.snowV = Object.assign({}, th, SNOWC));
function buildTexture(h) {
  if (h.tex) return;
  const th = h.wx === 'snow' ? snowTh(h.th) : h.th; let x0 = 1e9, x1 = -1e9;
  for (const p of h.path) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); }
  x0 -= 110; x1 += 110; const y0 = -70, y1 = h.len + 100;
  const w = Math.ceil((x1 - x0) * PXY), hh = Math.ceil((y1 - y0) * PXY);
  const c = document.createElement('canvas'); c.width = w; c.height = hh; const g = c.getContext('2d');
  const X = x => (x - x0) * PXY, Y = y => (y1 - y) * PXY, R = rng(99 + Math.round(h.len));
  g.fillStyle = th.rough; g.fillRect(0, 0, w, hh);
  for (let i = 0; i < w * hh / 3500; i++) { g.fillStyle = R() < .5 ? th.pD : th.pL; g.beginPath(); g.arc(R() * w, R() * hh, 8 + R() * 40, 0, 7); g.fill(); }
  for (let i = 0; i < w * hh / 90; i++) { g.fillStyle = R() < .5 ? th.spD : th.spL; g.fillRect(R() * w, R() * hh, 1 + R() * 2, 1 + R() * 3); }
  const FP = fwPath(h), strokePath = (width, col, dash, cap, off) => { g.beginPath(); FP.forEach((p, i) => i ? g.lineTo(X(p[0]), Y(p[1])) : g.moveTo(X(p[0]), Y(p[1]))); g.lineWidth = width * PXY; g.strokeStyle = col; g.lineJoin = 'round'; g.lineCap = cap || 'round'; g.setLineDash(dash ? [dash * PXY, dash * PXY] : []); g.lineDashOffset = off || 0; g.stroke(); g.setLineDash([]); g.lineDashOffset = 0; };
  strokePath(h.fw + 17, 'rgba(0,30,5,.08)'); strokePath(h.fw + 12, 'rgba(0,30,5,.08)');
  strokePath(h.fw + 9, th.cut);
  strokePath(h.fw + 8.6, 'rgba(255,255,255,.07)', 4, 'butt'); strokePath(h.fw + 8.6, 'rgba(0,40,0,.08)', 4, 'butt', 4 * PXY);
  strokePath(h.fw + 1.4, 'rgba(0,40,5,.20)'); strokePath(h.fw, th.fair);
  strokePath(h.fw - 0.4, 'rgba(255,255,255,.15)', 6.5, 'butt'); strokePath(h.fw - 0.4, 'rgba(0,45,0,.13)', 6.5, 'butt', 6.5 * PXY);
  strokePath(h.fw * .5, 'rgba(255,255,255,.035)');
  { g.save(); g.beginPath(); FP.forEach((p, i) => i ? g.lineTo(X(p[0]), Y(p[1])) : g.moveTo(X(p[0]), Y(p[1]))); g.lineWidth = h.fw * PXY; g.lineJoin = 'round'; g.lineCap = 'round'; g.strokeStyle = 'rgba(0,0,0,0)'; g.stroke();
    for (let i = 0; i < h.len * h.fw / 40; i++) { const k = R() * (h.path.length - 1) | 0, p = h.path[k], a = R() * 6.28, d = R() * h.fw * .55; const px = p[0] + Math.cos(a) * d, py = p[1] + Math.sin(a) * d; g.fillStyle = R() < .5 ? 'rgba(255,255,255,.035)' : 'rgba(0,40,0,.04)'; g.beginPath(); g.arc(X(px), Y(py), (3 + R() * 9) * PXY, 0, 7); g.fill(); } g.restore(); }
  { // tee box: same rotated rounded rectangle as teeSD, a darker mown edge, cross-mown stripes and a few sanded divots
    const f = teeFrame(h), dep = TEE.back + TEE.front;
    g.save(); g.translate(X(0), Y(0)); g.rotate(Math.atan2(f.fx, f.fy)); g.scale(PXY, PXY); // +y canvas = back of the tee
    g.fillStyle = 'rgba(0,35,5,.22)'; g.beginPath(); g.roundRect(-TEE.half - .35, -TEE.front - .35, TEE.half * 2 + .7, dep + .7, TEE.round + .35); g.fill();
    g.fillStyle = th.tee; g.beginPath(); g.roundRect(-TEE.half, -TEE.front, TEE.half * 2, dep, TEE.round); g.fill();
    g.clip();
    for (let k = 0, yy = -TEE.front; yy < TEE.back; k++, yy += 1.4) { g.fillStyle = k % 2 ? 'rgba(255,255,255,.10)' : 'rgba(0,45,0,.09)'; g.fillRect(-TEE.half, yy, TEE.half * 2, 1.4); }
    for (let k = 0, xx = -TEE.half; xx < TEE.half; k++, xx += 2.5) { g.fillStyle = k % 2 ? 'rgba(255,255,255,.04)' : 'rgba(0,45,0,.035)'; g.fillRect(xx, -TEE.front, 2.5, dep); }
    const sc = (th.sand && th.sand[0]) || '#d9cfae';
    for (let k = 0; k < 14; k++) { // divots between the markers, filled with sand and seed
      const dx = (R() - .5) * 7, dy = -1 + R() * 3.4; g.fillStyle = R() < .7 ? sc : 'rgba(90,70,35,.5)'; g.globalAlpha = .3 + R() * .3;
      g.beginPath(); g.ellipse(dx, dy, .1 + R() * .08, .22 + R() * .14, (R() - .5) * .5, 0, 7); g.fill();
    }
    g.globalAlpha = 1; g.restore();
  }
  if (!h.targets) { // forward tee: same look as the back tee, smaller
    const f = teeFrame(h), w2 = TEE2.half * 2, l2 = TEE2.len * 2;
    g.save(); g.translate(X(0), Y(0)); g.rotate(Math.atan2(f.fx, f.fy)); g.scale(PXY, PXY); g.translate(0, -TEE2.at);
    g.fillStyle = 'rgba(0,35,5,.22)'; g.beginPath(); g.roundRect(-TEE2.half - .35, -TEE2.len - .35, w2 + .7, l2 + .7, TEE2.round + .35); g.fill();
    g.fillStyle = th.tee; g.beginPath(); g.roundRect(-TEE2.half, -TEE2.len, w2, l2, TEE2.round); g.fill(); g.clip();
    for (let k = 0, yy = -TEE2.len; yy < TEE2.len; k++, yy += 1.4) { g.fillStyle = k % 2 ? 'rgba(255,255,255,.10)' : 'rgba(0,45,0,.09)'; g.fillRect(-TEE2.half, yy, w2, 1.4); }
    g.restore();
  }
  if (!window.__g3on) { g.fillStyle = '#e8e8e8'; for (const s of [-1, 1]) { g.beginPath(); g.arc(X(s * 3.2), Y(2), 3, 0, 7); g.fill(); } } // the 3D engine draws real tee markers
  { let acc = 0, marks = [[100, '#ff5a5a'], [150, '#ffffff'], [200, '#4a8cff']], mi = 0;
    for (let i = h.path.length - 1; i > 0 && mi < marks.length; i--) { acc += Math.hypot(h.path[i][0] - h.path[i - 1][0], h.path[i][1] - h.path[i - 1][1]); if (acc >= marks[mi][0]) { g.fillStyle = marks[mi][1]; g.beginPath(); g.arc(X(h.path[i][0]), Y(h.path[i][1]), 1.2 * PXY, 0, 7); g.fill(); mi++; } } }
  g.fillStyle = th.collar; g.beginPath(); g.arc(X(h.gx), Y(h.gy), (h.gr + 3.5) * PXY, 0, 7); g.fill();
  g.strokeStyle = 'rgba(255,255,255,.06)'; g.lineWidth = 1.2 * PXY; g.beginPath(); g.arc(X(h.gx), Y(h.gy), (h.gr + 1.6) * PXY, 0, 7); g.stroke();
  const gg = g.createRadialGradient(X(h.gx - 4), Y(h.gy + 4), 2, X(h.gx), Y(h.gy), h.gr * PXY); gg.addColorStop(0, th.gcol[0]); gg.addColorStop(1, th.gcol[1]);
  g.fillStyle = gg; g.beginPath(); g.arc(X(h.gx), Y(h.gy), h.gr * PXY, 0, 7); g.fill();
  g.save(); g.beginPath(); g.arc(X(h.gx), Y(h.gy), h.gr * PXY, 0, 7); g.clip();
  { // checkerboard mowing like a tour green: two passes of 3-yard stripes at right angles, light where the mower went away
    const cs = 3, n = Math.ceil(h.gr / cs) + 1; g.save(); g.translate(X(h.gx), Y(h.gy)); g.rotate(.5); g.scale(PXY, PXY);
    for (let i = -n; i < n; i++) for (let j = -n; j < n; j++) { const a = (i + j) & 1; g.fillStyle = a ? 'rgba(255,255,255,.055)' : 'rgba(0,40,10,.05)'; g.fillRect(i * cs, j * cs, cs, cs); }
    g.restore(); }
  for (let gx = -h.gr; gx < h.gr; gx += 1.6) for (let gy = -h.gr; gy < h.gr; gy += 1.6) { const s = slopeAt(h, h.gx + gx, h.gy + gy); const sh = clamp(s.x * 0.9 + s.y * 0.4, -.5, .5); g.fillStyle = sh > 0 ? `rgba(255,255,255,${sh * .25})` : `rgba(0,40,0,${-sh * .3})`; g.fillRect(X(h.gx + gx), Y(h.gy + gy + 1.6), 1.7 * PXY, 1.7 * PXY); }
  g.restore();
  g.strokeStyle = 'rgba(255,255,255,.12)'; g.lineWidth = 2; g.beginPath(); g.arc(X(h.gx), Y(h.gy), h.gr * PXY, 0, 7); g.stroke();
  for (const b of h.bunkers) {
    const rr = b.r * PXY * .97; g.fillStyle = th.sand[0]; g.beginPath(); g.arc(X(b.x), Y(b.y), rr, 0, 7); g.fill();
    const sg = g.createRadialGradient(X(b.x - b.r * .2), Y(b.y + b.r * .2), 2, X(b.x), Y(b.y), rr); sg.addColorStop(0, th.sand[1]); sg.addColorStop(1, th.sand[2]);
    g.fillStyle = sg; g.beginPath(); g.arc(X(b.x), Y(b.y), rr * .9, 0, 7); g.fill();
    g.strokeStyle = 'rgba(80,60,10,.3)'; g.lineWidth = 3; g.beginPath(); g.arc(X(b.x), Y(b.y), rr * .93, 3.6, 5.6); g.stroke();
    g.fillStyle = 'rgba(120,90,30,.18)'; for (let k = 0; k < b.r * 14; k++) { const a = R() * 6.28, d = Math.sqrt(R()) * rr * .85; g.fillRect(X(b.x) + Math.cos(a) * d, Y(b.y) + Math.sin(a) * d, 1.5, 1.5); }
  }
  if (h.sea) { // ocean + beach
    const s = h.sea.side, bx = X(h.sea.x), sw = s > 0 ? w - bx : bx;
    g.fillStyle = th.sand[1]; if (s > 0) g.fillRect(bx - 7 * PXY, 0, 7 * PXY + 2, hh); else g.fillRect(bx, 0, 7 * PXY, hh);
    const sg = g.createLinearGradient(bx, 0, bx + s * Math.min(sw, 300), 0); sg.addColorStop(0, th.seaC[2]); sg.addColorStop(.06, th.seaC[1]); sg.addColorStop(1, th.seaC[0]);
    g.fillStyle = sg; if (s > 0) g.fillRect(bx, 0, sw, hh); else g.fillRect(0, 0, bx, hh);
    g.strokeStyle = 'rgba(255,255,255,.25)'; g.lineWidth = 2; for (let k = 0; k < 220; k++) { const yy = R() * hh, xx = bx + s * (10 + R() * 200); g.beginPath(); g.moveTo(xx, yy); g.lineTo(xx + 14 + R() * 16, yy); g.stroke(); }
  }
  if (h.targets) for (const t of h.targets) {
    g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 3; g.fillStyle = 'rgba(255,255,255,.14)'; for (const rr of [9, 5, 2]) { g.beginPath(); g.arc(X(t.x), Y(t.y), rr * PXY, 0, 7); rr === 9 ? g.fill() : 0; g.stroke(); }
    g.fillStyle = '#fff'; g.font = `700 ${14 * PXY}px sans-serif`; g.textAlign = 'center'; g.fillText(String(t.d), X(t.x), Y(t.y) + 22 * PXY);
  }
  g.fillStyle = 'rgba(0,25,5,.30)';
  for (const t of h.trees) { if (th.tree.kind === 'bush' || window.__g3on) continue; g.beginPath(); g.ellipse(X(t.x + t.r * .55 + t.h * .18), Y(t.y - t.r * .15), t.r * 1.15 * PXY, (t.r * .85 + t.h * .06) * PXY, 0, 0, 7); g.fill(); }
  const id = g.getImageData(0, 0, w, hh);
  if (h.water.length || h.sea) { waterPass(h, id, w, hh, X, Y); g.putImageData(id, 0, 0); }
  h.tex = { c, d: new Uint32Array(id.data.buffer), w, h: hh, x0, y1 };
}

// ---------------- state ----------------
const S = {
  hi: 0, hole: null, strokes: 0, scores: [], menu: true, mode: 'stroke', course: 0, round: null, nHoles: 9, cpu: 1, quality: 0, match: { up: 0, cpu: [] }, points: [], shots: 0, ball: { x: 0, y: 0 }, last: { x: 0, y: 0 },
  state: 'aim', club: 0, aim: 0, back: 0, side: 0, view: '3d', assist: 1,
  wind: { x: 0, y: 0 }, windBase: { spd: 0, ang: 0 }, mph: 0,
  flying: null, acc: 0, particles: [], sound: true, swingMode: 'tap',
  meter: { v: 0, pw: 0 }, preview: null, time: 0, sug: null, lastTrail: null, trailA: 0,
  stats: { fw: 0, fwN: 0, gir: 0, putts: 0, drive: 0 }, flash: null, girDone: false, inter: 0,
  wxSel: 0, tmSel: 0, wx: 'clear', tm: 'day', earn: { total: 0, items: [] },
};
const terrain = (x, y) => terrainFor(S.hole, x, y);
const curClub = () => CLUBS[S.club];
const lieMod = k => {
  const l = LIES[k] || LIES.rough, f = Math.min(.6, SAVE.attr.rec * .06), m = DIFF.lie * (1 - f);
  if (m === 1 || (l.pow >= 1 && l.err <= 1)) return l;
  return { name: l.name, pow: Math.max(.3, 1 - (1 - l.pow) * m), err: 1 + (l.err - 1) * m, spin: Math.max(.2, 1 - (1 - l.spin) * m) };
};
const FLAT = { x: 0, y: 0 };
const FLAT0 = FLAT;
function calcCarries() {
  for (const c of CLUBS) if (!c.putter) {
    const b = makeBall(c, 1, 0, 0, LIES.fairway, { back: 0, side: 0 }, { x: 0, y: 0 });
    while (!(b.z <= 0 && b.vz < 0)) airStep(b, 1 / 120, FLAT0);
    c.carry = Math.round(b.y);
  }
  CLUBS[7].carry = 45;
}

