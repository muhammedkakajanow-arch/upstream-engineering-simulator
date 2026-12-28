import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { exporting, EXPORT, STANDS, EMPTY, PUMPS } from '../src/ops/modules/export.js';
import { createMachine, dispatch, tick, viewOf } from '../src/ops/machine.js';
import { act, advance, createTraining, tickTraining, trainingView, wait } from './opsPlayer.js';
import { seededRng } from '../src/learn/rng.js';
import { pumpsOf } from '../src/ui/pumpsSide.js';
import { MODELS, PART_AT, waysOf } from '../src/scene/offshore/exportLesson.js';
import { EXPORT_PARTS } from '../src/scene/opsBinding.js';
import { ON_PLATFORM } from '../src/scene/equipment.js';

// The export pumps and the oil meters of the platform (ROADMAP 1h.7d3). ILLUSTRATIVE (Class C): shares of a scale, no engineering values.
const make = (state = {}) => { const m = createMachine(exporting.machine); for (const n of PUMPS) m.s[n] = { ...m.s[n] }; Object.assign(m.s, state); return m; };
const run = (m, seconds) => { for (let k = 0; k < Math.round(seconds * 10); k++) tick(m); return m; };
const v = (m) => viewOf(m);
const give = (m, cmd, arg) => expect(dispatch(m, cmd, arg), cmd + ' ' + arg).toMatchObject({ ok: true });
const no = (m, cmd, key) => expect(dispatch(m, cmd), cmd).toMatchObject({ ok: false, key });
/** The usual way to bring the second pump in and to take the first one off. */
const bringIn = (m, n = 'B') => { give(m, 'openSuction' + n); run(m, 4); give(m, 'openVent' + n); run(m, 6); give(m, 'shutVent' + n); give(m, 'start' + n); run(m, 5); for (let k = 0; k < 3; k++) { give(m, 'wider' + n); run(m, 2); } return run(m, 5); };
const takeOff = (m, n = 'A') => { for (let k = 0; k < 3; k++) { give(m, 'narrower' + n); run(m, 2); } give(m, 'stop' + n); return run(m, 8); };

describe('export pumps', () => {
  it('runs on without a change when nobody touches it', () => {
    const m = run(make(), 60), a = v(m), b = v(run(m, 60));
    for (const k of ['line', 'sent', 'flowA', 'meterA']) expect(b[k], k).toBeCloseTo(a[k], 2);
    expect(a).toMatchObject({ stateA: 'pushes', flowing: true, gaps: 0, trips: 0 }); expect(a.sent).toBeGreaterThan(0.9); expect(a.sent).toBeLessThan(1.1);
  });
  it('sends ashore what both pumps give, and the meters show the same', () => {
    const m = bringIn(make({ B: { ...EMPTY } })), a = v(m);
    expect(a.both).toBe(true); expect(a.flowA + a.flowB).toBeCloseTo(a.sent, 1); expect(a.meterA / 100).toBeCloseTo(a.sent, 1); expect(a.line).toBeGreaterThan(1); // two push harder against the same pipeline
  });
  it('lets one pump take over from the other without a gap', () => {
    const m = takeOff(bringIn(make({ B: { ...EMPTY } }))), a = v(m);
    expect(a).toMatchObject({ runA: false, stateB: 'pushes', gaps: 0, trips: 0, flowing: true }); expect(a.sent).toBeGreaterThan(0.85);
  });
  it('finds no grip with air inside and stops itself before it is damaged', () => {
    const m = make({ B: { ...EMPTY } }); give(m, 'openSuctionB'); run(m, 6);
    expect(v(m).airB).toBeGreaterThan(0.2); // it does not leave by itself
    give(m, 'startB'); run(m, 4); expect(v(m)).toMatchObject({ stateB: 'dry', runB: true }); expect(v(m).flowB).toBeLessThan(0.05);
    run(m, 60); expect(v(m)).toMatchObject({ runB: false, stateB: 'tripped' }); expect(v(m).heatB).toBeLessThan(110);
  });
  it('refuses what cannot work, with a reason', () => {
    const m = make({ B: { ...EMPTY } });
    no(m, 'startB', 'suctionShut'); no(m, 'openVentA', 'underPressure'); no(m, 'startA', 'already'); no(m, 'widerA', 'widest'); no(m, 'narrowerB', 'alreadyShut');
    give(m, 'openSuctionB'); give(m, 'openVentB'); no(m, 'startB', 'ventOpen');
  });
  it('keeps itself cool through the small line back while nothing goes out', () => {
    const m = make({ B: { ...STANDS } }); give(m, 'startB'); run(m, 90);
    expect(v(m)).toMatchObject({ stateB: 'returns', runB: true, hotB: false }); expect(v(m).backB).toBeGreaterThan(0.8);
  });
  it('holds the oil back with the check valve, and turns backwards when that one does not shut', () => {
    const good = bringIn(make({ B: { ...EMPTY } })); give(good, 'stopB'); run(good, 10); expect(v(good).turnB).toBe(0); expect(v(good).flowB).toBe(0);
    const bad = make({ fault: 'check', B: { ...STANDS, out: 2, outAt: 2 } }); run(bad, 10); expect(v(bad)).toMatchObject({ stateB: 'backwards' }); expect(v(bad).flowB).toBeLessThan(0);
    no(bad, 'startB', 'turnsBack'); give(bad, 'narrowerB'); give(bad, 'narrowerB'); run(bad, 10); expect(v(bad).turnB).toBeCloseTo(0, 1);
  });
  it('sends the oil through one meter, the other, or both one after the other, and never shuts the way', () => {
    const m = run(make(), 5); let least = 9;
    for (const [to, a, b] of [['compare', 1, 1], ['second', 0, 1], ['first', 1, 0], ['second', 0, 1], ['compare', 1, 1]]) {
      give(m, 'setMeter', to); for (let k = 0; k < 80; k++) { tick(m); least = Math.min(least, v(m).lineA + v(m).lineB); }
      expect([v(m).meterA > 50, v(m).meterB > 50], to).toEqual([a === 1, b === 1]); expect(v(m).differ).toBe(false);
    }
    expect(least).toBeGreaterThanOrEqual(0.98); expect(v(m).gaps).toBe(0);
  });
  it('ends the demonstration of the meters when both have come to rest', () => {
    const t = createTraining(exporting, 'works'); let v = trainingView(t);
    for (let k = 0; k < 40 && v.step.id !== 'meters'; k++) { while (t.demo) tickTraining(t); advance(t); v = trainingView(t); }
    while (t.demo) tickTraining(t);
    v = trainingView(t); expect(v.step.id).toBe('meters'); expect([v.machine.meterA, v.machine.meterB]).toEqual([100, 100]);
  });
  it('shows by comparing that one of the meters is wrong', () => {
    const m = run(make({ fault: 'meter' }), 5); expect(v(m).differ).toBe(false); give(m, 'setMeter', 'compare'); run(m, 12);
    expect(v(m).differ).toBe(true); expect(v(m).meterA).toBeLessThan(v(m).meterB); give(m, 'setMeter', 'second'); run(m, 12); expect(v(m).meterB / 100).toBeCloseTo(v(m).sent, 1);
  });
  it('keeps every number in its range for random hands, and never tells the cause', () => {
    const names = Object.keys(exporting.machine.commands);
    for (let seed = 1; seed <= 40; seed++) {
      const rng = seededRng(seed * 37), m = make({ fault: [null, 'strainer', 'bearing', 'check', 'meter'][seed % 5], B: { ...(seed % 2 ? EMPTY : STANDS) } });
      for (let k = 0; k < 70; k++) {
        const c = names[Math.floor(rng() * names.length)]; dispatch(m, c, c === 'setMeter' ? ['first', 'second', 'compare'][Math.floor(rng() * 3)] : undefined); run(m, rng() * 6);
        const x = v(m); expect(x.line >= 0 && x.line < 1.6 && x.sent >= 0 && x.sent < 1.8 && PUMPS.every((n) => x['air' + n] >= 0 && x['air' + n] <= 1 && x['heat' + n] < 120 && x['shake' + n] < 200), JSON.stringify(x)).toBe(true);
        for (const [n, y] of Object.entries(exporting.scene(x).moves)) expect(y >= 0 && y <= 1, n + ' ' + y).toBe(true);
        expect(JSON.stringify(x)).not.toMatch(/fault|worn|clog/);
      }
    }
  });
});

describe('export pumps on the screen', () => {
  const info = Object.fromEntries(MODELS.map((m) => [m, JSON.parse(readFileSync(new URL(`../public/assets3d/equipment/${m}.json`, import.meta.url), 'utf8'))]));
  it('has a place in the models for every part of the exercise', () => {
    expect(ON_PLATFORM).toEqual(expect.arrayContaining(MODELS)); expect(EXPORT_PARTS).toEqual(exporting.parts); expect(Object.keys(PART_AT).sort()).toEqual([...exporting.parts].sort());
    for (const [part, at] of Object.entries(PART_AT)) { const [m, a] = at.split(':'); expect(Object.keys(info[m].anchors), part).toContain(a); }
    expect([info.export_pump.places.length, info.pump_post.places.length]).toEqual([3, 3]); // two to work with and the reserve
  });
  it('leads the oil through the meters as the switch says', () => {
    const m = run(make(), 5), ways = () => waysOf(exporting.scene(v(m)));
    expect(ways()).toMatchObject({ second: 0, cross: 0 }); expect(ways().first).toBeGreaterThan(0.5); expect(ways().first_end).toBeGreaterThan(0.5);
    give(m, 'setMeter', 'compare'); run(m, 10); expect(ways()).toMatchObject({ first_end: 0, second_begin: 0 }); for (const k of ['first', 'cross', 'second']) expect(ways()[k], k).toBeGreaterThan(0.5);
    give(m, 'setMeter', 'second'); run(m, 10); expect(ways()).toMatchObject({ first: 0, cross: 0 }); expect(ways().second_begin).toBeGreaterThan(0.5);
  });
  it('draws the air, the wheels and the flap', () => {
    const m = make({ B: { ...EMPTY } }), at = () => pumpsOf(exporting.scene(v(m)));
    expect(at().A).toMatchObject({ suction: 'open', pushes: true, air: 0, wrongWay: false }); expect(at().B).toMatchObject({ suction: 'shut', pushes: false, air: 1 });
    give(m, 'openSuctionB'); run(m, 8); expect(at().B.air).toBeGreaterThan(0.2); give(m, 'openVentB'); run(m, 8); expect(at().B).toMatchObject({ vent: true, air: 0 });
    give(m, 'shutVentB'); give(m, 'startB'); run(m, 8); expect(at().B).toMatchObject({ back: true, pushes: false, state: 'good' }); expect(at().B.lifted).toBeLessThan(0.1);
    expect(pumpsOf(exporting.scene(v(run(make({ fault: 'check', B: { ...STANDS, out: 2, outAt: 2 } }), 10)))).B.wrongWay).toBe(true);
  });
  it('works one pump at a time with the hands: a control of the second one stands at the second one', () => {
    const t = createTraining(exporting, 'practice', { seed: 1 }); act(t, 'narrowerA'); wait(t, 3);
    expect(trainingView(t).machine).toMatchObject({ outA: 2 }); expect(EXPORT).toBeTruthy();
  });
});
