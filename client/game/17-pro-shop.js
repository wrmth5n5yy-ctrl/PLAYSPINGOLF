// ---------------- pro shop ----------------
let shopOpen = false, shTab = 'clubs', shSlot = 'DR', shFromPause = false, shBrand = 'all';
function openShop() {
  shopOpen = true; document.body.classList.add('shopon'); $('shop').classList.add('show'); shFromPause = !S.menu && !S.paused; if (shFromPause) S.paused = true; renderShop();
}
function closeShop() {
  shopOpen = false; document.body.classList.remove('shopon'); $('shop').classList.remove('show'); if (shFromPause) { S.paused = false; last = performance.now(); } shFromPause = false;
  if (S.menu) updateTok();
}
const bar = (label, v, txt) => `<div class="st"><span>${label}</span><i><u style="width:${Math.round(clamp(v, 0, 1) * 100)}%"></u></i><em>${txt}</em></div>`;
const pc = v => (v > 0 ? '+' : '') + (Math.round(v * 1000) / 10) + '%';
let shAp = 'hat';
function apparelHTML() {
  const w = SAVE.wear, sets = AP_SLOTS.filter(([s]) => APPAREL_BY[w[s]] && SAVE.owned[w[s]]).length, ab = apparelAttr(), AN = { pow: 'Power', spin: 'Spin', acc: 'Accuracy', touch: 'Tempo', rec: 'Recovery', shp: 'Shaping' };
  const bon = Object.entries(ab).map(([k, v]) => `<span>+${v} ${AN[k]}</span>`).join('') || '<span>No bonuses yet</span>';
  let h = `<div class="apwrap"><div class="apprev"><canvas id="apCv" width="240" height="340"></canvas><div class="apbon">${bon}</div><small>Kit ${sets}/${AP_SLOTS.length}${sets === AP_SLOTS.length ? ' · full-kit bonus +1 Accuracy +1 Tempo' : ' · wear all five for a bonus'}</small></div><div class="apmain">`;
  const sk = (SAVE.look || {}).skin ?? 1;
  h += `<div class="skinrow"><span>Skin tone</span>${SKIN_TONES.map((t, i) => `<button class="skinsw${i === sk ? ' on' : ''}" data-act="skin" data-id="${i}" title="${t[0]}" aria-label="${t[0]} skin tone" style="background:${t[1]}"></button>`).join('')}</div>`;
  h += '<div class="slots">' + AP_SLOTS.map(([s, ic, n]) => `<button class="slot${s === shAp ? ' on' : ''}" data-act="apslot" data-id="${s}"><b>${ic}</b><small>${n}</small></button>`).join('') + '</div><div class="items">';
  for (const it of APPAREL.filter(a => a.slot === shAp)) {
    const owned = !!SAVE.owned[it.id], eq = w[it.slot] === it.id && owned, can = SAVE.tokens >= px(it.cost);
    h += `<div class="item${eq ? ' eq' : ''}"><div class="in"><b><i class="sw" style="background:${it.c}"></i>${it.n}</b><span>${Object.entries(it.b).map(([k, v]) => `+${v} ${AN[k]}`).join(' · ')}</span></div>`
      + (eq ? `<button class="buy" data-act="apoff" data-id="${it.slot}">Wearing ✓ (take off)</button>` : owned ? `<button class="buy" data-act="apeq" data-id="${it.id}">Wear</button>` : `<button class="buy${can ? '' : ' no'}" data-act="apbuy" data-id="${it.id}" ${can ? '' : 'disabled'}>Buy · ⛁ ${pxL(it.cost)}</button>`) + '</div>';
  }
  return h + '</div></div></div><div class="apfoot">Peter Millar in honor of EP</div>';
}
function drawGolfer(cv, w) {
  if (!cv) return; const g = cv.getContext('2d'), W_ = cv.width, H_ = cv.height, A = id => { const it = APPAREL_BY[w[id]]; return it && SAVE.owned[it.id] ? it : null; };
  g.clearRect(0, 0, W_, H_); const grd = g.createLinearGradient(0, 0, 0, H_); grd.addColorStop(0, '#2a6a43'); grd.addColorStop(1, '#16452b'); g.fillStyle = grd; g.beginPath(); g.roundRect(0, 0, W_, H_, 22); g.fill();
  g.fillStyle = 'rgba(0,0,0,.22)'; g.beginPath(); g.ellipse(W_ / 2, H_ - 30, 70, 12, 0, 0, 7); g.fill();
  const hat = A('hat'), polo = A('polo'), pants = A('pants'), shoes = A('shoes'), glove = A('glove'), cx = W_ / 2, skin = (SKIN_TONES[(SAVE.look || {}).skin ?? 1] || SKIN_TONES[1])[1];
  const rr = (x, y, w2, h2, r, c) => { g.fillStyle = c; g.beginPath(); g.roundRect(x, y, w2, h2, r); g.fill(); };
  rr(cx - 32, H_ - 52, 26, 16, 7, shoes ? shoes.c : '#e8ebee'); rr(cx + 6, H_ - 52, 26, 16, 7, shoes ? shoes.c : '#e8ebee'); if (shoes) { rr(cx - 32, H_ - 42, 26, 5, 3, shoes.c2); rr(cx + 6, H_ - 42, 26, 5, 3, shoes.c2); }
  const pc = pants ? pants.c : '#59707e'; rr(cx - 30, H_ - 150, 28, 102, 9, pc); rr(cx + 2, H_ - 150, 28, 102, 9, pc); if (pants && pants.id === 'ap:pants3') { rr(cx - 32, H_ - 56, 32, 24, 6, skin); rr(cx + 2, H_ - 56, 32, 24, 6, skin); rr(cx - 32, H_ - 56, 32, 4, 2, '#fff'); }
  rr(cx - 34, H_ - 205, 68, 66, 16, pc === '#59707e' ? '#59707e' : pc);
  const sc = polo ? polo.c : '#dfe5e8'; rr(cx - 38, H_ - 262, 76, 98, 20, sc); rr(cx - 56, H_ - 252, 24, 62, 12, sc); rr(cx + 32, H_ - 252, 24, 62, 12, sc);
  if (polo) { g.fillStyle = polo.c2; g.beginPath(); g.moveTo(cx - 14, H_ - 262); g.lineTo(cx, H_ - 236); g.lineTo(cx + 14, H_ - 262); g.fill(); if (polo.id === 'ap:polo3') for (let i = 0; i < 5; i++) rr(cx - 38, H_ - 250 + i * 18, 76, 5, 0, polo.c2); if (polo.id === 'ap:polo4') rr(cx - 2, H_ - 262, 4, 54, 0, polo.c2); }
  rr(cx - 55, H_ - 196, 22, 18, 9, glove ? 'transparent' : skin); g.fillStyle = glove ? glove.c : skin; g.beginPath(); g.arc(cx - 44, H_ - 186, 12, 0, 7); g.fill(); g.fillStyle = skin; g.beginPath(); g.arc(cx + 44, H_ - 186, 11, 0, 7); g.fill();
  g.strokeStyle = '#9aa4ad'; g.lineWidth = 5; g.beginPath(); g.moveTo(cx - 44, H_ - 186); g.lineTo(cx + 78, H_ - 40); g.stroke(); rr(cx + 70, H_ - 46, 24, 10, 4, '#cfd5da');
  g.fillStyle = skin; g.beginPath(); g.arc(cx, H_ - 292, 27, 0, 7); g.fill(); g.fillStyle = '#4a3322'; g.beginPath(); g.arc(cx, H_ - 300, 27, Math.PI, 0); g.fill();
  if (hat) { g.fillStyle = hat.c; if (hat.id === 'ap:hat2') { g.beginPath(); g.roundRect(cx - 30, H_ - 322, 60, 12, 6); g.fill(); g.beginPath(); g.ellipse(cx + 8, H_ - 304, 40, 7, 0, 0, 7); g.fill(); } else if (hat.id === 'ap:hat3') { g.beginPath(); g.arc(cx, H_ - 304, 30, Math.PI, 0); g.fill(); g.beginPath(); g.ellipse(cx, H_ - 304, 42, 8, 0, 0, 7); g.fill(); } else { g.beginPath(); g.arc(cx, H_ - 303, 29, Math.PI, 0); g.fill(); g.beginPath(); g.ellipse(cx + 16, H_ - 302, 34, 7, 0, 0, 7); g.fill(); } g.fillStyle = hat.c2; g.fillRect(cx - 6, H_ - 316, 12, 4); }
  g.fillStyle = '#2b2b2b'; g.fillRect(cx - 10, H_ - 291, 4, 4); g.fillRect(cx + 6, H_ - 291, 4, 4);
}
function renderShop() {
  updateTok(); for (const [k, id] of [['clubs', 'tabClubs'], ['player', 'tabPlayer'], ['apparel', 'tabApparel'], ['courses', 'tabCourses'], ['store', 'tabStore']]) $(id).classList.toggle('on', shTab === k);
  let h = '';
  if (shTab === 'clubs') {
    h += '<div class="slots">' + CLUBS.map(c => `<button class="slot${c.id === shSlot ? ' on' : ''}" data-act="slot" data-id="${c.id}"><b>${c.id}</b><small>${c.putter ? 'putter' : c.carry + ' yd'}</small></button>`).join('') + '</div><div class="items">';
    const putter = shSlot === 'PT';
    const brs = [['all', 'All'], ['gen', 'Standard'], ...ALLBR.filter(b => b.slots.includes(shSlot)).map(b => [b.id, b.n]), ['pass', '🎖 Pass']];
    if (!brs.some(x => x[0] === shBrand)) shBrand = 'all';
    h = h.replace('<div class="items">', `<div class="bchips">${brs.map(([k, n]) => `<button class="${k === shBrand ? 'on' : ''}" data-act="brand" data-id="${k}">${n}</button>`).join('')}</div><div class="items">`);
    for (const it of SLOT_ITEMS[shSlot].filter(it => shBrand === 'all' || (shBrand === 'gen' ? !it.brand && !it.bp && !it.plus : shBrand === 'pass' ? it.bp || it.plus : it.brand === shBrand))) {
      const owned = !!SAVE.owned[it.id], eq = (SAVE.equip[shSlot] || shSlot + ':std') === it.id, can = SAVE.tokens >= px(it.cost);
      h += `<div class="item${eq ? ' eq' : ''}"><div class="in"><b>${it.name}</b><span>${it.tag}</span></div>`
        + (putter ? '' : bar('Distance', it.dist / .06, pc(it.dist)) + bar('Spin', Math.max(0, it.spin) / .3, pc(it.spin)))
        + bar('Forgiveness', (it.fg + (1 - it.em)) / .6, pc(it.fg + (1 - it.em)))
        + (eq ? '<button class="buy" disabled>Equipped ✓</button>' : !owned && it.bp ? `<button class="buy no" disabled>🎖 Pass Lv ${it.bp}</button>` : !owned && it.plus ? `<button class="buy no" disabled>👑 Plus Lv ${it.plus}</button>` : owned ? `<button class="buy ok" data-act="equip" data-id="${it.id}">Equip</button>` : `<button class="buy${can ? '' : ' no'}" data-act="buy" data-id="${it.id}" ${can ? '' : 'disabled'}>Buy · ⛁ ${pxL(it.cost)}</button>`) + '</div>';
    }
    h += '</div>';
  } else if (shTab === 'apparel') { h += apparelHTML();
  } else if (shTab === 'courses') { h += coursesHTML();
  } else if (shTab === 'store') { h += storeHTML();
  } else {
    h += '<div class="attrs">';
    for (const a of ATTRS) {
      const l = SAVE.attr[a.id], max = l >= ATTR_MAX, cost = attrCost(l), can = SAVE.tokens >= cost;
      h += `<div class="attr"><div class="ai">${a.ic}</div><div class="am"><b>${a.name}</b><span>${a.desc}</span><div class="pips">${Array.from({ length: ATTR_MAX }, (_, i) => `<i class="${i < l ? 'on' : ''}"></i>`).join('')}</div><em>${l ? 'Now: ' + a.fx(l) : 'Not trained yet'}${max ? '' : ' → next: ' + a.fx(l + 1)}</em></div>`
        + (max ? '<button class="buy" disabled>MAX</button>' : `<button class="buy${can ? '' : ' no'}" data-act="up" data-id="${a.id}" ${can ? '' : 'disabled'}>Train · ⛁ ${cost}</button>`) + '</div>';
    }
    h += '</div>';
  }
  $('shBody').innerHTML = h; if (shTab === 'apparel') drawGolfer($('apCv'), SAVE.wear);
}
$('shBody').onclick = e => {
  const b = e.target.closest('[data-act]'); if (!b) return; const id = b.dataset.id, act = b.dataset.act;
  if (act === 'skin') { SAVE.look = SAVE.look || {}; SAVE.look.skin = clamp(+id || 0, 0, SKIN_TONES.length - 1); saveGame(); refreshBuild(); sfx.tick(); }
  else if (act === 'apslot') { shAp = id; sfx.tick(); }
  else if (act === 'apbuy') { const it = APPAREL_BY[id]; if (!it || SAVE.owned[id] || SAVE.tokens < px(it.cost)) return; SAVE.tokens -= px(it.cost); SAVE.owned[id] = true; SAVE.wear[it.slot] = id; saveGame(); refreshBuild(); updateTok(); sfx.cup(); }
  else if (act === 'apeq') { const it = APPAREL_BY[id]; if (!it || !SAVE.owned[id]) return; SAVE.wear[it.slot] = id; saveGame(); refreshBuild(); sfx.tick(); }
  else if (act === 'apoff') { delete SAVE.wear[id]; saveGame(); refreshBuild(); sfx.tick(); }
  else if (act === 'slot') { shSlot = id; sfx.tick(); } else if (act === 'brand') { shBrand = id; sfx.tick(); }
  else if (act === 'equip') { SAVE.equip[ITEMS[id].slot] = id; saveGame(); refreshBuild(); sfx.tick(); }
  else if (act === 'buy') { const it = ITEMS[id]; if (SAVE.tokens < px(it.cost)) return; SAVE.tokens -= px(it.cost); SAVE.owned[id] = true; SAVE.equip[it.slot] = id; saveGame(); refreshBuild(); sfx.cup(); }
  else if (act === 'course') { const c = COURSES.find(x => x.id === id); if (!c || !c.price || SAVE.courses[id] || SAVE.tokens < px(c.price)) return; SAVE.tokens -= px(c.price); SAVE.courses[id] = true; saveGame(); updateTok(); sfx.cup(); toast(`🗺️ ${c.name} unlocked!`); }
  else if (act === 'pack' || act === 'plus') { Pay.buy(id); return; } else if (act === 'restore') { Pay.claim(true); return; } else if (act === 'redeem') { Pay.redeem(); return; } else if (act === 'copyid') { try { navigator.clipboard.writeText(SAVE.uid); toast('Player ID copied'); } catch (e) { toast(SAVE.uid); } return; } else if (act === 'useid') { Pay.useId(); return; }
  else if (act === 'up') { const l = SAVE.attr[id], c = attrCost(l); if (l >= ATTR_MAX || SAVE.tokens < c) return; SAVE.tokens -= c; SAVE.attr[id] = l + 1; saveGame(); refreshBuild(); sfx.perfect(); }
  renderShop();
};
$('tabClubs').onclick = () => { shTab = 'clubs'; renderShop(); }; $('tabPlayer').onclick = () => { shTab = 'player'; renderShop(); }; $('tabApparel').onclick = () => { shTab = 'apparel'; renderShop(); }; $('tabCourses').onclick = () => { shTab = 'courses'; renderShop(); }; $('tabStore').onclick = () => { shTab = 'store'; renderShop(); };
$('shClose').onclick = closeShop; $('mShop').onclick = () => { ac(); openShop(); }; $('btnTok').onclick = () => { if (S.menu || S.state === 'loading') return; openShop(); }; $('pShop').onclick = () => openShop();

