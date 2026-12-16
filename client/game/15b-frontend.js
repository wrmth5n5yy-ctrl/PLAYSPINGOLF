// ---------------- front end: boot, title screen, main menu hub (Dec 2026) ----------------
// The opening experience sits over the live 3D course that the menu already renders:
//   boot   - studio card, then the logo assembles (swirl draws, ball lands, flag rises, wordmark slides in); skippable
//   title  - letterboxed cinematic camera shots of a course, lower-third caption, ambience, "press any key"
//   hub    - main menu: the ways to play on the left, the clubhouse row below, a live preview card on the right
//   setup  - the existing round setup screen (#menu), opened by PLAY / TOURNAMENTS, with a way back to the hub
// Every hub entry calls the same functions as the rest of the game (no placeholder actions); tests/ui-audit.mjs and
// tests/frontend.mjs click through all of them.
const FE = { screen: 'boot', t: 0, shotT: 0, shot: 0, bgCourse: -1, focus: 0, items: [], amb: false, booted: false };

function feSfx(kind) {
  if (!S.sound) return; ac();
  if (kind === 'hover') tone(1700, .025, 'sine', .025);
  else if (kind === 'go') { tone(660, .09, 'triangle', .06); tone(990, .14, 'sine', .05, null, .06); }
  else if (kind === 'back') tone(520, .08, 'triangle', .05, 380);
  else if (kind === 'title') [392, 523, 659, 784].forEach((f, i) => tone(f, .35, 'sine', .045, null, i * .11));
}

// pick a mode or course the same way a click on its card in the setup screen does
function fePickMode(id) { const c = document.querySelector(`.mcard[data-id="${id}"]`); if (c) c.click(); return !!c; }
function feStart() { $('startBtn').click(); }

const FE_PLAY = [
  { id: 'play', label: 'Play', sub: 'Set up a round', kicker: 'Round setup', title: 'Play a round',
    text: 'Choose the format, course, holes, weather and difficulty, then tee off.', course: true,
    facts: () => [($('mSum') && $('mSum').textContent) || '', ($('mBest') && $('mBest').textContent) || ''], act: () => feShow('setup') },
  { id: 'quick', label: 'Quick Play', sub: 'Straight onto the tee', kicker: 'Instant', title: 'Quick Play',
    text: 'Start right away with your last setup. Change the course here first if you like.', course: true,
    facts: () => [($('mSum') && $('mSum').textContent) || ''], act: () => feStart() },
  { id: 'career', label: 'Career', sub: 'Climb the tours', kicker: 'Season mode', title: 'Career',
    text: 'Sign with sponsors, play the schedule and climb from the mini-tour to the majors.',
    facts: () => [($('mCareerT') && $('mCareerT').textContent.replace(/^\W+/, '')) || ''], act: () => $('mCareer').click() },
  { id: 'tour', label: 'Tournaments', sub: 'Famous venues, live field', kicker: 'Tournament', title: 'Tournaments',
    text: '18 holes on a tour venue against a full field, with a live leaderboard.', course: true,
    facts: () => [COURSES.filter(c => c.tour).map(c => c.name).join(' · ')], act: () => { fePickMode('tour'); feShow('setup'); } },
  { id: 'chal', label: 'Challenges', sub: 'Daily, closest to pin, long drive', kicker: 'Skill tests', title: 'Challenges',
    text: 'The Daily Challenge with its leaderboard, plus Closest to the Pin and Long Drive.',
    facts: () => [($('mDailyT') && $('mDailyT').textContent.replace(/^\W+/, '')) || ''], act: () => feModal('feChal') },
  { id: 'practice', label: 'Practice', sub: 'Driving range', kicker: 'Range', title: 'Practice',
    text: 'Hit every club on the range with the launch monitor. No score is kept.',
    facts: () => ['Every club in your bag', 'Carry, total, spin and launch on every shot'], act: () => { fePickMode('range'); feStart(); } },
  { id: 'rtg', label: 'Road to Glory', sub: 'High school to the NCAA title', kicker: 'Story mode', title: 'Road to Glory',
    text: 'Start in high school, earn offers, transfer, and chase the national title.',
    facts: () => [($('mRtgT') && $('mRtgT').textContent.replace(/^\W+/, '')) || ''], act: () => $('mRtg').click() },
  { id: 'multi', label: 'Multiplayer', sub: 'Play live with friends', kicker: 'Online', title: 'Play with friends',
    text: 'Create a room, share the code, and play the same holes live with a shared leaderboard.',
    facts: () => ['Room codes · live scores · team best ball'], act: () => $('mCoop').click() },
];
const FE_CLUB = [
  { id: 'prof', label: 'Profile & stats', kicker: 'Clubhouse', title: 'Profile & stats', text: 'Your scoring, records, streaks and round history.', act: () => $('mProf').click() },
  { id: 'shop', label: 'Pro shop', kicker: 'Clubhouse', title: 'Pro shop', text: 'Spend tokens on clubs, training, apparel and new courses.',
    facts: () => [`${(SAVE.tokens | 0).toLocaleString()} tokens`], act: () => $('mShop').click() },
  { id: 'pass', label: 'Fairway Pass', kicker: 'Clubhouse', title: 'Fairway Pass', text: 'Level up by playing and unlock rewards.',
    facts: () => [($('mPass') && $('mPass').textContent.trim()) || ''], act: () => $('mPass').click() },
  { id: 'set', label: 'Settings', kicker: 'Clubhouse', title: 'Settings', text: 'Graphics, resolution, grass, sound, volume and swing feel.', act: () => feModal('feSet') },
  { id: 'title', label: 'Title screen', kicker: 'Clubhouse', title: 'Title screen', text: 'Back to the opening screen.', act: () => feShow('title') },
];

function feBuild() {
  const nav = $('feNav'), club = $('feClub');
  nav.innerHTML = ''; club.innerHTML = ''; FE.items = [];
  FE_PLAY.forEach((it, i) => {
    const b = document.createElement('button'); b.className = 'fe-item'; b.dataset.fe = it.id; b.style.setProperty('--i', i);
    b.innerHTML = `<b>${it.label}</b><span>${it.sub}</span>`;
    nav.appendChild(b); FE.items.push({ el: b, it });
  });
  FE_CLUB.forEach(it => {
    const b = document.createElement('button'); b.className = 'fe-club'; b.dataset.fe = it.id; b.textContent = it.label;
    club.appendChild(b); FE.items.push({ el: b, it });
  });
  FE.items.forEach(({ el, it }, i) => {
    el.addEventListener('mouseenter', () => { if (FE.focus !== i) feSfx('hover'); feFocus(i); });
    el.addEventListener('focus', () => feFocus(i));
    el.addEventListener('click', () => { ac(); feSfx('go'); feFocus(i); it.act(); });
  });
  $('fePress').onclick = () => feEnterHub();
  $('mBack').onclick = () => { feSfx('back'); feShow('hub'); };
  document.querySelectorAll('#fe .fe-modal').forEach(m => {
    m.addEventListener('click', e => { if (e.target === m || e.target.closest('[data-close]')) { feSfx('back'); m.classList.remove('show'); } });
  });
  document.querySelectorAll('#feChal [data-ch]').forEach(b => b.onclick = () => {
    $('feChal').classList.remove('show'); feSfx('go');
    if (b.dataset.ch === 'cup') $('pinOpen').click(); else if (b.dataset.ch === 'daily') $('mDaily').click(); else { fePickMode(b.dataset.ch); feStart(); }
  });
  const step = d => { const n = COURSES.length; let c = S.course; for (let k = 0; k < n; k++) { c = (c + d + n) % n; if (!COURSES[c].unavailable && !courseLocked(COURSES[c]) && (FE.items[FE.focus].it.id !== 'tour' || COURSES[c].tour)) break; }
    const card = document.querySelector(`.ccard[data-i="${c}"]`); if (card) card.click(); feSfx('hover'); feBg(c); feFocus(FE.focus); };
  document.querySelector('#feCourse .fe-cprev').onclick = () => step(-1);
  document.querySelector('#feCourse .fe-cnext').onclick = () => step(1);
}

function feFocus(i) {
  FE.focus = i; const { it } = FE.items[i] || {}; if (!it) return;
  FE.items.forEach((x, k) => x.el.classList.toggle('on', k === i));
  const p = $('fePrev');
  p.querySelector('.fe-pk').textContent = it.kicker || '';
  p.querySelector('h2').textContent = it.title || it.label;
  p.querySelector('p').textContent = it.text || '';
  const facts = (it.facts ? it.facts() : []).filter(Boolean);
  p.querySelector('ul').innerHTML = facts.map(f => `<li>${f.replace(/</g, '&lt;')}</li>`).join('');
  const cs = $('feCourse'); cs.style.display = it.course ? '' : 'none';
  if (it.course) { const c = COURSES[S.course]; cs.querySelector('b').textContent = c.name; cs.querySelector('span').textContent = c.blurb; }
  p.classList.remove('swap'); void p.offsetWidth; p.classList.add('swap');
}

function feChip() {
  const lv = SAVE.bp ? SAVE.bp.lv | 0 : 0;
  $('feChip').innerHTML = `<b>${(SAVE.tokens | 0).toLocaleString()}</b> tokens<i></i>Pass level <b>${lv}</b>` +
    ($('mGift') && $('mGift').style.display !== 'none' ? `<i></i><button id="feGift">Open today's present</button>` : '');
  const g = $('feGift'); if (g) g.onclick = () => { $('mGift').click(); feChip(); };
}

function feModal(id) { $(id).classList.add('show'); syncSegs(); const b = $(id).querySelector('button'); if (b) b.focus({ preventScroll: true }); }

// background course for the cinematic shots (the player's own course choice is not touched)
function feBg(i) {
  if (!S.menu) return;
  const keep = S.course; S.course = i; setMenuHole(); S.course = keep; FE.bgCourse = i;
  const c = COURSES[i], cap = $('feCap'); cap.querySelector('b').textContent = c.name; cap.querySelector('span').textContent = c.blurb;
}

function feShow(name) {
  FE.screen = name; FE.t = 0;
  const b = document.body;
  ['fe-boot', 'fe-title', 'fe-hub', 'fe-setup'].forEach(c => b.classList.remove(c));
  b.classList.toggle('fe-on', name !== 'setup' && name !== 'off');
  if (name !== 'off') b.classList.add('fe-' + name);
  FE.amb = name === 'title' || name === 'hub';
  if (name === 'hub') { feChip(); feFocus(Math.min(FE.focus, FE.items.length - 1)); setTimeout(() => FE.items[FE.focus] && FE.items[FE.focus].el.focus({ preventScroll: true }), 30); }
  if (name === 'setup') { $('menu').scrollTop = 0; syncSegs(); updateMenuInfo(); }
  if (name === 'title' && FE.bgCourse < 0) feBg(S.course);
}

function feEnterHub() { ac(); feSfx('title'); feShow('hub'); }

function feBootDone() { if (FE.screen !== 'boot') return; try { localStorage.setItem('sg2:fe:seen', '1'); } catch (e) { } feShow('title'); }

// cinematic camera for the title and hub (called from menuCam); returns true when it placed the camera
function feCam() {
  const dt = FE.camT === undefined ? 0 : Math.min(.1, Math.max(0, S.time - FE.camT)); FE.camT = S.time;
  if (!S.hole || FE.screen === 'setup' || FE.screen === 'off') return false;
  const h = S.hole, gx = h.gx, gy = h.gy, len = Math.hypot(gx, gy) || 1, ux = gx / len, uy = gy / len, px = -uy, py = ux;
  const SHOT = 11;
  FE.shotT += dt;
  if (FE.shotT > SHOT) { FE.shotT = 0; FE.shot = (FE.shot + 1) % 4; if (FE.shot === 0 && FE.screen === 'title') feBg((FE.bgCourse + 1) % COURSES.length); }
  const u = FE.shotT / SHOT, z0 = (x, y) => hfAt(h, x, y);
  let x, y, z, tx, ty, tz;
  if (FE.shot === 0) {          // low tracking shot down the fairway
    const d = len * (.12 + .45 * u); x = ux * d + px * 22; y = uy * d + py * 22; z = z0(x, y) + 2.2; tx = gx; ty = gy; tz = z0(gx, gy) + 2;
  } else if (FE.shot === 1) {   // slow orbit of the green
    const a = -.9 + u * 1.3, r = 34; x = gx - ux * r * Math.cos(a) + px * r * Math.sin(a); y = gy - uy * r * Math.cos(a) + py * r * Math.sin(a);
    z = z0(x, y) + 5.5; tx = gx; ty = gy; tz = z0(gx, gy) + .5;
  } else if (FE.shot === 2) {   // crane over the trees looking back up the hole
    x = gx + ux * 40 + px * (30 - 40 * u); y = gy + uy * 40 + py * (30 - 40 * u); z = z0(x, y) + 30 - 12 * u; tx = gx * .4; ty = gy * .4; tz = 0;
  } else {                      // behind the tee, slow push in
    const d = -26 + 14 * u; x = ux * d - px * 6; y = uy * d - py * 6; z = z0(x, y) + 3.2; tx = ux * 120; ty = uy * 120; tz = z0(0, 0) + 4;
  }
  V.x = x; V.y = y; V.z = z; V.yaw = Math.atan2(tx - x, ty - y); V.pitch = Math.atan2(z - tz, Math.hypot(tx - x, ty - y)); snapV = true;
  const f = Math.max(0, 1 - FE.shotT / .7, (FE.shotT - (SHOT - .7)) / .7);
  $('feFade').style.opacity = FE.screen === 'boot' ? 1 : (f * .95).toFixed(3);
  return true;
}

// keyboard: any key on the title, arrows + Enter in the hub, Esc backs out of modals and screens
function feKey(e) {
  if ($('pinCup')?.open) return false;
  const k = e.key;
  if (FE.screen === 'boot') { feBootDone(); e.preventDefault(); return true; }
  const modal = document.querySelector('#fe .fe-modal.show');
  if (modal) { if (k === 'Escape') { modal.classList.remove('show'); feSfx('back'); e.preventDefault(); } return k === 'Escape'; }
  if ((typeof shopOpen !== 'undefined' && shopOpen) || [...document.querySelectorAll('#career,#prof,#daily,#rtg,#pass,#shop,#lobby,#modp,#dev')].some(x => x.classList.contains('show'))) return false;
  if (FE.screen === 'title') { if (k !== 'Tab') { feEnterHub(); e.preventDefault(); return true; } return false; }
  if (FE.screen === 'hub') {
    const n = FE.items.length;
    if (k === 'ArrowDown' || k === 'ArrowRight') { feFocus((FE.focus + 1) % n); FE.items[FE.focus].el.focus({ preventScroll: true }); feSfx('hover'); e.preventDefault(); return true; }
    if (k === 'ArrowUp' || k === 'ArrowLeft') { feFocus((FE.focus - 1 + n) % n); FE.items[FE.focus].el.focus({ preventScroll: true }); feSfx('hover'); e.preventDefault(); return true; }
    if (k === 'Escape') { feSfx('back'); feShow('title'); e.preventDefault(); return true; }
    return false;   // Enter / Space reach the focused button natively
  }
  if (FE.screen === 'setup' && k === 'Escape') { feSfx('back'); feShow('hub'); e.preventDefault(); return true; }
  return false;
}

// follow the game: leaving the menu hides the front end; coming back to the menu shows the hub
function feTick(dt) {
  FE.t += dt;
  if (!S.menu && FE.screen !== 'off' && FE.screen !== 'boot') feShow('off');
  else if (S.menu && FE.screen === 'off') feShow('hub');
  if (FE.screen === 'boot' && FE.t > (FE.short ? 2.6 : 5.2)) feBootDone();
}

(function feInit() {
  feBuild();
  let seen = false; try { seen = !!localStorage.getItem('sg2:fe:seen'); } catch (e) { }
  FE.short = seen; document.body.classList.toggle('fe-short', seen);
  feShow('boot');
  $('feBoot').addEventListener('click', feBootDone);
  $('feTitle').addEventListener('click', e => { if (!e.target.closest('#fePress')) feEnterHub(); });
  window.addEventListener('keydown', e => { if (S.menu || FE.screen === 'boot') { if (feKey(e)) e.stopImmediatePropagation(); } }, true);
  let last = performance.now();
  (function loop(now) { const dt = Math.min(.1, (now - last) / 1000); last = now; feTick(dt); requestAnimationFrame(loop); })(last);
})();
