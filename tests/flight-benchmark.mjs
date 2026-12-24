// Ball flight, bounce, roll and putting against published numbers. Run: node tests/flight-benchmark.mjs
// Tour rows: TrackMan PGA and LPGA Tour averages (ball speed mph, launch deg, spin rpm, apex yd, land deg, carry yd).
import fs from 'fs'; import vm from 'vm'; import assert from 'node:assert/strict';
const src = fs.readFileSync(new URL('../client/game/00-physics.js', import.meta.url), 'utf8').split('\n(() => {')[0];
const X = {}; vm.createContext(X); vm.runInContext(src + '\nObject.assign(this,{PH,SURF,airStep,bounce,rollStep,puttDist,puttSpeed,PUTT,CUP_R,setWeatherPhys});', X);
const ROWS = `PGA Driver 167 10.9 2686 32 38 275;PGA 3-wood 158 9.2 3655 30 43 243;PGA 5-wood 152 9.4 4350 31 47 230;PGA Hybrid 146 10.2 4437 29 47 225;PGA 3-iron 142 10.4 4630 27 46 212;PGA 4-iron 137 11 4836 28 48 203;PGA 5-iron 132 12.1 5361 31 49 194;PGA 6-iron 127 14.1 6231 30 50 183;PGA 7-iron 120 16.3 7097 32 50 172;PGA 8-iron 115 18.1 7998 31 50 160;PGA 9-iron 109 20.4 8647 30 51 148;PGA PW 102 24.2 9304 29 52 136;LPGA Driver 140 13.2 2611 25 37 218;LPGA 3-wood 132 11.2 2704 23 39 195;LPGA 5-wood 128 12.1 4501 26 43 185;LPGA 7-wood 123 12.7 4693 25 46 174;LPGA 4-iron 116 14.3 4801 24 43 169;LPGA 5-iron 112 14.8 5081 23 45 161;LPGA 6-iron 109 17.1 5943 25 46 152;LPGA 7-iron 104 19 6699 26 47 141;LPGA 8-iron 100 20.8 7494 25 47 130;LPGA 9-iron 93 23.9 7589 26 47 119;LPGA PW 86 25.7 8403 23 48 107`.split(';').map(r => { const p = r.split(' '); return { n: p[0] + ' ' + p[1], d: p.slice(2).map(Number) }; });
const calm = { x: 0, y: 0 }, W = X.PH.K;
const mk = (mph, la, rpm) => { const v = mph / 2.0455, a = la * Math.PI / 180; return { x: 0, y: 0, z: .001, vx: 0, vy: v * Math.cos(a), vz: v * Math.sin(a), wx: rpm * W, wy: 0, wz: 0 }; };
function fly(b, wind = calm) { let ap = 0, n = 0; while (!(b.z <= 0 && b.vz < 0) && n++ < 3000) { X.airStep(b, 1 / 120, wind); ap = Math.max(ap, b.z); } return { carry: b.y, apex: ap, land: Math.atan2(-b.vz, Math.hypot(b.vx, b.vy)) * 57.3 }; }
function run(b, sf) { let pk = b.y, n = 0; while (n++ < 5000) { if (b.roll) { if (X.rollStep(b, 1 / 120, sf, null, null) !== 'rolling') break; } else if (b.z <= 0 && b.vz <= 0) X.bounce(b, sf, null); else X.airStep(b, 1 / 120, calm); pk = Math.max(pk, b.y); } return { y: b.y, back: pk - b.y }; }
const rms = a => Math.sqrt(a.reduce((t, v) => t + v * v, 0) / a.length), er = [[], [], []];
console.log('shot            carry (real)   apex (real)  land (real)');
for (const { n, d } of ROWS) { const r = fly(mk(...d)); er[0].push(r.carry - d[5]); er[1].push(r.apex - d[3]); er[2].push(r.land - d[4]); console.log(n.padEnd(14), r.carry.toFixed(0).padStart(5), `(${d[5]})`.padEnd(8), r.apex.toFixed(0).padStart(5), `(${d[3]})`.padEnd(6), r.land.toFixed(0).padStart(5), `(${d[4]})`); }
const [c, a, l] = er.map(rms); console.log(`typical error: carry ${c.toFixed(1)} yd, apex ${a.toFixed(1)} yd, landing angle ${l.toFixed(1)}°`);
assert(c < 5 && a < 2.5 && l < 5, 'flight matches tour averages'); assert(Math.max(...er[0].map(Math.abs)) < 13, 'no club far off');
// ground: a wedge stops, a driver runs, soft ground runs less, rough kills it
const rel = (d, sf) => { const b = mk(...d), y = fly(b).carry, r = run(b, sf); return { roll: r.y - y, back: r.back }; };
const pw = ROWS[11].d, dr = ROWS[0].d, i7 = ROWS[8].d;
const R = { driverFairway: rel(dr, 'fairway'), iron7Green: rel(i7, 'green'), wedgeGreen: rel(pw, 'green'), driverRough: rel(dr, 'rough'), spinWedge: rel([90, 26, 12500], 'green') };
for (const k in R) console.log(k.padEnd(14), 'release', R[k].roll.toFixed(1), 'yd, spun back', R[k].back.toFixed(1));
assert(R.driverFairway.roll > 10 && R.driverFairway.roll < 32); assert(R.iron7Green.roll > 1 && R.iron7Green.roll < 12); assert(Math.abs(R.wedgeGreen.roll) < 3); assert(R.driverRough.roll < 8); assert(R.spinWedge.back > .5 && R.spinWedge.back < 12);
X.setWeatherPhys(1, 0, 0); const wet = rel(dr, 'fairway').roll; X.setWeatherPhys(0, 0, 0); assert(wet < R.driverFairway.roll * .8, 'wet fairway runs less'); console.log('driver on a wet fairway', wet.toFixed(1), 'yd');
// putting
const putt = (v, x0, y0, pin) => { const b = { x: x0, y: y0, vx: 0, vy: v, vroll: v * X.PUTT.turn, roll: true }; let n = 0, s; while ((s = X.rollStep(b, 1 / 120, 'green', null, pin)) === 'rolling' && n++ < 6000); return { ...b, s }; };
for (const d of [2, 5, 10, 20]) assert(Math.abs(putt(X.puttSpeed(d, .6), 0, 0, null).y - d) < d * .03 + .05, 'putt distance ' + d);
{ const v = 2, b = { x: 0, y: 0, vx: 0, vy: v, roll: true }; while (X.rollStep(b, 1 / 120, 'green', null, null) === 'rolling'); console.log('Stimpmeter reading', (b.y * 3).toFixed(1), 'ft'); assert(Math.abs(b.y * 3 - 10) < .3); }
const pin = { x: 0, y: 3 }, at = (past, off) => putt(X.puttSpeed(3 + past, .6), off, 0, pin);
assert.equal(at(.4, 0).s, 'holed'); assert.equal(at(.3, .03).s, 'holed'); assert.notEqual(at(6, 0).s, 'holed', 'a racing putt goes over the hole');
let lips = 0; for (let k = 0; k < 12; k++) { const o = .05 + k * .0008, r = at(1.2, o), m = at(1.2, -o); if (r.lip) { lips++; assert(r.x < o, 'a lip-out bends towards the hole side'); assert(Math.abs(r.x + m.x) < 1e-6, 'left and right mirror'); } } assert(lips > 0, 'lip-outs happen'); console.log('lip-outs seen in edge putts:', lips, 'of 12');
// same input, same result; and stepping is fixed at 1/120 s in the game, so frame rate cannot change a shot
assert.deepEqual(fly(mk(...dr)), fly(mk(...dr)));
console.log('all flight benchmarks passed');
