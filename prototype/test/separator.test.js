import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { separator, SEPARATOR } from '../src/ops/modules/separator.js';
import { createMachine, dispatch, tick, viewOf } from '../src/ops/machine.js';
import { act, createTraining, trainingView, wait } from './opsPlayer.js';
import { seededRng } from '../src/learn/rng.js';
import { sectionOf, VIEW } from '../src/ui/separatorSide.js';
import { heightOf, MODELS, PART_AT } from '../src/scene/offshore/separatorLesson.js';
import { SEPARATOR_PARTS } from '../src/scene/opsBinding.js';
import { ON_PLATFORM } from '../src/scene/equipment.js';

// The test separator of the platform (ROADMAP 1h.7d). ILLUSTRATIVE (Class C): shares of a scale, no engineering values.
const make = (state = {}) => { const m = createMachine(separator.machine); Object.assign(m.s, state); return m; };
const run = (m, seconds) => { for (let k = 0; k < Math.round(seconds * 10); k++) tick(m); return m; };
const v = (m) => viewOf(m);
const until = (m, test, max = 200) => { for (let k = 0; k < max * 10; k++) { if (test(v(m))) return k / 10; tick(m); } return Infinity; };
const give = (m, cmd, arg) => expect(dispatch(m, cmd, arg), cmd + ' ' + arg).toMatchObject({ ok: true });

describe('test separator', () => {
  it('stands still in automatic, at every place of the choke that its valves can follow', () => {
    for (const choke of [0, 1, 2, 3]) {
      const m = run(make({ choke, chokeAt: choke }), 200), a = v(m), b = v(run(m, 30));
      expect(a.latched || a.high || a.mixed, 'choke ' + choke).toBe(false);
      for (const k of ['pressure', 'border', 'chamber', 'gasPercent', 'oilPercent', 'waterPercent']) expect(Math.abs(b[k] - a[k]), k + ' ' + choke).toBeLessThan(k.endsWith('Percent') ? 1.5 : 0.01);
      expect(a.pressure).toBeGreaterThan(0.9); expect(a.pressure).toBeLessThan(1.1);
    }
  });
  it('gives off as much as comes in: gas, oil and water separately', () => {
    const s = run(make(), 200).s, liquid = SEPARATOR.fill * s.q;
    expect(s.gasFlow / (SEPARATOR.gasIn * s.q)).toBeCloseTo(1, 1);
    expect(s.waterFlow / (liquid * SEPARATOR.waterPart)).toBeCloseTo(1, 1);
    expect(s.oilFlow / (SEPARATOR.chamber * liquid * (1 - SEPARATOR.waterPart))).toBeCloseTo(1, 1);
  });
  it('lets the well give more through a wider choke, and shows it on all three meters', () => {
    const at = (choke) => v(run(make({ choke, chokeAt: choke }), 200)), a = at(1), b = at(3);
    for (const k of ['gasPercent', 'oilPercent', 'waterPercent']) expect(b[k], k).toBeGreaterThan(a[k] * 1.3);
  });
  it('stands still after a demonstration, however long somebody reads', () => {
    const t = createTraining(separator, 'works', { seed: 1 }); wait(t, 60);
    const before = trainingView(t).machine; wait(t, 600);
    expect(trainingView(t).machine).toEqual(before); expect(before.latched).toBe(false); expect(before.wellOpen).toBe(true);
  });
  it('shuts the inlet, and never opens anything, when the gas cannot leave', () => {
    const m = make(); give(m, 'setGas', 'shut');
    const high = until(m, (x) => x.high), trip = until(m, (x) => x.tripP);
    expect(high).toBeGreaterThan(5); expect(trip).toBeGreaterThan(5); expect(trip).toBeLessThan(60); // time to see it coming
    run(m, 60); expect(v(m)).toMatchObject({ inletOpen: false, tripP: true, guard: 'tripped' });
    expect(v(m).pressure).toBeLessThan(SEPARATOR.trip * 1.08);
    expect(dispatch(m, 'openInlet')).toMatchObject({ ok: false, key: 'held' });
    expect(dispatch(m, 'reset')).toMatchObject({ ok: false, key: 'causeThere' });
    give(m, 'setGas', 'auto'); until(m, (x) => x.canReset); give(m, 'reset');
    expect(v(m)).toMatchObject({ latched: false, inletOpen: false });
    give(m, 'openInlet'); run(m, 120); expect(v(m)).toMatchObject({ latched: false, high: false });
  });
  it('protects each outlet before the wrong thing follows', () => {
    const oil = make(); give(oil, 'setOil', 'open'); expect(until(oil, (x) => x.tripOil)).toBeLessThan(60); run(oil, 2);
    expect(v(oil)).toMatchObject({ oil: 0, oilMode: 'shut', inletOpen: true }); expect(oil.s.o).toBeGreaterThan(0);
    const water = make(); give(water, 'setWater', 'open'); expect(until(water, (x) => x.tripWater)).toBeLessThan(60); run(water, 2);
    expect(v(water)).toMatchObject({ water: 0, waterMode: 'shut' }); expect(water.s.w).toBeGreaterThan(0);
    const level = make(); give(level, 'setOil', 'shut'); expect(until(level, (x) => x.tripLevel)).toBeLessThan(150); run(level, 30);
    expect(Math.max(level.s.w + level.s.m, level.s.o)).toBeLessThan(0.93); // it never overflows
  });
  it('sends water over the weir when the water cannot leave, and gets clean again', () => {
    const m = make(); give(m, 'setWater', 'shut');
    expect(until(m, (x) => x.mixed)).toBeLessThan(120); expect(v(m).quality).toBe('wet');
    give(m, 'setWater', 'auto'); expect(until(m, (x) => !x.mixed && x.quality === 'clean')).toBeLessThan(120);
  });
  it('takes the pressure off after an emergency stop and stays shut until somebody pulls the button and resets', () => {
    const m = make(); give(m, 'stop'); run(m, 25);
    expect(v(m)).toMatchObject({ wellOpen: false, inletOpen: false, gasMode: 'shut', oilMode: 'shut', waterMode: 'shut', guard: 'stopped', trips: 0 });
    expect(v(m).pressure).toBeLessThan(0.05);
    for (const [c, a] of [['openWell'], ['openInlet'], ['setGas', 'auto'], ['setOil', 'open'], ['setWater', 'half']]) expect(dispatch(m, c, a), c).toMatchObject({ ok: false, key: 'held' });
    expect(dispatch(m, 'reset')).toMatchObject({ ok: false, key: 'buttonIn' });
    give(m, 'release'); run(m, 5); expect(v(m).stopped).toBe(true);
    give(m, 'reset'); run(m, 5); expect(v(m)).toMatchObject({ guard: 'ready', wellOpen: false, inletOpen: false, pressure: v(m).pressure });
  });
  it('can always be brought back: no order of trips ends in a dead end', () => {
    const m = make({ w: 0.4, m: 0.47, o: 0.87 }); run(m, 0.2); give(m, 'stop'); run(m, 30); // full and without pressure
    expect(v(m)).toMatchObject({ tripLevel: true, stopped: true });
    give(m, 'release'); give(m, 'reset'); expect(v(m)).toMatchObject({ stopped: false, tripLevel: true });
    give(m, 'setOil', 'auto'); give(m, 'setWater', 'auto');
    expect(until(m, (x) => x.canReset, 300)).toBeLessThan(300); give(m, 'reset'); expect(v(m).latched).toBe(false);
  });
  it('counts a measurement only over a steady stretch', () => {
    const m = run(make(), 30); give(m, 'testStart'); run(m, 5); expect(v(m).result).toBe('counts');
    give(m, 'chokeWider'); run(m, 1); expect(v(m)).toMatchObject({ result: 'waits', spoiled: 1 });
    expect(until(m, (x) => x.result === 'done')).toBeGreaterThan(SEPARATOR.test);
    give(m, 'testStop'); expect(v(m).result).toBe('none');
  });
  it('shows each fault in its own readings, before the protection acts', () => {
    const start = separator.lessons.find((l) => l.mode === 'assess').start, seen = {};
    for (let seed = 1; seed < 60; seed++) {
      const s = start(seededRng(seed)), id = s.fault || 'choke'; if (seen[id]) continue;
      const a = v(run(make(s), 2)), b = v(run(make(s), 12)); seen[id] = { high: b.high, border: b.border, chamber: b.chamber, choke: b.chokeStep };
      expect(b.latched, id).toBe(false); expect(a.fine, id).toBe(0);
    }
    expect(Object.keys(seen).sort()).toEqual(['choke', 'gas', 'oil', 'water']);
    expect(seen.gas.high && seen.gas.choke === 2 && seen.choke.choke === 4).toBe(true);
    expect(seen.oil.chamber).toBeGreaterThan(seen.water.chamber); expect(seen.water.border).toBeGreaterThan(0.45); expect(seen.oil.border).toBeLessThan(0.4);
  });
  it('keeps every number in its range for random hands, and never tells the cause', () => {
    const names = Object.keys(separator.machine.commands), args = { setGas: 1, setOil: 1, setWater: 1 };
    for (let seed = 1; seed <= 40; seed++) {
      const rng = seededRng(seed * 31), m = make(seed % 2 ? {} : { fault: ['gas', 'oil', 'water'][seed % 3], stuck: 0.2 });
      for (let k = 0; k < 60; k++) {
        const c = names[Math.floor(rng() * names.length)]; dispatch(m, c, args[c] && ['auto', 'shut', 'half', 'open'][Math.floor(rng() * 4)]); run(m, rng() * 8);
        const x = v(m); expect(x.pressure >= 0 && x.pressure < 1.8 && x.level >= 0 && x.level < 0.95 && x.chamber >= 0 && x.chamber < 0.95 && x.border <= x.level + 1e-9, JSON.stringify(x)).toBe(true);
        for (const [n, y] of Object.entries(separator.scene(x).moves)) expect(y >= 0 && y <= 1, n + ' ' + y).toBe(true);
        expect(JSON.stringify(x)).not.toMatch(/fault|stuck/);
      }
    }
  });
});

describe('test separator on the screen', () => {
  const info = Object.fromEntries(MODELS.map((m) => [m, JSON.parse(readFileSync(new URL(`../public/assets3d/equipment/${m}.json`, import.meta.url), 'utf8'))]));
  it('has a place in the models for every part of the exercise', () => {
    expect(ON_PLATFORM).toEqual(expect.arrayContaining(MODELS)); expect(SEPARATOR_PARTS).toEqual(separator.parts); expect(Object.keys(PART_AT).sort()).toEqual([...separator.parts].sort());
    for (const [part, at] of Object.entries(PART_AT)) { const [m, a] = at.split(':'); expect(Object.keys(info[m].anchors), part).toContain(a); }
    const moves = separator.scene(viewOf(make())).moves;
    for (const n of ['inlet', 'gas', 'oil', 'water', 'vent', 'pressure', 'flow_gas', 'flow_oil', 'flow_water', 'cover']) expect(Object.keys(info.test_separator.moves), n).toContain(n);
    for (const n of Object.keys(moves).filter((k) => k.startsWith('lamp_'))) expect(Object.keys(info.separator_panel.moves), n).toContain(n);
  });
  it('has its liquids, the weir and the glasses inside the vessel', () => {
    const f = info.test_separator.flow, [y, z] = f.axis, [b0, b1] = info.test_separator.bounds;
    expect(heightOf(f, 0)).toBeCloseTo(y - f.radius); expect(heightOf(f, 1)).toBeCloseTo(y + f.radius);
    expect(Math.abs(heightOf(f, SEPARATOR.weir) - f.weir[1])).toBeLessThan(0.02); // where the model lets the oil run over
    for (const x of [...f.ends, f.weir[0], f.glass.border, f.glass.oil]) { expect(x).toBeGreaterThan(b0[0]); expect(x).toBeLessThan(b1[0]); }
    expect(f.glass.oil).toBeLessThan(f.weir[0]); expect(f.glass.border).toBeGreaterThan(f.weir[0]); expect(f.glassAt[0]).toBeLessThan(z - f.radius);
    expect(f.glassAt[1]).toBeLessThan(heightOf(f, 0.12)); expect(f.glassAt[2]).toBeGreaterThan(heightOf(f, 0.9));
  });
  it('draws the levels, the needle and who holds a valve', () => {
    const t = createTraining(separator, 'practice'), at = () => sectionOf(trainingView(t).scene);
    const a = at(); expect(a).toMatchObject({ over: true, mixed: false, inlet: 'open', held: false, high: false, hand: { gas: false, oil: false, water: false } });
    expect(Math.abs(a.needle)).toBeLessThan(3); // the usual pressure stands in the middle
    for (const k of ['water', 'oil', 'chamber']) { expect(a[k]).toBeGreaterThan(0); expect(a[k]).toBeLessThan(VIEW.h); }
    expect(a.oil).toBeLessThan(a.water); // the oil on top
    act(t, 'setWater', 'shut'); wait(t, 60); const b = at(); expect(b.water).toBeLessThan(a.water); expect(b).toMatchObject({ mixed: true, hand: { water: true } });
    act(t, 'stop'); wait(t, 20); expect(at()).toMatchObject({ inlet: 'shut', held: true, over: false, flows: { gas: false, oil: false, water: false, inlet: false } });
  });
});
