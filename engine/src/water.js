// Ponds and lakes: one mesh per hole that follows the real shoreline (the union of the hole's water circles).
// Every vertex knows the water depth (lake level minus the ground height), which drives the look:
// clear, lighter water in the shallows showing the bank underneath, deep colour further out, a soft foam line
// at the shore, animated ripples and sky reflections from the scene's HDR environment.
import * as THREE from 'three';

export function buildWater(ctx) {
  const { hole, theme, heightAt, toWorld, colorOf, normalMap, patchFog } = ctx;
  const W = hole.water; if (!W.length) return null;
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  for (const w of W) { x0 = Math.min(x0, w.x - w.r - 2); x1 = Math.max(x1, w.x + w.r + 2); y0 = Math.min(y0, w.y - w.r - 2); y1 = Math.max(y1, w.y + w.r + 2); }
  // fine grid: the shoreline is where the interpolated depth crosses 0, so a coarse grid draws it as a sawtooth
  const step = 0.45, nx = Math.ceil((x1 - x0) / step) + 1, ny = Math.ceil((y1 - y0) / step) + 1;
  // lake level at a point: the level of the circle it is in, else of the nearest circle edge
  const levelAt = (x, y) => { let best = null, bd = 1e9; for (const w of W) { const d = Math.hypot(x - w.x, y - w.y) - w.r; if (d < bd) { bd = d; best = w; } } return { z: best.z !== undefined ? best.z : 0.025, d: bd }; };
  const pos = [], dep = [], idx = [], vid = new Int32Array(nx * ny).fill(-1);
  const vert = (i, j) => {
    const k = j * nx + i; if (vid[k] >= 0) return vid[k];
    const x = x0 + i * step, y = y0 + j * step, L = levelAt(x, y), p = toWorld(x, y, L.z);
    vid[k] = pos.length / 3; pos.push(p.x, p.y, p.z); dep.push(L.z - heightAt(x, y)); return vid[k];
  };
  const wet = (i, j) => levelAt(x0 + i * step, y0 + j * step).d < 1.2; // a little past the circle so the surface meets the bank
  for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    if (!(wet(i, j) || wet(i + 1, j) || wet(i, j + 1) || wet(i + 1, j + 1))) continue;
    const a = vert(i, j), b = vert(i + 1, j), c = vert(i, j + 1), d = vert(i + 1, j + 1);
    idx.push(a, b, c, b, d, c); // counter-clockwise seen from above (game y maps to -z)
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('depth', new THREE.Float32BufferAttribute(dep, 1));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(pos.length).map((_, k) => (k % 3 === 1 ? 1 : 0)), 3));
  g.setIndex(idx);
  const deep = colorOf(theme.water[2]).multiplyScalar(0.5), shallow = colorOf(theme.water[1]).lerp(colorOf(theme.water[2]), 0.35).multiplyScalar(0.62);
  const m = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.05, metalness: 0, normalMap, normalScale: new THREE.Vector2(0.25, 0.25),
    envMapIntensity: 1.15, ior: 1.33, specularIntensity: 1, transparent: true, depthWrite: false });
  m.onBeforeCompile = (sh) => {
    patchFog(sh);
    sh.uniforms.uDeep = { value: deep }; sh.uniforms.uShallow = { value: shallow };
    sh.vertexShader = 'attribute float depth; varying float vDepth; varying vec3 vWp;\n' + sh.vertexShader.replace('#include <worldpos_vertex>',
      '#include <worldpos_vertex>\n vDepth = depth; vWp = (modelMatrix * vec4(transformed, 1.)).xyz;');
    sh.fragmentShader = 'varying float vDepth; varying vec3 vWp; uniform float uTime; uniform vec3 uDeep, uShallow;\n' + sh.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        float dd = clamp(vDepth, 0., 2.);
        diffuseColor.rgb = mix(uShallow, uDeep, smoothstep(0.05, 0.9, dd));
        float shore = 1. - smoothstep(0.015, 0.07, vDepth);
        float ripple = .5 + .5 * sin(vWp.x * 1.7 + uTime * 1.3) * sin(vWp.z * 1.9 - uTime * 1.1);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.9, .94, .95), shore * (.3 + .25 * ripple) * step(0., vDepth));
        diffuseColor.a = vDepth <= 0. ? 0. : mix(.22, .95, smoothstep(0., .55, vDepth));
        if (diffuseColor.a < .01) discard;`)
      .replace('#include <normal_fragment_maps>', `
        vec2 q = vWp.xz; vec3 n1 = texture2D(normalMap, q*.06 + vec2(uTime*.012, uTime*.008)).xyz*2.-1.; vec3 n2 = texture2D(normalMap, q*.15 - vec2(uTime*.02, -uTime*.013)).xyz*2.-1.;
        vec2 nn2 = (n1.xy + n2.xy) * normalScale; vec3 wn = normalize(vec3(nn2.x, 1., -nn2.y)); normal = normalize((viewMatrix*vec4(wn,0.)).xyz);`);
  };
  const mesh = new THREE.Mesh(g, m);
  mesh.receiveShadow = true; mesh.renderOrder = 1; mesh.userData.disp = [g, m];
  return mesh;
}
