// ---------------- terrain heightfield ----------------
// One height map per hole, shared by the physics, the 3D engine (ground mesh, trees, grass, water, flag) and the aim line.
// Heights are in yards. Built once per hole on a 1-yard grid and sampled bilinearly.
// Ingredients: rolling base hills scaled per course, an uphill/downhill trend from tee to green, mounds in the rough,
// a flat raised tee, a raised and tilted green (the tilt is exactly the slope the putting physics uses), bunker bowls
// with lips, ponds sunk below their banks, a beach down to the sea. It fades to 0 at the edges to meet the scenery.
const HILL = { yosemite:1.65, zion:1.25, scotlinks:1.12, fuji:1.4, meadow: 1, mesa: 1.3, cliffs: 1.2, alpine: 2, autumn: 1.5, augusta: 1.9, eastlake: 1, pebble: 1.25, sawgrass: .55, standrews: .75,
  sakura: 1.15, obsidian: 1.4, palm: .7, moor: 1.15, redwood: 1.7, fjord: 1.7, northpole: 1.35 };
const BUMPY = { scotlinks:1.55, standrews: 1.8, moor: 1.5, cliffs: 1.2, pebble: 1.1 }; // links: humps and hollows even in the fairway
const HF_STEP = 1, HF_FADE = 22;
// Height above sea level (feet) and a normal midday temperature (F). Thin, warm air carries the ball further; cold, heavy air less.
const CLIMATE = { meadow: [600, 72], mesa: [2400, 92], cliffs: [50, 60], alpine: [5200, 55], autumn: [900, 58], augusta: [330, 75], eastlake: [1000, 78], pebble: [60, 60], sawgrass: [10, 80], standrews: [20, 58],
  sakura: [300, 64], obsidian: [500, 84], palm: [10, 86], moor: [700, 52], redwood: [1200, 62], fjord: [200, 54], northpole: [0, 24], yosemite: [4000, 68], zion: [4300, 85], scotlinks: [40, 56], fuji: [3300, 62] };
const WX_TEMP = { cloudy: -4, rain: -8, storm: -10, fog: -6, snow: -25 }, TM_TEMP = { sunrise: -10, sunset: -4, dusk: -8, night: -14 };
function playingAir(id, wx, tm) {
  const [elev, t0] = CLIMATE[id] || [0, 70], temp = wx === 'snow' ? Math.min(31, t0 + WX_TEMP.snow) : t0 + (WX_TEMP[wx] || 0) + (TM_TEMP[tm] || 0);
  return { elev, temp, dens: airDensity(elev, temp, wx === 'rain' || wx === 'storm' || wx === 'fog' ? 0.95 : 0.5) };
}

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
  const natural = (x, y) => {
    const f = fwBlend(x, y), b0 = base(x, y);
    // fairways keep the long rolls but lose some of the medium humps (except on links), the rough gets mounds
    const hump = n2(x / 55, y / 55) * .75 * H * B;
    const mounds = n3(x / 13, y / 13) * .55 * B * sstep(3, 16, f.d) + n4(x / 7, y / 7) * .12 * B;
    return b0 - hump * f.w * (B > 1.3 ? .35 : .65) + mounds;
  };
  // water: overlapping circles form lakes; each lake gets one level from its lowest centre
  const W = h.water.map(w => ({ ...w, lv: natural(w.x, w.y) }));
  for (let pass = 0; pass < 3; pass++) for (const a of W) for (const b of W) if (a !== b && Math.hypot(a.x - b.x, a.y - b.y) < a.r + b.r + 2) { const m = Math.min(a.lv, b.lv); a.lv = b.lv = m; }
  W.forEach((w, i) => { h.water[i].z = w.lv - .32; });                                   // water surface height for the renderer
  const teeH = natural(0, 0) + teeLift, gH = natural(h.gx, h.gy) + gElev;
  h.teeZ = teeH; h.greenZ = gH;
  const tf = teeFrame(h), tee2H = natural(tf.fx * TEE2.at, tf.fy * TEE2.at) + teeLift * .7; // forward tee: its own level
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const x = x0 + i * HF_STEP, y = y0 + j * HF_STEP;
    let z = natural(x, y);
    // tee box: a flat, level platform the shape of the tee, with a short bank down to the surroundings
    if (x * x + y * y < 900) {
      const sd = teeBoxSD(h, x, y, false), s2 = teeBoxSD(h, x, y, true);
      if (sd < 4.5) z += (teeH - z) * (1 - sstep(.2, 4.2, sd));
      else if (s2 < 3.5) z += (tee2H - z) * (1 - sstep(.2, 3.2, s2));
    }
    // green: raised plateau tilted along the putting slope, with banks down to the surroundings
    const dg = Math.hypot(x - h.gx, y - h.gy);
    if (dg < h.gr + 9) {
      const surf = gH - k * .7 * (h.slx * (x - h.gx) + h.sly * (y - h.gy)) / (PH.G * 5 / 7) + .06 * Math.sin((x - h.gx) * .21 + h.ph1) * Math.cos((y - h.gy) * .19 + h.ph2);
      z += (surf - z) * (1 - sstep(h.gr + .5, h.gr + 8, dg));
    }
    // bunkers: bowls with a raised lip
    for (const b of h.bunkers) {
      const d = Math.hypot(x - b.x, y - b.y); if (d > b.r + 3) continue;
      z += -.55 * (1 - sstep(b.r * .25, b.r, d)) + .2 * Math.exp(-(((d - b.r - .4) / .9) ** 2));
    }
    // ponds: measured against the whole lake's shoreline (signed distance to the union of its circles), so
    // overlapping circles never undo each other. Shallow at the edge, deep in the middle, a smooth bank around it.
    if (W.length) {
      let sd = 1e9, lw = null;
      for (const w of W) { const d = Math.hypot(x - w.x, y - w.y) - w.r; if (d < sd) { sd = d; lw = w; } }
      if (sd < 10) {
        const lv = lw.lv;
        if (sd < 0) z = Math.min(z, lv - .36 - .8 * sstep(0, Math.min(8, lw.r * .6), -sd));
        else { const bank = lv - .36 + .48 * sstep(0, 1.5, sd); z = bank + (z - bank) * sstep(1.5, 10, sd); }
      }
    }
    // sea: beach down to sea level
    if (h.sea) { const d = (x - h.sea.x) * h.sea.side; if (d > -45) z = z + (.35 - z) * sstep(-45, -8, d) - 1.6 * sstep(-2, 6, d); }
    // fade to 0 at the edges so the course meets the surrounding scenery
    const e = Math.min(i, j, nx - 1 - i, ny - 1 - j) * HF_STEP;
    data[j * nx + i] = z * sstep(0, HF_FADE, e);
  }
  return hf;
}
function hfAt(h, x, y) {
  const f = h.hf || buildTerrain(h); if (f.flat) return 0;
  const gx = (x - f.x0) / HF_STEP, gy = (y - f.y0) / HF_STEP;
  if (gx < 0 || gy < 0 || gx >= f.nx - 1 || gy >= f.ny - 1) return 0;
  const i = gx | 0, j = gy | 0, u = gx - i, v = gy - j, d = f.data, n = f.nx, o = j * n + i;
  return d[o] * (1 - u) * (1 - v) + d[o + 1] * u * (1 - v) + d[o + n] * (1 - u) * v + d[o + n + 1] * u * v;
}
function hfGrad(h, x, y) { const e = .6; return { x: (hfAt(h, x + e, y) - hfAt(h, x - e, y)) / (2 * e), y: (hfAt(h, x, y + e) - hfAt(h, x, y - e)) / (2 * e) }; }
// ground height for the current hole (used by drawing code)
const groundZ = (x, y) => (S.hole ? hfAt(S.hole, x, y) : 0);
