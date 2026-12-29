// Training module "Alarm and fire water" (ROADMAP 1h.7f): the operator in the control room of the platform, when oil leaks
// at an export pump. ILLUSTRATIVE (Class C): gas, pressure, warmth and fire are shares of a scale in this model; everything
// goes many times faster than on a platform, and no emergency plan of a real platform is shown.
//
// The idea of the module: one detector warns, two of them are believed and set off the alarm, the shutdown and the water by
// themselves. Water cools and holds the fire of the oil on the deck down; it ends when nothing feeds it any more. And what
// should have happened by itself is worth a second look.
import { clamp, follow, keysOf, round, smooth, toward } from '../machine.js';

const P = Object.freeze({
  travel: 1.2, seep: 0.09, draws: 0.18, relief: 0.9, rest: 0.09, // seconds of a valve; what comes through shut valves; what the leak and the relief take away, per second; the pressure at which nothing runs out
  spread: 5, clears: 4, seen: 0.4, burnt: 0.3, // seconds of the gas on its way; share at which a detector is alarmed; how much gas a fire leaves over
  feed: 0.08, burn: 0.02, wash: 0.03, dies: 0.015, // oil on the deck per second: leaked, burnt, washed away by the water; a fire with less than that in front of it dies
  spark: 14, flames: [0.12, 0.22, 0.35],
  cool: 0.25, near: 0.95, shelter: 0.65, heatTime: 6, hot: 0.7, held: 0.5, // warmth of the pump beside the fire
  take: 0.75, ringTime: 1.4, low: 0.75, patience: 0.8, spin: 1.3, // the ring of fire water sags when the nozzles open; below `low` the pump starts by itself
  dirty: 0.55, empty: 0.1, sagging: 0.95,
  first: 2, pause: 6, quiet: 3,
});
const NEAR = [0.95, 0.7, 0.5];
/** One detector stands in the cloud, the wind keeps it away from the others. */
const away = (k) => [0, 1, 2].map((i) => (i === k ? 0.85 : i === (k + 1) % 3 ? 0.2 : 0.06));
const gasAt = (s, i) => (s.fault === 'dirt' && i === 1 ? P.dirty : clamp(s.gas * s.shares[i], 0, 1));
const gasVotes = (s) => s.shares.filter((_, i) => gasAt(s, i) >= P.seen).length;
const fireVotes = (s) => P.flames.filter((x) => s.fire >= x).length;
const wetOf = (s) => s.waterAt * smooth(s.ring, 0.25, 0.85);
/** Is there something to get people away from? One detector alone is only believed when the pressure says the same. */
const danger = (s) => s.lit === 1 || gasVotes(s) >= 2 || (gasVotes(s) === 1 && s.p < P.sagging && s.p > P.empty);

function step(s, dt) {
  happens(s, dt);
  s.valve = toward(s.valve, s.plant, dt / P.travel);
  s.ventAt = toward(s.ventAt, s.vent, dt / P.travel);
  s.waterAt = toward(s.waterAt, s.water, dt / P.travel);
  // the pressure in the pipes of the pumps
  s.p += dt * ((s.valve + P.seep * (1 - s.valve)) * (1 - s.p) - (P.draws * s.hole + P.relief * s.ventAt) * s.p);
  const leaks = (s.hole * Math.max(0, s.p - P.rest)) / (1 - P.rest); // the little that is left does not run out any more
  s.gas = follow(s.gas, leaks * (s.lit ? P.burnt : 1), leaks > s.gas ? P.spread : P.clears, dt);
  s.pool = clamp(s.pool + dt * (P.feed * leaks - (s.lit ? P.burn : 0) - P.wash * wetOf(s)), 0, 1);
  if (s.lit && s.pool <= 0.02 && P.feed * leaks < P.dies) s.lit = 0;
  s.fire = follow(s.fire, s.lit ? (0.2 + 0.8 * smooth(s.pool, 0, 0.6)) * (1 - P.held * wetOf(s)) : 0, s.lit ? 2 : 0.8, dt);
  if (!s.lit && s.fire < 0.01) s.fire = 0;
  s.heat = follow(s.heat, P.cool + P.near * s.fire * (1 - P.shelter * wetOf(s)), P.heatTime, dt);
  // the ring of fire water: small pumps keep it full, the fire pump keeps it up when the nozzles take from it
  s.speed = follow(s.speed, s.run, P.spin, dt);
  if (Math.abs(s.speed - s.run) < 0.004) s.speed = s.run;
  s.ring = follow(s.ring, 1 - P.take * s.waterAt * (1 - 0.9 * s.speed) + 0.06 * s.speed * (1 - s.waterAt), P.ringTime, dt);
  s.sags = s.ring < P.low && !s.run ? s.sags + dt : 0;
  if (s.sags > P.patience && s.fault !== 'pump') { s.run = 1; s.runAuto = 1; s.sags = 0; }
  watches(s);
  const over = !danger(s) && !s.lit && s.hole > 0 && s.p < P.empty && !s.plant, kept = s.fault === 'dirt' && s.plant && s.p > P.sagging;
  if (danger(s) && s.siren) s.told = 1;
  s.fine = over || kept ? Math.min(60, s.fine + dt) : 0;
  s.n += dt;
}

/** What the detectors set off by themselves. */
function watches(s) {
  const gas = gasVotes(s), fire = fireVotes(s), level = Math.min(2, Math.max(gas, fire));
  if (level > s.latched) {
    s.latched = level; s.buzzer = 1;
    if (level === 2) { s.siren = 1; s.plant = 0; s.told = 1; }
  }
  if (fire >= 2 && !s.fired) { s.fired = 1; s.buzzer = 1; s.siren = 1; s.plant = 0; s.told = 1; if (s.fault !== 'water' && !s.water) { s.water = 1; s.waterAuto = 1; } }
}

/**
 * When something goes wrong in this lesson: once, or in practice again and again with something else: a leak that one detector
 * sees; one that catches fire; a fire without the pump; a dirty detector; a leak that two detectors see.
 */
function happens(s, dt) {
  if (!s.plan) return;
  s.clock += dt;
  if (s.plan !== 'rounds') { if (!s.hole && s.clock >= P.first) s.hole = 1; if (s.plan === 'fire' && s.clock >= P.spark && s.clock - dt < P.spark && s.pool > 0.1) s.lit = 1; return; }
  const kind = s.round % 5, trouble = s.hole > 0 || s.fault === 'dirt';
  if (!trouble) {
    if (!s.plant) { if (s.clock > P.pause && !s.siren && !s.buzzer) again(s); return; } // stopped without a reason
    if (s.clock < P.pause) return;
    Object.assign(s, { clock: 0, shares: kind === 0 ? away(0) : NEAR, hole: kind === 3 ? 0 : kind === 0 ? 0.8 : 1, fault: kind === 3 ? 'dirt' : kind === 2 ? 'pump' : null });
    return;
  }
  if ((kind === 1 || kind === 2) && s.clock >= P.spark && s.clock - dt < P.spark && s.pool > 0.1) s.lit = 1;
  const done = s.fault === 'dirt' ? !s.buzzer && s.plant : !danger(s) && s.p < P.empty && !s.siren && !s.latched && !s.water && !s.run;
  s.still = done ? s.still + dt : 0;
  if (s.still > (s.fault === 'dirt' ? P.pause : P.quiet)) { s.round += 1; again(s); }
}
/** The place has been repaired or cleaned; the pumps work again. */
function again(s) { Object.assign(s, { hole: 0, pool: 0, lit: 0, fault: null, vent: 0, plant: 1, clock: 0, still: 0, latched: 0, fired: 0, repairs: s.repairs + 1 }); }

function view(s) {
  const share = (x) => round(100 * x), gas = gasVotes(s), fire = fireVotes(s), v = {
    votesGas: gas, votesFire: fire, votes: Math.max(gas, fire), latched: s.latched, kept: s.latched > 0, believed: s.latched === 2, buzzer: s.buzzer === 1, siren: s.siren === 1, told: s.told === 1, danger: danger(s),
    plantOn: s.plant === 1, valve: round(s.valve, 3), pressure: round(s.p, 3), pressurePercent: share(s.p), sagging: s.p < P.sagging, relieved: s.p < P.empty, ventOpen: s.vent === 1, vent: round(s.ventAt, 3),
    burning: s.lit === 1, fire: round(s.fire, 3), pool: round(s.pool, 3), gas: round(s.gas, 3), heat: share(s.heat), hot: s.heat >= P.hot, warm: s.heat > 0.4,
    ring: round(s.ring, 3), ringPercent: share(s.ring), ringLow: s.ring < P.low, pumpOn: s.run === 1, speed: round(s.speed, 3), pumpAuto: s.runAuto === 1, waterOpen: s.water === 1, waterAt: round(s.waterAt, 3), waterAuto: s.waterAuto === 1, wet: round(wetOf(s), 3),
    repairs: s.repairs, fine: round(s.fine, 1),
    alarm: s.lit || fire ? 'fire' : gas >= 2 ? 'gas' : gas === 1 ? 'one' : s.latched ? 'was' : 'none', plant: s.plant ? 'works' : s.p < P.empty ? 'empty' : 'stopped', pump: s.run ? (s.speed > 0.95 ? 'runs' : 'starts') : s.speed > 0.05 ? 'stops' : 'waits',
  };
  for (let i = 0; i < 3; i++) Object.assign(v, { ['gas' + (i + 1)]: share(gasAt(s, i)), ['alarmed' + (i + 1)]: gasAt(s, i) >= P.seen, ['flame' + (i + 1)]: s.fire >= P.flames[i] });
  return v;
}

const machine = {
  id: 'safety',
  initial: {
    plant: 1, valve: 1, p: 1, vent: 0, ventAt: 0, hole: 0, gas: 0, shares: NEAR, pool: 0, lit: 0, fire: 0, heat: P.cool, latched: 0, fired: 0, buzzer: 0, siren: 0, told: 0,
    ring: 1, sags: 0, run: 0, runAuto: 0, speed: 0, water: 0, waterAuto: 0, waterAt: 0, plan: null, clock: 0, still: 0, round: 0, repairs: 0, fine: 0, n: 0, fault: null,
  },
  commands: {
    quiet: { when: (s) => (s.buzzer ? null : 'nothingRings'), do: (s) => { s.buzzer = 0; } },
    sirenOn: { when: (s) => (s.siren ? 'already' : null), do: (s) => { s.siren = 1; if (danger(s)) s.told = 1; } },
    sirenOff: { when: (s) => (!s.siren ? 'already' : danger(s) || s.fire > 0.02 ? 'stillDanger' : null), do: (s) => { s.siren = 0; } },
    stopPlant: { when: (s) => (s.plant ? null : 'already'), do: (s) => { s.plant = 0; } },
    openVent: { when: (s) => (s.vent ? 'already' : s.plant ? 'plantRuns' : null), do: (s) => { s.vent = 1; } },
    shutVent: { when: (s) => (s.vent ? null : 'already'), do: (s) => { s.vent = 0; } },
    openWater: { when: (s) => (s.water ? 'already' : null), do: (s) => { s.water = 1; s.waterAuto = 0; } },
    shutWater: { when: (s) => (!s.water ? 'already' : s.lit || s.fire > 0.02 ? 'stillBurns' : null), do: (s) => { s.water = 0; } },
    startPump: { when: (s) => (s.run ? 'already' : null), do: (s) => { s.run = 1; s.runAuto = 0; } },
    stopPump: { when: (s) => (!s.run ? 'already' : s.water ? 'waterFlows' : null), do: (s) => { s.run = 0; } },
    reset: { when: (s) => (!s.latched ? 'nothingKept' : gasVotes(s) || fireVotes(s) || s.lit ? 'stillAlarmed' : s.siren ? 'sirenFirst' : null), do: (s) => { s.latched = 0; s.fired = 0; s.buzzer = 0; } },
  },
  step, view,
};

function effects(a, b) {
  const on = (k) => b[k] && !a[k], off = (k) => !b[k] && a[k], believed = on('believed');
  return keysOf([
    ['worksAgain', b.repairs > a.repairs],
    ['confirms', believed && b.votesFire < 2], ['fireSeen', b.votesFire >= 2 && a.votesFire < 2], ['warns', b.votes >= 1 && a.votes === 0 && !believed && !b.burning],
    ['starts', on('burning')], ['quiets', off('buzzer') && b.latched === a.latched], ['resets', b.latched === 0 && a.latched > 0 && b.repairs === a.repairs],
    ['sirenOn', on('siren') && !believed], ['sirenOff', off('siren')],
    ['plantStops', off('plantOn') && !believed], ['ventOpens', on('ventOpen')], ['ventShuts', off('ventOpen') && b.repairs === a.repairs], ['relieved', on('relieved')],
    ['waterItself', on('waterOpen') && b.waterAuto], ['waterOpens', on('waterOpen') && !b.waterAuto], ['waterShuts', off('waterOpen')],
    ['ringSags', on('ringLow')], ['pumpItself', on('pumpOn') && b.pumpAuto], ['pumpStarts', on('pumpOn') && !b.pumpAuto], ['pumpStops', off('pumpOn')], ['ringHolds', off('ringLow') && b.waterOpen],
    ['heats', on('hot')], ['cools', off('hot') && b.waterOpen], ['burnsOut', off('burning')], ['gasGone', b.votesGas === 0 && a.votesGas > 0 && !b.burning && b.repairs === a.repairs],
  ]);
}

const rules = {
  stopPlant: (v) => (v.votes < 2 && !v.sagging && !v.burning ? 'needlessStop' : null),
  openWater: (v) => (v.burning ? null : 'waterWithoutFire'),
  shutVent: (v) => (v.burning || v.votes || !v.relieved ? 'ventTooEarly' : null),
};

const hints = {
  ...Object.fromEntries(['quiet', 'sirenOn', 'sirenOff', 'stopPlant', 'openVent', 'openWater', 'shutWater', 'startPump', 'stopPump', 'reset'].map((c) => [c, { cmd: c }])),
  watchHeads: { part: 'gas_heads' }, pressureFalls: { part: 'line_gauge' }, gasLeaves: { part: 'gas_heads' }, pumpSpeeds: { part: 'pump' }, pumpSlows: { part: 'pump' }, ringFills: { part: 'ring_gauge' }, fireDies: { part: 'nozzles' },
};
// ---- what is missing, for the guided lessons; each of them leads on from any state
const seenHelp = (v) => (!v.latched && !v.told && v.plantOn ? 'watchHeads' : v.buzzer ? 'quiet' : null);
const peopleHelp = (v) => seenHelp(v) || (!v.siren && v.danger ? 'sirenOn' : null);
const stopHelp = (v) => peopleHelp(v) || (v.plantOn ? 'stopPlant' : null);
const ventHelp = (v) => stopHelp(v) || (!v.relieved ? (v.ventOpen ? 'pressureFalls' : 'openVent') : null);
const goneHelp = (v) => ventHelp(v) || (v.burning || v.votesFire ? 'fireDies' : v.votes ? 'gasLeaves' : null);
const clearHelp = (v) => goneHelp(v) || (v.siren ? 'sirenOff' : v.latched ? 'reset' : null);
const waterHelp = (v) => (v.buzzer ? 'quiet' : !v.waterOpen ? 'openWater' : !v.pumpOn ? 'startPump' : v.ringLow || v.speed < 0.9 ? 'pumpSpeeds' : null);
const outHelp = (v) => (!v.burning && !v.votesFire ? goneHelp(v) || (v.warm ? 'fireDies' : null) : waterHelp(v) || ventHelp(v) || 'fireDies');
const dryHelp = (v) => outHelp(v) || (v.waterOpen ? 'shutWater' : v.waterAt > 0.02 ? 'ringFills' : null);
const restHelp = (v) => dryHelp(v) || (v.pumpOn ? 'stopPump' : v.speed > 0.05 ? 'pumpSlows' : v.ringLow ? 'ringFills' : null);
const runHelp = (v) => (!v.pumpOn ? 'startPump' : v.speed < 0.95 ? 'pumpSpeeds' : null);
const standHelp = (v) => (v.waterOpen ? 'shutWater' : v.pumpOn ? 'stopPump' : v.speed > 0.05 ? 'pumpSlows' : null);

const CAUSES = ['leak', 'dirt', 'pump', 'water'];
const BURNS = { hole: 1, lit: 1, pool: 0.8, fire: 0.5, p: 0.85, gas: 0.5 };

export const safety = {
  id: 'safety', environment: 'offshore',
  items: ['hs-pf-control', 'hs-pf-fire-pump'],
  parts: ['gas_heads', 'flame_heads', 'panel', 'siren', 'stop', 'vent', 'line_gauge', 'ring_gauge', 'nozzles', 'water_valve', 'pump', 'pump_panel', 'screens'],
  machine, effects, rules, hints,
  controls: [
    { id: 'quiet', kind: 'button', small: true, cmd: 'quiet', field: 'buzzer', words: 'buzzer', part: 'panel', dot: (v) => (v.buzzer ? 'bad' : 'rest') },
    { id: 'siren', kind: 'toggle', small: true, on: 'sirenOn', off: 'sirenOff', field: 'siren', words: 'siren', part: 'siren', dot: (v) => (v.siren ? 'bad' : 'rest') },
    { id: 'stop', kind: 'button', small: true, cmd: 'stopPlant', field: 'plantOn', words: 'pumps', part: 'stop', dot: (v) => (v.plantOn ? 'good' : 'bad') },
    { id: 'vent', kind: 'toggle', small: true, on: 'openVent', off: 'shutVent', field: 'ventOpen', words: 'valve', part: 'vent', dot: (v) => (v.ventOpen ? 'good' : 'rest') },
    { id: 'water', kind: 'toggle', small: true, on: 'openWater', off: 'shutWater', field: 'waterOpen', words: 'valve', part: 'water_valve', dot: (v) => (v.waterOpen ? 'good' : 'rest') },
    { id: 'pump', kind: 'toggle', small: true, on: 'startPump', off: 'stopPump', field: 'pumpOn', words: 'pump', part: 'pump_panel', dot: (v) => (v.pumpOn ? 'good' : 'rest') },
    { id: 'reset', kind: 'button', small: true, cmd: 'reset', field: 'kept', words: 'kept', part: 'panel', dot: (v) => (v.kept ? 'bad' : 'rest') },
  ],
  readouts: [
    { id: 'alarm', words: 'alarm', field: 'alarm' }, { id: 'gas1', field: 'gas1', max: 100 }, { id: 'gas2', field: 'gas2', max: 100 }, { id: 'gas3', field: 'gas3', max: 100 },
    { id: 'plant', words: 'plant', field: 'plant' }, { id: 'pressure', field: 'pressurePercent', max: 120 }, { id: 'heat', field: 'heat', max: 120 },
    { id: 'pump', words: 'pumpState', field: 'pump' }, { id: 'ring', field: 'ringPercent', max: 120 },
  ],
  /**
   * moves   vent, water, plant (valves around the oil pumps) 0 shut .. 1 open; needles pressure, ring, heat 0..1
   *         lamp_gas1-3, lamp_flame1-3, lamp_siren, lamp_stop, lamp_vent, lamp_water, lamp_pump, lamp_reset, lamp_buzzer, lamp_run, lamp_call (the ring has too little pressure) 0 | 1
   * effects gas, pool, fire, wet, spray 0..1 (water out of the nozzles), speed 0..1 of the shaft, siren 0 | 1, leak 0..1 (oil that runs out)
   */
  scene: (v) => {
    const moves = {
      vent: v.vent, water: v.waterAt, plant: v.valve,
      pressure: round(Math.min(1, v.pressurePercent / 120), 3), ring: round(Math.min(1, v.ringPercent / 120), 3), heat: round(Math.min(1, v.heat / 120), 3),
      lamp_siren: v.siren ? 1 : 0, lamp_stop: v.plantOn ? 0 : 1, lamp_vent: v.ventOpen ? 1 : 0, lamp_water: v.waterOpen ? 1 : 0, lamp_pump: v.pumpOn ? 1 : 0, lamp_reset: v.latched ? 1 : 0, lamp_buzzer: v.buzzer ? 1 : 0, lamp_run: v.pumpOn ? 1 : 0, lamp_call: v.ringLow ? 1 : 0,
    };
    for (let i = 1; i <= 3; i++) Object.assign(moves, { ['lamp_gas' + i]: v['alarmed' + i] ? 1 : 0, ['lamp_flame' + i]: v['flame' + i] ? 1 : 0 });
    return { moves, effects: { gas: v.burning ? 0 : v.gas, pool: v.pool, fire: v.fire, wet: v.wet, spray: round(v.waterAt * clamp(v.ring, 0, 1), 3), flare: round(v.vent * v.pressure, 3), speed: v.speed, siren: v.siren ? 1 : 0, leak: v.gas > 0.02 || v.pool > 0.02 ? round(v.pressure, 3) : 0 } };
  },
  lessons: [
    {
      id: 'works', mode: 'learn', pauses: true, start: { plan: 'fire' },
      steps: [
        { id: 'one', part: 'gas_heads', demo: [(v) => v.votesGas >= 1, 0.4] },
        { id: 'two', part: 'gas_heads', demo: [(v) => v.believed, 1.2] },
        { id: 'stops', part: 'line_gauge', demo: [(v) => v.pressure < 0.45, 0.5] },
        { id: 'relief', part: 'vent', demo: [['openVent'], (v) => v.relieved, 1] },
        { id: 'flames', part: 'flame_heads', demo: [(v) => v.votesFire >= 2, 1.5] },
        { id: 'water', part: 'ring_gauge', demo: [(v) => v.pumpOn && v.speed > 0.95 && !v.ringLow, 2] },
        { id: 'ends', part: 'nozzles', demo: [(v) => !v.burning && v.fire < 0.02, 2] },
      ],
    },
    {
      id: 'test', mode: 'guided',
      steps: [
        { id: 'start', part: 'pump_panel', goal: (v) => !runHelp(v), help: runHelp },
        { id: 'watch', part: 'ring_gauge', hold: 6, goal: (v) => !runHelp(v) && !v.ringLow, help: (v) => runHelp(v) || (v.waterOpen ? 'shutWater' : 'ringFills') },
        { id: 'stop', part: 'pump_panel', goal: (v) => !standHelp(v), help: standHelp },
        { id: 'ready', part: 'ring_gauge', hold: 3, goal: (v) => !standHelp(v) && !v.ringLow, help: (v) => standHelp(v) || 'ringFills' },
      ],
    },
    {
      id: 'leak', mode: 'guided', start: { plan: 'gas', shares: away(0) },
      steps: [
        { id: 'look', part: 'gas_heads', goal: (v) => !seenHelp(v), help: seenHelp },
        { id: 'compare', part: 'line_gauge', hold: 4, goal: (v) => !seenHelp(v), help: seenHelp },
        { id: 'people', part: 'siren', goal: (v) => !peopleHelp(v), help: peopleHelp },
        { id: 'stop', part: 'stop', goal: (v) => !stopHelp(v), help: stopHelp },
        { id: 'relief', part: 'vent', goal: (v) => !ventHelp(v), help: ventHelp },
        { id: 'gone', part: 'gas_heads', hold: 3, goal: (v) => !goneHelp(v), help: goneHelp },
        { id: 'clear', part: 'panel', goal: (v) => !clearHelp(v), help: clearHelp },
      ],
    },
    {
      id: 'fire', mode: 'guided', start: { ...BURNS, fault: 'pump' }, warm: 7,
      steps: [
        { id: 'look', part: 'ring_gauge', goal: (v) => !v.buzzer, help: (v) => (v.buzzer ? 'quiet' : null) },
        { id: 'pump', part: 'pump_panel', goal: (v) => !v.burning || !waterHelp(v), help: waterHelp },
        { id: 'relief', part: 'vent', goal: (v) => !ventHelp(v), help: ventHelp },
        { id: 'out', part: 'nozzles', hold: 2, goal: (v) => !outHelp(v), help: outHelp },
        { id: 'water', part: 'water_valve', goal: (v) => !dryHelp(v), help: dryHelp },
        { id: 'rest', part: 'pump_panel', goal: (v) => !restHelp(v), help: restHelp },
        { id: 'clear', part: 'panel', goal: (v) => !restHelp(v) && !clearHelp(v), help: (v) => restHelp(v) || clearHelp(v) },
      ],
    },
    { id: 'practice', mode: 'practice', start: { plan: 'rounds' }, discover: ['warns', 'confirms', 'relieved', 'gasGone', 'waterItself', 'pumpItself', 'cools', 'burnsOut'] },
    {
      id: 'watch', mode: 'assess', warm: 9,
      start(rng) {
        const cause = CAUSES[Math.floor(rng() * CAUSES.length)], k = Math.floor(rng() * 3);
        return cause === 'leak' ? { hole: 0.8, shares: away(k), p: 0.87, gas: 0.6 } : cause === 'dirt' ? { fault: 'dirt' } : { ...BURNS, fault: cause };
      },
      question: { kind: 'one', options: CAUSES, truth: (s) => s.fault || 'leak' },
      need: (v) => (v.burning ? 3 : v.sagging ? 4 : 1), // quiet, siren, stop, relief; with a fire quiet, the thing that failed, relief
      criteria: [
        { id: 'cause', repeat: 'works', test: ({ answered }) => answered.right },
        { id: 'safe', repeat: 'fire', test: ({ view: v }) => v.fine >= 2 },
        { id: 'people', repeat: 'leak', test: ({ view: v }) => v.told || (v.plantOn && !v.sagging) },
        { id: 'goodOrder', must: false, repeat: 'leak', test: ({ harm, refused }) => harm() === 0 && refused() === 0 },
        { id: 'noSpare', must: false, repeat: 'practice', test: ({ accepted, need }) => accepted <= need + 4 },
      ],
    },
  ],
};
export { P as SAFETY, NEAR, away, BURNS as BURNING };
