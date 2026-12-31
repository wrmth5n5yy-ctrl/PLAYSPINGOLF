// ---------------- swing pad ----------------
const LANE = { x: 130, y0: 30, y1: 126 };
let padActive = false, padPts = [], padPeak = 0, padPeakT = 0, padT0 = 0, padPeakI = 0;
function padPos(e) { const r = pad.getBoundingClientRect(); return { x: (e.clientX - r.left) * 260 / r.width, y: (e.clientY - r.top) * 160 / r.height, t: performance.now() }; }
pad.addEventListener('pointerdown', e => { if (camBusy()) { if (CAM.mode === 'fly') camEnd(); return; }
  if (S.state !== 'aim') return; ac(); pad.setPointerCapture(e.pointerId);
  S.swingMode = 'drag'; S.state = 'power'; S.meter = { v: 0, pw: 0 }; padActive = true; padPts = [padPos(e)]; padPeak = 0; padT0 = 0; padPeakT = 0; $('shotdata').classList.remove('show');
});
pad.addEventListener('pointermove', e => {
  if (!padActive) return; const p = padPos(e); padPts.push(p);
  const v = clamp((p.y - LANE.y0) / (LANE.y1 - LANE.y0), -.2, 1.05);
  if (S.state === 'power') {
    S.meter.v = clamp(v, 0, 1); if (!padT0 && v > .03) padT0 = p.t;
    if (v > padPeak) { padPeak = v; padPeakT = p.t; padPeakI = padPts.length - 1; } else if (padPeak > .08 && v < padPeak - .05) { S.meter.pw = Math.min(1, padPeak); S.state = 'acc'; }
  } else if (S.state === 'acc') {
    const prev = padPts[padPts.length - 2]; S.meter.v = clamp(v, 0, 1);
    if (p.y <= LANE.y0 + 1 && prev) {
      const f = (prev.y - LANE.y0) / Math.max(.01, prev.y - p.y), x = prev.x + (p.x - prev.x) * clamp(f, 0, 1);
      const face = clamp((x - LANE.x) / 46, -1, 1), tb = Math.max(80, padPeakT - padT0), td = Math.max(30, p.t - padPeakT), ratio = td / tb;
      const tq = clamp(1 - Math.max(0, Math.abs(ratio - .33) - .12) / .5, .2, 1);
      const tempo = ratio < .21 ? 'Quick' : ratio > .45 ? 'Slow' : 'On tempo';
      const timingMiss = Math.sign(ratio - .33) * clamp((Math.abs(ratio - .33) - .12) / .4, 0, 1);
      // swing path: the direction of the flick through impact (up-and-right = in-to-out). strike point: how far the
      // downswing wandered off a straight line from the top of the swing to impact (a wobbly flick catches the toe or heel).
      const top = padPts[padPeakI] || padPts[0], ds = padPts.slice(padPeakI), n = ds.length;
      const tail = ds[Math.max(0, n - 1 - Math.max(2, Math.floor(n * .4)))] || top;
      const pdx = x - tail.x, pdy = Math.max(4, tail.y - LANE.y0);
      const path = clamp(Math.atan2(pdx, pdy) / RAD * .3, -8, 8);
      let dev = 0; for (const q of ds) { const f2 = clamp((top.y - q.y) / Math.max(1, top.y - LANE.y0), 0, 1); dev += q.x - (top.x + (x - top.x) * f2); }
      const offH = clamp(dev / Math.max(1, n) / 14, -1, 1);
      S.flash = null; padActive = false; doSwing(Math.min(1, padPeak), face, tq, tempo, timingMiss, { path, offH });
    }
  }
});
const padEnd = () => { if (!padActive) return; padActive = false; if (S.state === 'power' || S.state === 'acc') { toast(S.state === 'acc' ? 'Swing aborted — flick up through the line to hit' : 'Pull back, then flick up', 1800); S.state = 'aim'; S.meter = { v: 0, pw: 0 }; padPts = []; } };
pad.addEventListener('pointerup', padEnd); pad.addEventListener('pointercancel', padEnd);

// Last swing drawn on the pad: path arrow and clubface line through the impact point (angles exaggerated 3x so a few degrees
// is visible), a clubface with the strike point, and on the range a face-vs-path chart of recent swings.
function drawImpact(x, y0) {
  const im = S.lastImp, k = 3 * RAD, ex = 34, H = im.hand || 1; // im is the golfer's view; H turns it into left and right on screen
  pctx.save(); pctx.lineCap = 'round';
  // path: travel direction is up the pad; + path (in-to-out) leans to the right
  const pa = clamp(im.path || 0, -12, 12) * k * H; pctx.strokeStyle = '#9fd0ff'; pctx.lineWidth = 2.5;
  const px = Math.sin(pa) * ex, py = Math.cos(pa) * ex;
  pctx.beginPath(); pctx.moveTo(x - px, y0 + py); pctx.lineTo(x + px * .9, y0 - py * .9); pctx.stroke();
  pctx.fillStyle = '#9fd0ff'; pctx.beginPath(); const hx = x + px, hy = y0 - py; pctx.moveTo(hx, hy); pctx.lineTo(hx - Math.sin(pa + .45) * 8, hy + Math.cos(pa + .45) * 8); pctx.lineTo(hx - Math.sin(pa - .45) * 8, hy + Math.cos(pa - .45) * 8); pctx.fill();
  // face: square = horizontal; open (+) rotates so the face points right
  const fa = clamp(im.face || 0, -12, 12) * k * H; pctx.strokeStyle = Math.abs(im.face || 0) < 1 ? '#ffffff' : '#ffd54a'; pctx.lineWidth = 4;
  pctx.beginPath(); pctx.moveTo(x - Math.cos(fa) * 22, y0 - Math.sin(fa) * 22); pctx.lineTo(x + Math.cos(fa) * 22, y0 + Math.sin(fa) * 22); pctx.stroke();
  pctx.font = '10px Fredoka,sans-serif'; pctx.textAlign = 'left'; pctx.fillStyle = '#9fd0ff';
  const dg = (v, p, n) => Math.abs(v) < .05 ? '0°' : Math.abs(v).toFixed(1) + '° ' + (v > 0 ? p : n);
  pctx.fillText('Path ' + (im.putt ? '—' : dg(im.path, 'in-out', 'out-in')), 12, 60); pctx.fillStyle = Math.abs(im.face || 0) < 1 ? '#7ee081' : '#ffd54a'; pctx.fillText('Face ' + dg(im.face, 'open', 'closed'), 12, 73);
  // clubface with strike point (toe to the right for a right-hander looking down the line)
  const cx = 44, cy = 112, fw = 30, fh = 13;
  pctx.fillStyle = 'rgba(255,255,255,.12)'; pctx.strokeStyle = 'rgba(255,255,255,.45)'; pctx.lineWidth = 1;
  pctx.beginPath(); pctx.roundRect(cx - fw, cy - fh, fw * 2, fh * 2, im.putt ? 3 : 9); pctx.fill(); pctx.stroke();
  pctx.strokeStyle = 'rgba(255,255,255,.18)'; for (let i = -2; i <= 2; i++) { pctx.beginPath(); pctx.moveTo(cx - fw + 6, cy + i * 4.5); pctx.lineTo(cx + fw - 6, cy + i * 4.5); pctx.stroke(); }
  const dot = (o, a) => { pctx.globalAlpha = a; pctx.fillStyle = Math.hypot(o.offH, o.offV || 0) < .3 ? '#7ee081' : '#ff8a6a'; pctx.beginPath(); pctx.arc(cx + clamp(o.offH, -1.2, 1.2) * H * fw * .8, cy - clamp(o.offV || 0, -1.2, 1.2) * fh * .8, 3.5, 0, 7); pctx.fill(); };
  if (S.mode === 'range' && S.impHist) S.impHist.slice(0, -1).forEach((o, i, a) => dot(o, .25 + .4 * i / Math.max(1, a.length)));
  dot(im, 1); pctx.globalAlpha = 1;
  pctx.fillStyle = 'rgba(255,255,255,.55)'; pctx.textAlign = 'center'; pctx.fillText('heel', cx - (fw - 9) * H, cy + fh + 10); pctx.fillText('toe', cx + (fw - 8) * H, cy + fh + 10);
  // range: face (up = open) vs path (right = in-to-out); the diagonal is face = path, a straight ball flight
  if (S.mode === 'range' && S.impHist && S.impHist.length && !im.putt) {
    const gx = 222, gy = 76, gr = 26, sc = gr / 8;
    pctx.fillStyle = 'rgba(0,0,0,.25)'; pctx.fillRect(gx - gr, gy - gr, gr * 2, gr * 2);
    pctx.strokeStyle = 'rgba(255,255,255,.25)'; pctx.beginPath(); pctx.moveTo(gx - gr, gy); pctx.lineTo(gx + gr, gy); pctx.moveTo(gx, gy - gr); pctx.lineTo(gx, gy + gr); pctx.stroke();
    pctx.strokeStyle = 'rgba(126,224,129,.6)'; pctx.beginPath(); pctx.moveTo(gx - gr, gy + gr); pctx.lineTo(gx + gr, gy - gr); pctx.stroke();
    S.impHist.forEach((o, i, a) => { pctx.globalAlpha = i === a.length - 1 ? 1 : .35; pctx.fillStyle = i === a.length - 1 ? '#ffd54a' : '#fff'; pctx.beginPath(); pctx.arc(gx + clamp(o.path || 0, -8, 8) * sc, gy - clamp(o.face || 0, -8, 8) * sc, 3, 0, 7); pctx.fill(); });
    pctx.globalAlpha = 1; pctx.fillStyle = 'rgba(255,255,255,.6)'; pctx.font = '9px Fredoka,sans-serif';
    pctx.fillText('fade', gx - gr + 10, gy - gr + 9); pctx.fillText('draw', gx + gr - 11, gy + gr - 3); pctx.fillText('face ↑ · path →', gx, gy + gr + 10);
  }
  pctx.restore();
}
function drawPad() {
  const w = 260, h = 160; pctx.setTransform(DPR, 0, 0, DPR, 0, 0); pctx.clearRect(0, 0, w, h);
  pctx.fillStyle = 'rgba(0,0,0,.28)'; pctx.beginPath(); pctx.roundRect(0, 0, w, h, 16); pctx.fill();
  const y = v => LANE.y0 + v * (LANE.y1 - LANE.y0), x = LANE.x;
  pctx.lineCap = 'round'; pctx.strokeStyle = 'rgba(255,255,255,.16)'; pctx.lineWidth = 16; pctx.beginPath(); pctx.moveTo(x, y(0)); pctx.lineTo(x, y(1)); pctx.stroke();
  const m = S.meter, cur = (S.state === 'power' || S.state === 'acc') ? clamp(m.v, 0, 1) : 0, pk = S.state === 'acc' ? m.pw : cur;
  if (pk > 0) { const g = pctx.createLinearGradient(0, y(0), 0, y(1)); g.addColorStop(0, '#7ee081'); g.addColorStop(.7, '#ffd54a'); g.addColorStop(1, '#ff6a4a'); pctx.strokeStyle = g; pctx.lineWidth = 16; pctx.beginPath(); pctx.moveTo(x, y(0)); pctx.lineTo(x, y(pk)); pctx.stroke(); }
  pctx.font = '10px Fredoka,sans-serif'; pctx.fillStyle = 'rgba(255,255,255,.55)'; pctx.textAlign = 'left'; pctx.strokeStyle = 'rgba(255,255,255,.4)'; pctx.lineWidth = 1;
  for (const t of [.25, .5, .75, 1]) { pctx.beginPath(); pctx.moveTo(x + 12, y(t)); pctx.lineTo(x + 22, y(t)); pctx.stroke(); pctx.fillText(Math.round(t * 100) + '%', x + 26, y(t) + 3); }
  // address line + perfect zone
  pctx.fillStyle = 'rgba(126,224,129,.9)'; pctx.fillRect(x - 40, y(0) - 1.5, 80, 3);
  pctx.fillStyle = '#fff'; pctx.textAlign = 'left'; pctx.fillText('IMPACT', x + 46, y(0) + 3);
  // caddie marker
  if (S.sug && S.state !== 'flight') { const cy = y(S.sug.pw); pctx.fillStyle = '#ffd54a'; pctx.beginPath(); pctx.moveTo(x - 14, cy); pctx.lineTo(x - 24, cy - 5); pctx.lineTo(x - 24, cy + 5); pctx.fill(); pctx.textAlign = 'right'; pctx.fillText(Math.round(S.sug.pw * 100) + '%', x - 28, cy + 3); }
  // drag trace
  if (padActive && padPts.length > 1) { pctx.strokeStyle = 'rgba(255,255,255,.85)'; pctx.lineWidth = 2.5; pctx.beginPath(); padPts.forEach((p, i) => i ? pctx.lineTo(p.x, clamp(p.y, 4, 156)) : pctx.moveTo(p.x, clamp(p.y, 4, 156))); pctx.stroke(); }
  // cursor
  let cx = x, cyy = y(cur);
  if (padActive && padPts.length) { const p = padPts[padPts.length - 1]; cx = clamp(p.x, 8, 252); cyy = clamp(p.y, 8, 150); }
  if (S.state === 'power' || S.state === 'acc') { pctx.fillStyle = '#ffd54a'; pctx.shadowColor = '#ffd54a'; pctx.shadowBlur = 12; pctx.beginPath(); pctx.arc(cx, cyy, 8, 0, 7); pctx.fill(); pctx.shadowBlur = 0; }
  else { pctx.fillStyle = 'rgba(255,255,255,.9)'; pctx.beginPath(); pctx.arc(x, y(0), 7, 0, 7); pctx.fill(); }
  if (S.lastImp && S.state !== 'power' && S.state !== 'acc') drawImpact(x, y(0));
  pctx.textAlign = 'center'; pctx.fillStyle = 'rgba(255,255,255,.7)'; pctx.font = '11px Fredoka,sans-serif';
  const hint = S.state === 'aim' ? 'Drag ↓ to pull back, flick ↑ to hit' : S.state === 'power' ? 'Pull back…' : S.state === 'acc' ? (S.swingMode === 'drag' ? 'Now flick up through the line!' : 'Press when it hits the line') : '';
  pctx.fillText(hint, w / 2, h - 5);
  pctx.textAlign = 'left'; pctx.font = '600 22px Fredoka,sans-serif'; pctx.fillStyle = '#ffd54a'; pctx.fillText(Math.round((S.state === 'acc' ? m.pw : S.state === 'power' ? m.v : S.sug ? S.sug.pw : 0) * 100) + '%', 12, 28);
  pctx.font = '10px Fredoka,sans-serif'; pctx.fillStyle = 'rgba(255,255,255,.6)'; pctx.fillText(S.state === 'aim' ? 'CADDIE' : 'POWER', 12, 42);
  if (S.flash && S.flash.t > 0) { pctx.globalAlpha = Math.min(1, S.flash.t); pctx.fillStyle = S.flash.col; pctx.font = '700 26px Fredoka,sans-serif'; pctx.textAlign = 'center'; pctx.fillText(S.flash.text, w / 2, 80); pctx.globalAlpha = 1; }
}

