import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { HOTSPOTS } from '../src/learn/equipmentCatalogue.js';
import {
  TOURS, toursIn, validateTours, createTour, tourView, nextStop, prevStop, goToStop, endTour, createOrderTask, submitOrder,
} from '../src/learn/tours.js';
import { seededRng } from '../src/learn/rng.js';
import { LANGS, DEFAULT_LANG, missing, setLang } from '../src/i18n/i18n.js';
import { LOCALES } from '../src/i18n/locales/index.js';

const items = (id) => TOURS[id].stops.map((s) => s.item);
const select = (lang) => setLang(lang, { persist: false });
afterEach(() => { select(DEFAULT_LANG); });

const TEXT = {
  en: {
    mud: 'Follow the mud', site: 'Get to know the rig', progress: ['1 of 14', '14 of 14'],
    notToScale: /not to scale/, notSimulated: /not simulated/, noFlame: /no flame/, allCorrect: /All correct/,
    soFar: /Everything up to this point is correct/, start: /Check the very beginning/, extra: /one card too many/, hint: /bottom of the well/, answer: /\bbits?\b/i,
    digit: 'There are 40 people here.', abbreviation: 'Next is the BOP.', foreign: 'Дальше насос.',
  },
  ru: {
    mud: 'Путь раствора', site: 'Знакомство с буровой', progress: ['1 из 14', '14 из 14'],
    notToScale: /не в масштабе/, notSimulated: /не моделируется/, noFlame: /пламени нет/, allCorrect: /Всё верно/,
    soFar: /До этого места всё верно/, start: /Проверьте самое начало/, extra: /лишняя карточка/, hint: /дне скважины/, answer: /долот/i,
    digit: 'Здесь работают 40 человек.', abbreviation: 'Дальше ПВО.', foreign: 'Next is the pump.',
  },
};

describe('tour data', () => {
  it('has the two tours', () => {
    expect(Object.keys(TOURS)).toEqual(['mud-path', 'site-tour']);
  });

  it('leads the mud path through the whole loop in flow order and closes it', () => {
    expect(items('mud-path')).toEqual(['hs-mud-tanks', 'hs-mud-tanks', 'hs-mud-pump-1', 'hs-standpipe', 'hs-top-drive', 'hs-drill-string',
      'hs-bit', 'hs-annulus', 'hs-bop', 'hs-flowline', 'hs-shaker', 'hs-cuttings', 'hs-hydrocyclones', 'hs-mud-tanks']);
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
});

describe.each(LANGS.map((l) => l.id))('tour texts in %s', (lang) => {
  const T = TEXT[lang];
  beforeEach(() => { select(lang); });

  it('are valid and complete, and every text in the file is in use', () => {
    missing.clear();
    expect(validateTours()).toEqual([]);
    expect(TOURS['mud-path'].title).toBe(T.mud);
    expect(TOURS['site-tour'].title).toBe(T.site);
    const file = LOCALES[lang].tours;
    expect(Object.keys(file).sort()).toEqual(['order', 'progress', ...Object.keys(TOURS)].sort());
    for (const tour of Object.values(TOURS)) expect(Object.keys(file[tour.id].stops)).toEqual(tour.stops.map((s) => s.id));
    expect([...missing]).toEqual([]);
  });

  it('keep every stop short: up to three sentences and one sentence about what is next', () => {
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

  it('say that the subsurface picture and the preventers are only illustrations and that the flare does not burn', () => {
    const text = (tour, item) => TOURS[tour].stops.find((s) => s.item === item).text;
    expect(text('mud-path', 'hs-bit')).toMatch(T.notToScale);
    expect(text('site-tour', 'hs-bop')).toMatch(T.notSimulated);
    expect(text('site-tour', 'hs-flare')).toMatch(T.noFlame);
  });

  it('name the other tour by its title', () => {
    expect(TOURS['site-tour'].stops.find((s) => s.id === 'site-06-pumps').text).toContain(TOURS['mud-path'].title);
  });

  it('are checked: the validator finds broken tours', () => {
    const bad = structuredClone(TOURS);
    bad['mud-path'].stops.pop();
    bad['mud-path'].stops[0].item = 'hs-nowhere';
    bad['mud-path'].check.items[1] = bad['mud-path'].check.items[0];
    bad['mud-path'].check.hints[2] = '';
    bad['mud-path'].goal = undefined;
    bad['site-tour'].stops[0].text = T.digit;
    bad['site-tour'].stops[1].id = bad['site-tour'].stops[0].id;
    bad['site-tour'].stops[2].next = T.abbreviation;
    bad['site-tour'].stops[3].next = T.foreign;
    const text = validateTours(bad).join('\n');
    expect(text).toMatch(/unknown item hs-nowhere/);
    expect(text).toMatch(/loop is not closed/);
    expect(text).toMatch(/check repeats an item/);
    expect(text).toMatch(/check hints\[2\] is empty/);
    expect(text).toMatch(/goal is empty/);
    expect(text).toMatch(/text contains a digit/);
    expect(text).toMatch(/duplicate stop id/);
    expect(text).toMatch(/cannot be spoken/);
    expect(text).toMatch(/must be (English|Russian) text/);
  });

  it('count the stops', () => {
    const t = createTour('mud-path');
    expect(tourView(t).progressText).toBe(T.progress[0]);
    for (let i = 1; i < 14; i++) nextStop(t);
    expect(tourView(t).progressText).toBe(T.progress[1]);
  });

  it('praise the right order', () => {
    const task = createOrderTask('mud-path', seededRng(1));
    expect(submitOrder(task, task.solution).hintText).toMatch(T.allCorrect);
  });

  it('point at the first wrong place without giving the answer', () => {
    const task = createOrderTask('mud-path', seededRng(1));
    const ids = [...task.solution];
    [ids[4], ids[5]] = [ids[5], ids[4]]; // annulus before bit
    const { hintText } = submitOrder(task, ids);
    expect(hintText).toMatch(T.soFar);
    expect(hintText).toMatch(T.hint);
    expect(hintText).not.toMatch(T.answer);
    expect(submitOrder(task, []).hintText).toMatch(T.start);
    expect(submitOrder(task, [...task.solution, 'hs-crane']).hintText).toMatch(T.extra);
    // no hint names the equipment it asks for
    task.solution.forEach((id, i) => expect(task.hints[i].toLowerCase(), id).not.toContain(HOTSPOTS.find((h) => h.id === id).title.toLowerCase()));
  });
});

describe('tour languages', () => {
  it('can be read and checked without being selected', () => {
    for (const { id } of LANGS) {
      select(id);
      expect(structuredClone(toursIn(id))).toEqual(structuredClone(TOURS));
      for (const other of LANGS) expect(validateTours(TOURS, HOTSPOTS, other.id), other.id + ' while ' + id).toEqual([]);
    }
    expect(validateTours(toursIn('en'), HOTSPOTS, 'ru').length).toBeGreaterThan(50);
  });

  it('change in a running tour and a running exercise without losing the place', () => {
    const t = goToStop(createTour('mud-path'), 6);
    const task = createOrderTask('mud-path', seededRng(3));
    submitOrder(task, []);
    const read = () => [tourView(t).tour.title, tourView(t).stop.text, tourView(t).progressText, task.prompt, task.success, task.hints[0], task.cards[0].title, task.cards[0].label];
    const en = read();
    const order = task.cards.map((c) => c.id);
    select('ru');
    const ru = read();
    en.forEach((text, i) => expect(text, ru[i]).not.toBe(ru[i]));
    expect(ru[1]).toMatch(TEXT.ru.notToScale);
    expect(task.cards.map((c) => c.id)).toEqual(order);
    expect([t.index, task.attempts]).toEqual([6, 1]);
  });
});

describe('tour state', () => {
  it('walks forward to the end and finishes after the last stop', () => {
    const t = createTour('mud-path');
    expect(tourView(t)).toMatchObject({ index: 0, count: 14, isFirst: true, isLast: false, done: false });
    expect(tourView(t).stop.id).toBe('mud-01-tanks');
    for (let i = 1; i < 14; i++) nextStop(t);
    expect(tourView(t)).toMatchObject({ index: 13, isLast: true, done: false, visited: 14 });
    nextStop(t);
    expect(tourView(t)).toMatchObject({ index: 13, done: true, completed: true });
    nextStop(t);
    prevStop(t);
    expect(tourView(t)).toMatchObject({ index: 13, done: true });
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
    expect(submitOrder(task, task.solution)).toMatchObject({ correct: true, firstWrongIndex: -1, hintText: task.success });
    expect(task).toMatchObject({ attempts: 1, solved: true });
  });

  it('points at the first wrong place', () => {
    const task = createOrderTask('mud-path', seededRng(1));
    const ids = [...task.solution];
    [ids[4], ids[5]] = [ids[5], ids[4]]; // annulus before bit
    expect(submitOrder(task, ids)).toMatchObject({ correct: false, firstWrongIndex: 4 });
    expect(submitOrder(task, [...task.solution].reverse())).toMatchObject({ firstWrongIndex: 0 });
    expect(submitOrder(task, task.solution.slice(0, 3))).toMatchObject({ correct: false, firstWrongIndex: 3 });
    expect(submitOrder(task, [])).toMatchObject({ correct: false, firstWrongIndex: 0 });
    expect(submitOrder(task, null).correct).toBe(false);
    expect(submitOrder(task, [...task.solution, 'hs-crane'])).toMatchObject({ correct: false, firstWrongIndex: 8 });
    expect(task.solved).toBe(false);
  });
});
