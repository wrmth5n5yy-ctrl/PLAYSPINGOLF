// ---------------- team co-op formats (scramble, alternate shot, team skins) ----------------
// Host-authoritative on top of Net/CO from 24-co-op.js. Solo co-op ('solo') keeps the original behaviour: every
// hook below returns early unless a team format is running. No wagers, no prizes: team play grants no token awards.
// Messages (guest -> host): tsync, tshot, tpick, tball, temo. (host -> guest): tstate, tballs, temo, tresume.
const TEAM_FMTS = { solo: 'Solo balls (classic)', scramble: '2v2 Scramble', alt: '2v2 Alternate shot', skins: 'Team skins' };
const TEAM_EMO = ['👍', '👏', '🔥', '😮', '😂', '🙈', 'Nice shot!', 'Good luck!', 'Unlucky!', 'Your pick!'];
const TEAM_LIEPEN = { green: 0, fringe: 3, fairway: 5, tee: 5, rough: 20, sand: 30 };
const TEAM = { fmt: 'solo', hs: {}, balls: {}, ballsDirty: false, tok: {}, myTok: '', resuming: false, lastEmo: 0, emoAt: {}, cur: null, sent: null, iv: null, hiv: null };
const teamOn = () => !!(S.coop && CO.on && TEAM.fmt !== 'solo');
const teamShared = () => teamOn() && (TEAM.fmt === 'scramble' || TEAM.fmt === 'alt');
const teamOf = id => ((CO.cfg && CO.cfg.teams) || {})[id];
const teamMates = t => CO.players.filter(p => teamOf(p.id) === t);
const teamLive = t => teamMates(t).filter(p => !p.off);
const teamName = id => { const p = CO.players.find(q => q.id === id); return p ? p.name : 'Player'; };
const teamFin = v => typeof v === 'number' && Number.isFinite(v);

// ---- lobby: format picker injected into #coCfg, team badges on the player list ----
(function teamInjectUI() {
  const cfg = $('coCfg');
  if (cfg && !$('coFmt')) { const l = document.createElement('label'); l.className = 'tmFmt'; l.innerHTML = 'Format <select id="coFmt">' + Object.entries(TEAM_FMTS).map(([k, v]) => `<option value="${k}">${v}</option>`).join('') + '</select>'; cfg.appendChild(l); }
  if (!$('tmBar')) { const b = document.createElement('div'); b.id = 'tmBar'; b.innerHTML = TEAM_EMO.map((e, i) => `<button data-e="${i}"${i > 5 ? ' class="txt"' : ''}>${e}</button>`).join(''); b.onclick = ev => { const t = ev.target.closest('button'); if (t) teamEmote(+t.dataset.e); }; document.body.appendChild(b); }
  if (!$('tmMap')) { const c = document.createElement('canvas'); c.id = 'tmMap'; c.width = 150; c.height = 200; document.body.appendChild(c); }
  if (!$('tmPanel')) { const p = document.createElement('div'); p.id = 'tmPanel'; document.body.appendChild(p); }
})();
function teamCfgExtra() { // merged into coCfgFromUI(); empty for solo so the classic cfg is unchanged
  const sel = $('coFmt'), fmt = sel && TEAM_FMTS[sel.value] ? sel.value : 'solo';
  if (fmt === 'solo') return {};
  const prev = (CO.cfg && CO.cfg.teams) || {}, teams = {}, n = { A: 0, B: 0 };
  for (const p of CO.players) if (prev[p.id] === 'A' || prev[p.id] === 'B') { teams[p.id] = prev[p.id]; n[prev[p.id]]++; }
  for (const p of CO.players) if (!teams[p.id]) { const t = n.A <= n.B ? 'A' : 'B'; teams[p.id] = t; n[t]++; }
  return { fmt, teams };
}
function teamLobby() {
  const cfg = CO.cfg, fmt = cfg && cfg.fmt; if (!CO.on || !fmt || fmt === 'solo') return;
  const rows = $('coPlayers').children;
  CO.players.forEach((p, i) => {
    const r = rows[i], t = teamOf(p.id); if (!r) return;
    const s = document.createElement('span'); s.className = 'tmBadge tm' + (t || 'X'); s.textContent = t ? 'Team ' + t : '—'; r.appendChild(s);
    if (CO.host && !CO.started) { r.classList.add('tmSwap'); r.title = 'Click to switch team'; r.onclick = () => { cfg.teams[p.id] = t === 'A' ? 'B' : 'A'; CO.cfg = coCfgFromUI(); coBroadcast(); }; }
  });
  const inf = $('coInfo'); if (inf) inf.textContent += ' · ' + (TEAM_FMTS[fmt] || fmt);
}
function teamPlan(cfg, plan) { if (cfg.fmt && cfg.fmt !== 'solo') plan.forEach(p => { p.ws = (Math.random() * 2147483647) | 0; }); } // shared wind seed per hole

// ---- round lifecycle ----
function teamBegin(cfg) {
  teamEnd(true); TEAM.fmt = cfg && TEAM_FMTS[cfg.fmt] ? cfg.fmt : 'solo'; if (TEAM.fmt === 'solo') return;
  document.body.classList.add('tmOn');
  TEAM.iv = setInterval(teamTick, 250);
  if (CO.host) TEAM.hiv = setInterval(teamHostTick, 300);
}
function teamEnd(soft) {
  clearInterval(TEAM.iv); clearInterval(TEAM.hiv); TEAM.iv = TEAM.hiv = null;
  for (const k in TEAM.hs) clearTimeout(TEAM.hs[k].pickT);
  TEAM.hs = {}; TEAM.balls = {}; TEAM.cur = null; TEAM.sent = null; TEAM.fmt = 'solo';
  if (!soft) { TEAM.tok = {}; TEAM.myTok = ''; TEAM.resuming = false; }
  document.body.classList.remove('tmOn'); teamPanel('');
}
const tSend = m => { if (CO.host) teamHostMsg(CO.me, m); else Net.toHost(m); };
const tTo = (id, m) => { if (id === CO.me) teamGuestMsg(m); else Net.to(id, m); };

// ---- shared wind: same base and gusts for every player on hole i, stroke k ----
function teamWind(first, wm) {
  if (!teamOn()) return false; const pl = CO.plan && CO.plan[S.hi]; if (!pl || !teamFin(pl.ws)) return false;
  const rr = mulb(pl.ws), calm = rr() < .2; S.windBase = { spd: (calm ? 1 + rr() * 3 : 3 + rr() * 13) * wm, ang: rr() * 360 };
  const g = mulb(pl.ws + 7919 * ((first ? 0 : S.strokes) + 1));
  let spd = Math.max(0, S.windBase.spd * (0.85 + g() * .3) + (g() - .5) * 2); const ang = (S.windBase.ang + (g() - .5) * 30) * RAD;
  S.mph = spd; if (CO.mods) S.mph = spd *= CO.mods.wind * S.pm.wind; S.wind = { x: Math.sin(ang) * spd * MPH * 1.2, y: Math.cos(ang) * spd * MPH * 1.2 }; if (hk('nowind')) { S.mph = 0; S.wind = { x: 0, y: 0 }; }
  return true;
}
const teamNoAward = () => teamOn();

// ---- client side of shared-ball formats ----
function teamHoleStart(i) { if (!teamShared()) return; TEAM.cur = null; S.state = 'teamwait'; teamPanel('<b>Syncing with your team…</b>'); tSend({ t: 'tsync', hi: i }); }
function teamShot(b, holed, water) { // finishShot hook on the player who just hit; returns true when team play takes over
  if (!teamShared()) return false;
  const lie = water ? 'water' : terrain(b.x, b.y);
  const packet = { t: 'tshot', hi: S.hi, k: S.strokes, x: b.x, y: b.y, done: holed ? 'holed' : water ? 'water' : '', lie };
  S.ball = { x: b.x, y: b.y }; S.state = 'teamwait';
  if (water) big(b.done === 'out' ? 'Out of bounds' : 'Splash! 💦', '#8fd8ff');
  teamPanel(TEAM.fmt === 'scramble' ? '<b>Shot in.</b> Waiting for your teammate…' : '<b>Shot in.</b> Your partner plays next.');
  tSend(packet); // The host may synchronously apply a result or show the picker.
  return true;
}
function teamApply(st) {
  if (!teamShared() || !S.round || st.hi !== S.hi || !S.hole) return;
  TEAM.cur = st;
  if (st.done) { if (S.state !== 'holeover' && S.state !== 'loading') { S.strokes = st.strokes; teamPanel(''); holeOut(!!st.pickup); } return; }
  if (st.opts) {
    S.state = 'teamwait';
    teamPanel(`<b>Pick the team ball</b> (stroke ${st.k + 1})<div class="tmOpts">${st.opts.map(o => `<button data-p="${escH(o.pid)}"${o.water ? ' class="bad"' : ''}>${escH(teamName(o.pid))}: ${o.water ? 'water (+1)' : Math.round(o.d) + ' yd · ' + escH((LIES[o.lie] || { name: o.lie }).name)}</button>`).join('')}</div><small>Auto-picks the best ball in ${Math.max(0, Math.round((st.pickAt - Date.now()) / 1000))}s</small>`);
    $('tmPanel').querySelectorAll('button[data-p]').forEach(bt => { bt.onclick = () => tSend({ t: 'tpick', hi: st.hi, k: st.k + 1, pid: bt.dataset.p }); });
    return;
  }
  if (S.state === 'power' || S.state === 'acc' || S.state === 'flight') return; // mid-swing: keep this shot's stroke count; the result syncs after
  const moved = !S.ball || Math.hypot(S.ball.x - st.lie.x, S.ball.y - st.lie.y) > .01 || S.strokes !== st.k;
  if (moved) { S.ball = { x: st.lie.x, y: st.lie.y }; S.last = { x: st.lie.x, y: st.lie.y }; S.strokes = st.k; }
  const mine = TEAM.fmt === 'scramble' ? !(st.sub || []).includes(CO.me) : st.turnId === CO.me;
  if (mine) { if (moved || S.state !== 'aim') newShot(); teamPanel(TEAM.fmt === 'alt' ? '<b>Your shot</b>' : ''); if (TEAM.fmt === 'alt') setTimeout(() => TEAM.cur === st && teamPanel(''), 1800); }
  else { S.state = 'teamwait'; teamPanel(TEAM.fmt === 'alt' ? `<b>${escH(teamName(st.turnId))}</b> is hitting…` : '<b>Waiting for your teammate…</b>'); }
}
function teamPanel(html) { const p = $('tmPanel'); if (!p) return; p.innerHTML = html; p.classList.toggle('show', !!html); }

// ---- host: team hole state ----
function teamHostState(t, hi) {
  let st = TEAM.hs[t];
  if ((!st && hi !== 0) || (st && hi > st.hi && (!st.done || hi !== st.hi + 1))) return null;
  if (!st || hi > st.hi) {
    if (st) clearTimeout(st.pickT);
    const live = teamLive(t), all = teamMates(t), first = all.length ? all[hi % all.length] : null;
    st = TEAM.hs[t] = { hi, lie: { x: 0, y: 0 }, k: 0, turnId: first && !first.off ? first.id : live[0] ? live[0].id : null, pend: {}, opts: null, done: false, strokes: 0, pickup: false, pendAt: 0, pickAt: 0 };
  }
  return st.hi === hi ? st : null;
}
const teamStateMsg = st => ({ t: 'tstate', hi: st.hi, k: st.k, lie: st.lie, turnId: st.turnId, done: st.done, strokes: st.strokes, pickup: st.pickup, opts: st.opts, pickAt: st.pickAt, sub: Object.keys(st.pend) });
function teamCast(t) { const st = TEAM.hs[t]; if (!st) return; const m = teamStateMsg(st); for (const p of teamLive(t)) tTo(p.id, m); }
function teamNextTurn(t, st) { const live = teamLive(t); if (!live.length) { st.turnId = null; return; } const i = live.findIndex(p => p.id === st.turnId); st.turnId = live[(i + 1) % live.length].id; }
function teamApplyResult(t, st, r) { // r: { x, y, done, k }
  const par = S.round && S.round.holes[st.hi] ? S.round.holes[st.hi].par : 4;
  st.pend = {}; st.opts = null; st.pendAt = 0; clearTimeout(st.pickT);
  if (r.done === 'holed') { st.done = true; st.strokes = r.k; }
  else {
    if (r.done === 'water') st.k = r.k + 1; else { st.k = r.k; st.lie = { x: r.x, y: r.y }; }
    if (st.k >= par + 5) { st.done = true; st.pickup = true; st.strokes = par + 6; }
    if (TEAM.fmt === 'alt') teamNextTurn(t, st);
  }
  teamCast(t);
}
function teamScore(o, st) { if (o.done === 'water') return 1e9; const h = S.round && S.round.holes[st.hi]; const d = h ? Math.hypot(o.x - h.px, o.y - h.py) : 0; return d + (TEAM_LIEPEN[o.lie] !== undefined ? TEAM_LIEPEN[o.lie] : 25); }
function teamTryResolve(t) {
  const st = TEAM.hs[t]; if (!st || st.done || st.opts || TEAM.fmt !== 'scramble') return;
  const ids = Object.keys(st.pend); if (!ids.length) return;
  const holed = ids.find(id => st.pend[id].done === 'holed'); if (holed) return teamApplyResult(t, st, st.pend[holed]);
  const live = teamLive(t), waiting = live.some(p => !st.pend[p.id]);
  if (waiting && Date.now() - st.pendAt < 90000) { teamCast(t); return; }
  if (ids.length === 1) return teamApplyResult(t, st, st.pend[ids[0]]);
  const h = S.round && S.round.holes[st.hi];
  st.opts = ids.map(id => { const o = st.pend[id]; return { pid: id, d: h ? Math.hypot(o.x - h.px, o.y - h.py) : 0, lie: o.lie, water: o.done === 'water' }; });
  st.pickAt = Date.now() + 30000;
  st.pickT = setTimeout(() => { if (TEAM.hs[t] !== st || !st.opts) return; const best = Object.keys(st.pend).sort((a, b) => teamScore(st.pend[a], st) - teamScore(st.pend[b], st))[0]; teamApplyResult(t, st, st.pend[best]); }, 30000);
  teamCast(t);
}
function teamHostMsg(from, m) { // returns true when handled
  if (!m || typeof m.t !== 'string' || m.t[0] !== 't') return false;
  const own = ['tsync', 'tshot', 'tpick', 'tball', 'temo'].includes(m.t); if (!own) return false;
  if (!CO.players.some(q => q.id === from && !q.off)) return true; // only seated, connected players
  if (m.t === 'temo') {
    const e = m.e | 0, now = Date.now(); if (!teamOn() || e < 0 || e >= TEAM_EMO.length || now - (TEAM.emoAt[from] || 0) < 1000) return true;
    TEAM.emoAt[from] = now; const out = { t: 'temo', id: from, e }; Net.toAll(out); teamGuestMsg(out); return true;
  }
  if (m.t === 'tball') { if (teamOn() && teamFin(m.x) && teamFin(m.y) && Math.abs(m.x) < 3000 && Math.abs(m.y) < 4000) { TEAM.balls[from] = [m.hi | 0, Math.round(m.x * 10) / 10, Math.round(m.y * 10) / 10]; TEAM.ballsDirty = true; } return true; }
  if (!teamShared()) return true;
  const t = teamOf(from); if (!t || !S.round || (m.hi | 0) !== m.hi || m.hi < 0 || m.hi >= S.round.holes.length) return true;
  const st = teamHostState(t, m.hi);
  if (!st) return true; // an earlier hole: ignore
  if (m.t === 'tsync') { tTo(from, teamStateMsg(st)); return true; }
  if (st.done) { tTo(from, teamStateMsg(st)); return true; }
  if (m.t === 'tshot') {
    if (!teamFin(m.x) || !teamFin(m.y) || !Number.isInteger(m.k)) return true;
    const r = { x: +m.x, y: +m.y, k: m.k | 0, done: m.done === 'holed' || m.done === 'water' ? m.done : '', lie: typeof m.lie === 'string' && (Object.hasOwn(LIES,m.lie) || m.lie === 'water') ? m.lie : 'rough' };
    if ((r.done !== 'water' && ballOutside(S.round.holes[st.hi],{x:r.x,y:r.y,z:0})) || r.k !== st.k + 1 || !teamFin(r.x) || !teamFin(r.y) || Math.abs(r.x) > 3000 || Math.abs(r.y) > 4000 || st.opts) { tTo(from, teamStateMsg(st)); return true; }
    if (TEAM.fmt === 'alt') { if (from !== st.turnId) { tTo(from, teamStateMsg(st)); return true; } teamApplyResult(t, st, r); return true; }
    if (st.pend[from]) return true;
    if (!Object.keys(st.pend).length) st.pendAt = Date.now();
    st.pend[from] = r; teamTryResolve(t); return true;
  }
  if (m.t === 'tpick') { if (st.opts && (m.k | 0) === st.k + 1 && typeof m.pid === 'string' && Object.hasOwn(st.pend,m.pid)) teamApplyResult(t, st, st.pend[m.pid]); return true; }
  return true;
}
function teamPlayerOff(id) { // host: a player dropped; don't let their team wait on them
  if (!CO.host) return;
  for (const k in TEAM.tok) if (TEAM.tok[k].pid === id) TEAM.tok[k].exp = Date.now() + 600000;
  if (!teamShared()) return;
  for (const t in TEAM.hs) { const st = TEAM.hs[t]; if (st.done) continue; if (TEAM.fmt === 'alt' && st.turnId === id) { teamNextTurn(t, st); teamCast(t); } else teamTryResolve(t); }
}
function teamHostTick() {
  if (!teamOn()) return;
  if (TEAM.ballsDirty) { TEAM.ballsDirty = false; const m = { t: 'tballs', b: TEAM.balls }; Net.toAll(m); }
  if (TEAM.fmt === 'scramble') for (const t in TEAM.hs) { const st = TEAM.hs[t]; if (!st.done && !st.opts && st.pendAt && Date.now() - st.pendAt >= 90000) teamTryResolve(t); }
}

// ---- guest receive (also used locally by the host) ----
function teamGuestMsg(m) {
  if (!m || typeof m.t !== 'string') return false;
  if (m.t === 'tresume') { if (typeof m.tok === 'string' && /^[0-9a-f]{32}$/.test(m.tok)) TEAM.myTok = m.tok; return true; }
  if (m.t === 'welcome' && m.resumed) { toast('🔌 Reconnected to the room'); setTimeout(() => { if (teamShared() && S.round) tSend({ t: 'tsync', hi: S.hi }); }, 400); return false; }
  if (m.t === 'tstate') { teamApply(m); return true; }
  if (m.t === 'tballs') { if (m.b && typeof m.b === 'object') { const own = TEAM.balls[CO.me]; TEAM.balls = m.b; if (own) TEAM.balls[CO.me] = own; } return true; }
  if (m.t === 'temo') { const e = m.e | 0; if (teamOn() && e >= 0 && e < TEAM_EMO.length) toast(`<b>${escH(teamName(m.id))}</b> ${TEAM_EMO[e]}`, 2200); return true; }
  return false;
}
function teamEmote(e) { if (!teamOn()) return; const now = Date.now(); if (now - TEAM.lastEmo < 1500) return; TEAM.lastEmo = now; tSend({ t: 'temo', e }); }

// ---- live ball markers: report own ball, draw everyone's on a mini-map ----
function teamTick() {
  if (!teamOn() || !S.hole) return;
  const f = S.state === 'flight' && S.flying, x = f ? f.x : S.ball ? S.ball.x : 0, y = f ? f.y : S.ball ? S.ball.y : 0, s = TEAM.sent, now = Date.now();
  if (!s || s.hi !== S.hi || Math.hypot(s.x - x, s.y - y) > .3 || now - s.at > 2000) {
    TEAM.sent = { hi: S.hi, x, y, at: now }; TEAM.balls[CO.me] = [S.hi, x, y];
    if (CO.host) TEAM.ballsDirty = true; else Net.toHost({ t: 'tball', hi: S.hi, x, y });
  }
  teamDrawMap();
}
function teamDrawMap() {
  const c = $('tmMap'), h = S.hole; if (!c || !h || !h.path) return;
  const g = c.getContext('2d'), W = c.width, H = c.height; g.clearRect(0, 0, W, H);
  let x0 = -20, x1 = 20, y0 = -15, y1 = h.len + 20; for (const p of h.path) { x0 = Math.min(x0, p[0] - 20); x1 = Math.max(x1, p[0] + 20); }
  const k = Math.min((W - 16) / (x1 - x0), (H - 16) / (y1 - y0)), X = x => W / 2 + (x - (x0 + x1) / 2) * k, Y = y => H - 8 - (y - y0) * k;
  g.fillStyle = 'rgba(10,30,20,.55)'; g.fillRect(0, 0, W, H);
  g.strokeStyle = '#6fcf6a'; g.lineWidth = Math.max(4, h.fw * k); g.lineCap = 'round'; g.beginPath(); h.path.forEach((p, i) => i ? g.lineTo(X(p[0]), Y(p[1])) : g.moveTo(X(p[0]), Y(p[1]))); g.stroke();
  g.fillStyle = '#a8ee90'; g.beginPath(); g.arc(X(h.gx), Y(h.gy), Math.max(4, h.gr * k), 0, 7); g.fill();
  g.fillStyle = '#e33'; g.fillRect(X(h.px) - 1, Y(h.py) - 7, 2, 7);
  for (const id in TEAM.balls) {
    const b = TEAM.balls[id]; if (!Array.isArray(b) || b[0] !== S.hi || !teamFin(b[1]) || !teamFin(b[2])) continue;
    const t = teamOf(id), px = X(Math.max(x0, Math.min(x1, b[1]))), py = Y(Math.max(y0, Math.min(y1, b[2])));
    g.fillStyle = t === 'B' ? '#ff9f43' : t === 'A' ? '#4aa3ff' : '#ddd'; g.strokeStyle = id === CO.me ? '#fff' : '#123'; g.lineWidth = 1.5;
    g.beginPath(); g.arc(px, py, 4, 0, 7); g.fill(); g.stroke();
    g.fillStyle = '#fff'; g.font = '9px Fredoka, sans-serif'; g.fillText(teamName(id).slice(0, 6), px + 5, py + 3);
  }
}

// ---- reconnect: single-use 128-bit resume tokens, host memory only, valid 10 min after a drop, bound to device id ----
function teamIssueToken(id) {
  if (!CO.host || id === CO.me) return; const p = CO.players.find(q => q.id === id); if (!p) return;
  for (const k in TEAM.tok) if (TEAM.tok[k].pid === id) delete TEAM.tok[k];
  const a = new Uint8Array(16); crypto.getRandomValues(a); const tok = Array.from(a, v => v.toString(16).padStart(2, '0')).join('');
  TEAM.tok[tok] = { pid: id, did: p.did || '', exp: 0 }; Net.to(id, { t: 'tresume', tok });
}
function teamRevoke(id) { for (const k in TEAM.tok) if (TEAM.tok[k].pid === id) delete TEAM.tok[k]; }
function teamResumeFind(m) {
  if (!CO.host || !m || typeof m.resume !== 'string' || !/^[0-9a-f]{32}$/.test(m.resume)) return null;
  const rec = TEAM.tok[m.resume]; if (!rec) return null;
  if (rec.exp && Date.now() > rec.exp) { delete TEAM.tok[m.resume]; return null; }
  const p = CO.players.find(q => q.id === rec.pid); if (!p || !p.off) return null;
  if (rec.did && rec.did !== (typeof m.did === 'string' ? m.did.slice(0, 24) : '')) return null;
  return { tok: m.resume, p };
}
function teamResumeBind(r, from) {
  delete TEAM.tok[r.tok]; const p = r.p, old = p.id; p.id = from; p.off = false;
  if (CO.cfg && CO.cfg.teams && CO.cfg.teams[old]) { CO.cfg.teams[from] = CO.cfg.teams[old]; delete CO.cfg.teams[old]; }
  if (TEAM.balls[old]) { TEAM.balls[from] = TEAM.balls[old]; delete TEAM.balls[old]; }
  for (const t in TEAM.hs) { const st = TEAM.hs[t]; if (st.opts) st.opts.forEach(o=>{if(o.pid===old)o.pid=from;}); if (st.turnId === old) st.turnId = from; if (st.pend[old]) { st.pend[from] = st.pend[old]; delete st.pend[old]; } }
  if (TEAM.emoAt[old]) { TEAM.emoAt[from] = TEAM.emoAt[old]; delete TEAM.emoAt[old]; }
  teamIssueToken(from); toast(`🔌 ${escH(p.name)} reconnected`);
}
function teamTryResume() { // guest: host connection dropped. true = handled (don't leave yet)
  if (TEAM.resuming) return true;
  if (!CO.on || CO.host || !S.coop || !CO.started || !teamOn() || !TEAM.myTok || Net.bcMode || !Net.code) return false;
  TEAM.resuming = true; const code = Net.code, tok = TEAM.myTok; TEAM.myTok = '';
  toast('📡 Connection lost. Reconnecting…', 4000);
  (async () => {
    for (const wait of [1200, 3000, 5000, 8000, 12000]) {
      await new Promise(r => setTimeout(r, wait)); if (!CO.on) break;
      try {
        try { Net.peer && Net.peer.destroy(); } catch (e) { } Net.peer = null; Net.hostConn = null;
        await Net.joinGame(code);
        const adm = isOwnerDev() ? await admToken() : '';
        Net.toHost({ t: 'hello', name: myName(), did: myDid(), uid: SAVE.uid, adm, resume: tok });
        TEAM.resuming = false; return;
      } catch (e) { }
    }
    TEAM.resuming = false; if (CO.on) { toast('Could not reconnect to the host'); coLeave(); }
  })();
  return true;
}

// ---- boards ----
function teamBoardHTML() {
  const fmt = TEAM.fmt !== 'solo' ? TEAM.fmt : CO.cfg && CO.cfg.fmt; if (!fmt || fmt === 'solo' || !S.round) return '';
  const hs = S.round.holes, tm = { A: teamMates('A'), B: teamMates('B') };
  if (fmt === 'skins') {
    const sk = { A: 0, B: 0 }; let carry = 0, decided = 0;
    for (let i = 0; i < hs.length; i++) {
      const best = {}; let ok = true;
      for (const t of ['A', 'B']) { const live = tm[t].filter(p => !p.off), sc = live.map(p => p.sc[i]); if (!live.length || sc.some(v => v === undefined)) { ok = false; break; } best[t] = Math.min(...sc); }
      if (!ok) break; decided++; carry++;
      if (best.A !== best.B) { sk[best.A < best.B ? 'A' : 'B'] += carry; carry = 0; }
    }
    return `<div class="tmBoard"><b>Team skins</b> <span class="tmA">A ${sk.A}</span> · <span class="tmB">B ${sk.B}</span>${carry ? ` · ${carry} carrying` : ''} <small>(${decided} holes, just for fun)</small></div>`;
  }
  const row = t => { let r = 0, n = 0; for (let i = 0; i < hs.length; i++) { const v = tm[t].map(p => p.sc[i]).find(x => x !== undefined); if (v !== undefined) { r += v - hs[i].par; n++; } } return `<span class="tm${t}">Team ${t} <b>${relTxt(r)}</b> <small>thru ${n}</small></span>`; };
  return `<div class="tmBoard"><b>${TEAM_FMTS[fmt]}</b> ${row('A')} · ${row('B')}</div>`;
}
