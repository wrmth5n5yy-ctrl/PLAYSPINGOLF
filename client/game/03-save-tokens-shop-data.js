// ---------------- save, tokens, shop data ----------------
const SAVE0 = { tokens: 150, owned: {}, equip: {}, attr: { pow: 0, spin: 0, acc: 0, touch: 0, rec: 0, shp: 0 }, earned: 0, uid: '', courses: {}, paid: {}, bp: { xp: 0, lv: 0, maps: {}, attr: {}, plus: false, plusLv: 0 }, car: null, rtg: null, wear: {}, look: { skin: 1 } };
const SAVE = Object.assign({}, SAVE0, store.get('sg3:save', {}));
SAVE.bp = Object.assign({ xp: 0, lv: 0, maps: {}, attr: {}, plus: false, plusLv: 0 }, SAVE.bp || {}); SAVE.courses = SAVE.courses || {}; SAVE.wear = SAVE.wear || {}; SAVE.look = SAVE.look || { skin: 1 }; SAVE.paid = SAVE.paid || {};
if (!SAVE.uid) SAVE.uid = 'p' + Array.from({ length: 18 }, () => 'abcdefghjkmnpqrstuvwxyz23456789'[Math.random() * 31 | 0]).join('');
SAVE.attr = Object.assign({}, SAVE0.attr, SAVE.attr || {}); SAVE.owned = SAVE.owned || {}; SAVE.equip = SAVE.equip || {};
const saveGame = () => store.set('sg3:save', SAVE);
if (!store.get('sg3:save', null) || store.get('sg3:save', {}).uid !== SAVE.uid) saveGame(); // keep a brand-new Player ID across reloads
const KINDS = [
  { k: 'std', n: '', cost: 0, dist: 0, spin: 0, fg: 0, em: 1, shp: 1, tag: 'Standard issue' },
  { k: 'pro', n: 'Pro Series', cost: 110, dist: .016, spin: .06, fg: .08, em: .94, shp: 1.04, tag: 'Balanced upgrade' },
  { k: 'long', n: 'Rocket', cost: 240, dist: .05, spin: -.04, fg: 0, em: 1.04, shp: 1, tag: 'Distance' },
  { k: 'spin', n: 'Spin Doctor', cost: 240, dist: .008, spin: .3, fg: .04, em: .96, shp: 1.18, tag: 'Spin' },
  { k: 'forg', n: 'Forgiver', cost: 240, dist: .012, spin: .04, fg: .3, em: .7, shp: 1, tag: 'Forgiveness' },
  { k: 'leg', n: 'Legend', cost: 640, dist: .06, spin: .22, fg: .22, em: .8, shp: 1.12, tag: 'Best of everything' },
];
const PKINDS = [
  { k: 'std', n: '', cost: 0, dist: 0, spin: 0, fg: 0, em: 1, shp: 1, tag: 'Standard issue' },
  { k: 'blade', n: 'Blade', cost: 90, dist: 0, spin: 0, fg: .04, em: .8, shp: 1, tag: 'Precision' },
  { k: 'mallet', n: 'Mallet', cost: 180, dist: 0, spin: 0, fg: .28, em: .88, shp: 1, tag: 'Forgiveness' },
  { k: 'leg', n: 'Legend', cost: 520, dist: 0, spin: 0, fg: .24, em: .62, shp: 1, tag: 'Best of everything' },
];
const SLOTF = { DR: 1.5, '3W': 1.2, '5I': 1, '7I': 1, '9I': .95, PW: .9, SW: .9, PT: .8 };
const ITEMS = {}, SLOT_ITEMS = {};
for (const c of CLUBS) {
  SLOT_ITEMS[c.id] = [];
  for (const k of (c.putter ? PKINDS : KINDS)) {
    const it = { id: c.id + ':' + k.k, slot: c.id, kind: k.k, name: k.k === 'std' ? 'Standard ' + c.name : k.n + ' ' + c.name, cost: Math.round(k.cost * SLOTF[c.id] / 5) * 5, dist: k.dist, spin: k.spin, fg: k.fg, em: k.em, shp: k.shp, tag: k.tag };
    ITEMS[it.id] = it; SLOT_ITEMS[c.id].push(it); if (k.k === 'std') SAVE.owned[it.id] = true;
  }
  c.v0 = c.v; c.spin0 = c.spin;
}
const ATTRS = [
  { id: 'pow', name: 'Power', ic: '💪', desc: 'Club-head speed. Every club flies farther.', fx: l => `+${(l * .8).toFixed(1)}% club speed` },
  { id: 'spin', name: 'Spin Control', ic: '🌀', desc: 'More backspin on every iron and wedge.', fx: l => `+${l * 3}% spin` },
  { id: 'acc', name: 'Accuracy', ic: '🎯', desc: 'Smaller face errors, straighter misses.', fx: l => `-${Math.round(Math.min(.45, l * .045) * 100)}% face error` },
  { id: 'touch', name: 'Tempo', ic: '⏱', desc: 'Poor timing costs less distance.', fx: l => `+${Math.round(l * 3.5)}% timing forgiveness` },
  { id: 'rec', name: 'Recovery', ic: '🌿', desc: 'Rough and bunkers hurt less.', fx: l => `-${Math.round(Math.min(.6, l * .06) * 100)}% lie penalty` },
  { id: 'shp', name: 'Shot Shaping', ic: '↪', desc: 'Draws and fades bend further.', fx: l => `+${l * 4}% side spin` },
];
