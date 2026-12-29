import { describe, it, expect } from 'vitest';
import { power, POWER, GIVES, STANDING, BLACK, SETS } from '../src/ops/modules/power.js';
import { createMachine, dispatch, tick, viewOf } from '../src/ops/machine.js';
import { linesOf } from '../src/ui/powerSide.js';
import { act, advance, createTraining, tickTraining, trainingView, wait } from './opsPlayer.js';
import { seededRng } from '../src/learn/rng.js';

// Generators, busbar and drives of the land rig (ROADMAP 1h.7e). ILLUSTRATIVE (Class C): shares of a scale, no engineering values.
const make = (state = {}) => { const m = createMachine(power.machine); for (const n of SETS) m.s[n] = { ...m.s[n] }; Object.assign(m.s, state); return m; };
const run = (m, seconds) => { for (let k = 0; k < Math.round(seconds * 10); k++) tick(m); return m; };
const until = (m, test, limit = 60) => { for (let k = 0; k < limit * 10; k++) { if (test(viewOf(m))) return true; tick(m); } return false; };
const v = (m) => viewOf(m);
const give = (m, cmd) => expect(dispatch(m, cmd), cmd).toMatchObject({ ok: true });
const no = (m, cmd, key) => expect(dispatch(m, cmd), cmd).toMatchObject({ ok: false, key });
/** The second generator comes in as it should: a little faster, closed at the top. */
const bringIn = (m, n = 'B') => { give(m, 'start' + n); expect(until(m, (x) => x['speed' + n] > 0.95 && x.turns === 'right' && x.top12)).toBe(true); give(m, 'close' + n); return run(m, 6); };

describe('generators on one busbar', () => {
  it('run on without a change when nobody touches them', () => {
    const m = run(make(), 60), a = v(m), b = v(run(m, 60));
    for (const k of ['freq', 'loadA', 'heatA', 'driveHeat', 'leak']) expect(b[k], k).toBe(a[k]);
    expect(a).toMatchObject({ live: true, stateA: 'gives', stateB: 'stands', trips: 0, dark: 0, holds: false }); expect(a.calm).toBeGreaterThan(50);
  });
  it('carry together exactly what is taken', () => {
    const m = bringIn(make()), a = v(m);
    expect(a.giveA + a.giveB).toBeCloseTo(a.load, 2); expect(a.even).toBe(true); expect(a.freq).toBeGreaterThan(97); // less load on each: both turn a little faster
  });
  it('let the frequency sink a little when more is taken', () => {
    const m = run(make({ top: 0, topAt: 0 }), 10), before = v(m); give(m, 'topOn'); run(m, 5);
    expect(v(m).bar).toBeLessThan(before.bar); expect(v(m).loadA).toBeGreaterThan(before.loadA);
  });
  it('close only in step: the switch waits for the needle, or is refused when it turns too fast', () => {
    const m = make({ top: 0, topAt: 0, pumps: 0, pumpsAt: 0 }); run(m, 5);
    no(m, 'closeB', 'noVoltage'); give(m, 'startB'); expect(until(m, (x) => x.speedB > 0.97 && !x.top12)).toBe(true);
    give(m, 'closeB'); expect(v(m)).toMatchObject({ onB: false, waitsB: true, stateB: 'waits' });
    const fast = make({ pumps: 3, pumpsAt: 3 }); for (let k = 0; k < 2; k++) give(fast, 'fasterB'); give(fast, 'startB'); run(fast, 12); expect(v(fast).turns).toBe('fast'); no(fast, 'closeB', 'tooDifferent');
  });
  it('never close far from the top, whatever a person does', () => {
    const rng = seededRng(5), m = make();
    for (let k = 0; k < 6000; k++) {
      const cmds = Object.keys(power.machine.commands), was = v(m);
      if (rng() < 0.2) dispatch(m, cmds[Math.floor(rng() * cmds.length)]); else tick(m);
      const now = v(m);
      for (const n of SETS) if (now['on' + n] && !was['on' + n] && was.live) expect(Math.abs(was.needle), 'step ' + k).toBeLessThan(POWER.near + 0.05);
      for (const x of Object.values(now)) if (typeof x === 'number') expect(Number.isFinite(x)).toBe(true);
      for (const n of SETS) { expect(now['give' + n]).toBeGreaterThan(-0.6); expect(now['give' + n]).toBeLessThan(1.6); }
    }
  });
  it('move the load with the speed knobs', () => {
    const m = bringIn(make()), bar = v(m).bar; give(m, 'slowerA'); give(m, 'fasterB'); run(m, 5);
    expect(v(m).loadA).toBeLessThan(35); expect(v(m).loadB).toBeGreaterThan(55); expect(v(m).bar).toBeCloseTo(bar, 2); // the pair keeps its speed, only the shares change
  });
  it('are cut off when they are only pulled along, or carry too much', () => {
    const m = bringIn(make({ top: 0, topAt: 0, pumps: 0, pumpsAt: 0 })); for (let k = 0; k < 2; k++) give(m, 'slowerA'); run(m, 1.5); expect(v(m).pulledA).toBe(true); run(m, 6);
    expect(v(m)).toMatchObject({ onA: false, tripA: 'back', stateB: 'gives', dark: 0, trips: 1, runA: true });
    const over = bringIn(make({ pumps: 3, pumpsAt: 3 })); for (let k = 0; k < 2; k++) { give(over, 'slowerA'); give(over, 'fasterB'); } run(over, 10);
    expect(v(over)).toMatchObject({ onB: false, tripB: 'over', stateA: 'gives', dark: 0 });
  });
  it('may be taken off without anybody noticing', () => {
    const m = bringIn(make()); for (let k = 0; k < 3; k++) { give(m, 'slowerA'); run(m, 1); } run(m, 3); const before = v(m); expect(before.loadA).toBeLessThan(12);
    give(m, 'openA'); run(m, 4); expect(Math.abs(v(m).bar - before.bar)).toBeLessThan(0.02); expect(v(m)).toMatchObject({ dark: 0, holds: false, stateA: 'runs' });
    no(m, 'stopB', 'stillOn'); give(m, 'stopA'); run(m, 10); expect(v(m)).toMatchObject({ stateA: 'stands', speedA: 0, live: true });
  });
});

describe('drives and consumers', () => {
  it('hold back when the generators have no more to give, and never the light', () => {
    const m = run(make(), 3); give(m, 'pumpsUp'); run(m, 5);
    expect(v(m)).toMatchObject({ holds: true, lights: true, dark: 0, trips: 0 }); expect(v(m).mudPercent).toBeLessThan(95); expect(v(m).loadA).toBeLessThanOrEqual(100);
    bringIn(m); expect(v(m).holds).toBe(false); expect(v(m).mudPercent).toBe(100);
  });
  it('lose everything when the last generator goes, and come back in order', () => {
    const m = run(make(), 3); give(m, 'openA'); run(m, 4); expect(v(m)).toMatchObject({ live: false, dark: 1, lights: false, pumps: 0, top: false, freq: 0, load: 0 });
    for (const c of ['lightsOn', 'pumpsUp', 'topOn']) no(m, c, 'dark');
    give(m, 'closeA'); run(m, 2); expect(v(m)).toMatchObject({ live: true, stateA: 'gives' }); // nothing to be in step with
    for (const c of ['lightsOn', 'pumpsUp', 'pumpsUp', 'topOn']) { give(m, c); run(m, 3); } expect(v(m).load).toBeCloseTo(0.9, 2); expect(Math.abs(v(m).loadA - 90)).toBeLessThan(2);
  });
  it('shows each fault on its own gauges', () => {
    const look = (fault) => v(run(make({ fault }), 14)), good = look(null);
    const differ = (a) => ['freq', 'loadA', 'heatA', 'driveHeat', 'leak'].filter((k) => Math.abs(a[k] - good[k]) > 4);
    expect(differ(look('fuel'))).toEqual(['freq']); expect(differ(look('cool'))).toEqual(['heatA']); expect(differ(look('earth'))).toEqual(['leak']); expect(differ(look('fan'))).toEqual(['driveHeat']);
    for (const f of ['fuel', 'cool', 'earth', 'fan', null]) { const m = run(make({ fault: f }), 300); expect(v(m).dark, f).toBe(0); expect(v(m).trips, f).toBe(0); expect(v(m).fine > 5, f).toBe(f === null); } // nothing breaks while somebody thinks
  });
  it('finds the leak by switching off what leaks', () => {
    const m = run(make({ fault: 'earth' }), 5); expect(v(m).leaks).toBe(true); give(m, 'pumpsDown'); run(m, 5); expect(v(m).leaks).toBe(true); give(m, 'topOff'); run(m, 5); expect(v(m).leaks).toBe(false);
  });
});

describe('lessons and picture', () => {
  it('ends every demonstration at rest, without a trip', () => {
    const t = createTraining(power, 'works', { seed: 1 }), ends = {};
    for (;;) { while (t.demo) tickTraining(t); const x = trainingView(t); ends[x.step.id] = { ...t.view }; expect([t.view.trips, t.view.dark], x.step.id).toEqual([0, 0]); if (x.step.index === x.step.count - 1) break; advance(t); }
    expect(Object.keys(ends)).toEqual(['engine', 'bar', 'drives', 'scope', 'join', 'share', 'lost']);
    expect(ends.engine).toMatchObject({ stateB: 'runs' }); expect(ends.bar.bar).toBeLessThan(ends.engine.bar); expect(ends.drives.mud).toBeGreaterThan(ends.bar.mud); expect(ends.scope.turns).toBe('right');
    expect(ends.join.onB).toBe(true); expect(ends.share).toMatchObject({ onA: true, onB: true }); expect(ends.lost).toMatchObject({ holds: true, lights: true, stateB: 'gives' }); // the drives give way, the light stays
  });
  it('keeps every move between nothing and one', () => {
    const rng = seededRng(9), t = createTraining(power, 'practice', { seed: 3 }), names = Object.keys(power.scene(t.view).moves).sort();
    for (let k = 0; k < 1500; k++) {
      const cmds = Object.keys(power.machine.commands); if (rng() < 0.15) act(t, cmds[Math.floor(rng() * cmds.length)]); else wait(t, 0.3);
      const { moves } = power.scene(t.view); expect(Object.keys(moves).sort()).toEqual(names);
      for (const [n, x] of Object.entries(moves)) { expect(x, n).toBeGreaterThanOrEqual(0); expect(x, n).toBeLessThanOrEqual(1); }
    }
  });
  it('starts from states that rest', () => {
    for (const s of [{}, { A: { ...GIVES }, B: { ...STANDING } }]) { const m = make(s), a = v(m).bar; run(m, 20); expect(v(m).bar).toBeCloseTo(a, 2); }
    expect(v(run(make({ ...BLACK, A: { ...BLACK.A }, B: { ...STANDING } }), 20))).toMatchObject({ live: false, dark: 0, stateA: 'stands' });
  });
  it('draws which switch is closed, who gives and who takes', () => {
    const m = make(), at = () => linesOf(power.scene(v(m)));
    expect(at()).toMatchObject({ live: true, comes: false, A: { closed: true, alive: true, state: 'good', back: false }, B: { closed: false, alive: false, state: 'rest', amount: 0 }, pumps: { on: true, state: 'good' }, top: { on: true }, lights: { on: true } });
    bringIn(m); expect(at().B.closed).toBe(true); expect(at().A.amount).toBeCloseTo(at().B.amount, 1);
    give(m, 'openA'); run(m, 3); expect(at()).toMatchObject({ comes: true, A: { closed: false, alive: true } });
    give(m, 'openB'); run(m, 3); expect(at()).toMatchObject({ live: false, comes: false, pumps: { on: false }, top: { on: false }, lights: { on: false } });
  });
});
