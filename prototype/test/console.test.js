import { describe, it, expect, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { PARAMS } from '../src/sim/circulation.js';
import { createFreePlay, dispatchFreePlay, tickFreePlay, viewFreePlay } from '../src/sim/freePlay.js';
import { CONSOLE_STEPS, CONSOLE_NOTE, createConsoleTask, watchConsole, consoleView } from '../src/learn/consoleTask.js';
import { pushTrend, pumpWord, TREND } from '../src/scene/console.js';
import { ROOMS } from '../src/nav/views.js';
import { decodeNavGrid, floorAt } from '../src/nav/navGrid.js';
import { createWalker, stepWalker } from '../src/nav/walker.js';
import { OFFSHORE_HOTSPOTS } from '../src/learn/offshoreCatalogue.js';
import { HOTSPOTS } from '../src/learn/equipmentCatalogue.js';
import { LANGS, missing, raw, setLang, t } from '../src/i18n/i18n.js';

afterEach(() => setLang('en', { persist: false }));
/** Runs the check once per language. */
const eachLang = (fn) => { for (const { id } of LANGS) { setLang(id, { persist: false }); fn(id); } };

const models = new URL('../public/assets3d/models/', import.meta.url);
const layout = JSON.parse(readFileSync(new URL('rig_layout.json', models), 'utf8'));
const nav = readFileSync(new URL('site_nav.bin', models));
const grid = decodeNavGrid(nav.buffer.slice(nav.byteOffset, nav.byteOffset + nav.byteLength));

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
    const { t: done, finished } = play(140, { 0: ['start'], 30: ['spmUp', 'spmUp'], 70: ['stop'] });
    expect(finished.map((f) => f[0])).toEqual(['steady', 'raise', 'lag', 'stop', 'drain']);
    expect(finished[1][1]).toBeGreaterThanOrEqual(30);
    expect(finished[2][1]).toBeGreaterThan(finished[1][1] + 2); // the return really lags behind
    expect(finished[4][1]).toBeGreaterThan(finished[3][1] + 2);
    expect(done.done).toBe(true);
    eachLang(() => expect(consoleView(done, {})).toMatchObject({ learned: CONSOLE_STEPS[4].why, progressText: t('console.done'), help: null }));
  });
  it('does not advance without the action and says what is missing', () => {
    const { t: running, model, finished } = play(60, { 0: ['start'], 30: ['spmUp'] });
    const help = () => consoleView(running, viewFreePlay(model).model).help;
    expect(finished.map((f) => f[0])).toEqual(['steady']);
    eachLang((lang) => expect(help()).toMatch(lang === 'ru' ? /Прибавьте/ : /Raise/));
    dispatchFreePlay(model, 'stop');
    eachLang((lang) => expect(help()).toMatch(lang === 'ru' ? /остановлены/ : /stopped/));
  });
  it('asks for room below the upper limit first', () => {
    const { t: running, model, finished } = play(60, { 0: ['start', ...Array(9).fill('spmUp')] });
    expect(finished).toEqual([]);
    eachLang((lang) => expect(consoleView(running, viewFreePlay(model).model).help).toMatch(lang === 'ru' ? /Убавьте/ : /Lower/));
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
    eachLang((lang) => {
      expect(Object.keys(raw('console.steps'))).toEqual(CONSOLE_STEPS.map((s) => s.id));
      for (const s of CONSOLE_STEPS) for (const text of [s.title, s.text, s.why]) expect(text, s.id).toMatch(/^\D+$/);
      for (const text of Object.values(raw('console.help'))) expect(text).toMatch(/^\D+$/);
      expect(CONSOLE_NOTE).toMatch(lang === 'ru' ? /класс C/ : /Class C/);
      expect(CONSOLE_NOTE).toBe(t('console.note')); // the exported note follows the language
      // a button named in a text is called exactly like the button
      const quoted = CONSOLE_STEPS.flatMap((s) => s.text.match(/(?<=[“«])[^”»]{2,}/g) || []);
      expect(quoted).toEqual([t('console.button.stop')]);
    });
  });
  it('survives a language change in the middle', () => {
    const { t: running, model } = play(32, { 0: ['start'], 30: ['spmUp'] });
    const saved = JSON.stringify(running);
    const m = viewFreePlay(model).model;
    const texts = () => { const v = consoleView(running, m); return [v.step.title, v.step.text, v.help, v.learned, v.progressText]; };
    for (const x of texts()) expect(x).toMatch(/^[^А-Яа-яЁё]+$/);
    setLang('ru', { persist: false });
    for (const x of texts()) expect(x).toMatch(/[А-Яа-яЁё]/);
    expect(JSON.stringify(running)).toBe(saved);
  });
  it('has a text for every help key', () => {
    const at = (o) => ({ pumpOn: true, targetSpm: 60, spm: 60, flowInGpm: 240, flowOutGpm: 100, ...o });
    const mem = { need: 80, room: 100, max: 480 };
    const keys = new Set();
    for (const s of CONSOLE_STEPS) for (const m of [at({}), at({ targetSpm: 0 }), at({ targetSpm: 120 }), at({ pumpOn: false })]) keys.add(s.help(m, mem));
    keys.delete(null);
    expect([...keys].sort()).toEqual(Object.keys(raw('console.help')).sort());
    expect([...missing]).toEqual([]);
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
    const words = () => [pumpWord({ pumpOn: true, spm: 0 }), pumpWord({ pumpOn: false, spm: 5 }), pumpWord({ pumpOn: false, spm: 0 })];
    expect(words()).toEqual(['RUNNING', 'STOPPING', 'STOPPED']);
    setLang('ru', { persist: false });
    expect(words()).toEqual(['РАБОТАЮТ', 'ОСТАНАВЛИВАЮТСЯ', 'ОСТАНОВЛЕНЫ']);
    setLang('en', { persist: false });
  });
});

describe('rooms', () => {
  const walk = (from, legs) => {
    const w = createWalker(...from, 0);
    for (const [x, z] of legs) for (let k = 0; k < 400 && Math.hypot(x - w.x, z - w.z) > 0.12; k++) { w.yaw = Math.atan2(-(x - w.x), -(z - w.z)); stepWalker(w, { forward: 1 }, grid, 1 / 30); }
    return w;
  };
  it('belong to equipment and have a floor to stand on', () => {
    const atSea = (id) => OFFSHORE_HOTSPOTS.some((h) => h.id === id); // those: offshorePlaces.test.js
    for (const [id, p] of Object.entries(ROOMS)) {
      if (atSea(id)) continue;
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
