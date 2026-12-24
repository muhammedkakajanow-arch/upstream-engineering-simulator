// The waves of the offshore environment (ROADMAP 1g.2): a small sum of trochoidal waves, the same
// numbers for the shader of the sea and for everything that floats on it. Pure logic, no three.js.
// ILLUSTRATIVE (Class C) scenery of a calm to moderate sea: not a sea state, not a wave forecast and
// not a basis for any marine operation. The speed of each wave follows the textbook relation for
// deep water, omega^2 = g k; that is a stand-in as well, chosen because it looks right.
const G = 9.81;

// [direction (rad), length (m), amplitude (m), phase]
const SOURCE = [[0.35, 63, 0.4, 0.0], [0.72, 38, 0.24, 1.9], [-0.18, 24, 0.15, 4.1], [1.15, 14.5, 0.085, 2.7], [0.1, 9.2, 0.05, 5.3]];
export const WAVES = SOURCE.map(([dir, length, amp, phase]) => {
  const k = (2 * Math.PI) / length;
  return { dx: Math.cos(dir), dz: Math.sin(dir), kx: Math.cos(dir) * k, kz: Math.sin(dir) * k, amp, omega: Math.sqrt(G * k), phase, length };
});
/** No crest is ever higher than this above the mean sea level (m). */
export const MAX_WAVE = WAVES.reduce((s, w) => s + w.amp, 0);

/** Phase of every wave at time t, kept small so that phones keep the precision of the shader. */
export function phasesAt(t, out = []) {
  WAVES.forEach((w, i) => { out[i] = (w.phase - w.omega * t) % (2 * Math.PI); });
  return out;
}
/** Where the water that rests at (x, z) is now: [x, height, z]. */
export function displace(x, z, t) {
  let px = x, y = 0, pz = z;
  for (const w of WAVES) {
    const a = w.kx * x + w.kz * z + w.phase - w.omega * t, c = Math.cos(a) * w.amp; // the water goes round in circles
    px += w.dx * c;
    pz += w.dz * c;
    y += Math.sin(a) * w.amp;
  }
  return [px, y, pz];
}
/** Height of the surface above the mean sea level at a fixed point; tilt: slope along x and z. */
export function surfaceAt(x, z, t) {
  let qx = x, qz = z;
  // which water is here now? the sideways motion is small, so three rounds are enough
  for (let i = 0; i < 3; i++) { const p = displace(qx, qz, t); qx += x - p[0]; qz += z - p[2]; }
  let y = 0, sx = 0, sz = 0;
  for (const w of WAVES) {
    const a = w.kx * qx + w.kz * qz + w.phase - w.omega * t;
    y += Math.sin(a) * w.amp;
    sx += Math.cos(a) * w.amp * w.kx;
    sz += Math.cos(a) * w.amp * w.kz;
  }
  return { y, sx, sz };
}

const f = (v) => v.toFixed(6);
/** The same waves as shader code: swell(p, d, out offset, out normal, out crest); d = distance to the eye. */
export const WAVE_GLSL = `
#define WAVES ${WAVES.length}
uniform float uPhase[WAVES];
const vec3 waveK[WAVES] = vec3[WAVES](${WAVES.map((w) => `vec3(${f(w.kx)}, ${f(w.kz)}, ${f(w.amp)})`).join(', ')});
const vec3 waveD[WAVES] = vec3[WAVES](${WAVES.map((w) => `vec3(${f(w.dx)}, ${f(w.dz)}, ${f(w.length)})`).join(', ')});
void swell(vec2 p, float d, out vec3 offset, out vec3 normal, out float crest) {
  offset = vec3(0.0); normal = vec3(0.0, 1.0, 0.0); crest = 0.0;
  for (int i = 0; i < WAVES; i++) {
    vec3 w = waveK[i];
    float a = dot(w.xy, p) + uPhase[i], s = sin(a), c = cos(a);
    float near = 1.0 - smoothstep(waveD[i].z * 14.0, waveD[i].z * 40.0, d); // too small to be seen from afar
    offset += vec3(waveD[i].x * w.z * c, w.z * s, waveD[i].y * w.z * c) * near;
    normal -= vec3(w.x * w.z * c, length(w.xy) * w.z * s, w.y * w.z * c) * near;
    crest += w.z * s * near;
  }
  normal = normalize(normal);
}
`;
