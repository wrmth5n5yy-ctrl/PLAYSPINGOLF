// Near-field grass: real 3D blades around the ball, rebuilt as the ball moves.
// One instanced draw call. Blade height, width, density and colour depend on the cut (rough, fringe, fairway, tee)
// and come from each course's palette, so the blades match the painted ground under them.
// The patch fades out towards its edge, so there is no visible circle and no popping when it moves.
import * as THREE from 'three';
import { PLANT_GLSL } from './core.js';

// Per graphics level (see quality.js): -1 Ultra, 0 High, 1 Medium, 2+ Low (no blades).
const BUDGET = { '-1': { n: 170000, r: 50 }, 0: { n: 110000, r: 42 }, 1: { n: 42000, r: 30 } };
// Heights are in yards (1 unit = 1 yard). Real rough is 5-10 cm, first cut ~4 cm, fairway ~1.5 cm.
const CUT = {
  rough:   { w: 1.0,  h: [0.09, 0.22], wid: [1.0, 2.2], col: 'rough',  var: 0.22 },
  fringe:  { w: 0.85, h: [0.035, 0.055], wid: [0.8, 1.3], col: 'collar', var: 0.12 },
  tee:     { w: 0.7,  h: [0.028, 0.045], wid: [0.7, 1.1], col: 'tee',    var: 0.1 },
  fairway: { w: 0.75, h: [0.022, 0.038], wid: [0.7, 1.1], col: 'fair',   var: 0.14 },
};

let mesh = null, geo = null, mat = null, at = null;

function bladeGeometry() {
  // A tapered, slightly curved blade: 5 rows of 2 vertices. color.r carries 0 at the root to 1 at the tip.
  const pos = [], col = [], nor = [], idx = [], rows = 5;
  for (let k = 0; k < rows; k++) {
    const t = k / (rows - 1), half = 0.011 * (1 - t * 0.92), bend = 0.18 * t * t; // bend is a fraction of height
    pos.push(-half, t, bend, half, t, bend);
    col.push(t, t, t, t, t, t);
    nor.push(0, 0.9, -0.43, 0, 0.9, -0.43);
  }
  for (let k = 0; k < rows - 1; k++) { const a = k * 2; idx.push(a, a + 1, a + 3, a, a + 3, a + 2); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  return g;
}

function material(shared, patchFog) {
  const m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.85, metalness: 0, color: 0xffffff });
  m.userData.focus = { value: new THREE.Vector3() };
  m.userData.radius = { value: 40 };
  m.onBeforeCompile = (sh) => {
    patchFog(sh); // shared fog + uTime/uWind/uSnow uniforms from the core engine
    sh.uniforms.uFocus = m.userData.focus; sh.uniforms.uRadius = m.userData.radius;
    sh.vertexShader = 'uniform float uTime; uniform vec2 uWind; uniform vec3 uFocus; uniform float uRadius; attribute vec3 color; varying float vT;\n' +
      sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vT = color.r;
      vec3 ip = instanceMatrix[3].xyz;
      float d = length(ip.xz - uFocus.xz);
      float fade = smoothstep(uRadius, uRadius * 0.72, d);           // shrink blades towards the patch edge
      transformed.y *= fade;
      float ph = ip.x * 1.7 + ip.z * 1.3;
      float ws = 0.35 + min(length(uWind), 25.0) * 0.045;
      float tip = vT * vT;
      transformed.x += (sin(uTime * 2.1 + ph) * 0.22 * ws + uWind.x * 0.012) * tip;
      transformed.z += (cos(uTime * 1.7 + ph) * 0.18 * ws - uWind.y * 0.012) * tip;`);
    sh.fragmentShader = PLANT_GLSL + 'varying float vT; uniform float uSnow;\n' + sh.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      normal *= faceDirection;                                       // light both sides of a blade like the turf under it`).replace('#include <color_fragment>', `#include <color_fragment>
      diffuseColor.rgb = plantCol(diffuseColor.rgb, .85) * mix(0.55, 1.18, vT); // darker near the soil, lit tips
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.92, 0.95, 0.98), uSnow * 0.55 * vT);`);
  };
  return m;
}

// ctx: { scene, hole, fx, fy, terrainFor, theme, level, mobile, toWorld, heightAt, colorOf, patchFog }
export function buildGrass(ctx) {
  const { scene, hole, fx, fy, terrainFor, theme, level, mobile } = ctx;
  at = { x: fx, y: fy };
  if (mesh) { scene.remove(mesh); mesh.dispose && mesh.dispose(); mesh = null; }
  const b = level >= 2 ? null : BUDGET[level];
  if (!b) return null;
  const mul = ctx.mul == null ? 1 : ctx.mul; if (mul <= 0) return null;
  const n = Math.round((mobile ? b.n * 0.3 : b.n) * mul), R = (mobile ? b.r * 0.8 : b.r) * Math.sqrt(Math.min(1.3, mul));
  geo = geo || bladeGeometry();
  mat = mat || material(null, ctx.patchFog);
  mat.userData.radius.value = R;
  mat.userData.focus.value.copy(ctx.toWorld(fx, fy, 0));
  const m = new THREE.InstancedMesh(geo, mat, n);
  m.receiveShadow = true; m.castShadow = false; m.frustumCulled = false;
  const cols = {}; for (const k in CUT) cols[k] = ctx.colorOf(theme[CUT[k].col] || theme.rough);
  let seed = (Math.round(fx) * 73856093) ^ (Math.round(fy) * 19349663) ^ 0x5bd1e995;
  const rnd = () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), C = new THREE.Color();
  let j = 0;
  for (let tries = 0; tries < n * 4 && j < n; tries++) {
    const a = rnd() * 6.2832, r = Math.sqrt(rnd()) * R, x = fx + Math.cos(a) * r, y = fy + Math.sin(a) * r;
    const kind = terrainFor(hole, x, y), cut = CUT[kind];
    if (!cut || rnd() > cut.w) continue;
    Q.setFromAxisAngle(up, rnd() * 6.2832);
    const h = cut.h[0] + rnd() * (cut.h[1] - cut.h[0]), w = cut.wid[0] + rnd() * (cut.wid[1] - cut.wid[0]);
    S.set(w, h, h); // bend scales with height
    M.compose(ctx.toWorld(x, y, ctx.heightAt(x, y)), Q, S);
    m.setMatrixAt(j, M);
    C.copy(cols[kind]).multiplyScalar(1 - cut.var / 2 + rnd() * cut.var);
    C.offsetHSL((rnd() - 0.5) * 0.035, (rnd() - 0.5) * 0.08, 0);
    m.setColorAt(j, C);
    j++;
  }
  m.count = j;
  m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true;
  scene.add(m); mesh = m;
  return at;
}
export const grassInfo = () => (mesh ? mesh.count : 0);
