// Training module "Gas compressor" (ROADMAP 1h.7h): the gas from the separators is freed of drops, pressed together, cooled and
// sent on. ILLUSTRATIVE (Class C): pressures, flows, warmth and shaking are shares of the usual reading in this model;
// everything goes many times faster than on a platform. On a real machine a controller works the line back by itself and far
// quicker than any hand; here it is worked by hand, so that one can see what it is for.
//
// The idea of the module: the machine needs oil before it turns and enough gas while it turns. With too little gas the flow
// swings back and forth. The line back gives it gas of its own. And the lamp that came first tells why a machine has stopped.
import { clamp, follow, keysOf, round, smooth, toward } from '../machine.js';

const P = Object.freeze({
  travel: 1.4, step: 0.7, oilTime: 0.9, spin: 2.2, slow: 2.6, lag: 0.5, // seconds
  back: [0, 0.25, 0.45, 0.7], most: 1.1, // what the line back takes at each step; what goes through the machine at the most
  limit: 0.5, calm: 0.6, scarce: 0.58, enough: 0.62, beat: 1.6, beats: 4, // flow below which it swings, above which that ends, and at which the lamp comes; seconds of one swing, swings until the protection acts
  less: [0.54, 0.4], fades: 0.0004, // share of the usual gas when the wells bring less, and how that goes on
  wet: 0.0025, opens: 0.55, shuts: 0.35, high: 0.7, full: 0.95, drains: 0.1, // drops in the scrubber per second; its level where it empties itself, where the lamp comes, where the machine stops
  cooled: [0.33, 0.8, 0.92], gasTime: 5, hot: 0.7, tooHot: 1, // by fans that turn
  cool: 0.3, warm: 0.3, worn: 0.42, dry: 1.5, heatTime: 40, bearing: 0.75, burnt: 1, shakes: 0.6,
  oil: 0.6, noOil: 0.4, oilWait: 1,
});
/** The lamps of the alarm panel, in their order. */
export const TILES = ['level', 'hot', 'oil', 'bearing', 'flow', 'stopped'];
const CAUSES = ['less', 'drain', 'fan', 'bearing'];

const opening = (at) => { const i = Math.min(2, Math.floor(at)); return P.back[i] + (P.back[i + 1] - P.back[i]) * (at - i); };
/** What a lamp stands for, as long as it lasts. */
const lasts = (s) => ({
  level: s.level >= P.high, hot: s.gas >= P.hot, oil: s.oil < P.oil && (s.run === 1 || s.trip === 'oil'), bearing: s.heat >= P.bearing || s.shake >= P.shakes,
  flow: s.surge === 1 || (s.run === 1 && s.speed > 0.95 && s.through < P.scarce), stopped: s.trip !== null,
});

function step(s, dt) {
  s.inAt = toward(s.inAt, s.inlet, dt / P.travel);
  s.outAt = toward(s.outAt, s.outlet, dt / P.travel);
  s.backAt = toward(s.backAt, s.back, dt / (s.trip ? P.step / 3 : P.step)); // the protection opens it at once
  s.drainAt = toward(s.drainAt, s.drain, dt / 0.6);
  s.oil = follow(s.oil, s.pump, P.oilTime, dt);
  s.speed = follow(s.speed, s.run, s.run ? P.spin : P.slow, dt);
  if (Math.abs(s.speed - s.run) < 0.008) s.speed = s.run;
  if (s.fault === 'less') s.supply = toward(s.supply, P.less[1], P.fades * dt);
  gas(s, dt);
  scrubber(s, dt);
  warmth(s, dt);
  guard(s, dt);
  lamps(s);
  const still = Math.abs(s.sent - s.was) < 0.003;
  s.was = s.sent;
  const sound = s.run === 1 && s.speed === 1 && !s.surge && s.through >= P.enough && s.gas < P.hot && s.heat < P.bearing && s.shake < P.shakes && s.level < P.high && s.drain === 0;
  s.fine = still && sound && s.sent > 0.92 * s.supply ? Math.min(60, s.fine + dt) : 0;
}

/** Gas goes round through the line back and on through the outlet; what the machine leaves goes to the flare. */
function gas(s, dt) {
  const n = s.speed, press = clamp(s.in, 0, 1), around = opening(s.backAt) * n * press;
  const on = s.outAt * smooth(n, 0.8, 0.95) * Math.max(0, Math.min(s.supply * s.inAt, P.most - around));
  s.on = follow(s.on, on, P.lag, dt);
  s.sent = follow(s.sent, s.on * (s.surge ? 0.35 : 1), 0.2, dt);
  if (s.sent < 0.002) s.sent = 0;
  s.round = follow(s.round, around, 0.3, dt);
  s.through = s.on + s.round;
  if (!s.surge && n > 0.6 && s.through < P.limit * n) { s.surge = 1; s.phase = 0; s.swings = 0; }
  else if (s.surge && (n < 0.5 || s.through > P.calm * n)) { s.surge = 0; s.phase = 0; }
  if (s.surge) {
    s.phase += dt / P.beat;
    if (s.phase >= 1) { s.phase -= 1; s.swings += 1; s.bangs += 1; }
  }
  // the needle: with a swing the gas goes on, stands and comes back
  s.flow = follow(s.flow, s.surge ? s.through * (0.45 + 1.05 * Math.cos(2 * Math.PI * s.phase)) : s.through, s.surge ? 0.12 : 0.3, dt);
  if (Math.abs(s.flow) < 0.003) s.flow = 0;
  s.in = follow(s.in, s.inAt > 0.05 ? 1 + 0.18 * clamp(s.supply - s.sent, 0, 1) : n > 0.3 ? 0.25 : 0.9, s.inAt > 0.05 ? P.lag : 1.5, dt);
  s.out = follow(s.out, Math.max(0.3, n * n * press * (1.25 - 0.25 * Math.min(1.4, s.through * s.through)) * (s.surge ? 0.75 + 0.2 * Math.cos(2 * Math.PI * s.phase) : 1)), n > 0.3 ? P.lag : 2, dt);
}

/** The drops that the gas brings gather below; the drain opens and shuts by itself, unless it sticks. */
function scrubber(s, dt) {
  s.auto = s.fault === 'drain' ? 0 : s.level >= P.opens ? 1 : s.level <= P.shuts ? 0 : s.auto;
  s.level = clamp(s.level + dt * (P.wet * s.sent - P.drains * (0.8 * s.auto + s.drainAt)), 0, 1);
  s.blow = s.drainAt > 0.3 && s.level < 0.02 ? 1 : 0;
}

function warmth(s, dt) {
  const n = s.speed, fans = (s.fault === 'fan' ? 0 : 1) + s.fan, load = n * n * (1 + (0.35 * s.round) / Math.max(0.1, s.through));
  s.fanA = toward(s.fanA, s.fault === 'fan' ? 0 : 1, dt / 2);
  s.fanB = toward(s.fanB, s.fan, dt / 2);
  s.gas = follow(s.gas, 0.25 + load * (1 - P.cooled[fans]), P.gasTime, dt);
  const worn = s.fault === 'bearing' ? n : 0, dry = n * (1 - smooth(s.oil, 0.1, P.noOil));
  s.heat = follow(s.heat, P.cool + P.warm * n + P.worn * worn + P.dry * dry, dry > 0.2 ? P.heatTime / 5 : P.heatTime, dt);
  const peak = Math.exp(-(((n - 0.45) / 0.12) ** 2)); // on its way up and down the shaft passes a speed at which it shakes more
  s.shake = follow(s.shake, 0.05 + 0.2 * n + 0.34 * peak + 0.6 * s.surge + 0.36 * worn + 0.3 * dry, 0.4, dt);
}

/** The protection: it stops the machine before anything is damaged, and opens the line back. */
function guard(s, dt) {
  s.thirst = s.run && s.oil < P.noOil ? s.thirst + dt : 0;
  if (!s.run) return;
  const why = s.level >= P.full ? 'level' : s.thirst > P.oilWait ? 'oil' : s.heat >= P.burnt ? 'bearing' : s.gas >= P.tooHot ? 'hot' : s.surge && s.swings >= P.beats ? 'flow' : null;
  if (why) { s.trip = why; s.run = 0; s.back = 3; s.trips += 1; }
}

/** A lamp flashes until somebody has seen it, and goes out when its reason is gone as well. The first of them is remembered. */
function lamps(s) {
  const now = lasts(s);
  for (const k of TILES) {
    if (now[k] && s.lamp[k] === 0) { s.lamp[k] = 1; if (!s.first) s.first = k; }
    if (!now[k] && s.lamp[k] === 2) s.lamp[k] = 0;
  }
  if (TILES.every((k) => s.lamp[k] === 0)) s.first = null;
}

function view(s) {
  const share = (x) => round(100 * x);
  return {
    pump: s.pump === 1, oil: share(s.oil), oiled: s.oil >= P.oil, inletOpen: s.inlet === 1, inAt: round(s.inAt, 3), outletOpen: s.outlet === 1, outAt: round(s.outAt, 3), back: s.back, backAt: round(s.backAt / 3, 3),
    run: s.run === 1, speed: round(s.speed, 3), stands: s.speed < 0.02, full: s.speed === 1, fan: s.fan === 1, fanA: round(s.fanA, 2), fanB: round(s.fanB, 2), drainOpen: s.drain === 1, drainAt: round(s.drainAt, 2), auto: s.auto === 1,
    flow: share(s.flow), through: round(s.through, 3), sent: share(s.sent), flared: share(Math.max(0, s.supply - s.sent)), round: round(s.round, 3), in: share(s.in), out: share(s.out), gas: share(s.gas), heat: share(s.heat), shake: share(s.shake), level: share(s.level),
    swings: s.surge === 1, bangs: s.bangs, blows: s.blow === 1, trip: s.trip, holds: s.trip !== null, trips: s.trips, first: s.first, firstWord: s.first || 'none', lamps: { ...s.lamp }, fresh: TILES.filter((k) => s.lamp[k] === 1).length, flashes: TILES.some((k) => s.lamp[k] === 1), lit: TILES.filter((k) => s.lamp[k] > 0).length,
    passes: s.speed > 0.36 && s.speed < 0.54, fine: round(s.fine, 1),
    state: s.trip ? 'tripped' : s.surge ? 'swings' : s.run ? (s.speed < 0.95 ? 'runsUp' : s.sent > 0.1 ? 'sends' : 'around') : s.speed > 0.02 ? 'runsDown' : 'stands',
  };
}

const DARK = Object.fromEntries(TILES.map((k) => [k, 0]));
const RUNS = {
  pump: 1, oil: 1, inlet: 1, inAt: 1, outlet: 1, outAt: 1, back: 0, backAt: 0, run: 1, speed: 1, fan: 0, fanA: 1, fanB: 0, drain: 0, drainAt: 0, auto: 0,
  supply: 1, on: 1, sent: 1, was: 1, round: 0, through: 1, flow: 1, in: 1, out: 1, gas: 0.45, heat: 0.6, shake: 0.25, level: 0.5,
  surge: 0, phase: 0, swings: 0, bangs: 0, blow: 0, thirst: 0, trip: null, trips: 0, lamp: DARK, first: null, fine: 0, fault: null,
};
const STANDS = { ...RUNS, pump: 0, oil: 0, outlet: 0, outAt: 0, run: 0, speed: 0, on: 0, sent: 0, was: 0, through: 0, flow: 0, in: 1.18, out: 0.3, gas: 0.25, heat: 0.3, shake: 0.05, level: 0.5 };

const machine = {
  id: 'compressor',
  initial: RUNS,
  commands: {
    oilOn: { when: (s) => (s.pump ? 'already' : null), do: (s) => { s.pump = 1; } },
    oilOff: { when: (s) => (s.pump ? null : 'already'), do: (s) => { s.pump = 0; } },
    openInlet: { when: (s) => (s.inlet ? 'already' : null), do: (s) => { s.inlet = 1; } },
    shutInlet: { when: (s) => (s.inlet ? null : 'already'), do: (s) => { s.inlet = 0; } },
    openOutlet: { when: (s) => (s.outlet ? 'already' : null), do: (s) => { s.outlet = 1; } },
    shutOutlet: { when: (s) => (s.outlet ? null : 'already'), do: (s) => { s.outlet = 0; } },
    backMore: { when: (s) => (s.back >= 3 ? 'widest' : null), do: (s) => { s.back += 1; } },
    backLess: { when: (s) => (s.back <= 0 ? 'alreadyShut' : s.trip ? 'heldOpen' : null), do: (s) => { s.back -= 1; } },
    start: { when: (s) => (s.run ? 'already' : s.trip ? 'resetFirst' : s.oil < P.oil ? 'noOil' : !s.inlet ? 'inletShut' : s.level >= P.high ? 'liquid' : s.speed > 0.1 ? 'stillTurns' : null), do: (s) => { s.run = 1; s.swings = 0; } },
    stop: { when: (s) => (s.run ? null : 'already'), do: (s) => { s.run = 0; } },
    fanOn: { when: (s) => (s.fan ? 'already' : null), do: (s) => { s.fan = 1; } },
    fanOff: { when: (s) => (s.fan ? null : 'already'), do: (s) => { s.fan = 0; } },
    openDrain: { when: (s) => (s.drain ? 'already' : null), do: (s) => { s.drain = 1; } },
    shutDrain: { when: (s) => (s.drain ? null : 'already'), do: (s) => { s.drain = 0; } },
    ack: { when: (s) => (TILES.some((k) => s.lamp[k] === 1) ? null : 'nothingNew'), do: (s) => { for (const k of TILES) if (s.lamp[k] === 1) s.lamp[k] = 2; } },
    reset: { when: (s) => (!s.trip ? 'notStopped' : TILES.some((k) => s.lamp[k] === 1) ? 'seeFirst' : TILES.some((k) => k !== 'stopped' && lasts(s)[k]) ? 'causeStays' : null), do: (s) => { s.trip = null; } },
  },
  step, view,
};

function effects(a, b) {
  const on = (k) => b[k] && !a[k], off = (k) => !b[k] && a[k], trip = b.trips > a.trips;
  return keysOf([
    ['oilStarts', on('pump')], ['oilReady', on('oiled')], ['oilStops', off('pump')],
    ['inletOpens', on('inletOpen')], ['inletShuts', off('inletOpen')], ['outletOpens', on('outletOpen')], ['outletShuts', off('outletOpen')],
    ['wider', b.back > a.back && !trip], ['narrower', b.back < a.back && b.back > 0], ['backShut', b.back === 0 && a.back > 0],
    ['starts', on('run')], ['stops', off('run') && !trip], ['passes', on('passes') && b.run], ['atSpeed', on('full')], ['atRest', on('stands')],
    ['fanStarts', on('fan')], ['fanStops', off('fan')],
    ['drainsItself', on('auto')], ['drainOpens', on('drainOpen')], ['drainShuts', off('drainOpen')], ['blowsThrough', on('blows')],
    ['swings', on('swings')], ['calms', off('swings') && b.run],
    ['flares', b.flared > 60 && a.flared <= 60], ['sends', b.sent > 30 && a.sent <= 30],
    ['levelHigh', b.lamps.level === 1 && a.lamps.level === 0], ['getsHot', b.lamps.hot === 1 && a.lamps.hot === 0], ['oilLow', b.lamps.oil === 1 && a.lamps.oil === 0 && !trip], ['bearingWarm', b.lamps.bearing === 1 && a.lamps.bearing === 0 && !b.swings], ['flowLow', b.lamps.flow === 1 && a.lamps.flow === 0 && !b.swings],
    ['tripLevel', trip && b.trip === 'level'], ['tripHot', trip && b.trip === 'hot'], ['tripOil', trip && b.trip === 'oil'], ['tripBearing', trip && b.trip === 'bearing'], ['tripFlow', trip && b.trip === 'flow'],
    ['seen', b.fresh === 0 && a.fresh > 0], ['released', a.trip && !b.trip],
  ]);
}

const rules = {
  start: (v) => (v.back < 3 ? 'startNotOpen' : v.outletOpen ? 'startAgainstOpen' : null),
  stop: (v) => (v.back < 3 ? 'stopLoaded' : null),
  openOutlet: (v) => (!v.run ? 'openBeforeStart' : null),
  shutOutlet: (v) => (v.run && v.back < 3 ? 'noWayOn' : null),
  shutInlet: (v) => (v.speed > 0.1 ? 'inletWhileTurns' : null),
  oilOff: (v) => (v.speed > 0.05 ? 'oilWhileTurns' : null),
  backLess: (v) => (v.speed > 0.5 && (v.outAt < 0.9 || v.through - (P.back[v.back] - P.back[v.back - 1]) + Math.min(P.back[v.back] - P.back[v.back - 1], v.flared / 100) < P.scarce) ? 'tooLittle' : null),
  openDrain: (v) => (v.level < 30 ? 'drainForNothing' : null),
};

const hints = {
  oilOn: { cmd: 'oilOn' }, oilOff: { cmd: 'oilOff' }, openInlet: { cmd: 'openInlet' }, openOutlet: { cmd: 'openOutlet' }, shutOutlet: { cmd: 'shutOutlet' }, backMore: { cmd: 'backMore' }, backLess: { cmd: 'backLess' },
  start: { cmd: 'start' }, stop: { cmd: 'stop' }, openDrain: { cmd: 'openDrain' }, shutDrain: { cmd: 'shutDrain' }, ack: { cmd: 'ack' }, reset: { cmd: 'reset' }, fanOn: { cmd: 'fanOn' },
  oilRises: { part: 'oil_gauge' }, valveMoves: {}, runsUp: { part: 'motor' }, runsDown: { part: 'motor' }, empties: { part: 'level' }, coolsDown: { part: 'heat_gauge' }, settles: { part: 'flow_gauge' },
};
// ---- what is missing, for the guided lessons; each of them leads on from any state
/** After a stop by the protection: look, take the reason away, release. */
const freeHelp = (v) => {
  if (v.drainOpen && v.level < 25) return 'shutDrain';
  if (v.trip && v.fresh > 0) return 'ack';
  if (v.level >= 70) return v.drainOpen ? 'empties' : 'openDrain';
  if (!v.trip) return v.drainOpen ? 'empties' : null;
  if (v.trip === 'oil' && !v.oiled) return v.pump ? 'oilRises' : 'oilOn';
  if (v.drainOpen) return 'empties';
  return v.gas >= 70 || v.heat >= 75 || v.shake >= 60 || v.swings ? 'coolsDown' : 'reset';
};
const oilHelp = (v) => freeHelp(v) || (!v.pump ? 'oilOn' : !v.oiled ? 'oilRises' : null);
const wayHelp = (v) => oilHelp(v) || (!v.inletOpen ? 'openInlet' : v.inAt < 0.99 ? 'valveMoves' : v.run ? null : v.back < 3 ? 'backMore' : v.backAt < 0.99 ? 'valveMoves' : v.outletOpen ? 'shutOutlet' : v.outAt > 0.01 ? 'valveMoves' : null);
const spinHelp = (v) => wayHelp(v) || (!v.run ? (v.speed > 0.1 ? 'runsDown' : 'start') : v.swings ? 'backMore' : !v.full ? 'runsUp' : null);
const openHelp = (v) => spinHelp(v) || (!v.outletOpen ? (v.back < 3 && v.sent < 10 ? 'backMore' : 'openOutlet') : v.outAt < 0.99 ? 'valveMoves' : null);
const loadHelp = (v) => openHelp(v) || (v.back > 0 ? 'backLess' : v.backAt > 0.01 || v.sent < 90 ? 'settles' : null);
/** Out of work: the line back first, then the outlet, then the motor, and the oil at the very end. */
const unloadHelp = (v) => (!v.run ? null : v.back < 3 ? 'backMore' : v.backAt < 0.99 ? 'valveMoves' : null);
const closedHelp = (v) => unloadHelp(v) || (v.outletOpen ? 'shutOutlet' : v.outAt > 0.01 ? 'valveMoves' : null);
const haltHelp = (v) => closedHelp(v) || (v.run ? 'stop' : null);
const restHelp = (v) => haltHelp(v) || (!v.stands ? (v.pump ? 'runsDown' : 'oilOn') : null);

const lampOf = (v, k) => (v.lamps[k] ? (v.lamps[k] === 1 ? 'bad' : 'warn') : 'rest');
export const compressor = {
  id: 'compressor', environment: 'offshore',
  items: ['hs-pf-compressors', 'hs-pf-coolers'],
  parts: ['scrubber', 'level', 'drain', 'inlet', 'motor', 'casing', 'oil', 'oil_gauge', 'heat_gauge', 'shake_gauge', 'in_gauge', 'out_gauge', 'flow_gauge', 'back', 'check', 'outlet', 'cooler', 'gas_gauge', 'tiles'],
  machine, effects, rules, hints,
  controls: [
    { id: 'pump', kind: 'toggle', small: true, on: 'oilOn', off: 'oilOff', field: 'pump', words: 'runs', part: 'oil', dot: (v) => (lampOf(v, 'oil') !== 'rest' ? 'bad' : v.oiled ? 'good' : 'rest') },
    { id: 'run', kind: 'toggle', small: true, on: 'start', off: 'stop', field: 'run', words: 'runs', part: 'motor', dot: (v) => (v.trip || v.swings ? 'bad' : v.run ? 'good' : 'rest') },
    { id: 'fan', kind: 'toggle', small: true, on: 'fanOn', off: 'fanOff', field: 'fan', words: 'runs', part: 'cooler', dot: (v) => (v.lamps.hot ? 'bad' : v.fan ? 'good' : 'rest') },
    { id: 'inlet', kind: 'toggle', small: true, on: 'openInlet', off: 'shutInlet', field: 'inletOpen', words: 'valve', part: 'inlet' },
    { id: 'outlet', kind: 'toggle', small: true, on: 'openOutlet', off: 'shutOutlet', field: 'outletOpen', words: 'valve', part: 'outlet' },
    { id: 'drain', kind: 'toggle', small: true, on: 'openDrain', off: 'shutDrain', field: 'drainOpen', words: 'valve', part: 'drain', dot: (v) => (v.lamps.level || v.blows ? 'bad' : 'rest') },
    { id: 'back', kind: 'stepper', row: true, down: 'backLess', up: 'backMore', field: 'back', words: 'back', part: 'back' },
    { id: 'ack', kind: 'button', small: true, cmd: 'ack', field: 'flashes', words: 'flashes', part: 'tiles', dot: (v) => (v.fresh ? 'bad' : 'rest') },
    { id: 'reset', kind: 'button', small: true, cmd: 'reset', field: 'holds', words: 'holds', part: 'tiles', dot: (v) => (v.trip ? 'bad' : 'rest') },
  ],
  readouts: [
    { id: 'state', words: 'state' }, { id: 'first', words: 'first', field: 'firstWord' }, { id: 'flow', max: 150 }, { id: 'sent', max: 150 }, { id: 'flared', max: 150 }, { id: 'in', max: 150 }, { id: 'out', max: 150 },
    { id: 'gas', max: 120 }, { id: 'heat', max: 120 }, { id: 'shake', max: 120 }, { id: 'oil', max: 120 }, { id: 'level', max: 100 },
  ],
  /**
   * moves   inlet, outlet, back, drain, auto 0 shut .. 1 open; check 0..1 lifted; needles in, out, flow, gas, heat, shake, oil, level 0..1;
   *         button, oilButton, fanButton, inletSwitch, outletSwitch 0 | 1; backStep 0..1; lamp_<tile> 0 off | 0.5 seen | 1 new; first_<tile> 0 | 1; lamp_run, lamp_oil_run, lamp_fan, lamp_reset 0 | 1
   * effects speed 0..1 of the shaft, fanA, fanB 0..1, flow -0.5..1.5, sent, round, flare 0..1, swings, blows 0 | 1, drops 0..1
   */
  scene(v) {
    const part = (x, top) => round(clamp(x / top, 0, 1), 3), moves = {
      inlet: v.inAt, outlet: v.outAt, back: v.backAt, drain: v.drainAt, auto: v.auto ? 1 : 0, check: round(clamp(v.sent / 70, 0, 1), 3),
      in: part(v.in, 150), out: part(v.out, 150), flow: part(v.flow, 150), gas: part(v.gas, 120), heat: part(v.heat, 120), shake: part(v.shake, 120), oil: part(v.oil, 120), level: part(v.level, 100),
      button: v.run ? 1 : 0, oilButton: v.pump ? 1 : 0, fanButton: v.fan ? 1 : 0, inletSwitch: v.inletOpen ? 1 : 0, outletSwitch: v.outletOpen ? 1 : 0, backStep: round(v.back / 3, 3), lamp_run: v.run ? 1 : 0, lamp_oil_run: v.pump ? 1 : 0, lamp_fan: v.fan ? 1 : 0, lamp_reset: v.trip ? 1 : 0,
    };
    for (const k of TILES) { moves['lamp_' + k] = [0, 1, 0.5][v.lamps[k]]; moves['first_' + k] = v.first === k ? 1 : 0; }
    return { moves, effects: { speed: v.speed, fanA: v.fanA, fanB: v.fanB, flow: round(v.flow / 100, 3), sent: round(v.sent / 100, 3), round: v.round, flare: round(clamp((v.flared - 5) / 95, 0, 1), 3), swings: v.swings ? 1 : 0, blows: v.blows ? 1 : 0, drops: round(Math.max(v.auto ? 1 : 0, v.level > 2 ? v.drainAt : 0), 2) } };
  },
  lessons: [
    {
      id: 'works', mode: 'learn', start: STANDS, pauses: true,
      steps: [
        { id: 'oil', part: 'oil', demo: [['oilOn'], 4] },
        { id: 'spin', part: 'casing', demo: [['backMore'], ['backMore'], ['backMore'], 3, ['start'], (v) => v.full, 3] },
        { id: 'open', part: 'outlet', demo: [['openOutlet'], 5] },
        { id: 'load', part: 'back', demo: [['backLess'], 3, ['backLess'], 3, ['backLess'], 4] },
        { id: 'drops', part: 'scrubber', demo: [(v) => v.auto, (v) => !v.auto, 1] },
        { id: 'swing', part: 'flow_gauge', demo: [['shutOutlet'], (v) => v.swings, 3.4, ['backMore'], ['backMore'], ['backMore'], 5, ['ack'], 2] },
        { id: 'guard', part: 'tiles', demo: [['oilOff'], (v) => v.trip === 'oil', 5] },
      ],
    },
    {
      id: 'start', mode: 'guided', start: STANDS,
      steps: [
        { id: 'oil', part: 'oil', goal: (v) => !oilHelp(v), help: oilHelp },
        { id: 'way', part: 'back', goal: (v) => !wayHelp(v), help: wayHelp },
        { id: 'spin', part: 'motor', goal: (v) => !spinHelp(v), help: spinHelp },
        { id: 'open', part: 'outlet', goal: (v) => !openHelp(v), help: openHelp },
        { id: 'load', part: 'back', goal: (v) => !loadHelp(v), help: loadHelp },
        { id: 'watch', part: 'flow_gauge', hold: 4, goal: (v) => !loadHelp(v) && v.fine >= 0.5, help: (v) => loadHelp(v) || 'settles' },
      ],
    },
    {
      id: 'stop', mode: 'guided',
      steps: [
        { id: 'unload', part: 'back', goal: (v) => !unloadHelp(v), help: unloadHelp },
        { id: 'shut', part: 'outlet', goal: (v) => !closedHelp(v), help: closedHelp },
        { id: 'halt', part: 'motor', goal: (v) => !haltHelp(v), help: haltHelp },
        { id: 'rest', part: 'oil_gauge', goal: (v) => !restHelp(v), help: restHelp },
        { id: 'oil', part: 'oil', goal: (v) => !restHelp(v) && !v.pump, help: (v) => restHelp(v) || 'oilOff' },
      ],
    },
    {
      id: 'after', mode: 'guided',
      start: { ...STANDS, pump: 1, oil: 1, back: 3, backAt: 3, outlet: 1, outAt: 1, level: 0.96, heat: 0.5, fault: 'drain', trip: 'level', trips: 1, lamp: { ...DARK, level: 1, stopped: 1 }, first: 'level' },
      steps: [
        { id: 'look', part: 'tiles', hold: 2, goal: (v) => v.fresh === 0, help: () => 'ack' },
        { id: 'drain', part: 'drain', goal: (v) => v.level < 25 && !v.drainOpen, help: (v) => (v.level < 25 ? 'shutDrain' : v.drainOpen ? 'empties' : 'openDrain') },
        { id: 'reset', part: 'tiles', goal: (v) => !freeHelp(v), help: freeHelp },
        { id: 'again', part: 'motor', goal: (v) => !spinHelp(v), help: spinHelp },
        { id: 'load', part: 'back', hold: 2, goal: (v) => !loadHelp(v), help: loadHelp },
      ],
    },
    { id: 'practice', mode: 'practice', discover: ['swings', 'tripFlow', 'flares', 'passes', 'drainsItself', 'blowsThrough', 'tripOil', 'fanStarts'] },
    {
      id: 'drift', mode: 'assess', warm: 6,
      start(rng) {
        const fault = CAUSES[Math.floor(rng() * CAUSES.length)];
        return { fault, ...(fault === 'less' && { supply: P.less[0], on: P.less[0], sent: P.less[0], was: P.less[0], through: P.less[0], flow: P.less[0] }), ...(fault === 'drain' && { level: 0.72 }), ...(fault === 'fan' && { fanA: 0, gas: 0.88 }), ...(fault === 'bearing' && { heat: 0.8, shake: 0.6 }) };
      },
      question: { kind: 'one', options: CAUSES, truth: (s) => s.fault },
      need: (v) => (v.heat >= 75 ? 5 : v.level >= 70 ? 2 : 1), // the line back in three steps, outlet, motor; drain open and shut; one step of the line back, or the second fan
      criteria: [
        { id: 'cause', repeat: 'works', test: ({ answered }) => answered.right },
        { id: 'normal', repeat: 'start', test: ({ view: v, state: s }) => (s.fault === 'bearing' ? !v.run && v.stands && v.outAt === 0 && !v.trip : v.fine >= 3) },
        { id: 'kept', repeat: 'stop', test: ({ view: v }) => v.trips === 0 && v.bangs === 0 },
        { id: 'goodOrder', must: false, repeat: 'stop', test: ({ harm, refused }) => harm() === 0 && refused() === 0 },
        { id: 'noSpare', must: false, repeat: 'practice', test: ({ accepted, need }) => accepted <= need + 4 },
      ],
    },
  ],
};
export { P as COMPRESSOR, RUNS, STANDS };
