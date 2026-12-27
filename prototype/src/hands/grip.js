// Where the hands are on a wheel, a lever, a handle or a button (pure; ROADMAP 1h.4). Everything follows from the
// part itself: its pivot, its axis and the angle it has now, so a hand stays on the steel while the machine moves it.
import { holding, palm } from '../people/acts.js';
import { about, across, add, clamp, cross, dot, mul, sub, turn, unit } from '../people/math.js';

const DEG = Math.PI / 180;
/** A wheel in front of the chest: the hands hold it this far (degrees) from its top, and each goes with the rim for `sweep`, then reaches back for the next piece. */
export const WHEEL = { hold: 60, sweep: 100 };
const UP = [0, 1, 0];
/** From the wrist to the tips of slightly bent fingers (measured on the hand of ../people). */
export const tipOf = (side, dir, thumb) => add(add(mul(dir, 0.186), mul(thumb, 0.01)), mul(palm(side, dir, thumb), 0.057));
const smooth = (k) => k * k * (3 - 2 * k);
const mod = (a, n) => ((a % n) + n) % n;

/** Middle of what the hand takes hold of when the part stands at `value` (radians or metres). part: { how, pivot, axis, … } with the other fields of ./points.js. */
export function gripPoint(part, value) {
  const { pivot, axis } = part;
  if (part.how === 'wheel') return pivot;
  if (part.how === 'pull') return add(part.tip ? add(pivot, part.tip) : pivot, mul(axis, value));
  if (part.how === 'press') return sub(pivot, mul(axis, part.deep - value));
  if (part.how === 'knob') return sub(pivot, mul(axis, part.deep)); // it only turns
  return add(pivot, turn(about(axis, value), part.tip));
}

/** A button or a knob that looks up instead of at the person. */
export const flatOn = (part) => (part.how === 'press' || part.how === 'knob') && part.axis[1] < -0.6;

/**
 * Targets for both hands: [left, right], each null or { at, dir, thumb, grip } as in ../people/motion.js.
 * from: level direction from the part to the person; turned: how far the wheel has gone since the hands took hold.
 */
export function gripOf(part, value, { from, turned = 0, side = 1 }) {
  const into = mul(from, -1), left = cross(UP, into); // the person looks along `into`; `left` is to the left hand
  const hands = [null, null], c = gripPoint(part, value);
  if (part.how === 'wheel') {
    const d = dot(part.axis, from) < 0 ? mul(part.axis, -1) : part.axis; // towards the person
    const way = turned < 0 ? -1 : 1, base = across(d, UP), sweep = (part.sweep || WHEEL.sweep) * DEG, run = Math.abs(turned) / (2 * sweep);
    const rim = (a) => turn(about(part.axis, a), base);
    const plus = dot(part.axis, d); // seen by the person: +1 turns to the left (anticlockwise)
    for (const i of [0, 1]) {
      const mid = plus * (i ? -1 : 1) * (part.hold || WHEEL.hold) * DEG; // the left hand holds the upper left, the right hand the upper right
      const u = mod(run + (i ? 0.75 : 0.25), 1), held = u < 0.5, k = held ? u * 2 : 2 - u * 2, e = rim(mid + way * ((held ? k : smooth(k)) - 0.5) * sweep);
      const lift = held ? 0 : Math.sin(Math.PI * k) * 0.055, bar = add(add(c, mul(e, part.r + lift * 0.4)), mul(d, lift));
      // the palm comes from outside and from the front, the fingers close behind the rim; the thumb lies along it
      const along = cross(i ? d : mul(d, -1), e), dir = unit(add(mul(into, 0.8), mul(e, 0.45)));
      hands[i] = holding(i, bar, dir, along, held ? 0.92 : 0.35);
    }
    return hands;
  }
  if (flatOn(part)) { // something on a panel in front of the belly: the fingers come from above, a knob takes them along
    const inner = side ? left : mul(left, -1), knob = part.how === 'knob';
    const down = unit(add(mul(into, knob ? 0.62 : 0.72), mul(part.axis, knob ? 0.95 : 0.7))), twist = about(part.axis, knob ? clamp(value, -1, 1) * 0.5 : 0);
    const dir = turn(twist, down), thumb = across(dir, turn(twist, inner));
    hands[side] = { at: sub(c, tipOf(side, dir, thumb)), dir, thumb, grip: knob ? 0.3 : 0.12 };
    return hands;
  }
  if (part.how === 'press') {
    const dir = unit(add(into, [0, -0.12, 0])), thumb = unit(add(UP, mul(left, side ? 0.7 : -0.7)));
    const flat = across(dir, thumb);
    hands[side] = { at: sub(c, tipOf(side, dir, flat)), dir, thumb: flat, grip: 0.12 };
    return hands;
  }
  // a bar: the lever itself, or the cross bar of a handle
  const bar = part.bar || unit(sub(c, add(part.pivot, mul(part.axis, dot(sub(c, part.pivot), part.axis)))));
  const inner = side ? left : mul(left, -1); // the thumb points up or to the middle of the body
  const want = unit(add(mul(UP, 1.2), inner)), thumb = dot(bar, want) < 0 ? mul(bar, -1) : bar;
  const dir = unit(across(thumb, add(into, [0, part.how === 'flap' ? -0.15 : 0.1, 0])));
  hands[side] = holding(side, c, dir, thumb, 0.95);
  return hands;
}
/** The same hands, still in front of the part: from here they close in. */
export function before(hands, from, gap = 0.07) {
  return hands.map((h) => h && { ...h, at: add(h.at, mul(from, gap)), grip: Math.min(h.grip, 0.15) });
}
export { clamp, palm };
