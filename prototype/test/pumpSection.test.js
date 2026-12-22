import { describe, it, expect } from 'vitest';
import { PUMP, PUMP_PARTS, PUMP_NOTE, WORN, pumpPose, pumpMud, validatePumpSection } from '../src/learn/pumpSection.js';
import { PUMP_ANCHORS } from '../src/scene/pumpSection.js';

const TAU = Math.PI * 2;
describe('pump section (1d.8)', () => {
  it('has valid Class C content and an anchor for every part', () => {
    expect(validatePumpSection()).toEqual([]);
    expect(PUMP_NOTE).toMatch(/класс C/);
    for (const p of PUMP_PARTS) expect(PUMP_ANCHORS[p.id], p.id).toHaveLength(3);
    expect(WORN.text).toMatch(/столько же ходов/);
  });
  it('moves the piston by two crank radii and keeps it inside the liner', () => {
    let lo = Infinity, hi = -Infinity;
    for (let a = 0; a < TAU; a += 0.01) { const p = pumpPose(a).piston; lo = Math.min(lo, p); hi = Math.max(hi, p); }
    expect(hi - lo).toBeCloseTo(2 * PUMP.crank, 2);
    expect(hi).toBeLessThan(PUMP.chamberX1);
    expect(lo).toBeGreaterThan(5.05);
  });
  it('opens one valve at a time, matching the piston direction', () => {
    for (let a = 0; a < TAU; a += 0.02) {
      const p = pumpPose(a);
      expect(p.suctionLift === 0 || p.dischargeLift === 0).toBe(true);
      const moves = pumpPose(a + 1e-4).piston - p.piston;
      if (Math.abs(moves) > 1e-6) expect(p.stage).toBe(moves < 0 ? 'suction' : 'discharge');
    }
    expect(pumpPose(Math.PI / 2).suctionLift).toBe(1);
    expect(pumpPose(1.5 * Math.PI).dischargeLift).toBe(1);
  });
  it('mud enters from below, leaves to the top and never passes the piston', () => {
    for (let s = 0.01; s < 1; s += 0.07) {
      expect(pumpMud(0.001, s).pos[1]).toBeLessThan(PUMP.suctionY);
      expect(pumpMud(TAU - 0.001, s).pos[1]).toBeGreaterThan(PUMP.dischargeY);
      for (let a = 0; a < TAU; a += 0.05) { const p = pumpMud(a, s); expect(p.kind).not.toBe('leak'); if (Math.abs(p.pos[1]) < PUMP.bore) expect(p.pos[0]).toBeGreaterThan(pumpPose(a).piston); }
    }
  });
  it('a worn discharge valve lets some mud back during suction only', () => {
    const kinds = (a) => new Set(Array.from({ length: 50 }, (_, i) => pumpMud(a, i / 50, true).kind));
    expect(kinds(1.5)).toEqual(new Set(['leak', 'in']));
    expect(kinds(4.5)).toEqual(new Set(['out']));
  });
});
