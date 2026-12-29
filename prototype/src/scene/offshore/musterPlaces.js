// Where people walk and sit in the exercise with the muster area and the lifeboat (ROADMAP 1h.7f2), and the way of the boat.
// Pure numbers, no three.js; everything is counted like the platform (./layout.js). ILLUSTRATIVE (Class C): places for a
// clear picture, no muster plan and no seating plan of a real platform or boat.
import { MUSTER, NAMES } from '../../ops/modules/muster.js';

const { min, max, hypot, atan2 } = Math, clamp01 = (k) => min(1, max(0, k));
/** Who of the platform is on the list of this area, in the order of coming; the last one belongs to the other area. */
export const PEOPLE = ['boats', 'separator', 'round', 'mechanic', 'instrument', 'helper', 'wells', 'rigger-1', 'rigger-2', 'control-2'].map((n) => 'pf-crew-' + n);
/** Where they are at work when the alarm begins, all of them as far from the lane to the board; and where they stand and wait. */
const WORK = [[21.6, 3.4], [23.5, 4.2], [20.3, 3.2], [25.2, 5.4], [22.6, 3.6], [24.7, 4.4], [20.9, 2.4], [25.6, 6.6], [22.0, 2.6], [23.9, 3.0]];
const PLACE = [[22.8, 9.2], [22.08, 9.2], [21.36, 9.2], [21.36, 10.35], [21.36, 11.5], [22.08, 10.35], [22.08, 11.5], [22.8, 10.35], [22.8, 11.5], [22.8, 12.4]];
/** In front of the board; the lane that leads to it, and how much of the way is left behind where it begins. */
export const AT_BOARD = [20.5, 12.9];
const LANE = [20.4, 9.2], LANE_FROM = 0.42;
/** The way back from the board to a place: through what is still empty then. */
const FROM_BOARD = (x) => [[21.1, 12.85], [x, 12.35]]; // clear of whoever stands at the board or at the winch

/** A way through points [x, y, z] as { at(metres) -> { x, y, z, yaw }, length }. */
export function wayThrough(points) {
  const legs = points.slice(1).map((b, i) => { const a = points[i], d = b.map((v, k) => v - a[k]); return { a, d, l: hypot(...d), yaw: atan2(d[0], d[2]) }; }).filter((q) => q.l > 1e-6), length = legs.reduce((s, q) => s + q.l, 0);
  return {
    length,
    at(m) {
      let left = min(length, max(0, m)), i = 0;
      while (i < legs.length - 1 && left > legs[i].l) left -= legs[i++].l;
      const { a, d, l, yaw } = legs[i], k = left / l;
      return { x: a[0] + d[0] * k, y: a[1] + d[1] * k, z: a[2] + d[2] * k, yaw };
    },
  };
}
const flat = (list) => wayThrough(list.map(([x, z]) => [x, 0, z]));
// three pieces with fixed times, so that people follow each other in the lane at the same distance
const COME = WORK.map((w, i) => [flat([w, LANE]), flat([LANE, AT_BOARD]), flat([AT_BOARD, ...FROM_BOARD(PLACE[i][0]), PLACE[i]])]), FAR = max(...COME.map((c) => c[2].length)); // the nearer place is reached a little earlier

/** Somebody between the work (0) and the place (1); back: on the way back. goes: walks just now. */
export function comeAt(i, u, back = false) {
  const [a, b, c] = COME[i], f = MUSTER.turns, after = ((u - f) / (1 - f)) * FAR, k = u < LANE_FROM ? a.at((u / LANE_FROM) * a.length) : u < f ? b.at(((u - LANE_FROM) / (f - LANE_FROM)) * b.length) : c.at(after);
  if (after >= c.length) return { ...k, yaw: 0, goes: false }; // looks at the board
  if (u <= 0) return { ...k, yaw: i * 1.3, goes: false };
  return { ...k, yaw: back ? k.yaw + Math.PI : k.yaw, goes: true };
}

// ---- into the boat: up the stair, over the small platform, through the door
const DECK = 3.6, FLOOR = 3.4;
export const FOOT = [23.95, 0, 11.05], DOOR = [22.75, 4.0, 15.4];
const UP = [[23.95, DECK, 14.2], [23.75, DECK, 14.62], [22.85, DECK, 14.66], [22.75, DECK, 14.95], DOOR, [22.75, FLOOR, 15.95]];
/** Benches: at x along the boat, side 1 away from the platform. Filled from the ends to the door. */
const SEAT = [[20.7, 1], [20.7, -1], [24.0, 1], [21.25, 1], [21.25, -1], [23.45, 1], [21.8, 1], [21.8, -1], [22.35, 1]];
const ORDER = [0, 1, 2, 7, 5, 3, 8, 6, 4], SPEED = 1.4, STAIR = 1.15, NEXT = 0.85;
export const SEAT_HIGH = 0.445;
const BOARDING = ORDER.map((i, k) => {
  const [x, side] = SEAT[k], to = flat([PLACE[i], [23.4, min(PLACE[i][1] + 0.3, 10.2)], [23.95, 10.5], [FOOT[0], FOOT[2]]]);
  const rest = wayThrough([FOOT, ...UP, [22.75, FLOOR, 16.6], [x, FLOOR, 16.8], [x, FLOOR, 16.8 + side * 0.72]]);
  return { i, k, to, rest, side, stair: wayThrough([FOOT, UP[0]]).length };
});
const START = max(...BOARDING.map((b) => b.to.length / SPEED - b.k * NEXT));
/** Seconds that everybody needs together. */
export const ALL_ABOARD = max(...BOARDING.map((b) => START + b.k * NEXT + b.stair / STAIR + (b.rest.length - b.stair) / SPEED));
const bySeat = new Map(BOARDING.map((b) => [b.i, b]));

/** Somebody on the way from the muster area into the boat; share: 0..1 of the boarding. in: past the door, where the boat carries them; sits. */
export function boardAt(i, share) {
  const b = bySeat.get(i);
  if (!b) return null;
  const t = clamp01(share) * ALL_ABOARD, foot = START + b.k * NEXT, up = b.stair / STAIR;
  if (t < foot) { const m = b.to.length - (foot - t) * SPEED; return { ...b.to.at(m), goes: m > 0, yaw: m > 0 ? b.to.at(m).yaw : 0, in: false, sits: false }; }
  const m = t < foot + up ? (t - foot) * STAIR : b.stair + (t - foot - up) * SPEED, q = b.rest.at(m), sits = m >= b.rest.length - 1e-6;
  return { ...q, yaw: sits ? (b.side > 0 ? Math.PI : 0) : q.yaw, goes: !sits, in: q.z > 15.3, sits };
}

// ---- the boat on the water: away from the platform, between it and the vessel, and out to the open sea
export const HOME = [22, 2.9, 16.8];
const SAIL = wayThrough((() => {
  const p = [[HOME[0], 0, HOME[2]], [40, 0, 16.8]], R = 11;
  for (let k = 1; k <= 12; k++) { const a = (k / 12) * (Math.PI / 2) * 0.72; p.push([40 + Math.sin(a) * R, 0, 16.8 + (1 - Math.cos(a)) * R]); }
  const [q, r] = p.slice(-2), l = hypot(r[0] - q[0], r[2] - q[2]);
  p.push([r[0] + ((r[0] - q[0]) / l) * 12, 0, r[2] + ((r[2] - q[2]) / l) * 12]);
  return p;
})());
/** Where the middle of the boat is after a share of its way; yaw: how far it has turned from its place on the platform; turn: of the rudder. */
export function sailAt(share) {
  const m = clamp01(share) * SAIL.length, q = SAIL.at(m), a = SAIL.at(m - 1.5), b = SAIL.at(m + 1.5), heading = (p) => p.yaw - Math.PI / 2;
  return { x: q.x, z: q.z, yaw: (heading(a) + heading(q) + heading(b)) / 3, turn: heading(b) - heading(a) };
}
export { NAMES };
