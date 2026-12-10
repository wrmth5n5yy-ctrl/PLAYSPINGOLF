// ---------------- camera modes ----------------
// Extra cameras on top of the play camera (camTarget): a hole flyover at the start of each hole, a green-reading view,
// a free camera to look around the course, and a short orbit around the cup when the ball drops.
// Every target is in absolute height (terrain included), and updateCam3 keeps the camera above the ground.
const CAM = { mode: null, t: 0, dur: 0, h: null, free: null, orbit: null, keys: {} };
const easeIO = t => t * t * (3 - 2 * t);

function camFlyStart(h) {
  if (S.flyOn === false || S.coop || S.mode === 'range' || !h || !h.path || h.targets) return;
  CAM.mode = 'fly'; CAM.t = 0; CAM.last = 0; CAM.dur = h.par === 3 ? 4.2 : 5.8; CAM.h = h;
  toast('<span class="sm">Hole flyover · press any key or tap to skip</span>', 2200);
}
function camEnd() { if (!CAM.mode) return; CAM.mode = null; CAM.last = 0; CAM.orbit = null; snapV = true; }
const camBusy = () => CAM.mode === 'fly' || CAM.mode === 'free';

function pathAt(path, s) { // point and direction a fraction s (0..1) along a polyline
  let L = 0; const seg = []; for (let i = 1; i < path.length; i++) { const l = Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]); seg.push(l); L += l; }
  let d = clamp(s, 0, 1) * L;
  for (let i = 0; i < seg.length; i++) { if (d <= seg[i] || i === seg.length - 1) { const f = seg[i] ? clamp(d / seg[i], 0, 1) : 0, a = path[i], b = path[i + 1]; return { x: a[0] + (b[0] - a[0]) * f, y: a[1] + (b[1] - a[1]) * f, dx: (b[0] - a[0]) / (seg[i] || 1), dy: (b[1] - a[1]) / (seg[i] || 1) }; } d -= seg[i]; }
  return { x: path[0][0], y: path[0][1], dx: 0, dy: 1 };
}

// returns a camera target for the active mode, or null to use the play camera
function camModeTarget() {
  if (!CAM.mode) return null;
  // real elapsed time, so cinematics last as long on a slow laptop as on a fast one
  const now = performance.now(), dt = Math.min(.25, CAM.last ? (now - CAM.last) / 1000 : 0); CAM.last = now;
  if (CAM.mode === 'fly') {
    const h = CAM.h; if (h !== S.hole) { camEnd(); return null; }
    CAM.t += dt; const u = CAM.t / CAM.dur; if (u >= 1) { camEnd(); return null; }
    if (u < .82) { // glide down the hole, high and looking ahead
      const s = easeIO(u / .82) * .9, p = pathAt(h.path, s), ahead = pathAt(h.path, Math.min(1, s + .22));
      const z = camGZ(p.x, p.y) + lerp(30, 16, s), lz = camGZ(ahead.x, ahead.y);
      return { x: p.x - p.dx * 6, y: p.y - p.dy * 6, z, yaw: Math.atan2(ahead.x - p.x + p.dx * 6, ahead.y - p.y + p.dy * 6), pitch: clamp(Math.atan2(z - lz, Math.hypot(ahead.x - p.x, ahead.y - p.y) + 6), .1, .9), k: 6 };
    }
    // settle behind the green looking at the pin
    const w = easeIO((u - .82) / .18), end = pathAt(h.path, .9), a = Math.atan2(h.px - end.x, h.py - end.y), r = lerp(26, 18, w);
    const x = h.px - Math.sin(a) * r, y = h.py - Math.cos(a) * r, z = camGZ(x, y) + lerp(16, 9, w), pz = camGZ(h.px, h.py);
    return { x, y, z, yaw: a, pitch: clamp(Math.atan2(z - pz, r), .05, .8), k: 4 };
  }
  if (CAM.mode === 'green') {
    const h = S.hole, bx = S.ball.x, by = S.ball.y, a = Math.atan2(h.px - bx, h.py - by), d = Math.hypot(h.px - bx, h.py - by);
    const back = Math.max(4, d * .45), x = bx - Math.sin(a) * back, y = by - Math.cos(a) * back, z = camGZ(bx, by) + Math.max(6, d * .55);
    const mx = (bx + h.px) / 2, my = (by + h.py) / 2, mz = camGZ(mx, my);
    return { x, y, z, yaw: a, pitch: clamp(Math.atan2(z - mz, Math.hypot(mx - x, my - y)), .2, 1.1), k: 4 };
  }
  if (CAM.mode === 'free') {
    const F = CAM.free, K = CAM.keys, sp = (K.shift ? 40 : 14) * dt, fx = Math.sin(F.yaw), fy = Math.cos(F.yaw);
    if (K.w) { F.x += fx * sp; F.y += fy * sp; } if (K.s) { F.x -= fx * sp; F.y -= fy * sp; }
    if (K.a) { F.x -= fy * sp; F.y += fx * sp; } if (K.d) { F.x += fy * sp; F.y -= fx * sp; }
    if (K.e) F.z += sp; if (K.q) F.z -= sp;
    F.z = Math.max(F.z, camGZ(F.x, F.y) + 1.2); // no clipping into the ground
    for (const tr of S.hole.trees) if (Math.hypot(tr.x - F.x, tr.y - F.y) < tr.r * .8 && F.z < camGZ(F.x, F.y) + tr.h + 1) F.z = camGZ(F.x, F.y) + tr.h + 1;
    return { x: F.x, y: F.y, z: F.z, yaw: F.yaw, pitch: F.pitch, k: 12 };
  }
  if (CAM.mode === 'orbit') {
    const O = CAM.orbit; O.t += dt; if (O.t > O.dur) { camEnd(); return null; }
    const a = O.a0 + O.t * .55, r = 4.2 - O.t * .5, x = O.x - Math.sin(a) * r, y = O.y - Math.cos(a) * r, gz = camGZ(O.x, O.y);
    return { x, y, z: gz + 1.6 + O.t * .4, yaw: a, pitch: clamp(Math.atan2(1.6 + O.t * .4, r), .1, .9), k: 5 };
  }
  return null;
}
function camGreenToggle() {
  if (S.view !== '3d') return;
  if (CAM.mode === 'green') { camEnd(); return; }
  if (S.state !== 'aim' || terrain(S.ball.x, S.ball.y) !== 'green' && terrain(S.ball.x, S.ball.y) !== 'fringe') { toast('Green view works when your ball is on or next to the green.', 2200); return; }
  CAM.mode = 'green'; snapV = true; toast('<span class="sm">Reading the green · B to go back</span>', 2000);
}
function camFreeToggle() {
  if (S.view !== '3d' || S.menu) return;
  if (CAM.mode === 'free') { camEnd(); return; }
  if (S.state !== 'aim') return;
  CAM.last = 0; CAM.mode = 'free'; CAM.free = { x: V.x, y: V.y, z: V.z, yaw: V.yaw, pitch: V.pitch }; CAM.keys = {};
  toast('<span class="sm">Free camera · drag to look · WASD move · Q/E down/up · Shift faster · wheel zoom · F to exit</span>', 4500);
}
function camOrbitCup(x, y) { if (S.view !== '3d' || S.coop) return; CAM.last = 0; CAM.mode = 'orbit'; CAM.orbit = { x, y, t: 0, dur: 2.4, a0: S.aim * RAD }; }
// input: returns true when the camera used the event
function camKey(e, down) {
  const k = (e.key || '').toLowerCase();
  if (CAM.mode === 'fly') { if (down) { e.preventDefault(); camEnd(); } return true; }
  if (CAM.mode === 'free') {
    if (down && (k === 'f' || k === 'escape')) { e.preventDefault(); camEnd(); return true; }
    const m = { w: 'w', arrowup: 'w', s: 's', arrowdown: 's', a: 'a', arrowleft: 'a', d: 'd', arrowright: 'd', q: 'q', e: 'e', shift: 'shift' }[k];
    if (m) { e.preventDefault(); CAM.keys[m] = down; return true; }
    return down && k !== 'm';
  }
  if (!down) return false;
  if (k === 'f' && S.state === 'aim') { camFreeToggle(); return true; }
  if (k === 'b') { camGreenToggle(); return true; }
  if (CAM.mode === 'green' && (k === 'escape')) { camEnd(); return true; }
  return false;
}
window.addEventListener('keyup', e => { if (CAM.mode === 'free') camKey(e, false); });
cv.addEventListener('wheel', e => { if (CAM.mode !== 'free') return; e.preventDefault(); const F = CAM.free, d = -Math.sign(e.deltaY) * 4; F.x += Math.sin(F.yaw) * Math.cos(F.pitch) * d; F.y += Math.cos(F.yaw) * Math.cos(F.pitch) * d; F.z -= Math.sin(F.pitch) * d; }, { passive: false });
$('btnGreen').onclick = () => { ac(); camGreenToggle(); };
$('btnFree').onclick = () => { ac(); camFreeToggle(); };
