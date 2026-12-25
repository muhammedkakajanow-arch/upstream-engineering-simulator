// Openings in the models of the platform, for the game's own copy only: cutHole() takes a box out of the
// surfaces it meets. Triangles that cross the edge are divided there; the files are not changed.
import * as THREE from 'three';

/** Divides a polygon at coordinate[axis] = value. Vertices: [x, y, z, ...]. Returns [smaller side, greater side]. */
function divide(poly, axis, value) {
  const low = [], high = [];
  poly.forEach((a, i) => {
    const b = poly[(i + 1) % poly.length], da = a[axis] - value, db = b[axis] - value;
    if (da <= 0) low.push(a);
    if (da >= 0) high.push(a);
    if ((da < 0 && db > 0) || (da > 0 && db < 0)) { const t = da / (da - db), m = a.map((v, k) => v + (b[k] - v) * t); low.push(m); high.push(m); }
  });
  return [low, high];
}
/** What is left of a polygon outside the box [[x, y, z], [x, y, z]], as polygons. */
export function outside(poly, [lo, hi]) {
  const out = [];
  let rest = poly;
  for (let axis = 0; axis < 3 && rest.length > 2; axis++) {
    for (const [value, keep] of [[lo[axis], 1], [hi[axis], 0]]) {
      const sides = divide(rest, axis, value);
      if (sides[1 - keep].length > 2) out.push(sides[1 - keep]);
      rest = sides[keep];
      if (rest.length < 3) break;
    }
  }
  return out;
}

/** meshes: with untransformed geometry in the coordinates of the box. Returns how many triangles were cut. */
export function cutHole(meshes, box) {
  let count = 0;
  for (const mesh of meshes) {
    const g = mesh.geometry, names = Object.keys(g.attributes), P = g.attributes.position, keep = [], parts = [];
    const index = g.index.array, hit = (t) => [0, 1, 2].every((a) => { const v = [0, 1, 2].map((k) => P.getComponent(index[t + k], a)); return Math.min(...v) < box[1][a] && Math.max(...v) > box[0][a]; });
    // position first, then everything else in the order of the names
    const order = ['position', ...names.filter((n) => n !== 'position')], vertex = (i) => order.flatMap((n) => Array.from({ length: g.attributes[n].itemSize }, (_, k) => g.attributes[n].getComponent(i, k)));
    for (let t = 0; t < index.length; t += 3) if (hit(t)) parts.push(...outside([0, 1, 2].map((k) => vertex(index[t + k])), box)); else keep.push(index[t], index[t + 1], index[t + 2]);
    if (keep.length === index.length) continue;
    count += (index.length - keep.length) / 3;
    const added = new THREE.BufferGeometry(), rows = parts.flat();
    let at = 0;
    for (const n of order) { const size = g.attributes[n].itemSize, from = at; added.setAttribute(n, new THREE.Float32BufferAttribute(rows.flatMap((r) => r.slice(from, from + size)), size)); at += size; }
    const tri = [];
    let first = 0;
    for (const p of parts) { for (let k = 1; k + 1 < p.length; k++) tri.push(first, first + k, first + k + 1); first += p.length; }
    added.setIndex(tri);
    g.setIndex(new THREE.BufferAttribute(index.constructor.from(keep), 1));
    const piece = new THREE.Mesh(added, mesh.material);
    Object.assign(piece, { name: mesh.name + '_edge', castShadow: mesh.castShadow, receiveShadow: mesh.receiveShadow });
    mesh.add(piece);
  }
  return count;
}
