// Walkable-surface grid for exploring the site on foot (ROADMAP 1d.1). Pure logic: no DOM,
// no three.js.
//
// buildNavGrid() turns a triangle soup of the site into "floors": for every grid cell the
// heights a person can stand on (horizontal-enough top faces with free headroom), shrunk by
// the body radius and limited to what can be reached on foot from the start point. Stairs,
// decks, the drill floor and the V-door ramp come out of the geometry itself; nothing is
// marked by hand. It runs offline in tools/build_nav.mjs; the app only loads the result.
//
// Presentation only and ILLUSTRATIVE (Class C): this is a game navigation aid, not an access,
// egress or safety assessment of any real layout.

export const NAV_DEFAULTS = {
  cell: 0.15, // m
  minX: -60, maxX: 60, minZ: -44, maxZ: 52, // the pad
  stepUp: 0.42, // highest step taken without climbing
  stepDown: 0.62,
  headroom: 1.75,
  maxSlopeCos: 0.64, // about 50 degrees: steeper faces are obstacles, not floors
  mergeGap: 0.03,
  minFloor: -0.5, // floors below this height are left out (rooms in the hull of a rig lie lower)
};

const NAV_MAGIC = 0x4e415631; // 'NAV1'

function clipPoly(poly, axis, value, keepGreater) {
  // Sutherland-Hodgman against the plane coordinate[axis] = value; poly is a flat [x, y, z, ...]
  const out = [];
  const n = poly.length / 3;
  for (let i = 0; i < n; i++) {
    const a = i * 3;
    const b = ((i + 1) % n) * 3;
    const da = keepGreater ? poly[a + axis] - value : value - poly[a + axis];
    const db = keepGreater ? poly[b + axis] - value : value - poly[b + axis];
    if (da >= 0) out.push(poly[a], poly[a + 1], poly[a + 2]);
    if ((da > 0 && db < 0) || (da < 0 && db > 0)) {
      const t = da / (da - db);
      out.push(poly[a] + (poly[b] - poly[a]) * t, poly[a + 1] + (poly[b + 1] - poly[a + 1]) * t, poly[a + 2] + (poly[b + 2] - poly[a + 2]) * t);
    }
  }
  return out;
}

/**
 * triangles: Float32Array / array, 9 numbers per triangle (world coordinates, m).
 * opts.ground: (x, z) => boolean, true where the flat pad (y = 0) exists.
 * opts.start: [x, z] on the ground or main deck (y = 0), seed of the reachable region; opts.seeds: more of them, [x, y, z].
 */
export function buildNavGrid(triangles, opts = {}) {
  const o = { ...NAV_DEFAULTS, ...opts };
  const nx = Math.round((o.maxX - o.minX) / o.cell);
  const nz = Math.round((o.maxZ - o.minZ) / o.cell);
  const spans = new Array(nx * nz); // per cell: flat [min, max, walkable, ...]
  const add = (c, lo, hi, walk) => (spans[c] || (spans[c] = [])).push(lo, hi, walk ? 1 : 0);

  for (let t = 0; t + 8 < triangles.length; t += 9) {
    const T = triangles;
    const minX = Math.min(T[t], T[t + 3], T[t + 6]), maxX = Math.max(T[t], T[t + 3], T[t + 6]);
    const minZ = Math.min(T[t + 2], T[t + 5], T[t + 8]), maxZ = Math.max(T[t + 2], T[t + 5], T[t + 8]);
    if (maxX < o.minX || minX > o.maxX || maxZ < o.minZ || minZ > o.maxZ) continue;
    const ux = T[t + 3] - T[t], uy = T[t + 4] - T[t + 1], uz = T[t + 5] - T[t + 2];
    const vx = T[t + 6] - T[t], vy = T[t + 7] - T[t + 1], vz = T[t + 8] - T[t + 2];
    const px = uy * vz - uz * vy, py = uz * vx - ux * vz, pz = ux * vy - uy * vx;
    const len = Math.hypot(px, py, pz);
    if (len < 1e-12) continue;
    const walk = py / len >= o.maxSlopeCos;
    const i0 = Math.max(0, Math.floor((minX - o.minX) / o.cell)), i1 = Math.min(nx - 1, Math.floor((maxX - o.minX) / o.cell));
    const j0 = Math.max(0, Math.floor((minZ - o.minZ) / o.cell)), j1 = Math.min(nz - 1, Math.floor((maxZ - o.minZ) / o.cell));
    const tri = [T[t], T[t + 1], T[t + 2], T[t + 3], T[t + 4], T[t + 5], T[t + 6], T[t + 7], T[t + 8]];
    for (let j = j0; j <= j1; j++) {
      const z = o.minZ + j * o.cell;
      let row = tri;
      if (j1 > j0) row = clipPoly(clipPoly(tri, 2, z, true), 2, z + o.cell, false);
      if (row.length < 9) continue;
      for (let i = i0; i <= i1; i++) {
        const x = o.minX + i * o.cell;
        let p = row;
        if (i1 > i0) p = clipPoly(clipPoly(row, 0, x, true), 0, x + o.cell, false);
        if (p.length < 9) continue;
        let lo = Infinity, hi = -Infinity;
        for (let k = 1; k < p.length; k += 3) { if (p[k] < lo) lo = p[k]; if (p[k] > hi) hi = p[k]; }
        add(j * nx + i, lo, hi, walk);
      }
    }
  }

  // floors per cell: tops of merged solid spans with free headroom above
  const floors = new Array(nx * nz);
  for (let j = 0; j < nz; j++) {
    for (let i = 0; i < nx; i++) {
      const c = j * nx + i;
      const raw = spans[c] || [];
      if (!o.ground || o.ground(o.minX + (i + 0.5) * o.cell, o.minZ + (j + 0.5) * o.cell)) raw.push(-0.2, 0, 1);
      if (raw.length === 0) continue;
      const list = [];
      for (let k = 0; k < raw.length; k += 3) list.push([raw[k], raw[k + 1], raw[k + 2]]);
      list.sort((a, b) => a[0] - b[0]);
      const merged = [];
      for (const s of list) {
        const m = merged[merged.length - 1];
        if (m && s[0] <= m[1] + o.mergeGap) {
          if (s[1] > m[1] + 0.02) { m[1] = s[1]; m[2] = s[2]; } else if (s[1] >= m[1] - 0.02) { m[1] = Math.max(m[1], s[1]); m[2] = m[2] || s[2]; }
        } else merged.push([...s]);
      }
      const f = [];
      merged.forEach((m, k) => {
        const next = merged[k + 1];
        if (m[2] && m[1] > o.minFloor && (!next || next[0] - m[1] >= o.headroom)) f.push(m[1]);
      });
      if (f.length) floors[c] = f;
    }
  }

  const linked = (y, list) => {
    if (!list) return -1;
    let best = -1;
    let bd = Infinity;
    list.forEach((h, k) => {
      const d = h - y;
      if (d <= o.stepUp + 1e-6 && d >= -o.stepDown - 1e-6 && Math.abs(d) < bd) { bd = Math.abs(d); best = k; }
    });
    return best;
  };
  // shrink by about the body radius: every neighbour cell must carry a floor within a step
  const N8 = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]];
  const RING2 = [[-2, 0], [2, 0], [0, -2], [0, 2], [-2, -1], [-2, 1], [2, -1], [2, 1], [-1, -2], [1, -2], [-1, 2], [1, 2]];
  const safe = new Array(nx * nz);
  for (let j = 2; j < nz - 2; j++) {
    for (let i = 2; i < nx - 2; i++) {
      const c = j * nx + i;
      if (!floors[c]) continue;
      // more room on the ground, less on narrow stairs and walkways
      const keep = floors[c].filter((y) => [...N8, ...(Math.abs(y) < 0.6 ? RING2 : [])].every(([dx, dz]) => linked(y, floors[c + dz * nx + dx]) >= 0));
      if (keep.length) safe[c] = keep;
    }
  }
  // flood fill from the start on the ground
  const start = o.start || [0, 0];
  const si = Math.floor((start[0] - o.minX) / o.cell), sj = Math.floor((start[1] - o.minZ) / o.cell);
  const reached = new Array(nx * nz);
  const queue = [];
  const visit = (c, k) => {
    const r = reached[c] || (reached[c] = safe[c].map(() => false));
    if (r[k]) return;
    r[k] = true;
    queue.push(c, k);
  };
  const s0 = sj * nx + si;
  if (!safe[s0]) throw new Error('nav: the start point is not walkable');
  const near = (c, h) => safe[c].reduce((best, y, k) => (Math.abs(y - h) < Math.abs(safe[c][best] - h) ? k : best), 0);
  visit(s0, near(s0, 0));
  // floors nobody reaches on foot: the landing of a ladder (./ladders.js)
  for (const [x, y, z] of o.seeds || []) {
    const c = Math.floor((z - o.minZ) / o.cell) * nx + Math.floor((x - o.minX) / o.cell);
    if (!safe[c] || Math.abs(safe[c][near(c, y)] - y) > 0.2) throw new Error(`nav: no floor at ${x}, ${y}, ${z}`);
    visit(c, near(c, y));
  }
  for (let q = 0; q < queue.length; q += 2) {
    const c = queue[q];
    const y = safe[c][queue[q + 1]];
    for (const [dx, dz] of N8) {
      const n = c + dz * nx + dx;
      const k = linked(y, safe[n]);
      if (k >= 0) visit(n, k);
    }
  }
  const ground = new Uint8Array(Math.ceil((nx * nz) / 8));
  // open: free ground connected to the start, before shrinking by the body radius; used for
  // contact shading and the mini-map (the inside of a closed container is not open ground)
  const open = new Uint8Array(ground.length);
  const isGround = (c) => Boolean(floors[c]) && floors[c].some((y) => Math.abs(y) < 0.12);
  const stack = [s0];
  open[s0 >> 3] |= 1 << (s0 & 7);
  while (stack.length) {
    const c = stack.pop();
    const i = c % nx;
    for (const n of [i > 0 ? c - 1 : -1, i < nx - 1 ? c + 1 : -1, c - nx, c + nx]) {
      if (n < 0 || n >= nx * nz || open[n >> 3] & (1 << (n & 7)) || !isGround(n)) continue;
      open[n >> 3] |= 1 << (n & 7);
      stack.push(n);
    }
  }
  const idx = [];
  const hs = [];
  for (let c = 0; c < nx * nz; c++) {
    if (!reached[c]) continue;
    safe[c].forEach((y, k) => {
      if (!reached[c][k]) return;
      if (Math.abs(y) < 0.03) ground[c >> 3] |= 1 << (c & 7);
      else { idx.push(c); hs.push(Math.round(y * 100)); }
    });
  }
  return { nx, nz, cell: o.cell, minX: o.minX, minZ: o.minZ, ground, open, index: Uint32Array.from(idx), height: Int16Array.from(hs) };
}

export function encodeNavGrid(g) {
  const head = 40;
  const gLen = Math.ceil(g.ground.length / 4) * 4;
  const buf = new ArrayBuffer(head + gLen * 2 + g.index.length * 4 + g.height.length * 2);
  const v = new DataView(buf);
  [NAV_MAGIC, 1, g.nx, g.nz, g.ground.length, g.index.length].forEach((x, i) => v.setUint32(i * 4, x, true));
  [g.cell, g.minX, g.minZ].forEach((x, i) => v.setFloat32(24 + i * 4, x, true));
  new Uint8Array(buf, head, g.ground.length).set(g.ground);
  new Uint8Array(buf, head + gLen, g.open.length).set(g.open);
  for (let i = 0; i < g.index.length; i++) v.setUint32(head + gLen * 2 + i * 4, g.index[i], true);
  const h0 = head + gLen * 2 + g.index.length * 4;
  for (let i = 0; i < g.height.length; i++) v.setInt16(h0 + i * 2, g.height[i], true);
  return buf;
}

export function decodeNavGrid(buf) {
  const v = new DataView(buf);
  if (buf.byteLength < 40 || v.getUint32(0, true) !== NAV_MAGIC || v.getUint32(4, true) !== 1) throw new Error('nav: unknown file format');
  const [nx, nz, gl, n] = [8, 12, 16, 20].map((p) => v.getUint32(p, true));
  const gLen = Math.ceil(gl / 4) * 4;
  if (buf.byteLength !== 40 + gLen * 2 + n * 6) throw new Error('nav: file is truncated');
  const index = new Uint32Array(n);
  const height = new Int16Array(n);
  for (let i = 0; i < n; i++) {
    index[i] = v.getUint32(40 + gLen * 2 + i * 4, true);
    height[i] = v.getInt16(40 + gLen * 2 + n * 4 + i * 2, true);
  }
  const f = [24, 28, 32].map((p) => v.getFloat32(p, true));
  return { nx, nz, cell: Math.round(f[0] * 1000) / 1000, minX: f[1], minZ: f[2], ground: new Uint8Array(buf.slice(40, 40 + gl)), open: new Uint8Array(buf.slice(40 + gLen, 40 + gLen + gl)), index, height };
}

/**
 * Floor under (x, z) that can be reached from height y in one step, or null.
 * Of several candidates the one closest to y wins.
 */
export function floorAt(g, x, z, y, up = NAV_DEFAULTS.stepUp, down = NAV_DEFAULTS.stepDown) {
  const i = Math.floor((x - g.minX) / g.cell), j = Math.floor((z - g.minZ) / g.cell);
  if (i < 0 || j < 0 || i >= g.nx || j >= g.nz) return g.outside ? g.outside(x, z, y, up, down) : null; // beyond the grid: the open field, if the world has one (1k)
  const c = j * g.nx + i;
  let best = null;
  const test = (h) => {
    const d = h - y;
    if (d <= up + 1e-3 && d >= -down - 1e-3 && (best === null || Math.abs(d) < Math.abs(best - y))) best = h;
  };
  if (g.ground[c >> 3] & (1 << (c & 7))) test(0);
  let lo = 0, hi = g.index.length;
  while (lo < hi) { const m = (lo + hi) >> 1; if (g.index[m] < c) lo = m + 1; else hi = m; }
  for (; lo < g.index.length && g.index[lo] === c; lo++) test(g.height[lo] / 100);
  return best;
}

/** True where the pad is free of equipment at ground level (no body radius taken off). */
export function openGround(g, x, z) {
  const i = Math.floor((x - g.minX) / g.cell), j = Math.floor((z - g.minZ) / g.cell);
  if (i < 0 || j < 0 || i >= g.nx || j >= g.nz) return false;
  const c = j * g.nx + i;
  return Boolean(g.open[c >> 3] & (1 << (c & 7)));
}

/** Nearest standable point to (x, z) at about height y, searched in growing rings, or null. */
export function nearestFloor(g, x, z, y, maxRadius = 6, tol = 1.2) {
  for (let r = 0; r <= maxRadius; r += g.cell) {
    const n = Math.max(1, Math.ceil((2 * Math.PI * r) / g.cell));
    for (let k = 0; k < n; k++) {
      const a = (2 * Math.PI * k) / n;
      const px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
      const h = floorAt(g, px, pz, y, tol, tol);
      if (h !== null) return [px, h, pz];
    }
  }
  return null;
}

/**
 * Where to stand and look at a box: [x, y, z] beside it on the floor at height y, on the side that is
 * nearest to `from` (x, z), or on the box itself when there is no floor around it; null when there is
 * none within reach either.
 */
export function standBeside(g, bounds, y, from) {
  const [lo, hi] = bounds, cx = (lo[0] + hi[0]) / 2, cz = (lo[2] + hi[2]) / 2;
  const r = Math.hypot(hi[0] - lo[0], hi[2] - lo[2]) / 2 + 2.2;
  const hx = Math.min((hi[0] - lo[0]) / 2 + 2.4, r), hz = Math.min((hi[2] - lo[2]) / 2 + 2.4, r);
  let best = null;
  for (let k = 0; k < 24; k++) {
    const a = (k / 24) * Math.PI * 2, x = cx + Math.sin(a) * hx, z = cz + Math.cos(a) * hz;
    const floor = floorAt(g, x, z, y);
    if (floor === null) continue;
    const cost = Math.hypot(x - from[0], z - from[1]);
    if (!best || cost < best.cost) best = { at: [x, floor, z], cost };
  }
  return best ? best.at : nearestFloor(g, cx, cz, y, 14);
}
