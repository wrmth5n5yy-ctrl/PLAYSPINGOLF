// ================= PLAYSPIN DYNAMICS · 5 of 5: measuring a shot =================
const UNIT = { mph: 3600 / 1760, ft: 3, deg: 180 / Math.PI }; // yards per second to mph, yards to feet, radians to degrees
const STEP = 1 / 120; // the one physics step, whatever the screen's frame rate

// Launch from launch-monitor numbers (mph, degrees, rpm). dir and axis: + = right.
function launchBall(m) {
  const r = 1 / UNIT.deg, v = m.mph / UNIT.mph, lo = m.launch * r, d = (m.dir || 0) * r, ax = (m.axis || 0) * r, hx = Math.sin(d), hy = Math.cos(d), w = m.rpm * PH.K;
  return { x: 0, y: 0, z: 0.001, vx: v * Math.cos(lo) * hx, vy: v * Math.cos(lo) * hy, vz: v * Math.sin(lo), wx: w * Math.cos(ax) * hy, wy: -w * Math.cos(ax) * hx, wz: -w * Math.sin(ax),
    roll: false, hx, hy, bounces: 0, v0: v, launch: m.launch, spin0: m.rpm };
}
// Fly and roll a ball over open ground of one kind: the test bench and the physics lab.
// o: { wind: yd/s at 10 m, surface, slope: rise per yard {x, y}, dt, trace }
function runBall(b, o) {
  o = o || {}; const dt = o.dt || STEP, wind = o.wind || { x: 0, y: 0 }, sf = o.surface || 'fairway', g = o.slope || null, sl = g ? { x: -PH.G * 5 / 7 * g.x, y: -PH.G * 5 / 7 * g.y } : null;
  const x0 = b.x, y0 = b.y, pts = o.trace ? [[b.x, b.y, 0]] : null; let t = 0, apex = 0, carry = 0, hang = 0, land = 0, far = 0, end = 'time';
  for (let n = 0; t < 60; n++) {
    t += dt;
    if (b.roll) { const st = rollStep(b, dt, sf, sl, null); if (st !== 'rolling') { end = st; break; } }
    else {
      const ox = b.x, oy = b.y, oz = b.z; airStep(b, dt, wind); if (g) b.z -= g.x * (b.x - ox) + g.y * (b.y - oy); apex = Math.max(apex, b.z);
      if (b.z <= 0 && b.vz < 0) {
        touchPoint(b, ox, oy, oz);
        if (!hang) { hang = t; carry = Math.hypot(b.x - x0, b.y - y0); land = Math.atan2(-b.vz, Math.hypot(b.vx, b.vy)) * UNIT.deg; }
        if (sf === 'water') { end = 'water'; break; } bounce(b, sf, g);
      }
    }
    far = Math.max(far, Math.hypot(b.x - x0, b.y - y0)); if (pts && n % 4 === 0) pts.push([b.x, b.y, Math.max(0, b.z)]);
  }
  const total = Math.hypot(b.x - x0, b.y - y0); if (pts) pts.push([b.x, b.y, 0]);
  return { end, carry, total, release: total - carry, back: far - total, apex, hang, land, time: t, x: b.x - x0, y: b.y - y0, pts };
}
