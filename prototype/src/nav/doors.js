// Doors that somebody on foot opens by hand and that fall shut behind him (ROADMAP 1h.5). Where they are follows the
// models (tools/blender/build_rig.py, build_platform.py); test/doors.test.js compares both. Positions as in the model
// files, doorsOf() moves them to where the model stands. Pure logic: no DOM, no three.js; the leaf is drawn by
// ../scene/doorways.js. ILLUSTRATIVE (Class C): no door of a real rig, no rule for escape routes or fire doors.
import { floorAt } from './navGrid.js';

const DEG = Math.PI / 180;
/** The leaf stands across the wall when it is open. pull: so far the hand goes along, then the leaf swings on by itself. */
export const SWING = { open: 98 * DEG, pull: 52 * DEG, push: 34 * DEG, fast: 1.9, slow: 1.05, latch: 9 * DEG, wait: 1.1 };
/** Handle: from the hinge along the leaf, height above the floor, out of the leaf. */
export const HANDLE = { edge: 0.085, y: 1.04, out: 0.062 };
const THICK = 0.024; // half of a leaf

/**
 * hinge: on the floor at the outer face of the wall; along: from the hinge to the latch; out: the side to which it opens;
 * width, height: the opening in the wall; frame: what the frame takes of it on each side; look: how it is drawn; wall: how deep the frame is;
 * room: what is behind it, [[x, z], [x, z]]: with the door shut, the noise stays outside.
 */
const CABIN = { id: 'cabin', hinge: [-4.3, 7, 6.25], width: 1.05, height: 2.2, sill: 0.07, look: 'cabin', room: [[-6.05, 2.95], [-3.45, 6.25]] };
export const DOORS = {
  site: [CABIN, { id: 'doghouse', hinge: [3.0, 7, -8.75], width: 1.0, height: 2.15, sill: 0.05, look: 'crew', room: [[-4, -11.35], [4, -8.75]] },
    { id: 'switchhouse', hinge: [-33.3, 0.2, 6.32], width: 1.0, height: 2.1, sill: 0.03, look: 'switch', wall: 0.1, room: [[-35.03, 3.95], [-22.97, 6.25]] }],
  jackup: [CABIN],
  platform: [
    { id: 'switch', hinge: [9.2, 0, -4.53], width: 1.2, height: 2.2, sill: 0.03, look: 'switch', room: [[7, -13.4], [17.2, -4.6]] },
    { id: 'control', hinge: [8.6, 7, -4.33], width: 1.2, height: 2.2, sill: 0.03, look: 'control', room: [[6.9, -13.4], [13.2, -4.4]] },
  ],
};
/** The doors of a place, shut. at: where its model stands in the world. */
export const doorsOf = (place, at = [0, 0, 0]) => (DOORS[place] || []).map((d) => {
  const frame = d.width > 1.1 ? 0.1 : 0.05, along = d.along || [-1, 0], out = d.out || [0, 1];
  const hinge = d.hinge.map((v, i) => v + at[i]);
  hinge[0] += along[0] * frame;
  hinge[2] += along[1] * frame;
  return { ...d, frame, along, out, leaf: d.width - 2 * frame, hinge, sign: along[1] * out[0] - along[0] * out[1], room: d.room.map(([x, z]) => [x + at[0], z + at[2]]), angle: 0, v: 0, phase: 'shut', t: 0, quiet: 0 };
});

/** A place counted from the hinge: a metres along the shut leaf, b metres to the outside, y above the floor. */
export const spot = (d, a, b, y = 0) => [d.hinge[0] + d.along[0] * a + d.out[0] * b, d.hinge[1] + y, d.hinge[2] + d.along[1] * a + d.out[1] * b];
/** The other way round: [a, b] of a place in the world. */
export const seenFrom = (d, x, z) => { const dx = x - d.hinge[0], dz = z - d.hinge[2]; return [dx * d.along[0] + dz * d.along[1], dx * d.out[0] + dz * d.out[1]]; };
/** Direction of the leaf at an angle: [x, z]. */
export const leafAlong = (d, angle = d.angle) => [0, 1].map((i) => d.along[i] * Math.cos(angle) + d.out[i] * Math.sin(angle));

/** The leaf as a solid thing for ./bodies.js. */
export function leafBody(d, angle = d.angle) {
  const [x, z] = leafAlong(d, angle), m = d.leaf / 2;
  return { kind: 'door', x: d.hinge[0] + x * m, y: d.hinge[1], z: d.hinge[2] + z * m, h: d.height, hx: m, hz: THICK, yaw: Math.atan2(-z, x) };
}
/** Is somebody in the way of a door that wants to fall shut? */
export function inTheWay(d, x, y, z) {
  if (Math.abs(y - d.hinge[1]) > 1.2) return false;
  const [a, b] = seenFrom(d, x, z);
  return a > -0.45 && a < d.leaf + 0.4 && b > -0.65 && b < d.leaf + 0.45;
}
export const inRoom = (d, x, y, z) => y > d.hinge[1] - 0.3 && y < d.hinge[1] + 2.9 && x > d.room[0][0] && x < d.room[1][0] && z > d.room[0][1] && z < d.room[1][1];

/** Somebody pushes or pulls it open. */
export function openDoor(d) { if (d.phase === 'opening') return false; Object.assign(d, { phase: 'opening', t: 0, quiet: 0 }); return true; }

/**
 * One picture. free(angle): may the leaf stand there, or does it touch somebody? busy: somebody is in the way.
 * Returns 'open' | 'latch' when it has just reached the end, or null.
 */
export function stepDoor(d, dt, { free = () => true, busy = false } = {}) {
  if (d.phase === 'shut') return null;
  const h = Math.min(dt, 0.1);
  d.t += h;
  if (d.phase === 'opening') {
    // faster while the arm helps, slower towards the end
    const want = Math.min(SWING.fast, 0.35 + d.t * 4, 0.25 + (SWING.open - d.angle) * 3.2), next = Math.min(SWING.open, d.angle + want * h);
    if (!free(next)) { d.v = 0; if (d.t > 6) Object.assign(d, { phase: 'closing', t: 0 }); return null; }
    d.v = want;
    d.angle = next;
    if (next < SWING.open) return null;
    Object.assign(d, { phase: 'open', t: 0, v: 0, quiet: 0 });
    return 'open';
  }
  if (d.phase === 'open') {
    d.quiet = busy ? 0 : d.quiet + h;
    if (d.quiet > SWING.wait) Object.assign(d, { phase: 'closing', t: 0 });
    return null;
  }
  // the closer pulls it shut: evenly, and gently over the last bit
  const want = Math.min(SWING.slow, 0.15 + d.t * 1.2) * (d.angle < 14 * DEG ? 0.55 : 1), next = Math.max(0, d.angle - want * h);
  if (busy || !free(next)) { Object.assign(d, { t: 0, v: 0 }); return null; } // it waits for whoever stands there
  d.v = -want;
  d.angle = next;
  if (next > 0) return null;
  Object.assign(d, { phase: 'shut', v: 0, t: 0 });
  return 'latch';
}

/** From how far away one can take the handle, and how far it may be from the middle of the view (radians). */
export const TAKE = { far: 1.35, turn: 1.2 };
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
/** Middle of the lever of the handle on one side (outer or not) while the leaf stands at an angle. */
export function handleAt(d, outer, angle = d.angle) {
  const [x, z] = leafAlong(d, angle), a = d.leaf - HANDLE.edge - 0.06, b = (outer ? 1 : -1) * (THICK + HANDLE.out);
  // the normal of the leaf turns with it
  const n = [0, 1].map((i) => d.out[i] * Math.cos(angle) - d.along[i] * Math.sin(angle));
  return [d.hinge[0] + x * a + n[0] * b, d.hinge[1] + HANDLE.y, d.hinge[2] + z * a + n[1] * b];
}
/** The door somebody stands at and can open: { door, outer } or null. feet: { x, y, z, yaw } (yaw 0 looks to −z). */
export function doorNear(list, feet) {
  let best = null, bd = Infinity;
  for (const door of list) {
    if (door.phase === 'opening' || door.angle > 0.5 * SWING.open || Math.abs(feet.y - door.hinge[1]) > 0.5) continue;
    const [, b] = seenFrom(door, feet.x, feet.z), outer = b > 0, [x, , z] = handleAt(door, outer, 0), d = Math.hypot(feet.x - x, feet.z - z);
    if (d > TAKE.far || d >= bd || Math.abs(wrap(Math.atan2(-(x - feet.x), -(z - feet.z)) - feet.yaw)) > TAKE.turn) continue;
    best = { door, outer };
    bd = d;
  }
  return best;
}
/** Where the feet go to open it: beside the swing outside, an arm's length in front of the handle inside. free(x, y, z): is there room for somebody? */
export function standAt(d, outer, grid, free = () => true) {
  const list = outer ? [[d.leaf + 0.1, 0.68], [d.leaf + 0.1, 0.8], [d.leaf, 0.86], [d.leaf - 0.1, 0.95]] : [[d.leaf - 0.22, -0.52], [d.leaf - 0.35, -0.55], [d.leaf - 0.45, -0.5], [d.leaf - 0.22, -0.7]];
  for (const [a, b] of list) {
    const [x, , z] = spot(d, a, b), y = floorAt(grid, x, z, d.hinge[1] + 0.05);
    if (y !== null && free(x, y, z)) return [x, y, z];
  }
  return null;
}
