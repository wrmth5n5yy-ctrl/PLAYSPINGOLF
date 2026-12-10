// Crisp mown edges: signed-distance fields (in yards) for the short grass, the green, the fairway and the bunkers (alpha), at 2 texels per
// yard. The ground shader thresholds them with a screen-space width, so every edge is a clean anti-aliased line at any
// distance instead of a blurred 1-yard mask. Exact Euclidean distance transform (Felzenszwalb & Huttenlocher), O(n).
import { DataTexture, RGBAFormat, LinearFilter, ClampToEdgeWrapping } from 'three';

export const EDGE_RANGE = 6; // yards encoded either side of an edge
const RES = 2;               // texels per yard
const INF = 1e20;

function edt1d(f, n, d, v, z) {
  let k = 0; v[0] = 0; z[0] = -INF; z[1] = INF;
  for (let q = 1; q < n; q++) {
    let s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
    while (s <= z[k]) { k--; s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]); }
    k++; v[k] = q; z[k] = s; z[k + 1] = INF;
  }
  k = 0;
  for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; d[q] = (q - v[k]) * (q - v[k]) + f[v[k]]; }
}
// squared distance (in texels) from every cell to the nearest cell where on[i] === want
function edt(on, want, w, h) {
  const out = new Float64Array(w * h), m = Math.max(w, h), f = new Float64Array(m), d = new Float64Array(m), v = new Int32Array(m), z = new Float64Array(m + 1);
  for (let i = 0; i < w * h; i++) out[i] = on[i] === want ? 0 : INF;
  for (let x = 0; x < w; x++) { for (let y = 0; y < h; y++) f[y] = out[y * w + x]; edt1d(f, h, d, v, z); for (let y = 0; y < h; y++) out[y * w + x] = d[y]; }
  for (let y = 0; y < h; y++) { const o = y * w; for (let x = 0; x < w; x++) f[x] = out[o + x]; edt1d(f, w, d, v, z); for (let x = 0; x < w; x++) out[o + x] = d[x]; }
  return out;
}
function sdf(on, w, h) {
  const dIn = edt(on, 1, w, h), dOut = edt(on, 0, w, h), sd = new Float32Array(w * h);
  // + inside, - outside, in yards; the edge sits half a texel from the last inside cell
  for (let i = 0; i < w * h; i++) sd[i] = on[i] ? (Math.sqrt(dOut[i]) - 0.5) / RES : -(Math.sqrt(dIn[i]) - 0.5) / RES;
  return sd;
}

// coarse: { n, s, short, green, fair, sand } 1-yard class grids (Float32Array 0/1) already sampled at cell centres.
// classify(x, y) returns the surface name at a point. Only cells next to an edge are re-sampled at the finer resolution.
// exact(x, y, out) optional: fills out with the true signed distances [short, green, fair, sand]. The grid distances
// above step in half yards, which shows on round greens and bunkers, so texels near any edge take the exact values.
export function buildEdges(coarse, x0, y0, classify, exact) {
  const { n, s } = coarse, W = n * RES, H = s * RES, N = W * H;
  const sh = new Uint8Array(N), gr = new Uint8Array(N), fw = new Uint8Array(N), sa = new Uint8Array(N), cs = coarse.sand || new Float32Array(n * s);
  const mixed = new Uint8Array(n * s);
  for (let y = 0; y < s; y++) for (let x = 0; x < n; x++) {
    const i = y * n + x, a = coarse.short[i], b = coarse.green[i], c = coarse.fair[i], e = cs[i];
    let mx = 0;
    for (let dy = -1; dy <= 1 && !mx; dy++) for (let dx = -1; dx <= 1; dx++) {
      const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= n || yy >= s) continue;
      const j = yy * n + xx; if (coarse.short[j] !== a || coarse.green[j] !== b || coarse.fair[j] !== c || cs[j] !== e) { mx = 1; break; }
    }
    mixed[i] = mx;
  }
  for (let Y = 0; Y < H; Y++) for (let X = 0; X < W; X++) {
    const ci = (Y / RES | 0) * n + (X / RES | 0), i = Y * W + X;
    if (mixed[ci]) {
      const k = classify(x0 + (X + 0.5) / RES, y0 + (Y + 0.5) / RES);
      sh[i] = k === 'fairway' || k === 'tee' || k === 'fringe' || k === 'green' ? 1 : 0; gr[i] = k === 'green' ? 1 : 0; fw[i] = k === 'fairway' ? 1 : 0; sa[i] = k === 'sand' ? 1 : 0;
    } else { sh[i] = coarse.short[ci]; gr[i] = coarse.green[ci]; fw[i] = coarse.fair[ci]; sa[i] = cs[ci] ? 1 : 0; }
  }
  const a = sdf(sh, W, H), b = sdf(gr, W, H), c = sdf(fw, W, H), d = sdf(sa, W, H), px = new Uint8Array(N * 4);
  if (exact) {
    const o = [0, 0, 0, 0], lim = EDGE_RANGE + 1;
    for (let Y = 0; Y < H; Y++) for (let X = 0; X < W; X++) {
      const i = Y * W + X;
      if (Math.abs(a[i]) > lim && Math.abs(b[i]) > lim && Math.abs(c[i]) > lim && Math.abs(d[i]) > lim) continue;
      exact(x0 + (X + 0.5) / RES, y0 + (Y + 0.5) / RES, o); a[i] = o[0]; b[i] = o[1]; c[i] = o[2]; d[i] = o[3];
    }
  }
  const enc = v => Math.max(0, Math.min(255, Math.round((0.5 + v / (2 * EDGE_RANGE)) * 255)));
  for (let i = 0; i < N; i++) { px[i * 4] = enc(a[i]); px[i * 4 + 1] = enc(b[i]); px[i * 4 + 2] = enc(c[i]); px[i * 4 + 3] = enc(d[i]); }
  const tex = new DataTexture(px, W, H, RGBAFormat);
  tex.magFilter = LinearFilter; tex.minFilter = LinearFilter; tex.wrapS = tex.wrapT = ClampToEdgeWrapping; tex.generateMipmaps = false; tex.needsUpdate = true;
  return tex;
}
