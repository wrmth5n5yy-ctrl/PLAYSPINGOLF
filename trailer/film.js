// film.js · "Shape It", a Play Spin Golf trailer as silkscreen travel prints. 96 BPM 4/4 (beat .625 s, bar 2.5 s), 33.75 s.
// The accent ink (ball orange) is the thread: the ball, each shot route stamped dash by dash, the flags, the final title.
import { makeTextures, squeegee, wipeRegion, wipeFront, ink, rectPath, circlePath, clamp, lerp, hash, inkFinish, paperSheet } from './engine/silk.js';
import { drawArt, drawRoute, routeDash, panelBoxes, pickInk, DASHES, PANEL, AW, AH, FONT_D, FONT_T } from './engine/poster.js';
import { meadow, cliffs, northpole, bez } from './engine/scenes.js';

export const BPM = 96, B = 60 / BPM, BAR = 4 * B, DUR = 33.75;
const W = 1920, H = 1080;
const ss = t => { t = clamp(t); return t * t * (3 - 2 * t); };
const eio = t => { t = clamp(t); return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
const eo = t => 1 - Math.pow(1 - clamp(t), 3);
const seg = (t, a, b) => clamp((t - a) / (b - a));

export const PAPER = '#F3EAD8';
const ACC = '#E2582A';                         // protected accent: the ball
const PAL = {
  meadow: { sky1: '#F6E2B0', sky2: '#9DC6D3', far: '#93AC8C', mid: '#3E7547', near: '#1C3328', acc: ACC, glow: '#C7DA86', lit: '#6E9A54' },
  cliffs: { sky1: '#F7D9A0', sky2: '#D9707A', far: '#8C7298', mid: '#55704A', near: '#1E2433', acc: ACC, glow: '#B9CF7E' },
  north: { sky1: '#34437A', sky2: '#1E2752', far: '#7286B0', mid: '#24485A', near: '#111A2C', acc: ACC, acc2: '#C93A4E', glow: '#F2C14E' },
};
const SC = { meadow: meadow(4), cliffs: cliffs(9), north: northpole(12) };

// ---------------- timeline (film clock) ----------------
const HOOK = { ball: [.3, .4], title: [1.25, .4] };
const P1 = { sky1: [4.375, .3], sky2: [4.6875, .3], far: [5.0, .3], mid: [5.3125, .3], fair: [5.625, .3], near: [5.9375, .3], lit: [6.09, .2], acc: [6.25, .2],
  header: [6.5625, .32], route: 6.875, panel: [8.9, .3], label: [9.06, .2], big: [9.22, .22], small: [9.375, .2] };
const WIPE = 12.5;
const P2 = { sky1: [12.5, .2], sky2: [12.66, .3], far: [12.81, .2], mid: [12.97, .2], fair: [13.125, .2], near: [13.28, .2], acc: [13.44, .18],
  header: [13.75, .32], route: 14.06, panel: [16.1, .3], label: [16.25, .2], big: [16.4, .22], small: [16.56, .2] };
const SWEEP = [19.375, .55];
const P3 = { header: [20.0, .32], route: 20.3125, panel: [22.5, .3], label: [22.66, .2], big: [22.81, .22], small: [22.97, .2] };
const LOOSE = [25.625, 26.25], SNAP = 26.25, ZOOM = [26.25, 28.125];
const BAN = { sheet: [26.25, 0], icon: [28.125, .3], title: [28.44, .35], line: [28.75, .3], url: [29.06, .3] };
const DSTEP = B / 4;                           // one dash per sixteenth note
const PANELS = {
  meadow: { label: 'GAME MODE', big: ['CAREER'], small: ['ROOKIE TO', 'TOUR PRO'] },
  cliffs: { label: 'EVERY DAY', big: ['DAILY', 'CHALLENGE'], small: ['LIVE', 'LEADERBOARD'] },
  north: { label: 'MULTIPLAYER', big: ['PLAY WITH', 'FRIENDS'], small: ['JOIN WITH', 'A CODE'] },
};
const HEADERS = { meadow: 'MEADOW LINKS', cliffs: 'SEASIDE CLIFFS', north: 'NORTH POLE PINES' };
const HOOKTITLE = { text: 'SHAPE EVERY SHOT', x: 1040, y: 880, size: 56 };
const HOOKBOX = { ball: [990, 930, 100, 110], title: [700, 800, 680, 110] };
const URL = 'playspingolf.nrkhkw2y98.workers.dev';

export const SHOTS = [{ n: 1, t0: 0, t1: 4.3 }, { n: 2, t0: 4.3, t1: WIPE }, { n: 3, t0: WIPE, t1: SWEEP[0] }, { n: 4, t0: SWEEP[0], t1: SNAP }, { n: 5, t0: SNAP, t1: DUR }];

const pr = (t, a) => a ? clamp((t - a[0]) / a[1]) : 0;
const routeK = (t, t0, lag = 0) => clamp((t - t0 - lag) / DSTEP, 0, DASHES + 1);

let ctx, T;
export function setup(canvas) { ctx = canvas.getContext('2d'); T = makeTextures(PAPER, 7); return { dur: DUR, ev: events() }; }

function events() {
  const ev = [], E = (t, type, o = {}) => ev.push({ t: +t.toFixed(3), type, ...o });
  E(HOOK.ball[0], 'pull', { dur: HOOK.ball[1], accent: 1 }); E(HOOK.title[0], 'pull', { dur: HOOK.title[1], text: 1 });
  const pulls = (o, keys, place, quick) => keys.forEach(k => o[k] && E(o[k][0], 'pull', { dur: o[k][1], layer: k, place, quick: quick ? 1 : 0, accent: k === 'acc' ? 1 : 0 }));
  pulls(P1, ['sky1', 'sky2', 'far', 'mid', 'fair', 'near', 'lit', 'acc'], 'meadow');
  E(5.9, 'wake', { place: 'meadow' });
  const info = (o, place, nRoutes = 1) => {
    E(o.header[0], 'header', { place });
    for (let r = 0; r < nRoutes; r++) for (let i = 0; i < DASHES; i++) E(o.route + i * DSTEP + r * .078, 'tick', { i, r });
    for (let r = 0; r < nRoutes; r++) E(o.route + (DASHES + .5) * DSTEP + r * .078, 'land', { r });
    E(o.panel[0], 'panel', { dur: o.panel[1] }); E(o.label[0], 'item', { k: 0 }); E(o.big[0], 'item', { k: 1, accent: 1 }); E(o.small[0], 'item', { k: 2 });
  };
  info(P1, 'meadow');
  E(WIPE, 'wipe', { dur: .3 }); E(WIPE - .25, 'wake', { place: 'cliffs' });
  pulls(P2, ['sky1', 'sky2', 'far', 'mid', 'fair', 'near', 'acc'], 'cliffs', true);
  E(P2.sky2[0], 'fountain', { dur: P2.sky2[1] });
  info(P2, 'cliffs');
  E(SWEEP[0], 'sweep', { dur: SWEEP[1] }); E(SWEEP[0] - .2, 'wake', { place: 'north' });
  info(P3, 'north', 2);
  E(LOOSE[0], 'silence', { dur: LOOSE[1] - LOOSE[0] }); E(LOOSE[0], 'loose', { dur: LOOSE[1] - LOOSE[0] }); E(SNAP, 'snap');
  E(ZOOM[0], 'zoom', { dur: ZOOM[1] - ZOOM[0] }); E(ZOOM[0] + .3, 'wake', { place: 'room' });
  E(BAN.icon[0], 'pull', { dur: BAN.icon[1], accent: 1 }); E(BAN.title[0], 'pull', { dur: BAN.title[1], text: 1 }); E(BAN.line[0], 'item', { k: 0 }); E(BAN.url[0], 'item', { k: 2 });
  E(32.5, 'stamp');
  SHOTS.forEach(s => E(s.t0, 'shot', { n: s.n, t1: s.t1 }));
  ev.sort((a, b) => a.t - b.t);
  return ev;
}

// ---------------- camera in art units, never leaving the print ----------------
function camAt(keys, t) {
  let s = keys[0][2].slice();
  for (const [t0, d, to, kind] of keys) {
    if (t < t0) break;
    const u = d <= 0 ? 1 : seg(t, t0, t0 + d), e = kind === 'lin' ? u : kind === 'eio' ? eio(u) : eo(u);
    s = [lerp(s[0], to[0], e), lerp(s[1], to[1], e), Math.exp(lerp(Math.log(s[2]), Math.log(to[2]), e))];
  }
  const z = Math.max(1, s[2]), hw = W / 2 / z, hh = H / 2 / z;
  return [clamp(s[0], hw, AW - hw), clamp(s[1], hh, AH - hh), z];
}
const K1 = [[0, 0, [1040, 930, 3.2]], [4.3, 2.7, [960, 540, 1.0]], [P1.panel[0] - .4, 3.3, [1500, 560, 1.2], 'eio']];
const K2 = [[WIPE, 0, [960, 540, 1.0]], [WIPE, SWEEP[0] - WIPE + .5, [960, 560, 1.07], 'lin']];
const K3 = [[SWEEP[0], 0, [960, 540, 1.0]], [P3.header[0], 3.4, [930, 600, 1.08], 'eio'], [LOOSE[0] - .6, .8, [960, 540, 1.0], 'eio']];
let CAM = [W / 2, H / 2, 1], OZ = [W / 2, H / 2, 1];     // OZ: screen-space zoom wrapping everything (the wall pull-back)
function screenS() { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.translate(W / 2, H / 2); ctx.scale(OZ[2], OZ[2]); ctx.translate(-OZ[0], -OZ[1]); }
function camS(cx, cy, z) { CAM = [cx, cy, z]; screenS(); ctx.translate(W / 2, H / 2); ctx.scale(z, z); ctx.translate(-cx, -cy); }
const toScreen = (x, y) => { const sx = W / 2 + (x - CAM[0]) * CAM[2], sy = H / 2 + (y - CAM[1]) * CAM[2]; return [W / 2 + (sx - OZ[0]) * OZ[2], H / 2 + (sy - OZ[1]) * OZ[2]]; };

// ---------------- squeegee for the pull in progress (a tilted front across the whole print) ----------------
const BOX = [-300, -300, AW + 600, AH + 600];
function tiltFront(p, angle) {
  const y = wipeFront(BOX, 'down', p, 34), m = new DOMMatrix().translate(AW / 2, AH / 2).rotate(angle * 180 / Math.PI).translate(-AW / 2, -AH / 2);
  const a = m.transformPoint(new DOMPoint(-300, y)), b = m.transformPoint(new DOMPoint(AW + 300, y)), d = m.transformPoint(new DOMPoint(0, 1)), o = m.transformPoint(new DOMPoint(0, 0));
  return { a: [a.x, a.y], b: [b.x, b.y], lead: [d.x - o.x, d.y - o.y] };
}
function blade(p, color, seed) {
  if (p <= 0 || p >= 1) return;
  const f = tiltFront(p, -.08), o = 20;
  squeegee(ctx, [f.a[0] + f.lead[0] * o, f.a[1] + f.lead[1] * o], [f.b[0] + f.lead[0] * o, f.b[1] + f.lead[1] * o], f.lead, { color, seed, roll: p * 40, scale: 1.4, handle: .3, shadow: .16 });
}

// ---------------- one poster, any state ----------------
// o = { prog(pull), header p, routes [k], panel {p, rows}, sep, off }
function poster(key, o) {
  const S = SC[key], pn = PANELS[key];
  drawArt(ctx, S, { pal: PAL[key], T, prog: o.prog, off: o.off, sep: o.sep, seed: key.length * 7 + 1, header: { text: HEADERS[key], p: o.header ?? 1 },
    title: key === 'meadow' ? HOOKTITLE : null, boxes: key === 'meadow' ? HOOKBOX : null, routes: o.routes || S.routes.map(() => DASHES + 1),
    panel: { p: o.panel?.p ?? 1, rows: o.panel?.rows || [1, 1, 1], ...pn }, finish: true });
}
const progOf = (tbl, t, extra = {}) => (k) => { if (extra[k] != null) return extra[k]; const a = tbl[k]; return a ? pr(t, a) : 1; };
function panelState(o, t) { return { p: pr(t, o.panel), rows: [pr(t, o.label), pr(t, o.big), pr(t, o.small)] }; }

function shotMeadow(t) {
  const c = camAt(K1, t); camS(...c);
  poster('meadow', { prog: progOf(P1, t, { ball: pr(t, HOOK.ball), title: pr(t, HOOK.title) }), header: pr(t, P1.header), routes: [routeK(t, P1.route)], panel: panelState(P1, t) });
  // the blade of whichever pull is running
  if (t < 2) for (const [k, col] of [['ball', ACC], ['title', PAL.meadow.near]]) { const p = pr(t, HOOK[k]); if (p > 0 && p < 1) { const b = HOOKBOX[k], x = wipeFront(b, 'right', p, 24) + 14; squeegee(ctx, [x, b[1] - 30], [x, b[1] + b[3] + 30], [1, 0], { color: col, seed: 3, roll: p * 30, scale: .9, handle: .35, shadow: .16, bead: 16 }); } }
  for (const k of ['sky1', 'sky2', 'far', 'mid', 'fair', 'near']) blade(pr(t, P1[k]), PAL.meadow[k === 'fair' ? 'glow' : k], 7 + k.length);
}
function shotCliffs(t) {
  const c = camAt(K2, t); camS(...c);
  poster('cliffs', { prog: progOf(P2, t, { ball: 1 }), header: pr(t, P2.header), routes: [routeK(t, P2.route)], panel: panelState(P2, t) });
}
function northState(t) {
  const sep = t < LOOSE[0] ? 0 : t >= SNAP ? 0 : ss(seg(t, LOOSE[0], LOOSE[0] + .45));
  const off = (pull, d) => sep ? [Math.sin(d * 9 + 1) * 10 * sep * d, -16 * sep * d] : [0, 0];
  return { prog: () => 1, header: pr(t, P3.header), routes: [routeK(t, P3.route), routeK(t, P3.route, .078)], panel: panelState(P3, t), sep, off };
}
function shotNorth(t) { const c = camAt(K3, t); camS(...c); poster('north', northState(t)); }

// the silhouette truck (a pine on the meadow's near ink) and the diagonal re-ink sweep
function treeWipe(t, t0, color) {
  const u = seg(t, t0 - .15, t0 + .15); if (u <= 0 || u >= 1) return;
  ctx.save(); screenS();
  const w = W * 1.02, cx = lerp(W + w / 2 + 200, -w / 2 - 200, u), x = cx - w / 2;   // linear and only just wider than the frame: full cover lasts about one frame, centred on the switch
  const p = new Path2D(); p.moveTo(x, -40);
  for (let y = -40; y <= H + 40; y += 60) { const b = 70 + 90 * hash(y * .37); p.quadraticCurveTo(x - b, y + 30, x - b * .4, y + 60); }
  p.lineTo(x + w, H + 40);
  for (let y = H + 40; y >= -40; y -= 60) { const b = 70 + 110 * hash(y * .61 + 3); p.quadraticCurveTo(x + w + b, y - 30, x + w + b * .3, y - 60); }
  p.closePath(); ctx.fillStyle = color; ctx.fill(p); ctx.restore();
}
const SW_BOX = [-700, -700, W + 1400, H + 1400];
function swRegion(p, ang, seed) { const m = new DOMMatrix().translate(W / 2, H / 2).rotate(ang * 180 / Math.PI).translate(-W / 2, -H / 2); const o = new Path2D(); o.addPath(wipeRegion(SW_BOX, 'down', p, seed, 50, 7), m); return o; }
function swFront(p, ang) {
  const y = wipeFront(SW_BOX, 'down', p, 50), m = new DOMMatrix().translate(W / 2, H / 2).rotate(ang * 180 / Math.PI).translate(-W / 2, -H / 2);
  const a = m.transformPoint(new DOMPoint(-700, y)), b = m.transformPoint(new DOMPoint(W + 700, y)), d = m.transformPoint(new DOMPoint(0, 1)), o = m.transformPoint(new DOMPoint(0, 0));
  return { a: [a.x, a.y], b: [b.x, b.y], lead: [d.x - o.x, d.y - o.y] };
}
function sweep(p, ang, drawA, drawB, beads, seed = 3) {
  if (p <= 0) { drawA(); return; } if (p >= 1) { drawB(); return; }
  drawA();
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clip(swRegion(p, ang, seed)); drawB(); ctx.restore();
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
  const f = swFront(p, ang), o = 22, bd = beads.map((c, i) => ({ t0: i / beads.length + .004, t1: (i + 1) / beads.length, color: c }));
  squeegee(ctx, [f.a[0] + f.lead[0] * o, f.a[1] + f.lead[1] * o], [f.b[0] + f.lead[0] * o, f.b[1] + f.lead[1] * o], f.lead, { beads: bd, seed, roll: p * 40, scale: 1.6, handle: .35, shadow: .16 });
  ctx.restore();
}

// ---------------- the wall: three prints hung in a row, a banner sheet printed under them ----------------
const PS = .27, PW = AW * PS, PH = AH * PS, GAP = 60, X0 = (W - (3 * PW + 2 * GAP)) / 2, PY = 150;
const BANNER = [X0, 545, 3 * PW + 2 * GAP, 400];
const WALL = '#2B2830';
const printAt = i => [X0 + i * (PW + GAP), PY];
function wall(t) {
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = WALL; ctx.fillRect(0, 0, W, H);
  screenS(); ctx.fillStyle = WALL; ctx.fillRect(-W * 3, -H * 3, W * 7, H * 7);
  ['meadow', 'cliffs', 'north'].forEach((k, i) => {
    const [x, y] = printAt(i);
    ctx.save(); ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(x + 8, y + 12, PW, PH); ctx.restore();
    ctx.save(); screenS(); ctx.translate(x, y); ctx.scale(PS, PS); ctx.beginPath(); ctx.rect(0, 0, AW, AH); ctx.clip();
    CAM = [AW / 2, AH / 2, 1]; poster(k, { prog: () => 1 }); ctx.restore();
    screenS(); ctx.fillStyle = '#9A958B'; ctx.fillRect(x + PW / 2 - 18, y - 10, 36, 16); ctx.fillStyle = '#C9C3B6'; ctx.fillRect(x + PW / 2 - 18, y - 10, 36, 4);   // clip
  });
  // banner: paper, then its pulls
  const [bx, by, bw, bh] = BANNER;
  screenS(); ctx.save(); ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(bx + 10, by + 14, bw, bh); ctx.restore();
  ctx.save(); ctx.beginPath(); ctx.rect(bx, by, bw, bh); ctx.clip(); paperSheet(ctx, T, bx, by, bw, bh, .6);
  const near = '#1C2433', ip = pr(t, BAN.icon), tp = pr(t, BAN.title), lp = pr(t, BAN.line), up = pr(t, BAN.url);
  if (ip > 0) {   // the three routes, one above the other, ending on the same ball
    const pts = [bez([bx + 60, by + 330], [bx + 70, by + 160], [bx + 200, by + 60], [bx + 300, by + 140], 40), bez([bx + 60, by + 330], [bx + 150, by + 220], [bx + 210, by + 110], [bx + 300, by + 140], 40), bez([bx + 60, by + 330], [bx + 260, by + 330], [bx + 330, by + 200], [bx + 300, by + 140], 40)];
    const clip = ip < 1 ? wipeRegion([bx, by, 400, bh], 'right', ip, 5, 30) : null;
    ctx.save(); if (clip) ctx.clip(clip);
    pts.forEach((p, i) => drawRoute(ctx, { pts: p }, DASHES, [ACC, '#3E7547', '#C93A4E'][i], 90 + i));
    ink(ctx, { path: circlePath(bx + 300, by + 140, 22) }, { color: ACC, sheen: 1, trap: 1 });
    ctx.restore();
  }
  const tx = bx + 420;
  if (tp > 0) ink(ctx, { paint: (c) => { c.font = `900 150px ${FONT_D}`; c.letterSpacing = '14px'; c.textAlign = 'left'; c.textBaseline = 'alphabetic'; c.fillText('PLAY SPIN GOLF', tx, by + 170); } }, { color: ACC, reg: [1.4, -.8], clip: tp < 1 ? wipeRegion([tx - 20, by + 20, 1300, 180], 'right', tp, 11, 40) : null });
  if (lp > 0) ink(ctx, { paint: (c) => { c.font = `600 40px ${FONT_T}`; c.letterSpacing = '5px'; c.textAlign = 'left'; c.fillText('FREE 3D GOLF IN YOUR BROWSER · NO DOWNLOAD', tx + 4, by + 248); c.fillRect(tx + 4, by + 280, 1150, 5); } }, { color: near, reg: [-.8, .6], clip: lp < 1 ? wipeRegion([tx - 20, by + 200, 1300, 100], 'right', lp, 17, 30) : null });
  if (up > 0) ink(ctx, { paint: (c) => { c.font = `700 48px ${FONT_T}`; c.letterSpacing = '2px'; c.textAlign = 'left'; c.fillText(URL, tx + 4, by + 350); } }, { color: '#3E7547', reg: [.9, .7], clip: up < 1 ? wipeRegion([tx - 20, by + 300, 1300, 70], 'right', up, 23, 30) : null });
  inkFinish(ctx, T, bx, by, bw, bh, .6, 1); ctx.restore();
}
function zoomAt(t) {
  const u = eio(seg(t, ZOOM[0], ZOOM[1])), [x, y] = printAt(2), z0 = W / PW;
  const c0 = [x + PW / 2, y + PH / 2], c1 = [W / 2, H / 2];
  const z = Math.exp(lerp(Math.log(z0), 0, u));
  // keep the zoom centred on print 3 until it is small, then settle on the wall centre
  const k = (z0 - z) / (z0 - 1);
  return [lerp(c0[0], c1[0], k), lerp(c0[1], c1[1], k), z];
}

// ---------------- render ----------------
export function render(t) {
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = PAPER; ctx.fillRect(0, 0, W, H);
  OZ = [W / 2, H / 2, 1];
  if (t < WIPE) { shotMeadow(t); treeWipe(t, WIPE, PAL.meadow.near); }
  else if (t < SWEEP[0] + SWEEP[1]) {
    const p = pr(t, SWEEP);
    if (p <= 0) { shotCliffs(t); treeWipe(t, WIPE, PAL.meadow.near); }
    else sweep(p, -.3, () => shotCliffs(t), () => shotNorth(t), [PAL.north.sky2, PAL.north.far, PAL.north.mid, PAL.north.near], 11);
  }
  else if (t < SNAP) shotNorth(t);
  else { OZ = zoomAt(t); wall(t); }
}

// every text on screen, in screen pixels, for readcheck
export function texts(t) {
  const out = [], box = (b) => { const a = toScreen(b[0], b[1]), c = toScreen(b[2], b[3]); return [a[0], a[1], c[0], c[1]]; };
  const add = (id, text, b) => { const [x0, y0, x1, y1] = box(b); out.push({ id, text, x0, y0, x1, y1 }); };
  OZ = [W / 2, H / 2, 1];
  const posterTexts = (key, o, cam) => {
    CAM = cam;
    const S = SC[key], h = S.header;
    if (pr(t, o.header) >= 1) add(key + '-hdr', HEADERS[key], [h.x, h.y - h.size * .8, h.x + HEADERS[key].length * h.size * .6, h.y + 4]);
    const pn = PANELS[key], st = panelState(o, t), [X, Y, Wd] = PANEL;
    if (st.rows[0] >= 1) add(key + '-label', pn.label, [X + 30, Y + 50, X + Wd - 20, Y + 86]);
    if (st.rows[1] >= 1) add(key + '-big', pn.big.join(' '), [X + 26, Y + 150, X + Wd - 20, Y + 380]);
    if (st.rows[2] >= 1) add(key + '-small', pn.small.join(' '), [X + 30, Y + 425, X + Wd - 20, Y + 512]);
  };
  if (t < WIPE) {
    CAM = camAt(K1, t);
    if (pr(t, HOOK.title) >= 1 && pr(t, P1.mid) < .3) { const T0 = HOOKTITLE, w = T0.text.length * T0.size * .5; add('hook', T0.text, [T0.x - w / 2, T0.y - T0.size * .8, T0.x + w / 2, T0.y + 6]); }
    posterTexts('meadow', P1, camAt(K1, t));
  } else if (t < SWEEP[0]) posterTexts('cliffs', P2, camAt(K2, t));
  else if (t < SNAP) { if (t > SWEEP[0] + SWEEP[1]) posterTexts('north', P3, camAt(K3, t)); }
  else {
    OZ = zoomAt(t); CAM = [W / 2, H / 2, 1];
    const [bx, by] = BANNER, tx = bx + 420;
    if (pr(t, BAN.title) >= 1) add('ban-title', 'PLAY SPIN GOLF', [tx, by + 40, tx + 1150, by + 176]);
    if (pr(t, BAN.line) >= 1) add('ban-line', 'FREE 3D GOLF IN YOUR BROWSER · NO DOWNLOAD', [tx, by + 210, tx + 1160, by + 256]);
    if (pr(t, BAN.url) >= 1) add('ban-url', URL, [tx, by + 310, tx + 1000, by + 360]);
    if (t > ZOOM[1]) ['meadow', 'cliffs', 'north'].forEach((k, i) => { const [x, y] = printAt(i); out.push({ id: 'wall-' + k, text: HEADERS[k] + ' ' + PANELS[k].big.join(' '), x0: x, y0: y, x1: x + PW, y1: y + PH, pass: true }); });
  }
  return out;
}
