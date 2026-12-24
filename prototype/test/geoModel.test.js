import { describe, it, expect } from 'vitest';
import { BLOCK, DATUM, FAULT, FIRST_OLD, FLUIDS, FOLD, INTERVALS, STRAT_TOP, TRACKS, UNITS, UNIT_INDEX, WELL, WELL_LENGTH, dipAt, faultX, fluidAt, inHangingWall, intervalAt, logAt, restore, surfaceOf, topOf, unconformity, unitAt, unitIndexAt, uplift, wellAt } from '../src/geo/model.js';

// ROADMAP 1f.3. ILLUSTRATIVE (Class C) block: the tests check the rules of the geometry, not real data.
const xs = Array.from({ length: 65 }, (_, k) => BLOCK.x0 + 50 * k);
const column = (x, y, step = 4) => { const out = []; for (let d = 1; d < BLOCK.depth; d += step) { const i = unitIndexAt(x, y, d); if (out[out.length - 1] !== i) out.push(i); } return out; };

describe('rock units', () => {
  it('cover the rock types that a learner has to tell apart', () => {
    for (const k of ['sandstone', 'shale', 'limestone', 'dolomite', 'conglomerate', 'evaporite', 'basement']) expect(UNITS.some((u) => u.kind === k), k).toBe(true);
    expect(new Set(UNITS.map((u) => u.id)).size).toBe(UNITS.length);
    for (const u of UNITS) for (const v of [...TRACKS.map((k) => u.log[k]), u.pace.pdc, u.pace.cone]) { expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThanOrEqual(1); }
  });
  it('fill the block without gaps, older below younger unless a fault cuts the column', () => {
    for (const y of [0, 400, 900]) for (const x of xs) {
      const c = column(x, y);
      expect(c).not.toContain(-1);
      const crosses = c.some((_, k) => k && c[k] < c[k - 1]);
      if (crosses) { let d = unconformity(x, y); while (inHangingWall(x, y, d + 1) && d < BLOCK.depth) d += 4; expect(x).toBeGreaterThan(FAULT.x); }
      expect(c[0]).toBe(0);
    }
    expect(unitIndexAt(0, 0, -5)).toBe(-1);
    expect(unitIndexAt(0, 0, BLOCK.depth + 1)).toBe(-1);
  });
});

describe('structures', () => {
  const sand = UNIT_INDEX.reservoir;
  it('the anticline is an arch with older beds in its core, the syncline a trough with younger beds', () => {
    const top = (x) => DATUM + STRAT_TOP[sand] - uplift(x, 0);
    const crest = xs.reduce((a, b) => (top(b) < top(a) ? b : a)), trough = xs.reduce((a, b) => (top(b) > top(a) ? b : a));
    expect(Math.abs(crest - FOLD.anticline.x)).toBeLessThanOrEqual(50);
    expect(Math.abs(trough - FOLD.syncline.x)).toBeLessThanOrEqual(50);
    const d = 1300; // one level through both folds: older = higher index
    expect(unitIndexAt(crest, 0, d)).toBeGreaterThan(unitIndexAt(-1500, 0, d));
    expect(unitIndexAt(trough, 0, d)).toBeLessThan(unitIndexAt(-1500, 0, d));
    expect(dipAt(crest - 300, 0, d)).toBeLessThan(0); // beds go down to the west on the west limb
    expect(dipAt(crest + 300, 0, d)).toBeGreaterThan(0);
    expect(Math.max(...xs.map((x) => Math.abs(dipAt(x, 0, 1500))))).toBeLessThan((50 * Math.PI) / 180);
  });
  it('folding keeps the vertical thickness of every bed', () => {
    for (const x of [-1200, -450, -100, 400]) for (let i = FIRST_OLD + 2; i < UNITS.length - 1; i++) {
      const a = topOf(i, x, 0), b = topOf(i + 1, x, 0);
      if (a !== null && b < BLOCK.depth) expect(b - a).toBeCloseTo(UNITS[i].t, 6);
    }
  });
  it('the fold plunges: the arch is highest at the cut face', () => {
    expect(topOf(sand, -450, 0)).toBeLessThan(topOf(sand, -450, 500));
    expect(topOf(sand, -450, 500)).toBeLessThan(topOf(sand, -450, 900));
  });
  it('the fault is normal: the block above the plane moved down along the dip', () => {
    const d = 1500, x = faultX(0, d);
    expect(inHangingWall(x + 5, 0, d)).toBe(true);
    expect(inHangingWall(x - 5, 0, d)).toBe(false);
    expect(faultX(0, d + 100)).toBeGreaterThan(faultX(0, d)); // dips to the east, under the hanging wall
    const a = restore(x - 5, 0, d), b = restore(x + 5, 0, d);
    expect(b.s).toBeLessThan(a.s - 100); // younger beds now stand against older ones
    expect(Math.hypot(FAULT.dx, FAULT.dd)).toBeCloseTo(FAULT.slip, 6);
  });
  it('the unconformity cuts folded beds and is covered by level ones', () => {
    const under = new Set(xs.map((x) => unitIndexAt(x, 0, unconformity(x, 0) + 1)));
    expect(under.size).toBeGreaterThanOrEqual(2);
    for (const x of xs) { expect(unitIndexAt(x, 0, unconformity(x, 0) - 1)).toBe(FIRST_OLD - 1); expect(Math.abs(dipAt(x, 0, 150))).toBeLessThan(0.07); }
  });
  it('taking beds off shows the surface of the next one', () => {
    for (let i = 1; i < UNITS.length; i++) for (const y of [0, 450]) for (const x of xs) {
      const d = surfaceOf(i, x, y);
      if (d + 1 < BLOCK.depth) expect(unitIndexAt(x, y, d + 1), `${i} ${x} ${y}`).toBeGreaterThanOrEqual(i);
      if (i > 1) expect(d).toBeGreaterThanOrEqual(surfaceOf(i - 1, x, y) - 1e-9);
    }
  });
  it('gas lies on oil, oil on water, under a seal, inside the arch', () => {
    const { x } = FOLD.anticline;
    const seq = []; for (let d = 900; d < 1300; d += 2) { const f = fluidAt(x, 0, d); if (f && seq[seq.length - 1] !== f) seq.push(f); }
    expect(seq).toEqual(['gas', 'oil', 'water']);
    expect(unitAt(x, 0, topOf(sand, x, 0) - 2).kind).toBe('evaporite');
    for (const px of xs) for (let d = 800; d < 2200; d += 20) if (['gas', 'oil'].includes(fluidAt(px, 0, d))) { expect(d).toBeLessThanOrEqual(FLUIDS.oilWater); expect(Math.abs(px - x)).toBeLessThan(400); }
    for (const y of [0, 900]) for (const px of [BLOCK.x0]) expect(topOf(sand, px, y)).toBeGreaterThan(FLUIDS.oilWater); // closed on the open sides
    expect(topOf(sand, x, 900)).toBeGreaterThan(FLUIDS.oilWater);
  });
});

describe('well', () => {
  it('is one smooth line that hits the target', () => {
    let best = Infinity;
    for (let m = 0; m <= WELL_LENGTH - 1; m += 1) {
      const a = wellAt(m), b = wellAt(m + 1);
      expect(Math.hypot(b.x - a.x, b.d - a.d)).toBeCloseTo(1, 3);
      expect(b.d).toBeGreaterThan(a.d);
      expect(Math.abs(b.inc - a.inc)).toBeLessThan(0.01);
      best = Math.min(best, Math.hypot(a.x - WELL.target.x, a.d - WELL.target.d));
    }
    expect(best).toBeLessThan(1);
    expect(wellAt(WELL_LENGTH).d).toBeCloseTo(WELL.end, 6);
  });
  it('meets every unit once, in order, and the list of intervals agrees with the model', () => {
    expect(INTERVALS.map((v) => v.i)).toEqual(UNITS.map((_, i) => i));
    INTERVALS.forEach((v, k) => {
      if (k) expect(v.from).toBe(INTERVALS[k - 1].to);
      const p = wellAt((v.from + v.to) / 2);
      expect(unitAt(p.x, p.y, p.d).id).toBe(v.id);
      expect(intervalAt(v.from + 0.01).id).toBe(v.id);
      expect(v.to - v.from).toBeGreaterThanOrEqual(v.base - v.top - 1e-6); // along the hole is never shorter than straight down
    });
  });
});

describe('educational logs', () => {
  const mean = (id, k) => { const v = INTERVALS[UNIT_INDEX[id]]; let s = 0, n = 0; for (let m = v.from + 5; m < v.to - 5; m += 3) { s += logAt(m)[k]; n += 1; } return s / n; };
  it('stay between low and high and are the same every time', () => {
    for (let m = 2; m < WELL_LENGTH; m += 37) { const v = logAt(m); expect(logAt(m)).toEqual(v); for (const k of TRACKS) { expect(v[k]).toBeGreaterThanOrEqual(0); expect(v[k]).toBeLessThanOrEqual(1); } }
  });
  it('tell shale from clean rock and oil from water as the textbooks describe', () => {
    for (const clean of ['dunesand', 'limestone', 'dolomite', 'anhydrite', 'reservoir']) for (const shale of ['greyshale', 'redmud', 'blackshale']) expect(mean(shale, 'gamma')).toBeGreaterThan(mean(clean, 'gamma') + 0.3);
    const res = (f) => { const v = INTERVALS[UNIT_INDEX.reservoir]; const a = []; for (let m = v.from + 3; m < v.to - 3; m += 1) { const p = wellAt(m); if (fluidAt(p.x, p.y, p.d) === f) a.push(logAt(m).res); } return a.reduce((s, q) => s + q, 0) / a.length; };
    expect(res('oil')).toBeGreaterThan(res('water') + 0.4);
    expect(res('gas')).toBeGreaterThan(res('water') + 0.4);
    expect(mean('dolomite', 'dens')).toBeGreaterThan(mean('reservoir', 'dens'));
  });
});
