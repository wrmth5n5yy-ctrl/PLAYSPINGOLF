// ---------------- menu ----------------
let menuTimer = 0;
function bestKey() { const m = S.mode, c = COURSES[S.course].id; return m === 'tour' ? `sg2:best:tour:${c}` : m === 'stroke' ? `sg2:best:stroke:${c}:${S.nHoles}` : m === 'match' ? `sg2:best:match:${c}:${S.nHoles}` : `sg2:best:${m}:${c}`; }
function bestText() {
  const b = store.get(bestKey(), null); if (b === null) return 'No record yet';
  return S.mode === 'tour' ? `Best finish: ${b === 1 ? 'Champion' : '#' + b}` : S.mode === 'stroke' ? `Best score: ${b}` : S.mode === 'match' ? `Record: ${b} match wins` : S.mode === 'ctp' ? `Best: ${b} points` : S.mode === 'drive' ? `Longest fairway drive: ${b} yd` : '';
}
function updateMenuInfo() {
  $('mBest').textContent = S.mode === 'range' ? 'Practice makes perfect.' : bestText();
  $('optHoles').style.display = (S.mode === 'stroke' || S.mode === 'match') ? '' : 'none';
  $('optCpu').style.display = S.mode === 'match' ? '' : 'none';
  // the bar next to TEE OFF says what will be played
  const m = MODES.find(x => x.id === S.mode), c = COURSES[S.course], cur = DIFF_PRE.findIndex(p => DIFF_DEF.every(d => Math.abs(p.v[d.k] - DIFF[d.k]) < .001));
  $('mSum').textContent = [m ? m.icon + ' ' + m.name : '', c.name, (S.mode === 'stroke' || S.mode === 'match') ? S.nHoles + ' holes' : '', cur >= 0 ? DIFF_PRE[cur].n : 'Custom difficulty'].filter(Boolean).join(' · ');
  $('mCondSum').textContent = (S.wxSel ? WX[WX_IDS[S.wxSel - 1]].ic + ' ' + WX[WX_IDS[S.wxSel - 1]].n : 'Auto weather') + ' · ' + (S.tmSel ? TIMES[TM_IDS[S.tmSel - 1]].ic + ' ' + TIMES[TM_IDS[S.tmSel - 1]].n : 'auto time');
}
function buildMenu() {
  const mc = $('modeCards'); mc.innerHTML = '';
  MODES.forEach(m => { const d = document.createElement('div'); d.className = 'mcard'; d.dataset.id = m.id; d.innerHTML = `<div class="mi">${m.icon}</div><b>${m.name}</b><span>${m.blurb}</span>`; d.onclick = () => { S.mode = m.id; if (m.id === 'tour' && !COURSES[S.course].tour) { S.course = COURSES.findIndex(c => c.tour); clearTimeout(menuTimer); menuTimer = setTimeout(setMenuHole, 120); } saveSet(); syncCards(); updateMenuInfo(); sfx.tick(); }; mc.appendChild(d); });
  const cc = $('courseCards'); cc.innerHTML = '';
  COURSES.forEach((c, i) => {
    const d = document.createElement('div'); d.dataset.courseId = c.id; d.className = 'ccard' + (c.tour ? ' tour' : '') + (c.xmas ? ' xmas' : '') + (c.pass || c.plus ? ' pass' : '') + (courseLocked(c) ? ' locked' : ''); d.dataset.i = i; const th = c.th;
    d.innerHTML = `<div class="cbanner" style="background:linear-gradient(${th.sky[0]},${th.sky[2]} 55%,${th.hills[1]} 55%,${th.hills[2]} 62%,${th.rough} 62%,${th.fair} 80%,${th.gcol[1]})"></div><b>${c.tour ? '🏆 ' : c.pass ? '🎖 ' : c.plus ? '👑 ' : ''}${c.name}</b>${courseLocked(c) ? `<div class="lockv">${lockTxt(c)}</div>` : ''}<span>${c.blurb}</span><em>${'●'.repeat(Math.min(4, c.diff))}${'○'.repeat(Math.max(0, 3 - c.diff))} difficulty</em>`;
    d.onclick = () => { if(c.unavailable) return toast('Course temporarily unavailable'); if (courseLocked(c)) { toast(c.price ? `🔒 ${c.name} is in the Pro Shop → Courses` : c.plus ? `🔒 ${c.name} is a Pass Plus reward` : `🔒 Reach Fairway Pass level ${c.pass} to unlock ${c.name}`); sfx.tick(); return; } S.course = i; if (S.mode === 'tour' && !c.tour) S.mode = 'stroke'; saveSet(); syncCards(); updateMenuInfo(); sfx.tick(); clearTimeout(menuTimer); menuTimer = setTimeout(setMenuHole, 160); }; cc.appendChild(d);
  });
  buildSegs(); buildDiff(); syncSegs(); syncCards(); updateMenuInfo();
}
function syncCards() {
  document.querySelectorAll('.mcard').forEach(d => d.classList.toggle('sel', d.dataset.id === S.mode));
  document.querySelectorAll('.ccard').forEach(d => d.classList.toggle('sel', +d.dataset.i === S.course));
}
function menuLook() { if (!S.menu) return; const c = COURSES[S.course]; applyLook(c.th, S.wxSel ? WX_IDS[S.wxSel - 1] : 'clear', S.tmSel ? TM_IDS[S.tmSel - 1] : 'day'); }
function setMenuHole() {
  if (!S.menu) return; // a delayed preview rebuild must not pull a round that has started back into the menu
  const c = COURSES[S.course], h = makeHole(c, { seed: c.seed, par: 4 }); buildTexture(h); S.menu = true; menuLook(); S.hole = h; S.ball = { x: 0, y: 0 }; S.flying = null; S.particles = []; S.lastTrail = null;
}
function openMenu() {
  carDiffRestore();
  if (S.career) { S.career = null; refreshBuild(); }
  S.rtg = null; if (S.daily) { const pv = S.daily.prev; S.daily = null; if (pv) { S.mode = pv.mode; S.course = pv.course; S.nHoles = pv.nHoles; } }
  S.menu = true; S.state = 'menu'; S.paused = false; document.body.classList.add('menu'); $('overlay').classList.remove('show'); $('pause').classList.remove('show'); $('menu').classList.add('show');
  $('shotdata').classList.remove('show'); setMenuHole(); snapV = true; syncSegs(); updateMenuInfo();
}
$('startBtn').onclick = () => { ac(); S.rtg = null; S.daily = null; carDiffRestore(); S.career = null; refreshBuild(); startRound(); };
function menuCam() {
  if (typeof feCam === 'function' && feCam()) return;
  const a = S.time * .07, cx = 0, cy = 40, r = 60;
  V.x = cx + Math.sin(a) * r; V.y = cy - Math.cos(a) * r * .9; V.z = 15 + Math.sin(S.time * .2) * 2; V.yaw = Math.atan2(cx - V.x, cy - V.y); V.pitch = .26;
}

// pause
function openPause() { if (S.menu || S.state === 'loading') return; S.paused = true; $('pause').classList.add('show'); syncSegs(); $('pTitle').textContent = `${MODES.find(m => m.id === S.mode).name} · ${COURSES[S.course].name}`; }
function closePause() { S.paused = false; $('pause').classList.remove('show'); last = performance.now(); }
$('pResume').onclick = closePause;
$('pRestart').onclick = () => { closePause(); if (isRnd(S.mode)) { S.strokes = 0; S.ball = { x: 0, y: 0 }; S.last = { x: 0, y: 0 }; newShot(); toast('Hole restarted'); } else startRound(); };
$('pQuit').onclick = () => { closePause(); openMenu(); };

