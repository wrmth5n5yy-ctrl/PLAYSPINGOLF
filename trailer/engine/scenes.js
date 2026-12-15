// scenes.js · the three Spin Golf course prints, full-bleed 16:9 (1920×1080 u). Parts in print order; `pull` names the squeegee
// pass, `ink` a palette key (sky1 sky2 far mid near acc acc2 glow). Each scene also carries the shot route(s) as point lists.
import { mulberry, polyPath, circlePath, ringPath, rectPath, unionPath, bandSteps, ridgeLine, lerp } from './silk.js';

export const AW = 1920, AH = 1080, BLEED = 60;
const FULL = () => rectPath(-BLEED, -BLEED, AW + 2 * BLEED, AH + 2 * BLEED);

function blob(p, x, y, rx, ry, a0 = 0, a1 = Math.PI * 2) { p.moveTo(x + rx * Math.cos(a0), y + ry * Math.sin(a0)); p.ellipse(x, y, rx, ry, 0, a0, a1); p.closePath(); }
// a broadleaf tree: trunk + three overlapping flat-bottomed clumps
function broadleaf(p, x, base, h, w, seed) {
  const r = mulberry(seed);
  p.rect(x - w * .05, base - h * .42, w * .1, h * .42 + 40);
  blob(p, x, base - h * .62, w * .5, h * .26);
  blob(p, x - w * .3, base - h * .5, w * .32, h * .2);
  blob(p, x + w * .3, base - h * .52, w * .34, h * .21);
  blob(p, x + (r() - .5) * w * .2, base - h * .82, w * .32, h * .18);
}
// a pine: one outline of drooping tiers
function pine(p, x, base, h, w) {
  const tiers = 5, pts = [[x - w * .06, base + 30], [x - w * .06, base]];
  for (let i = 0; i < tiers; i++) {
    const t0 = i / tiers, t1 = (i + 1) / tiers, wl = w * .5 * (1 - t0 * .82), y0 = base - h * t0 * .92, y1 = base - h * t1 * .92;
    pts.push([x - wl, y0 + 6], [x - wl * .42, y1 + h * .05]);
  }
  pts.push([x, base - h]);
  const R = pts.slice(0, -1).reverse().map(([px, py]) => [2 * x - px, py]);
  p.addPath(polyPath([...pts, ...R]));
}
// fairway: a strip of varying half-width along a centre curve (perspective: wider near the bottom)
function strip(pts, wAt) {
  const L = [], R = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
    const nx = -dy / l, ny = dx / l, w = wAt(i / (pts.length - 1), pts[i]);
    L.push([pts[i][0] + nx * w, pts[i][1] + ny * w]); R.push([pts[i][0] - nx * w, pts[i][1] - ny * w]);
  }
  return polyPath([...L, ...R.reverse()]);
}
export function bez(p0, p1, p2, p3, n = 40) {
  const out = [];
  for (let i = 0; i <= n; i++) { const t = i / n, u = 1 - t; out.push([u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0], u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1]]); }
  return out;
}
const ballPath = (x, y, r) => { const p = circlePath(x, y, r); return p; };
const flag = (x, y, h, s = 1) => ({ pole: rectPath(x - 2.5 * s, y - h, 5 * s, h), flag: polyPath([[x + 2 * s, y - h], [x + 46 * s, y - h + 13 * s], [x + 2 * s, y - h + 26 * s]]) });

// ================= MEADOW LINKS · a dogleg left, morning =================
export function meadow(seed = 4) {
  const TEE = [1040, 990], GREEN = [520, 552], SUN = [1430, 250];
  const sky2 = new Path2D(); sky2.rect(-BLEED, -BLEED, AW + 2 * BLEED, 120 + BLEED); sky2.addPath(bandSteps(-BLEED, AW + 2 * BLEED, 110, 400, 6, 10));
  const sunK = unionPath([circlePath(SUN[0], SUN[1], 70), ringPath(SUN[0], SUN[1], 96, 104), ringPath(SUN[0], SUN[1], 128, 133)]);
  const farL = ridgeLine([-BLEED, 470], [AW + BLEED, 440], 140, 6, seed + 1).map(([x, y]) => [x, y - 40 * Math.sin(x / AW * 3.1)]);
  const far = polyPath([...farL, [AW + BLEED, AH + BLEED], [-BLEED, AH + BLEED]]);
  // rough + the tree line behind the green
  const mid = new Path2D(); mid.addPath(polyPath([[-BLEED, 520], [AW + BLEED, 505], [AW + BLEED, AH + BLEED], [-BLEED, AH + BLEED]]));
  { const r = mulberry(seed + 7); for (let x = -BLEED; x < AW + BLEED; x += 40 + r() * 46) blob(mid, x, 512 - r() * 22, 34 + r() * 40, 22 + r() * 22); }
  const bunk = unionPath([(() => { const b = new Path2D(); blob(b, 640, 584, 62, 11); blob(b, 420, 572, 40, 8); blob(b, 900, 700, 70, 15); return b; })()]);
  // fairway: tee (bottom) → straight up → bends left to the green
  const centre = bez(TEE, [1080, 760], [900, 610], [610, 566], 40);
  const fair = strip(centre, (t) => lerp(150, 46, Math.pow(t, .8)));
  const green = new Path2D(); blob(green, GREEN[0], GREEN[1], 118, 25);
  const glow = unionPath([fair, green]);
  const tee = new Path2D(); tee.rect(TEE[0] - 110, TEE[1] - 18, 220, 46);
  // near: foreground trees at both edges, flagstick, mown stripes on the fairway
  const near = new Path2D();
  broadleaf(near, 110, 1120, 760, 460, seed + 11); broadleaf(near, -60, 1110, 900, 420, seed + 12); broadleaf(near, 1850, 1120, 820, 480, seed + 13); broadleaf(near, 1660, 1130, 560, 330, seed + 14);
  const F = flag(GREEN[0] + 10, GREEN[1] + 4, 96);
  near.addPath(F.pole);
  const stripes = new Path2D(); for (let i = 0; i < 9; i++) { const y = lerp(980, 700, i / 9), w = lerp(150, 70, i / 9), x = lerp(1040, 980, i / 9); stripes.rect(x - w, y, w * 2, 6 + (9 - i) * .7); }
  // lit faces: the sun side of the tree crowns
  const lit = new Path2D(); { for (const [x, base, h, w] of [[110, 1120, 760, 460], [1850, 1120, 820, 480], [1660, 1130, 560, 330]]) blob(lit, x + w * .12, base - h * .72, w * .34, h * .1, Math.PI, Math.PI * 2); }
  const routeP = bez([TEE[0], TEE[1] - 6], [1120, 600], [880, 330], [GREEN[0] + 34, GREEN[1] - 4], 60);
  return {
    header: { x: 104, y: 214, size: 150 }, tee: TEE, green: GREEN, routes: [{ pts: routeP, ink: 'acc', hang: 210 }],
    depth: { sky1: 0, sky2: 0, far: .3, mid: .55, fair: .7, near: .95, acc: .7, lit: .95, title: .5, ball: .7 },
    parts: [
      { pull: 'sky1', ink: 'sky1', path: FULL() },
      { pull: 'sky2', ink: 'sky2', path: sky2, knock: sunK },
      { pull: 'far', ink: 'far', path: far },
      { pull: 'title', ink: 'near', title: 1 },
      { pull: 'mid', ink: 'mid', path: mid, knock: bunk },
      { pull: 'fair', ink: 'glow', path: glow, knock: bunk, lit: 1 },
      { pull: 'fair', ink: 'mid', path: stripes, lit: 1, alpha: .35 },
      { pull: 'near', ink: 'near', path: near },
      { pull: 'near', ink: 'glow', path: tee, lit: 1 },
      { pull: 'lit', ink: 'lit', path: lit, lit: 1 },
      { pull: 'acc', ink: 'acc', path: F.flag },
      { pull: 'ball', ink: 'acc', path: ballPath(TEE[0], TEE[1] - 6, 15) },
    ],
  };
}

// ================= SEASIDE CLIFFS · over the water, sunset (split-fountain sky) =================
export function cliffs(seed = 9) {
  const TEE = [560, 1000], GREEN = [1262, 588], SUN = [1560, 560];
  const sky2 = new Path2D(); sky2.rect(-BLEED, -BLEED, AW + 2 * BLEED, 170 + BLEED); sky2.addPath(bandSteps(-BLEED, AW + 2 * BLEED, 160, 520, 7, 0));
  const sunK = unionPath([circlePath(SUN[0], SUN[1], 80), ringPath(SUN[0], SUN[1], 108, 115)]);
  const HZ = 600;
  // the sea is bare paper: the far headlands sit on the horizon, glints are sky2 bars
  const farL = ridgeLine([-BLEED, 520], [760, HZ], 90, 5, seed + 2);
  const far = new Path2D(); far.addPath(polyPath([...farL, [760, HZ + 2], [-BLEED, HZ + 2]]));
  const head = ridgeLine([1080, HZ], [AW + BLEED, 540], 70, 5, seed + 3);
  const headland = polyPath([...head, [AW + BLEED, HZ + 40], [1080, HZ + 40]]);
  const green = new Path2D(); blob(green, GREEN[0], GREEN[1] + 6, 86, 15);
  const glints = new Path2D(); { const r = mulberry(seed + 5); for (let i = 0; i < 26; i++) { const y = HZ + 14 + Math.pow(r(), 1.5) * 420, x = 900 + r() * 1000, w = 20 + (y - HZ) * .25 * r(); glints.rect(x, y, w, 3 + (y - HZ) * .012); } }
  // clifftop land on the left, cliff face in the near ink along its edge
  const edge = ridgeLine([780, 640], [1240, AH + BLEED], 60, 5, seed + 4);
  const land = polyPath([[-BLEED, 600], [600, 610], [780, 640], ...edge, [-BLEED, AH + BLEED]]);
  const face = polyPath([[780, 640], ...edge, [1300, AH + BLEED], ...edge.slice().reverse().map(([x, y]) => [x + 46 + (y - 640) * .12, y + 8])]);
  const centre = bez(TEE, [560, 860], [620, 720], [720, 650], 30);
  const fair = strip(centre, (t) => lerp(120, 40, t));
  const tee = new Path2D(); tee.rect(TEE[0] - 90, TEE[1] - 16, 180, 40);
  const near = new Path2D(); near.addPath(face);
  { const r = mulberry(seed + 8); for (let i = 0; i < 18; i++) { const x = -40 + r() * 420, y = 820 + r() * 260, h = 40 + r() * 70; near.addPath(polyPath([[x, y], [x + 6, y - h], [x + 12, y]])); } } // dune grass
  const F = flag(GREEN[0] + 8, GREEN[1] + 8, 70, .8); near.addPath(F.pole);
  const routeP = bez([TEE[0], TEE[1] - 6], [520, 560], [980, 330], [GREEN[0] - 18, GREEN[1] + 2], 60);
  return {
    header: { x: 104, y: 214, size: 150 }, tee: TEE, green: GREEN, routes: [{ pts: routeP, ink: 'acc', hang: 230 }],
    fountain: [{ x0: -BLEED - 20, x1: 620, color: '#B5577A' }, { x0: 620, x1: 1260, color: '#D9707A' }, { x0: 1260, x1: AW + BLEED + 20, color: '#EE9262' }],
    depth: { sky1: 0, sky2: 0, far: .3, mid: .6, fair: .7, near: .95, acc: .7, glints: .2, ball: .7 },
    parts: [
      { pull: 'sky1', ink: 'sky1', path: (() => { const p = rectPath(-BLEED, -BLEED, AW + 2 * BLEED, HZ + BLEED + 2); return p; })() },
      { pull: 'sky2', ink: 'fountain', path: sky2, knock: sunK },
      { pull: 'far', ink: 'far', path: unionPath([far, headland]) },
      { pull: 'far', ink: 'sky2', path: glints, lit: 1 },
      { pull: 'mid', ink: 'mid', path: land },
      { pull: 'fair', ink: 'glow', path: unionPath([fair, green, tee]), lit: 1 },
      { pull: 'near', ink: 'near', path: near },
      { pull: 'acc', ink: 'acc', path: F.flag },
      { pull: 'ball', ink: 'acc', path: ballPath(TEE[0], TEE[1] - 6, 13) },
    ],
  };
}

// ================= NORTH POLE PINES · snow as paper, evening lights =================
export function northpole(seed = 12) {
  const TEE1 = [820, 1000], TEE2 = [1080, 1000], GREEN = [930, 600];
  const sky2 = new Path2D(); sky2.rect(-BLEED, -BLEED, AW + 2 * BLEED, 160 + BLEED); sky2.addPath(bandSteps(-BLEED, AW + 2 * BLEED, 150, 420, 6, 12));
  const moonK = unionPath([circlePath(1500, 200, 46), ringPath(1500, 200, 64, 68)]);
  const mtn = polyPath([...ridgeLine([-BLEED, 480], [AW + BLEED, 470], 230, 6, seed + 1).map(([x, y]) => [x, y - 90 * Math.abs(Math.sin(x / AW * 4.2))]), [AW + BLEED, 560], [-BLEED, 560]]);
  const caps = new Path2D(); { const r = mulberry(seed + 2); for (let i = 0; i < 7; i++) { const x = 100 + i * 280 + r() * 60, y = 400 + r() * 30; caps.addPath(polyPath([[x - 50, y + 20], [x, y - 40], [x + 50, y + 20], [x + 20, y + 8], [x, y + 22], [x - 22, y + 6]])); } }
  // snowfield is paper: the far tree line, then the pines
  const mid = new Path2D(); { const r = mulberry(seed + 3); for (let x = -BLEED; x < AW + BLEED; x += 36 + r() * 30) pine(mid, x, 600 + r() * 12, 70 + r() * 70, 46 + r() * 24); }
  const green = new Path2D(); blob(green, GREEN[0], GREEN[1] + 10, 110, 20);
  const near = new Path2D();
  for (const [x, b, h, w] of [[120, 1110, 760, 330], [320, 1120, 520, 240], [-40, 1100, 920, 380], [1640, 1120, 560, 260], [1830, 1110, 820, 360], [1480, 1130, 380, 180]]) pine(near, x, b, h, w);
  // a cabin on the right with warm windows
  const cabin = unionPath([rectPath(1250, 560, 150, 70), polyPath([[1235, 566], [1325, 512], [1415, 566]]), rectPath(1370, 520, 14, 30)]);
  near.addPath(cabin);
  const F = flag(GREEN[0] + 8, GREEN[1] + 12, 84, .9); near.addPath(F.pole);
  const lights = new Path2D(); { lights.rect(1268, 580, 22, 20); lights.rect(1306, 580, 22, 20); lights.rect(1352, 580, 22, 20);
    for (const [x, b, h, w] of [[120, 1110, 760, 330], [1830, 1110, 820, 360]]) for (let i = 0; i < 11; i++) { const t = i / 10, y = b - h * (.18 + .62 * t), xx = x + (i % 2 ? -1 : 1) * w * .5 * (1 - t * .8) * .7; lights.addPath(circlePath(xx, y, 7)); } }
  const tees = new Path2D(); tees.rect(TEE1[0] - 70, TEE1[1] - 14, 140, 34); tees.rect(TEE2[0] - 70, TEE2[1] - 14, 140, 34);
  const r1 = bez([TEE1[0], TEE1[1] - 6], [700, 700], [760, 420], [GREEN[0] - 26, GREEN[1] + 6], 60);
  const r2 = bez([TEE2[0], TEE2[1] - 6], [1220, 720], [1110, 420], [GREEN[0] + 34, GREEN[1] + 4], 60);
  return {
    header: { x: 104, y: 214, size: 150 }, green: GREEN, routes: [{ pts: r1, ink: 'acc', hang: 190 }, { pts: r2, ink: 'acc2', hang: 200 }],
    depth: { sky1: 0, sky2: 0, far: .3, mid: .55, near: .95, glow: .9, acc: .7, ball: .7 },
    parts: [
      { pull: 'sky1', ink: 'sky1', path: rectPath(-BLEED, -BLEED, AW + 2 * BLEED, 560 + BLEED) },
      { pull: 'sky2', ink: 'sky2', path: sky2, knock: moonK },
      { pull: 'far', ink: 'far', path: mtn, knock: caps },
      { pull: 'mid', ink: 'mid', path: unionPath([mid, green, tees]) },
      { pull: 'near', ink: 'near', path: near },
      { pull: 'glow', ink: 'glow', path: lights, lit: 1 },
      { pull: 'acc', ink: 'acc', path: F.flag },
      { pull: 'ball', ink: 'acc', path: ballPath(TEE1[0], TEE1[1] - 6, 13) },
      { pull: 'ball', ink: 'acc2', path: ballPath(TEE2[0], TEE2[1] - 6, 13) },
    ],
  };
}
