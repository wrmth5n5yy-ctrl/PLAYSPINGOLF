// =====================================================================
// OWNER HACKS (only active when owner tools are unlocked, never in co-op)
// =====================================================================
var HK = { unlocked: false, on: { aim: false, auto: false, perfect: false, power: false, nowind: false, magnet: false, steer: false }, dist: 1, mult: 1 };
try { const hv = JSON.parse(sessionStorage.getItem('spg:hk') || 'null'); if (hv) { Object.assign(HK.on, hv.on || {}); HK.dist = hv.dist || 1; HK.mult = hv.mult || 1; } } catch (e) { }
HK.unlocked = !!Dev.key;
// ---- BAN CHECK: the game asks the server on start, every minute and when you come back to the tab ----
const BANW = { on: store.get('sg2:banned', false), why: '' };
function banWall(on, why) {
  let el = $('banwall');
  if (!on) { if (el) el.remove(); if (BANW.on) { BANW.on = false; store.set('sg2:banned', false); toast('✅ Your ban was lifted. Welcome back.', 5000); } return; }
  BANW.on = true; BANW.why = why || ''; store.set('sg2:banned', true);
  try { if (typeof CO !== 'undefined' && CO.on) coLeave(true); } catch (e) { }
  try { S.paused = true; } catch (e) { }
  if (!el) { el = document.createElement('div'); el.id = 'banwall'; document.body.appendChild(el); }
  el.innerHTML = `<div class="bwcard"><div class="bwic">⛔</div><h2>You're banned from PLAYSPINGOLF</h2>${why ? `<p>Reason: ${escH(why)}</p>` : ''}<p class="sm">If you think this is a mistake, contact the owner and give them your Player ID:</p><p class="mono">${SAVE.uid}</p></div>`;
}
async function banCheck() {
  if (isOwnerDev()) return banWall(false); // the owner is never locked out
  try {
    const r = await fetch('/api/isbanned?did=' + encodeURIComponent(myDid()) + '&uid=' + encodeURIComponent(SAVE.uid) + (banCheck.paired ? '' : '&pair=1'), { cache: 'no-store' });
    if (!r.ok) return; banCheck.paired = 1; const j = await r.json(); banWall(!!j.banned, j.why);
  } catch (e) { if (BANW.on) banWall(true, BANW.why); } // offline: a known ban stays in place
}
if (BANW.on && !isOwnerDev()) banWall(true);
setTimeout(banCheck, 400); setInterval(() => { if (!document.hidden) banCheck(); }, 60 * 1000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) banCheck(); });
function hk(k) { return !!(HK && HK.unlocked && !S.coop && HK.on[k]); }
function HACK_DIST() { return ((HK && HK.unlocked && !S.coop) ? HK.dist : 1) * (S.coop && typeof CO !== 'undefined' && CO.mods ? CO.mods.dist * S.pm.dist : 1); }
function hkMult() { return (HK && HK.unlocked && !S.coop) ? HK.mult : 1; }
function hkAny() { return !!(HK.unlocked && !S.coop && (Object.values(HK.on).some(Boolean) || HK.dist !== 1 || HK.mult !== 1)); }
function hkSave() { try { sessionStorage.setItem('spg:hk', JSON.stringify({ on: HK.on, dist: HK.dist, mult: HK.mult })); } catch (e) { } hkChip(); }
function hkChip() { let e = $('hkChip'); if (!e) { e = document.createElement('div'); e.id = 'hkChip'; e.textContent = '🛠 HACKS ON'; document.body.appendChild(e); } e.classList.toggle('show', hkAny()); }
const HK_LIST = [['aim', '🎯 Aimbot', 'Auto-picks the club and lines up every shot'], ['power', '⚡ Perfect power', 'Your swing always uses exactly the right power'], ['perfect', '✨ Perfect strike', 'No face error, perfect timing, always pure'], ['auto', '🤖 Autoplay', 'The bot swings and plays the whole round for you'], ['magnet', '🧲 Hole magnet', 'Putts and chips near the hole drop in'], ['nowind', '🌬 No wind', 'Wind is always calm'], ['steer', '🕹 Air steer', 'Arrow keys steer the ball while it is flying']];
const HKK = { l: 0, r: 0, u: 0, d: 0 };
window.addEventListener('keydown', e => { if (!e.key.startsWith('Arrow') || !hk('steer')) return; if (S.state === 'flight') { e.preventDefault(); e.stopImmediatePropagation(); } HKK[{ ArrowLeft: 'l', ArrowRight: 'r', ArrowUp: 'u', ArrowDown: 'd' }[e.key]] = 1; }, true);
window.addEventListener('keyup', e => { const k = { ArrowLeft: 'l', ArrowRight: 'r', ArrowUp: 'u', ArrowDown: 'd' }[e.key]; if (k) HKK[k] = 0; }, true);
window.addEventListener('blur', () => { HKK.l = HKK.r = HKK.u = HKK.d = 0; });
function hkSteer(b, dt) { if (!hk('steer')) return; const sx = HKK.r - HKK.l, sy = HKK.u - HKK.d; if (!sx && !sy) return; const A = 16; b.vx += (b.hy * sx + b.hx * sy) * A * dt; b.vy += (-b.hx * sx + b.hy * sy) * A * dt; }
function hkHTML() {
  return `<p>${S.coop ? 'Hacks are switched off in co-op games.' : 'Only on this device and only while your owner tools are unlocked.'}</p>` + HK_LIST.map(([k, n, d]) => `<label class="hkrow"><input type="checkbox" data-hk="${k}" ${HK.on[k] ? 'checked' : ''}><span><b>${n}</b><small>${d}</small></span></label>`).join('')
    + `<div class="hkrow2"><label>🚀 Distance <b id="hkDv">×${HK.dist.toFixed(2)}</b></label><input type="range" id="hkDist" min="100" max="250" step="5" value="${Math.round(HK.dist * 100)}"></div>`
    + `<div class="hkrow2"><label>⛁ Token and XP multiplier</label><select id="hkMult">${[1, 2, 5, 10, 50].map(m => `<option value="${m}" ${HK.mult === m ? 'selected' : ''}>×${m}</option>`).join('')}</select></div>`;
}
function hkWire() {
  document.querySelectorAll('#devBody [data-hk]').forEach(i => { i.onchange = () => { HK.on[i.dataset.hk] = i.checked; hkSave(); if (S.state === 'aim') hkAuto(); }; });
  const d = $('hkDist'); if (d) d.oninput = () => { HK.dist = d.value / 100; $('hkDv').textContent = '×' + HK.dist.toFixed(2); hkSave(); refreshBuild(); };
  const m = $('hkMult'); if (m) m.onchange = () => { HK.mult = +m.value; hkSave(); };
}
let hkT = 0;
function hkAuto() {
  clearTimeout(hkT);
  if (!(hk('aim') || hk('auto')) || S.menu || S.paused || S.state !== 'aim') return;
  hkT = setTimeout(() => {
    if (S.state !== 'aim' || S.menu || S.paused || $('overlay').classList.contains('show')) return;
    computeCaddie(true); takeAdvice();
    if (hk('auto')) hkT = setTimeout(() => { if (S.state !== 'aim' || S.menu || S.paused || !hk('auto')) return; computeCaddie(true); doSwing(S.sug ? S.sug.pw : .7, hk('perfect') ? 0 : (Math.random() - .5) * .04, 1); }, 900);
  }, 260);
}
setInterval(() => { if (hk('auto') && S.state === 'holeover' && S.round && !S.menu && !S.paused && !lastHole()) nextHole(); }, 1400);
hkChip();

