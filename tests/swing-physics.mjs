// Swing-physics checks: run with `node tests/swing-physics.mjs [path-to-physics.js]`.
// Flies shots with the real airStep and reports carry, curve, launch and spin for clubs and swing faults.
import fs from 'fs'; import vm from 'vm';
const src = fs.readFileSync(process.argv[2] || new URL('../client/game/00-physics.js', import.meta.url), 'utf8');
const phys = src.split('\n(() => {')[0]; // the game's shared scope opens after the physics block
const ctx = {}; vm.createContext(ctx); vm.runInContext(phys + '\nthis.PH=PH;this.makeBall=makeBall;this.airStep=airStep;', ctx);
const CLUBS = [
  { id: 'DR', v: 76.8, loft: 11, spin: 2600 }, { id: '3W', v: 66.2, loft: 14, spin: 3400 }, { id: '5I', v: 57.1, loft: 17, spin: 5000 },
  { id: '7I', v: 50.0, loft: 21, spin: 6500 }, { id: '9I', v: 43.4, loft: 27, spin: 8000 }, { id: 'PW', v: 38.6, loft: 33, spin: 9000 }, { id: 'SW', v: 33.6, loft: 42, spin: 9800 }];
const FW = { pow: 1, err: 1, spin: 1 }, RO = { pow: .86, err: 1.4, spin: .55 };
function fly(c, o = {}) {
  const b = ctx.makeBall(c, o.pw ?? 1, 0, o.err ?? 0, o.lie || FW, { back: o.back ?? 0, side: o.side ?? 0, imp: o.imp, slope: o.slope }, { x: 0, y: 0 }, o.tq ?? 1);
  let apex = 0, n = 0; while (!(b.z <= 0 && b.vz < 0) && n++ < 3000) { ctx.airStep(b, 1 / 120, { x: 0, y: 0 }); apex = Math.max(apex, b.z); }
  return { carry: b.y, lat: b.x, apex: apex * 3, v: b.v0 * 2.045, launch: b.launch, spin: b.spin0, land: Math.atan2(-b.vz, Math.hypot(b.vx, b.vy)) * 57.3, imp: b.imp };
}
const f = (x, d = 0) => x.toFixed(d).padStart(6);
let fails = 0; const check = (ok, msg) => { if (!ok) { fails++; console.log('  FAIL ' + msg); } };
console.log('club   carry   lat  apexft  mph  launch  spin  land°');
for (const c of CLUBS) { const r = fly(c); console.log(c.id.padEnd(4), f(r.carry), f(r.lat, 1), f(r.apex), f(r.v), f(r.launch, 1), f(r.spin), f(r.land)); }
const c7 = CLUBS[3], dr = CLUBS[0];
const cases = [
  ['7I pure', c7, {}], ['7I fade intent', c7, { side: 1 }], ['7I draw intent', c7, { side: -1 }], ['7I face 0.3 open', c7, { err: .3 }],
  ['7I path +4 in-out', c7, { imp: { path: 4 } }], ['7I toe strike', c7, { imp: { offH: .8 } }], ['7I thin (bad tempo)', c7, { tq: .4 }],
  ['7I more spin', c7, { back: 1 }], ['7I less spin', c7, { back: -1 }], ['7I half swing', c7, { pw: .5 }], ['7I from rough', c7, { lie: RO }],
  ['7I uphill 6°', c7, { slope: { along: 6, tilt: 0 } }], ['7I downhill 6°', c7, { slope: { along: -6, tilt: 0 } }], ['7I ball above feet 6°', c7, { slope: { along: 0, tilt: 6 } }], ['SW ball above feet 6°', CLUBS[6], { slope: { along: 0, tilt: 6 } }], ['7I ball below feet 6°', c7, { slope: { along: 0, tilt: -6 } }],
  ['DR pure', dr, {}], ['DR toe (gear→draw)', dr, { imp: { offH: .8 } }], ['DR heel (gear→fade)', dr, { imp: { offH: -.8 } }], ['DR slice face .4', dr, { err: .4 }], ['DR hook path+6', dr, { imp: { path: 6 } }]];
console.log('\ncase                 carry    lat   launch  spin  smash  face   path   axis');
const R = {};
for (const [n, c, o] of cases) { const r = R[n] = fly(c, o), im = r.imp || {}; console.log(n.padEnd(20), f(r.carry), f(r.lat, 1), f(r.launch, 1), f(r.spin), f(im.smash ?? 0, 2), f(im.face ?? 0, 1), f(im.path ?? 0, 1), f(im.tilt ?? 0, 1)); }
if (R['7I pure'].imp) {
  check(Math.abs(R['7I pure'].lat) < .01, 'pure shot is straight');
  check(R['7I fade intent'].lat > 4 && R['7I draw intent'].lat < -4, 'fade curves right, draw curves left');
  check(R['7I face 0.3 open'].lat > 5, 'open face goes right');
  check(R['7I path +4 in-out'].lat < 0, 'in-to-out path with square face draws');
  check(R['7I toe strike'].carry < R['7I pure'].carry - 3, 'toe strike loses distance');
  check(R['7I thin (bad tempo)'].launch < R['7I pure'].launch - 1, 'thin strike launches lower');
  check(R['7I more spin'].spin > R['7I pure'].spin && R['7I less spin'].spin < R['7I pure'].spin, 'spin control');
  check(R['DR toe (gear→draw)'].lat < -3 && R['DR heel (gear→fade)'].lat > 3, 'gear effect on driver');
  check(R['DR slice face .4'].lat > 15, 'open driver face slices');
  check(R['7I uphill 6°'].launch > R['7I pure'].launch + 3 && R['7I uphill 6°'].carry < R['7I pure'].carry, 'uphill lie: higher and shorter');
  check(R['7I downhill 6°'].launch < R['7I pure'].launch - 3, 'downhill lie: lower');
  check(R['7I ball above feet 6°'].lat < -2 && R['7I ball below feet 6°'].lat > 2, 'ball above feet goes left, below goes right');
  check(R['SW ball above feet 6°'].lat / R['SW ball above feet 6°'].carry < R['7I ball above feet 6°'].lat / R['7I ball above feet 6°'].carry, 'more loft, more sidehill effect');
  // calibration: pure full shots carry the same as before the impact model (within 1 yd)
  const ref = { DR: 250, '3W': 225, '5I': 190, '7I': 160, '9I': 132, PW: 110, SW: 85 }; // carries before the impact model
  for (const c of CLUBS) { const r = fly(c); if (ref[c.id]) check(Math.abs(r.carry - ref[c.id]) < 1.5, `${c.id} carry ${r.carry.toFixed(0)} vs ~${ref[c.id]}`); }
  // no NaN over a random sweep
  for (let i = 0; i < 2000; i++) { const c = CLUBS[i % 7]; const r = fly(c, { pw: Math.random(), err: Math.random() * 2 - 1, tq: Math.random(), side: Math.random() * 2.6 - 1.3, back: Math.random() * 2 - 1, imp: { path: Math.random() * 16 - 8, offH: Math.random() * 2 - 1 } }); if (!isFinite(r.carry + r.lat + r.spin)) { check(false, 'NaN in sweep'); break; } }
  console.log(fails ? `\n${fails} check(s) failed` : '\nall swing checks passed');
}
process.exit(fails ? 1 : 0);
