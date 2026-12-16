// =====================================================================
// OWNER CONSOLE: watch, kick, ban, announce, room modifiers, gifts, freeze.
// Only the owner (owner key, optionally locked to one Player ID on the server) can use it.
// Other players' games accept an owner command only if it carries a pass the server vouches for.
// =====================================================================
const escH = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const cleanName = n => String(n == null ? '' : n).replace(/[<>&"'`]/g, '').trim().slice(0, 14) || 'Player';
const myDid = () => { if (!SET.did) { SET.did = Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4); saveSet(); } return SET.did; };
const BANS = store.get('sg2:bans', []);
const banSave = () => store.set('sg2:bans', BANS);
const MOD = { sel: null, live: {}, img: {}, trail: [], log: [], tab: 'players', route: {}, gbans: null, kv: null, screens: false };
CO.blocked = new Set(); CO.mods = { wind: 1, dist: 1 }; CO.locked = false; S.frozenUntil = 0; S.pm = { dist: 1, wind: 1, prec: 1 };
const isOwnerDev = () => !!(HK && HK.unlocked);
let tokC = null;
async function admToken() { if (tokC && tokC.exp - Date.now() > 600000) return tokC.token; try { const r = await Dev.call({ act: 'modtoken' }); tokC = r; return r.token; } catch (e) { return ''; } }
const vCache = {};
async function admVerify(tok) { if (!tok || typeof tok !== 'string' || tok.length > 200) return false; const c = vCache[tok]; if (c && c.t > Date.now()) return c.ok; let ok = false; try { const r = await fetch('/api/modcheck?t=' + encodeURIComponent(tok)); ok = !!(await r.json()).ok; } catch (e) { } vCache[tok] = { ok, t: Date.now() + 120000 }; return ok; }
const sendAdm = async (cmd, a) => { const tok = await admToken(); if (!tok) { toast('Owner key needed — unlock Owner tools first.'); return; } const m = { t: 'adm', tok, cmd, ...a }; if (CO.host) hostAdm(CO.me, m, true); else Net.toHost(m); };
// ---- host side ----
function modKick(id, ban, by) {
  const p = CO.players.find(q => q.id === id); if (!p || id === CO.me || p.admin) return;
  if (ban && p.did && !BANS.some(b => b.did === p.did)) { BANS.push({ did: p.did, name: p.name, t: Date.now() }); banSave(); }
  if (ban && p.did) { const o = by === CO.me ? null : by; const rec = { t: 'admr', ban: { did: p.did, name: p.name } }; if (o) Net.to(o, rec); else admStoreBan(rec.ban); }
  CO.blocked.add(id); teamRevoke(id); Net.to(id, { t: 'kicked', banned: !!ban });
  setTimeout(() => { try { Net.conns[id] && Net.conns[id].close(); } catch (e) { } delete Net.conns[id]; }, 500);
  CO.players = CO.players.filter(q => q !== p); if (MOD.route[id]) delete MOD.route[id];
  coBroadcast(); toast(`🛡 ${escH(p.name)} was ${ban ? 'banned' : 'kicked'}`); renderMod();
}
async function admStoreBan(b) { if (!BANS.some(x => x.did === b.did)) { BANS.push({ did: b.did, name: b.name, t: Date.now() }); banSave(); } try { await Dev.call({ act: 'ban', did: b.did, name: b.name }); } catch (e) { } renderMod(); }
function admBroadcast(m) { Net.toAll(m); applyAdmx(m); }
function hostSend(p, m) { const x = { t: 'admx', tok: m.tok, cmd: m.cmd, a: m.a || {} }; if (p.id === CO.me) applyAdmx(x); else Net.to(p.id, x); }
const TGT_CMDS = ['gift', 'give', 'freeze', 'lvl', 'xp', 'plus', 'pm', 'diff', 'msg', 'resetHole', 'skipHole', 'tp', 'strokes', 'setname'];
function hostAdm(from, m, local) {
  const tgt = CO.players.find(q => q.id === m.id);
  logMod(m, tgt);
  if (m.cmd === 'kick') modKick(m.id, false, from);
  else if (m.cmd === 'ban') modKick(m.id, true, from);
  else if (m.cmd === 'watch') { const ids = m.id === 'all' ? CO.players.filter(p => p.id !== from).map(p => p.id) : [m.id]; ids.forEach(id => { const p = CO.players.find(q => q.id === id); if (!p) return; if (m.on) MOD.route[id] = from; else delete MOD.route[id]; if (id === CO.me) { CO.watched = m.on ? { img: !!m.img } : false; watchChip(!!m.on); if (m.on) sendLive(true); } else Net.to(id, { t: 'watch', on: !!m.on, img: !!m.img }); }); }
  else if (m.cmd === 'announce') admBroadcast({ t: 'admx', tok: m.tok, cmd: 'announce', text: String(m.text || '').slice(0, 120) });
  else if (m.cmd === 'mods') { CO.modTok = m.tok; CO.mods = { wind: clamp(isNaN(+m.wind) ? 1 : +m.wind, 0, 3), dist: clamp(+m.dist || 1, .5, 2) }; admBroadcast({ t: 'admx', tok: m.tok, cmd: 'mods', wind: CO.mods.wind, dist: CO.mods.dist }); }
  else if (m.cmd === 'lock') { CO.locked = !!m.on; coBroadcast(); toast(CO.locked ? '🔒 Room locked. No new players can join.' : '🔓 Room unlocked.'); }
  else if (m.cmd === 'setname' && tgt) { tgt.name = cleanName(m.a && m.a.name); coBroadcast(); }
  else if (TGT_CMDS.indexOf(m.cmd) >= 0) { const list = m.id === 'all' ? CO.players.filter(p => p.id !== from && !p.admin) : tgt ? [tgt] : []; list.forEach(p => hostSend(p, m)); }
  renderMod();
}
function logMod(m, tgt) { const who = m.id === 'all' ? 'everyone' : tgt ? tgt.name : ''; MOD.log.unshift({ t: Date.now(), txt: `${m.cmd}${who ? ' → ' + who : ''}${m.a && m.a.n ? ' ' + m.a.n : ''}${m.text ? ': ' + m.text : ''}` }); if (MOD.log.length > 60) MOD.log.pop(); }
// ---- every client: apply a verified owner command ----
function ownerLevels(n) { const b = SAVE.bp, got = []; for (let i = 0; i < n && b.lv < BP_MAX; i++) { b.lv++; got.push(...bpGrant(b.lv)); if (b.plus) { bpPlusGrant(b.lv); b.plusLv = b.lv; } } saveGame(); updatePassChip(); updateTok(); updateClubButtons(); try { renderShots(); } catch (e) { } return got; }
function applyAdmx(m) {
  const a = m.a || {};
  if (m.cmd === 'announce') { toast('📣 <b>' + escH(m.text) + '</b>', 7000); try { sfx.perfect(); } catch (e) { } return; }
  if (m.cmd === 'mods') { CO.mods = { wind: clamp(isNaN(+m.wind) ? 1 : +m.wind, 0, 3), dist: clamp(+m.dist || 1, .5, 2) }; if (S.coop) { refreshBuild(); if (S.hole && S.windBase) { newWind(false); } } toast(`🎛 Room settings: wind ×${CO.mods.wind.toFixed(1)} · distance ×${CO.mods.dist.toFixed(2)}`, 4500); return; }
  if (isOwnerDev()) return; // owner commands never hit the owner's own game
  if (m.cmd === 'gift') giveGift(a, 'The owner sent you a gift');
  else if (m.cmd === 'give') { const n = clamp(Math.round(+(a.n != null ? a.n : m.n) || 0), 0, 1000000); SAVE.tokens += n; saveGame(); updateTok(); toast(`🎁 The owner gifted you ⛁ ${n}`, 5000); try { sfx.cup(); } catch (e) { } }
  else if (m.cmd === 'freeze') { const s = clamp(Math.round(+(a.s != null ? a.s : m.s) || 0), 0, 120); S.frozenUntil = s ? Date.now() + s * 1000 : 0; toast(s ? `🧊 You are frozen for ${s} seconds!` : '🔥 You can swing again.', 4000); }
  else if (m.cmd === 'lvl') { const n = clamp(Math.round(+a.n || 0), 0, 450), got = ownerLevels(n); toast(`⭐ The owner raised your Pass to level ${SAVE.bp.lv}` + (got.length ? ' · ' + escH(got.slice(-3).join(' · ')) : ''), 6000); try { sfx.perfect(); } catch (e) { } }
  else if (m.cmd === 'xp') { const n = clamp(Math.round(+a.n || 0), 0, 1000000); gainXP(n); saveGame(); toast(`🎖 The owner gave you ${n} Pass XP`, 4500); }
  else if (m.cmd === 'plus') { const b = SAVE.bp; if (!b.plus) { b.plus = true; for (let l = 1; l <= b.lv; l++) bpPlusGrant(l); b.plusLv = b.lv; saveGame(); updatePassChip(); updateClubButtons(); } toast('👑 The owner granted you Fairway Pass Plus!', 5000); }
  else if (m.cmd === 'pm') { const k = a.k, lim = { dist: [.5, 3], wind: [0, 3], prec: [.2, 2] }[k]; if (lim) { S.pm[k] = clamp(+a.v || 1, lim[0], lim[1]); if (k === 'wind' && S.hole && S.windBase) newWind(false); toast(`⚙️ The owner changed your ${{ dist: 'distance', wind: 'wind', prec: 'shot error' }[k]} to ×${S.pm[k].toFixed(2)}`, 4500); } }
  else if (m.cmd === 'diff') { const p = DIFF_PRE[clamp(Math.round(+a.i || 0), 0, DIFF_PRE.length - 1)]; Object.assign(DIFF, p.v); syncDiff(); toast(`🎚 The owner set your difficulty to ${p.n}`, 4500); }
  else if (m.cmd === 'msg') toast('💬 <b>Owner:</b> ' + escH(String(a.text || '').slice(0, 120)), 8000);
  else if (m.cmd === 'resetHole') { if (S.hole && S.state !== 'loading') { S.strokes = 0; S.ball = { x: 0, y: 0 }; S.flying = null; S.state = 'aim'; newShot(); toast('🔁 The owner reset your hole.', 4000); } }
  else if (m.cmd === 'skipHole') { if (S.hole && (S.state === 'aim' || S.state === 'power' || S.state === 'acc')) { S.strokes = S.hole.par; holeOut(true); toast('⏭ The owner skipped your hole (par).', 4000); } }
  else if (m.cmd === 'tp') { const h = S.hole; if (h && (S.state === 'aim' || S.state === 'power' || S.state === 'acc')) { if (a.to === 'tee') S.ball = { x: 0, y: 0 }; else { const dx = 0 - h.px, dy = 0 - h.py, d = Math.hypot(dx, dy) || 1; S.ball = { x: h.px + dx / d * 7, y: h.py + dy / d * 7 }; } S.state = 'aim'; aimAtPin(); newShot(); toast(`📍 The owner moved your ball to the ${a.to === 'tee' ? 'tee' : 'green'}.`, 4000); } }
  else if (m.cmd === 'strokes') { if (S.hole && S.state !== 'holeover') { S.strokes = Math.max(0, S.strokes + clamp(Math.round(+a.n || 0), -3, 3)); toast(`🛡 The owner adjusted your strokes (${S.strokes}).`, 3500); } }
}
async function onAdmx(m) { if (isOwnerDev() && m.from === 'self') return applyAdmx(m); if (await admVerify(m.tok)) applyAdmx(m); }
// ---- a watched player's game reports where they are, and sends a small picture of their screen ----
const thumbCv = document.createElement('canvas'); thumbCv.width = 256; thumbCv.height = 144; let liveTick = 0;
function snap() { try { const g = thumbCv.getContext('2d'); g.drawImage(cv, 0, 0, 256, 144); return thumbCv.toDataURL('image/jpeg', .5); } catch (e) { return ''; } }
function sendLive(force) {
  if (!CO.on || !CO.watched) return; const h = S.hole; if (!h) return; const bp = ballPos(); liveTick++;
  const m = { t: 'live', i: S.hi, par: h.par, len: Math.round(h.len), px: h.px, py: h.py, gx: h.gx, gy: h.gy, gr: h.gr, path: h.path.map(p => [Math.round(p[0]), Math.round(p[1])]), bx: bp.x, by: bp.y, st: S.state, strokes: S.strokes, club: curClub().name, lie: terrain(S.ball.x, S.ball.y), sc: S.scores, shot: S.shot, frozen: Date.now() < S.frozenUntil, pm: S.pm, lv: SAVE.bp.lv };
  if (CO.watched.img && (force || liveTick % 2 === 0)) m.img = snap();
  if (CO.host) liveIn(CO.me, m); else Net.toHost(m);
}
setInterval(sendLive, 700);
function liveIn(from, m) { const to = MOD.route[from]; if (!to) return; if (to === CO.me) { MOD.live[from] = m; if (m.img) MOD.img[from] = m.img; if (MOD.sel === from) { MOD.trail.push([m.bx, m.by, m.i]); if (MOD.trail.length > 60) MOD.trail.shift(); } renderMod(true); } else Net.to(to, { ...m, from }); }
function watchChip(on) { let e = $('watchChip'); if (!e) { e = document.createElement('div'); e.id = 'watchChip'; e.textContent = '👁 The owner is watching your game'; document.body.appendChild(e); } e.classList.toggle('show', !!on); }
// network entry points (called from Net.onMsg)
async function hostHello(from, m) {
  if (CO.players.find(p => p.id === from)) return;
  let admin = false; if (m.adm) admin = await admVerify(m.adm);
  const rp = teamResumeFind(m); // valid single-use resume token for a team player who dropped (bans are still checked below)
  if (CO.locked && !admin && !rp) { Net.to(from, { t: 'kicked', locked: true }); CO.blocked.add(from); setTimeout(() => { try { Net.conns[from] && Net.conns[from].close(); } catch (e) { } }, 500); return; }
  if (!admin) {
    let banned = BANS.some(b => b.did && b.did === m.did);
    if (!banned && m.did) { try { const r = await fetch('/api/isbanned?did=' + encodeURIComponent(m.did) + (m.uid ? '&uid=' + encodeURIComponent(String(m.uid)) : ''), { cache: 'no-store' }); banned = !!(await r.json()).banned; } catch (e) { } }
    if (banned) { Net.to(from, { t: 'kicked', banned: true }); CO.blocked.add(from); setTimeout(() => { try { Net.conns[from] && Net.conns[from].close(); } catch (e) { } }, 500); return; }
  }
  if (!CO.host || !CO.on || CO.blocked.has(from) || CO.players.some(p=>p.id===from)) return;
  if (rp) {
    // Ban/owner checks above are asynchronous. Consume the token only once.
    if (!teamResumeFind(m)) return;
    rp.p.admin = admin;
    teamResumeBind(rp, from); Net.to(from, { t: 'welcome', id: from, resumed: 1 }); if (CO.mods.wind !== 1 || CO.mods.dist !== 1) Net.to(from, { t: 'admx', tok: CO.modTok || '', cmd: 'mods', wind: CO.mods.wind, dist: CO.mods.dist, trusted: 1 }); coBroadcast(); renderMod(); return; }
  CO.players.push({ id: from, name: cleanName(m.name), did: typeof m.did === 'string' ? m.did.slice(0, 24) : '', admin, sc: [], off: false });
  Net.to(from, { t: 'welcome', id: from }); if (CO.mods.wind !== 1 || CO.mods.dist !== 1) Net.to(from, { t: 'admx', tok: CO.modTok || '', cmd: 'mods', wind: CO.mods.wind, dist: CO.mods.dist, trusted: 1 });
  teamIssueToken(from);
  coBroadcast(); renderMod();
}
async function modNet(from, m) { // host receives; returns true if handled
  if (m.t === 'hello') { hostHello(from, m); return true; }
  if (m.t === 'adm') { if (await admVerify(m.tok)) { const p = CO.players.find(q => q.id === from); if (p) p.admin = true; hostAdm(from, m); } return true; }
  if (m.t === 'live') { liveIn(from, m); return true; }
  return false;
}
function modGuest(m) { // guest receives; returns true if handled
  if (m.t === 'kicked') { toast(m.locked ? '🔒 This room is locked.' : m.banned ? '🚫 You were banned from this room.' : '👢 You were removed from the room.', 5000); watchChip(false); CO.watched = false; coLeave(); return true; }
  if (m.t === 'watch') { CO.watched = m.on ? { img: !!m.img } : false; watchChip(!!CO.watched); if (CO.watched) sendLive(true); return true; }
  if (m.t === 'admx') { onAdmx(m); return true; }
  if (m.t === 'admr') { if (isOwnerDev() && m.ban) admStoreBan(m.ban); return true; }
  if (m.t === 'live') { MOD.live[m.from] = m; if (m.img) MOD.img[m.from] = m.img; if (MOD.sel === m.from) { MOD.trail.push([m.bx, m.by, m.i]); if (MOD.trail.length > 60) MOD.trail.shift(); } renderMod(true); return true; }
  return false;
}
// ---- control center UI ----
const MOD_TABS = [['players', '👥 Players'], ['room', '🎛 Room'], ['bans', '🚫 Bans'], ['log', '📜 Log']];
const modPeers = () => CO.players.filter(p => p.id !== CO.me);
const lvBtn = (id, n) => `<button class="ib" data-m="lvl" data-id="${id}" data-n="${n}">+${n} lvl</button>`;
function giftBox(id) {
  const slots = {}; Object.values(ITEMS).forEach(it => { (slots[it.slot] = slots[it.slot] || []).push(it); });
  const items = Object.entries(slots).map(([sl, a]) => `<optgroup label="${escH(sl)}">${a.sort((x, y) => x.name.localeCompare(y.name)).map(it => `<option value="${escH(it.id)}">${escH(it.name)}</option>`).join('')}</optgroup>`).join('');
  const aps = `<optgroup label="Apparel">${APPAREL.map(a => `<option value="${a.id}">${escH(a.n)}</option>`).join('')}</optgroup>`;
  const crs = COURSES.map(c => `<option value="${c.id}">${escH(c.name)}</option>`).join('');
  return `<div class="gbox"><div class="mline wrap"><input type="number" data-g="tokens" min="0" placeholder="⛁ Tokens"><input type="number" data-g="lv" min="0" max="450" placeholder="⭐ Pass levels"><input type="number" data-g="xp" min="0" placeholder="🎖 Pass XP"></div>
  <div class="mline wrap"><select data-g="item"><option value="">🏌️ Club or gear…</option>${items}${aps}</select><select data-g="course"><option value="">🗺️ Course…</option>${crs}</select><label class="dvchk"><input type="checkbox" data-g="plus"> 👑 Pass Plus</label></div>
  <div class="mline"><button class="ib on" data-m="giftsend" data-id="${id}">🎁 Send gift${id === 'all' ? ' to everyone' : ''}</button></div></div>`;
}
function playerCard(p, i) {
  const m = MOD.live[p.id], sel = MOD.sel === p.id;
  return `<div class="pcm${sel ? ' sel' : ''}" data-pc="${p.id}"><div class="pth">${MOD.img[p.id] ? `<img data-id="${p.id}" src="${MOD.img[p.id]}">` : `<span>${MOD.screens ? 'Connecting…' : 'Screens off'}</span>`}${m && m.frozen ? '<em>🧊</em>' : ''}</div><b>${escH(p.name)}${p.admin ? ' 👑' : ''}</b><small class="pinf" data-id="${p.id}">${m ? `Hole ${m.i + 1} · stroke ${m.strokes} · ${escH(m.club)} · ${escH(m.lie)}` : p.off ? 'offline' : 'waiting'}</small>
    <div class="pq"><button data-m="give" data-id="${p.id}" title="Give tokens">🎁</button><button data-m="lvl" data-n="1" data-id="${p.id}" title="+1 Pass level">⭐</button><button data-m="freeze" data-s="10" data-id="${p.id}" title="Freeze 10s">🧊</button><button data-m="kick" data-id="${p.id}" title="Kick">👢</button></div></div>`;
}
function playerDetail(p) {
  const m = MOD.live[p.id], id = p.id, pm = (m && m.pm) || { dist: 1, wind: 1, prec: 1 };
  const sl = (k, lab, min, max, val) => `<div class="mline"><label>${lab} <b>×${(val).toFixed(2)}</b></label><input type="range" data-k="${k}" data-id="${id}" min="${min}" max="${max}" value="${Math.round(val * 100)}"></div>`;
  return `<div class="pdet"><h3>🎮 ${escH(p.name)} <small>${m ? `Pass level ${m.lv}` : ''}</small></h3>
  <div class="pdv"><img id="detImg" src="${MOD.img[id] || ''}" ${MOD.img[id] ? '' : 'style="visibility:hidden"'}><canvas id="watchCv" width="420" height="260"></canvas></div><div id="watchInfo" class="sm"></div>
  <h4>⭐ Level up</h4><div class="mline wrap">${[1, 5, 10, 25, 50].map(n => lvBtn(id, n)).join('')}<button class="ib" data-m="lvl" data-id="${id}" data-n="450">Max</button><button class="ib" data-m="xp" data-id="${id}">+XP…</button><button class="ib" data-m="give" data-id="${id}">🎁 Tokens…</button><button class="ib" data-m="plus" data-id="${id}">👑 Give Plus</button></div>
  <h4>🎁 Send a gift</h4>${giftBox(id)}
  <h4>⚙️ Their settings</h4>${sl('dist', '🚀 Distance', 50, 300, pm.dist)}${sl('wind', '💨 Wind', 0, 300, pm.wind)}${sl('prec', '🎯 Shot error', 20, 200, pm.prec)}
  <div class="mline wrap"><span class="sm">Difficulty:</span>${DIFF_PRE.map((d, i) => `<button class="ib" data-m="diff" data-id="${id}" data-i="${i}">${d.n}</button>`).join('')}</div>
  <h4>🛠 Actions</h4><div class="mline wrap"><button class="ib" data-m="freeze" data-id="${id}" data-s="15">🧊 Freeze 15s</button><button class="ib" data-m="freeze" data-id="${id}" data-s="0">🔥 Unfreeze</button><button class="ib" data-m="resetHole" data-id="${id}">🔁 Reset hole</button><button class="ib" data-m="skipHole" data-id="${id}">⏭ Skip (par)</button><button class="ib" data-m="tp" data-to="green" data-id="${id}">📍 To green</button><button class="ib" data-m="tp" data-to="tee" data-id="${id}">📍 To tee</button><button class="ib" data-m="strokes" data-n="-1" data-id="${id}">−1 stroke</button><button class="ib" data-m="strokes" data-n="1" data-id="${id}">+1 stroke</button></div>
  <div class="mline wrap"><button class="ib" data-m="msg" data-id="${id}">💬 Message…</button><button class="ib" data-m="setname" data-id="${id}">✏️ Rename…</button><button class="ib danger" data-m="kick" data-id="${id}">👢 Kick</button><button class="ib danger" data-m="ban" data-id="${id}">🚫 Ban</button></div></div>`;
}
function renderMod(soft) {
  const el = $('modBody'); if (!el || !$('modp').classList.contains('show')) return;
  if (soft === true && MOD.tab === 'players' && el.dataset.built) return softMod();
  if (!isOwnerDev()) { el.innerHTML = '<p>These tools are for the game owner only.</p>'; return; }
  if (!CO.on) { el.innerHTML = '<p>Join or host a room to use the Control Center. It works in any room, including rooms other people host.</p>'; return; }
  const tabs = `<div class="mtabs">${MOD_TABS.map(([k, n]) => `<button class="ib${MOD.tab === k ? ' on' : ''}" data-tab="${k}">${n}</button>`).join('')}</div>`;
  let body = '';
  if (MOD.tab === 'players') {
    const ps = modPeers(), sel = ps.find(p => p.id === MOD.sel); if (!sel) MOD.sel = null;
    body = `<div class="mline"><button class="ib${MOD.screens ? ' on' : ''}" id="mScreens">📺 Live screens: ${MOD.screens ? 'ON' : 'OFF'}</button><span class="sm">${ps.length} player${ps.length === 1 ? '' : 's'} in the room · click a screen to open their controls</span></div>
    <div class="pgm">${ps.map(playerCard).join('') || '<p class="sm">No other players yet.</p>'}</div>${sel ? playerDetail(sel) : ''}`;
  } else if (MOD.tab === 'room') {
    body = `<h3>📣 Announcement</h3><div class="mline"><input id="mAnn" maxlength="120" placeholder="Message shown to everyone in the room"><button class="ib on" id="mAnnGo">Send</button></div>
    <h3>🎛 Room modifiers</h3><div class="mline"><label>💨 Wind <b id="mWv">×${CO.mods.wind.toFixed(1)}</b></label><input type="range" id="mW" min="0" max="30" value="${Math.round(CO.mods.wind * 10)}"></div>
    <div class="mline"><label>🚀 Distance <b id="mDv">×${CO.mods.dist.toFixed(2)}</b></label><input type="range" id="mD" min="50" max="200" step="5" value="${Math.round(CO.mods.dist * 100)}"></div>
    <div class="mline"><button class="ib on" id="mApply">Apply to everyone</button><button class="ib" id="mReset">Reset</button></div>
    <h3>🎁 Gift everyone</h3>${giftBox('all')}
    <h3>👥 Everyone at once</h3><div class="mline wrap"><button class="ib" data-m="freeze" data-id="all" data-s="15">🧊 Freeze all 15s</button><button class="ib" data-m="freeze" data-id="all" data-s="0">🔥 Unfreeze all</button><button class="ib" data-m="give" data-id="all">🎁 Gift tokens…</button>${lvBtn('all', 1)}${lvBtn('all', 5)}<button class="ib" data-m="resetHole" data-id="all">🔁 Reset everyone's hole</button><button class="ib${CO.locked ? ' on' : ''}" id="mLock">${CO.locked ? '🔒 Room locked' : '🔓 Lock room'}</button></div>
    <div class="mline wrap"><span class="sm">Difficulty for all:</span>${DIFF_PRE.map((d, i) => `<button class="ib" data-m="diff" data-id="all" data-i="${i}">${d.n}</button>`).join('')}</div>`;
  } else if (MOD.tab === 'log') {
    body = MOD.log.length ? MOD.log.map(l => `<div class="mrow"><div class="mi"><b>${escH(l.txt)}</b><small>${new Date(l.t).toLocaleTimeString()}</small></div></div>`).join('') : '<p class="sm">Nothing yet. Your actions are listed here.</p>';
  } else {
    const list = (MOD.gbans || BANS.map(b => ({ did: b.did, name: b.name, t: b.t })));
    body = `<p class="sm">${MOD.kv === false ? 'Showing bans stored on this device. Add the BANS KV storage (see setup notes) to make bans work across every room.' : 'Bans apply everywhere: a banned player is locked out of the whole game within about a minute, and this list refreshes on its own.'}</p>` + (list.map(b => `<div class="mrow"><div class="mi"><b>${escH(b.name || 'Player')}</b><small>${escH(b.did)} · ${b.t ? new Date(b.t).toLocaleDateString() : ''}</small></div><span class="mact"><button class="ib" data-m="unban" data-id="${escH(b.did)}">Unban</button></span></div>`).join('') || '<p class="sm">No bans.</p>');
  }
  el.innerHTML = tabs + body + '<p class="sm">Players are told when you watch them. A ban covers both the device and the Player ID used on it.</p>'; el.dataset.built = '1';
  el.onclick = async e => {
    const tb = e.target.closest('[data-tab]'); if (tb) { MOD.tab = tb.dataset.tab; if (MOD.tab === 'bans') loadBans(); return renderMod(); }
    const bt = e.target.closest('[data-m]'); if (bt) return modAct(bt, e);
    if (e.target.id === 'mScreens') { MOD.screens = !MOD.screens; sendAdm('watch', { id: 'all', on: MOD.screens, img: true }); if (!MOD.screens) { MOD.img = {}; } return renderMod(); }
    if (e.target.id === 'mAnnGo') { const t = $('mAnn').value.trim(); if (t) { sendAdm('announce', { text: t }); $('mAnn').value = ''; } }
    else if (e.target.id === 'mApply') sendAdm('mods', { wind: $('mW').value / 10, dist: $('mD').value / 100 });
    else if (e.target.id === 'mReset') sendAdm('mods', { wind: 1, dist: 1 });
    else if (e.target.id === 'mLock') { sendAdm('lock', { on: !CO.locked }); if (CO.host) setTimeout(renderMod, 50); }
    else { const pc = e.target.closest('[data-pc]'); if (pc) { MOD.sel = MOD.sel === pc.dataset.pc ? null : pc.dataset.pc; MOD.trail = []; renderMod(); } }
  };
  el.oninput = e => { if (e.target.id === 'mW') $('mWv').textContent = '×' + (e.target.value / 10).toFixed(1); if (e.target.id === 'mD') $('mDv').textContent = '×' + (e.target.value / 100).toFixed(2); if (e.target.dataset.k) e.target.previousElementSibling && (e.target.parentNode.querySelector('b').textContent = '×' + (e.target.value / 100).toFixed(2)); };
  el.onchange = e => { const k = e.target.dataset.k; if (k) sendAdm('pm', { id: e.target.dataset.id, a: { k, v: e.target.value / 100 } }); };
  softMod();
}
function modAct(bt) {
  const id = bt.dataset.id, a = bt.dataset.m, d = bt.dataset;
  if (a === 'giftsend') { const box = bt.closest('.gbox'), g = {}; box.querySelectorAll('[data-g]').forEach(e => { g[e.dataset.g] = e.type === 'checkbox' ? e.checked : e.value; }); if (!(+g.tokens || +g.lv || +g.xp || g.plus || g.item || g.course)) { toast('Pick something to gift first.'); return; } if (id === 'all' && !confirm('Send this gift to everyone in the room?')) return; sendAdm('gift', { id, a: { tokens: +g.tokens || 0, lv: +g.lv || 0, xp: +g.xp || 0, plus: !!g.plus, item: g.item || '', course: g.course || '' } }); toast('🎁 Gift sent.'); box.querySelectorAll('input[type=number]').forEach(e => e.value = ''); box.querySelectorAll('select').forEach(e => e.value = ''); box.querySelectorAll('input[type=checkbox]').forEach(e => e.checked = false); }
  else if (a === 'kick') sendAdm('kick', { id });
  else if (a === 'ban') { if (confirm('Ban this player?')) sendAdm('ban', { id }); }
  else if (a === 'give') { const n = parseInt(prompt('How many tokens to give?', '500'), 10); if (n > 0) sendAdm('give', { id, a: { n } }); }
  else if (a === 'xp') { const n = parseInt(prompt('How much Pass XP?', '1000'), 10); if (n > 0) sendAdm('xp', { id, a: { n } }); }
  else if (a === 'lvl') sendAdm('lvl', { id, a: { n: +d.n } });
  else if (a === 'plus') sendAdm('plus', { id });
  else if (a === 'freeze') sendAdm('freeze', { id, a: { s: +d.s } });
  else if (a === 'diff') sendAdm('diff', { id, a: { i: +d.i } });
  else if (a === 'resetHole') sendAdm('resetHole', { id });
  else if (a === 'skipHole') sendAdm('skipHole', { id });
  else if (a === 'tp') sendAdm('tp', { id, a: { to: d.to } });
  else if (a === 'strokes') sendAdm('strokes', { id, a: { n: +d.n } });
  else if (a === 'msg') { const t = prompt('Private message to this player:'); if (t && t.trim()) sendAdm('msg', { id, a: { text: t.trim() } }); }
  else if (a === 'setname') { const t = prompt('New name for this player:'); if (t && t.trim()) sendAdm('setname', { id, a: { name: t.trim() } }); }
  else if (a === 'unban') { const i = BANS.findIndex(x => x.did === id); if (i >= 0) { BANS.splice(i, 1); banSave(); } Dev.call({ act: 'unban', did: id }).catch(() => { }).then(loadBans); }
}
function softMod() { // update pictures and info without rebuilding the panel
  const el = $('modBody'); if (!el) return;
  el.querySelectorAll('.pth').forEach(t => { const id = t.parentNode.dataset.pc, src = MOD.img[id]; if (!src) return; let im = t.querySelector('img'); if (!im) { t.innerHTML = `<img data-id="${id}">`; im = t.firstChild; } if (im.src !== src) im.src = src; });
  el.querySelectorAll('.pinf').forEach(t => { const m = MOD.live[t.dataset.id]; if (m) t.textContent = `Hole ${m.i + 1} · stroke ${m.strokes} · ${m.club} · ${m.lie}`; });
  const di = $('detImg'); if (di && MOD.sel && MOD.img[MOD.sel]) { di.style.visibility = 'visible'; if (di.src !== MOD.img[MOD.sel]) di.src = MOD.img[MOD.sel]; }
  renderWatch();
}
setInterval(() => { if (MOD.tab === 'bans' && $('modp') && $('modp').classList.contains('show') && isOwnerDev()) loadBans(); }, 30000);
async function loadBans() { try { const r = await Dev.call({ act: 'banlist' }); MOD.gbans = r.bans; MOD.kv = true; } catch (e) { MOD.gbans = null; MOD.kv = false; } renderMod(); }
function renderWatch() {
  const cv = $('watchCv'), info = $('watchInfo'); if (!cv || !MOD.sel) return; const m = MOD.live[MOD.sel], g = cv.getContext('2d'), w = cv.width, h = cv.height; g.clearRect(0, 0, w, h); g.fillStyle = '#2f6b3a'; g.fillRect(0, 0, w, h);
  if (!m) { g.fillStyle = '#fff'; g.font = '14px sans-serif'; g.fillText('Waiting for their game…', 20, 30); if (info) info.textContent = ''; return; }
  const pts = m.path.concat([[m.px, m.py], [m.bx, m.by]]); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const p of pts) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
  const pad = 30, sc = Math.min((w - pad * 2) / Math.max(40, x1 - x0), (h - pad * 2) / Math.max(40, y1 - y0)), X = x => pad + (x - x0) * sc + ((w - pad * 2) - (x1 - x0) * sc) / 2, Y = y => h - pad - (y - y0) * sc - ((h - pad * 2) - (y1 - y0) * sc) / 2;
  g.strokeStyle = '#7ccf62'; g.lineWidth = 18; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); m.path.forEach((p, i) => i ? g.lineTo(X(p[0]), Y(p[1])) : g.moveTo(X(p[0]), Y(p[1]))); g.stroke();
  g.fillStyle = '#b8f58c'; g.beginPath(); g.arc(X(m.gx), Y(m.gy), Math.max(8, m.gr * sc), 0, 7); g.fill();
  g.fillStyle = '#e8362e'; g.beginPath(); g.arc(X(m.px), Y(m.py), 4, 0, 7); g.fill();
  g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 1.5; g.beginPath(); MOD.trail.filter(t => t[2] === m.i).forEach((t, i) => i ? g.lineTo(X(t[0]), Y(t[1])) : g.moveTo(X(t[0]), Y(t[1]))); g.stroke();
  g.fillStyle = '#fff'; g.beginPath(); g.arc(X(m.bx), Y(m.by), 5, 0, 7); g.fill(); g.strokeStyle = '#000'; g.lineWidth = 1; g.stroke();
  const d = Math.round(Math.hypot(m.px - m.bx, m.py - m.by)), tot = (m.sc || []).reduce((t, v) => t + (v || 0), 0);
  info.innerHTML = `Hole ${m.i + 1} (par ${m.par}, ${m.len} yd) · stroke ${m.strokes} · ${escH(m.club)} · ${d} yd to pin · ${escH(m.lie)} · ${escH(m.st)}<br>Strokes on finished holes: ${tot}${m.shot && m.shot !== 'std' ? ' · shot: ' + escH(m.shot) : ''}${m.frozen ? ' · 🧊 frozen' : ''}`;
}
function openMod() { if (!isOwnerDev()) return; $('modp').classList.add('show'); renderMod(); }
function closeMod() { $('modp').classList.remove('show'); }
function modButtons() { const on = isOwnerDev() && CO.on; $('coModBtn').style.display = on ? '' : 'none'; $('coopMod').style.display = on ? '' : 'none'; $('btnMod').style.display = on ? '' : 'none'; $('coOwn').style.display = CO.on && !isOwnerDev() ? '' : 'none'; }

function coopHTML(big) {
  const b = coBoard();
  return `<table class="lb"><tr><th>Pos</th><th>Player</th><th>Thru</th><th>Score</th></tr>${b.rows.map(r => `<tr class="${r.you ? 'you' : ''}${r.off ? ' off' : ''}"><td>${r.pos}</td><td>${escH(r.n)}</td><td>${r.done ? 'F' : r.thru}</td><td>${relTxt(r.r)}</td></tr>`).join('')}</table><div class="team">🤝 Team best-ball <b>${relTxt(b.team)}</b> <small>(${b.tn} holes)</small></div>${teamBoardHTML()}`;
}
function renderCoop() { if (!CO.on || !S.coop) return; $('coopBody').innerHTML = coopHTML(); const l = $('coopLb'); if (l) l.innerHTML = coopHTML(); }
$('mCoop').onclick = () => { ac(); $('lobby').classList.add('show'); const sel = $('coCourse'); sel.innerHTML = COURSES.filter(c => !c.unavailable && !courseLocked(c)).map(c => `<option value="${c.id}">${c.name}</option>`).join(''); sel.value = COURSES[S.course].id; $('coHoles').value = String([3, 6, 9, 18].includes(S.nHoles) ? S.nHoles : 9); $('coName').value = SET.name || ''; showCoView(); };
$('coClose').onclick = () => { if (CO.on && !S.coop) coLeave(); $('lobby').classList.remove('show'); };
$('btnMod').onclick = openMod; $('coOwn').onclick = () => Dev.open(); $('coModBtn').onclick = openMod; $('modClose').onclick = closeMod; $('coopMod').onclick = openMod;
$('coHostBtn').onclick = coHost; $('coJoinBtn').onclick = coJoin; $('coGo').onclick = coGo; $('coLeave').onclick = () => coLeave();
$('coName').oninput = () => { SET.name = $('coName').value; saveSet(); };
$('coCode').oninput = e => { e.target.value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); };
$('coCopy').onclick = () => { try { navigator.clipboard.writeText(Net.code); toast('Code copied: ' + Net.code); } catch (e) { toast('Code: ' + Net.code); } };
$('coCfg').onchange = () => { if (CO.host && !CO.started) { CO.cfg = coCfgFromUI(); coBroadcast(); } };

