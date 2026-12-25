// Vectors [x, y, z] and rotations [x, y, z, w] for the figures (pure, no three.js).
export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = (a) => Math.hypot(a[0], a[1], a[2]);
export const unit = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const mix = (a, b, k) => a + (b - a) * k;
export const mix3 = (a, b, k) => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const ramp = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export const ONE = [0, 0, 0, 1];
export const qx = (a) => [Math.sin(a / 2), 0, 0, Math.cos(a / 2)];
export const qy = (a) => [0, Math.sin(a / 2), 0, Math.cos(a / 2)];
export const qz = (a) => [0, 0, Math.sin(a / 2), Math.cos(a / 2)];
export const about = (axis, a) => { const s = Math.sin(a / 2); return [axis[0] * s, axis[1] * s, axis[2] * s, Math.cos(a / 2)]; };
export const qmul = (a, b) => [
  a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
];
export const chain = (...q) => q.reduce(qmul);
export const turn = (q, v) => { const t = mul(cross(q, v), 2), u = cross(q, t); return [v[0] + q[3] * t[0] + u[0], v[1] + q[3] * t[1] + u[1], v[2] + q[3] * t[2] + u[2]]; };
export function slerp(a, b, k) {
  let c = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
  const s = c < 0 ? -1 : 1;
  c *= s;
  const w = c > 0.9995 ? [1 - k, k] : [Math.sin((1 - k) * Math.acos(c)) / Math.sqrt(1 - c * c), Math.sin(k * Math.acos(c)) / Math.sqrt(1 - c * c)];
  const q = [0, 1, 2, 3].map((i) => a[i] * w[0] + b[i] * w[1] * s), l = Math.hypot(...q);
  return q.map((v) => v / l);
}
/** b without its part along a, as a unit vector. */
export const across = (a, b) => { const d = unit(a); return unit(sub(b, mul(d, dot(d, b)))); };
/** The rotation that takes direction d0 to d1 and, as far as possible, the side p0 to p1. */
export function aim(d0, p0, d1, p1) {
  const a = unit(d0), b = across(a, p0), c = cross(a, b), x = unit(d1), y = across(x, p1), z = cross(x, y);
  const m = (i, j) => x[i] * a[j] + y[i] * b[j] + z[i] * c[j]; // rows i, columns j
  const t = m(0, 0) + m(1, 1) + m(2, 2);
  if (t > 0) { const s = Math.sqrt(t + 1) * 2; return [(m(2, 1) - m(1, 2)) / s, (m(0, 2) - m(2, 0)) / s, (m(1, 0) - m(0, 1)) / s, s / 4]; }
  if (m(0, 0) > m(1, 1) && m(0, 0) > m(2, 2)) { const s = Math.sqrt(1 + m(0, 0) - m(1, 1) - m(2, 2)) * 2; return [s / 4, (m(0, 1) + m(1, 0)) / s, (m(0, 2) + m(2, 0)) / s, (m(2, 1) - m(1, 2)) / s]; }
  if (m(1, 1) > m(2, 2)) { const s = Math.sqrt(1 + m(1, 1) - m(0, 0) - m(2, 2)) * 2; return [(m(0, 1) + m(1, 0)) / s, s / 4, (m(1, 2) + m(2, 1)) / s, (m(0, 2) - m(2, 0)) / s]; }
  const s = Math.sqrt(1 + m(2, 2) - m(0, 0) - m(1, 1)) * 2;
  return [(m(0, 2) + m(2, 0)) / s, (m(1, 2) + m(2, 1)) / s, s / 4, (m(1, 0) - m(0, 1)) / s];
}
/** Two limbs of lengths a and b from the origin to v, bent towards `pole`: directions of both and the side they bend to. */
export function reach(v, a, b, pole) {
  const far = len(v), l = clamp(far, Math.abs(a - b) + 0.01, (a + b) * 0.9995), d = unit(v), side = across(d, pole);
  const k = (a * a - b * b + l * l) / (2 * l), h = Math.sqrt(Math.max(0, a * a - k * k)), knee = add(mul(d, k), mul(side, h));
  return { first: unit(knee), second: unit(sub(mul(d, l), knee)), side, short: far - l };
}
