// ---------------- player profile & lifetime statistics ----------------
// Lifetime numbers kept in localStorage under sg3:stats (separate from the save, so nothing existing changes).
// Recorded from the game flow: statStart (startRound), statShot (finishShot), statHole (holeOut), statRound (finalCard).
const ST0 = () => ({ v: 1, since: Date.now(), started: {}, done: {}, holes: 0, strokes: 0, par: 0, rh: 0, fw: 0, fwN: 0, gir: 0, putts: 0,
  sc: { hio: 0, alb: 0, eagle: 0, birdie: 0, par: 0, bogey: 0, dbl: 0, worse: 0 }, drv: { n: 0, sum: 0, best: 0 },
  clubs: {}, shapes: {}, strikes: {}, water: 0, trees: 0, best18: null, recent: [] });
let STATS = Object.assign(ST0(), store.get('sg3:stats', {}));
const statSave = () => store.set('sg3:stats', STATS);
let PF = { tab: 'profile' };

function statStart(mode) { STATS.started[mode] = (STATS.started[mode] || 0) + 1; statSave(); }
// every finished shot, all modes (the range counts: it is where club numbers come from)
function statShot(b, total, water) {
  const c = b.club; if (!c) return;
  const k = STATS.clubs[c.id] = STATS.clubs[c.id] || { n: 0, full: 0, carry: 0, best: 0, tot: 0, cs: 0, sm: 0, imp: 0, pure: 0 };
  k.n++; k.tot += total || 0;
  if (water) STATS.water++; if (b.hit && b.hit.size) STATS.trees++;
  if (!c.putter) {
    const strike = String(b.strike || '').split(' ')[0]; if (strike) { STATS.strikes[strike] = (STATS.strikes[strike] || 0) + 1; if (strike === 'Pure') k.pure++; }
    if (b.pw >= .9 && b.carry > 0) { k.full++; k.carry += b.carry; k.best = Math.max(k.best, Math.round(b.carry)); }
    if (b.imp && b.imp.cs) { k.imp++; k.cs += b.imp.cs; k.sm += b.imp.smash || 0; if (b.pw >= .6) { const sh = shotShape(b.imp).split(' ').pop(); const n = sh[0].toUpperCase() + sh.slice(1); STATS.shapes[n] = (STATS.shapes[n] || 0) + 1; } }
  }
  statSave();
}
function statHole(par, strokes, pickup) {
  const d = strokes - par, s = STATS.sc; STATS.holes++; STATS.strokes += strokes; STATS.par += par;
  if (!pickup && strokes === 1) s.hio++;
  if (pickup || d >= 3) s.worse++; else if (d <= -3) s.alb++; else s[['eagle', 'birdie', 'par', 'bogey', 'dbl'][d + 2]]++;
  statSave();
}
function statRound() {
  const R = S.round; if (!R || R._st) return; R._st = 1;
  const md = S.mode, hs = R.holes, c = COURSES[S.course];
  STATS.done[md] = (STATS.done[md] || 0) + 1;
  const e = { d: Date.now(), m: md, c: c ? c.name : '', n: hs.length };
  if (isRnd(md)) {
    const st = S.stats, tp = hs.reduce((a, h) => a + h.par, 0), ts = S.scores.reduce((a, b) => a + (b || 0), 0);
    STATS.rh += hs.length; STATS.fw += st.fw; STATS.fwN += st.fwN; STATS.gir += st.gir; STATS.putts += st.putts;
    if (st.drive) { STATS.drv.n++; STATS.drv.sum += st.drive; STATS.drv.best = Math.max(STATS.drv.best, st.drive); }
    e.s = ts; e.p = tp; if (md === 'match') e.r = S.match.up;
    if (hs.length === 18 && (STATS.best18 === null || ts - tp < STATS.best18.d)) STATS.best18 = { d: ts - tp, s: ts, c: e.c, t: e.d };
  } else if (md === 'ctp') e.pts = S.points.reduce((a, b) => a + b, 0);
  else if (md === 'drive') e.yd = Math.max(0, ...S.points);
  STATS.recent.unshift(e); STATS.recent.length = Math.min(STATS.recent.length, 15);
  statSave();
}

// ---- screen ----
const pct = (a, b) => b ? Math.round(a / b * 100) + '%' : '–';
const toPar = d => d === 0 ? 'E' : (d > 0 ? '+' : '') + d;
function pfProfile() {
  const name = (typeof UN !== 'undefined' && UN.name) || (SET.name && !/^Player\d+$/.test(SET.name) ? SET.name : '') || 'Golfer';
  const rounds = Object.values(STATS.done).reduce((a, b) => a + b, 0), avg = STATS.holes >= 9 ? (STATS.strokes - STATS.par) / STATS.holes * 18 : null; // too noisy before 9 holes
  const C = SAVE.car, car = C ? `<p class="sm">🏆 Career: ${escH(C.name || 'Rookie')} · season ${C.season || 1} · ${C.wins || 0} win${C.wins === 1 ? '' : 's'} in ${C.starts || 0} start${C.starts === 1 ? '' : 's'}</p>` : '';
  const attrs = ATTRS.map(a => { const l = SAVE.attr[a.id] || 0; return `<div class="pfattr"><span>${a.ic} ${a.name}</span><i><em style="width:${l / ATTR_MAX * 100}%"></em></i><b>${l}</b></div>`; }).join('');
  return `<div class="dhero"><div class="dic pfav">${escH(name[0].toUpperCase())}</div><div><small>Playing since ${new Date(STATS.since).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</small><h2>${escH(name)}</h2>
    <p>🎖 Fairway Pass level <b>${SAVE.bp.lv}</b> · ⛁ ${SAVE.earned || 0} tokens earned</p>${car}</div></div>
    <div class="drow2 pfrow4"><div class="dstat"><b>${rounds}</b><span>Rounds finished</span></div><div class="dstat"><b>${STATS.holes}</b><span>Holes played</span></div>
    <div class="dstat"><b>${avg === null ? '–' : toPar(Math.round(avg * 10) / 10)}</b><span>Average per 18</span></div><div class="dstat"><b>${STATS.best18 ? toPar(STATS.best18.d) : '–'}</b><span>Best 18 holes</span></div></div>
    <h3>Player attributes</h3><div class="pfattrs">${attrs}</div><p class="sm">Upgrade attributes in the Pro Shop.</p>`;
}
function pfBar(rows) { // rows: [label, count, colour]
  const t = rows.reduce((a, r) => a + r[1], 0) || 1;
  return `<div class="pfbar">${rows.filter(r => r[1]).map(r => `<i style="width:${r[1] / t * 100}%;background:${r[2]}" title="${r[0]}: ${r[1]}"></i>`).join('')}</div>
    <div class="pfleg">${rows.map(r => `<span><i style="background:${r[2]}"></i>${r[0]} <b>${r[1]}</b></span>`).join('')}</div>`;
}
function pfStats() {
  const s = STATS.sc, sk = STATS.strikes, sh = STATS.shapes;
  if (!STATS.holes && !Object.keys(STATS.clubs).length) return '<p>No shots recorded yet. Play a round or hit some balls on the range and your numbers show up here.</p>';
  const tiles = [[pct(STATS.fw, STATS.fwN), 'Fairways hit'], [pct(STATS.gir, STATS.rh), 'Greens in regulation'], [STATS.rh ? (STATS.putts / STATS.rh).toFixed(2) : '–', 'Putts per hole'],
    [STATS.drv.n ? Math.round(STATS.drv.sum / STATS.drv.n) + ' yd' : '–', 'Average drive'], [STATS.drv.best ? STATS.drv.best + ' yd' : '–', 'Longest drive'], [s.hio, 'Holes in one']];
  return `<div class="drow2">${tiles.map(t => `<div class="dstat"><b>${t[0]}</b><span>${t[1]}</span></div>`).join('')}</div>
    <h3>Scoring</h3>${pfBar([['Eagle or better', s.alb + s.eagle, '#ffd54a'], ['Birdie', s.birdie, '#7ee081'], ['Par', s.par, '#9fd0ff'], ['Bogey', s.bogey, '#c9b8a0'], ['Double', s.dbl, '#ff9d8a'], ['Worse', s.worse, '#d0605a']])}
    <h3>Ball striking</h3>${pfBar([['Pure', sk.Pure || 0, '#7ee081'], ['Solid', sk.Solid || 0, '#b5e08a'], ['Okay', sk.Okay || 0, '#ffd54a'], ['Mishit', sk.Mishit || 0, '#ff8a6a']])}
    <h3>Shot shapes</h3>${pfBar([['Straight', sh.Straight || 0, '#9fd0ff'], ['Draw', sh.Draw || 0, '#7ee081'], ['Fade', sh.Fade || 0, '#b5a0ff'], ['Hook', sh.Hook || 0, '#3fa86a'], ['Slice', sh.Slice || 0, '#d08aff'], ['Push', sh.Push || 0, '#ffd54a'], ['Pull', sh.Pull || 0, '#ffb070']])}
    <p class="sm">💦 ${STATS.water} balls in the water · 🌲 ${STATS.trees} trees hit</p>`;
}
function pfClubs() {
  const rows = CLUBS.filter(c => STATS.clubs[c.id]).map(c => { const k = STATS.clubs[c.id];
    return `<tr><td>${c.name}</td><td>${k.n}</td><td>${c.putter ? '–' : k.full ? Math.round(k.carry / k.full) + ' yd' : '–'}</td><td>${c.putter ? '–' : k.best ? k.best + ' yd' : '–'}</td><td>${k.imp ? Math.round(k.cs / k.imp * 2.045) + ' mph' : '–'}</td><td>${k.imp ? (k.sm / k.imp).toFixed(2) : '–'}</td><td>${c.putter ? '–' : pct(k.pure, k.n)}</td></tr>`; }).join('');
  return rows ? `<p class="sm">Carry numbers count full swings only (90% power or more). Hit balls on the Driving Range to fill this in fast.</p>
    <div class="pfscroll"><table class="lb pftab"><tr><th>Club</th><th>Shots</th><th>Avg carry</th><th>Longest</th><th>Club speed</th><th>Smash</th><th>Pure</th></tr>${rows}</table></div>` : '<p>No shots recorded yet.</p>';
}
function pfRecords() {
  const best = [];
  for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (!k || !k.startsWith('sg2:best:')) continue; const p = k.split(':'), v = store.get(k, null); if (v === null) continue;
    const m = p[2], c = COURSES.find(x => x.id === p[3]), mn = (MODES.find(x => x.id === m) || { name: m }).name;
    const val = m === 'tour' ? (v === 1 ? 'Champion' : '#' + v) : m === 'stroke' ? v + ' strokes' : m === 'match' ? v + ' wins' : m === 'ctp' ? v + ' pts' : m === 'drive' ? v + ' yd' : v;
    best.push(`<tr><td>${mn}${p[4] ? ' · ' + p[4] + ' holes' : ''}</td><td>${c ? escH(c.name) : escH(p[3])}</td><td>${val}</td></tr>`); }
  const rec = STATS.recent.map(e => `<tr><td>${new Date(e.d).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</td><td>${(MODES.find(x => x.id === e.m) || { name: e.m }).name}</td><td>${escH(e.c)}</td><td>${e.s != null ? e.s + ' (' + toPar(e.s - e.p) + ')' + (e.r != null ? ' · ' + (e.r === 0 ? 'AS' : Math.abs(e.r) + (e.r > 0 ? ' up' : ' down')) : '') : e.pts != null ? e.pts + ' pts' : e.yd != null ? e.yd + ' yd' : ''}</td></tr>`).join('');
  return `<h3>Personal bests</h3>${best.length ? `<div class="pfscroll"><table class="lb pftab"><tr><th>Mode</th><th>Course</th><th>Best</th></tr>${best.join('')}</table></div>` : '<p class="sm">None yet.</p>'}
    <h3>Recent rounds</h3>${rec ? `<div class="pfscroll"><table class="lb pftab"><tr><th>Date</th><th>Mode</th><th>Course</th><th>Result</th></tr>${rec}</table></div>` : '<p class="sm">Finish a round and it shows up here.</p>'}
    <p class="sm" style="margin-top:14px">Statistics are kept on this device. <a href="#" id="pfReset">Reset statistics</a></p>`;
}
function pfRender() {
  const B = $('profBody'); if (!B) return;
  const tabs = [['profile', '👤 Profile'], ['stats', '📊 Statistics'], ['clubs', '🏌️ Clubs'], ['records', '🏅 Records']];
  B.innerHTML = `<div class="cartabs">${tabs.map(t => `<button data-pf="${t[0]}" class="${PF.tab === t[0] ? 'on' : ''}">${t[1]}</button>`).join('')}</div>` +
    (PF.tab === 'stats' ? pfStats() : PF.tab === 'clubs' ? pfClubs() : PF.tab === 'records' ? pfRecords() : pfProfile());
  B.querySelectorAll('[data-pf]').forEach(b => b.onclick = () => { PF.tab = b.dataset.pf; sfx.tick(); pfRender(); });
  const r = $('pfReset'); if (r) r.onclick = e => { e.preventDefault(); if (confirm('Reset all statistics on this device? Your tokens, items and personal bests stay.')) { STATS = ST0(); statSave(); pfRender(); } };
}
function profOpen(tab) { if (tab) PF.tab = tab; $('prof').classList.add('show'); pfRender(); }
$('mProf').onclick = () => { ac(); profOpen(); };
$('profClose').onclick = () => $('prof').classList.remove('show');
