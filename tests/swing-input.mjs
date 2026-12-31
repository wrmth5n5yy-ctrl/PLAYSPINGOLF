// PLAYSPIN Precision: node tests/swing-input.mjs
// Made-up hand movements, sampled the way different devices report them, read by the game's own swing code.
import assert from 'node:assert/strict'; import { load } from './lib/dynamics.mjs';
const X = load(), { LANE, readSwing, swingTip, swingSpread, CLUBS, LIES } = X, H = LANE.y1 - LANE.y0, near = (a, b, t, m) => assert(Math.abs(a - b) <= t, `${m}: ${a} vs ${b}`);
// o: length, back ms, hold ms, down ms, x at impact, bow = sideways bulge on the way down, acc = shape of the downswing (2 = speeding up, .5 = slowing down)
function hand(o, hz = 1000, phase = 0) {
  const L = o.len ?? .9, B = o.back ?? 480, W = o.hold ?? 20, D = o.down ?? 160, a = o.acc ?? 1.8, xi = o.x ?? 0, xt = o.xt ?? 0, F = D * .25, at = t => {
    if (t <= B) { const k = t / B, s = k * k * (3 - 2 * k); return [xt * s, L * s]; } t -= B; if (t <= W) return [xt, L]; t -= W;
    const k = t / D, s = Math.pow(Math.max(0, k), a); if (k <= 1) return [xt + (xi - xt) * s + (o.bow ?? 0) * Math.sin(Math.PI * s), L * (1 - s)];
    return [xi + (xi - xt) * (k - 1) * a, -L * (k - 1) * a]; };
  const pts = [], dt = 1000 / hz; for (let t = phase * dt; t < B + W + D + F + dt; t += dt) { const [x, l] = at(t); pts.push({ x: LANE.x + x, y: LANE.y0 + l * H, t }); if (t > B + W && l < 0) break; } return pts;
}
// ---- the same movement reads the same on every device
const moves = { smooth: {}, 'half swing': { len: .5, back: 350, down: 120 }, 'open face, wobble': { x: 9, bow: 6 }, slow: { back: 900, down: 330 }, quick: { back: 700, down: 90 }, chip: { len: .2, back: 260, down: 100 } };
for (const [n, o] of Object.entries(moves)) {
  const ref = readSwing(hand(o)); let w = { face: 0, tq: 0, offH: 0, path: 0, power: 0 };
  for (const hz of [60, 90, 125, 240, 500]) for (const ph of [0, .3, .7]) { const r = readSwing(hand(o, hz, ph)); for (const k in w) w[k] = Math.max(w[k], Math.abs(r[k] - ref[k])); }
  console.log(n.padEnd(18), `score ${ref.score}, tempo ${ref.ratio.toFixed(1)}:1, worst change between devices:`, Object.entries(w).map(([k, v]) => `${k} ${v.toFixed(3)}`).join(', '));
  assert(w.power < .03 && w.face < .04 && w.tq < .15 && w.offH < .12 && w.path < .8, n + ' depends on the device');
}
// ---- each thing the player does shows up as itself
const good = readSwing(hand({})), tip = o => swingTip(readSwing(hand(o)), 1); console.log('good swing', good.score, good.tempo); assert(good.score > 90 && good.tempo === 'On tempo'); assert.match(tip({}), /Great/);
near(good.power, .9, .02, 'power is the backswing length'); assert(readSwing(hand({ x: 12 })).face > .2 && readSwing(hand({ x: -12 })).face < -.2);
assert.match(tip({ x: 14, xt: 14 }), /open/); assert.match(tip({ x: -14, xt: -14 }), /closed/); assert.match(swingTip(readSwing(hand({ x: 14, xt: 14 })), -1), /closed/, 'a left-hander reads it the other way round');
assert.match(tip({ back: 900, down: 70 }), /quick/); assert.match(tip({ back: 400, down: 330 }), /slow/i); assert.match(tip({ bow: 12 }), /Toe/); assert.match(tip({ hold: 1200 }), /pause|slow/i);
const quit = readSwing(hand({ acc: .4 })); assert(quit.quit > .3 && quit.offV < good.offV - .1, 'slowing into the ball is a thin strike'); const inOut = readSwing(hand({ xt: -14, x: 0 })), outIn = readSwing(hand({ xt: 14, x: 0 })); assert(inOut.path > 2 && outIn.path < -2, 'path follows the flick');
assert(readSwing(hand({ back: 2400, down: 800 })).power < .87, 'a very gentle flick has less power');
{ const one = [{ x: 130, y: 30, t: 0 }, { x: 130, y: 60, t: 5 }, { x: 130, y: 20, t: 10 }], still = [{ x: 130, y: 100, t: 0 }, { x: 130, y: 10, t: 0 }]; for (const p of [one, still]) for (const v of Object.values(readSwing(p))) assert(typeof v === 'string' || Number.isFinite(v), 'odd input stays finite'); }

// ---- skill decides: steady hands beat shaky ones, and harder levels widen the gap. The spread comes only from the hand.
const N01 = i => Math.sqrt(-2 * Math.log(X.hash01(i, 1, 9) || 1e-9)) * Math.cos(6.2832 * X.hash01(i, 2, 9));
const c7 = CLUBS.find(c => c.id === '7I'), goal = X.runBall(X.makeBall(c7, readSwing(hand({})).power, 0, 0, LIES.fairway, { back: 0, side: 0 }, { x: 0, y: 0 }, 1)).carry, spread = (shake, prec) => { const e = [], sc = []; for (let i = 0; i < 400; i++) {
  const z = k => N01(i * 8 + k) * shake, r = readSwing(hand({ x: z(0) * 7, xt: z(1) * 7, bow: z(2) * 5, back: 480 * Math.exp(z(3) * .2), down: 160 * Math.exp(z(4) * .3), acc: 1.8 * Math.exp(z(5) * .3) }, 120)); sc.push(r);
  const face = X.clampT(r.face * prec + X.clampT(r.timing * .18 * prec, -.18, .18), -1, 1), pf = Math.min(1.4, prec), tq = 1 - (1 - r.tq) * pf, f = X.runBall(X.makeBall(c7, r.power, 0, face, LIES.fairway, { back: 0, side: 0, imp: { path: r.path * pf, offH: r.offH * pf, offV: r.offV * pf } }, { x: 0, y: 0 }, tq)); e.push(Math.hypot(f.x, f.carry - goal)); }
  e.sort((a, b) => a - b); return { yd: e[200], bad: e[380], score: sc.reduce((a, r) => a + r.score, 0) / 400, cons: swingSpread(sc) }; };
X.clampT = (v, a, b) => Math.max(a, Math.min(b, v));
const levels = [['Casual', .6], ['Amateur', 1], ['Competitive', 1.2], ['Tour', 1.5], ['Simulation', 1.7]], hands = [['expert', .3], ['regular', .7], ['beginner', 1.3]], tab = {}; const m = {};
for (const [l, p] of levels) { tab[l] = {}; for (const [h, s] of hands) { const r = m[l + h] = spread(s, p); tab[l][h] = `${r.yd.toFixed(1)} yd (1 in 20 over ${r.bad.toFixed(0)}), score ${r.score.toFixed(0)}`; } }
console.log('typical miss with a 7 iron from ' + goal.toFixed(0) + ' yd'); console.table(tab);
for (const [l] of levels) assert(m[l + 'expert'].yd < m[l + 'regular'].yd && m[l + 'regular'].yd < m[l + 'beginner'].yd, l + ' rewards skill'); assert(m.Simulationbeginner.yd > m.Casualbeginner.yd * 1.4 && m.Simulationexpert.yd < 6); assert(m.Amateurexpert.cons > m.Amateurregular.cons && m.Amateurregular.cons > m.Amateurbeginner.cons);
console.log('all swing input checks passed');
