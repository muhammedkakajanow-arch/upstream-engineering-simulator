// Training module "Control unit of the preventers" (ROADMAP 1h.7c): energy that is stored before it is needed.
// ILLUSTRATIVE (Class C): the store is a share of a full one, elements and pumps take times chosen for the picture. No
// pressures, no closing times, no required reserve, no order of actions for a well that flows: on a rig all of this follows
// the approved procedures.
//
// The idea of the module: pumps push fluid into bottles with gas; the squeezed gas closes the preventers later, also when
// no pump runs. So the unit has to be ready beforehand: bottles open, pumps on automatic, levers at the end of their way.
import { clamp, follow, keysOf, round, smooth, toward } from '../machine.js';
import { ELEMENTS } from './bop.js';

const P = Object.freeze({
  travel: 3, // s for an element while the store is good
  uses: { annular: 0.3, pipeRams: 0.12, blindRams: 0.14 }, // share of the store for one way, closing or opening
  weak: 0.2, strong: 0.45, slow: 0.25, // at `weak` the gas pushes no more; just above it an element moves at a quarter of its pace, from `strong` on at its full one
  small: 7, // without the bottles only the pipes hold fluid: everything goes so many times faster
  electric: 18, air: 45, electricAt: 0.92, airAt: 0.86, // s for a whole store; the pumps start below these shares
  leak: 0.024, valve: 1.4, ready: 0.86,
});
export const LEVERS = { annular: 'Annular', pipeRams: 'PipeRams', blindRams: 'BlindRams' };
const OPEN = -1, MIDDLE = 0, SHUT = 1;
const lever = (id) => id + 'Lever';

function step(s, dt) {
  const wide = s.bank ? 1 : P.small; // how much a share of fluid means where it is taken from
  const pace = s.line <= P.weak ? 0 : P.slow + (1 - P.slow) * smooth(s.line, P.weak, P.strong);
  let used = 0;
  for (const id of ELEMENTS) {
    const to = s[lever(id)] === MIDDLE ? s[id] : s[lever(id)] === SHUT ? 1 : 0;
    const next = toward(s[id], to, (dt / P.travel) * pace);
    used += Math.abs(next - s[id]) * P.uses[id];
    s[id] = Math.abs(next - to) < 1e-4 ? to : next;
  }
  if (s.leak && s[lever(s.leak)] !== MIDDLE) used += P.leak * dt * Math.min(1, s.line / P.strong);
  for (const [run, on, at] of [['runs', 'electric', P.electricAt], ['airRuns', 'air', P.airAt]]) s[run] = s[on] && (s[run] ? s.line < 1 : s.line < at);
  const pumped = dt * ((s.runs ? 1 / P.electric : 0) + (s.airRuns ? 1 / P.air : 0));
  s.line = clamp(s.line + (pumped - used) * wide, 0, 1);
  s.bankAt = toward(s.bankAt, s.bank ? 1 : 0, P.valve * dt);
  if (s.bank) { // the bottles and the pipes are one
    const even = follow(s.line, s.store, 0.4, dt);
    s.store = clamp(s.store + (pumped - used), 0, 1);
    s.line = Math.abs(even - s.store) < 0.004 ? s.store : even;
  }
}

const allOpen = (s) => ELEMENTS.every((id) => s[lever(id)] === OPEN && s[id] === 0);
function view(s) {
  const v = {
    store: round(s.line, 3), storePercent: round(s.line * 100), bank: s.bank, bankAt: round(s.bankAt, 3), electric: s.electric, air: s.air, runs: s.runs, airRuns: s.airRuns,
    pumps: s.runs || s.airRuns ? 'run' : s.electric || s.air ? 'wait' : 'off', cover: s.cover, coverOpen: !s.cover, hole: s.hole, weak: s.line < P.weak + 0.02,
    ready: s.bank && s.electric && s.air && s.cover && s.line >= P.ready && allOpen(s),
  };
  for (const id of ELEMENTS) {
    v[id] = round(s[id], 3);
    v[lever(id)] = s[lever(id)];
    v[id + 'State'] = s[id] >= 1 ? 'closed' : s[id] <= 0 ? 'open' : s[lever(id)] !== MIDDLE && (s.line > P.weak + 0.005 || s.runs || s.airRuns) ? 'moving' : 'halfway';
  }
  return v;
}

const turnLever = (id, refuse = () => null) => ({ ['set' + LEVERS[id]]: { when: (s, to) => (![OPEN, MIDDLE, SHUT].includes(to) ? 'unknown' : s[lever(id)] === to ? 'already' : refuse(s, to)), do: (s, to) => { s[lever(id)] = to; } } });
const both = (on, off, field) => ({ [on]: { when: (s) => (s[field] ? 'already' : null), do: (s) => { s[field] = true; } }, [off]: { when: (s) => (s[field] ? null : 'already'), do: (s) => { s[field] = false; } } });
const machine = {
  id: 'closing',
  initial: {
    store: 1, line: 1, bank: true, bankAt: 1, electric: true, air: true, runs: false, airRuns: false, cover: true, hole: 'pipe', leak: null,
    annular: 0, annularLever: OPEN, pipeRams: 0, pipeRamsLever: OPEN, blindRams: 0, blindRamsLever: OPEN,
  },
  commands: {
    ...turnLever('annular'), ...turnLever('pipeRams'),
    ...turnLever('blindRams', (s, to) => (s.cover ? 'covered' : to === SHUT && s.hole !== 'empty' ? 'blindOnPipe' : null)),
    ...both('electricAuto', 'electricOff', 'electric'), ...both('airAuto', 'airOff', 'air'), ...both('bankOpen', 'bankShut', 'bank'),
    coverUp: { when: (s) => (s.cover ? null : 'already'), do: (s) => { s.cover = false; } },
    coverDown: { when: (s) => (s.cover ? 'already' : s.blindRamsLever !== OPEN ? 'leverInWay' : null), do: (s) => { s.cover = true; } },
  },
  step, view,
};

const NAME = { annular: 'annular', pipeRams: 'pipe', blindRams: 'blind' };
const effects = (a, b) => keysOf([
  ...ELEMENTS.flatMap((id) => [
    [NAME[id] + 'Shut', b[id] === 1 && a[id] < 1], [NAME[id] + 'Open', b[id] === 0 && a[id] > 0],
    [NAME[id] + 'Goes', b[lever(id)] === SHUT && a[lever(id)] !== SHUT], [NAME[id] + 'Back', b[lever(id)] === OPEN && a[lever(id)] !== OPEN],
  ]),
  ['middle', ELEMENTS.some((id) => b[lever(id)] === MIDDLE && a[lever(id)] !== MIDDLE)],
  ['tooWeak', ELEMENTS.some((id) => b[id + 'State'] === 'halfway' && a[id + 'State'] === 'moving' && b[lever(id)] !== MIDDLE)],
  ['pumpStarts', b.runs && !a.runs], ['airHelps', b.airRuns && !a.airRuns], ['pumpsStop', b.pumps === 'wait' && a.pumps === 'run' && b.store >= 0.99],
  ['electricOn', b.electric && !a.electric], ['airOn', b.air && !a.air], ['pumpsOff', !b.electric && !b.air && (a.electric || a.air)],
  ['oneOff', (b.electric !== a.electric || b.air !== a.air) && !(b.electric && !a.electric) && !(b.air && !a.air) && (b.electric || b.air)],
  ['bottlesShut', !b.bank && a.bank], ['bottlesOpen', b.bank && !a.bank], ['coverUp', !b.cover && a.cover], ['coverDown', b.cover && !a.cover],
]);
const rules = {
  bankShut: () => 'shutAway',
  coverUp: (v) => (v.hole === 'pipe' ? 'coverForNothing' : null),
  setBlindRams: (v, to) => (v.hole === 'pipe' && to !== OPEN ? 'coverForNothing' : null),
};
const hints = {
  bankOpen: { cmd: 'bankOpen' }, electricAuto: { cmd: 'electricAuto' }, airAuto: { cmd: 'airAuto' }, electricOff: { cmd: 'electricOff' }, airOff: { cmd: 'airOff' },
  storeRises: { part: 'gauge_store' }, evens: { part: 'gauge_store' }, moves: { part: 'lamps' }, coverDown: { cmd: 'coverDown' },
  ...Object.fromEntries(ELEMENTS.flatMap((id) => [[NAME[id] + 'Open', { cmd: 'set' + LEVERS[id], arg: OPEN }], [NAME[id] + 'Shut', { cmd: 'set' + LEVERS[id], arg: SHUT }]])),
};

// ---- what is missing, for the guided lessons; each of them leads on from any state
const bankHelp = (v) => (v.bank ? null : 'bankOpen');
const pumpsHelp = (v) => bankHelp(v) || (!v.electric ? 'electricAuto' : !v.air ? 'airAuto' : null);
const fullHelp = (v) => pumpsHelp(v) || (v.store < 0.9 || (v.store < 0.97 && v.pumps === 'run') ? 'storeRises' : null); // pumps that wait again have done what they can
const leversHelp = (v) => { for (const id of ELEMENTS) { if (v[lever(id)] !== OPEN) return NAME[id] + 'Open'; if (v[id] > 0) return v.weak ? pumpsHelp(v) || 'storeRises' : 'moves'; } return null; };
const readyHelp = (v) => pumpsHelp(v) || leversHelp(v) || (v.cover ? null : 'coverDown') || fullHelp(v);
const offHelp = (v) => (v.electric ? 'electricOff' : v.air ? 'airOff' : null);
/** Closed out of the store: with both pumps off; a store that was used up before comes back only with them. */
const shutHelp = (id) => (v) => (v[id] === 1 && v[lever(id)] === SHUT ? null : v.weak ? pumpsHelp(v) || 'storeRises' : v[lever(id)] !== SHUT ? NAME[id] + 'Shut' : 'moves');
const annularShut = shutHelp('annular'), pipeShut = shutHelp('pipeRams');

const lever3 = (id, part) => ({ id, kind: 'lever', row: true, cmd: 'set' + LEVERS[id], field: lever(id), part, positions: [['open', OPEN], ['middle', MIDDLE], ['close', SHUT]].map(([p, arg]) => ({ id: p, arg })) });
export const closing = {
  id: 'closing',
  items: ['hs-bop-accumulator'],
  parts: ['bottles', 'bank', 'pumps', 'electric', 'air', 'tank', 'panel', 'gauge_store', 'gauge_annular', 'gauge_rams', 'lever_annular', 'lever_pipe', 'lever_blind', 'cover', 'lamps'],
  machine, effects, rules, hints,
  controls: [
    lever3('annular', 'lever_annular'), lever3('pipeRams', 'lever_pipe'), lever3('blindRams', 'lever_blind'),
    { id: 'cover', kind: 'toggle', on: 'coverDown', off: 'coverUp', field: 'cover', words: 'cover', part: 'cover' },
    { id: 'electric', kind: 'toggle', on: 'electricAuto', off: 'electricOff', field: 'electric', words: 'auto', part: 'electric' },
    { id: 'air', kind: 'toggle', on: 'airAuto', off: 'airOff', field: 'air', words: 'auto', part: 'air' },
    { id: 'bank', kind: 'toggle', on: 'bankOpen', off: 'bankShut', field: 'bank', words: 'valve', part: 'bank' },
  ],
  readouts: [
    { id: 'store', field: 'storePercent', max: 100 }, { id: 'pumps', words: 'pumps' },
    { id: 'annular', field: 'annularState', words: 'element' }, { id: 'pipeRams', field: 'pipeRamsState', words: 'element' }, { id: 'blindRams', field: 'blindRamsState', words: 'element' },
  ],
  /**
   * moves   lever_annular, lever_pipe, lever_blind 0 open .. 0.5 middle .. 1 closed; cover 0 down | 1 up; bank 0 shut .. 1 open; electric, air 0 | 1 (switches);
   *         store, on_annular, on_rams 0..1 (gauges); lamp_run, lamp_air and lamp_<element>_open, lamp_<element>_shut 0 | 1; annular, ram_pipe, ram_blind 0 open .. 1 closed
   * effects hole 'pipe' | 'empty'; pump, airPump 0 | 1: what one hears and feels of the pumps
   */
  scene(v) {
    const at = (id) => (v[lever(id)] + 1) / 2, on = (id) => (v[lever(id)] === SHUT ? v.store : 0), lamp = (x) => (x ? 1 : 0);
    return {
      moves: {
        lever_annular: at('annular'), lever_pipe: at('pipeRams'), lever_blind: at('blindRams'), cover: v.cover ? 0 : 1, bank: v.bankAt, electric: lamp(v.electric), air: lamp(v.air),
        store: v.store, on_annular: round(on('annular'), 3), on_rams: round(Math.max(on('pipeRams'), on('blindRams')), 3), lamp_run: lamp(v.runs), lamp_air: lamp(v.airRuns),
        lamp_annular_open: lamp(v.annular === 0), lamp_annular_shut: lamp(v.annular === 1), lamp_pipe_open: lamp(v.pipeRams === 0), lamp_pipe_shut: lamp(v.pipeRams === 1),
        lamp_blind_open: lamp(v.blindRams === 0), lamp_blind_shut: lamp(v.blindRams === 1),
        annular: v.annular, ram_pipe: v.pipeRams, ram_blind: v.blindRams,
      },
      effects: { hole: v.hole, pump: lamp(v.runs), airPump: lamp(v.airRuns) },
    };
  },
  lessons: [
    {
      id: 'works', mode: 'learn', start: { store: 0.3, line: 0.3, electric: false, air: false },
      steps: [
        { id: 'store', part: 'bottles', demo: [2, ['electricAuto'], ['airAuto'], (v) => v.store >= 0.99, 1] },
        { id: 'lever', part: 'lever_annular', demo: [2, ['setAnnular', MIDDLE], ['setAnnular', SHUT], (v) => v.annular === 1, 2] },
        { id: 'refill', part: 'pumps', demo: [(v) => v.store >= 0.99, 1, ['setAnnular', MIDDLE], ['setAnnular', OPEN], (v) => v.annular === 0, (v) => v.pumps === 'run', (v) => v.store >= 0.99, 1] },
        { id: 'dark', part: 'gauge_store', demo: [1, ['electricOff'], ['airOff'], 2, ['setAnnular', SHUT], (v) => v.annular === 1, 1, ['setPipeRams', SHUT], (v) => v.pipeRams === 1, 2] },
        { id: 'cover', part: 'cover', demo: [['electricAuto'], ['airAuto'], ['setAnnular', OPEN], ['setPipeRams', OPEN], 2, ['coverUp'], 3, ['coverDown'], 1] },
        { id: 'ready', part: 'panel', demo: [(v) => v.ready, 1] },
      ],
    },
    {
      id: 'ready', mode: 'guided', start: { store: 0.34, line: 0.12, bank: false, bankAt: 0, electric: false, air: false, pipeRamsLever: MIDDLE, cover: false },
      steps: [
        { id: 'bottles', part: 'bank', goal: (v) => !bankHelp(v) && v.bankAt === 1, help: (v) => bankHelp(v) || 'evens' },
        { id: 'pumps', part: 'electric', goal: (v) => !pumpsHelp(v), help: pumpsHelp },
        { id: 'levers', part: 'lever_pipe', goal: (v) => !pumpsHelp(v) && !leversHelp(v), help: (v) => pumpsHelp(v) || leversHelp(v) },
        { id: 'cover', part: 'cover', goal: (v) => !pumpsHelp(v) && !leversHelp(v) && v.cover, help: (v) => pumpsHelp(v) || leversHelp(v) || 'coverDown' },
        { id: 'full', part: 'gauge_store', hold: 2, goal: (v) => !readyHelp(v), help: readyHelp },
      ],
    },
    {
      id: 'dark', mode: 'guided',
      steps: [
        { id: 'off', part: 'electric', goal: (v) => !offHelp(v), help: offHelp },
        { id: 'annular', part: 'lever_annular', goal: (v) => !annularShut(v), help: annularShut },
        { id: 'rams', part: 'lever_pipe', goal: (v) => !annularShut(v) && !pipeShut(v), help: (v) => annularShut(v) || pipeShut(v) },
        { id: 'back', part: 'electric', goal: (v) => !pumpsHelp(v) && v.store >= 0.6, help: (v) => pumpsHelp(v) || 'storeRises' },
        { id: 'open', part: 'panel', hold: 2, goal: (v) => !readyHelp(v), help: readyHelp },
      ],
    },
    { id: 'practice', mode: 'practice', start: { hole: 'empty' }, discover: ['annularShut', 'pipeShut', 'blindShut', 'pumpStarts', 'airHelps', 'pumpsStop', 'middle', 'tooWeak', 'bottlesShut'] },
    {
      id: 'check', mode: 'assess', warm: 6,
      start(rng) {
        const cause = ['pumpsOff', 'bottlesShut', 'leverMiddle', 'leaks'][Math.floor(rng() * 4)], one = rng() < 0.5;
        return {
          pumpsOff: { store: 0.62, line: 0.62, electric: false, air: false },
          bottlesShut: { store: 0.9, line: 1, bank: false, bankAt: 0 },
          leverMiddle: { [one ? 'annularLever' : 'pipeRamsLever']: MIDDLE },
          leaks: { leak: one ? 'annular' : 'pipeRams' },
        }[cause];
      },
      question: {
        kind: 'one', options: ['pumpsOff', 'bottlesShut', 'leverMiddle', 'leaks'],
        truth: (s) => (s.leak ? 'leaks' : !s.bank ? 'bottlesShut' : !s.electric ? 'pumpsOff' : 'leverMiddle'),
      },
      need: (v) => (!v.bank ? 1 : !v.electric ? 2 : v.annularLever === MIDDLE || v.pipeRamsLever === MIDDLE ? 1 : 0),
      criteria: [
        { id: 'cause', repeat: 'works', test: ({ answered }) => answered.right },
        { id: 'ready', repeat: 'ready', test: ({ view: v, state }) => (state.leak ? v.bank && v.electric && v.air && v.cover && allOpen(state) : v.ready) },
        { id: 'quiet', must: false, repeat: 'practice', test: ({ seen }) => !seen('annularShut', 'pipeShut', 'blindShut') },
        { id: 'goodOrder', must: false, repeat: 'ready', test: ({ harm, refused }) => harm() === 0 && refused() === 0 },
        { id: 'noSpare', must: false, repeat: 'practice', test: ({ accepted, need }) => accepted <= need + 2 },
      ],
    },
  ],
};
export { P as CLOSING };
