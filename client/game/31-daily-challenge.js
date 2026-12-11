// =====================================================================
// DAILY CHALLENGE + LIVE LEADERBOARD + USERNAMES + CHRISTMAS
// Everyone gets the same challenge each day (resets at midnight Eastern). Best score counts, 3 tries a day.
// =====================================================================
function mulb(a) { a = a >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const etDay = (t = Date.now()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(t));
const etNum = k => Math.round(Date.UTC(+k.slice(0, 4), +k.slice(5, 7) - 1, +k.slice(8, 10)) / 864e5);
const DAILY_TYPES = ['ctp', 'drive', 'sprint', 'ctp', 'drive', 'sprint', 'xmas'];
const DTYPE = {
  ctp: { n: 'Closest to the Pin', ic: '🎯', d: '5 approach shots. Every foot counts: points for how close you finish.', unit: 'pts', low: false, fmt: s => s + ' pts' },
  drive: { n: 'Long Drive', ic: '🚀', d: '5 drives. Your longest drive that stays on the fairway is your score.', unit: 'yd', low: false, fmt: s => s + ' yd' },
  sprint: { n: '3-Hole Sprint', ic: '⏱', d: 'Three holes, lowest score to par wins.', unit: '', low: true, fmt: s => s === 0 ? 'E' : (s > 0 ? '+' : '') + s },
  xmas: { n: 'Christmas Classic', ic: '🎄', d: 'Three snowy holes at North Pole Pines. Lowest score to par wins.', unit: '', low: true, fmt: s => s === 0 ? 'E' : (s > 0 ? '+' : '') + s },
};
const DTRIES = 3;
const HOLIDAY = (() => { const d = new Date(), m = d.getMonth(), day = d.getDate(); return (m === 11 && day >= 1) || (m === 0 && day <= 6); })();
const XMAS_I = COURSES.findIndex(c => c.id === 'northpole');
const dTypeFor = k => { const n = etNum(k), m = +k.slice(5, 7), dd = +k.slice(8, 10), hol = m === 12 || (m === 1 && dd <= 6); let t = DAILY_TYPES[((n % 7) + 7) % 7]; if (t === 'xmas' && !hol) t = 'sprint'; if (hol && t === 'sprint' && n % 2) t = 'xmas'; return t; }; // must match the server
let DCUR = { day: etDay(), type: null, n: 0 }; DCUR.n = etNum(DCUR.day); DCUR.type = dTypeFor(DCUR.day);
async function dailySync() { try { const r = await fetch('/api/daily', { cache: 'no-store' }); if (r.ok) { const j = await r.json(); if (j.day) { DCUR = { day: j.day, type: j.type, n: j.n }; } } } catch (e) { } }
function dailyCourse(d) {
  if (d.type === 'xmas' && XMAS_I >= 0) return XMAS_I;
  const pool = COURSES.map((c, i) => i).filter(i => !COURSES[i].xmas); return pool[(d.n * 7 + 3) % pool.length];
}
const dStore = day => store.get('sg2:daily:' + day, { tries: 0, best: null });
function dailyStart() {
  const d = DCUR, st = dStore(d.day);
  if (BANW.on) return toast('⛔ Banned players can’t play the Daily Challenge.');
  if (st.tries >= DTRIES) return toast(`You've used all ${DTRIES} tries today. A new challenge starts at midnight Eastern.`, 4500);
  st.tries++; store.set('sg2:daily:' + d.day, st);
  const prev = S.daily ? S.daily.prev : { mode: S.mode, course: S.course, nHoles: S.nHoles };
  S.rtg = null; S.career = null; refreshBuild(); S.coop = false;
  S.daily = { day: d.day, type: d.type, n: d.n, prev, hacked: !!(HK && HK.unlocked && HK.on && Object.values(HK.on).some(Boolean)) };
  S.mode = d.type === 'ctp' ? 'ctp' : d.type === 'drive' ? 'drive' : 'stroke'; S.nHoles = 3; S.course = dailyCourse(d);
  if (!DIFFBK) DIFFBK = { ...DIFF }; Object.assign(DIFF, DIFF_PRE[1].v); syncDiff(); // everyone plays on Normal
  const wxBk = [S.wxSel, S.tmSel]; S.wxSel = 0; S.tmSel = 0;
  const R0 = Math.random; Math.random = mulb(d.n * 977 + 31); // same holes, weather and wind for everyone today
  try { startRound(); } finally { Math.random = R0; [S.wxSel, S.tmSel] = wxBk; }
  $('daily').classList.remove('show'); toast(`${DTYPE[d.type].ic} <b>Daily Challenge</b> · try ${st.tries} of ${DTRIES}`, 3200);
}
function dailyScore() {
  const t = S.daily.type, hs = S.round.holes;
  if (t === 'ctp') return S.points.reduce((a, b) => a + (b || 0), 0);
  if (t === 'drive') return Math.max(0, ...S.points.map(x => x || 0));
  return S.scores.reduce((a, b) => a + b, 0) - hs.reduce((a, h) => a + h.par, 0);
}
async function dailyFinish() {
  const d = S.daily, sc = dailyScore(), T = DTYPE[d.type], st = dStore(d.day), better = st.best == null || (T.low ? sc < st.best : sc > st.best);
  if (better) { st.best = sc; store.set('sg2:daily:' + d.day, st); }
  const left = DTRIES - st.tries;
  const box = document.createElement('div'); box.className = 'dres'; box.innerHTML = `<b>${T.ic} Daily Challenge: ${T.fmt(sc)}</b><span id="dresMsg">${d.hacked ? 'Owner tools were on, so this score isn’t posted.' : 'Posting to the live leaderboard…'}</span>`;
  const oc = $('ocard'), btns = oc.lastElementChild; oc.insertBefore(box, btns);
  setTimeout(() => { const a = $('again'); if (a) { a.textContent = left > 0 ? `Try again (${left} left)` : 'Leaderboard'; a.onclick = () => { $('overlay').classList.remove('show'); if (left > 0) dailyStart(); else { openMenu(); dailyOpen(); } }; } }, 0);
  if (d.hacked) return;
  if (!UN.name) { $('dresMsg').innerHTML = 'Pick a username to post your score. <button class="ib" id="dresName">Pick a username</button>'; $('dresName').onclick = () => { $('overlay').classList.remove('show'); openMenu(); dailyOpen(); }; UN.pending = { day: d.day, score: st.best }; return; }
  const r = await dailyPost(d.day, st.best);
  $('dresMsg').innerHTML = r.ok ? `Your best today is <b>#${r.rank}</b> of ${r.total} players${better ? ' · new personal best!' : ''}` : escH(r.error || 'Couldn’t reach the leaderboard. Your best score is saved and will post next time.');
}
async function dailyPost(day, score) {
  try { const r = await fetch('/api/lb', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ uid: SAVE.uid, did: myDid(), day, score }) }); const j = await r.json(); if (!r.ok) return { error: j.error, needName: j.needName }; return { ok: true, ...j }; } catch (e) { return { error: '' }; }
}
// ---- usernames ----
const UN = { name: store.get('sg2:uname', ''), pending: null, loaded: false, ver: 0, err: '', edit: false };
async function unLoad() { const v = UN.ver; try { const r = await fetch('/api/name?uid=' + encodeURIComponent(SAVE.uid), { cache: 'no-store' }); if (r.ok && v === UN.ver) { const j = await r.json(); UN.name = j.name || ''; store.set('sg2:uname', UN.name); if (UN.name) { SET.name = UN.name.slice(0, 14); saveSet(); } } } catch (e) { } UN.loaded = true; }
async function unSave(name) {
  const r = await fetch('/api/name', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ uid: SAVE.uid, did: myDid(), name }) });
  const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || 'Couldn’t save that username.');
  UN.ver++; UN.edit = false; UN.err = ''; UN.name = j.name; store.set('sg2:uname', UN.name); SET.name = UN.name.slice(0, 14); saveSet();
  if (UN.pending) { const p = UN.pending; UN.pending = null; if (p.score != null) await dailyPost(p.day, p.score); }
  else { const st = dStore(DCUR.day); if (st.best != null) await dailyPost(DCUR.day, st.best); }
}
// ---- panel ----
const DL = { tab: 'today', data: null, t: 0, timer: null, err: '' };
function dailyOpen() { $('daily').classList.add('show'); if (!UN.loaded) unLoad().then(dailyRender); dailyRender(); dailyFetch(); clearInterval(DL.timer); DL.timer = setInterval(() => { if (!$('daily').classList.contains('show')) return clearInterval(DL.timer); if (!document.hidden) dailyFetch(); }, 15000); }
async function dailyFetch() {
  const day = DL.tab === 'today' ? DCUR.day : etDay(Date.now() - 864e5);
  try { const r = await fetch('/api/lb?day=' + day + '&uid=' + encodeURIComponent(SAVE.uid), { cache: 'no-store' }); const j = await r.json(); if (!r.ok) throw new Error(j.error || 'offline'); DL.data = j; DL.t = Date.now(); DL.err = ''; } catch (e) { DL.err = 'The leaderboard is offline right now.'; }
  dailyRender(true);
}
function dailyRender(soft) {
  const B = $('dailyBody'); if (!B) return; const d = DCUR, T = DTYPE[d.type], st = dStore(d.day), c = COURSES[dailyCourse(d)], left = Math.max(0, DTRIES - st.tries);
  const lb = DL.data, rows = lb && lb.rows || [], LT = lb ? DTYPE[lb.type] || T : T;
  const nameBox = UN.name && !UN.edit ? `<p class="sm">Playing as <b>${escH(UN.name)}</b> · <a href="#" id="unEdit">change</a></p>` : `<div class="unbox"><b>Pick a username</b><span class="sm">It shows on the live leaderboard. 3 to 16 letters or numbers, and it has to be unique.</span><div class="unrow"><input id="unIn" maxlength="16" placeholder="Username" value="${escH(UN.draft != null ? UN.draft : UN.name || (SET.name && !/^Player\d+$/.test(SET.name) ? SET.name : ''))}"><button class="ib on" id="unGo">Save</button></div><span class="err" id="unErr">${escH(UN.err)}</span></div>`;
  const html = `<div class="dhero"><div class="dic">${T.ic}</div><div><small>${new Date(d.day + 'T12:00:00').toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}</small><h2>${T.n}</h2><p>${T.d}</p><p class="sm">${escH(c.name)} · same holes, weather and wind for everyone · Normal difficulty</p></div></div>
  <div class="drow2"><div class="dstat"><b>${st.best == null ? '–' : T.fmt(st.best)}</b><span>Your best today</span></div><div class="dstat"><b>${lb && lb.me && DL.tab === 'today' ? '#' + lb.me.r : '–'}</b><span>Your rank</span></div><div class="dstat"><b>${left}</b><span>Tries left</span></div></div>
  <button class="bigb" id="dGo" ${left ? '' : 'disabled'}>${left ? (st.tries ? '▶ Try again' : '▶ Play today’s challenge') : 'Come back tomorrow'}</button>
  ${nameBox}
  <div class="cartabs dtabs"><button data-dt="today" class="${DL.tab === 'today' ? 'on' : ''}">🔴 Live today</button><button data-dt="yday" class="${DL.tab === 'yday' ? 'on' : ''}">Yesterday</button></div>
  ${DL.err ? `<p class="sm">${DL.err}</p>` : !lb ? '<p class="sm">Loading the leaderboard…</p>' : `<p class="sm">${lb.total} player${lb.total === 1 ? '' : 's'} · ${LT.n} · live, updates every 15 seconds</p><table class="lb dlb"><tr><th>#</th><th>Player</th><th>Score</th></tr>${rows.map(r => `<tr class="${r.me ? 'you' : ''}"><td>${r.r <= 3 ? ['🥇', '🥈', '🥉'][r.r - 1] : r.r}</td><td>${escH(r.n)}</td><td>${LT.fmt(r.s)}</td></tr>`).join('') || '<tr><td colspan="3">No scores yet. Be the first!</td></tr>'}${lb.me && lb.me.r > 50 ? `<tr class="you"><td>${lb.me.r}</td><td>${escH(UN.name || 'You')}</td><td>${LT.fmt(lb.me.s)}</td></tr>` : ''}</table>`}`;
  if (soft && document.activeElement && document.activeElement.id === 'unIn') { const t = B.querySelector('.dlb'); if (t) t.outerHTML = html.match(/<table class="lb dlb">[\s\S]*<\/table>/)?.[0] || t.outerHTML; return; }
  B.innerHTML = html;
  $('dGo').onclick = () => { ac(); dailyStart(); };
  B.querySelectorAll('[data-dt]').forEach(b => b.onclick = () => { DL.tab = b.dataset.dt; DL.data = null; dailyRender(); dailyFetch(); });
  if ($('unEdit')) $('unEdit').onclick = e => { e.preventDefault(); UN.edit = true; UN.draft = null; dailyRender(); };
  if ($('unIn')) $('unIn').oninput = e => { UN.draft = e.target.value; };
  if ($('unGo')) $('unGo').onclick = async () => { const v = $('unIn').value.trim(); UN.draft = v; UN.err = ''; $('unErr').textContent = ''; $('unGo').disabled = true; try { await unSave(v); UN.draft = null; toast('🏷 Username saved: ' + escH(UN.name)); } catch (e) { UN.err = e.message; } dailyRender(); dailyFetch(); };
}
$('mDaily').onclick = () => { ac(); dailyOpen(); };
$('dailyClose').onclick = () => $('daily').classList.remove('show');
dailySync().then(() => { const l = $('mDailyT'); if (l) l.textContent = `${DTYPE[DCUR.type].ic} Daily: ${DTYPE[DCUR.type].n}`; });
setTimeout(unLoad, 1200);
{ const l = $('mDailyT'); if (l) l.textContent = `${DTYPE[DCUR.type].ic} Daily: ${DTYPE[DCUR.type].n}`; }

// ---- Christmas: snow on the menu, lights, and a present to open each day Dec 1-25 ----
if (HOLIDAY) {
  document.body.classList.add('xmas');
  const sn = document.createElement('div'); sn.id = 'snowfx'; sn.setAttribute('aria-hidden', 'true');
  sn.innerHTML = Array.from({ length: 38 }, (_, i) => { const r = mulb(i * 97 + 5); return `<i style="left:${(r() * 100).toFixed(1)}%;animation-duration:${(7 + r() * 9).toFixed(1)}s;animation-delay:-${(r() * 14).toFixed(1)}s;font-size:${(8 + r() * 12).toFixed(0)}px;opacity:${(.45 + r() * .5).toFixed(2)}">${r() < .7 ? '❄' : '•'}</i>`; }).join('');
  $('menu').appendChild(sn);
  const giftBtn = $('mGift');
  const giftKey = () => 'sg2:gift:' + etDay();
  const giftAmt = () => { const d = new Date(); if (d.getMonth() !== 11 || d.getDate() > 25) return 50; return d.getDate() === 25 ? 1225 : 40 + d.getDate() * 10; };
  const giftSync = () => { if (!giftBtn) return; const got = store.get(giftKey(), false); giftBtn.style.display = ''; giftBtn.classList.toggle('opened', got); giftBtn.innerHTML = got ? '🎁 Present opened · come back tomorrow' : `🎁 Open today's present`; };
  if (giftBtn) giftBtn.onclick = () => { if (store.get(giftKey(), false)) return toast('You already opened today’s present. Another one tomorrow!'); if (BANW.on) return; const n = giftAmt(); store.set(giftKey(), true); SAVE.tokens += n; SAVE.earned += n; saveGame(); updateTok(); sfx.cheer(); big('🎁 +' + n + ' ⛁', '#ffd54a'); toast(`🎄 Merry Christmas! You unwrapped <b>${n} tokens</b>.`, 4500); giftSync(); };
  giftSync();
}

// test hooks for tests/map-audit.mjs (camera, ball and tree internals)
window.__golfStartHole = i => { document.getElementById('overlay').classList.remove('show'); startHole(i); };
window.__golfT = { doSwing, finishShot, nextHole, caddieAim, computeCaddie, trunkR, obstHit, boxPush, V, camTarget, updateCam3, camModeTarget, camFlyStart, makeBall, CLUBS, LIES, SURF, treeHit, ballPos, curClub, slopeAt, teeSD, distPath, fwPath, surfaceSD, setSnap: v => { snapV = v; }, PXY, recommendClub, lieMod, use3D: () => window.__g3on };
window.__golf = { CAM, FE, feShow, terrainFor, buildTexture, courseHoles, lieSlope, camGreenToggle, camFreeToggle, camOrbitCup, terrain, newShot, stepBall, hfAt, hfGrad, buildTerrain, rollSlope, makeHole: (typeof makeHole !== 'undefined' ? makeHole : null), dailyStart, dailyOpen, DCUR, UN, unSave, dailyScore, S, applyLook, WX, TIMES, LIVE, liveLoad, COURSES, HK, ITEMS, APPAREL, APPAREL_BY, apparelAttr, SAVE, MOD, SHOTS, renderShots, applyShot, PH, finalCard, rtgNew, rtgSim, rtgFinish, rtgOpen, rtgRating, rtgOffers, rtgEndYear, rtgPro, rtgPlay, RTG_HS, RTG_COLLEGES, rtgRoster, rtgSeason, BPP, ATTRS, carNew, carFinish, carSim, carPlay, carOpen, carRender, carRating, carEndSeason, carEvent, TOURS, PROS, BRANDS, HK, Dev, Pay, SAVE, Net, CO, coBoard, coGo, coHost, coJoin, gainXP, BP, courseLocked, DIFF, takeAdvice, buildAdvice, tourBoard, makeField, S, COURSES, MODES, startRound, openMenu, advance, doSwing, setClub, setSpin, V, startHole, finishShot, SAVE, WX, TIMES, applyLook, award, openShop, closeShop, renderShop, ITEMS, refreshBuild, ATTRS, FX, profOpen, pfRender, get STATS() { return STATS; }, get LK() { return LK; } };
})();


