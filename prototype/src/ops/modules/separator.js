// Training module "Separator" (ROADMAP 1h.7d): one well flows into the test separator of the platform, which parts gas,
// oil and water. ILLUSTRATIVE (Class C): pressures are shares of the usual one in this model, levels shares of the height
// of the vessel, flows shares of the scale of the meters; everything goes many times faster than on a platform.
//
// The idea of the module: three outlets hold three things. The gas valve holds the pressure, the water valve the border
// between water and oil, the oil valve the oil behind the weir. The pressure pushes the liquids out. When one of them goes
// too far, the protection closes valves by itself, and a person has to reset it before anything opens again.
import { clamp, keysOf, round, smooth, toward } from '../machine.js';

const P = Object.freeze({
  travel: 1.2, chokeTravel: 0.6, // seconds from shut to open; seconds for one step of the choke
  opening: [0.2, 0.35, 0.5, 0.7, 1], back: 0.3, // width of the choke; how much the pressure of the vessel holds the well back
  gasIn: 0.1, gasOut: 0.045, vent: 0.35,
  fill: 0.04, waterPart: 0.44, // liquids that come in, and how much of them is water
  own: 0.2, // without pressure the liquids leave by their own weight only, slowly
  waterOut: 0.0154, oilOut: 0.04, chamber: 2, // the room behind the weir is half as large as the one before it
  weir: 0.55, over: 0.6,
  alarm: 1.3, low: 0.35, trip: 1.6, tripLevel: 0.85, levelBack: 0.75, tripLow: 0.06, wet: 0.1,
  test: 12, // seconds of steady flow that make a measurement
});
const HAND = { shut: 0, half: 0.5, open: 1 };
const VALVES = ['gas', 'oil', 'water'];
/** What the controllers of the three valves want in automatic. */
function wanted(s, dt) {
  const e = s.p - 1;
  s.gasSum = clamp(s.gasSum + 0.06 * e * dt, 0, 1);
  return { gas: clamp(s.gasSum + 1.2 * e, 0, 1), oil: clamp((s.o - 0.15) / 0.4, 0, 1), water: clamp((s.w - 0.15) / 0.3, 0, 1) };
}
const LATCHES = ['stopped', 'tripP', 'tripLevel', 'tripOil', 'tripWater'];
const held = (s) => LATCHES.filter((k) => s[k]), latched = (s) => held(s).length > 0;
/** What a reset would release now: pressure and level only when their reading has gone back; the two valves are shut anyhow. */
const freed = (s) => held(s).filter((k) => !(k === 'tripP' && s.p >= P.alarm) && !(k === 'tripLevel' && Math.max(s.w + s.m, s.o) >= P.levelBack));

function step(s, dt) {
  s.well = toward(s.well, s.wellCmd, dt / P.travel);
  s.inlet = toward(s.inlet, s.inletCmd, dt / P.travel);
  s.chokeAt = toward(s.chokeAt, s.choke, dt / P.chokeTravel);
  s.vent = toward(s.vent, s.stopped ? 1 : 0, dt / P.travel);
  const auto = wanted(s, dt);
  for (const v of VALVES) {
    const to = s[v + 'Mode'] !== 'auto' ? HAND[s[v + 'Mode']] : s.fault === v ? s.stuck : auto[v];
    s[v] = toward(s[v], to, dt / P.travel);
  }
  // what comes in
  const i = Math.min(3, Math.floor(s.chokeAt)), wide = P.opening[i] + (P.opening[i + 1] - P.opening[i]) * (s.chokeAt - i);
  s.q = s.well * s.inlet * wide * Math.max(0, 1 - P.back * s.p);
  const push = Math.max(P.own, Math.sqrt(Math.max(0, s.p))), before = [s.p, s.w, s.o];
  // the pressure
  s.gasFlow = P.gasOut * s.gas * s.p;
  s.p = Math.max(0, s.p + dt * (P.gasIn * s.q - s.gasFlow - P.vent * s.vent * s.p));
  // before the weir: water below, oil above; what stands higher than the weir runs over it, the oil first
  s.waterFlow = s.w > 0 ? P.waterOut * s.water * push : 0;
  s.w = Math.max(0, s.w + dt * (P.fill * P.waterPart * s.q - s.waterFlow));
  s.m += dt * P.fill * (1 - P.waterPart) * s.q;
  const spill = dt * P.over * (Math.max(s.w + s.m, P.weir) - Math.max(s.o, P.weir)), wet = spill > 0 ? smooth(s.w, P.weir - 0.03, P.weir) : 0;
  s.w -= Math.max(0, spill) * wet;
  s.m = Math.max(0, s.m - (spill > 0 ? spill * (1 - wet) : spill));
  // behind the weir
  const wetNow = s.o > 0.001 ? s.ow / s.o : 0;
  s.oilFlow = s.o > 0 ? P.oilOut * s.oil * push : 0;
  s.o += P.chamber * spill; s.ow += P.chamber * Math.max(0, spill) * wet + Math.min(0, spill) * P.chamber * wetNow;
  s.ow = Math.max(0, s.ow - dt * s.oilFlow * wetNow);
  s.o = Math.max(0, s.o - dt * s.oilFlow);
  s.runs = spill > 1e-5;
  protect(s);
  measure(s, dt, before);
}
/** The protection: it only ever closes, and it keeps closed until somebody resets it. */
function protect(s) {
  const inflow = () => { s.inletCmd = 0; s.trips += 1; };
  if (s.p >= P.trip && !s.tripP) { s.tripP = true; inflow(); }
  if (Math.max(s.w + s.m, s.o) >= P.tripLevel && !s.tripLevel) { s.tripLevel = true; inflow(); }
  if (s.o <= P.tripLow && s.oil > 0.02 && s.oilMode !== 'shut' && !s.tripOil) { s.tripOil = true; s.oilMode = 'shut'; s.trips += 1; }
  if (s.w <= P.tripLow && s.water > 0.02 && s.waterMode !== 'shut' && !s.tripWater) { s.tripWater = true; s.waterMode = 'shut'; s.trips += 1; }
}
/** The measurement counts only while everything stands still. */
function measure(s, dt, [p, w, o]) {
  const still = s.q > 0.03 && s.chokeAt === s.choke && Math.abs(s.p - p) < 0.004 * dt && Math.abs(s.w - w) < 0.0012 * dt && Math.abs(s.o - o) < 0.002 * dt;
  s.calm = still ? Math.min(60, s.calm + dt) : 0;
  s.fine = normal(s) ? Math.min(60, s.fine + dt) : 0;
  if (!s.test) return;
  if (still) s.counted = Math.min(P.test, s.counted + dt);
  else if (s.counted > 0 && s.counted < P.test) { s.counted = 0; s.spoiled += 1; }
}
const normal = (s) => s.q > 0.03 && s.p > 0.8 && s.p < 1.25 && s.w > 0.12 && s.w < 0.45 && s.o > 0.12 && s.o < 0.45 && s.ow <= P.wet * s.o;

function view(s) {
  const share = (x, full) => Math.min(100, round((100 * x) / full));
  const v = {
    wellOpen: s.wellCmd === 1, well: round(s.well, 3), chokeStep: s.choke, choke: round(s.chokeAt / 4, 3), inletOpen: s.inletCmd === 1, inlet: round(s.inlet, 3), inflow: round(s.q, 3),
    pressure: round(s.p, 3), pressurePercent: round(100 * s.p), high: s.p >= P.alarm, slack: s.p < P.low,
    water: round(s.water, 3), oil: round(s.oil, 3), gas: round(s.gas, 3), vent: round(s.vent, 3),
    border: round(s.w, 4), level: round(s.w + s.m, 4), chamber: round(s.o, 4), borderPercent: round(100 * s.w), chamberPercent: round(100 * s.o), overWeir: s.runs,
    gasPercent: share(s.gasFlow, 0.06), oilPercent: share(s.oilFlow, 0.04), waterPercent: share(s.waterFlow, 0.0154),
    quality: s.oilFlow <= 1e-4 ? 'none' : s.ow > P.wet * s.o ? 'wet' : 'clean', mixed: s.ow > P.wet * s.o && s.o > 0.05,
    tripP: s.tripP, tripLevel: s.tripLevel, tripOil: s.tripOil, tripWater: s.tripWater, stopped: s.stopped, button: s.button, latched: latched(s), holds: held(s).length, canReset: !s.button && freed(s).length > 0, trips: s.trips,
    guard: s.stopped ? 'stopped' : latched(s) ? 'tripped' : 'ready',
    test: s.test, counted: round(s.counted, 1), spoiled: s.spoiled, calm: round(s.calm, 1), fine: round(s.fine, 1),
    result: !s.test ? 'none' : s.counted >= P.test ? 'done' : s.counted > 0 ? 'counts' : 'waits',
  };
  for (const n of VALVES) v[n + 'Mode'] = s[n + 'Mode'];
  return v;
}

const NAME = { gas: 'Gas', oil: 'Oil', water: 'Water' };
const machine = {
  id: 'separator',
  initial: {
    well: 1, wellCmd: 1, choke: 2, chokeAt: 2, inlet: 1, inletCmd: 1, vent: 0, gasMode: 'auto', oilMode: 'auto', waterMode: 'auto', gas: 0.77, oil: 0.39, water: 0.4, gasSum: 0.77,
    p: 1, w: 0.27, m: 0.286, o: 0.306, ow: 0, q: 0.35, gasFlow: 0.035, oilFlow: 0.0157, waterFlow: 0.0062, runs: true,
    tripP: false, tripLevel: false, tripOil: false, tripWater: false, stopped: false, button: false, trips: 0,
    test: false, counted: 0, spoiled: 0, calm: 0, fine: 0, fault: null, stuck: 0,
  },
  commands: {
    openWell: { when: (s) => (s.wellCmd ? 'already' : s.stopped ? 'held' : null), do: (s) => { s.wellCmd = 1; } },
    closeWell: { when: (s) => (s.wellCmd ? null : 'already'), do: (s) => { s.wellCmd = 0; } },
    chokeWider: { when: (s) => (s.choke >= 4 ? 'widest' : null), do: (s) => { s.choke += 1; } },
    chokeNarrower: { when: (s) => (s.choke <= 0 ? 'narrowest' : null), do: (s) => { s.choke -= 1; } },
    openInlet: { when: (s) => (s.inletCmd ? 'already' : s.stopped || s.tripP || s.tripLevel ? 'held' : null), do: (s) => { s.inletCmd = 1; } },
    closeInlet: { when: (s) => (s.inletCmd ? null : 'already'), do: (s) => { s.inletCmd = 0; } },
    ...Object.fromEntries(VALVES.map((v) => ['set' + NAME[v], {
      when: (s, arg) => (arg !== 'auto' && !(arg in HAND) ? 'unknown' : s[v + 'Mode'] === arg ? 'already' : arg !== 'shut' && (s.stopped || s['trip' + NAME[v]]) ? 'held' : null),
      do: (s, arg) => { s[v + 'Mode'] = arg; if (v === 'gas' && arg === 'auto') s.gasSum = s.gas; }, // it goes on from where the valve stands
    }])),
    testStart: { when: (s) => (s.test ? 'already' : s.q < 0.03 ? 'noFlow' : null), do: (s) => { s.test = true; s.counted = 0; } },
    testStop: { when: (s) => (s.test ? null : 'already'), do: (s) => { s.test = false; s.counted = 0; } },
    stop: {
      when: (s) => (s.button ? 'already' : null),
      do: (s) => { Object.assign(s, { button: true, stopped: true, wellCmd: 0, inletCmd: 0, gasMode: 'shut', oilMode: 'shut', waterMode: 'shut' }); },
    },
    release: { when: (s) => (s.button ? null : 'already'), do: (s) => { s.button = false; } },
    reset: {
      when: (s) => (!latched(s) ? 'nothingHeld' : s.button ? 'buttonIn' : !freed(s).length ? 'causeThere' : null),
      do: (s) => { for (const k of freed(s)) s[k] = false; },
    },
  },
  step, view,
};

function effects(a, b) {
  const mode = (test) => VALVES.some((n) => a[n + 'Mode'] !== b[n + 'Mode'] && test(b[n + 'Mode'], a[n + 'Mode'], n)), by = b.trips > a.trips || (b.stopped && !a.stopped);
  return keysOf([
    ['wellOpens', b.wellOpen && !a.wellOpen], ['wellCloses', !b.wellOpen && a.wellOpen && !b.stopped], ['chokeWider', b.chokeStep > a.chokeStep], ['chokeNarrower', b.chokeStep < a.chokeStep],
    ['inletOpens', b.inletOpen && !a.inletOpen], ['inletCloses', !b.inletOpen && a.inletOpen && !by],
    ['toAuto', mode((x) => x === 'auto')], ['toHand', !by && mode((x, was) => x !== 'auto' && was === 'auto')], ['handMoves', !by && mode((x, was) => x !== 'auto' && was !== 'auto')],
    ['stops', b.stopped && !a.stopped], ['released', !b.button && a.button], ['pressedAgain', b.button && !a.button && a.stopped], ['ready', !b.latched && a.latched], ['partly', b.latched && b.holds < a.holds],
    ['tripPressure', b.tripP && !a.tripP], ['tripLevel', b.tripLevel && !a.tripLevel], ['tripOil', b.tripOil && !a.tripOil], ['tripWater', b.tripWater && !a.tripWater],
    ['pressureHigh', b.high && !a.high && !b.tripP], ['pressureBack', !b.high && a.high && b.inflow > 0], ['pressureLow', b.slack && !a.slack && !b.stopped], ['pressureThere', b.pressure >= 0.9 && a.pressure < 0.9],
    ['runsOver', b.overWeir && !a.overWeir], ['waterOver', b.mixed && !a.mixed], ['oilClean', !b.mixed && a.mixed],
    ['testStarts', b.test && !a.test], ['testStops', !b.test && a.test], ['testCounts', b.result === 'counts' && a.result === 'waits'], ['testSpoiled', b.spoiled > a.spoiled], ['testDone', b.result === 'done' && a.result !== 'done'],
  ]);
}

const flowing = (v) => v.inflow > 0.03;
const rules = {
  openWell: (v) => (!v.inletOpen ? 'wellAgainstInlet' : v.gasMode === 'shut' ? 'noWayForGas' : null),
  closeInlet: (v) => (v.wellOpen ? 'wellFirst' : null),
  chokeWider: (v) => (v.high || v.level > 0.7 || v.chamber > 0.7 ? 'widerWhileHigh' : null),
  setGas: (v, arg) => (arg === 'shut' && flowing(v) ? 'gasShut' : null),
  setOil: (v, arg) => ((arg === 'open' || arg === 'half') && v.chamber < 0.12 ? 'oilTooLow' : null),
  setWater: (v, arg) => ((arg === 'open' || arg === 'half') && v.border < 0.12 ? 'waterTooLow' : null),
  testStart: (v) => (v.calm < 1 ? 'testTooEarly' : null),
};
const hints = {
  release: { cmd: 'release' }, reset: { cmd: 'reset' }, gasAuto: { cmd: 'setGas', arg: 'auto' }, oilAuto: { cmd: 'setOil', arg: 'auto' }, waterAuto: { cmd: 'setWater', arg: 'auto' },
  openInlet: { cmd: 'openInlet' }, openWell: { cmd: 'openWell' }, wider: { cmd: 'chokeWider' }, narrower: { cmd: 'chokeNarrower' }, testStart: { cmd: 'testStart' }, testStop: { cmd: 'testStop' }, pressStop: { cmd: 'stop' },
  valveMoves: {}, pressureRises: { part: 'gauge' }, pressureFalls: { part: 'gauge' }, levelsSettle: { part: 'vessel' }, testCounts: { part: 'meters' }, causeGone: { part: 'panel' },
};
// ---- what is missing, for the guided lessons; each of them leads on from any state
const readyHelp = (v) => (v.button ? 'release' : !v.latched ? null : v.canReset ? 'reset' : v.tripP && v.gasMode !== 'auto' ? 'gasAuto' : v.tripLevel && v.oilMode !== 'auto' ? 'oilAuto' : v.tripLevel && v.waterMode !== 'auto' ? 'waterAuto' : 'causeGone');
const gasHelp = (v) => readyHelp(v) || (v.gasMode !== 'auto' ? 'gasAuto' : null);
const inletHelp = (v) => gasHelp(v) || (!v.inletOpen ? 'openInlet' : v.inlet < 0.99 ? 'valveMoves' : null);
const wellHelp = (v) => inletHelp(v) || (!v.wellOpen ? 'openWell' : v.well < 0.99 ? 'valveMoves' : null);
const pressureHelp = (v) => wellHelp(v) || (v.pressure < 0.9 ? 'pressureRises' : !v.high ? null : v.gas > 0.98 && v.chokeStep > 0 ? 'narrower' : 'pressureFalls'); // wide open and still too high: the well brings too much
const liquidHelp = (v) => pressureHelp(v) || (v.waterMode !== 'auto' ? 'waterAuto' : v.oilMode !== 'auto' ? 'oilAuto' : null);
const fullHelp = (v) => liquidHelp(v) || ((v.oil > 0.98 || v.water > 0.98) && v.chokeStep > 2 ? 'narrower' : 'levelsSettle');
const steadyHelp = (v) => liquidHelp(v) || (v.calm < 1 ? 'levelsSettle' : null);
const chokeHelp = (v) => liquidHelp(v) || (v.chokeStep < 3 ? 'wider' : v.chokeStep > 3 ? 'narrower' : null);

const EMPTY = { well: 0, wellCmd: 0, inlet: 0, inletCmd: 0, gasMode: 'shut', oilMode: 'shut', waterMode: 'shut', gas: 0, oil: 0, water: 0, gasSum: 0.3, p: 0.1, w: 0.24, m: 0.25, o: 0.24, q: 0, gasFlow: 0, oilFlow: 0, waterFlow: 0, runs: false };
const POSITIONS = ['auto', 'shut', 'half', 'open'].map((id) => ({ id, arg: id }));
const CAUSES = ['gasSticks', 'oilSticks', 'floatSticks', 'wellBringsMore'];

export const separator = {
  id: 'separator', environment: 'offshore',
  items: ['hs-pf-test-separator', 'hs-pf-well-panel', 'hs-pf-manifold'],
  parts: ['vessel', 'inlet', 'well', 'choke', 'weir', 'gas_space', 'gas_valve', 'oil_valve', 'water_valve', 'glass', 'oil_glass', 'gauge', 'meters', 'panel', 'stop', 'relief'],
  machine, effects, rules, hints,
  controls: [
    { id: 'well', kind: 'toggle', small: true, on: 'openWell', off: 'closeWell', field: 'wellOpen', words: 'well', part: 'well' },
    { id: 'inlet', kind: 'toggle', small: true, on: 'openInlet', off: 'closeInlet', field: 'inletOpen', words: 'valve', part: 'inlet' },
    { id: 'test', kind: 'toggle', small: true, on: 'testStart', off: 'testStop', field: 'test', words: 'test', part: 'meters', dot: (v) => (v.test ? 'good' : 'rest') },
    { id: 'reset', kind: 'button', small: true, cmd: 'reset', field: 'guard', words: 'guard', part: 'panel', dot: (v) => (v.latched ? 'bad' : 'good') },
    { id: 'stop', kind: 'toggle', small: true, on: 'stop', off: 'release', field: 'button', words: 'button', part: 'stop', dot: (v) => (v.button ? 'bad' : 'rest') },
    { id: 'choke', kind: 'stepper', row: true, down: 'chokeNarrower', up: 'chokeWider', field: 'chokeStep', words: 'choke', part: 'choke' },
    ...VALVES.map((v) => ({ id: v, kind: 'select', tight: true, cmd: 'set' + NAME[v], positions: POSITIONS, field: v + 'Mode', part: v + '_valve' })),
  ],
  readouts: [
    { id: 'pressure', field: 'pressurePercent', max: 200 }, { id: 'border', field: 'borderPercent', max: 100 }, { id: 'chamber', field: 'chamberPercent', max: 100 },
    { id: 'gasFlow', field: 'gasPercent', max: 100 }, { id: 'oilFlow', field: 'oilPercent', max: 100 }, { id: 'waterFlow', field: 'waterPercent', max: 100 },
    { id: 'quality', words: 'quality' }, { id: 'result', words: 'result' }, { id: 'guard', words: 'guard' },
  ],
  /**
   * moves   well, inlet, gas, oil, water, vent, choke 0 shut .. 1 open; needle 0..1 (twice the usual pressure at the end); flow_gas, flow_oil, flow_water 0..1;
   *         button 0 | 1 (in); test 0 | 1; lamp_ready, lamp_pressure, lamp_level, lamp_oil, lamp_water, lamp_stop, lamp_test 0 | 1
   * effects border, level, chamber 0..1 of the height; inflow 0..1; over 0 | 1; mixed 0 | 1; pressure (1: the usual one); counted 0..1; modes { gas, oil, water }
   */
  scene: (v) => ({
    moves: {
      well: v.well, inlet: v.inlet, gas: v.gas, oil: v.oil, water: v.water, vent: v.vent, choke: v.choke, needle: round(Math.min(1, v.pressure / 2), 3),
      flow_gas: v.gasPercent / 100, flow_oil: v.oilPercent / 100, flow_water: v.waterPercent / 100, button: v.button ? 1 : 0, test: v.test ? 1 : 0,
      lamp_ready: v.latched ? 0 : 1, lamp_pressure: v.tripP || v.high ? 1 : 0, lamp_level: v.tripLevel ? 1 : 0, lamp_oil: v.tripOil ? 1 : 0, lamp_water: v.tripWater ? 1 : 0, lamp_stop: v.stopped ? 1 : 0, lamp_test: v.result === 'done' ? 1 : 0,
    },
    effects: {
      border: v.border, level: v.level, chamber: v.chamber, inflow: v.inflow, over: v.overWeir ? 1 : 0, mixed: v.mixed ? 1 : 0, pressure: v.pressure, counted: round(v.counted / P.test, 3),
      modes: { gas: v.gasMode, oil: v.oilMode, water: v.waterMode },
    },
  }),
  lessons: [
    {
      id: 'works', mode: 'learn', start: EMPTY, pauses: true, // the liquids would go on rising while somebody reads
      steps: [
        { id: 'enter', part: 'inlet', demo: [['setGas', 'auto'], ['openInlet'], 1.5, ['openWell'], 6] },
        { id: 'gas', part: 'gas_valve', demo: [(v) => v.pressure > 0.97, 6] },
        { id: 'weir', part: 'weir', demo: [(v) => v.overWeir, 8] },
        { id: 'water', part: 'water_valve', demo: [['setWater', 'auto'], (v) => v.waterPercent > 25, 5] },
        { id: 'oil', part: 'oil_valve', demo: [['setOil', 'auto'], (v) => v.oilPercent > 20, 8] },
        { id: 'guard', part: 'panel', demo: [['setGas', 'shut'], (v) => v.tripP, 5] },
        { id: 'reset', part: 'panel', demo: [['setGas', 'auto'], (v) => v.pressure < 1.2, ['reset'], ['openInlet'], 8] },
      ],
    },
    {
      id: 'start', mode: 'guided', start: EMPTY,
      steps: [
        { id: 'gas', part: 'gas_valve', goal: (v) => !gasHelp(v), help: gasHelp },
        { id: 'inlet', part: 'inlet', goal: (v) => !inletHelp(v), help: inletHelp },
        { id: 'well', part: 'well', goal: (v) => !wellHelp(v), help: wellHelp },
        { id: 'pressure', part: 'gauge', goal: (v) => !pressureHelp(v), help: pressureHelp },
        { id: 'liquids', part: 'glass', goal: (v) => !liquidHelp(v), help: liquidHelp },
        { id: 'steady', part: 'vessel', hold: 5, goal: (v) => !liquidHelp(v) && v.fine >= 1, help: fullHelp },
      ],
    },
    {
      id: 'measure', mode: 'guided', start: { choke: 1, chokeAt: 1 }, warm: 40,
      steps: [
        { id: 'wider', part: 'choke', goal: (v) => !chokeHelp(v), help: chokeHelp },
        { id: 'settle', part: 'vessel', goal: (v) => !chokeHelp(v) && v.calm >= 1, help: (v) => chokeHelp(v) || steadyHelp(v) },
        { id: 'count', part: 'meters', goal: (v) => v.result === 'done', help: (v) => chokeHelp(v) || (v.test ? 'testCounts' : steadyHelp(v) || 'testStart') },
        { id: 'end', part: 'meters', goal: (v) => !v.test, help: (v) => (v.test ? 'testStop' : null) },
      ],
    },
    {
      id: 'stop', mode: 'guided',
      steps: [
        { id: 'press', part: 'stop', goal: (v) => v.stopped, help: () => 'pressStop' },
        { id: 'look', part: 'gauge', goal: (v) => v.stopped && v.pressure < 0.15, help: (v) => (v.stopped ? 'pressureFalls' : 'pressStop') },
        { id: 'reset', part: 'panel', goal: (v) => !readyHelp(v), help: readyHelp },
        { id: 'again', part: 'inlet', goal: (v) => !wellHelp(v), help: wellHelp },
        { id: 'steady', part: 'vessel', hold: 3, goal: (v) => !liquidHelp(v) && v.fine >= 1, help: fullHelp },
      ],
    },
    { id: 'practice', mode: 'practice', discover: ['pressureHigh', 'tripPressure', 'pressureLow', 'waterOver', 'tripLevel', 'tripOil', 'tripWater', 'testSpoiled'] },
    {
      id: 'drift', mode: 'assess', warm: 2,
      start(rng) {
        return {
          gasSticks: { fault: 'gas', stuck: 0.35, gas: 0.35, p: 1.28 },
          oilSticks: { fault: 'oil', stuck: 0.27, oil: 0.27, o: 0.46 },
          floatSticks: { fault: 'water', stuck: 0.16, water: 0.16, w: 0.5, m: 0.06, o: 0.33, ow: 0.01 },
          wellBringsMore: { choke: 4, chokeAt: 4, gas: 1, gasSum: 1, p: 1.29, w: 0.36, m: 0.21, o: 0.44, oil: 0.72, water: 0.7 },
        }[CAUSES[Math.floor(rng() * 4)]];
      },
      question: { kind: 'one', options: CAUSES, truth: (s) => (s.fault ? { gas: 'gasSticks', oil: 'oilSticks', water: 'floatSticks' }[s.fault] : 'wellBringsMore') },
      need: () => 2,
      criteria: [
        { id: 'cause', repeat: 'works', test: ({ answered }) => answered.right },
        { id: 'normal', repeat: 'start', test: ({ view: v }) => v.fine >= 3 },
        { id: 'noTrip', repeat: 'practice', test: ({ view: v, seen }) => v.trips === 0 && !seen('stops') },
        { id: 'goodOrder', must: false, repeat: 'start', test: ({ harm, refused }) => harm() === 0 && refused() === 0 },
        { id: 'noSpare', must: false, repeat: 'practice', test: ({ accepted, need }) => accepted <= need + 3 },
      ],
    },
  ],
};
export { P as SEPARATOR };
