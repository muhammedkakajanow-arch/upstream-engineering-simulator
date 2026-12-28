// Training module "Export pumps" (ROADMAP 1h.7d3): two pumps side by side push the oil of the platform through the pipeline
// to the shore, and two meters tell how much it is. ILLUSTRATIVE (Class C): pressures, flows, warmth and shaking are shares
// of the usual reading in this model; everything goes many times faster than on a platform.
//
// The idea of the module: a pump only pushes when it is full, and it starts against a shut outlet. The check valve lets the
// oil go one way only. So one pump can take over from the other without the flow to the shore ever stopping.
import { clamp, follow, keysOf, round, smooth, toward } from '../machine.js';

const P = Object.freeze({
  travel: 1.2, step: 0.6, // seconds from shut to open; seconds for one step of an outlet valve
  opening: [0, 0.1, 0.35, 1], // width of an outlet valve
  head: 1.35, sag: 0.3, valve: 0.05, // what a pump can push at full speed, how that sinks with its flow, what a valve takes
  shore: 0.55, pipe: 0.45, // what the shore end of the pipeline holds, and what the way there takes
  least: 0.35, // the flow a pump needs for itself; the small line back opens below it
  full: 1.12, thirst: 0.12, clog: 0.92, // pressure on the inlet side, and what a pump takes away from it
  trapped: 0.35, fill: 3, drain: 4, // air that stays in the casing until somebody lets it out; seconds
  spin: 1.1, lag: 0.5,
  cool: 0.3, warm: 0.3, dry: 1.1, worn: 0.34, heatTime: 9, hot: 0.85, tooHot: 1, again: 0.8,
  shakes: 0.6, starve: 0.3, starveTime: 1.5,
  leak: 0.32, wrongMeter: 0.24,
});
export const PUMPS = ['A', 'B'];
const LINES = { first: [1, 0], second: [0, 1], compare: [1, 1] };
const other = (n) => (n === 'A' ? 'B' : 'A');
const width = (at) => { const i = Math.min(2, Math.floor(at)); return P.opening[i] + (P.opening[i + 1] - P.opening[i]) * (at - i); };

/** What the oil in one pump looks like to it: grip 0..1. Air inside or too little oil in front of it takes the grip away. */
const gripOf = (u) => (1 - smooth(u.air, 0.05, 0.2)) * (1 - 0.45 * u.cav) * smooth(u.suct, 0.02, 0.3);

function step(s, dt) {
  for (const n of PUMPS) {
    const u = s[n];
    u.suct = toward(u.suct, u.suctCmd, dt / P.travel);
    u.outAt = toward(u.outAt, u.out, dt / P.step);
    u.vent = toward(u.vent, u.ventCmd, dt / 0.5);
    // the oil comes in by itself and presses the air together; only the vent lets it out
    if (u.suct > 0.1) u.air = toward(u.air, Math.min(u.air, u.vent > 0.5 ? 0 : P.trapped), dt / (u.air > P.trapped ? P.fill : P.drain));
    u.speed = follow(u.speed, u.run, P.spin, dt);
    if (Math.abs(u.speed - u.run) < 0.004) u.speed = u.run;
  }
  flows(s, dt);
  for (const n of PUMPS) guard(s, n, dt);
  metering(s, dt);
}

/** Both pumps push into one pipeline: its pressure is the one at which as much goes away as comes. */
function flows(s, dt) {
  const push = {}, slip = {};
  for (const n of PUMPS) {
    const u = s[n], w = width(u.outAt);
    push[n] = u.speed * u.speed * P.head * gripOf(u);
    slip[n] = P.sag * u.speed * u.speed + P.valve / Math.max(1e-6, w * w);
    u.wide = w;
  }
  const back = (n, p) => (s.fault === 'check' && n === 'B' && s.B.speed < 0.3 ? P.leak * s.B.wide * Math.sqrt(p) * s.B.suct : 0);
  const from = (n, p) => (s[n].wide < 0.004 ? 0 : Math.sqrt(Math.max(0, push[n] - p) / slip[n])) - back(n, p);
  let lo = 0, hi = 2;
  for (let k = 0; k < 24; k++) { const p = (lo + hi) / 2, q = Math.max(0, from('A', p) + from('B', p)); if (P.shore + P.pipe * q * q > p) lo = p; else hi = p; }
  let sum = 0;
  for (const n of PUMPS) {
    const u = s[n];
    u.q = follow(u.q, from(n, lo), P.lag, dt);
    if (Math.abs(u.q) < 0.002) u.q = 0;
    // the small line back opens by itself when too little goes out
    u.back = follow(u.back, u.run && u.air < 0.1 ? clamp((P.least - u.q) / P.least, 0, 1) : 0, P.lag, dt);
    if (u.back < 0.01) u.back = 0;
    u.through = Math.max(0, u.q) + P.least * u.back * u.speed * gripOf(u);
    const thirst = P.thirst + (s.fault === 'strainer' && n === 'A' ? P.clog : 0);
    u.in = u.suct < 0.02 ? follow(u.in, 0, P.lag, dt) : follow(u.in, Math.max(0, P.full * smooth(u.suct, 0, 0.3) * (1 - 0.6 * smooth(u.air, 0.4, 1)) - thirst * u.through * u.through / (u.suct * u.suct)), 0.3, dt);
    if (u.suct < 0.3 && u.speed > 0.5) u.in = follow(u.in, 0, 0.2, dt);
    u.cav = u.speed > 0.3 ? 1 - smooth(u.in, 0.35, 0.75) : 0;
    u.press = follow(u.press, Math.max(push[n] - P.sag * u.speed * u.speed * u.through * u.through, back(n, lo) > 0 ? 0.7 * lo : 0, u.suct > 0.1 ? 0.3 * (1 - smooth(u.air, 0.4, 1)) : 0), P.lag, dt);
    u.turn = back(n, lo) > 0 ? follow(u.turn, -0.45 * s.B.wide, 0.8, dt) : follow(u.turn, 0, 0.8, dt);
    sum += u.q;
  }
  s.line = follow(s.line, lo, P.lag, dt);
  s.sent = Math.max(0, sum);
  if (s.sent > 0.6) s.low = false;
  else if (s.sent < 0.3 && !s.low) { s.low = true; s.gaps += 1; }
}

/** Warmth and shaking, and the protection that stops a pump before it is damaged. */
function guard(s, n, dt) {
  const u = s[n], worn = s.fault === 'bearing' && n === 'A' ? u.speed : 0, dry = u.speed * (1 - smooth(u.through, 0.02, 0.15));
  u.heat = follow(u.heat, P.cool + P.warm * u.speed + P.dry * dry + P.worn * worn, u.speed > 0.1 ? P.heatTime : 2 * P.heatTime, dt);
  u.shake = follow(u.shake, 0.06 + 0.2 * u.speed + 0.55 * u.cav * u.speed + 0.42 * worn + 0.3 * u.speed * smooth(u.air, 0.05, 0.2) + 0.25 * Math.abs(u.turn), 0.8, dt);
  u.starved = u.run && u.in < P.starve ? u.starved + dt : 0;
  if (u.run && u.speed > 0.6 && (u.starved > P.starveTime || u.heat >= P.tooHot)) { u.trip = u.heat >= P.tooHot ? 'hot' : 'dry'; u.run = 0; u.starved = 0; s.trips += 1; }
}

function metering(s, dt) {
  const [a, b] = LINES[s.meter];
  // the new way opens before the old one shuts: the flow never stops
  s.lineA = toward(s.lineA, a || s.lineB < 0.98 ? 1 : 0, dt / P.travel);
  s.lineB = toward(s.lineB, b || s.lineA < 0.98 ? 1 : 0, dt / P.travel);
  s.row = toward(s.row, s.meter === 'compare' ? 1 : 0, dt / P.travel);
  const split = s.lineA + s.lineB, series = s.row > 0.5, wrong = s.fault === 'meter' ? 1 - P.wrongMeter : 1;
  s.readA = follow(s.readA, (series ? s.sent : (s.sent * s.lineA) / split) * wrong, P.lag, dt);
  s.readB = follow(s.readB, series ? s.sent : (s.sent * s.lineB) / split, P.lag, dt);
  const still = Math.abs(s.sent - s.was) < 0.004 && s.lineA === a && s.lineB === b && s.row === (s.meter === 'compare' ? 1 : 0) && s.sent > 0.3;
  s.was = s.sent;
  s.calm = still ? Math.min(60, s.calm + dt) : 0;
  const sound = PUMPS.every((n) => { const u = s[n]; return u.turn > -0.03 && (!u.run || (u.cav < 0.2 && u.heat < P.hot && u.shake < P.shakes)); });
  s.fine = still && sound && s.sent > 0.85 && s.sent < 1.12 && !(s.fault === 'meter' && s.meter !== 'second') ? Math.min(60, s.fine + dt) : 0;
}

function view(s) {
  const share = (x) => round(100 * x), v = {
    line: round(s.line, 3), linePercent: share(s.line), sent: round(s.sent, 3), flowing: s.sent > 0.3, gaps: s.gaps, trips: s.trips,
    meter: s.meter, lineA: round(s.lineA, 3), lineB: round(s.lineB, 3), row: round(s.row, 3), meterA: share(s.readA), meterB: share(s.readB),
    differ: s.meter === 'compare' && s.calm > 2 && Math.abs(s.readA - s.readB) > 0.08, calm: round(s.calm, 1), fine: round(s.fine, 1),
    both: s.A.q > 0.3 && s.B.q > 0.3,
  };
  for (const n of PUMPS) {
    const u = s[n];
    Object.assign(v, {
      ['suctionOpen' + n]: u.suctCmd === 1, ['suction' + n]: round(u.suct, 3), ['ventOpen' + n]: u.ventCmd === 1, ['vent' + n]: round(u.vent, 3), ['air' + n]: round(u.air, 3), ['full' + n]: u.air < 0.02,
      ['run' + n]: u.run === 1, ['speed' + n]: round(u.speed, 3), ['turn' + n]: round(u.turn, 3), ['out' + n]: u.out, ['outAt' + n]: round(u.outAt / 3, 3), ['flow' + n]: round(u.q, 3), ['back' + n]: round(u.back, 3),
      ['in' + n]: share(u.in), ['press' + n]: share(u.press), ['heat' + n]: share(u.heat), ['shake' + n]: share(u.shake), ['trip' + n]: u.trip, ['hot' + n]: u.heat >= P.hot, ['shakes' + n]: u.shake >= P.shakes, ['starves' + n]: u.speed > 0.5 && u.cav > 0.5,
      ['state' + n]: u.trip ? 'tripped' : u.turn < -0.05 ? 'backwards' : !u.run ? (u.air > 0.02 ? 'empty' : 'ready') : u.air > 0.1 ? 'dry' : u.q > 0.3 ? 'pushes' : 'returns',
    });
  }
  return v;
}

const RUNS = { suct: 1, suctCmd: 1, vent: 0, ventCmd: 0, air: 0, run: 1, speed: 1, out: 3, outAt: 3, wide: 1, q: 1, back: 0, through: 1, in: 1, cav: 0, press: 1.05, turn: 0, heat: 0.6, shake: 0.26, starved: 0, trip: null };
const STANDS = { ...RUNS, run: 0, speed: 0, out: 0, outAt: 0, wide: 0, q: 0, through: 0, in: 1.12, press: 0.3, heat: 0.3, shake: 0.06 };
const EMPTY = { ...STANDS, suct: 0, suctCmd: 0, air: 1, in: 0, press: 0 };
const ONE = (n) => ({
  ['openSuction' + n]: { when: (s) => (s[n].suctCmd ? 'already' : null), do: (s) => { s[n].suctCmd = 1; } },
  ['shutSuction' + n]: { when: (s) => (s[n].suctCmd ? null : 'already'), do: (s) => { s[n].suctCmd = 0; } },
  ['openVent' + n]: { when: (s) => (s[n].ventCmd ? 'already' : s[n].run || s[n].speed > 0.1 ? 'underPressure' : null), do: (s) => { s[n].ventCmd = 1; } },
  ['shutVent' + n]: { when: (s) => (s[n].ventCmd ? null : 'already'), do: (s) => { s[n].ventCmd = 0; } },
  ['start' + n]: { when: (s) => (s[n].run ? 'already' : !s[n].suctCmd ? 'suctionShut' : s[n].ventCmd ? 'ventOpen' : s[n].turn < -0.05 ? 'turnsBack' : s[n].heat > P.again ? 'tooHot' : null), do: (s) => { s[n].run = 1; s[n].trip = null; s[n].starved = 0; } },
  ['stop' + n]: { when: (s) => (s[n].run ? null : 'already'), do: (s) => { s[n].run = 0; } },
  ['wider' + n]: { when: (s) => (s[n].out >= 3 ? 'widest' : null), do: (s) => { s[n].out += 1; } },
  ['narrower' + n]: { when: (s) => (s[n].out <= 0 ? 'alreadyShut' : null), do: (s) => { s[n].out -= 1; } },
});
const machine = {
  id: 'export',
  initial: { A: RUNS, B: STANDS, line: 1, sent: 1, was: 1, low: false, gaps: 0, trips: 0, meter: 'first', lineA: 1, lineB: 0, row: 0, readA: 1, readB: 0, calm: 0, fine: 0, fault: null },
  commands: {
    ...ONE('A'), ...ONE('B'),
    setMeter: { when: (s, arg) => (!(arg in LINES) ? 'unknown' : s.meter === arg ? 'already' : null), do: (s, arg) => { s.meter = arg; } },
  },
  step, view,
};

const some = (test) => PUMPS.some(test);
function effects(a, b) {
  const up = (k) => some((n) => b[k + n] && !a[k + n]), down = (k) => some((n) => !b[k + n] && a[k + n]), tripped = some((n) => b['trip' + n] && !a['trip' + n]);
  return keysOf([
    ['suctionOpens', up('suctionOpen')], ['suctionShuts', down('suctionOpen')],
    ['airTrapped', some((n) => a['air' + n] > P.trapped + 0.01 && b['air' + n] <= P.trapped + 0.01 && !b['ventOpen' + n])],
    ['ventOpens', up('ventOpen')], ['ventShuts', down('ventOpen')], ['airGone', up('full')],
    ['starts', up('run')], ['stops', down('run') && !tripped],
    ['noGrip', some((n) => b['state' + n] === 'dry' && b['speed' + n] > 0.8 && a['speed' + n] <= 0.8)],
    ['returns', some((n) => b['state' + n] === 'returns' && b['back' + n] > 0.5 && a['back' + n] <= 0.5)],
    ['outWider', some((n) => b['out' + n] > a['out' + n])], ['outNarrower', some((n) => b['out' + n] < a['out' + n] && b['out' + n] > 0)], ['outShut', some((n) => b['out' + n] === 0 && a['out' + n] > 0)],
    ['pushes', some((n) => b['state' + n] === 'pushes' && a['state' + n] !== 'pushes')], ['both', b.both && !a.both],
    ['checkHolds', some((n) => !b['run' + n] && b['speed' + n] < 0.4 && a['speed' + n] >= 0.4 && b['outAt' + n] > 0 && b.line > 0.5)],
    ['turnsBack', some((n) => b['turn' + n] < -0.05 && a['turn' + n] >= -0.05)], ['backStops', some((n) => b['turn' + n] >= -0.05 && a['turn' + n] < -0.05)],
    ['starves', up('starves')], ['getsHot', up('hot')], ['shakes', up('shakes') && !up('starves')],
    ['tripDry', some((n) => b['trip' + n] === 'dry' && !a['trip' + n])], ['tripHot', some((n) => b['trip' + n] === 'hot' && !a['trip' + n])],
    ['breaks', b.gaps > a.gaps], ['flowsAgain', b.flowing && !a.flowing],
    ['toFirst', b.meter === 'first' && a.meter !== 'first'], ['toSecond', b.meter === 'second' && a.meter !== 'second'], ['compares', b.meter === 'compare' && a.meter !== 'compare'],
    ['differ', b.differ && !a.differ], ['agree', b.meter === 'compare' && b.calm > 2 && !(a.calm > 2) && !b.differ],
  ]);
}

const alone = (v, n) => v['flow' + n] > 0.3 && v['flow' + other(n)] < 0.3;
const RULES = (n) => ({
  ['start' + n]: (v) => (v['air' + n] > 0.05 ? 'startWithAir' : v['out' + n] > 1 ? 'startAgainstOpen' : null),
  ['shutSuction' + n]: (v) => (v['run' + n] ? 'suctionWhileRuns' : null),
  ['stop' + n]: (v) => (alone(v, n) ? 'flowWillBreak' : v['out' + n] > 0 ? 'stopWithOpen' : null),
  ['narrower' + n]: (v) => (v['out' + n] === 1 && alone(v, n) ? 'flowWillBreak' : null),
  ['wider' + n]: (v) => (!v['run' + n] ? 'openBeforeStart' : null),
});
const rules = { ...RULES('A'), ...RULES('B') };

const hints = {
  ...Object.fromEntries(PUMPS.flatMap((n) => ['openSuction', 'openVent', 'shutVent', 'start', 'stop', 'wider', 'narrower'].map((c) => [c + n, { cmd: c + n }]))),
  toCompare: { cmd: 'setMeter', arg: 'compare' }, toSecond: { cmd: 'setMeter', arg: 'second' }, toFirst: { cmd: 'setMeter', arg: 'first' },
  valveMoves: {}, airLeaves: { part: 'vent' }, speedsUp: { part: 'out_gauge' }, coolsDown: { part: 'heat_gauge' }, flowSettles: { part: 'meters' },
};
// ---- what is missing, for the guided lessons; each of them leads on from any state
const fullHelp = (v, n) => (!v['suctionOpen' + n] ? 'openSuction' + n : v['suction' + n] < 0.99 ? 'valveMoves' : null);
const ventHelp = (v, n) => fullHelp(v, n) || (!v['full' + n] ? (v['run' + n] ? 'stop' + n : v['ventOpen' + n] ? 'airLeaves' : 'openVent' + n) : v['ventOpen' + n] ? 'shutVent' + n : null);
const spinHelp = (v, n) => ventHelp(v, n) || (!v['run' + n] ? (v['out' + n] > 1 ? 'narrower' + n : v['heat' + n] > 100 * P.again ? 'coolsDown' : 'start' + n) : v['speed' + n] < 0.95 ? 'speedsUp' : null);
const openHelp = (v, n) => spinHelp(v, n) || (v['out' + n] < 3 ? 'wider' + n : v['outAt' + n] < 0.99 || v['flow' + n] < 0.45 ? 'flowSettles' : null);
const takenHelp = (v) => (v.runA || v.flowA > 0.3 ? openHelp(v, 'B') || (v.outA > 0 ? 'narrowerA' : v.outAtA > 0.01 ? 'valveMoves' : null) : openHelp(v, 'B'));
/** Some pump sends oil to the shore; otherwise bring one there: without a flow no meter tells anything. */
const flowHelp = (v) => (v.sent > 0.6 ? null : openHelp(v, v.stateA === 'tripped' && v.stateB !== 'tripped' ? 'B' : 'A') || 'flowSettles');
const changeHelp = (v) => takenHelp(v) || (v.runA ? 'stopA' : null);

const CAUSES = ['strainer', 'bearing', 'check', 'meter'];
const PAIR = (n) => [
  { id: 'suction' + n, kind: 'toggle', small: true, on: 'openSuction' + n, off: 'shutSuction' + n, field: 'suctionOpen' + n, words: 'valve', part: 'suction', of: n },
  { id: 'vent' + n, kind: 'toggle', small: true, on: 'openVent' + n, off: 'shutVent' + n, field: 'ventOpen' + n, words: 'valve', part: 'vent', of: n, dot: (v) => (v['ventOpen' + n] ? 'bad' : 'rest') },
  { id: 'run' + n, kind: 'toggle', small: true, on: 'start' + n, off: 'stop' + n, field: 'run' + n, words: 'pump', part: 'motor', of: n, dot: (v) => (v['trip' + n] ? 'bad' : v['run' + n] ? 'good' : 'rest') },
];
const OUT = (n) => ({ id: 'out' + n, kind: 'stepper', row: true, down: 'narrower' + n, up: 'wider' + n, field: 'out' + n, words: 'out', part: 'outlet', of: n });
const POSITIONS = Object.keys(LINES).map((id) => ({ id, arg: id }));
const fresh = { B: EMPTY };

export const exporting = {
  id: 'export', environment: 'offshore',
  items: ['hs-pf-export-pumps', 'hs-pf-metering'],
  parts: ['suction', 'strainer', 'in_gauge', 'casing', 'vent', 'motor', 'out_gauge', 'heat_gauge', 'shake_gauge', 'back', 'check', 'outlet', 'line_gauge', 'meters', 'selector'],
  machine, effects, rules, hints,
  controls: [...PAIR('A'), ...PAIR('B'), OUT('A'), OUT('B'), { id: 'meter', kind: 'select', tight: true, cmd: 'setMeter', positions: POSITIONS, field: 'meter', part: 'selector' }],
  readouts: [
    { id: 'meterA', field: 'meterA', max: 150 }, { id: 'meterB', field: 'meterB', max: 150 }, { id: 'line', field: 'linePercent', max: 150 },
    ...PUMPS.flatMap((n) => [{ id: 'state' + n, words: 'state' }, { id: 'in' + n, field: 'in' + n, max: 150 }, { id: 'press' + n, field: 'press' + n, max: 150 }, { id: 'heat' + n, field: 'heat' + n, max: 120 }, { id: 'shake' + n, field: 'shake' + n, max: 120 }].map((r) => ({ ...r, of: n }))),
  ],
  /**
   * moves   for each pump A | B: suction, vent, outlet, back 0 shut .. 1 open; check 0 shut .. 1 lifted; needles in, press, heat, shake 0..1; button 0 | 1 (runs); lamp_run, lamp_trip, lamp_warn 0 | 1
   *         lineA, lineB, row 0..1; needles meterA, meterB, line 0..1; selector 0..1; lamp_differ 0 | 1
   * effects for each pump: speedX -1..1 of the shaft, flowX, backX 0..1.5, airX 0..1, ventX 0..1; sent, readA, readB
   */
  scene: (v) => {
    const moves = {
      lineA: v.lineA, lineB: v.lineB, row: v.row, meterA: round(Math.min(1, v.meterA / 150), 3), meterB: round(Math.min(1, v.meterB / 150), 3), line: round(Math.min(1, v.line / 1.5), 3),
      selector: v.meter === 'first' ? 0 : v.meter === 'compare' ? 0.5 : 1, lamp_differ: v.differ ? 1 : 0,
    }, e = { sent: v.sent };
    for (const n of PUMPS) {
      Object.assign(moves, {
        ['suction' + n]: v['suction' + n], ['vent' + n]: v['vent' + n], ['outlet' + n]: v['outAt' + n], ['back' + n]: v['back' + n], ['check' + n]: round(clamp(1.4 * v['flow' + n], v['turn' + n] < -0.05 ? 0.12 : 0, 1), 3),
        ['in' + n]: round(Math.min(1, v['in' + n] / 150), 3), ['press' + n]: round(Math.min(1, v['press' + n] / 150), 3), ['heat' + n]: round(Math.min(1, v['heat' + n] / 120), 3), ['shake' + n]: round(Math.min(1, v['shake' + n] / 120), 3),
        ['button' + n]: v['run' + n] ? 1 : 0, ['lamp_run' + n]: v['run' + n] ? 1 : 0, ['lamp_trip' + n]: v['trip' + n] ? 1 : 0, ['lamp_warn' + n]: v['hot' + n] || v['shakes' + n] || v['starves' + n] ? 1 : 0,
      });
      Object.assign(e, { ['speed' + n]: round(v['speed' + n] + v['turn' + n], 3), ['flow' + n]: v['flow' + n], ['back' + n]: round(v['back' + n] * v['speed' + n], 3), ['air' + n]: v['air' + n], ['vent' + n]: v['vent' + n] });
    }
    return { moves, effects: e };
  },
  lessons: [
    {
      id: 'works', mode: 'learn', start: fresh, pauses: true,
      steps: [
        { id: 'fill', part: 'suction', of: 'B', demo: [['openSuctionB'], 5] },
        { id: 'vent', part: 'vent', of: 'B', demo: [['openVentB'], (v) => v.fullB, 1, ['shutVentB'], 1] },
        { id: 'spin', part: 'casing', of: 'B', demo: [['startB'], (v) => v.backB > 0.8, 4] },
        { id: 'open', part: 'outlet', of: 'B', demo: [['widerB'], 2, ['widerB'], 2, ['widerB'], 5] },
        { id: 'check', part: 'check', of: 'A', demo: [['narrowerA'], 1, ['narrowerA'], 2, ['stopA'], 6] },
        { id: 'meters', part: 'meters', demo: [['setMeter', 'compare'], 1, (v) => v.calm > 2.5, 2] }, // a moment first: it was calm before as well
        { id: 'guard', part: 'in_gauge', of: 'B', demo: [['shutSuctionB'], (v) => v.tripB, 4] },
      ],
    },
    {
      id: 'start', mode: 'guided', start: fresh,
      steps: [
        { id: 'fill', part: 'suction', of: 'B', goal: (v) => !fullHelp(v, 'B'), help: (v) => fullHelp(v, 'B') },
        { id: 'vent', part: 'vent', of: 'B', goal: (v) => !ventHelp(v, 'B'), help: (v) => ventHelp(v, 'B') },
        { id: 'spin', part: 'motor', of: 'B', goal: (v) => !spinHelp(v, 'B') && v.outB === 0 && v.backB > 0.8, help: (v) => spinHelp(v, 'B') || (v.outB > 0 ? 'narrowerB' : 'speedsUp') },
        { id: 'open', part: 'outlet', of: 'B', goal: (v) => !openHelp(v, 'B'), help: (v) => openHelp(v, 'B') },
        { id: 'watch', part: 'meters', hold: 4, goal: (v) => !openHelp(v, 'B') && v.calm >= 1, help: (v) => openHelp(v, 'B') || 'flowSettles' },
      ],
    },
    {
      id: 'change', mode: 'guided',
      steps: [
        { id: 'spin', part: 'motor', of: 'B', goal: (v) => !spinHelp(v, 'B'), help: (v) => spinHelp(v, 'B') },
        { id: 'open', part: 'outlet', of: 'B', goal: (v) => !openHelp(v, 'B'), help: (v) => openHelp(v, 'B') },
        { id: 'shut', part: 'outlet', of: 'A', goal: (v) => !takenHelp(v), help: takenHelp },
        { id: 'stop', part: 'motor', of: 'A', goal: (v) => !changeHelp(v), help: changeHelp },
        { id: 'watch', part: 'meters', hold: 3, goal: (v) => !changeHelp(v) && v.fine >= 1, help: (v) => changeHelp(v) || 'flowSettles' },
      ],
    },
    {
      id: 'trust', mode: 'guided', start: { fault: 'meter', readA: 0.76 }, warm: 4,
      steps: [
        { id: 'look', part: 'line_gauge', hold: 5, goal: (v) => !flowHelp(v), help: flowHelp },
        { id: 'compare', part: 'selector', goal: (v) => v.differ, help: (v) => flowHelp(v) || (v.meter !== 'compare' ? 'toCompare' : 'flowSettles') },
        { id: 'second', part: 'selector', goal: (v) => v.meter === 'second' && v.calm >= 1, help: (v) => flowHelp(v) || (v.meter !== 'second' ? 'toSecond' : 'flowSettles') },
      ],
    },
    { id: 'practice', mode: 'practice', start: fresh, discover: ['noGrip', 'tripHot', 'returns', 'both', 'checkHolds', 'breaks', 'tripDry', 'agree'] },
    {
      id: 'drift', mode: 'assess', warm: 14,
      start(rng) {
        const fault = CAUSES[Math.floor(rng() * CAUSES.length)];
        return { fault, ...(fault === 'check' && { B: { ...STANDS, out: 3, outAt: 3, wide: 1 } }) };
      },
      question: { kind: 'one', options: CAUSES, truth: (s) => s.fault },
      need: (v) => (v.inA < 75 || v.shakesA ? 8 : v.outB > 0 ? 3 : 1), // the other pump in and this one out; shut the outlet; the other meter
      criteria: [
        { id: 'cause', repeat: 'works', test: ({ answered }) => answered.right },
        { id: 'normal', repeat: 'change', test: ({ view: v }) => v.fine >= 3 },
        { id: 'kept', repeat: 'change', test: ({ view: v }) => v.gaps === 0 && v.trips === 0 },
        { id: 'goodOrder', must: false, repeat: 'start', test: ({ harm, refused }) => harm() === 0 && refused() === 0 },
        { id: 'noSpare', must: false, repeat: 'practice', test: ({ accepted, need }) => accepted <= need + 4 },
      ],
    },
  ],
};
export { P as EXPORT, STANDS, EMPTY };
