// Training module "Put the rig in place" (ROADMAP 1h.3b, offshore): the jack-up rig comes to the wellhead
// platform, stands up on its legs, tests the ground with ballast water, pushes its cantilever over the
// platform and brings the drill string in line with one well slot.
// ILLUSTRATIVE (Class C): our own rig in our own scene. Ways, speeds, depths and the sinking of the feet are
// chosen for a believable response and run much faster than in reality. There is no soil calculation, no
// weight, no weather limit, no capacity and no approved move procedure in it, and the refusals and
// automatic stops belong to this training model.
import { clamp, keysOf, round, toward } from '../machine.js';

/** Metres of our own scene. Height 0 of the hull is its working height; ext: how far the legs are pushed down. */
export const PLACE = Object.freeze({
  far: 40, // where the tow begins
  near: 8, // from here on the rig comes in slowly
  afloat: -16.5, // height of the hull while it floats
  dry: -12, // from here on it is clear of the water
  legs: 62.5, // the legs are down and the hull stands at its working height
  touch: 43.6, // the feet reach the seabed below the floating hull
  low: 2.5, // gap above the water in which the ground is tested
  sink: [0.9, 1.5], // how far the feet settle below the rig, and below the ballast water on top of it
  package: 16, // the well centre stands this far behind the platform while the cantilever is pulled in
  reach: 19, side: 3,
});
/** The free slots: where the well centre has to go, from the middle slot of the first row. */
export const TARGETS = Object.freeze({ 1: { x: 0, side: 3 }, 2: { x: 0, side: 0 }, 5: { x: -3, side: 0 } });

/** Longest ways of what the scene moves, m. Hull and legs count upward: 1 = working height, 1 = pulled up while the rig floats. */
export const WAYS = Object.freeze({ away: PLACE.far, hull: -PLACE.afloat, legs: PLACE.legs + PLACE.afloat, reach: PLACE.reach, side: PLACE.side });
/** The moves of `scene` in metres from the working position; hull and legs are heights. */
export const metersOf = (m) => ({ away: m.away * WAYS.away, hull: (m.hull - 1) * WAYS.hull, legs: m.legs * WAYS.legs, reach: m.reach * WAYS.reach, side: m.side * WAYS.side });

const AXIS = Object.freeze({ tow: { slow: 0.7, fast: 2.2, a: 0.7 }, jack: { slow: 1.1, fast: 3.2, a: 1.6 }, reach: { slow: 0.45, fast: 1.4, a: 0.7 }, side: { slow: 0.25, fast: 0.6, a: 0.5 } });
const FILL = 7, DRAIN = 5, SETTLE = [0.6, 0.3], SET = 4; // s; m/s; s in which the pressure control equipment is put in its place
const NEAR = 1e-3, LINE = 0.05; // m: exactly there; in line
const FULL = PLACE.sink[0] + PLACE.sink[1];

/** The rig far away: it floats, the legs are up, everything is pulled in. */
export const JACKUP_STATE = {
  away: PLACE.far, ext: 0, reach: 0, side: 0, vt: 0, vj: 0, vr: 0, vs: 0, towLever: 0, jackLever: 0, reachLever: 0, sideLever: 0, fast: false, halting: false,
  sunk: 0, pressed: 0, filling: false, water: 0, tested: false, slot: '2', wanted: 'none', locked: false, set: 0, hit: 'none', hits: 0, halts: 0,
};
/** It stands at its working height, with the ground tested. */
export const STANDING = { away: 0, ext: PLACE.legs, sunk: PLACE.sink[0], pressed: PLACE.sink[1], tested: true };

const LEVERS = ['towLever', 'jackLever', 'reachLever', 'sideLever'], SPEEDS = ['vt', 'vj', 'vr', 'vs'];
const settled = (s) => s.sunk + s.pressed;
/** Height of the hull: it floats until the feet carry it. */
export const hullOf = (s) => Math.max(PLACE.afloat, s.ext + FULL - settled(s) - PLACE.legs);
/** Height of the legs above the place where they stand in the end. */
export const legsOf = (s) => hullOf(s) + PLACE.legs - s.ext;
const gapOf = (s) => hullOf(s) - PLACE.dry;
/** Share of the weight that the legs carry. */
const loadOf = (s) => clamp((hullOf(s) - PLACE.afloat) / (PLACE.dry - PLACE.afloat), 0, 1);
const touchOf = (s) => PLACE.touch + settled(s);
/** How far the cantilever and the drill floor have to go for the chosen slot. */
const wayTo = (s) => PLACE.package + s.away - TARGETS[s.slot].x;
const off = (s) => [wayTo(s) - s.reach, TARGETS[s.slot].side - s.side];
const inLine = (s) => off(s).every((d) => Math.abs(d) <= LINE);
const still = (s) => LEVERS.every((k) => s[k] === 0) && SPEEDS.every((k) => s[k] === 0);
const up = (s) => hullOf(s) > -LINE;

/** Moves x with the wanted speed and comes to rest exactly at the next stop ahead. */
function drive(x, v, want, stops, a, dt) {
  const dir = Math.sign(want);
  let goal = null;
  if (dir) for (const q of stops) { const d = (q - x) * dir; if (d > NEAR && (goal === null || d < (goal - x) * dir)) goal = q; }
  if (dir && goal === null) return { x, v: 0, goal: x };
  if (dir) want = dir * Math.min(Math.abs(want), Math.max(0.05, 0.8 * Math.sqrt(2 * a * Math.max(0, (goal - x) * dir - Math.abs(v) * dt))));
  v = toward(v, want, a * dt);
  const next = x + v * dt;
  return dir && (goal - next) * dir <= NEAR ? { x: goal, v: 0, goal } : { x: next, v, goal: null };
}

export function stepJackup(s, dt) {
  const move = (pos, v, lever, axis, stops, name, [lo, hi]) => {
    const A = AXIS[axis], dir = Math.sign(s[lever] || s[v]), r = drive(s[pos], s[v], s[lever] * (s.fast ? A.fast : A.slow), stops, s.halting ? A.a * 4 : A.a, dt);
    s[pos] = clamp(r.x, lo, hi);
    s[v] = Math.abs(r.v) < 1e-9 ? 0 : r.v;
    if (r.goal !== null) { s[lever] = 0; s.hit = name(r.goal, dir); s.hits += 1; }
  };
  const same = (a, b) => Math.abs(a - b) <= NEAR * 2;
  move('away', 'vt', 'towLever', 'tow', s.fast && s.towLever < 0 ? [PLACE.near] : [0, PLACE.far], (q) => (q === 0 ? 'atPlace' : q === PLACE.near ? 'nearStop' : 'farAway'), [0, PLACE.far]);
  const touch = touchOf(s), low = PLACE.dry + PLACE.low + PLACE.legs - FULL + settled(s);
  move('ext', 'vj', 'jackLever', 'jack', [0, touch, s.tested ? PLACE.legs : low], (q, dir) => (q === 0 ? 'legsUp' : same(q, touch) ? (dir < 0 ? 'floats' : 'feetDown') : s.tested ? 'atWork' : 'lowGap'), [0, PLACE.legs]);
  const want = wayTo(s), aside = TARGETS[s.slot].side;
  move('reach', 'vr', 'reachLever', 'reach', s.fast ? [0, PLACE.reach] : [0, want, PLACE.reach].filter((q) => q <= PLACE.reach), (q) => (same(q, want) ? 'reachLine' : q === 0 ? 'reachIn' : 'reachEnd'), [0, PLACE.reach]);
  move('side', 'vs', 'sideLever', 'side', s.fast ? [0, PLACE.side] : [0, aside, PLACE.side], (q) => (same(q, aside) ? 'sideLine' : q === 0 ? 'sideBack' : 'sideEnd'), [0, PLACE.side]);
  if (s.halting && still(s)) s.halting = false;
  // ---- the ground gives way a little below the feet, first under the rig, then under the water on top of it
  s.water = clamp(s.water + (s.filling ? dt / FILL : -dt / DRAIN), 0, 1);
  const load = loadOf(s);
  s.sunk = Math.max(s.sunk, toward(s.sunk, PLACE.sink[0] * load, SETTLE[0] * dt));
  if (load >= 1) s.pressed = Math.max(s.pressed, toward(s.pressed, PLACE.sink[1] * s.water, SETTLE[1] * dt));
  if (s.water >= 1 && s.pressed >= PLACE.sink[1] - 1e-9) s.tested = true;
  if (s.ext < PLACE.touch - 0.05) { s.sunk = 0; s.pressed = 0; s.tested = false; } // the feet have left the ground: another place is another ground
  s.set = clamp(s.set + (s.locked ? dt : -dt) / SET, 0, 1);
}

const feetWord = (s) => (s.ext <= NEAR ? 'up' : s.ext < touchOf(s) - NEAR * 2 && hullOf(s) <= PLACE.afloat ? 'hang' : loadOf(s) < 1 ? 'touch' : s.tested ? 'firm' : 'carry');
export function viewJackup(s) {
  const [dx, dz] = off(s), load = loadOf(s);
  return {
    away: round(s.away, 3), awayM: round(s.away, 1), ext: round(s.ext, 3), hull: round(hullOf(s), 3), legs: round(legsOf(s), 3), gap: round(Math.max(0, gapOf(s)), 1), loadPercent: round(load * 100), load: round(load, 3),
    floats: load <= 0, clear: load >= 1, feet: feetWord(s), touches: s.ext >= touchOf(s) - NEAR * 2, legsUp: s.ext <= NEAR, atWork: up(s), low: gapOf(s) >= PLACE.low - LINE || s.tested,
    filling: s.filling, water: round(s.water, 3), waterPercent: round(s.water * 100), full: s.water >= 1, dry: s.water <= 0, tested: s.tested, sinking: load >= 1 && s.pressed < PLACE.sink[1] * s.water - 1e-6, settled: round(settled(s), 3),
    reach: round(s.reach, 3), side: round(s.side, 3), dx: round(dx, 3), dz: round(dz, 3), along: round(Math.abs(dx), 1), across: round(Math.abs(dz), 1), inLine: inLine(s), line: s.locked ? 'locked' : inLine(s) ? 'line' : 'off',
    slot: s.slot, wanted: s.wanted, locked: s.locked, set: round(s.set, 2), bopSet: s.set >= 1, atPlace: s.away <= NEAR,
    towLever: s.towLever, jackLever: s.jackLever, reachLever: s.reachLever, sideLever: s.sideLever, fast: s.fast, still: still(s), jacking: s.vj !== 0, towing: s.vt !== 0, skidding: s.vr !== 0 || s.vs !== 0, runsOut: LEVERS.every((k) => s[k] === 0) && !still(s),
    hit: s.hit, hits: s.hits, halts: s.halts,
  };
}

const lever = (key, reason) => ({
  when(s, arg) {
    if (![-1, 0, 1].includes(arg)) return 'unknown';
    if (s[key] === arg) return 'already';
    return arg === 0 ? null : reason(s, arg);
  },
  do(s, arg) { s[key] = arg; s.halting = false; },
});
/** One kind of movement at a time. */
const others = (s, own) => LEVERS.some((k, i) => !own.includes(k) && (s[k] !== 0 || s[SPEEDS[i]] !== 0));
const skid = (pos, end) => (s, arg) => (s.locked ? 'lockedNow' : !up(s) ? 'hullLow' : others(s, ['reachLever', 'sideLever']) ? 'stillMoves' : (arg > 0 ? s[pos] >= end - NEAR : s[pos] <= NEAR) ? 'endOfWay' : null);
const commands = {
  choose: { when: (s, arg) => (!(arg in TARGETS) ? 'unknown' : s.slot === arg ? 'already' : s.locked ? 'lockedNow' : s.reachLever || s.sideLever || s.vr || s.vs ? 'stillMoves' : null), do: (s, arg) => { s.slot = arg; } },
  tow: lever('towLever', (s, arg) => (s.ext > NEAR ? 'legsDown' : others(s, ['towLever']) ? 'stillMoves' : (arg > 0 ? s.away >= PLACE.far - NEAR : s.away <= NEAR) ? 'endOfWay' : arg < 0 && s.fast && s.away <= PLACE.near + NEAR ? 'nearFast' : null)),
  jack: lever('jackLever', (s, arg) => {
    if (others(s, ['jackLever'])) return 'stillMoves';
    if (s.locked || s.reach > NEAR || s.side > NEAR) return 'cantileverOut';
    if (s.filling || s.water > 0) return 'waterIn';
    if (arg > 0 ? s.ext >= PLACE.legs - NEAR : s.ext <= NEAR) return 'endOfWay';
    return arg > 0 && !s.tested && gapOf(s) >= PLACE.low - LINE ? 'untested' : null;
  }),
  reach: lever('reachLever', skid('reach', PLACE.reach)), skid: lever('sideLever', skid('side', PLACE.side)),
  fill: { when: (s) => (s.filling ? 'already' : s.jackLever || s.vj ? 'stillMoves' : loadOf(s) < 1 || (!s.tested && gapOf(s) < PLACE.sink[1] - s.pressed + 0.4) ? 'raiseFirst' : s.tested ? 'testedNow' : null), do: (s) => { s.filling = true; } },
  drain: { when: (s) => (!s.filling ? 'already' : null), do: (s) => { s.filling = false; } },
  goFast: { when: (s) => (s.fast ? 'already' : s.towLever < 0 && s.away <= PLACE.near + NEAR ? 'nearFast' : null), do: (s) => { s.fast = true; } },
  goSlow: { when: (s) => (s.fast ? null : 'already'), do: (s) => { s.fast = false; } },
  lock: { when: (s) => (s.locked ? 'already' : !still(s) ? 'stillMoves' : !up(s) ? 'hullLow' : !inLine(s) ? 'notInLine' : null), do: (s) => { s.locked = true; } },
  unlock: { when: (s) => (s.locked ? null : 'already'), do: (s) => { s.locked = false; } },
  halt: { when: (s) => (still(s) ? 'standsStill' : null), do(s) { for (const k of LEVERS) s[k] = 0; s.halting = true; s.halts += 1; } },
};

const HITS = ['atPlace', 'nearStop', 'farAway', 'legsUp', 'floats', 'feetDown', 'lowGap', 'atWork', 'reachLine', 'reachIn', 'reachEnd', 'sideLine', 'sideBack', 'sideEnd'];
function effects(a, b) {
  const hit = b.hits > a.hits, halted = b.halts > a.halts, turned = (k) => b[k] !== a[k], stops = (k) => turned(k) && !b[k] && !hit && !halted;
  return keysOf([
    ['chosen', b.slot !== a.slot], ['comesIn', turned('towLever') && b.towLever < 0], ['goesOut', turned('towLever') && b.towLever > 0], ['towStops', stops('towLever')],
    ['legsDown', turned('jackLever') && b.jackLever > 0 && !b.touches], ['hullUp', turned('jackLever') && b.jackLever > 0 && b.touches], ['hullDown', turned('jackLever') && b.jackLever < 0 && !b.floats], ['legsRise', turned('jackLever') && b.jackLever < 0 && b.floats], ['jackStops', stops('jackLever')],
    ['clear', b.clear && !a.clear], ['wet', !b.clear && a.clear],
    ['fills', b.filling && !a.filling], ['sinks', b.settled > 1.3 && a.settled <= 1.3], ['tested', b.tested && !a.tested], ['drains', !b.filling && a.filling], ['empty', b.dry && !a.dry],
    ['goesOver', turned('reachLever') && b.reachLever > 0], ['pulledIn', turned('reachLever') && b.reachLever < 0], ['reachStops', stops('reachLever')],
    ['goesAside', turned('sideLever') && b.sideLever > 0], ['goesBack', turned('sideLever') && b.sideLever < 0], ['sideStops', stops('sideLever')],
    ['fastOn', b.fast && !a.fast], ['slowOn', !b.fast && a.fast], ['halted', halted],
    ...HITS.map((k) => [k, hit && b.hit === k]), ['centred', b.inLine && b.still && !(a.inLine && a.still)],
    ['lockedIn', b.locked && !a.locked], ['bopStands', b.bopSet && !a.bopSet], ['released', !b.locked && a.locked],
  ]);
}

const rules = {
  jack: (v, arg) => (arg > 0 && !v.atPlace && v.floats && !v.touches ? 'lowerFar' : null),
  drain: (v) => (v.tested ? null : 'drainEarly'),
  reach: (v, arg) => (arg > 0 && v.fast && v.dx > LINE && v.dx < 5 ? 'passFast' : null),
};
const hints = {
  towIn: { cmd: 'tow', arg: -1 }, towStop: { cmd: 'tow', arg: 0 }, jackDown: { cmd: 'jack', arg: 1 }, jackRaise: { cmd: 'jack', arg: 1 }, jackUp: { cmd: 'jack', arg: -1 }, jackStop: { cmd: 'jack', arg: 0 },
  reachOut: { cmd: 'reach', arg: 1 }, reachIn: { cmd: 'reach', arg: -1 }, reachStop: { cmd: 'reach', arg: 0 }, sideOut: { cmd: 'skid', arg: 1 }, sideBack: { cmd: 'skid', arg: -1 }, sideStop: { cmd: 'skid', arg: 0 },
  goSlow: { cmd: 'goSlow' }, fill: { cmd: 'fill' }, drain: { cmd: 'drain' }, lock: { cmd: 'lock' }, unlock: { cmd: 'unlock' }, chooseOne: { cmd: 'choose', arg: '1' },
  comesIn: { part: 'hull' }, legsGo: { part: 'legs' }, hullGoes: { part: 'hull' }, waitSink: { part: 'feet' }, waitDrain: { part: 'tanks' }, goesOver: { part: 'cantilever' }, goesAside: { part: 'floor' }, waitStill: { part: 'hull' },
};

// ---- what is missing now: every function gives the key of a help sentence, or null when its goal is reached
const rest = (v) => (v.towLever ? 'towStop' : v.jackLever ? 'jackStop' : v.reachLever ? 'reachStop' : v.sideLever ? 'sideStop' : !v.still ? 'waitStill' : null);
const pulledIn = (v) => (v.locked ? 'unlock' : v.reach > NEAR ? (v.reachLever < 0 ? 'goesOver' : 'reachIn') : v.side > NEAR ? (v.sideLever < 0 ? 'goesAside' : 'sideBack') : v.skidding ? 'waitStill' : null);
const noWater = (v) => (v.filling ? 'drain' : !v.dry ? 'waitDrain' : null);
/** The rig stands above the right place. */
function toPlace(v) {
  if (v.atPlace) return v.towLever || v.towing ? rest(v) : null;
  if (!v.legsUp) return pulledIn(v) || noWater(v) || (v.jackLever < 0 ? 'legsGo' : 'jackUp');
  return v.jackLever ? 'jackStop' : v.jacking ? 'waitStill' : v.fast ? 'goSlow' : v.towLever < 0 ? 'comesIn' : 'towIn';
}
const toFeet = (v) => toPlace(v) || (v.touches ? null : v.jackLever > 0 ? 'legsGo' : 'jackDown');
const toLow = (v) => toFeet(v) || (v.low ? null : v.jackLever > 0 ? 'hullGoes' : noWater(v) || 'jackRaise');
const toTested = (v) => (v.tested ? toPlace(v) : toFeet(v) || (v.filling ? 'waitSink' : v.clear && v.gap >= PLACE.low - v.settled + PLACE.sink[0] - 0.2 ? rest(v) || 'fill' : toLow(v)));
const toDry = (v) => toTested(v) || noWater(v);
const toWork = (v) => (v.atWork && v.tested ? toDry(v) : toDry(v) || (v.jackLever > 0 ? 'hullGoes' : 'jackRaise'));
function toReach(v) {
  if (Math.abs(v.dx) <= LINE) return v.reachLever ? 'reachStop' : null;
  const need = toWork(v), dir = Math.sign(v.dx);
  if (need) return need;
  if (v.locked) return 'unlock';
  return v.fast ? 'goSlow' : v.reachLever === dir ? 'goesOver' : v.jackLever || v.jacking ? rest(v) : dir > 0 ? 'reachOut' : 'reachIn';
}
function toLine(v) {
  if (Math.abs(v.dz) <= LINE) return v.sideLever ? 'sideStop' : toReach(v);
  const need = toWork(v), dir = Math.sign(v.dz);
  if (need) return need;
  if (v.locked) return 'unlock';
  return v.fast ? 'goSlow' : v.sideLever === dir ? 'goesAside' : v.jackLever || v.jacking ? rest(v) : dir > 0 ? 'sideOut' : 'sideBack';
}
const toLock = (v) => (v.locked ? null : toReach(v) || toLine(v) || rest(v) || 'lock');
const toSlot = (v) => (v.slot === '1' ? null : v.locked ? 'unlock' : v.skidding || v.reachLever || v.sideLever ? rest(v) : 'chooseOne');

const three = (list) => list.map(([id, arg]) => ({ id, arg }));
const controls = [
  { id: 'slot', kind: 'select', row: true, cmd: 'choose', field: 'slot', part: 'slot', positions: Object.keys(TARGETS).map((id) => ({ id: 'slot' + id, arg: id })) },
  { id: 'tow', kind: 'lever', row: true, cmd: 'tow', field: 'towLever', part: 'hull', positions: three([['in', -1], ['stop', 0], ['out', 1]]) },
  { id: 'jack', kind: 'lever', row: true, cmd: 'jack', field: 'jackLever', part: 'jacks', positions: three([['down', 1], ['stop', 0], ['up', -1]]) },
  { id: 'tanks', kind: 'toggle', on: 'fill', off: 'drain', field: 'filling', words: 'tanks', part: 'tanks' },
  { id: 'reach', kind: 'lever', row: true, cmd: 'reach', field: 'reachLever', part: 'cantilever', positions: three([['out', 1], ['stop', 0], ['in', -1]]) },
  { id: 'side', kind: 'lever', row: true, cmd: 'skid', field: 'sideLever', part: 'floor', positions: three([['aside', 1], ['stop', 0], ['back', -1]]) },
  { id: 'speed', kind: 'toggle', on: 'goFast', off: 'goSlow', field: 'fast', words: 'speed' },
  { id: 'lock', kind: 'toggle', on: 'lock', off: 'unlock', field: 'locked', words: 'lock', part: 'string' },
  { id: 'halt', kind: 'button', cmd: 'halt' },
];
const readouts = [
  { id: 'wanted', words: 'wanted' }, { id: 'away', field: 'awayM', max: PLACE.far }, { id: 'feet', words: 'feet' }, { id: 'load', field: 'loadPercent', max: 100 }, { id: 'gap', field: 'gap', max: -PLACE.dry }, { id: 'water', field: 'waterPercent', max: 100 },
  { id: 'along', field: 'along', max: PLACE.reach }, { id: 'across', field: 'across', max: PLACE.side }, { id: 'line', words: 'line' },
];
const DOWN = ['away', 'feet', 'load', 'gap', 'water'], OVER = ['along', 'across', 'line'];
const machine = { id: 'jackup', initial: JACKUP_STATE, commands, step: stepJackup, view: viewJackup };

export const jackup = {
  id: 'jackup', environment: 'offshore', station: 'rig',
  items: ['hs-ju-hull', 'hs-ju-legs', 'hs-ju-jacking', 'hs-ju-spudcans', 'hs-ju-cantilever', 'hs-wh-slots'],
  parts: ['hull', 'legs', 'feet', 'jacks', 'tanks', 'gap', 'cantilever', 'floor', 'slot', 'string'],
  machine, effects, rules, hints, controls, readouts,
  /** moves: shares 0..1 of the ways in WAYS, see metersOf; effects: water 0..1, load 0..1, slot, inLine, set 0..1 */
  scene: (v) => ({ moves: { away: round(v.away / WAYS.away, 5), hull: round(clamp(1 + v.hull / WAYS.hull, 0, 1), 5), legs: round(clamp(v.legs / WAYS.legs, 0, 1), 5), reach: round(v.reach / WAYS.reach, 5), side: round(v.side / WAYS.side, 5) }, effects: { water: v.water, load: v.load, slot: v.slot, inLine: v.inLine, locked: v.locked, set: v.set, floats: v.floats, tested: v.tested } }),
  lessons: [
    {
      id: 'works', mode: 'learn', readouts: ['away', 'gap', 'load', 'along', 'across'], start: { away: 26, slot: '1' },
      steps: [
        { id: 'tow', part: 'hull', demo: [['goFast'], ['tow', -1], (v) => v.hits > 0, ['goSlow'], ['tow', -1], (v) => v.atPlace && v.still] },
        { id: 'legs', part: 'feet', demo: [['goFast'], ['jack', 1], (v) => v.touches && v.still] },
        { id: 'lift', part: 'gap', demo: [['goSlow'], ['jack', 1], (v) => v.low && v.still] },
        { id: 'test', part: 'tanks', demo: [['fill'], (v) => v.tested, 1, ['drain'], (v) => v.dry] },
        { id: 'work', part: 'jacks', demo: [['jack', 1], (v) => v.atWork && v.still] },
        { id: 'reach', part: 'cantilever', demo: [['goFast'], ['reach', 1], (v) => v.reach > 11, ['goSlow'], (v) => v.along === 0 && v.still] },
        { id: 'side', part: 'floor', demo: [['skid', 1], (v) => v.inLine && v.still] },
        { id: 'line', part: 'string', demo: [['lock'], (v) => v.bopSet, 1] },
      ],
    },
    {
      id: 'stand', mode: 'guided', readouts: DOWN, controls: ['tow', 'jack', 'tanks', 'speed', 'halt'], start: { away: 14 },
      steps: [
        { id: 'tow', part: 'hull', goal: (v) => v.atPlace && !v.towing, help: toPlace },
        { id: 'legs', part: 'feet', goal: (v) => v.atPlace && v.touches, help: toFeet },
        { id: 'lift', part: 'gap', goal: (v) => v.atPlace && v.low && v.clear, help: (v) => (v.clear ? toLow(v) : toFeet(v) || (v.jackLever > 0 ? 'hullGoes' : noWater(v) || 'jackRaise')) },
        { id: 'test', part: 'tanks', goal: (v) => v.atPlace && v.tested, help: toTested },
        { id: 'drain', part: 'tanks', goal: (v) => v.atPlace && v.tested && v.dry, help: toDry },
        { id: 'work', part: 'jacks', hold: 1, goal: (v) => v.atPlace && v.tested && v.atWork && v.still, help: (v) => toWork(v) || rest(v) },
      ],
    },
    {
      id: 'over', mode: 'guided', readouts: OVER, controls: ['slot', 'reach', 'side', 'speed', 'lock', 'halt'], start: { ...STANDING },
      steps: [
        { id: 'slot', part: 'slot', goal: (v) => v.slot === '1', help: toSlot },
        { id: 'reach', part: 'cantilever', goal: (v) => v.slot === '1' && Math.abs(v.dx) <= LINE && !v.reachLever, help: (v) => toSlot(v) || toReach(v) },
        { id: 'side', part: 'floor', goal: (v) => v.slot === '1' && v.inLine && v.still, help: (v) => toSlot(v) || toReach(v) || toLine(v) || rest(v) },
        { id: 'lock', part: 'string', hold: 1, goal: (v) => v.slot === '1' && v.locked && v.bopSet, help: (v) => toSlot(v) || toLock(v) || (v.bopSet ? null : 'waitStill') },
      ],
    },
    { id: 'practice', mode: 'practice', readouts: [...DOWN, ...OVER], start: { away: 20 }, discover: ['nearStop', 'feetDown', 'sinks', 'floats', 'reachLine', 'centred'] },
    {
      id: 'drill', mode: 'assess',
      start(rng) { const names = Object.keys(TARGETS), pick = () => names[Math.floor(rng() * names.length)]; return { wanted: pick(), slot: pick(), away: 10 + 4 * Math.floor(rng() * 5), fast: rng() < 0.5 }; },
      criteria: [
        { id: 'rightSlot', repeat: 'over', test: ({ view: v }) => v.locked && v.slot === v.wanted },
        { id: 'firm', repeat: 'stand', test: ({ view: v }) => v.atPlace && v.tested && v.dry && v.atWork },
        { id: 'careful', must: false, repeat: 'stand', test: ({ harm }) => harm() === 0 },
        { id: 'exact', must: false, repeat: 'over', test: ({ seen }) => !seen('reachEnd', 'sideEnd') },
        { id: 'noRefusal', must: false, repeat: 'works', test: ({ refused }) => refused() === 0 },
      ],
    },
  ],
};
