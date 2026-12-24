// Training module "Lift a load from the supply vessel" (ROADMAP 1g.5b, offshore). One pedestal crane, one
// of three loads, one landing place. ILLUSTRATIVE (Class C): the way, the speeds and the swinging are chosen
// for a believable response of our own scene. There is no weight, no load chart, no capacity, no weather
// limit and no lifting procedure in it, and the refusals and automatic stops belong to this training model.
// The vessel moves only in the picture; the model does not calculate with it.
import { clamp, keysOf, round, toward } from '../machine.js';

/** Our own scene in shares 0..1: slewing 0 beyond the vessel .. 1 beyond the landing place, reach, height of the hook. rad, m. */
export const SCALE = Object.freeze({ slew0: -1.05, turn: -2.6, near: 14, out: 11, low: -14, up: 44 });
/** Where the hook stands above each load on the vessel; land: height of the hook when the load stands on the platform. */
export const LOADS = Object.freeze({
  box: { slew: 0.1984, reach: 0.8, hook: 0.0502, land: 0.76 },
  basket: { slew: 0.1885, reach: 0.2009, hook: 0.0477, land: 0.7575 },
  tank: { slew: 0.0646, reach: 0.6455, hook: 0.045, land: 0.7548 },
});
export const MARKS = Object.freeze({ slew: 0.9215, reach: 0.2136 });
export const HEIGHTS = Object.freeze({ cargo: 0.15, rails: 0.935 }); // lowest hook beside the loads of the vessel, and near the platform
export const EDGE = 0.63; // from here on the platform is below or beside the load

const P = Object.freeze({
  slew: { slow: 0.018, fast: 0.05, ease: [4.5, 3] }, reach: { slow: 0.035, fast: 0.09, ease: [3.5, 2.5] }, hoist: { slow: 0.022, fast: 0.055, ease: [1.5, 1.2] },
  soft: 0.006, // speed at which the slow crane sets a load down
  lift: 0.012, // way of the hook in which the slings get tight and take the load
  drop: 0.14, // a boom that goes down over its whole way brings the hook down by this much
  omega: 0.85, damp: 0.14, calm: 0.45, strong: 1.2, // swinging, m
  near: { load: [0.02, 0.09], marks: [0.009, 0.06] }, // how exactly the hook must stand above a place
  slant: 0.4, walk: 6, // m the hook may be off the load; s the people need
});
export const CRANE_STATE = {
  slew: 0.42, reach: 0.5, height: 0.5, vs: 0, vr: 0, vh: 0, slewLever: 0, boomLever: 0, hoistLever: 0, fast: false, halting: false,
  load: 'box', at: 'vessel', loadSlew: LOADS.box.slew, loadReach: LOADS.box.reach, slung: false, crew: false, crewPos: 0,
  swingT: 0, swingR: 0, rateT: 0, rateR: 0, limit: null, caught: 0, rests: 0, halts: 0, landings: 0, hard: 0, rough: 0, slanted: 0, wanted: 'none',
};

const metresOf = (s) => (SCALE.near + SCALE.out * s.reach) * -SCALE.turn; // way of the hook for one share of slewing
const LEVERS = ['slewLever', 'boomLever', 'hoistLever'];
/** Places where the hook, or a load on it, may go down. */
function spots(s) {
  const L = LOADS[s.load], own = { place: 'load', slew: L.slew, reach: L.reach, floor: L.hook }, marks = { place: 'marks', ...MARKS, floor: L.land };
  if (s.at === 'hook') return [own, marks];
  return [{ ...(s.at === 'vessel' ? own : marks), slew: s.loadSlew, reach: s.loadReach }];
}
// A standing load may have scraped a little way (OFF); above it the hook has to be more exact (OVER). Together they are the whole place.
const OFF = 0.4, OVER = 1 - OFF, exact = (at) => (at === 'hook' ? 1 : OVER) + 1e-9;
const within = (q, slew, reach, k) => Math.abs(slew - q.slew) <= P.near[q.place][0] * k && Math.abs(reach - q.reach) <= P.near[q.place][1] * k;
const spotAt = (s, slew = s.slew, reach = s.reach) => spots(s).find((q) => within(q, slew, reach, exact(s.at))) || null;
/** The lowest height of the hook where nothing may be set down. */
const clearOf = (slew) => (slew < EDGE ? HEIGHTS.cargo : HEIGHTS.rails);
/** The lowest height of the hook at a place. */
export function floorAt(s, slew, reach) { const q = spotAt(s, slew, reach); return q ? q.floor : clearOf(slew); }

const IN_LINE = 2e-4; // from here on it counts as exactly in line
/** Acceleration of an axis: gentle in slow speed. */
const pull = (axis, quick) => (quick ? axis.fast / axis.ease[1] : axis.slow / axis.ease[0]);
/** Highest speed from which one still comes to rest within the way that is left. */
const curve = (way, v, a, dt) => 0.8 * Math.sqrt(2 * a * Math.max(0, way - Math.abs(v) * dt));

/** New speed of slewing or boom. targets: positions in line with a load or the marks, where the slow crane stops by itself. */
function across(s, x, v, lever, axis, targets, near, dt) {
  if (s.halting) return { v: toward(v, 0, (axis.fast / 0.7) * dt) };
  const dir = s[lever], a = pull(axis, s.fast || Math.abs(v) > axis.slow * 1.05);
  let want = dir * (s.fast ? axis.fast : axis.slow), limit = null, goal = null;
  if (dir) {
    const end = curve(dir > 0 ? 1 - x : x, v, a, dt);
    if (end < Math.abs(want)) { want = dir * end; limit = 'end'; }
    if (!s.fast) for (const q of targets) { const d = (q - x) * dir; if (d > IN_LINE && (Math.abs(v) > 1e-4 || d > near / 2) && (goal === null || d < (goal - x) * dir)) goal = q; }
    if (goal !== null) want = dir * Math.min(Math.abs(want), Math.max(axis.slow * 0.06, curve((goal - x) * dir, v, a, dt)));
  }
  return { v: toward(v, want, a * dt), limit, goal };
}

export function stepCrane(s, dt) {
  s.crewPos = toward(s.crewPos, s.crew ? 1 : 0, dt / P.walk);
  const list = spots(s), side = list.reduce((a, b) => (Math.abs(b.slew - s.slew) < Math.abs(a.slew - s.slew) ? b : a));
  const was = [s.vs, s.vr];
  s.limit = null;
  // ---- slewing and boom
  const move = (pos, v, lever, axis, targets, near) => {
    const r = across(s, s[pos], s[v], lever, axis, targets, near, dt);
    let x = s[pos] + r.v * dt, arrived = false;
    if (r.goal !== null && r.goal !== undefined && Math.abs(r.goal - x) < IN_LINE) { x = r.goal; arrived = true; }
    x = clamp(x, 0, 1);
    const height = pos === 'reach' ? Math.min(1, s.height - P.drop * (x - s.reach)) : s.height; // the boom takes the hook along
    const low = pos === 'slew' ? floorAt(s, x, s.reach) : floorAt(s, s.slew, x);
    if (x !== s[pos] && height < low - 1e-9) { s[v] = 0; s.limit = 'low'; return; } // too low to go on: the model stops the crane
    s[pos] = x;
    s.height = height;
    s[v] = r.v;
    if (r.limit) s.limit = r.limit;
    if (arrived) { s[v] = 0; s[lever] = 0; s.caught += 1; }
  };
  if (!(s.slung && s.at !== 'hook')) { // a load that stands holds the hook in its place
    move('slew', 'vs', 'slewLever', P.slew, list.map((q) => q.slew), P.near.load[0]);
    move('reach', 'vr', 'boomLever', P.reach, [side.reach], P.near.load[1]);
  } else s.vs = s.vr = 0;
  // ---- hoist: up to the end, down to whatever is below
  const place = spotAt(s), floor = floorAt(s, s.slew, s.reach), hanging = s.at === 'hook', contact = floor + (hanging && place ? P.lift : 0);
  const axis = P.hoist, a = pull(axis, s.fast || Math.abs(s.vh) > axis.slow * 1.05);
  if (s.halting) s.vh = toward(s.vh, 0, (axis.fast / 0.4) * dt);
  else {
    let want = s.hoistLever * (s.fast ? axis.fast : axis.slow);
    if (want > 0) { const c = curve(1 - s.height, s.vh, a, dt); if (c < want) { want = c; s.limit = 'top'; } }
    if (want < 0) {
      if (hanging && place) { if (!s.fast) want = -Math.min(-want, Math.max(P.soft, curve(s.height - contact, s.vh, a, dt))); } // the fast one sets it down hard
      else { const c = curve(s.height - floor, s.vh, a, dt); if (c < -want) { want = -Math.max(c, s.slung ? P.soft : 0); if (!place) s.limit = 'noPlace'; } }
    }
    s.vh = toward(s.vh, want, a * dt);
  }
  const from = s.height;
  s.height = clamp(s.height + s.vh * dt, Math.min(floor, from), 1);
  if (s.hoistLever < 0 && s.height - floor < 6e-4) { s.height = Math.min(from, floor); s.vh = 0; if (place) { s.hoistLever = 0; s.rests += 1; } } // down: the lever goes back to stop
  if (s.hoistLever > 0 && 1 - s.height < 6e-4) { s.height = 1; s.vh = 0; s.hoistLever = 0; s.rests += 1; }
  if (s.halting && !s.vs && !s.vr && !s.vh) s.halting = false;
  // ---- swinging: the head of the boom runs ahead, the hook follows like a pendulum
  const standing = !hanging && place && s.height - floor < P.lift, damp = standing ? 1.2 : P.damp;
  const swing = (x, v, push) => { s[v] += (-P.omega * P.omega * s[x] - 2 * damp * P.omega * s[v] - (standing ? 0 : push)) * dt; s[x] += s[v] * dt; };
  swing('swingT', 'rateT', (metresOf(s) * (s.vs - was[0])) / dt);
  swing('swingR', 'rateR', (SCALE.out * (s.vr - was[1])) / dt);
  // ---- the load leaves its place, or arrives at one
  if (s.slung && !hanging && s.height >= floor + P.lift) {
    s.at = 'hook';
    const dt0 = (s.loadSlew - s.slew) * metresOf(s), dr0 = (s.loadReach - s.reach) * SCALE.out;
    if (Math.hypot(dt0, dr0) > P.slant) s.slanted += 1;
    Object.assign(s, { swingT: dt0, swingR: dr0, rateT: 0, rateR: 0 }); // it swings below the hook
  } else if (hanging && place && s.height <= contact) {
    s.landings += 1;
    if (Math.abs(s.vh) > P.hoist.slow * 1.3) s.hard += 1;
    if (swingOf(s) > P.calm) s.rough += 1;
    s.at = place.place === 'load' ? 'vessel' : 'platform';
    const stand = (hook, off, middle, near) => clamp(clamp(hook + off, hook - near * OVER, hook + near * OVER), middle - near * OFF, middle + near * OFF);
    s.loadSlew = stand(s.slew, s.swingT / metresOf(s), place.slew, P.near[place.place][0]);
    s.loadReach = stand(s.reach, s.swingR / SCALE.out, place.reach, P.near[place.place][1]);
    Object.assign(s, { vs: 0, vr: 0, slewLever: 0, boomLever: 0 });
  }
}
/** How far the hook swings out, m. */
const swingOf = (s) => Math.hypot(s.swingT, s.rateT / P.omega, s.swingR, s.rateR / P.omega);
const share = (s) => (s.at === 'hook' ? 1 : !s.slung ? 0 : clamp((s.height - floorAt(s, s.slew, s.reach)) / P.lift, 0, 1));
const still = (s) => LEVERS.every((k) => s[k] === 0) && !s.vs && !s.vr && Math.abs(s.vh) < 1e-4;
const isDown = (s) => { const q = spotAt(s); return s.at !== 'hook' && Boolean(q) && s.height - q.floor < P.lift; };

export function viewCrane(s) {
  const q = spotAt(s), w = swingOf(s), on = share(s);
  return {
    slew: round(s.slew, 4), reach: round(s.reach, 4), height: round(s.height, 4), heightPercent: round(s.height * 100), above: round(s.height - floorAt(s, s.slew, s.reach), 3),
    slewLever: s.slewLever, boomLever: s.boomLever, hoistLever: s.hoistLever, fast: s.fast, still: still(s), runsOut: LEVERS.every((k) => s[k] === 0) && !still(s),
    load: s.load, at: s.at, loadSlew: round(s.loadSlew, 4), loadReach: round(s.loadReach, 4), slung: s.slung, share: round(on, 3), sharePercent: round(on * 100),
    crew: s.crew, crewPos: round(s.crewPos, 2), crewHere: s.crewPos >= 1, crewAway: s.crewPos <= 0,
    swingT: round(s.swingT, 3), swingR: round(s.swingR, 3), swing: w > P.strong ? 'strong' : w > P.calm ? 'some' : 'calm',
    place: q ? q.place : null, over: q ? q.place : s.slew < 0.5 ? 'vessel' : s.slew < EDGE ? 'sea' : 'platform', down: isDown(s),
    overCargo: s.height >= HEIGHTS.cargo + 0.004, overRails: s.height >= HEIGHTS.rails + 0.004, free: s.height >= clearOf(s.slew) + 0.004, beyond: s.slew >= EDGE,
    limit: s.limit, limitWord: s.limit || 'none', caught: s.caught, rests: s.rests, halts: s.halts, landings: s.landings, hard: s.hard, rough: s.rough, slanted: s.slanted, wanted: s.wanted,
  };
}

const lever = (key) => ({
  when(s, arg) {
    if (![-1, 0, 1].includes(arg)) return 'unknown';
    if (s[key] === arg) return 'already';
    if (arg === 0) return null;
    if (s.crewPos > 0 || s.crew) return 'peopleNear';
    return key !== 'hoistLever' && s.slung && s.at !== 'hook' ? 'loadStands' : null;
  },
  do(s, arg) { s[key] = arg; s.halting = false; },
});
const commands = {
  choose: {
    when: (s, arg) => (!(arg in LOADS) ? 'unknown' : s.load === arg ? 'already' : s.slung ? 'slungNow' : s.height < clearOf(s.slew) ? 'hookLow' : null),
    do(s, arg) { s.load = arg; s.at = 'vessel'; s.loadSlew = LOADS[arg].slew; s.loadReach = LOADS[arg].reach; }, // an earlier load is back on the vessel
  },
  slew: lever('slewLever'), boom: lever('boomLever'), hoist: lever('hoistLever'),
  goFast: { when: (s) => (s.fast ? 'already' : null), do: (s) => { s.fast = true; } },
  goSlow: { when: (s) => (s.fast ? null : 'already'), do: (s) => { s.fast = false; } },
  halt: { when: (s) => (still(s) ? 'standsStill' : null), do(s) { for (const k of LEVERS) s[k] = 0; s.halting = true; s.halts += 1; } },
  callIn: { when: (s) => (s.crew ? 'already' : s.at === 'hook' ? 'loadHangs' : !still(s) ? 'craneMoves' : !isDown(s) ? 'hookHigh' : share(s) > 0.02 ? 'slingsTight' : null), do: (s) => { s.crew = true; } },
  sendAway: { when: (s) => (s.crew ? null : 'already'), do: (s) => { s.crew = false; } },
  attach: { when: (s) => (s.slung ? 'already' : s.crewPos < 1 ? 'nobodyThere' : null), do: (s) => { s.slung = true; } },
  detach: { when: (s) => (!s.slung ? 'already' : s.at === 'hook' ? 'loadHangs' : share(s) > 0.02 ? 'slingsTight' : s.crewPos < 1 ? 'nobodyThere' : null), do: (s) => { s.slung = false; } },
};

function effects(a, b) {
  const caught = b.caught > a.caught, halted = b.halts > a.halts, landed = b.landings > a.landings, rests = b.rests > a.rests;
  const turned = (k) => b[k] !== a[k], quiet = caught || halted || landed || rests;
  return keysOf([
    ['chosen', b.load !== a.load],
    ['toPlatform', turned('slewLever') && b.slewLever > 0], ['toVessel', turned('slewLever') && b.slewLever < 0], ['slewStops', turned('slewLever') && !b.slewLever && !quiet],
    ['boomDown', turned('boomLever') && b.boomLever > 0], ['boomUp', turned('boomLever') && b.boomLever < 0], ['boomStops', turned('boomLever') && !b.boomLever && !quiet],
    ['goesUp', turned('hoistLever') && b.hoistLever > 0], ['goesDown', turned('hoistLever') && b.hoistLever < 0], ['hoistStops', turned('hoistLever') && !b.hoistLever && !quiet],
    ['fastOn', b.fast && !a.fast], ['slowOn', !b.fast && a.fast], ['halted', halted],
    ['inLineLoad', caught && !b.beyond], ['inLineMarks', caught && b.beyond],
    ['crewComes', b.crew && !a.crew], ['crewLeaves', !b.crew && a.crew], ['attached', b.slung && !a.slung], ['detached', !b.slung && a.slung],
    ['hookAtLoad', rests && b.down && !b.slung], ['slingsSlack', rests && b.down && b.slung],
    ['hangs', b.at === 'hook' && a.at !== 'hook'], ['slantPull', b.slanted > a.slanted],
    ['overRails', b.overRails && !a.overRails && b.at === 'hook'],
    ['landsHard', b.hard > a.hard], ['landsRough', b.rough > a.rough], ['onPlatform', landed && b.at === 'platform'], ['onVessel', landed && b.at === 'vessel'],
    ['swingsStrong', b.swing === 'strong' && a.swing !== 'strong'], ['calmAgain', b.swing === 'calm' && a.swing !== 'calm'],
    ['stopsLow', b.limit === 'low' && a.limit !== 'low'], ['topStop', b.limit === 'top' && a.limit !== 'top'], ['endStop', b.limit === 'end' && a.limit !== 'end'], ['noPlace', b.limit === 'noPlace' && a.limit !== 'noPlace'],
  ]);
}

const rules = {
  slew: (v, arg) => (arg > 0 && v.at === 'hook' && !v.beyond && !v.overRails ? 'crossLow' : null),
  hoist: (v, arg) => (arg > 0 && v.slung && v.at !== 'hook' && v.fast ? 'liftFast' : arg >= 0 || v.at !== 'hook' || !v.place ? null : v.swing !== 'calm' ? 'lowerSwinging' : v.fast ? 'lowerFast' : null),
};
const hints = {
  slewVessel: { cmd: 'slew', arg: -1 }, slewPlatform: { cmd: 'slew', arg: 1 }, slewStop: { cmd: 'slew', arg: 0 }, boomUp: { cmd: 'boom', arg: -1 }, boomDown: { cmd: 'boom', arg: 1 }, boomStop: { cmd: 'boom', arg: 0 },
  hookUp: { cmd: 'hoist', arg: 1 }, hookDown: { cmd: 'hoist', arg: -1 }, hookStop: { cmd: 'hoist', arg: 0 }, goSlow: { cmd: 'goSlow' },
  callIn: { cmd: 'callIn' }, sendAway: { cmd: 'sendAway' }, attach: { cmd: 'attach' }, detach: { cmd: 'detach' }, chooseTank: { cmd: 'choose', arg: 'tank' },
  goesInLine: { part: 'hook' }, goingUp: { part: 'hook' }, goingDown: { part: 'hook' }, crewWalks: { part: 'crew' }, waitCalm: { part: 'hook' }, waitStill: { part: 'house' },
};

// ---- what is missing now: every function gives the key of a help sentence, or null when its goal is reached
const clearPeople = (v) => (v.crew ? 'sendAway' : !v.crewAway ? 'crewWalks' : null);
const up = (v) => clearPeople(v) || (v.fast && v.slung && v.at !== 'hook' ? 'goSlow' : v.hoistLever === 1 ? 'goingUp' : 'hookUp');
const rest = (v) => (v.hoistLever ? 'hookStop' : v.slewLever ? 'slewStop' : v.boomLever ? 'boomStop' : !v.still ? 'waitStill' : null);
/** The hook, or the load on it, above a place; in slow speed the crane stops there by itself. */
function toPlace(v, place) {
  const own = v.at !== 'hook' ? { slew: v.loadSlew, reach: v.loadReach } : place === 'marks' ? MARKS : LOADS[v.load], ds = own.slew - v.slew, dr = own.reach - v.reach;
  if (v.place === place) return !v.fast && ((v.slewLever && Math.sign(ds) === v.slewLever) || (v.boomLever && Math.sign(dr) === v.boomLever)) ? 'goesInLine' : rest(v);
  if (clearPeople(v)) return clearPeople(v);
  if (v.slung && v.at !== 'hook') return up(v);
  if ((place === 'marks') !== v.beyond || v.beyond ? !v.overRails : !v.overCargo) return up(v);
  if (v.fast) return 'goSlow';
  if (Math.abs(ds) > P.near[place][0] * exact(v.at) * 0.95) return v.slewLever === Math.sign(ds) ? 'goesInLine' : ds < 0 ? 'slewVessel' : 'slewPlatform';
  if (v.slewLever) return v.slewLever === Math.sign(ds) ? 'goesInLine' : 'slewStop';
  if (Math.abs(dr) > P.near[place][1] * exact(v.at) * 0.95) return v.boomLever === Math.sign(dr) ? 'goesInLine' : dr < 0 ? 'boomUp' : 'boomDown';
  return rest(v) || 'waitStill';
}
/** The empty hook stands at the load. */
function toLoad(v) {
  if (v.down) return rest(v);
  const place = v.at === 'platform' ? 'marks' : 'load';
  if (v.place !== place) return toPlace(v, place);
  return clearPeople(v) || (v.slewLever || v.boomLever ? toPlace(v, place) : v.hoistLever === -1 ? 'goingDown' : 'hookDown');
}
const toSlung = (v) => (v.slung ? null : toLoad(v) || (!v.crew ? 'callIn' : !v.crewHere ? 'crewWalks' : 'attach'));
/** The load hangs on the hook. */
const toHook = (v) => (v.at === 'hook' ? null : toSlung(v) || up(v));
/** The hanging load stands again, on the side where it is. */
function toStand(v, place) {
  if (v.at !== 'hook') return v.share > 0 ? (v.hoistLever === -1 ? 'goingDown' : 'hookDown') : rest(v);
  if (v.place !== place) return toPlace(v, place);
  if (v.slewLever || v.boomLever || v.hoistLever === 1) return rest(v);
  return v.swing !== 'calm' && v.above > 0.02 ? (v.hoistLever ? 'hookStop' : 'waitCalm') : v.fast ? 'goSlow' : v.hoistLever === -1 ? 'goingDown' : 'hookDown';
}
const toFree = (v, place) => (!v.slung ? null : toStand(v, place) || (!v.crew ? 'callIn' : !v.crewHere ? 'crewWalks' : 'detach'));
const landed = (v) => v.at === 'platform';
const onward = (help) => (v) => (landed(v) ? null : help(v));

const controls = [
  { id: 'load', kind: 'select', row: true, cmd: 'choose', field: 'load', part: 'load', positions: Object.keys(LOADS).map((id) => ({ id, arg: id })) },
  { id: 'slew', kind: 'lever', row: true, cmd: 'slew', field: 'slewLever', part: 'house', positions: [['vessel', -1], ['stop', 0], ['platform', 1]].map(([id, arg]) => ({ id, arg })) },
  { id: 'boom', kind: 'lever', row: true, cmd: 'boom', field: 'boomLever', part: 'boom', positions: [['up', -1], ['stop', 0], ['down', 1]].map(([id, arg]) => ({ id, arg })) },
  { id: 'hoist', kind: 'lever', row: true, cmd: 'hoist', field: 'hoistLever', part: 'hook', positions: [['down', -1], ['stop', 0], ['up', 1]].map(([id, arg]) => ({ id, arg })) },
  { id: 'speed', kind: 'toggle', on: 'goFast', off: 'goSlow', field: 'fast', words: 'speed' },
  { id: 'crew', kind: 'toggle', on: 'callIn', off: 'sendAway', field: 'crew', words: 'crew', part: 'crew' },
  { id: 'slings', kind: 'toggle', on: 'attach', off: 'detach', field: 'slung', words: 'slings', part: 'slings' },
  { id: 'halt', kind: 'button', cmd: 'halt' },
];
const readouts = [
  { id: 'wanted', words: 'load' }, { id: 'over', words: 'over' }, { id: 'height', field: 'heightPercent', max: 100 }, { id: 'swing', words: 'swing' }, { id: 'share', field: 'sharePercent', max: 100 }, { id: 'limit', field: 'limitWord', words: 'limit' },
];
const READ = ['over', 'height', 'swing', 'share', 'limit'];

const machine = { id: 'crane', initial: CRANE_STATE, commands, step: stepCrane, view: viewCrane };
const above = (id) => ({ load: id, loadSlew: LOADS[id].slew, loadReach: LOADS[id].reach });
/** The hook stands at the load and the slings are attached. */
const readyToLift = (id) => ({ ...above(id), slew: LOADS[id].slew, reach: LOADS[id].reach, height: LOADS[id].hook, slung: true });

export const crane = {
  id: 'crane', environment: 'offshore', station: 'platform',
  items: ['hs-pedestal-crane', 'hs-supply-vessel', 'hs-landing-area'],
  parts: ['house', 'boom', 'winch', 'hook', 'slings', 'load', 'crew', 'rails', 'marks'],
  machine, effects, rules, hints, controls, readouts,
  /**
   * moves   slew, reach, hook: 0..1 in the frame of SCALE
   * effects load, at: 'vessel' | 'hook' | 'platform'; loadSlew, loadReach: where it stands; slung; share 0..1; swingT, swingR: m along
   *         the way of the hook and outwards; crew 0 away .. 1 beside the load; place: 'load' | 'marks' | null
   */
  scene: (v) => ({
    moves: { slew: v.slew, reach: v.reach, hook: v.height },
    effects: { load: v.load, at: v.at, loadSlew: v.loadSlew, loadReach: v.loadReach, slung: v.slung, share: v.share, swingT: v.swingT, swingR: v.swingR, crew: v.crewPos, place: v.place },
  }),
  lessons: [
    {
      id: 'works', mode: 'learn', readouts: READ, start: { ...above('tank'), slew: 0.2, reach: 0.5, height: 0.5 },
      steps: [
        { id: 'house', part: 'house', demo: [['goFast'], ['slew', 1], 5, ['slew', 0], 3] },
        { id: 'boom', part: 'boom', demo: [['boom', 1], 4, ['boom', 0], 2, ['boom', -1], 3, ['boom', 0], 2] },
        { id: 'hoist', part: 'winch', demo: [['hoist', -1], 4, ['hoist', 0], 1, ['hoist', 1], 3, ['hoist', 0], 1] },
        { id: 'swing', part: 'hook', demo: [['slew', -1], 5, ['slew', 0], 9] },
        { id: 'line', part: 'load', demo: [['goSlow'], ['slew', -1], ['boom', 1], (v) => v.place === 'load' && v.still] },
        { id: 'slings', part: 'slings', demo: [['goFast'], ['hoist', -1], (v) => v.down && v.still, ['callIn'], (v) => v.crewHere, 1, ['attach'], 1, ['sendAway'], (v) => v.crewAway] },
        { id: 'trial', part: 'load', demo: [['goSlow'], ['hoist', 1], (v) => v.above > 0.05, ['hoist', 0], 4] },
        { id: 'way', part: 'rails', demo: [['goFast'], ['hoist', 1], (v) => v.overRails, ['slew', 1], (v) => v.slew > 0.72, ['goSlow'], ['boom', -1], (v) => v.place === 'marks' && v.still] },
        { id: 'landing', part: 'marks', demo: [(v) => v.swing === 'calm', ['hoist', -1], (v) => v.at === 'platform' && v.share === 0, ['callIn'], (v) => v.crewHere, 1, ['detach'], 1, ['sendAway'], (v) => v.crewAway, ['hoist', 1], 5, ['hoist', 0], 1] },
      ],
    },
    {
      id: 'sling', mode: 'guided', readouts: READ, start: { slew: 0.34, reach: 0.4, height: 0.3 },
      steps: [
        { id: 'choose', part: 'load', goal: (v) => v.load === 'tank', help: (v) => (v.slung ? toFree(v, v.beyond ? 'marks' : 'load') : !v.free ? up(v) : 'chooseTank') },
        { id: 'above', part: 'hook', goal: (v) => v.slung || v.down || (v.place && v.still), help: (v) => toPlace(v, landed(v) ? 'marks' : 'load') },
        { id: 'lower', part: 'hook', goal: (v) => v.slung || (v.down && v.still), help: toLoad },
        { id: 'attach', part: 'slings', goal: (v) => v.slung, help: toSlung },
        { id: 'away', part: 'crew', hold: 1, goal: (v) => v.slung && v.crewAway, help: (v) => toSlung(v) || clearPeople(v) },
      ],
    },
    {
      id: 'carry', mode: 'guided', readouts: READ, controls: ['slew', 'boom', 'hoist', 'speed', 'halt', 'crew', 'slings'], start: readyToLift('tank'),
      steps: [
        { id: 'trial', part: 'load', hold: 2, goal: (v) => landed(v) || (v.at === 'hook' && v.still && v.swing === 'calm'), help: onward((v) => toHook(v) || rest(v) || 'waitCalm') },
        { id: 'raise', part: 'rails', goal: (v) => landed(v) || (v.at === 'hook' && v.overRails), help: onward((v) => toHook(v) || up(v)) },
        { id: 'across', part: 'marks', goal: (v) => landed(v) || (v.at === 'hook' && v.place === 'marks' && v.still), help: onward((v) => toHook(v) || toPlace(v, 'marks')) },
        { id: 'land', part: 'marks', goal: (v) => landed(v) && v.share === 0, help: (v) => (landed(v) ? null : toHook(v)) || toStand(v, 'marks') },
        { id: 'free', part: 'slings', goal: (v) => landed(v) && !v.slung && v.crewAway, help: (v) => (landed(v) ? null : toHook(v)) || toFree(v, 'marks') || clearPeople(v) },
        { id: 'clear', part: 'hook', hold: 1, goal: (v) => landed(v) && !v.slung && v.overRails && v.still, help: (v) => (landed(v) ? null : toHook(v)) || toFree(v, 'marks') || (v.overRails ? rest(v) : up(v)) },
      ],
    },
    { id: 'practice', mode: 'practice', readouts: READ, start: { ...above('tank'), slew: 0.2, reach: 0.5, height: 0.4 }, discover: ['swingsStrong', 'inLineLoad', 'slantPull', 'stopsLow', 'noPlace', 'onPlatform'] },
    {
      id: 'deliver', mode: 'assess',
      start(rng) {
        const names = Object.keys(LOADS), wanted = names[Math.floor(rng() * names.length)], load = names[Math.floor(rng() * names.length)];
        return { ...above(load), wanted, slew: 0.3 + 0.05 * Math.floor(rng() * 6), reach: 0.2 + 0.1 * Math.floor(rng() * 7), height: 0.4 + 0.05 * Math.floor(rng() * 5), fast: rng() < 0.5 };
      },
      criteria: [
        { id: 'rightLoad', repeat: 'sling', test: ({ view: v }) => v.at === 'platform' && v.load === v.wanted },
        { id: 'released', repeat: 'carry', test: ({ view: v }) => v.at === 'platform' && !v.slung && v.crewAway && v.above >= 0.1 && v.still },
        { id: 'peopleSafe', repeat: 'works', test: ({ refused }) => !refused('peopleNear') && !refused('loadHangs') },
        { id: 'gentle', must: false, repeat: 'carry', test: ({ harm, seen }) => harm() === 0 && !seen('landsHard', 'landsRough', 'slantPull') },
        { id: 'highWay', must: false, repeat: 'carry', test: ({ seen }) => !seen('stopsLow', 'noPlace') },
        { id: 'noRefusal', must: false, repeat: 'sling', test: ({ refused }) => refused() === 0 },
      ],
    },
  ],
};
