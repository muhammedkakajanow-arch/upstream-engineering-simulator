// Training module "Circulation" (ROADMAP 1e.6): the whole mud loop on its instruments, with five
// anomalies to recognise. ILLUSTRATIVE (Class C). Without an anomaly the loop answers exactly like the
// prototype model src/sim/circulation.js (test/ops.models.test.js compares them); the anomalies are
// plausible changes of its flows and of its resistance. Recognition only: no well control procedure.
import { PARAMS } from '../../sim/circulation.js';
import { clamp, keysOf, round, toward } from '../machine.js';

const P = Object.freeze({
  valveTravel: 1.5, scalePsi: 4000, reliefPsi: 3300, climb: 4, // as in the mud pump module
  growSeconds: 12, // an anomaly develops over this time
  lossShare: 0.4, influxGpm: 90, washoutShare: 0.4, restrictShare: 0.6, pumpShare: 0.3,
  floodSeconds: 8, floodShare: 0.35, // a shaker that stands: time until mud runs over, share that is lost
});
export const ANOMALIES = ['losses', 'influx', 'washout', 'restriction', 'pumpFault'];
const NEAR = 0.03; // two flows count as equal within this share of the larger one (as in consoleTask.js)

export const CIRCULATION_STATE = {
  clock: 0, pumpOn: false, targetSpm: 60, spm: 0, flowInGpm: 0, flowOutGpm: 0, sppPsi: 0, pitBbl: PARAMS.initialPitBbl, strokes: 0,
  valve: 1, valveCmd: 1, relief: false, climbing: false, shaker: true, flood: 0, lost: 0, net: 0, restFor: 0,
  anomaly: null, onset: 0, grow: 0, known: null, reported: false,
};

export function stepCirculation(s, dt) {
  s.clock += dt;
  s.valve = toward(s.valve, s.valveCmd, dt / P.valveTravel);
  s.grow = s.anomaly && s.clock >= s.onset ? toward(s.grow, 1, dt / P.growSeconds) : 0;
  const by = (id, share) => (s.anomaly === id ? share * s.grow : 0);

  s.spm = toward(s.spm, s.pumpOn ? s.targetSpm : 0, PARAMS.spmRampPerSec * dt);
  if (s.spm < 1e-9) s.spm = 0;
  s.strokes += (s.spm / 60) * dt;
  const delivered = s.spm * PARAMS.displacementGalPerStroke * (1 - by('pumpFault', P.pumpShare));
  const open = s.valve >= 0.5;
  s.flowInGpm = open && !s.relief ? delivered : 0;
  s.climbing = false;
  if (s.relief) s.sppPsi = toward(s.sppPsi, 0, 6000 * dt);
  else if (open) s.sppPsi = PARAMS.sppCoefficient * (1 - by('washout', P.washoutShare) + by('restriction', P.restrictShare)) * s.flowInGpm ** 2;
  else if (delivered > 0) {
    s.climbing = true;
    s.sppPsi += P.climb * delivered * dt;
    if (s.sppPsi >= P.reliefPsi) s.relief = true;
  }

  const back = s.flowInGpm * (1 - by('losses', P.lossShare)) + by('influx', P.influxGpm);
  s.flowOutGpm += (dt / (PARAMS.returnLagSec + dt)) * (back - s.flowOutGpm);
  if (s.flowOutGpm < 1e-6) s.flowOutGpm = 0;

  s.flood = !s.shaker && s.flowOutGpm > 20 ? toward(s.flood, 1, dt / P.floodSeconds) : toward(s.flood, 0, dt / 2);
  const over = s.flood >= 1 ? P.floodShare * s.flowOutGpm : 0;
  s.net = s.flowOutGpm - over - s.flowInGpm;
  s.pitBbl = Math.max(0, s.pitBbl + (s.net / 60 * dt) / PARAMS.galPerBbl);
  s.lost += (over / 60 * dt) / PARAMS.galPerBbl;
  s.restFor = !s.pumpOn && s.spm === 0 ? s.restFor + dt : 0;
}

export function viewCirculation(s) {
  const max = Math.max(s.flowInGpm, s.flowOutGpm);
  const running = s.pumpOn && Math.abs(s.spm - s.targetSpm) < 0.5;
  const equal = Math.abs(s.flowInGpm - s.flowOutGpm) <= NEAR * max;
  return {
    pumpOn: s.pumpOn, targetSpm: s.targetSpm, spm: round(s.spm, 1), flowInGpm: round(s.flowInGpm), flowOutGpm: round(s.flowOutGpm),
    sppPsi: round(s.sppPsi), pitBbl: round(s.pitBbl, 1), strokes: Math.floor(s.strokes),
    valve: round(s.valve, 3), valveOpen: s.valveCmd === 1, relief: s.relief, climbing: s.climbing,
    shakerOn: s.shaker, flood: round(s.flood, 2), over: s.flood >= 1 && s.flowOutGpm > 0,
    pitTrend: Math.abs(s.net) < 8 ? 0 : Math.sign(s.net),
    atRate: running && s.spm > 0, settled: running && s.flowInGpm > 0 && equal,
    // long after a normal stop the return would have died away
    restFlow: s.restFor > 10 && s.flowOutGpm > 60, reported: s.reported, chosen: s.known,
  };
}

const spinning = (s) => s.pumpOn || s.spm > 0;
export const circulationCommands = {
  start: { when: (s) => (s.pumpOn ? 'running' : null), do: (s) => { s.pumpOn = true; } },
  stop: { when: (s) => (s.pumpOn ? null : 'standing'), do: (s) => { s.pumpOn = false; } },
  spmUp: { when: (s) => (s.targetSpm >= PARAMS.spmMax ? 'highest' : null), do: (s) => { s.targetSpm += PARAMS.spmStep; } },
  spmDown: { when: (s) => (s.targetSpm <= PARAMS.spmStep ? 'lowest' : null), do: (s) => { s.targetSpm -= PARAMS.spmStep; } },
  openValve: { when: (s) => (s.valveCmd ? 'already' : null), do: (s) => { s.valveCmd = 1; } },
  closeValve: { when: (s) => (s.valveCmd ? null : 'already'), do: (s) => { s.valveCmd = 0; } },
  shakerOn: { when: (s) => (s.shaker ? 'already' : null), do: (s) => { s.shaker = true; } },
  shakerOff: { when: (s) => (s.shaker ? null : 'already'), do: (s) => { s.shaker = false; } },
  resetRelief: { when: (s) => (!s.relief ? 'reliefShut' : spinning(s) ? 'reliefRunning' : null), do: (s) => { s.relief = false; s.sppPsi = 0; } },
};

const machine = {
  id: 'circulation',
  initial: CIRCULATION_STATE,
  commands: {
    ...circulationCommands,
    report: { when: (s) => (s.reported ? 'reported' : null), do: (s) => { s.reported = true; } },
    setAnomaly: {
      when: (s, arg) => (arg !== 'none' && !ANOMALIES.includes(arg) ? 'unknown' : s.known === arg ? 'already' : null),
      do: (s, arg) => { s.known = arg; s.anomaly = arg === 'none' ? null : arg; s.onset = s.clock; s.grow = 0; },
    },
  },
  step: stepCirculation, view: viewCirculation,
};

const NAMES = { none: 'chosenNone', losses: 'chosenLosses', influx: 'chosenInflux', washout: 'chosenWashout', restriction: 'chosenRestriction', pumpFault: 'chosenPumpFault' };
export function circulationEffects(a, b) {
  const chosen = b.chosen !== a.chosen;
  const lags = (v) => v.atRate && v.flowInGpm - v.flowOutGpm > 0.1 * v.flowInGpm;
  const list = keysOf([
    ['starts', b.pumpOn && !a.pumpOn], ['stops', !b.pumpOn && a.pumpOn],
    ['rateUp', b.targetSpm > a.targetSpm && b.pumpOn], ['rateDown', b.targetSpm < a.targetSpm && b.pumpOn], ['rateSet', b.targetSpm !== a.targetSpm && !b.pumpOn],
    ['valveOpens', b.valveOpen && !a.valveOpen], ['valveCloses', !b.valveOpen && a.valveOpen],
    ['shakerStarts', b.shakerOn && !a.shakerOn], ['shakerStops', !b.shakerOn && a.shakerOn],
    ['climbs', b.climbing && !a.climbing], ['reliefOpens', b.relief && !a.relief], ['reliefReset', !b.relief && a.relief],
    ['lags', lags(b) && !a.atRate], ['settles', b.settled && !a.settled && b.atRate && a.atRate],
    ['runsOver', b.over && !a.over], ['runsDry', a.flowOutGpm > 8 && b.flowOutGpm <= 8 && !b.pumpOn], ['restFlow', b.restFlow && !a.restFlow],
    ['reported', b.reported && !a.reported],
  ]);
  return chosen ? [...list, NAMES[b.chosen]] : list;
}

export const circulationRules = {
  start: (v) => (!v.valveOpen ? 'startNoWay' : v.relief ? 'startReliefOpen' : !v.shakerOn ? 'startNoShaker' : null),
  closeValve: (v) => (v.pumpOn && !v.relief ? 'deadEnd' : null),
  shakerOff: (v) => (v.flowOutGpm > 20 ? 'shakerNeeded' : null),
};
export const circulationHints = {
  shakerStands: { cmd: 'shakerOn' }, valveShut: { cmd: 'openValve' }, valveMoves: {}, reliefRunning: { cmd: 'stop', part: 'pump' }, reliefTurning: {}, reliefOpen: { cmd: 'resetRelief' },
  pumpsStand: { cmd: 'start' }, speedingUp: { part: 'gauge' }, waitReturn: { part: 'flowline' }, raiseRate: { cmd: 'spmUp' },
};
/** What stands in the way of a steady loop, or null. */
export const loopHelp = (v) => (v.relief ? (v.pumpOn ? 'reliefRunning' : v.spm > 0 ? 'reliefTurning' : 'reliefOpen')
  : !v.shakerOn ? 'shakerStands' : !v.valveOpen ? 'valveShut' : v.valve < 0.5 ? 'valveMoves' : !v.pumpOn ? 'pumpsStand' : !v.atRate ? 'speedingUp' : null);
const ready = (v) => !loopHelp(v);

export const circulationControls = [
  { id: 'pumps', kind: 'toggle', on: 'start', off: 'stop', field: 'pumpOn', words: 'motors', part: 'pump' },
  { id: 'rate', kind: 'stepper', down: 'spmDown', up: 'spmUp', field: 'targetSpm', readout: 'spm', part: 'pump' },
  { id: 'valve', kind: 'toggle', on: 'openValve', off: 'closeValve', field: 'valveOpen', words: 'valve', part: 'standpipe_valve' },
  { id: 'shaker', kind: 'toggle', on: 'shakerOn', off: 'shakerOff', field: 'shakerOn', words: 'motor', part: 'shaker' },
  { id: 'resetRelief', kind: 'button', cmd: 'resetRelief', field: 'relief', words: 'relief', part: 'relief' },
];
export const circulationReadouts = [
  { id: 'spm', max: PARAMS.spmMax },
  { id: 'sppPsi', max: P.scalePsi },
  { id: 'flowInGpm', max: PARAMS.spmMax * PARAMS.displacementGalPerStroke }, { id: 'flowOutGpm', max: PARAMS.spmMax * PARAMS.displacementGalPerStroke },
  { id: 'pitBbl', max: 2 * PARAMS.initialPitBbl, digits: 1, trend: 'pitTrend' },
];
export function circulationScene(v) {
  const full = PARAMS.spmMax * PARAMS.displacementGalPerStroke;
  return {
    moves: { standpipe_valve: v.valve, needle: round(clamp(v.sppPsi / P.scalePsi, 0, 1), 3), drive: v.spm, shaker: v.shakerOn ? 1 : 0, relief: v.relief ? 1 : 0, pump_knob: round(v.targetSpm / PARAMS.spmMax, 3), pump_lamp: v.pumpOn ? 1 : 0 },
    effects: { flowIn: round(v.flowInGpm / full, 3), flowOut: round(v.flowOutGpm / full, 3), pit: round(clamp(v.pitBbl / (2 * PARAMS.initialPitBbl), 0, 1), 4), overflow: v.over ? 1 : 0 },
  };
}

const NO_CHANGE = ['pumps', 'rate', 'valve', 'shaker', 'resetRelief'];
export const circulation = {
  id: 'circulation',
  items: ['hs-standpipe', 'hs-flowline', 'hs-drill-string', 'hs-annulus'],
  parts: ['tanks', 'pump', 'relief', 'standpipe', 'standpipe_valve', 'gauge', 'drill_string', 'annulus', 'flowline', 'shaker'],
  machine, effects: circulationEffects, rules: circulationRules, hints: circulationHints,
  controls: [
    ...circulationControls,
    { id: 'report', kind: 'button', cmd: 'report', field: 'reported', words: 'report', part: null, modes: ['practice', 'assess'] },
    { id: 'anomaly', kind: 'select', cmd: 'setAnomaly', field: 'chosen', part: null, modes: ['practice'], positions: ['none', ...ANOMALIES].map((id) => ({ id, arg: id })) },
  ],
  readouts: circulationReadouts,
  /**
   * moves   standpipe_valve 0 closed .. 1 open; needle 0..1 of the gauge scale; drive strokes per minute;
   *         shaker 0 | 1 (motor runs); relief 0 | 1
   * effects flowIn, flowOut 0..1 of the largest flow; pit 0..1 filling of the tanks; overflow 0 | 1 (mud runs off the shaker)
   */
  scene: circulationScene,
  lessons: [
    {
      id: 'reading', mode: 'learn', controls: NO_CHANGE, start: { targetSpm: 50 },
      steps: [
        { id: 'tanks', part: 'tanks' },
        { id: 'pump', part: 'pump', demo: [1, ['start'], (v) => v.atRate] },
        { id: 'pressure', part: 'gauge', demo: [1, ['spmUp'], ['spmUp'], (v) => v.atRate, 2] },
        { id: 'way', part: 'drill_string' },
        { id: 'return', part: 'flowline', demo: [(v) => v.settled] },
        { id: 'losses', part: 'tanks', demo: [['setAnomaly', 'losses'], 20] },
        { id: 'influx', part: 'flowline', demo: [['setAnomaly', 'none'], 6, ['setAnomaly', 'influx'], 16, ['stop'], (v) => v.restFlow] },
        { id: 'pressureFalls', part: 'gauge', demo: [['setAnomaly', 'none'], ['start'], (v) => v.settled, ['setAnomaly', 'washout'], 14] },
        { id: 'pressureRises', part: 'gauge', demo: [['setAnomaly', 'none'], 3, ['setAnomaly', 'restriction'], 14] },
      ],
    },
    {
      id: 'settle', mode: 'guided', controls: NO_CHANGE, start: { targetSpm: 40, valve: 0, valveCmd: 0, shaker: false },
      steps: [
        { id: 'shaker', part: 'shaker', goal: (v) => v.shakerOn, help: () => 'shakerStands' },
        { id: 'valve', part: 'standpipe_valve', goal: (v) => v.valve > 0.95 && !v.relief, help: (v) => (v.relief ? loopHelp(v) : v.valveOpen ? 'valveMoves' : 'valveShut') },
        { id: 'start', part: 'pump', goal: ready, help: loopHelp },
        { id: 'wait', part: 'flowline', hold: 3, goal: (v) => ready(v) && v.settled, help: (v) => loopHelp(v) || 'waitReturn' },
        {
          id: 'raise', part: 'gauge', mem: (v) => ({ need: Math.min(PARAMS.spmMax, v.targetSpm + 2 * PARAMS.spmStep) }), goal: (v, { mem }) => ready(v) && v.targetSpm >= mem.need,
          help: (v, { mem }) => (loopHelp(v) && loopHelp(v) !== 'speedingUp' ? loopHelp(v) : v.targetSpm < mem.need ? 'raiseRate' : 'speedingUp'),
        },
        { id: 'waitAgain', part: 'flowline', hold: 3, goal: (v) => ready(v) && v.settled, help: (v) => loopHelp(v) || 'waitReturn' },
      ],
    },
    { id: 'practice', mode: 'practice', start: { known: 'none' }, discover: ['lags', 'settles', 'runsOver', 'reliefOpens', 'restFlow', 'runsDry'] },
    {
      id: 'whatChanged', mode: 'assess', warm: 45, compare: true, controls: [...NO_CHANGE, 'report'],
      start: (rng) => {
        const targetSpm = 50 + 10 * Math.floor(rng() * 4);
        return { pumpOn: true, targetSpm, spm: targetSpm, anomaly: ANOMALIES[Math.floor(rng() * ANOMALIES.length)], onset: 45 + 10 + Math.floor(rng() * 12) };
      },
      question: { kind: 'one', options: ANOMALIES, truth: (s) => s.anomaly, ready: (s) => s.grow > 0.25 },
      criteria: [
        { id: 'cause', repeat: 'practice', test: ({ answered }) => answered.right },
        { id: 'waited', repeat: 'reading', test: ({ answered }) => answered.ready },
        { id: 'stopReport', repeat: 'reading', test: ({ truth, view: v }) => v.reported && (truth !== 'influx' || !v.pumpOn) },
        { id: 'loopKept', repeat: 'settle', test: ({ harm, seen }) => harm() === 0 && !seen('reliefOpens', 'runsOver') },
        { id: 'noSpare', must: false, repeat: 'practice', test: ({ accepted, refused }) => accepted <= 4 && refused() === 0 },
      ],
    },
  ],
};
