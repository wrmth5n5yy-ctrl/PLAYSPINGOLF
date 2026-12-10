// ---------------- 3D drawing ----------------
let HAZE = [214, 232, 240], TH = COURSES[0].th, SPR = [], OUT32 = 0xff3f8a3d, SEA32 = 0xffb8822a;
const hex32 = hx => { const n = parseInt(hx.slice(1), 16); return (0xff000000 | ((n & 255) << 16) | (n & 0xff00) | (n >> 16)) >>> 0; };
const mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const rgbs = c => `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`;
// ---- look: sky / haze / light tint from theme + weather + time of day ----
let LK = null, lookKey = '', MTS = [];
function buildLook(th, wx, tm) {
  const sky0 = (tm.sky || th.sky).map(rgbOf), haze0 = tm.haze || th.haze;
  const gray = a => { const l = (a[0] + a[1] + a[2]) / 3; return [l * .92 + 22, l * .96 + 26, l * 1.0 + 30]; };
  const dk = wx.dark, cov = wx.cover, dim = 1 - dk * .55;
  const sky = sky0.map(c => mix3(c, gray(c), cov * .72).map(v => v * dim));
  let haze = mix3(haze0, gray(haze0), cov * .55).map(v => v * (1 - dk * .45)); if (wx.snow) haze = mix3(haze, [232, 239, 248].map(v => v * (tm.night ? .5 : tm.glow ? .85 : 1)), .75);
  let tint = tm.tint.map(v => v * (1 - dk * .42)); const av = (tint[0] + tint[1] + tint[2]) / 3; tint = tint.map(v => v + (av - v) * cov * .3);
  tint = tint.map(v => v * (1 - wx.wet * .12));
  const sunVis = Math.pow(1 - cov, 1.3);
  return { th, wx, tm, sky, haze, tint, fogD: th.fogD * wx.fog * tm.fogM, sunVis, snowG: 0, cover: cov, dark: dk, night: tm.night, glow: tm.glow, wet: wx.wet };
}
function applyLook(th, wxId, tmId) {
  const wx = WX[wxId] || WX.clear, tm = TIMES[tmId] || TIMES.day, key = th.id + '|' + wx.id + '|' + tm.id;
  if (key === lookKey && SPR.length) return;
  lookKey = key; TH = th; LK = buildLook(th, wx, tm); HAZE = LK.haze.map(v => v | 0); OUT32 = hex32(th.rough); SEA32 = hex32(th.seaC[0]);
  SPR = buildSprites(th.tree); cloudSprites = null; MTS = buildMountains(th, LK); S.wx = wx.id; S.tm = tm.id; initFX();
}
function setTheme(th) { if (!LK) applyLook(th, 'clear', 'day'); else applyLook(th, S.wx, S.tm); }
// ---- mountain panoramas (one wrap-around strip per layer, baked with lighting) ----
const MW = 3072, MH = 190;
function ridge(N, seed, rough, coarse) {
  const R = rng(seed), a = new Float32Array(N), s0 = N / coarse; for (let i = 0; i < coarse; i++) a[i * s0] = R();
  let amp = .5, step = s0;
  while (step > 1) { const half = step / 2; for (let i = 0; i < N; i += step) { const j = (i + step) % N; a[i + half] = (a[i] + a[j]) / 2 + (R() - .5) * amp * 2; } amp *= rough; step = half; }
  let lo = 1e9, hi = -1e9; for (let i = 0; i < N; i++) { lo = Math.min(lo, a[i]); hi = Math.max(hi, a[i]); }
  for (let i = 0; i < N; i++) a[i] = (a[i] - lo) / (hi - lo);
  return a;
}
function buildMountains(th, L) {
  const m = th.mt, out = [], hz = L.haze, lit = L.tint, sa = -Math.PI / 2; let tlc = null;
  if (m.kind !== 'mesa' && th.id !== 'cliffs') {
    const cv = document.createElement('canvas'); cv.width = MW; cv.height = 46; const g = cv.getContext('2d'), R = rng(77 + th.id.length), tc = mix3(rgbOf(th.tree.cols[0][1]), L.haze, .38 + L.cover * .12 + Math.max(0, 1 - L.fogD / th.fogD) * .4);
    for (let x = 0; x < MW; x += 3) { const hh = 12 + R() * 14 + Math.sin(x * .011) * 5 + (R() < .12 ? 8 : 0); g.fillStyle = rgbs(mix3(tc, [0, 0, 0], .1 + R() * .18).map((v, i) => v * Math.min(1, L.tint[i]))); g.beginPath(); g.ellipse(x, 46 - hh * .55, 4.5 + R() * 3, hh * .62, 0, 0, 7); g.fill(); }
    g.fillStyle = rgbs(tc.map((v, i) => v * Math.min(1, L.tint[i]) * .88)); g.fillRect(0, 36, MW, 10);
    if (L.snowG || th.id === 'alpine' || th.id === 'northpole') { g.globalCompositeOperation = 'source-atop'; const sg = g.createLinearGradient(0, 0, 0, 30); sg.addColorStop(0, L.wx.snow ? 'rgba(245,250,255,.75)' : 'rgba(0,0,0,0)'); sg.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = sg; g.fillRect(0, 0, MW, 46); }
    tlc = cv;
  }
  for (let li = 0; li < 3; li++) {
    const cv = document.createElement('canvas'); cv.width = MW; cv.height = MH; const g = cv.getContext('2d'), im = g.createImageData(MW, MH), d = new Uint32Array(im.data.buffer);
    const seed = 100 + li * 17 + th.id.length * 31 + th.id.charCodeAt(0), A = ridge(MW, seed, m.rough[li], 6), hp = new Float32Array(MW);
    let mx = 0;
    for (let x = 0; x < MW; x++) { let v = Math.pow(A[x], m.pow[li]); if (m.kind === 'mesa') { const p = m.plateau[li], u = Math.min(A[x], p) / p; v = .06 + Math.min(1, Math.max(0, (u - .3) * 2.4)) * .94; } hp[x] = v * m.amp[li] * MH; }
    for (let pass = 0; pass < (m.kind === 'mesa' ? 1 : 3); pass++) { const cp = hp.slice(); for (let x = 0; x < MW; x++) hp[x] = (cp[(x - 2 + MW) % MW] + cp[(x - 1 + MW) % MW] + cp[x] + cp[(x + 1) % MW] + cp[(x + 2) % MW]) / 5; }
    for (let x = 0; x < MW; x++) mx = Math.max(mx, hp[x]);
    // smooth mesa/plateau a bit so cliffs stay vertical but tops flat
    const rock = rgbOf(m.rock[li]), forest = rgbOf(m.forest), snowC = [244, 248, 255], hazeA = [.4, .24, .1][li] + L.cover * .15 + Math.max(0, 1 - L.fogD / th.fogD) * .6;
    for (let x = 0; x < MW; x++) {
      const phi = x / MW * 2 * Math.PI - Math.PI, xs = (x + 1) % MW, xp = (x - 1 + MW) % MW, slope = (hp[(x + 9) % MW] - hp[(x - 9 + MW) % MW]) / 18, face = Math.sin(phi - sa);
      const top = Math.max(0, MH - hp[x]) | 0;
      for (let y = top; y < MH; y++) {
        const hgt = MH - y, e = hgt / Math.max(8, mx), depth = (y - top) / Math.max(1, hp[x]);
        let hh2 = Math.imul(x >> 1, 374761393) + Math.imul(y >> 1, 668265263); hh2 = Math.imul(hh2 ^ (hh2 >>> 13), 1274126177); let nz = ((hh2 ^ (hh2 >>> 16)) >>> 24); nz = (nz - 128) / 128;
        const stripe = Math.sin(y * .33 + Math.sin(x * .04) * 5 + li) * .5;
        let L0 = .66 + slope * .1 * face * 3.2 + .12 * Math.cos(phi - sa) - depth * .05 + nz * .05 + stripe * .06; L0 = Math.max(.3, Math.min(1.25, L0));
        let c = rock;
        if (e < m.tl) { const f = Math.min(1, (m.tl - e) / (m.tl * .5)); c = mix3(rock, forest, Math.min(1, f * 1.2 + nz * .15)); }
        const sl = m.snow[li];
        if (sl < 5 && e > sl - .04 + nz * .06 + Math.abs(slope) * .02) { const f = Math.min(1, (e - sl + .04) * 9); c = mix3(c, snowC, f); }
        let r = c[0] * L0 * lit[0], gg = c[1] * L0 * lit[1], b = c[2] * L0 * lit[2];
        const hzf = Math.min(.92, hazeA + (1 - e) * .08 + (depth < .06 ? .05 : 0) + (e < .14 ? (.14 - e) * 1.8 : 0));
        r += (hz[0] - r) * hzf; gg += (hz[1] - gg) * hzf; b += (hz[2] - b) * hzf;
        const al = y === top ? 190 : 255;
        d[y * MW + x] = (al << 24) | ((b > 255 ? 255 : b < 0 ? 0 : b | 0) << 16) | ((gg > 255 ? 255 : gg < 0 ? 0 : gg | 0) << 8) | (r > 255 ? 255 : r < 0 ? 0 : r | 0);
      }
    }
    g.putImageData(im, 0, 0); out.push(cv);
  }
  if (tlc) out.push(tlc);
  return out;
}
// ---- weather particles & lightning ----
const FX = { leaves: [], drops: [], flakes: [], bolt: null, flash: 0, nextBolt: 4, thunderAt: -1, stars: [] };
function initFX() {
  FX.drops = []; FX.flakes = []; FX.bolt = null; FX.flash = 0; FX.nextBolt = 3 + Math.random() * 6; FX.thunderAt = -1;
  const R = rng(5); FX.stars = Array.from({ length: 90 }, () => ({ a: R() * 6.28 - 3.14, e: .06 + R() * .55, s: .6 + R() * 1.3, t: R() * 6 }));
  const n = LK.wx.rain ? Math.round(80 + LK.wx.rain * 240) : 0; for (let i = 0; i < n; i++) FX.drops.push({ x: Math.random(), y: Math.random(), z: .5 + Math.random() });
  FX.leaves = []; if (TH.id === 'autumn' && !LK.wx.rain && !LK.wx.snow) for (let i = 0; i < 40; i++) FX.leaves.push({ x: Math.random(), y: Math.random(), z: .6 + Math.random() * 1.1, ph: Math.random() * 6.28, r: Math.random() * 6, c: ['#e8742c', '#f0a43c', '#c8501c', '#e8c84c'][i & 3] });
  const m = LK.wx.snow ? 190 : 0; for (let i = 0; i < m; i++) FX.flakes.push({ x: Math.random(), y: Math.random(), z: .4 + Math.random() * 1.1, ph: Math.random() * 6.28 });
}
function drawGrade(dt) {
  const F = Fx(), tm = LK.tm, sa = angWrap(-Math.PI / 2 - V.yaw), yH = CYv() - F * Math.tan(V.pitch);
  if (!(G3.on && document.body.classList.contains('g3')) && LK.sunVis > .2 && tm.sunEl > -.02 && Math.abs(sa) < .9) {
    const sx = W / 2 + F * Math.tan(sa), sy = yH - F * Math.tan(tm.sunEl) / Math.cos(sa), a = LK.sunVis * (1 - Math.abs(sa) / .9) * (tm.id === 'sunset' ? .5 : .32);
    ctx.globalCompositeOperation = 'lighter'; const rr = Math.max(W, H) * .9, g = ctx.createRadialGradient(sx, sy, 0, sx, sy, rr); g.addColorStop(0, `rgba(${tm.sunCol},${a})`); g.addColorStop(.25, `rgba(${tm.sunCol},${a * .25})`); g.addColorStop(1, `rgba(${tm.sunCol},0)`); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    if (tm.id !== 'dusk') { for (const [k, r, al] of [[.35, 26, .10], [.62, 14, .12], [.9, 40, .07]]) { const lx = sx + (W / 2 - sx) * k * 1.6, ly = sy + (CYv() - sy) * k * 1.6; ctx.fillStyle = `rgba(${tm.sunCol},${al * a * 3})`; ctx.beginPath(); ctx.arc(lx, ly, r, 0, 7); ctx.fill(); } }
    ctx.globalCompositeOperation = 'source-over';
  }
  const v = ctx.createRadialGradient(W / 2, H * .46, Math.min(W, H) * .42, W / 2, H * .5, Math.max(W, H) * .78); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, `rgba(${LK.night ? '6,8,26' : '8,16,12'},${.30 + LK.night * .15})`); ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
}
function drawWeatherFX(dt) {
  if (!LK) return; const wx = LK.wx, t = S.time; drawGrade(dt);
  if (FX.leaves.length) { for (const f of FX.leaves) { f.y += dt * (.05 + f.z * .06); f.x += dt * (Math.sin(t * .8 + f.ph) * .05 + .012) * f.z; f.r += dt * 2 * f.z; if (f.y > 1.04) { f.y = -.04; f.x = Math.random(); } if (f.x > 1.04) f.x = -.04; ctx.save(); ctx.translate(f.x * W, f.y * H); ctx.rotate(f.r); ctx.fillStyle = f.c; ctx.beginPath(); ctx.ellipse(0, 0, 3.2 * f.z, 1.7 * f.z, 0, 0, 7); ctx.fill(); ctx.restore(); } }
  if (LK.dark > .3) { ctx.fillStyle = `rgba(8,14,30,${(LK.dark - .3) * .28})`; ctx.fillRect(0, 0, W, H); }
  const rc = S.wind.x * Math.cos(V.yaw) - S.wind.y * Math.sin(V.yaw);
  if (FX.drops.length) {
    const slant = clamp(rc * 7, -90, 90); ctx.lineWidth = 1.1; ctx.strokeStyle = 'rgba(205,220,240,.38)'; ctx.beginPath();
    for (const d of FX.drops) {
      d.y += dt * (1.4 + d.z * .9); d.x += dt * slant / W * d.z; if (d.y > 1.05) { d.y -= 1.1; d.x = Math.random(); } if (d.x < -.05) d.x += 1.1; if (d.x > 1.05) d.x -= 1.1;
      const x = d.x * W, y = d.y * H, l = 13 + 14 * d.z; ctx.moveTo(x, y); ctx.lineTo(x - slant * .018 * d.z, y - l * d.z);
    }
    ctx.stroke();
  }
  if (FX.flakes.length) {
    ctx.fillStyle = 'rgba(255,255,255,.88)';
    for (const f of FX.flakes) {
      f.y += dt * (.07 + f.z * .09); f.x += dt * (Math.sin(t * .9 + f.ph) * .02 + rc * .0016) * f.z; if (f.y > 1.03) { f.y -= 1.06; f.x = Math.random(); } if (f.x < -.03) f.x += 1.06; if (f.x > 1.03) f.x -= 1.06;
      ctx.beginPath(); ctx.arc(f.x * W, f.y * H, .8 + f.z * 1.5, 0, 7); ctx.fill();
    }
  }
  if (wx.bolt && !S.menu) {
    FX.nextBolt -= dt;
    if (FX.nextBolt <= 0) {
      FX.nextBolt = 5 + Math.random() * 11; FX.flash = 1; FX.thunderAt = t + .5 + Math.random() * 1.6;
      const F = Fx(), yH = CYv() - F * Math.tan(V.pitch), pts = []; let x = W * (.15 + Math.random() * .7), y = 0; pts.push([x, y]);
      while (y < yH - 4) { y += 14 + Math.random() * 26; x += (Math.random() - .5) * 46; pts.push([x, y]); } FX.bolt = { pts, life: .28 };
    }
    if (FX.thunderAt > 0 && t >= FX.thunderAt) { FX.thunderAt = -1; if (S.sound) sfx.thunder(); }
  }
  if (FX.flash > 0) { ctx.fillStyle = `rgba(225,232,255,${FX.flash * .55})`; ctx.fillRect(0, 0, W, H); FX.flash = Math.max(0, FX.flash - dt * 3.2); }
  if (FX.bolt) {
    const b = FX.bolt; b.life -= dt; if (b.life <= 0) FX.bolt = null; else {
      ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(190,205,255,.35)'; ctx.lineWidth = 7; ctx.beginPath(); b.pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,.95)'; ctx.lineWidth = 2.2; ctx.stroke();
    }
  }
}
function tintCanvas(c, tint) {
  const g = c.getContext('2d'), tmp = document.createElement('canvas'); tmp.width = c.width; tmp.height = c.height; tmp.getContext('2d').drawImage(c, 0, 0);
  g.globalCompositeOperation = 'multiply'; g.fillStyle = `rgb(${tint.map(v => Math.max(0, Math.min(255, v * 255 | 0)))})`; g.fillRect(0, 0, c.width, c.height);
  g.globalCompositeOperation = 'destination-in'; g.drawImage(tmp, 0, 0); g.globalCompositeOperation = 'source-over'; return c;
}
function dressSprite(c) {
  tintCanvas(c, LK.tint.map(v => Math.min(1, v)));
  if (LK.snowG) { const g = c.getContext('2d'); g.globalCompositeOperation = 'source-atop'; const gr = g.createLinearGradient(0, 0, 0, c.height); gr.addColorStop(0, 'rgba(250,252,255,.9)'); gr.addColorStop(.45, 'rgba(250,252,255,.5)'); gr.addColorStop(.72, 'rgba(250,252,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, c.width, c.height); g.globalCompositeOperation = 'source-over'; }
  return c;
}
let cloudSprites = null;
function mkClouds() {
  cloudSprites = [0, 1, 2, 3].map(v => { const c = document.createElement('canvas'); c.width = 260; c.height = 110; const g = c.getContext('2d'), R = rng(300 + v);
    for (let i = 0; i < 16; i++) { const x = 40 + R() * 180, y = 52 + (R() - .5) * 22 - Math.sin(x / 260 * 3.14) * 18, r = 20 + R() * 24; const gr = g.createRadialGradient(x - r * .2, y - r * .35, r * .1, x, y, r); gr.addColorStop(0, 'rgba(255,255,255,.95)'); gr.addColorStop(.7, 'rgba(235,240,248,.7)'); gr.addColorStop(1, 'rgba(210,218,232,0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
    g.globalCompositeOperation = 'source-atop'; const sh = g.createLinearGradient(0, 30, 0, 100); sh.addColorStop(0, 'rgba(255,255,255,0)'); sh.addColorStop(1, 'rgba(120,135,165,.55)'); g.fillStyle = sh; g.fillRect(0, 0, 260, 110); return tintCanvas(c, LK.tint.map(v => Math.min(1, v * 1.02))); });
}
function drawSky(t, yH) {
  if (!LK) applyLook(TH, 'clear', 'day');
  const F = Fx(), top = Math.min(0, yH - F * 1.7), sk = LK.sky;
  const g = ctx.createLinearGradient(0, top, 0, yH); g.addColorStop(0, rgbs(sk[0])); g.addColorStop(.55, rgbs(sk[1])); g.addColorStop(1, rgbs(sk[2]));
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, Math.max(0, yH) + 2);
  if (LK.night > .01) { for (const s of FX.stars) { const d = angWrap(s.a - V.yaw); if (Math.abs(d) > 1.2) continue; ctx.fillStyle = `rgba(255,255,255,${LK.night * (.35 + .35 * Math.sin(t * 1.3 + s.t)) * (1 - LK.cover)})`; ctx.fillRect(W / 2 + F * Math.tan(d), yH - F * Math.tan(s.e), s.s, s.s); } }
  // sun / glow
  const tm = LK.tm, sa = angWrap(-Math.PI / 2 - V.yaw), sc = tm.sunCol;
  if (Math.abs(sa) < 1.4) {
    const sx = W / 2 + F * Math.tan(sa), sy = yH - F * Math.tan(tm.sunEl) / Math.cos(sa), vis = Math.max(.12, LK.sunVis), rad = 150 + LK.glow * 220;
    const rg = ctx.createRadialGradient(sx, sy, 2, sx, sy, rad); rg.addColorStop(0, `rgba(${sc},${.9 * vis})`); rg.addColorStop(.12, `rgba(${sc},${.5 * vis})`); rg.addColorStop(1, `rgba(${sc},0)`);
    ctx.fillStyle = rg; ctx.fillRect(sx - rad, sy - rad, rad * 2, rad * 2);
    if (LK.sunVis > .15 && tm.sunEl > -.02) { ctx.fillStyle = `rgba(255,255,245,${Math.min(1, LK.sunVis * 1.3)})`; ctx.beginPath(); ctx.arc(sx, sy, 16 + LK.glow * 5, 0, 7); ctx.fill(); }
  }
  // clouds
  if (!cloudSprites) mkClouds();
  const drift = t * (.004 + S.mph * .00025) * (S.wind.x >= 0 ? 1 : -1), n = 6 + Math.round(LK.cover * 16), ca = Math.min(1, .45 + LK.cover * .6);
  const cl = LK.tint, tintC = `rgb(${Math.min(255, cl[0] * 235) | 0},${Math.min(255, cl[1] * 235) | 0},${Math.min(255, cl[2] * 235) | 0})`;
  ctx.save(); ctx.globalAlpha = ca;
  for (let i = 0; i < n; i++) {
    const az = i * 2.399 + drift * 4, el = .1 + ((i * 37) % 19) / 19 * .42 + LK.cover * .05, d = angWrap(az - V.yaw); if (Math.abs(d) > 1.3) continue;
    const sx = W / 2 + F * Math.tan(d), sy = yH - F * Math.tan(el) / Math.cos(d), sz = (150 + ((i * 53) % 90)) * (F / 520) * (.8 + LK.cover * .5), spr = cloudSprites[i & 3];
    ctx.drawImage(spr, sx - sz / 2, sy - sz * .21, sz, sz * .42);
  }
  ctx.restore();
  if (LK.cover > .1) { ctx.globalCompositeOperation = 'multiply'; const og = ctx.createLinearGradient(0, 0, 0, yH); const dv = 255 - LK.dark * 120; og.addColorStop(0, `rgba(${dv - 30},${dv - 24},${dv - 10},${LK.cover * .75})`); og.addColorStop(1, `rgba(255,255,255,0)`); ctx.fillStyle = og; ctx.fillRect(0, 0, W, yH); ctx.globalCompositeOperation = 'source-over'; }
  // mountains: one strip per layer, wrapped around the compass
  const k = F / (MW / (2 * Math.PI)), sw = MW * k, ph = V.yaw + Math.PI;
  for (let li = 0; li < MTS.length; li++) {
    const cvs = MTS[li]; if (!cvs) continue; const hs = cvs.height, tl = cvs.height < 100, off = tl ? 0 : 0;
    let x0 = W / 2 - ph * F; x0 = ((x0 % sw) + sw) % sw - sw; const base = yH + 2 + off;
    for (let x = x0; x < W; x += sw) ctx.drawImage(cvs, 0, 0, MW, hs, x, base - hs * k, sw + 1, hs * k);
  }
  // birds
  if (LK.cover < .7 && LK.night < .6 && !LK.wx.rain) {
    ctx.strokeStyle = `rgba(${LK.tm.id === 'sunset' ? '60,40,50' : '40,50,60'},.7)`; ctx.lineWidth = 1.4; ctx.lineCap = 'round';
    for (let f = 0; f < 2; f++) for (let b = 0; b < 5; b++) {
      const az = (t * (.012 + f * .006) + f * 2.1 + b * .018) % 6.283 - 3.14, d = angWrap(az - V.yaw); if (Math.abs(d) > 1.2) continue;
      const sx = W / 2 + F * Math.tan(d), sy = yH - F * (.2 + f * .09 + Math.sin(t * .3 + b) * .012 + (b % 3) * .008), fl = Math.sin(t * 7 + b * 1.7 + f) * 4, sz = 6 + (b % 3);
      ctx.beginPath(); ctx.moveTo(sx - sz, sy - fl * .4); ctx.quadraticCurveTo(sx - sz * .4, sy - fl, sx, sy); ctx.quadraticCurveTo(sx + sz * .4, sy - fl, sx + sz, sy - fl * .4); ctx.stroke();
    }
  }
  const hg = ctx.createLinearGradient(0, yH - 46, 0, yH + 3); hg.addColorStop(0, `rgba(${HAZE},0)`); hg.addColorStop(1, `rgba(${HAZE},.85)`); ctx.fillStyle = hg; ctx.fillRect(0, yH - 46, W, 49);
}
