// ================= PLAYSPIN DYNAMICS · 3 of 5: impact =================
// ---------- Impact model ----------
// How each club meets the ball at a pure strike. smash = ball speed / club speed, aoa = attack angle (deg, + = hitting up),
// sf = how much the start line follows the face (the rest follows the path), gear = gear-effect strength (woods only).
function impactProfile(club) {
  if (club.la) return { smash: club.sm, aoa: club.aoa, sf: club.wood ? 0.85 : 0.75, gear: club.wood ? 1 : 0.15 }; // measured per club
  const L = club.loft;
  return { smash: 1.5 - 0.0065 * (L - 10), aoa: L < 12 ? 1.5 : -Math.min(5, 1 + (L - 12) * 0.28), sf: L < 12 ? 0.85 : L < 16 ? 0.8 : 0.75, gear: L < 16 ? 1 : 0.15 };
}

// Build a launched ball.
// err: clubface error (-1..1, + = open). pw: power 0..1. tq: tempo quality 0..1.
// ctl: { back: -1..1 spin intent, side: -1.3..1.3 wanted curve, hand: 1 right-handed / -1 left-handed,
//        imp?: { path: deg, offH: toe(+)/heel(-), offV: high(+)/low(-) }, slope?: { along, tilt } }
// Directions the player sees on screen (err, side, imp.path) are + = right for everyone. Inside, the swing is worked out from the
// golfer's own point of view (+ = open, in-to-out, toe, fade) and only the finished launch is turned back into left and right.
// So a left-hander's fade really comes from an open face, and curves left. b.imp keeps the golfer's point of view.
// The swing becomes an impact (club speed, face, path, attack, dynamic loft, strike point) and the launch comes out of that:
// ball speed = club speed x smash, start line from face and path, spin from spin loft, curve from face-to-path, gear effect on woods.
function makeBall(club, pw, aimDeg, err, lie, ctl, pos, tq) {
  if (tq === undefined) tq = 1;
  const H = ctl.hand === -1 ? -1 : 1;
  err *= H; ctl = Object.assign({}, ctl, { side: (ctl.side || 0) * H });
  const sh = ctl.shot || PH.shot;
  if (sh && !club.putter && !(sh.only && sh.only.indexOf(club.id) < 0)) {
    club = Object.assign({}, club, { loft: club.loft * (sh.loft || 1), la: club.la * (sh.loft || 1), v: club.v * (sh.spd || 1), spin: club.spin * (sh.spin || 1), em: (club.em || 1) * (sh.err || 1) });
    ctl = Object.assign({}, ctl, { side: Math.max(-1.3, Math.min(1.3, ctl.side + (sh.side || 0))) });
  }
  err = err * (club.em || 1); tq = tq + (1 - tq) * (club.fg || 0);
  const rad = Math.PI / 180, L = lie, fg = club.fg || 0, im = ctl.imp || {}, inPath = (im.path || 0) * H;
  const forgive = 1 - Math.min(0.6, fg);
  // strike point on the face; without swing-pad data a poor tempo means a low (thin) strike
  const offH = Math.max(-1.2, Math.min(1.2, (im.offH !== undefined ? im.offH : 0) * forgive));
  let offV = Math.max(-1.2, Math.min(1.2, (im.offV !== undefined ? im.offV : -(1 - tq) * 0.9) * forgive));
  if (club.putter) {
    const face = err * 5 * L.err, ang = aimDeg + H * (face * 0.9 + inPath * 0.1);
    const hx = Math.sin(ang * rad), hy = Math.cos(ang * rad);
    const loss = 0.11 * offH * offH, sp = club.v * Math.max(0.03, pw) * (1 - loss);
    const b = { x: pos.x, y: pos.y, z: 0, vx: hx * sp, vy: hy * sp, vz: 0, wx: 0, wy: 0, wz: 0, roll: true, vroll: sp * PUTT.turn, hx, hy, bounces: 0 };
    b.imp = { putt: true, face, offH, loss, hand: H }; return b;
  }
  const P = impactProfile(club);
  // club speed: what a full swing produces with this club, scaled by power, lie and tempo
  const eff = Math.max(0.03, pw * L.pow);
  const cs = club.v / P.smash * Math.sqrt(eff) * (0.92 + 0.08 * tq);
  // face and path (degrees, golfer's view: + face = open, + path = in-to-out)
  const shp = club.shp || 1, ftpI = 6 * ctl.side * shp;           // intended face-to-path for the shape
  const face = err * 9 * L.err + 0.25 * ftpI;
  const path = -0.75 * ftpI + inPath;
  // spin intent: more backspin = steeper attack and more shaft lean
  const bk = ctl.back || 0;
  const aoa = P.aoa - 2.5 * bk, dl = club.loft - 1.0 * bk + 1.5 * offV + 0.35 * Math.max(0, face) - 0.25 * Math.max(0, -face); // an open face adds loft, a closed one takes it off
  // sloping lie (ctl.slope, degrees): uphill adds loft and launch, downhill takes them off; with the ball above the feet the
  // tilted lie closes a lofted face (below the feet: opens it), more so the more loft the club has. Severe slopes hurt contact.
  const lsl = ctl.slope; let slopeFace = 0, slopeLaunch = 0, slopeDl = 0, slopeOffV = 0;
  if (lsl) {
    slopeLaunch = 0.7 * lsl.along; slopeDl = 0.5 * lsl.along;
    slopeFace = -Math.atan(Math.tan((club.loft + slopeDl) * rad) * Math.sin(lsl.tilt * rad)) / rad;
    slopeOffV = -0.045 * Math.max(0, Math.abs(lsl.along) - 4) - 0.035 * Math.max(0, -lsl.tilt - 4);
  }
  const sl = Math.max(2, dl + slopeDl - aoa), sl0 = club.loft - P.aoa;
  offV = Math.max(-1.2, offV + slopeOffV);
  // smash factor: off-centre and thin strikes lose ball speed
  const smash = P.smash * (1 - 0.09 * offH * offH - (offV < 0 ? 0.13 : 0.04) * offV * offV) * (1 - 0.006 * Math.max(0, sl - sl0)); // extra spin loft costs ball speed
  const speed = cs * smash;
  const launch = (club.la || club.loft) + 0.85 * (dl - club.loft) + 0.15 * (aoa - P.aoa) + (offV < 0 ? 2.5 * offV : 0) + slopeLaunch;
  let spin = club.spin * (0.45 + 0.55 * Math.min(1, pw)) * L.spin * (sl / sl0) * (bk >= 0 ? 1 + 0.4 * bk : 1 + 0.6 * bk);
  spin *= offV < 0 ? (P.gear > 0.5 ? 1 - 0.15 * offV : 1 + 0.25 * offV) : 1 - 0.1 * offV; // low on a driver adds spin, thin irons lose it
  const faceT = face + slopeFace;
  // spin axis tilt from face-to-path over spin loft, plus gear effect (toe strike hooks, heel strike slices)
  const ftp = faceT - path;
  let tilt = Math.atan2(ftp, sl) / rad * 1.1 - offH * 8 * P.gear;
  tilt = Math.max(-45, Math.min(45, tilt));
  const start = P.sf * faceT + (1 - P.sf) * path;
  const ang = aimDeg + H * start, hx = Math.sin(ang * rad), hy = Math.cos(ang * rad);
  const b = { x: pos.x, y: pos.y, z: 0.01, vx: 0, vy: 0, vz: 0, wx: 0, wy: 0, wz: 0, roll: false, hx, hy, bounces: 0 };
  const lo = Math.max(1, launch) * rad;
  b.vx = hx * speed * Math.cos(lo); b.vy = hy * speed * Math.cos(lo); b.vz = speed * Math.sin(lo);
  spin = Math.max(300, Math.min(sh && sh.spin > 1 ? 17000 : 13500, spin));
  const bs = spin * Math.cos(tilt * rad), ss = H * spin * Math.sin(tilt * rad);
  const rx = hy, ry = -hx;
  b.wx = bs * PH.K * rx; b.wy = bs * PH.K * ry; b.wz = -ss * PH.K;
  b.v0 = speed; b.launch = Math.atan2(b.vz, Math.hypot(b.vx, b.vy)) / rad; b.spin0 = spin;
  b.imp = { cs, smash, face: faceT, path, ftp, aoa, dl: dl + slopeDl, sl, tilt, start, offH, offV, slope: lsl || null, slopeFace, hand: H };
  return b;
}
