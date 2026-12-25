// Speed test (ROADMAP 1d.9): what is looked at, for how long, and what the numbers mean. Pure logic,
// no DOM and no three.js. It measures the device in the hand of the owner; it is no benchmark and
// says nothing about other devices.
export const SPEED = {
  settle: 1.2, // s after a change of view that do not count
  measure: 3, // s
  late: 0.025, // s: a frame longer than this missed at least one picture of a 60 Hz screen
  away: 0.24, // s: the page was in the background or the device was busy with something else
};

/** What is shown, in this order; environment, view and time of day. */
export const SPEED_VIEWS = [
  { id: 'landOverview', environment: 'onshore', view: 'overview' },
  { id: 'landWalk', environment: 'onshore', view: 'walk' },
  { id: 'landNight', environment: 'onshore', view: 'walk', time: 'night' },
  { id: 'landRocks', environment: 'onshore', view: 'rocks' },
  { id: 'seaOverview', environment: 'offshore', view: 'overview' },
  { id: 'seaWalk', environment: 'offshore', view: 'walk' },
  { id: 'seaPlatform', environment: 'offshore', view: 'platform' },
  { id: 'seaDive', environment: 'offshore', view: 'dive' },
  { id: 'seaRocks', environment: 'offshore', view: 'rocks' },
];
/** The last overview once more, each time with less to do: shows what the device is busy with. */
export const SPEED_TRIALS = [
  { id: 'still', shadows: false },
  { id: 'coarse', ratio: 1 },
];
/** The present environment first, so that the test begins at once. */
export const viewsFrom = (environment) => [...SPEED_VIEWS].sort((a, b) => (a.environment !== environment) - (b.environment !== environment));

/** Collects the frames of one view. push() returns true once there are enough. */
export function createSampler({ settle = SPEED.settle, measure = SPEED.measure } = {}) {
  let wait = settle, time = 0, work = 0, away = 0;
  const frames = [];
  return {
    /** dt: seconds since the last frame; ms: time the application itself needed for it. */
    push(dt, ms = 0) {
      if (dt >= SPEED.away) { wait = settle; time = work = 0; frames.length = 0; away += 1; return away > 12; } // not the speed of the picture: once more
      if (wait > 0) { wait -= dt; return false; }
      frames.push(dt);
      time += dt;
      work += ms;
      return time >= measure;
    },
    result() {
      const n = frames.length;
      if (n < 5) return null;
      const sorted = [...frames].sort((a, b) => a - b), at = (q) => sorted[Math.min(n - 1, Math.floor(n * q))];
      return { fps: Math.round(n / time), late: Math.round((frames.filter((f) => f > SPEED.late).length / n) * 100), slow: Math.round(at(0.98) * 1000), typical: at(0.5) * 1000, work: Math.round((work / n) * 10) / 10 };
    },
  };
}

/** Pictures per second the screen itself shows, read from the most regular view: 60, 90, 120 or 144; null when unclear. */
export function screenRate(results) {
  const best = Math.min(...results.filter(Boolean).map((r) => r.typical));
  if (!Number.isFinite(best)) return null;
  const rate = 1000 / best;
  return [60, 90, 120, 144].find((r) => Math.abs(rate - r) < r * 0.06) || null;
}
/** Good: at the target of 60 (ROADMAP); fair: usable; poor: jerky. */
export const verdict = (r) => (!r ? 'none' : r.fps >= 57 ? 'good' : r.fps >= 40 ? 'fair' : 'poor');
/** What helped the slow overview: 'shadows', 'pixels', 'both' or null (something else holds it back, or it is fast already). */
export function limits(base, still, coarse) {
  if (!base || base.fps >= 57) return null;
  const a = Boolean(still && still.fps - base.fps >= 4), b = Boolean(coarse && coarse.fps - base.fps >= 4);
  return a && b ? 'both' : a ? 'shadows' : b ? 'pixels' : still && coarse ? 'other' : null;
}
