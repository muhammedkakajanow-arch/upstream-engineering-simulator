// Training module "Well and Christmas tree" (ROADMAP 1h.7i): one well of the platform with its valves, the choke, the two ways
// at the manifold and the panel that holds the valves open. ILLUSTRATIVE (Class C): pressures are shares of the pressure of the
// closed well in this model, the flow a share of the usual one; everything goes many times faster than on a platform. Who may
// open a well, and in which order, is written in the procedure of that well; this exercise does not replace it.
//
// The idea of the module: oil under pressure holds the valves open, springs shut them. So everything that fails, fails shut. The
// wing valve does the work, the master valve keeps its seat for the day when it has to be tight. And the two gauges on both sides
// of the choke tell what is wrong in the well, in the choke or in the line behind it.
import { clamp, follow, keysOf, round, toward } from '../machine.js';

const P = Object.freeze({
  travel: { deep: 2, master: 1.4, wing: 1.1, main: 1.5, test: 1.5 }, step: 0.8, // seconds from shut to open; seconds for one step of the choke
  well: 0.2, big: 10, tree: 1.5, line: 6, master: 10, // how much the well gives way, room in tubing, tree and flow line, way through the master valve
  opening: [0, 0.3, 0.62, 1, 1.45], choke: 1.685, way: 5, soft: 0.03, // width of the choke at each step
  header: { main: 0.28, test: 0.26 }, high: 0.5, tripHigh: 0.62, low: 0.22, tripLow: 0.14, live: 0.25, // pressures in the line behind the choke
  pump: 0.35, used: 0.12, leaks: 0.008, lowOil: 0.6, noOil: 0.4, // control oil: what the pump gives per second, what opening one valve takes and what leaks away
  cold: 0.45, ground: 0.12, flowHeat: 0.68, heatTime: 10, ices: 0.03, clears: 0.09, thaws: 0.02, // warmth of the tree; what narrows the choke
  worn: 1.5, narrow: 0.34, plugs: 0.004, tears: 0.012, closes: 0.0012, last: 4,
});
const VALVES = ['deep', 'master', 'wing'], WAYS = ['main', 'test'];
/** The lamps of the panel, in their order. */
export const LAMPS = ['high', 'low', 'oil', 'cold', 'stopped'];
const CAUSES = ['plug', 'worn', 'hole', 'valve'];
const root = (d) => d / Math.sqrt(Math.abs(d) + P.soft);
const shutIn = (s) => s.stopped || s.trip !== null;

function step(s, dt) {
  oil(s, dt);
  sequence(s, dt);
  for (const k of VALVES) {
    const to = s.oil > P.noOil ? s[k + 'Cmd'] : 0, was = s[k];
    s[k] = toward(s[k], to, dt / P.travel[k]);
    if (s[k] > was) s.oil = Math.max(0, s.oil - P.used * (s[k] - was));
  }
  for (const k of WAYS) s[k] = toward(s[k], s[k + 'Cmd'], dt / P.travel[k]);
  s.chokeAt = toward(s.chokeAt, s.choke, dt / P.step);
  faults(s, dt);
  flow(s, dt);
  warmth(s, dt);
  guard(s);
  const still = Math.abs(s.q - s.was) < 0.004;
  s.was = s.q;
  s.fine = still && normal(s) ? Math.min(60, s.fine + dt) : 0;
}
const normal = (s) => !shutIn(s) && s.q > 0.88 && s.q < 1.12 && s.warm >= P.cold && s.after < P.high && s.oil >= P.lowOil && s.ice < 0.1;

function oil(s, dt) { s.oil = s.pump ? Math.min(1, s.oil + P.pump * dt) : Math.max(0, s.oil - P.leaks * dt); }

/** Shut in by the panel: the wing valve first, then the master valve, and after the red button the valve deep in the well as well. */
function sequence(s, dt) {
  if (!shutIn(s)) { s.wait = 0; return; }
  s.wingCmd = 0;
  if (s.wing < 0.02) s.masterCmd = 0;
  if (!s.stopped) return;
  s.wait = s.master < 0.02 ? s.wait + dt : 0;
  if (s.wait >= P.last) s.deepCmd = 0;
}

/** What only happens in the self-check; the panel never says it. */
function faults(s, dt) {
  if (s.fault === 'plug' && !s.inject) s.ice = Math.min(0.75, s.ice + P.plugs * dt);
  if (s.fault === 'hole') s.torn = Math.min(6, s.torn + P.tears * dt);
  if (s.fault === 'valve') s.reach = Math.max(0.12, s.reach - P.closes * dt);
}

/** From the well through the valves and the choke into the line, and on into the two headers. */
function flow(s, dt) {
  const at = Math.min(3, Math.floor(s.chokeAt)), wide = P.opening[at] + (P.opening[at + 1] - P.opening[at]) * (s.chokeAt - at);
  const give = (s.deep * (1 - s.under)) / P.well, up = P.master * s.master * (s.under - s.before);
  s.q = P.choke * wide * s.wing * (1 - s.ice) * (s.fault === 'worn' ? P.worn : 1) * root(Math.max(0, s.before - s.after));
  s.toMain = P.way * s.main * s.reach * root(Math.max(0, s.after - P.header.main));
  s.toTest = P.way * s.test * root(Math.max(0, s.after - P.header.test));
  s.under = clamp(s.under + (dt * (give - up)) / P.big, 0, 1);
  s.before = clamp(s.before + (dt * (up - s.q)) / P.tree, 0, 1);
  s.after = clamp(s.after + (dt * (s.q - s.toMain - s.toTest - s.torn * root(s.after))) / P.line, 0, 1);
  if (s.q < 0.002) s.q = 0;
}

/** Oil from the depth warms the tree. While it is cold, something hard grows in the choke, unless an inhibitor is pumped in. */
function warmth(s, dt) {
  s.warm = follow(s.warm, P.ground + P.flowHeat * Math.min(1.15, s.q), P.heatTime, dt);
  if (s.inject) s.ice = Math.max(0, s.ice - P.clears * dt);
  else if (s.warm < P.cold && s.q > 0.05) s.ice = Math.min(0.8, s.ice + P.ices * dt);
  else if (s.fault !== 'plug' && s.warm >= P.cold) s.ice = Math.max(0, s.ice - P.thaws * dt);
}

/** Two pressure switches watch the line. The one for low pressure wakes up when the line has had its pressure once. */
function guard(s) {
  if (!s.wingCmd) s.awake = false;
  else if (s.after >= P.live && s.q > 0.1) s.awake = true;
  if (shutIn(s)) return;
  const why = s.after >= P.tripHigh ? 'high' : s.awake && s.after <= P.tripLow ? 'low' : s.oil <= P.noOil && (s.masterCmd || s.wingCmd || s.deepCmd) ? 'oil' : null;
  if (why) { s.trip = why; s.trips += 1; }
}
const lampsOf = (s) => ({ high: s.after >= P.high, low: s.awake && s.after <= P.low, oil: s.oil < P.lowOil, cold: s.q > 0.05 && s.warm < P.cold, stopped: s.stopped });
const lasts = (s) => (s.trip === 'high' ? s.after >= P.high : s.trip === 'low' ? s.torn > 0 : s.oil < P.lowOil);

function view(s) {
  const share = (x) => round(100 * x), only = s.test > 0.99 && s.main < 0.01;
  return {
    pump: s.pump === 1, oil: share(s.oil), deepOpen: s.deepCmd === 1, deep: round(s.deep, 3), masterOpen: s.masterCmd === 1, master: round(s.master, 3), wingOpen: s.wingCmd === 1, wing: round(s.wing, 3),
    choke: s.choke, chokeAt: round(s.chokeAt / 4, 3), mainOpen: s.mainCmd === 1, main: round(s.main, 3), testOpen: s.testCmd === 1, test: round(s.test, 3), inject: s.inject === 1,
    before: share(s.before), after: share(s.after), warm: share(s.warm), flow: round(s.q, 3), flows: s.q > 0.05, toMain: round(s.toMain, 3), toTest: round(s.toTest, 3), narrowed: s.ice > 0.15 && s.fault !== 'plug',
    measured: s.q < 0.05 ? 'none' : !only ? 'unknown' : s.q < 0.85 ? 'less' : s.q > 1.18 ? 'more' : 'usual', built: s.wing < 0.01 && s.before > 0.98,
    lamps: lampsOf(s), stopped: s.stopped, button: s.button, trip: s.trip, holds: shutIn(s), trips: s.trips, fine: round(s.fine, 1), why: s.stopped ? 'stop' : s.trip || 'none',
    state: shutIn(s) ? 'held' : s.q > 0.05 ? (s.warm < P.cold ? 'cold' : 'flows') : s.wingCmd && s.masterCmd ? 'opens' : 'closed',
  };
}

const RUNS = {
  pump: 1, oil: 1, deepCmd: 1, deep: 1, masterCmd: 1, master: 1, wingCmd: 1, wing: 1, choke: 3, chokeAt: 3, mainCmd: 1, main: 1, testCmd: 0, test: 0, inject: 0,
  under: 0.8, before: 0.7, after: 0.34, q: 1, was: 1, toMain: 1, toTest: 0, warm: 0.8, ice: 0, awake: true, stopped: false, button: false, trip: null, trips: 0, wait: 0, fine: 0, fault: null, torn: 0, reach: 1,
};
/** Shut in for a long time: no oil pressure, everything cold. */
const CLOSED = { ...RUNS, pump: 0, oil: 0.1, deepCmd: 0, deep: 0, masterCmd: 0, master: 0, wingCmd: 0, wing: 0, choke: 0, chokeAt: 0, mainCmd: 0, main: 0, under: 0.9, before: 0.2, after: 0.2, q: 0, was: 0, toMain: 0, warm: 0.12, awake: false };

const NAME = { deep: 'Deep', master: 'Master', wing: 'Wing', main: 'Main', test: 'Test' };
const machine = {
  id: 'wells',
  initial: RUNS,
  commands: {
    pumpOn: { when: (s) => (s.pump ? 'already' : null), do: (s) => { s.pump = 1; } },
    pumpOff: { when: (s) => (s.pump ? null : 'already'), do: (s) => { s.pump = 0; } },
    ...Object.fromEntries(VALVES.flatMap((k) => [
      ['open' + NAME[k], { when: (s) => (s[k + 'Cmd'] ? 'already' : s.button ? 'buttonIn' : shutIn(s) ? 'held' : s.oil < P.lowOil ? 'noOil' : null), do: (s) => { s[k + 'Cmd'] = 1; } }],
      ['shut' + NAME[k], { when: (s) => (s[k + 'Cmd'] ? null : 'already'), do: (s) => { s[k + 'Cmd'] = 0; } }],
    ])),
    ...Object.fromEntries(WAYS.flatMap((k) => [
      ['open' + NAME[k], { when: (s) => (s[k + 'Cmd'] ? 'already' : null), do: (s) => { s[k + 'Cmd'] = 1; } }],
      ['shut' + NAME[k], { when: (s) => (s[k + 'Cmd'] ? null : 'already'), do: (s) => { s[k + 'Cmd'] = 0; } }],
    ])),
    chokeWider: { when: (s) => (s.choke >= 4 ? 'widest' : null), do: (s) => { s.choke += 1; } },
    chokeNarrower: { when: (s) => (s.choke <= 0 ? 'narrowest' : null), do: (s) => { s.choke -= 1; } },
    injectOn: { when: (s) => (s.inject ? 'already' : null), do: (s) => { s.inject = 1; } },
    injectOff: { when: (s) => (s.inject ? null : 'already'), do: (s) => { s.inject = 0; } },
    stop: { when: (s) => (s.button ? 'already' : null), do: (s) => { s.button = s.stopped = true; } },
    release: { when: (s) => (s.button ? null : 'already'), do: (s) => { s.button = false; } },
    reset: { when: (s) => (!shutIn(s) ? 'nothingHeld' : s.button ? 'buttonIn' : s.trip && lasts(s) ? 'causeStays' : s.wing > 0.02 || s.master > 0.02 ? 'stillMoves' : null), do: (s) => { s.trip = null; s.stopped = false; } },
  },
  step, view,
};

function effects(a, b) {
  const on = (k) => b[k] && !a[k], off = (k) => !b[k] && a[k], trip = b.trips > a.trips, by = b.holds;
  return keysOf([
    ['pumpRuns', on('pump')], ['pumpStops', off('pump')], ['oilReady', b.oil >= 60 && a.oil < 60], ['oilLow', b.lamps.oil && !a.lamps.oil && !trip],
    ['deepOpens', on('deepOpen')], ['deepShuts', off('deepOpen') && !by], ['deepFollows', off('deepOpen') && b.stopped], ['masterOpens', on('masterOpen')], ['masterShuts', off('masterOpen') && !by], ['masterFollows', off('masterOpen') && by],
    ['wingOpens', on('wingOpen')], ['wingShuts', off('wingOpen') && !by], ['chokeWider', b.choke > a.choke], ['chokeNarrower', b.choke < a.choke && b.choke > 0], ['chokeShut', b.choke === 0 && a.choke > 0],
    ['mainOpens', on('mainOpen')], ['mainShuts', off('mainOpen')], ['testOpens', on('testOpen')], ['testShuts', off('testOpen')],
    ['flowStarts', on('flows')], ['flowStops', off('flows')], ['getsWarm', b.flows && b.warm >= 45 && a.warm < 45], ['closesUp', on('narrowed')], ['clears', off('narrowed')], ['injectStarts', on('inject')], ['injectStops', off('inject')],
    ['builtUp', on('built')], ['measures', ['less', 'usual', 'more'].includes(b.measured) && ['none', 'unknown'].includes(a.measured)],
    ['pressureHigh', b.lamps.high && !a.lamps.high && !trip], ['pressureLow', b.lamps.low && !a.lamps.low && !trip],
    ['tripHigh', trip && b.trip === 'high'], ['tripLow', trip && b.trip === 'low'], ['springsShut', trip && b.trip === 'oil'],
    ['stops', on('button')], ['released', off('button')], ['ready', !b.holds && a.holds],
  ]);
}

const path = (v) => v.wingOpen && v.choke > 0, last = (v, other) => v.flows && !v[other + 'Open'];
const rules = {
  openDeep: (v) => (v.masterOpen && path(v) ? 'deepIntoFlow' : null),
  openMaster: (v) => (path(v) ? 'masterIntoFlow' : null),
  openWing: (v) => (!v.mainOpen && !v.testOpen ? 'noWay' : v.choke > 1 ? 'tooWide' : v.warm < 45 && !v.inject ? 'coldChoke' : null),
  chokeWider: (v) => (v.lamps.high ? 'widerWhileHigh' : v.flows && v.warm < 45 && !v.inject ? 'coldChoke' : null),
  shutDeep: (v) => (v.flows ? 'deepAgainstFlow' : null),
  shutMaster: (v) => (v.flows ? 'masterAgainstFlow' : null),
  shutMain: (v) => (last(v, 'test') ? 'lastWay' : null),
  shutTest: (v) => (last(v, 'main') ? 'lastWay' : null),
  injectOff: (v) => (v.flows && v.warm < 45 ? 'stillCold' : null),
  pumpOff: (v) => (v.masterOpen || v.wingOpen ? 'heldByOil' : null),
};

const hints = {
  pumpOn: { cmd: 'pumpOn' }, openDeep: { cmd: 'openDeep' }, openMaster: { cmd: 'openMaster' }, openWing: { cmd: 'openWing' }, shutWing: { cmd: 'shutWing' }, shutMaster: { cmd: 'shutMaster' }, openMain: { cmd: 'openMain' }, shutMain: { cmd: 'shutMain' }, openTest: { cmd: 'openTest' }, shutTest: { cmd: 'shutTest' },
  wider: { cmd: 'chokeWider' }, narrower: { cmd: 'chokeNarrower' }, injectOn: { cmd: 'injectOn' }, injectOff: { cmd: 'injectOff' }, release: { cmd: 'release' }, reset: { cmd: 'reset' },
  oilRises: { part: 'oil_gauge' }, valveMoves: {}, lineFalls: { part: 'after_gauge' }, warms: { part: 'warm_gauge' }, settles: { part: 'before_gauge' },
};
// ---- what is missing, for the guided lessons; each of them leads on from any state
const heldHelp = (v) => {
  if (v.button) return 'release';
  if (!v.holds) return null;
  if (v.trip === 'high' && v.after >= 50) return v.mainOpen || v.testOpen ? 'lineFalls' : 'openMain';
  if (v.trip === 'oil' && v.oil < 60) return v.pump ? 'oilRises' : 'pumpOn';
  return v.wing > 0.02 || v.master > 0.02 ? 'valveMoves' : 'reset';
};
const oilHelp = (v) => heldHelp(v) || (!v.pump ? 'pumpOn' : v.oil < 60 ? 'oilRises' : null);
const wayHelp = (v) => oilHelp(v) || (v.mainOpen ? (v.main < 0.99 ? 'valveMoves' : null) : v.testOpen ? (v.test < 0.99 ? 'valveMoves' : null) : 'openMain');
const deepHelp = (v) => wayHelp(v) || (!v.deepOpen ? (v.masterOpen && path(v) ? 'shutWing' : 'openDeep') : v.deep < 0.99 ? 'valveMoves' : null);
const masterHelp = (v) => deepHelp(v) || (!v.masterOpen ? (v.wingOpen ? 'shutWing' : v.wing > 0.02 ? 'valveMoves' : 'openMaster') : v.master < 0.99 ? 'valveMoves' : null);
const warmHelp = (v) => masterHelp(v) || (v.warm < 45 && !v.inject ? 'injectOn' : null);
const wingHelp = (v) => warmHelp(v) || (!v.wingOpen ? (v.choke > 1 ? 'narrower' : v.choke < 1 ? 'wider' : 'openWing') : v.wing < 0.99 ? 'valveMoves' : null);
const loadHelp = (v) => wingHelp(v) || (v.choke < 3 ? 'wider' : v.choke > 3 ? 'narrower' : v.chokeAt !== 0.75 ? 'valveMoves' : v.warm < 45 ? 'warms' : null);
const calmHelp = (v) => loadHelp(v) || (v.inject ? 'injectOff' : v.fine < 0.5 ? 'settles' : null);
const toTestHelp = (v) => oilHelp(v) || (!v.testOpen ? 'openTest' : v.test < 0.99 ? 'valveMoves' : null);
const onlyTestHelp = (v) => toTestHelp(v) || (v.mainOpen ? 'shutMain' : v.main > 0.01 ? 'valveMoves' : null);
const onlyMainHelp = (v) => oilHelp(v) || (!v.mainOpen ? 'openMain' : v.main < 0.99 ? 'valveMoves' : v.testOpen ? 'shutTest' : v.test > 0.01 ? 'valveMoves' : null);
const wingShutHelp = (v) => (v.wingOpen ? 'shutWing' : v.wing > 0.01 ? 'valveMoves' : null);
const masterShutHelp = (v) => wingShutHelp(v) || (v.masterOpen ? 'shutMaster' : v.master > 0.01 ? 'valveMoves' : null);
const chokeShutHelp = (v) => masterShutHelp(v) || (v.choke > 0 ? 'narrower' : v.chokeAt > 0.01 ? 'valveMoves' : null);

const lampDot = (v, k) => (v.lamps[k] ? 'bad' : 'rest');
export const wells = {
  id: 'wells', environment: 'offshore',
  items: ['hs-pf-wells', 'hs-pf-well-panel', 'hs-pf-manifold'],
  parts: ['deep', 'master', 'wing', 'choke', 'hand', 'before_gauge', 'after_gauge', 'warm_gauge', 'inject', 'line', 'main', 'test', 'pump', 'oil_gauge', 'lamps', 'stop'],
  machine, effects, rules, hints,
  controls: [
    { id: 'pump', kind: 'toggle', small: true, on: 'pumpOn', off: 'pumpOff', field: 'pump', words: 'runs', part: 'pump', dot: (v) => (v.lamps.oil ? 'bad' : 'good') },
    { id: 'inject', kind: 'toggle', small: true, on: 'injectOn', off: 'injectOff', field: 'inject', words: 'runs', part: 'inject', dot: (v) => (v.lamps.cold ? 'warn' : v.inject ? 'good' : 'rest') },
    { id: 'deep', kind: 'toggle', small: true, on: 'openDeep', off: 'shutDeep', field: 'deepOpen', words: 'valve', part: 'deep' },
    { id: 'master', kind: 'toggle', small: true, on: 'openMaster', off: 'shutMaster', field: 'masterOpen', words: 'valve', part: 'master' },
    { id: 'wing', kind: 'toggle', small: true, on: 'openWing', off: 'shutWing', field: 'wingOpen', words: 'valve', part: 'wing' },
    { id: 'main', kind: 'toggle', small: true, on: 'openMain', off: 'shutMain', field: 'mainOpen', words: 'valve', part: 'main' },
    { id: 'test', kind: 'toggle', small: true, on: 'openTest', off: 'shutTest', field: 'testOpen', words: 'valve', part: 'test' },
    { id: 'reset', kind: 'button', small: true, cmd: 'reset', field: 'holds', words: 'holds', part: 'lamps', dot: (v) => (v.holds ? 'bad' : 'good') },
    { id: 'choke', kind: 'stepper', row: true, down: 'chokeNarrower', up: 'chokeWider', field: 'choke', words: 'choke', part: 'choke' },
    { id: 'stop', kind: 'toggle', small: true, on: 'stop', off: 'release', field: 'button', words: 'button', part: 'stop', dot: (v) => lampDot(v, 'stopped') },
  ],
  readouts: [
    { id: 'state', words: 'state' }, { id: 'why', words: 'why' }, { id: 'before', max: 100 }, { id: 'after', max: 100 }, { id: 'warm', max: 100 }, { id: 'oil', max: 100 }, { id: 'measured', words: 'measured' },
  ],
  /**
   * moves   deep, master, wing, choke, main, test 0 shut .. 1 open; needles before, after, warm, oil 0..1; lamp_<name>, lamp_ready 0 | 1;
   *         switches pumpSwitch, deepSwitch, masterSwitch, wingSwitch, mainSwitch, testSwitch, injectSwitch 0 | 1; chokeStep 0..1; button 0 | 1 (in)
   * effects flow, toMain, toTest 0..1.5; warm, ice 0..1; pressure below, in and behind the tree 0..1; holds 0 | 1
   */
  scene(v) {
    const part = (x) => round(clamp(x / 100, 0, 1), 3), on = (x) => (x ? 1 : 0);
    return {
      moves: {
        deep: v.deep, master: v.master, wing: v.wing, choke: v.chokeAt, main: v.main, test: v.test, before: part(v.before), after: part(v.after), warm: part(v.warm), oil: part(v.oil),
        ...Object.fromEntries(LAMPS.map((k) => ['lamp_' + k, on(v.lamps[k])])), lamp_ready: on(!v.holds), lamp_reset: on(v.holds), pumpSwitch: on(v.pump), deepSwitch: on(v.deepOpen), masterSwitch: on(v.masterOpen), wingSwitch: on(v.wingOpen), mainSwitch: on(v.mainOpen), testSwitch: on(v.testOpen), injectSwitch: on(v.inject), chokeStep: round(v.choke / 4, 3), button: on(v.button),
      },
      effects: { flow: v.flow, toMain: v.toMain, toTest: v.toTest, warm: part(v.warm), narrowed: on(v.narrowed), before: part(v.before), after: part(v.after), holds: on(v.holds), inject: on(v.inject) },
    };
  },
  lessons: [
    {
      id: 'works', mode: 'learn', start: CLOSED, pauses: true,
      steps: [
        { id: 'oil', part: 'pump', demo: [['pumpOn'], (v) => v.oil > 95, 1] },
        { id: 'master', part: 'master', demo: [['openMain'], ['openDeep'], 3, ['openMaster'], (v) => v.before > 95, 2] },
        { id: 'wing', part: 'wing', demo: [['injectOn'], ['chokeWider'], 1, ['openWing'], 7] },
        { id: 'choke', part: 'choke', demo: [['chokeWider'], 5, ['chokeWider'], (v) => v.warm > 60, ['injectOff'], 4] },
        { id: 'ways', part: 'test', demo: [['openTest'], 2, ['shutMain'], 5, ['openMain'], 2, ['shutTest'], 3] },
        { id: 'guard', part: 'after_gauge', demo: [['shutMain'], (v) => v.trip === 'high', 5] },
        { id: 'springs', part: 'stop', demo: [['openMain'], (v) => v.after < 45, 1, ['reset'], ['openMaster'], 2, ['stop'], (v) => v.deep === 0, 2] },
      ],
    },
    {
      id: 'start', mode: 'guided', start: CLOSED,
      steps: [
        { id: 'oil', part: 'pump', goal: (v) => !oilHelp(v), help: oilHelp },
        { id: 'way', part: 'main', goal: (v) => !wayHelp(v), help: wayHelp },
        { id: 'master', part: 'master', goal: (v) => !masterHelp(v), help: masterHelp },
        { id: 'inject', part: 'inject', goal: (v) => !warmHelp(v), help: warmHelp },
        { id: 'wing', part: 'wing', goal: (v) => !wingHelp(v) && v.flows, help: (v) => wingHelp(v) || 'settles' },
        { id: 'load', part: 'choke', goal: (v) => !loadHelp(v), help: loadHelp },
        { id: 'watch', part: 'before_gauge', hold: 3, goal: (v) => !calmHelp(v), help: (v) => calmHelp(v) || 'settles' },
      ],
    },
    {
      id: 'test', mode: 'guided',
      steps: [
        { id: 'open', part: 'test', goal: (v) => !toTestHelp(v), help: toTestHelp },
        { id: 'shut', part: 'main', goal: (v) => !onlyTestHelp(v), help: onlyTestHelp },
        { id: 'read', part: 'line', hold: 4, goal: (v) => !onlyTestHelp(v) && !calmHelp(v) && v.fine >= 1, help: (v) => onlyTestHelp(v) || calmHelp(v) || 'settles' },
        { id: 'back', part: 'main', goal: (v) => !onlyMainHelp(v), help: onlyMainHelp },
      ],
    },
    {
      id: 'stop', mode: 'guided',
      steps: [
        { id: 'wing', part: 'wing', goal: (v) => !wingShutHelp(v), help: wingShutHelp },
        { id: 'master', part: 'master', goal: (v) => !masterShutHelp(v), help: masterShutHelp },
        { id: 'choke', part: 'choke', goal: (v) => !chokeShutHelp(v), help: chokeShutHelp },
        { id: 'way', part: 'main', goal: (v) => !chokeShutHelp(v) && v.main < 0.01 && v.test < 0.01, help: (v) => chokeShutHelp(v) || (v.mainOpen ? 'shutMain' : v.testOpen ? 'shutTest' : 'valveMoves') },
      ],
    },
    {
      id: 'after', mode: 'guided', // the way on was shut while the well was flowing
      start: { ...RUNS, wingCmd: 0, wing: 0, masterCmd: 0, master: 0, mainCmd: 0, main: 0, under: 1, before: 0.92, after: 0.66, q: 0, was: 0, toMain: 0, warm: 0.7, awake: false, trip: 'high', trips: 1 },
      steps: [
        { id: 'way', part: 'after_gauge', goal: (v) => (v.mainOpen || v.testOpen) && v.after < 50, help: (v) => (v.mainOpen || v.testOpen ? 'lineFalls' : 'openMain') },
        { id: 'reset', part: 'lamps', goal: (v) => !heldHelp(v), help: heldHelp },
        { id: 'choke', part: 'choke', goal: (v) => !heldHelp(v) && v.choke === 1 && v.chokeAt === 0.25, help: (v) => heldHelp(v) || (v.choke > 1 ? 'narrower' : v.choke < 1 ? 'wider' : 'valveMoves') },
        { id: 'open', part: 'master', goal: (v) => !wingHelp(v), help: wingHelp },
        { id: 'load', part: 'choke', hold: 2, goal: (v) => !calmHelp(v), help: calmHelp },
      ],
    },
    { id: 'practice', mode: 'practice', discover: ['builtUp', 'tripHigh', 'springsShut', 'closesUp', 'clears', 'measures', 'masterFollows', 'deepFollows'] },
    {
      id: 'drift', mode: 'assess', warm: 6,
      start(rng) {
        const fault = CAUSES[Math.floor(rng() * CAUSES.length)];
        return { fault, ...(fault === 'plug' && { ice: 0.4 }), ...(fault === 'hole' && { torn: 2.2, after: 0.25 }), ...(fault === 'valve' && { reach: P.narrow, after: 0.48 }) };
      },
      question: { kind: 'one', options: CAUSES, truth: (s) => s.fault },
      need: () => 2, // inhibitor; one step of the choke; the wing valve or the red button; the other way open and this one shut
      criteria: [
        { id: 'cause', repeat: 'works', test: ({ answered }) => answered.right },
        { id: 'normal', repeat: 'start', test: ({ view: v, state: s }) => (s.fault === 'hole' ? !v.flows && v.wing < 0.01 && !v.trip : v.fine >= 3) },
        { id: 'kept', repeat: 'after', test: ({ view: v }) => v.trips === 0 },
        { id: 'goodOrder', must: false, repeat: 'stop', test: ({ harm, refused }) => harm() === 0 && refused() === 0 },
        { id: 'noSpare', must: false, repeat: 'practice', test: ({ accepted, need }) => accepted <= need + 4 },
      ],
    },
  ],
};
export { P as WELLS, RUNS, CLOSED };
