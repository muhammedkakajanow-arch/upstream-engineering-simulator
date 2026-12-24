// Geometry of the pedestal cranes and the slow work of the platform crane that one can watch
// (ROADMAP 1g.5). Pure logic, no three.js. A crane has three movements: the house slews on the pedestal,
// the boom luffs up and down, and the winch pays the hoist rope out or takes it in.
// ILLUSTRATIVE (Class C): lengths and speeds come from our own model. There is no load chart here, no
// capacity, no limit and no lifting plan, and nothing may be used for a real lift.
const HEAD = [0.35, -0.1]; // axis of the sheave at the boom head, from the end of the boom
const DROP = 0.12; // the hook hangs a little outside that axis
const GANTRY = [-1.6, 8.6]; // sheaves on top of the gantry, from the slewing centre

/** crane: { pedestal, foot, boom } of the layout; p: { slew, luff, rope }. Points in the frame of the pedestal. */
export function cranePoints(crane, p) {
  const [fx, fy] = crane.foot, c = Math.cos(p.luff), s = Math.sin(p.luff), L = crane.boom + HEAD[0];
  const hx = fx + c * L - s * HEAD[1], hy = fy + s * L + c * HEAD[1];
  const at = (x, y, z = 0) => around(crane, p.slew, x, y, z);
  return {
    foot: at(fx, fy), head: at(hx, hy), hook: at(hx + DROP, hy - p.rope), gantry: at(...GANTRY),
    lines: [ // pendants to the boom head, hoist rope over the gantry, two falls to the hook block
      [at(...GANTRY, -0.35), at(fx + c * crane.boom - s * 0.5, fy + s * crane.boom + c * 0.5, -0.3)],
      [at(...GANTRY, 0.35), at(fx + c * crane.boom - s * 0.5, fy + s * crane.boom + c * 0.5, 0.3)],
      [at(GANTRY[0] + 0.34, GANTRY[1] + 0.1), at(hx - s * 0.42, hy + c * 0.42)],
    ],
    falls: [at(hx + 0.42, hy), at(hx - 0.16, hy - 0.4)],
  };
}
/** A point of the house (boom towards +x) in the world, or in whatever frame the pedestal is given. */
export function around(crane, slew, x, y, z = 0) {
  const c = Math.cos(slew), s = Math.sin(slew), [px, py, pz] = crane.pedestal;
  return [px + c * x + s * z, py + y, pz - s * x + c * z];
}
/** The movements that bring the hook to a point; null when the boom is too short or too long for it. */
export function aimAt(crane, [x, y, z]) {
  const [px, py, pz] = crane.pedestal, L = crane.boom + HEAD[0], k = (Math.hypot(x - px, z - pz) - crane.foot[0] - DROP) / Math.hypot(L, HEAD[1]);
  if (k < 0.15 || k > 0.995) return null;
  const luff = Math.acos(k) + Math.atan2(-HEAD[1], L);
  // -0.5 to 1.5 turns: the way from the sea side to the laydown area is then one movement without a jump
  let slew = Math.atan2(pz - z, x - px);
  if (slew > Math.PI / 2) slew -= 2 * Math.PI;
  const head = py + crane.foot[1] + Math.sin(luff) * L + Math.cos(luff) * HEAD[1];
  return { slew, luff, rope: head - y };
}

const ease = (k) => k * k * k * (k * (6 * k - 15) + 10);
const mix = (a, b, k) => a + (b - a) * k;
/**
 * The work of the crane as a film: it lifts one load from the vessel, puts it on the deck, and brings it
 * back later. from, to: where the hook holds the load on the vessel and on the deck.
 * Returns { slew, luff, rope, load: 'from' | 'hook' | 'to', turn } for every time t; turn 0..1: how far the
 * load has been turned with the tag lines on its way.
 */
export function workCycle(crane, from, to, { travel, gap = 3.2 }) {
  const at = (p, up = 0, y = null) => aimAt(crane, [p[0], y === null ? p[1] + up : y, p[2]]);
  const A = at(from), A1 = at(from, 1.4), AT = at(from, 0, travel), BT = at(to, 0, travel), B1 = at(to, 0.9), B = at(to), AU = at(from, gap), BU = at(to, gap);
  const there = [[A, 5, 'from', 0], [A1, 6, 'hook', 0], [A1, 5, 'hook', 0], [AT, 26, 'hook', 0], [BT, 30, 'hook', 1], [B1, 12, 'hook', 1], [B1, 4, 'hook', 1], [B, 5, 'hook', 1], [B, 6, 'to', 1], [BU, 6, 'to', 1], [BU, 24, 'to', 1], [B, 6, 'to', 1]];
  const back = [[B, 5, 'to', 1], [B1, 5, 'hook', 1], [B1, 4, 'hook', 1], [BT, 12, 'hook', 1], [AT, 30, 'hook', 0], [A1, 26, 'hook', 0], [A1, 5, 'hook', 0], [A, 6, 'hook', 0], [A, 6, 'from', 0], [AU, 6, 'from', 0], [AU, 24, 'from', 0], [A, 6, 'from', 0]];
  const keys = [...there, ...back], length = keys.reduce((s, k) => s + k[1], 0);
  return {
    length, idle: length - 28, // here the empty hook has just gone up beside the load on the vessel
    at(t) {
      let u = ((t % length) + length) % length, i = 0;
      while (u >= keys[i][1]) { u -= keys[i][1]; i += 1; }
      const [b, d, load, turn] = keys[i], [a, , , was] = keys[(i + keys.length - 1) % keys.length], k = ease(u / d);
      return { slew: mix(a.slew, b.slew, k), luff: mix(a.luff, b.luff, k), rope: mix(a.rope, b.rope, k), load, turn: mix(was, turn, k) };
    },
  };
}
/** A crane without work: it stands almost still and shows once in a while that somebody sits in it. */
export function restPose(crane, t) {
  const k = 0.5 - 0.5 * Math.cos(Math.max(0, Math.min(1, ((t % 90) - 20) / 24)) * Math.PI) - (0.5 - 0.5 * Math.cos(Math.max(0, Math.min(1, ((t % 90) - 62) / 24)) * Math.PI));
  return { slew: crane.yaw + 0.22 * k, luff: crane.lift + 0.05 * k, rope: 5.2 + 1.6 * k };
}
