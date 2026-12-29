// Training module "Electric power" (ROADMAP 1h.7e): two diesel generators feed one bar, and the drives of the rig live on
// it. ILLUSTRATIVE (Class C): loads, speeds, warmth and leakage are shares of the usual reading in this model; everything
// goes many times faster than on a rig.
//
// The idea of the module: a generator may join a live bar only in step with it. Whoever pushes harder takes more of the
// load, so the load is moved with the speed knobs. A bar that has lost its last generator is filled again in order.
import { clamp, follow, keysOf, round, smooth, toward } from '../machine.js';

const P = Object.freeze({
  free: 1.04, droop: 0.08, trim: 0.02, trims: 3, // speed of an engine without load, how it sinks up to full load, one step of the knob, steps up and down
  spin: 1.6, lag: 0.45, // seconds
  turns: 4, near: 0.1, apart: 0.075, patience: 12, // turns of the needle for every share of difference; how near to the top it closes; how different the speeds may be; how long the switch waits, s
  lights: 0.15, pumps: [0, 0.22, 0.45, 0.7], top: 0.3, step: 0.8, // what they take, as a share of one generator
  spare: 0.98, hold: 0.35, // the drives hold back above this share of all generators on the bar; seconds
  over: 1.06, overTime: 4, back: -0.08, backTime: 3, low: 0.95, high: 1.055,
  cool: 0.3, warm: 0.45, blocked: 0.29, heatTime: 8, hot: 0.85, tooHot: 1, again: 0.8, settled: 0.38,
  weak: 0.55, sag: 0.14, // an engine that gets too little fuel: what it can carry, and how fast it sinks above that
  fan: 0.62, leak: 0.72, wet: 0.5,
});
export const SETS = ['A', 'B'];
const other = (n) => (n === 'A' ? 'B' : 'A');
const freeSpeed = (u) => P.free + P.trim * u.trim;
const wrap = (x) => x - Math.round(x);
/** What a generator gives at this speed of the bar, as a share of its full load. An engine without enough fuel sinks faster. */
function gives(s, n, f) {
  const p = (freeSpeed(s[n]) - f) / P.droop;
  return s.fault === 'fuel' && n === 'A' && p > P.weak ? (freeSpeed(s[n]) - f + P.sag * P.weak) / (P.droop + P.sag) : p;
}

function step(s, dt) {
  consumers(s, dt);
  const on = SETS.filter((n) => s[n].on);
  let f = 0;
  if (on.length) { // the speed at which all together give what is taken
    let lo = 0.6, hi = 1.3;
    for (let k = 0; k < 24; k++) { f = (lo + hi) / 2; if (on.reduce((sum, n) => sum + gives(s, n, f), 0) > s.load) lo = f; else hi = f; }
  }
  s.freq = !on.length ? toward(s.freq, 0, dt / 0.5) : s.freq < 0.5 ? s[on[0]].speed : follow(s.freq, f, P.lag, dt);
  for (const n of SETS) {
    const u = s[n];
    if (u.on) u.speed = s.freq;
    else { u.speed = follow(u.speed, u.run ? freeSpeed(u) : 0, P.spin, dt); if (!u.run && u.speed < 0.01) u.speed = 0; }
    u.p = u.on ? follow(u.p, gives(s, n, f), P.lag, dt) : 0;
    u.heat = follow(u.heat, u.speed > 0.3 ? P.cool + P.warm * Math.max(0, u.p) + (s.fault === 'cool' && n === 'A' ? P.blocked : 0) : 0.2, u.speed > 0.3 ? P.heatTime : 2 * P.heatTime, dt);
    u.over = u.on && u.p > P.over ? u.over + dt : 0;
    u.back = u.on && u.p < P.back ? u.back + dt : 0;
    if (u.over > P.overTime) drop(s, n, 'over'); else if (u.back > P.backTime) drop(s, n, 'back'); else if (u.run && u.heat >= P.tooHot) { drop(s, n, 'hot'); u.run = 0; }
    joining(s, n, dt);
  }
  if (!SETS.some((n) => s[n].on) && s.live) { s.live = false; s.dark += 1; Object.assign(s, { lights: 0, pumps: 0, top: 0 }); } // without voltage every consumer falls off by itself
  settle(s, dt);
}

/** The needle turns with the difference of the speeds. The switch was pressed: it closes when the needle comes to the top. */
function joining(s, n, dt) {
  const u = s[n];
  if (u.on || !s.live || u.speed < 0.8) { u.wait = 0; if (!s.live || u.on) u.phase = 0; return; }
  const apart = u.speed - s.freq;
  u.phase = wrap(u.phase + P.turns * apart * dt);
  if (!u.wait) return;
  u.wait = Math.max(0, u.wait - dt);
  if (inStep(u, s.freq)) join(s, n);
}
const inStep = (u, f) => Math.abs(u.phase) <= P.near && Math.abs(u.speed - f) <= P.apart;
function join(s, n) { const u = s[n]; Object.assign(u, { on: 1, wait: 0, phase: 0, trip: null, p: 0, over: 0, back: 0 }); if (!s.live) { s.live = true; s.freq = u.speed; } }
function drop(s, n, why) { Object.assign(s[n], { on: 0, trip: why, wait: 0, p: 0, over: 0, back: 0 }); s.trips += 1; }

/** What the lights and the drives take. When the generators have no more to give, the drives hold back by themselves. */
function consumers(s, dt) {
  s.pumpsAt = toward(s.pumpsAt, s.pumps, dt / P.step);
  s.topAt = toward(s.topAt, s.top, dt / P.step);
  s.lightsAt = toward(s.lightsAt, s.lights, dt / 0.3);
  const i = Math.min(2, Math.floor(s.pumpsAt)), mud = P.pumps[i] + (P.pumps[i + 1] - P.pumps[i]) * (s.pumpsAt - i);
  const wish = mud + P.top * s.topAt, rest = Math.max(0, P.spare * SETS.filter((n) => s[n].on).length - P.lights * s.lightsAt);
  s.held = toward(s.held, wish > rest ? 1 - rest / wish : 0, dt / P.hold);
  s.load = P.lights * s.lightsAt + wish * (1 - s.held);
  s.mud = (s.pumpsAt / 3) * (1 - s.held);
  s.drive = follow(s.drive, 0.28 + 0.3 * s.mud + (s.fault === 'fan' ? P.fan * s.mud : 0), P.heatTime, dt);
  if (s.drive >= P.tooHot) { s.pumps = 0; s.driveTrip = 1; s.trips += 1; s.drive = 0.99; }
  s.leak = follow(s.leak, 0.06 + (s.fault === 'earth' ? P.leak * s.topAt : 0), 0.8, dt);
}

function settle(s, dt) {
  const still = s.live && Math.abs(s.freq - s.was) < 0.0006 && s.held < 0.02;
  s.was = s.freq;
  s.calm = still ? Math.min(60, s.calm + dt) : 0;
  const sound = SETS.every((n) => !s[n].run || (s[n].heat < P.hot && s[n].p > -0.02)) && s.drive < P.hot && s.leak < P.wet && s.freq > P.low && s.freq < P.high;
  s.fine = still && sound && s.lights && s.pumps > 0 && !(s.fault === 'cool' && s.A.on && s.A.p > 0.5) ? Math.min(60, s.fine + dt) : 0;
}

function view(s) {
  const share = (x) => round(100 * x), out = SETS.find((n) => !s[n].on && s[n].speed > 0.8 && s.live), u0 = out && s[out], apart = u0 ? u0.speed - s.freq : 0;
  const v = {
    live: s.live, freq: share(s.freq), bar: round(s.freq, 3), load: round(s.load, 3), loadPercent: share(s.load), lights: s.lights === 1, pumps: s.pumps, pumpsAt: round(s.pumpsAt / 3, 3), top: s.top === 1, topAt: round(s.topAt, 3), mud: round(s.mud, 3),
    mudPercent: share(s.mud), held: round(s.held, 3), holds: s.held > 0.04, driveHeat: share(s.drive), driveHot: s.drive >= P.hot, driveTrip: s.driveTrip === 1, leak: share(s.leak), leaks: s.leak >= P.wet,
    comes: out || null, needle: u0 ? round(u0.phase, 3) : 0, apart: round(apart, 3), turns: !u0 ? 'off' : Math.abs(apart) < 0.004 ? 'still' : apart > P.apart ? 'fast' : apart > 0 ? 'right' : 'left', top12: Boolean(u0 && inStep(u0, s.freq)),
    dark: s.dark, trips: s.trips, calm: round(s.calm, 1), fine: round(s.fine, 1), slow: s.live && s.freq < P.low, quick: s.live && s.freq > P.high, both: s.A.on === 1 && s.B.on === 1, even: s.A.on === 1 && s.B.on === 1 && Math.abs(s.A.p - s.B.p) < 0.14,
  };
  for (const n of SETS) {
    const u = s[n];
    Object.assign(v, {
      ['run' + n]: u.run === 1, ['speed' + n]: round(u.speed, 3), ['on' + n]: u.on === 1, ['trim' + n]: u.trim, ['load' + n]: share(u.p), ['give' + n]: round(u.p, 3), ['heat' + n]: share(u.heat), ['hot' + n]: u.heat >= P.hot, ['trip' + n]: u.trip,
      ['waits' + n]: u.wait > 0, ['pulled' + n]: u.on === 1 && u.p < -0.02, ['idle' + n]: u.run === 1 && !u.on && u.speed > 0.8,
      ['state' + n]: u.trip ? 'tripped' : u.on ? 'gives' : u.wait > 0 ? 'waits' : u.run ? 'runs' : 'stands',
    });
  }
  return v;
}

const GIVES = { run: 1, speed: 0.968, on: 1, trim: 0, p: 0.9, heat: 0.705, phase: 0, wait: 0, over: 0, back: 0, trip: null };
const STANDS = { ...GIVES, run: 0, speed: 0, on: 0, p: 0, heat: 0.24 };
const ONE = (n) => ({
  ['start' + n]: { when: (s) => (s[n].run ? 'already' : s[n].heat > P.again ? 'tooHot' : null), do: (s) => { s[n].run = 1; s[n].trip = null; s[n].phase = 0.35; } },
  ['stop' + n]: { when: (s) => (!s[n].run ? 'already' : s[n].on ? 'stillOn' : null), do: (s) => { s[n].run = 0; s[n].wait = 0; } },
  ['close' + n]: {
    when: (s) => { const u = s[n]; return u.on || u.wait ? 'already' : u.speed < 0.8 || !u.run ? 'noVoltage' : s.live && Math.abs(u.speed - s.freq) > P.apart ? 'tooDifferent' : null; },
    do: (s) => { if (!s.live || inStep(s[n], s.freq)) join(s, n); else s[n].wait = P.patience; },
  },
  ['open' + n]: { when: (s) => (s[n].on ? null : 'already'), do: (s) => { Object.assign(s[n], { on: 0, wait: 0, p: 0, phase: 0 }); } },
  ['faster' + n]: { when: (s) => (s[n].trim >= P.trims ? 'fastest' : null), do: (s) => { s[n].trim += 1; } },
  ['slower' + n]: { when: (s) => (s[n].trim <= -P.trims ? 'slowest' : null), do: (s) => { s[n].trim -= 1; } },
});
const machine = {
  id: 'power',
  initial: { A: GIVES, B: STANDS, live: true, freq: 0.968, was: 0.968, load: 0.9, lights: 1, lightsAt: 1, pumps: 2, pumpsAt: 2, top: 1, topAt: 1, held: 0, mud: 0.667, drive: 0.48, driveTrip: 0, leak: 0.06, dark: 0, trips: 0, calm: 0, fine: 0, fault: null },
  commands: {
    ...ONE('A'), ...ONE('B'),
    pumpsUp: { when: (s) => (!s.live ? 'dark' : s.pumps >= 3 ? 'fullPumps' : s.driveTrip && s.drive > P.again ? 'driveHot' : null), do: (s) => { s.pumps += 1; s.driveTrip = 0; } },
    pumpsDown: { when: (s) => (s.pumps <= 0 ? 'already' : null), do: (s) => { s.pumps -= 1; } },
    topOn: { when: (s) => (!s.live ? 'dark' : s.top ? 'already' : null), do: (s) => { s.top = 1; } },
    topOff: { when: (s) => (s.top ? null : 'already'), do: (s) => { s.top = 0; } },
    lightsOn: { when: (s) => (!s.live ? 'dark' : s.lights ? 'already' : null), do: (s) => { s.lights = 1; } },
    lightsOff: { when: (s) => (s.lights ? null : 'already'), do: (s) => { s.lights = 0; } },
  },
  step, view,
};

const some = (test) => SETS.some(test);
function effects(a, b) {
  const up = (k) => some((n) => b[k + n] && !a[k + n]), down = (k) => some((n) => !b[k + n] && a[k + n]), tripped = (why) => some((n) => b['trip' + n] === why && !a['trip' + n]), tripping = some((n) => b['trip' + n] && !a['trip' + n]), black = b.dark > a.dark;
  return keysOf([
    ['starts', up('run')], ['atSpeed', up('idle') && !down('on') && b.live], ['stops', down('run') && !tripping],
    ['waits', up('waits')], ['givesUp', some((n) => a['waits' + n] && !b['waits' + n] && !b['on' + n] && b['run' + n])], ['joins', up('on') && a.live], ['firstOn', up('on') && !a.live],
    ['leaves', down('on') && !tripping && !black], ['quicker', some((n) => b['trim' + n] > a['trim' + n])], ['slower', some((n) => b['trim' + n] < a['trim' + n])],
    ['even', b.even && !a.even], ['pulled', up('pulled')], ['shifted', some((n) => b.both && b['load' + n] < 12 && a['load' + n] >= 12 && b['load' + other(n)] > 40)],
    ['tripOver', tripped('over')], ['tripBack', tripped('back')], ['tripHot', tripped('hot')], ['getsHot', up('hot')],
    ['goesDark', black], ['lightsOn', b.lights && !a.lights], ['lightsOff', !b.lights && a.lights && !black],
    ['pumpsUp', b.pumps > a.pumps], ['pumpsDown', b.pumps < a.pumps && !black && !(b.driveTrip && !a.driveTrip)], ['topOn', b.top && !a.top], ['topOff', !b.top && a.top && !black],
    ['holds', b.holds && !a.holds], ['holdsNoMore', !b.holds && a.holds && b.live], ['sinks', b.slow && !a.slow], ['steadyAgain', !b.slow && a.slow && b.live],
    ['driveGetsHot', b.driveHot && !a.driveHot], ['driveStops', b.driveTrip && !a.driveTrip], ['leaks', b.leaks && !a.leaks], ['dryAgain', !b.leaks && a.leaks && b.live],
  ]);
}

const RULES = (n) => ({
  ['close' + n]: (v) => (v.live && !v.top12 ? 'closeOutOfStep' : v.live && v.apart < -0.004 ? 'closeTooSlow' : null),
  ['open' + n]: (v) => (!v['on' + n] ? null : !v['on' + other(n)] ? 'lastOne' : v['load' + n] > 15 ? 'openUnderLoad' : null),
  ['stop' + n]: (v) => (v['heat' + n] > 100 * P.settled ? 'stopHot' : null),
});
const rules = { ...RULES('A'), ...RULES('B'), pumpsUp: (v) => (!v.lights ? 'lightsFirst' : null), topOn: (v) => (!v.lights ? 'lightsFirst' : null), lightsOff: () => 'lightsNeeded' };

const hints = {
  ...Object.fromEntries(SETS.flatMap((n) => ['start', 'stop', 'close', 'open', 'faster', 'slower'].map((c) => [c + n, { cmd: c + n }]))),
  pumpsUp: { cmd: 'pumpsUp' }, pumpsDown: { cmd: 'pumpsDown' }, topOn: { cmd: 'topOn' }, topOff: { cmd: 'topOff' }, lightsOn: { cmd: 'lightsOn' },
  speedsUp: { part: 'freq_gauge' }, needleTurns: { part: 'scope' }, coolsDown: { part: 'heat_gauge' }, loadMoves: { part: 'load_gauge' },
};
// ---- what is missing, for the guided lessons; each of them leads on from any state
const runHelp = (v, n) => (v['on' + n] ? null : !v['run' + n] ? (v['heat' + n] > 100 * P.again ? 'coolsDown' : 'start' + n) : v['speed' + n] < 0.9 ? 'speedsUp' : null);
/** Judged by where the knob will bring the engine, not by the speed that still changes: otherwise the advice runs past the goal. */
const paceHelp = (v, n) => { if (runHelp(v, n) || v['on' + n] || !v.live) return runHelp(v, n); const aim = P.free + P.trim * v['trim' + n] - v.bar; return aim > 0.068 ? 'slower' + n : aim < 0.018 ? 'faster' + n : Math.abs(aim - v.apart) > 0.012 ? 'speedsUp' : null; };
const joinHelp = (v, n) => paceHelp(v, n) || (v['on' + n] ? null : v['waits' + n] || (v.live && !v.top12) ? 'needleTurns' : 'close' + n);
const evenHelp = (v) => joinHelp(v, 'A') || joinHelp(v, 'B') || (v.even ? null : v.trimB < v.trimA ? (v.trimB < 0 ? 'fasterB' : 'slowerA') : v.trimB > v.trimA ? (v.trimB > 0 ? 'slowerB' : 'fasterA') : 'loadMoves');
/** B carries it all, and nearly nothing is left on A. */
const shiftHelp = (v) => (!v.onA ? (v.onB ? null : joinHelp(v, 'B')) : joinHelp(v, 'B') || (v.loadA < 12 && v.loadA > -6 ? null : v.loadA >= 12 ? (v.trimA > -P.trims ? 'slowerA' : 'fasterB') : v.trimB > 0 ? 'slowerB' : 'fasterA'));
const leaveHelp = (v) => (!v.onA ? (v.onB ? null : joinHelp(v, 'B')) : shiftHelp(v) || 'openA');
const liveHelp = (v) => (v.live ? null : v.runB && !v.runA ? joinHelp(v, 'B') : joinHelp(v, 'A'));
const lightHelp = (v) => liveHelp(v) || (v.lights ? null : 'lightsOn');
const mudHelp = (v) => lightHelp(v) || (v.pumps < 2 ? 'pumpsUp' : null);

const CAUSES = ['fuel', 'cool', 'earth', 'fan'];
const PAIR = (n) => [
  { id: 'run' + n, kind: 'toggle', small: true, on: 'start' + n, off: 'stop' + n, field: 'run' + n, words: 'engine', part: 'engine', of: n, dot: (v) => (v['trip' + n] === 'hot' ? 'bad' : v['run' + n] ? 'good' : 'rest') },
  { id: 'switch' + n, kind: 'toggle', small: true, on: 'close' + n, off: 'open' + n, field: 'on' + n, words: 'switch', part: 'switch', of: n, dot: (v) => (v['trip' + n] ? 'bad' : v['on' + n] ? 'good' : 'rest') },
];
const KNOB = (n) => ({ id: 'trim' + n, kind: 'stepper', row: true, down: 'slower' + n, up: 'faster' + n, field: 'trim' + n, words: 'trim', part: 'governor', of: n });
const BLACK = { A: { ...STANDS, heat: 0.45 }, live: false, freq: 0, was: 0, load: 0, lights: 0, lightsAt: 0, pumps: 0, pumpsAt: 0, top: 0, topAt: 0, mud: 0, drive: 0.4 };

export const power = {
  id: 'power', environment: 'onshore',
  items: ['hs-generators', 'hs-vfd-house'],
  parts: ['engine', 'radiator', 'generator', 'governor', 'switch', 'scope', 'bar', 'freq_gauge', 'load_gauge', 'heat_gauge', 'drives', 'drive_gauge', 'leak_gauge', 'lights', 'battery'],
  machine, effects, rules, hints,
  controls: [
    ...PAIR('A'), ...PAIR('B'),
    { id: 'top', kind: 'toggle', small: true, on: 'topOn', off: 'topOff', field: 'top', words: 'consumer', part: 'drives', dot: (v) => (v.top ? 'good' : 'rest') },
    { id: 'lights', kind: 'toggle', small: true, on: 'lightsOn', off: 'lightsOff', field: 'lights', words: 'consumer', part: 'lights', dot: (v) => (v.lights ? 'good' : 'bad') },
    KNOB('A'), KNOB('B'),
    { id: 'pumps', kind: 'stepper', row: true, down: 'pumpsDown', up: 'pumpsUp', field: 'pumps', words: 'pumps', part: 'drives' },
  ],
  readouts: [
    { id: 'freq', field: 'freq', max: 120 }, { id: 'needle', words: 'needle', field: 'turns' },
    ...SETS.flatMap((n) => [{ id: 'state' + n, words: 'state' }, { id: 'load' + n, field: 'load' + n, max: 120 }, { id: 'heat' + n, field: 'heat' + n, max: 120 }].map((r) => ({ ...r, of: n }))),
    { id: 'mud', field: 'mudPercent', max: 100 }, { id: 'driveHeat', field: 'driveHeat', max: 120 }, { id: 'leak', field: 'leak', max: 100 },
  ],
  /**
   * moves   for each set A | B: knob, switch 0 | 1 closed; needles load, heat 0..1; lamp_run, lamp_on, lamp_trip, lamp_warn 0 | 1
   *         scope 0..1 round the clock, 0 at the top; needles freq, leak, drive 0..1; pumps, top, lights 0..1 knobs; lamp_live, lamp_hold, lamp_leak, lamp_hot, lamp_battery, lamp_light, lamp_step 0 | 1
   * effects for each set: speedX 0..1.1 of the shaft, giveX -0.2..1.2, heatX 0..1; bar 0..1.1, load 0..2, mud, topAt 0..1
   */
  scene: (v) => {
    const moves = {
      scope: round((v.needle + 1) % 1, 3), freq: round(clamp((v.bar - 0.85) / 0.3, 0, 1), 3), leak: round(Math.min(1, v.leak / 100), 3), drive: round(Math.min(1, v.driveHeat / 120), 3),
      pumps: round(v.pumps / 3, 3), top: v.top ? 1 : 0, lights: v.lights ? 1 : 0, lamp_live: v.live ? 1 : 0, lamp_hold: v.holds ? 1 : 0, lamp_leak: v.leaks ? 1 : 0, lamp_hot: v.driveHot || v.driveTrip ? 1 : 0, lamp_battery: v.live ? 0 : 1, lamp_light: v.live && v.lights ? 1 : 0, lamp_step: v.top12 ? 1 : 0,
    }, e = { bar: v.bar, load: v.load, mud: v.mud, topAt: round(v.topAt * (1 - v.held), 3) };
    for (const n of SETS) {
      Object.assign(moves, {
        ['knob' + n]: round((v['trim' + n] + P.trims) / (2 * P.trims), 3), ['switch' + n]: v['on' + n] ? 1 : 0, ['load' + n]: round(clamp((v['give' + n] + 0.2) / 1.4, 0, 1), 3), ['heat' + n]: round(Math.min(1, v['heat' + n] / 120), 3),
        ['lamp_run' + n]: v['idle' + n] || v['on' + n] ? 1 : 0, ['lamp_on' + n]: v['on' + n] ? 1 : 0, ['lamp_trip' + n]: v['trip' + n] ? 1 : 0, ['lamp_warn' + n]: v['hot' + n] || v['waits' + n] ? 1 : 0,
      });
      Object.assign(e, { ['speed' + n]: v['speed' + n], ['give' + n]: v['give' + n], ['heat' + n]: round(v['heat' + n] / 100, 3) });
    }
    return { moves, effects: e };
  },
  lessons: [
    {
      id: 'works', mode: 'learn', pauses: true, start: { A: { ...GIVES, p: 0.37, speed: 1.01, heat: 0.47 }, B: { ...STANDS, trim: -1 }, freq: 1.01, was: 1.01, top: 0, topAt: 0, pumps: 1, pumpsAt: 1, load: 0.37 }, warm: 4,
      steps: [
        { id: 'engine', part: 'engine', of: 'B', demo: [['startB'], (v) => v.speedB > 0.98, 2] },
        { id: 'bar', part: 'bar', demo: [['topOn'], 4] },
        { id: 'drives', part: 'drives', demo: [['pumpsUp'], 5] },
        { id: 'scope', part: 'scope', demo: [['fasterB'], 7] },
        { id: 'join', part: 'switch', of: 'B', demo: [['closeB'], (v) => v.onB, 4] },
        { id: 'share', part: 'load_gauge', of: 'A', demo: [['slowerA'], 3, ['slowerA'], 4, ['fasterA'], 1, ['fasterA'], 4] },
        { id: 'lost', part: 'drive_gauge', demo: [['pumpsUp'], 4, ['openA'], 6] },
      ],
    },
    {
      id: 'join', mode: 'guided', start: { B: { ...STANDS, trim: -3 } },
      steps: [
        { id: 'engine', part: 'engine', of: 'B', goal: (v) => !runHelp(v, 'B'), help: (v) => runHelp(v, 'B') },
        { id: 'pace', part: 'governor', of: 'B', goal: (v) => !paceHelp(v, 'B'), help: (v) => paceHelp(v, 'B') },
        { id: 'close', part: 'switch', of: 'B', goal: (v) => v.onB, help: (v) => joinHelp(v, 'B') },
        { id: 'share', part: 'load_gauge', of: 'B', hold: 3, goal: (v) => !evenHelp(v), help: evenHelp },
        { id: 'more', part: 'drives', hold: 3, goal: (v) => !evenHelp(v) && v.pumps === 3 && !v.holds, help: (v) => evenHelp(v) || (v.pumps < 3 ? 'pumpsUp' : 'loadMoves') },
      ],
    },
    {
      id: 'leave', mode: 'guided', start: { A: { ...GIVES, speed: 1.004, p: 0.45, heat: 0.5 }, B: { ...GIVES, speed: 1.004, p: 0.45, heat: 0.5 }, freq: 1.004, was: 1.004 }, warm: 4,
      steps: [
        { id: 'shift', part: 'governor', of: 'A', goal: (v) => !shiftHelp(v), help: shiftHelp },
        { id: 'open', part: 'switch', of: 'A', goal: (v) => !leaveHelp(v), help: leaveHelp },
        { id: 'cool', part: 'heat_gauge', of: 'A', goal: (v) => !leaveHelp(v) && v.heatA <= 100 * P.settled, help: (v) => leaveHelp(v) || 'coolsDown' },
        { id: 'stop', part: 'engine', of: 'A', goal: (v) => !leaveHelp(v) && !v.runA, help: (v) => leaveHelp(v) || 'stopA' },
      ],
    },
    {
      id: 'dark', mode: 'guided', start: BLACK,
      steps: [
        { id: 'engine', part: 'engine', of: 'A', goal: (v) => v.live || !runHelp(v, 'A') || (v.runB && v.speedB > 0.9), help: (v) => (v.runB && !v.runA ? runHelp(v, 'B') : runHelp(v, 'A')) },
        { id: 'bar', part: 'switch', of: 'A', goal: (v) => !liveHelp(v), help: liveHelp },
        { id: 'lights', part: 'lights', goal: (v) => !lightHelp(v), help: lightHelp },
        { id: 'mud', part: 'drives', goal: (v) => !mudHelp(v), help: mudHelp },
        { id: 'top', part: 'drives', hold: 3, goal: (v) => !mudHelp(v) && v.top && v.calm >= 1, help: (v) => mudHelp(v) || (!v.top ? 'topOn' : 'loadMoves') },
      ],
    },
    { id: 'practice', mode: 'practice', discover: ['waits', 'even', 'shifted', 'tripBack', 'holds', 'goesDark', 'firstOn', 'tripOver'] },
    {
      id: 'drift', mode: 'assess', warm: 12,
      start(rng) { return { fault: CAUSES[Math.floor(rng() * CAUSES.length)] }; },
      question: { kind: 'one', options: CAUSES, truth: (s) => s.fault },
      need: (v) => (v.leaks || v.driveHeat > 65 ? 1 : v.freq < 95 ? 8 : 4), // switch off what leaks; the pumps slower; the other generator in, first slowed down to a bar that is too slow
      criteria: [
        { id: 'cause', repeat: 'works', test: ({ answered }) => answered.right },
        { id: 'normal', repeat: 'join', test: ({ view: v }) => v.fine >= 3 },
        { id: 'kept', repeat: 'dark', test: ({ view: v }) => v.dark === 0 && v.trips === 0 },
        { id: 'goodOrder', must: false, repeat: 'join', test: ({ harm, refused }) => harm() === 0 && refused() === 0 },
        { id: 'noSpare', must: false, repeat: 'practice', test: ({ accepted, need }) => accepted <= need + 4 },
      ],
    },
  ],
};
export { P as POWER, GIVES, STANDS as STANDING, BLACK };
