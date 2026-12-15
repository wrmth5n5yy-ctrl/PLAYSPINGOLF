// ---------------- music ----------------
// Plays soundtrack files from /music/ (made with ACE-Step 1.5, see docs/MUSIC.md) listed in /music/tracks.json:
//   { "menu": ["menu.mp3"], "round": ["round-1.mp3"], "meadow": ["meadow.mp3"], "xmas": ["xmas.mp3"], ... }
// Keys: "menu", "xmas" (December menu and the holiday course), any course id ("meadow", "sawgrass"...), "tour"
// (tournament courses), "round" (any other course). The most specific key that has tracks wins.
// With no files for the menu, a quiet built-in theme plays there instead; rounds without files stay music-free
// (the course ambience carries them). Settings > Music sets the level; Sound off silences it too.
const MUSIC_LV = [0, .2, .4, .7];
const MUS = {
  list: null, ctx: '', cur: null, gain: null, tm: 0, gen: null,
  async load() {
    if (this.list) return; this.list = {};
    try { const r = await fetch('/music/tracks.json', { cache: 'no-cache' }); if (r.ok) { const j = await r.json(); if (j && typeof j === 'object') this.list = j; } } catch (e) { }
  },
  bus() {
    const a = AC; if (!a) return null;
    if (!this.gain) { this.gain = a.createGain(); this.gain.gain.value = 0; this.gain.connect(out()); }
    return this.gain;
  },
  level() { return S.sound ? MUSIC_LV[S.music == null ? 1 : S.music] || 0 : 0; },
  // which list of tracks fits what the player is doing now
  pick() {
    const L = this.list || {}, has = k => Array.isArray(L[k]) && L[k].length ? k : null, dec = new Date().getMonth() === 11;
    if (S.menu) return (dec && has('xmas')) || has('menu') || 'gen';
    const c = COURSES[S.course] || {};
    return has(c.id) || (c.xmas && has('xmas')) || (c.tour && has('tour')) || has('round') || '';
  },
  play(key) {
    const a = AC, bus = this.bus(); if (!a || !bus) return;
    const old = this.cur; this.cur = null;
    if (old) { old.g.gain.setTargetAtTime(0, a.currentTime, .6); setTimeout(() => { try { old.el.pause(); old.src.disconnect(); } catch (e) { } }, 2500); }
    if (key === 'gen' || !key) { if (this.gen) this.gen.on = key === 'gen'; if (key === 'gen') this.genStart(); return; }
    if (this.gen) this.gen.on = false;
    const files = this.list[key], f = files[(Math.random() * files.length) | 0];
    try {
      const el = new Audio(); el.src = '/music/' + encodeURIComponent(f); el.loop = files.length === 1; el.preload = 'auto';
      const src = a.createMediaElementSource(el), g = a.createGain(); g.gain.value = 0; src.connect(g); g.connect(bus);
      g.gain.setTargetAtTime(1, a.currentTime, .8);
      el.onended = () => { if (this.cur && this.cur.el === el) { this.ctx = ''; } }; // next update picks another track
      el.onerror = () => { const l = this.list[key]; if (l) { const i = l.indexOf(f); if (i >= 0) l.splice(i, 1); } if (this.cur && this.cur.el === el) this.ctx = ''; };
      el.play().catch(() => { this.ctx = ''; });
      this.cur = { el, src, g, key };
    } catch (e) { }
  },
  update(dt) {
    const a = AC; if (!a || a.state !== 'running') return;
    if (!this.list) { this.load(); return; }
    const bus = this.bus(); if (!bus) return;
    const hidden = document.hidden, lv = hidden ? 0 : this.level() * (S.menu ? 1 : .6); // a touch quieter during play
    bus.gain.setTargetAtTime(lv, a.currentTime, .4);
    this.tm -= dt; if (this.tm > 0) return; this.tm = .5;
    const key = lv > 0 ? this.pick() : '';
    if (key !== this.ctx) { this.ctx = key; this.play(key); }
    if (this.gen && this.gen.on) this.genTick();
    if (this.cur && this.cur.el.paused && lv > 0 && !hidden) this.cur.el.play().catch(() => { });
  },
  // ---- built-in menu theme: soft electric-piano chords, a slow bass and a sparse pentatonic melody ----
  genStart() {
    if (!this.gen) this.gen = { on: true, t: 0, bar: 0 };
    this.gen.on = true; this.gen.t = Math.max(this.gen.t, AC.currentTime + .1);
  },
  genNote(f, t, d, v, type, cut) {
    const a = AC, o = a.createOscillator(), g = a.createGain(), lp = a.createBiquadFilter();
    o.type = type; o.frequency.value = f; lp.type = 'lowpass'; lp.frequency.value = cut;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .04); g.gain.exponentialRampToValueAtTime(.0008, t + d);
    o.connect(lp); lp.connect(g); g.connect(this.gain); o.start(t); o.stop(t + d + .05);
  },
  genTick() {
    const a = AC, G = this.gen, beat = 60 / 84, barLen = beat * 4;
    // Fmaj7, Dm9, Bbmaj7, C6/9 in MIDI notes
    const CH = [[53, 57, 60, 64], [50, 57, 60, 64], [46, 53, 57, 62], [48, 55, 57, 62]], hz = m => 440 * Math.pow(2, (m - 69) / 12);
    const PENT = [65, 67, 69, 72, 74, 77];
    while (G.t < a.currentTime + 1.2) {
      const c = CH[G.bar % 4], t = G.t;
      c.forEach((m, i) => { this.genNote(hz(m), t + i * .012, barLen * .95, .028, 'triangle', 1800); this.genNote(hz(m) * 2.001, t + i * .012, 1.2, .006, 'sine', 3000); });
      this.genNote(hz(c[0] - 12), t, beat * 1.9, .05, 'sine', 400); this.genNote(hz(c[0] - 12), t + beat * 2, beat * 1.9, .04, 'sine', 400);
      const r = mulb(G.bar * 31 + 7); // the same tune every time round the loop of 8 bars
      for (let s = 0; s < 8; s++) if (r() < (s % 2 ? .18 : .4)) this.genNote(hz(PENT[(r() * PENT.length) | 0]), t + s * beat / 2, beat * 1.4, .022, 'sine', 2600);
      G.bar = (G.bar + 1) % 8; G.t += barLen;
    }
  },
};
