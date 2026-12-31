// =====================================================================
// CAREER MODE
// =====================================================================
function CAR_ON() { return !!S.career; }
const TOURS = [
  { n: 'Amateur Series', ic: '🌱', ev: 6, first: 6000, promo: 5, blurb: 'Rising amateurs fighting for a pro card.' },
  { n: 'Challenger Tour', ic: '🥈', ev: 8, first: 40000, promo: 5, blurb: 'The proving ground. Win here to earn a Pro Tour card.' },
  { n: 'Pro Tour', ic: '🥇', ev: 10, first: 250000, promo: 5, blurb: 'Big purses and big names. Finish top 5 to reach the Elite Tour.' },
  { n: 'Elite Tour', ic: '👑', ev: 10, first: 900000, promo: 0, blurb: 'The best on the planet, with the four Grand Slam majors.' },
];
const SCH_COURSES = [
  ['meadow', 'mesa', 'autumn', 'alpine', 'cliffs', 'sakura'],
  ['palm', 'moor', 'autumn', 'sakura', 'cliffs', 'mesa', 'alpine', 'redwood'],
  ['augusta', 'eastlake', 'pebble', 'sawgrass', 'standrews', 'obsidian', 'fjord', 'moor', 'redwood', 'palm'],
  ['augusta', 'standrews', 'pebble', 'sawgrass', 'eastlake', 'obsidian', 'fjord', 'cliffs', 'alpine', 'augusta'],
];
const EV_SUF = ['Open', 'Classic', 'Invitational', 'Championship', 'Cup', 'Trophy', 'Challenge', 'Masters Series'];
const CAR_ARCH = {
  allround: { n: 'All-rounder', ic: '⚖️', d: 'No weaknesses. Balanced across the bag.', a: { pow: 1, spin: 1, acc: 1, touch: 1, rec: 1, shp: 1 } },
  bomber: { n: 'Bomber', ic: '🚀', d: 'Huge distance off the tee. Wilder misses.', a: { pow: 3, spin: 0, acc: 0, touch: 1, rec: 1, shp: 1 } },
  precision: { n: 'Precision', ic: '🎯', d: 'Straight and spinny. Never out of position.', a: { pow: 0, spin: 2, acc: 3, touch: 1, rec: 0, shp: 0 } },
  putter: { n: 'Putter', ic: '⛳', d: 'Cool under pressure with the flat stick.', a: { pow: 0, spin: 1, acc: 1, touch: 3, rec: 1, shp: 0 } },
  scrambler: { n: 'Scrambler', ic: '🌿', d: 'Escapes trouble and shapes shots like a magician.', a: { pow: 1, spin: 1, acc: 0, touch: 0, rec: 3, shp: 1 } },
};
const NATS = ['🇺🇸', '🇬🇧', '🇨🇦', '🇦🇺', '🇮🇪', '🇯🇵', '🇰🇷', '🇸🇪', '🇩🇪', '🇫🇷', '🇪🇸', '🇮🇹', '🇧🇷', '🇲🇽', '🇿🇦', '🇮🇳'];
const SPONS = [
  { id: 'sum', n: 'Summit Bank', ic: '🏦', type: 'top10', k: 3, label: 'Finish in the top 10, 3 times', mult: 1.2 },
  { id: 'nov', n: 'Nova Energy', ic: '⚡', type: 'bird', k: 20, label: 'Make 20 birdies or better', mult: 1.0 },
  { id: 'aer', n: 'Aerowing', ic: '🪽', type: 'win', k: 1, label: 'Win an event', mult: 1.8 },
  { id: 'clb', n: 'Clubhouse Cola', ic: '🥤', type: 'riv', k: 3, label: 'Beat your rival 3 times', mult: 1.1 },
  { id: 'vrt', n: 'Veritas', ic: '🛡', type: 'top5', k: 2, label: 'Finish in the top 5, 2 times', mult: 1.6 },
  { id: 'orb', n: 'Orbit Travel', ic: '✈️', type: 'start', k: 4, label: 'Play 4 events this season', mult: .7 },
];
const PAYF = p => p === 1 ? 1 : p === 2 ? .6 : p === 3 ? .42 : p === 4 ? .32 : p === 5 ? .26 : p <= 10 ? .22 - (p - 6) * .02 : p <= 20 ? .12 - (p - 11) * .008 : .03;
const PTSF = p => p === 1 ? 100 : p === 2 ? 70 : p === 3 ? 55 : p === 4 ? 45 : p === 5 ? 38 : p <= 10 ? 34 - (p - 6) * 3 : p <= 20 ? 18 - (p - 11) : 4;
const fmtM = n => '$' + Math.round(n).toLocaleString();
const gearPrice = it => Math.round(it.cost * 45 / 100) * 100;

const CAR_DL = [{ n: 'Casual', pay: .7, shift: .12 }, { n: 'Amateur', pay: 1, shift: 0 }, { n: 'Competitive', pay: 1.25, shift: -.07 }, { n: 'Tour', pay: 1.6, shift: -.15 }, { n: 'Simulation', pay: 2.2, shift: -.24 }, { n: 'Legend', pay: 3.2, shift: -.34 }];
const carCreep = () => { const C = SAVE.car; return C ? -Math.min(.14, (C.season - 1) * .012 + C.tour * .02) : 0; };
const carShift = () => CAR_DL[carDl()].shift + carCreep();
const carDl = () => (SAVE.car && SAVE.car.dl != null) ? clamp(SAVE.car.dl, 0, 5) : 1;
function carDiffRestore() { if ((S.career || S.rtg || S.daily) && DIFFBK && !S.coop) { Object.assign(DIFF, DIFFBK); DIFFBK = null; syncDiff(); } }
function carNew(name, nat, arch) {
  const C = { name: name || 'Rookie', nat, arch, tour: 0, season: 1, ev: 0, money: 0, earned: 0, pts: 0, lvl: 1, xp: 0, sp: 3, attr: Object.assign({ pow: 0, spin: 0, acc: 0, touch: 0, rec: 0, shp: 0 }, CAR_ARCH[arch].a), wins: 0, starts: 0, top10: 0, best: null, hist: [], std: {}, len: 9, dl: 1, evRes: [], rival: null, h2h: [0, 0], sponsor: null, offers: null, sdone: false, log: [] };
  carSeason(C); return C;
}
function carPool(tour) {
  const by = t => PROS.filter(p => p.t === t).sort((a, b) => b.r - a.r), T = [0, 1, 2, 3].map(by);
  return tour === 0 ? [...T[0], ...T[1].slice(-8)] : tour === 1 ? [...T[1], ...T[0].slice(0, 3), ...T[2].slice(-3)] : tour === 2 ? [...T[2], ...T[1].slice(0, 3), ...T[3].slice(-3)] : [...T[3], ...T[2].slice(0, 12)];
}
function carRating() {
  const C = SAVE.car; if (!C) return 60; const at = Object.values(C.attr).reduce((a, b) => a + b, 0); let g = 0;
  for (const c of CLUBS) { const it = c.item || ITEMS[c.id + ':std']; g += (it.dist || 0) * 6 + (it.spin || 0) * 1.5 + it.fg * 2 + (1 - it.em) * 2; }
  return clamp(Math.round(52 + at * .8 + C.lvl * .6 + g / CLUBS.length * 10), 48, 99);
}
function carSeason(C) {
  const L = SCH_COURSES[C.tour], T = TOURS[C.tour]; C.sched = [];
  for (let i = 0; i < T.ev; i++) {
    const cid = L[(i + C.season * 2) % L.length], c = COURSES.find(x => x.id === cid), major = C.tour === 3 && (i % 3 === 2 || i === T.ev - 1);
    C.sched.push({ i, course: cid, major, name: major ? `Grand Slam · ${c.name}` : `${c.name.split(' ')[0]} ${EV_SUF[(i + C.season) % EV_SUF.length]}` });
  }
  C.ev = 0; C.pts = 0; C.std = {}; C.evRes = []; C.sdone = false; C.h2h = [0, 0];
  const pool = carPool(C.tour), r = carRating(); C.rival = pool.slice().sort((a, b) => Math.abs(a.r - r - 3) - Math.abs(b.r - r - 3))[Math.floor(Math.random() * 3)].id;
  C.sponsor = null; const ids = SPONS.map(s => s.id).sort(() => Math.random() - .5); C.offers = ids.slice(0, 3);
}
const proById = id => PROS[id];
function sponDef(C) { return C.sponsor ? SPONS.find(s => s.id === C.sponsor.id) : null; }
const sponReward = (C, s) => Math.round(TOURS[C.tour].first * 1.4 * s.mult / 100) * 100;
function proRounds(p, holes, shift) {
  const g = () => Math.random() + Math.random() + Math.random() - 1.5, a = p.a || 'allround';
  const sk = proMean(p.r) + shift + g() * (a === 'scrambler' ? .17 : .22);
  return holes.map(h => { const x = sk + g() * (a === 'precision' ? .9 : a === 'scrambler' ? .95 : 1.0) + (h.par === 5 ? (a === 'bomber' ? -.28 : -.18) : h.par === 3 ? (a === 'putter' ? -.04 : .05) : 0) + (a === 'putter' ? -.03 : 0); return clamp(h.par + Math.round(x), h.par - (h.par === 3 ? 1 : 2), h.par + 3); });
}
function carEvent() { const C = SAVE.car; return C && C.sched[C.ev]; }
function carPrize(C, ev, p) { return Math.round(TOURS[C.tour].first * (ev.major ? 2 : 1) * PAYF(p) * CAR_DL[C.dl != null ? C.dl : 1].pay / 100) * 100; }
function carHoles(ev) { const c = COURSES.find(x => x.id === ev.course), n = SAVE.car.len; return c.defs ? c.defs.slice(0, n).map(d => ({ par: d.par })) : Array.from({ length: n }, (_, i) => ({ par: c.pars[i % c.pars.length] })); }
function rankRows(rows) { rows.sort((a, b) => a.r - b.r || (a.you ? -1 : b.you ? 1 : 0)); rows.forEach(r => { r.pos = rows.findIndex(q => q.r === r.r) + 1; r.tie = rows.filter(q => q.r === r.r).length > 1; }); return rows; }
function carPlay() {
  const C = SAVE.car, ev = carEvent(); if (!ev) return;
  const ci = COURSES.findIndex(c => c.id === ev.course); S.mode = 'tour'; S.course = ci; S.career = { ev: C.ev }; if (!DIFFBK) DIFFBK = { ...DIFF }; Object.assign(DIFF, DIFF_PRE[carDl()].v); syncDiff(); $('career').classList.remove('show'); ac(); startRound();
}
function carSim() {
  const C = SAVE.car, ev = carEvent(); if (!ev) return; const hs = carHoles(ev), shift = carShift() + (DIFF_PRE[carDl()].v.prec - 1) * .04;
  const rel = sc => sc.reduce((t, v, i) => t + v - hs[i].par, 0);
  const rows = carPool(C.tour).map(p => ({ n: p.n, c: p.c, id: p.id, r: rel(proRounds(p, hs, shift)) }));
  const my = proRounds({ r: carRating(), a: C.arch }, hs, .04 + (DIFF_PRE[carDl()].v.prec - 1) * .04); rows.push({ n: C.name, c: C.nat, r: rel(my), you: 1 }); rankRows(rows);
  const me = rows.find(r => r.you), res = carFinish(rows, me, my.reduce((t, v, i) => t + (v < hs[i].par ? 1 : 0), 0), true);
  carOpen('home', `<div class="carres"><b>⏩ Simulated · ${me.tie ? 'T' : ''}${me.pos} of ${rows.length}</b>${res}</div>`);
}
// shared by played and simulated events. rows = ranked leaderboard rows, you = your row, bir = birdies made
function carFinish(rows, you, bir, sim) {
  const C = SAVE.car, ev = C.sched[C.ev], p = you.pos, prize = carPrize(C, ev, p), pts = PTSF(p), out = [];
  C.money += prize; C.earned += prize; C.pts += pts; C.starts++; if (p === 1 && !you.tie) C.wins++; if (p <= 10) C.top10++; if (C.best === null || p < C.best) C.best = p;
  rows.forEach(r => { if (!r.you) C.std[r.id] = (C.std[r.id] || 0) + PTSF(r.pos); });
  out.push(`<span>💰 Prize money <b>${fmtM(prize)}</b></span>`, `<span>📈 Tour points <b>+${pts}</b></span>`);
  const rv = rows.find(r => r.id === C.rival);
  if (rv) { if (you.r < rv.r) { C.h2h[0]++; out.push(`<span>🔥 Beat rival ${rv.c} ${rv.n}</span>`); } else if (you.r > rv.r) { C.h2h[1]++; out.push(`<span>😤 Rival ${rv.c} ${rv.n} beat you</span>`); } else out.push(`<span>🤝 Tied your rival ${rv.n}</span>`); }
  const sp = sponDef(C);
  if (sp && !C.sponsor.done) {
    const t = sp.type, add = t === 'top10' ? (p <= 10 ? 1 : 0) : t === 'top5' ? (p <= 5 ? 1 : 0) : t === 'win' ? (p === 1 && !you.tie ? 1 : 0) : t === 'bird' ? bir : t === 'riv' ? (rv && you.r < rv.r ? 1 : 0) : 1;
    C.sponsor.prog += add;
    if (C.sponsor.prog >= sp.k) { C.sponsor.done = true; const bonus = sponReward(C, sp); C.money += bonus; C.earned += bonus; out.push(`<span>🤝 ${sp.n} bonus completed <b>${fmtM(bonus)}</b></span>`); }
  }
  const xp = Math.round(50 + pts * 1.6 + (p === 1 && !you.tie ? 120 : 0) + (ev.major ? 60 : 0)); C.xp += xp; let up = 0;
  while (C.xp >= carNeed(C.lvl)) { C.xp -= carNeed(C.lvl); C.lvl++; C.sp += C.lvl % 5 === 0 ? 2 : 1; up++; }
  out.push(`<span>⭐ +${xp} career XP${up ? ` · <b>Level ${C.lvl}!</b> +${C.lvl % 5 === 0 ? 2 : 1} skill point` : ''}</span>`);
  gainXP(Math.round((sim ? .4 : 1) * (40 + pts * 2.5)));
  C.evRes.push({ pos: p, tie: you.tie, prize, pts, score: you.r, name: ev.name, sim: !!sim });
  C.hist.push({ s: C.season, t: C.tour, name: ev.name, pos: p, prize }); if (C.hist.length > 60) C.hist.shift();
  C.ev++; if (C.ev >= C.sched.length) C.sdone = true;
  saveGame(); return `<div class="carlist">${out.join('')}</div>`;
}
const carNeed = l => 160 + l * 60;
function carRank() { const C = SAVE.car; return 1 + Object.values(C.std).filter(v => v > C.pts).length; }
function carEndSeason() {
  const C = SAVE.car, T = TOURS[C.tour], rank = carRank(); let msg = [`Season ${C.season} · ${T.n} · finished #${rank}`];
  const bonus = rank === 1 ? T.first * 2 : rank <= 3 ? T.first : rank <= 5 ? T.first * .5 : 0; if (bonus) { C.money += bonus; C.earned += bonus; msg.push(`Season bonus ${fmtM(bonus)}`); }
  const sp = sponDef(C); if (sp && !C.sponsor.done) msg.push(`${sp.n} deal expired`);
  if (T.promo && rank <= T.promo && C.tour < 3) { C.tour++; msg.push(`🎉 PROMOTED to the ${TOURS[C.tour].n}!`); } else if (C.tour < 3) msg.push(`Finish top ${T.promo} to move up.`);
  C.season++; carSeason(C); saveGame(); toast(msg.join(' · '), 7000); return msg;
}
