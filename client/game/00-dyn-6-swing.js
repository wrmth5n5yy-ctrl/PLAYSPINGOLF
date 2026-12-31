// ================= PLAYSPIN PRECISION: reading a swing =================
// Turns the movement of a finger, mouse or controller stick into the things a golfer controls. Everything is measured by distance
// and real time, never per event, so a 1000 Hz mouse, a 60 Hz phone and a controller all get the same swing out of the same move.
// pts: [{ x, y, t }], t in ms, on the 260 x 160 swing pad. y0 = the impact line, y1 = a full backswing.
const LANE = { x: 130, y0: 30, y1: 126 };
const TEMPO = 1 / 3; // a good swing takes about three times as long going back as coming down

// where the path crosses backswing length len: from index a, looking for the first (dir 1) crossing. Returns { x, t }.
function swingAt(pts, a, b, len, down) {
  const y = LANE.y0 + len * (LANE.y1 - LANE.y0);
  for (let i = a + 1; i <= b; i++) {
    const p = pts[i - 1], q = pts[i]; if (down ? (p.y >= y && q.y < y) : (p.y < y && q.y >= y)) { const f = (y - p.y) / (q.y - p.y); return { x: p.x + (q.x - p.x) * f, t: p.t + (q.t - p.t) * f, i }; }
  }
  return null;
}
function readSwing(pts) {
  const cl = (v, a, b) => Math.max(a, Math.min(b, v)), n = pts.length - 1; let top = 0;
  for (let i = 1; i <= n; i++) if (pts[i].y > pts[top].y) top = i;
  const peak = (pts[top].y - LANE.y0) / (LANE.y1 - LANE.y0), edge = Math.max(.01, peak * .99);
  const st = swingAt(pts, 0, top, .03) || pts[0], reach = swingAt(pts, 0, top, edge) || pts[top];
  // the last time the club is still at the top, then impact
  let li = top; for (let i = top; i <= n; i++) if (pts[i].y >= LANE.y0 + edge * (LANE.y1 - LANE.y0)) li = i;
  const leave = swingAt(pts, li, n, edge, true) || pts[li], hit = swingAt(pts, li, n, 0, true) || pts[n];
  // the club turns round over a few hundredths of a second: half of that belongs to each side, and a longer wait is a hesitation
  const hold = Math.max(0, leave.t - reach.t), turn = Math.min(hold, 120) / 2, back = Math.max(80, reach.t - st.t + turn), down = Math.max(30, hit.t - leave.t + turn);
  // tempo: a tolerance either side of 3 to 1, then the strike gets worse
  const ratio = down / back, missT = Math.abs(ratio - TEMPO), late = Math.sign(ratio - TEMPO) * cl((missT - .12) / .4, 0, 1);
  const hesitate = cl((hold - 350) / 900, 0, 1); // waiting at the top
  const tq = cl(1 - Math.max(0, missT - .12) / .5, .2, 1) * (1 - .25 * hesitate);
  // downswing cut into 16 equal distances: line, wobble and speed
  const N = 16, d = [leave]; for (let k = 1; k < N; k++) d.push(swingAt(pts, li, n, edge * (1 - k / N), true) || d[k - 1]); d.push(hit);
  let dev = 0; for (let k = 1; k < N; k++) dev += d[k].x - (leave.x + (hit.x - leave.x) * k / N); dev /= N - 1;
  const from = d[Math.round(N * .4)], path = cl(Math.atan2(hit.x - from.x, Math.max(4, edge * .625 * (LANE.y1 - LANE.y0))) * 180 / Math.PI * .3, -8, 8);
  const q = [0, 1, 2, 3].map(k => 1 / Math.max(1, d[(k + 1) * 4].t - d[k * 4].t)), through = q[3] / Math.max(...q); // speed kept through the ball, 1 = still at its fastest
  const quit = cl((.4 - through) / .4, 0, 1), slow = cl((down - 450) / 600, 0, 1);
  const r = { power: Math.min(1, peak) * (1 - .1 * slow), face: cl((hit.x - LANE.x) / 46, -1, 1), tq, timing: late, tempo: ratio < TEMPO - .12 ? 'Quick' : ratio > TEMPO + .12 ? 'Slow' : 'On tempo',
    path, offH: cl(dev / 17, -1, 1), offV: -cl((1 - tq) * .9 + quit * .6, 0, 1.2), back, down, hold, ratio: back / down, length: peak, backSpeed: peak / back * 1000, downSpeed: peak / down * 1000, through, quit, slow, hesitate };
  r.score = Math.round(100 * cl(1 - .45 * Math.abs(r.face) / .35 - .35 * (1 - tq) - .25 * Math.abs(r.offH) - .2 * quit - .1 * slow, 0, 1));
  return r;
}
// The one thing that cost the most, in plain words. hand: 1 right, -1 left.
function swingTip(r, hand) {
  const f = r.face * hand, c = [
    [Math.abs(f) / .35 - .2, f > 0 ? 'Face open: finish closer to the centre line' : 'Face closed: finish closer to the centre line'],
    [r.ratio > 1 / (TEMPO - .12) ? (1 - r.tq) * 1.4 : 0, 'Too quick down: a slightly longer, calmer flick'],
    [r.ratio < 1 / (TEMPO + .12) ? (1 - r.tq) * 1.4 : 0, 'Too slow down: flick up faster'],
    [Math.abs(r.offH) * .9 - .2, (r.offH * hand > 0 ? 'Toe' : 'Heel') + ' strike: keep the flick straighter'],
    [r.quit * .8, 'You slowed into the ball: swing through the line'], [r.hesitate * .7, 'Long pause at the top: flow into the downswing'], [r.slow * .5, 'Gentle flick: a faster one gives full power']];
  c.sort((a, b) => b[0] - a[0]); return c[0][0] > .08 ? c[0][1] : 'Great swing. Do that again';
}
// How repeatable the last swings were, 0 to 100, from the spread of face, tempo and strike. Needs 3.
function swingSpread(list) {
  if (list.length < 3) return null; const sd = k => { const m = list.reduce((a, r) => a + r[k], 0) / list.length; return Math.sqrt(list.reduce((a, r) => a + (r[k] - m) ** 2, 0) / list.length); };
  return Math.round(100 * Math.max(0, 1 - 1.6 * sd('face') - .7 * sd('tq') - .5 * sd('offH')));
}
