// ---------------- club brands (original) ----------------
const BRANDS = [
  { id: 'aw', n: 'Aerowing', line: 'Vortex 35', col: '#58c4ff', slots: ['DR', '3W'], p: { dist: .085, spin: .02, fg: .2, em: .86, shp: 1.04 }, tag: 'Distance' },
  { id: 'rt', n: 'Rattler', line: 'Venom', col: '#8be04a', slots: ['DR', '3W', '5I', '7I', '9I', 'PW'], p: { dist: .05, spin: .04, fg: .32, em: .7, shp: 1 }, tag: 'Forgiveness' },
  { id: 'vr', n: 'Veritas', line: 'Tour Forged', col: '#e8edf2', slots: ['5I', '7I', '9I', 'PW', 'SW'], p: { dist: .03, spin: .22, fg: .1, em: .88, shp: 1.1 }, tag: 'Precision' },
  { id: 'of', n: 'Obsidian Forge', line: 'Black Label', col: '#9b7bff', slots: ['DR', '5I', '7I', '9I', 'PW', 'SW'], p: { dist: .045, spin: .3, fg: .06, em: .9, shp: 1.18 }, tag: 'Spin + shaping' },
  { id: 'ql', n: 'Quantum Lab', line: 'Mirage', col: '#ffd24a', slots: ['SW', 'PT'], p: { dist: .01, spin: .3, fg: .3, em: .6, shp: 1.06 }, tag: 'Lab-tuned' },
  { id: 'sa', n: 'Saturn', line: 'Ring', col: '#ff8a5a', slots: ['PT'], p: { dist: 0, spin: 0, fg: .38, em: .5, shp: 1 }, tag: 'Smooth roll' },
];
const BTIERS = [{ k: 1, n: 'Core', f: .5, c: 300 }, { k: 2, n: 'Tour', f: .78, c: 520 }, { k: 3, n: 'Elite', f: 1, c: 820 }];
for (const br of BRANDS) for (const sl of br.slots) for (const t of BTIERS) {
  const c = CLUBS.find(x => x.id === sl), pu = !!c.putter, f = t.f, p = br.p;
  const it = { id: sl + ':' + br.id + t.k, slot: sl, kind: br.id + t.k, name: `${br.n} ${br.line} ${t.n} ${c.name}`, cost: Math.round(t.c * SLOTF[sl] / 5) * 5, dist: pu ? 0 : +(p.dist * f).toFixed(4), spin: pu ? 0 : +(p.spin * f).toFixed(4), fg: +(p.fg * f).toFixed(4), em: +(1 - (1 - p.em) * f).toFixed(4), shp: +(1 + (p.shp - 1) * f).toFixed(4), tag: `${br.n} · ${br.tag}`, brand: br.id, tier: t.k };
  ITEMS[it.id] = it; SLOT_ITEMS[sl].push(it);
}
// ---- new club brands (added after the original lineup so Fairway Pass rewards stay the same) ----
const BRANDS2 = [
  { id: 'zn', n: 'Zenith', line: 'Skyline X', col: '#ff5a7a', slots: ['DR', '3W'], p: { dist: .1, spin: 0, fg: .12, em: .93, shp: 1 }, tag: 'Max distance' },
  { id: 'ib', n: 'Ironbark', line: 'Heritage', col: '#c9a36a', slots: ['5I', '7I', '9I', 'PW'], p: { dist: .04, spin: .14, fg: .26, em: .78, shp: 1.05 }, tag: 'Balanced irons' },
  { id: 'hx', n: 'Helix', line: 'Torque', col: '#ff6fd8', slots: ['DR', '3W', '5I', '7I'], p: { dist: .06, spin: .1, fg: .18, em: .82, shp: 1.12 }, tag: 'Workable all-rounder' },
  { id: 'cs', n: 'Cascade', line: 'Flow', col: '#4ad6c4', slots: ['PW', 'SW', 'PT'], p: { dist: .01, spin: .26, fg: .22, em: .7, shp: 1.1 }, tag: 'Short game' },
];
for (const br of BRANDS2) for (const sl of br.slots) for (const t of BTIERS) {
  const c = CLUBS.find(x => x.id === sl), pu = !!c.putter, f = t.f, p = br.p;
  const it = { id: sl + ':' + br.id + t.k, slot: sl, kind: br.id + t.k, name: `${br.n} ${br.line} ${t.n} ${c.name}`, cost: Math.round(t.c * SLOTF[sl] / 5) * 5, dist: pu ? 0 : +(p.dist * f).toFixed(4), spin: pu ? 0 : +(p.spin * f).toFixed(4), fg: +(p.fg * f).toFixed(4), em: +(1 - (1 - p.em) * f).toFixed(4), shp: +(1 + (p.shp - 1) * f).toFixed(4), tag: `${br.n} · ${br.tag}`, brand: br.id, tier: t.k };
  ITEMS[it.id] = it; SLOT_ITEMS[sl].push(it);
}
const ALLBR = BRANDS.concat(BRANDS2);
// ---- apparel: Peter Millar collection (name only, no logos). Each piece adds +1 to a golfer attribute; a full five-piece kit adds a bonus ----
const AP_SLOTS = [['hat', '🧢', 'Headwear'], ['polo', '👕', 'Tops'], ['pants', '👖', 'Bottoms'], ['shoes', '👟', 'Shoes'], ['glove', '🧤', 'Glove']];
const APPAREL = [
  { id: 'ap:hat1', slot: 'hat', n: 'Peter Millar Tour Cap · Navy', c: '#1d3557', c2: '#ffffff', cost: 180, b: { acc: 1 } },
  { id: 'ap:hat2', slot: 'hat', n: 'Peter Millar Featherweight Visor · White', c: '#f4f1ea', c2: '#1d3557', cost: 160, b: { rec: 1 }, kind: 'visor' },
  { id: 'ap:hat3', slot: 'hat', n: 'Peter Millar Crown Bucket Hat · Sage', c: '#8aa57a', c2: '#f4f1ea', cost: 320, b: { acc: 1, rec: 1 }, kind: 'bucket' },
  { id: 'ap:polo1', slot: 'polo', n: 'Peter Millar Crown Sport Polo · Navy', c: '#1d3557', c2: '#ffffff', cost: 260, b: { pow: 1 } },
  { id: 'ap:polo2', slot: 'polo', n: 'Peter Millar Crown Sport Polo · Cardinal', c: '#b3202e', c2: '#ffffff', cost: 260, b: { touch: 1 } },
  { id: 'ap:polo3', slot: 'polo', n: 'Peter Millar Perth Stripe Polo · Fairway', c: '#2e7d4f', c2: '#f4f1ea', cost: 340, b: { pow: 1, touch: 1 }, pat: 'stripe' },
  { id: 'ap:polo4', slot: 'polo', n: 'Peter Millar Tour-Fit Quarter-Zip · Charcoal', c: '#3a3f47', c2: '#9aa4b0', cost: 520, b: { pow: 1, acc: 1 }, pat: 'zip' },
  { id: 'ap:pants1', slot: 'pants', n: 'Peter Millar Performance Trouser · Khaki', c: '#c8b68c', c2: '#a8966a', cost: 240, b: { touch: 1 } },
  { id: 'ap:pants2', slot: 'pants', n: 'Peter Millar Performance Trouser · Navy', c: '#22304a', c2: '#101a2e', cost: 240, b: { acc: 1 } },
  { id: 'ap:pants3', slot: 'pants', n: 'Peter Millar Tour Short · Stone', c: '#d9d2c0', c2: '#b9b09a', cost: 200, b: { rec: 1 } },
  { id: 'ap:shoes1', slot: 'shoes', n: 'Peter Millar Cruiser Spikeless · White', c: '#f4f1ea', c2: '#1d3557', cost: 280, b: { pow: 1 } },
  { id: 'ap:shoes2', slot: 'shoes', n: 'Peter Millar Tour Saddle · Tan', c: '#b98a55', c2: '#f4f1ea', cost: 420, b: { acc: 1, touch: 1 } },
  { id: 'ap:glove1', slot: 'glove', n: 'Peter Millar Cabretta Glove · White', c: '#fbfaf6', c2: '#d0cbbd', cost: 150, b: { spin: 1 } },
  { id: 'ap:xhat', slot: 'hat', n: 'Holiday Pom Beanie · Red & White', c: '#c62828', c2: '#ffffff', cost: 150, b: { rec: 1 }, xmas: 1 },
  { id: 'ap:xpolo', slot: 'polo', n: 'Holiday Sweater Quarter-Zip · Evergreen', c: '#1f6b3a', c2: '#c62828', cost: 300, b: { pow: 1, touch: 1 }, pat: 'stripe', xmas: 1 },
  { id: 'ap:xglove', slot: 'glove', n: 'Candy Cane Glove', c: '#ffffff', c2: '#d32f2f', cost: 180, b: { spin: 1 }, xmas: 1 },
  { id: 'ap:glove2', slot: 'glove', n: 'Peter Millar Tour Glove · Black', c: '#1c1c1f', c2: '#3a3a40', cost: 260, b: { shp: 1 } },
];
const SKIN_TONES = [['Fair', '#e6b99c', [1, 1, 1]], ['Light', '#d6a184', [.94, .86, .8]], ['Medium', '#b98262', [.8, .66, .55]], ['Tan', '#946246', [.66, .5, .4]], ['Deep', '#62412e', [.46, .33, .26]]];
const APPAREL_BY = {}; APPAREL.forEach(a => { APPAREL_BY[a.id] = a; });
const KIT_BONUS = { acc: 1, touch: 1 };
const apparelAttr = () => { const A = {}, w = SAVE.wear || {}; let n = 0; for (const [sl] of AP_SLOTS) { const it = APPAREL_BY[w[sl]]; if (it && SAVE.owned[it.id]) { n++; for (const k in it.b) A[k] = (A[k] || 0) + it.b[k]; } } if (n === AP_SLOTS.length) for (const k in KIT_BONUS) A[k] = (A[k] || 0) + KIT_BONUS[k]; return A; };
// ---------------- original pro golfers ----------------
// n: name, c: country flag, r: rating (55-99), a: archetype, t: tour tier (0 amateur .. 3 elite)
const PROS = [
  ['Marcus Hale', '🇺🇸', 99, 'allround', 3], ['Declan Rourke', '🇮🇪', 97, 'precision', 3], ['Ivan Kowal', '🇵🇱', 96, 'bomber', 3], ['Santiago Reyes', '🇪🇸', 95, 'putter', 3], ['Kenji Aoyama', '🇯🇵', 95, 'precision', 3], ['Anders Voss', '🇸🇪', 94, 'allround', 3], ['Theo Whitlock', '🇬🇧', 94, 'scrambler', 3], ['Mateo Lombardi', '🇮🇹', 93, 'bomber', 3],
  ['Caleb Wren', '🇺🇸', 90, 'allround', 2], ['Liam Fitzgerald', '🇦🇺', 89, 'putter', 2], ['Hugo Beaumont', '🇫🇷', 89, 'precision', 2], ['Rafael Duarte', '🇵🇹', 88, 'scrambler', 2], ['Ethan Strauss', '🇩🇪', 88, 'bomber', 2], ['Noah Kingsley', '🇨🇦', 87, 'allround', 2], ['Dante Moretti', '🇮🇹', 87, 'putter', 2], ['Jun Park', '🇰🇷', 86, 'precision', 2], ['Oskar Lindgren', '🇸🇪', 86, 'allround', 2], ['Tobias Brandt', '🇩🇪', 85, 'bomber', 2], ['Cole Ramsey', '🇺🇸', 85, 'scrambler', 2], ['Sebastián Ortiz', '🇨🇴', 84, 'putter', 2], ['Finn Harrow', '🇳🇿', 84, 'allround', 2], ['Axel Moreau', '🇫🇷', 83, 'precision', 2],
  ['Jasper Thorne', '🇺🇸', 78, 'allround', 1], ['Mikael Strand', '🇳🇴', 77, 'bomber', 1], ['Leo Castellano', '🇦🇷', 77, 'putter', 1], ['Ryo Matsuda', '🇯🇵', 76, 'precision', 1], ['Gareth Pryce', '🇬🇧', 75, 'scrambler', 1], ['Arjun Nair', '🇮🇳', 75, 'allround', 1], ['Pieter de Vries', '🇿🇦', 74, 'bomber', 1], ['Lucas Ferreira', '🇧🇷', 74, 'putter', 1], ['Hans Keller', '🇨🇭', 73, 'precision', 1], ['Dylan Mackay', '🇬🇧', 72, 'scrambler', 1], ['Tomás Herrera', '🇲🇽', 72, 'allround', 1], ['Callum Brodie', '🇬🇧', 71, 'bomber', 1], ['Nils Ekdahl', '🇸🇪', 70, 'putter', 1], ['Owen Riley', '🇺🇸', 70, 'allround', 1],
  ['Sam Calder', '🇺🇸', 66, 'allround', 0], ['Jake Pruitt', '🇺🇸', 65, 'bomber', 0], ['Eli Winters', '🇨🇦', 64, 'putter', 0], ['Mason Doyle', '🇮🇪', 63, 'scrambler', 0], ['Rhys Pollard', '🇬🇧', 62, 'allround', 0], ['Kai Tanner', '🇦🇺', 61, 'precision', 0], ['Wes Larkin', '🇺🇸', 60, 'bomber', 0], ['Joel Baptiste', '🇫🇷', 59, 'putter', 0], ['Nate Okoro', '🇳🇬', 58, 'allround', 0], ['Dev Malhotra', '🇮🇳', 57, 'scrambler', 0], ['Hank Delgado', '🇲🇽', 56, 'bomber', 0], ['Pip Calloway-Reed', '🇬🇧', 55, 'allround', 0],
].map(([n, c, r, a, t], i) => ({ id: i, n, c, r, a, t }));
const ARCH = { allround: ['All-rounder', '⚖️'], bomber: ['Bomber', '🚀'], precision: ['Precision', '🎯'], putter: ['Putter', '⛳'], scrambler: ['Scrambler', '🌿'] };
