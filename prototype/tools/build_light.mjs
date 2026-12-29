// Daylight, worked out before (ROADMAP 1h.9): for a grid of points in the air, how much of the open sky and of the bright
// surroundings each one sees. The picture dims the light from all around by it, so that it is darker under a floor, between
// tanks and inside a house. Rays go through the same committed models as in build_nav.mjs.
//   node tools/build_light.mjs [site|jackup|platform]
// ILLUSTRATIVE (Class C): it makes the picture believable, it is no lighting calculation.
import { writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { cpus } from 'node:os';
import { STEPS, writeDaylight } from '../src/scene/daylight.js';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';

/** Tree of boxes over triangles; near(...) finds the first hit. */
export function createTracer(tris) {
  const n = tris.length / 9, order = new Uint32Array(n), mid = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { order[i] = i; for (let a = 0; a < 3; a++) mid[i * 3 + a] = (tris[i * 9 + a] + tris[i * 9 + 3 + a] + tris[i * 9 + 6 + a]) / 3; }
  const box = [], kids = [];
  const build = (from, to) => {
    const id = kids.length / 2, b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity], m = b.slice();
    kids.push(0, 0);
    for (let k = from; k < to; k++) for (let a = 0; a < 3; a++) {
      const t = order[k], c = mid[t * 3 + a];
      for (let v = 0; v < 3; v++) { const x = tris[t * 9 + v * 3 + a]; if (x < b[a]) b[a] = x; if (x > b[a + 3]) b[a + 3] = x; }
      if (c < m[a]) m[a] = c;
      if (c > m[a + 3]) m[a + 3] = c;
    }
    box.push(...b);
    const size = [0, 1, 2].map((a) => m[a + 3] - m[a]), axis = size.indexOf(Math.max(...size)), cut = (m[axis] + m[axis + 3]) / 2;
    let i = from, j = to;
    if (to - from > 4 && size[axis] > 1e-6) while (i < j) { if (mid[order[i] * 3 + axis] < cut) i += 1; else { j -= 1; const s = order[i]; order[i] = order[j]; order[j] = s; } }
    if (i === from || i === to) { kids[id * 2] = from; kids[id * 2 + 1] = from - to - 1; return id; }
    kids[id * 2] = build(from, i);
    kids[id * 2 + 1] = build(i, to);
    return id;
  };
  build(0, n);
  const T = new Float32Array(tris.length);
  for (let k = 0; k < n; k++) for (let a = 0; a < 9; a++) T[k * 9 + a] = tris[order[k] * 9 + a] - (a > 2 ? tris[order[k] * 9 + (a % 3)] : 0); // corner and two edges, in the order of the tree
  const B = Float32Array.from(box), K = Int32Array.from(kids), stack = new Int32Array(160), hit = { t: 0, back: false };
  /** The nearest triangle along a unit vector within `far`; back: it is seen from its rear side. Null: nothing there. */
  function near(ox, oy, oz, dx, dy, dz, far) {
    const ix = 1 / (dx || 1e-12), iy = 1 / (dy || 1e-12), iz = 1 / (dz || 1e-12);
    let top = 0, best = far, det0 = 0;
    stack[top++] = 0;
    while (top) {
      const q = stack[--top], b = q * 6;
      let a = (B[b] - ox) * ix, c = (B[b + 3] - ox) * ix, t0 = Math.min(a, c), t1 = Math.max(a, c);
      a = (B[b + 1] - oy) * iy; c = (B[b + 4] - oy) * iy; t0 = Math.max(t0, Math.min(a, c)); t1 = Math.min(t1, Math.max(a, c));
      a = (B[b + 2] - oz) * iz; c = (B[b + 5] - oz) * iz; t0 = Math.max(t0, Math.min(a, c)); t1 = Math.min(t1, Math.max(a, c));
      if (t1 < Math.max(t0, 0) - 1e-6 || t0 > best) continue;
      const l = K[q * 2], r = K[q * 2 + 1];
      if (r >= 0) { stack[top++] = l; stack[top++] = r; continue; }
      for (let k = l * 9; k < (l - r - 1) * 9; k += 9) {
        const px = dy * T[k + 8] - dz * T[k + 7], py = dz * T[k + 6] - dx * T[k + 8], pz = dx * T[k + 7] - dy * T[k + 6], det = T[k + 3] * px + T[k + 4] * py + T[k + 5] * pz;
        if (det < 1e-10 && det > -1e-10) continue;
        const f = 1 / det, sx = ox - T[k], sy = oy - T[k + 1], sz = oz - T[k + 2], u = (sx * px + sy * py + sz * pz) * f;
        if (u < 0 || u > 1) continue;
        const qx = sy * T[k + 5] - sz * T[k + 4], qy = sz * T[k + 3] - sx * T[k + 5], qz = sx * T[k + 4] - sy * T[k + 3], v = (dx * qx + dy * qy + dz * qz) * f;
        if (v < 0 || u + v > 1) continue;
        const w = (T[k + 6] * qx + T[k + 7] * qy + T[k + 8] * qz) * f;
        if (w > 1e-4 && w < best) { best = w; det0 = det; }
      }
    }
    if (best === far) return null;
    hit.t = best; hit.back = det0 < 0;
    return hit;
  }
  return { count: n, near };
}

/** Directions spread evenly over the ball (Fibonacci), turned by a, so that neighbours do not make the same mistake. */
const RAYS = 64, DIRS = Array.from({ length: RAYS }, (_, i) => { const y = 1 - (2 * (i + 0.5)) / RAYS, r = Math.sqrt(1 - y * y), a = i * 2.399963; return [r * Math.cos(a), y, r * Math.sin(a)]; });
const FAR = 45, BOUNCE = 0.22; // what a sunlit or grey wall gives back of the light it hides
const WALL = 1.75; // a wall sees half of the ball at most: with nothing in front of it that is all it can get
let seed = 1;
const random = () => { seed = (seed * 48271) % 2147483647; return seed / 2147483647; };

/** Lamps of a model: triangles that hang together, as { at, size (m2) }. */
export function lampsOf(tris) {
  const list = [];
  for (let k = 0; k < tris.length; k += 9) {
    const [a, b, c] = [0, 3, 6].map((o) => [...tris.slice(k + o, k + o + 3)]), u = b.map((v, i) => v - a[i]), w = c.map((v, i) => v - a[i]);
    const size = Math.hypot(u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]) / 2, corners = [a, b, c];
    const near = list.filter((l) => l.corners.some((p) => corners.some((q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) < 0.13)));
    const all = { corners, size };
    for (const l of near) { all.corners = all.corners.concat(l.corners); all.size += l.size; list.splice(list.indexOf(l), 1); }
    list.push(all);
  }
  return list.map(({ corners, size }) => { const lo = [0, 1, 2].map((i) => Math.min(...corners.map((p) => p[i]))), hi = [0, 1, 2].map((i) => Math.max(...corners.map((p) => p[i]))); return { at: lo.map((v, i) => (v + hi[i]) / 2), low: lo[1], size }; });
}
/** Those of them that light a room, by day as well: large ones, and from a place just below hardly any way leads into the open. */
export function roomLamps(lamps, solid) {
  return lamps.map((l) => {
    const from = [l.at[0], l.low - 0.12, l.at[2]];
    let out = 0, inside = 0;
    for (const [dx, dy, dz] of DIRS) if (dy > -0.4) { inside += 1; if (!solid.near(...from, dx, dy, dz, FAR)) out += 1; }
    return { from, shine: Math.sqrt(Math.min(1.5, l.size) / 0.35), open: out / inside };
  }).filter((l) => l.open < 0.25 && l.shine > 0.8);
}

/** One layer of the grid: [up, side, lamps] 0..1 per cell; -1: inside something solid. */
export function lightLayer({ solid, open, ground, lamps = [] }, { nx, nz, x0, y0, z0, cell }, j) {
  const out = new Float32Array(nx * nz * 3);
  seed = 1 + j * 7919;
  for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) {
    const cx = x0 + (i + 0.5) * cell, cy = y0 + (j + 0.5) * cell, cz = z0 + (k + 0.5) * cell, turn = random() * 6.2832, ca = Math.cos(turn), sa = Math.sin(turn);
    let up = 0, wu = 0, side = 0, ws = 0, back = 0;
    for (let r = 0; r < RAYS; r++) {
      const d = DIRS[r], dx = d[0] * ca - d[2] * sa, dy = d[1], dz = d[0] * sa + d[2] * ca;
      const ox = cx + (random() - 0.5) * cell * 0.8, oy = Math.max(ground === null ? -1e9 : ground + 0.02, cy + (random() - 0.5) * cell * 0.8), oz = cz + (random() - 0.5) * cell * 0.8;
      let see = 1;
      const h = solid.near(ox, oy, oz, dx, dy, dz, FAR);
      if (h) { if (h.back) { back += 1; see = 0; } else see = BOUNCE * Math.min(1, h.t / 6) + 0.5 * Math.max(0, h.t / FAR - 0.35); }
      else if (open && (r & 1) && open.near(ox, oy, oz, dx, dy, dz, FAR)) see = BOUNCE; // a grating lets half of it through
      if (dy > 0) { up += see * dy; wu += dy; }
      const s = Math.sqrt(1 - dy * dy);
      side += see * s; ws += s;
    }
    const o = (k * nx + i) * 3;
    if (back > RAYS * 0.3) { out[o] = out[o + 1] = out[o + 2] = -1; continue; }
    out[o] = up / wu;
    out[o + 1] = Math.min(1, (side / ws) * WALL);
    for (const { from, shine } of lamps) { // straight light, and a little that comes from the walls of the room
      const dx = from[0] - cx, dy = from[1] - cy, dz = from[2] - cz, d = Math.hypot(dx, dy, dz);
      if (d > 9 || (d > 0.3 && solid.near(cx, cy, cz, dx / d, dy / d, dz / d, d - 0.05))) continue;
      out[o + 2] += shine * (0.35 + 0.65 * Math.max(0, dy / (d + 0.01))) * (0.9 / (1 + d * d)) * Math.min(1, (9 - d) / 3) + shine * 0.05 * Math.min(1, (9 - d) / 4);
    }
  }
  return out;
}

/** Cells inside solid things take the light of the free cells around them, so that nothing dark leaks through a thin wall. */
export function spread(v, { nx, ny, nz }, rounds = 3) {
  const step = [1, -1, nx, -nx, nx * nz, -nx * nz], n = nx * ny * nz;
  for (let r = 0; r < rounds; r++) {
    const from = v.slice();
    for (let q = 0; q < n; q++) {
      if (from[q * 3] >= 0) continue;
      let a = 0, b = 0, c = 0, m = 0;
      const i = q % nx, k = Math.floor(q / nx) % nz, j = Math.floor(q / (nx * nz)), ok = [i < nx - 1, i > 0, k < nz - 1, k > 0, j < ny - 1, j > 0];
      step.forEach((s, x) => { if (ok[x] && from[(q + s) * 3] >= 0) { a += from[(q + s) * 3]; b += from[(q + s) * 3 + 1]; c += from[(q + s) * 3 + 2]; m += 1; } });
      if (m) { v[q * 3] = a / m; v[q * 3 + 1] = b / m; v[q * 3 + 2] = c / m; }
    }
  }
  for (let q = 0; q < n * 3; q++) if (v[q] < 0) v[q] = 0;
  return v;
}

if (!isMainThread && workerData && workerData.light) {
  const { solid, open, ground, grid, lamps } = workerData, tracer = createTracer(solid), scene = { solid: tracer, open: open.length ? createTracer(open) : null, ground, lamps: roomLamps(lampsOf(lamps), tracer) };
  parentPort.on('message', (j) => { const l = lightLayer(scene, grid, j); parentPort.postMessage({ j, l }, [l.buffer]); });
  parentPort.postMessage({ j: -1 });
}

export async function buildLight({ solid, open, lamps, ground }, grid, threads = Math.max(1, cpus().length - 1)) {
  const all = new Float32Array(grid.nx * grid.ny * grid.nz * 3);
  let next = 0, done = 0;
  await new Promise((resolve, reject) => {
    for (let t = 0; t < threads; t++) {
      const w = new Worker(fileURLToPath(import.meta.url), { workerData: { light: true, solid, open, lamps, ground, grid } });
      w.on('error', reject);
      w.on('message', ({ j, l }) => {
        if (j >= 0) { all.set(l, j * grid.nx * grid.nz * 3); done += 1; }
        if (next < grid.ny) w.postMessage(next++); else w.terminate();
        if (done === grid.ny) resolve();
      });
    }
  });
  return spread(all, grid);
}

if (isMainThread && process.argv[1] === fileURLToPath(import.meta.url)) {
  const nav = await import('./build_nav.mjs'), t0 = Date.now();
  const parts = nav.lightParts('site'), cell = +(process.env.CELL || 0.6), box = [-60, 0, -40, 48, 13.2, 46];
  const grid = { x0: box[0], y0: box[1], z0: box[2], cell, nx: Math.round((box[3] - box[0]) / cell), ny: Math.round((box[4] - box[1]) / cell), nz: Math.round((box[5] - box[2]) / cell) };
  console.log('solid', parts.solid.length / 9, 'open', parts.open.length / 9, grid, Date.now() - t0);
  console.log('room lamps', roomLamps(lampsOf(parts.lamps), createTracer(parts.solid)).map((l) => l.from.map((x) => x.toFixed(1)).join(',') + ' ' + l.shine.toFixed(2) + ' ' + l.open.toFixed(2)).join(' | '));
  const v = await buildLight({ ...parts, ground: 0 }, grid, +(process.env.T || 3));
  const n = grid.nx * grid.ny * grid.nz, rows = [0, 1, 2].map((c) => Uint8Array.from({ length: n }, (_, q) => { const x = Math.min(1, v[q * 3 + c]); return Math.round((c === 2 ? Math.sqrt(x) : x) * STEPS); }));
  const gz = deflateSync(Buffer.from(writeDaylight({ ...grid, min: [grid.x0, grid.y0, grid.z0] }, rows)), { level: 9 });
  writeFileSync(process.env.OUT || '/dev/null', gz);
  console.log('cells', n, 'gz kB', gz.length / 1024, 'ms', Date.now() - t0);
}
