// What reaches the ear (pure logic, no Web Audio, no chance): how loud, from which side, and how much of it walls,
// decks and shut doors keep back. A sound comes round the corner through the open door, not straight through the wall.
import { findWay } from '../engine/graph.js';

export const OPEN = 16000; // nothing in between: nothing is taken away (Hz)
const turned = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const fade = (d, reach) => Math.max(0, 1 - d / reach) ** 1.4;

/** Where [x, z] lies as seen by the ear: 0 in front, positive to the left, up to +-pi behind. */
export const side = (ear, x, z) => turned(Math.atan2(-(x - ear.at[0]), -(z - ear.at[2])) - ear.yaw);

/**
 * scene: { spaces, links, doors, lone } lone: rooms without a link, { room: door that belongs to it }
 * ear: { zone, place, at: [x, y, z], yaw }; from: { zone, place, at: [x, y, z] }; reach: metres after which nothing is left.
 * Returns { v 0..1, pan -1..1, side: angle as in side(), cut Hz, shut: closed doors on the way }.
 */
export function hear(scene, ear, from, reach) {
  const [x, y, z] = from.at, flat = Math.hypot(x - ear.at[0], z - ear.at[2]), space = (id) => scene.spaces.find((p) => p.id === id) || {};
  const result = (v, at, cut, shut = 0) => { const a = side(ear, ...at); return { v, side: a, pan: -Math.sin(a) * 0.8 * Math.min(1, flat / 0.8), cut: Math.round(cut * (Math.abs(a) > 2 ? 0.75 : 1)), shut }; };
  const straight = Math.hypot(flat, y - ear.at[1]);
  if (from.zone !== ear.zone) return result(fade(straight, reach) * 0.4, [x, z], 480, 1);
  if (from.place === ear.place || (space(from.place).open && space(from.place).open === space(ear.place).open)) return result(fade(straight, reach), [x, z], OPEN);
  const wall = result(fade(straight, reach) * 0.22, [x, z], 340, 1);
  const way = from.place && ear.place && scene.links.length ? findWay(scene.links, from.place, [x, z], ear.place, [ear.at[0], ear.at[2]]) : null;
  if (way) {
    const shut = way.links.filter((l) => l.door && scene.doors[l.door].state !== 'open').length;
    const round = result(fade(way.length, reach) * 0.42 ** shut, way.links[way.links.length - 1].at, OPEN * 0.45 ** way.links.length * 0.2 ** shut, shut);
    return round.v > wall.v ? round : wall;
  }
  // the decks: one above the other, with rooms of their own
  const lone = [from.place, ear.place].filter((p) => p && p in scene.lone), closed = lone.filter((p) => !scene.lone[p] || scene.doors[scene.lone[p]].state !== 'open').length;
  const decks = Math.abs(Math.round((y - ear.at[1]) / 7));
  if (!lone.length && !decks) return result(fade(straight, reach), [x, z], OPEN);
  return result(fade(straight, reach) * 0.62 ** (lone.length - closed) * 0.3 ** closed * 0.4 ** decks, [x, z], OPEN * 0.4 ** (lone.length - closed) * 0.05 ** closed * 0.12 ** decks, closed);
}

/** What one walks on: { places: { id: floor }, levels: [y of the decks], wet: [[x, y, z, a, b]] }. Between two decks: stairs. */
export function floorUnder(floors, place, at) {
  if (floors.wet.some(([x, y, z, a, b]) => Math.abs(at[1] - y) < 0.4 && ((at[0] - x) / a) ** 2 + ((at[2] - z) / b) ** 2 < 0.62)) return 'wet';
  const flat = floors.levels.some((y) => Math.abs(at[1] - y) < 0.12);
  return flat ? floors.places[place] || 'plate' : 'grate';
}

/** The next thing far away: always the same row for the same start. n: how many there have been. */
export function farAway(list, n) {
  const r = (k) => { let v = (n * 7919 + k * 104729 + 12345) % 2147483647; for (let i = 0; i < 3; i++) v = (v * 48271) % 2147483647; return v / 2147483647; };
  if (!list.length) return { id: null, after: 6 };
  return { id: list[Math.floor(r(1) * list.length)], after: 8 + 17 * r(2), v: 0.35 + 0.5 * r(3), pan: (r(4) - 0.5) * 1.6, cut: 500 + 1900 * r(5) };
}
