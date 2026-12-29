// Training module "Muster and lifeboat" (ROADMAP 1h.7f2): what people on the platform do after the alarm. The leader of the
// muster area counts heads and tags, reports, waits for the order, and brings the lifeboat to the water. ILLUSTRATIVE
// (Class C): nine names, one boat, everything goes many times faster than on a platform; no emergency plan of a real platform
// and no manual of a real boat is shown.
//
// The idea of the module: a tag says who should be here, a head says who is here, and only both together make a report. Nobody
// leaves without the order. The boat goes down by its own weight as long as somebody holds the brake open, and its hooks
// open only when the water carries it.
import { clamp, follow, keysOf, round, toward } from '../machine.js';

const P = Object.freeze({
  walk: 10, gap: 0.7, turns: 0.72, // seconds from the work to the place; between two people; part of the way after which one is past the board
  first: 2, search: 6, answer: 2.5, // seconds until the alarm; of the search team; until the control room answers
  fall: 1 / 13, lift: 1 / 17, quick: 0.35, // way to the water per second, down and up; how fast the winch takes speed
  board: 16, hatch: 1.2, spin: 0.8, sail: 16, // seconds until everybody sits; of the hatch; of the engine; until the boat is clear
});
/** Names on the list of this area; the next one is a visitor from the other area. */
export const NAMES = 9;
const ALL = NAMES + 1, nobody = () => Array(ALL).fill(0), there = () => Array.from({ length: ALL }, (_, i) => (i < NAMES ? 1 : 0));
const REPORTS = ['all', 'missing', 'extra'];

const comes = (s, i) => s.gather === 1 && (i < NAMES ? i !== s.absent : s.guest === 1);
const isHere = (s, i) => s.u[i] >= 1;
const tagged = (s, i) => i < NAMES && s.u[i] >= P.turns && (i !== s.forgot || s.named === 1);
const headsOf = (s) => s.u.filter((_, i) => isHere(s, i)).length;
const tagsOf = (s) => s.u.filter((_, i) => tagged(s, i)).length;
const onTheWay = (s) => s.u.some((u, i) => (comes(s, i) ? u < 1 : u > 0));
const fresh = (s) => s.counted === 1 && s.heads === headsOf(s) && s.tags === tagsOf(s);
/** The report that is true now; null: heads and tags do not say the same yet. */
const trueReport = (s) => { const heads = headsOf(s), tags = tagsOf(s); return heads > tags ? (tags === NAMES ? 'extra' : null) : tags < NAMES ? 'missing' : 'all'; };
const REST = { gather: 0, clock: 0, absent: -1, forgot: -1, guest: 0, counted: 0, heads: 0, tags: 0, named: 0, said: null, seeks: 0, sought: 0, waits: 0, order: 'none' };
/** In practice every alarm brings something else: a forgotten tag, somebody missing, a visitor, or all is well. */
const ROUNDS = [{ forgot: 3 }, { absent: 6 }, { guest: 1 }, {}];

function step(s, dt) {
  s.clock += dt;
  if ((s.plan === 'muster' || s.plan === 'leave') && !s.gather && !s.rounds && s.clock >= P.first) begin(s);
  if (s.plan === 'order' && s.order === 'none' && s.clock >= P.first) s.order = 'leave';
  // people come one after the other, each to an own place, and go back when the alarm is over
  for (let i = ALL - 1, ahead = 0; i >= 0; i--) { // the last one who came is the first to go
    if (s.gather ? s.clock >= i * P.gap || s.u[i] > 0 : ahead <= 1 - P.gap / P.walk) s.u[i] = toward(s.u[i], comes(s, i) ? 1 : 0, dt / P.walk);
    if (s.u[i] > 0) ahead = s.u[i];
  }
  if (s.seeks) { s.sought += dt; if (s.sought >= P.search) { s.seeks = 0; s.absent = -1; s.found += 1; } }
  if (s.waits) { s.waits = Math.max(0, s.waits - dt); if (!s.waits) { s.order = s.plan === 'leave' ? 'leave' : 'down'; if (s.order === 'down') s.gather = 0; } }
  if (s.order === 'down' && !onTheWay(s)) Object.assign(s, REST);
  boat(s, dt);
  s.n += dt;
}
function begin(s, more = {}) { Object.assign(s, { ...REST, absent: s.absent, forgot: s.forgot, guest: s.guest, ...more, gather: 1, rounds: s.rounds + 1 }); }

function boat(s, dt) {
  if (s.boards && s.inside < 1) s.inside = Math.min(1, s.inside + dt / P.board);
  s.hatchAt = toward(s.hatchAt, s.hatch, dt / P.hatch);
  s.speed = follow(s.speed, s.run, P.spin, dt);
  if (Math.abs(s.speed - s.run) < 0.01) s.speed = s.run;
  s.v = follow(s.v, s.brake && s.drop < 1 ? P.fall : s.hoist ? -P.lift : 0, P.quick, dt);
  if (Math.abs(s.v) < 0.0005) s.v = 0;
  s.drop = clamp(s.drop + s.v * dt, 0, 1);
  if (s.hoist && s.drop === 0) { s.hoist = 0; s.v = 0; s.trips += 1; } // the switch at the top stops the winch
  s.hooksAt = toward(s.hooksAt, s.hooks, dt / 0.8);
  if (s.ahead) s.away = Math.min(1, s.away + (dt / P.sail) * Math.min(1, 0.25 + 3 * s.away));
}

function view(s) {
  const heads = headsOf(s), tags = tagsOf(s), coming = onTheWay(s), some = s.u.some((u) => u > 0), v = {
    names: NAMES, heads, tags, coming, gathered: s.gather === 1 && !coming, gather: s.gather === 1, back: !s.gather && !some,
    counted: s.counted === 1, headsCounted: s.counted ? s.heads : 0, tagsCounted: s.counted ? s.tags : 0, counts: s.counts, fresh: fresh(s), named: s.named === 1, calls: s.calls, says: s.says, said: s.said || 'none',
    seeks: s.seeks === 1, found: s.found, waits: s.waits > 0, order: s.order, leave: s.order === 'leave', rounds: s.rounds,
    gripe1: s.gripe1 === 1, gripe2: s.gripe2 === 1, free: !s.gripe1 && !s.gripe2, held: s.gripe1 === 1 && s.gripe2 === 1, engineOn: s.run === 1, speed: round(s.speed, 3), runs: s.run === 1 && s.speed > 0.95,
    boards: s.boards === 1, inside: round(s.inside, 3), aboard: s.inside >= 1, hatchShut: s.hatch === 1, hatchAt: round(s.hatchAt, 3), brakeUp: s.brake === 1, hoisting: s.hoist === 1,
    drop: round(s.drop, 4), way: round(100 * s.drop), home: s.drop === 0, afloat: s.drop === 1, still: s.v === 0, hooksOpen: s.hooks === 1, hooksAt: round(s.hooksAt, 3), ahead: s.ahead === 1, away: round(s.away, 3), clear: s.away >= 1, trips: s.trips,
    people: s.inside >= 1 ? 'aboard' : s.boards ? 'boards' : !some ? 'work' : s.gather ? (coming ? 'coming' : 'here') : 'back',
    engine: s.run ? (s.speed > 0.95 ? 'runs' : 'starts') : 'stands',
    boat: s.away >= 1 ? 'clear' : s.ahead ? 'away' : s.hooks ? 'loose' : s.drop === 1 ? 'afloat' : s.hoist ? 'up' : s.v > 0 ? 'down' : s.drop > 0 ? 'hangs' : s.gripe1 || s.gripe2 ? 'tied' : 'free',
  };
  for (let i = 0; i < ALL; i++) { v['person' + i] = round(s.u[i], 3); if (i < NAMES) v['tag' + i] = tagged(s, i); }
  return v;
}

const machine = {
  id: 'muster',
  initial: {
    plan: null, ...REST, u: nobody(), rounds: 0, counts: 0, calls: 0, says: 0, found: 0,
    gripe1: 1, gripe2: 1, run: 0, speed: 0, boards: 0, inside: 0, hatch: 0, hatchAt: 0, brake: 0, hoist: 0, v: 0, drop: 0, hooks: 0, hooksAt: 0, ahead: 0, away: 0, trips: 0, n: 0,
  },
  commands: {
    sound: { when: (s) => (s.gather ? 'already' : s.u.some((u) => u > 0) ? 'peopleLeave' : null), do: (s) => { begin(s, { absent: -1, forgot: -1, guest: 0, ...ROUNDS[s.rounds % ROUNDS.length] }); } },
    count: { when: (s) => (!headsOf(s) ? 'nobodyHere' : onTheWay(s) ? 'stillComing' : null), do: (s) => { Object.assign(s, { counted: 1, heads: headsOf(s), tags: tagsOf(s), counts: s.counts + 1 }); } },
    call: { when: (s) => (!headsOf(s) ? 'nobodyHere' : onTheWay(s) ? 'stillComing' : null), do: (s) => { s.named = 1; s.calls += 1; } },
    report: {
      when: (s, arg) => (!REPORTS.includes(arg) ? 'unknown' : !headsOf(s) ? 'nobodyHere' : s.waits || s.order !== 'none' ? 'knownNow' : s.seeks ? 'searchRuns' : !s.counted ? 'countFirst' : !fresh(s) ? 'countAgain' : null),
      do: (s, arg) => { s.said = arg; s.says += 1; if (arg !== trueReport(s)) return; if (arg === 'missing') { s.seeks = 1; s.sought = 0; } else s.waits = P.answer; },
    },
    freeOne: { when: (s) => (s.gripe1 ? null : 'already'), do: (s) => { s.gripe1 = 0; } },
    tieOne: { when: (s) => (s.gripe1 ? 'already' : s.drop > 0 ? 'boatNotHome' : null), do: (s) => { s.gripe1 = 1; } },
    freeTwo: { when: (s) => (s.gripe2 ? null : 'already'), do: (s) => { s.gripe2 = 0; } },
    tieTwo: { when: (s) => (s.gripe2 ? 'already' : s.drop > 0 ? 'boatNotHome' : null), do: (s) => { s.gripe2 = 1; } },
    engineOn: { when: (s) => (s.run ? 'already' : null), do: (s) => { s.run = 1; } },
    engineOff: { when: (s) => (!s.run ? 'already' : s.inside > 0 ? 'engineNeeded' : null), do: (s) => { s.run = 0; } },
    board: { when: (s) => (s.boards ? 'already' : s.order !== 'leave' ? 'noOrder' : s.drop > 0 ? 'boatNotHome' : s.hatch ? 'hatchIsShut' : null), do: (s) => { s.boards = 1; } },
    shutHatch: { when: (s) => (s.hatch ? 'already' : s.boards && s.inside < 1 ? 'someoneInDoor' : null), do: (s) => { s.hatch = 1; } },
    openHatch: { when: (s) => (!s.hatch ? 'already' : s.drop > 0 && s.inside > 0 ? 'stayInside' : null), do: (s) => { s.hatch = 0; } },
    lift: {
      when: (s) => (s.brake ? 'already' : s.gripe1 || s.gripe2 ? 'gripeHolds' : s.hoist ? 'winchPulls' : s.boards && s.inside < 1 ? 'someoneInDoor' : s.drop >= 1 ? 'swimsNow' : null),
      do: (s) => { s.brake = 1; },
    },
    letGo: { when: (s) => (s.brake ? null : 'already'), do: (s) => { s.brake = 0; } },
    hoistOn: { when: (s) => (s.hoist ? 'already' : s.brake ? 'brakeLifted' : s.hooks ? 'hooksAreOpen' : s.drop === 0 ? 'boatHome' : s.inside > 0 ? 'peopleInside' : null), do: (s) => { s.hoist = 1; } },
    hoistOff: { when: (s) => (s.hoist ? null : 'already'), do: (s) => { s.hoist = 0; } },
    openHooks: { when: (s) => (s.hooks ? 'already' : s.drop < 1 ? 'boatHangs' : s.inside < 1 ? 'nobodyInside' : null), do: (s) => { s.hooks = 1; } },
    shutHooks: { when: (s) => (!s.hooks ? 'already' : s.ahead ? 'ropesGone' : null), do: (s) => { s.hooks = 0; } },
    goAhead: { when: (s) => (s.ahead ? 'already' : s.drop < 1 ? 'boatHangs' : !s.hooks ? 'hooksHold' : s.speed < 0.9 ? 'engineStands' : null), do: (s) => { s.ahead = 1; } },
  },
  step, view,
};

function effects(a, b) {
  const on = (k) => b[k] && !a[k], off = (k) => !b[k] && a[k], tagsMore = b.tags > a.tags, called = b.calls > a.calls;
  return keysOf([
    ['alarm', on('gather')], ['allThere', on('gathered')], ['counts', b.counts > a.counts],
    ['tagTurned', called && tagsMore], ['noAnswer', called && !tagsMore && b.tags < b.names], ['allAnswer', called && !tagsMore && b.tags === b.names],
    ['reported', b.says > a.says && !(b.said === 'missing' && b.seeks) && !(b.said === 'extra' && b.waits)], ['searching', on('seeks')], ['found', b.found > a.found], ['visitorKnown', on('waits') && b.said === 'extra'],
    ['orderDown', b.order === 'down' && a.order !== 'down'], ['orderLeave', on('leave')], ['wentBack', on('back')],
    ['gripeOff', (off('gripe1') || off('gripe2')) && !b.free], ['boatFree', on('free')], ['gripeOn', (on('gripe1') || on('gripe2')) && !b.held], ['boatHeld', on('held')],
    ['engineStarts', on('engineOn')], ['engineRuns', on('runs')], ['engineStops', off('engineOn')],
    ['boarding', on('boards')], ['allAboard', on('aboard')], ['hatchShuts', on('hatchShut')], ['hatchOpens', off('hatchShut')],
    ['lowers', on('brakeUp')], ['holds', off('brakeUp') && !b.afloat], ['brakeRests', off('brakeUp') && b.afloat], ['swims', on('afloat')], ['hoists', on('hoisting')], ['atTop', b.trips > a.trips], ['hoistStops', off('hoisting') && b.trips === a.trips],
    ['hooksOpen', on('hooksOpen')], ['hooksShut', off('hooksOpen')], ['sails', on('ahead')], ['isClear', on('clear')],
  ]);
}

/** What the learner counted says which report is right; the machine never tells. */
const wrongReport = (v, arg) => (!v.fresh || v.waits || v.seeks || v.order !== 'none' ? null : v.heads > v.tags && v.tags < v.names ? 'tagsOpen' : arg !== (v.heads > v.tags ? 'extra' : v.tags < v.names ? 'missing' : 'all') ? 'wrongReport' : null);
const rules = {
  report: wrongReport,
  shutHatch: (v) => (v.leave && !v.aboard ? 'peopleOutside' : null),
  lift: (v) => (!v.free || !v.home ? null : v.leave && !v.boards ? 'peopleOutside' : v.boards && !v.hatchShut ? 'hatchOpen' : v.boards && !v.runs ? 'engineFirst' : null),
};

const hints = {
  ...Object.fromEntries(['sound', 'count', 'call', 'freeOne', 'freeTwo', 'tieOne', 'tieTwo', 'engineOn', 'board', 'shutHatch', 'openHatch', 'lift', 'letGo', 'hoistOn', 'openHooks', 'goAhead'].map((c) => [c, { cmd: c }])),
  sayAll: { cmd: 'report', arg: 'all' }, sayMissing: { cmd: 'report', arg: 'missing' }, sayExtra: { cmd: 'report', arg: 'extra' },
  waitAlarm: { part: 'people' }, waitPeople: { part: 'people' }, waitSearch: { part: 'people' }, waitOrder: { part: 'radio' }, waitBack: { part: 'board' }, waitEngine: { part: 'engine' }, waitAboard: { part: 'people' },
  waitWater: { part: 'boat' }, waitTop: { part: 'boat' }, waitClear: { part: 'boat' }, waitStill: { part: 'boat' }, repairOrder: { part: 'radio' },
};
// ---- what is missing, for the guided lessons; each of them leads on from any state
const hereHelp = (v) => (v.order === 'down' || v.back ? 'waitAlarm' : v.coming ? 'waitPeople' : null);
const countHelp = (v) => hereHelp(v) || (!v.fresh ? 'count' : null);
const reportHelp = (v) => (v.waits ? 'waitOrder' : v.seeks ? 'waitSearch' : countHelp(v) || (v.heads > v.tags && v.tags < v.names ? 'call' : v.heads > v.tags ? 'sayExtra' : v.tags < v.names ? 'sayMissing' : 'sayAll'));
const over = (v) => v.order === 'down' || (v.back && v.rounds > 0);
const overHelp = (v) => (over(v) ? (v.back ? null : 'waitBack') : reportHelp(v));
const freeHelp = (v) => (v.gripe1 ? 'freeOne' : v.gripe2 ? 'freeTwo' : null);
const halfHelp = (v) => freeHelp(v) || (v.afloat ? 'hoistOn' : v.drop < 0.35 ? (v.hoisting ? 'waitTop' : v.brakeUp ? 'waitWater' : 'lift') : v.brakeUp ? 'letGo' : !v.still ? 'waitStill' : null);
const waterHelp = (v) => freeHelp(v) || (v.afloat ? null : v.brakeUp ? 'waitWater' : 'lift');
const topHelp = (v) => (v.home ? null : v.brakeUp ? 'letGo' : v.hoisting ? 'waitTop' : 'hoistOn');
const tieHelp = (v) => topHelp(v) || (!v.gripe1 ? 'tieOne' : !v.gripe2 ? 'tieTwo' : null);
const orderHelp = (v) => (v.leave ? null : 'waitOrder');
const readyHelp = (v) => orderHelp(v) || (v.home ? freeHelp(v) : null) || (!v.engineOn ? 'engineOn' : !v.runs ? 'waitEngine' : null);
const aboardHelp = (v) => orderHelp(v) || (v.boards ? (v.aboard ? null : 'waitAboard') : topHelp(v) || (v.hatchShut ? 'openHatch' : 'board')); // an empty boat that went down has to come up again
const shutHelp = (v) => aboardHelp(v) || (!v.hatchShut ? 'shutHatch' : null);
const downHelp = (v) => (v.home || !v.boards ? readyHelp(v) || shutHelp(v) : null) || waterHelp(v);
const offHelp = (v) => downHelp(v) || (!v.hooksOpen ? 'openHooks' : null);
const awayHelp = (v) => (v.ahead ? (v.clear ? null : 'waitClear') : offHelp(v) || (!v.runs ? readyHelp(v) : 'goAhead'));

const BOARD = ['count', 'call', 'report'], EMPTY_BOAT = ['gripe1', 'gripe2', 'brake', 'hoist'], CREW_BOAT = ['gripe1', 'gripe2', 'engine', 'board', 'hatch', 'brake', 'hoist', 'hooks', 'ahead'];
const TO_LEAVE = { plan: 'order', gather: 1, clock: 0, u: there(), rounds: 1, counted: 1, heads: NAMES, tags: NAMES, said: 'all', counts: 1, says: 1 };
const COUNTS = ['people', 'tags', 'heads', 'order'], BOAT = ['order', 'people', 'engine', 'boat', 'way'];
const CAUSES = ['person', 'tag', 'visitor', 'all'], CASE = { person: { absent: 4 }, tag: { forgot: 7 }, visitor: { guest: 1 }, all: {} };

export const muster = {
  id: 'muster', environment: 'offshore',
  items: ['hs-pf-lifeboats'],
  parts: ['people', 'board', 'radio', 'gripe1', 'gripe2', 'brake', 'winch', 'boat', 'engine', 'hatch', 'hooks', 'ropes'],
  machine, effects, rules, hints,
  controls: [
    { id: 'sound', kind: 'button', small: true, cmd: 'sound', field: 'gather', words: 'alarm', part: 'board', dot: (v) => (v.gather ? 'bad' : 'rest') },
    { id: 'count', kind: 'button', small: true, cmd: 'count', field: 'fresh', words: 'fresh', part: 'board', dot: (v) => (v.fresh ? 'good' : 'rest') },
    { id: 'call', kind: 'button', small: true, cmd: 'call', field: 'named', words: 'named', part: 'board', dot: (v) => (v.named ? 'good' : 'rest') },
    { id: 'report', kind: 'select', row: true, cmd: 'report', field: 'said', part: 'radio', positions: REPORTS.map((id) => ({ id, arg: id })) },
    { id: 'gripe1', kind: 'toggle', small: true, on: 'tieOne', off: 'freeOne', field: 'gripe1', words: 'gripe', part: 'gripe1', dot: (v) => (v.gripe1 ? 'rest' : 'good') },
    { id: 'gripe2', kind: 'toggle', small: true, on: 'tieTwo', off: 'freeTwo', field: 'gripe2', words: 'gripe', part: 'gripe2', dot: (v) => (v.gripe2 ? 'rest' : 'good') },
    { id: 'engine', kind: 'toggle', small: true, on: 'engineOn', off: 'engineOff', field: 'engineOn', words: 'engine', part: 'engine', dot: (v) => (v.engineOn ? 'good' : 'rest') },
    { id: 'board', kind: 'button', small: true, cmd: 'board', field: 'boards', words: 'boards', part: 'people', dot: (v) => (v.aboard ? 'good' : 'rest') },
    { id: 'hatch', kind: 'toggle', small: true, on: 'shutHatch', off: 'openHatch', field: 'hatchShut', words: 'hatch', part: 'hatch', dot: (v) => (v.hatchShut ? 'good' : 'rest') },
    { id: 'brake', kind: 'toggle', small: true, on: 'lift', off: 'letGo', field: 'brakeUp', words: 'brake', part: 'brake', dot: (v) => (v.brakeUp ? 'good' : 'rest') },
    { id: 'hoist', kind: 'toggle', small: true, on: 'hoistOn', off: 'hoistOff', field: 'hoisting', words: 'hoist', part: 'winch', dot: (v) => (v.hoisting ? 'good' : 'rest') },
    { id: 'hooks', kind: 'toggle', small: true, on: 'openHooks', off: 'shutHooks', field: 'hooksOpen', words: 'hooks', part: 'hooks', dot: (v) => (v.hooksOpen ? 'good' : 'rest') },
    { id: 'ahead', kind: 'button', small: true, cmd: 'goAhead', field: 'ahead', words: 'ahead', part: 'boat', dot: (v) => (v.ahead ? 'good' : 'rest') },
  ],
  readouts: [
    { id: 'people', words: 'people', field: 'people' }, { id: 'tags', field: 'tags', max: NAMES }, { id: 'heads', field: 'headsCounted', max: NAMES }, { id: 'order', words: 'order', field: 'order' },
    { id: 'engine', words: 'engineState', field: 'engine' }, { id: 'boat', words: 'boat', field: 'boat' }, { id: 'way', field: 'way', max: 100 },
  ],
  /**
   * moves   tag0-8 1: turned; report 0..1 the place of the switch; gripe1, gripe2 1: the lever is thrown; brake 1: lifted; hatch 0 open .. 1 shut; lamp_siren 0 | 1
   * effects person0-9 0..1 on the way to the muster area; inside 0..1 how many of them are in the boat; drop 0..1 to the water; hooks 0..1 open; away 0..1; speed of the propeller; lifts 0 | 1 the winch pulls; siren 0 | 1; leave 1: the order to leave has come
   */
  scene: (v) => {
    const moves = { report: Math.max(0, REPORTS.indexOf(v.said)) / (REPORTS.length - 1), gripe1: v.gripe1 ? 0 : 1, gripe2: v.gripe2 ? 0 : 1, brake: v.brakeUp ? 1 : 0, hatch: v.hatchAt, lamp_siren: v.gather ? 1 : 0 }, who = {};
    for (let i = 0; i < NAMES; i++) moves['tag' + i] = v['tag' + i] ? 1 : 0;
    for (let i = 0; i < ALL; i++) who['person' + i] = v['person' + i];
    return { moves, effects: { ...who, inside: v.inside, drop: v.drop, hooks: v.hooksAt, away: v.away, speed: v.speed, lifts: v.hoisting ? 1 : 0, siren: v.gather ? 1 : 0, leave: v.leave ? 1 : 0 } };
  },
  lessons: [
    {
      id: 'works', mode: 'learn', pauses: true, start: { plan: 'leave', absent: 6 }, warm: 2,
      steps: [
        { id: 'gather', part: 'people', demo: [(v) => v.tags >= 3, 0.4] },
        { id: 'tags', part: 'board', demo: [(v) => v.gathered, 0.8] },
        { id: 'missing', part: 'radio', demo: [['count'], 1, ['report', 'missing'], (v) => v.tags === NAMES && v.gathered, 0.5] },
        { id: 'order', part: 'radio', demo: [['count'], 0.6, ['report', 'all'], (v) => v.leave, 0.6] },
        { id: 'ready', part: 'gripe1', demo: [['freeOne'], 1.2, ['freeTwo'], 0.8, ['engineOn'], (v) => v.runs, 0.5] },
        { id: 'aboard', part: 'people', demo: [['board'], (v) => v.aboard, 0.4, ['shutHatch'], 1.5] },
        { id: 'down', part: 'ropes', demo: [['lift'], (v) => v.afloat, 1] },
        { id: 'away', part: 'hooks', demo: [['openHooks'], 1.5, ['goAhead'], (v) => v.away > 0.4] },
      ],
    },
    {
      id: 'count', mode: 'guided', start: { plan: 'muster', absent: 6 }, controls: BOARD, readouts: COUNTS,
      steps: [
        { id: 'wait', part: 'people', goal: (v) => v.gather && !v.coming, help: hereHelp },
        { id: 'count', part: 'board', goal: (v) => v.fresh, help: countHelp },
        { id: 'tell', part: 'radio', goal: (v) => v.seeks || v.found > 0, help: reportHelp },
        { id: 'found', part: 'people', goal: (v) => over(v) || (v.found > 0 && v.gathered), help: (v) => (v.seeks ? 'waitSearch' : hereHelp(v) || reportHelp(v)) },
        { id: 'again', part: 'board', goal: (v) => over(v) || (v.found > 0 && v.fresh), help: countHelp },
        { id: 'all', part: 'radio', goal: over, help: reportHelp },
        { id: 'back', part: 'board', goal: (v) => !overHelp(v), help: overHelp },
      ],
    },
    {
      id: 'names', mode: 'guided', start: { plan: 'muster', forgot: 3 }, controls: BOARD, readouts: COUNTS,
      steps: [
        { id: 'wait', part: 'people', goal: (v) => v.gather && !v.coming, help: hereHelp },
        { id: 'count', part: 'board', goal: (v) => v.fresh, help: countHelp },
        { id: 'call', part: 'board', goal: (v) => over(v) || v.tags === v.names, help: (v) => hereHelp(v) || 'call' },
        { id: 'all', part: 'radio', goal: over, help: reportHelp },
      ],
    },
    {
      id: 'drill', mode: 'guided', controls: EMPTY_BOAT, readouts: ['boat', 'way'],
      steps: [
        { id: 'free', part: 'gripe1', goal: (v) => !freeHelp(v), help: freeHelp },
        { id: 'half', part: 'brake', hold: 2, goal: (v) => !halfHelp(v), help: halfHelp },
        { id: 'water', part: 'boat', goal: (v) => !waterHelp(v), help: waterHelp },
        { id: 'up', part: 'winch', goal: (v) => v.home, help: topHelp },
        { id: 'tie', part: 'gripe2', goal: (v) => !tieHelp(v), help: tieHelp },
      ],
    },
    {
      id: 'leave', mode: 'guided', seat: true, start: TO_LEAVE, controls: CREW_BOAT, readouts: BOAT,
      steps: [
        { id: 'order', part: 'radio', goal: (v) => v.leave, help: orderHelp },
        { id: 'ready', part: 'gripe1', goal: (v) => !v.home || !readyHelp(v), help: readyHelp },
        { id: 'aboard', part: 'people', goal: (v) => !aboardHelp(v), help: aboardHelp },
        { id: 'shut', part: 'hatch', goal: (v) => !shutHelp(v), help: shutHelp },
        { id: 'down', part: 'ropes', goal: (v) => v.afloat, help: downHelp },
        { id: 'off', part: 'hooks', goal: (v) => v.hooksOpen, help: offHelp },
        { id: 'away', part: 'boat', goal: (v) => v.clear, help: awayHelp },
      ],
    },
    { id: 'practice', mode: 'practice', controls: ['sound', ...BOARD, ...EMPTY_BOAT], discover: ['tagTurned', 'searching', 'visitorKnown', 'orderDown', 'boatFree', 'holds', 'swims', 'atTop'] },
    {
      id: 'watch', mode: 'assess', controls: BOARD, readouts: COUNTS,
      start: (rng) => { const cause = CAUSES[Math.floor(rng() * CAUSES.length)]; return { plan: 'muster', clock: 1, ...CASE[cause] }; },
      question: { kind: 'one', options: CAUSES, truth: (s) => (s.absent >= 0 ? 'person' : s.forgot >= 0 ? 'tag' : s.guest ? 'visitor' : 'all') },
      need: () => 3, // count, report, and for a tag the names
      criteria: [
        { id: 'cause', repeat: 'names', test: ({ answered }) => answered.right },
        { id: 'told', repeat: 'count', test: ({ view: v }) => v.seeks || v.found > 0 || v.waits || over(v) },
        { id: 'goodOrder', must: false, repeat: 'count', test: ({ harm, refused }) => harm() === 0 && refused() === 0 },
        { id: 'noSpare', must: false, repeat: 'practice', test: ({ accepted, need }) => accepted <= need + 3 },
      ],
    },
    {
      id: 'alone', mode: 'assess', seat: true, controls: CREW_BOAT, readouts: BOAT, end: (v) => v.clear,
      // somebody may have begun with the boat already, and the order may take its time: look before you act
      start: (rng) => { const [gripe1, gripe2, run] = [0.5, 0.7, 0.3].map((x) => (rng() < x ? 1 : 0)); return { ...TO_LEAVE, clock: -round(5 * rng(), 1), gripe1, gripe2, run, speed: run }; },
      need: (s) => 6 + s.gripe1 + s.gripe2 + (s.run ? 0 : 1),
      criteria: [
        { id: 'saved', repeat: 'leave', test: ({ view: v }) => v.aboard && v.hatchShut && v.ahead },
        { id: 'rightOrder', repeat: 'leave', test: ({ harm }) => harm() === 0 },
        { id: 'goodOrder', must: false, repeat: 'leave', test: ({ refused }) => refused() === 0 },
        { id: 'noSpare', must: false, repeat: 'leave', test: ({ accepted, need }) => accepted <= need + 3 },
      ],
    },
  ],
};
export { P as MUSTER, REPORTS, TO_LEAVE, there as allThere };
