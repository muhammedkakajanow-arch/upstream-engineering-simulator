import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { wells, WELLS, RUNS, CLOSED, LAMPS } from '../src/ops/modules/wells.js';
import { createMachine, dispatch, tick, viewOf } from '../src/ops/machine.js';
import { advance, createTraining, followHelp, tickTraining, trainingView, wait } from './opsPlayer.js';
import { seededRng } from '../src/learn/rng.js';
import { MODELS, PART_AT, VIEWS } from '../src/scene/offshore/wellLesson.js';
import { ON_PLATFORM } from '../src/scene/equipment.js';
import { WELL_PARTS } from '../src/scene/opsBinding.js';
import { wellOf } from '../src/ui/wellSide.js';

// The first well of the platform (ROADMAP 1h.7i). ILLUSTRATIVE (Class C): shares of a scale, no engineering values.
const make = (state = {}) => createMachine(wells.machine, state);
const run = (m, seconds) => { for (let k = 0; k < Math.round(seconds * 10); k++) tick(m); return m; };
const v = (m) => viewOf(m);
const give = (m, ...cmds) => { for (const c of cmds) expect(dispatch(m, c), c).toMatchObject({ ok: true }); return m; };
const no = (m, cmd, key) => expect(dispatch(m, cmd), cmd).toMatchObject({ ok: false, key });
const until = (m, test, limit = 200) => { for (let k = 0; k < limit * 10; k++) { if (test(v(m))) return k / 10; tick(m); } return null; };
const harmOf = (m, cmd) => { const was = v(m); return (wells.rules[cmd] ? wells.rules[cmd](was) : null) || null; };

describe('well and Christmas tree', () => {
  it('gives on without a change when nobody touches it', () => {
    const m = run(make(), 60), a = v(m), b = v(run(m, 120));
    for (const k of ['before', 'after', 'warm', 'oil']) expect(Math.abs(b[k] - a[k]), k).toBeLessThanOrEqual(1);
    expect(a.trip).toBeFalsy(); expect(a.trips).toBe(0); expect(a.flows).toBe(true); expect(a.before).toBeGreaterThan(a.after + 20); expect(LAMPS.every((k) => !a.lamps[k])).toBe(true);
  });
  it('opens no valve before oil presses against its spring, and shuts all of them when the oil is lost', () => {
    const m = make({ ...CLOSED, oil: 0.1 }); for (const c of ['openDeep', 'openMaster', 'openWing']) no(m, c, 'noOil');
    give(m, 'pumpOn'); expect(until(m, (x) => x.oil >= 60, 10)).not.toBeNull(); give(m, 'openDeep'); expect(until(m, (x) => x.deep === 1, 10)).not.toBeNull();
    const n = give(make(), 'pumpOff'); expect(until(n, (x) => x.trip === 'oil', 200)).not.toBeNull(); run(n, 6); expect(v(n)).toMatchObject({ deep: 0, master: 0, wing: 0, flows: false }); expect(v(n).lamps.oil).toBeTruthy();
  });
  it('gives more and brings its pressure down the wider the choke is', () => {
    const m = make({ choke: 1, chokeAt: 0.25 }), rows = []; for (let k = 0; k < 4; k++) { run(m, 12); rows.push([v(m).flow, v(m).before]); if (k < 3) give(m, 'chokeWider'); }
    for (let k = 1; k < rows.length; k++) { expect(rows[k][0]).toBeGreaterThan(rows[k - 1][0]); expect(rows[k][1]).toBeLessThan(rows[k - 1][1]); }
    no(m, 'chokeWider', 'widest'); give(m, 'chokeNarrower', 'chokeNarrower', 'chokeNarrower', 'chokeNarrower'); no(m, 'chokeNarrower', 'narrowest'); run(m, 8); expect(v(m).flows).toBe(false); expect(v(m).before).toBeGreaterThan(90);
  });
  it('stops pushing when its way on is shut, and leaves the main valve to the springs a little later', () => {
    const m = give(make(), 'shutMain'); let wingFirst = null;
    expect(until(m, (x) => { if (wingFirst === null && (x.wing === 0 || x.master === 0)) wingFirst = x.master > x.wing; return x.trip === 'high' && x.master === 0; }, 60)).not.toBeNull();
    expect(wingFirst).toBe(true); expect(v(m)).toMatchObject({ wing: 0, master: 0, deep: 1, holds: true, flows: false });
    no(m, 'openMaster', 'held'); no(m, 'reset', 'causeStays'); give(m, 'openMain'); expect(until(m, (x) => x.after < 50, 60)).not.toBeNull(); give(m, 'reset'); run(m, 1); expect(v(m).holds).toBe(false); no(m, 'reset', 'nothingHeld');
  });
  it('is shut deep in the well as well after the red button, one valve after the other', () => {
    const m = give(make(), 'stop'), order = []; for (let k = 0; k < 400; k++) { tick(m); for (const n of ['wing', 'master', 'deep']) if (v(m)[n] === 0 && !order.includes(n)) order.push(n); }
    expect(order).toEqual(['wing', 'master', 'deep']); no(m, 'reset', 'buttonIn'); no(m, 'openWing', 'buttonIn'); give(m, 'release'); no(m, 'openWing', 'held'); run(m, 1); give(m, 'reset');
  });
  it('closes up in the cold unless something is pumped in against it, and clears again', () => {
    const cold = { ...RUNS, warm: WELLS.ground, chokeAt: 0.25, choke: 1 }, bad = make(cold), good = make({ ...cold, inject: 1 });
    const seen = [bad, good].map((m) => until(m, (x) => x.narrowed, 25)); expect(seen[0]).not.toBeNull(); expect(seen[1]).toBeNull();
    give(bad, 'injectOn'); expect(until(bad, (x) => !x.narrowed, 60)).not.toBeNull();
  });
  it('is measured only when it goes to the test header alone', () => {
    const m = make(); expect(['none', 'unknown']).toContain(v(m).measured); give(m, 'openTest'); run(m, 20); expect(['none', 'unknown', 'mixed']).toContain(v(m).measured);
    give(m, 'shutMain'); expect(until(m, (x) => x.measured === 'usual', 60)).not.toBeNull(); expect(v(m).trips).toBe(0); expect(v(m).toTest).toBeGreaterThan(0.8);
  });
  it('tells the four causes apart by its two gauges before the protection acts', () => {
    const usual = v(run(make(), 20)), seen = {};
    for (let seed = 1; seed < 80; seed++) { const t = createTraining(wells, 'drift', { seed }), x = trainingView(t).machine; if (!seen[t.truth]) seen[t.truth] = [Math.sign(x.before - usual.before), Math.sign(x.after - usual.after), x.trips]; }
    expect(seen).toEqual({ plug: [1, -1, 0], worn: [-1, 1, 0], hole: [-1, -1, 0], valve: [1, 1, 0] });
  });
  it('gives time to look before anything happens in the self-check', () => {
    for (const fault of ['plug', 'worn', 'hole', 'valve']) for (let seed = 1; seed < 80; seed++) { const t = createTraining(wells, 'drift', { seed }); if (t.truth !== fault) continue; wait(t, 45); expect(t.view.trips, fault).toBe(0); break; }
  });
  it('shows in every demonstration what its text says', () => {
    const t = createTraining(wells, 'works'), seen = {};
    for (let k = 0; k < 20 && t.phase === 'run'; k++) { const { id } = trainingView(t).step; while (t.demo) tickTraining(t); seen[id] = { ...t.view, counted: { ...t.seen } }; advance(t); }
    expect(t.demoRejected).toEqual([]); expect(seen.oil.oil).toBeGreaterThan(95); expect(seen.master).toMatchObject({ deep: 1, master: 1, flows: false }); expect(seen.wing.flows).toBe(true); expect(seen.choke.warm).toBeGreaterThan(60); expect(seen.choke.narrowed).toBeFalsy();
    expect(seen.ways.counted.testOpens).toBe(1); expect(seen.guard).toMatchObject({ trip: 'high', flows: false }); expect(seen.springs).toMatchObject({ deep: 0, master: 0, wing: 0 });
  });
  it('leads through all guided lessons without a mistake', () => { for (const id of ['start', 'test', 'stop', 'after']) { const t = createTraining(wells, id); expect(followHelp(t), id + ' ' + t.index + ' ' + t.helpKey).toBe(true); expect(trainingView(t).result.stars, id).toBe(3); } });
  it('warns of a master valve that is moved while the well flows', () => {
    const m = run(make(), 5); expect(harmOf(m, 'shutMaster')).toBe('masterAgainstFlow'); expect(harmOf(m, 'shutDeep')).toBe('deepAgainstFlow'); expect(harmOf(m, 'shutMain')).toBe('lastWay'); expect(harmOf(m, 'shutWing')).toBeNull();
    give(m, 'shutWing'); run(m, 6); expect(harmOf(m, 'shutMaster')).toBeNull();
  });
  it('keeps every number in its range for random hands, and never tells the cause', () => {
    const names = Object.keys(wells.machine.commands);
    for (let seed = 1; seed <= 40; seed++) {
      const rng = seededRng(seed * 37), m = make({ ...(seed % 2 ? CLOSED : RUNS), fault: [null, 'plug', 'worn', 'hole', 'valve'][seed % 5] });
      for (let k = 0; k < 70; k++) {
        dispatch(m, names[Math.floor(rng() * names.length)]); run(m, rng() * 6); const x = v(m);
        for (const n of ['before', 'after', 'warm', 'oil']) expect(x[n] >= 0 && x[n] <= 110, `${n} ${x[n]}`).toBe(true);
        for (const [n, y] of Object.entries(wells.scene(x).moves)) expect(y >= 0 && y <= 1, n + ' ' + y).toBe(true);
        for (const y of Object.values(wells.scene(x).effects)) expect(Number.isFinite(y) && y >= 0 && y < 2).toBe(true);
        expect(JSON.stringify(x)).not.toMatch(/fault|plug|worn|hole|torn/);
      }
    }
  });
});

describe('well and Christmas tree on the screen', () => {
  const info = Object.fromEntries(MODELS.map((m) => [m, JSON.parse(readFileSync(new URL(`../public/assets3d/equipment/${m}.json`, import.meta.url), 'utf8'))]));
  const shown = (m) => wells.scene(v(m)), at = (m) => wellOf(shown(m));
  it('has a place in the models and a view for every part of the exercise', () => {
    expect(ON_PLATFORM).toEqual(expect.arrayContaining(MODELS)); expect(WELL_PARTS).toEqual(wells.parts);
    expect(Object.keys(PART_AT).sort()).toEqual([...wells.parts].sort()); expect(Object.keys(VIEWS).sort()).toEqual([...wells.parts].sort());
    for (const [part, to] of Object.entries(PART_AT)) { const [m, a] = to.split(':'); expect(Object.keys(info[m].anchors), part).toContain(a); }
    expect(info.well_tree.places.map((p) => Boolean(p.turned))).toEqual([false, true, false, true, false, true]); // three on each side of the well bay
  });
  it('gives every gauge, switch, valve and lamp something to show', () => {
    const { moves } = shown(make()), panel = info.well_panel.moves, both = (own, names) => { for (const k of names) { expect(own[k], k).toBeTruthy(); expect(Number.isFinite(moves[k]), k).toBe(true); } };
    both(panel, ['oil', 'before', 'after', 'warm', 'lamp_ready', 'lamp_reset', ...LAMPS.map((k) => 'lamp_' + k)]); both(info.well_tree.moves, ['master', 'wing', 'choke', 'before', 'after', 'warm']); both(info.well_manifold.moves, ['main', 'test']);
    for (const k of ['deep', 'master', 'wing', 'main', 'test', 'pump', 'inject']) { expect(panel[k], k).toBeTruthy(); expect(panel['lamp_' + (k === 'pump' ? 'run' : k)], k).toBeTruthy(); expect(Number.isFinite(moves[k + 'Switch']), k).toBe(true); }
    expect(panel.stop && panel.reset).toBeTruthy(); expect(info.well_tree.moves.choke_mark).toBeTruthy();
  });
  it('lets the lines of the three ways begin and end where the pipes do', () => {
    const { flow } = info.well_manifold; expect(Object.keys(flow)).toEqual(['well', 'main', 'test']); expect(flow.main[0]).toEqual(flow.well[flow.well.length - 1]); expect(flow.test[0]).toEqual(flow.main[0]);
  });
  it('draws the way of the oil: to production, to the test, and shut in', () => {
    expect(at(run(make(), 5))).toMatchObject({ deep: 'open', master: 'open', wing: 'open', main: 'open', test: 'shut', flows: true, toMain: true, toTest: false, alarm: false, holds: true, stopped: false, narrowed: false });
    const t = give(make(), 'openTest'); run(t, 3); give(t, 'shutMain'); run(t, 10); expect(at(t)).toMatchObject({ main: 'shut', test: 'open', toMain: false, toTest: true });
    const still = at(make({ ...CLOSED })); expect(still).toMatchObject({ deep: 'shut', master: 'shut', wing: 'shut', flows: false, holds: false, choke: 0 });
    const s = give(make(), 'stop'); run(s, 20); expect(at(s)).toMatchObject({ stopped: true, flows: false, deep: 'shut' }); expect(at(s).before).toBeGreaterThan(at(make()).after);
  });
});
