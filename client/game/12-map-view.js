// ---------------- map view (top-down overview) ----------------
const cam = { x: 0, y: 0, s: 2 }; let snapCam = true;
const w2s = (x, y) => [W / 2 + (x - cam.x) * cam.s, topH + (H - topH - botH) / 2 - (y - cam.y) * cam.s];
function updateCamMap(dt) {
  const pts = [[S.ball.x, S.ball.y]], h = S.hole, b = S.flying, cc = curClub();
  if (S.state === 'flight' && b) pts[0] = [b.x, b.y];
  if (S.preview && !S.preview.putt && S.assist < 2) { const p = S.preview.pts[S.preview.pts.length - 1]; pts.push([p[0], p[1]]); }
  pts.push([h.px, h.py]);
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  for (const p of pts) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
  const pad_ = cc.putter ? 8 : 26, vw = W * .92, vh = H - topH - botH;
  const s = clamp(Math.min(vw / (x1 - x0 + pad_ * 2), vh / (y1 - y0 + pad_ * 2)), 1.0, cc.putter ? 22 : 9);
  const k = snapCam ? 1 : 1 - Math.exp(-3.2 * dt);
  cam.x = lerp(cam.x, (x0 + x1) / 2, k); cam.y = lerp(cam.y, (y0 + y1) / 2, k); cam.s = lerp(cam.s, s, k); snapCam = false;
}
function renderMap(dt) {
  const h = S.hole, T = h.tex; ctx.fillStyle = TH.rough; ctx.fillRect(0, 0, W, H);
  const [tx, ty] = w2s(T.x0, T.y1); ctx.imageSmoothingEnabled = true; ctx.drawImage(T.c, tx, ty, T.w / PXY * cam.s, T.h / PXY * cam.s);
  const [px, py] = w2s(h.px, h.py);
  ctx.fillStyle = '#1b1b1b'; ctx.beginPath(); ctx.arc(px, py, Math.max(2.5, .55 * cam.s), 0, 7); ctx.fill();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px, py - 34); ctx.stroke();
  ctx.fillStyle = '#ff4d4d'; ctx.beginPath(); ctx.moveTo(px, py - 34); ctx.lineTo(px + 10, py - 29); ctx.lineTo(px, py - 22); ctx.fill();
  for (const tr of h.trees) { const [x, y] = w2s(tr.x, tr.y), r = tr.r * cam.s; if (x < -r * 3 || x > W + r * 3 || y < -r * 3 || y > H + r * 3) continue;
    const g = ctx.createRadialGradient(x - r * .3, y - r * .35, r * .1, x, y, r * 1.05); g.addColorStop(0, TH.tree.map); g.addColorStop(1, 'rgba(10,50,25,1)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); }
  const pv = S.preview, [bx, by] = w2s(S.ball.x, S.ball.y);
  if (pv && (!pv.putt || S.assist === 0) && (S.state === 'aim' || S.state === 'power' || S.state === 'acc')) {
    const len = Math.max(pv.carry, 20) + 12, [sx, sy] = w2s(S.ball.x + Math.sin(S.aim * RAD) * len, S.ball.y + Math.cos(S.aim * RAD) * len);
    ctx.strokeStyle = 'rgba(255,255,255,.4)'; ctx.lineWidth = 1.5; ctx.setLineDash([6, 8]); ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(sx, sy); ctx.stroke(); ctx.setLineDash([]);
    if (S.assist < 2) { ctx.beginPath(); pv.pts.forEach((p, i) => { const [x, y] = w2s(p[0], p[1]); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }); ctx.strokeStyle = 'rgba(255,230,120,.95)'; ctx.lineWidth = 3; ctx.setLineDash([2, 8]); ctx.lineCap = 'round'; ctx.stroke(); ctx.setLineDash([]);
      if (!pv.putt) { const e = pv.pts[pv.pts.length - 1], [lx, ly] = w2s(e[0], e[1]); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(lx, ly, Math.max(7, 2.2 * cam.s), 0, 7); ctx.stroke(); } }
  }
  const b = S.flying;
  if (S.state === 'flight' && b) { ctx.beginPath(); b.trail.forEach((p, i) => { const [x, y] = w2s(p[0], p[1]); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }); ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.lineWidth = 2.5; ctx.stroke(); }
  const bb = ballPos(), [qx, qy] = w2s(bb.x, bb.y), r = Math.max(3.2, .55 * cam.s) * (1 + bb.z / 70);
  if (bb.z > .3) { ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.beginPath(); ctx.ellipse(qx, qy, r * .9, r * .55, 0, 0, 7); ctx.fill(); }
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(qx, qy - bb.z * cam.s * .55, r, 0, 7); ctx.fill(); ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 1; ctx.stroke();
  for (const p of S.particles) { const x = w2s(p.x, p.y), z = p.z * cam.s * .55; ctx.globalAlpha = Math.max(0, 1 - p.t / p.life); ctx.fillStyle = p.col; ctx.beginPath(); ctx.arc(x[0], x[1] - z, Math.max(1.5, p.r * cam.s * .35), 0, 7); ctx.fill(); ctx.globalAlpha = 1; }
}

// ---------------- minimap ----------------
function drawMini() {
  const h = S.hole, T = h.tex, w = 120, hh = 170; mctx.setTransform(DPR, 0, 0, DPR, 0, 0); mctx.clearRect(0, 0, w, hh);
  let x0 = 1e9, x1 = -1e9; for (const p of h.path) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); }
  x0 -= 32; x1 += 32; const y0 = -18, y1 = h.len + 30, s = Math.min(w / (x1 - x0), hh / (y1 - y0)), ox = (w - (x1 - x0) * s) / 2, oy = (hh - (y1 - y0) * s) / 2;
  const mx = x => ox + (x - x0) * s, my = y => oy + (y1 - y) * s;
  mctx.save(); mctx.beginPath(); mctx.roundRect(0, 0, w, hh, 12); mctx.clip(); mctx.fillStyle = TH.rough; mctx.fillRect(0, 0, w, hh);
  mctx.imageSmoothingEnabled = true; mctx.drawImage(T.c, mx(T.x0), my(T.y1), T.w / PXY * s, T.h / PXY * s);
  mctx.fillStyle = '#fff'; mctx.strokeStyle = 'rgba(255,255,255,.7)'; mctx.lineWidth = 1;
  const bxy = ballPos(), ax = Math.sin(S.aim * RAD), ay = Math.cos(S.aim * RAD);
  mctx.setLineDash([3, 3]); mctx.beginPath(); mctx.moveTo(mx(bxy.x), my(bxy.y)); mctx.lineTo(mx(bxy.x + ax * 400), my(bxy.y + ay * 400)); mctx.stroke(); mctx.setLineDash([]);
  if (S.preview && !S.preview.putt && S.assist < 2) { const e = S.preview.pts[S.preview.pts.length - 1]; mctx.strokeStyle = '#ffd54a'; mctx.lineWidth = 1.5; mctx.beginPath(); mctx.arc(mx(e[0]), my(e[1]), 3.5, 0, 7); mctx.stroke(); }
  mctx.fillStyle = '#ff4d4d'; mctx.beginPath(); mctx.arc(mx(h.px), my(h.py), 3, 0, 7); mctx.fill();
  mctx.fillStyle = '#fff'; mctx.beginPath(); mctx.arc(mx(bxy.x), my(bxy.y), 3.2, 0, 7); mctx.fill(); mctx.strokeStyle = '#000'; mctx.lineWidth = .8; mctx.stroke();
  mctx.restore();
}

