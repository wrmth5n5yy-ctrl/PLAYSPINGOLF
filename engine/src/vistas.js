// Distant scenic landmarks for the four vista courses: yosemite (granite wall, waterfall, dome, pines),
// zion (layered red mesas and hoodoos), scotlinks (offshore sea stacks and a turf headland),
// fuji (snow-capped volcano and cherry blossom trees). All geometry is original and procedural.
//
// addVista(group, h, level): adds at most ONE mesh (one draw call) to group for hole h, or nothing for other
// courses. Returns the mesh (or null). The caller owns cleanup: dispose mesh.geometry and mesh.material.
// Game coords: x across, y down the hole (tee 0,0; green h.gx,h.gy), z up. World = (x, z, -y), as core.js nn().
// level: -1 Ultra, 0 High, 1 Medium, 2 Low, 3 emergency (only the main landmark, fewest segments).
// Everything stays at least CLEAR units from the tee-green line, outside the playable heightfield.
import * as THREE from "three";

const DETAIL = { "-1": 1.5, 0: 1, 1: 0.65, 2: 0.42, 3: 0.25 };
const COUNT = { "-1": 1.3, 0: 1, 1: 0.6, 2: 0.3, 3: 0 };
const CLEAR = 270;
export const VISTA_IDS = ["yosemite", "zion", "scotlinks", "fuji"];

const rng = (s) => () => {
  s = (s + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const hash = (a, b, s) => {
  let n = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ (s | 0);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
};
const C = (hex) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const shade = (a, f) => [a[0] * f, a[1] * f, a[2] * f];
const clamp01 = (v) => Math.max(0, Math.min(1, v));

class Builder {
  constructor() { this.pos = []; this.col = []; }
  v(p, c) { this.pos.push(p[0], p[2], -p[1]); this.col.push(c[0], c[1], c[2]); }
  tri(a, b, c, ca, cb, cc) { this.v(a, ca); this.v(b, cb); this.v(c, cc); }
  quad(a, b, c, d, ca, cb, cc, cd) { this.tri(a, b, c, ca, cb, cc); this.tri(a, c, d, ca, cc, cd); }
  // Ring-stacked solid around (cx,cy). rings: [{ z, r }] bottom to top; o: { n, ax, ay, rot, jA, jB, seed, color(z,theta,ringIdx,segIdx), cap }
  // jA = jitter shared by angle (keeps walls vertical), jB = per-vertex roughness.
  solid(cx, cy, rings, o) {
    const n = Math.max(3, o.n | 0), ax = o.ax || 1, ay = o.ay || 1, cr = Math.cos(o.rot || 0), sr = Math.sin(o.rot || 0), seed = o.seed | 0;
    const pts = rings.map((rg, i) => {
      const row = [];
      for (let j = 0; j < n; j++) {
        const th = (j / n) * Math.PI * 2, rr = rg.r * (1 + (hash(j, 0, seed) - 0.5) * 2 * (o.jA || 0) + (hash(j, i + 1, seed) - 0.5) * 2 * (o.jB || 0));
        const lx = Math.cos(th) * ax * rr, ly = Math.sin(th) * ay * rr;
        const p = [cx + cr * lx - sr * ly, cy + sr * lx + cr * ly, rg.z];
        row.push({ p, c: o.color(rg.z, th, i, j) });
      }
      return row;
    });
    for (let i = 0; i + 1 < pts.length; i++) {
      const A = pts[i], B = pts[i + 1];
      for (let j = 0; j < n; j++) {
        const k = (j + 1) % n;
        this.quad(A[j].p, A[k].p, B[k].p, B[j].p, A[j].c, A[k].c, B[k].c, B[j].c);
      }
    }
    const top = pts[pts.length - 1], last = rings[rings.length - 1];
    if (o.cap !== false && last.r > 0) {
      const cz = o.capZ !== undefined ? o.capZ : last.z, cc = o.capColor || top[0].c, ctr = [cx, cy, cz];
      for (let j = 0; j < n; j++) this.tri(top[j].p, top[(j + 1) % n].p, ctr, top[j].c, top[(j + 1) % n].c, cc);
    }
  }
}

// hole frame: u = tee->green direction, p = perpendicular
function frame(h) {
  const gx = Number.isFinite(h.gx) ? h.gx : 0, gy = Number.isFinite(h.gy) ? h.gy : h.len || 300, L = Math.hypot(gx, gy) || 1;
  const u = [gx / L, gy / L], p = [u[1], -u[0]];
  let minX = 0, maxX = 0;
  if (Array.isArray(h.path)) for (const q of h.path) { minX = Math.min(minX, q[0]); maxX = Math.max(maxX, q[0]); }
  return { gx, gy, L, u, p, minX, maxX, len: h.len || L };
}
const at = (F, along, side) => [F.gx + F.u[0] * along + F.p[0] * side, F.gy + F.u[1] * along + F.p[1] * side];
function segDist(F, x, y) {
  const t = Math.max(0, Math.min(1, (x * F.u[0] + y * F.u[1]) / F.L)), qx = F.gx * t, qy = F.gy * t;
  return Math.hypot(x - qx, y - qy);
}
// push a point outward until it is CLEAR + rad away from the tee-green line and the path's lateral extent
function keepOut(F, pt, rad) {
  let [x, y] = pt;
  const need = CLEAR + rad;
  for (let it = 0; it < 40; it++) {
    const t = (x * F.u[0] + y * F.u[1]) / F.L, d = segDist(F, x, y), inBand = y > -80 && y < F.len + 120 && x > F.minX - need && x < F.maxX + need;
    if (d >= need && !inBand) break;
    if (t > 1 && d >= need) break; // beyond the green
    let dx = x - F.gx * Math.max(0, Math.min(1, t)), dy = y - F.gy * Math.max(0, Math.min(1, t)), m = Math.hypot(dx, dy);
    if (m < 1) { dx = F.p[0]; dy = F.p[1]; m = 1; }
    x += (dx / m) * 25; y += (dy / m) * 25;
  }
  return [x, y];
}

// ---------- Yosemite: granite wall with a waterfall, a dome, pine belt ----------
function yosemite(B, F, R, k, cnt, seed) {
  const s = R() < 0.5 ? -1 : 1, n = Math.max(10, Math.round(30 * k));
  const gBase = C("#77746c"), gMid = C("#a7a499"), gTop = C("#cdcabe"), streak = 0.82;
  const granite = (zMax) => (z, th, i, j) => {
    let c = z < 0 ? gBase : mix(mix(gBase, gMid, clamp01(z / (zMax * 0.5))), gTop, clamp01((z - zMax * 0.5) / (zMax * 0.5)));
    if (hash(j, 99, seed) < 0.22) c = shade(c, streak);
    return c;
  };
  // wall: wide ellipse across the view, steep face toward the tee
  const ax = 430, ay = 120, wallH = 235 + R() * 50;
  const wc = keepOut(F, at(F, 520 + R() * 160, s * (90 + R() * 120)), ay + 40);
  const rot = Math.atan2(F.p[1], F.p[0]);
  const wr = [{ z: -25, r: 1.02 }, { z: 0, r: 1 }, { z: wallH * 0.45, r: 0.96 }, { z: wallH * 0.85, r: 0.92 }, { z: wallH, r: 0.88 }, { z: wallH + 16, r: 0.72 }, { z: wallH + 24, r: 0.42 }];
  B.solid(wc[0], wc[1], wr, { n: Math.round(n * 1.4), ax, ay, rot, jA: 0.05, jB: 0.025, seed, color: granite(wallH) });
  // waterfall on the face toward the tee (local -y), off-centre
  const lx = (R() - 0.5) * ax * 0.6, cr = Math.cos(rot), sr = Math.sin(rot);
  const face = (r, z) => {
    const a = ax * r, ly = -ay * r * Math.sqrt(Math.max(0, 1 - (lx / a) ** 2)) - (ay * 0.09 + 6);
    return [wc[0] + cr * lx - sr * ly, wc[1] + sr * lx + cr * ly, z];
  };
  const fTop = face(0.88, wallH - 4), fBot = face(1, 0), wHalf = 7 + R() * 4, steps = Math.max(3, Math.round(8 * k));
  const white = C("#f3f7fa"), spray = C("#d5e3ee");
  for (let i = 0; i < steps; i++) {
    const t0 = i / steps, t1 = (i + 1) / steps, P = (t) => mix(fTop, fBot, t), a = P(t0), b = P(t1);
    const w0 = wHalf * (1 + t0 * 0.6), w1 = wHalf * (1 + t1 * 0.6);
    const L0 = [a[0] - F.p[0] * w0, a[1] - F.p[1] * w0, a[2]], R0 = [a[0] + F.p[0] * w0, a[1] + F.p[1] * w0, a[2]];
    const L1 = [b[0] - F.p[0] * w1, b[1] - F.p[1] * w1, b[2]], R1 = [b[0] + F.p[0] * w1, b[1] + F.p[1] * w1, b[2]];
    const c0 = mix(white, spray, t0 * 0.5), c1 = mix(white, spray, t1 * 0.5);
    B.quad(L0, R0, R1, L1, c0, shade(c0, 0.94), shade(c1, 0.94), c1);
  }
  // mist pool at the foot
  B.solid(fBot[0] - F.u[0] * 10, fBot[1] - F.u[1] * 10, [{ z: -3, r: 34 }, { z: 8, r: 24 }, { z: 15, r: 10 }, { z: 17, r: 0 }],
    { n: Math.max(6, Math.round(10 * k)), jB: 0.15, seed: seed + 7, color: (z) => mix(C("#c9d7df"), white, clamp01(z / 15)), cap: false });
  // dome on the other side, further back
  if (cnt > 0 || k >= 0.25) {
    const R0 = 170 + R() * 50, H = 200 + R() * 50, dc = keepOut(F, at(F, 820 + R() * 300, -s * (250 + R() * 200)), R0);
    const nr = Math.max(4, Math.round(8 * k)), dr = [{ z: -25, r: R0 * 1.04 }];
    for (let i = 0; i <= nr; i++) { const a = (i / nr) * Math.PI * 0.5; dr.push({ z: H * Math.sin(a), r: R0 * Math.pow(Math.cos(a), 0.75) }); }
    dr[dr.length - 1].r = 0;
    B.solid(dc[0], dc[1], dr, { n, ax: 1, ay: 0.82, rot: R() * 3, jA: 0.04, seed: seed + 3, color: granite(H), cap: false });
  }
  // pine belt at the foot of the cliffs
  const pines = Math.round(70 * cnt), dark = [C("#1f4a32"), C("#2a5a3a"), C("#183f2c")], pn = k > 1 ? 7 : k > 0.5 ? 6 : 5;
  for (let i = 0; i < pines; i++) {
    const pt = keepOut(F, at(F, 280 + R() * 650, (R() < 0.5 ? -1 : 1) * (180 + R() * 520)), 10);
    const ph = 26 + R() * 22, pr = 6 + R() * 4, c = dark[(R() * 3) | 0];
    B.solid(pt[0], pt[1], [{ z: -2, r: pr }, { z: ph * 0.45, r: pr * 0.62 }, { z: ph, r: 0 }],
      { n: pn, jB: 0.1, seed: seed + 100 + i, color: (z) => shade(c, 0.75 + 0.35 * clamp01(z / ph)), cap: false });
  }
}

// ---------- Zion: layered red mesas and hoodoos ----------
function zion(B, F, R, k, cnt, seed) {
  const bands = [C("#93381f"), C("#b14a2a"), C("#c4623a"), C("#d6834f"), C("#a9472a")], cream = [C("#e4c39a"), C("#efd8b9"), C("#d8b088")];
  const talus = C("#b26a40"), capC = C("#c9a27a");
  const mesas = Math.max(2, Math.round(5 * Math.max(cnt, 0.4))), n = Math.max(6, Math.round(12 * k));
  for (let m = 0; m < mesas; m++) {
    const r0 = 90 + R() * 100, cx = keepOut(F, at(F, 380 + R() * 800, (R() - 0.5) * 2 * (300 + R() * 500)), r0 * 1.3);
    const tiers = 2 + ((R() * 2.6) | 0), rings = [{ z: -25, r: r0 * 1.3 }, { z: 14, r: r0 * 1.04 }], bandH = 13 + R() * 6;
    let z = 14, r = r0;
    for (let t = 0; t < tiers; t++) {
      const ht = 42 + R() * 45, top = z + ht;
      for (let zz = z + bandH; zz < top; zz += bandH) rings.push({ z: zz, r: r * (0.985 + R() * 0.03) });
      rings.push({ z: top, r: r * 0.97 });
      if (t < tiers - 1) { r *= 0.62 + R() * 0.16; rings.push({ z: top + 1, r }); }
      z = top;
    }
    const zTop = z, s = seed + m * 31;
    B.solid(cx[0], cx[1], rings, {
      n, ax: 1, ay: 0.7 + R() * 0.5, rot: R() * 6.28, jA: 0.26, jB: 0.015, seed: s, capColor: capC,
      color: (zz, th, i, j) => {
        if (zz <= 14) return mix(talus, bands[0], clamp01((zz + 25) / 39));
        const b = Math.floor(zz / bandH + hash(j, 5, s) * 0.4);
        let c = zz > zTop - 2.4 * bandH ? cream[b % 3] : bands[b % bands.length];
        if (hash(j, 7, s) < 0.18) c = shade(c, 0.86);
        return c;
      },
    });
  }
  const hoodoos = Math.round(10 * cnt);
  for (let i = 0; i < hoodoos; i++) {
    const pt = keepOut(F, at(F, 300 + R() * 600, (R() < 0.5 ? -1 : 1) * (200 + R() * 420)), 12), hh = 28 + R() * 30, hr = 6 + R() * 4;
    B.solid(pt[0], pt[1], [{ z: -3, r: hr * 1.6 }, { z: hh * 0.3, r: hr }, { z: hh * 0.8, r: hr * 0.55 }, { z: hh * 0.85, r: hr * 0.95 }, { z: hh, r: hr * 0.8 }],
      { n: 6, jB: 0.12, seed: seed + 400 + i, capColor: cream[0], color: (zz) => (zz > hh * 0.82 ? cream[0] : bands[(Math.max(0, Math.floor(zz / 9)) + i) % bands.length]) });
  }
}

// ---------- Scottish links: offshore sea stacks and a turf-topped headland ----------
function scotlinks(B, F, R, k, cnt, seed, h) {
  const s = h.sea ? h.sea.side : R() < 0.5 ? -1 : 1, rockA = C("#5a554d"), rockB = C("#7c766a"), wet = C("#3a3835"), foam = C("#e4ecee"), turf = C("#6d8c48");
  const shoreX = h.sea ? h.sea.x : s > 0 ? F.maxX + 60 : F.minX - 60;
  const rockCol = (hh, sd) => (z, th, i, j) => {
    if (z < 0.5) return foam;
    if (z < 6) return wet;
    if (z > hh - 0.5) return turf;
    const c = mix(rockA, rockB, 0.5 + 0.5 * Math.sin(z * 0.35 + hash(j, 3, sd) * 2));
    return hash(j, 9, sd) < 0.2 ? shade(c, 0.82) : c;
  };
  const stacks = Math.max(2, Math.round(6 * Math.max(cnt, 0.35))), n = Math.max(5, Math.round(9 * k));
  for (let i = 0; i < stacks; i++) {
    const r = 10 + R() * 16, hh = 45 + R() * 80, sd = seed + i * 13;
    const pt = keepOut(F, [shoreX + s * (240 + R() * 380), -100 + R() * (F.len + 600)], r);
    B.solid(pt[0], pt[1], [{ z: -8, r: r * 1.2 }, { z: 0.4, r: r * 1.12 }, { z: 6, r: r * 1.04 }, { z: hh * 0.4, r: r * 0.95 }, { z: hh * 0.75, r: r * 0.9 }, { z: hh - 0.6, r: r * 0.84 }, { z: hh, r: r * 0.7 }],
      { n, ax: 1, ay: 0.7 + R() * 0.5, rot: R() * 6.28, jA: 0.12, jB: 0.07, seed: sd, capColor: turf, capZ: hh + 1.5, color: rockCol(hh, sd) });
  }
  // headland: long low cliff with a turf top, beyond the green on the sea side
  const hh = 55 + R() * 25, ax = 150 + R() * 60, ay = 260 + R() * 80;
  const hc = keepOut(F, [shoreX + s * (300 + R() * 120), F.len + 420 + R() * 200], ax);
  B.solid(hc[0], hc[1], [{ z: -8, r: 1.08 }, { z: 0.4, r: 1.04 }, { z: 6, r: 1 }, { z: hh * 0.6, r: 0.97 }, { z: hh - 0.6, r: 0.94 }, { z: hh, r: 0.86 }],
    { n: Math.round(n * 1.6), ax, ay, rot: 0, jA: 0.08, jB: 0.03, seed: seed + 900, capColor: turf, capZ: hh + 4, color: rockCol(hh, seed + 900) });
}

// ---------- Fuji-style volcano with a snowcap, cherry blossom trees ----------
function fuji(B, F, R, k, cnt, seed) {
  const H = 600 + R() * 80, R0 = 1500, n = Math.max(14, Math.round(44 * k)), nr = Math.max(5, Math.round(12 * k));
  const vc = keepOut(F, at(F, 2300 + R() * 400, (R() - 0.5) * 700), R0 * 0.8);
  const snow = C("#f2f5fa"), rock = C("#5d6a86"), lower = C("#4a5a72"), forest = C("#3c5a48");
  const rings = [{ z: -30, r: R0 * 0.8 }], top = 0.05, norm = Math.pow(1 - top, 1.7);
  for (let i = 0; i < nr; i++) { const rn = 0.78 + (top - 0.78) * Math.pow(i / (nr - 1), 0.85); rings.push({ z: (H * Math.pow(1 - rn, 1.7)) / norm, r: R0 * rn }); }
  B.solid(vc[0], vc[1], rings, {
    n, jA: 0.012, jB: 0.006, seed, capZ: H - 14, capColor: shade(snow, 0.9),
    color: (z, th, i, j) => {
      const f = z / H, line = 0.6 + 0.1 * Math.sin(th * 9 + seed) + 0.08 * (hash(j, 11, seed) - 0.5) * 2;
      if (f > line) return snow;
      if (f > line - 0.06) return mix(rock, snow, 0.45);
      if (f > 0.18) return mix(lower, rock, (f - 0.18) / 0.42);
      return mix(forest, lower, clamp01(f / 0.18));
    },
  });
  const trees = Math.round(36 * cnt), pinks = [C("#f4b4cd"), C("#f8cadd"), C("#e98fb3"), C("#fbd9e6")], bark = C("#5b3b2e"), cn = k > 1 ? 8 : k > 0.5 ? 7 : 5;
  for (let i = 0; i < trees; i++) {
    const sc = 0.9 + R() * 0.55, pt = keepOut(F, at(F, 120 + R() * 600, (R() < 0.5 ? -1 : 1) * (150 + R() * 420)), 14 * sc), pc = pinks[(R() * 4) | 0], sd = seed + 200 + i;
    B.solid(pt[0], pt[1], [{ z: -1, r: 1.5 * sc }, { z: 9 * sc, r: 1 * sc }], { n: 4, seed: sd, cap: false, color: () => bark });
    B.solid(pt[0], pt[1], [{ z: 7 * sc, r: 4 * sc }, { z: 11 * sc, r: 11 * sc }, { z: 16 * sc, r: 12.5 * sc }, { z: 21 * sc, r: 8 * sc }, { z: 24 * sc, r: 0 }],
      { n: cn, jB: 0.16, seed: sd, cap: false, color: (z) => shade(pc, 0.82 + 0.22 * clamp01((z / sc - 7) / 17)) });
  }
}

const BUILD = { yosemite, zion, scotlinks, fuji };

export function addVista(group, h, level) {
  const id = h && h.th && h.th.id, fn = BUILD[id];
  if (!fn || !group || h.range || h.targets) return null;
  const lv = level === undefined || level === null ? 1 : Math.max(-1, Math.min(3, Math.round(level)));
  const F = frame(h), seed = (Math.round((h.len || 0) * 13) ^ Math.round(F.gx * 7919) ^ Math.round(F.gy * 31) ^ 0x5157) | 0;
  const B = new Builder();
  fn(B, F, rng(seed), DETAIL[lv], COUNT[lv], seed, h);
  if (!B.pos.length) return null;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(B.pos, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(B.col, 3));
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  // flatShading derives normals per pixel, so DoubleSide is safe regardless of winding
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = "vista:" + id;
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.matrixAutoUpdate = false;
  mesh.updateMatrix();
  mesh.userData.vista = { id, level: lv, tris: B.pos.length / 9 };
  group.add(mesh);
  return mesh;
}
