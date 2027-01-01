// PRACTICE, the find-the-equipment game (ROADMAP 1c.3): the learner gets a name or a function and
// taps the matching equipment on the model. Structure and pure logic: no DOM, no three.js. All
// texts are in src/i18n/locales/<lang>/game.json, the task texts under `clues.<catalogue id>`.
//
// Points and stars are game feedback only, never a competence result. No time pressure, and
// points once earned are never taken away. A miss first gives the area, then a stronger hint,
// then the answer is shown and the game moves on; shown items are listed for review at the end.
//
// The state is a plain object changed in place, like the hotspot state. It holds ids only, and the
// views build every sentence when they are called, so a running game survives a language change.
import { HOTSPOTS, AREA_HINTS } from './equipmentCatalogue.js';
import { OFFSHORE_HOTSPOTS, RIG_HOTSPOTS, PLATFORM_HOTSPOTS } from './offshoreCatalogue.js';
import { RIG_CLUES, PLATFORM_CLUES, SEA_AREA_HINTS } from './offshoreLearning.js';
import { spokenTitle } from './hotspots.js';
import { shuffle } from './rng.js';
import { unspeakable } from './speakable.js';
import { bindText, onLang, t } from '../i18n/i18n.js';

const ALSO = { 'hs-mud-pump-1': ['hs-mud-pump-2'] };

/**
 * Task texts per catalogue id. name: prompt by name; clue: prompt by function (it must fit this
 * equipment only); hint: the stronger hint, a landmark near it; accept: ids that also count.
 * Underground items are left out: the game is played on the surface model.
 */
export const CLUES = Object.fromEntries([
  'hs-mud-tanks', 'hs-mud-pump-1', 'hs-standpipe', 'hs-top-drive', 'hs-drill-string', 'hs-flowline', 'hs-shaker', 'hs-hydrocyclones', 'hs-centrifuge', 'hs-cuttings', 'hs-mixing-hopper',
  'hs-water-tank', 'hs-water-pit', 'hs-mast', 'hs-crown-block', 'hs-racking-board', 'hs-drawworks', 'hs-drill-floor', 'hs-iron-roughneck', 'hs-driller-cabin',
  'hs-doghouse', 'hs-bop', 'hs-wellhead', 'hs-bop-accumulator', 'hs-choke-manifold', 'hs-gas-separator', 'hs-flare', 'hs-pipe-rack', 'hs-casing',
  'hs-crane', 'hs-generators', 'hs-vfd-house', 'hs-fuel-tank', 'hs-chem-store', 'hs-warehouse', 'hs-workshop', 'hs-camp', 'hs-gate', 'hs-prod-srp', 'hs-prod-esp', 'hs-prod-jet', 'hs-prod-manifold',
  'hs-int-area', 'hs-int-sl', 'hs-int-ct', 'hs-int-pump',
].map((id) => [id, bindText(ALSO[id] ? { accept: ALSO[id] } : {}, 'game.clues.' + id, ['name', 'clue', 'hint'])]));

/** Where the game is played: on land or on one of the two installations at sea. */
export const GAMES = {
  site: { clues: CLUES, list: HOTSPOTS },
  rig: { clues: RIG_CLUES, list: RIG_HOTSPOTS },
  platform: { clues: PLATFORM_CLUES, list: PLATFORM_HOTSPOTS },
};
const EVERY_CLUE = { ...CLUES, ...RIG_CLUES, ...PLATFORM_CLUES };
// inside the hull: from outside only a marker leads there, and the harder game shows no markers
const outside = (item) => item.area !== 'hull';

// share of tasks by function, and the least important priority that may be asked
export const LEVELS = {
  easy: bindText({ count: 6, clueShare: 1 / 3, maxPriority: 2 }, 'game.levels.easy', ['title']),
  normal: bindText({ count: 8, clueShare: 2 / 3, maxPriority: 3 }, 'game.levels.normal', ['title']),
};

export const MAX_MISSES = 3;
const POINTS = [3, 2, 1]; // by the number of misses; a hint asked for counts like one miss

/** Live binding: importers always see the note in the current language. */
export let GAME_NOTE = t('game.note');
onLang(() => { GAME_NOTE = t('game.note'); });

const BY_ID = new Map([...HOTSPOTS, ...OFFSHORE_HOTSPOTS].map((h) => [h.id, h]));

/** Checks the task texts of the current language against the catalogue; returns a list of problems (empty = valid). */
export function validateClues(clues = CLUES, list = HOTSPOTS) {
  const errors = [];
  const byId = new Map(list.map((h) => [h.id, h]));
  const seen = new Set();
  for (const [id, c] of Object.entries(clues)) {
    const item = byId.get(id);
    if (!item) errors.push(id + ': not in the catalogue');
    else if (item.underground || item.wet) errors.push(id + ': ' + (item.wet ? 'items under water' : 'underground items') + ' cannot be found on the surface');
    for (const f of ['name', 'clue', 'hint']) {
      const text = c[f];
      if (typeof text !== 'string' || !text) errors.push(id + ': ' + f + ' is empty');
      else if (unspeakable(text)) errors.push(id + ': ' + f + ' cannot be shown and spoken as written');
      else if (seen.has(text)) errors.push(id + ': ' + f + ' repeats another text');
      seen.add(text);
    }
    for (const a of c.accept || []) if (!byId.has(a)) errors.push(id + ': accepts unknown id ' + a);
  }
  // every surface item is either a task of its own or an accepted twin of one
  const covered = new Set(Object.entries(clues).flatMap(([id, c]) => [id, ...(c.accept || [])]));
  for (const h of list) if (!h.underground && !h.wet && !covered.has(h.id)) errors.push(h.id + ': has no task text');
  return errors;
}

/** New game. Unknown levels fall back to 'easy'; count is limited to the tasks available. */
export function createFindGame({ level = 'easy', rng = Math.random, count, place = 'site' } = {}) {
  const key = Object.prototype.hasOwnProperty.call(LEVELS, level) ? level : 'easy';
  const L = LEVELS[key];
  const { clues } = GAMES[place];
  const pool = Object.keys(clues).filter((id) => BY_ID.get(id).priority <= L.maxPriority && (key === 'easy' || outside(BY_ID.get(id))));
  const wanted = Number.isFinite(count) ? Math.floor(count) : L.count;
  const n = Math.max(1, Math.min(wanted, pool.length));
  const ids = shuffle(pool, rng).slice(0, n);
  const nClue = Math.round(n * L.clueShare);
  const kinds = shuffle(ids.map((_, i) => (i < nClue ? 'function' : 'name')), rng);
  return {
    level: key,
    place,
    tasks: ids.map((id, i) => ({
      item: id,
      kind: kinds[i],
      accept: [id, ...(clues[id].accept || [])],
      misses: 0,
      hinted: false, // a hint was given on request ...
      strong: false, // ... and the stronger one too
      points: 0,
      found: false,
    })),
    index: 0,
    points: 0,
    done: false,
  };
}

const promptOf = (task) => (task.kind === 'function' ? EVERY_CLUE[task.item].clue : EVERY_CLUE[task.item].name) + '.';
const areaHint = (task) => { const item = BY_ID.get(task.item); return (item.station ? SEA_AREA_HINTS : AREA_HINTS)[item.area]; };
/** What the learner has been told about the current task so far ('' before the first hint). */
function hintsSoFar(task) {
  if (task.misses >= 2 || task.strong) return EVERY_CLUE[task.item].hint;
  return task.misses === 1 || task.hinted ? areaHint(task) : '';
}

/** Hint on request: the area first, and the stronger hint once the area is already known. */
export function askHint(game) {
  if (game.done) return { text: '' };
  const task = game.tasks[game.index];
  const known = task.misses > 0 || task.hinted;
  task.hinted = true;
  task.strong = known;
  return { text: known ? EVERY_CLUE[task.item].hint : areaHint(task) };
}

function moveOn(game) {
  if (game.index === game.tasks.length - 1) game.done = true;
  else game.index += 1;
}

/**
 * One tap. usedHint: the UI showed a hint for this task (the game also remembers askHint()).
 * Returns { ok, points, text, reveal?, ignored? }: points = points earned by this tap;
 * reveal = id of the right item, given with the third miss, after which the next task starts.
 * A tap on nothing or on an unknown id is ignored and costs nothing.
 */
export function answer(game, itemId, { usedHint = false } = {}) {
  if (game.done) return { ok: false, points: 0, ignored: true, text: t('game.over') };
  if (!BY_ID.has(itemId)) return { ok: false, points: 0, ignored: true, text: t('game.tapEquipment') };
  const task = game.tasks[game.index];
  if (usedHint) task.hinted = true;
  if (task.accept.includes(itemId)) {
    task.found = true;
    task.points = POINTS[Math.min(POINTS.length - 1, Math.max(task.misses, task.hinted ? 1 : 0))];
    game.points += task.points;
    moveOn(game);
    return { ok: true, points: task.points, text: t('game.right', about(itemId)) };
  }
  task.misses += 1;
  if (task.misses < MAX_MISSES) {
    return { ok: false, points: 0, text: t('game.wrong', { title: about(itemId).title, hint: task.misses === 1 ? areaHint(task) : EVERY_CLUE[task.item].hint }) };
  }
  moveOn(game);
  return { ok: false, points: 0, reveal: task.item, text: t('game.reveal', about(task.item)) };
}

/** Stars for a finished game: at least one, three for almost everything found at once. */
export function starsFor(points, maxPoints) {
  const share = maxPoints > 0 ? points / maxPoints : 0;
  if (share >= 0.85) return 3;
  return share >= 0.55 ? 2 : 1;
}

/** Everything the screen needs. stars, review and resultText are filled when the game is over. */
export function gameView(game) {
  const count = game.tasks.length;
  const task = game.tasks[game.index];
  const maxPoints = count * POINTS[0];
  const stars = game.done ? starsFor(game.points, maxPoints) : 0;
  return {
    level: game.level,
    levelTitle: LEVELS[game.level].title,
    index: game.index,
    count,
    done: game.done,
    prompt: game.done ? null : promptOf(task),
    kind: game.done ? null : task.kind,
    misses: game.done ? 0 : task.misses,
    hintText: game.done ? '' : hintsSoFar(task),
    points: game.points,
    maxPoints,
    found: game.tasks.filter((x) => x.found).length,
    progressText: t('game.progress', { n: game.index + 1, count }),
    stars,
    resultText: game.done ? t('game.stars.' + stars) : '',
    // worth another look: shown by the game, or found only after two misses
    review: game.done ? game.tasks.filter((x) => !x.found || x.misses >= 2).map((x) => x.item) : [],
    note: GAME_NOTE,
  };
}

/** Title for use inside a sentence, and what the item is for. An abbreviation keeps its capitals. */
function about(id) {
  const title = spokenTitle(BY_ID.get(id));
  return { title: /^.[A-ZА-ЯЁ]/.test(title) ? title : title.charAt(0).toLowerCase() + title.slice(1), purpose: firstSentence(BY_ID.get(id).purpose) };
}

/** First sentence of a card text (the texts contain no abbreviations with a full stop). */
function firstSentence(s) {
  const m = s.match(/^.*?[.!?](?=\s|$)/);
  return m ? m[0] : s;
}
