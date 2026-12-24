// Choosing equipment with a ray and framing it with the camera (ROADMAP 1d.1). Pure logic.

/** Entry distance of a ray into an axis-aligned box, or null. o, d: [x, y, z]; b: [[min], [max]]. */
export function rayBox(o, d, b) {
  let t0 = 0, t1 = Infinity;
  for (let i = 0; i < 3; i++) {
    if (Math.abs(d[i]) < 1e-9) { if (o[i] < b[0][i] || o[i] > b[1][i]) return null; continue; }
    let a = (b[0][i] - o[i]) / d[i], c = (b[1][i] - o[i]) / d[i];
    if (a > c) [a, c] = [c, a];
    t0 = Math.max(t0, a);
    t1 = Math.min(t1, c);
    if (t0 > t1) return null;
  }
  return t0;
}

export const boxVolume = (b) => (b[1][0] - b[0][0]) * (b[1][1] - b[0][1]) * (b[1][2] - b[0][2]);
export function overlapShare(inner, outer) {
  let v = 1;
  for (let i = 0; i < 3; i++) v *= Math.max(0, Math.min(inner[1][i], outer[1][i]) - Math.max(inner[0][i], outer[0][i]));
  return v / Math.max(1e-9, boxVolume(inner));
}

/**
 * The item a tap means: the first box along the ray, or a smaller box nested in it that the
 * ray also hits (the mast box contains the top drive and the drill string).
 * pad widens thin boxes a little so that fingers can hit them.
 */
export function pickItem(items, o, d, pad = 0.15) {
  const hits = [];
  for (const it of items) {
    const b = [it.bounds[0].map((v) => v - pad), it.bounds[1].map((v) => v + pad)];
    const t = rayBox(o, d, b);
    if (t !== null) hits.push({ it, t });
  }
  if (!hits.length) return null;
  hits.sort((a, b) => a.t - b.t);
  let best = hits[0];
  for (const h of hits.slice(1)) if (overlapShare(h.it.bounds, best.it.bounds) > 0.5 && boxVolume(h.it.bounds) < boxVolume(best.it.bounds)) best = h;
  return { item: best.it, distance: best.t };
}

/**
 * Camera pose that shows a box: { pos, target, dist }.
 * vfov, hfov: visible angles of the free screen area (radians). azimuth: current camera
 * azimuth around the target (0 = from +z). blockers: boxes that may hide the target; the
 * least hidden of several directions close to the current one is taken. hint: a fixed direction
 * { az, el, dist?, wide?, max? } from views.js; wide < 1 moves closer to flat, wide objects, max is
 * the farthest place from which nothing stands in between (m). low: height of ground or sea.
 */
export function frameBox(bounds, { vfov, hfov, azimuth = 0.7, blockers = [], minDist = 7, maxDist = 130, dist = null, target = null, elevations = [0.42, 0.62, 0.3], hint = null, low = 0 }) {
  const c = target || bounds[0].map((v, i) => (v + bounds[1][i]) / 2);
  const r = Math.hypot(...bounds[0].map((v, i) => bounds[1][i] - v)) / 2;
  if (hint && hint.near) minDist = 2.4; // detailed machines may fill the picture
  const D = dist || Math.min(maxDist, Math.max(minDist, (r / Math.sin(Math.min(vfov, hfov) / 2)) * 0.95));
  if (hint) {
    const L = Math.min(dist || hint.dist || D * (hint.wide || 1), hint.max || Infinity);
    const pos = [c[0] + Math.sin(hint.az) * Math.cos(hint.el) * L, c[1] + Math.sin(hint.el) * L, c[2] + Math.cos(hint.az) * Math.cos(hint.el) * L];
    return { cost: 0, pos: [pos[0], Math.max(hint.floor === undefined ? low + 1.5 : hint.floor, pos[1]), pos[2]], target: [...c], dist: L };
  }
  let best = null;
  for (const el of elevations) {
    for (let k = 0; k < 16; k++) {
      const az = azimuth + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * (Math.PI / 8);
      const dir = [Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)];
      const pos = c.map((v, i) => v + dir[i] * D);
      if (pos[1] < low + 1.6) pos[1] = low + 1.6;
      let cost = Math.ceil(k / 2) * 0.11 + elevations.indexOf(el) * 0.22;
      const toC = c.map((v, i) => v - pos[i]);
      const len = Math.hypot(...toC);
      const d = toC.map((v) => v / len);
      for (const b of blockers) {
        if (overlapShare(bounds, b) > 0.6) continue; // the box around the target itself
        const t = rayBox(pos, d, b);
        if (t !== null && t < len - 0.3) cost += t < 0.01 ? 3 : 1;
      }
      if (!best || cost < best.cost - 1e-6) best = { cost, pos, target: [...c], dist: D };
    }
  }
  return best;
}
