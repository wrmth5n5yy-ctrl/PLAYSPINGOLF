// ---------------- co-op ----------------
const Net = { host: false, code: '', id: '', peer: null, conns: {}, hostConn: null, bc: null, bcMode: false, onMsg() { }, onJoin() { }, onLeave() { } };
const CODE_CH = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', newCode = () => Array.from({ length: 5 }, () => CODE_CH[Math.random() * CODE_CH.length | 0]).join('');
function loadPeerJS() { return new Promise((res, rej) => { if (window.Peer) return res(); const e = document.createElement('script'); e.src = 'https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js'; e.onload = res; e.onerror = () => rej(new Error('Could not load the multiplayer library. Check your connection.')); document.head.appendChild(e); }); }
Net.close = () => { try { Net.peer && Net.peer.destroy(); } catch (e) { } try { if (Net.bc) { if (!Net.host) Net.bc.postMessage({ from: Net.id, to: 'host', t: '__leave' }); Net.bc.close(); } } catch (e) { } Net.peer = null; Net.bc = null; Net.conns = {}; Net.hostConn = null; Net.host = false; Net.code = ''; };
Net.toHost = m => { if (Net.bc) Net.bc.postMessage({ from: Net.id, to: 'host', p: m }); else if (Net.hostConn && Net.hostConn.open) Net.hostConn.send(m); };
Net.toAll = m => { if (Net.bc) Net.bc.postMessage({ from: Net.id, to: 'all', p: m }); else for (const k in Net.conns) if (Net.conns[k].open) Net.conns[k].send(m); };
Net.to = (id, m) => { if (Net.bc) Net.bc.postMessage({ from: Net.id, to: id, p: m }); else if (Net.conns[id] && Net.conns[id].open) Net.conns[id].send(m); };
function bcOpen(code) {
  Net.bc = new BroadcastChannel('spg-' + code);
  Net.bc.onmessage = e => { const m = e.data; if (m.from === Net.id) return; if (m.to === 'host' && !Net.host) return; if (m.to === 'all' && Net.host) return; if (m.to !== 'host' && m.to !== 'all' && m.to !== Net.id) return;
    if (m.t === '__leave') Net.onLeave(m.from); else Net.onMsg(m.from, m.p); };
}
Net.hostGame = async () => {
  Net.host = true; Net.code = newCode();
  if (Net.bcMode) { Net.id = 'host'; bcOpen(Net.code); return Net.code; }
  await loadPeerJS();
  return new Promise((res, rej) => {
    const open = (tries) => { Net.code = newCode(); const p = new Peer('spg-' + Net.code); Net.peer = p;
      p.on('open', () => res(Net.code));
      p.on('error', er => { if (er.type === 'unavailable-id' && tries < 4) { try { p.destroy(); } catch (e) { } open(tries + 1); } else rej(new Error(er.type === 'network' || er.type === 'server-error' ? 'Could not reach the matchmaking server.' : 'Could not create a room (' + er.type + ').')); });
      p.on('connection', c => { c.on('open', () => { Net.conns[c.peer] = c; }); c.on('data', d => Net.onMsg(c.peer, d)); c.on('close', () => { delete Net.conns[c.peer]; Net.onLeave(c.peer); }); }); };
    open(0);
  });
};
Net.joinGame = async code => {
  Net.host = false; Net.code = code;
  if (Net.bcMode) { Net.id = 'c' + Math.random().toString(36).slice(2, 7); bcOpen(code); return; }
  await loadPeerJS();
  return new Promise((res, rej) => {
    const p = new Peer(); Net.peer = p; let done = false; const fail = er => { if (!done) { done = true; rej(er); } };
    p.on('open', () => { const c = p.connect('spg-' + code, { reliable: true }); Net.hostConn = c; const t = setTimeout(() => fail(new Error('No game found with that code.')), 9000);
      c.on('open', () => { clearTimeout(t); done = true; res(); }); c.on('data', d => Net.onMsg('host', d)); c.on('close', () => Net.onLeave('host')); });
    p.on('error', er => fail(new Error(er.type === 'peer-unavailable' ? 'No game found with that code.' : 'Connection problem (' + er.type + ').')));
  });
};
const CO = { on: false, host: false, me: '', players: [], cfg: null, plan: null, started: false };
const myName = () => (SET.name || '').trim().slice(0, 14) || 'Player' + (SET.pid || (SET.pid = 100 + (Math.random() * 900 | 0)));
function coBroadcast() { Net.toAll({ t: 'state', players: CO.players.map(p => ({ id: p.id, name: p.name, sc: p.sc, off: p.off, admin: p.admin })), cfg: CO.cfg, started: CO.started }); renderLobby(); renderCoop(); }
Net.onJoin = () => { };
Net.onLeave = id => {
  if (!CO.on) return;
  if (CO.host) { const p = CO.players.find(q => q.id === id); if (p) { if (CO.started) p.off = true; else CO.players = CO.players.filter(q => q !== p); teamPlayerOff(id); coBroadcast(); toast(`👋 ${escH(p.name)} left`); } }
  else if (id === 'host') { if (teamTryResume()) return; toast('The host left the game'); coLeave(); }
};
Net.onMsg = (from, m) => {
  if (!m || typeof m.t!=='string' || (!CO.host && from!=='host')) return;
  if (!CO.on) return;
  if (CO.host) {
    if (CO.blocked.has(from)) return;
    if (m.t === 'hello' || m.t === 'adm' || m.t === 'live') { modNet(from, m); return; }
    if (teamHostMsg(from, m)) return;
    if (m.t === 'score' && CO.started && Number.isInteger(m.i) && m.i >= 0 && m.i < CO.cfg.n && Number.isInteger(m.s) && m.s > 0 && m.s <= 20) { const p = CO.players.find(q => q.id === from); if (p) { p.sc[m.i] = m.s; coBroadcast(); } }
  } else {
    if (modGuest(m)) return;
    if (teamGuestMsg(m)) return;
    if (m.t === 'welcome') CO.me = m.id;
    else if (m.t === 'state') { CO.players = m.players; CO.cfg = m.cfg; CO.started = m.started; renderLobby(); renderCoop(); renderMod(); }
    else if (m.t === 'start') beginCoop(m.cfg, m.plan);
  }
};
function coCfgFromUI() { const c = COURSES.find(x => x.id === $('coCourse').value) || COURSES[0]; return { course: c.id, n: +$('coHoles').value, diff: { ...DIFF }, ...teamCfgExtra() }; }
async function coHost() {
  $('coMsg').textContent = 'Creating room…';
  try { const code = await Net.hostGame(); CO.on = true; CO.host = true; CO.me = Net.bcMode ? 'host' : 'me'; CO.started = false; CO.players = [{ id: CO.me, name: myName(), sc: [], off: false }]; CO.cfg = coCfgFromUI(); $('coMsg').textContent = ''; coBroadcast(); showCoView(); }
  catch (e) { $('coMsg').textContent = e.message || 'Could not start a room.'; coLeave(true); }
}
async function coJoin() {
  const code = $('coCode').value.trim().toUpperCase(); if (!/^[A-Z2-9]{5}$/.test(code)) { $('coMsg').textContent = 'Enter the five-character room code.'; return; }
  $('coMsg').textContent = 'Connecting…';
  try { await Net.joinGame(code); CO.on = true; CO.host = false; CO.started = false; CO.players = []; (async () => { const adm = isOwnerDev() ? await admToken() : ''; Net.toHost({ t: 'hello', name: myName(), did: myDid(), uid: SAVE.uid, adm }); })(); $('coMsg').textContent = ''; showCoView(); }
  catch (e) { $('coMsg').textContent = e.message || 'Could not join.'; coLeave(true); }
}
function coLeave(quiet) {
  CO.watched = false; try { watchChip(false); } catch (e) { } MOD.sel = null; MOD.live = {}; MOD.img = {}; MOD.route = {}; MOD.screens = false; CO.locked = false; S.pm = { dist: 1, wind: 1, prec: 1 }; S.frozenUntil = 0; CO.blocked = new Set(); CO.mods = { wind: 1, dist: 1 }; try { closeMod(); } catch (e) { }
  teamEnd(); Net.close(); CO.on = false; CO.host = false; CO.players = []; CO.started = false; CO.plan = null; modButtons();
  if (DIFFBK) { Object.assign(DIFF, DIFFBK); DIFFBK = null; syncDiff(); }
  S.coop = false; $('coop').classList.remove('show'); if (!quiet) { $('lobby').classList.remove('show'); } showCoView();
}
function showCoView() { $('coStart').style.display = CO.on ? 'none' : ''; $('coRoom').style.display = CO.on ? '' : 'none'; $('coCodeBig').textContent = Net.code || ''; renderLobby(); }
function renderLobby() {
  if (!CO.on) return; $('coCodeBig').textContent = Net.code;
  $('coPlayers').innerHTML = CO.players.map((p, i) => `<div class="cop${p.off ? ' off' : ''}"><i style="background:hsl(${(i * 67) % 360} 70% 60%)"></i><b>${escH(p.name)}</b>${i === 0 ? '<em>host</em>' : ''}${p.id === CO.me ? '<em class="me">you</em>' : ''}</div>`).join('');
  const cfg = CO.cfg; if (cfg) { const c = COURSES.find(x => x.id === cfg.course); $('coInfo').textContent = `${c ? c.name : ''} · ${cfg.n} holes`; }
  $('coCfg').style.display = CO.host && !CO.started ? '' : 'none'; $('coGo').style.display = CO.host ? '' : 'none'; modButtons(); $('coGo').textContent = CO.started ? '▶ Start new round' : '▶ Start round'; $('coWait').style.display = CO.host ? 'none' : '';
  teamLobby();
}
function coGo() {
  if (!CO.host) return; const cfg = coCfgFromUI();
  if (COURSES.find(c=>c.id===cfg.course)?.unavailable) return toast('Course temporarily unavailable');
  if (cfg.fmt && ['A','B'].some(t=>CO.players.filter(p=>!p.off && cfg.teams[p.id]===t).length!==2)) {
    $('coInfo').textContent='Team modes need two players on each side. Select a player to switch sides.';
    return;
  }
  CO.cfg = cfg; const c = COURSES.find(x => x.id === cfg.course); S.course = COURSES.indexOf(c); S.nHoles = cfg.n; S.mode = 'stroke';
  const plan = planWeather(cfg.n); teamPlan(cfg, plan); CO.players.forEach(p => { p.sc = []; }); CO.started = true; Net.toAll({ t: 'start', cfg, plan }); beginCoop(cfg, plan);
}
function beginCoop(cfg, plan) {
  CO.cfg = cfg; CO.plan = plan; CO.started = true; const ci = COURSES.findIndex(x => x.id === cfg.course); S.course = ci < 0 ? 0 : ci; S.nHoles = cfg.n; S.mode = 'stroke'; S.coop = true;
  if (!DIFFBK) DIFFBK = { ...DIFF }; Object.assign(DIFF, cfg.diff); syncDiff();
  CO.players.forEach(p => { p.sc = []; }); teamBegin(cfg); $('lobby').classList.remove('show'); $('coop').classList.add('show');
  if (S.menu === false || S.menu === true) { $('overlay').classList.remove('show'); } startRound(); renderCoop();
}
function coReport(i, strokes) { if (!S.coop || !CO.on) return; if (CO.host) { const p = CO.players.find(q => q.id === CO.me); if (p) { p.sc[i] = strokes; coBroadcast(); } } else Net.toHost({ t: 'score', i, s: strokes }); }
function coBoard() {
  const hs = S.round ? S.round.holes : [], rows = CO.players.map(p => { let r = 0, n = 0; for (let i = 0; i < hs.length; i++) if (p.sc[i] !== undefined) { r += p.sc[i] - hs[i].par; n++; } return { id: p.id, n: p.name, r, thru: n, off: p.off, you: p.id === CO.me, done: n >= hs.length }; });
  rows.sort((a, b) => a.r - b.r || b.thru - a.thru); rows.forEach(r => { r.pos = rows.findIndex(q => q.r === r.r && q.thru === r.thru) + 1; });
  let team = 0, tn = 0; const live = CO.players.filter(p => !p.off);
  for (let i = 0; i < hs.length; i++) if (live.length && live.every(p => p.sc[i] !== undefined)) { team += Math.min(...live.map(p => p.sc[i])) - hs[i].par; tn++; }
  return { rows, team, tn };
}
function coopPos() { if (!S.coop) return ''; const b = coBoard(), y = b.rows.find(r => r.you); return y ? `${y.pos}/${b.rows.length}` : ''; }
