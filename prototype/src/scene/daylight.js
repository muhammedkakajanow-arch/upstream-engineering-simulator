// Daylight worked out before (ROADMAP 1h.9): a small block of numbers over the installation says for points in the air how
// much of the open sky and of the bright surroundings they see (tools/build_light.mjs). Every material that is patched by
// ./worldFx.js dims the light from all around by it: darker under a floor, between tanks and in a house, for people and
// loads that move there as well. One read of the block per pixel, no light and no picture more to draw.
// ILLUSTRATIVE (Class C): it makes the picture believable, it is no lighting calculation.
import * as THREE from 'three';

const MARK = 0x4c594144; // 'DAYL'
export const STEPS = 20; // so many degrees of light
/** Header of 12 numbers (Float32), then for all cells what a level surface gets, what an upright one gets, the root of what comes from lamps, and whether it is a room; each number as the difference to the one before. */
export function readDaylight(buf) {
  const head = new Float32Array(buf, 4, 11), v = new DataView(buf);
  if (v.getUint32(0, true) !== MARK) throw new Error('daylight: not such a file');
  const [nx, ny, nz, x, y, z, cell] = head, n = nx * ny * nz, from = new Uint8Array(buf, 48, n * 4), data = new Uint8Array(n * 4);
  for (let c = 0; c < 4; c++) for (let q = 0, v = 0; q < n; q++) {
    v = (v + from[c * n + q]) & 255;
    data[q * 4 + c] = Math.round((v / STEPS) * 255);
  }
  return { nx, ny, nz, min: [x, y, z], cell, data };
}
/** The other way round, for the tool: rows: four times 0..STEPS per cell. */
export function writeDaylight({ nx, ny, nz, min, cell }, rows) {
  const n = nx * ny * nz, buf = new ArrayBuffer(48 + n * 4);
  new DataView(buf).setUint32(0, MARK, true);
  new Float32Array(buf, 4, 11).set([nx, ny, nz, ...min, cell]);
  rows.forEach((v, k) => new Uint8Array(buf, 48 + k * n, n).set(v.map((x, q) => (x - (q ? v[q - 1] : 0)) & 255)));
  return buf;
}
/** { up, side, lamps, room } 0..1 at a point, as the shader reads it (for the tests); outside the block all is open. */
export function daylightAt(d, x, y, z) {
  const p = [x, y, z].map((v, a) => (v - d.min[a]) / d.cell - 0.5), size = [d.nx, d.ny, d.nz], out = [0, 0, 0, 0];
  if (p.some((v, a) => v < -0.5 || v > size[a] - 0.5)) return { up: 1, side: 1, lamps: 0, room: 0 };
  const lo = p.map(Math.floor);
  for (let c = 0; c < 8; c++) {
    let w = 1;
    const at = [0, 1, 2].map((a) => { const k = (c >> a) & 1, f = p[a] - lo[a]; w *= k ? f : 1 - f; return Math.max(0, Math.min(size[a] - 1, lo[a] + k)); }), q = (at[1] * d.nz + at[2]) * d.nx + at[0];
    out.forEach((_, c) => { out[c] += (w * d.data[q * 4 + c]) / 255; });
  }
  return { up: out[0], side: out[1], lamps: out[2] ** 2, room: out[3] };
}
/** How far the eyes open at a point: 1 in the open, up to 1.5 where it is dark. night 0..1: then they are open everywhere; supply: 0 with the electric light switched off. */
export function eyesAt(d, [x, y, z], night = 0, supply = 1) {
  const l = daylightAt(d, x - d.at[0], y - d.at[1], z - d.at[2]), dark = Math.min(1, Math.max(0, (0.95 - (0.24 + 0.76 * l.side + 1.2 * l.lamps * supply)) / 0.5));
  return 1 + 0.5 * dark * dark * (3 - 2 * dark) * (1 - night);
}
export function daylightTexture(d) {
  const t = new THREE.Data3DTexture(d.data, d.nx, d.nz, d.ny); // z is the second side, height the third
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.unpackAlignment = 1;
  t.needsUpdate = true;
  return t;
}
