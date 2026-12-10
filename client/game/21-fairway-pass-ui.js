// ---------------- Fairway Pass ----------------
function courseLocked(c) { return !!((c.pass || c.plus) && !SAVE.bp.maps[c.id]) || !!(c.price && !SAVE.courses[c.id]); }
function lockTxt(c) { return c.plus ? '🔒 Pass Plus reward' : c.pass ? `🔒 Fairway Pass Lv ${c.pass}` : `🔒 Buy in Pro Shop · ⛁ ${c.price}`; }
function bpDesc(r) {
  const out = [`⛁ ${r.tok}`];
  for (const id of r.items) out.push('🏌️ ' + ITEMS[id].name);
  if (r.attr) out.push('📈 +1 ' + ATTRS.find(a => a.id === r.attr).name);
  if (r.map) out.push('🗺️ ' + COURSES.find(c => c.id === r.map).name);
  return out;
}
function bpPlusGrant(l) {
  const r = BPP[l], got = [];
  SAVE.tokens += r.tok; got.push(`⛁ ${r.tok}`);
  for (const id of r.items) { SAVE.owned[id] = true; got.push(ITEMS[id].name); }
  if (r.attr) { SAVE.bp.attr[r.attr] = (SAVE.bp.attr[r.attr] || 0) + 1; got.push('+1 ' + ATTRS.find(a => a.id === r.attr).name); }
  if (r.map) { SAVE.bp.maps[r.map] = true; got.push(COURSES.find(c => c.id === r.map).name + ' unlocked'); }
  if (r.shot) got.push('🎯 ' + SHOTS.find(x => x.id === r.shot).n + ' shot unlocked');
  return got;
}
function bpGrant(l) {
  const r = BP[l], got = [];
  SAVE.tokens += r.tok; got.push(`⛁ ${r.tok}`);
  for (const id of r.items) { SAVE.owned[id] = true; got.push(ITEMS[id].name); }
  if (r.attr) { SAVE.bp.attr[r.attr] = (SAVE.bp.attr[r.attr] || 0) + 1; got.push('+1 ' + ATTRS.find(a => a.id === r.attr).name); }
  if (r.map) { SAVE.bp.maps[r.map] = true; got.push(COURSES.find(c => c.id === r.map).name + ' unlocked'); }
  return got;
}
let lvQ = [];
function gainXP(n) {
  if (n <= 0) return; const b = SAVE.bp; if (b.plus) n = Math.round(n * 1.25); if (S.earn) S.earn.xp = (S.earn.xp || 0) + n;
  if (b.lv >= BP_MAX) return; b.xp += n; let up = false;
  while (b.lv < BP_MAX && b.xp >= bpNeed(b.lv)) { b.xp -= bpNeed(b.lv); b.lv++; up = true; lvQ.push(`🎖 Level ${b.lv}! ${bpGrant(b.lv).join(' · ')}`); if (b.plus) { lvQ.push(`👑 Plus reward: ${bpPlusGrant(b.lv).join(' · ')}`); b.plusLv = b.lv; } }
  if (b.lv >= BP_MAX) b.xp = 0;
  saveGame(); if (up) { refreshBuild(); setTimeout(showLvQ, 900); } updatePassChip();
}
function showLvQ() { if (!lvQ.length || S.menu) { if (S.menu) lvQ = lvQ.slice(-3); return; } const m = lvQ.shift(); toast(m, 5000); sfx.perfect(); if (lvQ.length) setTimeout(showLvQ, 5200); }
function updatePassChip() { const e = $('mPassN'); if (e) e.textContent = SAVE.bp.lv; const f = $('passN'); if (f) f.textContent = SAVE.bp.lv; if ($('pass').classList.contains('show')) renderPass(); }
let ppPage = -1, ppFlash = 0;
function renderPass() {
  const b = SAVE.bp, need = bpNeed(Math.min(b.lv, BP_MAX - 1)), pct = b.lv >= BP_MAX ? 100 : b.xp / need * 100;
  const desc = (r, plus) => { const o = [`⛁ ${r.tok}`]; for (const id of r.items) o.push('🏌️ ' + ITEMS[id].name); if (r.attr) o.push('📈 +1 ' + ATTRS.find(a => a.id === r.attr).name); if (r.map) o.push('🗺️ ' + COURSES.find(c => c.id === r.map).name); if (r.shot) o.push('🎯 ' + SHOTS.find(x => x.id === r.shot).n + ' shot'); return o; };
  let h = `<div class="phead"><div><h2>🎖 Fairway Pass${b.plus ? ' <em class="plusb">PLUS</em>' : ''}</h2><span>Play rounds to earn XP. Every level unlocks a reward${b.plus ? ', and your Plus track pays out too (+25% XP).' : '.'}</span></div><div class="plv">Level <b>${b.lv}</b>/${BP_MAX}</div></div><div class="pbar"><i style="width:${pct}%"></i><span>${b.lv >= BP_MAX ? 'MAX LEVEL' : `${b.xp} / ${need} XP`}</span></div>`;
  if (!b.plus) h += `<div class="plusad"><div><b>👑 Fairway Pass Plus</b><span>A second reward on every level: ${PLUS_ITEMS.length} extra clubs, ${Object.keys(PLUS_SPEC).length} more stat boosts, the Aurora Fjords course, thousands of bonus tokens and +25% XP. Unlocks everything up to your current level right away.</span></div><button class="bigb" id="pGetPlus">Get Plus · ${PASSPLUS.price}</button></div>`;
  const per = 10, pages = BP_MAX / per; if (ppPage < 0 || ppPage >= pages) ppPage = Math.min(pages - 1, Math.floor(Math.min(b.lv, BP_MAX - 1) / per));
  h += `<div class="pnav"><button class="ib" id="ppPrev" ${ppPage ? '' : 'disabled'}>◀</button><b>Levels ${ppPage * per + 1}–${ppPage * per + per}</b><button class="ib" id="ppNext" ${ppPage < pages - 1 ? '' : 'disabled'}>▶</button><button class="ib" id="ppNow">Go to my level</button><button class="ib" id="ppBig">Next big reward</button></div>`;
  h += '<div class="plegend"><span><i class="f"></i>Free track</span><span><i class="p"></i>Plus track</span></div><div class="pgrid">';
  for (let l = ppPage * per + 1; l <= ppPage * per + per; l++) { const r = BP[l], q = BPP[l], st = l <= b.lv ? 'got' : l === b.lv + 1 ? 'next' : '', pst = b.plus && l <= b.lv ? 'got' : '';
    h += `<div class="pcol"><div class="pcell ${st}${r.items.length || r.map || r.attr ? ' big' : ''}${l === ppFlash ? ' flash' : ''}" data-lv="${l}"><em>${l}</em>${desc(r).map(t => `<span>${t}</span>`).join('')}<u>${l <= b.lv ? '✓' : '🔒'}</u></div><div class="pcell plus ${pst}${b.plus ? '' : ' off'}"><em>👑</em>${desc(q).map(t => `<span>${t}</span>`).join('')}<u>${b.plus && l <= b.lv ? '✓' : '🔒'}</u></div></div>`; }
  $('pBody').innerHTML = h + '</div>'; $('ppPrev').onclick = () => { ppPage--; renderPass(); }; $('ppNext').onclick = () => { ppPage++; renderPass(); }; $('ppNow').onclick = () => { ppPage = -1; ppFlash = Math.min(b.lv + 1, BP_MAX); renderPass(); ppFlash = 0; }; $('ppBig').onclick = () => { let l = b.lv + 1; while (l < BP_MAX && !(BP[l].items.length || BP[l].map)) l++; l = Math.min(l, BP_MAX); ppPage = Math.floor((l - 1) / per); ppFlash = l; renderPass(); ppFlash = 0; const c = document.querySelector(`#pBody .pcell[data-lv="${l}"]`); if (c) c.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }; const g = $('pGetPlus'); if (g) g.onclick = () => { $('pass').classList.remove('show'); openShop(); shTab = 'store'; renderShop(); };
}
function openPass() { ppPage = -1; $('pass').classList.add('show'); renderPass(); }
$('pClose').onclick = () => $('pass').classList.remove('show');
$('mPass').onclick = () => { ac(); openPass(); }; $('pPass').onclick = () => openPass();
updatePassChip();


