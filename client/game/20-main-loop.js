// ---------------- main loop ----------------
const TS = 1.5, HSTEP = 1 / 120; let last = performance.now(), emaDt = 16, gsCool = 0;
function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  if (!S.paused) { S.time += dt; update(dt); }
  render(dt);
  emaDt = emaDt * .94 + dt * 1000 * .06; gsCool -= dt;
  if (S.quality === 0 && gsCool <= 0 && S.view === '3d' && !S.menu) { // adaptive ground resolution
    if (emaDt > 23 && gsAuto < 4) { gsAuto += .5; resize(); gsCool = 2.5; } else if (emaDt < 12 && gsAuto > 1.5) { gsAuto -= .5; resize(); gsCool = 4; }
  }
  requestAnimationFrame(frame);
}
let wxT = 0;
function update(dt) {
  ambSnd.update(dt); { const fb = S.state === 'flight' && S.flying; rollSnd.set(fb && fb.roll && !fb.done ? Math.hypot(fb.vx, fb.vy) : 0, fb ? terrain(fb.x, fb.y) : 'fairway'); }
  wxT -= dt; if (wxT <= 0) { wxT = .5; if (LK && (AC || LK.wx.rain)) rainSnd.set(LK.wx.rain); }
  if (S.menu) { menuCam(); S.trailA = 0; return; }
  if (S.state === 'loading') return;
  const m = S.meter, c = curClub(), speed = c.putter ? .62 : .82;
  if (S.swingMode === 'tap') {
    if (S.state === 'power') { m.v += speed * dt; if (m.v >= 1) { m.v = 1; m.pw = 1; S.state = 'acc'; sfx.tick(); } }
    else if (S.state === 'acc') { m.v -= speed * dt; if (m.v <= -.16) { m.v = -.16; S.swingTip = 'Too late: press as the marker reaches the line'; doSwing(m.pw, -.16 * handed(), 1); } }
  }
  if (S.state === 'aim' || S.state === 'power' || S.state === 'acc') {
    if (S.state === 'aim') computeCaddie();
    const key = [S.state, S.club, S.aim.toFixed(2), S.back.toFixed(2), S.side.toFixed(2), (S.state === 'power' ? m.v : S.state === 'acc' ? m.pw : S.sug ? S.sug.pw : 1).toFixed(3), S.assist === 0 ? 'b' : '', S.ball.x.toFixed(1), S.ball.y.toFixed(1)].join('|');
    if (key !== S.pvKey || !S.preview) { S.pvKey = key; S.preview = computePreview(); } S.flightRef = null;
  }
  if (S.state === 'flight') {
    const b = S.flying; S.acc += dt * (S.realTime ? 1 : TS);
    if (!S.flightRef && S.preview) S.flightRef = { carry: Math.max(S.preview.carry, 40), apex: Math.max(S.preview.apex, 10) };
    let n = 0; while (S.acc >= HSTEP && n++ < 300 && !b.done) { S.acc -= HSTEP; stepBall(b, HSTEP); }
    if (b.done) finishShot();
  }
  if (S.state === 'wait') { S.waitT -= dt; if (S.waitT <= 0) { S.ball = { x: 0, y: 0 }; newShot(); } }
  if (S.flash) { S.flash.t -= dt; if (S.flash.t <= 0) S.flash = null; }
  if (S.state !== 'flight' && S.trailA > 0) S.trailA = Math.max(0, S.trailA - dt * .18);
  stepParticles(dt);
  if (S.view === '3d') updateCam3(dt); else updateCamMap(dt);
}
function render(dt) {
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  if (S.menu) { render3d(dt); return; }
  if (S.state === 'loading') return;
  if (S.view === '3d') render3d(dt); else renderMap(dt);
  updateHUD(); renderCaddie(); drawPad(); shotStudio.frame();
}

// ---------------- input ----------------
let dragging = false, lastX = 0, lastY = 0;
cv.addEventListener('pointerdown', e => { if (S.menu || S.paused) return; if (CAM.mode === 'fly') { camEnd(); return; } ac(); dragging = true; lastX = e.clientX; lastY = e.clientY; cv.setPointerCapture(e.pointerId); if (S.view === 'map') aimFromPointer(e); });
cv.addEventListener('pointermove', e => { if (dragging && CAM.mode === 'free') { CAM.free.yaw += (e.clientX - lastX) * .005 * (S.sens || 1); CAM.free.pitch = clamp(CAM.free.pitch + (e.clientY - lastY) * .004 * (S.sens || 1), -1, 1.35); lastX = e.clientX; lastY = e.clientY; return; } if (!dragging || S.state !== 'aim') return; if (S.view === 'map') aimFromPointer(e); else { S.aim += (e.clientX - lastX) * .09 * (S.sens || 1); lastX = e.clientX; } });
cv.addEventListener('pointerup', () => dragging = false);
function aimFromPointer(e) {
  if (S.state !== 'aim') return; const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
  const wx = cam.x + (x - W / 2) / cam.s, wy = cam.y - (y - (topH + (H - topH - botH) / 2)) / cam.s, dx = wx - S.ball.x, dy = wy - S.ball.y;
  if (Math.hypot(dx, dy) > 2) S.aim = Math.atan2(dx, dy) / RAD;
}
window.addEventListener('keydown', e => {
  const k = e.key, fine = e.shiftKey ? .25 : 1;
  if (shopOpen) { if (k === 'Escape') closeShop(); return; }
  if (S.menu) { if (k === 'Enter' && document.body.classList.contains('fe-setup') && !(e.target && e.target.closest && e.target.closest('button,input,select'))) { e.preventDefault(); $('startBtn').click(); } return; }
  if (!S.paused && camKey(e, true)) return;
  if (k === 'Escape') { if (S.paused) closePause(); else if (S.state === 'power' || S.state === 'acc') cancelSwing(); else openPause(); return; }
  if (S.paused) return;
  if (k === ' ' || k === 'Enter') { e.preventDefault(); if (!e.repeat) { if (S.state === 'aim') S.swingMode = 'tap'; advance(); } return; }
  if (k === 'Tab') { e.preventDefault(); $('btnView').click(); return; }
  if (k === 'm' || k === 'M') { $('btnSound').click(); return; }
  if (k === 'g' || k === 'G') { $('btnAssist').click(); return; }
  if (S.state !== 'aim') return;
  if (k === 'ArrowLeft') { S.aim -= 1 * fine; e.preventDefault(); } else if (k === 'ArrowRight') { S.aim += 1 * fine; e.preventDefault(); }
  else if (k === 'ArrowUp') { setSpin(S.back + .1 * fine, S.side); e.preventDefault(); } else if (k === 'ArrowDown') { setSpin(S.back - .1 * fine, S.side); e.preventDefault(); }
  else if (k === 'a' || k === 'A') setSpin(S.back, S.side - .1 * fine); else if (k === 'd' || k === 'D') setSpin(S.back, S.side + .1 * fine);
  else if (k === 'q' || k === 'Q') setClub(S.club + 1); else if (k === 'e' || k === 'E') setClub(S.club - 1);
  else if (k === 'r' || k === 'R') setSpin(0, 0); else if (k === 'c' || k === 'C') caddieAim(); else if (k === 'v' || k === 'V') takeAdvice();
});

refreshBuild(); resize(); buildMenu(); openMenu(); requestAnimationFrame(frame);


