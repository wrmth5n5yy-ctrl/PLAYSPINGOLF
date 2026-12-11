// Course furniture built in Blender (assets-src/props.py -> public/assets/props.glb) and placed per hole:
// tee markers, a tee sign with the hole number, a bench, a ball washer and flower beds at each tee; a cart path
// along the fairway with a cart parked near the tee; shrubs and rocks in the rough and along pond banks.
// Everything is instanced (one draw call per prop part) and the amount follows the graphics preset.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const SRC = './assets/props.glb';
let lib = null, loading = false, pending = null;
function load(onDone) {
  if (lib) return onDone();
  pending = onDone; if (loading) return; loading = true;
  new GLTFLoader().load(SRC, (g) => {
    lib = {};
    g.scene.updateMatrixWorld(true);
    g.scene.traverse((o) => {
      if (!o.isMesh) return;
      // a multi-material object arrives as a group of meshes; keep each part with its offset inside the prop
      let top = o; while (top.parent && top.parent !== g.scene) top = top.parent;
      const name = top.name;
      o.geometry.userData.keep = true; // shared by every hole: never disposed on hole changes
      (lib[name] = lib[name] || []).push({ geo: o.geometry, mat: o.material, local: top === o ? new THREE.Matrix4() : new THREE.Matrix4().copy(top.matrixWorld).invert().multiply(o.matrixWorld) });
    });
    loading = false; const p = pending; pending = null; p && p();
  }, undefined, () => { loading = false; lib = {}; });
}

const R = (seed) => () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

function signTexture(hole) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 148; const g = c.getContext('2d');
  g.fillStyle = '#123a24'; g.fillRect(0, 0, 256, 148); g.strokeStyle = '#d8c48a'; g.lineWidth = 6; g.strokeRect(6, 6, 244, 136);
  g.fillStyle = '#f4ecd2'; g.textAlign = 'center'; g.font = 'bold 58px Fredoka, Arial, sans-serif'; g.fillText(String(hole.num || ''), 128, 74);
  g.font = '600 24px Fredoka, Arial, sans-serif'; g.fillText(`PAR ${hole.par} · ${Math.round(hole.len)} YDS`, 128, 118);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

// ctx: { group, hole, theme, level, heightAt, toWorld, terrainFor }
export function buildProps(ctx) {
  load(() => { if (ctx.group.parent) place(ctx); });
}

function place(ctx) {
  const { group, hole: h, level, heightAt, toWorld, terrainFor } = ctx;
  if (!lib || !h.path || h.targets) return;
  const rnd = R(Math.round(h.len * 31 + h.gx * 7));
  const items = {}; // name -> list of matrices
  const Q = new THREE.Quaternion(), S = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  // solid furniture becomes an obstacle for the ball (the game's obstHit): footprint radius and height in yards at scale 1
  const SOLID = { golf_cart: [1.1, 2.0], bench: [0.75, 0.95], ball_washer: [0.16, 1.2], tee_sign: [0.62, 1.4], rock_1: [0.58, 0.33], rock_2: [0.54, 0.48], rock_3: [0.8, 0.28] };
  h.props = [];
  const put = (name, x, y, yaw, s = 1, sy = s, dz = 0) => {
    if (!lib[name]) return;
    if (SOLID[name]) h.props.push({ x, y, r: SOLID[name][0] * s, h: SOLID[name][1] * sy, k: name });
    Q.setFromAxisAngle(up, yaw); S.set(s, sy, s);
    (items[name] = items[name] || []).push(new THREE.Matrix4().compose(toWorld(x, y, heightAt(x, y) + dz), Q, S));
  };
  const free = (x, y, r) => {
    const k = terrainFor(h, x, y); if (k !== 'rough') return false;
    for (const t of h.trees) if (Math.hypot(t.x - x, t.y - y) < t.r + r) return false;
    for (const p of h.props) if (Math.hypot(p.x - x, p.y - y) < p.r + r + 0.5) return false;
    for (const d of h.decor || []) if (Math.hypot(d.x - x, d.y - y) < d.w / 2 + r + 2) return false;
    for (const b of h.bunkers) if (Math.hypot(b.x - x, b.y - y) < b.r + r + 0.8) return false;
    return true;
  };
  // hole direction off the tee; yaw for an object facing down the hole
  const p0 = h.path[0], p1 = h.path[Math.min(2, h.path.length - 1)], dl = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) || 1;
  const fx = (p1[0] - p0[0]) / dl, fy = (p1[1] - p0[1]) / dl, rx = fy, ry = -fx, face = Math.atan2(fx, fy);
  const at = (lat, fwd) => [rx * lat + fx * fwd, ry * lat + fy * fwd];
  // tee complex
  for (const s of [-1, 1]) { const [x, y] = at(s * 4, 1); put('tee_marker', x, y, face); }
  { const [x, y] = at(-8.5, -4); put('tee_sign', x, y, face + Math.PI); signAt(group, h, x, y, face + Math.PI, heightAt, toWorld); }
  { const [x, y] = at(9, -5); put('bench', x, y, face + Math.PI * 0.5 + 0.35); }
  { const [x, y] = at(-6.5, -3.2); put('ball_washer', x, y, face); }
  for (const s of [-1, 1]) { const [x, y] = at(s * 13, -8); put('flowerbed', x, y, rnd() * 6.28, 1.1); }
  // flower bed and shrubs behind the green
  { const bx = h.gx + fx * (h.gr + 11), by = h.gy + fy * (h.gr + 11); if (free(bx, by, 2)) put('flowerbed', bx, by, rnd() * 6.28, 1.3); }
  // cart path: a strip just off the fairway on one side, following the hole
  const side = (h.water.length && h.water[0].x * rx + h.water[0].y * ry > 0) ? -1 : 1;
  cartPath(group, h, side, heightAt, toWorld, terrainFor);
  { const p = h.path[Math.min(3, h.path.length - 1)], q = h.path[Math.min(4, h.path.length - 1)], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, nx = (q[1] - p[1]) / l, ny = -(q[0] - p[0]) / l;
    const off = (h.fw / 2 + 4.2) * side, cx = p[0] + nx * off, cy = p[1] + ny * off; if (terrainFor(h, cx, cy) === 'rough' && !h.trees.some(t => Math.hypot(t.x - cx, t.y - cy) < 1.6 + t.r * 0.3)) put('golf_cart', cx, cy, Math.atan2(q[0] - p[0], q[1] - p[1]), 1, 1, 0.04); }
  // scattered shrubs and rocks in the rough, plus rocks along pond banks
  const nShrub = level < 0 ? 46 : level === 0 ? 34 : level === 1 ? 18 : 6, nRock = level < 0 ? 30 : level === 0 ? 22 : level === 1 ? 12 : 4;
  const dist = (x, y) => { let d = 1e9; for (let i = 1; i < h.path.length; i++) { const a = h.path[i - 1], b = h.path[i], vx = b[0] - a[0], vy = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * vx + (y - a[1]) * vy) / (vx * vx + vy * vy || 1))); d = Math.min(d, Math.hypot(x - a[0] - vx * t, y - a[1] - vy * t)); } return d; };
  const scatter = (n, name, rmin, rmax, minLat) => {
    for (let k = 0, tries = 0; k < n && tries < n * 30; tries++) {
      const t = rnd(), i = Math.floor(t * (h.path.length - 1)), a = h.path[i], s = rnd() < 0.5 ? -1 : 1, lat = h.fw / 2 + minLat + rnd() * 45;
      const b = h.path[Math.min(h.path.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, x = a[0] + (b[1] - a[1]) / l * lat * s + (rnd() - 0.5) * 8, y = a[1] - (b[0] - a[0]) / l * lat * s + (rnd() - 0.5) * 8;
      if (!free(x, y, 1.5) || dist(x, y) < h.fw / 2 + minLat || Math.hypot(x - h.gx, y - h.gy) < h.gr + 8 || Math.hypot(x, y) < 16) continue;
      const sc = rmin + rnd() * (rmax - rmin); put(name, x, y, rnd() * 6.28, sc, sc * (0.8 + rnd() * 0.4), name.startsWith('rock') ? -0.12 * sc : 0); k++;
    }
  };
  scatter(nShrub, 'shrub', 0.8, 1.6, 9);
  for (const r of ['rock_1', 'rock_2', 'rock_3']) scatter(Math.ceil(nRock / 3), r, 0.5, 1.4, 11);
  for (const w of h.water) for (let k = 0; k < (level >= 2 ? 1 : 3); k++) {
    const a = rnd() * 6.28, d = w.r + 0.4 + rnd() * 1.4, x = w.x + Math.cos(a) * d, y = w.y + Math.sin(a) * d;
    if (terrainFor(h, x, y) === 'rough') put(['rock_1', 'rock_2', 'rock_3'][k % 3], x, y, rnd() * 6.28, 0.5 + rnd() * 0.6, 0.6, -0.1);
  }
  // one InstancedMesh per prop part
  for (const name in items) for (const part of lib[name]) {
    const list = items[name], im = new THREE.InstancedMesh(part.geo, part.mat, list.length), M = new THREE.Matrix4();
    list.forEach((m, i) => im.setMatrixAt(i, M.multiplyMatrices(m, part.local)));
    if (/tint_marker/.test(part.mat.name || '')) { im.material = part.mat.clone(); im.material.color.set('#2f6fd8'); }
    im.castShadow = level <= 1 && name !== 'flowerbed'; im.receiveShadow = true; im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere();
    group.add(im);
  }
}

function signAt(group, h, x, y, yaw, heightAt, toWorld) {
  const part = lib.tee_sign_face && lib.tee_sign_face[0]; if (!part) return;
  const tex = signTexture(h), m = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7 });
  const mesh = new THREE.Mesh(part.geo, m);
  mesh.position.copy(toWorld(x, y, heightAt(x, y))); mesh.rotation.y = yaw; mesh.castShadow = true;
  mesh.userData.disp = [tex, m]; group.add(mesh);
}

function cartPath(group, h, side, heightAt, toWorld, terrainFor) {
  // offset the hole's centre line to one side of the fairway, resample every yard (the ground mesh's own spacing, so the
  // strip follows every bump instead of cutting into it), drape it on the ground
  const pts = [], P = h.path, off = (h.fw / 2 + 4.2) * side;
  for (let i = 0; i < P.length - 1; i++) {
    const a = P[i], b = P[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = (b[1] - a[1]) / l, ny = -(b[0] - a[0]) / l;
    for (let s = 0; s < l; s += 1) pts.push([a[0] + (b[0] - a[0]) * s / l + nx * off, a[1] + (b[1] - a[1]) * s / l + ny * off]);
  }
  // the path stays on rough, off the green surrounds, and goes round tree trunks and bunker lips (it is cut there instead)
  const ok = (x, y) => { const k = terrainFor(h, x, y); if (k !== 'rough' || Math.hypot(x - h.gx, y - h.gy) <= h.gr + 6) return false;
    for (const t of h.trees) if (Math.abs(t.x - x) < 8 && Math.abs(t.y - y) < 8 && Math.hypot(t.x - x, t.y - y) < 1.6 + t.r * 0.25) return false;
    for (const b of h.bunkers) if (Math.hypot(b.x - x, b.y - y) < b.r + 2) return false;
    return true; };
  const pos = [], idx = [], W = 1.2;
  let run = 0;
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
    if (!ok(x1, y1) || !ok(x0, y0)) { run = 0; continue; }
    const l = Math.hypot(x1 - x0, y1 - y0) || 1, nx = (y1 - y0) / l * W, ny = -(x1 - x0) / l * W;
    const v = pos.length / 3;
    for (const [x, y] of [[x0 + nx, y0 + ny], [x0 - nx, y0 - ny], [x1 + nx, y1 + ny], [x1 - nx, y1 - ny]]) { const p = toWorld(x, y, heightAt(x, y) + 0.06); pos.push(p.x, p.y, p.z); }
    idx.push(v, v + 2, v + 1, v + 1, v + 2, v + 3); run++;
  }
  if (!pos.length) return;
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.MeshStandardMaterial({ color: 0xb8b3a6, roughness: 0.95, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 });
  const mesh = new THREE.Mesh(g, m); mesh.receiveShadow = true; mesh.userData.disp = [g, m]; group.add(mesh);
}
