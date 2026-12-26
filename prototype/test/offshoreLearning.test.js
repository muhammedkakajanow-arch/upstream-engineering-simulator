// Tours, game and self-check at sea (ROADMAP 1g.6b): the same rules as for the lessons on land.
import { afterEach, describe, it, expect } from 'vitest';
import { HOTSPOTS } from '../src/learn/equipmentCatalogue.js';
import { OFFSHORE_HOTSPOTS, RIG_HOTSPOTS, PLATFORM_HOTSPOTS, OFFSHORE_AREAS } from '../src/learn/offshoreCatalogue.js';
import { SEA_TOURS, RIG_CLUES, PLATFORM_CLUES, SEA_AREA_HINTS, SEA_TOPICS, SEA_QUESTIONS } from '../src/learn/offshoreLearning.js';
import { TOURS, toursIn, tourOf, toursWith, validateTours, createTour, tourView, nextStop, goToStop, createOrderTask, submitOrder } from '../src/learn/tours.js';
import { CLUES, GAMES, LEVELS, validateClues, createFindGame, answer, askHint, gameView } from '../src/learn/findGame.js';
import { BANKS, KINDS, QUESTIONS, TOPICS, validateQuestions, createQuiz, quizView, answerQuiz, nextQuestion, quizSummary } from '../src/learn/quiz.js';
import { CONTENT, allPlaces } from '../src/learn/content.js';
import { seededRng } from '../src/learn/rng.js';
import { LOCALES } from '../src/i18n/locales/index.js';
import { DEFAULT_LANG, LANGS, missing, setLang, t } from '../src/i18n/i18n.js';

afterEach(() => { setLang(DEFAULT_LANG, { persist: false }); });
const eachLang = (fn) => { for (const { id } of LANGS) { setLang(id, { persist: false }); fn(id); } };
const place = (id) => OFFSHORE_HOTSPOTS.find((h) => h.id === id);
const linked = (a, b) => place(a).connects.some((c) => c.to === b) || place(b).connects.some((c) => c.to === a);
const sentences = (s) => (s.match(/[.!?](\s|$)/g) || []).length;

describe('the text file', () => {
  it('holds exactly the texts that are in use, the same in both languages', () => {
    missing.clear();
    eachLang((lang) => {
      const file = LOCALES[lang].offshoreLearning;
      expect(Object.keys(file).sort()).toEqual(['areaHints', 'clues', 'questions', 'topics', 'tours']);
      expect(Object.keys(file.tours)).toEqual(Object.keys(SEA_TOURS));
      for (const tour of Object.values(SEA_TOURS)) expect(Object.keys(file.tours[tour.id].stops), tour.id).toEqual(tour.stops.map((s) => s.id));
      expect(Object.keys(file.clues)).toEqual([...Object.keys(RIG_CLUES), ...Object.keys(PLATFORM_CLUES)]);
      expect(Object.keys(file.questions)).toEqual(SEA_QUESTIONS.map((q) => q.id));
      expect(Object.keys(file.areaHints).sort()).toEqual(Object.keys(OFFSHORE_AREAS).filter((a) => file.areaHints[a]).sort());
      expect(Object.values(SEA_AREA_HINTS).every(Boolean) && Object.values(SEA_TOPICS).every(Boolean)).toBe(true);
    });
    expect([...missing]).toEqual([]);
  });
  it('gives the lessons ids that do not exist on land', () => {
    expect(Object.keys(SEA_TOURS).filter((id) => TOURS[id])).toEqual([]);
    expect(SEA_QUESTIONS.filter((q) => QUESTIONS.some((o) => o.id === q.id))).toEqual([]);
    expect(Object.keys(SEA_TOPICS).filter((id) => TOPICS[id])).toEqual([]);
    expect([...Object.keys(RIG_CLUES), ...Object.keys(PLATFORM_CLUES)].filter((id) => CLUES[id])).toEqual([]);
  });
});

describe('tours at sea', () => {
  it('are valid in both languages, whichever is selected', () => {
    eachLang(() => { for (const { id } of LANGS) expect(validateTours(SEA_TOURS, OFFSHORE_HOTSPOTS, id), id).toEqual([]); });
    expect(validateTours(toursIn('en', SEA_TOURS), OFFSHORE_HOTSPOTS, 'ru').length).toBeGreaterThan(50);
  });
  it('keep every stop as short as on land', () => {
    eachLang((lang) => {
      for (const s of Object.values(SEA_TOURS).flatMap((x) => x.stops)) {
        expect(sentences(s.text), lang + ' ' + s.id).toBeGreaterThanOrEqual(2);
        expect(sentences(s.text), lang + ' ' + s.id).toBeLessThanOrEqual(3);
        expect(s.text.length, lang + ' ' + s.id).toBeLessThanOrEqual(230);
        expect(sentences(s.next), lang + ' ' + s.id).toBeLessThanOrEqual(2);
      }
    });
  });
  it('show both installations, the vessel and what stands under water', () => {
    const at = SEA_TOURS['sea-tour'].stops.map((s) => place(s.item));
    expect(new Set(at.map((h) => h.station))).toEqual(new Set(['rig', 'platform']));
    expect(at.map((h) => h.station).filter((s, i, l) => s !== l[i - 1])).toEqual(['rig', 'platform']); // changes over once
    expect(at.map((h) => h.id)).toEqual(expect.arrayContaining(['hs-supply-vessel', 'hs-pf-jacket']));
    expect(SEA_TOURS['sea-mud'].stops.every((s) => place(s.item).station === 'rig')).toBe(true);
    expect(SEA_TOURS['oil-path'].stops.every((s) => place(s.item).station === 'platform')).toBe(true);
  });
  it('follow links of the catalogue, along the mud and along the oil', () => {
    const mud = SEA_TOURS['sea-mud'].stops.map((s) => s.item);
    expect(mud[0]).toBe(mud.at(-1));
    const oil = SEA_TOURS['oil-path'].check.items;
    // the drill string is no place of its own at sea; on the way back the mud passes the conductor pipe once more
    const between = ['hs-ju-top-drive hs-ju-conductor', 'hs-ju-seabed hs-ju-bop'];
    for (const list of [mud, oil]) for (let i = 1; i < list.length; i++) expect(linked(list[i - 1], list[i]) || between.includes(list[i - 1] + ' ' + list[i]), list[i - 1] + ' → ' + list[i]).toBe(true);
  });
  it('have an ordering exercise that agrees with the stops and does not give the answers away', () => {
    for (const id of ['sea-mud', 'oil-path']) {
      const items = SEA_TOURS[id].stops.map((s) => s.item);
      const at = SEA_TOURS[id].check.items.map((x) => items.indexOf(x));
      expect(at.every((v, i) => v >= 0 && (i === 0 || v > at[i - 1])), id).toBe(true);
      eachLang(() => {
        const task = createOrderTask(id, seededRng(2));
        expect(submitOrder(task, task.solution)).toMatchObject({ correct: true, hintText: task.success });
        task.solution.forEach((x, i) => expect(task.hints[i].toLowerCase(), x).not.toContain(place(x).title.toLowerCase()));
      });
    }
    expect(createOrderTask('sea-tour')).toBe(null);
  });
  it('are played like those on land and can begin at any stop', () => {
    for (const id of Object.keys(SEA_TOURS)) {
      const run = createTour(id);
      for (let i = 1; i < SEA_TOURS[id].stops.length; i++) nextStop(run);
      expect(tourView(run)).toMatchObject({ isLast: true, done: false });
      expect(tourView(nextStop(run))).toMatchObject({ done: true, completed: true });
    }
    expect(toursWith('hs-pf-separators', CONTENT.offshore.tours).map((x) => [x.tour.id, x.index])).toEqual([['sea-tour', 11], ['oil-path', 3]]);
    expect(tourView(goToStop(createTour('oil-path'), 3)).stop.item).toBe('hs-pf-separators');
    expect(toursWith('hs-ju-burner', CONTENT.offshore.tours)).toEqual([]);
    expect(toursWith('hs-bop', CONTENT.onshore.tours).map((x) => x.tour.id)).toEqual(['site-tour', 'mud-path']);
  });
});

describe('the game at sea', () => {
  it('has a task for every place above the water of each installation', () => {
    eachLang((lang) => {
      expect(validateClues(RIG_CLUES, RIG_HOTSPOTS), lang).toEqual([]);
      expect(validateClues(PLATFORM_CLUES, PLATFORM_HOTSPOTS), lang).toEqual([]);
      const task = lang === 'ru' ? /^Найдите [^.]+$/ : /^Find [^.]+$/;
      for (const [id, c] of Object.entries({ ...RIG_CLUES, ...PLATFORM_CLUES })) {
        expect(c.name, id).toMatch(task);
        expect(c.clue, id).toMatch(task);
        expect(c.hint, id).toMatch(lang === 'ru' ? /^[А-ЯЁ].*\.$/ : /^[A-Z].*\.$/);
      }
    });
    const wet = { ...RIG_CLUES, 'hs-ju-spudcans': RIG_CLUES['hs-ju-legs'] };
    expect(validateClues(wet, RIG_HOTSPOTS).join('\n')).toMatch(/hs-ju-spudcans: items under water/);
  });
  it('does not give the answer away in the clue', () => {
    // words that describe the thing but do not name it, as on land
    const generic = { ru: ['найди', 'буров', 'раств', 'бурил', 'трубы', 'управ'], en: ['drill'] };
    // the clue says what is held or cleaned there, not what the equipment is called
    const own = { 'hs-pf-sea-pumps': ['water'], 'hs-ju-accumulator': ['преве'], 'hs-pf-launcher': ['pipel', 'трубо'] };
    eachLang((lang) => {
      for (const [id, c] of Object.entries({ ...RIG_CLUES, ...PLATFORM_CLUES })) {
        const names = (c.name + ' ' + place(id).label + ' ' + place(id).title).toLowerCase();
        const stems = (names.match(/[а-яё]{5,}|[a-z]{5,}/g) || []).map((w) => w.slice(0, 5));
        for (const w of stems.filter((x) => ![...generic[lang], ...(own[id] || [])].includes(x))) expect(c.clue.toLowerCase(), lang + ' ' + id + ' ' + w).not.toContain(w);
      }
    });
  });
  it('stays on one installation and asks for the rooms in the hull only while markers show the way', () => {
    for (const [at, list] of [['rig', RIG_HOTSPOTS], ['platform', PLATFORM_HOTSPOTS]]) {
      let hull = 0;
      for (let s = 0; s < 80; s++) {
        for (const level of ['easy', 'normal']) {
          const g = createFindGame({ level, place: at, rng: seededRng(s) });
          expect(g.tasks.length).toBe(LEVELS[level].count);
          for (const x of g.tasks) {
            const h = list.find((q) => q.id === x.item);
            expect(h && !h.wet, x.item).toBe(true);
            if (h.area === 'hull') { expect(level, x.item).toBe('easy'); hull += 1; }
          }
        }
      }
      expect(hull > 0, at).toBe(at === 'rig');
    }
    expect(createFindGame({ rng: seededRng(1) }).tasks.every((x) => HOTSPOTS.some((h) => h.id === x.item))).toBe(true);
  });
  it('asks, helps and praises with the texts of the sea', () => {
    eachLang((lang) => {
      for (const at of ['rig', 'platform']) {
        const g = createFindGame({ level: 'normal', place: at, rng: seededRng(5), count: 99 });
        expect(g.tasks.length).toBe(Object.keys(GAMES[at].clues).filter((id) => place(id).area !== 'hull').length);
        while (!g.done) {
          const { item, kind } = g.tasks[g.index];
          expect(gameView(g).prompt).toBe(GAMES[at].clues[item][kind === 'function' ? 'clue' : 'name'] + '.');
          expect(askHint(g).text, item).toContain(SEA_AREA_HINTS[place(item).area]);
          expect(askHint(g).text, item).toContain(GAMES[at].clues[item].hint);
          expect(answer(g, item).text).toMatch(lang === 'ru' ? /^Верно! Это .+\.$/ : /^Correct! You found it: .+\.$/);
        }
      }
    });
    expect([...missing]).toEqual([]);
  });
});

describe('the self-check at sea', () => {
  const right = (cur) => (cur.options ? 'o' + cur.q.key : cur.cards ? cur.q.items : cur.q.accept[0]);
  it('has a valid bank with every kind and topic, by the rules of the land', () => {
    expect(BANKS.onshore).toBe(QUESTIONS);
    for (const kind of KINDS) expect(SEA_QUESTIONS.filter((q) => q.kind === kind).length, kind).toBeGreaterThanOrEqual(4);
    for (const id of Object.keys(SEA_TOPICS)) expect(SEA_QUESTIONS.filter((q) => q.topic === id).length, id).toBeGreaterThanOrEqual(2);
    eachLang((lang) => {
      expect(validateQuestions(SEA_QUESTIONS, OFFSHORE_HOTSPOTS, SEA_TOPICS), lang).toEqual([]);
      const longest = SEA_QUESTIONS.filter((q) => q.options && q.options.every((o, i) => i === q.key || o.length < q.options[q.key].length)).length;
      expect(longest / SEA_QUESTIONS.filter((q) => q.options).length, lang).toBeLessThan(0.6);
      for (const q of SEA_QUESTIONS) {
        expect(q.explain.length, q.id).toBeLessThanOrEqual(200);
        expect(q.prompt.length, q.id).toBeLessThanOrEqual(220);
        expect(q.explain, q.id).toMatch(lang === 'ru' ? /^[А-ЯЁ].*\.$/ : /^[A-Z].*\.$/);
        expect(q.prompt, q.id).toMatch(/[.?]$/);
        expect(q.options ? q.options.length : 0, q.id).toBe(q.kind === 'choice' || q.kind === 'reason' ? 4 : 0);
      }
    });
  });
  it('orders only what is linked in the catalogue', () => {
    for (const q of SEA_QUESTIONS.filter((x) => x.kind === 'order')) for (let i = 1; i < q.items.length; i++) expect(linked(q.items[i - 1], q.items[i]), q.id + ' ' + q.items[i - 1] + ' ' + q.items[i]).toBe(true);
  });
  it('mixes ten questions as on land and says on which installation one has to look', () => {
    for (let s = 0; s < 150; s++) {
      const quiz = createQuiz({ rng: seededRng(s), environment: 'offshore' });
      const n = (k) => quiz.questions.filter((c) => c.q.kind === k).length;
      expect([n('choice'), n('order'), n('locate'), n('reason')]).toEqual([5, 1, 2, 2]);
      for (; !quiz.done; nextQuestion(quiz)) {
        const { q } = quiz.questions[quiz.index];
        expect(quizView(quiz).question.station).toBe(q.kind === 'locate' ? place(q.accept[0]).station : null);
        expect(quizView(quiz).question.topicTitle).toBe(SEA_TOPICS[q.topic]);
        answerQuiz(quiz, right(quiz.questions[quiz.index]));
      }
      const sum = quizSummary(quiz);
      expect([sum.correct, sum.byTopic.reduce((a, x) => a + x.total, 0)]).toEqual([10, 10]);
      expect(sum.byTopic.every((x) => SEA_TOPICS[x.topic] === x.title)).toBe(true);
    }
    for (const q of SEA_QUESTIONS.filter((x) => x.kind === 'locate')) eachLang((lang) => expect(q.prompt, q.id).toMatch({ en: { rig: /\brig\b/, platform: /\bplatform\b/ }, ru: { rig: /буровой/, platform: /платформе/ } }[lang][place(q.accept[0]).station]));
  });
  it('asks nothing on an installation that has not arrived', () => {
    for (let s = 0; s < 60; s++) {
      const quiz = createQuiz({ rng: seededRng(s), environment: 'offshore', missing: ['platform'] });
      expect(quiz.questions.length).toBe(10);
      expect(quiz.questions.every((c) => c.q.kind !== 'locate' || place(c.q.accept[0]).station === 'rig')).toBe(true);
    }
  });
});

describe('what each environment offers', () => {
  it('names tours that exist and lead over its own places only', () => {
    for (const env of Object.values(CONTENT)) {
      const ids = new Set(allPlaces(env).map((h) => h.id));
      for (const c of [env, ...Object.values(env.stations || {})]) {
        expect(c.tours.length).toBeGreaterThan(1);
        expect([...c.tours].sort()).toEqual([...env.tours].sort());
        for (const id of c.tours) expect(tourOf(id).stops.every((s) => ids.has(s.item)), id).toBe(true);
        expect(GAMES[c.game].list).toBe(c.hotspots);
      }
      for (const id of Object.values(env.asked || {})) expect(env.tours).toContain(id);
    }
  });
  it('has a sentence for the card of every place on a tour', () => {
    eachLang((lang) => expect(t('ui.card.fromHere', { progress: t('tours.progress', { n: 4, count: 12 }) })).toMatch(lang === 'ru' ? /4 из 12/ : /4 of 12/));
  });
});
