// ---------------- rounds & flow ----------------
const MNAME = id => MODES.find(m => m.id === id).name;
function planWeather(n) {
  const cid = COURSES[S.course].id, out = []; let w = S.wxSel ? WX_IDS[S.wxSel - 1] : pickWx(cid, Math.random); const late = Math.random() < .35;
  for (let i = 0; i < n; i++) {
    if (!S.wxSel && i > 0 && Math.random() < .3) w = pickWx(cid, Math.random);
    let tm; if (S.tmSel) tm = TM_IDS[S.tmSel - 1]; else { const p = n > 1 ? i / (n - 1) : 0, q = late ? .45 + p * .55 : p; tm = q < .1 ? 'sunrise' : q < .5 ? 'day' : q < .85 ? 'sunset' : 'dusk'; }
    out.push({ wx: w, tm });
  }
  return out;
}
function startRound() {
  if (COURSES[S.course]?.unavailable) {
    const next=COURSES.findIndex(c=>!c.unavailable&&!courseLocked(c));
    if (next<0||S.coop||S.daily||S.career||S.rtg) { toast('Course temporarily unavailable'); return; }
    S.course=next; toast('Course closed · switched to '+COURSES[next].name);
  }
  if (!S.career && !S.rtg && !S.daily && courseLocked(COURSES[S.course])) S.course = 0;
  const c = COURSES[S.course], seed = c.seed + Math.floor(Math.random() * 9000); let holes;
  if (isRnd(S.mode)) holes = courseHoles(c, S.mode === 'tour' ? (S.rtg ? S.rtg.len : S.career && SAVE.car ? SAVE.car.len : 18) : S.nHoles);
  else if (S.mode === 'ctp') holes = [70, 100, 130, 160, 190].map((l, i) => makeHole(c, { seed: seed + i * 37, par: 3, len: l, dog: (Math.random() - .5) * 14 }));
  else if (S.mode === 'drive') holes = [0, 1, 2, 3, 4].map(i => makeHole(c, { seed: seed + i, par: 4, len: 430, fw: 44, straight: true, dog: (Math.random() - .5) * 30, noHaz: true }));
  else holes = [makeHole(c, { seed: c.seed + 5, par: 4, len: 330, fw: 110, straight: true, dog: 0, noHaz: true, noTrees: true, range: true, targets: [[50, -26], [100, 22], [150, -20], [200, 24], [250, 0]].map(([d, x]) => ({ x, y: d, d })) })];
  const pw = S.coop && CO.plan && isRnd(S.mode) ? CO.plan : planWeather(holes.length); holes.forEach((h, i) => { h.wx = pw[i].wx; h.tm = pw[i].tm; });
  S.careerDone = 0; S.earn = { total: 0, items: [], xp: 0 }; S.rangeAw = 0; S.field = S.mode === 'tour' ? makeField(holes) : null;
  S.round = { holes }; S.scores = []; S.points = []; S.stats = { fw: 0, fwN: 0, gir: 0, putts: 0, drive: 0 }; S.match = { up: 0, cpu: [] }; S.shots = 0;
  S.menu = false; document.body.classList.remove('menu'); $('menu').classList.remove('show'); S.view = '3d'; $('btnView').classList.remove('on');
  statStart(S.mode);
  startHole(0);
}
function startHole(i) { S.lastImp = null;
  const h = S.round.holes[i]; h.num = i + 1; S.state = 'loading';
  const go = () => {
    applyLook(h.th, h.wx || 'clear', h.tm || 'day'); S.hi = i; applyWeatherPhys(); S.hole = h; S.strokes = 0; S.ball = { x: 0, y: 0 }; S.last = { x: 0, y: 0 }; S.particles = []; S.flying = null; S.lastTrail = null; S.girDone = false;
    const old = S.round.holes[i - 2]; if (old) old.tex = null;
    newWind(true); newShot(); if (S.coop) teamHoleStart(i); snapV = true; snapCam = true; resize(); camEnd(); if (S.view === '3d') camFlyStart(h);
    const wxn = WX[S.wx], tmn = TIMES[S.tm], m = S.mode; if (wxn.id !== 'clear' || tmn.id !== 'day') setTimeout(() => $('wxTxt').classList.add('flash'), 50);
    toast(m === 'range' ? '<b>Driving Range</b> · pick a club and hit' : m === 'ctp' ? `<b>Shot ${i + 1}/5</b> · ${Math.round(h.len)} yd to the pin` : m === 'drive' ? `<b>Drive ${i + 1}/5</b> · stay on the fairway` : `<b>Hole ${i + 1}</b> · Par ${h.par} · ${Math.round(h.len)} yd`, 3200);
    if (wxn.id !== 'clear' || tmn.id !== 'day') setTimeout(() => S.hole === h && toast(`${wxn.ic} <b>${wxn.n}</b> · ${tmn.ic} ${tmn.n}${wxn.bonus > 1 ? ' · <b>+' + Math.round((wxn.bonus - 1) * 100) + '% tokens</b>' : ''}`, 3000), 3300);
    $('loading').classList.remove('show');
  };
  if (h.tex) go(); else { $('loading').classList.add('show'); requestAnimationFrame(() => setTimeout(() => { buildTexture(h); go(); }, 30)); }
}
function newWind(first) {
  const wm = COURSES[S.course].gen.wind * (1 + ((WX[S.wx] || WX.clear).wind - 1) * DIFF.sev) * DIFF.wind;
  if (S.coop && teamWind(first, wm)) return; // team formats: shared wind for everyone on this hole and stroke
  if (first) { const rr = S.daily ? mulb(S.daily.n * 131 + S.hi * 17 + 7) : Math.random, calm = rr() < .2; S.windBase = { spd: (calm ? 1 + rr() * 3 : 3 + rr() * 13) * wm, ang: rr() * 360 }; }
  let spd = Math.max(0, S.windBase.spd * (0.85 + Math.random() * .3) + (Math.random() - .5) * 2); const ang = (S.windBase.ang + (Math.random() - .5) * 30) * RAD;
  S.mph = spd; if (S.coop && CO.mods) S.mph = spd *= CO.mods.wind * S.pm.wind; S.wind = { x: Math.sin(ang) * spd * MPH, y: Math.cos(ang) * spd * MPH }; if (hk('nowind')) { S.mph = 0; S.wind = { x: 0, y: 0 }; }
}
function aimAtPin() { const h = S.hole; S.aim = Math.atan2(h.px - S.ball.x, h.py - S.ball.y) / RAD; }
function newShot() {
  S.state = 'aim'; S.swingMode = 'tap'; S.swingTip = null; newWind(false); aimAtPin(); setSpin(0, 0); S.meter = { v: 0, pw: 0 }; S.pvKey = '';
  $('overlay').classList.remove('show'); S.cKey = ''; setClub(S.mode === 'drive' ? 0 : recommendClub()); S.advKey = ''; computeCaddie(true); hkAuto();
}
function advance() {
  if (camBusy()) { if (CAM.mode === 'fly') camEnd(); return; }
  ac(); if (Date.now() < S.frozenUntil) { toast('🧊 You are frozen!', 1200); return; }
  if (S.state === 'aim') { S.state = 'power'; S.meter = { v: 0, pw: 0 }; sfx.tick(); $('shotdata').classList.remove('show'); }
  else if (S.state === 'power' && S.swingMode === 'tap') { S.meter.pw = S.meter.v; S.state = 'acc'; sfx.tick(); }
  else if (S.state === 'acc' && S.swingMode === 'tap') { const v = clamp(S.meter.v, -.15, 1), ms = Math.round(Math.abs(v) / (curClub().putter ? .62 : .82) * 1000); S.swingTip = Math.abs(v) < .03 ? 'Perfect timing. Do that again' : `${ms} ms too ${v > 0 ? 'early' : 'late'} at the line`; doSwing(S.meter.pw, v * handed(), 1); }
  else if (S.state === 'holeover') nextHole();
}
function cancelSwing() { if (S.state === 'power' || S.state === 'acc') { S.state = 'aim'; S.meter = { v: 0, pw: 0 }; padActive = false; padPts = []; } }

function doSwing(pw, e, tq, tempo = null, timingMiss = 0, imp = null, sw = null) {
  if (teamShared() && (S.state==='teamwait'||!TEAM.cur||TEAM.cur.done||TEAM.cur.opts||(TEAM.fmt==='alt'?TEAM.cur.turnId!==CO.me:TEAM.cur.sub?.includes(CO.me)))) return;
  if (Date.now() < S.frozenUntil) { toast('🧊 You are frozen!', 1200); S.state = 'aim'; return; }
  if (CAM.mode === 'green') camEnd();
  if (hk('perfect')) { e = 0; tq = 1; timingMiss = 0; imp = null; } if (hk('power')) { computeCaddie(true); if (S.sug && S.sug.pw) pw = S.sug.pw; }
  e *= DIFF.prec * S.pm.prec; tq = 1 - (1 - tq) * Math.min(1.4, DIFF.prec * S.pm.prec);
  const c = curClub(), lk = terrain(S.ball.x, S.ball.y), lie = lieMod(lk);
  // An early release closes the face; a late release leaves it open. Closed means left for a right-hander, right for a left-hander.
  const timingFace = clamp(timingMiss * .18 * DIFF.prec * S.pm.prec, -.18, .18);
  e = clamp(e + timingFace * handed(), -1, 1);
  if (imp) { const pf = Math.min(1.4, DIFF.prec * S.pm.prec); imp = { path: imp.path * pf, offH: imp.offH * pf * handed(), offV: imp.offV === undefined ? undefined : imp.offV * pf }; }
  const b = makeBall(c, pw, S.aim, e, lie, { back: S.back, side: S.side, imp, hand: handed(), slope: c.putter ? null : lieSlope(S.ball, S.aim, lk) }, S.ball, tq);
  b.start = { x: S.ball.x, y: S.ball.y }; b.t = 0; b.apex = 0; b.trail = [[b.x, b.y, 0]]; b.side = [[0, 0]]; b.n = 0; b.hit = new Set(); b.ox = b.x; b.oy = b.y; b.oz = b.z;
  b.sw = sw; b.club = c; b.lk = lk; b.launchState = { x: b.x, y: b.y, z: b.z, vx: b.vx, vy: b.vy, vz: b.vz, wx: b.wx, wy: b.wy, wz: b.wz, roll: b.roll, vroll: b.vroll }; b.pw = pw; b.err = e; b.tempo = tempo; b.timingFaceDeg = timingFace * (c.putter ? 5 : 9) * lie.err * (c.em || 1); const usedShot = PH.shot;
  const ee = Math.abs(e) * (c.em || 1), tqe = tq + (1 - tq) * (c.fg || 0);
  const offA = b.imp ? Math.hypot(b.imp.offH, b.imp.offV) : 0;
  const clean = ee < (S.swingMode === 'tap' ? .03 : .07) && tqe > .85 && offA < .3;
  b.strike = clean ? 'Pure' : (ee < .15 && tqe > .65 && offA < .55) ? 'Solid' : (ee < .3 && tqe > .4 && offA < .85) ? 'Okay' : 'Mishit';
  if (b.imp && !c.putter && !clean) { const oh = b.imp.offH, ov = b.imp.offV; if (Math.abs(ov) > .45 && ov < 0) b.where = 'Thin'; else if (Math.abs(oh) > .35) b.where = oh > 0 ? 'Toe' : 'Heel'; }
  if (lk === 'rough' && !c.putter) b.strike += ' (rough)';
  S.swingFx = { id: (S.swingFx ? S.swingFx.id : 0) + 1, pw, face: b.imp ? b.imp.face : 0, path: b.imp ? b.imp.path : 0, qual: { Pure: 1, Solid: .75, Okay: .45 }[String(b.strike).split(' ')[0]] ?? .15, tempo: tempo === 'Quick' ? 1.25 : tempo === 'Slow' ? .8 : 1 };
  if (b.imp) { S.lastImp = Object.assign({ putt: !!c.putter }, b.imp); if (S.mode === 'range') { (S.impHist = S.impHist || []).push(S.lastImp); if (S.impHist.length > 12) S.impHist.shift(); } }
  S.strokes++; S.shots++; S.last = { x: S.ball.x, y: S.ball.y }; S.flying = b; S.state = 'flight'; shotStudio.start(); S.acc = 0; S.lastTrail = null; padActive = false;
  S.flash = { text: [b.strike.split(' ')[0].toUpperCase(), tempo ? tempo.toUpperCase() : null].filter(Boolean).join(' · '), t: 1.6, col: clean ? '#7ee081' : b.strike.startsWith('Mishit') ? '#ff8a6a' : '#ffd54a' };
  if (c.putter && lk === 'green') S.stats.putts++;
  if (usedShot) { S.flash.text = usedShot.n.toUpperCase(); S.flash.col = '#9fd0ff'; S.shot = 'std'; renderShots(); }
  sfx.swing(); setTimeout(() => sfx.strike(c, pw, !String(b.strike || '').startsWith('Mishit')), 90);
  if (lk === 'sand') { puff(S.ball.x, S.ball.y, '#e8d49a', 14); sfx.sand(); } else if (!c.putter) puff(S.ball.x, S.ball.y, '#2d7a37', 6);
  if (clean && !c.putter) setTimeout(() => sfx.perfect(), 160);
}
// downhill pull on a rolling ball: the designed green break on greens, the terrain slope everywhere else (5/7 g for a rolling sphere)
function rollSlope(h, x, y, sf) {
  if (sf === 'green') return slopeAt(h, x, y);
  if (h.hf && h.hf.flat) return null;
  const g = hfGrad(h, x, y); return { x: -PH.G * 0.714 * g.x, y: -PH.G * 0.714 * g.y };
}
function stepBall(b, dt) {
  const h = S.hole; b.ox = b.x; b.oy = b.y; b.oz = b.z;
  b.t += dt; b.n++;
  if (ballOutside(h,b)) { b.done='out'; return; }
  const sx = b.x - b.start.x, sy = b.y - b.start.y;
  if (!b.roll) {
    hkSteer(b, dt); airStep(b, dt, S.wind);
    b.z -= hfAt(h, b.x, b.y) - hfAt(h, b.ox, b.oy); // b.z stays height above the ground under the ball
    if (b.z > b.apex) b.apex = b.z;
    if (b.n % 4 === 0) { b.trail.push([b.x, b.y, b.z]); b.side.push([sx * b.hx + sy * b.hy, b.z]); }
    if (hk('magnet') && b.z < .4 && b.vz < 0 && Math.hypot(b.x - h.px, b.y - h.py) < 1.7 && terrain(b.x, b.y) === 'green') { b.done = 'holed'; return; }
    if (b.z < 32) for (const t of h.trees) {
      if (Math.abs(b.x - t.x) > t.r + 1 || Math.abs(b.y - t.y) > t.r + 1) continue;
      const k = treeStep(b, t, h.th.tree.lo, b.ox, b.oy, dt);
      if (k && !b.hit.has(t)) { b.hit.add(t); sfx.tree(); puff(b.x, b.y, '#1e6b32', 10, b.z); toast(k === 'trunk' ? '🌲 Off the trunk!' : '🌲 Into the branches!', 1600); }
    }
    if (!h.range && b.z < 2.6 && Math.abs(b.x - h.px) < 2 && Math.abs(b.y - h.py) < 2) {
      touchPoint(b, b.ox, b.oy, b.oz); const k = pinStep(b, { x: h.px, y: h.py }, b.ox, b.oy);
      if (k === 'holed') { if (b.carry === undefined) { b.carry = Math.hypot(b.x - b.start.x, b.y - b.start.y); b.landSf = 'green'; } b.done = 'holed'; return; }
      if (k === 'stick') { sfx.cupRim(); toast('🚩 Off the flagstick!', 1600); }
    }
    if (b.z <= 0 && b.vz < 0) {
      touchPoint(b, b.ox, b.oy, b.oz); const sf = terrain(b.x, b.y);
      if (b.firstLand === undefined) { b.firstLand = true; b.carry = Math.hypot(b.x - b.start.x, b.y - b.start.y); b.hang = b.t; b.landAng = Math.atan2(-b.vz, Math.hypot(b.vx, b.vy)) / RAD; b.landSf = sf; b.lx = b.x; b.ly = b.y; }
      if (sf === 'water') { b.done = 'water'; return; }
      const vn = -b.vz; bounce(b, sf, h.hf && h.hf.flat ? null : hfGrad(h, b.x, b.y));
      if (S.particles.length < 120) puff(b.x, b.y, sf === 'sand' ? '#e8d49a' : sf === 'green' ? '#bff0a0' : '#4a9b45', sf === 'sand' ? 12 : 5);
      sfx.land(sf, vn);
    }
  } else {
    const sf = terrain(b.x, b.y);
    if (b.firstLand === undefined) { b.firstLand = true; b.carry = 0; b.landSf = sf; }
    const st = rollStep(b, dt, sf, rollSlope(h, b.x, b.y, sf), { x: h.px, y: h.py, flag: !b.club || !b.club.putter });
    if (b.n % 4 === 0) { b.trail.push([b.x, b.y, 0]); b.side.push([sx * b.hx + sy * b.hy, 0]); }
    if (b.lip && !b.lipSaid) { b.lipSaid = true; sfx.cupRim(); toast('😮 Lipped out!', 1800); }
    if (st === 'holed') b.done = 'holed'; else if (st === 'water') b.done = 'water'; else if (st === 'rest') b.done = 'rest';
    if (b.t > 40) b.done = 'rest';
  }
}

// result overlay used by every mode
function showResult(title, sub, btn, color) {
  S.state = 'holeover';
  const nxt = S.round.holes[S.hi + 1]; if (nxt && !nxt.tex) setTimeout(() => { if (S.state === 'holeover') buildTexture(nxt); }, 900);
  $('ocard').innerHTML = `<h2 ${color ? `style="color:${color}"` : ''}>${title}</h2><p>${sub}</p><button id="next" class="ib on" style="font-size:18px;padding:10px 22px">${btn}</button>`;
  $('overlay').classList.add('show'); $('next').onclick = nextHole;
}
const lastHole = () => S.hi >= S.round.holes.length - 1;
// The last 100 shots with everything needed to fly them again: tests, the physics lab and bug reports read this.
const SHOTLOG = [];
function logShot(b, total) {
  const im = b.imp || {}, r = (v, d = 2) => Number.isFinite(v) ? +v.toFixed(d) : null, ax = Math.sin(S.aim * RAD), ay = Math.cos(S.aim * RAD), dx = b.x - b.start.x, dy = b.y - b.start.y;
  SHOTLOG.push({ club: b.club.id, lie: b.lk, hand: im.hand || 1, power: r(b.pw), clubMph: r(im.cs * UNIT.mph, 1), ballMph: r((b.v0 === undefined ? Math.hypot(b.launchState.vx, b.launchState.vy) : b.v0) * UNIT.mph, 1), smash: r(im.smash), launch: r(b.launch, 1), start: r(im.start === undefined ? 0 : im.start * im.hand, 1),
    spin: r(b.spin0, 0), axis: r(im.tilt === undefined ? 0 : im.tilt * im.hand, 1), face: r(im.face, 1), path: r(im.path, 1), attack: r(im.aoa, 1), carry: r(b.carry, 1), total: r(total, 1), offline: r(dx * ay - dy * ax, 1), apexFt: r(b.apex * 3, 0), landing: r(b.landAng, 1), hang: r(b.hang, 2), tempo: b.sw ? r(b.sw.ratio) : null, backMs: b.sw ? r(b.sw.back, 0) : null, downMs: b.sw ? r(b.sw.down, 0) : null, swingScore: b.sw ? b.sw.score : null, seconds: r(b.t, 2), result: b.done,
    windMph: r(S.mph, 1), air: r(PH.air, 3), course: COURSES[S.course].id, hole: S.hi + 1, from: b.start, launchState: b.launchState, wind: { ...S.wind } });
  if (SHOTLOG.length > 100) SHOTLOG.shift();
}
function finishShot() {
  shotStudio.stop();
  const b = S.flying, h = S.hole, total = Math.hypot(b.x - b.start.x, b.y - b.start.y);
  S.lastTrail = b.trail.concat([[b.x, b.y, 0]]); S.trailA = 1;
  const holed = b.done === 'holed', outside = b.done === 'out', water = b.done === 'water' || outside;
  statShot(b, total, water); logShot(b, total);
  S.react = holed && b.club.putter ? { k: 'victory', t: 0, hole: S.hi, pos: { x: b.start.x, y: b.start.y }, aim: S.aim } : water ? { k: 'bad', t: 0, hole: S.hi, pos: { x: b.start.x, y: b.start.y }, aim: S.aim } : null;
  if (holed) sfx.cup(); if (water && !outside) { sfx.splash(); splash(b.x, b.y); }
  if (!b.club.putter && !water) showShotData(b, total);
  const btn = lastHole() ? 'See results ▸' : 'Next ▸';
  if (S.mode === 'ctp') {
    const d = holed ? 0 : Math.hypot(b.x - h.px, b.y - h.py), ft = d * 3, pts = water ? 0 : holed ? 125 : Math.round(100 * Math.exp(-ft / 35));
    S.points[S.hi] = pts; award(Math.round(pts * .18), 'Proximity'); if (holed) { sfx.cheer(); big('HOLED!', '#ffd54a'); }
    return setTimeout(() => showResult(outside ? 'Out of bounds' : water ? 'Splash! 💦' : holed ? 'Holed out!' : `${Math.floor(ft)} ft ${Math.round((ft % 1) * 12)} in`, `${pts} points`, btn, pts >= 60 ? '#7ee081' : null), holed ? 1200 : 500);
  }
  if (S.mode === 'drive') {
    const lk = terrain(b.x, b.y), ok = !water && (lk === 'fairway' || lk === 'fringe' || lk === 'tee' || lk === 'green'), dist = Math.round(total);
    S.points[S.hi] = ok ? dist : 0; if (ok) { award(Math.round(dist / 12), 'Fairway drive'); if (dist >= 300) award(10, 'Monster drive'); } if (ok && dist >= 270) { sfx.cheer(); }
    return setTimeout(() => showResult(outside ? 'Out of bounds' : water ? 'Splash! 💦' : ok ? `${dist} yd` : 'Missed the fairway', ok ? `Fairway found · ${dist} yards` : `${dist} yd but it doesn't count`, btn, ok ? '#7ee081' : '#ff9d8a'), 500);
  }
  if (S.mode === 'range') {
    S.state = 'wait'; S.waitT = 2.4; S.ball = { x: b.x, y: b.y };
    if (S.shots % 5 === 0 && S.rangeAw < 12) { S.rangeAw++; award(1, 'Practice', true); }
    const carry = Math.round(b.carry || 0); toast(`<b>${Math.round(total)} yd</b> · carry ${carry} · ${b.strike}`, 2600); return;
  }
  // stroke / match
  if (holed && b.club.putter && Math.hypot(b.start.x - h.px, b.start.y - h.py) >= 10) award(8, 'Long putt');
  if (S.coop && teamShot(b, holed, water)) return; // scramble / alternate shot: the host decides the team lie
  if (holed) { return holeOut(); }
  if (water) { S.strokes++; S.ball = { ...S.last }; big(outside?'Out of bounds':'Splash! 💦', '#8fd8ff'); toast((outside?'Out of bounds.':'Into the water.')+' +1 stroke, replay from the previous spot.'); }
  else {
    S.ball = { x: b.x, y: b.y }; const lk = terrain(b.x, b.y);
    if (S.strokes === 1 && h.par > 3) { S.stats.fwN++; if (lk === 'fairway' || lk === 'fringe') { S.stats.fw++; award(3, 'Fairway'); } if (b.club.id === 'DR') { S.stats.drive = Math.max(S.stats.drive, Math.round(total)); if (total >= 280) award(10, 'Big drive'); } }
    if (lk === 'green' && !S.girDone) { S.girDone = true; if (S.strokes <= h.par - 2) { S.stats.gir++; award(5, 'Green in regulation'); } }
    toast(`<span class="sm">${LIES[lk].name}${lk === 'rough' ? ' — ball sitting down in the rough' : lk === 'sand' ? ' — in the bunker' : ''}</span>`, 3000);
  }
  if (S.strokes >= h.par + 5) { toast('Max strokes reached — picking up.'); S.strokes = h.par + 6; return holeOut(true); }
  newShot();
}
function cpuScore(par) { const mean = [1.0, .5, 0][S.cpu], u = Math.random() + Math.random() + Math.random() - 1.5; return clamp(par + Math.round(mean + u * 1.4), par - 2, par + 3); }
function holeOut(pickup) {
  S.state = 'holeover'; const h = S.hole, d = S.strokes - h.par; S.scores[S.hi] = S.strokes; coReport(S.hi, S.strokes); statHole(h.par, S.strokes, pickup);
  let title = S.strokes === 1 ? 'HOLE IN ONE!' : d <= -3 ? 'Albatross!' : d === -2 ? 'Eagle!' : d === -1 ? 'Birdie!' : d === 0 ? 'Par' : d === 1 ? 'Bogey' : d === 2 ? 'Double bogey' : `+${d}`;
  const hb = S.strokes === 1 ? 250 : d <= -3 ? 120 : d === -2 ? 60 : d === -1 ? 25 : d === 0 ? 12 : d === 1 ? 5 : d === 2 ? 2 : 0;
  if (hb && !pickup) award(hb, S.strokes === 1 ? 'Hole in one' : d <= -3 ? 'Albatross' : d === -2 ? 'Eagle' : d === -1 ? 'Birdie' : d === 0 ? 'Par' : d === 1 ? 'Bogey' : 'Double bogey');
  if (pickup) title = 'Pick up'; let sub = `${S.strokes} stroke${S.strokes > 1 ? 's' : ''} on a par ${h.par}`;
  if (S.mode === 'match') { const c = cpuScore(h.par); S.match.cpu[S.hi] = c; const r = S.strokes < c ? 1 : S.strokes > c ? -1 : 0; S.match.up += r; if (r > 0) award(10, 'Hole won'); sub += `<br>CPU made ${c} — ${r > 0 ? 'you win the hole' : r < 0 ? 'CPU wins the hole' : 'hole halved'}<br><b>${S.match.up === 0 ? 'All square' : Math.abs(S.match.up) + (S.match.up > 0 ? ' UP' : ' DOWN')}</b>`; }
  if (S.mode === 'tour') sub += `<br><b>${tourPos(S.hi + 1)}</b> on the leaderboard`;
  if (d < 0) { sfx.cheer(); big(title, '#ffd54a'); }
  const orbit = !pickup && S.view === '3d'; if (orbit) camOrbitCup(h.px, h.py);
  setTimeout(() => showResult(title, sub, lastHole() ? 'See scorecard ▸' : 'Next hole ▸'), orbit ? 2300 : d < 0 ? 1400 : 500);
}
function nextHole() { if (lastHole()) return finalCard(); $('overlay').classList.remove('show'); startHole(S.hi + 1); }
function earnBlock() {
  if (!S.earn.total) return '';
  const g = {}; for (const [l, n] of S.earn.items) g[l] = (g[l] || 0) + n;
  return `<div class="earn"><b>⛁ ${S.earn.total} tokens · 🎖 ${S.earn.xp || 0} Pass XP</b><span>${Object.entries(g).map(([l, n]) => `${l} +${n}`).join(' · ')}</span></div>`;
}
function finalCard() {
  const hs = S.round.holes, md = S.mode; let html = '', carHtml = '';
  statRound();
  { if (isRnd(md)) { const tp0 = hs.reduce((a, h) => a + h.par, 0), ts0 = S.scores.reduce((a, b) => a + b, 0); award(20, 'Round complete'); if (ts0 < tp0) award(40, 'Under par'); if (md === 'match' && S.match.up > 0) award(50, 'Match win'); }
    else if (md === 'ctp' && S.points.reduce((a, b) => a + b, 0) >= 400) award(40, 'Laser-guided'); else if (md === 'drive' && Math.max(0, ...S.points) >= 300) award(40, 'Long-ball king'); }
  if (isRnd(md)) {
    const tp = hs.reduce((a, h) => a + h.par, 0), ts = S.scores.reduce((a, b) => a + b, 0), d = ts - tp, st = S.stats;
    const key = bestKey(), prev = store.get(key, null); let rec = '';
    if (md === 'stroke') { if (prev === null || ts < prev) { store.set(key, ts); rec = prev === null ? '' : ' 🏅 New record!'; } }
    const rating = d <= -4 ? 'Tour pro! 🏆' : d <= -1 ? 'Under par — sensational!' : d === 0 ? 'Even par. Solid!' : d <= 5 ? 'Nice round!' : d <= 12 ? 'Decent — the hazards got you.' : 'Keep swinging, champ!';
    // 18-hole rounds get Out (front nine) and In (back nine) subtotals like a real scorecard
    const sub = (lbl, a, b) => { const P = hs.slice(a, b).reduce((t, h) => t + h.par, 0), Y = S.scores.slice(a, b).reduce((t, v) => t + v, 0), C = md === 'match' ? S.match.cpu.slice(a, b).reduce((t, v) => t + v, 0) : 0;
      return `<tr class="sub"><th>${lbl}</th><th>${P}</th><th>${Y}</th>${md === 'match' ? `<th>${C}</th>` : ''}</tr>`; };
    const rows = hs.map((h, i) => `<tr><td>${i + 1}</td><td>${h.par}</td><td class="${S.scores[i] < h.par ? 'under' : S.scores[i] > h.par ? 'over' : ''}">${S.scores[i]}</td>${md === 'match' ? `<td>${S.match.cpu[i]}</td>` : ''}</tr>` + (hs.length === 18 && i === 8 ? sub('Out', 0, 9) : hs.length === 18 && i === 17 ? sub('In', 9, 18) : '')).join('');
    let head = rating + rec;
    if (md === 'tour') { const bd = tourBoard(hs.length), y = bd.find(r => r.you), p = y.pos; head = p === 1 ? (y.tie ? 'Tied for the title! 🏆' : 'TOURNAMENT CHAMPION! 🏆') : `Finished ${y.tie ? 'T' : ''}${p}`; const pz = p === 1 && !y.tie ? 600 : p <= 3 ? 300 : p <= 10 ? 120 : 0; if (pz) award(pz, p === 1 ? 'Champion prize' : 'Prize money', true); if (S.career && SAVE.car && !S.careerDone) { S.careerDone = 1; carHtml = carFinish(bd, y, S.scores.reduce((t, v, i) => t + (v < hs[i].par ? 1 : 0), 0), false); } else if (S.rtg && SAVE.rtg && !S.careerDone) { S.careerDone = 1; carHtml = rtgFinish(bd, y, S.scores.reduce((t, v, i) => t + (v < hs[i].par ? 1 : 0), 0), false); } const bk = store.get(key, null); if (bk === null || p < bk) store.set(key, p); }
    if (md === 'match') { const u = S.match.up; head = u > 0 ? `You beat the CPU, ${u} UP! 🏆` : u < 0 ? `CPU wins, ${-u} DOWN` : 'Match halved'; const w = store.get(key, 0); if (u > 0) store.set(key, w + 1); }
    html = `<h2>${md === 'match' ? 'Match over' : md === 'tour' ? COURSES[S.course].name : 'Round complete'}</h2><p>${head}</p><table><tr><th>Hole</th><th>Par</th><th>You</th>${md === 'match' ? '<th>CPU</th>' : ''}</tr>${rows}<tr><th>Total</th><th>${tp}</th><th>${ts} (${d > 0 ? '+' : ''}${d || 'E'})</th>${md === 'match' ? `<th>${S.match.cpu.reduce((a, b) => a + b, 0)}</th>` : ''}</tr></table>
    ${md === 'tour' ? boardHTML() : ''}${carHtml ? `<div class="carres">${carHtml}</div>` : ''}${S.coop ? '<div id="coopLb">' + coopHTML() + '</div>' : ''}<div class="stats"><div><b>${st.fw}/${st.fwN}</b><span>Fairways</span></div><div><b>${st.gir}/${hs.length}</b><span>Greens in reg.</span></div><div><b>${st.putts}</b><span>Putts</span></div><div><b>${st.drive}</b><span>Longest drive</span></div></div>`;
  } else if (md === 'ctp') {
    const tot = S.points.reduce((a, b) => a + b, 0), key = bestKey(), prev = store.get(key, 0), rec = tot > prev; if (rec) store.set(key, tot);
    html = `<h2>${tot} points</h2><p>${tot >= 400 ? 'Laser-guided! 🎯' : tot >= 250 ? 'Great iron play!' : tot >= 120 ? 'Not bad at all.' : 'Keep practising your wedges.'}${rec ? ' 🏅 New record!' : ''}</p><table><tr><th>Shot</th><th>Distance</th><th>Points</th></tr>${hs.map((h, i) => `<tr><td>${i + 1}</td><td>${Math.round(h.len)} yd</td><td>${S.points[i]}</td></tr>`).join('')}</table>`;
  } else {
    const best = Math.max(0, ...S.points), key = bestKey(), prev = store.get(key, 0), rec = best > prev; if (rec) store.set(key, best);
    html = `<h2>${best} yd</h2><p>Longest fairway drive${rec ? ' 🏅 New record!' : ''}</p><table><tr><th>Drive</th><th>Result</th></tr>${hs.map((h, i) => `<tr><td>${i + 1}</td><td class="${S.points[i] ? 'under' : 'over'}">${S.points[i] ? S.points[i] + ' yd' : 'missed'}</td></tr>`).join('')}</table>`;
  }
  $('ocard').innerHTML = html + earnBlock() + `<div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap"><button id="again" class="ib on" style="font-size:17px;padding:10px 20px">Play again</button><button id="toshop" class="ib" style="font-size:17px;padding:10px 20px">⛁ Pro Shop</button><button id="tomenu" class="ib" style="font-size:17px;padding:10px 20px">Main menu</button></div>`;
  $('overlay').classList.add('show'); if (S.daily) dailyFinish(); $('again').onclick = () => { $('overlay').classList.remove('show'); if (S.coop) { $('coop').classList.remove('show'); S.coop = false; openMenu(); $('lobby').classList.add('show'); showCoView(); } else startRound(); }; if (S.coop) { $('again').textContent = 'Back to lobby'; renderCoop(); } if (S.rtg) { $('again').textContent = '🏈 Back to Road to Glory'; $('again').onclick = () => { $('overlay').classList.remove('show'); openMenu(); rtgOpen('home'); }; } if (S.career) { $('again').textContent = '🏆 Back to Career'; $('again').onclick = () => { $('overlay').classList.remove('show'); openMenu(); carOpen('home'); }; } $('tomenu').onclick = () => { if (S.coop) coLeave(); openMenu(); }; $('toshop').onclick = () => openShop();
}

// ---------------- tokens & weather physics ----------------
function applyWeatherPhys() { const w = WX[S.wx] || WX.clear, k = DIFF.sev; setWeatherPhys(w.wet * k, w.rain * k, w.snow * k); S.air = playingAir(COURSES[S.course].id, S.wx, S.tm); PH.air = S.air.dens;
  const speed = [9, 10, 11, 10.5][(S.hi || 0) % 4] || 10;
  SURF.green.roll *= 10 / speed; S.cKey = ''; S.pvKey = ''; }
function refreshBuild() { setWeatherPhys(0, 0, 0); applyBuild(); applyWeatherPhys(); updateClubButtons(); updateTok(); outfit3(); }
function updateTok() { $('tokN').textContent = SAVE.tokens; $('mTok').textContent = SAVE.tokens; $('shTok').textContent = SAVE.tokens; }
let popT = 0;
function award(base, label, flat) {
  if (S.coop && teamNoAward()) return 0; // team formats are casual: no token or XP awards
  const c = COURSES[S.course], n = Math.round(base * hkMult() * LIVE.tokMult * (flat ? 1 : (1 + (c.diff - 1) * .15) * ((WX[S.wx] || WX.clear).bonus) * diffMult()));
  if (n <= 0) return 0; SAVE.tokens += n; SAVE.earned += n; S.earn.total += n; S.earn.items.push([label, n]); gainXP(Math.max(1, Math.round(n * .8))); saveGame(); updateTok();
  const p = $('tokpop'); p.innerHTML = `+${n} ⛁ <span>${label}</span>`; p.classList.remove('show'); void p.offsetWidth; p.classList.add('show'); sfx.tick();
  return n;
}
