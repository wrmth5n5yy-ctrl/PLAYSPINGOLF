// ================= PLAYSPIN DYNAMICS · 1 of 5: air =================
// Units everywhere in PLAYSPIN Dynamics: yards, seconds, radians per second; degrees only at the impact inputs.
// x = right of the hole's axis, y = down the hole, z = up. The game and the tests load the same files.
//
// Drag and lift coefficients depend on the spin ratio S = r w / v and on speed. The eight numbers were fitted to 23 published
// PGA and LPGA Tour TrackMan averages. Wind, altitude and temperature were NOT part of the fit: they are the check on it
// (tests/dynamics.mjs, docs/PHYSICS.md).
// KA = (air density x ball area) / (2 x mass) at sea level and 77 F. air = density relative to that. rain = extra drag from falling water.
const PH = { G: 10.72, RB: 0.0233, K: 0.10472, KA: 0.01748,
  CD0: 0.0162, CD1: 0.3864, CD2: -0.470, CDV: 0.1846, CDP: -0.8015, CL: 0.3037, CLK: 0.0851, CLP: -0.814, CLMAX: 0.45, DECAY: 0.035,
  air: 1, rain: 1 };

// Density of the air relative to 77 F at sea level. elev in feet, temp in Fahrenheit, hum 0..1. Humid air is slightly thinner.
function airDensity(elev, temp, hum) {
  const Tc = (temp - 32) / 1.8, T = Tc + 273.15, P = 101325 * Math.pow(1 - 2.25577e-5 * elev * 0.3048, 5.25588);
  const pv = (hum || 0) * 610.94 * Math.exp(17.625 * Tc / (Tc + 243.04));
  return ((P - pv) / (287.05 * T) + pv / (461.5 * T)) / 1.18386;
}
// Wind is given at 10 metres (the height weather stations use) and follows the 1/7 power law: slower near the grass, faster above.
const windAt = z => Math.pow(Math.max(z, 0.3) / 10.94, 1 / 7);

const _ac = [0, 0, 0];
function airAccel(vx, vy, vz, wx, wy, wz, z, wind) {
  const wf = wind.x || wind.y ? windAt(z) : 0, rx = vx - wind.x * wf, ry = vy - wind.y * wf, rz = vz;
  const sp = Math.sqrt(rx * rx + ry * ry + rz * rz) + 1e-9, A = PH.KA * PH.air;
  // only the spin across the direction of travel makes lift
  const mx = wy * rz - wz * ry, my = wz * rx - wx * rz, mz = wx * ry - wy * rx, cross = Math.sqrt(mx * mx + my * my + mz * mz);
  const S = Math.min(0.55, cross / (sp * sp) * PH.RB), q = Math.min(90, Math.max(20, sp)) / 60;
  const cd = PH.CD0 + PH.CD1 * S + PH.CD2 * S * S + PH.CDV * Math.pow(q, PH.CDP);
  const cl = Math.min(PH.CLMAX, PH.CL * S / (S + PH.CLK) * Math.pow(q, PH.CLP));
  const kd = A * PH.rain * cd * sp, kl = cross > 1e-9 ? A * cl * sp * sp / cross : 0;
  _ac[0] = mx * kl - kd * rx; _ac[1] = my * kl - kd * ry; _ac[2] = mz * kl - kd * rz - PH.G;
}
// One flight step, second-order midpoint (Runge-Kutta 2). b.z is the height the wind sees.
function airStep(b, dt, wind) {
  const h = dt / 2, d1 = 1 - PH.DECAY * h;
  airAccel(b.vx, b.vy, b.vz, b.wx, b.wy, b.wz, b.z, wind);
  const mx = b.vx + _ac[0] * h, my = b.vy + _ac[1] * h, mz = b.vz + _ac[2] * h;
  airAccel(mx, my, mz, b.wx * d1, b.wy * d1, b.wz * d1, b.z + b.vz * h, wind);
  b.x += mx * dt; b.y += my * dt; b.z += mz * dt;
  b.vx += _ac[0] * dt; b.vy += _ac[1] * dt; b.vz += _ac[2] * dt;
  const dec = Math.exp(-PH.DECAY * dt); b.wx *= dec; b.wy *= dec; b.wz *= dec;
}
// A step ends a little below the ground. Slide the ball back along its path to where it touched. ox, oy, oz = before the step.
function touchPoint(b, ox, oy, oz) {
  if (b.z >= 0 || oz < 0) return;
  const f = oz / (oz - b.z); b.x = ox + (b.x - ox) * f; b.y = oy + (b.y - oy) * f; b.z = 0;
}
