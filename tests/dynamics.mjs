// PLAYSPIN Dynamics scenarios: node tests/dynamics.mjs [log.json]
// Every scenario runs the game's own physics files and logs carry, total, spin, apex, landing angle and time.
import fs from 'fs'; import assert from 'node:assert/strict'; import { load } from './lib/dynamics.mjs';
const X = load(), { CLUBS, LIES, UNIT, PH } = X, club = id => CLUBS.find(c => c.id === id), M = 1 / UNIT.mph, O = { x: 0, y: 0 }, log = [];
const near = (a, b, tol, msg) => assert(Math.abs(a - b) <= tol, `${msg}: ${a.toFixed(2)} vs ${b} (allowed ${tol})`);
function shot(name, id, o = {}) {
  if (o.air) PH.air = o.air;
  const b = X.makeBall(club(id), o.pw ?? 1, 0, o.err ?? 0, LIES[o.lie || 'fairway'], { back: o.back ?? 0, side: o.side ?? 0, hand: o.hand, imp: o.imp, slope: o.slope, shot: o.shot }, O, o.tq ?? 1);
  return finish(name, b, o);
}
function finish(name, b, o = {}) {
  const spin = b.spin0, launch = b.launch, imp = b.imp, t0 = performance.now(), r = X.runBall(b, { wind: o.wind, surface: o.sf, slope: o.g, dt: o.dt, trace: o.trace }); PH.air = 1;
  assert(Number.isFinite(r.carry + r.total + r.apex + r.land), name + ' stays finite');
  log.push({ scenario: name, carry: +r.carry.toFixed(1), total: +r.total.toFixed(1), offline: +r.x.toFixed(1), spin: Math.round(spin), launch: +launch.toFixed(1), apexFt: Math.round(r.apex * 3), landing: +r.land.toFixed(1), seconds: +r.time.toFixed(2), computeMs: +(performance.now() - t0).toFixed(2), end: r.end });
  return { ...r, spin, launch, imp };
}
const mon = (name, m, o) => finish(name, X.launchBall(m), o);

// ---- numerical accuracy: the game's step against one 50 times finer
for (const m of [{ mph: 167, launch: 10.9, rpm: 2686 }, { mph: 102, launch: 24.2, rpm: 9304 }]) { const w = { x: 5 * M, y: -10 * M }, a = X.runBall(X.launchBall(m), { wind: w }), f = X.runBall(X.launchBall(m), { wind: w, dt: 1 / 6000 }), c = X.runBall(X.launchBall(m), { wind: w, dt: 1 / 60 }); near(a.carry, f.carry, .05, 'step size does not change carry'); near(c.carry, f.carry, .1, 'caddie step'); console.log(`accuracy at ${m.mph} mph: game ${a.carry.toFixed(3)}, caddie ${c.carry.toFixed(3)}, reference ${f.carry.toFixed(3)} yd`); }

// ---- straight driver, wind
const dr = shot('straight driver, no wind', 'DR'); near(dr.x, 0, .001, 'straight'); near(dr.carry, 250, 1.5, 'driver carry');
const hw = shot('driver into 20 mph', 'DR', { wind: { x: 0, y: -20 * M } }), tw = shot('driver with 20 mph behind', 'DR', { wind: { x: 0, y: 20 * M } });
assert(dr.carry - hw.carry > tw.carry - dr.carry, 'a headwind hurts more than a tailwind helps'); assert(hw.apex > dr.apex && hw.land > dr.land, 'a headwind balloons the ball');
const cwR = shot('driver, 15 mph left to right', 'DR', { wind: { x: 15 * M, y: 0 } }), cwL = shot('driver, 15 mph right to left', 'DR', { wind: { x: -15 * M, y: 0 } }); assert(cwR.x > 15); near(cwR.x, -cwL.x, 1e-6, 'crosswinds mirror');
// validation against numbers that were not used to fit the model. A steady wind at every height, like the published tables.
{
  const steady = (m, w) => { const b = X.launchBall(m), v = b.vy; let ox, oy, oz; do { ox = b.x; oy = b.y; oz = b.z; const k = X.windAt(b.z); X.airStep(b, X.STEP, { x: 0, y: w * M / k }); } while (!(b.z <= 0 && b.vz < 0)); X.touchPoint(b, ox, oy, oz); return b.y; };
  const i6 = { mph: 127, launch: 14.1, rpm: 6231 }, c0 = steady(i6, 1e-9), h = c0 - steady(i6, -20), t = steady(i6, 20) - c0;
  console.log(`unseen check: Tour 6-iron, 20 mph: headwind -${h.toFixed(0)} yd (TrackMan -39), tailwind +${t.toFixed(0)} yd (TrackMan +23)`); near(h, 39, 5, '6-iron headwind'); near(t, 23, 5, '6-iron tailwind');
  const d = { mph: 155, launch: 12, rpm: 2500 }, base = X.runBall(X.launchBall(d)).carry, at = r => { PH.air = r; const c = X.runBall(X.launchBall(d)).carry; PH.air = 1; return c - base; };
  const alt = at(X.airDensity(1000, 77, .5) / X.airDensity(0, 77, .5)), hot = at(X.airDensity(0, 87, .5) / X.airDensity(0, 77, .5)); console.log(`unseen check: 155 mph drive: +${alt.toFixed(1)} yd per 1,000 ft (published 2.5 to 4.5), +${hot.toFixed(1)} yd per 10 F (published 2 to 2.5)`); assert(alt > 2.5 && alt < 5); assert(hot > 1.3 && hot < 3);
}
near(X.airDensity(0, 77, 0), 1, .002, 'reference air'); assert(X.airDensity(5000, 77, .5) < .86 && X.airDensity(0, 40, .5) > 1.05); assert(X.airDensity(0, 80, 1) < X.airDensity(0, 80, 0), 'humid air is thinner');

// ---- left- and right-handed shapes, each on its own
const S = {};
for (const [h, nm] of [[1, 'right-handed'], [-1, 'left-handed']]) {
  // golfer's view: open face, out-to-in path = slice. On screen that is + for a right-hander and - for a left-hander.
  const s = S[h] = { slice: shot(nm + ' slice', 'DR', { hand: h, err: .4 * h, imp: { path: -4 * h } }), hook: shot(nm + ' hook', 'DR', { hand: h, err: -.3 * h, imp: { path: 5 * h } }), draw: shot(nm + ' controlled draw', '7I', { hand: h, side: -.5 * h }), fade: shot(nm + ' controlled fade', '7I', { hand: h, side: .5 * h }) };
  assert(s.slice.x * h > 25 && s.slice.imp.face > 0 && s.slice.imp.path < 0 && s.slice.imp.tilt > 14, nm + ' slice'); assert(s.hook.x * h < -20 && s.hook.imp.face < 0 && s.hook.imp.path > 0 && s.hook.imp.tilt < -14, nm + ' hook');
  assert(s.draw.x * h < -2 && s.draw.x * h > -20, nm + ' draw'); assert(s.fade.x * h > 2 && s.fade.x * h < 20, nm + ' fade'); assert(s.slice.carry < dr.carry, 'a slice loses distance');
  const toe = shot(nm + ' toe strike', 'DR', { hand: h, imp: { offH: .8 } }), up = shot(nm + ' ball above feet', 'SW', { hand: h, slope: { along: 0, tilt: 6 } }); assert(toe.x * h < -3, 'toe strike draws'); assert(up.x * h < -2, 'ball above feet pulls');
}
for (const k in S[1]) { near(S[1][k].x, -S[-1][k].x, 1e-9, 'left-handed ' + k + ' mirrors'); near(S[1][k].carry, S[-1][k].carry, 1e-9, k); }

// ---- trajectories
const stock = shot('stock 7 iron', '7I'), wedge = shot('high-spin wedge', 'SW', { back: 1, sf: 'green' }); assert(wedge.spin > 11000 && wedge.release < 1.5, 'a spinning wedge stops');
const punch = shot('low punch', '7I', { shot: { loft: .7, spd: .95, spin: .8 } }); assert(punch.apex < stock.apex * .75 && punch.land < stock.land); 
const flop = shot('flop', 'SW', { pw: .6, shot: { loft: 1.2, spd: .9, spin: 1.3 }, sf: 'green' }); assert(flop.land > 45);
const bump = shot('bump and run', '9I', { pw: .12, shot: { loft: .5, spd: .85, spin: .35 }, sf: 'fairway' }); assert(bump.release > bump.carry * .15, 'a bump runs');
// ---- ground
assert(dr.release > 8 && dr.release < 35, 'driver bounces and runs on fairway'); 
const i6 = { mph: 120, launch: 16.3, rpm: 7097 }, firm = mon('7 iron, firm green', i6, { sf: 'green' }); X.setWeatherPhys(1, 0, 0); const soft = mon('7 iron, soft wet green', i6, { sf: 'green' }), wet = shot('driver, wet fairway', 'DR'); X.setWeatherPhys(0, 0, 0);
assert(soft.release < firm.release * .7, 'soft green checks'); assert(wet.release < dr.release * .8, 'wet fairway runs less');
const rough = shot('driver landing in rough', 'DR', { sf: 'rough' }), sand = shot('driver landing in sand', 'DR', { sf: 'sand' }), water = shot('driver into water', 'DR', { sf: 'water' }); assert(rough.release < 9 && sand.release < 1 && water.end === 'water');
const upG = mon('wedge into an upslope', { mph: 102, launch: 24.2, rpm: 9304 }, { sf: 'green', g: { x: 0, y: .05 } }), dnG = mon('wedge onto a downslope', { mph: 102, launch: 24.2, rpm: 9304 }, { sf: 'green', g: { x: 0, y: -.05 } }); assert(dnG.release > upG.release, 'downslopes release more');
const side = mon('wedge on a sidehill', { mph: 102, launch: 24.2, rpm: 9304 }, { sf: 'fairway', g: { x: -.08, y: 0 } }); assert(side.x > 1, 'a sidehill kicks the ball down the slope');
const bk = shot('bunker recovery', 'SW', { lie: 'sand', pw: .6, sf: 'green' }); assert(bk.carry > 10 && bk.launch > 25, 'gets out of the sand'); assert(bk.carry < shot('same swing off fairway', 'SW', { pw: .6, sf: 'green' }).carry);
// energy: a bounce never adds any
{ const R = k => X.hash01(k, 7, 3); for (let i = 0; i < 4000; i++) { const b = { x: 0, y: 0, z: -.01, vx: R(i) * 40 - 20, vy: R(i + 1e4) * 60, vz: -R(i + 2e4) * 40, wx: R(i + 3e4) * 1200 - 200, wy: R(i + 4e4) * 400 - 200, wz: R(i + 5e4) * 400 - 200 }, E = q => q.vx ** 2 + q.vy ** 2 + q.vz ** 2 + .4 * PH.RB ** 2 * (q.wx ** 2 + q.wy ** 2 + q.wz ** 2), e0 = E(b); X.bounce(b, ['green', 'fairway', 'rough', 'sand'][i % 4], { x: R(i + 6e4) * .4 - .2, y: R(i + 7e4) * .4 - .2 }); assert(E(b) <= e0 * 1.0001, 'bounce ' + i + ' created energy'); } }

// ---- putting
const putt = (name, v, g, pin, x0 = 0, flag) => { const sl = g && { x: -PH.G * 5 / 7 * g.x, y: -PH.G * 5 / 7 * g.y }, b = { x: x0, y: 0, vx: 0, vy: v, vroll: v * X.PUTT.turn, roll: true }; let s, t = 0; while ((s = X.rollStep(b, X.STEP, 'green', sl, pin && { ...pin, flag })) === 'rolling' && t < 40) t += X.STEP; log.push({ scenario: name, total: +(b.y).toFixed(2), offline: +b.x.toFixed(3), seconds: +t.toFixed(2), end: s + (b.lip ? ' after lip-out' : '') }); return { ...b, s }; };
const v6 = X.puttSpeed(6, .6), flat = putt('flat putt', v6), up = putt('uphill putt', v6, { x: 0, y: .02 }), down = putt('downhill putt', v6, { x: 0, y: -.02 }), brk = putt('breaking putt', v6, { x: -.02, y: 0 });
near(flat.y, 6, .2, 'flat putt'); // by hand: skid from v to 0.8 v at 2.1 yd/s2, then roll at 0.60, each plus or minus 5/7 g x slope
const hand = g => { const a = PH.G * 5 / 7 * g, v1 = v6 * .8; return (v6 * v6 - v1 * v1) / (2 * (2.1 + a)) + v1 * v1 / (2 * (.6 + a)); };
near(up.y, hand(.02), .1, 'uphill putt matches theory'); near(down.y, hand(-.02), .15, 'downhill putt matches theory'); assert(brk.x > .3, 'breaks downhill'); assert(down.y - flat.y > flat.y - up.y, 'downhill gains more than uphill loses');
const pin = { x: 0, y: 3 }; assert.equal(putt('holed putt', X.puttSpeed(3.4, .6), null, pin).s, 'holed'); assert.equal(putt('putt hit too hard', X.puttSpeed(12, .6), null, pin).s, 'rest'); const lip = putt('lip-out', X.puttSpeed(4.2, .6), null, pin, .052); assert(lip.lip && lip.s === 'rest', 'lips out');
{ let lips = 0, dropped = 0; for (let i = 0; i < 6000; i++) { const v = X.puttSpeed(3 + X.hash01(i, 1, 1) * 5, .6), o = X.hash01(i, 2, 1) * .118 - .059, b = { x: o, y: 0, vx: 0, vy: v, vroll: v * .8, roll: true }; let s, n = 0; while ((s = X.rollStep(b, X.STEP, 'green', null, pin)) === 'rolling' && n++ < 9000); if (b.lip) { lips++; assert(b.lip === 1 && s !== 'holed', 'a lip-out never drops back in on a flat green'); } else if (s === 'holed') dropped++; } assert(lips > 1000 && dropped > 1000); }
const racing = X.puttSpeed(9, .6); assert.equal(putt('firm chip, flagstick in', racing, null, pin, 0, true).s, 'holed', 'the flagstick can stop a firm chip');

// ---- trees, flagstick, slam dunk
const T = { x: 0, y: 30, r: 4, h: 15 };
const tree = (v0, off, hgt, vz) => { const b = { x: off, y: 20, z: hgt, vx: 0, vy: v0, vz, wx: 300, wy: 0, wz: 0, v0 }; const seen = new Set(); let n = 0; while (n++ < 600 && b.z > 0 && b.y < 60 && b.y > 0) { const ox = b.x, oy = b.y; X.airStep(b, X.STEP, O); const k = X.treeStep(b, T, .3, ox, oy, X.STEP); if (k) seen.add(k); } return { b, seen }; };
{ const a = tree(60, .05, 1.5, 2); assert(a.seen.has('trunk') && a.b.vy < 0, 'a drive bounces back off the trunk'); const c = tree(60, 1, 8, 4), d = tree(60, 1, 8, 4); assert(c.seen.has('leaves') && Math.hypot(c.b.vx, c.b.vy) < 35, 'leaves slow the ball'); assert.deepEqual(c.b, d.b, 'same shot, same tree, same result'); assert(!tree(60, 9, 8, 4).seen.size, 'a miss is a miss'); let thru = 0; for (let i = 0; i < 40; i++) { const q = tree(55 + i / 4, 1.5 + i / 40, 8, 4); if (!q.seen.has('branch')) thru++; } assert(thru > 6 && thru < 34, 'some balls get through, some do not'); log.push({ scenario: 'tree collision', end: `${40 - thru} of 40 hit a branch` }); }
{ const drop = (dx, vy, vz) => { const b = { x: dx, y: 3 - .01, z: .05, vx: 0, vy, vz, wx: 0, wy: 0, wz: 0, stick: true }, ox = b.x, oy = b.y, oz = b.z; b.y += vy / 120; b.z += vz / 120; X.touchPoint(b, ox, oy, oz); return X.pinStep(b, pin, ox, oy); }; assert.equal(drop(0, 1, -12), 'holed', 'slam dunk'); assert.equal(drop(.2, 1, -12), null, '7 inches away is not in');
  const b = { x: .01, y: 2.8, z: .8, vx: 0, vy: 20, vz: -4, wx: 200, wy: 0, wz: 0 }, oy = b.y; b.y += .25; assert.equal(X.pinStep(b, pin, .01, oy), 'stick'); assert(b.vy < 0 && b.vy > -10, 'comes back off the flagstick'); }

// ---- multiplayer: the launch sent as JSON to another player flies to exactly the same place
{ const b = X.makeBall(club('5I'), .93, 12.3, .07, LIES.rough, { back: .2, side: -.3, hand: -1 }, { x: 3, y: 9 }, .8), w = { x: 3.1, y: -2.2 }, far = JSON.parse(JSON.stringify(b)); assert.deepEqual(X.runBall(b, { wind: w }), X.runBall(far, { wind: w }), 'both screens agree'); log.push({ scenario: 'multiplayer shot sync', end: 'identical' }); }

console.table(log.map(({ computeMs, ...r }) => r)); console.log('slowest shot to compute:', Math.max(...log.map(l => l.computeMs || 0)), 'ms');
if (process.argv[2]) fs.writeFileSync(process.argv[2], JSON.stringify(log, null, 1)); console.log('all dynamics scenarios passed');
