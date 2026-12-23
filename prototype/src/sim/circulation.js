// Prototype 0.1 PoC — illustrative mud-circulation model.
//
// ILLUSTRATIVE ONLY. All coefficients below are placeholder values chosen to
// produce a plausible-looking response for a UI demonstration. This is NOT a
// validated engineering model, NOT derived from an approved project
// document, and must NOT be used as an operational reference or instruction.
//
// The model is pure and deterministic: given the same initial state and the
// same sequence of commands and fixed time steps, it always produces the same
// result. It has no dependency on rendering, time-of-day or randomness.

export const FIXED_DT = 0.1; // seconds per simulation step

export const PARAMS = Object.freeze({
  displacementGalPerStroke: 4.0, // illustrative pump output per stroke
  spmMax: 120, // illustrative upper limit for the control
  spmStep: 10, // control increment
  spmRampPerSec: 15, // pump speed change rate
  sppCoefficient: 0.0108, // SPP = coeff * Q^2 (illustrative)
  returnLagSec: 4.0, // first-order lag on return flow
  initialPitBbl: 400,
  galPerBbl: 42,
});

export function createState() {
  return {
    time: 0,
    pumpOn: false,
    targetSpm: 60,
    spm: 0,
    flowInGpm: 0,
    flowOutGpm: 0,
    sppPsi: 0,
    pitBbl: PARAMS.initialPitBbl,
    strokes: 0,
    events: [],
  };
}

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const round = (v, dp) => {
  const f = 10 ** dp;
  return Math.round(v * f) / f;
};

// An event is data: { t: model time, key, params? }. The sentence for the screen is made by
// labText() in src/learn/labText.js; the model knows no language.
function log(state, key, params) {
  state.events.push({ t: round(state.time, 1), key, ...(params && { params }) });
  if (state.events.length > 50) state.events.shift();
}

// Commands are the only way the Driller UI changes the model.
export function applyCommand(state, cmd) {
  switch (cmd) {
    case 'start':
      if (!state.pumpOn) {
        state.pumpOn = true;
        log(state, 'event.started', { spm: state.targetSpm });
      }
      break;
    case 'stop':
      if (state.pumpOn) {
        state.pumpOn = false;
        log(state, 'event.stopped');
      }
      break;
    case 'spmUp':
      state.targetSpm = clamp(state.targetSpm + PARAMS.spmStep, 0, PARAMS.spmMax);
      log(state, 'event.target', { spm: state.targetSpm });
      break;
    case 'spmDown':
      state.targetSpm = clamp(state.targetSpm - PARAMS.spmStep, 0, PARAMS.spmMax);
      log(state, 'event.target', { spm: state.targetSpm });
      break;
    default:
      throw new Error(`Unknown command: ${cmd}`);
  }
  return state;
}

export function step(state, dt = FIXED_DT) {
  const P = PARAMS;
  const commanded = state.pumpOn ? state.targetSpm : 0;
  const maxDelta = P.spmRampPerSec * dt;
  state.spm += clamp(commanded - state.spm, -maxDelta, maxDelta);
  if (state.spm < 1e-9) state.spm = 0;

  state.strokes += (state.spm / 60) * dt;
  state.flowInGpm = state.spm * P.displacementGalPerStroke;
  state.sppPsi = P.sppCoefficient * state.flowInGpm ** 2;

  // Return flow lags pump output (illustrative first-order response).
  const alpha = dt / (P.returnLagSec + dt);
  state.flowOutGpm += alpha * (state.flowInGpm - state.flowOutGpm);
  if (state.flowOutGpm < 1e-6) state.flowOutGpm = 0;

  // Surface pit volume changes by (returns - suction).
  const netGalPerSec = (state.flowOutGpm - state.flowInGpm) / 60;
  state.pitBbl += (netGalPerSec * dt) / P.galPerBbl;

  state.time += dt;
  return state;
}

// Read-only, rounded view for display and tests.
export function snapshot(state) {
  return {
    time: round(state.time, 1),
    pumpOn: state.pumpOn,
    targetSpm: state.targetSpm,
    spm: round(state.spm, 1),
    flowInGpm: round(state.flowInGpm, 0),
    flowOutGpm: round(state.flowOutGpm, 0),
    sppPsi: round(state.sppPsi, 0),
    pitBbl: round(state.pitBbl, 1),
    strokes: Math.floor(state.strokes),
  };
}

// Run a scripted scenario: [{ at: seconds, cmd }]. Used by tests and demos.
export function runScript(script, durationSec) {
  const s = createState();
  const steps = Math.round(durationSec / FIXED_DT);
  const pending = [...script].sort((a, b) => a.at - b.at);
  for (let i = 0; i < steps; i++) {
    const now = round(i * FIXED_DT, 6);
    while (pending.length && pending[0].at <= now + 1e-9) applyCommand(s, pending.shift().cmd);
    step(s);
  }
  return s;
}
