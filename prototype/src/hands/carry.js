// Things that are taken from their place, carried and used (ROADMAP 1h.4): the control unit of a crane on a strap in
// front of the belly, and a hand radio. Plain data and pure functions; the commands are those of the training modules
// in src/ops, and the machine decides what happens. ILLUSTRATIVE (Class C): no product of a maker, no real reach of a
// radio signal, no standard phrase of a radio.
//
// Places on the person: x to the left hand, y up, z ahead, for somebody 1.8 m tall, from between the feet.
import { holding } from '../people/acts.js';
import { across, add, sub, unit } from '../people/math.js';
import { tipOf } from './grip.js';

/** What is there to carry, by module. World coordinates; the cabinet stands on the upper deck of the platform. */
export const CARRY = {
  crane: {
    item: 'hs-pedestal-crane',
    /** Where one begins: in front of the cabinet, the vessel beyond it. */
    begin: { x: -75.2, y: 14, z: 22.94, yaw: Math.PI },
    /** A few steps beside it, at the rail: with the unit one sees the hook from there, and no load passes above. */
    outlook: { x: -73.75, y: 14, z: 23.1 },
    /** The cabinet in the frame of the platform, and in it the middle of the unit on its hook and of the radio in its charger. */
    cabinet: [-5.2, 14, 14.62], unitAt: [0.14, 1.24, 0], radioAt: [-0.17, 1.27, 0.035],
    /** So near (m) the work on foot is offered; so near things are taken and hung back. */
    near: 3, reach: 1.5,
    /** Which of the two carries out a command. */
    unit: ['slew', 'boom', 'hoist', 'goFast', 'goSlow', 'halt'],
    radio: ['choose', 'callIn', 'sendAway', 'attach', 'detach'],
    levers: { slew: 'slewLever', boom: 'boomLever', hoist: 'hoistLever' },
  },
};
/** The thing that a command needs, or null. */
export const thingFor = (module, cmd) => ['unit', 'radio'].find((k) => CARRY[module][k].includes(cmd)) || null;
/** Within reach of the cabinet? w: { x, y, z } */
export const atCabinet = (module, w, far = CARRY[module].reach) => { const b = CARRY[module].begin; return Math.abs(w.y - b.y) < 1 && Math.hypot(w.x - b.x, w.z - b.z) < far; };

/** The unit in front of the belly, its top a little towards the face. */
export const WORN = { at: [0, 1.09, 0.3], tilt: -0.24 };
/** From the frame of the unit to that of the person. */
export function onBody(p, { at, tilt } = WORN) { const c = Math.cos(tilt), s = Math.sin(tilt); return [at[0] + p[0], at[1] + p[1] * c - p[2] * s, at[2] + p[1] * s + p[2] * c]; }
export const turned = (d) => onBody(d, { at: [0, 0, 0], tilt: WORN.tilt });

/**
 * Hands on the unit: [left, right]. levers: { slew, boom, hoist } each -1..1 as they stand now; on: which lever the
 * right thumb rests on.
 */
export function unitHands({ slew = 0, boom = 0, hoist = 0 } = {}, on = 'hoist') {
  const lever = on === 'boom' ? boom : -hoist, dx = on === 'boom' ? 0.03 : 0;
  return [gripOn(0, [-slew * 0.02, 0, 0]), gripOn(1, [dx, 0, lever * 0.02])];
}
/** One hand at its end of the box, the thumb on the levers; put: (point, isDirection) => that in another frame. */
export function gripOn(i, shift = [0, 0, 0], put = (p, d) => (d ? turned(p) : onBody(p))) {
  const s = i ? -1 : 1;
  return holding(i, put(add([s * 0.158, 0.034, 0.02], shift)), put(unit([-0.38 * s, -0.2, 0.9]), true), put(unit([-0.75 * s, 0.62, 0.2]), true), 0.55, 0.03);
}
/** The right hand around the radio where it stands; into: level direction from the person to it. */
export const onRadio = (at, into) => holding(1, at, add(into, [into[2] * 0.35, 0, -into[0] * 0.35]), [0, 1, 0], 0.8);
/** The radio before the mouth: the right hand; k: 0 held low .. 1 at the mouth. */
export const speaking = (k = 1) => holding(1, [-0.075, 1.18 + 0.335 * k, 0.24 - 0.07 * k], [0.5, 0.1, -0.35], [0, 1, 0], 0.8);

/** Buttons on the unit that a finger goes to, and the place of the radio on the strap, in the frame of the unit. */
export const SPOTS = { stop: [0.022, 0.086, -0.046], speed: [-0.066, 0.076, -0.05], strap: [0.12, 0.225, -0.052] };
/** The first finger of the right hand on a button. */
export function pressing(id) {
  const dir = turned(unit([0.62, -0.62, 0.32])), thumb = across(dir, turned([0.5, 0.8, 0.1]));
  return { at: sub(onBody(SPOTS[id]), tipOf(1, dir, thumb)), dir, thumb, grip: 0.35 };
}
/** The right hand around the radio on the left strap. */
export const atStrap = () => holding(1, onBody(SPOTS.strap), [0.62, 0.1, -0.3], [0, 1, 0.1], 0.8);

// ------------------------------------------------------------ what somebody has, and what the hands do just now
/** unit: on the person; radio: 'home' in its charger | 'strap' | 'hand'; job: what is going on. */
export const createKit = () => ({ unit: false, radio: 'home', job: null, i: 0, t: 0 });
const on = (hands, d) => ({ hands, d }), then = (set, event) => ({ set, event });
/** The way of the hands for a job, piece by piece: where they are for d seconds, and what changes in between. */
function piecesOf(k, job) {
  if (job.kind === 'take' && job.thing === 'unit') return [on('unit', 0.5), then({ unit: true, ...(k.radio === 'hand' ? { radio: 'strap' } : {}) }, 'took'), on('unit', 0.62)];
  if (job.kind === 'take') return [on('radio', 0.5), then({ radio: 'hand' }, 'took'), ...(k.unit ? [on('strap', 0.45), then({ radio: 'strap' }), on('strap', 0.14)] : [on('low', 0.3)])];
  if (job.kind === 'back') {
    return [
      ...(k.radio === 'home' ? [] : [...(k.radio === 'strap' ? [on('strap', 0.35), then({ radio: 'hand' })] : []), on('radio', 0.55), then({ radio: 'home' }, 'put')]),
      ...(k.unit ? [on('unit', 0.35), then({ unit: false }, 'put'), on('unit', 0.62)] : []),
    ];
  }
  if (job.kind === 'speak') return [...(k.radio === 'strap' ? [on('strap', 0.35), then({ radio: 'hand' })] : []), on('mouth', 0.45), then({}, 'sent'), on('mouth', 1.5), ...(k.unit ? [on('strap', 0.4), then({ radio: 'strap' }), on('strap', 0.12)] : [on('low', 0.3)])];
  return [on(job.id, 0.18), then({}, 'sent'), on(job.id, 0.18)]; // a button on the unit
}
/** job: { kind: 'take', thing } | { kind: 'back' } | { kind: 'speak', … } | { kind: 'press', id: 'stop' | 'speed', … }. False when it cannot be done now. */
export function beginJob(k, job) {
  if (k.job) return false;
  if (job.kind === 'take' ? (job.thing === 'unit' ? k.unit : k.radio !== 'home') : job.kind === 'back' ? !k.unit && k.radio === 'home' : job.kind === 'speak' ? k.radio === 'home' : !k.unit) return false;
  Object.assign(k, { job: { ...job, pieces: piecesOf(k, job) }, i: 0, t: 0 });
  return true;
}
/** Every picture. Returns { hands, events }: where the hands belong ('unit' | 'radio' | 'strap' | 'mouth' | 'low' | 'stop' | 'speed' | null) and what happened: 'took' | 'put' | 'sent' | 'done'. */
export function stepKit(k, dt) {
  if (!k.job) return { hands: null, events: [], job: null };
  const events = [], { job } = k;
  k.t += dt;
  for (;;) {
    const q = job.pieces[k.i];
    if (!q) { k.job = null; events.push('done'); return { hands: null, events, job }; }
    if (q.hands) { if (k.t < q.d) return { hands: q.hands, events, job }; k.t -= q.d; } else { Object.assign(k, q.set); if (q.event) events.push(q.event); }
    k.i += 1;
  }
}
/**
 * Targets for both hands. what: from stepKit; levers, lever: see unitHands; grips(thing): hands at a thing in its place, in
 * the world. Returns { hands, local }: places in the world and places that go along with the person, each [left, right] or null.
 */
export function kitHands(k, what, { levers, lever, grips }) {
  const rest = k.unit ? unitHands(levers, lever) : [null, k.radio === 'hand' ? speaking(0) : null];
  if (what === 'unit') return { hands: grips('unit'), local: null };
  if (what === 'radio') return { hands: grips('radio'), local: k.unit ? [rest[0], null] : null };
  const right = what === 'strap' ? atStrap() : what === 'mouth' ? speaking(1) : what === 'low' ? speaking(0) : what ? pressing(what) : rest[1];
  return { hands: null, local: rest[0] || right ? [rest[0], right] : null };
}
