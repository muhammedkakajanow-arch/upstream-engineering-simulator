// The ladders somebody on foot can climb (ROADMAP 1h.5): only those with a floor at both ends. Where they are follows
// the models (tools/blender/build_rig.py, build_jackup.py, build_platform.py); test/ladders.test.js compares both.
// How the climb goes: ./climb.js. Positions as in the model files: the platform counts from the middle of its lower
// deck, laddersOf() moves it to its place in the sea. ILLUSTRATIVE (Class C): no ladder of a real rig, no rule for one.
import { makeLadder } from './climb.js';

/** gate: a gate at its head swings open for whoever passes. The other fields: ./climb.js. */
export const LADDERS = {
  site: [{ id: 'tank', foot: [-26.24, 0, 14.6], top: 2.77, out: [-1, 0], pitch: 0.3, width: 0.48, end: 3.87, land: [-25.1, 14.6], gate: true }],
  jackup: [-28.2, 28.2].map((z, i) => ({ id: 'crane' + (i + 1), foot: [39.62, 0, z], top: 8, out: [1, 0], land: [38.98, z] })),
  platform: [{ id: 'column', foot: [-21.2, 14, -6.429], top: 21.4, out: [0, 1], land: [-21.2, -7.07] }],
};
/** The ladders of a place, ready for startClimb(). at: where the model stands in the world. */
export const laddersOf = (place, at = [0, 0, 0]) => (LADDERS[place] || []).map((l) => makeLadder({ ...l, foot: l.foot.map((v, i) => v + at[i]), top: l.top + at[1], land: l.land && [l.land[0] + at[0], l.land[1] + at[2]], ...(l.end && { end: l.end + at[1] }) }));

/** From how far away one can begin, and how far the ladder may be from the middle of the view (radians). */
export const TAKE = { foot: 1.15, top: 1.0, turn: 1.25 };
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
/**
 * The ladder somebody stands at: { ladder, end: 'foot' | 'top', off: how far one looks past it } or null. feet: { x, y, z, yaw } (yaw 0 looks to −z).
 * Below, one looks at the rungs. Above it does not matter where one looks: whoever has come up has the way down behind.
 */
export function ladderNear(list, feet) {
  let best = null, bd = Infinity;
  for (const ladder of list) {
    for (const end of ['foot', 'top']) {
      const up = end === 'top', [px, pz] = up ? ladder.land : ladder.stand, y = up ? ladder.top : ladder.foot[1];
      const d = Math.hypot(feet.x - px, feet.z - pz), dx = ladder.foot[0] - feet.x, dz = ladder.foot[2] - feet.z;
      if (Math.abs(feet.y - y) > 0.4 || d > (up ? TAKE.top : TAKE.foot) || d >= bd) continue;
      const off = !up && Math.hypot(dx, dz) > 0.35 ? Math.abs(wrap(Math.atan2(-dx, -dz) - feet.yaw)) : 0;
      if (off > TAKE.turn) continue;
      best = { ladder, end, off };
      bd = d;
    }
  }
  return best;
}
/** Beside a place where the hands could work (its yaw), the one that is looked at comes first; looking at both, the ladder. */
export const climbsRather = (near, feet, yaw) => near.off - 0.2 < Math.abs(wrap(yaw - feet.yaw));
/** How far the gate at the head of a ladder is pushed open (0..1) by somebody who gets on or off; let go, it falls shut (../scene/rig.js). */
export function gateOpen(ride) {
  if (!ride) return 0;
  const over = ride.phase === 'over', t = ride.t, k = over ? t / 0.3 : ride.from === 'top' && ride.phase === 'on' ? Math.min((t - 0.4) / 0.3, (1.6 - t) / 0.4) : 0;
  const u = Math.max(0, Math.min(1, k));
  return u * u * (3 - 2 * u);
}
