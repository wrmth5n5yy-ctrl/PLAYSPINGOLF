// ---------------- Fairway Pass (400 tiers) ----------------
const BP_MAX = 450, bpNeed = l => Math.round(120 + 400 * (1 - Math.exp(-l / 25)) + l * 1.2);
const PBIAS = { aw: { dist: 1.2, spin: .6, fg: 1, em: 1 }, rt: { dist: .85, spin: .8, fg: 1.25, em: .9 }, vr: { dist: .9, spin: 1.25, fg: .85, em: 1.1 }, of: { dist: 1, spin: 1.3, fg: .7, em: 1.15 }, ql: { dist: .8, spin: 1.2, fg: 1.1, em: 1 }, sa: { dist: 0, spin: 0, fg: 1.2, em: .95 } };
const PASS_ITEMS = [
  { lv: 5, slot: 'DR', kind: 'storm', name: 'Stormcaller Driver', dist: .075, spin: .08, fg: .14, em: .86, shp: 1.06, tag: 'Pass · Distance + forgiveness' },
  { lv: 10, slot: 'SW', kind: 'viper', name: 'Viper Sand Wedge', dist: .02, spin: .42, fg: .18, em: .86, shp: 1.2, tag: 'Pass · Maximum spin' },
  { lv: 15, slot: 'PT', kind: 'aurora', name: 'Aurora Putter', dist: 0, spin: 0, fg: .34, em: .56, shp: 1, tag: 'Pass · Silky roll' },
  { lv: 20, slot: '3W', kind: 'comet', name: 'Comet 3 Wood', dist: .08, spin: .06, fg: .2, em: .82, shp: 1.08, tag: 'Pass · Long and straight' },
  { lv: 25, slot: '5I', kind: 'phx', name: 'Phoenix 5 Iron', dist: .06, spin: .22, fg: .24, em: .8, shp: 1.12, tag: 'Pass · Phoenix irons' },
  { lv: 25, slot: '7I', kind: 'phx', name: 'Phoenix 7 Iron', dist: .06, spin: .22, fg: .24, em: .8, shp: 1.12, tag: 'Pass · Phoenix irons' },
  { lv: 25, slot: '9I', kind: 'phx', name: 'Phoenix 9 Iron', dist: .06, spin: .22, fg: .24, em: .8, shp: 1.12, tag: 'Pass · Phoenix irons' },
  { lv: 25, slot: 'PW', kind: 'phx', name: 'Phoenix P Wedge', dist: .06, spin: .22, fg: .24, em: .8, shp: 1.12, tag: 'Pass · Phoenix irons' },
  { lv: 30, slot: 'DR', kind: 'ace', name: 'Ace Driver', dist: .1, spin: .2, fg: .32, em: .7, shp: 1.14, tag: 'Pass · Best of everything' },
];
// levels 31-400: a brand-exclusive club every 6 levels, rotating slots and brands, getting stronger as you climb
const PSLOTS = ['DR', '5I', 'PT', '3W', 'SW', '7I', 'PW', '9I'], PSERIES = ['Prototype', 'Tour Edition', 'Limited', 'Championship', 'Signature', 'Heritage', 'Apex', 'Mythic', 'Eternal', 'Celestial', 'Cosmic', 'Infinity', 'Legend', 'Immortal', 'Ascended', 'Divine', 'Supreme'];
function passClub(l, plus, i) {
  const br = BRANDS.filter(b => b.id !== 'sa' || true)[(i * 2 + (plus ? 3 : 0)) % BRANDS.length];
  let slot = PSLOTS[(i + (plus ? 4 : 0)) % PSLOTS.length]; if (!br.slots.includes(slot)) slot = br.slots[(i + (plus ? 1 : 0)) % br.slots.length];
  const c = CLUBS.find(x => x.id === slot), pu = !!c.putter, s = clamp((l - 30) / 170, 0, 1.7) * (plus ? 1.08 : 1), bi = PBIAS[br.id], ser = PSERIES[Math.min(PSERIES.length - 1, Math.floor((l - 30) / 22))];
  return { lv: l, slot, kind: `${br.id}p${l}${plus ? 'x' : ''}`, name: `${br.n} ${ser} ${c.name}`, dist: pu ? 0 : +(lerp(.045, .15, s) * bi.dist).toFixed(4), spin: pu ? 0 : +(lerp(.06, .26, s) * bi.spin).toFixed(4), fg: +(lerp(.12, .38, s) * bi.fg).toFixed(4), em: +clamp(lerp(.9, .6, s) * bi.em, .5, 1).toFixed(4), shp: +lerp(1.05, 1.18, s).toFixed(3), tag: `${plus ? 'Plus' : 'Pass'} · ${br.n} ${ser}` };
}
{ let i = 0; for (let l = 36; l <= 444; l += 6) { const p = passClub(l, false, i++); PASS_ITEMS.push(p); } PASS_ITEMS.push({ lv: 450, slot: 'DR', kind: 'omega', name: 'Omega Driver', dist: .22, spin: .34, fg: .48, em: .5, shp: 1.26, tag: 'Pass · The final reward' }); PASS_ITEMS.push({ lv: 200, slot: 'DR', kind: 'myth', name: 'Mythic Driver', dist: .16, spin: .28, fg: .4, em: .58, shp: 1.2, tag: 'Pass · Halfway reward' }); PASS_ITEMS.push({ lv: 400, slot: 'DR', kind: 'eternal', name: 'Eternal Driver', dist: .24, spin: .34, fg: .5, em: .5, shp: 1.26, tag: 'Pass · The true final reward' }); }
for (const p of PASS_ITEMS) { const it = { id: p.slot + ':' + p.kind, slot: p.slot, kind: p.kind, name: p.name, cost: 0, dist: p.dist, spin: p.spin, fg: p.fg, em: p.em, shp: p.shp, tag: p.tag, bp: p.lv }; ITEMS[it.id] = it; SLOT_ITEMS[p.slot].push(it); }
const ATTR_IDS = ['pow', 'acc', 'spin', 'touch', 'rec', 'shp'];
const BP_SPEC = { 3: { a: 'pow' }, 7: { a: 'acc' }, 14: { a: 'spin' }, 17: { a: 'touch' }, 22: { a: 'rec' }, 27: { a: 'shp' }, 12: { map: 'sakura' }, 24: { map: 'obsidian' }, 30: { a: 'pow' } };
for (let l = 40, k = 0; l <= BP_MAX; l += 8, k++) { if (!BP_SPEC[l]) BP_SPEC[l] = { a: ATTR_IDS[k % 6] }; }
const bpTok = l => l <= 30 ? (l % 5 === 0 ? 150 + l * 4 : 40 + l * 6) : l % 25 === 0 ? 600 + l * 2 : l % 10 === 0 ? 220 + l : l % 5 === 0 ? 120 + Math.round(l * .5) : 40 + Math.round(l * .4);
