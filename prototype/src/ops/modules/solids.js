// Training module "Desander, desilter and centrifuge" (ROADMAP 1h.7b): what follows the shaker. ILLUSTRATIVE (Class C):
// amounts are shares of the dirtiest mud of this model, heads and speeds shares of the usual ones; everything goes many
// times faster than on a rig. No sizes, no pressures, no settings of a real machine.
//
// The idea of the module: each machine takes a finer kind of solids than the one before it and suffers when that one does
// not work. Sand plugs the small cones of the desilter; silt overloads the centrifuge.
import { clamp, follow, keysOf, round, smooth, toward } from '../machine.js';

const P = Object.freeze({
  headUp: 3, bowlUp: 8, bowlDown: 9, apexTravel: 0.6,
  opening: [0.3, 0.65, 1], // width of the outlet at the tip of the cones: narrow, middle, wide
  ropeBelow: 0.1, wetAbove: 0.5, // how far the opening may be from what the load needs
  best: { sand: 0.92, silt: 0.9, fine: 0.85 }, // share that a machine in good order takes out
  dirtier: { sand: 45, silt: 60, fine: 80 }, cleaner: { sand: 11, silt: 11, fine: 11 }, // seconds
  ropePlugs: 45, sandPlugs: 45, muchSand: 0.5, muchSilt: 0.5,
  trip: 0.85, packs: 0.1, feedAt: 0.9, speeds: 0.9 - 1e-6,
});
const CLEAN = 0.25; // a share below this counts as clean
const BANKS = [['1', 'sand'], ['2', 'silt']];

/** How the solids leave the tips of the cones: 'none' | 'spray' | 'rope' | 'wet' | 'plugged'. */
function tip(s, n, solids) {
  if (s['plug' + n] >= 1) return s['head' + n] > 0.05 ? 'plugged' : 'none';
  if (s['head' + n] < 0.5) return 'none';
  const needs = 0.25 + 0.75 * s[solids] * s['head' + n], k = s['apex' + n] * 2, i = Math.min(1, Math.floor(k)), open = P.opening[i] + (P.opening[i + 1] - P.opening[i]) * (k - i);
  return open < needs - P.ropeBelow ? 'rope' : open > needs + P.wetAbove ? 'wet' : 'spray';
}
const TAKES = { none: 0, plugged: 0, rope: 0.35, spray: 1, wet: 1 };

function step(s, dt) {
  const takes = { sand: 0, silt: 0, fine: 0 };
  for (const [n, solids] of BANKS) {
    s['head' + n] = toward(s['head' + n], s['pump' + n] ? 1 : 0, dt / P.headUp);
    s['apex' + n] = toward(s['apex' + n], s['apexCmd' + n] / 2, P.apexTravel * dt);
    const how = tip(s, n, solids), head = s['head' + n];
    takes[solids] = TAKES[how] * smooth(head, 0.5, 0.95);
    if (how === 'rope') s['plug' + n] += dt / P.ropePlugs;
    if (n === '2' && head > 0.5 && s.sand > P.muchSand) s.plug2 += (dt * s.sand) / P.sandPlugs; // too coarse for the small cones
    s['plug' + n] = clamp(s['plug' + n], 0, 1);
  }
  // centrifuge: feed only while the bowl is at speed; a full bowl that stops is packed
  s.bowl = toward(s.bowl, s.motor ? 1 : 0, dt / (s.motor ? P.bowlUp : P.bowlDown));
  if (s.feed && s.bowl < P.feedAt - 0.05) s.feed = false;
  if (!s.packed) s.load = follow(s.load, s.feed ? 0.3 + 1.1 * s.silt : 0, s.feed ? 4 : s.motor ? 2.5 : 25, dt);
  if (s.load < 0.004 && !s.feed) s.load = 0;
  if (s.feed && s.load >= P.trip) { s.feed = false; s.trips += 1; }
  if (!s.motor && s.bowl < 0.4 && s.load > P.packs) s.packed = true;
  takes.fine = s.feed ? smooth(s.bowl, 0.6, 0.9) : 0;
  for (const k of ['sand', 'silt', 'fine']) { const to = 1 - P.best[k] * takes[k]; s[k] = follow(s[k], to, to > s[k] ? P.dirtier[k] : P.cleaner[k], dt); }
  s.calm = s.sand < CLEAN && s.silt < CLEAN && s.fine < CLEAN ? Math.min(60, s.calm + dt) : 0;
}

function view(s) {
  const v = {
    motor: s.motor, bowl: round(s.bowl, 3), bowlPercent: round(s.bowl * 100), feed: s.feed, load: round(s.load, 3), loadPercent: round(s.load * 100), packed: s.packed, trips: s.trips,
    dirty1: s.plug1 >= 0.05, dirty2: s.plug2 >= 0.05, inBowl: s.packed || s.load >= 0.02, // there is something to clear
    calm: round(s.calm, 1), clean: s.sand < CLEAN && s.silt < CLEAN && s.fine < CLEAN,
  };
  for (const k of ['sand', 'silt', 'fine']) { v[k] = round(s[k], 3); v[k + 'Percent'] = round(s[k] * 100); }
  for (const [n, solids] of BANKS) {
    v['pump' + n] = s['pump' + n]; v['head' + n] = round(s['head' + n], 3); v['headPercent' + n] = round(s['head' + n] * 100);
    v['apexStep' + n] = s['apexCmd' + n]; v['apex' + n] = round(s['apex' + n], 3); v['tip' + n] = tip(s, n, solids); v['plug' + n] = round(s['plug' + n], 2);
  }
  return v;
}

const NAME = { 1: 'desander', 2: 'desilter' };
const bank = (n) => ({
  [NAME[n] + 'On']: { when: (s) => (s['pump' + n] ? 'already' : null), do: (s) => { s['pump' + n] = true; } },
  [NAME[n] + 'Off']: { when: (s) => (s['pump' + n] ? null : 'already'), do: (s) => { s['pump' + n] = false; } },
  [NAME[n] + 'Wider']: { when: (s) => (s['apexCmd' + n] >= 2 ? 'widest' : null), do: (s) => { s['apexCmd' + n] += 1; } },
  [NAME[n] + 'Narrower']: { when: (s) => (s['apexCmd' + n] <= 0 ? 'narrowest' : null), do: (s) => { s['apexCmd' + n] -= 1; } },
  [NAME[n] + 'Clean']: { when: (s) => (s['pump' + n] || s['head' + n] > 0 ? 'pumpFirst' : s['plug' + n] < 0.05 ? 'conesFree' : null), do: (s) => { s['plug' + n] = 0; } },
});
const machine = {
  id: 'solids',
  initial: {
    pump1: false, head1: 0, apexCmd1: 1, apex1: 0.5, plug1: 0, pump2: false, head2: 0, apexCmd2: 1, apex2: 0.5, plug2: 0,
    motor: false, bowl: 0, feed: false, load: 0, packed: false, trips: 0, sand: 0.9, silt: 0.9, fine: 0.9, calm: 0,
  },
  commands: {
    ...bank(1), ...bank(2),
    bowlOn: { when: (s) => (s.motor ? 'already' : s.packed ? 'isPacked' : null), do: (s) => { s.motor = true; } },
    bowlOff: { when: (s) => (s.motor ? null : 'already'), do: (s) => { s.motor = false; s.feed = false; } },
    feedOn: { when: (s) => (s.feed ? 'already' : s.bowl < P.speeds ? 'bowlSlow' : null), do: (s) => { s.feed = true; } },
    feedOff: { when: (s) => (s.feed ? null : 'already'), do: (s) => { s.feed = false; } },
    flush: { when: (s) => (s.motor || s.bowl > 0 ? 'bowlTurns' : !s.packed && s.load < 0.02 ? 'bowlEmpty' : null), do: (s) => { s.packed = false; s.load = 0; } },
  },
  step, view,
};

const turns = (a, b, n, how) => b['tip' + n] === how && a['tip' + n] !== how;
const effects = (a, b) => keysOf([
  ['desanderStarts', b.pump1 && !a.pump1], ['desanderStops', !b.pump1 && a.pump1], ['desilterStarts', b.pump2 && !a.pump2], ['desilterStops', !b.pump2 && a.pump2],
  ['opensWider', b.apexStep1 > a.apexStep1 || b.apexStep2 > a.apexStep2], ['opensLess', b.apexStep1 < a.apexStep1 || b.apexStep2 < a.apexStep2],
  ['sprays', [1, 2].some((n) => turns(a, b, n, 'spray'))], ['ropes', [1, 2].some((n) => turns(a, b, n, 'rope'))], ['runsWet', [1, 2].some((n) => turns(a, b, n, 'wet'))],
  ['plugs', [1, 2].some((n) => b['plug' + n] >= 1 && a['plug' + n] < 1 && !(n === 2 && b.sand > P.muchSand))],
  ['sandPlugs', b.plug2 >= 1 && a.plug2 < 1 && b.sand > P.muchSand], ['conesCleaned', [1, 2].some((n) => b['plug' + n] < a['plug' + n])],
  ['sandLow', b.sand < CLEAN && a.sand >= CLEAN], ['siltLow', b.silt < CLEAN && a.silt >= CLEAN], ['fineLow', b.fine < CLEAN && a.fine >= CLEAN],
  ['bowlStarts', b.motor && !a.motor], ['bowlFast', b.bowl >= P.feedAt && a.bowl < P.feedAt && b.motor], ['bowlStops', !b.motor && a.motor], ['bowlStands', b.bowl === 0 && a.bowl > 0 && !b.packed],
  ['feedStarts', b.feed && !a.feed], ['trips', b.trips > a.trips], ['feedStops', !b.feed && a.feed && b.trips === a.trips],
  ['packs', b.packed && !a.packed], ['flushed', !b.packed && a.packed],
]);
const full = (v) => v.feed || v.load > P.packs;
const rules = {
  desilterOn: (v) => (v.sand > P.muchSand ? 'sandFirst' : null),
  desanderOff: (v) => (v.pump2 ? 'stopOrder' : null),
  feedOn: (v) => (v.silt > P.muchSilt ? 'siltFirst' : null),
  bowlOff: (v) => (full(v) ? 'stopFull' : null),
};
const hints = {
  desanderOn: { cmd: 'desanderOn' }, desilterOn: { cmd: 'desilterOn' }, desanderOff: { cmd: 'desanderOff' }, desilterOff: { cmd: 'desilterOff' },
  widen1: { cmd: 'desanderWider' }, widen2: { cmd: 'desilterWider' }, narrow1: { cmd: 'desanderNarrower' }, narrow2: { cmd: 'desilterNarrower' },
  clean1: { cmd: 'desanderClean' }, clean2: { cmd: 'desilterClean' }, stopToClean1: { cmd: 'desanderOff' }, stopToClean2: { cmd: 'desilterOff' },
  headRises: { part: 'gauge1' }, headFalls: { part: 'gauge1' }, sandFalls: { part: 'desander_tips' }, siltFalls: { part: 'desilter_tips' }, fineFalls: { part: 'cake' },
  bowlOn: { cmd: 'bowlOn' }, bowlOff: { cmd: 'bowlOff' }, bowlSpeeds: { part: 'bowl_gauge' }, bowlSlows: { part: 'bowl_gauge' }, feedOn: { cmd: 'feedOn' }, feedOff: { cmd: 'feedOff' }, runsEmpty: { part: 'load_gauge' }, flush: { cmd: 'flush' },
};

// ---- what is missing, for the guided lessons; each of them leads on from any state
const LOW = { 1: ['sand', 'sandFalls'], 2: ['silt', 'siltFalls'] };
/** One bank of cones running with a good spray. */
function bankHelp(v, n) {
  const on = NAME[n] + 'On';
  if (v['plug' + n] >= 1) return v['pump' + n] ? 'stopToClean' + n : v['head' + n] > 0 ? 'headFalls' : 'clean' + n;
  if (!v['pump' + n]) return on;
  if (v['head' + n] < 0.95) return 'headRises';
  if (v['tip' + n] === 'rope' && v['apexStep' + n] < 2) return 'widen' + n;
  if (v['tip' + n] === 'wet' && v['apexStep' + n] > 0) return 'narrow' + n;
  return null;
}
const lowHelp = (v, n) => bankHelp(v, n) || (v[LOW[n][0]] >= CLEAN ? LOW[n][1] : null);
const sandHelp = (v) => lowHelp(v, 1);
/** The desilter waits until the desander has done its work. */
const siltHelp = (v) => sandHelp(v) || lowHelp(v, 2);
const bowlHelp = (v) => (v.packed ? (v.bowl > 0 ? 'bowlSlows' : 'flush') : !v.motor ? 'bowlOn' : v.bowl < P.feedAt ? 'bowlSpeeds' : null);
const fineHelp = (v) => siltHelp(v) || bowlHelp(v) || (!v.feed ? 'feedOn' : v.fine >= CLEAN ? 'fineFalls' : null);
const emptyHelp = (v) => (v.feed ? 'feedOff' : v.load > 0.04 && !v.packed ? 'runsEmpty' : null);
const standHelp = (v) => emptyHelp(v) || (v.motor ? 'bowlOff' : v.bowl > 0 ? 'bowlSlows' : v.packed ? 'flush' : null);

const CLEANING = { pump1: true, head1: 1, pump2: true, head2: 1, motor: true, bowl: 1, feed: true, load: 0.42, sand: 0.1, silt: 0.12, fine: 0.18 };

export const solids = {
  id: 'solids',
  items: ['hs-hydrocyclones', 'hs-centrifuge'],
  parts: ['desander', 'desander_tips', 'desilter', 'desilter_tips', 'apex1', 'apex2', 'pump1', 'pump2', 'gauge1', 'gauge2', 'bowl', 'bowl_gauge', 'load_gauge', 'feed', 'cake', 'return', 'bin'],
  machine, effects, rules, hints,
  controls: [
    ...[1, 2].flatMap((n) => [
      { id: NAME[n], kind: 'toggle', on: NAME[n] + 'On', off: NAME[n] + 'Off', field: 'pump' + n, words: 'motor', part: 'pump' + n },
      { id: 'apex' + n, kind: 'stepper', down: NAME[n] + 'Narrower', up: NAME[n] + 'Wider', field: 'apexStep' + n, words: 'apex', part: 'apex' + n },
    ]),
    { id: 'bowl', kind: 'toggle', on: 'bowlOn', off: 'bowlOff', field: 'motor', words: 'motor', part: 'bowl' },
    { id: 'feed', kind: 'toggle', on: 'feedOn', off: 'feedOff', field: 'feed', words: 'feed', part: 'feed' },
    { id: 'clean1', kind: 'button', cmd: 'desanderClean', part: 'desander' }, { id: 'clean2', kind: 'button', cmd: 'desilterClean', part: 'desilter' }, { id: 'flush', kind: 'button', cmd: 'flush', part: 'bowl' },
  ],
  readouts: [
    { id: 'sand', field: 'sandPercent', max: 100 }, { id: 'silt', field: 'siltPercent', max: 100 }, { id: 'fine', field: 'finePercent', max: 100 },
    { id: 'tip1', words: 'tip' }, { id: 'tip2', words: 'tip' },
    { id: 'bowl', field: 'bowlPercent', max: 100 }, { id: 'load', field: 'loadPercent', max: 100 },
  ],
  /**
   * moves   apex1, apex2 0 narrow .. 1 wide; head1, head2 0..1 (gauges); speed 0..1 of the bowl; load 0..1 of what trips it (gauge);
   *         feed 0 | 1 (valve); lamp1, lamp2, lamp_plug, lamp_bowl, lamp_feed, lamp_fault 0 | 1
   * effects tip1, tip2 'none' | 'spray' | 'rope' | 'wet' | 'plugged'; flow1, flow2 0..1 what leaves the tips; sand, silt, fine 0..1; cake 0..1 solids that
   *         the centrifuge throws out; return1, return2, return3 0..1 cleaned mud on its way back
   */
  scene: (v) => ({
    moves: {
      apex1: v.apex1, apex2: v.apex2, head1: v.head1, head2: v.head2, speed: v.bowl, load: round(Math.min(1, v.load), 3),
      lamp1: v.pump1 ? 1 : 0, lamp2: v.pump2 ? 1 : 0, lamp_bowl: v.bowl >= P.feedAt ? 1 : 0, lamp_feed: v.feed ? 1 : 0, feed: v.feed ? 1 : 0, lamp_plug: v.plug1 >= 1 || v.plug2 >= 1 ? 1 : 0, lamp_fault: v.packed ? 1 : 0,
    },
    effects: {
      tip1: v.tip1, tip2: v.tip2, flow1: round(v.head1 * (0.35 + 0.65 * v.sand), 3), flow2: round(v.head2 * (0.35 + 0.65 * v.silt), 3), sand: v.sand, silt: v.silt, fine: v.fine,
      cake: v.feed ? round(0.3 + 0.7 * v.fine, 3) : round(Math.min(0.3, v.load), 3), return1: v.head1, return2: v.head2, return3: v.feed ? 1 : 0,
    },
  }),
  lessons: [
    {
      id: 'works', mode: 'learn',
      steps: [
        { id: 'sizes', part: 'desander' },
        { id: 'cone', part: 'desander', demo: [['desanderWider'], ['desanderOn'], (v) => v.sand < 0.45, 3] },
        { id: 'tip', part: 'desander_tips', demo: [['desanderNarrower'], ['desanderNarrower'], (v) => v.tip1 === 'rope', 5, ['desanderWider'], (v) => v.tip1 === 'spray', 5] },
        { id: 'silt', part: 'desilter_tips', demo: [(v) => v.sand < CLEAN, ['desilterWider'], ['desilterOn'], (v) => v.silt < 0.45, ['desilterNarrower'], (v) => v.silt < CLEAN, 2] },
        { id: 'bowl', part: 'bowl', demo: [['bowlOn'], (v) => v.bowl === 1, 1, ['feedOn'], (v) => v.fine < CLEAN, 3] },
        { id: 'order', part: 'return' },
      ],
    },
    {
      id: 'chain', mode: 'guided',
      steps: [
        { id: 'sand', part: 'pump1', goal: (v) => !bankHelp(v, 1), help: (v) => bankHelp(v, 1) },
        { id: 'sandLow', part: 'desander_tips', goal: (v) => !sandHelp(v), help: sandHelp },
        { id: 'silt', part: 'pump2', goal: (v) => !siltHelp(v), help: siltHelp },
        { id: 'bowl', part: 'bowl', goal: (v) => !siltHelp(v) && !bowlHelp(v), help: (v) => siltHelp(v) || bowlHelp(v) },
        { id: 'feed', part: 'cake', hold: 5, goal: (v) => !fineHelp(v), help: fineHelp },
      ],
    },
    {
      id: 'stop', mode: 'guided', start: CLEANING,
      steps: [
        { id: 'empty', part: 'feed', goal: (v) => !emptyHelp(v), help: emptyHelp },
        { id: 'stand', part: 'bowl', goal: (v) => !standHelp(v), help: standHelp },
        { id: 'desilter', part: 'pump2', goal: (v) => !standHelp(v) && !v.pump2 && v.head2 === 0, help: (v) => standHelp(v) || (v.pump2 ? 'desilterOff' : 'headFalls') },
        { id: 'desander', part: 'pump1', goal: (v) => !standHelp(v) && !v.pump2 && !v.pump1 && v.head1 === 0, help: (v) => standHelp(v) || (v.pump2 ? 'desilterOff' : v.pump1 ? 'desanderOff' : 'headFalls') },
      ],
    },
    { id: 'practice', mode: 'practice', discover: ['ropes', 'runsWet', 'plugs', 'sandPlugs', 'trips', 'packs', 'fineLow'] },
    {
      id: 'dirty', mode: 'assess', warm: 3,
      start(rng) {
        const cause = ['desanderStands', 'tipNarrow', 'conesPlugged', 'feedStands'][Math.floor(rng() * 4)];
        return {
          desanderStands: { ...CLEANING, pump1: false, head1: 0, sand: 0.45 },
          tipNarrow: { ...CLEANING, apexCmd1: 0, apex1: 0, sand: 0.42 + 0.06 * Math.floor(rng() * 2) },
          conesPlugged: { ...CLEANING, plug2: 1, silt: 0.4 },
          feedStands: { ...CLEANING, feed: false, load: 0, fine: 0.7, ...(rng() < 0.5 && { motor: false, bowl: 0 }) },
        }[cause];
      },
      question: {
        kind: 'one', options: ['desanderStands', 'tipNarrow', 'conesPlugged', 'feedStands'],
        truth: (s) => (!s.pump1 ? 'desanderStands' : s.apexCmd1 === 0 ? 'tipNarrow' : s.plug2 >= 1 ? 'conesPlugged' : 'feedStands'),
      },
      need: (v) => (!v.pump1 ? 1 : v.apexStep1 === 0 ? 2 : v.plug2 >= 1 ? 3 : v.motor ? 1 : 2),
      criteria: [
        { id: 'cause', repeat: 'works', test: ({ answered }) => answered.right },
        { id: 'clean', repeat: 'chain', test: ({ view: v }) => v.clean && v.calm >= 3 },
        { id: 'allRun', repeat: 'chain', test: ({ view: v }) => v.pump1 && v.pump2 && v.feed },
        { id: 'noDamage', repeat: 'stop', test: ({ seen, harm }) => !seen('packs') && !harm('stopFull') && !harm('siltFirst') && !harm('sandFirst') },
        { id: 'goodOrder', must: false, repeat: 'chain', test: ({ harm, refused }) => harm() === 0 && refused() === 0 },
        { id: 'noSpare', must: false, repeat: 'practice', test: ({ accepted, need }) => accepted <= need + 3 },
      ],
    },
  ],
};
export { P as SOLIDS };
