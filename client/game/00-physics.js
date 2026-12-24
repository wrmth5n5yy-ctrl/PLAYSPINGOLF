
// ---------- Physics (units: yards, seconds) ----------
// Flight: drag and lift coefficients depend on spin ratio S = r*w/v and on speed. The numbers were fitted to the 23 published
// PGA and LPGA Tour launch-monitor averages (tests/flight-benchmark.mjs keeps them honest).
// Bounce: Penner's landing model (Can. J. Phys. 80, 2002): the ball digs in, so it rebounds off a tilted surface with friction.
const PH = { G: 10.72, KD: 0.00437, CD: 0.25, RB: 0.0233, K: 0.10472, CD0: 0.2101, CD1: 0.2327, CDR: 0.1065, VC: 29.7, CL: 0.4395, CLK: 0.1614, CLE: 0.191 };

// e = liveliness of the rebound, soft = how much the ball digs in (tilts the rebound back), mu = friction, drag = speed kept
// through the grass, roll = rolling deceleration (yd/s^2). Green 0.60 is a true 10 on the Stimpmeter (6 / roll = feet).
const SURF = {
  green:   { e: 1.0,  soft: 1.0,  mu: 0.40, drag: 1.0,  roll: 0.60 },
  fringe:  { e: 0.95, soft: 1.0,  mu: 0.40, drag: 0.95, roll: 1.5 },
  fairway: { e: 1.0,  soft: 0.85, mu: 0.40, drag: 0.95, roll: 1.8 },
  tee:     { e: 1.0,  soft: 0.85, mu: 0.40, drag: 0.95, roll: 1.8 },
  rough:   { e: 0.55, soft: 1.15, mu: 0.45, drag: 0.62, roll: 6.0 },
  sand:    { e: 0.0,  soft: 1.0,  mu: 0.0,  drag: 0.05, roll: 16  },
};

const SURF0 = JSON.parse(JSON.stringify(SURF)), KD0 = PH.KD;
// wet: 0..1 soft ground, rain: 0..1 heavy air, snow: 0..1
function setWeatherPhys(wet, rain, snow) {
  for (const k in SURF) { const s0 = SURF0[k]; SURF[k].e = s0.e * (1 - 0.3 * wet - 0.35 * snow); SURF[k].roll = s0.roll * (1 + 0.5 * wet + 1.2 * snow); SURF[k].soft = s0.soft * (1 + 0.25 * wet + 0.3 * snow); SURF[k].mu = s0.mu * (1 - 0.2 * wet); }
  PH.KD = KD0 * (1 + 0.05 * rain);
}

function airStep(b, dt, wind) {
  const wf = 0.5 + 0.5 * Math.min(1, Math.max(0, b.z) / 20); // wind is weaker near the ground
  const rx = b.vx - wind.x * wf, ry = b.vy - wind.y * wf, rz = b.vz;
  const sp = Math.sqrt(rx * rx + ry * ry + rz * rz) + 1e-9, A = PH.KD / PH.CD;
  // only the spin across the direction of travel makes lift
  let mx = b.wy * rz - b.wz * ry, my = b.wz * rx - b.wx * rz, mz = b.wx * ry - b.wy * rx;
  const cross = Math.sqrt(mx * mx + my * my + mz * mz), S = cross / (sp * sp) * PH.RB; // spin ratio
  const cd = PH.CD0 + PH.CD1 * S + PH.CDR / (1 + Math.exp((sp - PH.VC) / 5));          // drag rises with spin and below the drag crisis
  const cl = PH.CL * S / (S + PH.CLK) * Math.pow(sp / 60, PH.CLE);
  const kd = A * cd * sp, kl = cross > 1e-9 ? A * cl * sp * sp / cross : 0;
  b.vx += (mx * kl - kd * rx) * dt; b.vy += (my * kl - kd * ry) * dt; b.vz += (mz * kl - kd * rz - PH.G) * dt;
  b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
  const dec = Math.exp(-0.035 * dt);
  b.wx *= dec; b.wy *= dec; b.wz *= dec;
}

// Ball hits the ground on surface `sf`. g = terrain gradient {x, y} at the contact point (rise per yard), or null on flat ground.
// Friction acts at the contact point, so backspin checks the ball (or pulls it back), topspin runs it on and sidespin kicks it
// sideways, all from one impulse. Returns 'bounce' | 'roll' | 'stop'
function bounce(b, sf, g) {
  const S = SURF[sf] || SURF.rough, M = 0.9144; // yards to metres
  b.z = 0;
  const gx = g ? g.x : 0, gy = g ? g.y : 0, nl = Math.hypot(gx, gy, 1);
  let nx = -gx / nl, ny = -gy / nl, nz = 1 / nl;
  const vdot = b.vx * nx + b.vy * ny + b.vz * nz;           // < 0 when moving into the ground
  let tx = b.vx - vdot * nx, ty = b.vy - vdot * ny, tz = b.vz - vdot * nz;
  if (sf === 'sand') { b.vx = tx * 0.06; b.vy = ty * 0.06; b.vz = 0; b.wx = b.wy = b.wz = 0; b.roll = true; return 'roll'; }
  const vt0 = Math.hypot(tx, ty, tz), v0 = Math.hypot(vt0, vdot);
  const ux = nx, uy = ny, uz = nz;                          // the real ground normal
  if (vt0 > 0.01 && vdot < 0) {                             // tilt the surface back by the dig-in angle (steeper and faster = deeper)
    const phi = Math.atan2(vt0, -vdot), th = Math.min(0.42, 0.2688 * (v0 * M / 18.6) * (phi / 0.775) * S.soft), c = Math.cos(th), s = Math.sin(th) / vt0;
    nx = nx * c - tx * s; ny = ny * c - ty * s; nz = nz * c - tz * s;
  }
  const vn = -(b.vx * nx + b.vy * ny + b.vz * nz), vm = Math.max(0, vn) * M;
  tx = b.vx + vn * nx; ty = b.vy + vn * ny; tz = b.vz + vn * nz;
  const e = S.e * (vm <= 20 ? 0.510 - 0.0375 * vm + 0.000903 * vm * vm : 0.120);
  // slip at the contact point: tangential velocity + spin x (-r n)
  const r = PH.RB, sx = tx - r * (b.wy * nz - b.wz * ny), sy = ty - r * (b.wz * nx - b.wx * nz), sz = tz - r * (b.wx * ny - b.wy * nx), sl = Math.hypot(sx, sy, sz);
  if (sl > 1e-6) {
    const J = Math.min(S.mu * (1 + e) * Math.max(0, vn), sl * 2 / 7), jx = -sx / sl * J, jy = -sy / sl * J, jz = -sz / sl * J, k = 2.5 / r;
    tx += jx; ty += jy; tz += jz;
    b.wx -= k * (ny * jz - nz * jy); b.wy -= k * (nz * jx - nx * jz); b.wz -= k * (nx * jy - ny * jx);
  }
  tx *= S.drag; ty *= S.drag; tz *= S.drag;
  b.vx = tx + nx * vn * e; b.vy = ty + ny * vn * e; b.vz = tz + nz * vn * e;
  b.bounces = (b.bounces || 0) + 1;
  const up = b.vx * ux + b.vy * uy + b.vz * uz;             // speed away from the real ground
  if (up < 1.1) {
    // too slow to leave the turf again: the ball skids until its spin matches its speed. What spin is left either adds to the
    // roll or drags the ball back (5/7 of the speed + 2/7 of the spin at the surface).
    const rx = -r * (b.wz * uy - b.wy * uz), ry = -r * (b.wx * uz - b.wz * ux), grass = S.drag < 0.9 ? 0.3 : 1;
    b.vx = (b.vx - up * ux) * 5 / 7 + rx * 2 / 7 * grass; b.vy = (b.vy - up * uy) * 5 / 7 + ry * 2 / 7 * grass; b.vz = 0;
    b.wx = b.wy = b.wz = 0; b.roll = true; return 'roll';
  }
  b.z = 0.001; return 'bounce';
}

// A putt leaves the face sliding and turns into a true roll after losing about a fifth of its speed.
const PUTT = { skid: 2.1, turn: 0.8 };
// yards a putt struck at speed v rolls on a flat green, and the speed needed for a distance
const puttDist = (v, roll) => v * v * ((1 - PUTT.turn * PUTT.turn) / (2 * PUTT.skid) + PUTT.turn * PUTT.turn / (2 * roll));
const puttSpeed = (d, roll) => Math.sqrt(Math.max(0, d) / puttDist(1, roll));
const CUP_R = 0.0591; // 4.25 inches across

// One rolling step. slope = downhill acceleration {x, y} in yd/s^2 (green break on greens, terrain slope elsewhere), or null.
// Returns 'rolling' | 'rest' | 'holed' | 'water'
function rollStep(b, dt, sf, slope, pin) {
  if (sf === 'water') return 'water';
  const sp0 = Math.hypot(b.vx, b.vy);
  if (sf === 'green' && pin) {
    const dx = b.x - pin.x, dy = b.y - pin.y, d = Math.hypot(dx, dy);
    if (d < CUP_R) {
      // the ball drops if it has time to fall while over the hole: up to 1.8 yd/s dead centre, less towards the edge
      if (sp0 < 0.12 + 1.75 * Math.sqrt(1 - (d / CUP_R) * (d / CUP_R))) { b.x = pin.x; b.y = pin.y; b.vx = b.vy = 0; return 'holed'; }
      b.cup = true;
    } else if (b.cup) { // crossed the hole without dropping: the far lip slows it and turns it around the edge it touched
      b.cup = false; b.lip = (b.lip || 0) + 1;
      const side = (b.vx * dy - b.vy * dx) / (sp0 * CUP_R || 1), off = Math.min(1, Math.abs(side)); // 0 = over the middle, 1 = the very edge
      const grab = Math.max(0, 1 - sp0 / 5), turn = Math.sign(side) * -1 * off * (0.25 + 1.1 * grab), keep = 1 - (0.12 + 0.4 * grab), c = Math.cos(turn), s = Math.sin(turn);
      const vx = b.vx; b.vx = (vx * c - b.vy * s) * keep; b.vy = (vx * s + b.vy * c) * keep;
    }
  }
  if (slope && sf !== 'sand') { b.vx += slope.x * dt; b.vy += slope.y * dt; }
  const S = SURF[sf] || SURF.rough;
  const sp = Math.hypot(b.vx, b.vy);
  if (b.vroll && sp <= b.vroll) b.vroll = 0;                // skid over, true roll from here
  const ns = sp - Math.max(S.roll, b.vroll ? PUTT.skid : 0) * dt;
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
  if (club.la) return { smash: club.sm, aoa: club.aoa, sf: club.wood ? 0.85 : 0.75, gear: club.wood ? 1 : 0.15 }; // measured per club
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
    club = Object.assign({}, club, { loft: club.loft * (sh.loft || 1), la: club.la * (sh.loft || 1), v: club.v * (sh.spd || 1), spin: club.spin * (sh.spin || 1), em: (club.em || 1) * (sh.err || 1) });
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
    const b = { x: pos.x, y: pos.y, z: 0, vx: hx * sp, vy: hy * sp, vz: 0, wx: 0, wy: 0, wz: 0, roll: true, vroll: sp * PUTT.turn, hx, hy, bounces: 0 };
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
  const launch = (club.la || club.loft) + 0.85 * (dl - club.loft) + 0.15 * (aoa - P.aoa) + (offV < 0 ? 2.5 * offV : 0) + slopeLaunch;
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
  spin = Math.max(300, Math.min(sh && sh.spin > 1 ? 17000 : 13500, spin));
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
  // v = ball speed (yd/s), loft = dynamic loft, la = launch angle, sm = smash factor, aoa = attack angle, spin in rpm
  { id: 'DR', name: 'Driver',  v: 77.84, loft: 13,   la: 11.8, sm: 1.48, aoa: 0,    spin: 2650, wood: true },
  { id: '3W', name: '3 Wood',  v: 71.47, loft: 12.5, la: 10.4, sm: 1.48, aoa: -2,   spin: 3500, wood: true },
  { id: '5I', name: '5 Iron',  v: 62.82, loft: 16,   la: 12.8, sm: 1.41, aoa: -3.4, spin: 5300 },
  { id: '7I', name: '7 Iron',  v: 56.25, loft: 22,   la: 17.2, sm: 1.35, aoa: -4,   spin: 7000 },
  { id: '9I', name: '9 Iron',  v: 49.97, loft: 29,   la: 22.4, sm: 1.28, aoa: -4.6, spin: 8300 },
  { id: 'PW', name: 'P Wedge', v: 44.58, loft: 35,   la: 26.5, sm: 1.23, aoa: -5,   spin: 9000 },
  { id: 'SW', name: 'S Wedge', v: 38.21, loft: 43,   la: 32,   sm: 1.12, aoa: -5.4, spin: 9800 },
  { id: 'PT', name: 'Putter',  v: 10.2, putter: true },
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

