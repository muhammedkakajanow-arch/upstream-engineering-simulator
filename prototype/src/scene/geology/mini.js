// Small installations for the geological block, put together from boxes (ROADMAP 1f.4, 1g.7). They are
// drawn several times too large so that they can be seen; the panel says so.
import * as THREE from 'three';

export const PAINT = { yellow: 0xe0a21c, steel: 0x51606e, green: 0x5f7350, white: 0xd9d8d2, blue: 0x2f62a0 };
const v = (x, y, z) => new THREE.Vector3(x, y, z);

/** draw({ bar, box, v }): bar(from, to, width, colour), box(x, y, z, size x, y, z, colour). One draw call. */
export function buildMini(draw) {
  const boxes = [];
  const bar = (p, q, w, color) => { const d = q.clone().sub(p); boxes.push({ p: p.clone().add(q).multiplyScalar(0.5), q: new THREE.Quaternion().setFromUnitVectors(v(0, 1, 0), d.clone().normalize()), s: v(w, d.length(), w), color }); };
  const box = (x, y, z, sx, sy, sz, color) => boxes.push({ p: v(x, y, z), q: new THREE.Quaternion(), s: v(sx, sy, sz), color });
  draw({ bar, box, v });
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ roughness: 0.55, metalness: 0.15 }), boxes.length);
  const m = new THREE.Matrix4(), c = new THREE.Color();
  boxes.forEach((b, i) => { mesh.setMatrixAt(i, m.compose(b.p, b.q, b.s)); mesh.setColorAt(i, c.setHex(b.color)); });
  mesh.frustumCulled = false;
  return mesh;
}

/** The land rig, about six times too large. Origin: middle of the well on the ground. */
export const miniRig = () => buildMini(({ bar, box, v: at }) => {
  const { yellow: Y, steel: S, green: G, white: W, blue: B } = PAINT;
  const f = 0.62, foot = 0.42, head = 0.12, h = 4.4;
  for (const x of [-1, 1]) for (const z of [-1, 1]) { bar(at(x * 0.62, 0, z * 0.55), at(x * 0.62, f, z * 0.55), 0.07, S); bar(at(x * foot, f, z * foot), at(x * head, h, z * head), 0.05, Y); }
  const k = (y) => foot + ((head - foot) * (y - f)) / (h - f);
  for (let i = 0; i < 6; i++) {
    const y0 = f + ((h - f) * i) / 6, y1 = f + ((h - f) * (i + 1)) / 6, a = k(y0), b = k(y1);
    for (const [p, q] of [[[-1, -1], [1, -1]], [[1, -1], [1, 1]], [[1, 1], [-1, 1]], [[-1, 1], [-1, -1]]]) { bar(at(p[0] * a, y0, p[1] * a), at(q[0] * b, y1, q[1] * b), 0.022, Y); bar(at(p[0] * b, y1, p[1] * b), at(q[0] * b, y1, q[1] * b), 0.022, Y); }
  }
  for (const x of [-0.62, 0.62]) { bar(at(x, 0, -0.55), at(x, f, 0.55), 0.035, S); bar(at(x, 0, 0.55), at(x, f, -0.55), 0.035, S); }
  box(0, f, 0, 1.6, 0.06, 1.35, S);
  box(0, h + 0.05, 0, 0.34, 0.1, 0.3, Y);
  box(-0.62, f + 0.2, 0.3, 0.3, 0.34, 0.4, W);
  box(0.66, f + 0.2, -0.3, 0.3, 0.34, 0.5, W);
  bar(at(0, 0.02, 0), at(0, 3.0, 0), 0.035, 0x39414a);
  box(0, 2.95, 0, 0.16, 0.4, 0.16, B);
  for (let i = 0; i < 3; i++) box(-2.1 - i * 1.15, 0.17, 0.8, 1.05, 0.3, 0.42, G);
  for (let i = 0; i < 2; i++) { box(-2.2 - i * 1.2, 0.14, 1.6, 0.7, 0.24, 0.3, B); box(-1.8 - i * 1.2, 0.16, 1.6, 0.16, 0.3, 0.2, 0xa52a20); }
  for (let i = 0; i < 4; i++) box(-2.0 - i * 0.7, 0.2, -1.0, 0.55, 0.36, 0.3, i ? Y : W);
  for (let i = 0; i < 8; i++) bar(at(1.6 + i * 0.07, 0.12, 0.4), at(1.6 + i * 0.07, 0.12, 2.0), 0.035, 0x454d57);
  bar(at(0.9, f, 0.9), at(1.8, 0.1, 1.0), 0.09, Y);
});
