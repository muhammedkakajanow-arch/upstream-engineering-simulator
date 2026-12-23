// Training module "Blowout preventers" (ROADMAP 1e.7): RECOGNITION ONLY. Which element can make the well
// tight around what stands in the hole. ILLUSTRATIVE (Class C). No operating sequence, no pressures, no
// closing times, no well control procedure: on a rig all of this follows the approved procedures.
import { shuffle } from '../../learn/rng.js';
import { keysOf, round, toward } from '../machine.js';

const TRAVEL = 2.5; // s, chosen for the picture
export const ELEMENTS = ['annular', 'pipeRams', 'blindRams'];
export const HOLES = ['pipe', 'collar', 'empty'];
const FITS = { annular: { pipe: true, collar: true, empty: true }, pipeRams: { pipe: true, collar: false, empty: false }, blindRams: { pipe: false, collar: false, empty: true } };

/** Elements that can make the well tight in this state. */
export const fitting = (s) => ELEMENTS.filter((id) => id !== s.outOfService && FITS[id][s.hole]);
const anyShut = (s) => ELEMENTS.some((id) => s[id] > 0 || s[id + 'Cmd']);

const element = (name, id, refuse) => ({
  ['close' + name]: { when: (s) => (s.outOfService === id ? 'outOfService' : s[id + 'Cmd'] ? 'already' : refuse(s)), do: (s) => { s[id + 'Cmd'] = 1; } },
  ['open' + name]: { when: (s) => (s[id + 'Cmd'] ? null : 'already'), do: (s) => { s[id + 'Cmd'] = 0; } },
});
const machine = {
  id: 'bop',
  initial: { hole: 'pipe', annular: 0, annularCmd: 0, pipeRams: 0, pipeRamsCmd: 0, blindRams: 0, blindRamsCmd: 0, outOfService: null },
  commands: {
    ...element('Annular', 'annular', () => null),
    ...element('PipeRams', 'pipeRams', (s) => (s.hole === 'collar' ? 'ramsTooSmall' : null)),
    ...element('BlindRams', 'blindRams', (s) => (s.hole !== 'empty' ? 'blindOnPipe' : null)),
    setHole: { when: (s, arg) => (!HOLES.includes(arg) ? 'unknown' : s.hole === arg ? 'already' : anyShut(s) ? 'closedNow' : null), do: (s, arg) => { s.hole = arg; } },
  },
  step(s, dt) { for (const id of ELEMENTS) s[id] = toward(s[id], s[id + 'Cmd'], dt / TRAVEL); },
  view(s) {
    const tight = ELEMENTS.filter((id) => s[id] >= 1 && FITS[id][s.hole]);
    return {
      hole: s.hole, annular: round(s.annular, 3), pipeRams: round(s.pipeRams, 3), blindRams: round(s.blindRams, 3),
      annularShut: s.annularCmd === 1, pipeRamsShut: s.pipeRamsCmd === 1, blindRamsShut: s.blindRamsCmd === 1,
      seals: tight, tight: tight.length > 0, outOfService: s.outOfService,
      well: tight.length ? (s.hole === 'empty' ? 'tight' : 'around') : s.pipeRams >= 1 ? 'gap' : 'open', // around: the inside of the pipe stays open
    };
  },
};

const NAMES = { annular: 'annular', pipeRams: 'pipeRams', blindRams: 'blindRams' };
const effects = (a, b) => keysOf([
  ...ELEMENTS.flatMap((id) => [[NAMES[id] + 'Closes', b[id + 'Shut'] && !a[id + 'Shut']], [NAMES[id] + 'Opens', !b[id + 'Shut'] && a[id + 'Shut']]]),
  ['annularSealsPipe', b.annular >= 1 && a.annular < 1 && b.hole === 'pipe'], ['annularSealsCollar', b.annular >= 1 && a.annular < 1 && b.hole === 'collar'],
  ['annularSealsEmpty', b.annular >= 1 && a.annular < 1 && b.hole === 'empty'],
  ['pipeRamsSeal', b.pipeRams >= 1 && a.pipeRams < 1 && b.hole === 'pipe'], ['pipeRamsGap', b.pipeRams >= 1 && a.pipeRams < 1 && b.hole === 'empty'],
  ['blindRamsSeal', b.blindRams >= 1 && a.blindRams < 1],
  ['holePipe', b.hole !== a.hole && b.hole === 'pipe'], ['holeCollar', b.hole !== a.hole && b.hole === 'collar'], ['holeEmpty', b.hole !== a.hole && b.hole === 'empty'],
]);
const COMMAND = { annular: 'closeAnnular', pipeRams: 'closePipeRams', blindRams: 'closeBlindRams' };

// situations of the assessment: what stands in the hole, and which element is out of service
const SITUATIONS = HOLES.flatMap((hole) => [{ id: hole, state: { hole } }, { id: hole + 'NoAnnular', state: { hole, outOfService: 'annular' } }]);

export const bop = {
  id: 'bop',
  items: ['hs-bop', 'hs-bop-accumulator'],
  parts: ['annular', 'ram_pipe', 'ram_blind', 'hole', 'side_outlets', 'control_unit'],
  machine, effects, rules: {}, hints: {},
  controls: [
    { id: 'hole', kind: 'select', cmd: 'setHole', field: 'hole', part: 'hole', positions: HOLES.map((id) => ({ id, arg: id })) },
    { id: 'annular', kind: 'toggle', on: 'closeAnnular', off: 'openAnnular', field: 'annularShut', words: 'element', part: 'annular' },
    { id: 'pipeRams', kind: 'toggle', on: 'closePipeRams', off: 'openPipeRams', field: 'pipeRamsShut', words: 'element', part: 'ram_pipe' },
    { id: 'blindRams', kind: 'toggle', on: 'closeBlindRams', off: 'openBlindRams', field: 'blindRamsShut', words: 'element', part: 'ram_blind' },
  ],
  readouts: [{ id: 'hole', words: 'hole' }, { id: 'well', words: 'well' }],
  /** Used by the assessment: commands that show the right answer on the model. */
  showAnswer: (ids) => ids.map((id) => COMMAND[id]),
  /**
   * moves   annular, ram_pipe, ram_blind 0 open .. 1 closed
   * effects hole 'pipe' | 'collar' | 'empty' (what to draw in the bore); tight 0 | 1; seals: ids of the elements that are tight;
   *         outOfService: id of an element to draw grayed, or null
   */
  scene: (v) => ({ moves: { annular: v.annular, ram_pipe: v.pipeRams, ram_blind: v.blindRams }, effects: { hole: v.hole, tight: v.tight ? 1 : 0, seals: v.seals, outOfService: v.outOfService } }),
  lessons: [
    {
      id: 'works', mode: 'learn',
      steps: [
        { id: 'stack', part: 'hole' },
        { id: 'annular', part: 'annular', demo: [1, ['closeAnnular'], (v) => v.annular >= 1, 3, ['openAnnular'], (v) => v.annular === 0] },
        { id: 'pipeRams', part: 'ram_pipe', demo: [1, ['closePipeRams'], (v) => v.pipeRams >= 1, 3, ['openPipeRams'], (v) => v.pipeRams === 0] },
        { id: 'collar', part: 'annular', demo: [['setHole', 'collar'], 2, ['closeAnnular'], (v) => v.annular >= 1, 3, ['openAnnular'], (v) => v.annular === 0] },
        { id: 'blindRams', part: 'ram_blind', demo: [['setHole', 'empty'], 2, ['closeBlindRams'], (v) => v.blindRams >= 1, 3, ['openBlindRams'], (v) => v.blindRams === 0] },
        { id: 'control', part: 'control_unit' },
      ],
    },
    { id: 'practice', mode: 'practice', discover: ['annularSealsPipe', 'annularSealsCollar', 'pipeRamsSeal', 'pipeRamsGap', 'blindRamsSeal', 'annularSealsEmpty'] },
    {
      id: 'whatCloses', mode: 'assess', controls: [], readouts: ['hole'],
      // four situations; each kind of hole comes up at least once
      rounds(rng) {
        const first = HOLES.map((hole) => SITUATIONS.filter((x) => x.state.hole === hole)[rng() < 0.5 ? 0 : 1]);
        const rest = shuffle(SITUATIONS.filter((x) => !first.includes(x)), rng);
        return shuffle([...first, rest[0]], rng);
      },
      question: { kind: 'many', options: ELEMENTS, rightSet: fitting },
      criteria: HOLES.map((hole) => ({ id: 'hole_' + hole, repeat: 'works', test: ({ rounds }) => rounds.filter((r) => r.state.hole === hole).every((r) => r.right) })),
    },
  ],
};
