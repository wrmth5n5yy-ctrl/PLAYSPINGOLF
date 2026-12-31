// ================= PLAYSPIN DYNAMICS · 2 of 5: ground, putting and the cup =================
// Bounce: Penner's landing model (Can. J. Phys. 80, 2002): the ball digs in, so it rebounds off a tilted surface with friction.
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

const SURF0 = JSON.parse(JSON.stringify(SURF));
// wet: 0..1 soft ground, rain: 0..1 heavy air, snow: 0..1
function setWeatherPhys(wet, rain, snow) {
  for (const k in SURF) { const s0 = SURF0[k]; SURF[k].e = s0.e * (1 - 0.3 * wet - 0.35 * snow); SURF[k].roll = s0.roll * (1 + 0.5 * wet + 1.2 * snow); SURF[k].soft = s0.soft * (1 + 0.25 * wet + 0.3 * snow); SURF[k].mu = s0.mu * (1 - 0.2 * wet); }
  PH.rain = 1 + 0.05 * rain;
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
const CUP_R = 0.0591, STICK_R = 0.0104 + PH.RB; // cup 4.25 inches across; flagstick 3/4 inch thick plus the ball's radius

// One rolling step. slope = downhill acceleration {x, y} in yd/s^2 (green break on greens, terrain slope elsewhere), or null.
// Returns 'rolling' | 'rest' | 'holed' | 'water'
function rollStep(b, dt, sf, slope, pin) {
  if (sf === 'water') return 'water';
  let sp0 = Math.hypot(b.vx, b.vy);
  if (sf === 'green' && pin) {
    const dx = b.x - pin.x, dy = b.y - pin.y, d = Math.hypot(dx, dy);
    if (pin.flag && d < STICK_R && !b.stick) { b.stick = true; b.cup = false; b.vx *= 0.35; b.vy *= 0.35; sp0 *= 0.35; } // ran into the flagstick
    if (d < CUP_R) {
      // decided once, as the ball crosses the rim (Holmes, Am. J. Phys. 59, 1991): 1.78 yd/s at most over the middle, falling to
      // nothing at the very edge. off = how far from the centre its line passes, 0 = middle, 1 = edge.
      if (!b.cup) { const off = Math.min(1, Math.abs(b.vx * dy - b.vy * dx) / (sp0 * CUP_R || 1)); b.cup = sp0 < 0.1 + 1.78 * (1 - off * off) ? 'in' : 'over'; }
      if (b.cup === 'in' && (dx * b.vx + dy * b.vy >= 0 || sp0 < 0.1 || b.stick)) { b.x = pin.x; b.y = pin.y; b.vx = b.vy = 0; return 'holed'; }
      if (b.cup === 'over' && sp0 < 0.1) { b.x = pin.x; b.y = pin.y; b.vx = b.vy = 0; return 'holed'; } // died over the hole
    } else if (b.cup) { // crossed the hole without dropping: the far lip slows it and swings it round the side it touched
      b.cup = false; b.lip = (b.lip || 0) + 1;
      const side = (b.vx * dy - b.vy * dx) / (sp0 * CUP_R || 1), off = Math.min(1, Math.abs(side));
      const grab = Math.max(0, 1 - sp0 / 5), room = Math.max(0, Math.acos(Math.max(-1, Math.min(1, (b.vx * dx + b.vy * dy) / (sp0 * d || 1))))), out = Math.PI / 2 - 0.05;
      let turn = Math.sign(side) * -1 * off * (0.25 + 1.1 * grab); const keep = 1 - (0.12 + 0.4 * grab);
      const back = (b.vx * Math.cos(turn) - b.vy * Math.sin(turn)) * dx + (b.vx * Math.sin(turn) + b.vy * Math.cos(turn)) * dy;
      if (back < 0.05 * sp0 * d) turn = Math.sign(turn) * Math.max(0, out - room); // it can run along the rim, never back into the hole
      const c = Math.cos(turn), s = Math.sin(turn), vx = b.vx; b.vx = (vx * c - b.vy * s) * keep; b.vy = (vx * s + b.vy * c) * keep;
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

