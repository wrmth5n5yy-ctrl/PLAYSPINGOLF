// ---------------- courses shop & store ----------------
function coursesHTML() {
  const cards = COURSES.map(c => { const th = c.th, own = !courseLocked(c), ban = `linear-gradient(${th.sky[0]},${th.sky[2]} 55%,${th.hills[1]} 55%,${th.hills[2]} 62%,${th.rough} 62%,${th.fair} 80%,${th.gcol[1]})`;
    let act; if (own) act = '<button class="buy" disabled>' + (c.price ? 'Owned ✓' : c.pass || c.plus ? 'Unlocked ✓' : 'Free') + '</button>'; else if (c.price) act = `<button class="buy${SAVE.tokens >= px(c.price) ? '' : ' no'}" data-act="course" data-id="${c.id}" ${SAVE.tokens >= px(c.price) ? '' : 'disabled'}>Buy · ⛁ ${pxL(c.price)}</button>`; else act = `<button class="buy no" disabled>${c.plus ? '👑 Pass Plus' : '🎖 Pass Lv ' + c.pass}</button>`;
    return `<div class="item cshop"><div class="cbanner" style="background:${ban}"></div><div class="in"><b>${c.tour ? '🏆 ' : ''}${c.name}</b><span>${c.blurb}</span></div><div class="cmeta">${c.pars.length === 1 && c.defs ? 18 : c.pars.length} holes · ${'●'.repeat(Math.min(4, c.diff))}</div>${act}</div>`; }).join('');
  return `<div class="items cgrid">${cards}</div>`;
}
function storeHTML() {
  const ok = Pay.ready === true, note = Pay.ready === false ? `<div class="paynote">Real-money purchases aren't switched on for this copy of the game${Pay.why ? ' (' + Pay.why + ')' : ''}.</div>` : Pay.ready === null ? '<div class="paynote">Checking the store…</div>' : (Pay.test ? '<div class="paynote test">TEST MODE: no real money is charged. Use card 4242 4242 4242 4242.</div>' : '');
  const packs = PACKS.map(p => `<div class="item pack"><div class="in"><b>⛁ ${p.tokens.toLocaleString()}</b><span>${p.name}${p.tag ? ' · <em>' + p.tag + '</em>' : ''}</span></div><button class="buy${ok ? '' : ' no'}" data-act="pack" data-id="${p.id}" ${ok ? '' : 'disabled'}>${p.price}</button></div>`).join('');
  const plus = SAVE.bp.plus ? '<button class="buy" disabled>Owned ✓</button>' : `<button class="buy${ok ? '' : ' no'}" data-act="plus" data-id="passplus" ${ok ? '' : 'disabled'}>${PASSPLUS.price}</button>`;
  return `${note}<h3 class="sh3">Tokens</h3><div class="items">${packs}</div><h3 class="sh3">Fairway Pass Plus</h3><div class="items"><div class="item pack plusc"><div class="in"><b>👑 Pass Plus</b><span>A second reward on all ${BP_MAX} levels: ${PLUS_ITEMS.length} extra clubs, bonus stats, the Aurora Fjords course, thousands of bonus tokens and +25% XP.</span></div>${plus}</div></div>
  <h3 class="sh3">Your purchases</h3><div class="items"><div class="item pack"><div class="in"><b>Player ID</b><span class="mono">${SAVE.uid}</span><span>Keep this safe. It lets you restore purchases on another device.</span></div><div class="pbtn2"><button class="buy ok" data-act="copyid">Copy</button><button class="buy ok" data-act="restore">Restore</button></div></div>
  <div class="item pack"><div class="in"><b>🎁 Gift code</b><span><input id="gcIn" placeholder="Paste a gift code" class="idin" autocomplete="off"></span></div><button class="buy ok" data-act="redeem">Redeem</button></div>
    <div class="item pack"><div class="in"><b>Use a different Player ID</b><span><input id="idIn" placeholder="Paste your Player ID" class="idin"></span></div><button class="buy ok" data-act="useid">Use</button></div></div>
  <div class="sm" style="margin-top:10px">Payments are handled securely by Stripe. Purchases are tied to your Player ID. Progress is stored in this browser.</div>`;
}
const Pay = {
  ready: null, test: false, why: '', sid: '', waiting: false,
  async init() { try { const r = await fetch('/api/config', { cache: 'no-store' }); const j = await r.json(); this.ready = !!j.ok; this.test = !!j.test; this.why = j.ok ? '' : (j.why || ''); } catch (e) { this.ready = false; this.why = 'store server not found'; } if (shopOpen && shTab === 'store') renderShop(); },
  async buy(sku) {
    toast('Opening secure checkout…', 6000);
    try { const r = await fetch('/api/checkout', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ sku, uid: SAVE.uid, ret: location.origin + location.pathname }) }); const j = await r.json(); if (!r.ok || !j.url) throw new Error(j.error || 'checkout failed'); location.href = j.url; }
    catch (e) { toast('⚠ Could not start checkout: ' + e.message, 5000); }
  },
  apply(list) {
    let tok = 0, plus = false, n = 0, gift = false, lvl = 0;
    for (const p of list) { if (SAVE.paid[p.id]) continue; SAVE.paid[p.id] = p.sku; n++;
      if (p.sku === 'gift') { const t = Math.max(0, Math.min(1000000, p.tokens | 0)); SAVE.tokens += t; tok += t; if (p.plus) plus = true; gift = true; if (p.lv > 0) { const n = Math.min(450, p.lv | 0); ownerLevels(n); lvl += n; } }
      else if (p.sku === 'passplus') plus = true; else { const k = PACKS.find(x => x.id === p.sku); if (k) { SAVE.tokens += k.tokens; SAVE.earned += 0; tok += k.tokens; } } }
    if (plus && !SAVE.bp.plus) { SAVE.bp.plus = true; for (let l = 1; l <= SAVE.bp.lv; l++) bpPlusGrant(l); SAVE.bp.plusLv = SAVE.bp.lv; }
    else if (plus) { /* already active */ }
    if (n) { saveGame(); refreshBuild(); updatePassChip(); if (shopOpen) renderShop(); sfx.perfect(); toast(`${gift ? '🎁 Gift received' : '✅ Purchase complete'}${tok ? ' · +' + tok.toLocaleString() + ' ⛁' : ''}${lvl ? ' · +' + lvl + ' Pass levels' : ''}${plus ? ' · 👑 Pass Plus unlocked!' : ''}`, 6000); }
    return n;
  },
  async claim(manual, tries = 1) {
    try { const r = await fetch('/api/claim?uid=' + encodeURIComponent(SAVE.uid) + (this.sid ? '&sid=' + encodeURIComponent(this.sid) : ''), { cache: 'no-store' }); const j = await r.json(); if (!r.ok) throw new Error(j.error || 'failed'); const n = this.apply(j.purchases || []); if (n) { this.sid = ''; this.waiting = false; return; } if (this.waiting && tries < 30) { if (tries === 1) toast('⏳ Confirming your payment…', 4000); setTimeout(() => this.claim(false, tries + 1), 3000); return; } if (manual) toast('No new purchases found for this Player ID.'); this.waiting = false; }
    catch (e) { if (manual || this.waiting) toast('⚠ Could not check purchases: ' + e.message, 4000); if (this.waiting && tries < 30) setTimeout(() => this.claim(false, tries + 1), 4000); }
  },
  async redeem(code) { const v = (code || ($('gcIn') ? $('gcIn').value : '') || '').trim(); if (!v) { toast('Paste your gift code first.'); return; }
    try { const r = await fetch('/api/redeem?uid=' + encodeURIComponent(SAVE.uid) + '&code=' + encodeURIComponent(v), { cache: 'no-store' }); const j = await r.json(); if (!r.ok) throw new Error(j.error || 'failed'); const n = this.apply(j.purchases || []); if (!n) toast('That gift code was already used.'); else if ($('gcIn')) $('gcIn').value = ''; }
    catch (e) { toast('⚠ ' + e.message, 4500); } },
  useId() { const v = ($('idIn').value || '').trim(); if (!/^p[a-z0-9]{12,30}$/.test(v)) { toast('That does not look like a Player ID.'); return; } SAVE.uid = v; saveGame(); toast('Player ID updated'); this.claim(true); renderShop(); },
};
function giveGift(a, head) {
  const out = [], num = (v, mx) => clamp(Math.round(+v || 0), 0, mx), tk = num(a.tokens, 1000000), lv = num(a.lv, 450), xp = num(a.xp, 1000000);
  if (tk) { SAVE.tokens += tk; out.push('⛁ ' + tk.toLocaleString()); } if (lv) { ownerLevels(lv); out.push(lv + ' Pass level' + (lv > 1 ? 's' : '')); } if (xp) { gainXP(xp); out.push(xp + ' Pass XP'); }
  if (a.plus && !SAVE.bp.plus) { const b = SAVE.bp; b.plus = true; for (let l = 1; l <= b.lv; l++) bpPlusGrant(l); b.plusLv = b.lv; out.push('Pass Plus'); }
  const ap = APPAREL_BY[a.item], it = ITEMS[a.item]; if (it || ap) { SAVE.owned[a.item] = true; if (ap && !SAVE.wear[ap.slot]) SAVE.wear[ap.slot] = ap.id; out.push(it ? it.name : ap.n); }
  const cr = a.course && COURSES.find(c => c.id === a.course); if (cr) { SAVE.courses[cr.id] = true; SAVE.bp.maps[cr.id] = true; out.push(cr.name + ' course'); }
  saveGame(); updateTok(); updatePassChip(); updateClubButtons(); refreshBuild(); try { sfx.cup(); } catch (e) { }
  toast('🎁 <b>' + escH(head) + ':</b> ' + escH(out.join(' · ') || 'nothing') + (a.note ? '<br><i>' + escH(a.note) + '</i>' : ''), 8000);
}
// ---- live settings from the owner page (/admin): announcement, token events, shop sale, maintenance, gifts ----
const LIVE = { tokMult: 1, sale: 0 };
const px = n => LIVE.sale ? Math.max(1, Math.round(n * (100 - LIVE.sale) / 100)) : n;
const pxL = n => LIVE.sale ? `<s>${n}</s> ${px(n)}` : '' + n;
function liveBanner(a) {
  let el = $('annBar'); if (!a) { if (el) el.remove(); return; }
  try { if (localStorage.getItem('spg:annx') === a.id) return; } catch (e) { }
  if (!el) { el = document.createElement('div'); el.id = 'annBar'; document.body.appendChild(el); }
  el.className = 'ann ' + (a.kind || 'info'); el.innerHTML = `<span>${a.kind === 'event' ? '🎉' : a.kind === 'warn' ? '⚠️' : '📣'} ${escH(a.text)}</span><button aria-label="Dismiss">✕</button>`;
  el.querySelector('button').onclick = () => { try { localStorage.setItem('spg:annx', a.id); } catch (e) { } el.remove(); };
}
function liveMaint(m) {
  let el = $('maintOv'); if (!m || isOwnerDev()) { if (el) el.remove(); return; }
  if (!el) { el = document.createElement('div'); el.id = 'maintOv'; document.body.appendChild(el); }
  el.innerHTML = `<div class="lcard"><h2>🛠 Down for maintenance</h2><p>${escH(m.msg || 'PLAYSPINGOLF is getting an update. Check back in a few minutes.')}</p><button class="bigb" onclick="location.reload()">Try again</button></div>`;
}
const BUILD_T = +'1796460147876' || 0;
function liveUpdate(ver) { // the owner pressed 'push update' on a build newer than the one this player has open
  if (!ver || !BUILD_T || ver <= BUILD_T || $('updBar')) return;
  const el = document.createElement('div'); el.id = 'updBar'; el.className = 'ann event'; el.innerHTML = '<span>🚀 A new version of PLAYSPINGOLF is out!</span><button aria-label="Refresh" style="width:auto;padding:0 12px">Refresh</button>';
  el.querySelector('button').onclick = () => { try { saveGame(); } catch (e) { } location.replace(location.pathname + '?v=' + Date.now()); };
  el.style.top = 'calc(52px + env(safe-area-inset-top))'; document.body.appendChild(el);
}
async function liveLoad() {
  if (!/^https?:/.test(location.protocol)) return;
  try {
    const j = await (await fetch('/api/live', { cache: 'no-store' })).json(); if (!j || !j.ok) return;
    LIVE.tokMult = Math.min(10, Math.max(.5, +j.tokMult || 1)); LIVE.sale = clamp(+j.sale || 0, 0, 90);
    liveBanner(j.ann); liveMaint(j.maint); liveUpdate(j.ver);
    const ev = []; if (LIVE.tokMult !== 1) ev.push(`⛁ x${LIVE.tokMult} tokens`); if (LIVE.sale) ev.push(`🏷 ${LIVE.sale}% off in the Pro Shop`);
    const tg = document.querySelector('#menu .tag'); if (tg) { tg.dataset.base = tg.dataset.base || tg.textContent; tg.innerHTML = escH(j.motd || tg.dataset.base) + (ev.length ? ` <b class="evchip">${ev.join(' · ')}</b>` : ''); }
    if (j.gift && j.gift.id && !SAVE.paid['live-' + j.gift.id]) { SAVE.paid['live-' + j.gift.id] = 1; giveGift(j.gift, j.gift.text || 'A gift for everyone'); }
    if ($('shop') && $('shop').classList.contains('show')) renderShop();
  } catch (e) { }
  try {
    if (!SAVE.uid) return; const r = await (await fetch('/api/inbox?uid=' + encodeURIComponent(SAVE.uid), { cache: 'no-store' })).json(), ack = [];
    for (const g of (r.gifts || [])) { ack.push(g.id); if (SAVE.paid['in-' + g.id]) continue; SAVE.paid['in-' + g.id] = 1; giveGift(g, 'The owner sent you a gift'); }
    if (ack.length) fetch('/api/inbox?uid=' + encodeURIComponent(SAVE.uid) + '&ack=' + ack.join(','), { cache: 'no-store' });
  } catch (e) { }
}
setTimeout(liveLoad, 900); setInterval(() => { if (!document.hidden) liveLoad(); }, 5 * 60 * 1000);
Pay.init();
// Android / Samsung: installable web app + fullscreen button
try { const mf = { name: 'PlaySpinGolf', short_name: 'SpinGolf', start_url: '/', display: 'fullscreen', orientation: 'landscape', background_color: '#0b3d24', theme_color: '#0b3d24', icons: [{ src: 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#0b3d24"/><circle cx="32" cy="34" r="14" fill="#fff"/><path d="M32 8v26" stroke="#e33" stroke-width="4"/></svg>'), sizes: '512x512', type: 'image/svg+xml', purpose: 'any' }] };
  const l = document.createElement('link'); l.rel = 'manifest'; l.href = URL.createObjectURL(new Blob([JSON.stringify(mf)], { type: 'application/manifest+json' })); document.head.appendChild(l); } catch (e) { }
if (matchMedia('(pointer:coarse)').matches && document.documentElement.requestFullscreen && !navigator.standalone) {
  const fb = document.createElement('button'); fb.id = 'fsBtn'; fb.className = 'ib'; fb.textContent = '⛶ Full'; fb.title = 'Fullscreen'; fb.setAttribute('aria-label', 'Fullscreen');
  fb.onclick = () => { try { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen({ navigationUI: 'hide' }).then(() => { try { screen.orientation.lock('landscape').catch(() => { }); } catch (e) { } }).catch(() => { }); } catch (e) { } };
  $('menuBtns').appendChild(fb); }
{ const gp = new URLSearchParams(location.search).get('gift'); if (gp) { try { history.replaceState(null, '', location.pathname); } catch (e) { } setTimeout(() => Pay.redeem(gp.replace(/ /g, '+')), 1200); } }

