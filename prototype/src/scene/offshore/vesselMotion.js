// How the supply vessel moves (ROADMAP 1g.5): it rides on the waves of ./waves.js and wanders a little
// around its place, as a ship does that holds its position with its thrusters. Pure logic, no three.js.
// ILLUSTRATIVE (Class C): it only has to look right. It is no ship motion calculation, no station-keeping
// limit and no statement about when a vessel may work beside a platform.
import { surfaceAt } from './waves.js';
import { VESSEL_AT } from './layout.js';

const LONG = [-26, -9, 9, 26], WIDE = 6;
/** { x, y, z, yaw, pitch, roll } at time t: place in the world (m) and small angles (rad). */
export function vesselPose(t) {
  const x = VESSEL_AT[0] + 0.55 * Math.sin(t * 0.071) + 0.2 * Math.sin(t * 0.19 + 1), z = VESSEL_AT[2] + 0.4 * Math.sin(t * 0.053 + 2);
  let y = 0, pitch = 0, roll = 0;
  for (const l of LONG) for (const s of [-WIDE, WIDE]) {
    const h = surfaceAt(x + l, z + s, t).y; // a long hull lies across several waves: they cancel each other
    y += h;
    pitch += h * l;
    roll += h * s;
  }
  const n = LONG.length * 2;
  return {
    x, y: VESSEL_AT[1] + (y / n) * 0.8, z,
    yaw: 0.007 * Math.sin(t * 0.061 + 0.5),
    pitch: (pitch / (2 * LONG.reduce((a, l) => a + l * l, 0))) * 0.8,
    roll: -(roll / (n * WIDE * WIDE)) * 0.55 + 0.006 * Math.sin(t * 0.62),
  };
}
/** A point of the vessel in the world. The angles are small, so their order does not matter to the eye. */
export function onVessel(p, [x, y, z]) {
  const [cr, sr, cp, sp, cy, sy] = [p.roll, p.pitch, p.yaw].flatMap((a) => [Math.cos(a), Math.sin(a)]);
  const y1 = y * cr - z * sr, z1 = y * sr + z * cr; // about x
  const x2 = x * cp - y1 * sp, y2 = x * sp + y1 * cp; // about z
  return [p.x + x2 * cy + z1 * sy, p.y + y2, p.z - x2 * sy + z1 * cy];
}
