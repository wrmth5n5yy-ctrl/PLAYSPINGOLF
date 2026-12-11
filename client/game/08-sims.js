// ---------------- sims (caddie / preview) ----------------
function treeHit(b, h) {
  if (b.z > 20) return null;
  for (const t of h.trees) { const d2 = (b.x - t.x) ** 2 + (b.y - t.y) ** 2; if (d2 < (t.r * .78) ** 2 && b.z < t.h && b.z > t.h * h.th.tree.lo) return t; }
  return null;
}
// Solid things the ball can run into below head height: tree trunks, grandstands, crowds, tents and the clubhouse
// (h.obst, from placeDecor) and the 3D course furniture (h.props: carts, benches, ball washers, signs, rocks; filled in by
// the engine when it places them). A ball that touches one is pushed back out and bounces off it, so it can never fly,
// roll or come to rest inside anything. Returns the obstacle hit (with the speed into it) or null.
function obstHit(h, b) {
  let hit = null; const bz = Math.max(0, b.z || 0);
  for (const t of h.trees) {
    const dx = b.x - t.x, dy = b.y - t.y; if (dx > 3 || dx < -3 || dy > 3 || dy < -3) continue;
    const r = trunkR(h, t); if (!r) continue; const R = r + .05, d = Math.hypot(dx, dy);
    if (d < R && bz < Math.max(1.5, t.h * h.th.tree.lo)) { hit = { nx: d ? dx / d : 1, ny: d ? dy / d : 0, d: R - d, k: 'tree' }; break; }
  }
  if (!hit && h.obst) for (const o of h.obst) { if (bz > o.h || Math.abs(b.x - o.x) > 30 || Math.abs(b.y - o.y) > 30) continue; const p = boxPush(o, b.x, b.y, .05); if (p) { hit = { nx: p.nx, ny: p.ny, d: p.d, k: o.k }; break; } }
  if (!hit && h.props) for (const o of h.props) { const dx = b.x - o.x, dy = b.y - o.y; if (dx > 3 || dx < -3 || dy > 3 || dy < -3 || bz > o.h) continue; const d = Math.hypot(dx, dy); if (d < o.r + .05) { hit = { nx: d ? dx / d : 1, ny: d ? dy / d : 0, d: o.r + .05 - d, k: o.k }; break; } }
  if (!hit) return null;
  b.x += hit.nx * (hit.d + .02); b.y += hit.ny * (hit.d + .02);
  const vn = (b.vx || 0) * hit.nx + (b.vy || 0) * hit.ny; hit.vn = -vn;
  if (vn < 0) { const e = hit.k === 'crowd' ? .15 : .35; b.vx -= (1 + e) * vn * hit.nx; b.vy -= (1 + e) * vn * hit.ny; b.vx *= .8; b.vy *= .8; if (b.wx !== undefined) { b.wx *= .3; b.wy *= .3; b.wz *= .3; } }
  return hit;
}
// Slope of the lie at pos for a shot aimed at aimDeg (degrees): along > 0 = uphill toward the target,
// tilt > 0 = ball above a right-hander's feet (ground rising on the far side of the ball). null on flat ground or the tee.
function lieSlope(pos, aimDeg, lk) {
  const h = S.hole; if (!h || !h.hf || h.hf.flat || lk === 'tee' || lk === 'green') return null;
  const g = hfGrad(h, pos.x, pos.y), ax = Math.sin(aimDeg * RAD), ay = Math.cos(aimDeg * RAD);
  const along = Math.atan(g.x * ax + g.y * ay) / RAD, tilt = Math.atan(g.x * ay - g.y * ax) / RAD;
  return Math.abs(along) < .4 && Math.abs(tilt) < .4 ? null : { along, tilt };
}
function flightSim(c, pw, aim, ctl, lk, pos, wind, rec, err) {
  if (!c.putter && !ctl.slope) { const sl = lieSlope(pos, aim, lk); if (sl) ctl = Object.assign({}, ctl, { slope: sl }); }
  const b = makeBall(c, pw, aim, err || 0, lieMod(lk), ctl, pos), h = S.hole;
  const pts = rec ? [[b.x, b.y, 0]] : null, side = rec ? [[0, 0]] : null; let apex = 0, end = 'land';
  for (let i = 1; i < 2800; i++) {
    const ox = b.x, oy = b.y; airStep(b, 1 / 120, wind); b.z -= hfAt(h, b.x, b.y) - hfAt(h, ox, oy); if (b.z > apex) apex = b.z;
    if (rec && i % 5 === 0) { pts.push([b.x, b.y, b.z]); side.push([(b.x - pos.x) * b.hx + (b.y - pos.y) * b.hy, b.z]); }
    if (treeHit(b, h)) { end = 'tree'; break; }
    if (b.z <= 0 && b.vz < 0) break;
  }
  if (rec) { pts.push([b.x, b.y, Math.max(0, b.z)]); side.push([(b.x - pos.x) * b.hx + (b.y - pos.y) * b.hy, 0]); }
  if (end === 'land') { const sf = terrainFor(h, b.x, b.y); if (sf === 'water') end = 'water'; else if (sf === 'sand') end = 'sand'; }
  const ax = Math.sin(aim * RAD), ay = Math.cos(aim * RAD), dx = b.x - pos.x, dy = b.y - pos.y;
  return { pts, side, carry: Math.hypot(dx, dy), along: dx * ax + dy * ay, lat: dx * ay - dy * ax, apex, end, x: b.x, y: b.y };
}
function puttSim(pw, aim, pos, withBreak) {
  const c = CLUBS[7], b = makeBall(c, pw, aim, 0, LIES.green, { back: 0, side: 0 }, pos), h = S.hole;
  const pts = [[b.x, b.y, 0]]; let i = 0;
  for (; i < 2400; i++) {
    const sf = terrainFor(h, b.x, b.y);
    const st = rollStep(b, 1 / 120, sf === 'green' || !withBreak ? 'green' : sf, withBreak ? rollSlope(h, b.x, b.y, sf === 'green' ? 'green' : sf) : null, null);
    if (i % 4 === 0) pts.push([b.x, b.y, 0]);
    if (st !== 'rolling') break;
  }
  pts.push([b.x, b.y, 0]);
  return { pts, carry: Math.hypot(b.x - pos.x, b.y - pos.y), x: b.x, y: b.y };
}
function computePreview() {
  const c = curClub(), lk = terrain(S.ball.x, S.ball.y);
  let pw = S.state === 'power' ? Math.max(.03, S.meter.v) : S.state === 'acc' ? S.meter.pw : (S.sug ? S.sug.pw : 1);
  if (c.putter) {
    const r = puttSim(pw, S.aim, S.ball, S.assist === 0);
    return { pts: r.pts, side: [], carry: r.carry, apex: 0, end: 'putt', putt: true, pw };
  }
  const r = flightSim(c, pw, S.aim, { back: S.back, side: S.side }, lk, S.ball, S.wind, true);
  return { pts: r.pts, side: r.side, carry: r.carry, apex: r.apex, end: r.end, pw, lat: r.lat };
}
function computeCaddie(force) {
  const c = curClub(), b = S.ball, h = S.hole, lk = terrain(b.x, b.y);
  const key = [S.club, S.aim.toFixed(1), S.back.toFixed(2), S.side.toFixed(2), b.x.toFixed(1), b.y.toFixed(1), S.mph.toFixed(1), S.wind.x.toFixed(2), S.wind.y.toFixed(2)].join('|');
  if (!force && key === S.cKey) return; S.cKey = key;
  const ax = Math.sin(S.aim * RAD), ay = Math.cos(S.aim * RAD), along = Math.max(1, (h.px - b.x) * ax + (h.py - b.y) * ay);
  if (c.putter) {
    const v = Math.sqrt(2 * 0.85 * (along + 1.1)); let pw = clamp(v / c.v, .03, 1), lat = 0;
    for (let i = 0; i < 2; i++) { const r = puttSim(pw, S.aim, b, true), ex = (r.x - h.px) * ax + (r.y - h.py) * ay; lat = (r.x - h.px) * ay - (r.y - h.py) * ax; pw = clamp(pw * (1 - ex / Math.max(4, along + 4) * .45), .03, 1); }
    S.sug = { pw, short: v / c.v > 1, along, plays: along, lat, putt: true }; return;
  }
  const ctl = { back: S.back, side: S.side };
  const full = flightSim(c, 1, S.aim, ctl, lk, b, S.wind), flat = flightSim(c, 1, S.aim, ctl, lk, b, FLAT);
  let lo = .05, hi = 1;
  if (full.along < along) { S.sug = { pw: 1, short: true, along, plays: along * flat.along / Math.max(1, full.along), lat: full.lat }; return; }
  for (let i = 0; i < 11; i++) { const m = (lo + hi) / 2; if (flightSim(c, m, S.aim, ctl, lk, b, S.wind).along < along) lo = m; else hi = m; }
  const pw = (lo + hi) / 2, at = flightSim(c, pw, S.aim, ctl, lk, b, S.wind);
  S.sug = { pw, short: false, along, plays: along * flat.along / Math.max(1, full.along), lat: at.lat, carry: at.carry };
}
function caddieAim() {
  const putt = curClub().putter;
  for (let k = 0; k < (putt ? 4 : 3); k++) { S.cKey = ''; computeCaddie(true); if (!S.sug) break; S.aim -= Math.atan2(S.sug.lat, Math.max(putt ? 4 : 20, putt ? S.sug.along : (S.sug.carry || 60))) / RAD; }
  S.cKey = ''; computeCaddie(true); sfx.tick();
}
// shot dispersion: where does the ball finish if the swing is a little off?
function riskSim() {
  const c = curClub(), b = S.ball, h = S.hole, lk = terrain(b.x, b.y), pw = S.sug ? S.sug.pw : 1, ctl = { back: S.back, side: S.side };
  const W = [[-.3, .1], [-.14, .2], [0, .4], [.14, .2], [.3, .1]], out = { green: 0, fairway: 0, rough: 0, sand: 0, water: 0, tree: 0 };
  for (const [e, w] of W) {
    const r = flightSim(c, pw, S.aim, ctl, lk, b, S.wind, false, e * DIFF.prec);
    let k = r.end === 'tree' ? 'tree' : r.end === 'water' ? 'water' : r.end === 'sand' ? 'sand' : terrainFor(h, r.x, r.y);
    k = k === 'fringe' ? 'green' : k === 'tee' ? 'fairway' : k; out[k] = (out[k] || 0) + w;
  }
  return out;
}
const hazOf = r => (r.water || 0) + (r.tree || 0) * .8 + (r.sand || 0) * .5;
function buildAdvice() {
  const c = curClub(), b = S.ball, h = S.hole, sug = S.sug; if (!sug || !h) return null;
  const ax = Math.sin(S.aim * RAD), ay = Math.cos(S.aim * RAD), d = Math.hypot(h.px - b.x, h.py - b.y), U = MPH * 1.2;
  const adv = { lk: terrain(b.x, b.y), d, putt: !!c.putter, club: c.name, pw: sug.pw };
  const pa = Math.atan2(h.px - b.x, h.py - b.y) / RAD; adv.off = Math.sin((S.aim - pa) * RAD) * d;
  if (c.putter) {
    const sl = slopeAt(h, (b.x + h.px) / 2, (b.y + h.py) / 2); adv.ft = d * 3; adv.slopeAlong = (sl.x * Math.sin(pa * RAD) + sl.y * Math.cos(pa * RAD)) / 10.72 * 100; adv.slopeSide = (sl.x * Math.cos(pa * RAD) - sl.y * Math.sin(pa * RAD)) / 10.72 * 100;
    adv.brk = Math.abs(adv.off) * 3; adv.fast = DIFF.green; return adv;
  }
  adv.plays = sug.plays; adv.short = sug.short; adv.head = -(S.wind.x * ax + S.wind.y * ay) / U; adv.cross = (S.wind.x * ay - S.wind.y * ax) / U; adv.drift = sug.lat;
  adv.risk = riskSim(); adv.haz = hazOf(adv.risk);
  // water carry along the aim line
  let w0 = -1, w1 = -1; for (let t = 4; t < d + 40; t += 2) { if (terrainFor(h, b.x + ax * t, b.y + ay * t) === 'water') { if (w0 < 0) w0 = t; w1 = t; } else if (w0 >= 0 && t - w1 > 10) break; }
  if (w0 >= 0 && w0 < (sug.carry || d) + 25) { adv.water = [w0, w1]; adv.clears = sug.carry >= w1 + 2; }
  return adv;
}
function takeAdvice() {
  if (S.state !== 'aim') return;
  const h = S.hole, b = S.ball, lk = terrain(b.x, b.y);
  if (S.mode !== 'drive' && !(lk === 'green' || lk === 'fringe')) setClub(recommendClub());
  caddieAim();
  if (curClub().putter) { toast('🧢 Caddie lined it up — hit it ' + Math.round(S.sug.pw * 100) + '% power'); return; }
  let best = hazOf(riskSim()), a0 = S.aim, bestA = a0, shifted = false;
  if (best > .2) {
    for (const da of [-2, 2, -4, 4, -6, 6]) { S.aim = a0 + da; S.cKey = ''; computeCaddie(true); const r = hazOf(riskSim()); if (r < best - .05) { best = r; bestA = S.aim; shifted = true; } }
    S.aim = bestA; S.cKey = ''; computeCaddie(true);
  }
  S.advRisk = true; toast(shifted ? `🧢 Caddie took a safer line · ${Math.abs(Math.round(Math.sin((S.aim - Math.atan2(h.px - b.x, h.py - b.y) / RAD) * RAD) * Math.hypot(h.px - b.x, h.py - b.y)))} yd off the pin` : `🧢 ${curClub().name} · ${Math.round(S.sug.pw * 100)}% power`);
}
function recommendClub() {
  const b = S.ball, h = S.hole, lk = terrain(b.x, b.y), d = Math.hypot(h.px - b.x, h.py - b.y);
  if (lk === 'green' || (lk === 'fringe' && d < 30)) return 7;
  let pick = 0; const ctl = { back: 0, side: 0 };
  for (let i = CLUBS.length - 2; i >= 0; i--) { const r = flightSim(CLUBS[i], 1, Math.atan2(h.px - b.x, h.py - b.y) / RAD, ctl, lk, b, S.wind); if (r.along >= d * 1.03) { pick = i; break; } }
  if (lk === 'sand' && d < 70) pick = 6;
  return pick;
}

function ballPos() {
  const b = S.flying;
  if (S.state === 'flight' && b) { const a = b.done ? 1 : clamp(S.acc / (1 / 120), 0, 1); return { x: lerp(b.ox === undefined ? b.x : b.ox, b.x, a), y: lerp(b.oy === undefined ? b.y : b.oy, b.y, a), z: Math.max(0, lerp(b.oz === undefined ? b.z : b.oz, b.z, a)) }; }
  return { x: S.ball.x, y: S.ball.y, z: 0 };
}
