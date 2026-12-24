import { describe, it, expect } from 'vitest';
import { INTERVALS, TRACKS, UNITS, UNIT_INDEX, WELL_LENGTH, dipAt, intervalAt, wellAt } from '../src/geo/model.js';
import { BITS, DRILL, STEP, advanceDrill, beforeNext, createDrill, depthAtShaker, drillView, faceAt, jumpTo, lagTime, nextBoundary, paceAt, setBit, setLifted, setRunning, tiltAt, windowAt } from '../src/geo/drill.js';

const run = (s, seconds, dt = STEP) => { for (let t = 0; t < seconds; t += dt) advanceDrill(s, dt); return s; };
const drilling = (md, bit = 'pdc') => { const s = createDrill({ bit }); jumpTo(s, md); setRunning(s, true); return s; };

describe('drilling through the block', () => {
  it('goes the same way with every frame rate', () => {
    const ends = [1 / 60, 1 / 24, 1 / 7].map((dt) => { const s = drilling(300); for (let i = 0; i < Math.round(8.4 / dt); i++) advanceDrill(s, dt); return s.md; });
    for (const md of ends) expect(Math.abs(md - ends[0])).toBeLessThan(0.02);
    expect(ends[0]).toBeGreaterThan(300.1);
  });
  it('advances only on the bottom, and only when asked', () => {
    const s = createDrill();
    jumpTo(s, 500);
    run(s, 1);
    expect(s.md).toBe(500);
    setRunning(s, true);
    run(s, 1);
    const md = s.md;
    expect(md).toBeGreaterThan(500);
    setLifted(s, true);
    expect(s.running).toBe(false);
    expect(setRunning(s, true)).toBe(false);
    run(s, 2);
    expect([s.md, s.lift]).toEqual([md, 1]);
    setLifted(s, false);
    setRunning(s, true);
    run(s, 0.5); // still on the way down
    expect(s.md).toBe(md);
    run(s, 2);
    expect(s.md).toBeGreaterThan(md);
  });
  it('meets every rock of the well once and in order', () => {
    const s = drilling(1), met = [];
    for (let guard = 0; guard < 40; guard++) {
      const next = beforeNext(s.md);
      if (next === null) break;
      jumpTo(s, next);
      setRunning(s, true);
      for (let t = 0; t < 30 && !s.events.length; t += 0.1) advanceDrill(s, 0.1);
      met.push(...s.events.splice(0).map((e) => e.i));
    }
    expect(met).toEqual(INTERVALS.slice(1).map((v) => v.i));
  });
  it('shows both rocks while the bit crosses a boundary', () => {
    const [a, b] = INTERVALS.slice(3, 5);
    expect(faceAt(b.from - 0.01)).toEqual({ above: a.i, below: a.i, share: 1 });
    const f = faceAt(b.from + DRILL.height / 2);
    expect([f.above, f.below]).toEqual([a.i, b.i]);
    expect(f.share).toBeCloseTo(0.5);
    expect(faceAt(b.from + DRILL.height * 1.01)).toEqual({ above: b.i, below: b.i, share: 1 });
  });
  it('slows down as soon as a harder rock is touched, and speeds up only when the softer one is reached', () => {
    const into = (hard) => INTERVALS.find((v, k) => k > 0 && (UNITS[v.i].pace.pdc < UNITS[INTERVALS[k - 1].i].pace.pdc) === hard);
    const at = (v, share) => paceAt('pdc', v.from + DRILL.height * share), pace = (v, d) => UNITS[INTERVALS[INTERVALS.indexOf(v) + d].i].pace.pdc;
    const hard = into(true), soft = into(false);
    expect(at(hard, 0.5)).toBeCloseTo(pace(hard, 0));
    expect(at(soft, 0.5)).toBeCloseTo((pace(soft, 0) + pace(soft, -1)) / 2);
  });
  it('the two bits differ: crushing teeth do better in granite, cutters in shale', () => {
    expect(BITS).toEqual(['pdc', 'cone']);
    const p = (id) => UNITS[UNIT_INDEX[id]].pace;
    expect(p('basement').cone).toBeGreaterThan(p('basement').pdc);
    expect(p('greyshale').pdc).toBeGreaterThan(p('greyshale').cone);
    const s = drilling(300);
    setBit(s, 'hammer');
    expect(s.bit).toBe('pdc');
  });
  it('stops at the end of the well', () => {
    const s = drilling(WELL_LENGTH - 0.05);
    run(s, 20, 0.1);
    expect(s.md).toBe(WELL_LENGTH);
    expect(drillView(s)).toMatchObject({ done: true, running: false, next: null });
    expect(setRunning(s, true)).toBe(false);
  });
});

describe('cuttings on the way up', () => {
  it('arrive late: the shaker still shows the old rock after the bit has entered the new one', () => {
    const v = INTERVALS[4], s = drilling(v.from - 0.05);
    let entered = null, seen = null;
    for (let t = 0; t < 40 && seen === null; t += 0.05) {
      advanceDrill(s, 0.05);
      const d = drillView(s);
      if (entered === null && d.unit === v.i) { entered = t; expect(d.shaker).toMatchObject({ unit: INTERVALS[3].i, late: true }); }
      if (entered !== null && d.shaker.unit === v.i) seen = t;
    }
    expect(seen - entered).toBeGreaterThan(lagTime(v.from) * 0.9);
    expect(seen - entered).toBeLessThan(lagTime(v.from) * 1.2);
  });
  it('need more time from a greater depth and never come from below the bit', () => {
    expect(lagTime(1200)).toBeGreaterThan(lagTime(300));
    expect(lagTime(300, 50), 'at sea the way through the water is added').toBeCloseTo(lagTime(350), 9);
    const s = drilling(700);
    for (let t = 0; t < 20; t += 0.1) { advanceDrill(s, 0.1); expect(depthAtShaker(s)).toBeLessThanOrEqual(s.md); }
  });
});

describe('what the bit view gets from the geological model', () => {
  it('names the rocks around the bit with their boundaries and tilt', () => {
    for (const v of INTERVALS.slice(1)) {
      const w = windowAt(v.from - 0.2);
      expect(w.layers).toContain(v.i);
      expect(w.limits).toHaveLength(w.layers.length - 1);
      expect(w.tilts).toHaveLength(w.layers.length);
      expect(w.limits[w.layers.indexOf(v.i) - 1]).toBeCloseTo(0.2);
    }
  });
  it('tilts the bedding by the dip of the bed and the angle of the hole', () => {
    for (const md of [150, 480, 700, 1100]) { const p = wellAt(md); expect(tiltAt(md)).toBeCloseTo(dipAt(p.x, p.y, p.d) - p.inc); }
  });
  it('knows the next rock from everywhere', () => {
    for (let md = 0; md < WELL_LENGTH; md += 37) { const n = nextBoundary(md); if (n) { expect(n.from).toBeGreaterThan(md); expect(INTERVALS[INTERVALS.indexOf(n) - 1]).toBe(intervalAt(md)); } }
  });
  it('gives every rock relative numbers only', () => {
    for (const u of UNITS) for (const v of [...TRACKS.map((k) => u.log[k]), ...BITS.map((b) => u.pace[b]), u.flow.por, u.flow.perm]) { expect(v, u.id).toBeGreaterThanOrEqual(0); expect(v, u.id).toBeLessThanOrEqual(1); }
  });
});
