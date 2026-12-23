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

// Feedback is data: { ok, key, params? }. labText() in src/learn/labText.js makes the sentence.
export function createFreePlay() { return { model: createState(), feedback: null, rejected: 0 }; }
function accept(state, key, params) {
  state.feedback = { ok: true, key, ...(params && { params }) };
  return { ...state.feedback };
}
function reject(state, key) {
  state.rejected += 1;
  state.feedback = { ok: false, key };
  return { ...state.feedback };
}
export function dispatchFreePlay(state, action) {
  if (action === 'reset') {
    Object.assign(state, createFreePlay());
    return accept(state, 'free.reset');
  }
  if (!COMMANDS.has(action)) return reject(state, 'free.unavailable');
  try { applyCommand(state.model, action); }
  catch { return reject(state, 'free.refused'); }
  if (action === 'start') return accept(state, 'free.started');
  if (action === 'stop') return accept(state, 'free.stopped');
  return accept(state, action === 'spmUp' ? 'free.targetUp' : 'free.targetDown', { spm: state.model.targetSpm });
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
