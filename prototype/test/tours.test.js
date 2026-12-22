import { describe, it, expect } from 'vitest';
import { HOTSPOTS } from '../src/learn/equipmentCatalogue.js';
import {
  TOURS, validateTours, createTour, tourView, nextStop, prevStop, goToStop, endTour, createOrderTask, submitOrder,
} from '../src/learn/tours.js';
import { seededRng } from '../src/learn/rng.js';

const items = (id) => TOURS[id].stops.map((s) => s.item);

describe('tour data', () => {
  it('is valid and complete', () => {
    expect(validateTours()).toEqual([]);
    expect(Object.keys(TOURS)).toEqual(['mud-path', 'site-tour']);
    expect(TOURS['mud-path'].title).toBe('Путь раствора');
    expect(TOURS['site-tour'].title).toBe('Знакомство с буровой');
  });

  it('leads the mud path through the whole loop in flow order and closes it', () => {
    expect(items('mud-path')).toEqual(['hs-mud-tanks', 'hs-mud-tanks', 'hs-mud-pump-1', 'hs-standpipe', 'hs-top-drive', 'hs-drill-string',
      'hs-bit', 'hs-annulus', 'hs-bop', 'hs-flowline', 'hs-shaker', 'hs-cuttings', 'hs-mud-tanks']);
  });

  it('leads the site tour from the gate to the flare past every main part', () => {
    const list = items('site-tour');
    expect(list.length).toBeGreaterThanOrEqual(12);
    expect(list.length).toBeLessThanOrEqual(15);
    expect(list.slice(0, 2)).toEqual(['hs-gate', 'hs-camp']);
    expect(list.at(-1)).toBe('hs-flare');
    const order = ['hs-generators', 'hs-mud-tanks', 'hs-drill-floor', 'hs-mast', 'hs-bop', 'hs-choke-manifold', 'hs-gas-separator', 'hs-flare'];
    const at = order.map((id) => list.indexOf(id));
    expect(at.every((v, i) => v > (at[i - 1] ?? -1))).toBe(true);
    expect(list.some((id) => HOTSPOTS.find((h) => h.id === id).underground)).toBe(false);
  });

  it('keeps every stop short: up to three sentences and one sentence about what is next', () => {
    const sentences = (t) => (t.match(/[.!?](\s|$)/g) || []).length;
    for (const tour of Object.values(TOURS)) {
      for (const s of tour.stops) {
        expect(sentences(s.text), s.id).toBeGreaterThanOrEqual(2);
        expect(sentences(s.text), s.id).toBeLessThanOrEqual(3);
        expect(s.text.length, s.id).toBeLessThanOrEqual(230);
        expect(sentences(s.next), s.id).toBeLessThanOrEqual(2);
      }
    }
  });

  it('says that the subsurface picture and the preventers are only illustrations and that the flare does not burn', () => {
    const text = (tour, item) => TOURS[tour].stops.find((s) => s.item === item).text;
    expect(text('mud-path', 'hs-bit')).toMatch(/не в масштабе/);
    expect(text('site-tour', 'hs-bop')).toMatch(/не моделируется/);
    expect(text('site-tour', 'hs-flare')).toMatch(/пламени нет/);
  });

  it('the validator finds broken tours', () => {
    const bad = structuredClone(TOURS);
    bad['mud-path'].stops.pop();
    bad['mud-path'].stops[0].item = 'hs-nowhere';
    bad['mud-path'].check.items[1] = bad['mud-path'].check.items[0];
    bad['site-tour'].stops[0].text = 'Здесь работают 40 человек.';
    bad['site-tour'].stops[1].id = bad['site-tour'].stops[0].id;
    bad['site-tour'].stops[2].next = 'Дальше ПВО.';
    const text = validateTours(bad).join('\n');
    expect(text).toMatch(/unknown item hs-nowhere/);
    expect(text).toMatch(/loop is not closed/);
    expect(text).toMatch(/check repeats an item/);
    expect(text).toMatch(/text contains a digit/);
    expect(text).toMatch(/duplicate stop id/);
    expect(text).toMatch(/cannot be spoken/);
  });
});

describe('tour state', () => {
  it('walks forward to the end and finishes after the last stop', () => {
    const t = createTour('mud-path');
    expect(tourView(t)).toMatchObject({ index: 0, count: 13, isFirst: true, isLast: false, done: false, progressText: '1 из 13' });
    expect(tourView(t).stop.id).toBe('mud-01-tanks');
    for (let i = 1; i < 13; i++) nextStop(t);
    expect(tourView(t)).toMatchObject({ index: 12, isLast: true, done: false, progressText: '13 из 13', visited: 13 });
    nextStop(t);
    expect(tourView(t)).toMatchObject({ index: 12, done: true, completed: true });
    nextStop(t);
    prevStop(t);
    expect(tourView(t)).toMatchObject({ index: 12, done: true });
  });

  it('goes back, jumps and ignores positions outside the tour', () => {
    const t = createTour('site-tour');
    prevStop(t);
    expect(t.index).toBe(0);
    goToStop(t, 5);
    prevStop(t);
    expect(t.index).toBe(4);
    goToStop(t, 'site-11-bop');
    expect(tourView(t).stop.item).toBe('hs-bop');
    for (const bad of [-1, 99, 2.5, NaN, 'no-such-stop', undefined]) goToStop(t, bad);
    expect(tourView(t).stop.item).toBe('hs-bop');
  });

  it('can be left early without counting as completed', () => {
    const t = nextStop(createTour('site-tour'));
    expect(tourView(endTour(t))).toMatchObject({ index: 1, done: true, completed: false });
  });

  it('rejects unknown tours', () => {
    expect(createTour('offshore')).toBe(null);
    expect(createTour('toString')).toBe(null);
  });
});

describe('ordering exercise of the mud path', () => {
  it('shuffles the cards with the given rng and never shows the answer at once', () => {
    for (let seed = 0; seed < 300; seed++) {
      const task = createOrderTask(TOURS['mud-path'], seededRng(seed));
      const ids = task.cards.map((c) => c.id);
      expect([...ids].sort()).toEqual([...task.solution].sort());
      expect(ids).not.toEqual(task.solution);
    }
    const same = () => createOrderTask('mud-path', seededRng(7)).cards.map((c) => c.id);
    expect(same()).toEqual(same());
    // an rng that leaves the list as it is must not produce the solution either
    expect(createOrderTask('mud-path', () => 0.999999).cards.map((c) => c.id)).not.toEqual(TOURS['mud-path'].check.items);
    expect(createOrderTask('site-tour')).toBe(null);
  });

  it('agrees with the order of the tour stops', () => {
    const stops = items('mud-path');
    const at = TOURS['mud-path'].check.items.map((id) => stops.indexOf(id));
    expect(at.every((v, i) => i === 0 || v > at[i - 1])).toBe(true);
  });

  it('accepts the right order', () => {
    const task = createOrderTask('mud-path', seededRng(1));
    const r = submitOrder(task, task.solution);
    expect(r).toMatchObject({ correct: true, firstWrongIndex: -1 });
    expect(r.hintText).toMatch(/Всё верно/);
    expect(task).toMatchObject({ attempts: 1, solved: true });
  });

  it('points at the first wrong place and gives a hint without the answer', () => {
    const task = createOrderTask('mud-path', seededRng(1));
    const ids = [...task.solution];
    [ids[4], ids[5]] = [ids[5], ids[4]]; // annulus before bit
    const r = submitOrder(task, ids);
    expect(r).toMatchObject({ correct: false, firstWrongIndex: 4 });
    expect(r.hintText).toMatch(/До этого места всё верно/);
    expect(r.hintText).toMatch(/дне скважины/);
    expect(r.hintText).not.toMatch(/долот/i);
    expect(submitOrder(task, [...task.solution].reverse())).toMatchObject({ firstWrongIndex: 0 });
    expect(submitOrder(task, task.solution.slice(0, 3))).toMatchObject({ correct: false, firstWrongIndex: 3 });
    expect(submitOrder(task, [])).toMatchObject({ correct: false, firstWrongIndex: 0 });
    expect(submitOrder(task, null).correct).toBe(false);
    expect(submitOrder(task, [...task.solution, 'hs-crane'])).toMatchObject({ correct: false, firstWrongIndex: 8 });
    expect(task.solved).toBe(false);
  });
});
