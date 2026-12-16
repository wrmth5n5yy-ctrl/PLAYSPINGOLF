// Post-processing: colour grading on Medium and up, ambient occlusion on Ultra.
// Everything stays sharp: no film grain, no motion blur, bloom only on bright highlights (sun glints, white clouds).
import * as THREE from 'three';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';

// Runs in linear light before tone mapping (the OutputPass does ACES + sRGB afterwards).
const GradeShader = {
  name: 'PSGGrade',
  uniforms: { uSunUV: { value: new THREE.Vector2() }, uShafts: {value:0}, tDiffuse: { value: null }, uSat: { value: 0.92 }, uContrast: { value: 1.06 }, uLime: { value: 0.35 }, uVig: { value: 0.22 }, uWarm: { value: 0.015 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform vec2 uSunUV; uniform float uShafts; uniform sampler2D tDiffuse; uniform float uSat, uContrast, uLime, uVig, uWarm; varying vec2 vUv;
    void main(){
      vec4 c = texture2D(tDiffuse, vUv); vec3 col = max(c.rgb, 0.0);
      // Ultra only: integrate bright sky along the projected sun direction.
      if (uShafts > 0.0) {
        vec2 ray = uSunUV - vUv;
        float visibility = 0.0;
        for (int i=1; i<=8; ++i) {
          vec3 tap = texture2D(tDiffuse, vUv + ray * (float(i) * 0.103)).rgb;
          visibility += smoothstep(0.55, 1.8, dot(tap,vec3(0.2126,0.7152,0.0722)));
        }
        col += vec3(1.0,0.84,0.60) * (visibility * uShafts * 0.012) * max(0.0,1.0-length(ray)*1.4);
      }
      float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
      // tame the electric yellow-green that cheap grass shading produces, keep deep greens rich
      float lime = clamp((col.g - max(col.r, col.b)) / max(col.g, 1e-4), 0.0, 1.0) * clamp(col.r / max(col.g, 1e-4) * 1.6, 0.0, 1.0);
      col = mix(col, vec3(l) * vec3(0.92, 1.04, 0.9), lime * uLime);
      col = mix(vec3(l), col, uSat);
      col = pow(max(col / 0.18, 0.0), vec3(uContrast)) * 0.18;          // filmic contrast around mid-grey
      col *= vec3(1.0 + uWarm, 1.0, 1.0 - uWarm);
      vec2 q = vUv - 0.5; col *= 1.0 - uVig * dot(q, q) * 2.0;           // gentle vignette
      gl_FragColor = vec4(col, c.a);
    }`,
};

let P = null;
export function setupPost(composer, scene, camera, renderer) {
  const size = renderer.getSize(new THREE.Vector2());
  const grade = new ShaderPass(GradeShader);
  const ao = new GTAOPass(scene, camera, Math.max(2, size.x), Math.max(2, size.y));
  ao.output = GTAOPass.OUTPUT.Default;
  ao.blendIntensity = 0.55;
  ao.updateGtaoMaterial({ radius: 0.45, distanceExponent: 2, thickness: 0.8, scale: 0.85, samples: 12 });
  ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 12 });
  const bloom = new UnrealBloomPass(new THREE.Vector2(size.x, size.y), 0.16, 0.45, 0.9);
  // order: render -> AO -> bloom -> grade -> output
  composer.insertPass(ao, 1); composer.insertPass(bloom, 2); composer.insertPass(grade, 3);
  P = { composer, grade, ao, bloom, level: null };
  applyLevel(1);
  return P;
}
const projected = new THREE.Vector3();
export function applyLevel(level, camera, sun) {
  if (P) {
    const u=P.grade.uniforms;
    u.uShafts.value=0;
    if (level<0 && sun.intensity>0.5 && sun.userData.dir) {
      camera.updateMatrixWorld();
      projected.copy(sun.userData.dir).transformDirection(camera.matrixWorldInverse);
      if (projected.z<0) {
        projected.applyMatrix4(camera.projectionMatrix);
        const edge=Math.max(Math.abs(projected.x),Math.abs(projected.y));
        u.uSunUV.value.set(projected.x*.5+.5,projected.y*.5+.5);
        u.uShafts.value=Math.min(1,sun.intensity*.4)*THREE.MathUtils.clamp((1-edge)*6,0,1);
      }
    }
  }
  if (!P || P.level === level) return; P.level = level;
  P.ao.enabled = level < 0;
  P.bloom.enabled = false; // HDR sky is far above 1.0, so bloom hazes the whole frame; kept off until there is a highlight-only mask
  P.grade.enabled = level <= 1;
}
// true when the composer should be used for this frame
export const usePost = (level) => !!P && level <= 1;
