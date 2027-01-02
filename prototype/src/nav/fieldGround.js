// Where one can walk and drive on the open field beyond the rig pad (ROADMAP 1l). The rig pad has its own walk grid
// (./navGrid.js); off it the ground is the terrain, and until 1l nothing there blocked the way. This grid covers the
// production pad and the well service base: every triangle of the scenery there that stands in the body's height
// band (above the knee, below the head) marks the cells under it, and the marks are widened by the body's radius.
// Fences, tanks, cabins, walls, racks and the machines standing there then block the walker and the pickup, while
// kerbs, mats, slabs, painted lines and roofs overhead do not. Built from the models as loaded, so what blocks is
// what one sees; the moving parts (the units of a job, the workover floor) are redrawn when they move.
//
// Deterministic for a given scene. No physics: a footprint of the scenery, good to a cell (0.2 m).
import { PERSON } from './bodies.js';

/** The area it covers: the production pad, the base and their surroundings (x, z in metres). */
export const FIELD_AREA = { minX: -182, maxX: -86, minZ: -30, maxZ: 122 };
export const FIELD_CELL = 0.2;
/** Height band (m above the ground under the triangle) in which scenery blocks. */
export const BAND = [0.3, 1.95];

/** Cells whose centre is within r of a marked cell: offsets for the widening. */
function disc(r, cell) {
  const n = Math.ceil(r / cell), out = [];
  for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) if (Math.hypot(i, j) * cell <= r + cell * 0.5) out.push([i, j]);
  return out;
}

/**
 * heightAt(x, z): the ground. layers: named lists of roots (three.js objects) from which solids are taken; skip(o)
 * leaves an object and its children out. refresh(name) redraws one layer (its objects moved).
 */
export function createFieldGround({ heightAt, area = FIELD_AREA, cell = FIELD_CELL, band = BAND, radius = PERSON.r }) {
  const nx = Math.ceil((area.maxX - area.minX) / cell), nz = Math.ceil((area.maxZ - area.minZ) / cell);
  const layers = new Map(); // name -> { roots, skip, core: Uint8Array | null }
  let solid = null; // widened union of all layers
  const kernel = disc(radius, cell);
  const stats = { triangles: 0, cells: 0, builds: 0 };

  function inArea(x, z) { return x >= area.minX && z >= area.minZ && x < area.maxX && z < area.maxZ; }

  /** Mark the cells under one triangle (its plan view, conservatively: every cell it touches). */
  function markTriangle(core, ax, az, bx, bz, cx, cz) {
    const z0 = Math.min(az, bz, cz), z1 = Math.max(az, bz, cz);
    let j0 = Math.floor((z0 - area.minZ) / cell), j1 = Math.floor((z1 - area.minZ) / cell);
    if (j1 < 0 || j0 >= nz) return;
    j0 = Math.max(0, j0); j1 = Math.min(nz - 1, j1);
    const P = [[ax, az], [bx, bz], [cx, cz]];
    for (let j = j0; j <= j1; j++) {
      const s0 = area.minZ + j * cell, s1 = s0 + cell;
      let lo = Infinity, hi = -Infinity;
      for (let k = 0; k < 3; k++) {
        const [px, pz] = P[k], [qx, qz] = P[(k + 1) % 3];
        if (pz >= s0 && pz <= s1) { lo = Math.min(lo, px); hi = Math.max(hi, px); }
        if (pz !== qz) for (const s of [s0, s1]) {
          const t = (s - pz) / (qz - pz);
          if (t >= 0 && t <= 1) { const x = px + (qx - px) * t; lo = Math.min(lo, x); hi = Math.max(hi, x); }
        }
      }
      if (lo > hi) continue;
      let i0 = Math.floor((lo - area.minX) / cell), i1 = Math.floor((hi - area.minX) / cell);
      if (i1 < 0 || i0 >= nx) continue;
      i0 = Math.max(0, i0); i1 = Math.min(nx - 1, i1);
      core.fill(1, j * nx + i0, j * nx + i1 + 1);
    }
  }

  function rasterize(layer) {
    const core = new Uint8Array(nx * nz);
    const v = [0, 0, 0, 0, 0, 0, 0, 0, 0];
    const e = (m, pos, k, o) => { // world position of vertex k into v[o..o+2]
      const x = pos.getX(k), y = pos.getY(k), z = pos.getZ(k), el = m.elements;
      v[o] = el[0] * x + el[4] * y + el[8] * z + el[12];
      v[o + 1] = el[1] * x + el[5] * y + el[9] * z + el[13];
      v[o + 2] = el[2] * x + el[6] * y + el[10] * z + el[14];
    };
    const meshes = [];
    const walk = (o, m) => {
      if (!o.visible || (layer.skip && layer.skip(o)) || (o.userData && o.userData.noCollide)) return;
      if (o.isMesh && o.geometry && o.geometry.attributes.position) meshes.push(o);
      for (const c of o.children) walk(c, m);
    };
    for (const r of layer.roots()) if (r) { r.updateMatrixWorld(true); walk(r); }
    const tmp = new (meshes[0] ? meshes[0].matrixWorld.constructor : Object)();
    for (const mesh of meshes) {
      const g = mesh.geometry, pos = g.attributes.position, index = g.index;
      const n = index ? index.count : pos.count;
      const count = mesh.isInstancedMesh ? mesh.count : 1;
      for (let inst = 0; inst < count; inst++) {
        let m = mesh.matrixWorld;
        if (mesh.isInstancedMesh) { mesh.getMatrixAt(inst, tmp); tmp.premultiply(mesh.matrixWorld); m = tmp; }
        for (let t = 0; t + 2 < n; t += 3) {
          e(m, pos, index ? index.getX(t) : t, 0);
          e(m, pos, index ? index.getX(t + 1) : t + 1, 3);
          e(m, pos, index ? index.getX(t + 2) : t + 2, 6);
          const cxm = (v[0] + v[3] + v[6]) / 3, czm = (v[2] + v[5] + v[8]) / 3;
          if (!inArea(cxm, czm) && !inArea(v[0], v[2]) && !inArea(v[3], v[5]) && !inArea(v[6], v[8])) continue;
          const ground = heightAt(cxm, czm);
          const y0 = Math.min(v[1], v[4], v[7]) - ground, y1 = Math.max(v[1], v[4], v[7]) - ground;
          if (y1 < band[0] || y0 > band[1]) continue;
          stats.triangles++;
          markTriangle(core, v[0], v[2], v[3], v[5], v[6], v[8]);
        }
      }
    }
    layer.core = core;
  }

  function combine() {
    const union = new Uint8Array(nx * nz);
    for (const l of layers.values()) if (l.core) for (let c = 0; c < union.length; c++) union[c] |= l.core[c];
    fillInside(union);
    const out = new Uint8Array(nx * nz);
    let cells = 0;
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      if (!union[j * nx + i]) continue;
      for (const [di, dj] of kernel) {
        const a = i + di, b = j + dj;
        if (a >= 0 && b >= 0 && a < nx && b < nz && !out[b * nx + a]) { out[b * nx + a] = 1; cells++; }
      }
    }
    solid = out;
    stats.cells = cells;
    stats.builds++;
  }

  /** The inside of closed outlines (a tank, a truck, a fenced pump) is taken too: what the open ground outside the area
   * cannot reach, going between the marked cells, is filled. */
  function fillInside(core) {
    const seen = new Uint8Array(nx * nz), stack = [];
    const push = (c) => { if (!seen[c] && !core[c]) { seen[c] = 1; stack.push(c); } };
    for (let i = 0; i < nx; i++) { push(i); push((nz - 1) * nx + i); }
    for (let j = 0; j < nz; j++) { push(j * nx); push(j * nx + nx - 1); }
    while (stack.length) {
      const c = stack.pop(), i = c % nx;
      if (i > 0) push(c - 1);
      if (i < nx - 1) push(c + 1);
      if (c >= nx) push(c - nx);
      if (c < nx * (nz - 1)) push(c + nx);
    }
    for (let c = 0; c < core.length; c++) if (!seen[c]) core[c] = 1;
  }

  /** Is (x, z) taken by scenery (for a walker of radius `radius`)? */
  function blocked(x, z) {
    if (!solid || !inArea(x, z)) return false;
    return solid[Math.floor((z - area.minZ) / cell) * nx + Math.floor((x - area.minX) / cell)] === 1;
  }

  return {
    area, cell, nx, nz, stats,
    /** Add a layer: roots() gives the objects now (called on every redraw), skip(o) leaves some out. */
    layer(name, roots, skip = null) { layers.set(name, { roots, skip, core: null }); },
    /** Redraw the named layers (all when none is given) and the union. */
    build(...names) {
      for (const [name, l] of layers) if (!names.length || names.includes(name)) rasterize(l);
      combine();
    },
    blocked,
    get ready() { return solid !== null; },
  };
}
