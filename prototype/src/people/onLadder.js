// The player's own body on a ladder (pure; ROADMAP 1h.5): hands around the rungs, or around the stiles above the last
// one, the balls of the feet on theirs. Where they belong follows from the climb itself (../nav/climb.js: limbs).
import { limbs } from '../nav/climb.js';
import { holding } from './acts.js';
import { add, mul, sub } from './math.js';

const UP = [0, 1, 0];
/**
 * ride: what startClimb() put on the walker; at: where the group of the figures stands in the world.
 * own: seen from its own eyes, which are nearer to the rungs then, so that the chest is not in the way.
 * Returns what ./crowd.js does with an act, in the frame of the figures: { pose, hands, feet, yaw, lean, eyes, climb }.
 */
export function ladderAct(ride, at = [0, 0, 0], own = false) {
  const l = ride.ladder, out = [l.out[0], 0, l.out[1]], right = [l.out[1], 0, -l.out[0]], ahead = mul(out, -1), on = limbs(ride);
  const hands = on.hands.map((h, i) => {
    if (ride.grip <= 0.02) return null;
    const fingers = h.stile ? add(ahead, mul(UP, 0.25)) : add(mul(UP, 0.88), mul(ahead, 0.4)), thumb = h.stile ? UP : mul(right, i ? -1 : 1);
    return holding(i, sub(h.at, at), fingers, thumb, 1 - 0.75 * h.free);
  });
  const feet = ride.phase === 'climb' ? on.feet.map((q) => add(sub(q.at, at), [out[0] * 0.06, 0.012, out[2] * 0.06])) : null;
  if (feet) feet.yaw = Math.atan2(ahead[0], ahead[2]);
  return { pose: 'idle', hands, feet, yaw: ride.body + Math.PI, lean: mul(ahead, (own ? 0.04 : 0.08) * ride.grip), eyes: own ? mul(ahead, 0.13 * ride.grip) : null, climb: ride.phase === 'climb' ? (ride.s / l.pitch) * Math.PI : null };
}
