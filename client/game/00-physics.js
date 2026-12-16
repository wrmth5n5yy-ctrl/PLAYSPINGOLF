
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
    if (d < 0.059 && sp0 < 1.9 - 11 * d) { b.x = pin.x; b.y = pin.y; b.vx = b.vy = 0; return 'holed'; }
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

// ---------- Impact model ----------
// How each club meets the ball at a pure strike. smash = ball speed / club speed, aoa = attack angle (deg, + = hitting up),
// sf = how much the start line follows the face (the rest follows the path), gear = gear-effect strength (woods only).
function impactProfile(club) {
  const L = club.loft;
  return { smash: 1.5 - 0.0065 * (L - 10), aoa: L < 12 ? 1.5 : -Math.min(5, 1 + (L - 12) * 0.28), sf: L < 12 ? 0.85 : L < 16 ? 0.8 : 0.75, gear: L < 16 ? 1 : 0.15 };
}

// Build a launched ball.
// err: clubface error (-1..1, + = open). pw: power 0..1. tq: tempo quality 0..1.
// ctl: { back: -1..1 spin intent, side: -1.3..1.3 shape intent (+ = fade), imp?: { path: deg, offH: toe(+)/heel(-), offV: high(+)/low(-) } }
// The swing becomes an impact (club speed, face, path, attack, dynamic loft, strike point) and the launch comes out of that:
// ball speed = club speed x smash, start line from face and path, spin from spin loft, curve from face-to-path, gear effect on woods.
function makeBall(club, pw, aimDeg, err, lie, ctl, pos, tq) {
  if (tq === undefined) tq = 1;
  const sh = ctl.shot || PH.shot;
  if (sh && !club.putter && !(sh.only && sh.only.indexOf(club.id) < 0)) {
    club = Object.assign({}, club, { loft: club.loft * (sh.loft || 1), v: club.v * (sh.spd || 1), spin: club.spin * (sh.spin || 1), em: (club.em || 1) * (sh.err || 1) });
    ctl = Object.assign({}, ctl, { side: Math.max(-1.3, Math.min(1.3, ctl.side + (sh.side || 0))) });
  }
  err = err * (club.em || 1); tq = tq + (1 - tq) * (club.fg || 0);
  const rad = Math.PI / 180, L = lie, fg = club.fg || 0, im = ctl.imp || {};
  const forgive = 1 - Math.min(0.6, fg);
  // strike point on the face; without swing-pad data a poor tempo means a low (thin) strike
  const offH = Math.max(-1.2, Math.min(1.2, (im.offH !== undefined ? im.offH : 0) * forgive));
  let offV = Math.max(-1.2, Math.min(1.2, (im.offV !== undefined ? im.offV : -(1 - tq) * 0.9) * forgive));
  if (club.putter) {
    const face = err * 5 * L.err, ang = aimDeg + face * 0.9 + (im.path || 0) * 0.1;
    const hx = Math.sin(ang * rad), hy = Math.cos(ang * rad);
    const loss = 0.11 * offH * offH, sp = club.v * Math.max(0.03, pw) * (1 - loss);
    const b = { x: pos.x, y: pos.y, z: 0, vx: hx * sp, vy: hy * sp, vz: 0, wx: 0, wy: 0, wz: 0, roll: true, hx, hy, bounces: 0 };
    b.imp = { putt: true, face, offH, loss }; return b;
  }
  const P = impactProfile(club);
  // club speed: what a full swing produces with this club, scaled by power, lie and tempo
  const eff = Math.max(0.03, pw * L.pow);
  const cs = club.v / P.smash * Math.sqrt(eff) * (0.92 + 0.08 * tq);
  // face and path (degrees, right-handed: + face = open/right, + path = in-to-out/right)
  const shp = club.shp || 1, ftpI = 6 * ctl.side * shp;           // intended face-to-path for the shape
  const face = err * 9 * L.err + 0.25 * ftpI;
  const path = -0.75 * ftpI + (im.path || 0);
  // spin intent: more backspin = steeper attack and more shaft lean
  const bk = ctl.back || 0;
  const aoa = P.aoa - 2.5 * bk, dl = club.loft - 1.0 * bk + 1.5 * offV + 0.35 * Math.max(0, face) - 0.25 * Math.max(0, -face); // an open face adds loft, a closed one takes it off
  // sloping lie (ctl.slope, degrees): uphill adds loft and launch, downhill takes them off; with the ball above the feet the
  // tilted lie points a lofted face left (below the feet: right), more so the more loft the club has. Severe slopes hurt contact.
  const lsl = ctl.slope; let slopeFace = 0, slopeLaunch = 0, slopeDl = 0, slopeOffV = 0;
  if (lsl) {
    slopeLaunch = 0.7 * lsl.along; slopeDl = 0.5 * lsl.along;
    slopeFace = -Math.atan(Math.tan((club.loft + slopeDl) * rad) * Math.sin(lsl.tilt * rad)) / rad;
    slopeOffV = -0.045 * Math.max(0, Math.abs(lsl.along) - 4) - 0.035 * Math.max(0, -lsl.tilt - 4);
  }
  const sl = Math.max(2, dl + slopeDl - aoa), sl0 = club.loft - P.aoa;
  offV = Math.max(-1.2, offV + slopeOffV);
  // smash factor: off-centre and thin strikes lose ball speed
  const smash = P.smash * (1 - 0.09 * offH * offH - (offV < 0 ? 0.13 : 0.04) * offV * offV) * (1 - 0.006 * Math.max(0, sl - sl0)); // extra spin loft costs ball speed
  const speed = cs * smash;
  const launch = club.loft + 0.85 * (dl - club.loft) + 0.15 * (aoa - P.aoa) + (offV < 0 ? 2.5 * offV : 0) + slopeLaunch;
  let spin = club.spin * (0.45 + 0.55 * Math.min(1, pw)) * L.spin * (sl / sl0) * (bk >= 0 ? 1 + 0.4 * bk : 1 + 0.6 * bk);
  spin *= offV < 0 ? (P.gear > 0.5 ? 1 - 0.15 * offV : 1 + 0.25 * offV) : 1 - 0.1 * offV; // low on a driver adds spin, thin irons lose it
  const faceT = face + slopeFace;
  // spin axis tilt from face-to-path over spin loft, plus gear effect (toe strike hooks, heel strike slices)
  const ftp = faceT - path;
  let tilt = Math.atan2(ftp, sl) / rad * 1.1 - offH * 8 * P.gear;
  tilt = Math.max(-45, Math.min(45, tilt));
  const start = P.sf * faceT + (1 - P.sf) * path;
  const ang = aimDeg + start, hx = Math.sin(ang * rad), hy = Math.cos(ang * rad);
  const b = { x: pos.x, y: pos.y, z: 0.01, vx: 0, vy: 0, vz: 0, wx: 0, wy: 0, wz: 0, roll: false, hx, hy, bounces: 0 };
  const lo = Math.max(1, launch) * rad;
  b.vx = hx * speed * Math.cos(lo); b.vy = hy * speed * Math.cos(lo); b.vz = speed * Math.sin(lo);
  spin = Math.max(300, spin);
  const bs = spin * Math.cos(tilt * rad), ss = spin * Math.sin(tilt * rad);
  const rx = hy, ry = -hx;
  b.wx = bs * PH.K * rx; b.wy = bs * PH.K * ry; b.wz = -ss * PH.K;
  b.v0 = speed; b.launch = Math.atan2(b.vz, Math.hypot(b.vx, b.vy)) / rad; b.spin0 = spin;
  b.imp = { cs, smash, face: faceT, path, ftp, aoa, dl: dl + slopeDl, sl, tilt, start, offH, offV, slope: lsl || null, slopeFace };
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

