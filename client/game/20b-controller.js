// ---------------- game controller ----------------
// Right stick: pull down for the backswing, push up through centre to hit. Letting the stick spring back does not hit the ball.
const GP = { on: false, was: [], pend: null, t: 0, timer: 0, armed: true };
const gpPt = (rx, ry, t) => ({ x: LANE.x + rx * 40, y: LANE.y0 + ry * (LANE.y1 - LANE.y0), t });
function gpPoll(now) {
  const p = navigator.getGamepads && [...navigator.getGamepads()].find(g => g && g.connected && g.mapping === 'standard'); if (!p) return;
  const dt = Math.min(.05, (now - GP.t) / 1000); GP.t = now;
  const hit = i => { const d = p.buttons[i] && p.buttons[i].pressed, was = GP.was[i]; GP.was[i] = d; return d && !was; }, b = Array.from({ length: 16 }, (_, i) => hit(i));
  const lx = p.axes[0] || 0, rx = p.axes[2] || 0, ry = p.axes[3] || 0;
  if (shopOpen || document.querySelector('#lab.show')) return;
  if (S.menu) { if (b[0] && document.body.classList.contains('fe-setup')) $('startBtn').click(); return; }
  if (b[9]) { if (S.paused) closePause(); else openPause(); return; }
  if (S.paused) return;
  if (b[1]) { cancelSwing(); GP.pend = null; GP.armed = false; }
  if (b[0]) { if (S.state === 'aim') S.swingMode = 'tap'; if (!padActive) advance(); }
  if (b[3]) $('btnView').click();
  if (Math.abs(ry) < .12) GP.armed = true;
  if (S.state === 'aim') {
    if (Math.abs(lx) > .15) S.aim += Math.sign(lx) * ((Math.abs(lx) - .15) / .85) ** 2 * 28 * dt * (S.sens || 1);
    if (b[14]) S.aim -= .25; if (b[15]) S.aim += .25; if (b[12]) setSpin(S.back + .1, S.side); if (b[13]) setSpin(S.back - .1, S.side);
    if (b[4]) setClub(S.club + 1); if (b[5]) setClub(S.club - 1); if (b[2]) takeAdvice();
    if (ry > .2 && GP.armed && !padActive) { GP.pend = null; GP.armed = false; if (padStart(gpPt(rx, .02, now - 8))) GP.sw = true; }
  }
  if (GP.sw) {
    if (!padActive) { GP.sw = false; GP.pend = null; return; }
    const q = gpPt(rx, ry, now);
    if (ry > .02) { GP.pend = null; padFeed(q); }
    else { // back at centre: a hit only if the stick goes on past it
      (GP.pend = GP.pend || []).push(q);
      if (ry < -.25) { const l = GP.pend; GP.pend = null; GP.sw = false; for (const a of l) if (padActive) padFeed(a); if (padActive) padFeed({ x: q.x, y: LANE.y0 - 5, t: now + 1 }); }
      else if (now - GP.pend[0].t > 250) { GP.pend = null; GP.sw = false; padEnd(); }
    }
  }
}
window.addEventListener('gamepadconnected', e => {
  if (e.gamepad.mapping !== 'standard') return toast('🎮 This controller type is not supported yet.');
  if (!GP.timer) { GP.t = performance.now(); GP.timer = setInterval(() => gpPoll(performance.now()), 8); }
  toast('🎮 Controller ready. Right stick: pull down, then push up to swing.', 6000);
});
window.addEventListener('gamepaddisconnected', () => { if (![...navigator.getGamepads()].some(Boolean)) { clearInterval(GP.timer); GP.timer = 0; if (GP.sw) { GP.sw = false; padEnd(); } toast('🎮 Controller disconnected'); } });
