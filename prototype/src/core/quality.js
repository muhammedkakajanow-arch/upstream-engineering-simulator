// Picture quality (ROADMAP 1e.3). Pure logic: the tiers, which one a device starts with, the choice
// Auto / Low / Medium / High of the user, and the governor that lowers the load in steps when the
// device cannot keep up. No DOM and no three.js.

// scenery: 0 bare ground, 1 fewer shrubs and stones, 2 full; puffs: smoke particles per exhaust;
// shadowEvery: moving shadows are redrawn every n-th frame (slow movers only, so it does not show);
// closeups: how many detailed machines may be shown at once and from which distance (m);
// people: figures with a skeleton around the camera: how many at once and how far (m) each degree of detail reaches; lamps: floodlights near the viewer that shine as real lights at night; beams: light in dusty air;
// ao: contact shading computed on the screen; textureScale: size of the surface pictures
export const QUALITY_TIERS = {
  high: { pixelRatio: 2, shadowMap: 4096, shadows: 'soft', anisotropy: 8, particles: 160, weathering: true, daylight: true, scenery: 2, puffs: 16, shadowEvery: 2, closeups: { count: 6, dist: 36 }, ao: true, people: { count: 10, near: 7, middle: 16, reach: 45 }, lamps: 6, beams: true, textureScale: 1 },
  medium: { pixelRatio: 1.5, shadowMap: 2048, shadows: 'soft', anisotropy: 4, particles: 120, weathering: true, daylight: true, scenery: 1, puffs: 12, shadowEvery: 3, closeups: { count: 2, dist: 22 }, ao: false, people: { count: 7, near: 4.5, middle: 11, reach: 32 }, lamps: 4, beams: true, textureScale: 1 },
  low: { pixelRatio: 1, shadowMap: 1024, shadows: 'basic', anisotropy: 2, particles: 80, weathering: false, daylight: false, scenery: 1, puffs: 7, shadowEvery: 4, closeups: { count: 1, dist: 13 }, ao: false, people: { count: 3, near: 2.6, middle: 7, reach: 16 }, lamps: 2, beams: false, textureScale: 0.5 },
  // software WebGL (no GPU, e.g. SwiftShader in emulators): keep the UI thread responsive; detailed
  // machines are fetched only when the learner works with one
  minimal: { pixelRatio: 1, shadowMap: 0, shadows: 'off', anisotropy: 1, particles: 40, maxFps: 8, weathering: false, daylight: false, scenery: 0, puffs: 0, shadowEvery: 1, closeups: { count: 0, dist: 0 }, ao: false, people: { count: 0, near: 0, middle: 0, reach: 0 }, lamps: 0, beams: false, textureScale: 1 },
};
export const CHOICES = ['auto', 'low', 'medium', 'high'];

export function isSoftwareRenderer(name) {
  return /SwiftShader|llvmpipe|softpipe|Software Rasterizer|Microsoft Basic Render/i.test(name || '');
}

/** env: { search, userAgent, screenW, screenH, softwareGL, choice, learned }. */
export function pickTier(env = {}) {
  const forced = env.search && /[?&]quality=(high|medium|low|minimal)\b/.exec(env.search);
  if (forced) return forced[1];
  if (['low', 'medium', 'high'].includes(env.choice)) return env.choice;
  if (env.softwareGL) return 'minimal';
  const ua = env.userAgent || '';
  const mobile = /Android|iPhone|iPad|Mobile/i.test(ua) || Math.min(env.screenW || 1920, env.screenH || 1080) < 700;
  const first = mobile ? 'medium' : 'high';
  // Auto remembers when this device could not keep up with the tier it began with
  if (env.learned === 'low' || (env.learned === 'medium' && first === 'high')) return env.learned;
  return first;
}
export const lowerTier = (tier) => ({ high: 'medium', medium: 'low' }[tier] || null);

// ------------------------------------------------------------------------------ stored choice
const KEYS = { choice: 'use.quality', learned: 'use.quality.auto' };
const read = (store, key) => { try { return store ? store.getItem(key) : null; } catch (e) { return null; } };
const write = (store, key, v) => { try { if (v === null) store.removeItem(key); else store.setItem(key, v); } catch (e) { /* blocked storage: the choice lasts until the page is closed */ } };
export const storedChoice = (store) => { const v = read(store, KEYS.choice); return CHOICES.includes(v) ? v : 'auto'; };
export const storedLearned = (store) => { const v = read(store, KEYS.learned); return v === 'low' || v === 'medium' ? v : null; };
export function storeChoice(store, choice) {
  if (!CHOICES.includes(choice)) return false;
  write(store, KEYS.choice, choice);
  if (choice === 'auto') write(store, KEYS.learned, null); // a new try after choosing Auto again
  return true;
}
export const storeLearned = (store, tier) => write(store, KEYS.learned, tier);

// ----------------------------------------------------------------------------------- governor
export const GOVERNOR = { low: 27, high: 52, dropAfter: 4, raiseAfter: 20, settle: 3 };
// A picture that is usable but not quite smooth (1d.9): one step of resolution is tried out and kept
// only when the frame rate really gains from it. Never below 1.25, so that the picture stays sharp.
export const TRIAL = { wish: 55, after: 6, measure: 4, gain: 3, least: 1.25 };

/**
 * Watches the frame rate. level 0 is the full tier; every level takes away a little more:
 * resolution first, then the number of detailed machines and the shadow rate. After the last level
 * it reports `exhausted`, so that the next start can begin one tier lower. With `wish` (frames per
 * second) it also tries whether a little less resolution makes an almost smooth picture smooth.
 */
export function createGovernor(tier, { enabled = true, wish = 0 } = {}) {
  const ratios = [];
  for (let r = tier.pixelRatio; r > 1; r -= 0.25) ratios.push(r);
  const steps = [...ratios.map((r) => ({ pixelRatio: r, closeups: 1, shadow: 1 })), { pixelRatio: 1, closeups: 1, shadow: 1 }, { pixelRatio: 1, closeups: 0.5, shadow: 2 }, { pixelRatio: 1, closeups: 0, shadow: 6 }];
  const s = { level: 0, low: 0, high: 0, wait: 0, raised: false, exhausted: false };
  const tr = { sum: 0, time: 0, base: 0, over: !wish, where: '' };
  const restart = (base = 0) => { tr.sum = tr.time = 0; tr.base = base; };
  // where: what is on the screen; two measurements are compared only for the same kind of view
  function trial(fps, dt, where) {
    if (where !== tr.where) {
      tr.where = where;
      const half = tr.base > 0;
      restart();
      if (half) { s.level -= 1; s.wait = GOVERNOR.settle; return true; } // cannot be judged any more: as it was
    }
    tr.sum += fps * dt;
    tr.time += dt;
    const next = steps[s.level + 1];
    if (tr.base) {
      if (tr.time < TRIAL.measure) return false;
      const gain = tr.sum / tr.time - tr.base;
      restart();
      if (gain >= TRIAL.gain) { s.raised = true; return false; } // kept, and not raised again later
      tr.over = true;
      s.level -= 1;
      s.wait = GOVERNOR.settle;
      return true;
    }
    if (tr.time < TRIAL.after) return false;
    const mean = tr.sum / tr.time;
    restart();
    if (mean >= wish || !next || next.pixelRatio < TRIAL.least || next.pixelRatio >= steps[s.level].pixelRatio) return false;
    restart(mean);
    s.level += 1;
    s.wait = GOVERNOR.settle;
    return true;
  }
  return {
    get level() { return s.level; },
    get exhausted() { return s.exhausted; },
    get now() { return steps[s.level]; },
    levels: steps.length,
    /** True while a lower resolution is being tried out. */
    get trying() { return tr.base > 0; },
    /** fps: smoothed frame rate; dt: seconds; where: kind of view. Returns true when the level changed. */
    step(fps, dt, where = '') {
      if (!enabled || !(dt > 0) || dt > 1) return false;
      s.wait = Math.max(0, s.wait - dt);
      s.low = fps < GOVERNOR.low ? s.low + dt : 0;
      s.high = fps > GOVERNOR.high ? s.high + dt : 0;
      if (s.wait > 0) return false;
      if (s.low > GOVERNOR.dropAfter) {
        s.low = 0;
        s.wait = GOVERNOR.settle;
        restart();
        if (s.level + 1 < steps.length) { s.level += 1; return true; }
        s.exhausted = true;
        return false;
      }
      // one careful step back up, once: a second fall means that the lower level was right
      if (s.high > GOVERNOR.raiseAfter && s.level > 0 && !s.raised) { s.high = 0; s.raised = true; s.level -= 1; s.wait = GOVERNOR.settle; return true; }
      return tr.over ? false : trial(fps, dt, where);
    },
  };
}
