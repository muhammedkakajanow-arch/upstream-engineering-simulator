// Guided tours (ROADMAP 1c.2: along the mud path and around the site) and the ordering exercise at
// the end of the mud path. Data and pure logic: no DOM, no three.js, no simulation.
//
// Structure is here, every text is in src/i18n/locales/<lang>/tours.json under the tour and stop
// ids. Text properties are live: they always give the selected language, also in a tour or an
// exercise that is already running.
//
// Stop: { id, item, title, text, say?, next, focus? }
//   item   catalogue id whose card, highlight and bounds belong to the stop
//   text   two or three short sentences; next: one sentence, where the mud (or we) go next
//   say    spoken variant of the title or text, only where the written one would sound wrong
//   focus  optional camera hint { target: [x, y, z], dist } in scene metres, for stops that look
//          at something other than the whole item (for example the suction line)
// check: the ordering exercise; hints[i] helps to find the item for place i without naming it.
// Content class C: no numbers, no procedures. The texts can be spoken as written.
//
// TOURS are the tours on land; those at sea (offshoreLearning.js) are checked and played by the same code.
//
// The state is a plain object changed in place, like the hotspot state; every step function
// also returns it.
import { HOTSPOTS } from './equipmentCatalogue.js';
import { OFFSHORE_HOTSPOTS } from './offshoreCatalogue.js';
import { SEA_TOURS } from './offshoreLearning.js';
import { textFaults } from './hotspots.js';
import { shuffleApart } from './rng.js';
import { bindText, getLang, raw, t } from '../i18n/i18n.js';

export const TOUR_SCHEMA = 'use.tours/1';

export const TOURS = {
  'mud-path': {
    id: 'mud-path',
    loop: true,
    stops: [
      { id: 'mud-01-tanks', item: 'hs-mud-tanks' },
      { id: 'mud-02-suction', item: 'hs-mud-tanks', focus: { target: [-9.5, 0.6, 18.2], dist: 14 } },
      { id: 'mud-03-pump', item: 'hs-mud-pump-1' },
      { id: 'mud-04-standpipe', item: 'hs-standpipe', focus: { target: [-2.9, 14, -2.9], dist: 24 } },
      { id: 'mud-05-top-drive', item: 'hs-top-drive' },
      { id: 'mud-06-drill-string', item: 'hs-drill-string' },
      { id: 'mud-07-bit', item: 'hs-bit' },
      { id: 'mud-08-annulus', item: 'hs-annulus' },
      { id: 'mud-09-bop', item: 'hs-bop' },
      { id: 'mud-10-flowline', item: 'hs-flowline' },
      { id: 'mud-11-shaker', item: 'hs-shaker' },
      { id: 'mud-12-cuttings', item: 'hs-cuttings' },
      { id: 'mud-12-fine', item: 'hs-hydrocyclones' },
      { id: 'mud-13-tanks', item: 'hs-mud-tanks', focus: { target: [3, 2, 14], dist: 18 } },
    ],
    check: {
      items: ['hs-mud-tanks', 'hs-mud-pump-1', 'hs-standpipe', 'hs-drill-string', 'hs-bit', 'hs-annulus', 'hs-flowline', 'hs-shaker'],
    },
  },

  'site-tour': {
    id: 'site-tour',
    loop: false,
    stops: [
      { id: 'site-01-gate', item: 'hs-gate' },
      { id: 'site-02-camp', item: 'hs-camp' },
      { id: 'site-03-generators', item: 'hs-generators' },
      { id: 'site-04-vfd', item: 'hs-vfd-house' },
      { id: 'site-05-tanks', item: 'hs-mud-tanks' },
      { id: 'site-06-pumps', item: 'hs-mud-pump-1', focus: { target: [-9, 1.5, 22], dist: 22 } },
      { id: 'site-07-pipes', item: 'hs-pipe-rack' },
      { id: 'site-08-floor', item: 'hs-drill-floor' },
      { id: 'site-09-cabin', item: 'hs-driller-cabin' },
      { id: 'site-10-mast', item: 'hs-mast' },
      { id: 'site-11-bop', item: 'hs-bop' },
      { id: 'site-12-choke', item: 'hs-choke-manifold' },
      { id: 'site-13-separator', item: 'hs-gas-separator' },
      { id: 'site-14-flare', item: 'hs-flare' },
    ],
  },
};

const TOUR_TEXTS = ['title', 'goal', 'intro', 'outro'];
const STOP_TEXTS = ['title', 'text', 'say', 'next'];
const CHECK_TEXTS = ['prompt', 'hints', 'success'];
const ALL = { ...TOURS, ...SEA_TOURS };
/** Any tour, on land or at sea, or undefined. */
export const tourOf = (id) => (Object.prototype.hasOwnProperty.call(ALL, id) ? ALL[id] : undefined);
const textsOf = (tours) => (tours === SEA_TOURS ? 'offshoreLearning.tours.' : 'tours.');
for (const tour of Object.values(ALL)) {
  const base = textsOf(SEA_TOURS[tour.id] ? SEA_TOURS : TOURS) + tour.id;
  bindText(tour, base, TOUR_TEXTS);
  for (const s of tour.stops) bindText(s, base + '.stops.' + s.id, STOP_TEXTS);
  if (tour.check) bindText(tour.check, base + '.check', CHECK_TEXTS);
}

/** Plain copy of the tours with the texts of one language, whatever language is selected. */
export function toursIn(lang, tours = TOURS) {
  const pick = (obj, texts, fields) => ({ ...obj, ...Object.fromEntries(fields.map((f) => [f, texts && texts[f]])) });
  return Object.fromEntries(Object.entries(tours).map(([id, tour]) => {
    const texts = raw(textsOf(tours) + id, lang) || {};
    const copy = pick(tour, texts, TOUR_TEXTS);
    copy.stops = tour.stops.map((s) => pick(s, texts.stops && texts.stops[s.id], STOP_TEXTS));
    if (tour.check) copy.check = pick(tour.check, texts.check, CHECK_TEXTS);
    return [id, copy];
  }));
}

/**
 * Checks tour data against the catalogue and by the text rules of one language; returns a list of
 * problems (empty = valid). The application's own tours are read in that language, any other
 * object is checked as it is.
 */
export function validateTours(tours = TOURS, list = HOTSPOTS, lang = getLang()) {
  if (tours === TOURS || tours === SEA_TOURS) tours = toursIn(lang, tours);
  const errors = [];
  const ids = new Set(list.map((h) => h.id));
  const stopIds = new Set();
  const checkText = (at, text) => { for (const fault of textFaults(text, lang)) errors.push(at + ' ' + fault); };
  for (const [key, tour] of Object.entries(tours)) {
    if (tour.id !== key) errors.push(key + ': id does not match the key');
    for (const f of TOUR_TEXTS) checkText(key + ': ' + f, tour[f]);
    for (const s of tour.stops) {
      const at = key + '/' + s.id;
      if (stopIds.has(s.id)) errors.push(at + ': duplicate stop id');
      stopIds.add(s.id);
      if (!ids.has(s.item)) errors.push(at + ': unknown item ' + s.item);
      if (s.say) checkText(at + ': say', s.say);
      for (const f of ['title', 'text', 'next']) {
        for (const fault of textFaults(s[f], lang)) if (!(s.say && /spoken/.test(fault))) errors.push(at + ': ' + f + ' ' + fault);
      }
      if (s.focus && !(s.focus.target?.length === 3 && s.focus.target.every(Number.isFinite) && s.focus.dist > 0)) {
        errors.push(at + ': focus must be { target: [x, y, z], dist }');
      }
    }
    if (tour.loop && tour.stops[0].item !== tour.stops[tour.stops.length - 1].item) errors.push(key + ': the loop is not closed');
    if (tour.check) {
      const c = tour.check;
      if (new Set(c.items).size !== c.items.length) errors.push(key + ': check repeats an item');
      for (const id of c.items) if (!ids.has(id)) errors.push(key + ': check has unknown item ' + id);
      checkText(key + ': check prompt', c.prompt);
      checkText(key + ': check success', c.success);
      const hints = Array.isArray(c.hints) ? c.hints : [];
      if (hints.length !== c.items.length) errors.push(key + ': check needs one hint per item');
      hints.forEach((h, i) => checkText(key + ': check hints[' + i + ']', h));
    }
  }
  return errors;
}

// --------------------------------------------------------------------------- tour state
/** New tour at its first stop, or null for an unknown tour id. */
export function createTour(tourId) {
  if (!tourOf(tourId)) return null;
  return { tourId, index: 0, done: false, completed: false, visited: new Set([0]) };
}

/** done: the tour is over; completed: it is over because the last stop was passed. */
export function tourView(state) {
  const tour = tourOf(state.tourId);
  const count = tour.stops.length;
  return {
    tour,
    index: state.index,
    count,
    stop: tour.stops[state.index],
    isFirst: state.index === 0,
    isLast: state.index === count - 1,
    done: state.done,
    completed: state.completed,
    visited: state.visited.size,
    progressText: t('tours.progress', { n: state.index + 1, count }),
  };
}

/** Next stop; on the last stop it finishes the tour. */
export function nextStop(state) {
  if (state.done) return state;
  if (state.index === tourOf(state.tourId).stops.length - 1) {
    state.done = true;
    state.completed = true;
    return state;
  }
  return goToStop(state, state.index + 1);
}

export function prevStop(state) {
  return goToStop(state, state.index - 1);
}

/** Jumps to a stop by index or stop id. Positions outside the tour and a finished tour change nothing. */
export function goToStop(state, where) {
  const { stops } = tourOf(state.tourId);
  const i = typeof where === 'string' ? stops.findIndex((s) => s.id === where) : where;
  if (state.done || !Number.isInteger(i) || i < 0 || i >= stops.length) return state;
  state.index = i;
  state.visited.add(i);
  return state;
}

/** Where an item is shown: [{ tour, index }] for the given tours, one entry per tour. */
export function toursWith(itemId, tourIds) {
  return tourIds.map((id) => ({ tour: tourOf(id), index: tourOf(id).stops.findIndex((s) => s.item === itemId) })).filter((x) => x.index >= 0);
}

/** Leaves the tour at any stop. */
export function endTour(state) {
  state.done = true;
  return state;
}

// ----------------------------------------------------------------------- ordering exercise
const BY_ID = new Map([...HOTSPOTS, ...OFFSHORE_HOTSPOTS].map((h) => [h.id, h]));

/**
 * Shuffled cards for the check of a tour (tour object or id); null when the tour has no check. The
 * task keeps ids only: its texts are read when they are asked for, so they follow the language.
 */
export function createOrderTask(tour, rng = Math.random) {
  const source = typeof tour === 'string' ? tourOf(tour) : tour;
  if (!source || !source.check) return null;
  const { check } = source;
  const shuffled = shuffleApart(check.items, rng);
  return {
    tourId: source.id,
    get prompt() { return check.prompt; },
    items: shuffled, // ids in the order to show
    cards: shuffled.map((id) => ({ id, get label() { return BY_ID.get(id).label; }, get title() { return BY_ID.get(id).title; } })),
    solution: [...check.items],
    get hints() { return [...check.hints]; },
    get success() { return check.success; },
    attempts: 0,
    solved: false,
  };
}

/**
 * Checks an order (catalogue ids). The learner may try as often as needed; the first wrong
 * place gets a hint that does not name the answer. firstWrongIndex is -1 when all is correct.
 */
export function submitOrder(task, ids) {
  const given = Array.isArray(ids) ? ids : [];
  task.attempts += 1;
  const firstWrongIndex = task.solution.findIndex((id, i) => given[i] !== id);
  if (firstWrongIndex === -1 && given.length === task.solution.length) {
    task.solved = true;
    return { correct: true, firstWrongIndex: -1, hintText: task.success };
  }
  const at = firstWrongIndex === -1 ? task.solution.length : firstWrongIndex;
  return { correct: false, firstWrongIndex: at, hintText: t(at === 0 ? 'tours.order.start' : 'tours.order.soFar') + ' ' + (task.hints[at] || t('tours.order.extra')) };
}
