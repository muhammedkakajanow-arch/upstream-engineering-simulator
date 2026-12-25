// Shortest way on a walking grid (a helper of the tests: the bot that plays the episode walks along it).
import { floorAt } from '../host.js';

export function route(grid, from, to, near = 0.5) {
  const { cell, minX, minZ, nx } = grid;
  const at = (i, j) => [minX + (i + 0.5) * cell, minZ + (j + 0.5) * cell];
  const cellOf = (x, z) => [Math.floor((x - minX) / cell), Math.floor((z - minZ) / cell)];
  const start = floorAt(grid, from[0], from[2], from[1], 1, 1);
  if (start === null) return null;
  const [si, sj] = cellOf(from[0], from[2]);
  const key = (i, j, y) => (j * nx + i) * 512 + Math.round((y + 25) * 5);
  const nodes = [{ i: si, j: sj, y: start, prev: -1 }], seen = new Set([key(si, sj, start)]);
  for (let q = 0; q < nodes.length; q++) {
    const n = nodes[q], [x, z] = at(n.i, n.j);
    if (Math.hypot(x - to[0], z - to[2]) <= near && Math.abs(n.y - to[1]) < 1) {
      const way = [];
      for (let k = q; k >= 0; k = nodes[k].prev) way.unshift([...at(nodes[k].i, nodes[k].j), nodes[k].y]);
      return way.map(([a, b, y]) => [a, y, b]);
    }
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const i = n.i + di, j = n.j + dj, [a, b] = at(i, j), y = floorAt(grid, a, b, n.y);
      if (y === null || (di && dj && (floorAt(grid, a, z, n.y) === null || floorAt(grid, x, b, n.y) === null))) continue;
      const k = key(i, j, y);
      if (seen.has(k)) continue;
      seen.add(k);
      nodes.push({ i, j, y, prev: q });
    }
  }
  return null;
}
export const lengthOf = (way) => way.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - way[i][0], p[1] - way[i][1], p[2] - way[i][2]), 0);
