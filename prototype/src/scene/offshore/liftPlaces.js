// Where the lifting exercise takes place (ROADMAP 1g.5b): turns the shares 0..1 of src/ops/modules/crane.js
// into places beside the platform and into the pose of the crane. Pure logic, no three.js; all points
// count from the middle of the lower deck of the platform. ILLUSTRATIVE (Class C): our own scene, no plan of a lift.
import { SCALE, LOADS, MARKS, HEIGHTS } from '../../ops/modules/crane.js';
import { aimAt } from './cranePose.js';

export const TIMBER = 0.12; // laid on the deck, so that slings and forks get below the load
/** Height of the hook above the top of a load: long loads need longer slings. */
export const slingHeight = ([l, , w]) => 1.1 + 0.42 * Math.hypot(l, w);

/** The hook for the three movements of the exercise. */
export function hookAt(crane, slew, reach, height) {
  const a = SCALE.slew0 + SCALE.turn * slew, r = SCALE.near + SCALE.out * reach, [px, , pz] = crane.pedestal;
  return [px + r * Math.cos(a), SCALE.low + SCALE.up * height, pz - r * Math.sin(a)];
}
/** { slew, luff, rope } of ./cranePose.js for the same movements. */
export const craneFor = (crane, slew, reach, height) => aimAt(crane, hookAt(crane, slew, reach, height));
/** Swinging along the way of the hook (t) and outwards (r), m, as [x, z]. */
export function swayOf(slew, t, r) {
  const a = SCALE.slew0 + SCALE.turn * slew, c = Math.cos(a), s = Math.sin(a);
  return [t * s + r * c, t * c - r * s];
}
/** How far the load has been turned with the tag lines, 0..1: lengthwise on the vessel, across on the marks. */
export function turnFor(slew) { const k = Math.max(0, Math.min(1, (slew - 0.3) / 0.52)); return k * k * (3 - 2 * k); }
/** The defined way of a load: up, across above the rails, down to the marks. */
export function wayOf(crane, load, n = 24) {
  const L = LOADS[load], top = Math.min(1, HEIGHTS.rails + 0.03), out = [hookAt(crane, L.slew, L.reach, L.hook)];
  for (let i = 0; i <= n; i++) { const k = i / n; out.push(hookAt(crane, L.slew + (MARKS.slew - L.slew) * k, L.reach + (MARKS.reach - L.reach) * k, top)); }
  out.push(hookAt(crane, MARKS.slew, MARKS.reach, L.land));
  return out;
}
/**
 * Two people for every place where a load stands: where they wait and where they work, [x, z]. Vessel: in its own
 * frame; platform: beside the marks. halfWidth: of the load that stands there.
 */
export const TEAM = {
  box: [[[-12.8, 0.4], [-9.4, 2.7]], [[-12.2, 5.2], [-9.4, 3.9]]],
  basket: [[[-12.8, -0.3], [-7.6, -2.2]], [[-12.4, 0.8], [-10.7, -3.2]]],
  tank: [[[-9.8, -0.4], [-2.2, -0.2]], [[-9.4, 0.9], [-0.6, 1.8]]],
};
export const teamOnDeck = (halfWidth) => [[[-6.4, 7.5], [-14.1 + halfWidth + 0.45, 7.5]], [[-10.4, 12.2], [-14.1 + halfWidth + 0.45, 9]]];
