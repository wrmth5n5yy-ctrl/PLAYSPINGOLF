// ---------------- audio ----------------
let AC = null;
function ac() { try { if (!AC) AC = new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === 'suspended') AC.resume(); } catch (e) { } return AC; }
function tone(f, d, type = 'sine', vol = .15, f2 = null, delay = 0) {
  if (!S.sound) return; const a = ac(); if (!a) return;
  try { const t = a.currentTime + delay, o = a.createOscillator(), g = a.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(g).connect(a.destination); o.start(t); o.stop(t + d + .02); } catch (e) { }
}
function noise(d, vol = .2, freq = 2000, type = 'bandpass', delay = 0) {
  if (!S.sound) return; const a = ac(); if (!a) return;
  try { const n = Math.floor(a.sampleRate * d), buf = a.createBuffer(1, n, a.sampleRate), ch = buf.getChannelData(0); for (let i = 0; i < n; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const s = a.createBufferSource(); s.buffer = buf; const f = a.createBiquadFilter(); f.type = type; f.frequency.value = freq; const g = a.createGain(); g.gain.value = vol; s.connect(f).connect(g).connect(a.destination); s.start(a.currentTime + delay); } catch (e) { }
}
const rainSnd = {
  src: null, g: null,
  set(level) {
    const a = ac(); if (!a) return;
    if (!this.src) {
      const len = a.sampleRate * 2, buf = a.createBuffer(1, len, a.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      const src = a.createBufferSource(); src.buffer = buf; src.loop = true; const f = a.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 3400; f.Q.value = .45;
      const g = a.createGain(); g.gain.value = 0; src.connect(f); f.connect(g); g.connect(a.destination); src.start(); this.src = src; this.g = g;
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
  cheer: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, .25, 'triangle', .12, null, i * .09)),
  tick: () => tone(1400, .03, 'square', .04),
  perfect: () => tone(1200, .15, 'sine', .12, 1800),
};

