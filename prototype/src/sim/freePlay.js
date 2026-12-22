import { createState, applyCommand, step, snapshot, FIXED_DT } from './circulation.js';

const COMMANDS = new Set(['start', 'stop', 'spmUp', 'spmDown']);
const AVAILABLE_MODES = new Set(['guided', 'freePlay', 'explore']);

export function createModeState() { return { current: 'home' }; }
export function selectMode(state, mode) {
  if (!state || !AVAILABLE_MODES.has(mode)) return false;
  state.current = mode;
  return true;
}
export function returnHome(state) {
  if (!state) return 'home';
  state.current = 'home';
  return state.current;
}

export function createFreePlay() { return { model: createState(), feedback: null, rejected: 0 }; }
function accept(state, text) {
  state.feedback = { ok: true, text };
  return { ok: true, text };
}
function reject(state, text) {
  state.rejected += 1;
  state.feedback = { ok: false, text };
  return { ok: false, text };
}
export function dispatchFreePlay(state, action) {
  if (action === 'reset') {
    Object.assign(state, createFreePlay());
    return accept(state, 'Model reset to the stopped baseline.');
  }
  if (!COMMANDS.has(action)) return reject(state, 'Input is not available in Free Play.');
  try { applyCommand(state.model, action); }
  catch { return reject(state, 'The model rejected this input.'); }
  const messages = {
    start: 'Illustrative circulation started.',
    stop: 'Illustrative circulation stopped.',
    spmUp: 'Target increased to ' + state.model.targetSpm + ' SPM.',
    spmDown: 'Target decreased to ' + state.model.targetSpm + ' SPM.',
  };
  return accept(state, messages[action]);
}
export function tickFreePlay(state, dt = FIXED_DT) { step(state.model, dt); return state; }
export function viewFreePlay(state) {
  return { phase: 'freePlay', stepId: 'freePlay', model: snapshot(state.model), feedback: state.feedback, rejected: state.rejected };
}
export function runFreePlayScript(script, durationSec) {
  const state = createFreePlay();
  const results = [];
  const count = Math.round(durationSec / FIXED_DT);
  const pending = [...script].map((e, i) => ({ ...e, i })).sort((a, b) => a.at - b.at || a.i - b.i);
  for (let n = 0; n <= count; n++) {
    const now = Math.round(n * FIXED_DT * 1e6) / 1e6;
    while (pending.length && pending[0].at <= now + 1e-9) {
      const event = pending.shift();
      results.push({ at: event.at, action: event.action, ...dispatchFreePlay(state, event.action) });
    }
    if (n < count) tickFreePlay(state);
  }
  return { state, results };
}
