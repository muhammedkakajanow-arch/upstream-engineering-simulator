// Marker buoys and far-away silhouettes (ROADMAP 1g.2): they give the open sea a scale. The buoys
// ride on the same waves as the sea; the first one hangs on a chain with depth marks. Shapes are our
// own; colours and marks are ILLUSTRATIVE (Class C), not a buoyage system.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { surfaceAt } from './waves.js';
import { seabedAt } from './seabed.js';
import { BUOYS, DEPTH_MARKS, SEA_LEVEL, SEABED } from './layout.js';

/** One mesh from many parts. */
const join = (parts) => mergeGeometries(parts.map((g) => { const f = g.index ? g.toNonIndexed() : g; f.deleteAttribute('uv'); return f; }));
const tube = (r0, r1, h, x, y, z, n = 16) => new THREE.CylinderGeometry(r1, r0, h, n).translate(x, y, z);
const bar = (a, b, r, n = 6) => {
  const A = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(A);
  return new THREE.CylinderGeometry(r, r, d.length(), n).translate(0, d.length() / 2, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())).translate(...a);
};
const paint = (g, r, gr, b) => { g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).map((_, i) => [r, gr, b][i % 3]), 3)); return g; };

function buoyGeometry(kind) {
  const yellow = [0.72, 0.45, 0.03], dark = [0.05, 0.055, 0.06], red = [0.5, 0.045, 0.03], glass = [0.75, 0.72, 0.6];
  const body = new THREE.LatheGeometry([[0.01, -1.15], [0.8, -1.1], [1.25, -0.75], [1.34, -0.1], [1.34, 0.32], [1.26, 0.42], [0.42, 0.62], [0.01, 0.64]].map(([x, y]) => new THREE.Vector2(x, y)), 28);
  const parts = [paint(body, ...(kind === 'can' ? red : yellow)), paint(new THREE.TorusGeometry(1.36, 0.09, 8, 28).rotateX(Math.PI / 2).translate(0, 0.12, 0), ...dark)];
  const top = 3.7;
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + (i * Math.PI) / 2, p = (r, y, o = 0) => [Math.cos(a + o) * r, y, Math.sin(a + o) * r];
    parts.push(paint(bar(p(0.78, 0.5), p(0.3, top), 0.045), ...yellow));
    for (const [y0, y1] of [[0.6, 1.7], [1.7, 2.8]]) { const r = (y) => 0.78 - ((y - 0.5) / (top - 0.5)) * 0.48; parts.push(paint(bar(p(r(y0), y0), p(r(y1), y1, Math.PI / 2), 0.022), ...yellow), paint(bar(p(r(y1), y1), p(r(y1), y1, Math.PI / 2), 0.026), ...yellow)); }
  }
  parts.push(paint(tube(0.36, 0.36, 0.06, 0, top, 0), ...dark), paint(tube(0.11, 0.09, 0.3, 0, top + 0.18, 0), ...glass), paint(tube(0.12, 0.03, 0.08, 0, top + 0.37, 0), ...dark));
  // day mark: two crossed bars, or a drum
  if (kind === 'can') parts.push(paint(tube(0.3, 0.3, 0.55, 0, top - 0.85, 0), ...red));
  else for (const s of [-1, 1]) parts.push(paint(bar([-0.34 * s, top + 0.5, 0], [0.34 * s, top + 1.18, 0], 0.045), ...yellow));
  return join(parts);
}

/** Chain from the buoy to its sinker, with a plate every ten metres. */
function chainGeometry(x, z) {
  const parts = [], bed = seabedAt(x, z), top = SEA_LEVEL - 1.1;
  const link = new THREE.TorusGeometry(0.17, 0.045, 5, 9).scale(0.72, 1.25, 1);
  for (let y = top, i = 0; y > bed + 0.9; y -= 0.34, i++) parts.push(paint(link.clone().rotateY(i % 2 ? Math.PI / 2 : 0).translate(0, y, 0), 0.1, 0.09, 0.075));
  parts.push(paint(new THREE.BoxGeometry(2.2, 1.1, 2.2).translate(0, bed + 0.45, 0), 0.32, 0.31, 0.28));
  for (const m of DEPTH_MARKS.slice(1, -1)) parts.push(paint(tube(0.62, 0.62, 0.12, 0, SEA_LEVEL - m, 0, 24), 0.72, 0.45, 0.03));
  return join(parts).translate(x, 0, z);
}

/** Ships and an installation at the horizon; from two kilometres only their outline counts. */
function farGeometry() {
  const parts = [];
  const box = (w, h, d, x, y, z) => parts.push(new THREE.BoxGeometry(w, h, d).translate(x, y, z));
  const hull = (x, z, k, turn) => {
    const n = parts.length, s = new THREE.Shape([[-88, 0], [80, 0], [100, 17], [66, 13], [-88, 13]].map(([a, b]) => new THREE.Vector2(a, b)));
    parts.push(new THREE.ExtrudeGeometry(s, { depth: 26, bevelEnabled: false }).translate(0, 0, -13));
    box(17, 24, 24, -72, 24, 0); box(9, 6, 28, -68, 34, 0); box(5, 12, 7, -80, 40, 0); box(1, 12, 1, 60, 20, 0);
    for (let i = 0; i < 5; i++) box(18, 4 + (i % 3) * 3, 22, -42 + i * 21, 14, 0);
    for (const p of parts.slice(n)) p.scale(k, k, k).rotateY(turn).translate(x, SEA_LEVEL - 3, z);
  };
  hull(-820, -1180, 1, 0.3); hull(1240, -760, 0.8, 1.9); hull(-1420, 520, 0.7, -0.5);
  // a production platform on legs
  const n = parts.length;
  for (const x of [-26, 26]) for (const z of [-16, 16]) box(4, 40, 4, x, 10, z);
  box(72, 7, 44, 0, 32, 0); box(66, 5, 40, 0, 44, 0); box(18, 14, 30, -24, 53, 0); box(12, 10, 12, 8, 51, 4); box(5, 62, 5, 22, 74, 0); box(1.6, 1.6, 46, 34, 58, -40);
  for (const p of parts.slice(n)) p.translate(560, SEA_LEVEL, -1330);
  return join(parts);
}

export function createSurroundings({ detail }) {
  const group = new THREE.Group(), below = new THREE.Group();
  group.name = 'surroundings';
  below.name = 'chain';
  const mat = new THREE.MeshStandardMaterial({ name: 'Buoy', vertexColors: true, roughness: 0.55, metalness: 0.1 });
  const shapes = {}, floats = [], bulb = new THREE.SphereGeometry(0.17, 10, 8);
  let dark = 0;
  for (const [x, z, kind] of BUOYS) {
    const mesh = new THREE.Mesh(shapes[kind] || (shapes[kind] = buoyGeometry(kind)), mat);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.position.set(x, SEA_LEVEL, z);
    group.add(mesh);
    const lamp = new THREE.Mesh(bulb, new THREE.MeshBasicMaterial({ name: 'Buoy_Lamp', color: 0x000000, toneMapped: false }));
    lamp.position.y = 3.98;
    mesh.add(lamp);
    floats.push({ mesh, lamp, x, z, turn: x, color: kind === 'can' ? [1, 0.16, 0.08] : [1, 0.86, 0.5] });
  }
  const chain = new THREE.Mesh(chainGeometry(...BUOYS[0]), new THREE.MeshStandardMaterial({ name: 'Buoy_Chain', vertexColors: true, roughness: 0.8, metalness: 0.2 }));
  chain.receiveShadow = true;
  below.add(chain);
  if (detail) {
    const far = new THREE.Mesh(farGeometry(), new THREE.MeshStandardMaterial({ name: 'Far', color: 0x4d565c, roughness: 0.9 }));
    far.userData.noShadow = true;
    group.add(far);
  }
  return {
    group, below,
    /** Text marks of the underwater view: [x, y, z] and the depth in metres. */
    marks: DEPTH_MARKS.map((d, i) => ({ at: [BUOYS[0][0], (i === DEPTH_MARKS.length - 1 ? SEABED + 1.6 : SEA_LEVEL - d), BUOYS[0][1]], depth: d, end: i === 0 ? 'top' : i === DEPTH_MARKS.length - 1 ? 'bed' : null })),
    applyTime(s) { dark = s.lamps; },
    update(t) {
      for (const f of floats) {
        const on = dark > 0.2 && (t * 0.32 + f.turn * 0.13) % 1 < 0.22 ? 1 : 0.12; // a slow flash, each buoy at its own time
        f.lamp.material.color.setRGB(...f.color.map((c) => c * on));
        const s = surfaceAt(f.x, f.z, t);
        f.mesh.position.y = SEA_LEVEL + s.y * 0.92;
        f.mesh.rotation.set(s.sz * 1.3 + Math.sin(t * 0.9 + f.turn) * 0.03, f.turn, -s.sx * 1.3 + Math.sin(t * 1.1 + f.turn) * 0.03);
      }
    },
  };
}
