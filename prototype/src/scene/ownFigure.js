// The player's own figure for ./crew.js: seen from behind, or by its own eyes while the hands do something or hold a
// ladder or a door. One place for the land rig, the jack-up rig and the platform.
import { ladderAct } from '../people/onLadder.js';

/** walker: ../nav/walker.js or null; act: what the hands do, in the frame of the figures; at: where that frame stands in the world. Returns null when nothing of it is to be seen. */
export function ownFigure(walker, { third, act: work = null, at = [0, 0, 0] }) {
  if (!walker || (walker.ride && walker.ride.seat)) return null; // at the controls of a machine: the cab is the view (1k)
  // a door or a thing that is lifted (walker.act), what is carried on the way (walker.carry), unless the work needs the hands
  const act = !(work && (work.hands || work.local)) && (walker.act || walker.carry) ? { ...walker.carry, ...(walker.act && inFrame(walker.act, at)) } : work;
  const ride = walker.ride && walker.ride.ladder ? walker.ride : null, does = ride ? ladderAct(ride, at, !third) : act;
  if (!third && !does) return null;
  const [lx, , lz] = (ride && does.lean) || [0, 0, 0];
  return {
    x: walker.x - at[0] + lx, y: (ride ? walker.y : walker.eyeY - 1.68) - at[1], z: walker.z - at[2] + lz, yaw: does && does.yaw !== undefined ? does.yaw : walker.yaw + Math.PI,
    stride: walker.stride, moving: walker.moving && !ride, act: does, own: !third,
  };
}
/** What was given in the world, counted from where the figures stand. */
function inFrame(act, [x, y, z]) {
  const less = (p) => p && [p[0] - x, p[1] - y, p[2] - z];
  return x || y || z ? { ...act, look: less(act.look), hands: act.hands.map((h) => h && { ...h, at: less(h.at) }) } : act;
}
/** Where the eyes are, counted from the walker, while one sees one's own body: director.setLean(). bodies: ../people/crowd.js */
export const eyesOf = (me, bodies) => (!me || !me.own ? null : me.act.eyes || (bodies ? bodies.head : null));
