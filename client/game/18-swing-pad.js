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
  pctx.textAlign = 'center'; pctx.fillStyle = 'rgba(255,255,255,.7)'; pctx.font = '11px Fredoka,sans-serif';
  const hint = S.state === 'aim' ? 'Drag ↓ to pull back, flick ↑ to hit' : S.state === 'power' ? 'Pull back…' : S.state === 'acc' ? (S.swingMode === 'drag' ? 'Now flick up through the line!' : 'Press when it hits the line') : '';
  pctx.fillText(hint, w / 2, h - 5);
  pctx.textAlign = 'left'; pctx.font = '600 22px Fredoka,sans-serif'; pctx.fillStyle = '#ffd54a'; pctx.fillText(Math.round((S.state === 'acc' ? m.pw : S.state === 'power' ? m.v : S.sug ? S.sug.pw : 0) * 100) + '%', 12, 28);
  pctx.font = '10px Fredoka,sans-serif'; pctx.fillStyle = 'rgba(255,255,255,.6)'; pctx.fillText(S.state === 'aim' ? 'CADDIE' : 'POWER', 12, 42);
  if (S.flash && S.flash.t > 0) { pctx.globalAlpha = Math.min(1, S.flash.t); pctx.fillStyle = S.flash.col; pctx.font = '700 26px Fredoka,sans-serif'; pctx.textAlign = 'center'; pctx.fillText(S.flash.text, w / 2, 80); pctx.globalAlpha = 1; }
}

