// The walking grid of a floor made of straight walls, and doors in any grid (pure logic). The format is
// that of the simulator's grids, so its walking works here unchanged.

const RADIUS = 0.22;
export const doorWidth = (d) => d.w || 1.1;
/** The side into which a leaf swings: rooms, never the corridor. 1: towards greater numbers. */
export const swingOf = (d) => d.swing || (d.side === 'x' && d.zone !== 'deck' ? 1 : -1);

/** plan: { floor, walls, boxes }; doors: the doors of this zone; gaps: open passages { at, side, w }. */
export function makeFloor({ floor, walls, boxes }, doors, cell = 0.1) {
  const minX = floor.x[0] - 0.5, minZ = floor.z[0] - 0.5;
  const nx = Math.ceil((floor.x[1] + 0.5 - minX) / cell), nz = Math.ceil((floor.z[1] + 0.5 - minZ) / cell);
  const blocks = boxes.filter((b) => (b.y || 0) < 1.7).map((b) => [b.x[0] - RADIUS, b.x[1] + RADIUS, b.z[0] - RADIUS, b.z[1] + RADIUS]);
  const half = 0.06 + RADIUS; // half a wall and the body
  const inWall = (x, z) => walls.some(([axis, at, a, b]) => {
    const along = axis === 'x' ? x : z, across = axis === 'x' ? z : x;
    if (Math.abs(across - at) > half || along < a - half || along > b + half) return false;
    // a door leaves an opening, a little narrower than the door because of the body
    return !doors.some((d) => d.side === axis && Math.abs((axis === 'x' ? d.at[1] : d.at[0]) - at) < 0.1 && Math.abs(along - (axis === 'x' ? d.at[0] : d.at[1])) < doorWidth(d) / 2 - RADIUS * 0.75);
  });
  const index = [], height = [];
  for (let j = 0; j < nz; j++) {
    for (let i = 0; i < nx; i++) {
      const x = minX + (i + 0.5) * cell, z = minZ + (j + 0.5) * cell;
      if (x < floor.x[0] + half || x > floor.x[1] - half || z < floor.z[0] + half || z > floor.z[1] - half) continue;
      if (inWall(x, z) || blocks.some((b) => x > b[0] && x < b[1] && z > b[2] && z < b[3])) continue;
      index.push(j * nx + i);
      height.push(Math.round(floor.y * 100));
    }
  }
  const none = new Uint8Array(Math.ceil((nx * nz) / 8));
  return { nx, nz, cell, minX, minZ, ground: none, open: none, index: Uint32Array.from(index), height: Int16Array.from(height) };
}

/** The box in which nobody can stand because of something there: [[x, y, z], [x, y, z]] made larger by the body. */
export const solidBox = ([a, b], [ax, az] = [0, 0]) => ({ x: [a[0] - RADIUS + ax, b[0] + RADIUS + ax], z: [a[2] - RADIUS + az, b[2] + RADIUS + az], y: [a[1] - 1.75, b[1] - 0.05] });
/** The same grid without the cells that lie in one of the boxes { x: [a, b], z: [a, b], y: [a, b] }. */
export function without(grid, boxes) {
  if (!boxes.length) return grid;
  const keep = [];
  for (let k = 0; k < grid.index.length; k++) {
    const c = grid.index[k], x = grid.minX + ((c % grid.nx) + 0.5) * grid.cell, z = grid.minZ + (Math.floor(c / grid.nx) + 0.5) * grid.cell, y = grid.height[k] / 100;
    if (!boxes.some((b) => x > b.x[0] && x < b.x[1] && z > b.z[0] && z < b.z[1] && y > b.y[0] && y < b.y[1])) keep.push(k);
  }
  // the lowest deck (height 0) is kept as one bit for every cell
  let { ground } = grid;
  for (const b of boxes) {
    if (!ground || b.y[0] >= 0 || b.y[1] <= 0) continue;
    if (ground === grid.ground) ground = ground.slice();
    const span = ([lo, hi], min, n) => [Math.max(0, Math.ceil((lo - min) / grid.cell - 0.5)), Math.min(n - 1, Math.floor((hi - min) / grid.cell - 0.5))], [i0, i1] = span(b.x, grid.minX, grid.nx), [j0, j1] = span(b.z, grid.minZ, grid.nz);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const c = j * grid.nx + i; ground[c >> 3] &= ~(1 << (c & 7)); }
  }
  return { ...grid, ground, index: Uint32Array.from(keep, (k) => grid.index[k]), height: Int16Array.from(keep, (k) => grid.height[k]) };
}
/**
 * The same grid with more floor: places that one reaches only by a ladder. floors: { y, x: [a, b], z: [a, b] }
 * or { y, at: [x, z], ring: [inner, outer] }; the body needs RADIUS to every edge.
 */
export function withFloors(grid, floors) {
  if (!floors.length) return grid;
  const add = [];
  for (const f of floors) {
    const [x0, x1] = f.ring ? [f.at[0] - f.ring[1], f.at[0] + f.ring[1]] : f.x, [z0, z1] = f.ring ? [f.at[1] - f.ring[1], f.at[1] + f.ring[1]] : f.z;
    for (let j = Math.max(0, Math.floor((z0 - grid.minZ) / grid.cell)); j <= Math.min(grid.nz - 1, (z1 - grid.minZ) / grid.cell); j++) for (let i = Math.max(0, Math.floor((x0 - grid.minX) / grid.cell)); i <= Math.min(grid.nx - 1, (x1 - grid.minX) / grid.cell); i++) {
      const x = grid.minX + (i + 0.5) * grid.cell, z = grid.minZ + (j + 0.5) * grid.cell, r = f.ring && Math.hypot(x - f.at[0], z - f.at[1]);
      if (f.ring ? r > f.ring[0] + RADIUS && r < f.ring[1] - RADIUS : x > x0 + RADIUS && x < x1 - RADIUS && z > z0 + RADIUS && z < z1 - RADIUS) add.push([j * grid.nx + i, Math.round(f.y * 100)]);
    }
  }
  const all = [...add, ...Array.from(grid.index, (c, k) => [c, grid.height[k]])].sort((a, b) => a[0] - b[0] || a[1] - b[1]); // the grid is searched by cell
  return { ...grid, index: Uint32Array.from(all, (a) => a[0]), height: Int16Array.from(all, (a) => a[1]) };
}
/** Does one of the boxes [[x, y, z], [x, y, z]], made larger by `room`, lie between a and b? */
export function blocked(boxes, a, b, room = 0) {
  return boxes.some(([p, q]) => {
    let t0 = 0, t1 = 1;
    for (let k = 0; k < 3; k++) {
      const d = b[k] - a[k], lo = p[k] - room, hi = q[k] + room;
      if (Math.abs(d) < 1e-9) { if (a[k] < lo || a[k] > hi) return false; continue; }
      const u = (lo - a[k]) / d, v = (hi - a[k]) / d;
      t0 = Math.max(t0, Math.min(u, v));
      t1 = Math.min(t1, Math.max(u, v));
      if (t0 > t1) return false;
    }
    return true;
  });
}
/** What the ladders take out of the grid: the rungs, and the opening of a hatch that is open. */
export function ladderBoxes(ladders, isOpen, shift = [0, 0]) {
  const out = [];
  for (const l of ladders) {
    const [x, y, z] = [l.foot[0] + shift[0], l.foot[1], l.foot[2] + shift[1]], along = Math.abs(l.out[0]) > 0.5;
    const box = (a, b, w, lo, hi) => (along ? { x: [x + Math.min(a * l.out[0], b * l.out[0]), x + Math.max(a * l.out[0], b * l.out[0])], z: [z - w, z + w], y: [lo, hi] } : { x: [x - w, x + w], z: [z + Math.min(a * l.out[1], b * l.out[1]), z + Math.max(a * l.out[1], b * l.out[1])], y: [lo, hi] });
    out.push(box(-0.2, 0.24, 0.42, y - 0.1, y + 0.1));
    if (l.hatch && isOpen(l)) out.push(box(-0.24, l.hatch.deep + 0.2, l.hatch.wide / 2 + 0.2, l.top - 0.1, l.top + 0.1));
  }
  return out;
}
/** What a closed door takes out of the grid; shift: where the middle of the platform lies in the grid. */
export function doorBox(d, shift = [0, 0]) {
  const w = doorWidth(d) / 2 + 0.15, y = d.y === undefined ? 7 : d.y, x = d.at[0] + shift[0], z = d.at[1] + shift[1];
  return { x: d.side === 'x' ? [x - w, x + w] : [x - 0.16, x + 0.16], z: d.side === 'x' ? [z - 0.16, z + 0.16] : [z - w, z + w], y: [y - 0.4, y + 0.6] };
}
