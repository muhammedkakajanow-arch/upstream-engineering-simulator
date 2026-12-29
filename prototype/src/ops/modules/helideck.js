// Training module "Helideck" (ROADMAP 1h.7f3): what has to be clear and ready before a helicopter lands on the platform, and who
// may go near it when it stands. The learner is the one who runs the deck: a look around, a word to the crane, the deck crew
// and the pilot. ILLUSTRATIVE (Class C): one made-up helicopter, three winds, everything goes much faster than in life. It
// is no procedure of a real helideck, and no weather limit, distance or time of a real one is shown.
//
// The idea of the module: the pilot decides whether to land, but he sees the deck late. So nobody says "clear" before crane, deck, foam
// and wind are looked at; and whoever sees something change says "not clear" at once. A landing that was called off costs
// a few minutes. Nobody goes to the helicopter before the pilot's sign.
import { keysOf, round, toward } from '../machine.js';

const P = Object.freeze({
  first: 2, again: 5, // seconds until the pilot calls; until the next helicopter calls
  come: 16, round: 10, leave: 12, // from the holding point to the deck; once around; away
  sweep: 15, post: 7, chock: 9, stray: 5, // the deck crew: to the thing and back; to the monitors; to the wheels; somebody walks out
  sign: 4, out: 15, in: 15, // until the pilot gives the sign; everybody out; everybody in
  late: 0.3, sees: 0.62, wind: 0.74, wash: 0.84, last: 0.93, // parts of the way: something changes; the pilot sees it; feels a wrong wind; the air reaches the deck; too low to turn away
});
/** Where the windsock points, seen by somebody who stands at the panel and looks over the deck. */
export const WINDS = ['left', 'away', 'right'];
/** Every new flight finds something else. */
const ROUNDS = [{ wind: 0, loose: 1, late: null }, { wind: 2, loose: 0, late: 'crane' }, { wind: 1, loose: 1, late: 'person' }, { wind: 2, loose: 1, late: null }];

const near = (s) => s.heli === 'holds' || s.heli === 'comes' || s.heli === 'round';
/** Somebody of the deck crew or a passenger is on the deck. */
const walks = (s) => s.sweeps === 1 || s.stray > 0 || s.wedge > 0 || (s.out > 0 && s.out < 1) || (s.in > 0 && s.in < 1);
const bad = (s) => (s.crane ? 'crane' : s.stray > 0 || s.sweeps ? 'person' : null);

function step(s, dt) {
  s.clock += dt;
  if (s.heli === 'away') { if (s.plan === 'fly' && s.clock >= (s.flights ? P.again : P.first)) call(s, ROUNDS[s.flights % ROUNDS.length]); } else if (s.heli === 'comes') comes(s, dt);
  else if (s.heli === 'round') { s.turn = Math.min(1, s.turn + dt / P.round); if (s.turn >= 1) Object.assign(s, { heli: 'holds', way: 0, turn: 0, from: 0 }); } else if (s.heli === 'stands') s.stood += dt;
  else if (s.heli === 'goes') { s.up = Math.min(1, s.up + dt / P.leave); if (s.up >= 1) gone(s); }
  // the deck crew
  s.post = toward(s.post, s.toPosts && s.heli !== 'away' ? 1 : 0, dt / P.post);
  if (s.sweeps) {
    if (s.fetch) s.swept = Math.min(1, s.swept + dt / P.sweep);
    s.stray = toward(s.stray, 0, dt / P.stray);
    if (s.swept >= 0.5) s.loose = 0;
    if ((!s.fetch || s.swept >= 1) && !s.stray) Object.assign(s, { sweeps: 0, swept: 0, fetch: 0 });
  } else if (s.strays) s.stray = toward(s.stray, 1, dt / P.stray);
  s.wedge = toward(s.wedge, s.chocks, dt / P.chock);
  if (s.outs) s.out = Math.min(1, s.out + dt / P.out);
  if (s.ins) s.in = Math.min(1, s.in + dt / P.in);
  s.n += dt;
}
/** A helicopter calls; what the round brings is there from the beginning, or comes late. */
function call(s, more = {}) {
  Object.assign(s, { heli: 'holds', way: 0, turn: 0, from: 0, up: 0, stood: 0, told: null, said: null, crane: 1, asked: 0, toPosts: 0, chocks: 0, outs: 0, out: 0, ins: 0, in: 0, strays: 0, calls: s.calls + 1, ...more });
}
function gone(s) { Object.assign(s, { heli: 'away', way: 0, up: 0, clock: 0, flights: s.flights + 1, told: null, said: null, asked: 0, crane: 1, toPosts: 0, chocks: 0, outs: 0, out: 0, ins: 0, in: 0 }); }
function away(s, why) { Object.assign(s, { heli: 'round', turn: 0, from: s.way, said: null, why, rounds: s.rounds + 1 }); }

function comes(s, dt) {
  const was = s.way;
  s.way = Math.min(1, s.way + dt / P.come);
  const past = (k) => was < k && s.way >= k;
  if (past(P.late) && s.late) { if (s.late === 'crane') s.crane = 1; else s.strays = 1; s.late = null; s.changes += 1; }
  if (past(P.sees) && bad(s)) return away(s, 'saw');
  if (past(P.wind) && s.told !== WINDS[s.wind]) { s.told = null; return away(s, 'wind'); }
  if (past(P.wash) && s.loose) { s.loose = 0; s.blown += 1; return away(s, 'blown'); }
  if (s.way > P.sees && s.way < P.last && bad(s)) return away(s, 'saw');
  if (s.way >= 1) Object.assign(s, { heli: 'stands', stood: 0, said: null, landings: s.landings + 1 });
}

function view(s) {
  const sign = s.heli === 'stands' && s.stood >= P.sign + s.slow;
  return {
    heli: s.heli, holds: s.heli === 'holds', comes: s.heli === 'comes', turns: s.heli === 'round', stands: s.heli === 'stands', goes: s.heli === 'goes', here: near(s) || s.heli === 'stands',
    way: round(s.way, 4), turn: round(s.turn, 4), from: round(s.from, 4), up: round(s.up, 4), sign, landings: s.landings, flights: s.flights, rounds: s.rounds, why: s.why, calls: s.calls, changes: s.changes, blown: s.blown,
    crane: s.crane === 1, asked: s.asked === 1, loose: s.loose === 1, sweeps: s.sweeps === 1, fetch: s.fetch === 1, swept: round(s.swept, 3), stray: round(s.stray, 3), person: s.stray > 0, deckClear: !s.loose && !s.sweeps && !s.stray,
    toPosts: s.toPosts === 1, post: round(s.post, 3), ready: s.post >= 1, foam: s.foam === 1, red: s.red === 1, wind: WINDS[s.wind], told: s.told || 'none', said: s.said || 'none', no: s.said === 'no', cleared: s.said === 'clear',
    chocks: s.chocks === 1, wedge: round(s.wedge, 3), chocked: s.wedge >= 1, free: s.wedge === 0, outs: s.outs === 1, out: round(s.out, 3), allOut: s.out >= 1, ins: s.ins === 1, in: round(s.in, 3), allIn: s.in >= 1, walks: walks(s),
    pilot: s.heli === 'away' ? 'none' : s.heli === 'holds' ? 'waits' : s.heli === 'comes' ? 'lands' : s.heli === 'round' ? 'round' : s.heli === 'goes' ? 'leaves' : s.in >= 1 && !s.wedge ? 'asks' : sign ? 'sign' : 'hold',
    people: s.in >= 1 ? 'aboard' : s.ins ? 'in' : s.out >= 1 ? 'arrived' : s.outs ? 'out' : 'wait',
    crew: s.sweeps && s.fetch ? 'sweeps' : s.wedge > 0 && s.wedge < 1 ? 'wheels' : s.post >= 1 ? 'posts' : s.post > 0 ? 'goes' : 'rests',
  };
}

const flying = (s) => (s.heli === 'comes' ? 'comesNow' : s.heli === 'goes' ? 'leavesNow' : null);
const standing = (s) => (s.heli === 'away' ? 'nobodyThere' : s.heli !== 'stands' ? 'notHere' : null);
const machine = {
  id: 'helideck',
  initial: {
    plan: null, clock: 0, heli: 'away', way: 0, turn: 0, from: 0, up: 0, stood: 0, slow: 0, why: null, flights: 0, landings: 0, rounds: 0, calls: 0, changes: 0, blown: 0,
    wind: 1, told: null, said: null, late: null, crane: 0, asked: 0, loose: 0, sweeps: 0, swept: 0, fetch: 0, strays: 0, stray: 0, toPosts: 0, post: 0, foam: 0, red: 0, chocks: 0, wedge: 0, outs: 0, out: 0, ins: 0, in: 0, n: 0,
  },
  commands: {
    crane: { when: (s) => (s.asked && !s.crane ? 'already' : !s.crane ? 'craneRests' : null), do: (s) => { s.asked = 1; s.crane = 0; } },
    sweep: { when: (s) => (s.sweeps ? 'already' : !s.loose && !s.stray && !s.strays ? 'nothingThere' : flying(s) || (s.heli === 'stands' ? 'heliInTheWay' : null)), do: (s) => { Object.assign(s, { sweeps: 1, swept: 0, fetch: s.loose, strays: 0 }); } },
    posts: { when: (s) => (s.toPosts ? 'already' : s.heli === 'away' ? 'nobodyThere' : null), do: (s) => { s.toPosts = 1; } },
    foamOpen: { when: (s) => (s.foam ? 'already' : null), do: (s) => { s.foam = 1; } },
    foamShut: { when: (s) => (s.foam ? null : 'already'), do: (s) => { s.foam = 0; } },
    redOn: { when: (s) => (s.red ? 'already' : null), do: (s) => { s.red = 1; if (s.heli === 'comes' && s.way < P.last) away(s, 'red'); } },
    redOff: { when: (s) => (s.red ? null : 'already'), do: (s) => { s.red = 0; } },
    wind: {
      when: (s, arg) => (!WINDS.includes(arg) ? 'unknown' : s.told === arg ? 'already' : !near(s) ? (s.heli === 'away' ? 'nobodyThere' : 'windLater') : null),
      do: (s, arg) => { s.told = arg; },
    },
    no: {
      when: (s) => (s.heli === 'away' ? 'nobodyThere' : s.said === 'no' || s.heli === 'round' ? 'already' : s.heli === 'goes' || (s.heli === 'comes' && s.way >= P.last) ? 'tooLate' : null),
      do: (s) => { if (s.heli === 'comes') away(s, 'said'); s.said = 'no'; },
    },
    clear: {
      when: (s) => (s.heli === 'away' ? 'nobodyThere' : s.heli === 'comes' || s.heli === 'goes' ? 'already' : s.heli === 'round' ? 'waitRound' : s.red ? 'redShows'
        : s.heli === 'holds' ? (s.told ? null : 'windFirst') : !s.ins || !s.outs ? 'peopleWait' : s.in < 1 ? 'peopleOnDeck' : s.chocks ? 'wedgesLie' : s.wedge > 0 ? 'peopleOnDeck' : null),
      do: (s) => { s.said = 'clear'; if (s.heli === 'holds') Object.assign(s, { heli: 'comes', way: 0 }); else Object.assign(s, { heli: 'goes', up: 0 }); },
    },
    chocksOn: { when: (s) => (s.chocks ? 'already' : standing(s) || (s.stood < P.sign + s.slow ? 'waitSign' : null)), do: (s) => { s.chocks = 1; } },
    chocksOff: { when: (s) => (!s.chocks ? 'already' : null), do: (s) => { s.chocks = 0; } },
    out: { when: (s) => (s.outs ? 'already' : standing(s) || (s.stood < P.sign + s.slow ? 'waitSign' : null)), do: (s) => { s.outs = 1; } },
    in: { when: (s) => (s.ins ? 'already' : standing(s) || (s.stood < P.sign + s.slow ? 'waitSign' : s.out < 1 ? 'peopleComeOut' : null)), do: (s) => { s.ins = 1; } },
  },
  step, view,
};

function effects(a, b) {
  const on = (k) => b[k] && !a[k], off = (k) => !b[k] && a[k], turned = b.rounds > a.rounds;
  return keysOf([
    ['calls', b.calls > a.calls], ['craneStops', off('crane') && b.asked], ['craneAgain', on('crane') && b.changes > a.changes], ['strayGoes', b.changes > a.changes && !on('crane')],
    ['sweeping', on('sweeps') && b.fetch], ['callsBack', on('sweeps') && !b.fetch], ['deckFree', on('deckClear') && b.blown === a.blown], ['crewGoes', on('toPosts')], ['crewReady', on('ready')], ['foamOpens', on('foam')], ['foamShuts', off('foam')],
    ['redLights', on('red') && !turned], ['redDark', off('red')], ['windTold', b.told !== a.told && b.told !== 'none'],
    ['lands', on('comes')], ['staysAway', b.said === 'no' && a.said !== 'no' && !turned && !b.stands], ['waitsThere', b.said === 'no' && a.said !== 'no' && b.stands],
    ['calledOff', turned && (b.why === 'said' || b.why === 'red')], ['pilotTurns', turned && b.why === 'saw'], ['windFelt', turned && b.why === 'wind'], ['blownAway', turned && b.why === 'blown'], ['holdsAgain', on('holds') && a.turns],
    ['onDeck', b.landings > a.landings], ['signGiven', on('sign')], ['wedgesGo', on('chocks')], ['wedgesLie', on('chocked')], ['wedgesOff', off('chocks') && b.stands], ['deckLeft', on('free') && b.stands],
    ['comeOut', on('outs')], ['allOut', on('allOut')], ['goIn', on('ins')], ['allIn', on('allIn')], ['takesOff', on('goes')], ['isGone', b.flights > a.flights],
  ]);
}

/** What still speaks against a landing; the first of them. */
const notReady = (v) => (v.crane ? 'craneMoves' : v.loose ? 'thingLies' : v.person || v.sweeps ? 'someoneThere' : !v.ready ? 'nobodyAtFoam' : !v.foam ? 'foamIsShut' : v.told !== v.wind ? 'windWrong' : null);
const rules = {
  clear: (v) => (v.holds && !v.red && v.told !== 'none' ? notReady(v) : null),
  out: (v) => (v.sign && !v.chocked ? 'wedgesFirst' : null),
  in: (v) => (v.allOut && !v.chocked ? 'wedgesFirst' : null),
  chocksOff: (v) => (v.stands && v.outs && (!v.allOut || (v.ins && !v.allIn)) ? 'peopleNear' : null),
  wind: (v, arg) => (v.holds && arg !== v.wind ? 'windWrong' : null),
};

const hints = {
  ...Object.fromEntries(['crane', 'sweep', 'posts', 'foamOpen', 'redOn', 'redOff', 'no', 'clear', 'chocksOn', 'chocksOff', 'out', 'in'].map((c) => [c, { cmd: c }])),
  windLeft: { cmd: 'wind', arg: 'left' }, windAway: { cmd: 'wind', arg: 'away' }, windRight: { cmd: 'wind', arg: 'right' },
  waitCall: { part: 'heli' }, waitDeck: { part: 'deck' }, waitCrew: { part: 'crew' }, waitLanding: { part: 'heli' }, waitRound: { part: 'heli' }, waitSign: { part: 'sign' }, waitWedges: { part: 'wheels' }, waitOut: { part: 'people' }, waitIn: { part: 'people' }, waitGone: { part: 'heli' }, watch: { part: 'heli' },
};
// ---- what is missing, for the guided lessons; each of them leads on from any state
const tell = (v) => 'wind' + v.wind[0].toUpperCase() + v.wind.slice(1);
const down = (v) => v.stands || v.goes || v.flights > 0;
const busy = (v) => (down(v) ? null : v.heli === 'away' ? 'waitCall' : v.comes ? 'waitLanding' : v.turns ? 'waitRound' : null);
const craneHelp = (v) => (down(v) || v.comes ? null : v.crane ? 'crane' : null);
const deckHelp = (v) => (down(v) || v.deckClear ? null : v.sweeps ? 'waitDeck' : v.comes ? 'no' : 'sweep');
const postHelp = (v) => (down(v) || v.ready ? null : v.heli === 'away' ? 'waitCall' : v.toPosts ? 'waitCrew' : 'posts');
const foamHelp = (v) => (down(v) || v.foam ? null : 'foamOpen');
const windHelp = (v) => (down(v) || v.told === v.wind || v.comes ? null : v.heli === 'away' ? 'waitCall' : tell(v));
const redHelp = (v) => (v.red && !v.comes ? 'redOff' : null);
const allHelp = (v) => craneHelp(v) || deckHelp(v) || postHelp(v) || foamHelp(v) || windHelp(v) || redHelp(v);
const landHelp = (v) => (down(v) ? null : v.comes ? ((v.crane || v.person) && v.way < P.last ? 'no' : 'waitLanding') : allHelp(v) || busy(v) || 'clear');
const left = (v) => v.goes || v.flights > 0;
const signHelp = (v) => (left(v) || v.sign ? null : v.stands ? 'waitSign' : landHelp(v));
const wedgeHelp = (v) => (left(v) || v.chocked || v.ins ? null : signHelp(v) || (v.chocks ? 'waitWedges' : 'chocksOn'));
const outHelp = (v) => (left(v) || v.allOut ? null : v.outs ? 'waitOut' : wedgeHelp(v) || 'out');
const inHelp = (v) => (left(v) || v.allIn ? null : outHelp(v) || (v.ins ? 'waitIn' : wedgeHelp(v) || 'in'));
const offHelp = (v) => (left(v) || (v.allIn && v.free) ? null : inHelp(v) || (v.chocks ? 'chocksOff' : 'waitWedges'));
const goneHelp = (v) => (v.flights > 0 ? null : v.goes ? 'waitGone' : offHelp(v) || redHelp(v) || 'clear');

const BEFORE = ['crane', 'sweep', 'posts', 'foam', 'wind', 'red', 'no', 'clear'], AFTER = ['chocks', 'out', 'in', 'red', 'no', 'clear'];
const HOLDS = { plan: 'once', heli: 'holds', calls: 1 }, SET = { ...HOLDS, asked: 1, toPosts: 1, post: 1, foam: 1 };
const LANDED = { ...SET, heli: 'stands', way: 1, landings: 1 };
const CAUSES = ['crane', 'thing', 'crew', 'none'], CASE = { crane: { crane: 1 }, thing: { loose: 1 }, crew: { toPosts: 0, post: 0 }, none: {} };
const BEFORE_READ = ['pilot', 'told', 'crew'], AFTER_READ = ['pilot', 'crew', 'people'];

export const helideck = {
  id: 'helideck', environment: 'offshore',
  items: ['hs-pf-helideck'],
  parts: ['panel', 'heli', 'crane', 'deck', 'crew', 'foam', 'sock', 'red', 'radio', 'sign', 'wheels', 'people', 'tail'],
  machine, effects, rules, hints,
  controls: [
    { id: 'crane', kind: 'button', once: true, small: true, cmd: 'crane', field: 'asked', words: 'crane', part: 'crane', dot: (v) => (v.asked ? 'good' : 'rest') },
    { id: 'sweep', kind: 'button', once: true, small: true, cmd: 'sweep', field: 'sweeps', words: 'sweep', part: 'deck', dot: (v) => (v.sweeps ? 'good' : 'rest') },
    { id: 'posts', kind: 'button', once: true, small: true, cmd: 'posts', field: 'toPosts', words: 'posts', part: 'crew', dot: (v) => (v.toPosts ? 'good' : 'rest') },
    { id: 'foam', kind: 'toggle', small: true, on: 'foamOpen', off: 'foamShut', field: 'foam', words: 'foam', part: 'foam', dot: (v) => (v.foam ? 'good' : 'rest') },
    { id: 'wind', kind: 'select', row: true, cmd: 'wind', field: 'told', part: 'sock', positions: WINDS.map((id) => ({ id, arg: id })) },
    { id: 'red', kind: 'toggle', small: true, on: 'redOn', off: 'redOff', field: 'red', words: 'red', part: 'red', dot: (v) => (v.red ? 'bad' : 'rest') },
    { id: 'no', kind: 'button', once: true, small: true, cmd: 'no', field: 'no', words: 'no', part: 'radio', dot: (v) => (v.said === 'no' ? 'bad' : 'rest') },
    { id: 'clear', kind: 'button', once: true, small: true, cmd: 'clear', field: 'cleared', words: 'clear', part: 'radio', dot: (v) => (v.cleared ? 'good' : 'rest') },
    { id: 'chocks', kind: 'toggle', small: true, on: 'chocksOn', off: 'chocksOff', field: 'chocks', words: 'chocks', part: 'wheels', dot: (v) => (v.chocks ? 'good' : 'rest') },
    { id: 'out', kind: 'button', once: true, small: true, cmd: 'out', field: 'outs', words: 'out', part: 'people', dot: (v) => (v.outs ? 'good' : 'rest') },
    { id: 'in', kind: 'button', once: true, small: true, cmd: 'in', field: 'ins', words: 'in', part: 'people', dot: (v) => (v.ins ? 'good' : 'rest') },
  ],
  readouts: [
    { id: 'pilot', words: 'pilot', field: 'pilot' }, { id: 'told', words: 'told', field: 'told' }, { id: 'crew', words: 'crew', field: 'crew' }, { id: 'people', words: 'people', field: 'people' },
  ],
  /**
   * moves   wind 0..1 the place of its switch; red 0 | 1 switch and lamps; foam 0 | 1 the valve
   * effects heli 0 not here, 1 waits far out, 2 comes, 3 goes round, 4 stands, 5 leaves; way, turn, from, up: how far on each of these ways; beacon 1: its red lamp burns, nobody may come near
   *         crane 1: it moves; loose 1: something lies there; blown: how often the air took it; fetch 1: somebody carries it away, swept: how far on the way there and back; stray 0..1, post 0..1, wedge 0..1, out 0..1, in 0..1: how far people have come; wedges 1: they lie at the wheels; sock 0..2; flights
   */
  scene: (v) => ({
    moves: { wind: (v.told === 'none' ? 1 : WINDS.indexOf(v.told)) / 2, red: v.red ? 1 : 0, lamp_red: v.red ? 1 : 0, foam: v.foam ? 1 : 0 },
    effects: {
      heli: ['away', 'holds', 'comes', 'round', 'stands', 'goes'].indexOf(v.heli), way: v.way, turn: v.turn, from: v.from, up: v.up, beacon: v.heli !== 'stands' || !v.sign || (v.allIn && v.free) ? 1 : 0, sock: WINDS.indexOf(v.wind), flights: v.flights,
      crane: v.crane ? 1 : 0, loose: v.loose ? 1 : 0, blown: v.blown, fetch: v.fetch ? 1 : 0, swept: v.swept, stray: v.stray, post: v.post, wedge: v.wedge, wedges: v.chocked ? 1 : 0, out: v.out, in: v.in,
    },
  }),
  lessons: [
    {
      id: 'works', mode: 'learn', pauses: true, start: { ...HOLDS, wind: 0, crane: 1, loose: 1, red: 1 },
      steps: [
        { id: 'calls', part: 'heli', demo: [2.5] },
        { id: 'look', part: 'crane', demo: [['crane'], 2.5, ['sweep'], (v) => v.deckClear, 0.5] },
        { id: 'foam', part: 'crew', demo: [['posts'], (v) => v.ready, 0.6, ['foamOpen'], 1] },
        { id: 'wind', part: 'sock', demo: [1.5, ['wind', 'left'], 1.2] },
        { id: 'clear', part: 'heli', demo: [['redOff'], 1, ['clear'], (v) => v.stands, 0.6] },
        { id: 'sign', part: 'sign', demo: [(v) => v.sign, 0.8, ['chocksOn'], (v) => v.chocked, 0.5] },
        { id: 'people', part: 'people', demo: [['out'], (v) => v.allOut, 0.4, ['in'], (v) => v.allIn, 0.4] },
        { id: 'leaves', part: 'heli', demo: [['chocksOff'], (v) => v.free, 0.5, ['clear'], (v) => v.up > 0.6] },
      ],
    },
    {
      id: 'ready', mode: 'guided', start: { ...HOLDS, wind: 2, crane: 1, loose: 1, red: 1 }, controls: BEFORE, readouts: BEFORE_READ,
      steps: [
        { id: 'crane', part: 'crane', goal: (v) => !craneHelp(v), help: craneHelp },
        { id: 'deck', part: 'deck', goal: (v) => !deckHelp(v), help: deckHelp },
        { id: 'crew', part: 'crew', goal: (v) => !postHelp(v), help: postHelp },
        { id: 'foam', part: 'foam', goal: (v) => !foamHelp(v), help: foamHelp },
        { id: 'wind', part: 'sock', goal: (v) => !windHelp(v), help: windHelp },
        { id: 'red', part: 'red', goal: (v) => !redHelp(v), help: redHelp },
        { id: 'clear', part: 'heli', goal: (v) => down(v) || v.comes, help: landHelp },
        { id: 'lands', part: 'heli', goal: down, help: landHelp },
      ],
    },
    {
      id: 'people', mode: 'guided', start: { ...LANDED, wind: 0, told: 'left' }, controls: AFTER, readouts: AFTER_READ,
      steps: [
        { id: 'sign', part: 'sign', goal: (v) => !signHelp(v), help: signHelp },
        { id: 'wedges', part: 'wheels', goal: (v) => !wedgeHelp(v), help: wedgeHelp },
        { id: 'out', part: 'people', goal: (v) => !outHelp(v), help: outHelp },
        { id: 'in', part: 'people', goal: (v) => !inHelp(v), help: inHelp },
        { id: 'free', part: 'wheels', goal: (v) => !offHelp(v), help: offHelp },
        { id: 'leaves', part: 'heli', goal: (v) => v.flights > 0, help: goneHelp },
      ],
    },
    {
      id: 'no', mode: 'guided', start: { ...SET, wind: 0, told: 'left', late: 'person' }, controls: BEFORE, readouts: BEFORE_READ,
      steps: [
        { id: 'clear', part: 'heli', goal: (v) => v.comes || v.rounds > 0 || down(v), help: landHelp },
        { id: 'watch', part: 'deck', goal: (v) => v.rounds > 0 || down(v), help: (v) => (v.comes ? (v.person ? 'no' : 'watch') : landHelp(v)) },
        { id: 'deck', part: 'deck', goal: (v) => down(v) || (!v.comes && v.deckClear), help: (v) => deckHelp(v) || busy(v) },
        { id: 'again', part: 'heli', goal: (v) => down(v) || (v.comes && v.rounds > 0), help: landHelp },
        { id: 'lands', part: 'heli', goal: down, help: landHelp },
      ],
    },
    { id: 'practice', mode: 'practice', start: { plan: 'fly', wind: 0 }, discover: ['deckFree', 'crewReady', 'windTold', 'calledOff', 'onDeck', 'signGiven', 'allIn', 'isGone'] },
    {
      id: 'watch', mode: 'assess', controls: BEFORE, readouts: ['pilot', 'told'],
      // everybody has been told already; one of them may not have done it: look before you say "clear"
      start: (rng) => { const cause = CAUSES[Math.floor(rng() * CAUSES.length)], wind = Math.floor(rng() * WINDS.length); return { ...SET, red: 1, wind, ...CASE[cause] }; },
      question: { kind: 'one', options: CAUSES, truth: (s) => (s.crane ? 'crane' : s.loose ? 'thing' : s.toPosts ? 'none' : 'crew') },
      need: (s) => 3 + (s.crane || s.loose || !s.toPosts ? 1 : 0), // the wind, the red lights, "clear"
      criteria: [
        { id: 'cause', repeat: 'ready', test: ({ answered }) => answered.right },
        { id: 'landed', repeat: 'ready', test: ({ view: v }) => down(v) },
        { id: 'safe', repeat: 'ready', test: ({ harm }) => harm() === 0 },
        { id: 'noSpare', must: false, repeat: 'practice', test: ({ accepted, need }) => accepted <= need + 3 },
      ],
    },
    {
      id: 'alone', mode: 'assess', controls: AFTER, readouts: AFTER_READ, end: (v) => v.flights > 0,
      start: (rng) => ({ ...LANDED, wind: Math.floor(rng() * WINDS.length), slow: round(6 * rng(), 1), red: rng() < 0.5 ? 1 : 0 }),
      need: (s) => 5 + s.red,
      criteria: [
        { id: 'left', repeat: 'people', test: ({ view: v }) => v.flights > 0 },
        { id: 'safe', repeat: 'people', test: ({ harm }) => harm() === 0 },
        { id: 'waited', must: false, repeat: 'people', test: ({ refused }) => refused() === 0 },
        { id: 'noSpare', must: false, repeat: 'people', test: ({ accepted, need }) => accepted <= need + 2 },
      ],
    },
  ],
};
export { P as DECK_TIMES, LANDED, SET as DECK_SET };
