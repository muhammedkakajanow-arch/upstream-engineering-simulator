// Scripted players for the training lessons: they use only the public functions of src/ops.
import { act, advance, answer, createTraining, handIn, tickTraining, trainingView } from '../src/ops/training.js';
import { FIXED_DT } from '../src/ops/machine.js';

export const wait = (t, seconds) => { for (let k = Math.round(seconds / FIXED_DT); k > 0; k--) tickTraining(t); return t; };
/** Ticks until test(view of the machine) holds; false when it takes longer than `limit` seconds. */
export function until(t, test, limit = 120) {
  for (let k = 0; k < limit / FIXED_DT; k++) { if (test(t.view)) return true; tickTraining(t); }
  return false;
}

/** Follows the help sentences: does what the hint of the present sentence says, otherwise waits. */
export function followHelp(t, limit = 400, trace = null) {
  const start = t.n;
  while (t.phase === 'run' && (t.n - start) * FIXED_DT < limit) {
    wait(t, 0.2);
    if (t.phase !== 'run') break;
    const hint = t.helpKey && t.def.module.hints[t.helpKey];
    if (hint && hint.cmd) { const r = act(t, hint.cmd, hint.arg); if (trace) trace.push([t.index, t.helpKey, hint.cmd, r.ok ? 'ok' : r.key]); }
  }
  return t.phase === 'done';
}

/** All single actions that the screen offers: [{ cmd, arg }]. */
export const offered = (t) => trainingView(t).controls.flatMap((c) => c.actions.map((a) => ({ cmd: a.cmd, arg: a.arg })));

export { act, advance, answer, createTraining, handIn, tickTraining, trainingView };
