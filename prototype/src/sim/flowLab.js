// Prototype 0.2 — "Flow Response Lab" guided learning activity (Issue #19).
//
// ILLUSTRATIVE ONLY. This is a conceptual guided interaction around the
// synthetic Prototype 0.1 circulation model (./circulation.js). It is NOT a
// drilling procedure, NOT a recommended operating envelope, NOT a
// fault-response procedure and NOT validated hydraulics training. The
// observation criteria below only describe when the *placeholder model* has
// visibly settled; they are not field thresholds or settings.
//
// The session is pure and deterministic: no rendering, no DOM, no clock, no
// randomness. It wraps the circulation model, owns the only path by which
// guided-activity input reaches it, advances it in fixed steps and decides
// step completion strictly from model state. Invalid or out-of-order input is
// rejected without changing the model and never completes a step.
//
// The session knows no language: steps are ids, feedback is { ok, key, params? }. The sentences are
// in src/i18n/locales/<lang>/lab.json, and src/learn/labText.js puts them together for the screen.

import { createState, applyCommand, step as stepModel, snapshot, FIXED_DT, PARAMS } from './circulation.js';

// Model-observation criteria (fractions of the illustrative model's own
// steady flow). Used only to decide when the placeholder response has
// visibly settled for the purpose of the guided walkthrough.
export const OBSERVATION = Object.freeze({
  returnsCaughtUpFraction: 0.95, // returns within 5 % of pump output
  returnsDecayedFraction: 0.05, // returns below 5 % of their pre-stop value
  minTargetSpm: PARAMS.spmStep, // activity needs a non-zero target to show a response
});

export const STEPS = Object.freeze(['baseline', 'start', 'rampUp', 'stop'].map((id) => Object.freeze({ id })));

const MODEL_COMMANDS = new Set(['start', 'stop', 'spmUp', 'spmDown']);
const SESSION_ACTIONS = new Set(['begin', 'confirm', 'continue', 'restart']);

const r1 = (v) => Math.round(v * 10) / 10;

export function createSession() {
  return {
    phase: 'briefing', // 'briefing' | 'active' | 'complete'
    stepIndex: 0, // index into STEPS while phase === 'active'
    ready: false, // current step's observation criterion has been met
    model: createState(),
    feedback: null, // { ok, key, params? } for the most recent input
    rejected: 0, // count of rejected (invalid / out-of-order) inputs
    marks: {}, // illustrative model timings captured for the summary
  };
}

export function currentStep(session) {
  return session.phase === 'active' ? STEPS[session.stepIndex] : null;
}

function accept(session, key, params) {
  session.feedback = { ok: true, key, ...(params && { params }) };
  return { ...session.feedback };
}

function reject(session, key, params) {
  session.rejected += 1;
  session.feedback = { ok: false, key, ...(params && { params }) };
  return { ...session.feedback };
}

function advance(session) {
  session.ready = false;
  if (session.stepIndex >= STEPS.length - 1) {
    session.phase = 'complete';
    session.marks.completedAt = r1(session.model.time);
  } else {
    session.stepIndex += 1;
  }
}

// Validates and applies one user input. Returns { ok, key, params? }; never throws
// for user input. Rejected input leaves the model untouched.
export function dispatch(session, action) {
  if (action === 'restart') {
    const fresh = createSession();
    Object.assign(session, fresh);
    return accept(session, 'guided.restarted');
  }
  if (!SESSION_ACTIONS.has(action) && !MODEL_COMMANDS.has(action)) {
    return reject(session, 'guided.unknownInput', { input: String(action) });
  }
  if (session.phase === 'briefing') {
    if (action === 'begin') {
      session.phase = 'active';
      session.stepIndex = 0;
      session.ready = false;
      return accept(session, 'guided.begun');
    }
    return reject(session, 'guided.readBriefing');
  }
  if (session.phase === 'complete') {
    return reject(session, 'guided.finished');
  }

  const m = session.model;
  const id = STEPS[session.stepIndex].id;

  switch (action) {
    case 'begin':
      return reject(session, 'guided.inProgress');

    case 'confirm':
      if (id !== 'baseline') return reject(session, 'guided.nothingToConfirm');
      if (m.pumpOn || m.spm > 0 || m.flowOutGpm > 0) return reject(session, 'guided.notAtRest');
      session.marks.baselinePitBbl = r1(m.pitBbl);
      advance(session);
      return accept(session, 'guided.baselineChecked');

    case 'spmUp':
    case 'spmDown': {
      if (id !== 'baseline' && id !== 'start') {
        return reject(session, 'guided.targetLocked');
      }
      const next = m.targetSpm + (action === 'spmUp' ? PARAMS.spmStep : -PARAMS.spmStep);
      if (next < OBSERVATION.minTargetSpm) return reject(session, 'guided.targetTooLow');
      if (next > PARAMS.spmMax) return reject(session, 'guided.targetTooHigh', { max: PARAMS.spmMax });
      applyCommand(m, action);
      return accept(session, 'guided.targetSet', { spm: m.targetSpm });
    }

    case 'start':
      if (id === 'baseline') return reject(session, 'guided.checkBaselineFirst');
      if (id !== 'start') return reject(session, m.pumpOn ? 'guided.alreadyRunning' : 'guided.startNotHere');
      applyCommand(m, 'start');
      session.marks.startedAt = r1(m.time);
      session.marks.targetSpm = m.targetSpm;
      advance(session);
      return accept(session, 'guided.started', { spm: m.targetSpm });

    case 'stop':
      if (id === 'rampUp') return reject(session, 'guided.keepCirculating');
      if (id !== 'stop' || !m.pumpOn) return reject(session, 'guided.notRunning');
      applyCommand(m, 'stop');
      session.marks.stoppedAt = r1(m.time);
      session.marks.returnsAtStopGpm = m.flowOutGpm;
      session.ready = false;
      return accept(session, 'guided.stopped');

    case 'continue':
      if (id === 'baseline') return reject(session, 'guided.useConfirm');
      if (id === 'start') return reject(session, 'guided.startFirst');
      if (!session.ready) {
        return reject(session, id === 'rampUp' ? 'guided.returnsRising' : m.pumpOn ? 'guided.stopFirst' : 'guided.returnsDecaying');
      }
      advance(session);
      return accept(session, 'guided.recorded');

    default:
      return reject(session, 'guided.notValidHere');
  }
}

// Advances the model one fixed step and re-evaluates the current step's
// observation criterion from model state only.
export function tick(session, dt = FIXED_DT) {
  const m = session.model;
  stepModel(m, dt);
  if (session.phase !== 'active') return session;

  const id = STEPS[session.stepIndex].id;
  const mk = session.marks;
  if (id === 'rampUp') {
    if (mk.targetReachedAt === undefined && m.spm >= m.targetSpm) mk.targetReachedAt = r1(m.time);
    if (m.pumpOn && m.spm >= m.targetSpm && m.flowInGpm > 0 && m.flowOutGpm >= OBSERVATION.returnsCaughtUpFraction * m.flowInGpm) {
      if (!session.ready) {
        session.ready = true;
        mk.returnsCaughtUpAt = r1(m.time);
        mk.steadyFlowGpm = Math.round(m.flowInGpm);
        mk.minPitBbl = r1(m.pitBbl);
      }
    }
  } else if (id === 'stop') {
    if (!m.pumpOn && mk.stoppedAt !== undefined) {
      if (mk.pumpStoppedAt === undefined && m.spm === 0) mk.pumpStoppedAt = r1(m.time);
      if (!session.ready && m.spm === 0 && m.flowOutGpm <= OBSERVATION.returnsDecayedFraction * mk.returnsAtStopGpm) {
        session.ready = true;
        mk.returnsDecayedAt = r1(m.time);
        mk.finalPitBbl = r1(m.pitBbl);
      }
    }
  }
  return session;
}

// Completion summary built only from recorded model timings (illustrative).
export function summary(session) {
  if (session.phase !== 'complete') return null;
  const k = session.marks;
  return {
    targetSpm: k.targetSpm,
    steadyFlowGpm: k.steadyFlowGpm,
    rampToTargetSec: r1(k.targetReachedAt - k.startedAt),
    returnsCatchUpSec: r1(k.returnsCaughtUpAt - k.startedAt),
    returnsLagBehindPumpSec: r1(k.returnsCaughtUpAt - k.targetReachedAt),
    pumpStopSec: r1(k.pumpStoppedAt - k.stoppedAt),
    returnsDecaySec: r1(k.returnsDecayedAt - k.stoppedAt),
    pitDipBbl: r1(k.baselinePitBbl - k.minPitBbl),
    pitAfterBbl: k.finalPitBbl,
    rejectedInputs: session.rejected,
  };
}

// Read-only view for the UI layer; labView() in src/learn/labText.js adds the texts.
export function view(session) {
  const s = currentStep(session);
  const completed = session.phase === 'complete' ? STEPS.length : session.phase === 'active' ? session.stepIndex : 0;
  return {
    phase: session.phase,
    stepId: s ? s.id : session.phase,
    stepNumber: s ? session.stepIndex + 1 : null,
    stepCount: STEPS.length,
    completed,
    progress: completed / STEPS.length,
    ready: session.ready,
    feedback: session.feedback,
    model: snapshot(session.model),
    summary: summary(session),
  };
}

// Deterministic replay: [{ at: seconds, action }] over a fixed duration.
// Returns the session and the per-input results, in order.
export function runSessionScript(script, durationSec) {
  const s = createSession();
  const results = [];
  const steps = Math.round(durationSec / FIXED_DT);
  const pending = [...script].map((e, i) => ({ ...e, i })).sort((a, b) => a.at - b.at || a.i - b.i);
  for (let n = 0; n <= steps; n++) {
    const now = Math.round(n * FIXED_DT * 1e6) / 1e6;
    while (pending.length && pending[0].at <= now + 1e-9) {
      const e = pending.shift();
      results.push({ at: e.at, action: e.action, ...dispatch(s, e.action) });
    }
    if (n < steps) tick(s);
  }
  return { session: s, results };
}
