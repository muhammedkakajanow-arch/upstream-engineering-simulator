import { describe, it, expect } from 'vitest';
import { createState, applyCommand, step, snapshot, runScript, PARAMS } from '../src/sim/circulation.js';

const script = [
  { at: 0, cmd: 'start' },
  { at: 5, cmd: 'spmUp' },
  { at: 20, cmd: 'spmDown' },
  { at: 40, cmd: 'stop' },
];

describe('illustrative circulation model', () => {
  it('starts idle with no flow or pressure', () => {
    const s = snapshot(createState());
    expect(s).toMatchObject({ pumpOn: false, spm: 0, flowInGpm: 0, sppPsi: 0, pitBbl: PARAMS.initialPitBbl });
  });

  it('is deterministic for identical command scripts', () => {
    const a = snapshot(runScript(script, 60));
    const b = snapshot(runScript(script, 60));
    expect(a).toEqual(b);
  });

  it('ramps up to target SPM and builds flow and pressure when started', () => {
    const s = runScript([{ at: 0, cmd: 'start' }], 30);
    const v = snapshot(s);
    expect(v.spm).toBe(60);
    expect(v.flowInGpm).toBe(240);
    expect(v.sppPsi).toBeGreaterThan(0);
    expect(v.flowOutGpm).toBeGreaterThan(230);
  });

  it('ramps rather than jumping instantly', () => {
    const s = createState();
    applyCommand(s, 'start');
    step(s);
    expect(s.spm).toBeCloseTo(PARAMS.spmRampPerSec * 0.1, 6);
  });

  it('pressure rises with pump rate', () => {
    const low = snapshot(runScript([{ at: 0, cmd: 'start' }], 30));
    const high = snapshot(runScript([{ at: 0, cmd: 'start' }, { at: 0, cmd: 'spmUp' }, { at: 0, cmd: 'spmUp' }], 30));
    expect(high.sppPsi).toBeGreaterThan(low.sppPsi);
  });

  it('returns to zero flow and pressure after stop', () => {
    const v = snapshot(runScript(script, 120));
    expect(v.pumpOn).toBe(false);
    expect(v.spm).toBe(0);
    expect(v.flowInGpm).toBe(0);
    expect(v.sppPsi).toBe(0);
  });

  it('clamps target SPM to the control range', () => {
    const s = createState();
    for (let i = 0; i < 30; i++) applyCommand(s, 'spmUp');
    expect(s.targetSpm).toBe(PARAMS.spmMax);
    for (let i = 0; i < 30; i++) applyCommand(s, 'spmDown');
    expect(s.targetSpm).toBe(0);
  });

  it('logs events as data with the model time, not as sentences', () => {
    const { events } = runScript(script, 60);
    expect(events).toEqual([
      { t: 0, key: 'event.started', params: { spm: 60 } },
      { t: 5, key: 'event.target', params: { spm: 70 } },
      { t: 20, key: 'event.target', params: { spm: 60 } },
      { t: 40, key: 'event.stopped' },
    ]);
  });

  it('rejects unknown commands', () => {
    expect(() => applyCommand(createState(), 'bogus')).toThrow();
  });
});
