// The light of the air: a coarse grid in every room, for what moves and for small things (pure logic). Every point holds
// for each of the four kinds of lamps how much light comes and from where: 4 × 4 bytes. All rooms lie side by side in
// one picture, which has LEVELS heights. tools/place/bake.py fills it, place/shader.js reads it.
export const LEVELS = 4, CELL = 0.6, EDGE = 0.14;

/** A room may have a floor of its own ({ y, height }). For every room: number of points nx, nz, the place at, row of its first point in the picture, first point and distance of points. */
export function grids(rooms, floor) {
  const list = rooms.map((r) => {
    const f = r.floor || floor;
    const span = ([a, b]) => { const n = Math.max(2, Math.round((b - a - 2 * EDGE) / CELL) + 1); return [n, a + 0.06 + EDGE, (b - a - 0.12 - 2 * EDGE) / (n - 1)]; }, [nx, x0, dx] = span(r.x), [nz, z0, dz] = span(r.z);
    return { nx, nz, at: 0, row: 0, x0, dx, z0, dz, y0: f.y + 0.2, dy: (f.height - 0.4) / (LEVELS - 1) };
  });
  // columns as high as the longest room, an empty row and column between two rooms
  const high = Math.max(...list.map((g) => g.nz)), columns = [];
  for (const g of [...list].sort((a, b) => b.nz - a.nz || b.nx - a.nx)) {
    let c = columns.find((k) => k.z + g.nz <= high);
    if (!c) columns.push(c = { at: columns.length ? columns[columns.length - 1].at + columns[columns.length - 1].w + 1 : 0, w: 0, z: 0 });
    if (c.w < g.nx) { if (c !== columns[columns.length - 1] && c.w) { columns.push(c = { at: columns[columns.length - 1].at + columns[columns.length - 1].w + 1, w: 0, z: 0 }); } c.w = g.nx; }
    g.at = c.at;
    g.row = c.z;
    c.z += g.nz + 1;
  }
  return list;
}
/** Size of the picture: width, height, depth = levels × 4 kinds of value. */
export const volumeSize = (g) => ({ width: Math.max(...g.map((r) => r.at + r.nx)), height: Math.max(...g.map((r) => r.row + r.nz)), depth: LEVELS * 4 });
