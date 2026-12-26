// One hold of a control, from reaching out to letting go (pure and deterministic; ROADMAP 1h.4). The command goes to
// the machine at the moment of contact; from then on the hand goes along with the part, however long that takes.
//
//   const h = createHands();
//   begin(h, { id, part, side, from, stand, cmd, arg });
//   const out = stepHands(h, dt, { value });      every picture; value: where the part stands now
//   out: { hands, look, pose, event }             event 'contact': carry out the command, then answer(h, ok)
import { before, flatOn, gripOf, gripPoint } from './grip.js';
import { mul } from '../people/math.js';

export const TIMES = { reach: 0.42, close: 0.14, press: 0.16, still: 0.18, longest: 9, refuse: 0.5, back: 0.3 };
const smooth = (k) => { const u = Math.max(0, Math.min(1, k)); return u * u * (3 - 2 * u); };

export const createHands = () => ({ job: null, phase: 'rest', t: 0, held: null, turned: 0, was: null, quiet: 0, ok: true });
export const busy = (h) => h.phase !== 'rest';
/** The hands hold on to something: the feet stay where they are. */
export const holds = (h) => h.phase === 'close' || h.phase === 'follow' || h.phase === 'press' || h.phase === 'refuse';

export function begin(h, job) {
  if (busy(h)) return false;
  Object.assign(h, { job, phase: 'reach', t: 0, held: null, turned: 0, was: null, quiet: 0, ok: true });
  return true;
}
/** What the machine said to the command. */
export function answer(h, ok) { h.ok = ok; if (!ok && h.phase === 'follow') { h.phase = 'refuse'; h.t = 0; } }
/** Lets go, wherever the hands are. */
export function letGo(h) { if (busy(h) && h.phase !== 'back') { h.phase = 'back'; h.t = 0; } }

/** dt: seconds; now.value: angle or offset of the part. Returns what the body shall do, or null at rest. */
export function stepHands(h, dt, { value }) {
  if (!busy(h)) return null;
  const { part, side, from } = h.job, press = part.how === 'press';
  h.t += dt;
  let event = null, wiggle = 0;
  if (h.phase === 'reach' && h.t >= TIMES.reach) { h.phase = 'close'; h.t = 0; }
  else if (h.phase === 'close' && h.t >= TIMES.close) { h.phase = press ? 'press' : 'follow'; h.t = 0; h.was = value; event = 'contact'; }
  else if (h.phase === 'press' && h.t >= TIMES.press) { h.phase = 'back'; h.t = 0; }
  else if (h.phase === 'follow') {
    if (Math.abs(value - h.was) > 1e-5) { h.turned += value - h.was; h.quiet = 0; } else h.quiet += dt;
    h.was = value;
    // the part has come to rest, or it never moved
    if (h.quiet > TIMES.still + (h.turned === 0 ? 0.25 : 0) || h.t > TIMES.longest) { h.phase = 'back'; h.t = 0; }
  } else if (h.phase === 'refuse') {
    wiggle = Math.sin(h.t * 26) * 0.05 * (1 - h.t / TIMES.refuse); // it does not give way
    if (h.t >= TIMES.refuse) { h.phase = 'back'; h.t = 0; }
  } else if (h.phase === 'back' && h.t >= TIMES.back) { Object.assign(h, { phase: 'rest', job: null }); return { hands: [null, null], look: null, pose: 'idle', event: 'done', pressed: 0 }; }

  const pressed = press ? (h.phase === 'press' ? smooth((h.t / TIMES.press) * 2) : h.phase === 'back' ? 1 - smooth(h.t / 0.12) : 0) : 0;
  const at = press ? pressed * 0.009 : value, on = gripOf(part, at, { from, turned: h.turned + wiggle * (part.how === 'wheel' ? 1 : 0), side });
  if (wiggle && part.how !== 'wheel') for (const q of on) if (q) q.at = [q.at[0], q.at[1] + wiggle * 0.12, q.at[2]];
  const near = h.phase === 'reach' ? 1 : h.phase === 'close' ? 1 - smooth(h.t / TIMES.close) : h.phase === 'back' ? smooth(h.t / 0.15) : 0;
  const hands = near > 0 ? before(on, flatOn(part) ? mul(part.axis, -1) : from, 0.07 * near).map((q, i) => q && { ...q, grip: q.grip + (on[i].grip - q.grip) * (1 - near) }) : on;
  h.held = hands;
  const letting = h.phase === 'back' && h.t > 0.15;
  return { hands: letting ? [null, null] : hands, look: gripPoint(part, at), pose: 'work', event, pressed };
}

const flat = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);
/** Place for the feet in front of a grip: an arm's length away, a little beside it for one hand. */
export function standFor(grip, from, side = null, away = 0.5) {
  const right = [from[2], 0, -from[0]], aside = side === null ? 0 : side ? -0.16 : 0.16; // right of somebody who looks at the part
  return [grip[0] + from[0] * away + right[0] * aside, grip[1], grip[2] + from[2] * away + right[2] * aside];
}
/** From the floor, for somebody of 1.8 m: what lies lower or higher is out of reach. */
export const REACH = { low: 0.6, high: 1.95, far: 1.15 };
/**
 * Which grips are within reach, the best one first. list: [{ id, at, weight }]; feet: { x, y, z, yaw } (yaw 0 looks to −z).
 * Something in front of the eyes comes before something nearer at the side.
 */
export function withinReach(list, feet, { pitch = 0, keep = null } = {}) {
  const eye = [feet.x, feet.y + 1.68, feet.z], f = [-Math.sin(feet.yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(feet.yaw) * Math.cos(pitch)];
  return list.map((p) => {
    const h = p.at[1] - feet.y, d = flat(p.at, [feet.x, 0, feet.z]), v = [p.at[0] - eye[0], p.at[1] - eye[1], p.at[2] - eye[2]], l = Math.hypot(...v) || 1;
    const ahead = (v[0] * f[0] + v[1] * f[1] + v[2] * f[2]) / l;
    return { ...p, d, ahead, ok: h >= REACH.low && h <= REACH.high && d <= REACH.far && (ahead > 0.1 || d < 0.35), score: d + (1 - ahead) * 1.6 - (p.id === keep ? 0.12 : 0) - (p.weight || 0) };
  }).filter((p) => p.ok).sort((a, b) => a.score - b.score);
}
