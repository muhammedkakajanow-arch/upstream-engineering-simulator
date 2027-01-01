// Where the onshore production area lies (ROADMAP 1i): a second gravel pad west of the drilling site, its road, and
// the gathering line that leaves it towards the edge of the world. Plain data, shared by ./terrain.js, ./production.js,
// the catalogue and the tests. The same numbers are in tools/blender/build_production.py (WELLS, PAD, EXPORT).
// ILLUSTRATIVE (Class C): positions and distances are chosen for a believable small wellsite, not taken from a rule.

/** Gravel pad of the production area (m, three.js: x east, z south). The drilling pad ends at x = -60. */
export const PROD_PAD = { minX: -147, maxX: -94, minZ: -22, maxZ: 42 };
/** Wellhead axes of the three producing wells [x, y, z]. */
export const WELLS = { srp: [-132, 0, -10], esp: [-132, 0, 8], jet: [-132, 0, 26] };
/** Centre line of the road from the pad gate to the field road (joins it at its point [-90, 150]). */
export const PROD_ROAD = [[-114, 41], [-114, 62], [-111, 98], [-101, 132], [-90, 150]];
/**
 * The gathering line from the manifold outlet to the north, beyond what one can reach: on low supports over the
 * ground, turning with the land. It ends under the horizon, "to the gathering station", which is not drawn.
 */
export const GATHERING = [[-100, -22], [-100, -40], [-104, -80], [-122, -150], [-160, -260], [-214, -420], [-270, -620], [-320, -860], [-350, -1040]];
/** Poles of the overhead line from the field line along the road to the terminal pole of the substation. */
export const SPUR_POLES = [[-84, 136], [-96, 104], [-101, 72], [-103, 50], [-118.5, 38.2]];

/** Distance in the plane from (x, z) to a polyline [[x, z], ...]. */
export function lineDistance(pts, x, z) {
  let best = Infinity;
  for (let i = 1; i < pts.length; i++) {
    const [ax, az] = pts[i - 1], [bx, bz] = pts[i];
    const dx = bx - ax, dz = bz - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t));
  }
  return best;
}
/** Is (x, z) on the production pad (with a margin)? */
export const onProdPad = (x, z, m = 0) => x > PROD_PAD.minX - m && x < PROD_PAD.maxX + m && z > PROD_PAD.minZ - m && z < PROD_PAD.maxZ + m;
