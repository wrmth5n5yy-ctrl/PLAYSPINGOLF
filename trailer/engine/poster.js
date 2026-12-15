// poster.js · prints a course scene (any pull order, loose layers, split fountain), its shot route(s) stamped dash by dash,
// and the info panel (a ticket-stub shaped band printed last).
import { hex2rgb, ink, wipeRegion, inkFinish, paperSheet, rectPath, circlePath, hash, lerp, clamp } from './silk.js';
import { AW, AH, BLEED } from './scenes.js';
export { AW, AH, BLEED };
export const FONT_D = 'BigShoulders', FONT_T = 'Outfit';
export const PANEL = [1478, 236, 360, 560];

const lum = (h) => { const c = hex2rgb(h).map(v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; };
export const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
export function pickInk(bgs, cands, need = 3) { bgs = [].concat(bgs); for (const c of cands) if (c && bgs.every(b => contrast(c, b) >= need)) return c; return cands.filter(Boolean).sort((a, b) => Math.min(...bgs.map(x => contrast(b, x))) - Math.min(...bgs.map(x => contrast(a, x))))[0]; }
const R2 = (seed, amp) => [(hash(seed * 3.1 + 1) - .5) * 2 * amp, (hash(seed * 7.7 + 1.3) - .5) * 2 * amp];
function inverse(p) { const q = new Path2D(); q.rect(-1e4, -1e4, 2e4, 2e4); q.addPath(p); return q; }

// S = scene; st = { pal, T, prog(pull), off(pull, depth), sep, header:{text,p}, title:{text,x,y,size}, routes:[k per route], seed, finish }
export function drawArt(ctx, S, st) {
  const pal = st.pal, ang = st.angle ?? -.08, seed = st.seed || 1, prog = st.prog || (() => 1), sep = st.sep || 0;
  paperSheet(ctx, st.T, -BLEED, -BLEED, AW + 2 * BLEED, AH + 2 * BLEED, .6);
  const box = [-300, -300, AW + 600, AH + 600];
  const region = (p, sd, pull) => { if (p >= 1) return null; if (st.boxes && st.boxes[pull]) return wipeRegion(st.boxes[pull], 'right', p, sd, 24, 5); const m = new DOMMatrix().translate(AW / 2, AH / 2).rotate(ang * 180 / Math.PI).translate(-AW / 2, -AH / 2); const o = new Path2D(); o.addPath(wipeRegion(box, 'down', p, sd, 34, 6), m); return o; };
  S.parts.forEach((pt, j) => {
    const p = prog(pt.pull); if (p <= 0) return;
    const d = (S.depth && S.depth[pt.pull]) ?? .5, off = st.off ? st.off(pt.pull, d) : [0, 0];
    ctx.save(); ctx.translate(off[0], off[1]);
    const clip = region(p, seed + j * 3, pt.pull), rg = R2(seed + j * 5, 2.2);
    if (pt.title) {                                    // the hook line, printed onto bare paper before the course covers it
      const T = st.title; if (T) ink(ctx, { paint: (c) => { c.font = `900 ${T.size}px ${FONT_D}`; c.letterSpacing = (T.size * .08) + 'px'; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.fillText(T.text, T.x, T.y); } }, { color: pal.near, reg: rg, clip });
      ctx.restore(); return;
    }
    if (sep > 0 && d >= .25 && p >= 1 && !pt.lit) {   // loose layer: paper sliver + thickness shadow
      ctx.save(); ctx.translate(0, -9 * sep * d); ctx.globalAlpha = .26 * Math.min(1, sep * 1.5); ctx.fillStyle = '#140f14'; ctx.fill(pt.path); ctx.restore();
      ctx.save(); ctx.translate(1.5 * sep, -3.4 * sep); ctx.fillStyle = '#F3EAD8'; ctx.fill(pt.path); ctx.restore();
    }
    if (pt.ink === 'fountain') {
      for (const s of S.fountain) { ctx.save(); ctx.beginPath(); ctx.rect(s.x0 - .5, -BLEED - 100, s.x1 - s.x0 + 1, AH + 2 * BLEED + 200); ctx.clip(); ink(ctx, pt, { color: s.color, reg: rg, clip, sheen: 1, trap: 1, lw: 1.8 }); ctx.restore(); }
    } else ink(ctx, pt, { color: pal[pt.ink], reg: rg, clip, sheen: pt.alpha ? 0 : 1, trap: pt.lit ? 0 : 1, lw: 1.8, alpha: pt.alpha });
    ctx.restore();
  });
  const hd = st.header, hdr = S.header;
  if (hd && hdr && hd.p > 0) {
    const off = st.off ? st.off('sky1', 0) : [0, 0];
    ctx.save(); ctx.translate(off[0], off[1]);
    const clip = hd.p < 1 ? wipeRegion([hdr.x - 20, hdr.y - hdr.size, 1700, hdr.size * 1.3], 'right', hd.p, 13, 40) : null;
    const col = pickInk([pal.sky2, pal.sky1], [pal.near, pal.mid, '#F3EAD8'], 3);
    ink(ctx, { paint: (c) => { c.font = `900 ${hdr.size}px ${FONT_D}`; c.letterSpacing = (hdr.size * .1) + 'px'; c.textAlign = 'left'; c.textBaseline = 'alphabetic'; c.fillText(hd.text, hdr.x, hdr.y); } }, { color: col, reg: R2(seed + 44, 1.4), clip });
    ctx.restore();
  }
  if (st.routes) S.routes.forEach((r, i) => drawRoute(ctx, r, st.routes[i] || 0, pal[r.ink], seed + 70 + i * 9));
  if (st.panel) drawPanel(ctx, pal, st.panel, seed);
  if (st.finish !== false) inkFinish(ctx, st.T, -BLEED, -BLEED, AW + 2 * BLEED, AH + 2 * BLEED, .6, 1);
}

// the shot route: N dashes along the flight, k = dashes printed so far (fractional = the current dash being stamped); ball at the end
export const DASHES = 12;
export function routeDash(r, i) {
  const pts = r.pts, n = pts.length - 1, a = i / DASHES, b = (i + .55) / DASHES;
  return [pts[Math.round(a * n)], pts[Math.round(b * n)], pts[Math.round(lerp(a, b, .5) * n)]];
}
export function drawRoute(ctx, r, k, color, seed) {
  if (k <= 0) return;
  for (let i = 0; i < DASHES; i++) {
    const u = clamp(k - i); if (u <= 0) break;
    const [A, Bp] = routeDash(r, i), w = lerp(4, 11, clamp((A[1] - 300) / 700));
    const dx = Bp[0] - A[0], dy = Bp[1] - A[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l * w, ny = dx / l * w;
    const E = [A[0] + dx * u, A[1] + dy * u];
    const p = new Path2D(); p.moveTo(A[0] + nx, A[1] + ny); p.lineTo(E[0] + nx, E[1] + ny); p.lineTo(E[0] - nx, E[1] - ny); p.lineTo(A[0] - nx, A[1] - ny); p.closePath();
    ink(ctx, { path: p }, { color, reg: R2(seed + i, 1.4), sheen: 1, trap: 1, lw: 1.2 });
  }
  if (k >= DASHES + .5) { const e = r.pts[r.pts.length - 1]; ink(ctx, { path: circlePath(e[0], e[1], 9) }, { color, reg: R2(seed + 40, 1.2), sheen: 1, trap: 1, lw: 1.2 }); }
}

// the info panel: near ink with notches and a perforation knocked out; rows print left to right
// pn = { p, rows: [{p, label?} , {p, big:[l1,l2]}, {p, small:[l1,l2]}] }
export function panelPath() {
  const [x, y, w, h] = PANEL, ny = y + 120, knock = new Path2D();
  knock.arc(x, ny, 18, -Math.PI / 2, Math.PI / 2); knock.closePath();
  knock.moveTo(x + w, ny - 18); knock.arc(x + w, ny, 18, -Math.PI / 2, Math.PI / 2, true); knock.closePath();
  for (let xx = x + 34; xx < x + w - 26; xx += 22) { knock.moveTo(xx + 4.5, ny); knock.arc(xx, ny, 4.5, 0, Math.PI * 2); }
  return { path: rectPath(x, y, w, h), knock };
}
export function panelBoxes(pn) {
  const [X, Y, W] = PANEL, out = [];
  if (pn.label) out.push({ id: 'label', text: pn.label, p: pn.rows[0], box: [X + 30, Y + 40, X + W - 20, Y + 92] });
  out.push({ id: 'big', text: pn.big.join(' '), p: pn.rows[1], box: [X + 26, Y + 160, X + W - 20, Y + 380] });
  out.push({ id: 'small', text: pn.small.join(' '), p: pn.rows[2], box: [X + 30, Y + 410, X + W - 20, Y + 520] });
  return out;
}
export function drawPanel(ctx, pal, pn, seed) {
  const [X, Y, W, H] = PANEL, lx = X + 34;
  if (pn.p > 0) ink(ctx, panelPath(), { color: pal.near, reg: R2(seed + 51, 1.2), clip: pn.p < 1 ? wipeRegion([X - 30, Y - 20, W + 60, H + 40], 'down', pn.p, 9, 40) : null, sheen: 1 });
  const lab = pickInk(pal.near, [pal.sky1, pal.glow, '#F3EAD8'], 4.5), key = pickInk(pal.near, [pal.acc, pal.glow, pal.sky1], 3), val = pickInk(pal.near, ['#F3EAD8', pal.sky1], 4.5);
  const item = (p, fn, color, box, k) => { if (!p || p <= 0) return; ink(ctx, { paint: fn }, { color, reg: R2(seed + k * 7, 1.2), clip: p < 1 ? wipeRegion(box, 'right', p, 31 + k, 24) : null }); };
  item(pn.rows[0], (c) => { c.font = `600 28px ${FONT_T}`; c.letterSpacing = '7px'; c.textAlign = 'left'; c.fillText(pn.label, lx, Y + 78); }, lab, [X, Y + 30, W, 70], 1);
  item(pn.rows[1], (c) => {
    c.textAlign = 'left'; let fs = 118; c.font = `900 ${fs}px ${FONT_D}`; c.letterSpacing = '2px';
    while (Math.max(...pn.big.map(s => c.measureText(s).width)) > W - 64 && fs > 60) { fs -= 4; c.font = `900 ${fs}px ${FONT_D}`; }
    pn.big.forEach((s, i) => c.fillText(s, lx - 3, Y + 250 + i * fs * .98));
    c.fillRect(lx, Y + 390, W - 68, 6);
  }, key, [X, Y + 150, W, 260], 2);
  item(pn.rows[2], (c) => { c.font = `600 30px ${FONT_T}`; c.letterSpacing = '4px'; c.textAlign = 'left'; pn.small.forEach((s, i) => c.fillText(s, lx, Y + 456 + i * 44)); }, val, [X, Y + 410, W, 120], 3);
}
