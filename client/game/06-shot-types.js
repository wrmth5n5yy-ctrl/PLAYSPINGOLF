// ---------------- Shot types (unlocked by Fairway Pass level) ----------------
const SHOTS = [
  { id: 'std', n: 'Standard', ic: '🏌️', lv: 0, d: 'Your normal swing.' },
  { id: 'punch', n: 'Punch', ic: '👊', lv: 5, loft: .7, spd: .95, spin: .8, err: .9, not: ['PT'], d: 'Low and controlled. Stays under the wind.' },
  { id: 'fade', n: 'Fade', ic: '↪️', lv: 10, side: .38, err: .95, d: 'A controlled left-to-right curve.' },
  { id: 'draw', n: 'Draw', ic: '↩️', lv: 15, side: -.38, err: .95, d: 'A controlled right-to-left curve.' },
  { id: 'knock', n: 'Knockdown', ic: '⬇️', lv: 22, loft: .8, spd: .92, spin: 1.15, err: .8, d: 'Three-quarter swing, lower flight, more spin.' },
  { id: 'bump', n: 'Bump & Run', ic: '🏃', lv: 32, loft: .5, spd: .85, spin: .35, err: .85, only: ['7I', '9I', 'PW', 'SW'], d: 'Low chip that runs out along the ground.' },
  { id: 'flop', n: 'Flop', ic: '🎈', lv: 45, loft: 1.2, spd: .9, spin: 1.3, err: 1.1, only: ['PW', 'SW', '9I'], d: 'Very high and soft. Lands and stops.' },
  { id: 'stinger', n: 'Stinger', ic: '🚀', lv: 60, loft: .72, spd: 1.04, spin: .6, err: .85, only: ['DR', '3W', '5I', '7I'], d: 'Piercing low flight, big roll-out.' },
  { id: 'cutlob', n: 'Cut Lob', ic: '🔪', lv: 90, loft: 1.22, spd: .92, spin: 1.5, side: .22, err: 1.05, only: ['PW', 'SW'], d: 'High, soft and cutting. Sits down fast.' },
  { id: 'sstinger', n: 'Super Stinger', ic: '⚡', lv: 130, loft: .58, spd: 1.1, spin: .42, err: .75, only: ['DR', '3W', '5I'], d: 'A screaming low bullet. Roll for days.' },
  { id: 'thai', n: 'Thai Spinner', ic: '🌀', lv: 190, loft: 1.1, spd: 1.01, spin: 1.55, err: 1, only: ['5I', '7I', '9I', 'PW', 'SW'], d: 'Monster backspin. Bites and spins back.' },
  { id: 'moon', n: 'Moon Ball', ic: '🌙', lv: 250, loft: 1.35, spd: 1.02, spin: .9, err: .95, d: 'Sky-high flight. Lands steep, little roll.' },
  { id: 'rocket', n: 'Rocket', ic: '🛸', lv: 320, loft: .92, spd: 1.14, spin: .8, err: 1.35, only: ['DR', '3W', '5I'], d: 'Maximum distance. Risky if you miss it.' },
  { id: 'tornado', n: 'Tornado Spin', ic: '🌪️', lv: 410, loft: 1.2, spd: 1.06, spin: 1.9, err: 1, only: ['7I', '9I', 'PW', 'SW'], d: 'Wild spin. Check up, or rip back 20 yards.' },
  { id: 'hstinger', n: 'Hyper Stinger', ic: '☄️', lv: 420, loft: .48, spd: 1.17, spin: .34, err: .65, only: ['DR', '3W', '5I'], d: 'Nearly flat. Unbelievable roll.' },
  { id: 'sky', n: 'Skybomb', ic: '🌠', lv: 435, loft: 1.25, spd: 1.1, spin: .9, err: 1, only: ['DR', '3W'], d: 'Towering and long. Wind will move it.' },
  { id: 'laser', n: 'Laser', ic: '🎯', lv: 450, loft: .95, spd: 1.02, spin: 1, err: .35, d: 'Almost no misses. The ultimate shot.' },
];
const shotOk = (s, club) => !club.putter && !(s.only && s.only.indexOf(club.id) < 0);
for (const s of SHOTS) if (s.lv) BP_SPEC[s.lv] = Object.assign(BP_SPEC[s.lv] || {}, { shot: s.id });
const BP = [null];
for (let l = 1; l <= BP_MAX; l++) {
  const r = { lv: l, tok: bpTok(l), items: PASS_ITEMS.filter(p => p.lv === l).map(p => p.slot + ':' + p.kind) };
  const sp = BP_SPEC[l]; if (sp) { if (sp.a) r.attr = sp.a; if (sp.map) r.map = sp.map; if (sp.shot) r.shot = sp.shot; }
  BP.push(r);
}
const PLUS_ITEMS = [
  { lv: 3, slot: '7I', kind: 'ember', name: 'Ember 7 Iron' }, { lv: 6, slot: '9I', kind: 'ember', name: 'Ember 9 Iron' }, { lv: 9, slot: 'PW', kind: 'ember', name: 'Ember P Wedge' }, { lv: 12, slot: 'SW', kind: 'ember', name: 'Ember S Wedge' }, { lv: 24, slot: '5I', kind: 'ember', name: 'Ember 5 Iron' },
  { lv: 15, slot: 'PT', kind: 'royal', name: 'Royal Putter', dist: 0, spin: 0, fg: .4, em: .5, shp: 1, tag: 'Plus · Tour-level roll' },
  { lv: 18, slot: '3W', kind: 'nova', name: 'Nova 3 Wood', dist: .095, spin: .08, fg: .24, em: .78, shp: 1.1, tag: 'Plus · Long and forgiving' },
  { lv: 21, slot: 'DR', kind: 'eclipse', name: 'Eclipse Driver', dist: .11, spin: .1, fg: .3, em: .72, shp: 1.12, tag: 'Plus · Maximum carry' },
  { lv: 30, slot: 'DR', kind: 'crown', name: 'Crown Driver', dist: .13, spin: .24, fg: .36, em: .64, shp: 1.18, tag: 'Plus · The best driver in the game' },
];
{ let i = 0; for (let l = 33; l <= 447; l += 6) PLUS_ITEMS.push(passClub(l, true, i++)); PLUS_ITEMS.push({ lv: 200, slot: 'DR', kind: 'zenith', name: 'Zenith Driver', dist: .18, spin: .3, fg: .42, em: .55, shp: 1.22, tag: 'Plus · Halfway reward' }); PLUS_ITEMS.push({ lv: 400, slot: 'DR', kind: 'infinity', name: 'Infinity Driver', dist: .27, spin: .36, fg: .52, em: .48, shp: 1.28, tag: 'Plus · The ultimate club' }); }
for (const p of PLUS_ITEMS) { const e = { dist: .07, spin: .26, fg: .22, em: .78, shp: 1.12, tag: 'Plus · Ember set' }, it = { id: p.slot + ':' + p.kind, slot: p.slot, kind: p.kind, name: p.name, cost: 0, dist: p.dist ?? e.dist, spin: p.spin ?? e.spin, fg: p.fg ?? e.fg, em: p.em ?? e.em, shp: p.shp ?? e.shp, tag: p.tag || e.tag, plus: p.lv }; ITEMS[it.id] = it; SLOT_ITEMS[p.slot].push(it); }
const PLUS_SPEC = { 5: { a: 'pow' }, 10: { a: 'acc' }, 15: { a: 'spin', map: 'fjord' }, 20: { a: 'touch' }, 25: { a: 'rec' }, 27: { a: 'pow' }, 30: { a: 'shp' } };
for (let l = 44, k = 3; l <= BP_MAX; l += 8, k++) { if (!PLUS_SPEC[l]) PLUS_SPEC[l] = { a: ATTR_IDS[k % 6] }; }
const BPP = [null];
for (let l = 1; l <= BP_MAX; l++) { const r = { lv: l, tok: l <= 30 ? 60 + l * 10 : l % 25 === 0 ? 900 + l * 2 : 70 + Math.round(l * 1.1), items: PLUS_ITEMS.filter(p => p.lv === l).map(p => p.slot + ':' + p.kind) }, sp = PLUS_SPEC[l]; if (sp) { if (sp.a) r.attr = sp.a; if (sp.map) r.map = sp.map; } BPP.push(r); }
const PACKS = [
  { id: 'tok500', name: 'Handful of Tokens', tokens: 500, price: '$0.99' },
  { id: 'tok1400', name: 'Bag of Tokens', tokens: 1400, price: '$2.99', tag: '+12% bonus' },
  { id: 'tok3200', name: 'Bucket of Tokens', tokens: 3200, price: '$5.99', tag: '+30% bonus' },
  { id: 'tok8500', name: 'Barrel of Tokens', tokens: 8500, price: '$12.99', tag: 'Best value · +50%' },
];
const PASSPLUS = { id: 'passplus', price: '$7.99' };
const ATTR_MAX = 10, attrCost = l => Math.round(60 * (1 + l * .5) + 4 * l * l);
function applyBuild() {
  const A = {}, ca = (typeof RTG_ON !== 'undefined' && RTG_ON() && SAVE.rtg) ? SAVE.rtg.attr : (typeof CAR_ON !== 'undefined' && CAR_ON() && SAVE.car) ? SAVE.car.attr : {}; const apx = apparelAttr(); for (const k in SAVE.attr) A[k] = Math.min(18, SAVE.attr[k] + (SAVE.bp.attr[k] || 0) + (ca[k] || 0) + (apx[k] || 0));
  const HD = (typeof HACK_DIST !== 'undefined') ? HACK_DIST() : 1;
  for (const c of CLUBS) {
    const it = ITEMS[SAVE.equip[c.id]] && SAVE.owned[SAVE.equip[c.id]] ? ITEMS[SAVE.equip[c.id]] : ITEMS[c.id + ':std'];
    if (!c.putter) { c.v = c.v0 * (1 + it.dist + .008 * A.pow) * HD; c.spin = c.spin0 * (1 + it.spin + .03 * A.spin); }
    c.em = it.em * Math.max(.55, 1 - .045 * A.acc); c.fg = clamp(it.fg + .035 * A.touch, 0, .75); c.shp = it.shp * (1 + .04 * A.shp); c.item = it;
  }
  calcCarries();
}
applyBuild();

// ---------------- weather & time of day ----------------
const WX = {
  clear: { id: 'clear', n: 'Clear', ic: '☀️', cover: .12, dark: 0, rain: 0, snow: 0, fog: 1, wet: 0, wind: 1, bonus: 1 },
  cloudy: { id: 'cloudy', n: 'Overcast', ic: '☁️', cover: .8, dark: .22, rain: 0, snow: 0, fog: .85, wet: 0, wind: 1.1, bonus: 1 },
  rain: { id: 'rain', n: 'Rain', ic: '🌧️', cover: 1, dark: .42, rain: .65, snow: 0, fog: .5, wet: .75, wind: 1.2, bonus: 1.2 },
  storm: { id: 'storm', n: 'Storm', ic: '⛈️', cover: 1, dark: .68, rain: 1, snow: 0, fog: .38, wet: 1, wind: 1.7, bonus: 1.4, bolt: true },
  fog: { id: 'fog', n: 'Fog', ic: '🌫️', cover: .75, dark: .12, rain: 0, snow: 0, fog: .16, wet: .25, wind: .6, bonus: 1.25 },
  snow: { id: 'snow', n: 'Snow', ic: '❄️', cover: .85, dark: .08, rain: 0, snow: 1, fog: .75, wet: 0, wind: .9, bonus: 1.3 },
};
const WX_IDS = ['clear', 'cloudy', 'rain', 'storm', 'fog', 'snow'];
const WX_W = { northpole: [.45, .3, 0, 0, .05, .2], meadow: [.4, .25, .22, .05, .08, 0], mesa: [.86, .11, .02, .01, 0, 0], cliffs: [.25, .2, .2, .15, .2, 0], alpine: [.3, .2, .05, 0, .1, .35], autumn: [.3, .25, .3, .05, .1, 0] };
const TIMES = {
  day: { id: 'day', n: 'Day', ic: '🌤', sunEl: .74, sunCol: [255, 248, 225], tint: [1, 1, 1], glow: 0, night: 0, fogM: 1 },
  sunrise: { id: 'sunrise', n: 'Sunrise', ic: '🌅', sunEl: .12, sunCol: [255, 205, 150], tint: [1.05, .94, .84], sky: ['#3a5c8c', '#e8a878', '#ffe0b0'], haze: [240, 212, 188], glow: .7, night: 0, fogM: .85 },
  sunset: { id: 'sunset', n: 'Sunset', ic: '🌇', sunEl: .07, sunCol: [255, 170, 90], tint: [1.1, .84, .66], sky: ['#2a4a7a', '#e08a5a', '#ffd49a'], haze: [246, 190, 142], glow: 1, night: 0, fogM: .9 },
  dusk: { id: 'dusk', n: 'Dusk', ic: '🌆', sunEl: -.06, sunCol: [255, 120, 90], tint: [.5, .56, .84], sky: ['#0a1432', '#2b3a72', '#b0708e'], haze: [118, 108, 150], glow: .5, night: 1, fogM: .8 },
};
const TM_IDS = ['sunrise', 'day', 'sunset', 'dusk'];
function pickWx(courseId, rnd) { const w = WX_W[courseId] || WX_W.meadow; let r = rnd() * w.reduce((a, b) => a + b, 0); for (let i = 0; i < w.length; i++) { r -= w[i]; if (r <= 0) return WX_IDS[i]; } return 'clear'; }

