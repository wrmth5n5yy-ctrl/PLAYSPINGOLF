// ---------------- physics lab (owner tools only) ----------------
// A sandbox: it borrows the real physics, changes the numbers for one calculation and always puts them back, so nothing set here
// can reach a round, a leaderboard or another player.
const LAB = { mode: 'swing', v: null, kept: [], last: null };
const LAB_DEF = { club: 'DR', power: 100, face: 0, path: 0, toe: 0, high: 0, hand: 1, mph: 167, launch: 10.9, rpm: 2686, dir: 0, axis: 0, head: 0, cross: 0, temp: 77, elev: 0, wet: 0, surface: 'fairway', drag: 100, lift: 100, bounce: 100, grip: 100, stimp: 10 };
const LAB_ROWS = {
  swing: [['power', 'Power', 10, 110, 1, '%'], ['face', 'Clubface', -9, 9, .1, '°', 'closed', 'open'], ['path', 'Club path', -8, 8, .1, '°', 'out-in', 'in-out'], ['toe', 'Strike heel / toe', -1, 1, .05, '', 'heel', 'toe'], ['high', 'Strike low / high', -1, 1, .05, '', 'low', 'high']],
  launch: [['mph', 'Ball speed', 20, 200, 1, ' mph'], ['launch', 'Launch angle', 1, 55, .1, '°'], ['rpm', 'Spin', 500, 13500, 50, ' rpm'], ['dir', 'Start line', -15, 15, .1, '°', 'L', 'R'], ['axis', 'Spin axis', -45, 45, .5, '°', 'L', 'R']],
  air: [['head', 'Head / tail wind', -40, 40, 1, ' mph', 'into', 'behind'], ['cross', 'Crosswind', -40, 40, 1, ' mph', 'to the left', 'to the right'], ['temp', 'Temperature', 20, 110, 1, '°F'], ['elev', 'Elevation', 0, 9000, 100, ' ft'], ['wet', 'Wet ground', 0, 100, 5, '%']],
  model: [['drag', 'Drag', 50, 150, 1, '%'], ['lift', 'Lift', 0, 200, 1, '%'], ['bounce', 'Bounce', 0, 200, 5, '%'], ['grip', 'Ground friction', 0, 200, 5, '%'], ['stimp', 'Green speed', 6, 15, .5, ' ft']],
};
const TOUR_REF = [['PGA driver', 167, 10.9, 2686, 275], ['PGA 6 iron', 127, 14.1, 6231, 183], ['PGA wedge', 102, 24.2, 9304, 136], ['LPGA driver', 140, 13.2, 2611, 218], ['LPGA 7 iron', 104, 19, 6699, 141]];
function labRun(v) {
  const ph = { ...PH }, sf = JSON.stringify(SURF);
  try {
    PH.shot = null; setWeatherPhys(v.wet / 100, 0, 0); PH.air = airDensity(v.elev, v.temp, .5);
    PH.rain = v.drag / 100; const L = v.lift / 100; PH.CL *= L; PH.CLMAX *= L; SURF.green.roll *= 10 / v.stimp;
    for (const k in SURF) { SURF[k].e *= v.bounce / 100; SURF[k].mu *= v.grip / 100; }
    const c0 = CLUBS.find(c => c.id === v.club), c = Object.assign({}, c0, { v: c0.v0, spin: c0.spin0, em: 1, fg: 0, shp: 1 }), H = v.hand;
    const b = LAB.mode === 'swing' ? makeBall(c, v.power / 100, 0, v.face / 9 * H, LIES.fairway, { back: 0, side: 0, hand: H, imp: { path: v.path * H, offH: v.toe, offV: v.high } }, { x: 0, y: 0 }, 1) : launchBall(v);
    const m = { ball: b.v0 * UNIT.mph, launch: b.launch, spin: b.spin0, axis: Math.atan2(-b.wz, Math.hypot(b.wx, b.wy)) / RAD, start: Math.atan2(b.vx, b.vy) / RAD, club: b.imp && b.imp.cs * UNIT.mph, smash: b.imp && b.imp.smash };
    return { ...m, ...runBall(b, { surface: v.surface, wind: { x: v.cross * MPH, y: v.head * MPH }, trace: true }) };
  } finally { Object.assign(PH, ph); const o = JSON.parse(sf); for (const k in o) Object.assign(SURF[k], o[k]); }
}
const labTxt = (r, x) => { const [, , , , st, u, neg, pos] = r, n = Math.abs(neg ? x : 0) ? Math.abs(x) : x; return (+n).toFixed(st < .1 ? 2 : st < 1 ? 1 : 0) + u + (neg && x ? ' ' + (x < 0 ? neg : pos) : ''); };
function labDraw() {
  const cv2 = $('labCv'), k = Math.min(2, window.devicePixelRatio || 1), w = cv2.clientWidth, h = cv2.clientHeight, g = cv2.getContext('2d'); if (!w) return; cv2.width = w * k; cv2.height = h * k; g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, w, h);
  const all = [...LAB.kept, LAB.last], far = Math.max(60, ...all.map(r => Math.max(...r.pts.map(p => p[1])))) * 1.06, top = Math.max(15, ...all.map(r => r.apex)) * 1.15, wide = Math.max(20, ...all.map(r => Math.max(...r.pts.map(p => Math.abs(p[0]))))) * 1.15;
  const X = y => 34 + y / far * (w - 46), split = h * .56, Z = z => split - 16 - z / top * (split - 34), Y = x => split + (h - split) / 2 + x / wide * ((h - split) / 2 - 14);
  g.font = '11px Fredoka,sans-serif'; g.fillStyle = 'rgba(255,255,255,.6)'; g.strokeStyle = 'rgba(255,255,255,.13)'; g.lineWidth = 1;
  const st = far > 180 ? 50 : far > 90 ? 25 : 10; for (let d = 0; d < far; d += st) { g.beginPath(); g.moveTo(X(d), 14); g.lineTo(X(d), h - 6); g.stroke(); if (d) { g.textAlign = 'center'; g.fillText(d + ' yd', X(d), split - 2); } }
  g.strokeStyle = 'rgba(126,224,129,.6)'; g.beginPath(); g.moveTo(X(0), Z(0)); g.lineTo(w - 8, Z(0)); g.moveTo(X(0), Y(0)); g.lineTo(w - 8, Y(0)); g.stroke();
  g.textAlign = 'left'; g.fillText('From the side', X(0) + 4, 12); g.fillText('From above', X(0) + 4, split + 12);
  all.forEach((r, i) => { const on = i === all.length - 1; g.strokeStyle = on ? '#ffd54a' : `hsla(${190 + i * 45},70%,72%,.75)`; g.lineWidth = on ? 2.5 : 1.5; for (const f of [p => Z(p[2]), p => Y(p[0])]) { g.beginPath(); r.pts.forEach((p, j) => j ? g.lineTo(X(p[1]), f(p)) : g.moveTo(X(p[1]), f(p))); g.stroke(); const e = r.pts[r.pts.length - 1]; g.fillStyle = on ? '#ffd54a' : g.strokeStyle; g.beginPath(); g.arc(X(e[1]), f(e), 3.5, 0, 7); g.fill(); } });
}
function labCalc() {
  const r = LAB.last = labRun(LAB.v), lr = (x, u) => Math.abs(x) < .05 ? '0' + u : Math.abs(x).toFixed(1) + u + (x > 0 ? ' R' : ' L');
  const p = LAB.kept[LAB.kept.length - 1], row = (n, t, d) => `<div><span>${n}</span><b>${t}${p && d !== undefined && Math.abs(d) >= .05 ? ` <i class="${d > 0 ? 'up' : 'dn'}">${d > 0 ? '+' : '−'}${Math.abs(d).toFixed(1)}</i>` : ''}</b></div>`, D = k => p ? r[k] - p[k] : undefined;
  $('labOut').innerHTML = row('Carry', r.carry.toFixed(1) + ' yd', D('carry')) + row('Total', r.total.toFixed(1) + ' yd', D('total')) + row('Offline', lr(r.x, ' yd')) + row('Apex', (r.apex * 3).toFixed(0) + ' ft', p && (r.apex - p.apex) * 3) + row('Landing angle', r.land.toFixed(1) + '°', D('land')) + row('Hang time', r.hang.toFixed(2) + ' s') +
    row('Ball speed', r.ball.toFixed(0) + ' mph') + row('Launch', r.launch.toFixed(1) + '°') + row('Spin', r.spin.toFixed(0) + ' rpm') + row('Spin axis', lr(r.axis, '°')) + (r.club ? row('Club speed', r.club.toFixed(0) + ' mph') + row('Smash', r.smash.toFixed(2)) : '');
  labDraw();
}
function labSliders() {
  const v = LAB.v, sl = r => `<label class="labr"><span>${r[1]}</span><b data-lt="${r[0]}">${labTxt(r, v[r[0]])}</b><input type="range" data-lab="${r[0]}" min="${r[2]}" max="${r[3]}" step="${r[4]}" value="${v[r[0]]}"></label>`, opt = (k, os) => `<select data-lab="${k}">${os.map(([i, n]) => `<option value="${i}" ${String(v[k]) === String(i) ? 'selected' : ''}>${n}</option>`).join('')}</select>`;
  $('labIn').innerHTML = `<div class="cartabs"><button data-lm="swing" class="${LAB.mode === 'swing' ? 'on' : ''}">From a swing</button><button data-lm="launch" class="${LAB.mode === 'launch' ? 'on' : ''}">From launch numbers</button></div>` +
    (LAB.mode === 'swing' ? `<div class="labsel">${opt('club', CLUBS.filter(c => !c.putter).map(c => [c.id, c.name]))}${opt('hand', [[1, 'Right-handed'], [-1, 'Left-handed']])}</div>` : `<div class="labref">${TOUR_REF.map((t, i) => `<button class="ib" data-lr="${i}">${t[0]} <small>real carry ${t[4]}</small></button>`).join('')}</div>`) +
    LAB_ROWS[LAB.mode].map(sl).join('') + `<h3>Conditions</h3><div class="labsel">${opt('surface', [['fairway', 'Lands on fairway'], ['green', 'Lands on a green'], ['rough', 'Lands in rough'], ['sand', 'Lands in sand']])}</div>` + LAB_ROWS.air.map(sl).join('') + `<h3>Physics model</h3>` + LAB_ROWS.model.map(sl).join('');
}
function labOpen() {
  if (!Dev.key || S.coop) return toast('The physics lab is part of the owner tools.');
  let el = $('lab');
  if (!el) {
    el = document.createElement('div'); el.id = 'lab'; el.innerHTML = `<div class="labcard"><header><h2>Physics lab</h2><button class="ib" id="labX">Close</button></header><div class="labgrid"><div id="labIn"></div><div class="labmain"><canvas id="labCv"></canvas><div id="labOut"></div><div class="labbtn"><button class="ib on" id="labKeep">Keep to compare</button><button class="ib" id="labReset">Reset</button><button class="ib" id="labLog">Save shot log</button></div><p class="sm">Only a sandbox. Nothing here changes the game or anyone's scores.</p></div></div></div>`;
    document.body.appendChild(el);
    for (const t of ['keydown', 'pointerdown', 'wheel']) el.addEventListener(t, e => { if (t === 'keydown' && e.key === 'Escape') el.classList.remove('show'); e.stopPropagation(); });
    $('labIn').addEventListener('input', e => { const k = e.target.dataset.lab; if (!k) return; const x = e.target.value; LAB.v[k] = isNaN(+x) ? x : +x; const r = Object.values(LAB_ROWS).flat().find(q => q[0] === k); if (r) document.querySelector(`[data-lt="${k}"]`).textContent = labTxt(r, LAB.v[k]); labCalc(); });
    $('labIn').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.lm) LAB.mode = b.dataset.lm; if (b.dataset.lr) { const t = TOUR_REF[b.dataset.lr]; Object.assign(LAB.v, { mph: t[1], launch: t[2], rpm: t[3], dir: 0, axis: 0 }); } labSliders(); labCalc(); });
    $('labX').onclick = () => el.classList.remove('show');
    $('labKeep').onclick = () => { LAB.kept.push(LAB.last); if (LAB.kept.length > 5) LAB.kept.shift(); labCalc(); };
    $('labReset').onclick = () => { LAB.v = { ...LAB_DEF }; LAB.kept = []; labSliders(); labCalc(); };
    $('labLog').onclick = () => { if (!SHOTLOG.length) return toast('Hit some shots first. They are logged while you play.'); const ks = Object.keys(SHOTLOG[0]).filter(k => !['from', 'launchState', 'wind'].includes(k)), a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([[ks.join(','), ...SHOTLOG.map(s => ks.map(k => s[k] ?? '').join(','))].join('\n')], { type: 'text/csv' })); a.download = 'playspin-shots.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); };
    window.addEventListener('resize', () => { if (el.classList.contains('show')) labDraw(); });
  }
  LAB.v = LAB.v || { ...LAB_DEF }; Dev.close(); el.classList.add('show'); labSliders(); labCalc();
}
