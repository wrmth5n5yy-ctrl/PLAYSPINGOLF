// PLAYSPINGOLF 3D engine (core). Reconstructed from the shipped bundle so it can be maintained as source.
// Three.js r187 comes from npm. Short names below are the names the original build gave these classes;
// they are kept so the reconstructed code behaves exactly like the shipped engine.
import { buildEdges, EDGE_RANGE } from './edges.js';
import * as THREE from "three";
import { HDRLoader } from "three/addons/loaders/HDRLoader.js";
import { Sky } from "three/addons/objects/Sky.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { ext } from "./ext.js";
import { buildGrass, grassInfo } from "./grass.js";
import { buildWater } from "./water.js";
import { buildProps } from "./props.js";
import { golferFrame, golferOutfit, golferInfo } from "./golfer.js";
import { addVista } from "./vistas.js";
import { setupPost, applyLevel, usePost } from "./post.js";
import { detectTier, QUALITY_LEVEL, LEVEL_NAME } from "./quality.js";

const ai = (o, k, v) => {
  k = typeof k !== "symbol" ? k + "" : k;
  if (k in o) Object.defineProperty(o, k, { enumerable: true, configurable: true, writable: true, value: v });
  else o[k] = v;
  return v;
};
const V = THREE.Vector3,
  Ye = THREE.Vector2,
  tt = THREE.Vector4,
  Le = THREE.Matrix4,
  vt = THREE.Euler,
  Be = THREE.Quaternion,
  $t = THREE.Box3,
  xe = THREE.Color;
const Ii = THREE.TextureLoader,
  an = THREE.DataTexture,
  xs = THREE.CanvasTexture,
  Da = HDRLoader,
  Un = THREE.DataUtils,
  Ss = THREE.DefaultLoadingManager;
const Ct = THREE.Group,
  Pe = THREE.Mesh,
  ln = THREE.InstancedMesh,
  gs = THREE.Scene,
  At = THREE.PerspectiveCamera,
  nr = THREE.FogExp2;
const _n = THREE.Material,
  ft = THREE.MeshStandardMaterial,
  Ui = THREE.MeshPhysicalMaterial,
  ws = THREE.MeshPhongMaterial,
  Vi = THREE.MeshBasicMaterial,
  Wi = THREE.MeshDepthMaterial,
  Vt = THREE.ShaderMaterial,
  We = THREE.ShaderChunk;
const pt = THREE.BufferGeometry,
  ht = THREE.BufferAttribute,
  Fe = THREE.Float32BufferAttribute;
const jn = THREE.CylinderGeometry,
  Bn = THREE.SphereGeometry,
  Dn = THREE.PlaneGeometry,
  vs = THREE.CircleGeometry,
  ur = THREE.RingGeometry,
  zi = THREE.CapsuleGeometry,
  Wn = THREE.BoxGeometry,
  ys = THREE.ConeGeometry,
  cr = THREE.IcosahedronGeometry;
const Ga = THREE.WebGLRenderer,
  It = THREE.WebGLRenderTarget,
  Rs = THREE.PMREMGenerator,
  Ms = Sky,
  La = EffectComposer,
  Aa = RenderPass,
  Ca = OutputPass;
const zr = THREE.DirectionalLight,
  dr = THREE.HemisphereLight;
const xn = THREE.RepeatWrapping,
  zt = THREE.SRGBColorSpace,
  Nt = THREE.DoubleSide,
  kt = THREE.BackSide,
  en = THREE.LinearMipmapLinearFilter,
  rt = THREE.LinearFilter;
const Ys = THREE.EquirectangularReflectionMapping,
  Oi = THREE.ACESFilmicToneMapping,
  Fi = THREE.PCFShadowMap,
  jt = THREE.HalfFloatType,
  Ea = THREE.RGBADepthPacking,
  un = THREE.RGBAFormat;

var Vh = "./assets/day-ZXGI2362.hdr";
var Uh = "./assets/sunset-5WNJDQ2I.hdr";
var Wh = "./assets/night-ZWJ4BG3N.hdr";
var Ih = "./assets/grass_diff-GY4I3ADD.jpg";
var Nh = "./assets/grass_nor-PMW4D4XR.jpg";
var Fh = "./assets/sand_diff-W5AL7ADK.jpg";
var Eh = "./assets/sand_nor-345KVXMN.jpg";
var Oh = {
  day: { u: 0.6003, el: 0.0537, hor: [13.6447, 9.6634, 3.9131], peak: 80697.4453125, mean: 0.7067580819129944 },
  sunset: { u: 0.6033, el: 0.0322, hor: [1.2719, 0.7608, 0.3602], peak: 294.8631896972656, mean: 0.7195783853530884 },
  night: { u: 0.5999, el: 0.2224, hor: [0.9522, 0.4072, 0.1732], peak: 45708.18359375, mean: 0.15030594170093536 },
};
var Er = class {
  constructor(e) {
    ai(this, "m_w", 123456789);
    ai(this, "m_z", 987654321);
    ai(this, "mask", 4294967295);
    ((this.m_w = (123456789 + e) & this.mask), (this.m_z = (987654321 - e) & this.mask));
  }
  random(e = 1, t = 0) {
    ((this.m_z = (36969 * (this.m_z & 65535) + (this.m_z >> 16)) & this.mask),
      (this.m_w = (18e3 * (this.m_w & 65535) + (this.m_w >> 16)) & this.mask));
    let n = ((this.m_z << 16) + (this.m_w & 65535)) >>> 0;
    return ((n /= 4294967296), (e - t) * n + t);
  }
};
var Us = class {
  constructor(e = new V(), t = new vt(), n = 0, s = 0, r = 0, o = 0, a = 0) {
    ((this.origin = e.clone()),
      (this.orientation = t.clone()),
      (this.length = n),
      (this.radius = s),
      (this.level = r),
      (this.sectionCount = o),
      (this.segmentCount = a));
  }
};
var qc = { Birch: "birch", Oak: "oak", Pine: "pine", Willow: "willow" },
  Or = { Single: "single", Double: "double" },
  wc = { Ash: "ash", Aspen: "aspen", Pine: "pine", Oak: "oak" },
  Qi = { Deciduous: "deciduous", Evergreen: "evergreen" };
var Hi = class {
  constructor() {
    ((this.seed = 0),
      (this.type = Qi.Deciduous),
      (this.bark = { type: qc.Oak, tint: 16777215, flatShading: !1, textured: !0, textureScale: { x: 1, y: 1 } }),
      (this.branch = {
        levels: 3,
        angle: { 1: 70, 2: 60, 3: 60 },
        children: { 0: 7, 1: 7, 2: 5 },
        force: { direction: { x: 0, y: 1, z: 0 }, strength: 0.01 },
        gnarliness: { 0: 0.15, 1: 0.2, 2: 0.3, 3: 0.02 },
        length: { 0: 20, 1: 20, 2: 10, 3: 1 },
        radius: { 0: 1.5, 1: 0.7, 2: 0.7, 3: 0.7 },
        sections: { 0: 12, 1: 10, 2: 8, 3: 6 },
        segments: { 0: 8, 1: 6, 2: 4, 3: 3 },
        start: { 1: 0.4, 2: 0.3, 3: 0.3 },
        taper: { 0: 0.7, 1: 0.7, 2: 0.7, 3: 0.7 },
        twist: { 0: 0, 1: 0, 2: 0, 3: 0 },
      }),
      (this.leaves = {
        type: wc.Oak,
        billboard: Or.Double,
        angle: 10,
        count: 1,
        start: 0,
        size: 2.5,
        sizeVariance: 0.7,
        tint: 16777215,
        alphaTest: 0.5,
      }),
      (this.trellis = {
        enabled: !1,
        position: { x: 0, y: 0, z: -2 },
        width: 10,
        height: 20,
        spacing: 2,
        force: { strength: 0.02, maxDistance: 3, falloff: 1 },
        cylinderRadius: 0.05,
        visible: !0,
        color: 9127187,
      }));
  }
  copy(e, t = this) {
    for (let n in e)
      e.hasOwnProperty(n) && t.hasOwnProperty(n) && (typeof e[n] == "object" && e[n] !== null ? this.copy(e[n], t[n]) : (t[n] = e[n]));
  }
};
var Ph = {
  seed: 26867,
  type: "deciduous",
  bark: { type: "oak", tint: 13552830, flatShading: !1, textured: !0, textureScale: { x: 0.5, y: 5 } },
  branch: {
    levels: 2,
    angle: { 1: 48, 2: 75, 3: 60 },
    children: { 0: 10, 1: 3, 2: 3 },
    force: { direction: { x: 0, y: 1, z: 0 }, strength: -0.02 },
    gnarliness: { 0: 0.11, 1: 0.09, 2: 0.05, 3: 0.09 },
    length: { 0: 23.87, 1: 18, 2: 5.59, 3: 4.6 },
    radius: { 0: 0.81, 1: 0.56, 2: 0.76, 3: 0.7 },
    sections: { 0: 12, 1: 10, 2: 10, 3: 10 },
    segments: { 0: 8, 1: 6, 2: 4, 3: 3 },
    start: { 1: 0.53, 2: 0.33, 3: 0 },
    taper: { 0: 0.7, 1: 0.7, 2: 0.7, 3: 0.7 },
    twist: { 0: 0.3, 1: -0.07, 2: 0, 3: 0 },
  },
  leaves: {
    type: "ash",
    billboard: "double",
    angle: 55,
    count: 30,
    start: 0,
    size: 2.05,
    sizeVariance: 0.717,
    tint: 16777215,
    alphaTest: 0.5,
  },
  trellis: { enabled: !1 },
};
var Gh = {
  seed: 36330,
  type: "deciduous",
  bark: { type: "oak", tint: 13552830, flatShading: !1, textured: !0, textureScale: { x: 0.5, y: 5 } },
  branch: {
    levels: 3,
    angle: { 1: 48, 2: 75, 3: 60 },
    children: { 0: 7, 1: 4, 2: 3 },
    force: { direction: { x: 0, y: 1, z: 0 }, strength: -0.06 },
    gnarliness: { 0: 0.03, 1: 0.25, 2: 0.2, 3: 0.09 },
    length: { 0: 43.47, 1: 27.14, 2: 9.51, 3: 4.6 },
    radius: { 0: 2, 1: 0.63, 2: 0.76, 3: 0.7 },
    sections: { 0: 12, 1: 8, 2: 6, 3: 4 },
    segments: { 0: 12, 1: 6, 2: 4, 3: 3 },
    start: { 1: 0.23, 2: 0.33, 3: 0 },
    taper: { 0: 0.7, 1: 0.7, 2: 0.7, 3: 0.7 },
    twist: { 0: 0.09, 1: -0.07, 2: 0, 3: 0 },
  },
  leaves: {
    type: "ash",
    billboard: "double",
    angle: 55,
    count: 16,
    start: 0,
    size: 2.67,
    sizeVariance: 0.72,
    tint: 16777215,
    alphaTest: 0.5,
  },
  trellis: { enabled: !1 },
};
var Jh = {
  seed: 29919,
  type: "deciduous",
  bark: { type: "oak", tint: 13552830, flatShading: !1, textured: !0, textureScale: { x: 0.5, y: 5 } },
  branch: {
    levels: 3,
    angle: { 1: 39, 2: 39, 3: 51 },
    children: { 0: 10, 1: 4, 2: 3 },
    force: { direction: { x: 0, y: 1, z: 0 }, strength: -0.010869565217391311 },
    gnarliness: { 0: -0.05, 1: 0.2, 2: 0.16, 3: 0.049999999999999996 },
    length: { 0: 45, 1: 29.42, 2: 15.3, 3: 4.6 },
    radius: { 0: 3.03, 1: 0.53, 2: 0.79, 3: 1.11 },
    sections: { 0: 12, 1: 8, 2: 6, 3: 4 },
    segments: { 0: 8, 1: 6, 2: 4, 3: 3 },
    start: { 1: 0.32, 2: 0.34, 3: 0 },
    taper: { 0: 0.7, 1: 0.6199999999999999, 2: 0.7599999999999999, 3: 0 },
    twist: { 0: 0.09, 1: -0.07, 2: 0, 3: 0 },
  },
  leaves: {
    type: "ash",
    billboard: "double",
    angle: 30,
    count: 10,
    start: 0.01,
    size: 4.62,
    sizeVariance: 0.72,
    tint: 16777215,
    alphaTest: 0.5,
  },
  trellis: { enabled: !1 },
};
var Qh = {
  seed: 36330,
  type: "deciduous",
  bark: { type: "birch", tint: 16777215, flatShading: !1, textured: !0, textureScale: { x: 1, y: 1 } },
  branch: {
    levels: 2,
    angle: { 1: 70, 2: 35, 3: 7 },
    children: { 0: 4, 1: 3, 2: 3 },
    force: { direction: { x: 0, y: 1, z: 0 }, strength: 0.010869565217391311 },
    gnarliness: { 0: 0.04, 1: -0.010000000000000007, 2: 0.12, 3: 0.02 },
    length: { 0: 23.99, 1: 3.36, 2: 7.699999999999999, 3: 1 },
    radius: { 0: 0.36999999999999994, 1: 0.41, 2: 0.7, 3: 0.7 },
    sections: { 0: 12, 1: 10, 2: 8, 3: 6 },
    segments: { 0: 8, 1: 6, 2: 4, 3: 3 },
    start: { 1: 0.44999999999999996, 2: 0.32999999999999996, 3: 0 },
    taper: { 0: 0.37, 1: 0.13, 2: 0.7, 3: 0.7 },
    twist: { 0: 0, 1: 0, 2: 0, 3: 0 },
  },
  leaves: {
    type: "aspen",
    billboard: "double",
    angle: 30,
    count: 13,
    start: 0.2,
    size: 2.5,
    sizeVariance: 0.7,
    tint: 16775778,
    alphaTest: 0.5,
  },
  trellis: { enabled: !1 },
};
var Hh = {
  seed: 18020,
  type: "deciduous",
  bark: { type: "birch", tint: 16777215, flatShading: !1, textured: !0, textureScale: { x: 1, y: 1 } },
  branch: {
    levels: 2,
    angle: { 1: 75, 2: 32, 3: 7 },
    children: { 0: 10, 1: 3, 2: 3 },
    force: { direction: { x: 0, y: 1, z: 0 }, strength: 0.0148 },
    gnarliness: { 0: 0.05, 1: 0.12, 2: 0.12, 3: 0.02 },
    length: { 0: 50, 1: 6.07, 2: 11.19, 3: 1 },
    radius: { 0: 0.72, 1: 0.41, 2: 0.7, 3: 0.7 },
    sections: { 0: 12, 1: 10, 2: 8, 3: 6 },
    segments: { 0: 8, 1: 6, 2: 4, 3: 3 },
    start: { 1: 0.59, 2: 0.35, 3: 0 },
    taper: { 0: 0.37, 1: 0.13, 2: 0.7, 3: 0.7 },
    twist: { 0: 0, 1: 0, 2: 0, 3: 0 },
  },
  leaves: {
    type: "aspen",
    billboard: "double",
    angle: 30,
    count: 11,
    start: 0.124,
    size: 2.5,
    sizeVariance: 0.7,
    tint: 16775778,
    alphaTest: 0.5,
  },
  trellis: { enabled: !1 },
};
var Kh = {
  seed: 30631,
  type: "deciduous",
  bark: { type: "birch", tint: 16777215, flatShading: !1, textured: !0, textureScale: { x: 1, y: 1 } },
  branch: {
    levels: 2,
    angle: { 1: 47, 2: 63, 3: 7 },
    children: { 0: 10, 1: 6, 2: 0 },
    force: { direction: { x: 0, y: 1, z: 0 }, strength: 0.021739130434782622 },
    gnarliness: { 0: 0.05, 1: -0.030000000000000006, 2: 0.12, 3: 0.02 },
    length: { 0: 69.60000000000001, 1: 18.56, 2: 11.19, 3: 1 },
    radius: { 0: 1.11, 1: 0.5800000000000001, 2: 0.7, 3: 0.7 },
    sections: { 0: 12, 1: 10, 2: 8, 3: 6 },
    segments: { 0: 8, 1: 6, 2: 4, 3: 3 },
    start: { 1: 0.62, 2: 0.049999999999999975, 3: 0 },
    taper: { 0: 0.7000000000000001, 1: 0.13, 2: 0.7, 3: 0.7 },
    twist: { 0: 0, 1: 0, 2: 0, 3: 0 },
  },
  leaves: {
    type: "aspen",
    billboard: "double",
    angle: 36,
    count: 20,
    start: 0.15217391304347827,
    size: 3.4782608695652173,
    sizeVariance: 0.7,
    tint: 16580390,
    alphaTest: 0.5,
  },
  trellis: { enabled: !1 },
};
var Lh = {
  seed: 45590,
  type: "deciduous",
  bark: { type: "oak", tint: 13552830, flatShading: !1, textured: !0, textureScale: { x: 0.5, y: 5 } },
  branch: {
    levels: 3,
    angle: { 1: 21.521739130434785, 2: 62.608695652173914, 3: 60 },
    children: { 0: 7, 1: 3, 2: 2 },
    force: { direction: { x: 0, y: 1, z: 0 }, strength: -0.02 },
    gnarliness: { 0: 0.11, 1: 0.09, 2: 0.05, 3: 0.09 },
    length: { 0: 0.1, 1: 15.302173913043479, 2: 5.59, 3: 4.6 },
    radius: { 0: 0.5793478260869566, 1: 0.9521739130434783, 2: 0.76, 3: 0.7 },
    sections: { 0: 6, 1: 6, 2: 10, 3: 10 },
    segments: { 0: 4, 1: 4, 2: 4, 3: 3 },
    start: { 1: 0.53, 2: 0.33, 3: 0 },
    taper: { 0: 0.7, 1: 0.7, 2: 0.7, 3: 0.7 },
    twist: { 0: 0.3, 1: -0.07, 2: 0, 3: 0 },
  },
  leaves: {
    type: "ash",
    billboard: "double",
    angle: 55,
    count: 12,
    start: 0,
    size: 2.4456521739130435,
    sizeVariance: 0.717,
    tint: 14745557,
    alphaTest: 0.5,
  },
  trellis: { enabled: !1 },
};
var Ah = {
  seed: 45590,
  type: "deciduous",
  bark: { type: "oak", tint: 13552830, flatShading: !1, textured: !0, textureScale: { x: 0.5, y: 5 } },
  branch: {
    levels: 2,
    angle: { 1: 19.565217391304348, 2: 27.39130434782609, 3: 60 },
    children: { 0: 10, 1: 3, 2: 2 },
    force: { direction: { x: 0, y: 1, z: 0 }, strength: -0.02 },
    gnarliness: { 0: 0.021739130434782594, 1: 0.10869565217391308, 2: 0.05, 3: 0.09 },
    length: { 0: 0.1, 1: 19.645652173913046, 2: 7.701086956521739, 3: 4.6 },
    radius: { 0: 0.5793478260869566, 1: 0.9521739130434783, 2: 0.76, 3: 0.7 },
    sections: { 0: 3, 1: 4, 2: 10, 3: 10 },
    segments: { 0: 4, 1: 4, 2: 4, 3: 3 },
    start: { 1: 0.6413043478260869, 2: 0.7065217391304348, 3: 0 },
    taper: { 0: 0.7, 1: 0.7, 2: 0.7, 3: 0.7 },
    twist: { 0: 0.3586956521739131, 1: -0.043478260869565244, 2: 0, 3: 0 },
  },
  leaves: {
    type: "aspen",
    billboard: "double",
    angle: 55,
    count: 7,
    start: 0,
    size: 2.4456521739130435,
    sizeVariance: 0.717,
    tint: 14745557,
    alphaTest: 0.5,
  },
  trellis: { enabled: !1 },
};
var Ch = {
  seed: 31343,
  type: "evergreen",
  bark: { type: "oak", tint: 13552830, flatShading: !1, textured: !0, textureScale: { x: 0.5, y: 5 } },
  branch: {
    levels: 3,
    angle: { 1: 66.52173913043478, 2: 52.82608695652174, 3: 0 },
    children: { 0: 13, 1: 4, 2: 4 },
    force: { direction: { x: 0, y: 1, z: 0 }, strength: -0.007 },
    gnarliness: { 0: 0.05434782608695654, 1: 0.06521739130434778, 2: 0.05, 3: 0.09 },
    length: { 0: 10.958695652173914, 1: 21.81739130434783, 2: 13.130434782608695, 3: 5.529347826086957 },
    radius: { 0: 0.5793478260869566, 1: 0.9521739130434783, 2: 0.6858695652173914, 3: 0.7391304347826086 },
    sections: { 0: 4, 1: 3, 2: 3, 3: 10 },
    segments: { 0: 3, 1: 3, 2: 3, 3: 3 },
    start: { 1: 0.14130434782608695, 2: 0.29347826086956524, 3: 0 },
    taper: { 0: 0.7, 1: 0.7, 2: 0.7, 3: 0.7 },
    twist: { 0: 0.3, 1: -0.03260869565217389, 2: 0, 3: 0 },
  },
  leaves: {
    type: "pine",
    billboard: "double",
    angle: 54,
    count: 3,
    start: 0.15217391304347827,
    size: 3.0434782608695654,
    sizeVariance: 0.45652173913043476,
    tint: 10339327,
    alphaTest: 0.5,
  },
  trellis: { enabled: !1 },
};
var Dh = {
  seed: 30895,
  type: "deciduous",
  bark: { type: "oak", tint: 16774097, flatShading: !1, textured: !0, textureScale: { x: 1, y: 10 } },
  branch: {
    levels: 3,
    angle: { 1: 54, 2: 58, 3: 32 },
    children: { 0: 4, 1: 2, 2: 3 },
    force: { direction: { x: 0, y: 1, z: 0 }, strength: -0.01 },
    gnarliness: { 0: 0.07, 1: -0.08, 2: 0.11, 3: 0.09 },
    length: { 0: 28.08, 1: 4.55, 2: 9.78, 3: 7.16 },
    radius: { 0: 1, 1: 1.02, 2: 0.69, 3: 1.19 },
    sections: { 0: 16, 1: 9, 2: 8, 3: 1 },
    segments: { 0: 7, 1: 5, 2: 3, 3: 3 },
    start: { 1: 0.49, 2: 0.06, 3: 0.12 },
    taper: { 0: 0.73, 1: 0.42, 2: 0.69, 3: 0.75 },
    twist: { 0: -0.23, 1: 0.42, 2: 0, 3: 0 },
  },
  leaves: {
    type: "oak",
    billboard: "double",
    angle: 42,
    count: 14,
    start: 0.16,
    size: 1.38,
    sizeVariance: 0.7,
    tint: 14013901,
    alphaTest: 0.5,
  },
  trellis: { enabled: !1 },
};
var Bh = {
  seed: 35729,
  type: "deciduous",
  bark: { type: "oak", tint: 16774097, flatShading: !1, textured: !0, textureScale: { x: 1, y: 10 } },
  branch: {
    levels: 3,
    angle: { 1: 54, 2: 58, 3: 32 },
    children: { 0: 6, 1: 4, 2: 3 },
    force: { direction: { x: 0, y: 1, z: 0 }, strength: -0.01 },
    gnarliness: { 0: 0, 1: -0.1, 2: -0.15, 3: 0.09 },
    length: { 0: 37.24, 1: 11.08, 2: 12.39, 3: 7.16 },
    radius: { 0: 1.41, 1: 0.9, 2: 0.69, 3: 1.19 },
    sections: { 0: 8, 1: 6, 2: 3, 3: 1 },
    segments: { 0: 7, 1: 5, 2: 3, 3: 3 },
    start: { 1: 0.49, 2: 0.06, 3: 0.12 },
    taper: { 0: 0.73, 1: 0.42, 2: 0.69, 3: 0.75 },
    twist: { 0: -0.23, 1: 0.42, 2: 0, 3: 0 },
  },
  leaves: {
    type: "oak",
    billboard: "double",
    angle: 42,
    count: 18,
    start: 0.16,
    size: 2.5,
    sizeVariance: 0.7,
    tint: 14013901,
    alphaTest: 0.5,
  },
  trellis: { enabled: !1 },
};
var $h = {
  seed: 23399,
  type: "deciduous",
  bark: { type: "oak", tint: 16774097, flatShading: !1, textured: !0, textureScale: { x: 1, y: 10 } },
  branch: {
    levels: 3,
    angle: { 1: 54, 2: 43, 3: 32 },
    children: { 0: 9, 1: 5, 2: 3 },
    force: { direction: { x: 0, y: 1, z: 0 }, strength: -0.025 },
    gnarliness: { 0: -0.04, 1: 0.16, 2: -0.06, 3: 0.09 },
    length: { 0: 47.7, 1: 29.39, 2: 17.62, 3: 7.16 },
    radius: { 0: 3, 1: 0.69, 2: 0.69, 3: 1.19 },
    sections: { 0: 16, 1: 9, 2: 8, 3: 3 },
    segments: { 0: 12, 1: 5, 2: 3, 3: 3 },
    start: { 1: 0.35, 2: 0.1, 3: 0 },
    taper: { 0: 0.73, 1: 0.42, 2: 0.69, 3: 0.75 },
    twist: { 0: -0.23, 1: 0.42, 2: 0, 3: 0 },
  },
  leaves: {
    type: "oak",
    billboard: "double",
    angle: 36,
    count: 10,
    start: 0.16,
    size: 4.5,
    sizeVariance: 0.7,
    tint: 14013901,
    alphaTest: 0.5,
  },
  trellis: { enabled: !1 },
};
var ep = {
  seed: 11744,
  type: "evergreen",
  bark: { type: "pine", tint: 16777215, flatShading: !1, textured: !0, textureScale: { x: 1, y: 1 } },
  branch: {
    levels: 1,
    angle: { 1: 117, 2: 60, 3: 60 },
    children: { 0: 91, 1: 7, 2: 5 },
    force: { direction: { x: 0, y: 1, z: 0 }, strength: 0 },
    gnarliness: { 0: 0.05, 1: 0.08, 2: 0, 3: 0 },
    length: { 0: 39.55, 1: 12.12, 2: 10, 3: 1 },
    radius: { 0: 0.55, 1: 0.41, 2: 0.7, 3: 0.7 },
    sections: { 0: 12, 1: 10, 2: 8, 3: 6 },
    segments: { 0: 8, 1: 6, 2: 4, 3: 3 },
    start: { 1: 0.16, 2: 0.3, 3: 0.3 },
    taper: { 0: 0.7, 1: 0.7, 2: 0.7, 3: 0.7 },
    twist: { 0: 0, 1: 0, 2: 0, 3: 0 },
  },
  leaves: {
    type: "pine",
    billboard: "double",
    angle: 10,
    count: 21,
    start: 0,
    size: 0.965,
    sizeVariance: 0.7,
    tint: 16777215,
    alphaTest: 0.3,
  },
  trellis: { enabled: !1 },
};
var tp = {
  seed: 13977,
  type: "evergreen",
  bark: { type: "pine", tint: 16777215, flatShading: !1, textured: !0, textureScale: { x: 1, y: 1 } },
  branch: {
    levels: 1,
    angle: { 1: 110, 2: 16, 3: 60 },
    children: { 0: 82, 1: 3, 2: 5 },
    force: { direction: { x: 0, y: 1, z: 0 }, strength: -0.003 },
    gnarliness: { 0: 0.05, 1: 0.08, 2: 0, 3: 0 },
    length: { 0: 50, 1: 23.87, 2: 14.08, 3: 1 },
    radius: { 0: 1.05, 1: 0.36, 2: 0.7, 3: 0.7 },
    sections: { 0: 12, 1: 10, 2: 8, 3: 6 },
    segments: { 0: 8, 1: 6, 2: 4, 3: 3 },
    start: { 1: 0.27, 2: 0.14, 3: 0.3 },
    taper: { 0: 0.7, 1: 0.7, 2: 0.7, 3: 0.7 },
    twist: { 0: 0, 1: 0, 2: 0, 3: 0 },
  },
  leaves: {
    type: "pine",
    billboard: "double",
    angle: 39,
    count: 30,
    start: 0.09,
    size: 1.435,
    sizeVariance: 0.201,
    tint: 16777215,
    alphaTest: 0.3,
  },
  trellis: { enabled: !1 },
};
var np = {
  seed: 44166,
  type: "evergreen",
  bark: { type: "pine", tint: 16777215, flatShading: !1, textured: !0, textureScale: { x: 1, y: 1 } },
  branch: {
    levels: 1,
    angle: { 1: 129.1304347826087, 2: 16, 3: 60 },
    children: { 0: 100, 1: 3, 2: 0 },
    force: { direction: { x: 0, y: 1, z: 0 }, strength: 0.009000000000000001 },
    gnarliness: { 0: 0.05, 1: 0.08, 2: 0, 3: 0 },
    length: { 0: 65.25217391304348, 1: 34.84782608695652, 2: 27.246739130434783, 3: 1 },
    radius: { 0: 1.271739130434783, 1: 0.366304347826087, 2: 0.7, 3: 0.7 },
    sections: { 0: 12, 1: 10, 2: 8, 3: 6 },
    segments: { 0: 8, 1: 6, 2: 4, 3: 3 },
    start: { 1: 0.29347826086956524, 2: 0.14, 3: 0.3 },
    taper: { 0: 0.7, 1: 0.7, 2: 0.7, 3: 0.7 },
    twist: { 0: 0, 1: 0, 2: 0, 3: 0 },
  },
  leaves: {
    type: "pine",
    billboard: "double",
    angle: 17,
    count: 18,
    start: 0.07608695652173914,
    size: 2.608695652173913,
    sizeVariance: 0.201,
    tint: 16777215,
    alphaTest: 0.3,
  },
  trellis: { enabled: !1 },
};
var ip = {
  seed: 41563,
  type: "deciduous",
  bark: { type: "oak", tint: 16777215, flatShading: !1, textured: !0, textureScale: { x: 1, y: 8 } },
  branch: {
    levels: 3,
    angle: { 1: 26, 2: 79, 3: 0 },
    children: { 0: 7, 1: 5, 2: 1 },
    force: { direction: { x: 0, y: 1, z: 0 }, strength: 0.026 },
    gnarliness: { 0: 0, 1: 0.02, 2: -0.41, 3: 0.09 },
    length: { 0: 4.8, 1: 16.9, 2: 11.3, 3: 11.1 },
    radius: { 0: 0.27, 1: 0.71, 2: 0.84, 3: 0.48 },
    sections: { 0: 6, 1: 12, 2: 10, 3: 4 },
    segments: { 0: 3, 1: 3, 2: 3, 3: 3 },
    start: { 1: 0.19, 2: 0.1, 3: 0.06 },
    taper: { 0: 0.6, 1: 0.5, 2: 0.5, 3: 0.5 },
    twist: { 0: -0.02, 1: -0.01, 2: 0.09, 3: 0 },
  },
  leaves: {
    type: "ash",
    billboard: "single",
    angle: 30,
    count: 13,
    start: 0,
    size: 1.7,
    sizeVariance: 0.5,
    tint: 15204310,
    alphaTest: 0.5,
  },
  trellis: {
    enabled: !0,
    position: { x: 0, y: 0, z: 1.3 },
    width: 20,
    height: 32,
    spacing: 4,
    force: { strength: 0.014, maxDistance: 18.2, falloff: 1.3 },
    cylinderRadius: 0.08,
    visible: !0,
    color: 5519173,
  },
};
var sp = {
  "Ash Small": Ph,
  "Ash Medium": Gh,
  "Ash Large": Jh,
  "Aspen Small": Qh,
  "Aspen Medium": Hh,
  "Aspen Large": Kh,
  "Bush 1": Lh,
  "Bush 2": Ah,
  "Bush 3": Ch,
  "Oak Small": Dh,
  "Oak Medium": Bh,
  "Oak Large": $h,
  "Pine Small": ep,
  "Pine Medium": tp,
  "Pine Large": np,
  Trellis: ip,
};
// More conifers made from the pine preset: spruce (dense, drooping, dark blue-green) and fir (flatter tiers, lighter green).
// The game normalises every tree to the course's size, so their outline also comes from slim / tall in TREE_SP.
var conifer = (base, f) => { let o = structuredClone(base); f(o); return o; };
sp.Spruce = conifer(np, (o) => { o.seed = 52113; o.branch.children[0] = 140; o.branch.length[1] = 26; o.branch.angle[1] = 116; o.branch.start[1] = 0.16; o.branch.gnarliness[1] = 0.04; o.leaves.count = 24; o.leaves.size = 2.2; o.leaves.tint = 0xb4cbc2; });
sp.Fir = conifer(np, (o) => { o.seed = 31477; o.branch.children[0] = 105; o.branch.length[1] = 33; o.branch.angle[1] = 96; o.branch.start[1] = 0.22; o.branch.taper[1] = 0.85; o.leaves.count = 20; o.leaves.size = 2.5; o.leaves.tint = 0xe2efcf; });
function rp(i) {
  let e = sp[i];
  return e ? structuredClone(e) : new Hi();
}
var op = "./assets/birch_color_1k-4PBNIVXY.jpg";
var ap = "./assets/birch_normal_1k-FVP2SILN.jpg";
var lp = "./assets/oak_color_1k-2M2JUF3C.jpg";
var cp = "./assets/oak_normal_1k-OXREJG4N.jpg";
var up = "./assets/pine_color_1k-CXUMSRID.jpg";
var hp = "./assets/pine_normal_1k-O2AXH5ZF.jpg";
var pp = "./assets/willow_color_1k-RCBPBDE7.jpg";
var fp = "./assets/willow_normal_1k-SBJUCNBQ.jpg";
var dp = "./assets/ash_color-D7NZKJW5.png";
var mp = "./assets/aspen_color-FK2SNQDU.png";
var zp = "./assets/oak_color-3V4YA6HA.png";
var gp = "./assets/pine_color-FUSX6YQW.png";
var cv = new Ii();
function Pr(i, e, t = { x: 1, y: 1 }) {
  let n = qp.bark[i][e];
  return ((n.wrapS = xn), (n.wrapT = xn), (n.repeat.x = t.x), (n.repeat.y = 1 / t.y), n);
}
function yp(i) {
  return qp.leaves[i];
}
var kc = (i, e = !0) => {
    let t = cv.load(i);
    return ((t.premultiplyAlpha = !0), e && (t.colorSpace = zt), t);
  },
  Ws = {
    bark: {
      birch: { color: op, normal: ap },
      oak: { color: lp, normal: cp },
      pine: { color: up, normal: hp },
      willow: { color: pp, normal: fp },
    },
    leaves: { ash: dp, aspen: mp, oak: zp, pine: gp },
  },
  Is = {},
  xp = null,
  vp = () => xp || (xp = new an(new Uint8Array([255, 255, 255, 255]), 1, 1)),
  qp = {
    bark: new Proxy(
      {},
      {
        get: (i, e) => ({
          get color() {
            return Is["c" + e] || (Is["c" + e] = kc((Ws.bark[e] || Ws.bark.oak).color));
          },
          get normal() {
            return Is["n" + e] || (Is["n" + e] = kc((Ws.bark[e] || Ws.bark.oak).normal, !1));
          },
          get ao() {
            return vp();
          },
          get roughness() {
            return vp();
          },
        }),
      },
    ),
    leaves: new Proxy({}, { get: (i, e) => Is["l" + e] || (Is["l" + e] = kc(Ws.leaves[e] || Ws.leaves.oak)) }),
  };
var Gr = class extends Ct {
  constructor(e) {
    (super(), (this.name = "Trellis"), (this.options = e), (this.material = null), (this.hCylinderGeo = null), (this.vCylinderGeo = null));
  }
  generate() {
    let e = this.options;
    (this.dispose(),
      (this.material = new ft({ color: e.color, roughness: 0.8 })),
      (this.hCylinderGeo = new jn(e.cylinderRadius, e.cylinderRadius, e.width, 8)),
      this.hCylinderGeo.rotateZ(Math.PI / 2),
      (this.vCylinderGeo = new jn(e.cylinderRadius, e.cylinderRadius, e.height, 8)));
    let t = Math.floor(e.height / e.spacing) + 1;
    for (let s = 0; s < t; s++) {
      let r = s * e.spacing,
        o = new Pe(this.hCylinderGeo, this.material);
      (o.position.set(e.position.x, e.position.y + r, e.position.z), this.add(o));
    }
    let n = Math.floor(e.width / e.spacing) + 1;
    for (let s = 0; s < n; s++) {
      let r = -e.width / 2 + s * e.spacing,
        o = new Pe(this.vCylinderGeo, this.material);
      (o.position.set(e.position.x + r, e.position.y + e.height / 2, e.position.z), this.add(o));
    }
  }
  getNearestPoint(e) {
    let t = this.options,
      n = t.position.x,
      s = t.position.y,
      r = t.position.z,
      o = n - t.width / 2,
      a = n + t.width / 2,
      l = s,
      c = s + t.height,
      u = Math.max(o, Math.min(a, e.x)),
      p = Math.max(l, Math.min(c, e.y)),
      h = Math.round((p - l) / t.spacing) * t.spacing + l,
      f = Math.max(l, Math.min(c, h)),
      z = Math.round((u - o) / t.spacing) * t.spacing + o,
      y = Math.max(o, Math.min(a, z)),
      m = new V(u, f, r),
      d = new V(y, p, r),
      x = e.distanceTo(m),
      j = e.distanceTo(d);
    return x < j ? m : d;
  }
  dispose() {
    (this.children.forEach((e) => {
      e.geometry && (e.geometry = null);
    }),
      this.clear(),
      this.hCylinderGeo && (this.hCylinderGeo.dispose(), (this.hCylinderGeo = null)),
      this.vCylinderGeo && (this.vCylinderGeo.dispose(), (this.vCylinderGeo = null)),
      this.material && (this.material.dispose(), (this.material = null)));
  }
};
var Jr = class extends Ct {
  constructor(t = new Hi()) {
    super();
    ai(this, "rng");
    ai(this, "options");
    ai(this, "branchQueue", []);
    ((this.name = "Tree"),
      (this.branchesMesh = new Pe()),
      (this.leavesMesh = new Pe()),
      (this.trellisMesh = null),
      this.add(this.branchesMesh),
      this.add(this.leavesMesh),
      (this.options = t));
  }
  update(t) {
    let n = this.leavesMesh.material.userData.shader;
    n && (n.uniforms.uTime.value = t);
  }
  loadPreset(t) {
    let n = rp(t);
    this.loadFromJson(n);
  }
  loadFromJson(t) {
    (this.options.copy(t), this.generate());
  }
  generate() {
    for (
      this.branches = { verts: [], normals: [], indices: [], uvs: [], windFactor: [] },
        this.leaves = { verts: [], normals: [], indices: [], uvs: [] },
        this.rng = new Er(this.options.seed),
        this.branchQueue.push(
          new Us(
            new V(),
            new vt(),
            this.options.branch.length[0],
            this.options.branch.radius[0],
            0,
            this.options.branch.sections[0],
            this.options.branch.segments[0],
          ),
        );
      this.branchQueue.length > 0;
    ) {
      let t = this.branchQueue.shift();
      this.generateBranch(t);
    }
    (this.createBranchesGeometry(), this.createLeavesGeometry(), this.createTrellis());
  }
  generateBranch(t) {
    let n = this.branches.verts.length / 3,
      s = t.orientation.clone(),
      r = t.origin.clone(),
      o = t.length / t.sectionCount / (this.options.type === "Deciduous" ? this.options.branch.levels - 1 : 1),
      a = [];
    for (let l = 0; l <= t.sectionCount; l++) {
      let c = t.radius;
      l === t.sectionCount && t.level === this.options.branch.levels
        ? (c = 0.001)
        : this.options.type === Qi.Deciduous
          ? (c *= 1 - this.options.branch.taper[t.level] * (l / t.sectionCount))
          : this.options.type === Qi.Evergreen && (c *= 1 - l / t.sectionCount);
      let u;
      for (let y = 0; y < t.segmentCount; y++) {
        let m = (2 * Math.PI * y) / t.segmentCount,
          d = new V(Math.cos(m), 0, Math.sin(m)).multiplyScalar(c).applyEuler(s).add(r),
          x = new V(Math.cos(m), 0, Math.sin(m)).applyEuler(s).normalize(),
          j = new Ye(y / t.segmentCount, l % 2 === 0 ? 0 : 1);
        (this.branches.verts.push(...Object.values(d)),
          this.branches.normals.push(...Object.values(x)),
          this.branches.uvs.push(...Object.values(j)),
          y === 0 && (u = { vertex: d, normal: x, uv: j }));
      }
      (this.branches.verts.push(...Object.values(u.vertex)),
        this.branches.normals.push(...Object.values(u.normal)),
        this.branches.uvs.push(1, u.uv.y),
        a.push({ origin: r.clone(), orientation: s.clone(), radius: c }),
        r.add(new V(0, o, 0).applyEuler(s)));
      let p = Math.max(1, 1 / Math.sqrt(c)) * this.options.branch.gnarliness[t.level];
      ((s.x += this.rng.random(p, -p)), (s.z += this.rng.random(p, -p)));
      let h = new Be().setFromEuler(s),
        f = new Be().setFromAxisAngle(new V(0, 1, 0), this.options.branch.twist[t.level]),
        z = new Be().setFromUnitVectors(new V(0, 1, 0), new V().copy(this.options.branch.force.direction));
      if ((h.multiply(f), h.rotateTowards(z, this.options.branch.force.strength / c), this.options.trellis.enabled)) {
        let y = this.calculateTrellisForce(r, c);
        if (y) {
          let m = new Be().setFromUnitVectors(new V(0, 1, 0), y.direction);
          h.rotateTowards(m, y.strength);
        }
      }
      s.setFromQuaternion(h);
    }
    if ((this.generateBranchIndices(n, t), this.options.type === "deciduous")) {
      let l = a[a.length - 1];
      t.level < this.options.branch.levels
        ? this.branchQueue.push(
            new Us(l.origin, l.orientation, this.options.branch.length[t.level + 1], l.radius, t.level + 1, t.sectionCount, t.segmentCount),
          )
        : this.generateLeaf(l.origin, l.orientation);
    }
    t.level === this.options.branch.levels
      ? this.generateLeaves(a)
      : t.level < this.options.branch.levels && this.generateChildBranches(this.options.branch.children[t.level], t.level + 1, a);
  }
  generateChildBranches(t, n, s) {
    let r = this.rng.random();
    for (let o = 0; o < t; o++) {
      let a = this.rng.random(1, this.options.branch.start[n]),
        l = Math.floor(a * (s.length - 1)),
        c,
        u;
      ((c = s[l]), l === s.length - 1 ? (u = c) : (u = s[l + 1]));
      let p = (a - l / (s.length - 1)) / (1 / (s.length - 1)),
        h = new V().lerpVectors(c.origin, u.origin, p),
        f = this.options.branch.radius[n] * ((1 - p) * c.radius + p * u.radius),
        z = new Be().setFromEuler(c.orientation),
        y = new Be().setFromEuler(u.orientation),
        m = new vt().setFromQuaternion(y.slerp(z, p)),
        d = 2 * Math.PI * (r + o / t),
        x = new Be().setFromAxisAngle(new V(1, 0, 0), this.options.branch.angle[n] / (180 / Math.PI)),
        j = new Be().setFromAxisAngle(new V(0, 1, 0), d),
        v = new Be().setFromEuler(m),
        b = new vt().setFromQuaternion(v.multiply(j.multiply(x))),
        k = this.options.branch.length[n] * (this.options.type === Qi.Evergreen ? 1 - a : 1);
      this.branchQueue.push(new Us(h, b, k, f, n, this.options.branch.sections[n], this.options.branch.segments[n]));
    }
  }
  generateLeaves(t) {
    let n = this.rng.random();
    for (let s = 0; s < this.options.leaves.count; s++) {
      let r = this.rng.random(1, this.options.leaves.start),
        o = Math.floor(r * (t.length - 1)),
        a,
        l;
      ((a = t[o]), o === t.length - 1 ? (l = a) : (l = t[o + 1]));
      let c = (r - o / (t.length - 1)) / (1 / (t.length - 1)),
        u = new V().lerpVectors(a.origin, l.origin, c),
        p = new Be().setFromEuler(a.orientation),
        h = new Be().setFromEuler(l.orientation),
        f = new vt().setFromQuaternion(h.slerp(p, c)),
        z = 2 * Math.PI * (n + s / this.options.leaves.count),
        y = new Be().setFromAxisAngle(new V(1, 0, 0), this.options.leaves.angle / (180 / Math.PI)),
        m = new Be().setFromAxisAngle(new V(0, 1, 0), z),
        d = new Be().setFromEuler(f),
        x = new vt().setFromQuaternion(d.multiply(m.multiply(y)));
      this.generateLeaf(u, x);
    }
  }
  generateLeaf(t, n) {
    let s = this.leaves.verts.length / 3,
      r = this.options.leaves.size * (1 + this.rng.random(this.options.leaves.sizeVariance, -this.options.leaves.sizeVariance)),
      o = r,
      a = r,
      l = (c) => {
        let u = [new V(-o / 2, a, 0), new V(-o / 2, 0, 0), new V(o / 2, 0, 0), new V(o / 2, a, 0)].map((h) =>
          h
            .applyEuler(new vt(0, c, 0))
            .applyEuler(n)
            .add(t),
        );
        this.leaves.verts.push(u[0].x, u[0].y, u[0].z, u[1].x, u[1].y, u[1].z, u[2].x, u[2].y, u[2].z, u[3].x, u[3].y, u[3].z);
        let p = new V(0, 0, 1).applyEuler(n);
        (this.leaves.normals.push(p.x, p.y, p.z, p.x, p.y, p.z, p.x, p.y, p.z, p.x, p.y, p.z),
          this.leaves.uvs.push(0, 1, 0, 0, 1, 0, 1, 1),
          this.leaves.indices.push(s, s + 1, s + 2, s, s + 2, s + 3),
          (s += 4));
      };
    (l(0), this.options.leaves.billboard === Or.Double && l(Math.PI / 2));
  }
  generateBranchIndices(t, n) {
    let s,
      r,
      o,
      a,
      l = n.segmentCount + 1;
    for (let c = 0; c < n.sectionCount; c++)
      for (let u = 0; u < n.segmentCount; u++)
        ((s = t + c * l + u), (r = t + c * l + (u + 1)), (o = s + l), (a = r + l), this.branches.indices.push(s, o, r, r, o, a));
  }
  createBranchesGeometry() {
    let t = new pt();
    (t.setAttribute("position", new ht(new Float32Array(this.branches.verts), 3)),
      t.setAttribute("normal", new ht(new Float32Array(this.branches.normals), 3)),
      t.setAttribute("uv", new ht(new Float32Array(this.branches.uvs), 2)),
      t.setIndex(new ht(new Uint16Array(this.branches.indices), 1)),
      t.computeBoundingSphere());
    let n = new ws({ name: "branches", flatShading: this.options.bark.flatShading, color: new xe(this.options.bark.tint) });
    (this.options.bark.textured &&
      ((n.aoMap = Pr(this.options.bark.type, "ao", this.options.bark.textureScale)),
      (n.map = Pr(this.options.bark.type, "color", this.options.bark.textureScale)),
      (n.normalMap = Pr(this.options.bark.type, "normal", this.options.bark.textureScale)),
      (n.roughnessMap = Pr(this.options.bark.type, "roughness", this.options.bark.textureScale))),
      this.branchesMesh.geometry.dispose(),
      (this.branchesMesh.geometry = t),
      this.branchesMesh.material.dispose(),
      (this.branchesMesh.material = n),
      (this.branchesMesh.castShadow = !0),
      (this.branchesMesh.receiveShadow = !0));
  }
  createLeavesGeometry() {
    let t = new pt();
    (t.setAttribute("position", new ht(new Float32Array(this.leaves.verts), 3)),
      t.setAttribute("uv", new ht(new Float32Array(this.leaves.uvs), 2)),
      t.setIndex(new ht(new Uint16Array(this.leaves.indices), 1)),
      t.computeVertexNormals(),
      t.computeBoundingSphere());
    let n = new ws({
      name: "leaves",
      map: yp(this.options.leaves.type),
      color: new xe(this.options.leaves.tint),
      side: Nt,
      alphaTest: this.options.leaves.alphaTest,
      dithering: !0,
    });
    ((n.onBeforeCompile = (s) => {
      ((s.uniforms.uTime = { value: 0 }),
        (s.uniforms.uWindStrength = { value: new V(0.5, 0, 0.5) }),
        (s.uniforms.uWindFrequency = { value: 0.5 }),
        (s.uniforms.uWindScale = { value: 70 }),
        (s.vertexShader =
          `
        uniform float uTime;
        uniform vec3 uWindStrength;
        uniform float uWindFrequency;
        uniform float uWindScale;
        ` + s.vertexShader),
        (s.vertexShader = s.vertexShader.replace(
          "void main() {",
          `
        // GLSL Simplex Noise 3D
        // Source: https://github.com/ashima/webgl-noise

        vec3 mod289(vec3 x) {
            return x - floor(x * (1.0 / 289.0)) * 289.0;
        }

        vec4 mod289(vec4 x) {
            return x - floor(x * (1.0 / 289.0)) * 289.0;
        }

        vec4 permute(vec4 x) {
            return mod289(((x*34.0)+1.0)*x);
        }

        vec4 taylorInvSqrt(vec4 r) {
            return 1.79284291400159 - 0.85373472095314 * r;
        }

        vec3 fade(vec3 t) {
            return t*t*t*(t*(t*6.0-15.0)+10.0);
        }

        // Classic Simplex Noise 3D
        float simplex3(vec3 v) {
            const vec2  C = vec2(1.0/6.0, 1.0/3.0);
            const vec4  D = vec4(0.0, 0.5, 1.0, 2.0);

            // First corner
            vec3 i  = floor(v + dot(v, C.yyy) );
            vec3 x0 = v - i + dot(i, C.xxx);

            // Other corners
            vec3 g = step(x0.yzx, x0.xyz);
            vec3 l = 1.0 - g;
            vec3 i1 = min( g.xyz, l.zxy );
            vec3 i2 = max( g.xyz, l.zxy );

            //  x0 = x0 - 0. + 0.0 * C 
            vec3 x1 = x0 - i1 + C.xxx;
            vec3 x2 = x0 - i2 + C.yyy; // 2.0 * C.x = 1/3 = C.y
            vec3 x3 = x0 - D.yyy;      // -1.0 + 3.0 * C.x = -0.5

            // Permutations
            i = mod289(i);
            vec4 p = permute( permute( permute( 
                        i.z + vec4(0.0, i1.z, i2.z, 1.0 ))
                      + i.y + vec4(0.0, i1.y, i2.y, 1.0 )) 
                      + i.x + vec4(0.0, i1.x, i2.x, 1.0 ));

            // Gradients: 7x7 points over a square, mapped onto an octahedron.
            // The ring size 17*17 = 289 is close to the mapping's singularity.
            float n_ = 0.142857142857; // 1.0/7.0
            vec3  ns = n_ * D.wyz - D.xzx;

            vec4 j = p - 49.0 * floor(p * ns.z * ns.z);  //  mod(p,7*7)

            vec4 x_ = floor(j * ns.z);
            vec4 y_ = floor(j - 7.0 * x_ );    // mod(j,N)

            vec4 x = x_ *ns.x + ns.yyyy;
            vec4 y = y_ *ns.x + ns.yyyy;
            vec4 h = 1.0 - abs(x) - abs(y);

            vec4 b0 = vec4( x.xy, y.xy );
            vec4 b1 = vec4( x.zw, y.zw );

            vec4 s0 = floor(b0)*2.0 + 1.0;
            vec4 s1 = floor(b1)*2.0 + 1.0;
            vec4 sh = -step(h, vec4(0.0));

            vec4 a0 = b0.xzyw + s0.xzyw*sh.xxyy ;
            vec4 a1 = b1.xzyw + s1.xzyw*sh.zzww ;

            vec3 g0 = vec3(a0.xy,h.x);
            vec3 g1 = vec3(a0.zw,h.y);
            vec3 g2 = vec3(a1.xy,h.z);
            vec3 g3 = vec3(a1.zw,h.w);

            // Normalise gradients
            vec4 norm = taylorInvSqrt(vec4(dot(g0,g0), dot(g1,g1), dot(g2,g2), dot(g3,g3)));
            g0 *= norm.x;
            g1 *= norm.y;
            g2 *= norm.z;
            g3 *= norm.w;

            // Mix contributions from the four corners
            vec4 m = max(0.6 - vec4(dot(x0,x0), dot(x1,x1), dot(x2,x2), dot(x3,x3)), 0.0);
            m = m * m;
            return 42.0 * dot( m*m, vec4( dot(g0,x0), dot(g1,x1), 
                                          dot(g2,x2), dot(g3,x3) ) );
        }
          
        void main() {`,
        )),
        (s.vertexShader = s.vertexShader.replace(
          "#include <project_vertex>",
          `
        vec4 mvPosition = vec4(transformed, 1.0);

        float windOffset = 2.0 * 3.14 * simplex3(mvPosition.xyz / uWindScale);
        vec3 windSway = uv.y * uWindStrength * (
          0.5 * sin(uTime * uWindFrequency + windOffset) +
          0.3 * sin(2.0 * uTime * uWindFrequency + 1.3 * windOffset) +
          0.2 * sin(5.0 * uTime * uWindFrequency + 1.5 * windOffset)
        );
        mvPosition.xyz += windSway;

        mvPosition = modelViewMatrix * mvPosition;
        gl_Position = projectionMatrix * mvPosition;
        `,
        )),
        (n.userData.shader = s));
    }),
      this.leavesMesh.geometry.dispose(),
      (this.leavesMesh.geometry = t),
      this.leavesMesh.material.dispose(),
      (this.leavesMesh.material = n),
      (this.leavesMesh.castShadow = !0),
      (this.leavesMesh.receiveShadow = !0));
  }
  createTrellis() {
    (this.trellisMesh && (this.remove(this.trellisMesh), this.trellisMesh.dispose(), (this.trellisMesh = null)),
      this.options.trellis.enabled &&
        this.options.trellis.visible &&
        ((this.trellisMesh = new Gr(this.options.trellis)), this.trellisMesh.generate(), this.add(this.trellisMesh)));
  }
  getNearestTrellisPoint(t) {
    let n = this.options.trellis,
      s = n.position.x,
      r = n.position.y,
      o = n.position.z,
      a = s - n.width / 2,
      l = s + n.width / 2,
      c = r,
      u = r + n.height,
      p = Math.max(a, Math.min(l, t.x)),
      h = Math.max(c, Math.min(u, t.y)),
      f = Math.round((h - c) / n.spacing) * n.spacing + c,
      z = Math.max(c, Math.min(u, f)),
      y = Math.round((p - a) / n.spacing) * n.spacing + a,
      m = Math.max(a, Math.min(l, y)),
      d = new V(p, z, o),
      x = new V(m, h, o),
      j = t.distanceTo(d),
      v = t.distanceTo(x);
    return j < v ? d : x;
  }
  calculateTrellisForce(t, n) {
    let s = this.options.trellis,
      r = this.getNearestTrellisPoint(t),
      o = t.distanceTo(r);
    if (o > s.force.maxDistance || o < 0.001) return null;
    let a = new V().subVectors(r, t).normalize(),
      l = 1 - Math.pow(o / s.force.maxDistance, s.force.falloff),
      c = (s.force.strength * l) / n;
    return { direction: a, strength: c };
  }
  get vertexCount() {
    return (this.branches.verts.length + this.leaves.verts.length) / 3;
  }
  get triangleCount() {
    return (this.branches.indices.length + this.leaves.indices.length) / 3;
  }
};
var nn = (i, e, t) => new V(i, t, -e),
  lt = (i) => new xe().setStyle(i, zt),
  Ba = (i) => new xe().setRGB(i[0] / 255, i[1] / 255, i[2] / 255, zt),
  sn = (i, e, t) => Math.max(e, Math.min(t, i));
function vn(i) {
  return () => {
    ((i |= 0), (i = (i + 1831565813) | 0));
    let e = Math.imul(i ^ (i >>> 15), 1 | i);
    return ((e = (e + Math.imul(e ^ (e >>> 7), 61 | e)) ^ e), ((e ^ (e >>> 14)) >>> 0) / 4294967296);
  };
}
var Sp = `
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*vn(p); p=p*2.03+17.1; a*=.5; } return s; }
`,
  Tp = `
vec3 roughColor(vec3 base, vec2 q, float dc, float far, sampler2D tNz, sampler2D tGrass) {
  vec4 n1 = texture2D(tNz, q / 1400.), n2 = texture2D(tNz, q / 230.), n3 = texture2D(tNz, q / 61.);
  vec3 c = base * mix(.86, 1.08, n1.r) * mix(.92, 1.06, n3.b);
  c = mix(c, c * vec3(1.16, 1.07, .74), smoothstep(.6, .8, n2.g) * .5 * smoothstep(0., .3, far));
  vec3 g1 = texture2D(tGrass, q * .32).rgb, g2 = texture2D(tGrass, q * .061 + .37).rgb;
  float gl = dot(g1, vec3(.2126, .7152, .0722)) / .1226, gl2 = dot(g2, vec3(.2126, .7152, .0722)) / .1226;
  float st = .85 * (1. - smoothstep(60., 260., dc) * .5) * (1. - smoothstep(260., 900., dc));
  c *= mix(1., gl * .6 + gl2 * .4, st);
  return mix(c, c * (g1 / max(.001, dot(g1, vec3(.333)))), .12 * st / .85);
}
`,
  Gs = { uTime: { value: 0 }, uWind: { value: new Ye(0, 0) }, uWet: { value: 0 }, uSnow: { value: 0 } };
function Rp(i, e, t, n = !0, s = !1) {
  let r = document.createElement("canvas");
  ((r.width = i), (r.height = e), t(r.getContext("2d"), i, e));
  let o = new xs(r);
  return (n && (o.colorSpace = zt), s && (o.wrapS = o.wrapT = xn), (o.anisotropy = 8), o);
}
function wp(i) {
  return Rp(256, 256, (e, t, n) => {
    let s = vn(i === "pine" ? 7 : 3);
    e.clearRect(0, 0, t, n);
    let r = i === "pine" ? 900 : 260;
    for (let o = 0; o < r; o++) {
      let a = t / 2 + (s() - 0.5) * t * 0.9 * Math.sqrt(s()) * 1.1,
        l = n / 2 + (s() - 0.5) * n * 0.9 * Math.sqrt(s()) * 1.1;
      if (Math.hypot(a - t / 2, l - n / 2) > t * 0.47) continue;
      let c = (150 + s() * 105) | 0,
        u = s() * Math.PI * 2;
      (e.save(),
        e.translate(a, l),
        e.rotate(u),
        (e.fillStyle = `rgb(${(c * 0.86) | 0},${c | 0},${(c * 0.78) | 0})`),
        i === "pine"
          ? e.fillRect(-1, -9, 2, 18)
          : (e.beginPath(),
            e.ellipse(0, 0, 4 + s() * 4, 9 + s() * 6, 0, 0, Math.PI * 2),
            e.fill(),
            (e.strokeStyle = "rgba(0,0,0,.18)"),
            (e.lineWidth = 0.8),
            e.beginPath(),
            e.moveTo(0, -10),
            e.lineTo(0, 10),
            e.stroke()),
        e.restore());
    }
  });
}
function uv() {
  return Rp(
    64,
    256,
    (i, e, t) => {
      let n = vn(11);
      ((i.fillStyle = "#6b5641"), i.fillRect(0, 0, e, t));
      for (let s = 0; s < 160; s++)
        ((i.fillStyle = n() < 0.5 ? "rgba(40,28,18,.5)" : "rgba(150,130,105,.35)"),
          i.fillRect(n() * e, n() * t, 1 + n() * 3, 8 + n() * 40));
    },
    !0,
    !0,
  );
}
function Xp() {
  let e = new Uint8Array(262144),
    t = vn(5),
    n = new Float32Array(256 * 256),
    s = (o, a) => {
      let l = new Float32Array(o * o).map(() => t());
      for (let c = 0; c < 256; c++)
        for (let u = 0; u < 256; u++) {
          let p = (u / 256) * o,
            h = (c / 256) * o,
            f = p | 0,
            z = h | 0,
            y = p - f,
            m = h - z,
            d = (k) => k * k * (3 - 2 * k),
            x = l[(z % o) * o + (f % o)],
            j = l[(z % o) * o + ((f + 1) % o)],
            v = l[((z + 1) % o) * o + (f % o)],
            b = l[((z + 1) % o) * o + ((f + 1) % o)];
          n[c * 256 + u] += a * (x + (j - x) * d(y) + (v + (b - v) * d(y) - (x + (j - x) * d(y))) * d(m));
        }
    };
  (s(8, 0.5), s(16, 0.3), s(64, 0.25), s(128, 0.2));
  for (let o = 0; o < 256; o++)
    for (let a = 0; a < 256; a++) {
      let l = n[o * 256 + ((a + 1) % 256)] - n[o * 256 + ((a + 256 - 1) % 256)],
        c = n[((o + 1) % 256) * 256 + a] - n[((o + 256 - 1) % 256) * 256 + a],
        u = -l * 3,
        p = -c * 3,
        h = Math.hypot(u, p, 1),
        f = (o * 256 + a) * 4;
      ((e[f] = ((u / h) * 0.5 + 0.5) * 255),
        (e[f + 1] = ((p / h) * 0.5 + 0.5) * 255),
        (e[f + 2] = ((1 / h) * 0.5 + 0.5) * 255),
        (e[f + 3] = 255));
    }
  let r = new an(e, 256, 256);
  return (
    (r.wrapS = r.wrapT = xn),
    (r.generateMipmaps = !0),
    (r.minFilter = en),
    (r.magFilter = rt),
    (r.anisotropy = 8),
    (r.needsUpdate = !0),
    r
  );
}
var hv = new Ii(),
  $a = (i, e) => {
    let t = hv.load(i);
    return ((t.wrapS = t.wrapT = xn), (t.anisotropy = 8), e && (t.colorSpace = zt), t);
  },
  kp = null,
  Mp = () => kp || (kp = { grass: $a(Ih, !0), grassN: $a(Nh), sand: $a(Fh, !0), sandN: $a(Eh) }),
  pv = { sunrise: ["day", Vh], sunset: ["sunset", Uh], dusk: ["night", Wh] },
  bc = {};
function fv(i, e, t) {
  if (bc[i]) return t(bc[i]);
  new Da().load(e, (n) => {
    ((n.mapping = Ys), (bc[i] = n), t(n));
  });
}
var Re = { ok: !1, quality: 0, mobile: !1, opt: { grass: 1, res: 1 } },
  xt,
  ot,
  Ft,
  Es;
var ii,
  gt,
  Ns,
  Rn,
  bi,
  Yc,
  Sn = null,
  bp = "",
  _p = "";
var Qr = null,
  Os = null,
  Kr;
var ni,
  tl,
  el,
  dv,
  Zc,
  Sc,
  Vp,
  Lr = new V();
// Course palettes are hand-picked hex colours whose greens are purer and bluer than real plants. This pulls green
// towards what turf and leaves reflect (more red, much less blue) and leaves sand, desert, autumn and blossom colours alone.
export const PLANT_GLSL = `
vec3 plantCol(vec3 c, float k) {
  float g = clamp((c.g - max(c.r, c.b)) / max(c.g, 1e-4) * 1.6, 0., 1.) * k;
  return mix(c, vec3(max(c.r, c.g * .56), c.g * .88, min(c.b, c.g * .17 + c.r * .06)), g);
}
`;
function Js(i) {
  (Object.assign(i.uniforms, Gs), Up(i));
}
var Ki = {
  uFogSun: { value: new xe(1, 0.9, 0.8) },
  uFogDir: { value: new V(0, 0.2, -1).normalize() },
  uFogP: { value: new tt(6e-4, 1 / 240, 6, 0.85) },
};
We.fog_pars_vertex = `#ifdef USE_FOG
varying float vFogDepth;
#ifdef FOG_PLUS
varying vec3 vFogW;
#endif
#endif`;
We.fog_vertex = `#ifdef USE_FOG
vFogDepth = - mvPosition.z;
#ifdef FOG_PLUS
vFogW = ( vec4( mvPosition.xyz, 0.0 ) * viewMatrix ).xyz;
#endif
#endif`;
We.fog_pars_fragment = `#ifdef USE_FOG
uniform vec3 fogColor;
varying float vFogDepth;
#ifdef FOG_EXP2
uniform float fogDensity;
#else
uniform float fogNear;
uniform float fogFar;
#endif
#ifdef FOG_PLUS
varying vec3 vFogW;
uniform vec3 uFogSun, uFogDir;
uniform vec4 uFogP;
#endif
#endif`;
We.fog_fragment = `#ifdef USE_FOG
#ifdef FOG_PLUS
  float fD = length( vFogW ); vec3 fR = vFogW / max( fD, 1e-4 );
  float fB = uFogP.y, fK = fB * fR.y * fD;
  float fInt = uFogP.x * fD * exp( -fB * max( cameraPosition.y, 0. ) ) * ( abs( fK ) > 1e-3 ? ( 1. - exp( -fK ) ) / fK : 1. );
  float fogFactor = 1. - exp( -fInt );
  vec3 fC = mix( fogColor, uFogSun, pow( max( dot( fR, uFogDir ), 0. ), uFogP.z ) * uFogP.w );
  gl_FragColor.rgb = mix( gl_FragColor.rgb, fC, fogFactor );
#else
#ifdef FOG_EXP2
  float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
#else
  float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
#endif
  gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );
#endif
#endif`;
function Up(i) {
  (Object.assign(i.uniforms, Ki),
    (i.vertexShader =
      `#define FOG_PLUS
` + i.vertexShader),
    (i.fragmentShader =
      `#define FOG_PLUS
` + i.fragmentShader));
}
_n.prototype.onBeforeCompile = function (i) {
  this.isShaderMaterial || Up(i);
};
function mv(i, e, t) {
  let n = [5804542996261093e-21, 13562911419845635e-21, 30265902468824876e-21],
    s = [18399918514433978e-2, 27798023919660528e-2, 40790479543861094e-2],
    r = 1e3 * Math.max(0, 1 - Math.exp(-((1.6110731556870734 - Math.acos(sn(e.y, -1, 1))) / 1.5))),
    o = n.map((j) => j * t.rayleigh),
    a = 0.2 * t.turbidity * 1e-17,
    l = s.map((j) => 0.434 * a * j * t.mieCoefficient),
    c = Math.acos(Math.max(0, i.y)),
    u = 1 / (Math.cos(c) + 0.15 * Math.pow(93.885 - (c * 180) / Math.PI, -1.253)),
    p = 8400 * u,
    h = 1250 * u,
    f = i.x * e.x + i.y * e.y + i.z * e.z,
    z = 0.05968310365946075 * (1 + Math.pow(f * 0.5 + 0.5, 2)),
    y = t.mieDirectionalG,
    m = y * y,
    d = 0.07957747154594767 * ((1 - m) / Math.pow(1 - 2 * y * f + m, 1.5)),
    x = [0, 1, 2].map((j) => {
      let v = Math.exp(-(o[j] * p + l[j] * h)),
        b = (o[j] * z + l[j] * d) / (o[j] + l[j]),
        k = Math.pow(r * b * (1 - v), 1.5);
      return ((k *= 1 + (Math.pow(r * b * v, 0.5) - 1) * sn(Math.pow(1 - e.y, 5), 0, 1)), (k + 0.1 * v) * 0.04 + [0, 3e-4, 75e-5][j]);
    });
  return new xe().setRGB(x[0], x[1], x[2]);
}
function jp(i, e, t, n = [0.14, 0.18, 0.22]) {
  let s = i.image,
    r = s.width,
    o = s.height,
    a = s.data,
    l = a instanceof Uint16Array,
    c = l ? Un.fromHalfFloat : (h) => h,
    u = [0, 0, 0],
    p = 0;
  for (let h of n)
    for (let f = -0.1; f <= 0.1001; f += 0.05) {
      let z = ((((e + f) / (Math.PI * 2) + 0.5) % 1) + 1) % 1,
        y = Math.asin(h) / Math.PI + 0.5,
        m = Math.min(r - 1, (z * r) | 0),
        d = Math.min(o - 1, ((1 - y) * o) | 0),
        x = (d * r + m) * 4;
      for (let j = 0; j < 3; j++) u[j] += Math.min(6, c(a[x + j]));
      p++;
    }
  return new xe().setRGB((u[0] / p) * t, (u[1] / p) * t, (u[2] / p) * t);
}
var Ps = null;
function zv() {
  let e = new jn(9500, 9500, 1, 128, 1, !0);
  e.translate(0, 0.5, 0);
  let t = new Vt({
      transparent: !0,
      depthWrite: !1,
      fog: !1,
      side: kt,
      uniforms: { fogColor: { value: new xe() }, uFogSun: Ki.uFogSun, uFogDir: Ki.uFogDir, uFogP: Ki.uFogP, uTop: { value: 0.045 } },
      vertexShader:
        "varying vec3 vD; void main(){ vec4 wp = modelMatrix * vec4(position, 1.); vD = wp.xyz - cameraPosition; gl_Position = projectionMatrix * viewMatrix * wp; }",
      fragmentShader: `uniform vec3 fogColor, uFogSun, uFogDir; uniform vec4 uFogP; uniform float uTop; varying vec3 vD;
      void main(){ vec3 d = normalize(vD); float a = 1. - smoothstep(uTop * .25, uTop, d.y);
        vec3 c = mix(fogColor, uFogSun, pow(max(dot(d, uFogDir), 0.), uFogP.z) * uFogP.w); gl_FragColor = vec4(c, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    }),
    n = new Pe(e, t);
  return ((n.scale.y = 3e3), (n.position.y = -1500), (n.frustumCulled = !1), (n.renderOrder = -0.5), n);
}
function Yp(i, e, t, n, s) {
  (Ps && (Ps.material.uniforms.fogColor.value.copy(i), (Ps.material.uniforms.uTop.value = s ? 0.085 : 0.04 + 0.1 * (Re.ovc || 0))),
    (ot.fog = new nr(i, 0.001)),
    s || (ot.background = i),
    Ki.uFogSun.value.copy(e),
    Ki.uFogDir.value.copy(t).normalize());
  let r = Math.pow(sn(((n.th && n.th.fogD) || n.fogD) / Math.max(40, n.fogD), 1, 12), 0.75);
  Ki.uFogP.value.set((0.15 / Math.max(60, n.fogD)) * r, 1 / (260 / Math.sqrt(r)), 6, 0.8);
}
function gv(i) {
  let e = vn(i),
    t = new Uint8Array(512),
    n = new Float32Array(256),
    s = new Float32Array(256),
    r = [...Array(256).keys()];
  for (let c = 255; c > 0; c--) {
    let u = (e() * (c + 1)) | 0,
      p = r[c];
    ((r[c] = r[u]), (r[u] = p));
  }
  for (let c = 0; c < 512; c++) t[c] = r[c & 255];
  for (let c = 0; c < 256; c++) {
    let u = e() * 6.2832;
    ((n[c] = Math.cos(u)), (s[c] = Math.sin(u)));
  }
  let o = (c, u) => {
    let p = Math.floor(c),
      h = Math.floor(u),
      f = c - p,
      z = u - h,
      y = p & 255,
      m = h & 255,
      d = t[t[y] + m],
      x = t[t[y + 1] + m],
      j = t[t[y] + m + 1],
      v = t[t[y + 1] + m + 1],
      b = n[d] * f + s[d] * z,
      k = n[x] * (f - 1) + s[x] * z,
      g = n[j] * f + s[j] * (z - 1),
      q = n[v] * (f - 1) + s[v] * (z - 1),
      Z = f * f * f * (f * (f * 6 - 15) + 10),
      Y = z * z * z * (z * (z * 6 - 15) + 10),
      R = b + (k - b) * Z;
    return (R + (g + (q - g) * Z - R) * Y) * 1.414;
  };
  return {
    n2: o,
    fbm: (c, u, p) => {
      let h = 0.5,
        f = 0,
        z = 0;
      for (let y = 0; y < p; y++) ((f += h * o(c, u)), (z += h), (c = c * 2.03 + 17.3), (u = u * 2.03 - 9.1), (h *= 0.5));
      return f / z;
    },
    ridge: (c, u, p) => {
      let h = 0.5,
        f = 0,
        z = 1,
        y = 0;
      for (let m = 0; m < p; m++) {
        let d = 1 - Math.abs(o(c, u));
        ((d *= d), (d *= z), (z = sn(d * 1.7, 0, 1)), (f += d * h), (y += h), (c = c * 2.07 + 31.7), (u = u * 2.07 - 13.3), (h *= 0.5));
      }
      return f / y;
    },
  };
}
var Tn = (i, e, t) => {
    let n = sn((t - i) / (e - i), 0, 1);
    return n * n * (3 - 2 * n);
  },
  _c = null;
function Wp() {
  if (_c) return _c;
  let i = 256,
    e = new Uint8Array(i * i * 4),
    t = vn(91),
    n = (a, l, c) => {
      let u = new Float32Array(i * i);
      for (let f = 0; f < l.length; f++) {
        let z = l[f],
          y = new Float32Array(z * z).map(() => t());
        for (let m = 0; m < i; m++)
          for (let d = 0; d < i; d++) {
            let x = (d / i) * z,
              j = (m / i) * z,
              v = x | 0,
              b = j | 0,
              k = x - v,
              g = j - b,
              q = k * k * (3 - 2 * k),
              Z = g * g * (3 - 2 * g),
              Y = y[(b % z) * z + (v % z)],
              R = y[(b % z) * z + ((v + 1) % z)],
              X = y[((b + 1) % z) * z + (v % z)],
              I = y[((b + 1) % z) * z + ((v + 1) % z)];
            u[m * i + d] += c[f] * ((Y + (R - Y) * q) * (1 - Z) + (X + (I - X) * q) * Z);
          }
      }
      let p = 1e9,
        h = -1e9;
      for (let f of u) (f < p && (p = f), f > h && (h = f));
      for (let f = 0; f < i * i; f++) e[f * 4 + a] = ((u[f] - p) / (h - p)) * 255;
    };
  (n(0, [4, 8, 16, 32], [0.5, 0.27, 0.15, 0.08]),
    n(1, [8, 16, 32, 64], [0.5, 0.27, 0.15, 0.08]),
    n(2, [16, 32, 64, 128], [0.5, 0.27, 0.15, 0.08]));
  let s = 40,
    r = new Float32Array(s * s * 2).map(() => t());
  for (let a = 0; a < i; a++)
    for (let l = 0; l < i; l++) {
      let c = (l / i) * s,
        u = (a / i) * s,
        p = Math.floor(c),
        h = Math.floor(u),
        f = 9;
      for (let z = -1; z <= 1; z++)
        for (let y = -1; y <= 1; y++) {
          let m = (((p + y) % s) + s) % s,
            d = (((h + z) % s) + s) % s,
            x = p + y + 0.15 + r[(d * s + m) * 2] * 0.7,
            j = h + z + 0.15 + r[(d * s + m) * 2 + 1] * 0.7,
            v = (x - c) ** 2 + (j - u) ** 2;
          v < f && (f = v);
        }
      e[(a * i + l) * 4 + 3] = Math.sqrt(Math.max(0, 1 - f / 0.36)) * 255;
    }
  let o = new an(e, i, i);
  return (
    (o.wrapS = o.wrapT = xn),
    (o.generateMipmaps = !0),
    (o.minFilter = en),
    (o.magFilter = rt),
    (o.anisotropy = 4),
    (o.needsUpdate = !0),
    (_c = o)
  );
}
function xv(i, e, t) {
  let n = gv(Math.round(i.len) * 13 + e.id.length * 101 + 7),
    s = e.mt || { amp: [0.3, 0.2, 0.1], pow: [1, 1, 1], snow: [9, 9, 9], kind: "peak", tl: 0.5, rock: ["#8a9aa8"], forest: "#3f7048" },
    r = (t.x0 + t.x1) / 2,
    o = (t.y0 + t.y1) / 2,
    a = s.kind === "mesa",
    l = (s.amp[0] || 0.3) * 1500,
    c = (s.amp[2] || 0.15) * 320,
    u = sn((e.hillAmp ? e.hillAmp[2] : 0.01) * 3200, 8, 60),
    p = e.tree.kind,
    h = sn((i.trees ? i.trees.length : 60) / 110, 0.12, 1.25),
    f = p === "cactus" ? 0.35 : p === "bush" ? 0.5 : 1,
    z = Math.max(140, (s.tl || 0.5) * l * 0.85),
    y = p === "cactus" ? 0 : p === "bush" ? 1.4 : (e.tree.h[0] + e.tree.h[1]) * 0.42,
    m = i.sea,
    d = (v, b) => {
      let k = Math.max(0, t.x0 - v, v - t.x1),
        g = Math.max(0, t.y0 - b, b - t.y1);
      return k || g ? Math.hypot(k, g) : -Math.min(v - t.x0, t.x1 - v, b - t.y0, t.y1 - b);
    };
  function x(v, b) {
    let k = d(v, b);
    if (k <= 0) return m && (v - m.x) * m.side > -2 ? -2.5 : -2.5 * Tn(0, 7, -k) - 0.06;
    let g = sn((k - 25) / 420, 0, 1),
      q = g * g,
      Z = Math.hypot(v - r, b - o),
      Y = (n.fbm(v / 520, b / 520, 4) * 0.5 + 0.5) * u * q + n.fbm(v / 150 + 5.3, b / 150, 3) * u * 0.2 * q;
    Y += Math.pow(n.ridge(v / 1150 + 3.1, b / 1150 - 1.7, 4), 1.4) * c * Tn(450, 1700, Z);
    let R = Tn(1300, 4600, Z);
    if (R > 0)
      if (a) {
        let X = n.fbm(v / 1500, b / 1500, 4);
        Y += (Tn(0.02, 0.07, X) * 0.55 + Tn(0.16, 0.2, X) * 0.45) * l * R + (n.fbm(v / 260, b / 260, 3) * 0.5 + 0.5) * 25 * R;
      } else {
        let X = Math.atan2(b - o, v - r),
          I = n.fbm(Math.cos(X) * 1.2 + 9.7, Math.sin(X) * 1.2 + 4.1, 2) * 0.5 + 0.5;
        Y += Math.pow(n.ridge(v / 2700, b / 2700, 6), (s.pow[0] || 1) * 1.5) * l * R * (0.35 + I * 1.3);
      }
    if (m) {
      let X = (v - m.x) * m.side;
      X > -14 && (Y = Y * (1 - Tn(-14, 0, X)) - 7 * Tn(-3, 8, X));
    }
    return Y - 0.06;
  }
  function j(v, b, k, g) {
    if (g <= 2) return 0;
    let q = Tn(-0.08, 0.22, n.fbm(v / 330 + 40.2, b / 330 - 7.7, 4));
    return (
      (q = Math.max(q * (0.55 + 0.45 * Math.min(1, h)), Tn(230, 50, g) * Math.min(1, h * 1.1))),
      (q *= 1 - Tn(z * 0.55, z, k)),
      m && (v - m.x) * m.side > -30 && (q = 0),
      q * f
    );
  }
  return { ground: x, forest: j, distRect: d, canopyH: y, ampM: l, treeLine: z, mesa: a, mt: s, kind: p, dens: h, cx: r, cy: o };
}
function vv(i, e) {
  let t = Mp(),
    n = e.mt,
    s = i.tree.cols[0],
    r = lt(s[0]).lerp(lt(s[1]), 0.5).multiplyScalar(0.9),
    o = lt(s[1]).multiplyScalar(0.45),
    a = lt(i.rough).lerp(lt(n.forest || i.rough), 0.2),
    l = lt(n.rock[1] || n.rock[0]),
    c = lt(n.rock[2] || n.rock[0]).multiplyScalar(0.62),
    u = n.snow && n.snow[0] < 5 ? n.snow[0] * e.ampM * 0.9 : 1e6,
    p = new ft({ roughness: 0.95, metalness: 0, envMapIntensity: 0.45 });
  return (
    (p.onBeforeCompile = (h) => {
      (Js(h),
        Object.assign(h.uniforms, {
          tGrass: { value: t.grass },
          tGrassN: { value: t.grassN },
          tNz: { value: Wp() },
          uRough: { value: lt(i.rough) },
          uMeadow: { value: a },
          uForA: { value: r },
          uForB: { value: o },
          uRockA: { value: l },
          uRockB: { value: c },
          uSnowH: { value: u },
          uMesa: { value: e.mesa ? 1 : 0 },
          uCrown: { value: e.kind === "pine" ? 150 : e.kind === "bush" ? 80 : 230 },
        }),
        (h.vertexShader =
          `attribute float aF; attribute float aD; varying float vF; varying float vD; varying vec3 vWp; varying vec3 vWn;
` +
          h.vertexShader
            .replace(
              "#include <beginnormal_vertex>",
              `#include <beginnormal_vertex>
 vWn = normalize(mat3(modelMatrix) * objectNormal); vF = aF; vD = aD;`,
            )
            .replace(
              "#include <worldpos_vertex>",
              `#include <worldpos_vertex>
 vWp = (modelMatrix * vec4(transformed, 1.)).xyz;`,
            )),
        (h.fragmentShader =
          `uniform float uSnow, uSnowH, uMesa, uCrown; uniform vec3 uRough, uMeadow, uForA, uForB, uRockA, uRockB; uniform sampler2D tGrass, tGrassN, tNz; varying float vF; varying float vD; varying vec3 vWp; varying vec3 vWn;
` +
          PLANT_GLSL +
          Tp +
          h.fragmentShader
            .replace(
              "#include <map_fragment>",
              `
        vec2 q = vWp.xz; float dc = distance(vWp, cameraPosition);
        vec4 n1 = texture2D(tNz, q / 1400.), n2 = texture2D(tNz, q / 230.), n3 = texture2D(tNz, q / 61.);
        vec3 wn = normalize(vWn); float slope = 1. - wn.y;
        // meadow / rough: the course's rough colour at the edge, drifting to the wider landscape
        vec3 mead = roughColor(mix(uRough, uMeadow, smoothstep(.05, .7, vD)), q, dc, vD, tNz, tGrass);
        // forest canopy: crown domes with dark gaps
        float fm = smoothstep(.3, .6, vF + (n2.b - .5) * .45);
        float cr = texture2D(tNz, q / uCrown).a;
        vec3 forC = mix(uForB, uForA, cr) * mix(.78, 1.12, n2.r) * mix(.88, 1.1, n3.g);
        // exposed rock on steep ground (and on mesa walls)
        float rk = smoothstep(.27, .47, slope + (n3.r - .5) * .22);
        rk = max(rk, uMesa * smoothstep(25., 60., vWp.y + (n2.g - .5) * 30.));
        vec3 rockC = mix(uRockB, uRockA, n3.g) * (.8 + .32 * (sin(vWp.y * .09 + n2.r * 7.) * .5 + .5));
        // snow above the snow line, holding only on gentler slopes
        float sn = smoothstep(uSnowH - 70., uSnowH + 70., vWp.y + (n2.r - .5) * 220.) * (1. - smoothstep(.4, .62, slope + (n3.b - .5) * .2));
        sn = max(sn, uSnow * .85 * (1. - rk * .4));
        // near the course the real trees stand on shaded forest floor; the crown texture only takes over where the land rises into canopy
        float lift = smoothstep(.23, .77, vD), canopy = fm * lift;
        vec3 floorC = mead * mix(vec3(1.), vec3(.6, .58, .47), fm * (1. - lift));
        floorC = plantCol(floorC, .85); forC = plantCol(forC, .7);
        vec3 cc = mix(floorC, forC, canopy * (1. - rk));
        cc = mix(cc, rockC, rk * (1. - fm * .6));
        cc = mix(cc, vec3(.86, .89, .95) * mix(.92, 1.04, n3.r), sn);
        // far away, unresolved forest, gullies and shade make land read darker and greyer than its surface colour
        float farK = smoothstep(700., 4500., dc) * (1. - sn * .6); cc = mix(cc, vec3(dot(cc, vec3(.3, .55, .15))), farK * .35) * (1. - farK * .45);
        diffuseColor.rgb = cc;
        float landFm = canopy * (1. - rk) * (1. - sn);`,
            )
            .replace(
              "#include <normal_fragment_maps>",
              `
        float ce = uCrown / 256.;
        float crx = texture2D(tNz, (q + vec2(ce, 0.)) / uCrown).a, crz = texture2D(tNz, (q + vec2(0., ce)) / uCrown).a;
        vec3 mapN = texture2D(tGrassN, q * .32).xyz * 2. - 1.; mapN.xy *= .8 * (.3 + .7 * (1. - smoothstep(10., 120., dc))) * (1. - fm) * (1. - smoothstep(150., 400., dc));
        vec3 bn = wn + vec3(mapN.x, 0., -mapN.y) + vec3(-(crx - cr), 0., -(crz - cr)) * 2.4 * landFm * (1. - smoothstep(700., 2600., dc));
        normal = normalize((viewMatrix * vec4(normalize(bn), 0.)).xyz);`,
            )
            .replace(
              "#include <roughnessmap_fragment>",
              `#include <roughnessmap_fragment>
 roughnessFactor = mix(roughnessFactor, .6, sn * .5);`,
            )));
    }),
    p
  );
}
function yv(i, e, t, n) {
  let s = xv(e, t, n);
  Re.land = s;
  let r = Ar(),
    o = r >= 2 ? 256 : Re.mobile ? 400 : 640,
    a = [0];
  for (; a[a.length - 1] < 8300;) {
    let d = a[a.length - 1];
    a.push(d + Math.max(3, d * 0.034));
  }
  let l = a.length,
    c = l * o,
    u = new Float32Array(c * 3),
    p = new Float32Array(c),
    h = new Float32Array(c);
  for (let d = 0; d < l; d++)
    for (let x = 0; x < o; x++) {
      let j = (x / o) * Math.PI * 2,
        v = a[d],
        b = s.cx + Math.cos(j) * v,
        k = s.cy + Math.sin(j) * v,
        g = s.distRect(b, k),
        q = s.ground(b, k),
        Z = s.forest(b, k, q, g),
        Y = d * o + x;
      ((u[Y * 3] = b), (u[Y * 3 + 1] = q + Z * s.canopyH * Tn(70, 230, g)), (u[Y * 3 + 2] = -k), (p[Y] = Z), (h[Y] = sn(g / 300, 0, 1)));
    }
  let f = new Uint32Array((l - 1) * o * 6),
    z = 0;
  for (let d = 0; d < l - 1; d++)
    for (let x = 0; x < o; x++) {
      let j = d * o + x,
        v = d * o + ((x + 1) % o),
        b = j + o,
        k = v + o;
      ((f[z++] = j), (f[z++] = v), (f[z++] = b), (f[z++] = v), (f[z++] = k), (f[z++] = b));
    }
  let y = new pt();
  if (
    (y.setAttribute("position", new ht(u, 3)),
    y.setAttribute("aF", new ht(p, 1)),
    y.setAttribute("aD", new ht(h, 1)),
    y.setIndex(new ht(f, 1)),
    y.computeVertexNormals(),
    y.attributes.normal.getY(o * 40) < 0)
  ) {
    for (let d = 0; d < f.length; d += 3) {
      let x = f[d + 1];
      ((f[d + 1] = f[d + 2]), (f[d + 2] = x));
    }
    ((y.index.needsUpdate = !0), y.computeVertexNormals());
  }
  let m = new Pe(y, vv(t, s));
  ((m.receiveShadow = !0), (m.frustumCulled = !1), (m.userData.disp = [m.material]), i.add(m));
}
function qv(i, e = {}) {
  try {
    if (
      ((Re.mobile = !!e.mobile),
      (xt = new Ga({ canvas: i, antialias: !0, powerPreference: "high-performance", alpha: !1, stencil: !1 })),
      !xt.capabilities.isWebGL2)
    )
      throw new Error("webgl2");
    // Keep CPU-side geometry. Three uploads it again after restoration.
    i.addEventListener("webglcontextlost", event => {
      event.preventDefault();
      Re.ok = false;
      // Remove old-context disposal listeners before Three replaces its caches.
      const resources = new Set();
      ot.traverse(node => {
        if (node.geometry) resources.add(node.geometry);
        if (node.isInstancedMesh) resources.add(node);
        for (const material of [node.material].flat()) {
          if (!material) continue;
          resources.add(material);
          for (const value of Object.values(material)) if (value?.isTexture) resources.add(value);
        }
      });
      resources.forEach(resource => resource.dispose());
      bi?.dispose();
      Re.lookToken++;
    });
    i.addEventListener("webglcontextrestored", () => {
      _p = null;
      bi = null;
      ot.environment = null;
      Et.ema = 16;
      Et.cool = 4;
      Re.ok = true;
    });
    ((xt.outputColorSpace = zt),
      (xt.toneMapping = Oi),
      (xt.toneMappingExposure = 0.9),
      (xt.shadowMap.enabled = !0),
      (xt.shadowMap.type = Fi),
      (ot = new gs()),
      (Ft = new At(54, 1, 0.25, 12e3)),
      (Yc = new Rs(xt)),
      (ii = new Ms()),
      ii.scale.setScalar(9e3),
      ot.add(ii),
      (Rn = Zv()),
      ot.add(Rn),
      (Ps = zv()),
      ot.add(Ps),
      (gt = new zr(16777215, 3)),
      (gt.castShadow = !0),
      gt.shadow.mapSize.set(2048, 2048),
      (gt.shadow.bias = -4e-4),
      (gt.shadow.normalBias = 0.03));
    let t = gt.shadow.camera;
    return (
      (t.left = -70),
      (t.right = 70),
      (t.top = 70),
      (t.bottom = -70),
      (t.near = 1),
      (t.far = 900),
      ot.add(gt, gt.target),
      (Ns = new dr(12572927, 3824170, 0.35)),
      ot.add(Ns),
      (dv = Xp()),
      (Zc = wp("broad")),
      (Sc = wp("pine")),
      (Vp = uv()),
      Sv(),
      Tv(),
      (Es = new La(xt, new It(4, 4, { type: jt, samples: 4 }))),
      Es.addPass(new Aa(ot, Ft)),
      Es.addPass(new Ca()),
      setupPost(Es, ot, Ft, xt),
      (Re.tier = detectTier(xt, Re.mobile)),
      (Et.level = Re.tier.level),
      (Re.ok = !0),
      !0
    );
  } catch (t) {
    return (console.warn("3D engine unavailable", t), (Re.ok = !1), !1);
  }
}
var wv = () => Re.ok,
  kv = (i, e) => (Re.ok && Re.heightAt ? Re.heightAt(i, e) : 0),
  bv = () => !!(Re.hdr && ii && !ii.visible);
function _v(i) {
  if (Re.quality !== i) { Re.quality = i; Os = null; Hr = null; }
}
var si = { busy: 0, done: 0, total: 0 };
Ss.onStart = (i, e, t) => {
  ((si.busy = 1), (si.done = e), (si.total = t));
};
Ss.onProgress = (i, e, t) => {
  ((si.done = e), (si.total = t));
};
Ss.onLoad = () => {
  si.busy = 0;
};
var Yv = () => (si.busy ? { done: si.done, total: si.total } : null);
function Zv() {
  let i = new Vt({
      transparent: !0,
      depthWrite: !1,
      fog: !1,
      side: kt,
      uniforms: {
        uTime: Gs.uTime,
        uCover: { value: 0.3 },
        uSunDir: { value: new V(0, 1, 0) },
        uLit: { value: new xe(1, 1, 1) },
        uShade: { value: new xe(0.6, 0.65, 0.72) },
        uWindDir: { value: new Ye(1, 0) },
      },
      vertexShader:
        "varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); gl_Position.z = gl_Position.w*.99999; }",
      fragmentShader:
        Sp +
        `varying vec3 vD; uniform float uTime, uCover; uniform vec3 uSunDir, uLit, uShade; uniform vec2 uWindDir;
      void main(){ if(vD.y<.005) discard; vec2 p = vD.xz/(vD.y+.12)*1.6 + uWindDir*uTime*.006;
        float n = fbm(p*1.3) * .65 + fbm(p*4.1+3.)*.35; float c = smoothstep(1.-uCover*.95-.18, 1.-uCover*.95+.28, n);
        float n2 = fbm(p*1.3 + uSunDir.xz*.08); float lit = clamp(.55 + (n-n2)*3.5, 0., 1.);
        vec3 cc = mix(uShade, uLit, lit); float sunGlow = pow(max(dot(vD,uSunDir),0.),12.);
        cc += uLit*sunGlow*.35*(1.-c*.6); float a = c*smoothstep(.005,.12,vD.y)*.95; gl_FragColor = vec4(cc, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    }),
    e = new Bn(8e3, 48, 24),
    t = new Pe(e, i);
  return ((t.renderOrder = -1), (t.frustumCulled = !1), t);
}
function Sv() {
  ((Kr = new Pe(new Bn(0.055, 24, 16), new Ui({ color: 16777215, roughness: 0.32, clearcoat: 0.6, clearcoatRoughness: 0.25 }))),
    (Kr.castShadow = !0),
    ot.add(Kr));
}
function Tv() {
  ni = new Ct();
  let i = new Pe(new jn(0.013, 0.013, 2.5, 8), new ft({ color: 16053492, roughness: 0.4 }));
  ((i.position.y = 1.25), (i.castShadow = !0), ni.add(i));
  let e = new Dn(0.75, 0.5, 12, 4);
  e.translate(0.375, 2.5 - 0.25, 0);
  let t = new ft({ color: 15218222, roughness: 0.8, side: Nt });
  ((t.onBeforeCompile = (s) => {
    (Js(s),
      (s.vertexShader =
        `uniform float uTime; uniform vec2 uWind;
` +
        s.vertexShader.replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
    float k = position.x/.75; float ws = clamp(length(uWind)/12.,.15,1.); transformed.z += sin(position.x*7.-uTime*(6.+ws*6.))*k*.09*ws; transformed.y -= (1.-ws)*k*k*.18;`,
        )));
  }),
    (tl = new Pe(e, t)),
    (tl.castShadow = !0),
    ni.add(tl),
    (el = new Pe(new vs(0.06, 24), new Vi({ color: 1118481 }))),
    (el.rotation.x = -Math.PI / 2),
    (el.position.y = 0.012),
    ni.add(el));
  let n = new Pe(new ur(0.06, 0.068, 24), new Vi({ color: 16777215 }));
  ((n.rotation.x = -Math.PI / 2), (n.position.y = 0.013), ni.add(n), ot.add(ni));
}
var Fs = {};
function Rv(i, e) {
  let t = [],
    n = [],
    s = [],
    r = [],
    o = [],
    a = (c, u, p, h, f, z, y, m) => {
      let d = new Be().setFromEuler(new vt(e() * 6.28, e() * 6.28, e() * 6.28)),
        x = new V(1, 0, 0).applyQuaternion(d).multiplyScalar(h / 2),
        j = new V(0, 1, 0).applyQuaternion(d).multiplyScalar(h / 2),
        v = new V(f, z, y).normalize(),
        b = t.length / 3;
      for (let [k, g] of [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ])
        (t.push(c + x.x * k + j.x * g, u + x.y * k + j.y * g, p + x.z * k + j.z * g), n.push(v.x, v.y, v.z), r.push(m, m, m));
      (s.push(0, 0, 1, 0, 1, 1, 0, 1), o.push(b, b + 1, b + 2, b, b + 2, b + 3));
    };
  if (i === "pine")
    for (let c = 0; c < 9; c++) {
      let u = 0.08 + (c / 9) * 0.85,
        p = 0.5 * (1 - c / 9.5),
        h = 6 + (9 - c);
      for (let f = 0; f < h; f++) {
        let z = (f / h) * 6.28 + e(),
          y = p * (0.5 + e() * 0.5);
        a(Math.cos(z) * y, u + e() * 0.05, Math.sin(z) * y, p * 1.1 + 0.08, Math.cos(z), 0.45, Math.sin(z), 0.55 + u * 0.45 + e() * 0.1);
      }
    }
  else {
    let c = i === "bush" ? 40 : 72,
      u = i === "bush" ? 0.5 : 0.62;
    for (let p = 0; p < c; p++) {
      let h = e() * 2 - 1,
        f = e() * 6.28,
        z = Math.sqrt(1 - h * h),
        y = 0.8 + e() * 0.25,
        m = Math.cos(f) * z,
        d = h,
        x = Math.sin(f) * z,
        j = m * 0.42 * y,
        v = u + d * (i === "bush" ? 0.45 : 0.34) * y,
        b = x * 0.42 * y;
      a(j, v, b, i === "bush" ? 0.55 : 0.46, m, d + 0.35, x, 0.5 + (d * 0.5 + 0.5) * 0.5);
    }
  }
  let l = new pt();
  return (
    l.setAttribute("position", new Fe(t, 3)),
    l.setAttribute("normal", new Fe(n, 3)),
    l.setAttribute("uv", new Fe(s, 2)),
    l.setAttribute("color", new Fe(r, 3)),
    l.setIndex(o),
    l
  );
}
function nl(i, e, leaf) {
  i.customProgramCacheKey = () => "nl" + e + (leaf || 0); // each variant needs its own compiled shader, or the first one is reused for all
  i.onBeforeCompile = (t) => {
    (Js(t),
      (t.vertexShader =
        `uniform float uTime; uniform vec2 uWind;
` +
        t.vertexShader.replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
      #ifdef USE_INSTANCING
      float ph = instanceMatrix[3].x*.31 + instanceMatrix[3].z*.17;
      #else
      float ph = 0.;
      #endif
      float ws = .25 + min(length(uWind), 25.)*.05; float hh = max(position.y,0.);
      transformed.x += sin(uTime*(1.1+ws*.5)+ph)*hh*hh*${e}*ws + uWind.x*.004*hh*hh;
      transformed.z += cos(uTime*(.9+ws*.4)+ph*1.3)*hh*hh*${e}*.7*ws - uWind.y*.004*hh*hh;`,
        )),
      // keep cut-out foliage solid at a distance: smaller mip levels average leaf edges into transparency,
      // so canopies would vanish below the alpha cut-off (the "bare stick" trees). Boost alpha by mip level.
      (t.fragmentShader = t.fragmentShader.replace(
        "#include <alphatest_fragment>",
        `#if defined( USE_MAP ) && defined( USE_ALPHATEST )
      { vec2 tsz = vec2(textureSize(map, 0)); vec2 ddx = dFdx(vMapUv * tsz), ddy = dFdy(vMapUv * tsz);
        float mip = max(0., .5 * log2(max(dot(ddx, ddx), dot(ddy, ddy)))); diffuseColor.a *= 1. + mip * .3; }
      #endif
      #include <alphatest_fragment>`,
      )));
    if (leaf) { // leaf cards are two-sided: light the back like the front (their normals follow the whole crown), and let sun glow through
      t.fragmentShader = PLANT_GLSL + t.fragmentShader
        .replace("#include <map_fragment>", leaf === 2 ? "{ vec4 lt4 = texture2D(map, vMapUv); diffuseColor *= vec4(vec3(dot(lt4.rgb, vec3(.2126, .7152, .0722)) * 1.7), lt4.a); }" : "#include <map_fragment>")
        .replace("#include <color_fragment>", "#include <color_fragment>\n diffuseColor.rgb = plantCol(diffuseColor.rgb, .7);")
        .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\n #ifdef DOUBLE_SIDED\n normal *= faceDirection;\n #endif")
        .replace("#include <lights_fragment_end>", `#include <lights_fragment_end>
      #if NUM_DIR_LIGHTS > 0
      { float back = clamp(dot(-directionalLights[0].direction, normal) * .6 + .4, 0., 1.);
        reflectedLight.directDiffuse += diffuseColor.rgb * vec3(1.12, 1.05, .55) * directionalLights[0].color * back * .16; }
      #endif
      reflectedLight.directSpecular *= .15; reflectedLight.indirectSpecular *= .2; // leaves are matt: no grey sheen`);
    }
  };
}
var Rc = {
  broad: ["Oak Medium", "Ash Medium", "Oak Large"],
  pine: ["Pine Medium", "Pine Large", "Pine Small"],
  bush: ["Bush 1", "Bush 2", "Bush 3"],
};
// Species on the course (near trees use the preset, far trees a simple model of the same kind). w = how common.
// pale: white birch-like bark and lighter leaves (aspen; lit = how much lighter). kind: a broadleaf among conifers.
// slim / tall: crown width / height relative to the course's usual tree (broadleaves among tall, narrow pines need their own).
// Medium and Low keep only the first three, so they draw no more tree meshes than before.
var TREE_SP = {
  broad: [
    { p: "Oak Medium", w: 3 }, { p: "Ash Medium", w: 2.2 }, { p: "Aspen Medium", w: 1.5, pale: 1, slim: 0.8 },
    { p: "Oak Large", w: 2 }, { p: "Ash Large", w: 1.2 }, { p: "Aspen Large", w: 0.9, pale: 1, slim: 0.8 },
  ],
  pine: [
    { p: "Pine Medium", w: 3 }, { p: "Pine Large", w: 2.4 }, { p: "Aspen Medium", w: 1, pale: 1, kind: "broad", slim: 1.45, tall: 0.62, lit: 0.13 },
    { p: "Pine Small", w: 1.8 }, { p: "Aspen Large", w: 0.6, pale: 1, kind: "broad", slim: 1.5, tall: 0.7, lit: 0.13 },
    { p: "Spruce", w: 1.7, slim: 0.78, tall: 1.08 }, { p: "Fir", w: 1.3, slim: 0.95 },
  ],
};
function treeSpecies(tree, lvl) {
  let pool = TREE_SP[tree.kind];
  if (!pool) return null;
  if (tree.sp) pool = pool.filter((q) => tree.sp.includes(q.p)); // a course can limit its species (e.g. cherry blossom)
  if (lvl >= 1) pool = pool.slice(0, 3);
  return pool.length ? pool : null;
}
function pickSpecies(pool, x, y) {
  let r = (Math.abs(Math.sin(x * 91.7 + y * 47.3) * 15731.743) % 1) * pool.reduce((a, q) => a + q.w, 0), k = 0;
  while (k < pool.length - 1 && (r -= pool[k].w) > 0) k++;
  return k;
}
function Xv(i, e, t, preset) {
  let n = preset || Rc[i][e % 3],
    s = new Jr();
  (s.loadPreset(n),
    (s.options.seed = 1e3 + e * 77),
    s.options.leaves &&
      ((s.options.leaves.count = Math.round(s.options.leaves.count * (Re.mobile ? 0.9 : 1.5))),
      (s.options.leaves.size *= i === "pine" ? 1 : 1.15)),
    s.generate());
  let r = s.branchesMesh.geometry,
    o = s.leavesMesh.geometry,
    a = new $t().setFromBufferAttribute(r.attributes.position).union(new $t().setFromBufferAttribute(o.attributes.position)),
    l = a.getSize(new V()),
    c = Math.max(l.x, l.z),
    u = 1 / c,
    p = 1 / l.y,
    h = (a.min.x + a.max.x) / 2,
    f = (a.min.z + a.max.z) / 2;
  for (let Z of [r, o]) (Z.translate(-h, -a.min.y, -f), Z.scale(u, p, u));
  r.computeVertexNormals();
  let z = new $t().setFromBufferAttribute(o.attributes.position),
    y = z.getCenter(new V()),
    m = o.attributes.position,
    d = o.attributes.normal,
    x = new V(),
    j = new V();
  for (let Z = 0; Z < m.count; Z++)
    (x.set(m.getX(Z) - y.x, (m.getY(Z) - y.y) * 1.4 + 0.15, m.getZ(Z) - y.z).normalize(),
      j.set(d.getX(Z), d.getY(Z), d.getZ(Z)),
      x.lerp(j, 0.25).normalize(),
      d.setXYZ(Z, x.x, x.y, x.z));
  let v = s.branchesMesh.material,
    b = s.leavesMesh.material,
    k = new ft({ map: v.map, normalMap: v.normalMap, roughness: 0.95, color: v.color.clone() }),
    g = lt(t[0])
      .lerp(lt(t[1]), 0.3)
      .lerp(new xe(1, 1, 1), 0.25);
  if (g.r > g.g) { const y = g.r * 0.21 + g.g * 0.72 + g.b * 0.07, k = 1.75; g.setRGB(Math.max(0, y + (g.r - y) * k) * 1.05, Math.max(0, y + (g.g - y) * k), Math.max(0, y + (g.b - y) * k) * 0.85); } // vivid autumn and blossom
    // the leaf photos are dark by themselves; without this the course tint darkens them a second time and crowns go black
  let leafLift = { oak: 2.1, ash: 2.1, pine: 2.3, aspen: 1.15 }[s.options.leaves && s.options.leaves.type] || 1.8,
    q = new ft({ map: b.map, alphaTest: 0.4, side: Nt, color: g.multiplyScalar(leafLift), roughness: 0.9 });
  return (
    nl(q, i === "bush" ? ".02" : ".04", g.r > g.g ? 2 : 1), // blossom and autumn courses: keep the tint, use only the light and shade of the green leaf photo
    nl(k, ".012"),
    {
      trunkG: r,
      trunkM: k,
      canopyG: o,
      canopyM: q,
      alpha: new Wi({ depthPacking: Ea, map: b.map, alphaTest: 0.5 }),
      tris: (r.index.count + o.index.count) / 3,
    }
  );
}
function il(i, e, t, n, sp) {
  let s = (n ? "H" : "L") + i + e + t.join() + (sp ? sp.p : "");
  if (Fs[s]) return Fs[s];
  if (n && Rc[i])
    try {
      return (Fs[s] = Xv(i, e, t, sp && sp.p));
    } catch (u) {
      console.warn("tree gen failed", u);
    }
  let r = vn(17 + e * 31 + i.length),
    o,
    a = null,
    l = null,
    c;
  if (((c = sp && sp.pale ? new ft({ color: 0xb9b3a6, roughness: 0.95 }) : new ft({ map: Vp, color: 16777215, roughness: 0.95 })), i === "cactus")) {
    let u = [],
      p = new zi(0.11, 0.8, 4, 10);
    (p.translate(0, 0.5, 0), u.push(p));
    for (let h of [-1, 1]) {
      let f = new zi(0.07, 0.28, 4, 8);
      (f.translate(h * 0.2, 0.55 + r() * 0.15, 0), u.push(f));
      let z = new zi(0.06, 0.12, 4, 8);
      (z.rotateZ(Math.PI / 2), z.translate(h * 0.11, 0.42, 0), u.push(z));
    }
    ((o = Mv(u)), (c = new ft({ color: lt(t[0]), roughness: 0.7 })));
  } else {
    let u = i === "pine" ? 1 : i === "bush" ? 0.25 : 0.62,
      p = i === "pine" ? 0.045 : i === "bush" ? 0.04 : 0.06;
    ((o = new jn(p * 0.45, p, u, 7, 4)), o.translate(0, u / 2, 0), (a = Rv(i, r)));
    let h = i === "pine" ? Sc : Zc;
    ((l = new ft({
      map: h,
      alphaTest: 0.45,
      alphaToCoverage: !0,
      side: Nt,
      vertexColors: !0,
      color: lt(t[0]).lerp(lt(t[1]), 0.35),
      roughness: 0.85,
    })),
      nl(l, i === "bush" ? ".02" : ".05", !0));
  }
  return (
    nl(c, ".02"),
    (Fs[s] = {
      trunkG: o,
      trunkM: c,
      canopyG: a,
      canopyM: l,
      alpha: a ? new Wi({ depthPacking: Ea, map: i === "pine" ? Sc : Zc, alphaTest: 0.45 }) : null,
    })
  );
}
function Mv(i) {
  let e = [],
    t = [],
    n = [],
    s = 0;
  for (let o of i) {
    let a = (o.index, o),
      l = a.attributes.position.array,
      c = a.attributes.normal.array;
    for (let u = 0; u < l.length; u++) (e.push(l[u]), t.push(c[u]));
    for (let u of a.index.array) n.push(u + s);
    s += l.length / 3;
  }
  let r = new pt();
  return (r.setAttribute("position", new Fe(e, 3)), r.setAttribute("normal", new Fe(t, 3)), r.setIndex(n), r);
}
var Tc = [];
function Vv(i, e, t) {
  let n = t.tree.kind,
    s = {};
  Tc = [];
  let pool = treeSpecies(t.tree, Ar());
  for (let r of e.trees) {
    let o = pool ? pickSpecies(pool, r.x, r.y) : r.v % t.tree.cols.length;
    (s[o] = s[o] || []).push(r);
  }
  for (let r in s) {
    let sp = pool ? pool[+r] : null,
      kd = (sp && sp.kind) || n,
      cl = t.tree.cols[+r % t.tree.cols.length],
      o = s[r];
    sp && sp.pale && (cl = cl.map((q) => "#" + lt(q).offsetHSL(0.025, 0.03, sp.lit || 0.07).getHexString(zt)));
    let a = il(kd, +r, cl, !1, sp),
      l = Rc[kd] ? il(kd, +r, cl, !0, sp) : null,
      c = (p, h, f) => {
        let z = new ln(h, f, o.length);
        return (
          (z.castShadow = !0),
          (z.receiveShadow = !0),
          p.alpha && h === p.canopyG && (z.customDepthMaterial = p.alpha),
          (z.count = 0),
          i.add(z),
          z
        );
      },
      u = {
        list: o,
        kind: kd,
        lo: [c(a, a.trunkG, a.trunkM), a.canopyG ? c(a, a.canopyG, a.canopyM) : null],
        hi: l && l !== a ? [c(l, l.trunkG, l.trunkM), c(l, l.canopyG, l.canopyM)] : null,
      };
    // per-tree canopy tint so neighbouring trees of one species don't look like copies
    u.tint = o.map((p) => {
      const q = Math.abs(Math.sin(p.x * 12.9898 + p.y * 78.233) * 43758.5453) % 1, w = Math.abs(Math.sin(p.x * 39.35 + p.y * 11.13) * 24634.63) % 1;
      return new xe(1, 1, 1).multiplyScalar(0.8 + q * 0.38).offsetHSL((w - 0.5) * 0.06, (q - 0.5) * 0.12, 0);
    });
    ((u.mats = o.map((p) => {
      let h = p.r * t.tree.tw * (n === "cactus" ? 0.8 : 1) * ((sp && sp.slim) || 1),
        f = p.h * (n === "cactus" ? 0.9 : 1.05) * ((sp && sp.tall) || 1);
      return new Le().compose(
        nn(p.x, p.y, Re.heightAt(p.x, p.y) - 0.05),
        new Be().setFromAxisAngle(new V(0, 1, 0), (p.x * 13.7 + p.y * 7.1) % 6.28),
        new V(h, f, h),
      );
    })),
      Tc.push(u));
  }
  Ip(0, 0, !0);
}
var Hr = null;
function Ip(i, e, t) {
  if (!t && Hr && Math.hypot(Hr.x - i, Hr.y - e) < 12) return;
  Hr = { x: i, y: e };
  let n = Ar(),
    s = n < 0 ? 230 : n >= 2 ? 0 : n === 1 ? 50 : Re.mobile ? 85 : 150,
    r = s * s;
  for (let o of Tc) {
    let a = 0,
      l = 0;
    o.list.forEach((c, u) => {
      let p = o.hi && (c.x - i) ** 2 + (c.y - e) ** 2 < r,
        h = p ? o.hi : o.lo,
        f = p ? a++ : l++;
      for (let z of h) z && z.setMatrixAt(f, o.mats[u]);
      h[1] && o.tint && h[1].setColorAt(f, o.tint[u]);
    });
    for (let c of o.lo) c && ((c.count = l), (c.instanceMatrix.needsUpdate = !0), c.instanceColor && (c.instanceColor.needsUpdate = !0), c.computeBoundingSphere());
    if (o.hi) for (let c of o.hi) ((c.count = a), (c.instanceMatrix.needsUpdate = !0), c.instanceColor && (c.instanceColor.needsUpdate = !0), c.computeBoundingSphere());
  }
}
function Uv(i, e, t, n) {
  let s = Re.land;
  if (!s) return;
  let r = vn(Math.round(e.len) + 5),
    o = [],
    a = Ar(),
    l = a >= 2 ? 500 : Re.mobile ? 1300 : 2600;
  for (let v = 0; v < l * 8 && o.length < l; v++) {
    let b = n.x0 - 250 + r() * (n.x1 - n.x0 + 500),
      k = n.y0 - 250 + r() * (n.y1 - n.y0 + 500),
      g = s.distRect(b, k);
    if (g < 5 || g > 240) continue;
    let q = s.ground(b, k),
      Z = s.forest(b, k, q, g);
    r() > Math.pow(Z, 1.4) * 1.15 || o.push([b, k, r(), q]);
  }
  let c = t.tree.cols.length,
    pool = treeSpecies(t.tree, a),
    groups = pool ? pool.length : c;
  for (let v = 0; v < groups; v++) {
    let b = pool ? o.filter((X) => pickSpecies(pool, X[0], X[1]) === v) : o.filter((X, I) => I % c === v);
    if (!b.length) continue;
    let sp = pool ? pool[v] : null,
      cl = t.tree.cols[v % c];
    sp && sp.pale && (cl = cl.map((q) => "#" + lt(q).offsetHSL(0.025, 0.03, sp.lit || 0.07).getHexString(zt)));
    let k = il((sp && sp.kind) || t.tree.kind, v, cl, !1, sp),
      g = new Le(),
      q = new Be(),
      Z = new V(),
      Y = new ln(k.trunkG, k.trunkM, b.length),
      R = k.canopyG ? new ln(k.canopyG, k.canopyM, b.length) : null;
    (b.forEach((X, I) => {
      let T = t.tree.r[0] + X[2] * (t.tree.r[1] - t.tree.r[0]),
        N = t.tree.h[0] + X[2] * (t.tree.h[1] - t.tree.h[0]);
      (q.setFromAxisAngle(Lr.set(0, 1, 0), X[2] * 40),
        Z.set(T * t.tree.tw * 1.1 * ((sp && sp.slim) || 1), N * 1.1 * ((sp && sp.tall) || 1), T * t.tree.tw * 1.1 * ((sp && sp.slim) || 1)),
        g.compose(nn(X[0], X[1], X[3] - 0.3), q, Z),
        Y.setMatrixAt(I, g),
        R && R.setMatrixAt(I, g));
    }),
      (Y.receiveShadow = !0),
      i.add(Y),
      R && ((R.receiveShadow = !0), i.add(R)));
  }
  if (t.tree.kind !== "broad" && t.tree.kind !== "pine") return;
  let u = [],
    p = vn(Math.round(e.len) + 77),
    h = a >= 2 ? 0 : Re.mobile ? 500 : 1100;
  for (let v = 0; v < h * 8 && u.length < h; v++) {
    let b = n.x0 - 160 + p() * (n.x1 - n.x0 + 320),
      k = n.y0 - 160 + p() * (n.y1 - n.y0 + 320),
      g = s.distRect(b, k);
    if (g < 4 || g > 150) continue;
    let q = s.ground(b, k),
      Z = s.forest(b, k, q, g);
    p() > Math.pow(Z, 1.2) * (1 - g / 190) || u.push([b, k, p(), q]);
  }
  if (!u.length) return;
  let f = t.tree.cols[0].map((v) => "#" + lt(v).multiplyScalar(0.82).getHexString(zt)),
    z = il("bush", 7, f, !1),
    y = new Le(),
    m = new Be(),
    d = new V(),
    x = new ln(z.trunkG, z.trunkM, u.length),
    j = new ln(z.canopyG, z.canopyM, u.length);
  (u.forEach((v, b) => {
    let k = 2.2 + v[2] * 3.2,
      g = 1.6 + v[2] * 2.6;
    (m.setFromAxisAngle(Lr.set(0, 1, 0), v[2] * 50),
      d.set(k, g, k * (0.8 + v[2] * 0.4)),
      y.compose(nn(v[0], v[1], v[3] - 0.25), m, d),
      x.setMatrixAt(b, y),
      j.setMatrixAt(b, y));
  }),
    (x.receiveShadow = j.receiveShadow = !0),
    i.add(x, j));
}
function Wv(i, e, t) {
  let n = Mp(),
    s = new ft({ map: i, roughness: 0.95, metalness: 0, normalMap: n.grassN, normalScale: new Ye(0.8, 0.8), envMapIntensity: 0.45 });
  return (
    (s.onBeforeCompile = (r) => {
      (Js(r),
        Object.assign(r.uniforms, {
          tNz: { value: Wp() },
          uOut: { value: e },
          tGrass: { value: n.grass },
          tSand: { value: n.sand },
          tSandN: { value: n.sandN },
          tMask: { value: t ? t.mask : null },
          uRect: { value: t ? t.rect : new tt(0, 0, 1, 1) },
          uHasMask: { value: t ? 1 : 0 },
          tEdge: { value: t && t.edge ? t.edge : null },
          uHasEdge: { value: t && t.edge ? 1 : 0 },
          uSandCol: { value: t ? t.sandCol : new xe(1, 1, 1) },
        }),
        (r.vertexShader =
          `varying vec3 vWp; uniform sampler2D tMask; uniform vec4 uRect; uniform float uHasMask;
` +
          r.vertexShader
            .replace(
              "#include <begin_vertex>",
              `#include <begin_vertex>
        /* ground height is baked into the geometry */`,
            )
            .replace(
              "#include <worldpos_vertex>",
              `#include <worldpos_vertex>
 vWp = (modelMatrix*vec4(transformed,1.)).xyz;`,
            )),
        (r.fragmentShader =
          `varying vec3 vWp; uniform float uWet, uSnow, uHasMask, uHasEdge; uniform vec3 uOut, uSandCol; uniform sampler2D tGrass, tSand, tSandN, tMask, tNz, tEdge; uniform vec4 uRect;
` +
          Sp +
          PLANT_GLSL +
          Tp +
          r.fragmentShader
            .replace(
              "#include <map_fragment>",
              `#include <map_fragment>
        float dcam = distance(vWp, cameraPosition);
        vec4 mk = vec4(0.); if (uHasMask > .5) mk = texture2D(tMask, vec2((vWp.x - uRect.x) / uRect.z, (-vWp.z - uRect.y) / uRect.w));
        float sand = mk.r, shortG = mk.g, green = mk.b, canvasW = clamp(shortG * 1.5 + green, 0., 1.);
        float sandW = smoothstep(.35, .65, sand), sdS = -9., awS = 1.;
        if (uHasEdge > .5) { // crisp mown edges from signed distances (yards), anti-aliased by screen-space width
          vec4 ee = (texture2D(tEdge, vec2((vWp.x - uRect.x) / uRect.z, (-vWp.z - uRect.y) / uRect.w)) - .5) * ${(2 * EDGE_RANGE).toFixed(1)};
          vec3 ed = ee.rgb; sdS = ee.a;                                 // alpha: distance into the bunkers
          awS = max(fwidth(sdS) * .8, .03); sandW = smoothstep(-awS, awS, sdS);
          vec3 aw = max(fwidth(ed) * .8, vec3(.03));
          shortG = smoothstep(-aw.x, aw.x, ed.x); green = smoothstep(-aw.y, aw.y, ed.y);
          float cut = smoothstep(-4.5 - aw.z, -4.5 + aw.z, ed.z);   // first cut: the 4.5 yd band of semi-rough beside the fairway
          canvasW = max(shortG, cut);
        }
        vec2 q = vWp.xz;
        // photo grass detail, luminance-normalised so the course colours stay, at two scales to hide tiling
        vec3 g1 = texture2D(tGrass, q * .32).rgb, g2 = texture2D(tGrass, q * .061 + .37).rgb;
        float gl = dot(g1, vec3(.2126,.7152,.0722)) / .1226, gl2 = dot(g2, vec3(.2126,.7152,.0722)) / .1226;
        float strength = mix(mix(.85, .45, shortG), .22, green) * (1. - smoothstep(60., 260., dcam) * .5);
        diffuseColor.rgb *= mix(1., gl * .6 + gl2 * .4, strength);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * (g1 / max(.001, dot(g1, vec3(.333)))) * .33 / .0943 * .33, .12 * (1. - green));
        float n1 = fbm(q*.09); diffuseColor.rgb *= mix(.9, 1.08, n1);
        if (uHasMask > .5) diffuseColor.rgb = mix(roughColor(uOut, q, dcam, 0., tNz, tGrass), diffuseColor.rgb, canvasW);
        diffuseColor.rgb = plantCol(diffuseColor.rgb, .85);
        // large soft patches of drier and lusher turf, so open ground never reads as one flat colour
        { vec4 pa = texture2D(tNz, q / 47.), pb = texture2D(tNz, q / 173. + .31); float dry = smoothstep(.52, .8, pa.g * .55 + pb.r * .5) * (1. - green) * mix(1., .45, shortG);
          diffuseColor.rgb *= mix(vec3(1.), vec3(1.2, 1.08, .8), dry * .55) * mix(.9, 1.07, pb.b); }
        // bunkers: a lip of longer, darker grass and a cut edge outside; inside, real sand with the face under the lip
        // in shade and rake marks in swaths of different directions (they fade out before they could shimmer)
        vec2 rkDir = vec2(0.); float rkPh = 0., rkF = 0.;
        float lipW = (1. - smoothstep(0., 1.1, -sdS)) * step(sdS, 0.) * (1. - smoothstep(.3, 1., awS));
        diffuseColor.rgb *= 1. - .26 * lipW;
        vec3 sd = texture2D(tSand, q * .45).rgb; float sl = dot(sd, vec3(.2126,.7152,.0722)) / .2279;
        vec3 sandC = uSandCol * mix(.75, 1.15, sl);
        if (sandW > .01) {
          vec2 wq = q + (vec2(vn(q * .23), vn(q * .23 + 7.3)) - .5) * 3.;   // wavy swath borders
          vec2 cell = floor(wq / 2.6); float ang = vn(q * .045) * 4.7 + (h21(cell) - .5) * .9; // a main direction, each swath a little off it
          rkDir = vec2(cos(ang), sin(ang)); rkPh = dot(q - cell * 2.6, rkDir) * 30.;
          rkF = (1. - smoothstep(.5, 1.6, fwidth(rkPh))) * smoothstep(.25, .9, sdS);
          sandC *= 1. + .085 * sin(rkPh) * rkF;
          sandC *= mix(.66, 1., smoothstep(0., 1.4, sdS));             // shadowed face under the lip
          sandC = mix(sandC, uSandCol * vec3(.62, .55, .45), exp(-sdS * sdS / .02) * .5 * (1. - smoothstep(.3, 1., awS))); // cut edge
        }
        diffuseColor.rgb = mix(diffuseColor.rgb, sandC, sandW);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.93,.95,1.), uSnow*.85);`,
            )
            .replace(
              "#include <normal_fragment_maps>",
              `
        vec3 mapN = texture2D( normalMap, vWp.xz*.32 ).xyz * 2.0 - 1.0; vec3 mapS = texture2D( tSandN, vWp.xz*.45 ).xyz * 2.0 - 1.0;
        mapS.xy += vec2(rkDir.x, -rkDir.y) * cos(rkPh) * .55 * rkF;   // rake grooves catch the light
        mapN = mix(mapN, mapS, sandW);
        mapN.xy *= normalScale * (.3 + .7*(1.-smoothstep(10.,120.,distance(vWp,cameraPosition))));
        vec3 wn = normalize(vec3(mapN.x, 1., -mapN.y));
        normal = normalize((viewMatrix*vec4(wn,0.)).xyz);`,
            )
            .replace(
              "#include <roughnessmap_fragment>",
              `#include <roughnessmap_fragment>
 roughnessFactor = mix(roughnessFactor, .72, uWet);`,
            )));
    }),
    s
  );
}
function Iv(i, e, t) {
  let n = Math.ceil(e.x1 - e.x0),
    s = Math.ceil(e.y1 - e.y0),
    r = n * s,
    o = new Float32Array(r),
    a = new Float32Array(r),
    l = new Float32Array(r),
    c = new Float32Array(r),
    fwy = new Float32Array(r);
  for (let Z = 0; Z < s; Z++)
    for (let Y = 0; Y < n; Y++) {
      let R = t(i, e.x0 + Y + 0.5, e.y0 + Z + 0.5),
        X = Z * n + Y;
      fwy[X] = R === "fairway" ? 1 : 0;
      ((o[X] = R === "sand" ? 1 : 0),
        (a[X] = R === "fairway" || R === "tee" || R === "fringe" || R === "green" ? 1 : 0),
        (l[X] = R === "green" ? 1 : 0),
        (c[X] = R === "water" ? 1 : 0));
    }
  let u = (Z, Y) => {
      let R = new Float32Array(r),
        X = new Float32Array(r),
        I = 2 * Y + 1;
      for (let T = 0; T < s; T++) {
        let N = T * n,
          F = 0;
        for (let O = -Y; O <= Y; O++) F += Z[N + Math.min(n - 1, Math.max(0, O))];
        for (let O = 0; O < n; O++) ((X[N + O] = F / I), (F += Z[N + Math.min(n - 1, O + Y + 1)] - Z[N + Math.max(0, O - Y)]));
      }
      for (let T = 0; T < n; T++) {
        let N = 0;
        for (let F = -Y; F <= Y; F++) N += X[Math.min(s - 1, Math.max(0, F)) * n + T];
        for (let F = 0; F < s; F++) ((R[F * n + T] = N / I), (N += X[Math.min(s - 1, F + Y + 1) * n + T] - X[Math.max(0, F - Y) * n + T]));
      }
      return R;
    },
    p = u(o, 1),
    h = u(o, 2),
    f = u(l, 3),
    z = u(a, 7),
    y = u(c, 6),
    m = u(c, 2),
    d = vn(Math.round(i.len) * 7),
    x = [d() * 100, d() * 100],
    j = (Z, Y) =>
      Math.sin(Z * 0.061 + x[0]) * Math.cos(Y * 0.053 + x[1]) * 0.5 +
      Math.sin(Z * 0.143 + Y * 0.121 + x[1]) * 0.3 +
      Math.sin(Z * 0.31 - Y * 0.27) * 0.12,
    v = new Uint8Array(r * 4),
    b = new Float32Array(r);
  for (let Z = 0; Z < s; Z++)
    for (let Y = 0; Y < n; Y++) {
      let R = Z * n + Y,
        X = Math.min(Y, Z, n - 1 - Y, s - 1 - Z),
        I = Math.min(1, X / 18),
        T = (1 - Math.min(1, z[R] * 1.6)) * (1 - Math.min(1, y[R] * 2)) * I,
        N = -0.42 * Math.min(1, h[R] * 1.25) + 0.07 * f[R] + j(e.x0 + Y, e.y0 + Z) * 0.55 * T;
      ((N += 0.12 * Math.max(0, h[R] - p[R]) * (1 - o[R])),
        (N -= 0.55 * sn((m[R] - 0.45) / 0.5, 0, 1)),
        i.heightAt && (N = i.heightAt(e.x0 + Y + 0.5, e.y0 + Z + 0.5)),
        (b[R] = N),
        (v[R * 4] = Math.min(255, p[R] * 255)),
        (v[R * 4 + 1] = Math.min(255, k(a, R) * 255)),
        (v[R * 4 + 2] = Math.min(255, l[R] * 255)),
        (v[R * 4 + 3] = Math.max(0, Math.min(255, ((N + 2) / 4) * 255))));
    }
  function k(Z, Y) {
    return Z[Y];
  }
  let g = new an(v, n, s, un);
  ((g.magFilter = rt), (g.minFilter = rt), (g.needsUpdate = !0));
  let q = (Z, Y) => {
    let R = sn(Z - e.x0 - 0.5, 0, n - 1.001),
      X = sn(Y - e.y0 - 0.5, 0, s - 1.001),
      I = R | 0,
      T = X | 0,
      N = R - I,
      F = X - T,
      O = (ee, Q) => (v[(Q * n + ee) * 4 + 3] / 255) * 4 - 2;
    return O(I, T) * (1 - N) * (1 - F) + O(I + 1, T) * N * (1 - F) + O(I, T + 1) * (1 - N) * F + O(I + 1, T + 1) * N * F;
  };
  let edge = null;
  try { edge = buildEdges({ n, s, short: a, green: l, fair: fwy, sand: o }, e.x0, e.y0, (x, y) => t(i, x, y), t.sd ? (x, y, o) => t.sd(i, x, y, o) : null); } catch (err) { edge = null; }
  return {
    mask: g,
    edge,
    rect: new tt(e.x0, e.y0, n, s),
    heightAt: (Z, Y) => (Z < e.x0 || Z > e.x0 + n || Y < e.y0 || Y > e.y0 + s ? 0 : q(Z, Y)),
  };
}
function Nv(i, e, t) {
  let n = e.tex,
    s = 3,
    r = n.w / s,
    o = n.h / s,
    a = n.x0,
    l = n.y1,
    c = l - o,
    u = a + r,
    p = new xs(n.c);
  ((p.colorSpace = zt), (p.anisotropy = xt.capabilities.getMaxAnisotropy()), (p.generateMipmaps = !0), (p.minFilter = en));
  let h = lt(t.rough),
    f = Iv(e, { x0: a, x1: u, y0: c, y1: l }, Re.terrainFor);
  ((f.sandCol = lt(t.sand[1]).lerp(lt(t.sand[0]), 0.35)), (Re.heightAt = e.heightAt || f.heightAt));
  let z = Wv(p, h, f),
    y = new Dn(r, o, Math.ceil(r / 1.2), Math.ceil(o / 1.2));
  y.rotateX(-Math.PI / 2);
  { // shape the ground from the shared height map (game coords: x = cx + px, y = cy - pz)
    const cx = (a + u) / 2, cy = (c + l) / 2, P = y.attributes.position;
    for (let k = 0; k < P.count; k++) P.setY(k, Re.heightAt(cx + P.getX(k), cy - P.getZ(k)));
    P.needsUpdate = !0; y.computeVertexNormals();
  }
  let m = new Pe(y, z);
  (m.position.copy(nn((a + u) / 2, (c + l) / 2, 0)), (m.receiveShadow = !0), (m.userData.disp = [z, p, f.mask, f.edge].filter(Boolean)), i.add(m));
  let d = (c + l) / 2;
  if (e.sea) {
    let x = new Pe(new Dn(2e4, 24e3), Zp(t, !0));
    ((x.userData.disp = [x.material]),
      (x.rotation.x = -Math.PI / 2),
      x.position.copy(nn(e.sea.x + e.sea.side * 1e4, d, 0.03)),
      (x.frustumCulled = !1),
      i.add(x));
  }
  if (e.water.length) { // ponds follow the real shoreline and know their depth (see water.js)
    jc || (jc = Xp());
    let x = buildWater({ hole: e, theme: t, heightAt: Re.heightAt, toWorld: nn, colorOf: lt, normalMap: jc, patchFog: Js });
    x && i.add(x);
  }
  return { x0: a, x1: u, y0: c, y1: l };
}
var jc = null;
function Zp(i, e) {
  jc || (jc = Xp());
  let t = new Ui({
    color: lt(e ? i.seaC[0] : i.water[2]).multiplyScalar(0.55),
    roughness: 0.06,
    metalness: 0,
    normalMap: jc,
    normalScale: new Ye(0.25, 0.25),
    envMapIntensity: 1.1,
    ior: 1.33,
    specularIntensity: 1,
  });
  return (
    (t.onBeforeCompile = (n) => {
      (Js(n),
        (n.vertexShader =
          `varying vec3 vWp;
` +
          n.vertexShader.replace(
            "#include <worldpos_vertex>",
            `#include <worldpos_vertex>
 vWp = (modelMatrix*vec4(transformed,1.)).xyz;`,
          )),
        (n.fragmentShader =
          `varying vec3 vWp; uniform float uTime;
` +
          n.fragmentShader.replace(
            "#include <normal_fragment_maps>",
            `
      vec2 q = vWp.xz; vec3 n1 = texture2D(normalMap, q*.06 + vec2(uTime*.012, uTime*.008)).xyz*2.-1.; vec3 n2 = texture2D(normalMap, q*.15 - vec2(uTime*.02, -uTime*.013)).xyz*2.-1.;
      vec2 nn = (n1.xy + n2.xy) * normalScale; vec3 wn = normalize(vec3(nn.x, 1., -nn.y)); normal = normalize((viewMatrix*vec4(wn,0.)).xyz);`,
          )));
    }),
    t
  );
}
// near-field grass (see grass.js). i = hole, e/t = focus point in yards, n = terrainFor, s = theme
function Fv(i, e, t, n, s) {
  Qr = null;
  Os = buildGrass({ scene: ot, hole: i, fx: e, fy: t, terrainFor: n, theme: s, level: Ar(), mobile: Re.mobile, mul: Re.opt.grass, toWorld: nn, heightAt: Re.heightAt, colorOf: lt, patchFog: Js }) || { x: e, y: t };
}
var Ev = ["#e8443a", "#2f6fd8", "#f4c430", "#ffffff", "#3aa660", "#ff8a3d", "#8a5ad8", "#1a2a44", "#f06aa8", "#30c0c8"];
function Ov(i, e) {
  if (!e.decor) return;
  let t = [],
    n = (s) => {
      let r = 1e9,
        o = 0,
        a = 0;
      for (let l of e.path) {
        let c = (l[0] - s.x) ** 2 + (l[1] - s.y) ** 2;
        c < r && ((r = c), (o = l[0]), (a = l[1]));
      }
      return Math.atan2(o - s.x, a - s.y);
    };
  for (let s of e.decor) {
    let r = n(s),
      o = new Ct();
    (o.position.copy(nn(s.x, s.y, Re.heightAt(s.x, s.y))), (o.rotation.y = -r + Math.PI), i.add(o));
    let a = (l, c, u, p, h = 0, f = 0, z = 0) => {
      let y = new Pe(new Wn(l, c, u), new ft({ color: lt(p), roughness: 0.8 }));
      return (y.position.set(h, f + c / 2, z), (y.castShadow = y.receiveShadow = !0), o.add(y), y);
    };
    if (s.k === "stand") {
      for (let l = 0; l < 5; l++) {
        a(s.w, 0.6, 1.4, "#7c8490", 0, l * 0.6, -l * 1.2);
        for (let c = 0; c < Math.round(s.w / 0.7); c++)
          t.push({ g: o, x: -s.w / 2 + 0.35 + c * 0.7, y: l * 0.6 + 0.6, z: -l * 1.2, s: 0.85 });
      }
      a(s.w + 0.4, 0.15, 6.5, "#eef1f4", 0, 4.2, -2.4);
    } else if (s.k === "crowd") {
      let l = Math.max(3, Math.round(s.w / 0.75));
      for (let c = 0; c < 2; c++)
        for (let u = 0; u < l; u++) t.push({ g: o, x: -s.w / 2 + (u + 0.5 + c * 0.5) * (s.w / l), y: 0, z: -c * 0.8, s: 1 });
    } else if (s.k === "tent") {
      a(s.w, s.h * 0.55, s.w * 0.7, "#f6f6f2");
      let l = new Pe(new ys(s.w * 0.62, s.h * 0.45, 4), new ft({ color: 16185074, roughness: 0.7 }));
      ((l.rotation.y = Math.PI / 4),
        (l.scale.z = 0.7),
        (l.position.y = s.h * 0.55 + s.h * 0.225),
        (l.castShadow = !0),
        o.add(l),
        a(s.w + 0.02, s.h * 0.08, s.w * 0.7 + 0.02, "#2f6fd8", 0, s.h * 0.45));
    } else if (s.k === "club") {
      a(s.w, s.h * 0.7, s.w * 0.5, "#f4f1e8");
      let l = new Pe(new ys(s.w * 0.75, s.h * 0.35, 4), new ft({ color: 4024906, roughness: 0.7 }));
      ((l.rotation.y = Math.PI / 4), l.scale.set(1, 1, 0.55), (l.position.y = s.h * 0.7 + s.h * 0.17), (l.castShadow = !0), o.add(l));
      for (let c = 0; c < 6; c++) a(s.w * 0.08, s.h * 0.25, 0.1, "#7ab0d0", -s.w * 0.4 + c * s.w * 0.16, s.h * 0.3, s.w * 0.25 + 0.06);
    } else if (s.k === "azalea") {
      let l = [
          ["#e8478f", "#ff9ec8"],
          ["#f4f4f4", "#ffffff"],
          ["#d63a6a", "#ff7aa8"],
        ][s.v % 3],
        c = new Pe(new Bn(1, 14, 10), new ft({ color: 0x1c3a1a, roughness: 1 }));
      (c.scale.set(s.w / 2.4, s.h * 0.44, s.w / 2.4), (c.position.y = s.h * 0.38), (c.castShadow = !0), o.add(c));
      // clumps of leaves, then blossom scattered over them, so the outline is broken up like a real shrub
      const p = vn((s.x | 0) + 11), h = new Le(), qq = new Be(), sv = new V(), pv = new V(), ax = new V();
      const put = (mesh, k, lift, lo, hi, col) => {
        const z = p() * 1.7 - 0.7, y = p() * 6.283, m = Math.sqrt(Math.max(0, 1 - z * z)), e = lift * (0.93 + p() * 0.14), sc = lo + p() * (hi - lo);
        pv.set((Math.cos(y) * m * s.w * e) / 2, s.h * 0.38 + z * s.h * 0.55 * e, (Math.sin(y) * m * s.w * e) / 2);
        qq.setFromAxisAngle(ax.set(p() - 0.5, p() - 0.5, p() - 0.5).normalize(), p() * 6.28);
        h.compose(pv, qq, sv.set(sc, sc * 0.75, sc)); mesh.setMatrixAt(k, h); mesh.setColorAt(k, col);
      };
      const low = Ar() >= 2, nl2 = low ? 90 : 230, nf = low ? 130 : 360;
      const lv = new ln(new cr(1, 0), new ft({ roughness: 0.95, flatShading: !0 }), nl2);
      for (let k = 0; k < nl2; k++) put(lv, k, 0.96, 0.2, 0.42, new xe(0x3c6a2c).multiplyScalar(0.7 + p() * 0.7));
      lv.castShadow = lv.receiveShadow = !0; o.add(lv);
      const u = new ln(new cr(1, 0), new ft({ roughness: 0.75 }), nf);
      for (let k = 0; k < nf; k++) put(u, k, 1.09, 0.07, 0.15, lt(l[p() < 0.6 ? 0 : 1]).multiplyScalar(0.85 + p() * 0.3));
      o.add(u);
    }
  }
  if (t.length) {
    // spectators: legs, shirt with arms, head with hands, and a hat on some, about 5'9" tall (units are yards)
    const cap = (r, h, x, y, z, rz = 0, rx = 0) => { const g = new zi(r, h, 3, 8); g.rotateZ(rz); g.rotateX(rx); g.translate(x, y, z); return g; };
    const ball = (r, x, y, z, sy = 1) => { const g = new Bn(r, 10, 8); g.scale(1, sy, 1); g.translate(x, y, z); return g; };
    const tors = cap(0.17, 0.42, 0, 1.24, 0); tors.scale(1.18, 1, 0.78);
    const brim = new jn(0.2, 0.21, 0.025, 12); brim.translate(0, 1.88, 0.03);
    const crown = ball(0.135, 0, 1.88, 0, 0.75);
    const parts = {
      legs: Mv([cap(0.085, 0.68, -0.1, 0.45, 0), cap(0.085, 0.68, 0.1, 0.45, 0), cap(0.07, 0.12, -0.1, 0.05, 0.07, 0, Math.PI / 2), cap(0.07, 0.12, 0.1, 0.05, 0.07, 0, Math.PI / 2)]),
      top: Mv([tors, cap(0.06, 0.42, -0.27, 1.22, 0.02, -0.16), cap(0.06, 0.42, 0.27, 1.22, 0.02, 0.16)]),
      skin: Mv([ball(0.125, 0, 1.8, 0, 1.2), cap(0.055, 0.08, 0, 1.62, 0), ball(0.06, -0.32, 0.95, 0.04), ball(0.06, 0.32, 0.95, 0.04)]),
      hat: Mv([brim, crown]),
    };
    const PANTS = ["#2b3040", "#8a7a5e", "#4a4f58", "#d8d2c2", "#3a4a66", "#1d1f24"], HATS = ["#f2efe6", "#1d2b44", "#ffffff", "#b33a34", "#2f5f3e", "#c9b88c"], HAIR = ["#2a2018", "#5a3c24", "#a5824c", "#15100c", "#8b8680"];
    const SK = ["#f1c7a5", "#d9a37f", "#a8754f", "#7a4f32", "#e8b48a", "#5a3a26"];
    const im = {}, m4 = new Le(), w4 = new Le(), u = vn(4), pick = (l) => lt(l[(u() * l.length) | 0]);
    for (const k in parts) { im[k] = new ln(parts[k], new ft({ roughness: 0.9 }), t.length); im[k].castShadow = !0; im[k].receiveShadow = !0; i.add(im[k]); }
    t.forEach((p, h) => {
      p.g.updateMatrixWorld(!0);
      const loose = p.y === 0, j = loose ? 0.16 : 0.03, sc = p.s * (0.92 + u() * 0.14);
      m4.makeRotationY((u() - 0.5) * (loose ? 1.1 : 0.4)).scale(new V(sc * (0.94 + u() * 0.16), sc, sc)).setPosition(p.x + (u() - 0.5) * j, p.y, p.z + (u() - 0.5) * j * 3);
      w4.multiplyMatrices(p.g.matrixWorld, m4);
      if (loose) w4.elements[13] = Re.heightAt(w4.elements[12], -w4.elements[14]); // stand on the slope, not at the group's height
      for (const k in im) im[k].setMatrixAt(h, w4);
      im.legs.setColorAt(h, pick(PANTS)); im.top.setColorAt(h, pick(Ev).lerp(new xe(0.5, 0.5, 0.5), 0.22)); im.skin.setColorAt(h, pick(SK)); im.hat.setColorAt(h, u() < 0.55 ? pick(HATS) : pick(HAIR));
    });
  }
}
function Pv(i) {
  let e = new Ui({ color: 2056144, roughness: 0.25, clearcoat: 0.8 });
  for (let t of [-1, 1]) {
    let n = new Pe(new Bn(0.07, 16, 12), e);
    (n.position.copy(nn(t * 3.2, 2, 0.06)), (n.scale.y = 0.85), (n.castShadow = !0), i.add(n));
  }
}
function Gv(i, e) {
  let t = i.tm,
    n = i.wx;
  Re.hdr = pv[t.id] || null;
  let s = (Re.lookToken = (Re.lookToken || 0) + 1),
    r = t.sunEl,
    o = -Math.PI / 2,
    a = new V(Math.sin(o) * Math.cos(r), Math.sin(r), -Math.cos(o) * Math.cos(r)).normalize(),
    l = ii.material.uniforms;
  ((l.turbidity.value = 2.5 + i.cover * 10),
    (l.rayleigh.value = t.glow ? 2.6 : 1.4 + i.cover * 0.6),
    (l.mieCoefficient.value = 0.004 + i.cover * 0.01),
    (l.mieDirectionalG.value = 0.82),
    l.sunPosition.value.copy(a),
    (Rn.material.uniforms.uCover.value = sn(i.cover * 0.9 + 0.12, 0, 1)),
    Rn.material.uniforms.uSunDir.value.copy(a));
  let c = Ba(t.sunCol || [255, 248, 225]);
  (Rn.material.uniforms.uLit.value
    .copy(c)
    .lerp(new xe(0.8, 0.82, 0.86), i.cover * 0.6)
    .multiplyScalar(1 - i.dark * 0.6),
    Rn.material.uniforms.uShade.value.setRGB(0.52, 0.56, 0.64).multiplyScalar(1 - i.dark * 0.65),
    t.night && Rn.material.uniforms.uLit.value.multiplyScalar(0.5),
    gt.color.copy(c),
    (gt.intensity = Math.max(0, (r > -0.02 ? 3.2 : 0.2) * i.sunVis * (t.glow ? 0.75 : 1))),
    (gt.userData.dir = new V(a.x, Math.max(a.y, 0.2), a.z).normalize()),
    (Ns.intensity = 0.15 + i.cover * 0.5 + (t.glow ? 0.45 : 0) + (t.night ? 0.2 : 0)),
    Ns.color.copy(Ba(i.sky[1])),
    Ns.groundColor.copy(lt(e.rough)).multiplyScalar(0.6),
    (xt.toneMappingExposure = (0.42 - i.dark * 0.14) * (t.night ? 0.55 : 1) * (t.glow ? 1.05 : 1)));
  {
    let h = {
        turbidity: l.turbidity.value,
        rayleigh: l.rayleigh.value,
        mieCoefficient: l.mieCoefficient.value,
        mieDirectionalG: l.mieDirectionalG.value,
      },
      f = Math.atan2(a.z, a.x),
      z = (x) => mv(new V(Math.cos(x), 0.03, Math.sin(x)).normalize(), a, h),
      y = new xe(0, 0, 0);
    for (let x of [0.5, 0.75, 1, 1.25, 1.5]) y.add(z(f + Math.PI * x).multiplyScalar(0.2));
    let m = z(f),
      d = (x) => {
        let j = x.r * 0.3 + x.g * 0.55 + x.b * 0.15;
        return new xe(j, j, j * 1.03);
      };
    (y.lerp(d(y), i.cover * 0.55).lerp(Ba(i.haze).multiplyScalar(y.g / Math.max(0.01, Ba(i.haze).g)), 0.15),
      m.lerp(d(m), i.cover * 0.7),
      y.multiply(new xe(0.8, 0.86, 0.96)),
      m.multiplyScalar(0.9));
    {
      let x = Rn.material.uniforms,
        j = x.uShade.value.clone().multiplyScalar(0.55).add(x.uLit.value.clone().multiplyScalar(0.45)).multiplyScalar(1.15),
        v = sn((i.cover - 0.25) / 0.6, 0, 1),
        b = v * v * (3 - 2 * v);
      (y.lerp(j, b), m.lerp(j.clone().multiplyScalar(1.12), b), (Re.ovc = b));
    }
    {
      let x = m.r * 0.3 + m.g * 0.55 + m.b * 0.15,
        j = y.r * 0.3 + y.g * 0.55 + y.b * 0.15;
      x > j * 2.5 && m.multiplyScalar((j * 2.5) / x);
    }
    Yp(y, m, a, i);
  }
  ((Gs.uWet.value = i.wet || 0), (Gs.uSnow.value = i.wx.snow ? 0.9 : 0));
  if (Ar() >= 2) {
    // Avoid the six sky passes and HDR conversion on low-memory devices.
    if (bi) bi.dispose();
    bi = ot.environment = ot.background = null;
    Re.hdr = null;
    ii.visible = Rn.visible = true;
    Ns.intensity = (1.5 + i.cover * 0.5) * (t.night ? 0.45 : 1) * (1 - i.dark * 0.35);
    gt.intensity *= 1.25;
    xt.toneMappingExposure *= 1.5;
    return;
  }
  let u = new gs(),
    p = new Ms();
  (p.scale.setScalar(1e3), Object.assign(p.material.uniforms.sunPosition.value, a));
  for (let h of ["turbidity", "rayleigh", "mieCoefficient", "mieDirectionalG"]) p.material.uniforms[h].value = l[h].value;
  if (
    (u.add(p),
    bi && bi.dispose(),
    (bi = Yc.fromScene(u, 0, 0.1, 2e3)),
    (ot.environment = bi.texture),
    (ot.environmentIntensity = (0.3 - i.dark * 0.12) * (t.night ? 0.6 : 1) * (t.glow ? 1.6 : 1)),
    p.geometry.dispose(),
    p.material.dispose(),
    (ii.visible = !0),
    (Rn.visible = !0),
    ot.backgroundRotation.set(0, 0, 0),
    ot.environmentRotation.set(0, 0, 0),
    Re.hdr)
  ) {
    let [h, f] = Re.hdr,
      z = Oh[h],
      y = i;
    fv(h, f, (m) => {
      if (s !== Re.lookToken) return;
      let d = (z.u - 0.5) * Math.PI * 2,
        x = Math.max(z.el, h === "night" ? 0.5 : 0.26),
        j = new V(Math.cos(d) * Math.cos(x), Math.sin(x), Math.sin(d) * Math.cos(x)).normalize();
      ((ii.visible = !1),
        (Rn.visible = !1),
        (ot.background = m),
        (ot.backgroundIntensity = (h === "night" ? 1.6 : h === "day" ? 0.55 : 0.9) * (1 - y.dark * 0.5)),
        (ot.backgroundBlurriness = 0),
        bi && bi.dispose(),
        (bi = Yc.fromEquirectangular(m)),
        (ot.environment = bi.texture),
        (ot.environmentIntensity = (h === "night" ? 0.9 : h === "day" ? 0.32 : 0.6) * (1 - y.dark * 0.4)));
      {
        let v = ot.backgroundIntensity,
          b = new xe(0, 0, 0);
        for (let Z of [0.5, 0.75, 1, 1.25, 1.5]) b.add(jp(m, d + Math.PI * Z, v).multiplyScalar(0.2));
        let k = jp(m, d, v),
          g = k.r * 0.3 + k.g * 0.55 + k.b * 0.15,
          q = b.r * 0.3 + b.g * 0.55 + b.b * 0.15;
        (g > q * 3 && k.multiplyScalar((q * 3) / g),
          Yp(b, k, new V(Math.cos(d) * Math.cos(z.el), Math.sin(Math.max(0, z.el)), Math.sin(d) * Math.cos(z.el)), y, !0));
      }
      ((gt.userData.dir = j),
        (gt.intensity = (h === "night" ? 0.25 : h === "day" ? 2.4 : 1.9) * y.sunVis),
        gt.color.setRGB(...(h === "night" ? [0.6, 0.7, 1] : h === "day" ? [1, 0.86, 0.7] : [1, 0.72, 0.5])),
        (Ns.intensity = h === "night" ? 0.25 : 0.3),
        (xt.toneMappingExposure = h === "night" ? 0.55 : 0.66 * (1 - y.dark * 0.3)));
    });
  }
}
function Jv(i, e, t, n) {
  if (!Re.ok || !i || !i.tex) return;
  let s = (i.__g3 = i.__g3 || Math.random().toString(36).slice(2)),
    r = e.id + "|" + t.wx.id + "|" + t.tm.id + "|" + Ar();
  if ((r !== _p && (Gv(t, e), (_p = r)), s + r === bp)) return;
  ((bp = s + r),
    Sn &&
      (ot.remove(Sn),
      Sn.traverse((l) => {
        (l.geometry && !l.geometry.userData.keep && !Object.values(Fs).some((c) => c.trunkG === l.geometry || c.canopyG === l.geometry) && l.geometry.dispose(),
          l.userData.disp && l.userData.disp.forEach((c) => c.dispose()));
      })),
    (Sn = new Ct()),
    ot.add(Sn),
    (Re.terrainFor = n),
    (Re.heightAt = () => 0));
  let o = performance.now(),
    a = Nv(Sn, i, e);
  const vista = addVista(Sn, i, Ar());
  if (vista) vista.userData.disp = [vista.material];
  (yv(Sn, i, e, a),
    Vv(Sn, i, e),
    Uv(Sn, i, e, a),
    Ov(Sn, i),
    i.targets || Pv(Sn),
    buildProps({ group: Sn, hole: i, theme: e, level: Ar(), heightAt: Re.heightAt, toWorld: nn, terrainFor: n }),
    (Re.h = i),
    (Re.th = e),
    (Re.terrainFor = n),
    (Os = null),
    (Re.buildMs = Math.round(performance.now() - o)));
}
var Et = { ema: 16, t: 0, level: 0, cool: 0, slow: !1 };
function Qv(i) {
  Re.quality !== 0 ||
    window.__noGov ||
    ((Et.t += i),
    (Et.ema = Et.ema * 0.95 + Math.min(0.25, i) * 1e3 * 0.05),
    (Et.cool -= i),
    !(Et.t < 4 || Et.cool > 0) &&
      Et.ema > 38 &&
      Et.level < 3 &&
      (Et.level++, (Et.cool = 4), (Et.ema = 20), (Os = null), (Hr = null), Et.level === 3 && (Et.slow = !0)));
}
var Hv = () => ({ level: Et.level, slow: Et.slow, ms: Math.round(Et.ema) }),
  Ar = () => (QUALITY_LEVEL[Re.quality] !== undefined ? QUALITY_LEVEL[Re.quality] : Et.level);
function Kv(i) {
  if (!Re.ok) return;
  let { W: e, H: t, DPR: n, F: s, cy: r, V: o } = i;
  Qv(i.dt || 0.016);
  let a = Ar(),
    l = Math.min(n, a < 0 ? 2 : a >= 2 ? 0.85 : a === 1 ? 1 : Re.mobile ? 1.25 : 1.5) * Re.opt.res;
  if (xt.getPixelRatio() !== l) {
    xt.setPixelRatio(l);
    Es.setPixelRatio(l);
  }
  let c = xt.getSize(Lr);
  ((c.x !== e || c.y !== t) && (xt.setSize(e, t, !1), Es.setSize(e, t)),
    (Gs.uTime.value = i.time),
    Gs.uWind.value.set(i.wind.x, i.wind.y));
  let u = Ft.near,
    p = Ft.far;
  (Ft.projectionMatrix.makePerspective((-(e / 2) / s) * u, (e / 2 / s) * u, (r / s) * u, (-(t - r) / s) * u, u, p),
    Ft.projectionMatrixInverse.copy(Ft.projectionMatrix).invert());
  let h = Math.cos(o.pitch),
    f = nn(Math.sin(o.yaw) * h, Math.cos(o.yaw) * h, -Math.sin(o.pitch));
  (Ft.position.copy(nn(o.x, o.y, o.z)), Ft.up.set(0, 1, 0), Ft.lookAt(Lr.copy(Ft.position).add(f)));
  let z = nn(i.focus.x, i.focus.y, 0),
    y = gt.userData.dir || new V(0, 1, 0),
    m = a < 0 ? 4096 : Re.mobile || a >= 1 ? 1024 : 2048;
  gt.shadow.mapSize.x !== m && (gt.shadow.mapSize.set(m, m), gt.shadow.map && (gt.shadow.map.dispose(), (gt.shadow.map = null)));
  let d = 140 / m;
  ((z.x = Math.round(z.x / d) * d),
    (z.z = Math.round(z.z / d) * d),
    gt.target.position.copy(z),
    gt.position.copy(z).addScaledVector(y, 400),
    (gt.castShadow = y.y > 0.02 && a < 2));
  let x = i.ball;
  (Kr.position.copy(nn(x.x, x.y, x.z + 0.05 + Re.heightAt(x.x, x.y))),
    (Kr.visible = !i.hideBall),
    i.pin
      ? ((ni.visible = !0),
        ni.position.copy(nn(i.pin.x, i.pin.y, Re.heightAt(i.pin.x, i.pin.y))),
        (tl.rotation.y = Math.atan2(i.wind.y, i.wind.x)))
      : (ni.visible = !1),
    Ip(o.x + Math.sin(o.yaw) * 60, o.y + Math.cos(o.yaw) * 60),
    Re.h && (!Os || Math.hypot(Os.x - i.focus.x, Os.y - i.focus.y) > 18) && Fv(Re.h, i.focus.x, i.focus.y, Re.terrainFor, Re.th),
    golferFrame(ot, i.golfer, i.dt || 0.016, Re.heightAt, nn),
    Rn.position.copy(Ft.position),
    ii.position.copy(Ft.position),
    Ps.position.set(Ft.position.x, Ft.position.y - 1500, Ft.position.z),
    applyLevel(a, Ft, gt),
    usePost(a) ? Es.render() : xt.render(ot, Ft));
}
function Lv() {
  return xt
    ? {
        buildMs: Re.buildMs,
        treeTris: Object.values(Fs).map((i) => i.tris | 0),
        calls: xt.info.render.calls,
        tris: xt.info.render.triangles,
        geos: xt.info.memory.geometries,
        tex: xt.info.memory.textures,
      }
    : null;
}
export const G3D = {
  tier: () => (Re.tier ? { ...Re.tier, active: LEVEL_NAME[Ar()] } : null),
  grass: grassInfo,
  // player options: grass density multiplier (0 = off) and render resolution scale
  setOptions: (o) => { const g = o.grass != null ? o.grass : Re.opt.grass, r = o.res != null ? o.res : Re.opt.res; if (g !== Re.opt.grass) Os = null; Re.opt = { grass: g, res: r }; },
  _golfer: golferInfo,
  frame: Kv,
  heightAt: kv,
  info: Lv,
  init: qv,
  loading: Yv,
  ok: wv,
  perf: Hv,
  setHole: Jv,
  setOutfit: golferOutfit,
  setQuality: _v,
  usingHDR: bv,
  ext,
};
ext._core = () => ({ renderer: xt, scene: ot, camera: Ft, sun: gt, composer: Es, state: Re, uniforms: Gs });
