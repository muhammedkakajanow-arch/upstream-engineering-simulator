import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { PARAMS } from '../src/sim/circulation.js';
import { createFreePlay, dispatchFreePlay, tickFreePlay, viewFreePlay } from '../src/sim/freePlay.js';
import { CONSOLE_STEPS, CONSOLE_NOTE, createConsoleTask, watchConsole, consoleView } from '../src/learn/consoleTask.js';
import { pushTrend, pumpWord, TREND } from '../src/scene/console.js';
import { ROOMS } from '../src/nav/views.js';
import { decodeNavGrid, floorAt } from '../src/nav/navGrid.js';
import { createWalker, stepWalker } from '../src/nav/walker.js';
import { HOTSPOTS } from '../src/learn/equipmentCatalogue.js';

const models = new URL('../public/assets3d/models/', import.meta.url);
const layout = JSON.parse(readFileSync(new URL('rig_layout.json', models), 'utf8'));
const raw = readFileSync(new URL('site_nav.bin', models));
const grid = decodeNavGrid(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength));

const task = () => createConsoleTask(PARAMS.spmMax, PARAMS.spmStep, PARAMS.spmMax * PARAMS.displacementGalPerStroke);
/** Runs the model and the task together; actions: { [seconds]: [commands] } */
function play(seconds, actions, t = task(), model = createFreePlay()) {
  const finished = [];
  for (let n = 0; n < seconds * 10; n++) {
    for (const a of actions[n / 10] || []) dispatchFreePlay(model, a);
    tickFreePlay(model);
    const s = watchConsole(t, viewFreePlay(model).model);
    if (s) finished.push([s.id, n / 10]);
  }
  return { t, model, finished };
}

describe('practice at the console', () => {
  it('is finished in order by the described actions', () => {
    const { t, finished } = play(140, { 0: ['start'], 30: ['spmUp', 'spmUp'], 70: ['stop'] });
    expect(finished.map((f) => f[0])).toEqual(['steady', 'raise', 'lag', 'stop', 'drain']);
    expect(finished[1][1]).toBeGreaterThanOrEqual(30);
    expect(finished[2][1]).toBeGreaterThan(finished[1][1] + 2); // the return really lags behind
    expect(finished[4][1]).toBeGreaterThan(finished[3][1] + 2);
    expect(t.done).toBe(true);
    expect(consoleView(t, {}).learned).toBe(CONSOLE_STEPS[4].why);
  });
  it('does not advance without the action and says what is missing', () => {
    const { t, model, finished } = play(60, { 0: ['start'], 30: ['spmUp'] });
    expect(finished.map((f) => f[0])).toEqual(['steady']);
    expect(consoleView(t, viewFreePlay(model).model).help).toMatch(/Прибавьте/);
    dispatchFreePlay(model, 'stop');
    expect(consoleView(t, viewFreePlay(model).model).help).toMatch(/остановлены/);
  });
  it('asks for room below the upper limit first', () => {
    const { t, model, finished } = play(60, { 0: ['start', ...Array(9).fill('spmUp')] });
    expect(finished).toEqual([]);
    expect(consoleView(t, viewFreePlay(model).model).help).toMatch(/Убавьте/);
  });
  it('never changes the model and is deterministic', () => {
    const script = { 0: ['start'], 30: ['spmUp', 'spmUp'], 70: ['stop'] };
    const a = play(140, script), b = play(140, script);
    expect(a.finished).toEqual(b.finished);
    const m = viewFreePlay(a.model).model;
    const copy = { ...m };
    watchConsole(task(), m);
    expect(m).toEqual(copy);
  });
  it('gives no field values and is labelled illustrative', () => {
    for (const s of CONSOLE_STEPS) for (const text of [s.title, s.text, s.why]) expect(text).not.toMatch(/\d/);
    expect(CONSOLE_NOTE).toMatch(/класс C/);
  });
});

describe('screens of the cabin', () => {
  it('stand on the desk in front of the place to stand', () => {
    expect(layout.screens).toHaveLength(2);
    const p = ROOMS['hs-driller-cabin'];
    for (const s of layout.screens) {
      expect(s.normal).toEqual([-1, 0, 0]);
      expect(s.pos[0] - p.x).toBeGreaterThan(1);
      expect(Math.abs(s.pos[2] - p.z)).toBeLessThan(0.8);
    }
  });
  it('keep a bounded trend and start again after a model reset', () => {
    const trend = [];
    for (let k = 0; k < 4000; k++) pushTrend(trend, { time: k / 10, flowInGpm: k, flowOutGpm: 0 });
    expect(trend).toHaveLength(TREND.keep);
    expect(trend[1].t - trend[0].t).toBeCloseTo(TREND.every, 6);
    pushTrend(trend, { time: 0, flowInGpm: 0, flowOutGpm: 0 });
    expect(trend).toHaveLength(1);
  });
  it('name the pump state', () => {
    expect([pumpWord({ pumpOn: true, spm: 0 }), pumpWord({ pumpOn: false, spm: 5 }), pumpWord({ pumpOn: false, spm: 0 })]).toEqual(['РАБОТАЮТ', 'ОСТАНАВЛИВАЮТСЯ', 'ОСТАНОВЛЕНЫ']);
  });
});

describe('rooms', () => {
  const walk = (from, legs) => {
    const w = createWalker(...from, 0);
    for (const [x, z] of legs) for (let k = 0; k < 400 && Math.hypot(x - w.x, z - w.z) > 0.12; k++) { w.yaw = Math.atan2(-(x - w.x), -(z - w.z)); stepWalker(w, { forward: 1 }, grid, 1 / 30); }
    return w;
  };
  it('belong to equipment and have a floor to stand on', () => {
    for (const [id, p] of Object.entries(ROOMS)) {
      const item = HOTSPOTS.find((h) => h.id === id);
      expect(item, id).toBeTruthy();
      expect(floorAt(grid, p.x, p.z, p.y), id).toBeCloseTo(p.y, 1);
      expect(p.x > item.bounds[0][0] && p.x < item.bounds[1][0] && p.z > item.bounds[0][2] && p.z < item.bounds[1][2], id).toBe(true);
    }
  });
  it('can be entered on foot from the drill floor', () => {
    const cabin = walk([-2, 7, 7.2], [[-4.8, 7.1], [-4.8, 5.5], [ROOMS['hs-driller-cabin'].x, ROOMS['hs-driller-cabin'].z]]);
    expect(cabin.y).toBeCloseTo(7.07, 2);
    expect(cabin.z).toBeLessThan(4.8);
    const dog = walk([2.5, 7, -7], [[2.5, -9.4], [-2.5, -9.35]]);
    expect(dog.y).toBeCloseTo(7.05, 2);
    expect(dog.x).toBeLessThan(-2.3);
  });
});
