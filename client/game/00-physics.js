
// ---------- Physics (units: yards, seconds) ----------
const PH = { G: 10.72, KD: 0.00437, CD: 0.25, CLK: 1.6, CLMAX: 0.27, RB: 0.0233, K: 0.10472 };
PH.KM = PH.KD * PH.CLK * PH.RB / PH.CD;

const SURF = {
  green:   { e: 0.30, t: 0.60, grip: 0.0011, roll: 0.85 },
  fringe:  { e: 0.36, t: 0.58, grip: 0.0007, roll: 2.0 },
  fairway: { e: 0.38, t: 0.58, grip: 0.0006, roll: 2.6 },
  tee:     { e: 0.38, t: 0.58, grip: 0.0006, roll: 2.6 },
  rough:   { e: 0.14, t: 0.36, grip: 0.0002, roll: 6.5 },
  sand:    { e: 0.0,  t: 0.05, grip: 0.0,    roll: 16  },
};

const SURF0 = JSON.parse(JSON.stringify(SURF)), KD0 = PH.KD;
// wet: 0..1 soft ground, rain: 0..1 heavy air, snow: 0..1
function setWeatherPhys(wet, rain, snow) {
  for (const k in SURF) { const s0 = SURF0[k]; SURF[k].e = s0.e * (1 - 0.3 * wet - 0.35 * snow); SURF[k].roll = s0.roll * (1 + 0.5 * wet + 1.2 * snow); SURF[k].grip = s0.grip * (1 - 0.25 * wet); }
  PH.KD = KD0 * (1 + 0.05 * rain); PH.KM = PH.KD * PH.CLK * PH.RB / PH.CD;
}

function airStep(b, dt, wind) {
  const wf = 0.5 + 0.5 * Math.min(1, Math.max(0, b.z) / 20); // wind is weaker near the ground
  const rx = b.vx - wind.x * wf, ry = b.vy - wind.y * wf, rz = b.vz;
  const sp = Math.sqrt(rx * rx + ry * ry + rz * rz) + 1e-9;
  let ax = -PH.KD * sp * rx, ay = -PH.KD * sp * ry, az = -PH.KD * sp * rz - PH.G;
  // Magnus force: spin x velocity
  let mx = (b.wy * rz - b.wz * ry) * PH.KM;
  let my = (b.wz * rx - b.wx * rz) * PH.KM;
  let mz = (b.wx * ry - b.wy * rx) * PH.KM;
  const mag = Math.sqrt(mx * mx + my * my + mz * mz);
  const cap = PH.KD / PH.CD * PH.CLMAX * sp * sp;
  if (mag > cap) { const f = cap / mag; mx *= f; my *= f; mz *= f; }
  ax += mx; ay += my; az += mz;
  b.vx += ax * dt; b.vy += ay * dt; b.vz += az * dt;
  b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
  const dec = Math.exp(-0.035 * dt);
  b.wx *= dec; b.wy *= dec; b.wz *= dec;
}

// Ball hits the ground on surface `sf`. g = terrain gradient {x, y} at the contact point (rise per yard), or null on flat ground.
// The impact is resolved against the surface normal, so a ball landing on an upslope checks up and one on a downslope runs on.
// Returns 'bounce' | 'roll' | 'stop'
function bounce(b, sf, g) {
  const S = SURF[sf] || SURF.rough;
  b.z = 0;
  const gx = g ? g.x : 0, gy = g ? g.y : 0, nl = Math.hypot(gx, gy, 1), nx = -gx / nl, ny = -gy / nl, nz = 1 / nl;
  const vdot = b.vx * nx + b.vy * ny + b.vz * nz;           // < 0 when moving into the ground
  const vn = Math.max(0, -vdot);
  // tangential part of the velocity (along the slope)
  let tx = b.vx - vdot * nx, ty = b.vy - vdot * ny, tz = b.vz - vdot * nz;
  if (sf === 'sand') { tx *= 0.06; ty *= 0.06; b.vx = tx; b.vy = ty; b.vz = 0; b.roll = true; return 'roll'; }
  const vh = Math.hypot(tx, ty, tz);
  if (vh > 0.01) {
    const hl = Math.hypot(tx, ty) || 1, fx = tx / hl, fy = ty / hl, rx = fy, ry = -fx;
    const back = (b.wx * rx + b.wy * ry) / PH.K;      // rpm, + = backspin
    const side = -b.wz / PH.K;                         // rpm, + = right
    const nv = Math.min(1, vn / 18);
    const u = vh * S.t - back * S.grip * (0.45 + 0.55 * nv);
    const sk = side * S.grip * 0.35 * nv;
    const sc = u / vh;
    tx = tx * sc + rx * sk; ty = ty * sc + ry * sk; tz = tz * sc;
  }
  b.wx *= 0.4; b.wy *= 0.4; b.wz *= 0.4;
  b.bounces = (b.bounces || 0) + 1;
  const nvz = vn * S.e;
  if (nvz < 1.3) { b.vx = tx; b.vy = ty; b.vz = 0; b.roll = true; return 'roll'; }
  b.vx = tx + nx * nvz; b.vy = ty + ny * nvz; b.vz = tz + nz * nvz; b.z = 0.001; return 'bounce';
}

// One rolling step. slope = downhill acceleration {x, y} in yd/s^2 (green break on greens, terrain slope elsewhere), or null.
// Returns 'rolling' | 'rest' | 'holed' | 'water'
function rollStep(b, dt, sf, slope, pin) {
  if (sf === 'water') return 'water';
  const sp0 = Math.hypot(b.vx, b.vy);
  if (sf === 'green' && pin) {
    const d = Math.hypot(b.x - pin.x, b.y - pin.y);
    if (d < 0.5 && sp0 < 6.5) { b.x = pin.x; b.y = pin.y; b.vx = b.vy = 0; return 'holed'; }
  }
  if (slope && sf !== 'sand') { b.vx += slope.x * dt; b.vy += slope.y * dt; }
  const S = SURF[sf] || SURF.rough;
  const sp = Math.hypot(b.vx, b.vy);
  const ns = sp - S.roll * dt;
  if (ns <= 0) {
    // on a slope steeper than the grass can hold, the ball keeps creeping downhill instead of stopping
    const sa = slope ? Math.hypot(slope.x, slope.y) : 0;
    if (sa > S.roll * 1.15 && sf !== 'sand') { b.vx = slope.x / sa * 0.15; b.vy = slope.y / sa * 0.15; b.x += b.vx * dt; b.y += b.vy * dt; b.creep = (b.creep || 0) + dt; if (b.creep < 6) return 'rolling'; }
    b.vx = b.vy = 0; return 'rest';
  }
  const f = ns / sp; b.vx *= f; b.vy *= f;
  b.x += b.vx * dt; b.y += b.vy * dt;
  return 'rolling';
}

// Build a launched ball. ctl: {back:-1..1, side:-1..1}
function makeBall(club, pw, aimDeg, err, lie, ctl, pos, tq) {
  if (tq === undefined) tq = 1;
  const sh = ctl.shot || PH.shot;
  if (sh && !club.putter && !(sh.only && sh.only.indexOf(club.id) < 0)) {
    club = Object.assign({}, club, { loft: club.loft * (sh.loft || 1), v: club.v * (sh.spd || 1), spin: club.spin * (sh.spin || 1), em: (club.em || 1) * (sh.err || 1) });
    ctl = Object.assign({}, ctl, { side: Math.max(-1.3, Math.min(1.3, ctl.side + (sh.side || 0))) });
  }
  err = err * (club.em || 1); tq = tq + (1 - tq) * (club.fg || 0);
  const rad = Math.PI / 180;
  const L = lie;
  const ang = aimDeg + err * (club.putter ? 5 : 9) * L.err;
  const hx = Math.sin(ang * rad), hy = Math.cos(ang * rad);
  const b = { x: pos.x, y: pos.y, z: 0.01, vx: 0, vy: 0, vz: 0, wx: 0, wy: 0, wz: 0, roll: false, hx, hy, bounces: 0 };
  if (club.putter) {
    const sp = club.v * Math.max(0.03, pw);
    b.vx = hx * sp; b.vy = hy * sp; b.z = 0; b.roll = true; return b;
  }
  const eff = Math.max(0.03, pw * L.pow * (1 - Math.min(0.25, Math.abs(err) * 0.4)));
  const speed = club.v * Math.sqrt(eff) * (0.8 + 0.2 * tq);
  const lo = club.loft * rad * (0.8 + 0.2 * tq);
  b.vx = hx * speed * Math.cos(lo); b.vy = hy * speed * Math.cos(lo); b.vz = speed * Math.sin(lo);
  const base = club.spin * (0.45 + 0.55 * Math.min(1, pw)) * L.spin * (0.75 + 0.25 * tq);
  const bs = ctl.back >= 0 ? base * (1 + 0.7 * ctl.back) : base * (1 + 0.85 * ctl.back);
  const ss = ctl.side * 2300 * (club.shp || 1) + err * 2200;
  const rx = hy, ry = -hx;
  b.wx = bs * PH.K * rx; b.wy = bs * PH.K * ry; b.wz = -ss * PH.K;
  b.v0 = speed; b.launch = Math.atan2(b.vz, Math.hypot(b.vx, b.vy)) / rad; b.spin0 = Math.hypot(bs, ss);
  return b;
}


(() => {
'use strict';
const $ = id => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const RAD = Math.PI / 180, MPH = 0.4889;
const angWrap = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
const store = { get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } } };

// ---------------- difficulty ----------------
const DIFF = { wind: 1, green: 1, lie: 1, prec: 1, sev: 1, pin: 1 };
const DIFF_DEF = [
  { k: 'wind', n: 'Wind', ic: '💨', min: 0, max: 2, tip: 'How hard the wind blows' },
  { k: 'green', n: 'Green speed & slope', ic: '⛳', min: .4, max: 2, tip: 'Faster greens, bigger breaks' },
  { k: 'lie', n: 'Rough & bunker penalty', ic: '🌿', min: .4, max: 2, tip: 'How much bad lies cost you' },
  { k: 'prec', n: 'Swing precision', ic: '🎯', min: .4, max: 2, tip: 'How much mishits spray the ball' },
  { k: 'sev', n: 'Weather severity', ic: '⛈️', min: 0, max: 2, tip: 'Rain, snow and fog effects on play' },
  { k: 'pin', n: 'Pin difficulty', ic: '🚩', min: .4, max: 2, tip: 'Tucked pins near the edge of greens' },
];
const DIFF_PRE = [
  { n: 'Relaxed', v: { wind: .5, green: .8, lie: .6, prec: .6, sev: .6, pin: .6 } },
  { n: 'Normal', v: { wind: 1, green: 1, lie: 1, prec: 1, sev: 1, pin: 1 } },
  { n: 'Tour', v: { wind: 1.25, green: 1.25, lie: 1.25, prec: 1.2, sev: 1.2, pin: 1.3 } },
  { n: 'Brutal', v: { wind: 1.75, green: 1.6, lie: 1.7, prec: 1.5, sev: 1.5, pin: 1.7 } },
  { n: 'Elite', v: { wind: 1.9, green: 1.8, lie: 1.9, prec: 1.7, sev: 1.7, pin: 1.9 } },
  { n: 'Legend', v: { wind: 2, green: 2, lie: 2, prec: 2, sev: 2, pin: 2 } },
];
const diffMult = () => clamp(.55 + .45 * (DIFF.wind + DIFF.green + DIFF.lie + DIFF.prec + DIFF.sev + DIFF.pin) / 6, .5, 2);

// ---------------- data ----------------
const CLUBS = [
  { id: 'DR', name: 'Driver',  v: 76.8, loft: 11, spin: 2600 },
  { id: '3W', name: '3 Wood',  v: 66.2, loft: 14, spin: 3400 },
  { id: '5I', name: '5 Iron',  v: 57.1, loft: 17, spin: 5000 },
  { id: '7I', name: '7 Iron',  v: 50.0, loft: 21, spin: 6500 },
  { id: '9I', name: '9 Iron',  v: 43.4, loft: 27, spin: 8000 },
  { id: 'PW', name: 'P Wedge', v: 38.6, loft: 33, spin: 9000 },
  { id: 'SW', name: 'S Wedge', v: 33.6, loft: 42, spin: 9800 },
  { id: 'PT', name: 'Putter',  v: 10.5, putter: true },
];
const LIES = {
  tee:     { name: 'Tee box',  pow: 1,    err: 1,   spin: 1 },
  fairway: { name: 'Fairway',  pow: 1,    err: 1,   spin: 1 },
  fringe:  { name: 'Fringe',   pow: 1,    err: 1,   spin: 1 },
  green:   { name: 'Green',    pow: 1,    err: 1,   spin: 1 },
  rough:   { name: 'Rough',    pow: 0.86, err: 1.4, spin: 0.55 },
  sand:    { name: 'Bunker',   pow: 0.72, err: 1.5, spin: 0.6 },
};
const PXY = 3;

