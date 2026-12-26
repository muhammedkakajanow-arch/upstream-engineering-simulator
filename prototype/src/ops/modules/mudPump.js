// Training module "Mud pump" (ROADMAP 1e.6): one triplex pump with its valves, relief valve and three
// hidden faults. ILLUSTRATIVE (Class C): the response is plausible, the numbers are no data of a real
// pump. Rate, displacement and line resistance are those of the prototype model in src/sim/circulation.js.
import { PARAMS } from '../../sim/circulation.js';
import { clamp, follow, keysOf, round, toward } from '../machine.js';

const P = Object.freeze({
  valveTravel: 1.5, // s from closed to open
  flapTravel: 0.7, // s for the flap over the buttons of the control box
  scalePsi: 4000, // end of the gauge scale
  reliefPsi: 3300, // the relief valve opens here: above everything the healthy pump makes with an open line
  climb: 4, // psi per second for each gpm that has nowhere to go
  keep: 0.2, keepPsi: 120, // share of the line pressure that stays trapped after a stop, and the least that stays if there was as much
  zeroPsi: 10, // the needle counts as standing at zero
  starvedGpm: 140, // what a blocked suction line still lets through
  wornShare: 0.72, // delivery of a pump with one leaking discharge valve
  airShare: 0.8, // filling with air in the suction
});
export const PUMP_FAULTS = ['wornDischargeValve', 'blockedSuction', 'airInSuction'];
/** Part that belongs to each fault. */
export const FAULT_PART = { wornDischargeValve: 'valve', blockedSuction: 'strainer', airInSuction: 'joint' };
const INSPECT = ['valve', 'strainer', 'joint'];
const cap = (id) => id[0].toUpperCase() + id.slice(1);

const spinning = (s) => s.running || s.spm > 0;
/**
 * The pump may be opened only when it is stopped, shut off from the standpipe (the other pump delivers into
 * the same line), bled off and shut off from the tank.
 */
const shut = (s) => (spinning(s) ? 'stopFirst' : s.discharge > 0.05 ? 'closeDischargeFirst' : s.bleed < 0.9 || s.psi > P.zeroPsi ? 'bleedFirst' : s.suction > 0.05 ? 'closeSuctionFirst' : null);
const trapped = (flowing) => Math.min(flowing, Math.max(P.keep * flowing, P.keepPsi));

const valve = (name, field) => ({
  ['open' + name]: { when: (s) => (s[field + 'Cmd'] ? 'already' : null), do: (s) => { s[field + 'Cmd'] = 1; } },
  ['close' + name]: { when: (s) => (s[field + 'Cmd'] ? null : 'already'), do: (s) => { s[field + 'Cmd'] = 0; } },
});
const service = (id) => ({
  ['inspect' + cap(id)]: { when: (s) => shut(s) || (s.inspected[id] ? 'alreadyOpen' : null), do: (s) => { s.inspected[id] = FAULT_PART[s.fault] === id ? 'worn' : 'good'; } },
  ['repair' + cap(id)]: {
    when: (s) => shut(s) || (!s.inspected[id] ? 'lookFirst' : s.renewed[id] ? 'alreadyNew' : null),
    do: (s) => { if (FAULT_PART[s.fault] === id) { s.fault = null; if (s.known) s.known = 'healthy'; } s.renewed[id] = true; s.inspected[id] = 'good'; },
  },
});

function step(s, dt) {
  s.clock += dt;
  for (const [v, seconds] of [['suction', P.valveTravel], ['discharge', P.valveTravel], ['bleed', P.valveTravel], ['cover', P.flapTravel]]) s[v] = toward(s[v], s[v + 'Cmd'], dt / seconds);
  s.spm = toward(s.spm, s.running ? s.target : 0, PARAMS.spmRampPerSec * dt);
  s.phase = (s.phase + (s.spm / 60) * dt) % 1; // turns of the crankshaft
  const wander = 0.6 * Math.sin(s.clock * 2.3) + 0.4 * Math.sin(s.clock * 5.9); // never in step with the pump
  const drawn = s.spm * PARAMS.displacementGalPerStroke;
  const supply = s.suction < 0.05 ? 0 : s.suction * (s.fault === 'blockedSuction' ? P.starvedGpm : 5000);
  s.fill = drawn > 0 ? Math.min(1, supply / drawn) : 1;
  if (s.fault === 'airInSuction' && drawn > 0) s.fill *= P.airShare + 0.06 * wander;
  const out = drawn * s.fill * (s.fault === 'wornDischargeValve' ? P.wornShare : 1);

  const open = s.discharge >= 0.5, bled = s.bleed >= 0.5;
  s.lineFlow = 0; s.bleedFlow = 0; s.reliefFlow = 0; s.climbing = false;
  // behind: pressure that stays trapped in the standpipe. A closed discharge valve keeps it there, whatever
  // happens on the pump side, and it comes back when the valve is opened again.
  if (s.relief || bled) {
    if (s.relief) s.reliefFlow = out; else s.bleedFlow = out;
    s.psi = follow(s.psi, 0.1 * out, 0.4, dt);
    if (open) s.behind = 0;
  } else if (open) {
    s.lineFlow = out;
    const flowing = PARAMS.sppCoefficient * out ** 2;
    if (s.running && Math.abs(s.spm - s.target) < 1) s.behind = trapped(flowing);
    s.psi = follow(s.psi, Math.max(flowing, s.running ? 0 : s.behind), 0.5, dt);
  } else if (out > 0) {
    s.climbing = true;
    s.psi += P.climb * out * dt;
    if (s.psi >= P.reliefPsi) { s.relief = true; s.psi = P.reliefPsi; }
  }
  if (s.psi < 0.5) s.psi = 0;
  // the needle: small even pulses of a healthy pump, one deep pulse per turn with a leaking valve
  const turn = Math.sin(2 * Math.PI * s.phase);
  s.swing = s.psi > 40 && s.spm > 0 ? (s.fault === 'wornDischargeValve' ? 0.11 * turn : s.fault === 'airInSuction' ? 0.07 * wander : 0.008 * turn) : 0;
}

function view(s) {
  const turning = s.spm > 0;
  const starved = turning && s.fill < 0.05;
  const air = s.fault === 'airInSuction';
  return {
    suction: round(s.suction, 3), discharge: round(s.discharge, 3), bleed: round(s.bleed, 3),
    suctionOpen: s.suctionCmd === 1, dischargeOpen: s.dischargeCmd === 1, bleedOpen: s.bleedCmd === 1,
    cover: round(s.cover, 3), coverOpen: s.coverCmd === 1,
    running: s.running, target: s.target, spm: round(s.spm, 1),
    strokesFlow: round(s.spm * PARAMS.displacementGalPerStroke, 0), flow: round(s.lineFlow, 0),
    bleedFlow: round(s.bleedFlow, 0), reliefFlow: round(s.reliefFlow, 0),
    psi: round(clamp(s.psi * (1 + s.swing), 0, P.scalePsi), 0), climbing: s.climbing, relief: s.relief,
    pressureKind: s.psi <= P.zeroPsi ? 'none' : !turning ? 'locked' : s.climbing ? 'climbs' : s.fault === 'wornDischargeValve' ? 'beats' : air ? 'jumps' : 'steady',
    sound: !turning ? 'silent' : starved || s.fill < 0.9 ? (air && !starved ? 'uneven' : 'knocks') : 'even',
    suctionKind: s.suction < 0.05 ? 'shut' : !turning ? 'rest' : air ? 'jumps' : s.fill < 0.9 ? 'low' : 'normal',
    starved, knock: turning ? round(clamp((1 - s.fill) * 1.6, 0, 1), 2) : 0,
    steady: s.running && Math.abs(s.spm - s.target) < 0.5,
    onLine: s.running && s.lineFlow > 0 && !s.relief, locked: !turning && s.psi > P.zeroPsi,
    inspected: { ...s.inspected }, renewed: { ...s.renewed }, condition: s.known,
    ...Object.fromEntries(INSPECT.map((id) => [id + 'Look', s.inspected[id] || 'closed'])), // what the learner has seen of each part
  };
}

const machine = {
  id: 'mudPump',
  initial: {
    clock: 0, suction: 0, suctionCmd: 0, discharge: 0, dischargeCmd: 0, bleed: 1, bleedCmd: 1, cover: 0, coverCmd: 0,
    running: false, target: 30, spm: 0, phase: 0, fill: 1, psi: 0, behind: 0, swing: 0, climbing: false,
    lineFlow: 0, bleedFlow: 0, reliefFlow: 0, relief: false, fault: null, inspected: {}, renewed: {},
    known: null, // practice only: the condition that the learner has chosen
  },
  commands: {
    ...valve('Suction', 'suction'), ...valve('Discharge', 'discharge'), ...valve('Bleed', 'bleed'), ...valve('Cover', 'cover'),
    start: { when: (s) => (s.running ? 'running' : null), do: (s) => { s.running = true; } },
    stop: { when: (s) => (s.running ? null : 'standing'), do: (s) => { s.running = false; } },
    rateUp: { when: (s) => (s.target >= PARAMS.spmMax ? 'highest' : null), do: (s) => { s.target += PARAMS.spmStep; } },
    rateDown: { when: (s) => (s.target <= PARAMS.spmStep ? 'lowest' : null), do: (s) => { s.target -= PARAMS.spmStep; } },
    resetRelief: { when: (s) => (!s.relief ? 'reliefShut' : spinning(s) ? 'reliefRunning' : null), do: (s) => { s.relief = false; s.psi = 0; } },
    ...service('valve'), ...service('strainer'), ...service('joint'),
    setCondition: {
      when: (s, arg) => (arg !== 'healthy' && !PUMP_FAULTS.includes(arg) ? 'unknown' : s.known === arg ? 'already' : null),
      do: (s, arg) => { s.known = arg; s.fault = arg === 'healthy' ? null : arg; s.inspected = {}; s.renewed = {}; },
    },
  },
  step, view,
};

function effects(a, b) {
  const opened = INSPECT.find((id) => b.inspected[id] && !a.inspected[id]);
  const renewed = INSPECT.find((id) => b.renewed[id] && !a.renewed[id]);
  const chosen = b.condition !== a.condition && !renewed;
  return keysOf([
    ['suctionOpens', b.suctionOpen && !a.suctionOpen], ['suctionCloses', !b.suctionOpen && a.suctionOpen],
    ['dischargeOpens', b.dischargeOpen && !a.dischargeOpen], ['dischargeCloses', !b.dischargeOpen && a.dischargeOpen],
    ['bleedOpens', b.bleedOpen && !a.bleedOpen], ['bleedCloses', !b.bleedOpen && a.bleedOpen],
    ['coverOpens', b.coverOpen && !a.coverOpen], ['coverCloses', !b.coverOpen && a.coverOpen],
    ['starts', b.running && !a.running], ['stops', !b.running && a.running],
    ['rateUp', b.target > a.target && b.running], ['rateDown', b.target < a.target && b.running],
    ['rateSet', b.target !== a.target && !b.running],
    ['noFilling', b.starved && !a.starved],
    ['knocks', b.sound === 'knocks' && a.sound !== 'knocks' && !b.starved], ['roughNoise', b.sound === 'uneven' && a.sound !== 'uneven'],
    ['knockGone', a.sound === 'knocks' && b.sound === 'even'],
    ['climbs', b.climbing && !a.climbing], ['reliefOpens', b.relief && !a.relief], ['reliefReset', !b.relief && a.relief],
    ['backToTank', b.bleedFlow > 0 && a.bleedFlow === 0], ['delivers', b.flow > 0 && a.flow === 0 && !b.relief],
    ['needleBeats', b.pressureKind === 'beats' && a.pressureKind !== 'beats'],
    ['locked', b.locked && !a.locked && a.spm > 0], ['pressureBack', b.locked && !a.locked && a.spm === 0], ['bledOff', a.locked && !b.locked && !b.running],
    ['partWorn', opened && b.inspected[opened] === 'worn'], ['partGood', opened && b.inspected[opened] === 'good'],
    ['renewedWorn', renewed && a.inspected[renewed] === 'worn'], ['renewedGood', renewed && a.inspected[renewed] === 'good'],
    ['chosenHealthy', chosen && b.condition === 'healthy'], ['chosenWorn', chosen && b.condition === 'wornDischargeValve'],
    ['chosenBlocked', chosen && b.condition === 'blockedSuction'], ['chosenAir', chosen && b.condition === 'airInSuction'],
  ]);
}

// Unwise in the present state: carried out all the same, with the consequence that belongs to it.
const rules = {
  start: (v) => (!v.suctionOpen ? 'startNoSuction' : v.relief ? 'startReliefOpen' : !v.dischargeOpen && !v.bleedOpen ? 'startNoWay' : null),
  closeSuction: (v) => (v.running ? 'starve' : null),
  closeDischarge: (v) => (v.running && !v.bleedOpen && !v.relief ? 'deadEnd' : null),
  closeBleed: (v) => (v.running && !v.dischargeOpen && !v.relief ? 'deadEnd' : null),
  openBleed: (v) => (v.running && v.dischargeOpen ? 'bleedRunning' : null),
};

const hints = {
  suctionShut: { cmd: 'openSuction' }, dischargeShut: { cmd: 'openDischarge' }, bleedOpen: { cmd: 'closeBleed' },
  reliefRunning: { cmd: 'stop', part: 'relief' }, reliefTurning: { part: 'relief' }, reliefOpen: { cmd: 'resetRelief' },
  standing: { cmd: 'start' }, speedingUp: { part: 'gauge' }, valveMoves: {}, tooFast: { cmd: 'rateDown' }, raiseRate: { cmd: 'rateUp' },
  lowerRate: { cmd: 'rateDown' }, slowingDown: { part: 'gauge' }, stillRunning: { cmd: 'stop' }, runsDown: {}, shutDischarge: { cmd: 'closeDischarge' },
  openBleed: { cmd: 'openBleed' }, bleeds: { part: 'gauge' }, shutSuction: { cmd: 'closeSuction' },
};
// What stands in the way before anything else can work. Used by all steps of a lesson.
const reliefHelp = (v) => (!v.relief ? null : v.running ? 'reliefRunning' : v.spm > 0 ? 'reliefTurning' : 'reliefOpen');
const lineHelp = (v) => reliefHelp(v) || (!v.suctionOpen ? 'suctionShut' : !v.dischargeOpen ? 'dischargeShut' : v.bleedOpen ? 'bleedOpen' : v.bleed > 0.4 || v.suction < 0.5 || v.discharge < 0.5 ? 'valveMoves' : null);
const lined = (v) => !lineHelp(v);
/** What is missing until the pump could be opened: the same conditions as `shut`, in the order of the lesson. */
const openHelp = (v) => reliefHelp(v) || (v.running ? 'stillRunning' : v.spm > 0 ? 'runsDown' : v.dischargeOpen ? 'shutDischarge' : v.discharge > 0.05 ? 'valveMoves'
  : !v.bleedOpen ? 'openBleed' : v.bleed < 0.95 || v.psi > P.zeroPsi ? 'bleeds' : v.suctionOpen ? 'shutSuction' : v.suction > 0.05 ? 'valveMoves' : null);
const settled = (v) => v.onLine && v.steady;
const LOW = 40, RAISE = 2 * PARAMS.spmStep;

const serviceControls = (kind) => INSPECT.map((id) => ({ id: kind + cap(id), kind: 'button', cmd: kind + cap(id), field: id + 'Look', words: 'look', part: id === 'valve' ? 'fluid_end' : id === 'strainer' ? 'strainer' : 'suction_line' }));
const LINE = ['suction', 'discharge', 'bleed', 'pump', 'rate', 'resetRelief'];

export const mudPump = {
  id: 'mudPump',
  items: ['hs-mud-pump-1', 'hs-mud-pump-2'],
  parts: ['motor', 'power_end', 'fluid_end', 'suction_line', 'strainer', 'suction_valve', 'discharge_valve', 'dampener', 'gauge', 'relief', 'bleed_valve', 'control_box'],
  machine, effects, rules, hints,
  controls: [
    { id: 'suction', kind: 'toggle', on: 'openSuction', off: 'closeSuction', field: 'suctionOpen', words: 'valve', part: 'suction_valve' },
    { id: 'discharge', kind: 'toggle', on: 'openDischarge', off: 'closeDischarge', field: 'dischargeOpen', words: 'valve', part: 'discharge_valve' },
    { id: 'bleed', kind: 'toggle', on: 'openBleed', off: 'closeBleed', field: 'bleedOpen', words: 'valve', part: 'bleed_valve' },
    { id: 'pump', kind: 'toggle', on: 'start', off: 'stop', field: 'running', words: 'motor', part: 'motor' },
    { id: 'rate', kind: 'stepper', down: 'rateDown', up: 'rateUp', field: 'target', readout: 'spm', part: 'motor' },
    { id: 'resetRelief', kind: 'button', cmd: 'resetRelief', field: 'relief', words: 'relief', part: 'relief' },
    { id: 'cover', kind: 'toggle', on: 'openCover', off: 'closeCover', field: 'coverOpen', words: 'cover', part: 'control_box', hands: true },
    ...serviceControls('inspect').map((c) => ({ ...c, modes: ['practice', 'assess'] })), ...serviceControls('repair').map((c) => ({ ...c, modes: ['practice', 'assess'] })),
    { id: 'condition', kind: 'select', cmd: 'setCondition', field: 'condition', part: 'fluid_end', modes: ['practice'], positions: ['healthy', ...PUMP_FAULTS].map((id) => ({ id, arg: id })) },
  ],
  readouts: [
    { id: 'spm', max: PARAMS.spmMax, digits: 0 },
    { id: 'strokesFlow', max: PARAMS.spmMax * PARAMS.displacementGalPerStroke }, { id: 'flow', max: PARAMS.spmMax * PARAMS.displacementGalPerStroke },
    { id: 'psi', max: P.scalePsi }, { id: 'pressureKind', words: 'pressure' }, { id: 'suctionKind', words: 'suction' }, { id: 'sound', words: 'sound' },
  ],
  /**
   * moves   suction_valve, discharge_valve, bleed_valve, cover 0 closed .. 1 open; relief, lamp 0 | 1; rate 0..1; needle 0..1 of the
   *         gauge scale; drive strokes per minute (one stroke = one turn of the crankshaft here)
   * effects reliefFlow, bleedFlow 0..1 mud running back to the tank; knock 0..1; lineFlow 0..1; opened: id of the
   *         inspected parts (valve, strainer, joint) -> 'good' | 'worn'
   */
  scene(v) {
    const full = PARAMS.spmMax * PARAMS.displacementGalPerStroke;
    return {
      moves: { suction_valve: v.suction, discharge_valve: v.discharge, bleed_valve: v.bleed, relief: v.relief ? 1 : 0, needle: round(v.psi / P.scalePsi, 3), drive: v.spm, cover: v.cover, lamp: v.running ? 1 : 0, rate: round(v.spm / PARAMS.spmMax, 3) },
      effects: { reliefFlow: round(v.reliefFlow / full, 3), bleedFlow: round(v.bleedFlow / full, 3), knock: v.knock, lineFlow: round(v.flow / full, 3), opened: v.inspected },
    };
  },
  lessons: [
    {
      id: 'works', mode: 'learn', controls: LINE,
      steps: [
        { id: 'suction', part: 'suction_valve', demo: [['openSuction']] },
        { id: 'way', part: 'discharge_valve', demo: [['openDischarge'], 1, ['closeBleed']] },
        { id: 'drive', part: 'power_end', demo: [1, ['start'], (v) => v.steady] },
        { id: 'fluidEnd', part: 'fluid_end' },
        { id: 'gauge', part: 'gauge', demo: [1, ['rateUp'], 2, ['rateUp'], (v) => v.steady, 2] },
        { id: 'dampener', part: 'dampener' },
        { id: 'relief', part: 'relief', demo: [2, ['closeDischarge'], (v) => v.relief, 2, ['stop'], (v) => v.spm === 0] },
        { id: 'bleed', part: 'bleed_valve', demo: [1, ['resetRelief'], 1, ['openBleed'], 2, ['closeSuction']] },
      ],
    },
    {
      id: 'bringOnLine', mode: 'guided', controls: LINE, start: { target: 30 },
      steps: [
        { id: 'fill', part: 'suction_valve', goal: (v) => v.suction > 0.95, help: (v) => reliefHelp(v) || (v.suctionOpen ? 'valveMoves' : 'suctionShut') },
        { id: 'way', part: 'discharge_valve', goal: (v) => v.discharge > 0.95 && v.suctionOpen, help: (v) => reliefHelp(v) || (!v.suctionOpen ? 'suctionShut' : v.dischargeOpen ? 'valveMoves' : 'dischargeShut') },
        { id: 'noBleed', part: 'bleed_valve', goal: (v) => lined(v) && v.bleed < 0.05, help: lineHelp },
        {
          id: 'start', part: 'motor', hold: 2, goal: (v) => lined(v) && settled(v) && v.target <= LOW,
          help: (v) => lineHelp(v) || (v.target > LOW ? 'tooFast' : !v.running ? 'standing' : 'speedingUp'),
        },
        {
          id: 'raise', part: 'gauge', hold: 3, mem: (v) => ({ need: Math.min(PARAMS.spmMax, v.target + RAISE) }), goal: (v, { mem }) => lined(v) && settled(v) && v.target >= mem.need,
          help: (v, { mem }) => lineHelp(v) || (!v.running ? 'standing' : v.target < mem.need ? 'raiseRate' : 'speedingUp'),
        },
      ],
    },
    {
      id: 'stopBleed', mode: 'guided', controls: LINE, warm: 10,
      start: { suction: 1, suctionCmd: 1, discharge: 1, dischargeCmd: 1, bleed: 0, bleedCmd: 0, running: true, target: 60, spm: 60 },
      steps: [
        {
          id: 'slow', part: 'motor', goal: (v) => (v.running ? v.target <= LOW && v.steady : v.spm === 0), // stopped at once: also possible
          help: (v) => (v.running && v.target > LOW ? 'lowerRate' : 'slowingDown'),
        },
        { id: 'stop', part: 'motor', goal: (v) => !v.running && v.spm === 0 && !v.relief, help: (v) => reliefHelp(v) || (v.running ? 'stillRunning' : 'runsDown') },
        { id: 'isolate', part: 'discharge_valve', goal: (v) => !v.running && v.spm === 0 && v.discharge < 0.05, help: openHelp },
        { id: 'bleed', part: 'bleed_valve', goal: (v) => !v.running && v.spm === 0 && v.discharge < 0.05 && v.bleed > 0.95 && v.psi <= P.zeroPsi, help: openHelp },
        { id: 'shutSuction', part: 'suction_valve', goal: (v) => !openHelp(v), help: openHelp },
      ],
    },
    { id: 'practice', mode: 'practice', start: { known: 'healthy' }, discover: ['reliefOpens', 'noFilling', 'backToTank', 'locked', 'knockGone', 'needleBeats'] },
    {
      id: 'onLine', mode: 'assess', controls: LINE,
      start(rng) {
        let s = 1, d = 1, b = 0;
        while (s === 1 && d === 1 && b === 0) { s = rng() < 0.5 ? 1 : 0; d = rng() < 0.5 ? 1 : 0; b = rng() < 0.5 ? 1 : 0; }
        return { suction: s, suctionCmd: s, discharge: d, dischargeCmd: d, bleed: b, bleedCmd: b, relief: rng() < 0.3, target: 30 + 10 * Math.floor(rng() * 4) };
      },
      need: (v) => (v.suctionOpen ? 0 : 1) + (v.dischargeOpen ? 0 : 1) + (v.bleedOpen ? 1 : 0) + (v.relief ? 1 : 0) + 1,
      criteria: [
        { id: 'online', repeat: 'bringOnLine', test: ({ view: v }) => settled(v) && lined(v) },
        { id: 'noRelief', repeat: 'bringOnLine', test: ({ seen }) => !seen('reliefOpens') },
        { id: 'alwaysFilled', repeat: 'works', test: ({ seen }) => !seen('noFilling') },
        { id: 'goodOrder', must: false, repeat: 'bringOnLine', test: ({ harm }) => harm() === 0 },
        { id: 'noSpare', must: false, repeat: 'practice', test: ({ accepted, need, refused }) => accepted <= need + 2 && refused() === 0 },
      ],
    },
    {
      id: 'whatIsWrong', mode: 'assess', warm: 12,
      start: (rng) => ({
        suction: 1, suctionCmd: 1, discharge: 1, dischargeCmd: 1, bleed: 0, bleedCmd: 0, running: true,
        target: 60 + 10 * Math.floor(rng() * 3), spm: 60, fault: PUMP_FAULTS[Math.floor(rng() * PUMP_FAULTS.length)],
      }),
      question: { kind: 'one', options: PUMP_FAULTS, truth: (s) => s.fault },
      criteria: [
        { id: 'cause', repeat: 'practice', test: ({ answered }) => answered.right },
        { id: 'safeOpening', repeat: 'stopBleed', test: ({ refused }) => !['stopFirst', 'closeDischargeFirst', 'bleedFirst', 'closeSuctionFirst'].some((k) => refused(k)) },
        { id: 'repaired', repeat: 'practice', test: ({ state }) => state.fault === null },
        { id: 'backOnLine', repeat: 'bringOnLine', test: ({ view: v }) => settled(v) && lined(v) && v.sound === 'even' },
        { id: 'oneOpened', must: false, repeat: 'practice', test: ({ view: v, truth }) => Object.keys(v.inspected).join() === FAULT_PART[truth] },
        { id: 'goodOrder', must: false, repeat: 'stopBleed', test: ({ harm, seen, refused }) => harm() === 0 && !seen('reliefOpens') && refused() === 0 },
      ],
    },
  ],
};
