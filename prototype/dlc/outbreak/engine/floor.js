// The walking grid of a floor made of straight walls, and doors in any grid (pure logic). The format is
// that of the simulator's grids, so its walking works here unchanged.

const RADIUS = 0.22;
export const doorWidth = (d) => d.w || 1.1;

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

/** The same grid without the cells that lie in one of the boxes { x: [a, b], z: [a, b], y: [a, b] }. */
export function without(grid, boxes) {
  if (!boxes.length) return grid;
  const keep = [];
  for (let k = 0; k < grid.index.length; k++) {
    const c = grid.index[k], x = grid.minX + ((c % grid.nx) + 0.5) * grid.cell, z = grid.minZ + (Math.floor(c / grid.nx) + 0.5) * grid.cell, y = grid.height[k] / 100;
    if (!boxes.some((b) => x > b.x[0] && x < b.x[1] && z > b.z[0] && z < b.z[1] && y > b.y[0] && y < b.y[1])) keep.push(k);
  }
  return { ...grid, index: Uint32Array.from(keep, (k) => grid.index[k]), height: Int16Array.from(keep, (k) => grid.height[k]) };
}
/** What a closed door takes out of the grid; shift: where the middle of the platform lies in the grid. */
export function doorBox(d, shift = [0, 0]) {
  const w = doorWidth(d) / 2 + 0.15, y = d.y === undefined ? 7 : d.y, x = d.at[0] + shift[0], z = d.at[1] + shift[1];
  return { x: d.side === 'x' ? [x - w, x + w] : [x - 0.16, x + 0.16], z: d.side === 'x' ? [z - 0.16, z + 0.16] : [z - w, z + w], y: [y - 0.4, y + 0.6] };
}
