import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { compressor, COMPRESSOR, STANDS, RUNS, TILES } from '../src/ops/modules/compressor.js';
import { createMachine, dispatch, tick, viewOf } from '../src/ops/machine.js';
import { act, advance, createTraining, followHelp, tickTraining, trainingView, wait } from './opsPlayer.js';
import { seededRng } from '../src/learn/rng.js';
import { MODELS, PART_AT, VIEWS, lampAt } from '../src/scene/offshore/compressorLesson.js';
import { ON_PLATFORM } from '../src/scene/equipment.js';
import { COMPRESSOR_PARTS } from '../src/scene/opsBinding.js';
import { compressorOf } from '../src/ui/compressorSide.js';

// The gas compressor of the platform (ROADMAP 1h.7h). ILLUSTRATIVE (Class C): shares of a scale, no engineering values.
const make = (state = {}) => createMachine(compressor.machine, state);
const run = (m, seconds) => { for (let k = 0; k < Math.round(seconds * 10); k++) tick(m); return m; };
const v = (m) => viewOf(m);
const give = (m, ...cmds) => { for (const c of cmds) expect(dispatch(m, c), c).toMatchObject({ ok: true }); return m; };
const no = (m, cmd, key) => expect(dispatch(m, cmd), cmd).toMatchObject({ ok: false, key });
const until = (m, test, limit = 200) => { for (let k = 0; k < limit * 10; k++) { if (test(v(m))) return k / 10; tick(m); } return null; };
const started = () => { const m = give(make(STANDS), 'oilOn', 'backMore', 'backMore', 'backMore'); run(m, 4); give(m, 'start'); expect(until(m, (x) => x.full)).not.toBeNull(); return m; };

describe('gas compressor', () => {
  it('runs on without a change when nobody touches it, and empties its scrubber by itself', () => {
    const m = run(make(), 60), a = v(m), b = v(run(m, 120));
    for (const k of ['flow', 'sent', 'in', 'out', 'gas', 'heat']) expect(Math.abs(b[k] - a[k]), k).toBeLessThanOrEqual(1);
    expect(a).toMatchObject({ state: 'sends', flow: 100, sent: 100, flared: 0, trips: 0, lit: 0 });
    let least = 1, most = 0; for (let k = 0; k < 3000; k++) { tick(m); least = Math.min(least, m.s.level); most = Math.max(most, m.s.level); }
    expect(least).toBeGreaterThan(COMPRESSOR.shuts - 0.05); expect(most).toBeLessThan(COMPRESSOR.opens + 0.05);
  });
  it('turns only with oil, a way in and no drops in front of it', () => {
    const m = make(STANDS); no(m, 'start', 'noOil'); give(m, 'oilOn'); run(m, 4); give(m, 'shutInlet'); no(m, 'start', 'inletShut'); give(m, 'openInlet'); run(m, 2);
    m.s.level = 0.8; no(m, 'start', 'liquid'); m.s.level = 0.4; give(m, 'backMore', 'backMore', 'backMore', 'start'); run(m, 12); expect(v(m)).toMatchObject({ state: 'around', full: true, sent: 0 }); expect(v(m).flared).toBe(100);
    no(m, 'start', 'already'); no(m, 'backMore', 'widest'); no(m, 'ack', 'nothingNew'); no(m, 'reset', 'notStopped');
  });
  it('passes the speed at which it shakes, but the lamp for that stays dark', () => {
    const m = give(make(STANDS), 'oilOn', 'backMore', 'backMore', 'backMore'); run(m, 4); give(m, 'start'); let most = 0;
    until(m, (x) => { most = Math.max(most, x.shake); return x.full; });
    expect(most).toBeGreaterThan(v(run(m, 5)).shake + 5); expect(most).toBeLessThan(100 * COMPRESSOR.shakes); expect(v(m).lit).toBe(0);
  });
  it('sends more the less it lets round, and what it leaves goes to the flare', () => {
    const m = give(started(), 'openOutlet'), sent = [v(run(m, 8)).sent];
    for (let k = 0; k < 3; k++) { give(m, 'backLess'); sent.push(v(run(m, 6)).sent); expect(v(m).sent + v(m).flared).toBeGreaterThan(98); }
    expect([...sent].sort((a, b) => a - b)).toEqual(sent); expect(sent[0]).toBeLessThan(60); expect(sent[3]).toBe(100); expect(v(m)).toMatchObject({ trips: 0, bangs: 0, lit: 0 });
  });
  it('swings with too little gas, is calmed by the line back, and is stopped when nobody helps', () => {
    const m = make(); give(m, 'shutOutlet'); expect(until(m, (x) => x.swings, 5)).not.toBeNull(); let back = 0; for (let k = 0; k < 30; k++) { tick(m); back = Math.min(back, v(m).flow); }
    expect(v(m).shake).toBeGreaterThan(60); give(m, 'backMore', 'backMore', 'backMore'); expect(until(m, (x) => !x.swings, 4)).not.toBeNull(); run(m, 10); expect(v(m)).toMatchObject({ run: true, trips: 0, state: 'around' });
    const n = give(make(), 'shutOutlet'); expect(until(n, (x) => x.trip === 'flow', 12)).not.toBeNull(); expect(v(n)).toMatchObject({ back: 3, run: false, first: 'flow' }); no(n, 'backLess', 'heldOpen');
  });
  it('is saved from every kind of harm, and the first lamp tells the reason', () => {
    const cases = { oil: [{}, ['oilOff'], 'oil'], level: [{ fault: 'drain', level: 0.8 }, [], 'level'], bearing: [{ fault: 'bearing' }, [], 'bearing'], hot: [{ fault: 'fan', back: 2, backAt: 2 }, [], 'hot'], flow: [{}, ['shutOutlet'], 'flow'] };
    for (const [why, [state, cmds, first]] of Object.entries(cases)) {
      const m = give(make(state), ...cmds); expect(until(m, (x) => x.trip, 200), why).not.toBeNull(); expect(v(m), why).toMatchObject({ trip: why, first }); run(m, 25);
      expect(v(m), why).toMatchObject({ run: false, stands: true, back: 3, state: 'tripped' }); expect(v(m).heat, why).toBeLessThan(115); expect(v(m).lamps.stopped).toBe(1);
    }
  });
  it('lets a lamp flash until it has been seen, and is released only when the reason is gone', () => {
    const m = make({ fault: 'drain', level: 0.94 }); until(m, (x) => x.trip); no(m, 'reset', 'seeFirst'); no(m, 'start', 'resetFirst'); give(m, 'ack'); expect(v(m).lamps).toMatchObject({ level: 2, stopped: 2, hot: 0 }); no(m, 'reset', 'causeStays');
    run(m, 20); give(m, 'openDrain'); until(m, (x) => x.level < 20); give(m, 'shutDrain'); run(m, 1); expect(v(m).lamps.level).toBe(0); give(m, 'reset'); run(m, 1); expect(v(m)).toMatchObject({ trip: null, lit: 0, first: null, firstWord: 'none' });
  });
  it('blows gas away through a drain that is left open', () => { const m = give(make(), 'openDrain'); expect(until(m, (x) => x.blows, 10)).not.toBeNull(); expect(v(m).level).toBeLessThan(3); expect(v(run(m, 5)).fine).toBe(0); });
  it('needs oil until it stands still', () => {
    const calm = give(started(), 'stop'); expect(until(calm, (x) => x.stands)).toBeGreaterThan(5); expect(v(calm).heat).toBeLessThan(60); give(calm, 'oilOff'); run(calm, 10); expect(v(calm).lit).toBe(0);
    const bad = give(started(), 'stop', 'oilOff'), good = give(started(), 'stop'); run(bad, 6); run(good, 6); expect(v(bad).heat).toBeGreaterThan(v(good).heat + 5);
  });
  it('gets less gas from the wells and is brought back with one step of the line back', () => {
    const t = createTraining(compressor, 'drift', { seed: 1 }); for (let seed = 2; t.truth !== 'less' && seed < 60; seed++) Object.assign(t, createTraining(compressor, 'drift', { seed }));
    expect(t.truth).toBe('less'); const x = trainingView(t).machine; expect(x).toMatchObject({ state: 'sends', swings: false, trips: 0 }); expect(x.lamps.flow).toBe(1); expect(x.flared).toBeLessThan(5);
    for (let k = 0; k < 2000 && !t.view.swings; k++) tickTraining(t); expect(t.view).toMatchObject({ swings: true, trips: 0 }); act(t, 'backMore'); wait(t, 8); expect(t.view).toMatchObject({ swings: false, trips: 0 }); expect(t.view.fine).toBeGreaterThan(2);
  });
  it('gives time to look before anything happens in the self-check', () => {
    for (const fault of ['less', 'drain', 'fan', 'bearing']) for (let seed = 1; seed < 80; seed++) { const t = createTraining(compressor, 'drift', { seed }); if (t.truth !== fault) continue; expect(t.view.lit, fault).toBe(1); wait(t, 75); expect(t.view, fault).toMatchObject({ trips: 0, bangs: 0 }); break; }
  });
  it('shows in every demonstration what its text says', () => {
    const t = createTraining(compressor, 'works'), seen = {};
    for (let k = 0; k < 20 && t.phase === 'run'; k++) { const id = trainingView(t).step.id; while (t.demo) tickTraining(t); seen[id] = { ...t.view, counted: { ...t.seen } }; advance(t); }
    expect(t.demoRejected).toEqual([]); expect(seen.oil.oiled).toBe(true); expect(seen.spin).toMatchObject({ state: 'around', full: true }); expect(seen.open.sent).toBeGreaterThan(30); expect(seen.load).toMatchObject({ sent: 100, back: 0 });
    expect(seen.drops.counted.drainsItself).toBeGreaterThan(0); expect(seen.swing.counted.swings).toBe(1); expect(seen.swing).toMatchObject({ swings: false, trips: 0 }); expect(seen.guard).toMatchObject({ trip: 'oil', first: 'oil' });
  });
  it('leads through all guided lessons without a mistake', () => { for (const id of ['start', 'stop', 'after']) { const t = createTraining(compressor, id); expect(followHelp(t), id + ' ' + t.index + ' ' + t.helpKey).toBe(true); expect(trainingView(t).result.stars, id).toBe(3); } });
  it('keeps every number in its range for random hands, and never tells the cause', () => {
    const names = Object.keys(compressor.machine.commands);
    for (let seed = 1; seed <= 40; seed++) {
      const rng = seededRng(seed * 41), m = make({ ...(seed % 2 ? STANDS : RUNS), fault: [null, 'less', 'drain', 'fan', 'bearing'][seed % 5] });
      for (let k = 0; k < 70; k++) {
        dispatch(m, names[Math.floor(rng() * names.length)]); run(m, rng() * 6); const x = v(m);
        expect(x.flow > -60 && x.flow < 180 && x.in >= 20 && x.in < 125 && x.out >= 20 && x.out < 150 && x.gas < 130 && x.heat < 185 && x.shake < 175 && x.level >= 0 && x.level <= 100, JSON.stringify(x)).toBe(true);
        for (const [n, y] of Object.entries(compressor.scene(x).moves)) expect(y >= 0 && y <= 1, n + ' ' + y).toBe(true);
        expect(JSON.stringify(x)).not.toMatch(/fault|worn|supply/); expect(Object.keys(x.lamps)).toEqual(TILES);
      }
    }
  });
});

describe('gas compressor on the screen', () => {
  const info = Object.fromEntries(MODELS.map((m) => [m, JSON.parse(readFileSync(new URL(`../public/assets3d/equipment/${m}.json`, import.meta.url), 'utf8'))]));
  const shown = (m) => compressor.scene(v(m)), at = (m) => compressorOf(shown(m));
  it('has a place in the models and a view for every part of the exercise', () => {
    expect(ON_PLATFORM).toEqual(expect.arrayContaining(MODELS)); expect(COMPRESSOR_PARTS).toEqual(compressor.parts);
    expect(Object.keys(PART_AT).sort()).toEqual([...compressor.parts].sort()); expect(Object.keys(VIEWS).sort()).toEqual([...compressor.parts].sort());
    for (const [part, to] of Object.entries(PART_AT)) { const [m, a] = to.split(':'); expect(Object.keys(info[m].anchors), part).toContain(a); }
    expect([info.compressor.places.length, info.cooler_fans.places.length]).toEqual([2, 3]); // one works and one stands by; the gas of the first goes to the first cooler
  });
  it('gives every gauge, switch and lamp of the panel something to show', () => {
    const { moves } = shown(make()), own = info.compressor_panel.moves;
    for (const k of ['in', 'out', 'flow', 'gas', 'heat', 'shake', 'oil']) { expect(own[k], k).toBeTruthy(); expect(moves[k], k).toBeGreaterThanOrEqual(0); }
    for (const k of TILES) for (const n of ['lamp_' + k, 'first_' + k]) { expect(own[n], n).toBeTruthy(); expect(moves[n], n).toBe(0); }
    for (const k of ['pump', 'inlet', 'outlet', 'fan', 'back', 'lamp_run', 'lamp_oil_run', 'lamp_fan', 'lamp_reset', 'lamp_inlet', 'lamp_outlet']) expect(own[k], k).toBeTruthy();
    for (const k of ['oilButton', 'inletSwitch', 'outletSwitch', 'fanButton', 'backStep']) expect(Number.isFinite(moves[k]), k).toBe(true);
  });
  it('lets a new lamp flash, and one that somebody has seen stay on', () => {
    const m = make(); give(m, 'oilOff'); expect(until(m, (x) => x.trip)).not.toBeNull();
    const lit = (k) => [0.1, 0.5].map((s) => lampAt(shown(m).moves['lamp_' + k], s));
    expect(lit('oil')).toEqual([1, 0]); expect(shown(m).moves).toMatchObject({ first_oil: 1, first_stopped: 0 });
    give(m, 'ack'); expect(lit('oil')).toEqual([1, 1]); expect(lit('hot')).toEqual([0, 0]);
  });
  it('draws the way of the gas: on, round, to the flare, and back through the wheels', () => {
    expect(at(make())).toMatchObject({ inlet: 'open', outlet: 'open', enters: true, sent: true, round: false, wrongWay: false, state: 'good', oil: true, scarce: false });
    expect(at(make()).flare).toBe(0);
    const still = at(make({ ...STANDS })); expect(still).toMatchObject({ outlet: 'shut', enters: false, sent: false, oil: false, state: 'rest' }); expect(still.flare).toBeGreaterThan(0.9);
    expect(at(started())).toMatchObject({ round: true, sent: false, back: 1, state: 'good' });
    const m = make(); give(m, 'shutOutlet'); let wrong = false;
    for (let k = 0; k < 400 && !wrong; k++) { tick(m); wrong = at(m).wrongWay; }
    expect(wrong).toBe(true); expect(at(m).state).toBe('bad');
  });
});
