// Lines of sight through the committed models, for tools/view_hints.mjs and the tests: a small bounding
// volume tree over triangles (Float32Array, 9 numbers each).
export function createRayScene(tris) {
  const n = tris.length / 9, order = new Uint32Array(n), mid = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { order[i] = i; for (let a = 0; a < 3; a++) mid[i * 3 + a] = (tris[i * 9 + a] + tris[i * 9 + 3 + a] + tris[i * 9 + 6 + a]) / 3; }
  const box = [], kids = []; // per node: six bounds; [left, right] or [start, -count - 1]
  const build = (from, to) => {
    const id = kids.length / 2, b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity], m = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
    kids.push(0, 0);
    for (let k = from; k < to; k++) for (let a = 0; a < 3; a++) {
      const t = order[k], c = mid[t * 3 + a];
      for (let v = 0; v < 3; v++) { const x = tris[t * 9 + v * 3 + a]; if (x < b[a]) b[a] = x; if (x > b[a + 3]) b[a + 3] = x; }
      if (c < m[a]) m[a] = c;
      if (c > m[a + 3]) m[a + 3] = c;
    }
    box.push(...b);
    const size = [0, 1, 2].map((a) => m[a + 3] - m[a]), axis = size.indexOf(Math.max(...size)), cut = (m[axis] + m[axis + 3]) / 2;
    let i = from, j = to;
    if (to - from > 6 && size[axis] > 1e-6) while (i < j) { if (mid[order[i] * 3 + axis] < cut) i += 1; else { j -= 1; const s = order[i]; order[i] = order[j]; order[j] = s; } }
    if (i === from || i === to) { kids[id * 2] = from; kids[id * 2 + 1] = from - to - 1; return id; }
    kids[id * 2] = build(from, i);
    kids[id * 2 + 1] = build(i, to);
    return id;
  };
  build(0, n);
  const B = Float32Array.from(box), K = Int32Array.from(kids), stack = new Int32Array(128);
  /** Is there a triangle on the way from o along d (unit vector) before the distance far? */
  function blocked(ox, oy, oz, dx, dy, dz, far, near = 0.02) {
    const ix = 1 / (dx || 1e-12), iy = 1 / (dy || 1e-12), iz = 1 / (dz || 1e-12);
    let top = 0;
    stack[top++] = 0;
    while (top) {
      const q = stack[--top], b = q * 6;
      let a = (B[b] - ox) * ix, c = (B[b + 3] - ox) * ix, t0 = Math.min(a, c), t1 = Math.max(a, c);
      a = (B[b + 1] - oy) * iy; c = (B[b + 4] - oy) * iy; t0 = Math.max(t0, Math.min(a, c)); t1 = Math.min(t1, Math.max(a, c));
      a = (B[b + 2] - oz) * iz; c = (B[b + 5] - oz) * iz; t0 = Math.max(t0, Math.min(a, c)); t1 = Math.min(t1, Math.max(a, c));
      if (t1 < Math.max(t0, 0) - 1e-6 || t0 > far) continue;
      const l = K[q * 2], r = K[q * 2 + 1];
      if (r >= 0) { stack[top++] = l; stack[top++] = r; continue; }
      for (let k = l; k < l - r - 1; k++) {
        const t = order[k] * 9, e1x = tris[t + 3] - tris[t], e1y = tris[t + 4] - tris[t + 1], e1z = tris[t + 5] - tris[t + 2], e2x = tris[t + 6] - tris[t], e2y = tris[t + 7] - tris[t + 1], e2z = tris[t + 8] - tris[t + 2];
        const px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x, det = e1x * px + e1y * py + e1z * pz;
        if (Math.abs(det) < 1e-10) continue;
        const f = 1 / det, sx = ox - tris[t], sy = oy - tris[t + 1], sz = oz - tris[t + 2], u = (sx * px + sy * py + sz * pz) * f;
        if (u < 0 || u > 1) continue;
        const qx = sy * e1z - sz * e1y, qy = sz * e1x - sx * e1z, qz = sx * e1y - sy * e1x, v = (dx * qx + dy * qy + dz * qz) * f;
        if (v < 0 || u + v > 1) continue;
        const w = (e2x * qx + e2y * qy + e2z * qz) * f;
        if (w > near && w < far) return true;
      }
    }
    return false;
  }
  return { count: n, blocked };
}

/** Points spread over the surface of what lies inside a box: [[x, y, z, nx, ny, nz], …], always the same ones. */
export function surfacePoints(tris, [lo, hi], wanted = 160) {
  const inside = [], sum = [0];
  for (let t = 0; t < tris.length; t += 9) {
    let ok = true;
    for (let a = 0; a < 3 && ok; a++) { const c = (tris[t + a] + tris[t + 3 + a] + tris[t + 6 + a]) / 3; ok = c >= lo[a] - 0.02 && c <= hi[a] + 0.02; }
    if (!ok) continue;
    const e = [0, 1, 2].map((a) => tris[t + 3 + a] - tris[t + a]), f = [0, 1, 2].map((a) => tris[t + 6 + a] - tris[t + a]);
    const n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]], area = Math.hypot(...n);
    if (area < 1e-7) continue;
    inside.push([t, n.map((v) => v / area)]);
    sum.push(sum[sum.length - 1] + area);
  }
  const all = sum[sum.length - 1], out = [];
  let seed = 7;
  const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let k = 0, i = 0; k < wanted && inside.length; k++) {
    const at = ((k + 0.5) / wanted) * all;
    while (sum[i + 1] < at) i += 1;
    const [t, n] = inside[i];
    let u = random(), v = random();
    if (u + v > 1) { u = 1 - u; v = 1 - v; }
    out.push([...[0, 1, 2].map((a) => tris[t + a] + (tris[t + 3 + a] - tris[t + a]) * u + (tris[t + 6 + a] - tris[t + a]) * v), ...n]);
  }
  return out;
}

/** How much of the surface can be seen from a point: 0 … 1, sides that face away do not count. */
export function seen(scene, points, [x, y, z]) {
  let sum = 0;
  for (const p of points) {
    const dx = p[0] - x, dy = p[1] - y, dz = p[2] - z, far = Math.hypot(dx, dy, dz) || 1e-6;
    const facing = Math.abs(dx * p[3] + dy * p[4] + dz * p[5]) / far;
    if (facing > 0.05 && !scene.blocked(x, y, z, dx / far, dy / far, dz / far, far - 0.03)) sum += facing;
  }
  return sum / points.length;
}
