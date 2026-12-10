// =====================================================================
// ROAD TO GLORY: high school (GHSA Region 7, Class 5A) -> recruiting -> Power 4 college -> pro
// School strength numbers are in-game estimates, not official rankings.
// =====================================================================
const RTG_HS7 = [
  { id: 'villa', n: 'Villa Rica', m: 'Wildcats', g: 57, code: 'VIL' },
  { id: 'allat', n: 'Allatoona', m: 'Buccaneers', g: 58, code: 'ALL' },
  { id: 'carte', n: 'Cartersville', m: 'Purple Hurricanes', g: 60, code: 'CAR' },
  { id: 'cass', n: 'Cass', m: 'Colonels', g: 54, code: 'CAS' },
  { id: 'cedar', n: 'Cedartown', m: 'Bulldogs', g: 52, code: 'CED' },
  { id: 'dalto', n: 'Dalton', m: 'Catamounts', g: 59, code: 'DAL' },
  { id: 'woodl', n: 'Woodland', m: 'Wildcats', g: 56, code: 'WOO' },
].map(s => Object.assign(s, { reg: 7 }));
// GHSA Class 5A regions for 2026-28 (school names only, no logos); strengths are made up
const RTG_REGS = {
  1: 'Benedictine,Evans,Groves,Jenkins,Richmond Academy,Statesboro,Ware County,Wayne County',
  2: "Eagle's Landing,Jones County,Locust Grove,Ola,Perry,Union Grove,Warner Robins",
  3: "Banneker,Central-Carrollton,Griffin,Harris County,LaGrange,Lithia Springs,Starr's Mill,Whitewater",
  4: "Arabia Mountain,Drew,Dutchtown,Eastside,Forest Park,Jonesboro,M.L. King,Mundy's Mill,Stockbridge",
  5: 'Cross Keys,Druid Hills,Jackson-Atlanta,Lithonia,Mays,Southwest DeKalb,Tucker',
  6: 'Blessed Trinity,Cambridge,Centennial,Chattahoochee,Marist,Northview,Sprayberry,St. Pius X',
  8: 'East Forsyth,Flowery Branch,Jefferson,Johnson,Gainesville,Madison County,North Oconee,Winder-Barrow',
};
const RTG_HS = RTG_HS7.concat([].concat(...Object.entries(RTG_REGS).map(([r, l]) => l.split(',').map((n, i) => ({ id: 'h' + r + '_' + i, n, m: '', g: 50 + Math.round((((n.length * 7 + i * 13 + +r * 5) % 17) / 16) * 11), code: n.replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase(), reg: +r })))));
const RTG_REGN = [1, 2, 3, 4, 5, 6, 7, 8];
const rtgReg = R => rtgSch(R.hs).reg;
const rtgRegion = r => RTG_HS.filter(s => s.reg === r);
const RTG_CONFS = ['SEC', 'Big Ten', 'Big 12', 'ACC']; // Power 4; other conferences are added below
const RTG_COLLEGES = ('Alabama|SEC|76|ALA;Arkansas|SEC|77|ARK;Auburn|SEC|80|AUB;Florida|SEC|79|FLA;Georgia|SEC|78|UGA;Kentucky|SEC|68|UK;LSU|SEC|78|LSU;Mississippi State|SEC|70|MSST;Missouri|SEC|68|MIZ;Oklahoma|SEC|73|OU;Ole Miss|SEC|74|MISS;South Carolina|SEC|70|SC;Tennessee|SEC|74|TENN;Texas|SEC|82|TEX;Texas A&M|SEC|73|TAMU;Vanderbilt|SEC|81|VAN;'
  + 'Illinois|Big Ten|78|ILL;Indiana|Big Ten|66|IND;Iowa|Big Ten|64|IOWA;Maryland|Big Ten|62|MD;Michigan|Big Ten|70|MICH;Michigan State|Big Ten|66|MSU;Minnesota|Big Ten|62|MINN;Nebraska|Big Ten|62|NEB;Northwestern|Big Ten|72|NW;Ohio State|Big Ten|70|OSU;Oregon|Big Ten|78|ORE;Penn State|Big Ten|63|PSU;Purdue|Big Ten|70|PUR;Rutgers|Big Ten|58|RUT;UCLA|Big Ten|74|UCLA;USC|Big Ten|74|USC;Washington|Big Ten|68|WASH;Wisconsin|Big Ten|62|WIS;'
  + 'Arizona|Big 12|72|ARIZ;Arizona State|Big 12|81|ASU;Baylor|Big 12|74|BAY;BYU|Big 12|70|BYU;Cincinnati|Big 12|58|CIN;Colorado|Big 12|62|COL;Houston|Big 12|72|HOU;Iowa State|Big 12|60|ISU;Kansas|Big 12|62|KU;Kansas State|Big 12|62|KSU;Oklahoma State|Big 12|84|OKST;TCU|Big 12|75|TCU;Texas Tech|Big 12|80|TTU;UCF|Big 12|66|UCF;Utah|Big 12|60|UTAH;West Virginia|Big 12|60|WVU;'
  + 'Boston College|ACC|62|BC;California|ACC|68|CAL;Clemson|ACC|76|CLEM;Duke|ACC|74|DUKE;Florida State|ACC|80|FSU;Georgia Tech|ACC|82|GT;Louisville|ACC|68|LOU;Miami|ACC|70|MIA;NC State|ACC|70|NCST;North Carolina|ACC|76|UNC;Notre Dame|ACC|70|ND;Pitt|ACC|60|PITT;SMU|ACC|64|SMU;Stanford|ACC|80|STAN;Syracuse|ACC|56|SYR;Virginia|ACC|75|UVA;Virginia Tech|ACC|66|VT;Wake Forest|ACC|78|WAKE')
  .split(';').map(s => { const [n, conf, g, code] = s.split('|'); return { id: 'c_' + code, n, conf, g: +g, code, tier: 'Power 4', div: 'D1' }; });
// More programs (2026-27 conference line-ups). Strength numbers are in-game estimates, not rankings.
const RTG_MORE = [
  ['Mid-major', 'D1', 'UAC', 'West Georgia|58|UWG;Abilene Christian|56|ACU;Austin Peay|55|APSU;Central Arkansas|61|UCA;Eastern Kentucky|60|EKU;Little Rock|58|UALR;North Alabama|57|UNA;Tarleton State|55|TAR;UT Arlington|57|UTA'],
  ['Mid-major', 'D1', 'ASUN', 'FGCU|63|FGCU;Stetson|61|STET;Lipscomb|59|LIP;North Florida|60|UNF;Jacksonville|56|JU;Bellarmine|52|BELL;Queens|52|QU'],
  ['Mid-major', 'D1', 'Sun Belt', 'App State|58|APP;Arkansas State|66|ARST;Coastal Carolina|64|CCU;Georgia Southern|65|GASO;Georgia State|60|GSU;James Madison|58|JMU;Louisiana|61|ULL;Marshall|56|MRSH;Old Dominion|57|ODU;South Alabama|62|USA;Southern Miss|63|USM;Texas State|59|TXST;Troy|59|TROY;ULM|58|ULM'],
  ['Mid-major', 'D1', 'SoCon', 'Chattanooga|63|UTC;ETSU|62|ETSU;Furman|62|FUR;Mercer|60|MER;Samford|56|SAM;UNC Greensboro|59|UNCG;Western Carolina|55|WCU;Wofford|55|WOF;Tennessee Tech|54|TTU2'],
  ['Division II', 'D2', 'Peach Belt', 'North Georgia|56|UNG;Georgia Southwestern|56|GSW;Columbus State|55|CSU;USC Aiken|54|USCA;Lander|52|LAN;USC Beaufort|51|USCB;Georgia College|50|GCSU;Flagler|48|FLAG'],
  ['Division II', 'D2', 'Gulf South', 'West Florida|55|UWF;Lee|54|LEE;Valdosta State|52|VSU;West Alabama|50|UWA;Delta State|51|DSU;Montevallo|49|MONT;Union|48|UU;Mississippi College|47|MC'],
];
RTG_MORE.forEach(([tier, div, conf, l]) => l.split(';').forEach(x => { const [n, g, code] = x.split('|'); RTG_COLLEGES.push({ id: 'c_' + code, n, conf, g: +g, code: code.replace(/\d/g, ''), tier, div }); }));
const RTG_TIERS = ['Power 4', 'Mid-major', 'Division II'];
const RTG_ALLCONF = [...new Set(RTG_COLLEGES.map(s => s.conf))];
const rtgMatch = (s, f) => f === 'All' || s.tier === f || s.conf === f;
const rtgSameDiv = (a, b) => (a.div || 'D1') === (b.div || 'D1');
const RTG_ALL = RTG_HS.concat(RTG_COLLEGES);
const rtgSch = id => RTG_ALL.find(s => s.id === id);
const RFN = 'Jake Cole Mason Tyler Brady Chase Hunter Logan Wyatt Colton Dylan Garrett Reid Trey Cooper Brett Austin Carson Landon Grant Ty Jordan Parker Bryce Sawyer Eli Miles Owen Gavin Seth Blake Jace Rhett Nolan Drew Ben Cal Zane Luke Ross'.split(' ');
const RLN = 'Whitfield Mercer Hargrove Tillman Radcliffe Bishop Calloway Dunning Ellison Fairley Gentry Holcomb Ivey Jessup Kimbrell Langley Mabry Nash Overton Pruitt Quarles Rainey Sutter Thorne Upshaw Vickers Waddell Yancey Zeller Abbott Beckett Crane Dalton Ewing Foley Garner Hobbs Ingram Keller Lowry'.split(' ');
const hsh = s => { let h = 2166136261; s = String(s); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
const rnd01 = s => hsh(s) / 4294967296;
const RTG_ARCH = ['allround', 'bomber', 'precision', 'putter', 'scrambler'];
const RTG_HSC = ['meadow', 'autumn', 'mesa', 'alpine', 'sakura', 'meadow'];
const RTG_COLC = ['palm', 'moor', 'redwood', 'autumn', 'sakura', 'cliffs', 'mesa', 'alpine'];
const RTG_BIGC = ['augusta', 'eastlake', 'pebble', 'sawgrass', 'standrews', 'obsidian'];
const RTG_YR = ['Freshman', 'Sophomore', 'Junior', 'Senior'];
function RTG_ON() { return !!S.rtg; }
const RT = () => SAVE.rtg;
const rtgIsHS = R => R.stage === 'hs';
const rtgMine = R => rtgIsHS(R) ? R.hs : R.school;
const rtgAbs = R => (rtgIsHS(R) ? 0 : 4) + R.yr;
function rtgRating(R) {
  R = R || SAVE.rtg; if (!R) return 50; const at = Object.values(R.attr).reduce((a, b) => a + b, 0); let g = 0;
  for (const c of CLUBS) { const it = c.item || ITEMS[c.id + ':std']; g += (it.dist || 0) * 6 + (it.spin || 0) * 1.5 + it.fg * 2 + (1 - it.em) * 2; }
  return clamp(Math.round(44 + at * .9 + R.lvl * .7 + g / CLUBS.length * 10 + (R.form - 50) * .06 + (rtgAbs(R) - 1) * 1.6), 44, 99);
}
const rtgShift = () => { const R = SAVE.rtg; return CAR_DL[R.dl != null ? R.dl : 1].shift + (DIFF_PRE[R.dl != null ? R.dl : 1].v.prec - 1) * .04; };
function rtgGolfer(sch, slot, abs) {
  const hs = sch.conf === undefined, coh = Math.floor((abs - 1 + slot) / 4), age = (abs - 1 + slot) % 4, off = hs ? [6, 2, -1, -4, -8][slot] : [0, -3, -6, -9, -12][slot];
  const r = clamp(Math.round(sch.g + off + (age - 1.5) * (hs ? 2.2 : 1.6) + (rnd01(sch.id + slot + coh) - .5) * 6), 38, 96), k = hsh(sch.id + ':' + slot + ':' + coh);
  return { n: RFN[k % RFN.length][0] + '. ' + RLN[(k >> 6) % RLN.length], id: sch.id + ':' + slot, s: sch.id, c: sch.code, r, a: RTG_ARCH[(k >> 12) % 5], yr: age };
}
const rtgRoster = (sid, abs) => [0, 1, 2, 3, 4].map(i => rtgGolfer(rtgSch(sid), i, abs));
function rtgNew(name, nat, arch, hs) {
  const R = { name: name || 'Rookie', nat, arch, hs: hs || 'villa', school: null, stage: 'hs', yr: 1, ev: 0, sched: [], evRes: [], tp: {}, rec: [0, 0], lvl: 1, xp: 0, sp: 4, attr: Object.assign({ pow: 0, spin: 0, acc: 0, touch: 0, rec: 0, shp: 0 }, CAR_ARCH[arch].a), form: 50, trained: false, dl: 1, offers: [], commit: null, awards: [], hist: [], wins: 0, top5: 0, starts: 0, sumRel: 0, q: null, done: false };
  rtgSeason(R); return R;
}
function rtgSeason(R) {
  const hs = rtgIsHS(R), abs = rtgAbs(R); R.sched = []; R.ev = 0; R.evRes = []; R.tp = {}; R.rec = [0, 0]; R.sdone = false; R.q = null; R.trained = false; R.summary = null;
  if (hs) {
    rtgRegion(rtgReg(R)).filter(s => s.id !== R.hs).forEach((o, i) => R.sched.push({ k: 'match', opp: o.id, len: 9, course: RTG_HSC[(i + abs) % RTG_HSC.length], name: `Region match vs ${o.n}` }));
    R.sched.push({ k: 'region', len: 18, course: RTG_HSC[(abs + 2) % RTG_HSC.length], name: `Region ${rtgReg(R)}-5A Championship`, sch: rtgRegion(rtgReg(R)).map(s => s.id) });
  } else {
    const me = rtgSch(R.school), pool = RTG_COLLEGES.filter(s => s.id !== me.id && rtgSameDiv(s, me)), pick = (n, seed) => pool.map(s => [s, rnd01(seed + s.id + abs)]).sort((a, b) => a[1] - b[1]).slice(0, n).map(x => x[0]);
    const mk = (k, nm, seed, n, c) => { const f = pick(Math.min(n, pool.length), seed), host = f[0]; return { k, len: 18, course: c, name: nm.replace('#', host.n), sch: [me.id].concat(f.map(s => s.id)) }; };
    R.sched.push(mk('inv', '# Fall Invitational', 'fa', 11, RTG_COLC[abs % 8]), mk('inv', '# Fall Classic', 'fb', 13, RTG_COLC[(abs + 3) % 8]), mk('inv', '# Spring Invitational', 'sa', 11, RTG_COLC[(abs + 5) % 8]), mk('inv', '# Spring Classic', 'sb', 13, RTG_COLC[(abs + 1) % 8]));
    R.sched.push({ k: 'conf', len: 18, course: RTG_BIGC[abs % 6], name: `${me.conf} Championship`, sch: RTG_COLLEGES.filter(s => s.conf === me.conf).map(s => s.id) });
  }
}
// ---- fields ----
function rtgFieldFor(R, ev, holes, shift) {
  const abs = rtgAbs(R), mine = rtgMine(R), out = [], teams = {};
  const add = (g, sid) => { out.push({ n: g.n, c: g.c, id: g.id, s: sid, sc: proRounds(g, holes, shift) }); };
  let ids = ev.sch || (ev.k === 'match' ? [R.hs, ev.opp] : []);
  if (ev.k === 'state') { ids = [R.hs].concat(ev.x.map(x => x.id)); }
  for (const sid of ids) {
    if (ev.k === 'state' && sid !== R.hs) { const x = ev.x.find(q => q.id === sid); for (let i = 0; i < 5; i++) { const k = hsh(sid + i + abs); add({ n: RFN[k % RFN.length][0] + '. ' + RLN[(k >> 6) % RLN.length], c: x.code, id: sid + ':' + i, r: Math.round(x.g + [6, 2, -1, -4, -8][i] + (rnd01(sid + i) - .5) * 5), a: RTG_ARCH[(k >> 12) % 5] }, sid); } continue; }
    const sch = rtgSch(sid), ro = rtgRoster(sid, abs); (sid === mine ? ro.slice(0, 4) : ro).forEach(g => add(g, sid));
  }
  return out;
}
function rtgMakeField(holes) {
  const R = SAVE.rtg, ev = R.sched[R.ev]; return rtgFieldFor(R, ev, holes, rtgShift());
}
// team scoring: best 4 of 5 relative scores
function rtgTeams(rows) {
  const by = {}; rows.forEach(r => { if (r.s) (by[r.s] = by[r.s] || []).push(r.r); });
  const t = Object.entries(by).filter(([, a]) => a.length >= 4).map(([s, a]) => ({ s, t: a.slice().sort((x, y) => x - y).slice(0, 4).reduce((u, v) => u + v, 0) }));
  t.sort((a, b) => a.t - b.t); t.forEach(x => { x.pos = t.findIndex(q => q.t === x.t) + 1; x.tie = t.filter(q => q.t === x.t).length > 1; }); return t;
}
const TPTS = p => [0, 10, 7, 5, 4, 3, 2][p] || 1;
const schName = id => { const s = rtgSch(id); return s ? s.n : id; };
function rtgNeed(l) { return 150 + l * 55; }
// ---- play / sim ----
function rtgPlay() {
  const R = SAVE.rtg, ev = R.sched[R.ev]; if (!ev) return;
  const ci = COURSES.findIndex(c => c.id === ev.course); S.mode = 'tour'; S.course = ci; S.career = null; S.rtg = { ev: R.ev, len: ev.len };
  if (!DIFFBK) DIFFBK = { ...DIFF }; Object.assign(DIFF, DIFF_PRE[R.dl != null ? R.dl : 1].v); syncDiff(); $('rtg').classList.remove('show'); ac(); startRound();
}
function rtgHoles(ev) { const c = COURSES.find(x => x.id === ev.course); return c.defs ? c.defs.slice(0, ev.len).map(d => ({ par: d.par })) : Array.from({ length: ev.len }, (_, i) => ({ par: c.pars[i % c.pars.length] })); }
function rtgSim() {
  const R = SAVE.rtg, ev = R.sched[R.ev]; if (!ev) return; const hs = rtgHoles(ev), rel = sc => sc.reduce((t, v, i) => t + v - hs[i].par, 0);
  const rows = rtgFieldFor(R, ev, hs, rtgShift()).map(f => ({ n: f.n, c: f.c, id: f.id, s: f.s, r: rel(f.sc) }));
  const my = proRounds({ r: rtgRating(R), a: R.arch }, hs, .04 + (DIFF_PRE[R.dl != null ? R.dl : 1].v.prec - 1) * .04); rows.push({ n: R.name, c: rtgSch(rtgMine(R)).code, s: rtgMine(R), r: rel(my), you: 1 }); rankRows(rows);
  const me = rows.find(r => r.you), res = rtgFinish(rows, me, my.reduce((t, v, i) => t + (v < hs[i].par ? 1 : 0), 0), true);
  rtgOpen('home', `<div class="carres"><b>⏩ Simulated · ${me.tie ? 'T' : ''}${me.pos} of ${rows.length}</b>${res}</div>`);
}
function rtgSchedAdd(R, ev) { R.sched.push(ev); }
function rtgFinish(rows, you, bir, sim) {
  const R = SAVE.rtg, ev = R.sched[R.ev], hs = rtgIsHS(R), p = you.pos, out = [], teams = rtgTeams(rows), mine = rtgMine(R), my = teams.find(t => t.s === mine), n = rows.length;
  R.starts++; R.sumRel += you.r; if (p === 1 && !you.tie) { R.wins++; R.form = Math.min(100, R.form + 12); } else if (p <= 5) R.form = Math.min(100, R.form + 5); else if (p > n * .6) R.form = Math.max(10, R.form - 7); if (p <= 5) R.top5++;
  const mm = !!R.trained; R.trained = false;
  // team points
  if (ev.k === 'match') { const win = my && my.pos === 1 && !my.tie; R.rec[win ? 0 : 1]++; teams.forEach(t => { R.tp[t.s] = (R.tp[t.s] || 0) + (t.pos === 1 ? 3 : 0); }); out.push(`<span>${win ? '✅ Team won the match' : my && my.tie ? '🤝 Match tied' : '❌ Team lost the match'}${my ? ` (${my.t > 0 ? '+' : ''}${my.t})` : ''}</span>`); }
  else teams.forEach(t => { R.tp[t.s] = (R.tp[t.s] || 0) + TPTS(t.pos) * (ev.k === 'ncaa' ? 2 : 1); });
  if (my && ev.k !== 'match') out.push(`<span>🏫 ${schName(mine)} finished <b>${my.tie ? 'T' : ''}${my.pos}</b> of ${teams.length} teams</span>`);
  const rec = { k: ev.k, name: ev.name, pos: p, tie: you.tie, n, rel: you.r, tpos: my ? my.pos : 0, sim: !!sim }; R.evRes.push(rec);
  // progression
  const nextAdds = [];
  if (hs && ev.k === 'region') {
    const qual = p <= 4 || (my && my.pos <= 2);
    if (qual) { const x = RTG_REGN.filter(r => r !== rtgReg(R)).map((r, i) => { const l = rtgRegion(r).map(s => [s, s.g + rnd01('rg' + s.id + R.yr + R.name) * 14]).sort((a, b) => b[1] - a[1]), s = l[i % 2][0]; return { id: s.id, n: s.n, code: s.code, g: s.g + 2 }; }); R.sched.push({ k: 'state', len: 18, course: RTG_HSC[(R.yr + 4) % RTG_HSC.length], name: 'GHSA Class 5A State Championship', x }); out.push('<span>🏆 <b>Qualified for the State Championship!</b></span>'); R.q = 'state'; }
    else out.push('<span>Season over. You missed the state field.</span>');
    if (p <= 3) { R.awards.push({ y: rtgAbs(R), t: 'All-Region' }); out.push('<span>🎖 All-Region honors</span>'); }
  }
  if (hs && ev.k === 'state') { if (p === 1 && !you.tie) { R.awards.push({ y: rtgAbs(R), t: 'State Medalist' }); out.push('<span>🏅 STATE MEDALIST!</span>'); } else if (p <= 10) { R.awards.push({ y: rtgAbs(R), t: 'State Top 10' }); } }
  if (!hs && ev.k === 'conf') {
    const msch = rtgSch(mine), p4 = msch.tier === 'Power 4', confRank = my ? my.pos : 99, teamQ = p4 ? (confRank <= 12 || msch.g >= 70) : ((my && my.pos === 1 && !my.tie) || (msch.g >= 64 && confRank <= 2)), indQ = p <= (p4 ? 10 : 3), d2 = msch.div === 'D2';
    if (my && my.pos === 1 && !my.tie) { R.awards.push({ y: rtgAbs(R), t: `${rtgSch(mine).conf} Team Champion` }); out.push('<span>🏆 Conference champions!</span>'); }
    if (p === 1 && !you.tie) { R.awards.push({ y: rtgAbs(R), t: `${rtgSch(mine).conf} Individual Champion` }); out.push('<span>🏅 Individual conference champion!</span>'); } else if (p <= 5) R.awards.push({ y: rtgAbs(R), t: `All-${rtgSch(mine).conf}` });
    if (teamQ || indQ) {
      const me = rtgSch(mine), pool = RTG_COLLEGES.filter(s => s.id !== me.id && rtgSameDiv(s, me)).map(s => [s, rnd01('rg' + s.id + R.yr + R.name) * 12 - s.g * .2]).sort((a, b) => a[1] - b[1]).slice(0, 13).map(x => x[0].id);
      R.sched.push({ k: 'reg', len: 18, course: RTG_BIGC[(R.yr + 2) % 6], name: d2 ? 'NCAA Division II Regional' : 'NCAA Regional', sch: [me.id].concat(pool), asTeam: teamQ }); R.q = 'reg'; out.push(`<span>📨 ${teamQ ? 'Your team earned an NCAA Regional bid' : 'You qualified for the NCAA Regional as an individual'}</span>`);
    } else out.push('<span>Season over. No NCAA bid.</span>');
  }
  if (!hs && ev.k === 'reg') {
    const advT = !!(my && my.pos <= 5 && ev.asTeam), ind = !advT && p <= 3;
    if (advT || ind) { const me = rtgSch(mine), top = RTG_COLLEGES.filter(s => s.id !== me.id && rtgSameDiv(s, me)).map(s => [s, rnd01('nc' + s.id + R.yr + R.name) * 8 - s.g * .25]).sort((a, b) => a[1] - b[1]).slice(0, 29).map(x => x[0].id);
      R.sched.push({ k: 'ncaa', len: 18, course: RTG_BIGC[(R.yr + 4) % 6], name: me.div === 'D2' ? 'NCAA Division II Championship' : 'NCAA Championship', sch: top.concat(advT ? [me.id] : []), solo: !advT }); R.q = 'ncaa'; out.push(`<span>🏆 <b>${advT ? 'Your team advanced to the NCAA Championship!' : 'You advanced to the NCAA Championship as an individual!'}</b></span>`); }
    else out.push('<span>Season over. Your regional ended short of nationals.</span>');
  }
  if (!hs && ev.k === 'ncaa') {
    if (p === 1 && !you.tie) { R.awards.push({ y: rtgAbs(R), t: 'NCAA Individual Champion' }); out.push('<span>🏅 NCAA INDIVIDUAL CHAMPION!</span>'); }
    if (p <= 5) { R.awards.push({ y: rtgAbs(R), t: 'First-Team All-American' }); out.push('<span>🎖 First-Team All-American</span>'); } else if (p <= 15) { R.awards.push({ y: rtgAbs(R), t: 'Second-Team All-American' }); out.push('<span>🎖 Second-Team All-American</span>'); }
    if (my && my.pos === 1 && !my.tie) { R.awards.push({ y: rtgAbs(R), t: 'NCAA Team Champion' }); out.push('<span>🏆 NATIONAL CHAMPIONS!</span>'); }
  }
  // xp
  const big = ev.k === 'state' || ev.k === 'ncaa' ? 1.6 : ev.k === 'region' || ev.k === 'conf' || ev.k === 'reg' ? 1.25 : 1, pts = Math.max(4, Math.round((n - p + 1) / n * 60));
  const xp = Math.round((40 + pts * 1.5 + (p === 1 && !you.tie ? 90 : 0) + (mm ? 25 : 0)) * big * (sim ? .6 : 1)); R.xp += xp; let up = 0;
  while (R.xp >= rtgNeed(R.lvl)) { R.xp -= rtgNeed(R.lvl); R.lvl++; R.sp += R.lvl % 4 === 0 ? 2 : 1; up++; }
  out.push(`<span>⭐ +${xp} XP${up ? ` · <b>Level ${R.lvl}!</b> +${R.lvl % 4 === 0 ? 2 : 1} skill point` : ''}</span>`);
  gainXP(Math.round((sim ? .3 : .8) * (30 + pts * 2)));
  R.ev++; if (R.ev >= R.sched.length) R.sdone = true; saveGame(); return `<div class="carlist">${out.join('')}</div>`;
}
// ---- recruiting ----
const rtgStars = r => clamp(Math.round((r - 50) / 6), 1, 5);
function rtgOffers(R) {
  const r = rtgRating(R), bonus = R.wins * .8 + R.awards.length * 1.2, out = [];
  for (const s of RTG_COLLEGES) { const need = s.g - 4 + rnd01(R.name + s.id) * 6; if (r + bonus >= need) out.push({ id: s.id, lvl: r + bonus >= need + 4 ? 'Full scholarship' : 'Partial scholarship' }); }
  if (out.length < 6) RTG_COLLEGES.slice().sort((a, b) => a.g - b.g).slice(0, 6).forEach(s => { if (!out.some(o => o.id === s.id)) out.push({ id: s.id, lvl: 'Preferred walk-on' }); });
  R.offers = out.sort((a, b) => rtgSch(b.id).g - rtgSch(a.id).g);
}
function rtgEndYear(early) {
  const R = SAVE.rtg, hs = rtgIsHS(R), lines = [], rank = rtgTeamRank(R);
  lines.push(`${hs ? 'High school' : 'College'} ${RTG_YR[R.yr - 1]} season complete · ${R.wins} wins in total · rating ${rtgRating(R)}`);
  const yearAw = R.awards.filter(a => a.y === rtgAbs(R)).map(a => a.t); if (yearAw.length) lines.push('Honors: ' + yearAw.join(', '));
  R.hist.push({ stage: R.stage, yr: R.yr, rating: rtgRating(R), aw: yearAw });
  if (hs) {
    if (R.yr === 4 || early) {
      if (early) { R.early = (R.early || []).concat([{ y: rtgAbs(R), t: 'hs' }]); R.awards.push({ y: rtgAbs(R), t: 'Graduated high school early' }); lines.push(`⚡ You graduated early, after your ${RTG_YR[R.yr - 1].toLowerCase()} year.`); }
      if (!R.commit) { rtgOffers(R); R.commit = R.offers[0].id; lines.push(`Signing Day: you committed to ${schName(R.commit)}.`); }
      R.stage = 'col'; R.school = R.commit; R.yr = 1; lines.push(`🎓 Welcome to ${schName(R.school)}! Your college career begins.`);
    } else { R.yr++; rtgOffers(R); if (R.yr >= 2) lines.push(`📬 ${R.offers.length} schools are recruiting you (${rtgStars(rtgRating(R))}★).`); }
  } else {
    if (R.yr === 4 || early) { if (early) { R.early = (R.early || []).concat([{ y: rtgAbs(R), t: 'col' }]); R.awards.push({ y: rtgAbs(R), t: 'Left college early for the pros' }); } R.stage = 'done'; R.done = true; lines.push(early ? '⚡ You are leaving college early. Time to turn pro!' : '🎓 You have graduated. Time to decide: turn pro!'); } else R.yr++;
  }
  R.form = 55; if (R.stage !== 'done') rtgSeason(R); saveGame(); toast(lines.slice(0, 2).join(' · '), 7000); return lines;
}
function rtgTeamRank(R) { return 0; }
// ---- transfers ----
// High school: move to any GHSA school before the season starts or once it ends. College: the transfer portal opens after each season.
const rtgCanXfer = R => !R.done && R.yr < 4 && (R.sdone || (R.ev === 0 && !R.evRes.length));
function rtgTransfer(id) {
  const R = SAVE.rtg, hs = rtgIsHS(R), to = rtgSch(id), from = rtgMine(R); if (!to || id === from || !rtgCanXfer(R)) return '';
  if (hs) R.hs = id; else { R.school = id; R.commit = id; }
  R.xfers = (R.xfers || []).concat([{ y: rtgAbs(R), from, to: id }]);
  R.form = Math.max(10, R.form - 6); // new team, new coach: a small dip in form
  if (!R.sdone) rtgSeason(R); // before the first event: this season's schedule switches to the new school now
  saveGame(); return `🔁 Transferred from ${schName(from)} to ${schName(id)}${R.sdone ? '. You start there next season.' : '. Your new schedule is ready.'}`;
}
function rtgPortal(R) { // college offers for a transfer, based on your college results
  const r = rtgRating(R) + R.wins * .8 + R.awards.length * 1.2, me = rtgSch(R.school);
  return RTG_COLLEGES.filter(s => s.id !== me.id && r >= s.g - 6 + rnd01('pt' + R.name + s.id + R.yr) * 8).sort((a, b) => b.g - a.g).map(s => s.id);
}
function rtgPro() {
  const R = SAVE.rtg, aa = R.awards.filter(a => /All-American|Champion/.test(a.t)).length, bonus = 15000 + aa * 12000 + R.wins * 2500, tour = aa >= 2 ? 1 : 0;
  if (SAVE.car) { SAVE.car.money += bonus; SAVE.car.earned += bonus; SAVE.car.sp += 3; SAVE.car.xp += 300; }
  else { const C = carNew(R.name, R.nat, R.arch); C.tour = tour; C.attr = Object.assign({}, R.attr); C.lvl = Math.max(1, Math.floor(R.lvl * .7)); C.sp = 3 + Math.floor(R.sp / 2); C.money = bonus; C.earned = bonus; carSeason(C); SAVE.car = C; }
  R.pro = true; saveGame(); carMenuLabel(); return { bonus, tour: SAVE.car.tour, had: false };
}
// ---- UI ----
let rtTab = 'home', rtNote = '', rtConf = 'All';
function rtgOpen(tab, note) { rtTab = tab || 'home'; rtNote = note || ''; $('rtg').classList.add('show'); rtgRender(); }
function rtgMenuLabel() { const R = SAVE.rtg; $('mRtgT').textContent = R ? `🏈 Road to Glory · ${rtgIsHS(R) ? 'HS' : schName(R.school)} ${R.done ? 'Grad' : RTG_YR[R.yr - 1].slice(0, 3)}` : '🏈 Road to Glory'; }
const starsTxt = n => '★'.repeat(n) + '☆'.repeat(5 - n);
const hue = id => hsh(id) % 360;
const chip = (id, sz) => { const s = rtgSch(id), h = hue(id); return `<i class="sch" style="background:hsl(${h} 60% 40%);${sz ? 'width:' + sz + 'px;height:' + sz + 'px' : ''}">${(s ? s.code : '?').slice(0, 3)}</i>`; };
function rtgRender() {
  const R = SAVE.rtg, B = $('rtgBody'); if (!R) { B.innerHTML = rtgCreateHTML(); rtgWireCreate(); $('rtgTabs').style.display = 'none'; $('rtgHead').innerHTML = ''; return; }
  const hs = rtgIsHS(R); $('rtgTabs').style.display = '';
  const tabs = R.done ? [['home', '🏠 Home'], ['legacy', '🏆 Legacy']] : [['home', '🏠 Home'], ['sched', '📅 Schedule'], ['stand', '📊 Standings'], ['roster', '👥 Roster']].concat(hs ? [['recruit', '📬 Recruiting']] : []).concat([['xfer', '🔁 Transfer'], ['skills', '🎓 Skills'], ['legacy', '🏆 Legacy']]);
  if (!tabs.some(t => t[0] === rtTab)) rtTab = 'home';
  $('rtgTabs').innerHTML = tabs.map(t => `<button data-t="${t[0]}" class="${t[0] === rtTab ? 'on' : ''}">${t[1]}</button>`).join('');
  const sid = rtgMine(R), sch = rtgSch(sid);
  $('rtgHead').innerHTML = `<div class="chd">${sid ? chip(sid, 44) : ''}<div><b>${escH(R.name)}</b><small>${hs ? 'High school' : 'College'} · ${R.done ? 'Graduate' : RTG_YR[R.yr - 1]} · ${sch ? sch.n : ''} · Rating ${rtgRating(R)}</small></div></div><div class="chm"><b>${starsTxt(rtgStars(rtgRating(R)))}</b><small>Level ${R.lvl} · Form ${R.form}</small></div>`;
  B.innerHTML = (rtNote || '') + ({ home: rtgHome, sched: rtgSched, stand: rtgStand, roster: rtgRosterTab, recruit: rtgRecruit, xfer: rtgXferTab, skills: rtgSkills, legacy: rtgLegacy }[rtTab] || rtgHome)();
  rtgWire(); rtgMenuLabel();
}
const rtgHsBtns = r => rtgRegion(r).map((s, i) => `<button class="ib${i === 0 ? ' on' : ''}" data-hs="${s.id}">${(s.n + ' ' + s.m).trim()}</button>`).join('');
function rtgCreateHTML() {
  return `<div class="cacreate"><h3>🏈 Road to Glory</h3><p class="sm">Start as a freshman at a GHSA Class 5A school (Region 7 is Villa Rica's region, pick any of the 8 regions), earn scholarship offers from Power 4, mid-major and Division II programs (West Georgia, Georgia Southern, Mercer, North Georgia and more), and turn pro. You can transfer schools and graduate early.</p>
  <label class="fl">Name <input id="rcName" maxlength="14" placeholder="Your name" value="${escH((SET.name || '').slice(0, 14))}"></label>
  <div class="fl">Your region</div><div class="ccnat" id="rcReg">${RTG_REGN.map(r => `<button class="ib${r === 7 ? ' on' : ''}" data-reg="${r}">Region ${r}</button>`).join('')}</div>
  <div class="fl">Your high school</div><div class="ccnat" id="rcHs">${rtgHsBtns(7)}</div>
  <div class="fl">Nationality</div><div class="ccnat" id="rcNat">${NATS.map((n, i) => `<button class="ib${i === 0 ? ' on' : ''}" data-nat="${n}">${n}</button>`).join('')}</div>
  <div class="fl">Playing style</div><div class="ccarch" id="rcArch">${Object.entries(CAR_ARCH).map(([k, a], i) => `<button class="carch${i === 0 ? ' on' : ''}" data-arch="${k}"><b>${a.ic} ${a.n}</b><small>${a.d}</small></button>`).join('')}</div>
  <p class="sm">The other schools in your region are your rivals, and the best from every other region meet you at State. Play well to be recruited by bigger programs.</p><button id="rcGo" class="bigb">Start freshman year</button></div>`;
}
function rtgWireCreate() {
  let nat = NATS[0], arch = 'allround', hs = 'villa'; const sel = (q, a, set) => document.querySelectorAll(q).forEach(b => b.onclick = () => { set(b.dataset[a]); document.querySelectorAll(q).forEach(x => x.classList.toggle('on', x === b)); });
  sel('#rcNat button', 'nat', v => nat = v); sel('#rcArch button', 'arch', v => arch = v); sel('#rcHs button', 'hs', v => hs = v);
  document.querySelectorAll('#rcReg button').forEach(b => b.onclick = () => { document.querySelectorAll('#rcReg button').forEach(x => x.classList.toggle('on', x === b)); $('rcHs').innerHTML = rtgHsBtns(+b.dataset.reg); hs = rtgRegion(+b.dataset.reg)[0].id; sel('#rcHs button', 'hs', v => hs = v); });
  $('rcGo').onclick = () => { SAVE.rtg = rtgNew(($('rcName').value || '').trim() ? cleanName($('rcName').value) : 'Rookie', nat, arch, hs); saveGame(); sfx.perfect(); rtTab = 'home'; toast('🏈 Freshman year begins!'); rtgRender(); };
}
function rtgHome() {
  const R = SAVE.rtg, hs = rtgIsHS(R), ev = R.sched[R.ev], sid = rtgMine(R), sch = rtgSch(sid), r = rtgRating(R), avg = R.starts ? R.sumRel / R.starts : 0;
  if (R.done) { const aa = R.awards.filter(a => /All-American|Champion/.test(a.t)).length; return `<div class="ccard big"><h4>🎓 Graduated from ${sch.n}</h4><p>You finished your college career with ${R.wins} wins and ${R.awards.length} honors.</p>${R.pro ? '<p>You already turned pro. Open Career mode to play your pro tour.</p>' : `<p>Turn pro and your skills, level and awards carry into Career mode${aa >= 2 ? ', and you start on the Challenger Tour' : ''}.</p><button class="bigb" data-ra="pro">⛳ Turn pro</button>`}</div>`; }
  let h = `<div class="cgrid"><div class="ccard"><h4>${chip(sid, 30)} ${sch.n}${hs ? ' ' + sch.m : ' · ' + sch.conf}</h4><p class="sm">${hs ? 'GHSA Region ' + sch.reg + ' · Class 5A' : sch.tier + ' · ' + sch.conf + ' · NCAA ' + (sch.div === 'D2' ? 'Division II' : 'Division I')}</p><div class="cbar"><i style="width:${R.evRes.length / R.sched.length * 100}%"></i><span>Event ${Math.min(R.ev + 1, R.sched.length)} of ${R.sched.length}</span></div><div class="cstats"><div><b>${R.wins}</b><span>Wins</span></div><div><b>${R.top5}</b><span>Top 5s</span></div><div><b>${R.starts ? relTxt(Math.round(avg * 10) / 10) : '–'}</b><span>Avg score</span></div><div><b>${hs ? R.rec[0] + '-' + R.rec[1] : R.awards.length}</b><span>${hs ? 'Match record' : 'Honors'}</span></div></div></div>
  <div class="ccard"><h4>⭐ Level ${R.lvl}</h4><div class="cbar"><i style="width:${R.xp / rtgNeed(R.lvl) * 100}%"></i><span>${R.xp} / ${rtgNeed(R.lvl)} XP</span></div><p>${R.sp ? `<b>${R.sp}</b> skill point${R.sp > 1 ? 's' : ''} to spend in Skills.` : 'Earn XP to level up.'}</p><p class="sm">Form ${R.form}/100 · ${R.form >= 65 ? 'hot streak' : R.form < 35 ? 'in a slump' : 'steady'}</p></div></div>`;
  if (R.sdone) h += `<div class="ccard big"><h4>🏁 ${RTG_YR[R.yr - 1]} season complete</h4><p>${R.q === 'state' ? 'You played in the state championship.' : R.q === 'ncaa' ? 'You reached nationals.' : 'Time to move on.'}</p><div class="cbtns"><button class="bigb" data-ra="endyear">${!hs && R.yr === 4 ? 'Graduate' : hs && R.yr === 4 ? 'Signing Day' : 'Start next year'}</button>${R.yr >= 2 && R.yr < 4 ? `<button class="ib" data-ra="early">${hs ? '⚡ Graduate early and go to college' : '⚡ Leave early and turn pro'}</button>` : ''}${R.yr < 4 ? `<button class="ib" data-ra="tab" data-id="xfer">🔁 ${hs ? 'Transfer schools' : 'Enter the transfer portal'}</button>` : ''}</div>${R.yr >= 2 && R.yr < 4 ? `<p class="sm">${hs ? `Graduating early skips the rest of high school. You sign with ${R.commit ? schName(R.commit) : 'your best offer'} and start college next season.` : 'Leaving early ends your college career now. Your skills and honors still carry into Career mode.'}</p>` : ''}</div>`;
  else if (ev) { const c = COURSES.find(x => x.id === ev.course), n = (ev.sch ? ev.sch.length : 2) * 5;
    h += `<div class="ccard big ev"><div class="evt"><h4>${{ state: '🏆 ', ncaa: '🏆 ', region: '🎯 ', conf: '🎯 ', reg: '🎯 ' }[ev.k] || ''}${ev.name}</h4><span class="evp">${ev.len} holes</span></div><p>${c.name} · par ${rtgHoles(ev).reduce((a, b) => a + b.par, 0)} · ${ev.k === 'match' ? `${sch.n} vs ${schName(ev.opp)}` : ev.k === 'state' ? '12 teams' : (ev.sch ? ev.sch.length : '') + ' teams'}</p><p class="sm">${ev.k === 'match' ? 'Team score = best 4 of 5 golfers. Win the match for your team.' : ev.k === 'region' ? 'Finish top 4 as an individual, or help your team finish top 2, to reach the state championship.' : ev.k === 'state' ? 'The state championship. Medal and national attention on the line.' : ev.k === 'conf' ? 'Win for your team and finish top 10 to earn an NCAA Regional bid.' : ev.k === 'reg' ? 'Team top 5 advance to nationals. The best individuals also move on.' : ev.k === 'ncaa' ? 'The national championship. Win it all.' : 'Play well to build your reputation.'}</p>
    <div class="cbtns"><button class="bigb" data-ra="play">▶ Play event</button><button class="ib" data-ra="sim">⏩ Quick sim</button><button class="ib" data-ra="simall">⏭ Sim rest of season</button><button class="ib" data-ra="train" ${R.trained ? 'disabled' : ''}>${R.trained ? '✓ Trained' : '🏋 Train (+form, +XP)'}</button>${rtgCanXfer(R) ? `<button class="ib" data-ra="tab" data-id="xfer">🔁 ${hs ? 'Transfer schools' : 'Transfer portal'}</button>` : ''}</div><div class="cbtns"><span class="sm" style="align-self:center">Difficulty:</span>${CAR_DL.map((d, i) => `<button class="ib${i === (R.dl != null ? R.dl : 1) ? ' on' : ''}" data-ra="dl" data-id="${i}">${d.n}</button>`).join('')}</div><p class="sm">Quick sim plays the event from your rating (${r}). Each event is condensed to one ${ev.len}-hole round.</p></div>`; }
  return h;
}
function rtgSched() {
  const R = SAVE.rtg; return `<div class="cltab">${R.sched.map((e, i) => { const x = R.evRes[i], c = COURSES.find(q => q.id === e.course); return `<div class="clrow${i === R.ev ? ' now' : ''}${x ? ' done' : ''}"><em>${i + 1}</em><div><b>${e.name}</b><small>${c.name} · ${e.len} holes</small></div><span>${x ? `${x.tie ? 'T' : ''}${x.pos}${x.sim ? ' (sim)' : ''}<small>${x.tpos ? 'team ' + x.tpos : ''}</small>` : i === R.ev && !R.sdone ? 'Next' : ''}</span></div>`; }).join('')}</div>`;
}
function rtgStand() {
  const R = SAVE.rtg, hs = rtgIsHS(R), mine = rtgMine(R);
  let list = hs ? rtgRegion(rtgReg(R)) : RTG_COLLEGES.filter(s => rtgMatch(s, rtConf)), btn = '';
  if (!hs) btn = rtgFilt(rtgSch(mine).conf);
  const rows = list.map(s => ({ s, p: (R.tp[s.id] || 0) + s.g * (hs ? .05 : .03) + rnd01('sk' + s.id) * .4 })).sort((a, b) => b.p - a.p);
  return btn + `<p class="sm">${hs ? `Region ${rtgReg(R)}-5A team standings (match wins and tournament finishes).` : 'Team power ranking this season (program strength plus results).'}</p><table class="lb"><tr><th>#</th><th>Team</th><th>${hs ? 'Pts' : 'Conf'}</th><th>${hs ? 'Strength' : 'Pts'}</th></tr>${rows.slice(0, hs ? 9 : 30).map((x, i) => `<tr class="${x.s.id === mine ? 'you' : ''}"><td>${i + 1}</td><td>${chip(x.s.id, 22)} ${x.s.n}${hs ? ' ' + x.s.m : ''}</td><td>${hs ? (R.tp[x.s.id] || 0) : x.s.conf}</td><td>${hs ? x.s.g : (R.tp[x.s.id] || 0)}</td></tr>`).join('')}</table>`;
}
function rtgRosterTab() {
  const R = SAVE.rtg, mine = rtgMine(R), ro = rtgRoster(mine, rtgAbs(R)).slice(0, 4), me = { n: R.name, r: rtgRating(R), a: R.arch, yr: R.yr - 1, you: 1 }, all = ro.concat([me]).sort((a, b) => b.r - a.r);
  return `<p class="sm">Your team's five golfers. The best four scores count in team events.</p><table class="lb"><tr><th>#</th><th>Golfer</th><th>Class</th><th>Style</th><th>Rating</th></tr>${all.map((g, i) => `<tr class="${g.you ? 'you' : ''}"><td>${i + 1}</td><td>${escH(g.n)}</td><td>${RTG_YR[g.yr] || ''}</td><td>${CAR_ARCH[g.a].ic} ${CAR_ARCH[g.a].n}</td><td>${g.r}</td></tr>`).join('')}</table>`;
}
function rtgRecruit() {
  const R = SAVE.rtg, r = rtgRating(R); if (!R.offers.length) rtgOffers(R);
  const list = R.offers.filter(o => rtgMatch(rtgSch(o.id), rtConf));
  return `<div class="ccard"><h4>${starsTxt(rtgStars(r))} Recruit rating</h4><p>${R.offers.length} offers right now. Offers grow with your rating, wins and honors. ${R.commit ? `Committed to <b>${schName(R.commit)}</b>.` : 'You can commit at any time, or wait for better offers. You must choose by Signing Day.'}</p></div>
  ${rtgFilt()}
  <div class="cltab">${list.map(o => { const s = rtgSch(o.id); return `<div class="clrow${R.commit === o.id ? ' now' : ''}"><div>${chip(o.id, 34)}</div><div style="flex:1;text-align:left"><b>${s.n}</b><small>${s.tier} · ${s.conf} · program ${s.g} · ${o.lvl}</small></div><button class="buy${R.commit === o.id ? ' ok' : ''}" data-ra="commit" data-id="${o.id}">${R.commit === o.id ? 'Committed ✓' : 'Commit'}</button></div>`; }).join('') || '<p>No offers from this conference yet.</p>'}</div>`;
}
let rtXReg = 0;
function rtgXferTab() {
  const R = SAVE.rtg, hs = rtgIsHS(R), mine = rtgMine(R), ok = rtgCanXfer(R);
  const when = R.yr >= 4 ? 'Seniors can\'t transfer.' : ok ? (R.sdone ? 'Your season is over, so you can move now and start at the new school next season.' : 'Your season hasn\'t started yet, so a move takes effect right away.') : 'You can transfer before your first event of a season or after your last one.';
  let h = `<div class="ccard"><h4>🔁 ${hs ? 'Transfer high schools' : 'Transfer portal'}</h4><p>${when}</p><p class="sm">${hs ? 'Pick any GHSA Class 5A school. You join its region, its rivals and its team.' : 'These programs want you based on your college results. Your level, skills and honors come with you.'} Moving costs a little form while you settle in.</p>${R.xfers && R.xfers.length ? `<p class="sm">Past moves: ${R.xfers.map(x => `${escH(schName(x.from))} → ${escH(schName(x.to))}`).join(', ')}</p>` : ''}</div>`;
  if (!ok) return h;
  if (hs) {
    const reg = rtXReg || rtgReg(R);
    h += `<div class="cbtns" style="margin:0 0 8px">${RTG_REGN.map(r => `<button class="ib${r === reg ? ' on' : ''}" data-ra="xreg" data-id="${r}">Region ${r}</button>`).join('')}</div><div class="cltab">${rtgRegion(reg).map(s => `<div class="clrow${s.id === mine ? ' now' : ''}"><div>${chip(s.id, 34)}</div><div style="flex:1;text-align:left"><b>${escH((s.n + ' ' + s.m).trim())}</b><small>Region ${s.reg} · program ${s.g}</small></div>${s.id === mine ? '<span class="sm">Your school</span>' : `<button class="buy" data-ra="xfer" data-id="${s.id}">Transfer</button>`}</div>`).join('')}</div>`;
  } else {
    const list = rtgPortal(R).filter(id => rtgMatch(rtgSch(id), rtConf));
    h += rtgFilt() + `<div class="cltab">${list.map(id => { const s = rtgSch(id); return `<div class="clrow"><div>${chip(id, 34)}</div><div style="flex:1;text-align:left"><b>${escH(s.n)}</b><small>${s.tier} · ${s.conf} · program ${s.g}</small></div><button class="buy" data-ra="xfer" data-id="${id}">Transfer</button></div>`; }).join('') || '<p class="sm">No programs from this group want you yet. Win more to get noticed.</p>'}</div>`;
  }
  return h;
}
function rtgFilt(myConf) {
  const b = (c, label) => `<button class="ib${c === rtConf ? ' on' : ''}" data-ra="conf" data-id="${escH(c)}">${escH(label || c)}</button>`;
  return `<div class="cbtns" style="margin:0 0 4px">${['All'].concat(RTG_TIERS).map(c => b(c)).join('')}${myConf ? b(myConf, 'My conference') : ''}</div><div class="cbtns rconf" style="margin:0 0 8px">${RTG_ALLCONF.map(c => b(c)).join('')}</div>`;
}
function rtgSkills() {
  const R = SAVE.rtg; let h = `<div class="ccard"><h4>🎓 Skill points: ${R.sp}</h4><p class="sm">These skills apply in Road to Glory and carry into your pro career.</p></div><div class="attrs">`;
  for (const a of ATTRS) { const l = R.attr[a.id], max = l >= 10; h += `<div class="attr"><div class="ai">${a.ic}</div><div class="am"><b>${a.name}</b><span>${a.desc}</span><div class="pips">${Array.from({ length: 10 }, (_, i) => `<i class="${i < l ? 'on' : ''}"></i>`).join('')}</div><em>${l ? 'Now: ' + a.fx(l) : 'Not trained'}${max ? '' : ' → ' + a.fx(l + 1)}</em></div>${max ? '<button class="buy" disabled>MAX</button>' : `<button class="buy${R.sp ? '' : ' no'}" data-ra="skill" data-id="${a.id}" ${R.sp ? '' : 'disabled'}>+1 · 1 pt</button>`}</div>`; }
  return h + '</div>';
}
function rtgLegacy() {
  const R = SAVE.rtg; return `<div class="ccard"><h4>🏆 Honors</h4>${R.awards.length ? R.awards.map(a => `<p>${a.y <= 4 ? 'HS ' + RTG_YR[a.y - 1] : 'College ' + RTG_YR[a.y - 5]} · <b>${a.t}</b></p>`).join('') : '<p class="sm">No honors yet. Win events and finish near the top.</p>'}</div>${R.xfers && R.xfers.length ? `<div class="ccard"><h4>🔁 Transfers</h4>${R.xfers.map(x => `<p>${x.y <= 4 ? 'HS ' + RTG_YR[x.y - 1] : 'College ' + RTG_YR[x.y - 5]} · ${escH(schName(x.from))} → <b>${escH(schName(x.to))}</b></p>`).join('')}</div>` : ''}<div class="ccard"><h4>📈 Rating by season</h4>${R.hist.length ? R.hist.map(h => `<p>${h.stage === 'hs' ? 'HS' : 'College'} ${RTG_YR[h.yr - 1]} · rating <b>${h.rating}</b>${h.aw.length ? ' · ' + h.aw.join(', ') : ''}</p>`).join('') : '<p class="sm">Finish a season to see your history.</p>'}</div>`;
}
function rtgWire() {
  $('rtgBody').onclick = e => {
    const b = e.target.closest('[data-ra]'); if (!b || b.disabled) return; const R = SAVE.rtg, a = b.dataset.ra, id = b.dataset.id;
    if (a === 'play') return rtgPlay();
    if (a === 'sim') { sfx.tick(); return rtgSim(); }
    if (a === 'simall') { sfx.tick(); const st = R.stage, yr = R.yr; for (let n = 0; n < 40 && R.stage === st && R.yr === yr && !R.sdone && R.sched[R.ev]; n++) rtgSim(); return; }
    if (a === 'dl') R.dl = clamp(+id, 0, 5);
    else if (a === 'train') { R.trained = true; R.form = Math.min(100, R.form + 8); R.xp += 35; while (R.xp >= rtgNeed(R.lvl)) { R.xp -= rtgNeed(R.lvl); R.lvl++; R.sp += R.lvl % 4 === 0 ? 2 : 1; } sfx.cup(); }
    else if (a === 'skill') { if (R.sp > 0 && R.attr[id] < 10) { R.sp--; R.attr[id]++; sfx.perfect(); } }
    else if (a === 'conf') rtConf = id;
    else if (a === 'commit') { if (R.commit === id) return; if (!confirm('Commit to ' + schName(id) + '?')) return; R.commit = id; sfx.perfect(); toast('✍️ Committed to ' + schName(id) + '!'); }
    else if (a === 'tab') { rtTab = id; rtNote = ''; rtgRender(); return; }
    else if (a === 'xreg') rtXReg = +id;
    else if (a === 'xfer') { if (!confirm('Transfer to ' + schName(id) + '?')) return; const m = rtgTransfer(id); if (m) { sfx.perfect(); rtXReg = 0; rtTab = 'home'; rtNote = `<div class="carres"><b>${m}</b></div>`; rtgRender(); return; } }
    else if (a === 'early') { if (!confirm(rtgIsHS(R) ? 'Graduate early and start college next season?' : 'Leave college early and turn pro?')) return; const m = rtgEndYear(true); rtNote = `<div class="carres"><b>${m[0]}</b><div class="carlist">${m.slice(1).map(x => `<span>${x}</span>`).join('')}</div></div>`; rtgRender(); return; }
    else if (a === 'endyear') { const m = rtgEndYear(); rtNote = `<div class="carres"><b>${m[0]}</b><div class="carlist">${m.slice(1).map(x => `<span>${x}</span>`).join('')}</div></div>`; rtgRender(); return; }
    else if (a === 'pro') { const r = rtgPro(); rtNote = `<div class="carres"><b>⛳ You turned pro!</b><div class="carlist"><span>💰 Signing bonus ${fmtM(r.bonus)}</span><span>${TOURS[r.tour].ic} Starting on the ${TOURS[r.tour].n}</span></div><p class="sm">Open Career mode from the main menu.</p></div>`; rtgRender(); return; }
    saveGame(); rtNote = ''; rtgRender();
  };
  $('rtgTabs').onclick = e => { const b = e.target.closest('button'); if (!b) return; rtTab = b.dataset.t; rtNote = ''; sfx.tick(); rtgRender(); };
}
$('mRtg').onclick = () => { ac(); rtgOpen('home'); };
$('rtgClose').onclick = () => $('rtg').classList.remove('show');
rtgMenuLabel();


