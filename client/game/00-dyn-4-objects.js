// ================= PLAYSPIN DYNAMICS · 4 of 5: things the ball can hit =================
// No Math.random here: the same shot at the same tree always comes out the same way, so replays and other screens agree.
function hash01(a, b, c) { let n = Math.imul(Math.round(a * 64), 374761393) ^ Math.imul(Math.round(b * 64), 668265263) ^ Math.imul(c | 0, 1274126177); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; }

// Trees: a solid trunk and a crown of leaves with the odd branch in it. t = { x, y, r: crown radius, h: height }, lo = height of
// the lowest leaves as a share of h. Call once per flight step, after airStep. Returns 'trunk' | 'branch' | 'leaves' | null.
const TREE = { trunkE: 0.45, leaf: 0.2, gap: 2.2, chance: 0.35, branchE: 0.3 };
const trunkR = t => 0.12 + 0.012 * t.h;
function treeStep(b, t, lo, ox, oy, dt) {
  if (b.z > t.h || b.z < 0) return null;
  // trunk: checked along the whole step, so a fast ball cannot jump through
  if (b.z < t.h * Math.max(lo, 0.35)) {
    const R = trunkR(t) + PH.RB, sx = b.x - ox, sy = b.y - oy, L2 = sx * sx + sy * sy, fx = ox - t.x, fy = oy - t.y, B = fx * sx + fy * sy, q = B * B - L2 * (fx * fx + fy * fy - R * R);
    if (L2 > 1e-12 && B < 0 && q >= 0) {
      const u = (-B - Math.sqrt(q)) / L2;
      if (u >= 0 && u <= 1) {
        const px = ox + sx * u, py = oy + sy * u, nx = (px - t.x) / R, ny = (py - t.y) / R, vn = b.vx * nx + b.vy * ny;
        const tx = b.vx - vn * nx, ty = b.vy - vn * ny; b.vx = tx * 0.7 - vn * TREE.trunkE * nx; b.vy = ty * 0.7 - vn * TREE.trunkE * ny; b.vz *= 0.7;
        b.wx *= 0.3; b.wy *= 0.3; b.wz *= 0.3; b.x = px + nx * 1e-4; b.y = py + ny * 1e-4; return 'trunk';
      }
    }
  }
  const dx = b.x - t.x, dy = b.y - t.y, cr = t.r * 0.78; if (dx * dx + dy * dy > cr * cr || b.z < t.h * lo) return null;
  // leaves slow the ball for every yard it travels in them; every couple of yards there may be a branch
  const sp = Math.hypot(b.vx, b.vy, b.vz), keep = Math.exp(-TREE.leaf * sp * dt); b.vx *= keep; b.vy *= keep; b.vz *= keep;
  const was = b.leaf === undefined ? TREE.gap * 0.5 : b.leaf, now = Math.floor((b.leaf = was + sp * dt) / TREE.gap), s = now + Math.round((b.v0 || 0) * 1000);
  if (now > Math.floor(was / TREE.gap) && hash01(t.x + t.r, t.y, s) < TREE.chance) {
    // branch: its direction comes from the tree and the branch number
    const az = hash01(t.x, t.y + 1, s) * 6.2832, up = hash01(t.x + 2, t.y, s) * 1.6 - 0.8, c = Math.sqrt(1 - up * up), nx = Math.cos(az) * c, ny = Math.sin(az) * c, nz = up;
    const j = -(1 + TREE.branchE) * (b.vx * nx + b.vy * ny + b.vz * nz); b.vx = (b.vx + j * nx) * 0.7; b.vy = (b.vy + j * ny) * 0.7; b.vz = (b.vz + j * nz) * 0.7;
    b.wx *= 0.3; b.wy *= 0.3; b.wz *= 0.3; return 'branch';
  }
  return 'leaves';
}

// The hole and its flagstick (7 ft) for a ball in the air. ox, oy = before the step. Returns 'holed' | 'stick' | null.
function pinStep(b, pin, ox, oy) {
  if (b.z <= 0 && b.vz < 0) { // straight in: it has to drop below the rim before it reaches the far edge
    const dx = b.x - pin.x, dy = b.y - pin.y, t = PH.RB / -b.vz;
    if (Math.hypot(dx, dy) < CUP_R && Math.hypot(dx + b.vx * t, dy + b.vy * t) < CUP_R) return 'holed';
  }
  const sx = b.x - ox, sy = b.y - oy, L2 = sx * sx + sy * sy; if (b.stick || b.z > 2.33 || L2 < 1e-12) return null;
  const fx = ox - pin.x, fy = oy - pin.y, B = fx * sx + fy * sy, q = B * B - L2 * (fx * fx + fy * fy - STICK_R * STICK_R); if (B >= 0 || q < 0) return null;
  const u = (-B - Math.sqrt(q)) / L2; if (u < 0 || u > 1) return null;
  const px = ox + sx * u, py = oy + sy * u, nx = (px - pin.x) / STICK_R, ny = (py - pin.y) / STICK_R, vn = b.vx * nx + b.vy * ny, tx = b.vx - vn * nx, ty = b.vy - vn * ny;
  b.stick = true; b.x = px; b.y = py; b.vx = tx * 0.8 - vn * 0.3 * nx; b.vy = ty * 0.8 - vn * 0.3 * ny; b.vz *= 0.85; b.wx *= 0.4; b.wy *= 0.4; b.wz *= 0.4; return 'stick';
}
