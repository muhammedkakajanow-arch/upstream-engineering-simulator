// Things one lifts from the floor, carries and puts down somewhere else, and who of the crew is waiting for them
// (ROADMAP 1h.5). Plain data and pure functions: what the hands do is worked out here, ../scene/loads.js draws the
// things and ../app/loadHand.js asks the player. ILLUSTRATIVE (Class C): no weights, no rule for lifting by hand.
//
// A thing stands on the middle of its bottom, its length along x. Places on the person: x to the left hand, y up, z ahead.
import { PERSON, overlap } from '../nav/bodies.js';
import { floorAt } from '../nav/navGrid.js';
import { holding } from '../people/acts.js';
import { across, add, mul, sub, unit } from '../people/math.js';

/** half: [length, width] / 2; h: height; bar: where one hand holds it, wide: so much further from the leg; sides: [x, y] where two hands hold it. */
export const KINDS = {
  toolbox: { half: [0.25, 0.11], h: 0.27, bar: [0, 0.262, 0] },
  bucket: { half: [0.15, 0.15], h: 0.3, bar: [0, 0.43, 0], down: 0.3, wide: 0.04 }, // the handle lies down when nobody holds it
  parts: { half: [0.24, 0.17], h: 0.22, sides: [0.245, 0.17] },
  tools: { half: [0.26, 0.15], h: 0.2, stays: true }, // an open toolbox that somebody of the crew takes from; nobody carries it
};
/** Where the things stand at the beginning, in the frame of their place, and who asks for them. yaw as for a figure. */
export const THINGS = {
  site: [
    { id: 'site-toolbox', kind: 'toolbox', at: [-20.2, 0, 21.3], yaw: 0.35, who: 'crew-mechanic' },
    { id: 'site-bucket', kind: 'bucket', at: [1.4, 7, -10.2], yaw: 0, who: 'crew-floor-2' },
    { id: 'site-parts', kind: 'parts', at: [-14.4, 0, 26.2], yaw: 0.1, who: 'crew-electrician' },
  ],
  jackup: [
    { id: 'jackup-bucket', kind: 'bucket', at: [5.0, 7, 7.25], yaw: 0, who: 'of-crew-floor-1' },
    { id: 'jackup-toolbox', kind: 'toolbox', at: [42.2, -7, 11.6], yaw: 0.1, who: 'of-crew-mechanic' },
  ],
  platform: [
    { id: 'platform-toolbox', kind: 'toolbox', at: [6.2, 7, -2.1], yaw: 0.2, who: 'pf-crew-mechanic' },
    { id: 'platform-parts', kind: 'parts', at: [10.3, 0, -3.4], yaw: 0.12, who: 'pf-crew-instrument' },
  ],
};
/** origin: where the frame of the place stands in the world. */
export const thingsOf = (place, origin = [0, 0, 0]) => THINGS[place].map((d) => ({ ...d, place, homePlace: place, home: add(d.at, origin), at: add(d.at, origin), yaw: d.yaw, homeYaw: d.yaw, done: false }));
export const KIND = (thing) => KINDS[thing.kind];
export const bothHands = (thing) => Boolean(KIND(thing).sides);
/** What stands on the floor is in the way: a body of ../nav/bodies.js. */
export const thingBody = (d) => ({ kind: 'load', x: d.at[0], y: d.at[1], z: d.at[2], hx: KIND(d).half[0], hz: KIND(d).half[1], h: KIND(d).h, yaw: d.yaw });

/** So near and so much in front of the eyes (rad) a thing is offered; so near the crew is spoken to, and gets what was brought. */
export const NEAR = { thing: 1.35, ahead: 1.0, person: 2.1, facing: 0.62, give: 2.4 };
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const flat = (p, w) => Math.hypot(p[0] - w.x, p[2] - w.z);
/** From the walker (yaw 0 looks to −z) to a place: how far off the middle of the view, rad. */
export const aside = (p, w) => Math.abs(wrap(Math.atan2(-(p[0] - w.x), -(p[2] - w.z)) - w.yaw));
/** The thing in front of the walker, or null. */
export function thingNear(list, w) {
  let best = null;
  for (const d of list) {
    const l = flat(d.at, w), a = aside(d.at, w);
    if (Math.abs(d.at[1] - w.y) > 0.5 || l > NEAR.thing || (a > NEAR.ahead && l > 0.55)) continue;
    if (!best || l + a * 0.5 < best.s) best = { d, s: l + a * 0.5 };
  }
  return best && best.d;
}
/** The person one stands in front of, or null. people: [{ id, pos: { x, y, z } }]; far: so near (m). */
export function personNear(people, w, far = NEAR.person, facing = NEAR.facing) {
  let best = null;
  for (const p of people) {
    const at = [p.pos.x, p.pos.y, p.pos.z], l = flat(at, w);
    if (Math.abs(at[1] - w.y) > 0.8 || l > far || l < 0.2 || aside(at, w) > facing) continue;
    if (!best || l < best.l) best = { p, l };
  }
  return best && best.p;
}
/** Place for the feet beside a thing: an arm's length from it, on the side of the walker. */
export function besideThing(d, w) {
  const l = flat(d.at, w) || 1, k = KIND(d), body = thingBody(d), on = (m) => [d.at[0] + ((w.x - d.at[0]) / l) * m, d.at[1], d.at[2] + ((w.z - d.at[2]) / l) * m];
  let away = 0.3 + (k.sides ? k.half[1] : 0.16);
  while (away < 0.8 && overlap(body, on(away)[0], on(away)[2], PERSON.r + 0.01)) away += 0.03; // the feet are not in it
  return on(away);
}
const TRIES = [0, 0.35, -0.35, 0.75, -0.75, 1.2, -1.2], FAR = [0.5, 0.58, 0.68, 0.8];
/**
 * A level piece of floor in front of the walker where the thing fits, { at, yaw } or null. free(x, y, z, r, h): nothing
 * else stands there.
 */
export function spotFor(d, w, grid, free = () => true) {
  const { half, h } = KIND(d), r = Math.max(...half);
  for (const l of FAR) for (const a of TRIES) {
    const v = w.yaw + a, x = w.x - Math.sin(v) * l, z = w.z - Math.cos(v) * l, y = floorAt(grid, x, z, w.y, 0.25, 0.25), yaw = v + (KIND(d).sides ? Math.PI : Math.PI / 2);
    if (y === null || Math.abs(y - w.y) > 0.25) continue;
    const c = Math.cos(yaw), s = Math.sin(yaw), level = [[1, 1], [1, -1], [-1, 1], [-1, -1]].every(([i, j]) => { const p = i * half[0], q = j * half[1], f = floorAt(grid, x + p * c + q * s, z - p * s + q * c, y, 0.1, 0.1); return f !== null && Math.abs(f - y) < 0.05; });
    if (level && free(x, y, z, r, h)) return { at: [x, y, z], yaw: wrap(yaw) };
  }
  return null;
}

// ------------------------------------------------------------ on the person
/** Where a thing is while it is carried, counted from the person; turn: its length against the direction of the figure. */
const CARRIED = { one: { at: [0.29, 0.765, 0.02], turn: -Math.PI / 2 }, two: { at: [0, 0.93, 0.36], turn: 0 } };
const turned = (p, yaw) => { const s = Math.sin(yaw), c = Math.cos(yaw); return [p[0] * c + p[2] * s, p[1], -p[0] * s + p[2] * c]; };
/** person: { x, y, z, yaw, size } of the figure (yaw 0 looks to +z); step: metres walked, for the swing of the load. */
export function carriedAt(d, person, step = 0) {
  const k = KIND(d), way = k.sides ? CARRIED.two : CARRIED.one, { x, y, z, yaw, size = 1 } = person, swing = Math.sin(step * 4.1) * 0.012;
  const p = turned([(way.at[0] + (k.wide || 0)) * size, way.at[1] * size + (k.sides ? swing * 0.6 : swing), way.at[2] * size + (k.sides ? 0 : Math.cos(step * 2.05) * 0.02)], yaw);
  return { at: [x + p[0], y + p[1] - (k.sides ? 0 : k.bar[1]), z + p[2]], yaw: yaw + way.turn };
}
/** Between two places, over the floor and not through it. */
export function between(a, b, k) { const e = k * k * (3 - 2 * k); return { at: a.at.map((v, i) => v + (b.at[i] - v) * e), yaw: a.yaw + wrap(b.yaw - a.yaw) * e }; }

/** Hands on the thing where it is now: [left, right], in the world. from: where the person stands; up: 0 it stands on the floor .. 1 it hangs or is carried. */
export function handsOn(d, now, from, up = 1) {
  const k = KIND(d), ahead = unit([now.at[0] - from.x, 0, now.at[2] - from.z]), left = [ahead[2], 0, -ahead[0]];
  if (k.sides) {
    const x = turned([1, 0, 0], now.yaw), s = x[0] * left[0] + x[2] * left[2] < 0 ? -1 : 1;
    return [0, 1].map((i) => { const o = (i ? -1 : 1) * s, side = mul(x, o), dir = unit(add(add(ahead, mul(side, -0.2)), [0, -0.35 * up - 0.15, 0])); return holding(i, add(add(now.at, mul(x, o * k.sides[0])), [0, k.sides[1], 0]), dir, across(dir, [0, 1, 0]), 0.45, 0.012); });
  }
  const bar = turned(k.bar, now.yaw), along = turned([1, 0, 0], now.yaw), thumb = along[0] * ahead[0] + along[2] * ahead[2] + 0.01 * (along[0] * left[0] + along[2] * left[2]) < 0 ? mul(along, -1) : along;
  const low = k.down ? k.down + (k.bar[1] - k.down) * Math.min(1, up * 4) : k.bar[1];
  const dir = unit(add([0, -1, 0], mul(ahead, 0.35 * (1 - up))));
  return [holding(0, add(now.at, [bar[0], low, bar[2]]), dir, across(dir, thumb), 0.95), null];
}
/** The same for somebody who carries it, counted from the person: goes along with the walking. */
export function carryHands(d, step = 0) {
  const me = { x: 0, y: 0, z: 0, yaw: 0, size: 1 }, now = carriedAt(d, me, step);
  return handsOn(d, now, KIND(d).sides ? me : { x: now.at[0], z: now.at[2] - 1 }, 1);
}

// ------------------------------------------------------------ taking and putting down, piece by piece
export const LIFT = { reach: 0.62, close: 0.16, rise: 0.62, lower: 0.95, back: 0.35 };
/** Who holds what. job: { kind: 'take' | 'put', d, spot } */
export const createCarrying = () => ({ held: null, job: null, t: 0, from: null });
export function take(S, d) { if (S.held || S.job) return false; Object.assign(S, { job: { kind: 'take', d }, t: 0, from: { at: [...d.at], yaw: d.yaw } }); return true; }
export function put(S, spot) { if (!S.held || S.job) return false; Object.assign(S, { job: { kind: 'put', d: S.held, spot }, t: 0, from: null }); return true; }
/** Back where it stood at the beginning, without anybody's hands. */
export function sendHome(S, d) { if (S.held === d) S.held = null; if (S.job && S.job.d === d) S.job = null; Object.assign(d, { at: [...d.home], yaw: d.homeYaw }); }
/**
 * Every picture, with the person as the figure is drawn. Moves the thing and says what the hands do:
 * { hands, k, bend, event } or null. hands: in the world; k: how low the person is, 0 upright .. 1 at the floor;
 * bend: how far the back goes along at least;
 * event: 'took' | 'put' | 'done'.
 */
export function stepCarrying(S, dt, person, step = 0) {
  const { job } = S;
  if (!job) { if (S.held) Object.assign(S.held, carriedAt(S.held, person, step)); return null; }
  const { d } = job, was = S.t, L = LIFT, hold = carriedAt(d, person, step), at = (t) => was < t && S.t >= t;
  S.t += dt;
  let event = null, hands, k;
  if (job.kind === 'take') {
    const grip = L.reach + L.close, up = Math.max(0, Math.min(1, (S.t - grip) / L.rise)), now = between(S.from, hold, up);
    if (at(grip)) { S.held = d; event = 'took'; }
    if (S.held === d) Object.assign(d, now);
    hands = handsOn(d, now, person, up);
    if (S.t < L.reach) hands = open(hands, 1 - S.t / L.reach);
    k = S.t < grip ? 1 : 1 - up;
    if (S.t >= grip + L.rise) { S.job = null; event = event || 'done'; }
    return { hands, k, bend: 0, event };
  }
  const down = Math.min(1, S.t / L.lower), set = L.lower + L.close, now = between(hold, job.spot, down);
  if (S.t < set) Object.assign(d, now); else { Object.assign(d, { at: [...job.spot.at], yaw: job.spot.yaw }); if (S.held === d) { S.held = null; event = 'put'; } }
  hands = handsOn(d, d, person, 1 - down);
  if (S.t >= set) hands = open(hands, Math.min(1, (S.t - set) / 0.15));
  k = S.t < set ? Math.min(1, down * 8) : 1 - Math.min(1, (S.t - set) / L.back);
  if (S.t >= set + L.back) { S.job = null; event = event || 'done'; }
  return { hands: S.t > set + 0.15 ? [null, null] : hands, k, bend: S.t < set ? down * (KIND(d).sides ? 0.95 : 0.6) : 0, event };
}
/** The fingers not yet or no longer closed, the hand a little above. */
const open = (hands, k) => hands.map((h) => h && { ...h, at: sub(h.at, mul(h.dir, 0.05 * k)), grip: h.grip * (1 - 0.7 * k) });
