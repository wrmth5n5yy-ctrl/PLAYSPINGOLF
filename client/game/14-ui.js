// ---------------- UI ----------------
const clubsEl = $('clubs');
CLUBS.forEach((c, i) => {
  const b = document.createElement('button'); b.className = 'club'; b.dataset.i = i;
  b.innerHTML = `${c.putter ? 'Putter' : c.name}<small>${c.putter ? 'putt' : c.carry + ' yd'}</small>`;
  b.onclick = () => { if (S.state === 'aim') setClub(i); };
  clubsEl.appendChild(b);
});
function updateClubButtons() {
  CLUBS.forEach((c, i) => { const b = clubsEl.children[i]; b.innerHTML = `${c.putter ? 'Putter' : c.name}<small>${c.putter ? 'putt' : c.carry + ' yd'}</small>`; b.classList.toggle('up', !!c.item && c.item.kind !== 'std'); });
  [...clubsEl.children].forEach((b, k) => b.classList.toggle('sel', k === S.club));
}
updateClubButtons();
S.shot = 'std';
const shotUnlocked = s => s.lv === 0 || SAVE.bp.lv >= s.lv || HK.unlocked;
function applyShot() { const s = SHOTS.find(x => x.id === S.shot); PH.shot = (s && s.id !== 'std' && shotUnlocked(s) && shotOk(s, curClub())) ? s : null; S.cKey = ''; }
function renderShots() {
  const c = curClub(), box = $('shots'); if (!box) return; if (S.shot !== 'std' && !shotOk(SHOTS.find(x => x.id === S.shot), c)) S.shot = 'std';
  const all = SHOTS.filter(s => shotOk(s, c)), open_ = all.filter(shotUnlocked), lock = all.filter(s => !shotUnlocked(s)).sort((a, b) => a.lv - b.lv), shown = open_.concat(lock.slice(0, 1));
  box.innerHTML = shown.map(s => { const ok = shotUnlocked(s); return `<button class="shotb${S.shot === s.id ? ' sel' : ''}${ok ? '' : ' lock'}" data-s="${s.id}" title="${s.d}">${ok ? s.ic : '🔒'} ${s.n}${ok ? '' : `<small>Pass Lv ${s.lv}</small>`}</button>`; }).join('') + (lock.length > 1 ? `<button class="shotb lock" data-s="more" title="Keep leveling the Fairway Pass">🔒 +${lock.length - 1} more</button>` : '');
  const cur = SHOTS.find(x => x.id === S.shot); $('shotInfo').textContent = cur && cur.id !== 'std' ? '· ' + cur.d : '';
  applyShot();
}
setTimeout(renderShots, 50);
$('shots').onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.s === 'more') { toast('🔒 More shots unlock as you level up the Fairway Pass.', 2400); return; } const s = SHOTS.find(x => x.id === b.dataset.s); if (!shotUnlocked(s)) { toast(`🔒 ${s.n} unlocks at Fairway Pass level ${s.lv}`, 2200); return; } S.shot = s.id; sfx.tick(); renderShots(); };
function setClub(i) {
  S.club = (i + CLUBS.length) % CLUBS.length; S.cKey = ''; setTimeout(renderShots, 0);
  [...clubsEl.children].forEach((b, k) => b.classList.toggle('sel', k === S.club));
  $('panel').classList.toggle('putt', !!curClub().putter); sfx.tick();
}
const sBack = $('sBack'), sSide = $('sSide');
sBack.oninput = () => { S.back = sBack.value / 100; };
sSide.oninput = () => { S.side = sSide.value / 100; };
function setSpin(b, s) { S.back = clamp(b, -1, 1); S.side = clamp(s, -1, 1); sBack.value = Math.round(S.back * 100); sSide.value = Math.round(S.side * 100); }
function spinLabels() {
  const c = curClub(), base = c.putter ? 0 : c.spin, bs = S.back >= 0 ? base * (1 + .7 * S.back) : base * (1 + .85 * S.back);
  $('vBack').textContent = c.putter ? '—' : (S.back < -0.04 ? 'Top ' : S.back > 0.04 ? 'Back ' : 'Normal ') + Math.round(Math.abs(bs) / 100) * 100;
  const sn = sSide.previousElementSibling; if (sn) { const t = S.lefty ? 'Fade' : 'Draw'; if (sn.textContent !== t) sn.textContent = t; } // a left-hander's fade curves left
  $('vSide').textContent = Math.abs(S.side) < .04 ? 'Straight' : (S.side * handed() < 0 ? 'Draw ' : 'Fade ') + (S.side < 0 ? '◂ ' : '▸ ') + (Math.abs(S.side) * 6).toFixed(1) + '°';
}
$('resetSpin').onclick = () => setSpin(0, 0);
const ASSIST = ['Rookie', 'Pro', 'Tour'];
$('btnAssist').onclick = () => { S.assist = (S.assist + 1) % 3; saveSet(); syncSegs(); };
$('btnView').onclick = () => { S.view = S.view === '3d' ? 'map' : '3d'; $('btnView').classList.toggle('on', S.view === 'map'); snapCam = true; };
$('btnSound').onclick = () => { S.sound = !S.sound; saveSet(); syncSegs(); };
$('btnCaddie').onclick = () => { if (S.state === 'aim') caddieAim(); };
$('cTake').onclick = () => takeAdvice();
$('cToggle').onclick = () => { S.cOpen = !S.cOpen; $('caddie').classList.toggle('min', !S.cOpen); $('cToggle').textContent = S.cOpen ? '–' : '+'; };
S.cOpen = true;
if (window.innerWidth < 700 && S.cOpen) $('cToggle').click();
$('swing').onclick = () => { if (S.state === 'aim') S.swingMode = 'tap'; advance(); };
$('btnPause').onclick = () => openPause();

let toastT = 0;
function toast(m, ms = 3800) { const t = $('toast'); t.innerHTML = m; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), ms); }
function big(txt, color = '#fff') { const b = $('big'); b.textContent = txt; b.style.color = color; b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); }
let sdT = 0;
// launch-monitor numbers from the impact model; shape names are the golfer's own: a left-hander's slice curves left
function shotShape(im) {
  const st = im.start, t = im.tilt, a = Math.abs(t);
  if (a < 2.5) return Math.abs(st) < 1.5 ? 'Straight' : st > 0 ? 'Push' : 'Pull';
  const curve = t > 0 ? (a > 14 ? 'Slice' : 'Fade') : (a > 14 ? 'Hook' : 'Draw');
  if (st > 2 && t > 0) return 'Push ' + curve.toLowerCase(); if (st < -2 && t < 0) return 'Pull ' + curve.toLowerCase();
  return curve;
}
function impRows(b) {
  const im = b.imp; if (!im) return [];
  const deg = (v, p, n) => Math.abs(v) < .05 ? '0.0°' : Math.abs(v).toFixed(1) + '° ' + (v > 0 ? p : n);
  if (im.putt) return [['Face', deg(im.face, 'open', 'closed')], ...(im.loss > .005 ? [['Off centre', '−' + Math.round(im.loss * 100) + '% speed']] : [])];
  return [['Shape', shotShape(im)], ['Club speed', Math.round(im.cs * 2.045) + ' mph'], ['Smash', im.smash.toFixed(2)], ['Face', deg(im.face, 'open', 'closed')], ['Path', deg(im.path, 'in-out', 'out-in')], ['Face to path', deg(im.ftp, 'open', 'closed')], ['Attack', deg(im.aoa, 'up', 'down')], ['Dynamic loft', im.dl.toFixed(1) + '°'], ['Spin axis', deg(im.tilt * im.hand, 'R', 'L')], ...(im.slope && (Math.abs(im.slope.along) >= 1.5 || Math.abs(im.slope.tilt) >= 1.5) ? [['Lie', (Math.abs(im.slope.along) >= 1.5 ? (im.slope.along > 0 ? 'Up ' : 'Down ') + Math.abs(im.slope.along).toFixed(0) + '° ' : '') + (Math.abs(im.slope.tilt) >= 1.5 ? (im.slope.tilt > 0 ? 'above' : 'below') + ' feet' : '')], ['Lie aims face', deg(im.slopeFace * im.hand, 'R', 'L')]] : [])];
}
function showShotData(b, total) {
  const ax = Math.sin(S.aim * RAD), ay = Math.cos(S.aim * RAD), dx = b.x - b.start.x, dy = b.y - b.start.y, off = dx * ay - dy * ax;
  const rows = [['Ball speed', Math.round(b.v0 * 2.045) + ' mph'], ['Launch', b.launch.toFixed(1) + '°'], ['Spin', Math.round(b.spin0 / 10) * 10 + ' rpm'], ['Apex', Math.round(b.apex * 3) + ' ft'], ...(b.landAng ? [['Landing angle', b.landAng.toFixed(0) + '°'], ['Hang time', b.hang.toFixed(1) + ' s']] : []), ['Carry', Math.round(b.carry || 0) + ' yd'], ['Total', Math.round(total) + ' yd'], ['Offline', Math.abs(off) < 1 ? '0 yd' : Math.round(Math.abs(off)) + ' yd ' + (off > 0 ? 'R' : 'L')], ...(b.sw ? [['Tempo', `${b.sw.ratio.toFixed(1)} : 1 · ${b.sw.tempo}`], ['Swing score', b.sw.score]] : b.tempo ? [['Tempo', b.tempo]] : []), ...(b.sw && swingSpread(S.swings) !== null ? [['Consistency', swingSpread(S.swings) + '%']] : []), ...(Math.abs(b.timingFaceDeg || 0) >= .1 ? [['Timing face', `${Math.abs(b.timingFaceDeg).toFixed(1)}° ${b.timingFaceDeg < 0 ? 'closed' : 'open'}`]] : []), ['Strike', b.strike + (b.where ? ' · ' + b.where : '')], ...impRows(b)];
  $('shotdata').innerHTML = `<div class="sdh">${b.club.name} · ${LIES[b.lk].name}</div>` + rows.map(r => `<div><span>${r[0]}</span><b>${r[1]}</b></div>`).join('');
  $('shotdata').classList.add('show'); clearTimeout(sdT); sdT = setTimeout(() => $('shotdata').classList.remove('show'), 9000);
}

// segmented controls (menu + pause share them)
// Graphics: button order -> saved value. Saved values 0 Auto, 1 Ultra, 2 Classic predate the presets and keep their meaning.
const GFX_OPTS = [0, 3, 4, 5, 1, 2];
function gfxOpts() { if (window.G3D && G3D.setOptions) G3D.setOptions({ grass: S.grassMul, res: S.resMul }); }
function gfxLabel() { // "Auto · Medium" shows what Auto picked for this device right now
  const t = window.G3D && G3D.tier && G3D.tier(); if (!t) return;
  for (const el of document.querySelectorAll('.seg-gfx')) { const b = el.children[0]; if (b) b.textContent = 'Auto · ' + (S.quality === 0 ? t.active : t.name); }
}
const SEGS = [
  { cls: 'seg-assist', opts: ASSIST, get: () => S.assist, set: v => { S.assist = v; } },
  { cls: 'seg-gfx', opts: ['Auto', 'Low', 'Medium', 'High', 'Ultra', 'Classic'], get: () => GFX_OPTS.indexOf(S.quality), set: v => { S.quality = GFX_OPTS[v]; gsAuto = 1.5; resize(); gfxLabel(); } },
  { cls: 'seg-vol', opts: ['25%', '50%', '75%', '100%'], get: () => [.25, .5, .75, 1].indexOf(S.vol), set: v => { S.vol = [.25, .5, .75, 1][v]; out(); } },
  { cls: 'seg-sens', opts: ['Low', 'Normal', 'High'], get: () => [.6, 1, 1.6].indexOf(S.sens), set: v => { S.sens = [.6, 1, 1.6][v]; } },
  { cls: 'seg-grass', opts: ['Off', 'Less', 'Normal', 'More'], get: () => [0, .5, 1, 1.4].indexOf(S.grassMul), set: v => { S.grassMul = [0, .5, 1, 1.4][v]; gfxOpts(); } },
  { cls: 'seg-res', opts: ['Sharp', 'Balanced', 'Fast'], get: () => [1, .85, .7].indexOf(S.resMul), set: v => { S.resMul = [1, .85, .7][v]; gfxOpts(); } },
  { cls: 'seg-fly', opts: ['On', 'Off'], get: () => S.flyOn === false ? 1 : 0, set: v => { S.flyOn = v === 0; } },
  { cls: 'seg-golfer', opts: ['Show', 'Hide'], get: () => S.golferOn === false ? 1 : 0, set: v => { S.golferOn = v === 0; } },
  { cls: 'seg-hand', opts: ['Right', 'Left'], get: () => S.lefty ? 1 : 0, set: v => { S.lefty = v === 1; S.lastImp = null; S.impHist = []; S.cKey = ''; S.pvKey = ''; renderShots(); } },
  { cls: 'seg-pace', opts: ['Faster', 'Real time'], get: () => S.realTime ? 1 : 0, set: v => { S.realTime = v === 1; } },
  { cls: 'seg-sound', opts: ['On', 'Off'], get: () => S.sound ? 0 : 1, set: v => { S.sound = v === 0; } },
  { cls: 'seg-holes', opts: ['3', '6', '9', '18'], get: () => [3, 6, 9, 18].indexOf(S.nHoles), set: v => { S.nHoles = [3, 6, 9, 18][v]; } },
  { cls: 'seg-cpu', opts: ['Easy', 'Medium', 'Hard'], get: () => S.cpu, set: v => { S.cpu = v; } },
  { cls: 'seg-wx', opts: ['Auto', ...WX_IDS.map(i => WX[i].ic + ' ' + WX[i].n)], get: () => S.wxSel, set: v => { S.wxSel = v; menuLook(); } },
  { cls: 'seg-tm', opts: ['Auto', ...TM_IDS.map(i => TIMES[i].ic + ' ' + TIMES[i].n)], get: () => S.tmSel, set: v => { S.tmSel = v; menuLook(); } },
];
function buildSegs() {
  for (const sg of SEGS) for (const el of document.querySelectorAll('.' + sg.cls)) {
    el.innerHTML = ''; sg.opts.forEach((o, i) => { const b = document.createElement('button'); b.textContent = o; b.onclick = () => { sg.set(i); saveSet(); syncSegs(); sfx.tick(); updateMenuInfo(); }; el.appendChild(b); });
  }
}
function syncSegs() {
  for (const sg of SEGS) for (const el of document.querySelectorAll('.' + sg.cls)) [...el.children].forEach((b, i) => b.classList.toggle('on', i === sg.get()));
  $('btnAssist').textContent = 'Assist: ' + ASSIST[S.assist]; $('btnSound').textContent = S.sound ? '🔊' : '🔇';
}


// ---------------- tournament field ----------------
const FIELD_NAMES = ['R. Mercer', 'K. Tanaka', 'L. Ortega', 'J. Whitfield', 'S. Okafor', 'M. Lindqvist', 'D. Navarro', 'A. Brennan', 'T. Kowalski', 'P. Delacroix', 'H. Sato', 'C. Abernathy', 'B. Vance', 'E. Moreau', 'N. Haldane', 'G. Ruiz'];
function proMean(r) { return .16 - (r - 55) * .0072; }
function makeField(holes) {
  if (S.rtg && SAVE.rtg) return rtgMakeField(holes);
  const shift = (S.rtg && SAVE.rtg ? rtgShift() : S.career && SAVE.car ? carShift() : [.12, .0, -.1][S.cpu]) + (DIFF.prec - 1) * .04; let pool;
  if (S.career && SAVE.car) pool = carPool(SAVE.car.tour);
  else { const target = [74, 84, 92][S.cpu]; pool = PROS.map(p => [p, Math.abs(p.r - target) + Math.random() * 7]).sort((x, y) => x[1] - y[1]).slice(0, 16).map(x => x[0]); }
  return pool.map(p => ({ n: p.n, c: p.c, id: p.id, sc: proRounds(p, holes, shift) }));
}
function tourBoard(upto) {
  const hs = S.round.holes, n = upto === undefined ? S.scores.filter(v => v !== undefined).length : upto, rel = a => a.slice(0, n).reduce((t, v, i) => t + v - hs[i].par, 0);
  const rows = S.field.map(f => ({ n: f.n, c: f.c, id: f.id, s: f.s, r: rel(f.sc) })); rows.push(S.rtg && SAVE.rtg ? { n: SAVE.rtg.name, c: rtgSch(rtgMine(SAVE.rtg)).code, s: rtgMine(SAVE.rtg), r: rel(S.scores), you: 1 } : { n: S.career && SAVE.car ? SAVE.car.name : 'YOU', c: S.career && SAVE.car ? SAVE.car.nat : '', r: rel(S.scores), you: 1 });
  rows.sort((a, b) => a.r - b.r || (a.you ? -1 : b.you ? 1 : 0)); rows.forEach((r, i) => { r.pos = rows.findIndex(q => q.r === r.r) + 1; r.tie = rows.filter(q => q.r === r.r).length > 1; }); return rows;
}
function tourPos(upto) { if (!S.field) return ''; const y = tourBoard(upto).find(r => r.you); return (y.tie ? 'T' : '') + y.pos; }
const relTxt = r => r > 0 ? '+' + r : r === 0 ? 'E' : '' + r;
function boardHTML() {
  const b = tourBoard(S.scores.length), top = b.slice(0, 8), you = b.find(r => r.you); if (!top.includes(you)) top.push(you);
  return `<table class="lb"><tr><th>Pos</th><th>Player</th><th>Score</th></tr>${top.map(r => `<tr class="${r.you ? 'you' : ''}"><td>${r.tie ? 'T' : ''}${r.pos}</td><td>${r.c || ''} ${r.n}</td><td>${relTxt(r.r)}</td></tr>`).join('')}</table>`;
}
// ---------------- difficulty UI ----------------
function buildDiff() {
  for (const el of document.querySelectorAll('.diffbox')) {
    el.innerHTML = `<div class="dpre">${DIFF_PRE.map((p, i) => `<button data-p="${i}">${p.n}</button>`).join('')}</div>` + DIFF_DEF.map(d => `<div class="drow"><label title="${d.tip}">${d.ic} ${d.n}</label><input type="range" data-k="${d.k}" min="${d.min * 100}" max="${d.max * 100}" step="5"><b data-v="${d.k}"></b></div>`).join('');
    el.oninput = e => { const k = e.target.dataset.k; if (!k) return; DIFF[k] = e.target.value / 100; diffChanged(); };
    el.onclick = e => { const p = e.target.dataset.p; if (p === undefined) return; Object.assign(DIFF, DIFF_PRE[p].v); diffChanged(); sfx.tick(); };
  }
  syncDiff();
}
function dTxt(v) { return v < .45 ? 'Minimal' : v < .8 ? 'Easy' : v < 1.15 ? 'Normal' : v < 1.5 ? 'Hard' : v < 1.8 ? 'Very hard' : 'Brutal'; }
function syncDiff() {
  for (const el of document.querySelectorAll('.diffbox')) {
    el.querySelectorAll('input').forEach(i => { i.value = Math.round(DIFF[i.dataset.k] * 100); const t = (i.value - i.min) / (i.max - i.min) * 100; i.style.setProperty('--p', t + '%'); });
    el.querySelectorAll('b[data-v]').forEach(b => { b.textContent = dTxt(DIFF[b.dataset.v]); });
    const cur = DIFF_PRE.findIndex(p => DIFF_DEF.every(d => Math.abs(p.v[d.k] - DIFF[d.k]) < .001));
    el.querySelectorAll('.dpre button').forEach((b, i) => b.classList.toggle('on', i === cur));
  }
  const m = document.querySelectorAll('.dmult'); m.forEach(e => { e.textContent = '⛁ ×' + diffMult().toFixed(2) + ' token bonus'; });
}
function diffChanged() { saveSet(); syncDiff(); if (S.menu && $('mSum')) updateMenuInfo(); applyWeatherPhys(); if (S.round && !S.menu) { S.cKey = ''; S.pvKey = ''; } }

