import { describe, it, expect } from 'vitest';
import { createSession, dispatch, tick, view, summary, runSessionScript, STEPS } from '../src/sim/flowLab.js';
import { FIXED_DT } from '../src/sim/circulation.js';

const ticks = (s, sec) => {
  for (let i = 0; i < Math.round(sec / FIXED_DT); i++) tick(s);
};

// Advances until the current step's observation is ready (bounded).
const waitReady = (s, maxSec = 120) => {
  for (let i = 0; i < maxSec / FIXED_DT && !s.ready; i++) tick(s);
  return s.ready;
};

const happyPath = [
  { at: 1, action: 'begin' },
  { at: 2, action: 'confirm' },
  { at: 3, action: 'spmUp' },
  { at: 4, action: 'start' },
  { at: 40, action: 'continue' },
  { at: 41, action: 'stop' },
  { at: 80, action: 'continue' },
];

describe('Flow Response Lab session', () => {
  it('starts on the briefing with no progress', () => {
    const v = view(createSession());
    expect(v).toMatchObject({ phase: 'briefing', stepId: 'briefing', completed: 0, progress: 0, summary: null });
    expect(v.model.pumpOn).toBe(false);
  });

  it('progresses through all four guided steps to completion', () => {
    const s = createSession();
    expect(dispatch(s, 'begin').ok).toBe(true);
    expect(view(s)).toMatchObject({ stepId: 'baseline', stepNumber: 1, completed: 0 });

    expect(dispatch(s, 'confirm').ok).toBe(true);
    expect(view(s)).toMatchObject({ stepId: 'start', stepNumber: 2, completed: 1 });

    expect(dispatch(s, 'start').ok).toBe(true);
    expect(view(s)).toMatchObject({ stepId: 'rampUp', stepNumber: 3, completed: 2, ready: false });
    expect(s.model.pumpOn).toBe(true);

    expect(waitReady(s)).toBe(true);
    // Returns lag: they catch up only after the pump has reached its target.
    expect(s.marks.returnsCaughtUpAt).toBeGreaterThan(s.marks.targetReachedAt);
    expect(dispatch(s, 'continue').ok).toBe(true);
    expect(view(s)).toMatchObject({ stepId: 'stop', stepNumber: 4, completed: 3 });

    expect(dispatch(s, 'stop').ok).toBe(true);
    expect(s.ready).toBe(false);
    expect(waitReady(s)).toBe(true);
    // Returns decay more slowly than the pump stops.
    expect(s.marks.returnsDecayedAt).toBeGreaterThan(s.marks.pumpStoppedAt);
    expect(dispatch(s, 'continue').ok).toBe(true);

    const v = view(s);
    expect(v).toMatchObject({ phase: 'complete', completed: STEPS.length, progress: 1 });
    expect(v.summary).toMatchObject({ targetSpm: 60, steadyFlowGpm: 240, rejectedInputs: 0 });
    expect(v.summary.returnsLagBehindPumpSec).toBeGreaterThan(0);
    expect(v.summary.returnsDecaySec).toBeGreaterThan(v.summary.pumpStopSec);
    expect(v.summary.pitDipBbl).toBeGreaterThan(0);
  });

  it('answers every input with a key and its values', () => {
    const s = createSession();
    expect(dispatch(s, 'start')).toEqual({ ok: false, key: 'guided.readBriefing' });
    expect(dispatch(s, 'x')).toEqual({ ok: false, key: 'guided.unknownInput', params: { input: 'x' } });
    dispatch(s, 'begin');
    expect(dispatch(s, 'spmUp')).toEqual({ ok: true, key: 'guided.targetSet', params: { spm: 70 } });
    expect(view(s).feedback).toEqual({ ok: true, key: 'guided.targetSet', params: { spm: 70 } });
  });

  it('replays deterministically for an identical input script', () => {
    const a = runSessionScript(happyPath, 90);
    const b = runSessionScript(happyPath, 90);
    expect(a.results).toEqual(b.results);
    expect(view(a.session)).toEqual(view(b.session));
    expect(a.session.phase).toBe('complete');
    expect(summary(a.session).targetSpm).toBe(70);
    expect(a.results.every((r) => r.ok)).toBe(true);
  });

  it('restart returns to a fresh briefing from any point', () => {
    for (const cut of [0, 2, 4, 5, 6, 7]) {
      const { session } = runSessionScript(happyPath.slice(0, cut), 90);
      expect(dispatch(session, 'restart').ok).toBe(true);
      const fresh = view(createSession());
      expect(view(session)).toEqual({ ...fresh, feedback: session.feedback });
      expect(session.rejected).toBe(0);
      expect(session.marks).toEqual({});
    }
  });

  it('a restarted run replays identically to a first run', () => {
    const first = runSessionScript(happyPath, 90).session;
    const s = createSession();
    dispatch(s, 'begin');
    dispatch(s, 'confirm');
    dispatch(s, 'start');
    ticks(s, 10);
    dispatch(s, 'restart');
    const offset = happyPath.map((e) => ({ ...e }));
    // Re-run the same script on the restarted session.
    let n = 0;
    const pending = [...offset];
    while (n <= 900) {
      const now = Math.round(n * FIXED_DT * 1e6) / 1e6;
      while (pending.length && pending[0].at <= now + 1e-9) dispatch(s, pending.shift().action);
      if (n < 900) tick(s);
      n++;
    }
    expect(view(s).summary).toEqual(view(first).summary);
    expect(view(s).model).toEqual(view(first).model);
  });

  describe('invalid and out-of-order input', () => {
    it('rejects model commands before the briefing is accepted', () => {
      const s = createSession();
      for (const a of ['start', 'stop', 'spmUp', 'confirm', 'continue']) {
        expect(dispatch(s, a).ok).toBe(false);
      }
      expect(s.model.pumpOn).toBe(false);
      expect(s.model.targetSpm).toBe(60);
      expect(view(s).phase).toBe('briefing');
      expect(s.rejected).toBe(5);
    });

    it('rejects starting the pump before the baseline is checked', () => {
      const s = createSession();
      dispatch(s, 'begin');
      const r = dispatch(s, 'start');
      expect(r.ok).toBe(false);
      expect(s.model.pumpOn).toBe(false);
      expect(view(s).stepId).toBe('baseline');
    });

    it('cannot skip ahead with continue', () => {
      const s = createSession();
      dispatch(s, 'begin');
      expect(dispatch(s, 'continue').ok).toBe(false);
      dispatch(s, 'confirm');
      expect(dispatch(s, 'continue').ok).toBe(false);
      dispatch(s, 'start');
      tick(s);
      expect(dispatch(s, 'continue').ok).toBe(false); // returns have not caught up
      expect(view(s).stepId).toBe('rampUp');
    });

    it('rejects stopping during the ramp-up observation and keeps the model running', () => {
      const s = createSession();
      dispatch(s, 'begin');
      dispatch(s, 'confirm');
      dispatch(s, 'start');
      ticks(s, 2);
      expect(dispatch(s, 'stop').ok).toBe(false);
      expect(s.model.pumpOn).toBe(true);
      expect(view(s).stepId).toBe('rampUp');
    });

    it('locks the target during observations and rejects a zero target', () => {
      const s = createSession();
      dispatch(s, 'begin');
      for (let i = 0; i < 5; i++) expect(dispatch(s, 'spmDown').ok).toBe(true);
      expect(s.model.targetSpm).toBe(10);
      expect(dispatch(s, 'spmDown').ok).toBe(false);
      expect(s.model.targetSpm).toBe(10);
      dispatch(s, 'confirm');
      dispatch(s, 'start');
      expect(dispatch(s, 'spmUp').ok).toBe(false);
      expect(s.model.targetSpm).toBe(10);
    });

    it('rejects the upper end of the control range', () => {
      const s = createSession();
      dispatch(s, 'begin');
      for (let i = 0; i < 6; i++) expect(dispatch(s, 'spmUp').ok).toBe(true);
      expect(s.model.targetSpm).toBe(120);
      expect(dispatch(s, 'spmUp').ok).toBe(false);
    });

    it('does not complete the stop step until the pump has been stopped and returns have decayed', () => {
      const s = createSession();
      dispatch(s, 'begin');
      dispatch(s, 'confirm');
      dispatch(s, 'start');
      waitReady(s);
      dispatch(s, 'continue');
      ticks(s, 60); // waiting without stopping never makes the step ready
      expect(s.ready).toBe(false);
      expect(dispatch(s, 'continue').ok).toBe(false);
      dispatch(s, 'stop');
      ticks(s, 1);
      expect(dispatch(s, 'continue').ok).toBe(false); // still decaying
      expect(dispatch(s, 'start').ok).toBe(false); // no restart of the pump mid-observation
      expect(view(s).stepId).toBe('stop');
    });

    it('rejects unknown and malformed input without throwing or changing state', () => {
      const s = createSession();
      dispatch(s, 'begin');
      const before = JSON.stringify(s.model);
      for (const a of ['bogus', '', undefined, null, 42, '__proto__']) {
        expect(() => dispatch(s, a)).not.toThrow();
        expect(dispatch(s, a).ok).toBe(false);
      }
      expect(JSON.stringify(s.model)).toBe(before);
      expect(view(s).stepId).toBe('baseline');
    });

    it('rejects further input after completion except restart', () => {
      const { session } = runSessionScript(happyPath, 90);
      for (const a of ['start', 'stop', 'continue', 'confirm', 'begin']) {
        expect(dispatch(session, a).ok).toBe(false);
      }
      expect(session.phase).toBe('complete');
      expect(dispatch(session, 'restart').ok).toBe(true);
      expect(session.phase).toBe('briefing');
    });

    it('an out-of-order script never reaches completion', () => {
      const bad = [
        { at: 0, action: 'start' },
        { at: 1, action: 'continue' },
        { at: 2, action: 'begin' },
        { at: 3, action: 'start' },
        { at: 4, action: 'continue' },
        { at: 5, action: 'stop' },
        { at: 6, action: 'continue' },
        { at: 7, action: 'continue' },
        { at: 8, action: 'continue' },
      ];
      const { session, results } = runSessionScript(bad, 60);
      expect(session.phase).toBe('active');
      expect(view(session).stepId).toBe('baseline');
      expect(results.filter((r) => r.ok).map((r) => r.action)).toEqual(['begin']);
      expect(summary(session)).toBeNull();
    });
  });
});
