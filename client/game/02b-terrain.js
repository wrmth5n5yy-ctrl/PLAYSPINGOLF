// ---------------- terrain heightfield ----------------
// One height map per hole, shared by the physics, the 3D engine (ground mesh, trees, grass, water, flag) and the aim line.
// Heights are in yards. Built once per hole on a 1-yard grid and sampled bilinearly.
// Ingredients: rolling base hills scaled per course, an uphill/downhill trend from tee to green, mounds in the rough,
// a flat raised tee, a raised and tilted green (the tilt is exactly the slope the putting physics uses), bunker bowls
// with lips, ponds sunk below their banks, a beach down to the sea. It fades to 0 at the edges to meet the scenery.
const HILL = { meadow: 1, mesa: 1.3, cliffs: 1.2, alpine: 2, autumn: 1.5, augusta: 1.9, eastlake: 1, pebble: 1.25, sawgrass: .55, standrews: .75,
  sakura: 1.15, obsidian: 1.4, palm: .7, moor: 1.15, redwood: 1.7, fjord: 1.7, northpole: 1.35 };
const BUMPY = { standrews: 1.8, moor: 1.5, cliffs: 1.2, pebble: 1.1 }; // links: humps and hollows even in the fairway
const HF_STEP = 1, HF_FADE = 22;

function vnoise(seed) { // smooth 2D value noise, roughly -1..1
  const hsh = (i, j) => { let n = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ seed; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296 * 2 - 1; };
  return (x, y) => {
    const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    const a = hsh(i, j), b = hsh(i + 1, j), c = hsh(i, j + 1), d = hsh(i + 1, j + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
}
const sstep = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

function buildTerrain(h) {
  const k = typeof DIFF !== 'undefined' ? DIFF.green : 1;
  if (h.hf && h.hf.k === k) return h.hf;
  let minX = 1e9, maxX = -1e9; for (const p of h.path) { minX = Math.min(minX, p[0]); maxX = Math.max(maxX, p[0]); }
  const x0 = Math.floor(minX - 150), x1 = Math.ceil(maxX + 150), y0 = -70, y1 = Math.ceil(h.len + 100);
  const nx = Math.ceil((x1 - x0) / HF_STEP) + 1, ny = Math.ceil((y1 - y0) / HF_STEP) + 1, data = new Float32Array(nx * ny);
  const flat = !!(h.range || h.targets);
  const hf = { x0, y0, nx, ny, data, k, flat };
  h.hf = hf; h.heightAt = (x, y) => hfAt(h, x, y); // the 3D engine reads the ground through this
  if (flat) return hf;
  const id = (h.th && h.th.id) || 'meadow', H = HILL[id] || 1, B = BUMPY[id] || 1;
  const seed = (Math.round(h.len * 13) ^ Math.round(h.gx * 7919) ^ Math.round(h.gy * 31)) | 0;
  const n1 = vnoise(seed), n2 = vnoise(seed ^ 0x9e3779b9), n3 = vnoise(seed ^ 0x51ed27), n4 = vnoise(seed ^ 0x2c1b3c6d);
  const R = rng(seed ^ 0x77);
  const trend = (R() - .5) * 2 * (h.par === 3 ? 4 : 6.5) * Math.min(1.3, H);           // tee-to-green elevation change
  const gElev = (.35 + R() * 1.05) * Math.sqrt(H);                                        // raised greens
  const teeLift = .3 + R() * .3;
  // base terrain without the features that get flattened later
  const base = (x, y) => {
    const t = sstep(-20, h.len + 20, y);
    return n1(x / 150, y / 150) * 2.4 * H + n2(x / 55, y / 55) * .75 * H * B + trend * t;
  };
  const fwBlend = (x, y) => { const d = distPath(fwPath(h), x, y) - h.fw / 2; return { d, w: 1 - sstep(-2, 10, d) }; }; // 1 inside fairway
  // by the sea the land never dips below the beach: inland ground is kept smoothly above sea level (otherwise a downhill
  // hole would end in a pit below the beach, walled off from it)
  const smax = (a, b) => (a + b + Math.sqrt((a - b) * (a - b) + .8)) / 2;
  const natural = (x, y) => h.sea ? smax(natural0(x, y), .9) : natural0(x, y);
  const natural0 = (x, y) => {
    const f = fwBlend(x, y), b0 = base(x, y);
    // fairways keep the long rolls but lose some of the medium humps (except on links), the rough gets mounds
    const hump = n2(x / 55, y / 55) * .75 * H * B;
    const mounds = n3(x / 13, y / 13) * .55 * B * sstep(3, 16, f.d) + n4(x / 7, y / 7) * .12 * B;
    return b0 - hump * f.w * (B > 1.3 ? .35 : .65) + mounds;
  };
  // water: overlapping circles form lakes; each lake gets one level from its lowest centre
  const W = h.water.map(w => ({ ...w, lv: natural(w.x, w.y) }));
  // circles that overlap, or lakes so close that their banks would meet, share one level (no cliff between two ponds)
  for (let pass = 0; pass < 4; pass++) for (const a of W) for (const b of W) if (a !== b && Math.hypot(a.x - b.x, a.y - b.y) < a.r + b.r + 14) { const m = Math.min(a.lv, b.lv); a.lv = b.lv = m; }
  W.forEach((w, i) => { h.water[i].z = w.lv - .32; });                                   // water surface height for the renderer
  const teeH = natural(0, 0) + teeLift;
  // raised greens (see the plateau below); on very short holes the green sits near the tee's level so the two platforms
  // never meet in a cliff
  let gH = natural(h.gx, h.gy) + gElev; { const dTee = Math.hypot(h.gx, h.gy) - h.gr; if (dTee < 120) gH = teeH + (gH - teeH) * sstep(25, 120, dTee); }
  h.teeZ = teeH; h.greenZ = gH;
  const tf = teeFrame(h), tee2H = natural(tf.fx * TEE2.at, tf.fy * TEE2.at) + teeLift * .7; // forward tee: its own level
  const greenSurf = (x, y) => gH - k * (h.slx * (x - h.gx) + h.sly * (y - h.gy)) / PH.G + .06 * Math.sin((x - h.gx) * .21 + h.ph1) * Math.cos((y - h.gy) * .19 + h.ph2);
  const GB0 = h.gr + 4.5, GB1 = h.gr + 10, GBR = h.gr + 22; // the plateau holds the green and its fringe; the bank runs out further on the approach
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const x = x0 + i * HF_STEP, y = y0 + j * HF_STEP;
    let z = natural(x, y);
    // green: raised plateau tilted along the putting slope (green + fringe sit on it), banks down to the surroundings.
    // Where the fairway runs up to the green the bank is long and gentle so approaches can be run on.
    const dg = Math.hypot(x - h.gx, y - h.gy);
    if (dg < GBR + 14) {
      // the bank is at least wide enough to stay walkable (about 1 in 3) whatever height it has to make up
      const gs = greenSurf(x, y), fw = dg < GB1 + 13 ? fwBlend(x, y).w : 0, room = Math.max(GB0 + 3, Math.hypot(h.gx, h.gy) - 9);
      const out = Math.min(Math.max(GB1 + 13 * fw, GB0 + Math.min(18, Math.abs(gs - z) / .33)), Math.max(room, GB0 + 5.5));
      if (dg < out) z += (gs - z) * (1 - sstep(GB0, out, dg));
    }
    // bunkers: bowls with a raised lip (never on the putting surface itself)
    for (const b of h.bunkers) {
      const d = Math.hypot(x - b.x, y - b.y); if (d > b.r + 3) continue;
      z += -.55 * (1 - sstep(b.r * .25, b.r, d)) + .2 * Math.exp(-(((d - b.r - .4) / .9) ** 2));
    }
    // ponds: measured against the whole lake's shoreline (signed distance to the union of its circles), so
    // overlapping circles never undo each other. Shallow at the edge, deep in the middle, a smooth bank around it.
    if (W.length) {
      let sd = 1e9, lw = null;
      for (const w of W) { const d = Math.hypot(x - w.x, y - w.y) - w.r; if (d < sd) { sd = d; lw = w; } }
      if (sd < 24) {
        const lv = lw.lv;
        if (sd < 0) z = Math.min(z, lv - .36 - .8 * sstep(0, Math.min(8, lw.r * .6), -sd));
        else { const bank = lv - .36 + .48 * sstep(0, 1.5, sd), bw = Math.min(24, Math.max(10, 1.5 + Math.abs(z - bank) / .34)); z = bank + (z - bank) * sstep(1.5, bw, sd); }
      }
    }
    // sea: beach down to sea level
    if (h.sea) { const d = (x - h.sea.x) * h.sea.side; if (d > -45) z = z + (.35 - z) * sstep(-45, -8, d) - 1.6 * sstep(-2, 6, d); }
    // the putting surface is protected from bunker lips and banks: what the player sees is exactly how putts break
    // (the fringe too, except where a bunker cuts into it, so a ball on the collar never sits on a bank)
    // past the collar the ground eases back to its own level over a bank wide enough for the height it makes up
    if (dg < h.gr + 14) {
      const gs = greenSurf(x, y), wb = Math.min(10, Math.max(1.3, Math.abs(gs - z) / .33));
      let nb = 0; for (const b of h.bunkers) nb = Math.max(nb, 1 - sstep(b.r + .5, b.r + 3.5, Math.hypot(x - b.x, y - b.y))); // bunker faces keep their shape
      const wide = 1 - sstep(h.gr + 3.7, h.gr + 3.7 + wb, dg), narrow = 1 - sstep(h.gr + .6, h.gr + 2, dg);
      z += (gs - z) * (wide * (1 - nb) + narrow * nb);
    }
    // tee boxes last: flat, level platforms the shape of the tee, with a short bank down to the surroundings
    if (x * x + y * y < 1600) {
      const sd = teeBoxSD(h, x, y, false), s2 = teeBoxSD(h, x, y, true);
      const w1 = Math.min(10, Math.max(4, Math.abs(teeH - z) / .33)), w2 = Math.min(8, Math.max(3, Math.abs(tee2H - z) / .33));
      if (sd < w1 + .3) z += (teeH - z) * (1 - sstep(.2, w1 + .2, sd));
      else if (s2 < w2 + .3) z += (tee2H - z) * (1 - sstep(.2, w2 + .2, s2));
    }
    // fade to 0 towards the edge of the course ground (the textured rectangle, path +-110 yd, the same one buildTexture
    // uses), so the hole meets the surrounding scenery, which sits at 0 there, without a step or a gap
    const e = Math.min(x - (minX - 110), (maxX + 110) - x, y - (-70), (h.len + 100) - y);
    data[j * nx + i] = z * sstep(0, HF_FADE, e);
  }
  // Fairways stay playable: where a fairway is steeper than a ball can stop on (outside hazard banks and green
  // surrounds), the ground there is relaxed towards its neighbours a few times. Long rolls keep their shape.
  for (let pass = 0; pass < 10; pass++) {
    let changed = 0;
    for (let j = 2; j < ny - 2; j++) for (let i = 2; i < nx - 2; i++) {
      const c = j * nx + i, gx = (data[c + 1] - data[c - 1]) / 2, gy = (data[c + nx] - data[c - nx]) / 2; if (gx * gx + gy * gy < .1089) continue;
      const x = x0 + i * HF_STEP, y = y0 + j * HF_STEP; if (terrainFor(h, x, y) !== 'fairway') continue;
      if (Math.hypot(x - h.gx, y - h.gy) < h.gr + 5 || h.water.some(w => Math.hypot(x - w.x, y - w.y) < w.r + 3) || h.bunkers.some(b => Math.hypot(x - b.x, y - b.y) < b.r + 3)) continue;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const k = c + dj * nx + di; data[k] = data[k] * .5 + (data[k - 1] + data[k + 1] + data[k - nx] + data[k + nx]) * .125; }
      changed++;
    }
    if (!changed) break;
  }
  // Water never stands above its own shore. After every feature has shaped the ground (a green or tee built next to a
  // lake can sit lower than the lake's natural level), each lake's surface is lowered below the lowest point of the ground
  // just past its edge, and its bed is re-carved under the new surface.
  if (W.length) {
    const cell = (x, y) => { const i = Math.round((x - x0) / HF_STEP), j = Math.round((y - y0) / HF_STEP); return i < 0 || j < 0 || i >= nx || j >= ny ? null : j * nx + i; };
    const sdAt = (x, y) => { let sd = 1e9; for (const w of W) sd = Math.min(sd, Math.hypot(x - w.x, y - w.y) - w.r); return sd; };
    const groups = []; const seen = new Set();
    for (const w of W) { if (seen.has(w)) continue; const g = W.filter(q => q.lv === w.lv); g.forEach(q => seen.add(q)); groups.push(g); }
    for (const g of groups) {
      let zmin = 1e9;
      // the whole band the water mesh covers past the circles (up to ~2.4 yd) must be dry ground: lowest grid node in it
      for (const w of g) { const ri = Math.ceil(w.r + 2.5);
        for (let y = Math.floor(w.y - ri); y <= w.y + ri; y++) for (let x = Math.floor(w.x - ri); x <= w.x + ri; x++) {
          const sd = sdAt(x, y); if (sd < .35 || sd > 2.4) continue; const c = cell(x, y); if (c !== null) zmin = Math.min(zmin, data[c]); } }
      const z0 = g[0].lv - .32; if (zmin === 1e9 || zmin - .12 >= z0) continue;
      const nz = zmin - .12, drop = z0 - nz, bw = Math.min(12, Math.max(4, 1.5 + (drop + .6) / .3));
      for (const w of g) {
        const ri = Math.ceil(w.r + bw + .5);
        for (let y = Math.floor(w.y - ri); y <= w.y + ri; y++) for (let x = Math.floor(w.x - ri); x <= w.x + ri; x++) {
          const c = cell(x, y); if (c === null) continue; const sd = sdAt(x, y), xx = x0 + Math.round((x - x0) / HF_STEP) * HF_STEP;
          if (sd < 0) data[c] = Math.min(data[c], nz - .04 - .8 * sstep(0, Math.min(8, w.r * .6), -sd));
          else if (sd < bw) data[c] = Math.min(data[c], nz - .04 + .5 * sstep(0, 1.5, sd) + (drop + .6) * sstep(1.5, bw, sd)); // a smooth bank down to the new waterline
        }
      }
      g.forEach(q => { q.lv = nz + .32; });
    }
    W.forEach((w, i) => { h.water[i].z = w.lv - .32; });
  }
  return hf;
}
function hfAt(h, x, y) {
  const f = h.hf || buildTerrain(h); if (f.flat) return 0;
  const gx = (x - f.x0) / HF_STEP, gy = (y - f.y0) / HF_STEP;
  if (gx < 0 || gy < 0 || gx >= f.nx - 1 || gy >= f.ny - 1) return 0;
  // two triangles per 1-yard cell, split along the (0,0)-(1,1) diagonal: exactly how the 3D ground mesh is built from the
  // same nodes (engine core.js), so the ball always sits on the ground that is drawn
  const i = gx | 0, j = gy | 0, u = gx - i, v = gy - j, d = f.data, n = f.nx, o = j * n + i, d00 = d[o], d11 = d[o + n + 1];
  return v >= u ? d00 + (d11 - d[o + n]) * u + (d[o + n] - d00) * v : d00 + (d[o + 1] - d00) * u + (d11 - d[o + 1]) * v;
}
function hfGrad(h, x, y) { const e = .6; return { x: (hfAt(h, x + e, y) - hfAt(h, x - e, y)) / (2 * e), y: (hfAt(h, x, y + e) - hfAt(h, x, y - e)) / (2 * e) }; }
// ground height for the current hole (used by drawing code)
const groundZ = (x, y) => (S.hole ? hfAt(S.hole, x, y) : 0);
