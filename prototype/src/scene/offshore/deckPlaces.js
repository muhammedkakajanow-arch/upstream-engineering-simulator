// The ways of the helicopter and of the people in the exercise at the helideck (ROADMAP 1h.7f3). Pure numbers, no three.js;
// everything is counted like the platform (./layout.js). ILLUSTRATIVE (Class C): ways for a clear picture past everything that
// stands high here, no approach path, no safe area and no order of passengers of a real helideck.
import { DECK_TIMES, WINDS } from '../../ops/modules/helideck.js';
import { wayThrough } from './musterPlaces.js';

const { min, max, sin, cos, atan2, PI } = Math, clamp01 = (k) => min(1, max(0, k)), smooth = (k) => { const c = clamp01(k); return c * c * (3 - 2 * c); };
export const DECK = 21.9, ROOF = 19.4, PAD = [28.45, 0], POST = 20.9;
/** How the helicopter stands, for each wind: its nose against it. yaw 0 looks along +x. */
export const NOSE = [-PI / 2, PI, PI / 2];
/** The side with the open door, always the one to the stair: right 1, left -1. */
export const SIDE = [1, 1, -1];
/** A point of the helicopter, given along its nose and to its right, on the deck. */
const beside = (wind, a, r) => { const n = NOSE[wind], k = r * SIDE[wind]; return [PAD[0] + a * cos(n) + k * sin(n), PAD[1] - a * sin(n) + k * cos(n)]; };

// ---- in the air
const HOVER = DECK + 2.3, DOWN = 0.86; // where it stands in the air above the deck; from this share of the way it sinks
/** A smooth line through the points, cut into short straight pieces. */
function curve(points, n = 14) {
  const out = [], at = (i) => points[min(points.length - 1, max(0, i))];
  for (let i = 0; i < points.length - 1; i++) for (let k = 0; k < n; k++) {
    const t = k / n, [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    out.push(b.map((_, j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t)));
  }
  out.push(points[points.length - 1]);
  return wayThrough(out);
}
const mirror = (list) => list.map(([x, y, z]) => [x, y, -z]);
const IN = [[44, 36, -118], [36, 32.5, -70], [30, 28.5, -30], [28.45, 25.6, -9], [PAD[0], HOVER, 0]], OUT = [[PAD[0], HOVER + 1, 0], [28.8, 27, 14], [32, 31, 50], [42, 39, 122]];
const COME = [IN, [[60, 36, 112], [54, 33, 62], [48, 29.5, 26], [40.5, 26.4, 6], [34, 24.8, 0.3], [PAD[0], HOVER, 0]], mirror(IN)].map((p) => curve(p));
const GO = [OUT, [[PAD[0], HOVER + 1, 0], [27.2, 26.6, -5], [28.5, 29.5, -30], [36, 39, -112]], mirror(OUT)].map((p) => curve(p));
const SIDEWAYS = [[1, 0], [0.35, 1], [1, 0]]; // where it turns away to: over the open sea, never over the platform

const nose = (yaw) => atan2(-cos(yaw), sin(yaw));

function comeAt(wind, way) {
  const line = COME[wind], k = clamp01(way / DOWN), q = line.at(line.length * (1 - (1 - k) ** 1.8)), sink = smooth((way - DOWN) / (1 - DOWN));
  return { x: q.x, y: q.y + (DECK - HOVER) * sink, z: q.z, yaw: k > 0.96 ? NOSE[wind] : nose(q.yaw) };
}
function roundAt(wind, from, turn) {
  const a = comeAt(wind, from), h = COME[wind].at(0), [sx, sz] = SIDEWAYS[wind], u = smooth(turn), r = 9 + 26 * (1 - from), f = [cos(a.yaw), -sin(a.yaw)];
  const P = [[a.x, a.y, a.z], [a.x + f[0] * r * 0.7 + sx * r, a.y + 9, a.z + f[1] * r * 0.7 + sz * r], [a.x + (h.x - a.x) * 0.55 + sx * r * 1.6, a.y + (h.y - a.y) * 0.8, a.z + (h.z - a.z) * 0.55 + sz * r * 0.4], [h.x, h.y, h.z]];
  const mix = (w) => [0, 1, 2].map((j) => P.reduce((s, p, i) => s + p[j] * w[i], 0)), v = 1 - u, [x, y, z] = mix([v ** 3, 3 * v * v * u, 3 * v * u * u, u ** 3]), d = mix([-v * v, v * v - 2 * v * u, 2 * v * u - u * u, u * u]);
  return { x, y, z, yaw: atan2(-d[2], d[0]) };
}
function goAt(wind, up) {
  const line = GO[wind], k = clamp01((up - 0.2) / 0.8), q = line.at(line.length * k ** 1.7), lift = smooth(up / 0.2);
  return { x: q.x, y: up < 0.2 ? DECK + (HOVER + 1 - DECK) * lift : q.y, z: q.z, yaw: k < 0.02 ? NOSE[wind] : nose(q.yaw) };
}
/** Where the helicopter is and where its nose points to; null: none here. e: what the lesson shows; clock moves it a little while it waits. */
export function flightAt(e, clock = 0) {
  const w = e.sock;
  if (e.heli === 0) return null;
  if (e.heli === 4) return { x: PAD[0], y: DECK, z: PAD[1], yaw: NOSE[w] };
  if (e.heli === 5) return goAt(w, e.up);
  if (e.heli === 3) return roundAt(w, e.from, e.turn);
  const q = comeAt(w, e.way), k = max(0, 1 - e.way * 9);
  return { ...q, x: q.x + 2 * k * sin(clock * 0.5), y: q.y + 0.8 * k * sin(clock * 0.7), z: q.z + 2 * k * cos(clock * 0.4) };
}
/** The point where it waits, and one on its way out; for the camera. */
export const holdAt = (wind) => { const { x, y, z } = COME[wind].at(0); return [x, y, z]; }, outAt = (wind) => { const { x, y, z } = GO[wind].at(60); return [x, y, z]; };

// ---- on foot: the deck has one stair, from the roof, on the side of the panel
const FOOT = [15.3, ROOF, -2], RISE = [15.75, ROOF, -2], TOP = [18.75, DECK, -2], up = [FOOT, RISE, TOP];
const deck = ([x, z]) => [x, DECK, z];
/** The third one of the deck crew: where he waits, in front of the loose thing, at a wheel. */
export const HELPER = [16.7, ROOF, -3.5], LOOSE = [24.2, 4.9];
const HELP = [HELPER, [15.3, ROOF, -3.2], ...up];
const FETCH = wayThrough([...HELP, [20, DECK, -0.6], [23.35, DECK, 4.3]]);
const atWheel = (w) => beside(w, -1.35, 2.7), WEDGE = WINDS.map((_, w) => wayThrough([...HELP, [20, DECK, -1.9], deck(atWheel(w))])), WORKS = 0.8;
const step = (q, m, length, back) => ({ ...q, yaw: back ? q.yaw + PI : q.yaw, goes: m > 0 && m < length });
/** On the way to the loose thing (0..0.5) and back with it. */
export function fetchAt(swept) {
  const u = swept < 0.46 ? swept / 0.46 : swept < 0.54 ? 1 : (1 - swept) / 0.46, m = u * FETCH.length;
  return { ...step(FETCH.at(m), m, FETCH.length, swept > 0.5), carries: swept >= 0.5, stoops: u >= 1 };
}
/** With the wedges to the wheels and back; there the person bends down and then stands beside the helicopter. */
export function wedgeAt(wind, wedge, back) {
  const line = WEDGE[wind], m = clamp01(wedge / WORKS) * line.length, q = step(line.at(m), m, line.length, back), there = wedge >= WORKS;
  const [x, z] = atWheel(wind); // looks at the wheel
  return there ? { ...q, yaw: atan2(beside(wind, -1.35, 1.7)[0] - x, beside(wind, -1.35, 1.7)[1] - z), goes: false, stoops: wedge < 1 } : { ...q, stoops: false };
}
/** Two at the monitors: from the roof up to their place, where they look over the deck. */
const POSTS = [wayThrough([[16.9, ROOF, 8.2], [16.9, ROOF, 6.5], [16.9, POST, 4.6], [17.35, POST, 2.8]]), wayThrough([[17.8, ROOF, -9.9], [17.78, ROOF, -8.3], [17.78, POST, -6.4], [17.45, POST, -4.65]])];
export const AT_MONITOR = POSTS.map((l) => { const { x, y, z } = l.at(l.length); return [x, y, z]; });
export function postAt(i, share, back) {
  const line = POSTS[i], m = clamp01(share) * line.length, q = step(line.at(m), m, line.length, back);
  return share >= 1 || share <= 0 ? { ...q, yaw: share >= 1 ? PI / 2 : i ? 0 : PI, goes: false } : q;
}
/** Passengers: three who come, three who wait. The first of the latter is also the one who walks out too early. */
const ARRIVE = [[15.5, -7.7], [16.3, -6.5], [15.4, -5.3]], WAIT = [[15.3, 0.1], [15.3, 1.1], [15.3, 2.1]], NEXT = 1.6, OPENS = 0.8;
const door = (w) => [[...beside(w, 0.8, 0.3), DECK + 0.6], [...beside(w, 0.8, 1.15), DECK + 0.6], [...beside(w, 0.8, 1.75), DECK]].map(([x, z, y]) => [x, y, z]);
const nearDoor = (w) => deck(beside(w, 0.8, 2.6));
const LEAVE = WINDS.map((_, w) => ARRIVE.map(([x, z]) => wayThrough([...door(w), nearDoor(w), ...[...up].reverse(), [15.3, ROOF, -3.2], [x, ROOF, z]])));
const ENTER = WINDS.map((_, w) => WAIT.map(([x, z]) => wayThrough([[x, ROOF, z], [15.3, ROOF, -1.1], ...up, nearDoor(w), ...door(w).reverse()])));
const pace = (ways, seconds, first) => max(...ways.map((l, i) => l.length / (seconds - first - i * NEXT)));
/** How fast they walk, so that the last one is there when the lesson says so. */
export const PACE = { out: LEAVE.map((l) => pace(l, DECK_TIMES.out, OPENS)), in: ENTER.map((l) => pace(l, DECK_TIMES.in, 0)) };
export function leaveAt(wind, i, share) {
  const line = LEAVE[wind][i], m = max(0, (share * DECK_TIMES.out - OPENS - i * NEXT) * PACE.out[wind]);
  return { ...step(line.at(m), m, line.length), inside: m < 0.3, yaw: m >= line.length ? 0.4 - i * 0.5 : line.at(m).yaw };
}
export function enterAt(wind, i, share) {
  const line = ENTER[wind][i], m = max(0, (share * DECK_TIMES.in - i * NEXT) * PACE.in[wind]);
  return { ...step(line.at(m), m, line.length), inside: m > line.length - 0.3, yaw: m > 0 ? line.at(m).yaw : PI / 2 };
}
const STRAY = wayThrough([[WAIT[0][0], ROOF, WAIT[0][1]], [15.3, ROOF, -1.1], ...up, [20.6, DECK, -1.4]]);
export function strayAt(share, back) { const m = clamp01(share) * STRAY.length, q = step(STRAY.at(m), m, STRAY.length, back); return share >= 1 ? { ...q, goes: false } : q; }
/** Whether somebody at this height is on the deck or its stair. */
export const onDeck = (q) => q.y > ROOF + 0.02 && !(q.x < 18.4 && Math.abs(q.z + 2) > 0.6);

// ---- the crane on the side of the wells: it works beside the deck; told to rest it swings back over the platform
const REST = 2.35;
/** The next angle of its house. moves: it works; clock gives the rhythm. */
export function craneAt(slew, moves, clock, dt) {
  const want = moves ? 1.65 + 0.7 * sin(clock * 0.21) : max(REST, slew), most = 0.2 * dt;
  return slew + max(-most, min(most, want - slew));
}

