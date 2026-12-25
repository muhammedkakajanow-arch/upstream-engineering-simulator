// What the people of the episode do at a moment (pure): from the state of the rules to a pose, a place to
// look at and a heading. The figures only play it; nothing here changes the course of the game.
import { across, add, clamp, cross, len, mul, sub, unit } from './math.js';

const heading = (from, to) => Math.atan2(to[0] - from[0], to[2] - from[2]);

/**
 * f: entry of episode.people: { pose, talk, hear, nodes: { node: pose }, near: { within, pose }, sees, still, lie }.
 * talk: { id, node, by } or null; eye: place of the player's eyes. Everything in the places of the episode.
 */
export function actOf(f, { talk = null, eye = null } = {}) {
  const with_ = Boolean(talk && talk.id === f.id), speaks = Boolean(with_ && talk.by === f.id), far = eye ? Math.hypot(eye[0] - f.at[0], eye[2] - f.at[2]) : 99;
  const close = f.near && far < f.near.within;
  let pose = f.pose || 'idle';
  if (with_) pose = (f.nodes && f.nodes[talk.node]) || (speaks ? f.talk || 'talk' : f.hear || f.pose || 'idle');
  if (close && !(f.nodes && with_ && f.nodes[talk.node])) pose = f.near.pose;
  const looks = !f.blind && eye && (with_ || far < (f.sees === undefined ? 5 : f.sees));
  return { pose, talk: speaks, look: looks ? eye : null, yaw: with_ && !f.still && eye ? heading(f.at, eye) : f.yaw, rest: f.lie ? { kind: 'lie', y: f.lie } : null, eyes: f.stares ? 'stare' : '' };
}

/** The same for somebody with a will of their own (engine/people.js): def: entry of episode.movers, p: state.people[id]. */
export const actOfPerson = (id, def, p, now) => actOf({ ...def, id, at: p.at, yaw: p.yaw, pose: p.pose, ...(def.lie ? { lie: p.pose === 'bed' ? def.lie : 0, still: p.pose === 'bed', talk: p.pose === 'bed' ? 'bed' : def.talk } : null) }, now);

const MODES = { patrol: 'stray', listen: 'hark', search: 'stray', chase: 'chase', lost: 'hark' };
/** The one in the corridor. t: state.threat; handle: place of the door handle when it stands at a door. */
export function actOfThreat(t, { eye = null, handle = null } = {}) {
  const far = eye ? Math.hypot(eye[0] - t.x, eye[2] - t.z) : 99;
  return { pose: MODES[t.mode] || 'stray', talk: false, look: eye && (t.mode === 'chase' || (t.alert > 0.35 && far < 6)) ? eye : null, yaw: t.yaw, hands: handle ? [null, { at: handle, grip: 0.7 }] : null, quick: t.mode === 'chase' ? 9 : 4 };
}

/** Heading that follows a wish without haste; a person turns, a figure on a plate would jump. */
export function turnTo(yaw, want, dt, rate = 2.6) { const d = Math.atan2(Math.sin(want - yaw), Math.cos(want - yaw)); return yaw + clamp(d * (1 - Math.exp(-dt * 5)), -rate * dt, rate * dt); }

// ------------------------------------------------------------------ hands that hold something
/** The side of the hand that holds: right 1, left 0; f: from the wrist to the fingers, t: to the thumb. */
const palm = (i, f, t) => (i ? cross(t, f) : cross(f, t));
/** Wrist for a hand around a bar at `bar` (middle of the grip). */
export function holding(i, bar, fingers, thumb, grip = 1, gap = 0.03) {
  const dir = unit(fingers), side = across(dir, thumb);
  return { at: sub(sub(bar, mul(dir, 0.085)), mul(palm(i, dir, side), gap)), dir, thumb: side, grip };
}

const TILT = 0.34; // the lamp lies across the palm
/** The hand that holds a lamp which shines along `view`; at: the wrist. */
export function lampHand(at, view, up) {
  const v = unit(view), n = mul(across(v, up), -1), c = Math.cos(TILT), s = Math.sin(TILT);
  return { at, dir: add(mul(v, s), mul(n, c)), thumb: sub(mul(v, c), mul(n, s)), grip: 0.92 };
}
/** Axis and middle of the lamp in the rest position of the right hand: arm = rig.arm[1]. */
export const lampAxis = ({ fingers, thumb }) => add(mul(thumb, Math.cos(TILT)), mul(fingers, Math.sin(TILT)));
export const lampPlace = (wrist, { fingers, thumb }) => add(add(wrist, mul(fingers, 0.082)), mul(palm(1, fingers, thumb), 0.03));

/** Hands and feet on a ladder, and how far the body leans in so that the arms reach. pose: limbs() of the climb, move: takes a place into the frame of the figures. */
export function climbing(pose, ladder, grip, move) {
  const out = [ladder.out[0], 0, ladder.out[1]], right = [ladder.out[1], 0, -ladder.out[0]], up = [0, 1, 0], ahead = mul(out, -1);
  const hands = pose.hands.map((h, i) => {
    if (grip <= 0.02) return null;
    const f = h.stile ? add(ahead, mul(up, 0.25)) : add(mul(up, 0.88), mul(ahead, 0.4)), t = h.stile ? up : mul(right, i ? -1 : 1);
    return holding(i, move(h.at), f, t, 1 - 0.75 * h.free);
  });
  const feet = pose.feet.map((q) => add(move(q.at), [out[0] * 0.06, 0.012, out[2] * 0.06]));
  feet.yaw = Math.atan2(ahead[0], ahead[2]);
  return { hands, feet, lean: mul(ahead, 0.08 * grip) };
}

/** Where a hand goes that reaches for something: not further than the arm is long. */
export function reaching(shoulder, at, far = 0.5) {
  const d = sub(at, shoulder), l = len(d), u = unit(d);
  return { at: add(shoulder, mul(u, Math.min(far, Math.max(0.2, l - 0.1)))), dir: u, thumb: [0, 1, 0], grip: 0.25 };
}
