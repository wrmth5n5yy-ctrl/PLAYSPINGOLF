// ---------------- audio ----------------
let AC = null;
// master volume: every sound goes through one gain node (Settings > Volume)
let MASTER = null;
function out() { const a = ac(); if (!a) return null; if (!MASTER) { MASTER = a.createGain(); MASTER.connect(a.destination); } MASTER.gain.value = S.vol == null ? 1 : S.vol; return MASTER; }
function ac() {
  if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return null;
  try {
    if (!AC) AC = new (window.AudioContext || window.webkitAudioContext)();
    if (AC.state === 'suspended' && !ac.pending) {
      ac.pending = AC.resume().catch(() => {}).finally(() => { ac.pending = null; });
    }
  } catch { return null; }
  return AC;
}
function tone(f, d, type = 'sine', vol = .15, f2 = null, delay = 0) {
  if (!S.sound) return; const a = ac(); if (!a) return;
  try { const t = a.currentTime + delay, o = a.createOscillator(), g = a.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(g).connect(out()); o.start(t); o.stop(t + d + .02); } catch (e) { }
}
function noise(d, vol = .2, freq = 2000, type = 'bandpass', delay = 0) {
  if (!S.sound) return; const a = ac(); if (!a) return;
  try { const n = Math.floor(a.sampleRate * d), buf = a.createBuffer(1, n, a.sampleRate), ch = buf.getChannelData(0); for (let i = 0; i < n; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const s = a.createBufferSource(); s.buffer = buf; const f = a.createBiquadFilter(); f.type = type; f.frequency.value = freq; const g = a.createGain(); g.gain.value = vol; s.connect(f).connect(g).connect(out()); s.start(a.currentTime + delay); } catch (e) { }
}
const rainSnd = {
  src: null, g: null,
  set(level) {
    const a = ac(); if (!a) return;
    if (!this.src) {
      const len = a.sampleRate * 2, buf = a.createBuffer(1, len, a.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      const src = a.createBufferSource(); src.buffer = buf; src.loop = true; const f = a.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 3400; f.Q.value = .45;
      const g = a.createGain(); g.gain.value = 0; src.connect(f); f.connect(g); g.connect(out()); src.start(); this.src = src; this.g = g;
    }
    this.g.gain.setTargetAtTime(S.sound && !S.menu ? level * .07 : 0, a.currentTime, .35);
  },
};
const sfx = {
  thunder: () => { noise(1.8, .35, 180, 'lowpass'); noise(2.6, .25, 90, 'lowpass', .25); },
  swing: () => noise(.2, .12, 3500, 'highpass'),
  hit: p => { tone(900, .07, 'square', .12 * (.4 + p), 300); noise(.08, .25, 1800); },
  bounce: v => tone(110, .1, 'sine', clamp(v / 25, .05, .25), 60),
  sand: () => noise(.25, .18, 900, 'lowpass'),
  splash: () => { noise(.6, .3, 700, 'lowpass'); tone(300, .3, 'sine', .1, 80); },
  tree: () => noise(.35, .25, 1200),
  cup: () => { tone(220, .12, 'triangle', .2, 110); tone(1320, .35, 'sine', .15, null, .12); },
  cupRim: () => { tone(520, .06, 'triangle', .18, 340); noise(.05, .1, 2200); },
  cheer: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, .25, 'triangle', .12, null, i * .09)),
  tick: () => tone(1400, .03, 'square', .04),
  perfect: () => tone(1200, .15, 'sine', .12, 1800),
};

// ---- strikes, landings, rolling and course ambience (all synthesised, no audio files) ----
// strike: driver "crack", iron "click" with a turf thump, wedge softer, putter "tock"; a mishit sounds dull
sfx.strike = (club, p, clean) => {
  const id = club && club.id || '7I', dull = clean ? 1 : .55;
  if (club && club.putter) { tone(700, .05, 'triangle', .14 * (.5 + p), 520); noise(.03, .08, 2600); return; }
  if (id === 'DR' || id === '3W') { noise(.06, .32 * dull, clean ? 4200 : 2200, 'highpass'); tone(clean ? 1250 : 700, .05, 'square', .08 * dull, 380); noise(.12, .1, 900, 'lowpass', .02); return; }
  const wedge = id === 'PW' || id === 'SW';
  noise(.05, .26 * dull, clean ? (wedge ? 2400 : 3200) : 1600); tone(wedge ? 760 : 980, .045, 'square', .07 * dull, 320);
  noise(.16, wedge ? .2 : .14, 500, 'lowpass', .03); // turf
};
// landing sound by surface
sfx.land = (sf, v) => {
  const k = clamp(v / 22, .15, 1);
  if (sf === 'green') { tone(160, .07, 'sine', .14 * k, 90); noise(.05, .06 * k, 1400, 'lowpass'); }
  else if (sf === 'rough') { noise(.18, .16 * k, 700, 'lowpass'); }
  else if (sf === 'sand') { noise(.3, .2 * k, 850, 'lowpass'); }
  else { tone(120, .09, 'sine', .2 * k, 65); noise(.08, .1 * k, 1100, 'lowpass'); } // fairway, fringe, tee
};
// rolling: a soft looped noise whose level and tone follow the ball's speed and the surface
const rollSnd = {
  src: null, g: null, f: null,
  set(speed, sf) {
    const a = ac(); if (!a || !S.sound) { if (this.g) this.g.gain.value = 0; return; }
    if (!this.src) {
      const len = a.sampleRate * 2, buf = a.createBuffer(1, len, a.sampleRate), d = buf.getChannelData(0); let last = 0; for (let i = 0; i < len; i++) { last = last * .97 + (Math.random() * 2 - 1) * .03; d[i] = last * 6; }
      const src = a.createBufferSource(); src.buffer = buf; src.loop = true; const f = a.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 600;
      const g = a.createGain(); g.gain.value = 0; src.connect(f); f.connect(g); g.connect(out()); src.start(); this.src = src; this.g = g; this.f = f;
    }
    const lvl = speed <= 0 ? 0 : clamp(speed / 14, 0, 1) * (sf === 'green' ? .5 : sf === 'rough' ? .35 : .28);
    this.f.frequency.setTargetAtTime(sf === 'green' ? 900 : sf === 'rough' ? 1800 : 650, a.currentTime, .05);
    this.g.gain.setTargetAtTime(lvl, a.currentTime, .06);
  },
};
// ambience: wind that follows the wind speed, birdsong in fair weather, lapping water near ponds
const ambSnd = {
  src: null, g: null, f: null, wg: null, birdT: 2,
  update(dt) {
    const a = AC; if (!a || a.state !== 'running') return;
    const on = S.sound && S.hole && (!S.menu || (typeof FE !== 'undefined' && FE.amb));
    if (!this.src) {
      const len = a.sampleRate * 3, buf = a.createBuffer(1, len, a.sampleRate), d = buf.getChannelData(0); let l = 0; for (let i = 0; i < len; i++) { l = l * .995 + (Math.random() * 2 - 1) * .05; d[i] = l * 3; }
      const src = a.createBufferSource(); src.buffer = buf; src.loop = true;
      const f = a.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 420; f.Q.value = .7; const g = a.createGain(); g.gain.value = 0;
      const wf = a.createBiquadFilter(); wf.type = 'bandpass'; wf.frequency.value = 1300; wf.Q.value = 2; const wg = a.createGain(); wg.gain.value = 0;
      src.connect(f); f.connect(g); g.connect(out()); src.connect(wf); wf.connect(wg); wg.connect(out()); src.start(); Object.assign(this, { src, g, f, wg });
    }
    const mph = S.mph || 0, wet = LK && LK.wx ? LK.wx.rain || 0 : 0;
    this.g.gain.setTargetAtTime(on ? clamp(.012 + mph * .0045, 0, .1) : 0, a.currentTime, .8);
    this.f.frequency.setTargetAtTime(300 + mph * 22, a.currentTime, .8);
    let wd = 1e9; if (S.hole) for (const w of S.hole.water) wd = Math.min(wd, Math.hypot(w.x - V.x, w.y - V.y) - w.r);
    this.wg.gain.setTargetAtTime(on ? clamp(1 - wd / 45, 0, 1) * .05 : 0, a.currentTime, .6);
    this.birdT -= dt;
    if (on && this.birdT <= 0) {
      this.birdT = 2.5 + Math.random() * 6;
      const night = LK && LK.tm && (LK.tm.id === 'dusk'), calm = mph < 14 && !wet && !(LK && LK.wx && LK.wx.snow);
      if (calm && !night) { const f0 = 2600 + Math.random() * 1800, n = 2 + (Math.random() * 4 | 0); for (let i = 0; i < n; i++) tone(f0 * (1 + (Math.random() - .5) * .2), .07 + Math.random() * .05, 'sine', .018, f0 * (1.25 + Math.random() * .3), i * (.09 + Math.random() * .05)); }
    }
  },
};
