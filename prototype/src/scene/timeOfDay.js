// Day, sunset and night (ROADMAP 1b.3). Pure data and blending; rig.js applies the result to
// the lights, the sky dome, the fog and the light pools. Presentation only.

// colours are linear RGB; sunDir points from the site towards the sun (or the moon)
export const TIMES = {
  day: {
    sunDir: [-0.52, 0.66, 0.54], sun: [1.0, 0.92, 0.79], sunI: 3.5, hemiSky: [0.66, 0.79, 1.0], hemiGround: [0.36, 0.28, 0.19], hemiI: 0.22,
    env: 0.58, skyGain: 0.82, skyTint: [1, 1, 1], zenith: [0.1, 0.23, 0.5], haze: [0.55, 0.6, 0.655], hazeAmt: 0.62, stars: 0, fogNear: 120, fogFar: 1500,
    exposure: 0.92, lamps: 0, windows: 0, smoke: [0.3, 0.29, 0.28],
  },
  sunset: {
    sunDir: [-0.88, 0.17, 0.42], sun: [1.0, 0.5, 0.21], sunI: 3.1, hemiSky: [0.42, 0.45, 0.74], hemiGround: [0.3, 0.18, 0.11], hemiI: 0.26,
    env: 0.27, skyGain: 0.42, skyTint: [1.12, 0.8, 0.68], zenith: [0.05, 0.085, 0.22], haze: [0.62, 0.33, 0.18], hazeAmt: 0.85, stars: 0, fogNear: 110, fogFar: 1300,
    exposure: 1.02, lamps: 0.5, windows: 0.65, smoke: [0.36, 0.26, 0.21],
  },
  night: {
    sunDir: [0.46, 0.66, -0.4], sun: [0.46, 0.6, 1.0], sunI: 0.2, hemiSky: [0.13, 0.2, 0.42], hemiGround: [0.07, 0.07, 0.09], hemiI: 0.26,
    env: 0.035, skyGain: 0.016, skyTint: [0.55, 0.7, 1.15], zenith: [0.0015, 0.0028, 0.008], haze: [0.003, 0.0042, 0.0085], hazeAmt: 0.9, stars: 1, fogNear: 60, fogFar: 620,
    exposure: 1.2, lamps: 1, windows: 1, smoke: [0.1, 0.09, 0.085],
  },
};
export const TIME_ORDER = ['day', 'sunset', 'night'];

export function nextTime(name) {
  return TIME_ORDER[(TIME_ORDER.indexOf(name) + 1) % TIME_ORDER.length];
}

const mix = (a, b, t) => (Array.isArray(a) ? a.map((v, i) => v + (b[i] - v) * t) : typeof a === 'number' ? a + (b - a) * t : t < 0.5 ? a : b);

/** Blend two states; t is clamped to 0..1. sunDir is re-normalised. */
export function mixTime(a, b, t) {
  const k = Math.min(1, Math.max(0, t));
  const out = {};
  for (const key of Object.keys(a)) out[key] = mix(a[key], b[key], k);
  const l = Math.hypot(...out.sunDir) || 1;
  out.sunDir = out.sunDir.map((v) => v / l);
  return out;
}
