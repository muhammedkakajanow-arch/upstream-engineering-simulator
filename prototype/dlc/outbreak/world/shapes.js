// Shapes made in code: boxes, tubes and quads of many colours, joined into one geometry each.
import * as THREE from 'three';

const SIDES = [
  [[1, 0, 0], [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]]], [[-1, 0, 0], [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]]],
  [[0, 1, 0], [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]]], [[0, -1, 0], [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]]],
  [[0, 0, 1], [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]]], [[0, 0, -1], [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]]],
];

/**
 * box(from, to, colour, { foot }): foot 0..1 darkens the lower edge, a stand-in for the shade of a corner.
 * tube(points, radius, colour): a round bar along the points. metric: pictures per metre, for surfaces with a picture.
 */
export function createShape({ metric = 0 } = {}) {
  const pos = [], nor = [], col = [], uv = [], index = [], c = new THREE.Color();
  const face = (n, corners, color, shade, uvs) => {
    const k = pos.length / 3;
    c.set(color);
    corners.forEach((p, i) => {
      pos.push(...p);
      nor.push(...n);
      const s = shade ? shade(p) : 1;
      col.push(c.r * s, c.g * s, c.b * s);
      uv.push(...(uvs ? uvs[i] : metric ? (Math.abs(n[1]) > 0.5 ? [p[0] * metric, p[2] * metric] : [(Math.abs(n[0]) > 0.5 ? p[2] : p[0]) * metric, p[1] * metric]) : [0, 0]));
    });
    index.push(k, k + 1, k + 2, k, k + 2, k + 3);
  };
  const api = {
    box(a, b, color, { foot = 0, top = b[1] } = {}) {
      const shade = foot ? (p) => 1 - foot * (1 - Math.min(1, (p[1] - a[1]) / Math.max(0.01, top - a[1]))) : null;
      for (const [n, corners] of SIDES) face(n, corners.map((q) => q.map((v, i) => (v ? b[i] : a[i]))), color, shade);
      return api;
    },
    /** radius: a number or one for every point; closed: the ends get a lid. */
    tube(points, radius, color, { sides = 8, closed = true } = {}) {
      const P = points.map((p) => new THREE.Vector3(...p)), first = pos.length / 3, dir = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), q = new THREE.Vector3();
      const r = (i) => (Array.isArray(radius) ? radius[i] : radius);
      c.set(color);
      const put = (p, n) => { pos.push(p.x, p.y, p.z); nor.push(n.x, n.y, n.z); col.push(c.r, c.g, c.b); uv.push(p.x * metric, p.y * metric); };
      P.forEach((p, i) => {
        dir.copy(P[Math.min(i + 1, P.length - 1)]).sub(P[Math.max(i - 1, 0)]).normalize();
        if (!i) a.set(Math.abs(dir.y) > 0.9 ? 1 : 0, Math.abs(dir.y) > 0.9 ? 0 : 1, 0); // carried along, so that the bar does not twist
        a.addScaledVector(dir, -a.dot(dir)).normalize();
        b.crossVectors(dir, a);
        for (let k = 0; k <= sides; k++) { const w = (k / sides) * Math.PI * 2; q.copy(a).multiplyScalar(Math.cos(w)).addScaledVector(b, Math.sin(w)); put(p.clone().addScaledVector(q, r(i)), q); }
      });
      const ring = sides + 1;
      for (let i = 0; i + 1 < P.length; i++) for (let k = 0; k < sides; k++) { const s = first + i * ring + k; index.push(s, s + 1, s + ring, s + 1, s + ring + 1, s + ring); }
      if (closed) for (const [i, sign] of [[0, -1], [P.length - 1, 1]]) {
        const m = pos.length / 3, n = P[i].clone().sub(P[i ? i - 1 : 1]).normalize(), from = first + i * ring;
        put(P[i], n);
        for (let k = 0; k < ring; k++) { q.set(pos[(from + k) * 3], pos[(from + k) * 3 + 1], pos[(from + k) * 3 + 2]); put(q, n); }
        for (let k = 0; k < sides; k++) index.push(m, ...(sign < 0 ? [m + 2 + k, m + 1 + k] : [m + 1 + k, m + 2 + k]));
      }
      return api;
    },
    /** Four corners in any plane, counter-clockwise as one looks at it. */
    quad(q, color, shade = 1) {
      const u = q[1].map((v, i) => v - q[0][i]), w = q[2].map((v, i) => v - q[0][i]), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...n) || 1;
      face(n.map((v) => v / l), q, color, () => shade);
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
