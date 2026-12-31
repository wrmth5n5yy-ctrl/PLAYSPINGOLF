// The physics lives in 00-dyn-1-air.js to 00-dyn-5-shot.js (PLAYSPIN Dynamics). This file opens the game's shared scope.
(() => {
'use strict';
const $ = id => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const RAD = Math.PI / 180, MPH = 0.4889;
const angWrap = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
const store = { get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } } };

// ---------------- difficulty ----------------
const DIFF = { wind: 1, green: 1, lie: 1, prec: 1, sev: 1, pin: 1 };
const DIFF_DEF = [
  { k: 'wind', n: 'Wind', ic: '💨', min: 0, max: 2, tip: 'How hard the wind blows' },
  { k: 'green', n: 'Green speed & slope', ic: '⛳', min: .4, max: 2, tip: 'Faster greens, bigger breaks' },
  { k: 'lie', n: 'Rough & bunker penalty', ic: '🌿', min: .4, max: 2, tip: 'How much bad lies cost you' },
  { k: 'prec', n: 'Swing precision', ic: '🎯', min: .4, max: 2, tip: 'How much mishits spray the ball' },
  { k: 'sev', n: 'Weather severity', ic: '⛈️', min: 0, max: 2, tip: 'Rain, snow and fog effects on play' },
  { k: 'pin', n: 'Pin difficulty', ic: '🚩', min: .4, max: 2, tip: 'Tucked pins near the edge of greens' },
];
const DIFF_PRE = [
  { n: 'Casual', v: { wind: .5, green: .8, lie: .6, prec: .6, sev: .6, pin: .6 } },
  { n: 'Amateur', v: { wind: 1, green: 1, lie: 1, prec: 1, sev: 1, pin: 1 } },
  { n: 'Competitive', v: { wind: 1.25, green: 1.25, lie: 1.25, prec: 1.2, sev: 1.2, pin: 1.3 } },
  { n: 'Tour', v: { wind: 1.75, green: 1.6, lie: 1.7, prec: 1.5, sev: 1.5, pin: 1.7 } },
  { n: 'Simulation', v: { wind: 1.9, green: 1.8, lie: 1.9, prec: 1.7, sev: 1.7, pin: 1.9 } },
  { n: 'Legend', v: { wind: 2, green: 2, lie: 2, prec: 2, sev: 2, pin: 2 } },
];
const diffMult = () => clamp(.55 + .45 * (DIFF.wind + DIFF.green + DIFF.lie + DIFF.prec + DIFF.sev + DIFF.pin) / 6, .5, 2);

// ---------------- data ----------------
const CLUBS = [
  // v = ball speed (yd/s), loft = dynamic loft, la = launch angle, sm = smash factor, aoa = attack angle, spin in rpm
  { id: 'DR', name: 'Driver',  v: 76.34, loft: 13,   la: 11.8, sm: 1.48, aoa: 0,    spin: 2650, wood: true },
  { id: '3W', name: '3 Wood',  v: 71.40, loft: 12.5, la: 10.4, sm: 1.48, aoa: -2,   spin: 3500, wood: true },
  { id: '5I', name: '5 Iron',  v: 63.62, loft: 16,   la: 12.8, sm: 1.41, aoa: -3.4, spin: 5300 },
  { id: '7I', name: '7 Iron',  v: 56.06, loft: 22,   la: 17.2, sm: 1.35, aoa: -4,   spin: 7000 },
  { id: '9I', name: '9 Iron',  v: 48.73, loft: 29,   la: 22.4, sm: 1.28, aoa: -4.6, spin: 8300 },
  { id: 'PW', name: 'P Wedge', v: 42.97, loft: 35,   la: 26.5, sm: 1.23, aoa: -5,   spin: 9000 },
  { id: 'SW', name: 'S Wedge', v: 36.47, loft: 43,   la: 32,   sm: 1.12, aoa: -5.4, spin: 9800 },
  { id: 'PT', name: 'Putter',  v: 10.2, putter: true },
];
const LIES = {
  tee:     { name: 'Tee box',  pow: 1,    err: 1,   spin: 1 },
  fairway: { name: 'Fairway',  pow: 1,    err: 1,   spin: 1 },
  fringe:  { name: 'Fringe',   pow: 1,    err: 1,   spin: 1 },
  green:   { name: 'Green',    pow: 1,    err: 1,   spin: 1 },
  rough:   { name: 'Rough',    pow: 0.86, err: 1.4, spin: 0.55 },
  sand:    { name: 'Bunker',   pow: 0.72, err: 1.5, spin: 0.6 },
};
const PXY = 3;

