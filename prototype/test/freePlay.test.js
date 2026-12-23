import { describe, it, expect } from 'vitest';
import { createFreePlay, dispatchFreePlay, tickFreePlay, viewFreePlay, runFreePlayScript, createModeState, selectMode, returnHome } from '../src/sim/freePlay.js';
import { FIXED_DT, createState, snapshot } from '../src/sim/circulation.js';
const ticks = (state, seconds) => { for (let i = 0; i < Math.round(seconds / FIXED_DT); i++) tickFreePlay(state); };

describe('Free Play sandbox', () => {
  it('starts on a fresh stopped baseline', () => {
    const state = createFreePlay();
    expect(viewFreePlay(state).model).toEqual(snapshot(createState()));
    expect(state.rejected).toBe(0);
  });
  it('accepts repeated target, start and stop commands', () => {
    const state = createFreePlay();
    expect(dispatchFreePlay(state, 'spmUp').ok).toBe(true);
    expect(dispatchFreePlay(state, 'spmUp').ok).toBe(true);
    expect(state.model.targetSpm).toBe(80);
    expect(dispatchFreePlay(state, 'start').ok).toBe(true);
    ticks(state, 2);
    expect(state.model.spm).toBeGreaterThan(0);
    expect(dispatchFreePlay(state, 'stop').ok).toBe(true);
    ticks(state, 2);
    expect(state.model.spm).toBeLessThan(30);
    expect(dispatchFreePlay(state, 'start').ok).toBe(true);
    expect(state.model.pumpOn).toBe(true);
  });
  it('uses only the existing 0–120 SPM control bounds', () => {
    const state = createFreePlay();
    for (let i = 0; i < 10; i++) dispatchFreePlay(state, 'spmUp');
    expect(state.model.targetSpm).toBe(120);
    dispatchFreePlay(state, 'spmUp');
    expect(state.model.targetSpm).toBe(120);
    for (let i = 0; i < 20; i++) dispatchFreePlay(state, 'spmDown');
    expect(state.model.targetSpm).toBe(0);
  });
  it('reset returns all model state and counters to the baseline', () => {
    const state = createFreePlay();
    dispatchFreePlay(state, 'spmUp');
    dispatchFreePlay(state, 'start');
    ticks(state, 5);
    expect(state.model.time).toBeGreaterThan(0);
    dispatchFreePlay(state, 'reset');
    expect(viewFreePlay(state).model).toEqual(snapshot(createState()));
    expect(state.rejected).toBe(0);
    expect(state.model.events).toEqual([]);
  });
  it('rejects invalid input without changing the model', () => {
    const state = createFreePlay();
    const before = JSON.stringify(state.model);
    for (const action of ['begin', 'continue', 'fault', '', undefined, null, 3]) expect(dispatchFreePlay(state, action).ok).toBe(false);
    expect(JSON.stringify(state.model)).toBe(before);
    expect(state.rejected).toBe(7);
  });
  it('answers every input with a key and its values', () => {
    const state = createFreePlay();
    expect(dispatchFreePlay(state, 'spmUp')).toEqual({ ok: true, key: 'free.targetUp', params: { spm: 70 } });
    expect(state.feedback).toEqual({ ok: true, key: 'free.targetUp', params: { spm: 70 } });
    expect(dispatchFreePlay(state, 'spmDown')).toEqual({ ok: true, key: 'free.targetDown', params: { spm: 60 } });
    expect(dispatchFreePlay(state, 'start')).toEqual({ ok: true, key: 'free.started' });
    expect(dispatchFreePlay(state, 'stop')).toEqual({ ok: true, key: 'free.stopped' });
    expect(dispatchFreePlay(state, 'fault')).toEqual({ ok: false, key: 'free.unavailable' });
    expect(dispatchFreePlay(state, 'reset')).toEqual({ ok: true, key: 'free.reset' });
  });
  it('replays identical input scripts deterministically', () => {
    const script = [
      { at: 0, action: 'spmUp' }, { at: 1, action: 'start' }, { at: 8, action: 'spmUp' },
      { at: 12, action: 'stop' }, { at: 16, action: 'start' }, { at: 24, action: 'reset' },
    ];
    const a = runFreePlayScript(script, 30);
    const b = runFreePlayScript(script, 30);
    expect(a.results).toEqual(b.results);
    expect(viewFreePlay(a.state)).toEqual(viewFreePlay(b.state));
  });
});
describe('Mode selection', () => {
  it('starts at home and enters either supported mode', () => {
    const state = createModeState();
    expect(state.current).toBe('home');
    expect(selectMode(state, 'guided')).toBe(true);
    expect(state.current).toBe('guided');
    expect(selectMode(state, 'freePlay')).toBe(true);
    expect(state.current).toBe('freePlay');
  });
  it('returns home and rejects unsupported modes', () => {
    const state = createModeState();
    expect(selectMode(state, 'admin')).toBe(false);
    expect(state.current).toBe('home');
    selectMode(state, 'guided');
    expect(returnHome(state)).toBe('home');
    expect(state.current).toBe('home');
  });
});
