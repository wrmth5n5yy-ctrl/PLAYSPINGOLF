// The player's golfer: a rigged model built in Blender (assets-src/golfer.py -> public/assets/golfer.glb) that the game
// poses every frame with a small procedural swing solver instead of baked animation, so the swing follows the input:
// - the backswing follows the swing pad / meter as the player pulls back (a half pull is a half swing);
// - the downswing follows the flick (drag) or starts as the tap meter comes back (tap), hips first, wrists released late;
// - the follow-through comes from the shot that was hit: its length from power, its speed from tempo, the exit
//   direction from the club path, the hands rolling over (closed face) or holding off (open face), and a wobble out of
//   the finish after a poor strike;
// - feet are planted on the real terrain (sloping lies show), the club, stance width, ball position and spine tilt
//   change per club, and putts use a shoulder-rock pendulum stroke.
// The body is posed in "model space" (metres, +X towards the target, +Y up, +Z towards the ball; the golfer faces +Z):
// the torso by turn / tilt / side-bend angles, arms and legs by two-bone IK, hands by the club's frame.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const SRC = './assets/golfer.glb', YD = 1 / 0.9144, RAD = Math.PI / 180;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

// per club: length (butt to sole, m), swing-plane angle from the ground, stance half-width, ball forward of the stance
// centre, spine tilt at address, head model
const CP = {
  DR: { L: 1.15, ph: 47, w: 0.25, fwd: 0.12, tilt: 27, head: 'head_driver' },
  '3W': { L: 1.09, ph: 50, w: 0.24, fwd: 0.08, tilt: 28, head: 'head_wood' },
  '5I': { L: 0.97, ph: 56, w: 0.21, fwd: 0.04, tilt: 30, head: 'head_iron' },
  '7I': { L: 0.94, ph: 58, w: 0.2, fwd: 0.02, tilt: 31, head: 'head_iron' },
  '9I': { L: 0.915, ph: 60, w: 0.185, fwd: 0.0, tilt: 32, head: 'head_iron' },
  PW: { L: 0.905, ph: 61, w: 0.175, fwd: 0.0, tilt: 33, head: 'head_wedge' },
  SW: { L: 0.895, ph: 62, w: 0.17, fwd: 0.0, tilt: 33, head: 'head_wedge' },
  PT: { L: 0.87, ph: 72, w: 0.15, fwd: 0.04, tilt: 40, head: 'head_putter', putt: true },
};
const ORDER = ['hips', 'spine', 'chest', 'neck', 'head', 'upperarm_L', 'forearm_L', 'hand_L', 'upperarm_R', 'forearm_R', 'hand_R',
  'thigh_L', 'shin_L', 'foot_L', 'thigh_R', 'shin_R', 'foot_R'];
const PARENT = { hips: null, spine: 'hips', chest: 'spine', neck: 'chest', head: 'neck', upperarm_L: 'chest', forearm_L: 'upperarm_L', hand_L: 'forearm_L',
  upperarm_R: 'chest', forearm_R: 'upperarm_R', hand_R: 'forearm_R', thigh_L: 'hips', shin_L: 'thigh_L', foot_L: 'shin_L', thigh_R: 'hips', shin_R: 'thigh_R', foot_R: 'shin_R' };
// rest-pose grip line through each fist (see golfer.py GRIP / GDIR, converted to glTF axes) and the toe of each shoe
const GRIP_REST = { L: V(0.235, 0.835, 0.005), R: V(-0.235, 0.835, 0.005) }, GDIR = V(0, -0.866, 0.5).normalize();
const TOE_REST = { L: V(0.118, 0.012, 0.17), R: V(-0.118, 0.012, 0.17) };
const DEF = { skin: '#d6a184', polo: '#dfe5e8', polo2: '#b8c2c8', pants: '#59707e', shoes: '#e8ebee' };

let R = null, loading = false;
const st = { p: 0, uTop: 0, down: false, anim: null, lastId: null, place: null, t: 0, outfit: null, debug: null };

function load(scene) {
  loading = true;
  new GLTFLoader().load(SRC, (g) => {
    const root = new THREE.Group(); root.name = 'golfer'; root.visible = false;
    const model = g.scene; root.add(model);
    const bones = {}, mats = {}, heads = {}, meshes = [];
    model.traverse((o) => {
      if (o.isBone) bones[o.name] = o;
      if (o.isMesh) {
        o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; meshes.push(o);
        if (o.geometry) o.geometry.userData.keep = true;
        const m = o.material; if (m && m.name) (mats[m.name] = mats[m.name] || []).push(o);
      }
    });
    // clubs: pull the shaft, grip and heads out of the model into one club group (local -Y = down the shaft)
    const club = new THREE.Group(); club.name = 'club';
    const take = (n) => { const o = model.getObjectByName(n); if (!o) return null; o.parent.remove(o); o.position.set(0, 0, 0); o.quaternion.identity(); o.scale.set(1, 1, 1); club.add(o); return o; };
    const shaft = take('club_shaft'), grip = take('club_grip');
    for (const n of ['head_driver', 'head_wood', 'head_iron', 'head_wedge', 'head_putter']) { heads[n] = take(n); if (heads[n]) heads[n].visible = false; }
    root.add(club);
    root.updateMatrixWorld(true);
    // rest pose in model space
    const rest = {}, inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
    for (const n of ORDER) {
      const b = bones[n]; if (!b) { console.warn('golfer: missing bone', n); R = null; loading = false; return; }
      const m = new THREE.Matrix4().multiplyMatrices(inv, b.matrixWorld), p = V(), q = new THREE.Quaternion(), s = V(); m.decompose(p, q, s);
      rest[n] = { p, q, lp: b.position.clone(), lq: b.quaternion.clone() };
    }
    const rig = bones.hips.parent, rm = new THREE.Matrix4().multiplyMatrices(inv, rig.matrixWorld), rigP = V(), rigQ = new THREE.Quaternion(); rm.decompose(rigP, rigQ, V());
    const len = (a, b) => rest[a].p.distanceTo(rest[b].p);
    R = { root, model, bones, rest, rigP, rigQ, mats, heads, shaft, grip, club, meshes,
      arm: { l1: len('upperarm_L', 'forearm_L'), l2: len('forearm_L', 'hand_L') }, leg: { l1: len('thigh_L', 'shin_L'), l2: len('shin_L', 'foot_L') },
      Q: {}, P: {}, cache: {} };
    for (const s of ['L', 'R']) {
      const u = V().subVectors(rest['forearm_' + s].p, rest['upperarm_' + s].p), f = V().subVectors(rest['hand_' + s].p, rest['forearm_' + s].p);
      rest['upperarm_' + s].axis = V().crossVectors(u, f).normalize(); rest['forearm_' + s].axis = rest['upperarm_' + s].axis;
      const t = V().subVectors(rest['shin_' + s].p, rest['thigh_' + s].p), sh = V().subVectors(rest['foot_' + s].p, rest['shin_' + s].p);
      rest['thigh_' + s].axis = V().crossVectors(t, sh).normalize(); rest['shin_' + s].axis = rest['thigh_' + s].axis;
    }
    scene.add(root); loading = false;
    applyOutfit(st.outfit || {});
  }, undefined, () => { loading = false; R = { failed: true }; });
}

// ---------------- small math helpers ----------------
const _m1 = new THREE.Matrix4(), _m2 = new THREE.Matrix4();
// rotation taking the orthonormal frame built from (a0, b0) to the one built from (a1, b1)
function frameQ(a0, b0, a1, b1, out = new THREE.Quaternion()) {
  const x0 = a0.clone().normalize(), y0 = b0.clone().addScaledVector(x0, -b0.dot(x0)).normalize(), z0 = V().crossVectors(x0, y0);
  const x1 = a1.clone().normalize(), y1 = b1.clone().addScaledVector(x1, -b1.dot(x1)).normalize(), z1 = V().crossVectors(x1, y1);
  _m1.makeBasis(x0, y0, z0); _m2.makeBasis(x1, y1, z1); _m2.multiply(_m1.transpose());
  return out.setFromRotationMatrix(_m2);
}
const qAxis = (x, y, z, a) => new THREE.Quaternion().setFromAxisAngle(V(x, y, z), a);
// world-space body rotation: turn about the body's own vertical, then side bend, then forward tilt
const bodyQ = (tilt, side, turn) => qAxis(1, 0, 0, tilt).multiply(qAxis(0, 0, 1, side)).multiply(qAxis(0, 1, 0, turn));
// two-bone IK: root A, target T, lengths, pole direction -> joint position (target clamped into reach)
function ik2(A, T, l1, l2, pole) {
  const d = V().subVectors(T, A), dist = clamp(d.length(), Math.abs(l1 - l2) + 1e-3, (l1 + l2) * 0.9985); d.normalize();
  const ca = clamp((l1 * l1 + dist * dist - l2 * l2) / (2 * l1 * dist), -1, 1), sa = Math.sqrt(1 - ca * ca);
  const pn = pole.clone().addScaledVector(d, -pole.dot(d)); if (pn.lengthSq() < 1e-8) pn.set(0, -1, 0).addScaledVector(d, -d.y); pn.normalize();
  return { J: A.clone().addScaledVector(d, l1 * ca).addScaledVector(pn, l1 * sa), T: A.clone().addScaledVector(d, dist) };
}

// set a bone to (rotation delta applied to its rest orientation), in model space; optional model-space position
function setBone(n, dq, pos) {
  const r = R.rest[n], par = PARENT[n], pq = par ? R.Q[par] : R.rigQ, pp = par ? R.P[par] : R.rigP;
  R.Q[n] = dq.clone().multiply(r.q);
  R.P[n] = pos ? pos.clone() : r.lp.clone().applyQuaternion(pq).add(pp);
  const ip = pq.clone().invert(), b = R.bones[n];
  b.quaternion.copy(ip).multiply(R.Q[n]);
  if (pos) b.position.copy(pos).sub(pp).applyQuaternion(ip);
  else b.position.copy(r.lp);
}
function limb(a, b, A, T, pole) {
  const ra = R.rest[a], rb = R.rest[b], L = a.startsWith('up') ? R.arm : R.leg;
  const { J, T: T2 } = ik2(A, T, L.l1, L.l2, pole);
  const du = V().subVectors(J, A), df = V().subVectors(T2, J), ax = V().crossVectors(du, df);
  const ru = V().subVectors(rb.p, ra.p), rc = R.rest[a.startsWith('up') ? 'hand_' + a.slice(-1) : 'foot_' + a.slice(-1)].p, rf = V().subVectors(rc, rb.p);
  setBone(a, frameQ(ru, ra.axis, du, ax), A);
  setBone(b, frameQ(rf, rb.axis, df, ax));
}

// ---------------- the swing as pose parameters ----------------
// phase: { kind: 'back' | 'down' | 'thru', u (backswing amount 0..1), w (downswing: 1 at the top, 0 at impact), q (follow-through 0..1) }
function params(c, ph, sw) {
  const T0 = c.tilt, putt = !!c.putt;
  const P = { hx: 0, hy: -0.045, hz: -0.055, turnH: 0, turnS: 0, tilt: T0, side: putt ? 3 : 7, a: 0, b: 0, k: 1, roll: 0, look: 0, heel: 0, trailYaw: 8, leadYaw: putt ? 6 : 18, kneeT: 0, pathYaw: 0 };
  if (putt) {
    const back = (u) => ({ a: 0.42 * u, turnS: -5 * u });
    if (ph.kind === 'back') Object.assign(P, back(ph.u));
    else if (ph.kind === 'down') Object.assign(P, back(ph.u * ph.w));
    else { P.a = -0.5 * ph.q; P.turnS = 6 * ph.q; P.look = 0; }
    P.side += P.turnS * 0.25;
    return P;
  }
  const back = (u) => ({ turnS: -88 * u, turnH: -40 * u, hx: -0.025 * u, side: 7 + 3 * u, a: 1.92 * u, b: 1.45 * ss(0.12, 0.75, u), roll: 1.25 * ss(0, 0.5, u) });
  const S = ph.kind === 'thru' ? sw.size : Math.min(1, (ph.uTop || ph.u || 0) * 1.4);
  const imp = { turnH: 32 * S, turnS: 14 * S, hx: 0.06 * S, side: 7 + 4 * S, a: 0, b: 0, roll: 0 };
  if (ph.kind === 'back') Object.assign(P, back(ph.u));
  else if (ph.kind === 'down') {
    const top = back(ph.uTop), w = ph.w;
    P.turnH = lerp(imp.turnH, top.turnH, ss(0.45, 1, w)); P.turnS = lerp(imp.turnS, top.turnS, ss(0.08, 1, w));
    P.hx = lerp(imp.hx, top.hx, ss(0.5, 1, w)); P.side = lerp(imp.side, top.side, w);
    P.a = top.a * w; P.b = top.b * ss(0, 0.6, w); P.roll = top.roll * ss(0, 0.6, w);
  } else {
    const q = ph.q, F = sw.size;
    P.a = -2.55 * q; P.b = -1.25 * ss(0.12, 0.6, q); P.k = 1 - 0.25 * ss(0.4, 1, q);
    // face: a closed face rolls the hands over sooner, an open one holds off
    P.roll = -1.35 * ss(0, 0.5, q) * clamp(1 - sw.face * 0.06, 0.55, 1.45);
    P.turnH = lerp(imp.turnH, 85 * F + imp.turnH * (1 - F), ss(0, 0.75, q)); P.turnS = lerp(imp.turnS, 110 * F + imp.turnS * (1 - F), ss(0, 0.85, q));
    P.tilt = T0 - (T0 - 6) * ss(0.15, 1, q) * F; P.side = lerp(imp.side, -4, ss(0.2, 1, q) * F);
    P.hx = lerp(imp.hx, 0.1, ss(0, 0.8, q)); P.hy = -0.045 + 0.03 * ss(0.3, 1, q) * F; P.hz = lerp(-0.055, -0.02, ss(0.2, 1, q) * F);
    P.look = ss(0.12, 0.55, q); P.heel = 65 * ss(0.05, 0.55, q) * F; P.trailYaw = 8 + 50 * ss(0.1, 0.7, q) * F; P.kneeT = ss(0.1, 0.6, q) * F;
    // path: in-to-out swings exit to the right of the target, out-to-in swings pull across to the left (exaggerated so it reads)
    P.pathYaw = -clamp(sw.path, -10, 10) * 3 * RAD * ss(0, 0.35, q);
    // a poor strike wobbles out of the finish
    if (sw.wob) { P.hx += sw.wob * 0.05; P.side += sw.wob * 6; P.turnS += sw.wob * 8; }
  }
  return P;
}

// ---------------- solve one pose ----------------
// P: pose parameters, c: club, place: { yL, yR } foot heights, D: hand correction (model space), wD: its weight
function solve(P, c, ground, D, wD) {
  const out = {};
  // feet first (so the hips can sit between them on a slope)
  const w = c.w, fx = 0, yL = ground.yL, yR = ground.yR;
  // torso
  const tilt = P.tilt * RAD, side = P.side * RAD;
  const hipsPos = R.rest.hips.p.clone().add(V(P.hx, P.hy + (yL + yR) / 2, P.hz));
  setBone('hips', bodyQ(tilt * 0.45, side * 0.3, P.turnH * RAD), hipsPos);
  setBone('spine', bodyQ(tilt * 0.85, side * 0.6, lerp(P.turnH, P.turnS, 0.45) * RAD));
  setBone('chest', bodyQ(tilt, side, P.turnS * RAD));
  setBone('neck', bodyQ(tilt * 0.55, side * 0.5, P.turnS * 0.5 * RAD));
  // swing plane: arms in a steeper plane than the club; the follow-through can be turned by the path
  const phc = c.ph * RAD, pha = Math.min(84, c.ph + (c.putt ? 4 : 20)) * RAD, py = qAxis(0, 1, 0, P.pathYaw);
  const dC = V(0, -Math.sin(phc), Math.cos(phc)).applyQuaternion(py), dA = V(0, -Math.sin(pha), Math.cos(pha)).applyQuaternion(py), u1 = V(-1, 0, 0).applyQuaternion(py);
  const sh = (n) => R.rest[n].lp.clone().applyQuaternion(R.Q.chest).add(R.P.chest), SL = sh('upperarm_L'), SR = sh('upperarm_R'), C = V().addVectors(SL, SR).multiplyScalar(0.5);
  const reach = R.arm.l1 + R.arm.l2 + GRIP_REST.L.distanceTo(R.rest.hand_L.p);
  const Rh = c.putt ? 0.5 : 0.56;
  const Hc = C.clone().addScaledVector(dA, Rh * Math.cos(P.a)).addScaledVector(u1, Rh * Math.sin(P.a));
  if (D) Hc.addScaledVector(D, wD);
  const toH = V().subVectors(Hc, SL), dl = toH.length(); toH.normalize();
  const H = SL.clone().addScaledVector(toH, Math.min(dl, reach * 0.985 * P.k));
  const g = P.a + P.b, s = V().addScaledVector(dC, Math.cos(g)).addScaledVector(u1, Math.sin(g)).normalize();
  let f = V().addScaledVector(dC, Math.sin(g)).addScaledVector(u1, -Math.cos(g));
  f.addScaledVector(s, -f.dot(s)).normalize();
  if (P.roll) f = f.clone().multiplyScalar(Math.cos(P.roll)).addScaledVector(V().crossVectors(s, f), Math.sin(P.roll));
  // hands: the fist's grip line along the shaft, palms square to the face
  const hq = frameQ(GDIR, V(1, 0, 0), s, f);
  const pole = (sd) => V(sd * 0.15, -0.7, -1);
  const offL = V().subVectors(GRIP_REST.L, R.rest.hand_L.p).applyQuaternion(hq);
  limb('upperarm_L', 'forearm_L', SL, V().subVectors(H, offL), pole(1));
  setBone('hand_L', hq);
  const gripL = R.P.hand_L.clone().add(offL); // where the lead hand really is
  const gripR = gripL.clone().addScaledVector(s, 0.095), offR = V().subVectors(GRIP_REST.R, R.rest.hand_R.p).applyQuaternion(hq);
  limb('upperarm_R', 'forearm_R', SR, V().subVectors(gripR, offR), pole(-1));
  setBone('hand_R', hq);
  // club: butt above the lead hand, sole at the club length
  const butt = gripL.clone().addScaledVector(s, -0.05), sole = butt.clone().addScaledVector(s, c.L);
  out.butt = butt; out.s = s; out.f = f; out.sole = sole;
  // head: look at the ball, then turn to watch the shot
  const headP = R.P.neck.clone().add(R.rest.head.lp.clone().applyQuaternion(R.Q.neck));
  const ballL = ground.ball, tgt = ballL.clone().lerp(V(30, 1.6, 4), P.look);
  const chestUp = V(0, 1, 0).applyQuaternion(bodyQ(tilt, side, P.turnS * RAD));
  const fw = V().subVectors(tgt, headP).normalize();
  const look = frameQ(V(0, 0, 1), V(0, 1, 0), fw, chestUp), body = bodyQ(tilt * 0.6, side * 0.5, P.turnS * 0.5 * RAD);
  setBone('head', body.slerp(look, 0.75));
  // legs: feet planted on the ground (trail heel lifts and pivots in the follow-through)
  for (const [sd, n, y, yaw, lift] of [[1, 'L', yL, P.leadYaw, 0], [-1, 'R', yR, -P.trailYaw, P.heel]]) {
    const ankR = R.rest['foot_' + n].p, toeR = TOE_REST[n], base = V(fx + sd * w, y, 0);
    const fq = qAxis(0, 1, 0, yaw * RAD), toeOff = V().subVectors(toeR, ankR); toeOff.y = 0;
    const ank0 = base.clone().setY(y + ankR.y), toe = ank0.clone().add(toeOff.clone().applyQuaternion(fq)).setY(y + toeR.y);
    const dq = fq.clone().multiply(qAxis(1, 0, 0, lift * RAD)), ank = toe.clone().sub(V().subVectors(toeR, ankR).applyQuaternion(dq));
    const knee = n === 'R' ? V(lerp(-0.1, 1, P.kneeT), 0, 1) : V(lerp(0.05, 0.6, P.kneeT), 0, 1);
    limb('thigh_' + n, 'shin_' + n, R.P.hips.clone().add(R.rest['thigh_' + n].lp.clone().applyQuaternion(R.Q.hips)), ank, knee);
    setBone('foot_' + n, dq);
  }
  return out;
}

// ---------------- per frame ----------------
const ease = (t) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
function phaseFor(inp, dt) {
  const s = st, state = inp.state;
  if (window.__golferPh) { const f = window.__golferPh; s.swing = Object.assign({ size: 1, face: 0, path: 0, wob: 0 }, f.sw); return f; } // test hook: a fixed pose
  if (inp.swing && inp.swing.id !== s.lastId) {
    s.lastId = inp.swing.id;
    if (s.lastId != null && (state === 'flight' || state === 'holeover')) {
      const sw = inp.swing, putt = !!CP[inp.club]?.putt;
      s.anim = { t: 0, from: Math.max(0, -s.p), uTop: Math.max(s.uTop, 0.05, -s.p), size: putt ? 1 : clamp(0.25 + sw.pw * 0.85, 0.3, 1),
        fin: putt ? clamp(0.25 + sw.pw * 0.75, 0.2, 1) : 1, face: sw.face || 0, path: sw.path || 0, qual: sw.qual == null ? 1 : sw.qual,
        tempo: sw.tempo || 1, putt };
    }
  }
  if (s.anim && !(state === 'flight' || state === 'holeover' || state === 'wait')) { s.anim = null; s.p = 0; s.uTop = 0; s.down = false; } // next shot: set up fresh
  if (s.anim) {
    const a = s.anim; a.t += dt;
    const dd = a.from > 0.02 ? (a.putt ? 0.25 : 0.07 + 0.1 * a.from) / a.tempo : 0;
    if (a.t < dd) { const w = a.from * (1 - ease(a.t / dd)) / a.uTop; s.p = -w * a.uTop; return { kind: 'down', u: -s.p, uTop: a.uTop, w }; }
    const durT = (a.putt ? 0.55 : 0.6) / a.tempo, tt = (a.t - dd) / durT, q = a.fin * ease(tt);
    let wob = 0; if (tt > 1 && a.qual < 0.6) { const x = (tt - 1) * durT; wob = (0.6 - a.qual) * 1.4 * Math.exp(-x * 2.2) * Math.sin(x * 8); }
    s.p = q; s.swing = { size: a.size, face: a.face, path: a.path, wob };
    return { kind: 'thru', q, uTop: a.uTop };
  }
  // before the swing: follow the meter
  const m = inp.v || 0, k = 1 - Math.exp(-(state === 'acc' ? 26 : 14) * dt);
  let tgt = 0;
  if (state === 'power') { tgt = -m; s.down = false; }
  else if (state === 'acc') {
    if (inp.tap) { const pw = inp.pw || 0; tgt = -pw * ss(0, 0.3, m); if (m < 0.3) s.down = true; }
    else { tgt = -Math.max(0, m); if (m < s.uTop - 0.03) s.down = true; }
  } else { s.down = false; }
  s.p += (tgt - s.p) * k;
  if (state === 'aim' || state === 'power' && s.p > -0.02 && !s.down) s.uTop = Math.max(0, -s.p);
  s.uTop = Math.max(s.uTop, -s.p);
  if (s.down && s.uTop > 0.01) return { kind: 'down', u: -s.p, uTop: s.uTop, w: clamp(-s.p / s.uTop, 0, 1) };
  return { kind: 'back', u: Math.max(0, -s.p), uTop: s.uTop };
}

// inp: { show, x, y, aim (rad), club, state, v, pw, tap, swing: { id, pw, face, path, qual, tempo } }
export function golferFrame(scene, inp, dt, heightAt, toWorld) {
  if (!R && !loading && inp && inp.show) load(scene);
  if (!R || R.failed) return;
  if (!inp || !inp.show) { R.root.visible = false; return; }
  const c = CP[inp.club] || CP['7I'];
  st.t += dt;
  // where the golfer stands: frozen during the shot, otherwise set up to the ball along the aim line
  if (!st.place || inp.state === 'aim' || inp.state === 'power' || inp.state === 'acc' || !st.anim && st.place.club !== inp.club) {
    st.place = { x: inp.x, y: inp.y, aim: inp.aim, club: inp.club };
  }
  const pl = st.place, T = { x: Math.sin(pl.aim), y: Math.cos(pl.aim) }, side = inp.left ? -1 : 1, Rt = { x: T.y * side, y: -T.x * side }; // target direction, and across it towards the ball (right of the golfer's feet, left for a left-hander)
  // address geometry for this club (cached): where the sole sits relative to the stance centre
  const key = inp.club;
  if (!R.cache[key]) {
    const flat = { yL: 0, yR: 0, ball: V(0, 0, 0.5) };
    const o = solve(params(c, { kind: 'back', u: 0 }, {}), c, flat, null, 0);
    R.cache[key] = { z: o.sole.z + 0.03, sole: o.sole.clone() };
  }
  const ca = R.cache[key];
  // stance centre in the game's ground coords (yards): back from the ball by the address distance, and behind the ball
  // position for this club
  const zb = ca.z * YD, fb = c.fwd * YD;
  const ox = pl.x - T.x * fb - Rt.x * zb, oy = pl.y - T.y * fb - Rt.y * zb, h0 = heightAt(ox, oy);
  const lw = (dx, dy) => [ox + T.x * dx + Rt.x * dy, oy + T.y * dx + Rt.y * dy];
  const gy = (dx, dz) => { const [x, y] = lw(dx * YD, dz * YD); return clamp((heightAt(x, y) - h0) / YD, -0.25, 0.25); };
  const ground = { yL: gy(c.w, 0.02), yR: gy(-c.w, 0.02), ball: V(c.fwd, clamp((heightAt(pl.x, pl.y) - h0) / YD, -0.35, 0.35) + 0.02, ca.z) };
  // correction that puts the sole exactly behind the ball at address (and at impact in the downswing / through)
  const ph = phaseFor(inp, dt), sw = st.swing || { size: 1, face: 0, path: 0 };
  const want = V(c.fwd, ground.ball.y - 0.02, ca.z - 0.03);
  // two passes: move the hands by the miss, then sink the hips (more knee flex) by whatever the arms could not reach
  const base = (kind) => {
    const P0 = params(c, kind === 'imp' ? { kind: 'thru', q: 0, uTop: ph.uTop } : { kind: 'back', u: 0 }, sw);
    const D = V().subVectors(want, solve(P0, c, ground, null, 0).sole);
    const e = V().subVectors(want, solve(P0, c, ground, D, 1).sole), drop = clamp(e.y * 1.15, -0.12, 0.03);
    P0.hy += drop; const e2 = V().subVectors(want, solve(P0, c, ground, D, 1).sole);
    return { D: D.add(e2.setY(0)), drop };
  };
  const A = base('addr'), I = ph.kind === 'back' ? A : base('imp');
  const D = ph.kind === 'back' ? A.D : ph.kind === 'down' ? I.D.clone().lerp(A.D, ph.w) : I.D;
  const drop = ph.kind === 'back' ? A.drop : ph.kind === 'down' ? lerp(I.drop, A.drop, ph.w) : I.drop;
  const pv = ph.kind === 'back' ? ph.u : ph.kind === 'down' ? ph.u : ph.q;
  const P = params(c, ph, sw);
  if (ph.kind === 'back' && !c.putt) { const br = Math.sin(st.t * 1.7) * 0.5; P.tilt += br * 0.4; } // breathing at address
  if (ph.kind === 'back' && ph.u < 0.01 && inp.state === 'aim') { const cy = st.t % 7; P.look = 0.8 * ss(4.4, 5, cy) * (1 - ss(5.9, 6.5, cy)); } // a look at the target now and then
  const wD = Math.exp(-((pv / 0.32) ** 2)); P.hy += drop * (ph.kind === 'thru' ? 1 - 0.7 * ss(0.2, 1, ph.q) : 1);
  const o = solve(P, c, ground, D, wD);
  // club
  const cl = R.club, hn = c.head;
  for (const n in R.heads) if (R.heads[n]) R.heads[n].visible = n === hn;
  if (R.shaft) R.shaft.scale.set(1, c.L - 0.06, 1);
  if (R.heads[hn]) R.heads[hn].position.set(0, -(c.L - 0.06), 0);
  cl.position.copy(o.butt);
  cl.quaternion.copy(frameQ(V(0, -1, 0), V(0, 0, -1), o.s, o.f));
  // place the model in the world: local +X = target, +Z = towards the ball
  const wT = toWorld(T.x, T.y, 0), wR = toWorld(Rt.x * side, Rt.y * side, 0);
  _m1.makeBasis(wT, V(0, 1, 0), wR);
  R.root.quaternion.setFromRotationMatrix(_m1);
  R.root.position.copy(toWorld(ox, oy, h0));
  R.root.scale.set(YD, YD, YD * side); // a left-hander is the mirror image: stance, grip, club and swing
  R.root.visible = true;
  st.debug = { ph, P, sole: o.sole.clone(), want, D };
}

function applyOutfit(o) {
  if (!R || !R.mats) return;
  const col = (n, c) => { for (const m of R.mats[n] || []) m.material.color.set(c); };
  const vis = (n, v) => { for (const m of R.mats[n] || []) m.visible = v; };
  const skin = o.skin || DEF.skin;
  col('tint_skin', skin); col('tint_glove', o.glove || skin);
  col('tint_polo', o.polo || DEF.polo); col('tint_polo2', o.polo2 || DEF.polo2);
  col('tint_pants', o.pants || DEF.pants); col('tint_pantslow', o.pants || DEF.pants); vis('tint_pantslow', !o.shorts);
  col('tint_shoes', o.shoes || DEF.shoes);
  const kind = o.hat ? (o.hatKind === 'visor' ? 'visor' : o.hatKind === 'bucket' ? 'bucket' : 'cap') : null;
  for (const k of ['cap', 'visor', 'bucket']) { vis('hat_' + k, kind === k); if (kind === k) col('hat_' + k, o.hat); }
  vis('tint_hat2', !!kind && kind !== 'visor'); if (o.hat2) col('tint_hat2', o.hat2);
}
export function golferOutfit(o) { st.outfit = o || {}; applyOutfit(st.outfit); }
export function golferInfo() { return R && !R.failed ? { loaded: true, visible: R.root.visible, st: { p: st.p, uTop: st.uTop, down: st.down, anim: st.anim && { ...st.anim } }, debug: st.debug } : { loaded: !!(R && !R.failed) }; }
