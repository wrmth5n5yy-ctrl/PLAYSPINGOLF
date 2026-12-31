// ---------------- HUD ----------------
function drawInset() {
  const w = 250, h = 100; ictx.setTransform(DPR, 0, 0, DPR, 0, 0); ictx.clearRect(0, 0, w, h);
  const pv = S.preview, b = S.flying; let side = null, flying = false, st, dx, dy;
  if (S.state === 'flight' && b) { side = b.side.concat([[(b.x - b.start.x) * b.hx + (b.y - b.start.y) * b.hy, Math.max(0, b.z)]]); flying = true; st = b.start; dx = b.hx; dy = b.hy; }
  else if (pv && !pv.putt && S.assist < 2) { side = pv.side; st = S.ball; dx = Math.sin(S.aim * RAD); dy = Math.cos(S.aim * RAD); }
  ictx.fillStyle = 'rgba(255,255,255,.7)'; ictx.font = '10px Fredoka,sans-serif'; ictx.fillText('SIDE VIEW', 8, 12);
  if (!side || side.length < 2) { ictx.fillStyle = 'rgba(120,200,120,.55)'; ictx.fillRect(0, h - 14, w, 14); return; }
  const ref = S.flightRef || pv, maxX = Math.max(60, (ref ? ref.carry : 100) * 1.15);
  // ground profile along the shot line, relative to the ball's starting point (heights in yards)
  const g0 = groundZ(st.x, st.y), gAt = a => groundZ(st.x + dx * a, st.y + dy * a) - g0, prof = [];
  for (let k = 0; k <= 40; k++) { const a = k / 40 * maxX; prof.push([a, gAt(a)]); }
  const lo = Math.min(0, ...prof.map(q => q[1])), hiT = Math.max(0, ...prof.map(q => q[1]));
  const pts = side.map(q => [q[0], q[1] + gAt(q[0])]);
  const maxZ = Math.max(18, (ref ? ref.apex : 20) * 1.25, ...pts.map(q => q[1])) - lo + 1;
  const px = p => 8 + p[0] / maxX * (w - 16), py = p => h - 8 - (p[1] - lo) / maxZ * (h - 28);
  ictx.beginPath(); ictx.moveTo(px([0]), h); prof.forEach(q => ictx.lineTo(px(q), py(q))); ictx.lineTo(px([maxX]), h); ictx.closePath();
  ictx.fillStyle = 'rgba(120,200,120,.55)'; ictx.fill();
  if (hiT - lo > 1.5) { const e = gAt(ref ? ref.carry : maxX / 1.15); ictx.fillStyle = 'rgba(255,255,255,.75)'; ictx.textAlign = 'right'; ictx.fillText((e >= 0 ? '▲ ' : '▼ ') + Math.abs(e * 3).toFixed(0) + ' ft', w - 8, 12); ictx.textAlign = 'left'; }
  ictx.beginPath(); pts.forEach((p, i) => i ? ictx.lineTo(px(p), py(p)) : ictx.moveTo(px(p), py(p)));
  ictx.strokeStyle = flying ? '#fff' : 'rgba(255,230,120,.9)'; ictx.lineWidth = 2; ictx.setLineDash(flying ? [] : [2, 5]); ictx.stroke(); ictx.setLineDash([]);
  const last = pts[pts.length - 1]; ictx.fillStyle = '#fff'; ictx.beginPath(); ictx.arc(clamp(px(last), 4, w - 4), py(last), 4, 0, 7); ictx.fill();
}
function drawWind() {
  wctx.setTransform(DPR, 0, 0, DPR, 0, 0); wctx.clearRect(0, 0, 56, 56);
  wctx.strokeStyle = 'rgba(255,255,255,.3)'; wctx.lineWidth = 2; wctx.beginPath(); wctx.arc(28, 28, 25, 0, 7); wctx.stroke();
  // arrow drawn relative to the aim direction (up = toward target), like a broadcast wind gauge
  const a = Math.atan2(S.wind.x, S.wind.y) - S.aim * RAD, L = 8 + Math.min(S.mph, 20) * .9;
  wctx.save(); wctx.translate(28, 28); wctx.rotate(a); wctx.fillStyle = '#ffd54a'; wctx.beginPath(); wctx.moveTo(0, -L); wctx.lineTo(7, -L + 11); wctx.lineTo(2.5, -L + 9); wctx.lineTo(2.5, L * .6); wctx.lineTo(-2.5, L * .6); wctx.lineTo(-2.5, -L + 9); wctx.lineTo(-7, -L + 11); wctx.closePath(); wctx.fill(); wctx.restore();
  wctx.fillStyle = '#fff'; wctx.beginPath(); wctx.moveTo(28, 2); wctx.lineTo(31.5, 7); wctx.lineTo(24.5, 7); wctx.fill();
  $('windSpd').textContent = Math.round(S.mph);
  const f = { x: Math.sin(S.aim * RAD), y: Math.cos(S.aim * RAD) }, wm = { x: S.wind.x / MPH, y: S.wind.y / MPH };
  const head = -(wm.x * f.x + wm.y * f.y), cross = wm.x * f.y - wm.y * f.x;
  const ht = Math.abs(head) < .5 ? '' : head > 0 ? `${head.toFixed(0)} into` : `${(-head).toFixed(0)} helping`, ct = Math.abs(cross) < .5 ? '' : cross > 0 ? `${cross.toFixed(0)} → R` : `${(-cross).toFixed(0)} ← L`;
  $('windTxt').textContent = [ht, ct].filter(Boolean).join(' · ') || 'calm';
}
let spinAng = 0;
function drawSpinBall(dt) {
  const c = curClub(); sbctx.setTransform(DPR, 0, 0, DPR, 0, 0); sbctx.clearRect(0, 0, 64, 64);
  const base = c.putter ? 0 : c.spin, bs = S.back >= 0 ? base * (1 + .7 * S.back) : base * (1 + .85 * S.back);
  spinAng -= bs / 60 * dt * 0.9; const R = 22;
  sbctx.fillStyle = '#fff'; sbctx.beginPath(); sbctx.arc(32, 32, R, 0, 7); sbctx.fill(); sbctx.fillStyle = 'rgba(40,70,120,.55)';
  for (let i = 0; i < 6; i++) { const a = spinAng + i * Math.PI / 3, rr = i % 2 ? 13 : 8; sbctx.beginPath(); sbctx.arc(32 + Math.cos(a) * rr, 32 + Math.sin(a) * rr, 2.6, 0, 7); sbctx.fill(); }
  sbctx.strokeStyle = '#ff7a3c'; sbctx.lineWidth = 2.5; sbctx.beginPath(); sbctx.moveTo(32, 32); sbctx.lineTo(32 + S.side * 26, 32); sbctx.stroke();
  if (Math.abs(S.side) > .05) { const x = 32 + S.side * 26; sbctx.beginPath(); sbctx.moveTo(x, 32); sbctx.lineTo(x - Math.sign(S.side) * 6, 28); sbctx.lineTo(x - Math.sign(S.side) * 6, 36); sbctx.fillStyle = '#ff7a3c'; sbctx.fill(); }
}
function updateHUD() {
  const h = S.hole, b = S.flying, bp = ballPos(), d = Math.hypot(h.px - bp.x, h.py - bp.y), tp = S.scores.reduce((a, s, i) => a + (s - S.round.holes[i].par), 0);
  const md = S.mode, multi = isRnd(md);
  $('hLine').innerHTML = md === 'tour' ? `Par <b>${h.par}</b> · Strokes <b>${S.strokes}</b> · <b>${tp > 0 ? '+' + tp : tp === 0 ? 'E' : tp}</b> · <b>${tourPos()}</b>` : md === 'stroke' ? `Par <b>${h.par}</b> · Strokes <b>${S.strokes}</b> · Round <b>${tp > 0 ? '+' + tp : tp === 0 ? 'E' : tp}</b>${S.coop ? ' · <b>' + coopPos() + '</b>' : ''}` : md === 'match' ? `Par <b>${h.par}</b> · Strokes <b>${S.strokes}</b> · <b>${S.match.up === 0 ? 'All square' : Math.abs(S.match.up) + (S.match.up > 0 ? ' UP' : ' DOWN')}</b>` : md === 'ctp' ? `Closest to Pin · <b>${S.points.reduce((a, p) => a + p, 0)}</b> pts` : md === 'drive' ? `Long Drive · best <b>${Math.max(0, ...S.points)}</b> yd` : `Driving Range · <b>${S.shots}</b> shots`;
  $('hTitle').innerHTML = md === 'range' ? 'Range' : md === 'ctp' ? `Shot <b>${S.hi + 1}</b>/5` : md === 'drive' ? `Drive <b>${S.hi + 1}</b>/5` : `Hole <b>${S.hi + 1}</b><span>/${S.round.holes.length}</span> <span>· <b>${Math.round(h.len)}</b> yd</span>${h.nm ? ` <span>· ${h.nm}</span>` : ''}`;
  $('dPin').textContent = Math.round(d);
  const lk = S.state === 'flight' && b ? '' : terrain(S.ball.x, S.ball.y), c = curClub();
  const sl = (() => { const s = slopeAt(h, S.ball.x, S.ball.y); return Math.hypot(s.x, s.y) / 7.66 * 100; })();
  const ls = lk && !curClub().putter ? lieSlope(S.ball, S.aim, lk) : null;
  const lsTxt = ls ? [Math.abs(ls.along) >= 1.5 ? (ls.along > 0 ? 'uphill ' : 'downhill ') + Math.round(Math.abs(ls.along)) + '°' : '', Math.abs(ls.tilt) >= 1.5 ? 'ball ' + (ls.tilt > 0 ? 'above' : 'below') + ' feet ' + Math.round(Math.abs(ls.tilt)) + '°' : ''].filter(Boolean).join(', ') : '';
  $('lie').textContent = lk ? LIES[lk].name + ((lk === 'rough' || lk === 'sand') ? ' · ' + Math.round(lieMod(lk).pow * 100) + '% power' : lk === 'green' ? ` · slope ${sl.toFixed(1)}%` : '') + (lsTxt ? ' · ' + lsTxt : '') : 'In flight…';
  $('plays').textContent = S.sug && S.state !== 'flight' && !c.putter ? `Plays like ${Math.round(S.sug.plays)} yd` : '';
  $('mhint').innerHTML = S.state === 'aim' && S.sug ? `<b>${c.putter ? 'Putt' : c.name}</b> · caddie ${Math.round(S.sug.pw * 100)}%${S.sug.short && S.club > 0 ? ' <span class="warn">(not enough club!)</span>' : ''}` : S.state === 'flight' ? 'Watch it go…' : '';
  $('wxTxt').textContent = `${WX[S.wx].ic} ${WX[S.wx].n} · ${TIMES[S.tm].n}` + (S.air ? ` · ${S.air.temp}°F` + (S.air.elev >= 1000 ? ` · ${S.air.elev.toLocaleString()} ft` : '') : '');
  drawWind(); drawSpinBall(0.016); drawInset(); drawMini(); spinLabels();
}

