// ---------------- 3D camera ----------------
const cv = $('cv'), ctx = cv.getContext('2d');
const inset = $('inset'), ictx = inset.getContext('2d');
const wc = $('windc'), wctx = wc.getContext('2d');
const sb = $('spinball'), sbctx = sb.getContext('2d');
const pad = $('pad'), pctx = pad.getContext('2d');
const mini = $('mini'), mctx = mini.getContext('2d');
let gsAuto = 1.5, W = 0, H = 0, DPR = 1, topH = 90, botH = 190, GS = 2, bw = 0, bh = 0, gbuf = null, gimg = null, g32 = null;
const gcv = document.createElement('canvas'), gctx = gcv.getContext('2d');
const V = { x: 0, y: -10, z: 3, yaw: 0, pitch: .07 }; let snapV = true;
const FOV = 27 * RAD;
const Fx = () => (H - topH - botH) / 2 / Math.tan(FOV);
const CYv = () => topH + (H - topH - botH) / 2;
function resize() {
  DPR = Math.min(1.5, window.devicePixelRatio || 1);
  W = window.innerWidth; H = window.innerHeight;
  cv.width = W * DPR; cv.height = H * DPR;
  inset.width = 250 * DPR; inset.height = 100 * DPR; wc.width = 56 * DPR; wc.height = 56 * DPR; sb.width = 64 * DPR; sb.height = 64 * DPR;
  pad.width = 260 * DPR; pad.height = 160 * DPR; mini.width = 120 * DPR; mini.height = 170 * DPR;
  topH = $('topbar').getBoundingClientRect().height + 14; botH = $('panel').getBoundingClientRect().height + 14;
  if (W >= 1181 && H >= 600) botH = Math.round(H * .13); // controls are in the corners there, so the middle of the screen is free
  if (H - topH - botH < H * .3) botH = Math.max(40, H * .7 - topH);
  GS = S.quality === 1 ? 1.5 : S.quality === 2 ? 3 : gsAuto; bw = Math.ceil(W / GS); bh = Math.ceil(H / GS);
  gcv.width = bw; gcv.height = bh; gimg = gctx.createImageData(bw, bh); g32 = new Uint32Array(gimg.data.buffer);
}
window.addEventListener('resize', resize);
function P3(x, y, z) {
  if (window.__g3on) z += G3D.heightAt(x, y);
  const dx = x - V.x, dy = y - V.y, dz = z - V.z, sy = Math.sin(V.yaw), cy = Math.cos(V.yaw), sp = Math.sin(V.pitch), cp = Math.cos(V.pitch);
  const zf = dx * sy + dy * cy, xr = dx * cy - dy * sy, depth = zf * cp - dz * sp, up = dz * cp + zf * sp, F = Fx();
  return [W / 2 + xr / depth * F, CYv() - up / depth * F, depth];
}
function line3(arr, color, width, dash, alpha) {
  ctx.beginPath(); let pen = false;
  for (const p of arr) { const q = P3(p[0], p[1], p[2] || 0); if (q[2] < .7) { pen = false; continue; } pen ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); pen = true; }
  ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.setLineDash(dash || []); if (alpha !== undefined) ctx.globalAlpha = alpha; ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1;
}
function ring3(x, y, r, color, width, fill) {
  const pts = []; for (let i = 0; i <= 28; i++) { const a = i / 28 * Math.PI * 2; pts.push([x + Math.cos(a) * r, y + Math.sin(a) * r, 0]); }
  if (fill) { ctx.beginPath(); let ok = true; pts.forEach((p, i) => { const q = P3(p[0], p[1], 0); if (q[2] < .7) ok = false; i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); }); if (ok) { ctx.fillStyle = fill; ctx.fill(); } }
  line3(pts, color, width);
}
// terrain height for camera placement (only the 3D engine draws terrain; the classic renderer stays flat)
const camGZ = (x, y) => (window.__g3on ? groundZ(x, y) : 0);
function camTarget() {
  const b = S.flying, c = curClub(), h = S.hole;
  if (S.state === 'flight' && b) {
    const sx = b.start.x, sy = b.start.y, dir = { x: Math.sin(S.aim * RAD), y: Math.cos(S.aim * RAD) };
    const bp = ballPos(), traveled = (bp.x - sx) * dir.x + (bp.y - sy) * dir.y;
    const rolling = b.roll || b.z < 1.5 && b.t > 1;
    let tx, ty, tz, kk = 3.4;
    if (c.putter) { tx = sx - dir.x * 3.2; ty = sy - dir.y * 3.2; tz = 1.2; }
    else {
      // broadcast-style flight cam: hold behind the tee and rise with the ball, then glide in behind it, swing to a 3/4 angle for the landing and roll-out
      const up = clamp(b.z, 0, 70), w = clamp((traveled - 15) / 55, 0, 1), sw = w * w * (3 - 2 * w), side = rolling ? 1 : clamp(1 - b.z / 18, 0, 1) * w;
      const tx0 = sx - dir.x * (10.5 + up * .35), ty0 = sy - dir.y * (10.5 + up * .35), tz0 = 3.3 + up * .3;
      const bk = rolling ? 17 : 13 + up * .5, tx1 = bp.x - dir.x * bk - dir.y * 3 * side, ty1 = bp.y - dir.y * bk + dir.x * 3 * side, tz1 = rolling ? 6 : 5 + up * .45;
      tx = tx0 + (tx1 - tx0) * sw; ty = ty0 + (ty1 - ty0) * sw; tz = tz0 + (tz1 - tz0) * sw; kk = rolling ? 2.2 : 3;
    }
    if (c.putter) { tx = bp.x - dir.x * 3.2; ty = bp.y - dir.y * 3.2; }
    if (!c.putter) for (const tr of h.trees) { if (Math.abs(tr.x - tx) > tr.r + 4 || Math.abs(tr.y - ty) > tr.r + 4) continue; if (Math.hypot(tr.x - tx, tr.y - ty) < tr.r + 3.5) tz = Math.max(tz, tr.h + 2.5); } // lift the camera over any tree it would fly through
    tz += Math.max(camGZ(tx, ty), camGZ(bp.x, bp.y) * .6 + camGZ(tx, ty) * .4);
    const lx = bp.x, ly = bp.y, lz = Math.max(.3, bp.z) + camGZ(bp.x, bp.y);
    const hd = Math.hypot(lx - tx, ly - ty) + .01;
    return { x: tx, y: ty, z: tz, yaw: Math.atan2(lx - tx, ly - ty), pitch: clamp(-Math.atan2(lz - tz, hd), -.75, .45), k: kk };
  }
  const putt = c.putter, d = Math.hypot(h.px - S.ball.x, h.py - S.ball.y);
  const back = putt ? 3.4 : d < 70 ? 7 : 11, hgt = putt ? 1.15 : d < 70 ? 2.4 : 3.4, pitch = putt ? .2 : d < 70 ? .1 : .075;
  const yaw = S.aim * RAD, cx = S.ball.x - Math.sin(yaw) * back, cy = S.ball.y - Math.cos(yaw) * back;
  // stand at the ball's level (never inside a rise behind it) and tilt with the ground towards the target
  const gb = camGZ(S.ball.x, S.ball.y), look = putt ? Math.min(d, 12) : Math.min(d, 90), ga = camGZ(S.ball.x + Math.sin(yaw) * look, S.ball.y + Math.cos(yaw) * look);
  const tilt = look > 1 ? Math.atan2(ga - gb, look) * (putt ? .8 : .55) : 0;
  return { x: cx, y: cy, z: Math.max(gb + hgt, camGZ(cx, cy) + .9), yaw, pitch: pitch - tilt, k: S.state === 'aim' ? 2.6 : 5 };
}
function updateCam3(dt) {
  const t = camModeTarget() || camTarget(), k = snapV ? 1 : 1 - Math.exp(-t.k * dt);
  if (CAM.mode !== 'free' && S.hole) { // rise over any tree the camera would sit inside, and tilt down to keep the same target in view
    let lift = 0; const gz = camGZ(t.x, t.y);
    for (const tr of S.hole.trees) { if (Math.abs(tr.x - t.x) > tr.r + 3 || Math.abs(tr.y - t.y) > tr.r + 3) continue; if (Math.hypot(tr.x - t.x, tr.y - t.y) < tr.r + 2.2) lift = Math.max(lift, gz + tr.h + 2 - t.z); }
    if (lift > 0) { t.z += lift; t.pitch = clamp(t.pitch + Math.atan2(lift, 9), -.75, 1.2); }
  }
  V.x = lerp(V.x, t.x, k); V.y = lerp(V.y, t.y, k); V.z = lerp(V.z, t.z, k);
  V.yaw += angWrap(t.yaw - V.yaw) * k; V.pitch = lerp(V.pitch, t.pitch, k); snapV = false;
  V.z = Math.max(V.z, camGZ(V.x, V.y) + .6); // never below the ground
}

