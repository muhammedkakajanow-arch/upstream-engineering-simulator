// Day, sunset and night (ROADMAP 1b.3). Pure data and blending; rig.js applies the result to
// the lights, the sky dome, the fog and the light pools. Presentation only.

// colours are linear RGB; sunDir points from the site towards the sun (or the moon)
export const TIMES = {
  day: {
    title: 'День', sunDir: [-0.42, 0.76, 0.5], sun: [1.0, 0.93, 0.82], sunI: 2.7, hemiSky: [0.76, 0.86, 1.0], hemiGround: [0.42, 0.33, 0.22], hemiI: 0.35,
    env: 0.82, skyGain: 0.9, skyTint: [1, 1, 1], zenith: [0.12, 0.27, 0.56], haze: [0.6, 0.64, 0.68], hazeAmt: 0.8, stars: 0, fogNear: 170, fogFar: 1150,
    exposure: 0.95, lamps: 0, windows: 0, smoke: [0.3, 0.29, 0.28],
  },
  sunset: {
    title: 'Закат', sunDir: [-0.86, 0.23, 0.46], sun: [1.0, 0.56, 0.27], sunI: 2.5, hemiSky: [0.62, 0.6, 0.85], hemiGround: [0.45, 0.27, 0.16], hemiI: 0.3,
    env: 0.42, skyGain: 0.5, skyTint: [1.15, 0.78, 0.62], zenith: [0.07, 0.11, 0.27], haze: [0.78, 0.4, 0.2], hazeAmt: 1, stars: 0, fogNear: 130, fogFar: 950,
    exposure: 1.0, lamps: 0.45, windows: 0.6, smoke: [0.36, 0.26, 0.21],
  },
  night: {
    title: 'Ночь', sunDir: [0.46, 0.66, -0.4], sun: [0.5, 0.64, 1.0], sunI: 0.62, hemiSky: [0.2, 0.32, 0.72], hemiGround: [0.1, 0.11, 0.17], hemiI: 0.5,
    env: 0.07, skyGain: 0.035, skyTint: [0.5, 0.7, 1.25], zenith: [0.004, 0.008, 0.022], haze: [0.03, 0.045, 0.085], hazeAmt: 0.9, stars: 1, fogNear: 110, fogFar: 800,
    exposure: 1.12, lamps: 1, windows: 1, smoke: [0.17, 0.15, 0.14],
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
