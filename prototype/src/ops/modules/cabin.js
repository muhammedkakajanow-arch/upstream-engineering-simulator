// Training module "Driller's cabin" (ROADMAP 1e.7): the loop and the hoist behind one console. ILLUSTRATIVE
// (Class C): two prototype models side by side with a few plain links between them. No drilling is
// simulated: the exercise ends above the bottom of the hole. The first lesson is the five-step exercise of
// src/learn/consoleTask.js (ROADMAP 1d.7), run by the common framework.
import { PARAMS } from '../../sim/circulation.js';
import { CONSOLE_STEPS, beginConsoleStep } from '../../learn/consoleTask.js';
import { clamp, keysOf, round } from '../machine.js';
import { CIRCULATION_STATE, circulationCommands, circulationControls, circulationEffects, circulationHints, circulationReadouts, circulationRules, circulationScene, loopHelp, stepCirculation, viewCirculation } from './circulation.js';
import { HOIST_STATE, hoistCommands, hoistControls, hoistEffects, hoistHints, hoistReadouts, hoistRules, hoistScene, restHelp, stepHoist, viewHoist } from './hoist.js';

const P = Object.freeze({
  bottom: 0.1, bed: 0.12, // height of the block with the bit on the bottom; thickness of the settled cuttings above it
  wash: 0.035, settle: 0.008, // share of the bed per second: washed away by the flow, settling without it
  rest: 0.6, // share of the string that still hangs on the hook when the bit rests on the cuttings
  needGpm: 100,
});

const guard = (command, test) => ({ when: (s, arg) => (command.when ? command.when(s, arg) : null) || test(s), do: command.do });
const wet = (s) => s.pumpOn || s.spm > 0 || s.sppPsi > 30;

const machine = {
  id: 'cabin',
  initial: { ...CIRCULATION_STATE, ...HOIST_STATE, bed: 1 },
  commands: {
    ...circulationCommands, ...hoistCommands,
    start: guard(circulationCommands.start, (s) => (s.connected ? null : 'openEnd')),
    disconnect: guard(hoistCommands.disconnect, (s) => (wet(s) ? 'mudInString' : null)),
  },
  step(s, dt) {
    stepCirculation(s, dt);
    const washing = s.flowInGpm > P.needGpm && s.connected && !s.slips;
    s.bed = clamp(s.bed + (washing ? -P.wash * (s.rpm > 10 ? 1.6 : 1) : s.flowInGpm > 0 ? 0 : P.settle) * dt, 0, 1);
    stepHoist(s, dt, { floor: Math.min(P.bottom + P.bed * s.bed, Math.max(P.bottom, s.height)), onFloor: s.bed > 0.05 ? 'cuttings' : 'bottom', rest: P.rest });
  },
  view: (s) => ({ ...viewCirculation(s), ...viewHoist(s), clean: s.bed < 0.05, bed: round(s.bed, 3) }),
};

const effects = (a, b) => [...circulationEffects(a, b), ...hoistEffects(a, b), ...keysOf([
  ['touchesCuttings', b.limit === 'cuttings' && a.limit !== 'cuttings'], ['touchesBottom', b.limit === 'bottom' && a.limit !== 'bottom'], ['cleaned', b.clean && !a.clean],
])];

const flowing = (v) => v.flowInGpm > P.needGpm;
const rules = {
  ...circulationRules, ...hoistRules,
  lever: (v, arg) => hoistRules.lever(v, arg) || (arg < 0 && !v.slips && !flowing(v) ? 'lowerDry' : arg < 0 && !v.slips && !v.atRpm ? 'lowerNoTurn' : arg === -2 && !v.slips ? 'lowerFast' : null),
  startRotation: (v) => (!v.slips && !flowing(v) ? 'turnDry' : null),
  stop: (v) => (!v.slips && v.block === 'down' ? 'stopWhileLowering' : null),
};
const hints = { ...circulationHints, ...hoistHints, moreFlow: { cmd: 'spmUp' } };

const flowHelp = (v) => loopHelp(v) || (!flowing(v) ? 'moreFlow' : null);
const turnHelp = (v) => flowHelp(v) || (!v.rotating ? 'startRotation' : !v.atRpm ? 'turning' : null);
const lowHelp = (v) => (v.brake ? (v.lever !== 0 ? 'leverZero' : 'brakeHolds') : v.lever >= 0 ? 'leverDown' : 'goingDown');
const NEAR_BOTTOM = 0.3;

// the hints of the older exercise, whose help sentences stand in the namespace `console`
const consoleHints = {
  'console.help.pumpsOff': { cmd: 'start' }, 'console.help.zeroRate': { cmd: 'spmUp' }, 'console.help.noRoom': { cmd: 'spmDown' }, 'console.help.raiseMore': { cmd: 'spmUp' },
  'console.help.speedingUp': {}, 'console.help.pumpsOn': { cmd: 'stop' }, 'console.help.slowingDown': {}, 'console.help.pumpsOnAgain': { cmd: 'stop' },
};
const MAX_FLOW = PARAMS.spmMax * PARAMS.displacementGalPerStroke;
const consoleSteps = CONSOLE_STEPS.map((s) => ({
  id: s.id, textKey: 'console.steps.' + s.id, part: { steady: 'screen_right', raise: 'screen_left', lag: 'screen_right', stop: 'console', drain: 'screen_right' }[s.id],
  mem: (v) => beginConsoleStep({ spmMax: PARAMS.spmMax, spmStep: PARAMS.spmStep, maxFlow: MAX_FLOW }, v),
  goal: (v, { mem }) => s.done(v, mem),
  help: (v, { mem }) => { const key = s.help(v, mem); return key ? 'console.help.' + key : null; },
}));
const ON_HOOK = { height: 0.5, seat: 0.5, connected: true, slips: false, slipsPos: 0, load: 1 };

export const cabin = {
  id: 'cabin',
  items: ['hs-driller-cabin'],
  parts: ['console', 'screen_left', 'screen_right', 'lever', 'brake', 'gauge', 'pump', 'flowline', 'standpipe_valve', 'shaker', 'relief', 'block', 'top_drive', 'quill', 'slips', 'weight'],
  textFrom: ['circulation', 'hoist'],
  machine, effects, rules, hints: { ...hints, ...consoleHints },
  controls: [...circulationControls, ...hoistControls],
  readouts: [...circulationReadouts, ...hoistReadouts],
  /** moves and effects of the modules `circulation` and `hoist` together; effects.cuttings 0..1: settled cuttings on the bottom */
  scene(v) {
    const c = circulationScene(v), h = hoistScene(v);
    return { moves: { ...c.moves, ...h.moves }, effects: { ...c.effects, ...h.effects, cuttings: v.bed } };
  },
  lessons: [
    { id: 'console', mode: 'guided', controls: ['pumps', 'rate'], readouts: ['spm', 'sppPsi', 'flowInGpm', 'flowOutGpm', 'pitBbl'], start: ON_HOOK, steps: consoleSteps },
    {
      id: 'combine', mode: 'guided', start: { ...ON_HOOK, targetSpm: 60, rpmTarget: 60 }, controls: ['pumps', 'rate', 'rotation', 'rpm', 'lever', 'brake'],
      steps: [
        { id: 'circulate', part: 'flowline', hold: 2, goal: (v) => !flowHelp(v) && v.settled, help: (v) => flowHelp(v) || 'waitReturn' },
        { id: 'rotate', part: 'top_drive', hold: 2, goal: (v) => !turnHelp(v), help: turnHelp },
        { id: 'lower', part: 'block', goal: (v) => !turnHelp(v) && v.height <= NEAR_BOTTOM, help: (v) => turnHelp(v) || lowHelp(v) },
        { id: 'hold', part: 'brake', hold: 2, goal: (v) => !turnHelp(v) && !restHelp(v) && v.brake && v.height <= NEAR_BOTTOM + 0.02, help: (v) => turnHelp(v) || (v.height > NEAR_BOTTOM + 0.02 ? lowHelp(v) : restHelp(v) || 'setBrake') },
      ],
    },
    { id: 'practice', mode: 'practice', start: ON_HOOK, discover: ['lags', 'settles', 'cleaned', 'touchesCuttings', 'touchesBottom', 'limitCrown'] },
  ],
};
