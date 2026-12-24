// Drilling through the geological block (ROADMAP 1f.5): what the bit view shows. Pure, fixed step,
// deterministic; it reads src/geo/model.js and knows nothing of the circulation model or a kernel.
//
// ILLUSTRATIVE (Class C). It is a teaching model of order and comparison, not of mechanics: how fast
// one bit goes in one rock relative to another is a chosen number, not a rate of penetration; time
// runs much faster than on a rig; no weight, torque, wear or rock strength is computed.
import { INTERVALS, UNITS, WELL_LENGTH, dipAt, intervalAt, wellAt } from './model.js';

export const STEP = 1 / 60;
export const BITS = ['pdc', 'cone'];
// screen metres per second at pace 1; turns per second on the screen; metres from the lowest point
// of the bit to its full diameter; seconds that cuttings need to the surface per metre of hole
export const DRILL = { speed: 0.075, turns: 0.55, height: 0.1, lagPerMetre: 0.0075, before: 0.3 };
export const LIFT_TIME = 1.4;

export function createDrill({ bit = 'pdc', md = 0 } = {}) {
  return { bit, md, water: 0, running: false, lifted: false, lift: 0, turns: 0, time: 0, rest: 0, cut: [[0, md]], events: [] };
}

/** Which rocks the face of the bit is in: the lowest point has already entered `below`. share: part of the bit height in it. */
export function faceAt(md) {
  const at = intervalAt(Math.max(0, md - 1e-6));
  const k = INTERVALS.indexOf(at);
  const deep = md - at.from;
  if (k > 0 && deep < DRILL.height) return { above: INTERVALS[k - 1].i, below: at.i, share: deep / DRILL.height };
  return { above: at.i, below: at.i, share: 1 };
}
/** Relative progress 0..1 of a bit at a depth. The slower rock holds the bit back as soon as it is touched. */
export function paceAt(bit, md) {
  const f = faceAt(md), a = UNITS[f.above].pace[bit], b = UNITS[f.below].pace[bit];
  return b < a ? a + (b - a) * Math.min(1, f.share * 2) : a + (b - a) * f.share;
}
export const nextBoundary = (md) => INTERVALS.find((v) => v.from > md + 1e-6) || null;

export function setRunning(s, on) { s.running = Boolean(on) && !s.lifted && s.md < WELL_LENGTH; return s.running; }
export function setLifted(s, on) { s.lifted = Boolean(on); if (on) s.running = false; }
export function setBit(s, bit) { if (BITS.includes(bit)) s.bit = bit; }
/** Goes on at another depth: the hole down to it counts as drilled, the cuttings on the way up are from there. */
export function jumpTo(s, md) {
  s.md = Math.max(0, Math.min(WELL_LENGTH, md));
  s.running = false;
  s.lifted = false;
  s.cut = [[s.time - 1e6, Math.max(0, s.md - 1)], [s.time, s.md]];
  s.events = [];
}
/** Depth a little above the next change of rock. */
export const beforeNext = (md) => { const n = nextBoundary(md + DRILL.before + 0.02); return n ? n.from - DRILL.before : null; };

function step(s) {
  s.time += STEP;
  const to = s.lifted ? 1 : 0;
  if (s.lift !== to) s.lift = to > s.lift ? Math.min(1, s.lift + STEP / LIFT_TIME) : Math.max(0, s.lift - STEP / LIFT_TIME);
  if (!s.running || s.lift > 0) return;
  const was = intervalAt(s.md);
  s.turns += DRILL.turns * STEP;
  s.md = Math.min(WELL_LENGTH, s.md + DRILL.speed * paceAt(s.bit, s.md) * STEP);
  const now = intervalAt(s.md);
  if (now !== was) s.events.push({ type: 'entered', i: now.i, md: s.md, time: s.time });
  if (s.time - s.cut[s.cut.length - 1][0] > 0.25) { s.cut.push([s.time, s.md]); if (s.cut.length > 400) s.cut.shift(); }
  if (s.md >= WELL_LENGTH) s.running = false;
}
/** Advances by a frame time in fixed steps. */
export function advanceDrill(s, dt) {
  s.rest = Math.min(0.25, s.rest + Math.max(0, dt));
  while (s.rest >= STEP - 1e-9) { step(s); s.rest -= STEP; }
  return s;
}

/** Seconds (of screen time) that the cuttings need to the shaker; at sea they also rise through the pipe in the water. */
export const lagTime = (md, water = 0) => (md + water) * DRILL.lagPerMetre;
/** Depth from which the cuttings come that reach the shaker now. */
export function depthAtShaker(s) {
  const t = s.time - lagTime(s.md, s.water), c = s.cut;
  if (t <= c[0][0]) return c[0][1];
  for (let k = c.length - 1; k > 0; k--) if (t >= c[k - 1][0]) { const [t0, m0] = c[k - 1], [t1, m1] = c[k]; return t >= t1 ? m1 : m0 + ((m1 - m0) * (t - t0)) / (t1 - t0); }
  return c[0][1];
}

/** Tilt of the bedding against the axis of the hole, radians, positive = down to the right in the section. */
export const tiltAt = (md) => { const p = wellAt(md); return dipAt(p.x, p.y, p.d) - p.inc; };
/** The rock around the bit: { layers: [indices from the top], limits: [metres below the bit, one fewer], tilts }. */
export function windowAt(md, up = 2, down = 1.6) {
  const list = INTERVALS.filter((v) => v.to > md - up && v.from < md + down);
  return { layers: list.map((v) => v.i), limits: list.slice(1).map((v) => v.from - md), tilts: list.map((v) => tiltAt(Math.min(v.to - 0.5, Math.max(v.from + 0.5, md)))) };
}

export function drillView(s) {
  const p = wellAt(s.md), here = intervalAt(s.md), next = nextBoundary(s.md), up = depthAtShaker(s);
  return {
    bit: s.bit, md: s.md, depth: p.d, inclination: p.inc, unit: here.i, face: faceAt(s.md), pace: paceAt(s.bit, s.md),
    next: next ? { i: next.i, md: next.from, togo: next.from - s.md } : null, running: s.running, lifted: s.lifted, lift: s.lift,
    shaker: { md: up, unit: intervalAt(up).i, late: intervalAt(up).i !== here.i }, done: s.md >= WELL_LENGTH,
  };
}
