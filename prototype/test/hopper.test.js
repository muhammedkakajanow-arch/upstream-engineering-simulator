import { describe, it, expect } from 'vitest';
import { hopper } from '../src/ops/modules/hopper.js';
import { createMachine, dispatch, tick, viewOf } from '../src/ops/machine.js';
import { seededRng } from '../src/learn/rng.js';
import { trainingView, createTraining } from '../src/ops/training.js';
import { hopperOf } from '../src/ui/hopperSide.js';
import { HOPPER, SACK_FROM, insideAt, powderAt, sackAt, wallAt } from '../src/scene/hopperLesson.js';

// Mixing hopper (ROADMAP 1h.7g). ILLUSTRATIVE (Class C): shares and times for a clear picture, no recipe and no rate of a real hopper.
const make = (state = {}) => createMachine(hopper.machine, state);
const run = (m, seconds, each) => { for (let k = 0; k < Math.round(seconds * 10); k++) { tick(m); if (each) each(viewOf(m)); } return m; };
const v = (m) => viewOf(m), give = (m, ...cmds) => { for (const c of cmds) if (typeof c === 'number') run(m, c); else expect(dispatch(m, c), c).toMatchObject({ ok: true }); return m; };
const JET = { worn: true, pump: true, jet: 1 }, HALF = { gateStep: 1, gate: 0.5 }, FULL = { gateStep: 2, gate: 1 };

describe('mixing hopper', () => {
  it('takes in one sack after the other at half gate and leaves the throat free', () => {
    const m = make({ ...JET, ...HALF });
    for (let k = 0; k < 3; k++) { give(m, 'pourBarite'); run(m, 7.5, (x) => { expect(x.plugged || x.hangs || x.over).toBe(false); expect(x.up).toBe(0); }); }
    run(m, 20); expect(v(m)).toMatchObject({ empty: true, mix: 'even', lumps: 'none', barites: 3 });
  });
  it('loses its pull when more falls than the jet can carry, and gets it back only with the gate shut', () => {
    const m = give(make({ ...JET, ...FULL }), 'pourBarite', 4.5, 'pourBarite', 4.5, 'pourBarite', 5); expect(v(m)).toMatchObject({ plugged: true, pull: 0 });
    run(m, 5); expect(v(m).up).toBeGreaterThan(0.3); expect(v(m).plugged).toBe(true); // mud comes up, waiting does not help
    give(m, 'gateNarrower', 'gateNarrower', 10); expect(v(m)).toMatchObject({ plugged: false, pull: 1 });
    give(m, 'gateWider', 25); expect(v(m)).toMatchObject({ empty: true, plugged: false, up: 0, spilled: 0 });
  });
  it('does not wash itself free without a jet', () => { const m = make({ plugged: true, load: 1, barite: 0.4 }); run(m, 60); expect(v(m).plugged).toBe(true); give(m, 'pumpOn', 10); expect(v(m).plugged).toBe(false); });
  it('lets two sacks of bentonite hang, although the jet pulls, until the cone is shaken', () => {
    const m = give(make({ ...JET, gateStep: 0 }), 'pourClay', 4.4, 'pourClay', 5, 'gateWider', 8); expect(v(m)).toMatchObject({ hangs: true, sinks: false, powder: 'lies' }); expect(v(m).pull).toBeGreaterThan(0.7);
    give(m, 'shake', 1); expect(v(m)).toMatchObject({ hangs: false, sinks: true }); run(m, 25); expect(v(m).empty).toBe(true);
    const one = give(make({ ...JET, ...HALF }), 'pourClay', 12); expect(v(one)).toMatchObject({ hangs: false, empty: true });
    const barite = give(make({ ...JET, gateStep: 0 }), 'pourBarite', 4.4, 'pourBarite', 5, 'gateWider', 5); expect(v(barite).hangs).toBe(false); // the heavy powder does not
  });
  it('makes lumps of bentonite only when the gate is fully open', () => { for (const [gate, lumps] of [[HALF, 'none'], [FULL, 'some']]) expect(v(give(make({ ...JET, ...gate }), 'pourClay', 12)).lumps).toBe(lumps); });
  it('fills with mud from below without a jet, and runs over if nobody shuts the gate', () => {
    const m = give(make(), 'gateWider', 5); expect(v(m)).toMatchObject({ inHopper: 'some', over: false }); run(m, 15); expect(v(m)).toMatchObject({ inHopper: 'over', over: true }); expect(v(m).spilled).toBeGreaterThan(0);
    give(m, 'gateNarrower', 2); const lost = v(m).spilled; run(m, 10); expect(v(m)).toMatchObject({ over: false, spilled: lost }); give(m, 'pumpOn', 2, 'gateWider', 10); expect(v(m).up).toBe(0);
    const shut = give(make({ ...JET, ...HALF }), 'gateNarrower', 2, 'pumpOff', 20); expect(v(shut).up).toBe(0); // gate first, pump last
  });
  it('believes a sample only when the tank is mixed, and forgets it when something is added', () => {
    const m = give(make({ ...JET, ...HALF, weight: 0.4 }), 'pourBarite', 7, 'sample', 3); expect(v(m)).toMatchObject({ weight: 'uneven', sampled: false });
    run(m, 20); give(m, 'sample', 3); expect(v(m)).toMatchObject({ weight: 'right', body: 'right', sampled: true });
    give(m, 'pourBarite', 25); expect(v(m)).toMatchObject({ sampled: false, result: 'old' }); give(m, 'sample', 3); expect(v(m).weight).toBe('heavy');
    give(m, 'waterOn', 8, 'waterOff', 22, 'sample', 3); expect(v(m).weight).toBe('right'); // water takes it back, and thins the rest a little
  });
  it('changes weight and thickness by what was ordered, sack for sack', () => {
    const m = give(make({ ...JET, ...HALF, weight: 0.3, body: 0.4 }), 'pourBarite', 8, 'pourBarite', 8, 'pourClay', 35, 'sample', 3); expect(v(m)).toMatchObject({ weight: 'right', body: 'right' });
  });
  it('keeps every share between nothing and all, whatever is tried', () => {
    const rng = seededRng(7), names = Object.keys(hopper.machine.commands);
    for (let n = 0; n < 40; n++) {
      const m = make();
      for (let k = 0; k < 60; k++) {
        dispatch(m, names[Math.floor(rng() * names.length)]);
        run(m, rng() * 4, (x) => { for (const f of ['jet', 'gate', 'pull', 'load', 'up']) { expect(x[f], f).toBeGreaterThanOrEqual(0); expect(x[f], f).toBeLessThanOrEqual(1); } expect(x.cone).toBeLessThanOrEqual(0.95); expect(x.cone).toBeGreaterThanOrEqual(0); });
      }
    }
  });
  it('the self-check shows the reason on the lamp, the handle and the gauge, and every reason comes', () => {
    const lesson = hopper.lessons.find((l) => l.id === 'stands'), seen = new Set();
    for (let seed = 1; seed < 60; seed++) {
      const m = make(lesson.start(seededRng(seed))), cause = lesson.question.truth(m.s); run(m, 1.5); seen.add(cause);
      expect([v(m).pump, v(m).gateStep > 0, v(m).pull > 0.5], cause).toEqual({ pumpOff: [false, true, false], gateShut: [true, false, true], blocked: [true, true, false], hangs: [true, true, true] }[cause]);
      expect(v(m).empty).toBe(false);
    }
    expect(seen.size).toBe(4);
  });
});

describe('the drawing of the hopper', () => {
  const sceneOf = (m) => hopper.scene(v(m)), seen = (m) => hopperOf(sceneOf(m));
  it('shows powder going down, hanging, stuck, mud coming up and running over', () => {
    expect(seen(make())).toMatchObject({ powder: null, liquid: null, gate: 0, jet: false, falls: false });
    const down = seen(give(make({ ...JET, ...HALF }), 'pourBarite', 5)); expect(down).toMatchObject({ falls: true, hangs: false, plugged: false, gate: 0.5, jet: true, pulls: true, tone: 0 }); expect(down.powder).not.toBe(null);
    expect(seen(make({ ...JET, ...HALF, clay: 0.6, hangs: true }))).toMatchObject({ hangs: true, falls: false, tone: 1 });
    expect(seen(run(make({ ...JET, ...FULL, barite: 0.4, plugged: true, load: 1 }), 1))).toMatchObject({ plugged: true, falls: false, pulls: false, heap: 0 });
    const spills = run(make({ ...FULL }), 1); give(spills, 'pumpOn', 5, 'pumpOff'); let highest = 999, over = false; run(spills, 30, () => { const s = seen(spills); if (s.liquid !== null) highest = Math.min(highest, s.liquid); over = over || s.over; });
    expect(over).toBe(true); expect(highest).toBeLessThan(20);
  });
  it('hides the inside while the learner has to find the reason, and nothing else', () => {
    const t = createTraining(hopper, 'stands', { seed: 3 }), s = hopperOf(trainingView(t).scene);
    expect(s).toMatchObject({ hidden: true, powder: null, liquid: null, gate: null, falls: false, hangs: false, plugged: false, pulls: false });
  });
});

describe('the way of a sack', () => {
  const parts = { before: 1.7, pour: 1.9, away: 0.7 };
  it('goes from the table over the opening without a jump, empties there, and never through the rim', () => {
    for (const kind of ['barite', 'clay']) {
      let last = null;
      for (let t = 0; t <= 4.3; t += 0.02) {
        const s = sackAt(kind, t, parts);
        if (last) { expect(Math.hypot(...s.at.map((x, i) => x - last.at[i])), `${kind} ${t}`).toBeLessThan(0.05); expect(s.full).toBeLessThanOrEqual(last.full + 1e-9); expect(Math.abs(s.feet - last.feet)).toBeLessThan(0.035); }
        if (s.at[0] < HOPPER.x + 0.55 && s.pours) expect(s.at[1] - 0.29 * Math.sin(0.62 * s.tilt), `${kind} ${t}`).toBeGreaterThan(HOPPER.rim);
        last = s;
      }
      expect(sackAt(kind, 0, parts).at).toEqual(SACK_FROM[kind]);
      const over = sackAt(kind, 2.4, parts), mouth = [over.at[0], over.at[2] - 0.29 * Math.cos(0.62 * over.tilt)];
      expect(over.pours).toBe(true); expect(Math.hypot(mouth[0] - HOPPER.x, mouth[1] - HOPPER.z)).toBeLessThan(HOPPER.wide - 0.08);
    }
    expect(sackAt('barite', 5, parts)).toBe(null); expect(sackAt('none', 1, parts)).toBe(null);
  });
  it('pours onto the wall or the powder, not through the cone', () => {
    for (let r = 0; r < HOPPER.wide; r += 0.05) { expect(insideAt(wallAt(r)), String(r)).toBeGreaterThanOrEqual(Math.min(r, HOPPER.wide) - 1e-9); expect(wallAt(r)).toBeLessThanOrEqual(HOPPER.high); }
    for (let k = 0; k <= 1; k += 0.1) { expect(powderAt(k)).toBeGreaterThanOrEqual(HOPPER.low); expect(powderAt(k)).toBeLessThan(HOPPER.high); }
  });
});
