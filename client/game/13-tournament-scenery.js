// ---------------- tournament scenery ----------------
const SKIN = ['#f1c9a0', '#e0a97c', '#c68a5e', '#9a6040', '#6e4128', '#f6d8b8'];
const CROWD_COL = ['#e8362e', '#2f6fd8', '#f4f4f4', '#ffd54a', '#2fa85a', '#e87ab8', '#ff9a3c', '#6a4bc8', '#1c2530', '#f0d8b8'];
function drawDecor(it, t) {
  const o = it.o, F = Fx(), sc = F / it.d, x = it.q[0], y = it.q[1], w = o.w * sc, hh = o.h * sc;
  if (x < -w || x > W + w || y < -hh * 1.5 || y - hh > H || w < 3) return;
  const fog = 1 - Math.exp(-it.d / LK.fogD), hz = `rgb(${HAZE})`;
  if (o.k === 'crowd') {
    const n = Math.max(3, Math.min(46, Math.round(o.w / .75))), pw2 = w / n, rows = pw2 > 5 ? 3 : pw2 > 2.5 ? 2 : 1, rain = LK.wx && (LK.wx.id === 'rain' || LK.wx.id === 'storm'), cheer = S.state === 'holeover' || S.flash && S.flash.t > 0 && /PURE|SOLID/.test(S.flash.text || '');
    for (let rw = rows - 1; rw >= 0; rw--) for (let i = 0; i < n; i++) {
      const hs = Math.sin(o.x * 12.9 + o.y * 7.7 + i * 4.1 + rw * 31.7) * 43758.5, r = hs - Math.floor(hs), r2 = (Math.sin(i * 9.1 + rw * 5.3 + o.y) * 4375.5) % 1, r3 = Math.abs((Math.sin(i * 3.7 + o.x * 2.1 + rw) * 9871.3) % 1);
      const px = x - w / 2 + (i + .5 + (rw % 2 ? .5 : 0) + (r - .5) * .4) * pw2, base = y - rw * pw2 * .55, ph = hh * (.72 + r * .28) * (1 - rw * .06), bw = pw2 * .62, cr = Math.abs(r2);
      const bob = cheer ? Math.max(0, Math.sin(t * 9 + i * 2.3 + rw)) * pw2 * .35 : Math.max(0, Math.sin(t * 2 + i * 1.7 + o.x)) * pw2 * .06, top = base - ph - bob;
      const shirt = CROWD_COL[Math.floor(r * 10) % 10], skin = SKIN[Math.floor(r3 * 6) % 6];
      ctx.fillStyle = 'rgba(0,0,0,.22)'; ctx.beginPath(); ctx.ellipse(px, base + pw2 * .05, bw * .7, pw2 * .12, 0, 0, 7); ctx.fill();
      ctx.fillStyle = r > .55 ? '#2b3548' : '#8a7a62'; ctx.fillRect(px - bw * .4, base - ph * .3 - bob * .2, bw * .8, ph * .3);
      ctx.fillStyle = shirt; ctx.beginPath(); ctx.roundRect(px - bw / 2, top + ph * .22, bw, ph * .5, bw * .3); ctx.fill();
      if (pw2 > 3) { const up = cheer && r2 > -.2 ? ph * .38 : ph * .06; ctx.strokeStyle = shirt; ctx.lineWidth = Math.max(1, pw2 * .14); ctx.beginPath(); ctx.moveTo(px - bw / 2, top + ph * .3); ctx.lineTo(px - bw * .75, top + ph * .5 - (cheer ? up : 0)); ctx.moveTo(px + bw / 2, top + ph * .3); ctx.lineTo(px + bw * .75, top + ph * .5 - (cheer && r3 > .3 ? up : 0)); ctx.stroke(); }
      ctx.fillStyle = skin; ctx.beginPath(); ctx.arc(px, top + ph * .12, Math.max(1, pw2 * .2), 0, 7); ctx.fill();
      if (pw2 > 2.5) { const hc = r3 > .66 ? '#2a2018' : r3 > .4 ? '#6a4a2a' : r3 > .2 ? '#d8b868' : null; if (hc) { ctx.fillStyle = hc; ctx.beginPath(); ctx.arc(px, top + ph * .08, Math.max(1, pw2 * .21), Math.PI, 0); ctx.fill(); }
        if (r2 > .55 && !rain) { ctx.fillStyle = CROWD_COL[(Math.floor(r * 10) + 3) % 10]; ctx.beginPath(); ctx.ellipse(px, top + ph * .06, pw2 * .24, pw2 * .1, 0, Math.PI, 0); ctx.fill(); ctx.fillRect(px - pw2 * .06, top + ph * .06, pw2 * .3, pw2 * .05); } }
      if (rain && r > .35 && pw2 > 2) { ctx.fillStyle = CROWD_COL[(Math.floor(r * 10) + 5) % 10]; ctx.beginPath(); ctx.ellipse(px, top - pw2 * .1, pw2 * .62, pw2 * .3, 0, Math.PI, 0); ctx.fill(); ctx.fillStyle = '#222'; ctx.fillRect(px - .4, top - pw2 * .1, .8, pw2 * .5); }
    }
  } else if (o.k === 'stand') {
    ctx.fillStyle = '#6c7480'; ctx.fillRect(x - w / 2, y - hh, w, hh); ctx.fillStyle = '#e8ecf0'; ctx.fillRect(x - w / 2 - 1, y - hh - hh * .1, w + 2, hh * .12);
    const rows = 4; for (let rI = 0; rI < rows; rI++) { const ry = y - hh * (.2 + rI * .2); for (let i = 0; i < 26; i++) { const hs = Math.sin(i * 12.9 + rI * 78.2 + o.x) * 43758.5, r = hs - Math.floor(hs); ctx.fillStyle = CROWD_COL[Math.floor(r * 10) % 10]; ctx.fillRect(x - w / 2 + (i + .15) * w / 26, ry - hh * .1, w / 26 * .7, hh * .13); } }
  } else if (o.k === 'tent') {
    ctx.fillStyle = '#f6f6f2'; ctx.beginPath(); ctx.moveTo(x - w / 2, y); ctx.lineTo(x - w / 2, y - hh * .55); ctx.lineTo(x, y - hh); ctx.lineTo(x + w / 2, y - hh * .55); ctx.lineTo(x + w / 2, y); ctx.fill();
    ctx.fillStyle = '#2f6fd8'; ctx.fillRect(x - w / 2, y - hh * .58, w, hh * .1); ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.fillRect(x - w / 2, y - hh * .3, w, hh * .3);
  } else if (o.k === 'club') {
    ctx.fillStyle = '#f4f1e8'; ctx.fillRect(x - w / 2, y - hh * .72, w, hh * .72); ctx.fillStyle = '#3d6a4a'; ctx.beginPath(); ctx.moveTo(x - w * .54, y - hh * .72); ctx.lineTo(x - w * .3, y - hh); ctx.lineTo(x + w * .3, y - hh); ctx.lineTo(x + w * .54, y - hh * .72); ctx.fill();
    ctx.fillStyle = '#fffdf6'; for (let i = 0; i < 9; i++) ctx.fillRect(x - w / 2 + w * (i + .5) / 9 - w * .015, y - hh * .68, w * .03, hh * .68); ctx.fillStyle = '#7ab0d0'; for (let i = 0; i < 6; i++) ctx.fillRect(x - w * .42 + i * w * .15, y - hh * .5, w * .09, hh * .26);
  } else if (o.k === 'azalea') {
    const cols = [['#e8478f', '#ff9ec8'], ['#f4f4f4', '#ffffff'], ['#d63a6a', '#ff7aa8']][o.v % 3];
    ctx.fillStyle = '#2f6a3a'; ctx.beginPath(); ctx.ellipse(x, y - hh * .4, w * .5, hh * .5, 0, 0, 7); ctx.fill();
    for (let i = 0; i < 12; i++) { const hs = Math.sin(i * 91.7 + o.x * 3.3 + o.y) * 43758.5, r = hs - Math.floor(hs), r2 = Math.sin(i * 33.1 + o.y) * 4375.5 % 1; ctx.fillStyle = i % 2 ? cols[0] : cols[1]; ctx.beginPath(); ctx.arc(x + (r - .5) * w * .8, y - hh * (.15 + Math.abs(r2) * .7), Math.max(1, w * .08), 0, 7); ctx.fill(); }
  }
  if (fog > .06) { ctx.globalAlpha = Math.min(.9, fog * .9); ctx.fillStyle = hz; ctx.fillRect(x - w / 2 - 1, y - hh * 1.1, w + 2, hh * 1.1 + 1); ctx.globalAlpha = 1; }
}

// ---------------- settings ----------------
const SET = store.get('sg2:set', {});
S.flyOn = SET.flyOn ?? true; S.golferOn = SET.golferOn ?? false; S.lefty = SET.lefty ?? false; S.realTime = SET.realTime ?? false; S.vol = SET.vol ?? 1; S.sens = SET.sens ?? 1; S.grassMul = SET.grassMul ?? 1; S.resMul = SET.resMul ?? 1; S.assist = SET.assist ?? 1; S.sound = SET.sound ?? true; S.quality = SET.quality ?? 0; S.mode = SET.mode || 'stroke'; S.course = SET.course ?? 0; S.nHoles = SET.nHoles || 9; S.cpu = SET.cpu ?? 1; if (SET.diff) Object.assign(DIFF, SET.diff); S.wxSel = SET.wxSel ?? 0; S.tmSel = SET.tmSel ?? 0;
let DIFFBK = null;
const saveSet = () => store.set('sg2:set', { flyOn: S.flyOn, golferOn: S.golferOn, lefty: S.lefty, realTime: S.realTime, vol: S.vol, sens: S.sens, grassMul: S.grassMul, resMul: S.resMul, name: SET.name, pid: SET.pid, did: SET.did, assist: S.assist, sound: S.sound, quality: S.quality, mode: S.mode, course: S.course, nHoles: S.nHoles, cpu: S.cpu, wxSel: S.wxSel, tmSel: S.tmSel, diff: { ...(DIFFBK || DIFF) } });

const isRnd = m => m === 'stroke' || m === 'match' || m === 'tour';
const MODES = [
  { id: 'stroke', name: 'Stroke Play', icon: '⛳', blurb: 'Play the round. Lowest score wins.' },
  { id: 'match', name: 'Match Play', icon: '🆚', blurb: 'Beat the CPU hole by hole.' },
  { id: 'ctp', name: 'Closest to Pin', icon: '🎯', blurb: '5 approach shots. Points for proximity.' },
  { id: 'drive', name: 'Long Drive', icon: '🚀', blurb: '5 drives. Keep it in the fairway.' },
  { id: 'tour', name: 'Tournament', icon: '🏆', blurb: '18 holes on a famous venue vs a live leaderboard.' },
  { id: 'range', name: 'Driving Range', icon: '🏌️', blurb: 'Practice with every club. No score.' },
];

