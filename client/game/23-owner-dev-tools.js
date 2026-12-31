// ---------------- owner / dev tools ----------------
const Dev = {
  key: '', open() { $('dev').classList.add('show'); this.render(); }, close() { $('dev').classList.remove('show'); },
  async call(body) { const r = await fetch('/api/admin', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ key: this.key, owner: SAVE.uid, ...body }) }); const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || 'request failed'); return j; },
  msg(t, bad) { const e = $('devMsg'); if (e) { e.textContent = t; e.className = 'sm ' + (bad ? 'err' : 'ok'); } },
  render() {
    const on = !!this.key;
    $('devBody').innerHTML = on ? `
      <h3>Your account</h3>
      <button class="bigb" id="dvAll">Unlock everything (all Pass + Plus rewards, all courses)</button>
      <div class="dvrow"><input id="dvTok" type="number" min="0" max="1000000" placeholder="Tokens to add to you"><button class="ib" id="dvTokGo">Add</button></div>
      <h3>Give another player a gift</h3>
      <p>Ask for their Player ID (shown in their Pro Shop → Store). Make a code and send it to them. It only works for that ID, once.</p>
      <input id="dvUid" placeholder="Their Player ID" autocomplete="off">
      <div class="dvrow"><input id="dvGT" type="number" min="0" max="1000000" placeholder="Tokens (optional)"><input id="dvGL" type="number" min="0" max="450" placeholder="Pass levels (optional)"><label class="dvchk"><input id="dvGP" type="checkbox"> Pass Plus</label></div>
      <button class="bigb" id="dvMake">Create gift code</button>
      <div id="dvOut" style="display:none"><textarea id="dvCode" readonly rows="3"></textarea><button class="ib" id="dvCopy">Copy code</button></div>
      <h3>Physics lab</h3><p>Change club, wind, air and ground numbers and see the ball flight right away.</p><button class="bigb" id="dvLab">Open the physics lab</button>
      <h3>Hacks</h3>${hkHTML()}
      <button class="ib" id="dvOff">Lock owner tools</button>` : `
      <p>Enter your owner key to unlock these tools.</p>
      <input id="dvKey" type="password" placeholder="Owner key" autocomplete="off"><label class="dvchk" style="margin:8px 0"><input type="checkbox" id="dvRem" checked> Stay unlocked on this device</label><button class="bigb" id="dvIn">Unlock</button>`;
    $('dvIn') && ($('dvIn').onclick = () => this.login()); if (on) hkWire();
    $('dvKey') && ($('dvKey').onkeydown = e => { if (e.key === 'Enter') this.login(); e.stopPropagation(); });
    if (on) {
      $('dvLab').onclick = () => labOpen();
      $('dvAll').onclick = () => this.unlockAll();
      $('dvTokGo').onclick = () => { const n = Math.max(0, Math.min(1000000, parseInt($('dvTok').value, 10) || 0)); if (!n) return this.msg('Enter a token amount.', 1); SAVE.tokens += n; saveGame(); updateTok(); if (shopOpen) renderShop(); this.msg(`Added ⛁ ${n.toLocaleString()} to you.`); };
      $('dvMake').onclick = () => this.gift();
      $('dvCopy').onclick = () => { try { navigator.clipboard.writeText($('dvCode').value); this.msg('Code copied.'); } catch (e) { $('dvCode').select(); } };
      $('dvOff').onclick = () => { this.key = ''; try { sessionStorage.removeItem('spg:dk'); localStorage.removeItem('spg:dkp'); } catch (e) { } HK.unlocked = false; hkChip(); modButtons(); refreshBuild(); this.render(); };
    }
  },
  async login() { const k = ($('dvKey').value || '').trim(); if (!k) return; this.key = k; try { await this.call({ act: 'verify' }); try { sessionStorage.setItem('spg:dk', k); if (!$('dvRem') || $('dvRem').checked) localStorage.setItem('spg:dkp', k); } catch (e) { } HK.unlocked = true; hkChip(); modButtons(); this.render(); this.msg('Owner tools unlocked.'); } catch (e) { this.key = ''; this.msg('⚠ ' + e.message, 1); } },
  unlockAll() {
    const b = SAVE.bp; b.plus = true;
    for (let l = 1; l <= BP_MAX; l++) { if (l > b.lv) bpGrant(l); if (l > (b.plusLv || 0)) bpPlusGrant(l); }
    b.lv = BP_MAX; b.plusLv = BP_MAX; b.xp = 0;
    for (const c of COURSES) if (c.price || c.pass || c.plus) SAVE.courses[c.id] = true;
    for (const a of APPAREL) SAVE.owned[a.id] = true;
    saveGame(); refreshBuild(); updatePassChip(); if (shopOpen) renderShop(); sfx.perfect(); this.msg('Everything is unlocked on this device.');
  },
  async gift() { const uid = ($('dvUid').value || '').trim().toLowerCase(), tokens = parseInt($('dvGT').value, 10) || 0, lv = parseInt($('dvGL').value, 10) || 0, plus = $('dvGP').checked;
    try { const j = await this.call({ act: 'gift', uid, tokens, plus, lv }); j.link = location.origin + location.pathname + '?gift=' + encodeURIComponent(j.code); $('dvOut').style.display = 'block'; $('dvCode').value = j.link + '\n\nOr paste this code in the shop: ' + j.code; this.msg('Gift created. Send the link: opening it redeems the gift automatically.'); } catch (e) { this.msg('⚠ ' + e.message, 1); } },
};
try { Dev.key = sessionStorage.getItem('spg:dk') || localStorage.getItem('spg:dkp') || ''; } catch (e) { }
$('devClose').onclick = () => Dev.close();
{ let taps = 0, tt; const h = document.querySelector('#menu h1'); if (h) h.addEventListener('click', () => { taps++; clearTimeout(tt); tt = setTimeout(() => taps = 0, 1500); if (taps >= 5) { taps = 0; Dev.open(); } }); }
window.addEventListener('keydown', e => { if (e.ctrlKey && e.shiftKey && (e.key === 'D' || e.key === 'd')) { e.preventDefault(); $('dev').classList.contains('show') ? Dev.close() : Dev.open(); } });
{ const m = /[?&]sid=(cs_[A-Za-z0-9_]+)/.exec(location.search); if (m) Pay.sid = m[1]; }
if (/[?&]paid=1/.test(location.search)) { Pay.waiting = true; history.replaceState(null, '', location.pathname); setTimeout(() => Pay.claim(true), 600); } else if (SAVE.uid) setTimeout(() => Pay.claim(false), 2500);
document.addEventListener('visibilitychange', () => { if (!document.hidden && SAVE.uid && Pay.ready) Pay.claim(false); });

