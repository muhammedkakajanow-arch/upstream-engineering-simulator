// Grey shapes (ROADMAP D2): boxes and quads of many colours, joined into one geometry each.
import * as THREE from 'three';

const SIDES = [
  [[1, 0, 0], [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]]], [[-1, 0, 0], [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]]],
  [[0, 1, 0], [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]]], [[0, -1, 0], [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]]],
  [[0, 0, 1], [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]]], [[0, 0, -1], [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]]],
];

/** box(from, to, colour, { foot }): foot 0..1 darkens the lower edge, a stand-in for the shade of a corner. */
export function createShape() {
  const pos = [], nor = [], col = [], uv = [], index = [], c = new THREE.Color();
  const face = (n, corners, color, shade, uvs) => {
    const k = pos.length / 3;
    c.set(color);
    corners.forEach((p, i) => {
      pos.push(...p);
      nor.push(...n);
      const s = shade ? shade(p) : 1;
      col.push(c.r * s, c.g * s, c.b * s);
      uv.push(...(uvs ? uvs[i] : [0, 0]));
    });
    index.push(k, k + 1, k + 2, k, k + 2, k + 3);
  };
  const api = {
    box(a, b, color, { foot = 0, top = b[1] } = {}) {
      const shade = foot ? (p) => 1 - foot * (1 - Math.min(1, (p[1] - a[1]) / Math.max(0.01, top - a[1]))) : null;
      for (const [n, corners] of SIDES) face(n, corners.map((q) => q.map((v, i) => (v ? b[i] : a[i]))), color, shade);
      return api;
    },
    /** A picture on a wall. at: middle; w, h; n: 'x+', 'x-', 'z+', 'z-' (where it looks to); rect: [u0, v0, u1, v1]. */
    sign(at, w, h, n, rect, color = 0xffffff) {
      const [ux, uz] = { 'x+': [0, -1], 'x-': [0, 1], 'z+': [1, 0], 'z-': [-1, 0] }[n], norm = { 'x+': [1, 0, 0], 'x-': [-1, 0, 0], 'z+': [0, 0, 1], 'z-': [0, 0, -1] }[n];
      const p = (s, t) => [at[0] + ux * s * w / 2, at[1] + t * h / 2, at[2] + uz * s * w / 2], [u0, v0, u1, v1] = rect;
      face(norm, [p(-1, -1), p(1, -1), p(1, 1), p(-1, 1)], color, null, [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]);
      return api;
    },
    build() {
      const g = new THREE.BufferGeometry();
      for (const [name, list, n] of [['position', pos, 3], ['normal', nor, 3], ['color', col, 3], ['uv', uv, 2]]) g.setAttribute(name, new THREE.Float32BufferAttribute(list, n));
      g.setIndex(index);
      g.computeBoundingSphere();
      return g;
    },
  };
  return api;
}

/** A sheet of labels drawn with the letters of the device. rows: [{ text, back, ink, size }] */
export function createLabels(rows, { width = 512, row = 64 } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = 2 ** Math.ceil(Math.log2(Math.max(1, rows.length) * row));
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  const draw = (list) => {
    const g = canvas.getContext('2d');
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    list.forEach((r, i) => {
      g.fillStyle = r.back || '#e8e6df';
      g.fillRect(0, i * row, width, row);
      let size = r.size || 38;
      do { g.font = `600 ${size}px system-ui, Roboto, sans-serif`; size -= 2; } while (g.measureText(r.text).width > width - 28 && size > 14);
      g.fillStyle = r.ink || '#1c2830';
      g.fillText(r.text, width / 2, (i + 0.54) * row);
    });
    texture.needsUpdate = true;
  };
  draw(rows);
  return { texture, draw, rect: (i) => [0.004, 1 - ((i + 0.98) * row) / canvas.height, 0.996, 1 - ((i + 0.02) * row) / canvas.height], aspect: width / row };
}
