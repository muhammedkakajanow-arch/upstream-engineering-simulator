import { describe, it, expect } from 'vitest';
import { HOTSPOTS, AREA_HINTS } from '../src/learn/equipmentCatalogue.js';
import {
  CLUES, LEVELS, GAME_NOTE, validateClues, createFindGame, answer, askHint, gameView, starsFor,
} from '../src/learn/findGame.js';
import { seededRng } from '../src/learn/rng.js';

const byId = (id) => HOTSPOTS.find((h) => h.id === id);
const right = (g) => g.tasks[g.index].item;
/** An id that is wrong for the current task. */
const wrong = (g) => HOTSPOTS.find((h) => !g.tasks[g.index].accept.includes(h.id)).id;

describe('find game: task texts', () => {
  it('covers every surface item with a name, a clue and a hint', () => {
    expect(validateClues()).toEqual([]);
    for (const [id, c] of Object.entries(CLUES)) {
      expect(c.name, id).toMatch(/^Найдите [^.]+$/);
      expect(c.clue, id).toMatch(/^Найдите [^.]+$/);
      expect(c.hint, id).toMatch(/^[А-ЯЁ].*\.$/);
    }
  });

  it('does not give the answer away in the clue', () => {
    for (const [id, c] of Object.entries(CLUES)) {
      const stems = ((byId(id).label + ' ' + byId(id).title).toLowerCase().match(/[а-яё]{5,}/g) || []).map((w) => w.slice(0, 5));
      // words that describe the thing but do not name it
      const generic = ['буров', 'раств', 'бурил', 'трубы', 'управ'];
      if (id === 'hs-bop-accumulator') generic.push('преве'); // what it closes, not what it is
      for (const w of stems.filter((x) => !generic.includes(x))) expect(c.clue.toLowerCase(), id + ' ' + w).not.toContain(w);
    }
  });

  it('the validator finds broken task texts', () => {
    const bad = structuredClone(CLUES);
    bad['hs-bop'].clue = 'Найдите ПВО';
    bad['hs-mast'].hint = '';
    bad['hs-crane'].hint = bad['hs-gate'].hint;
    bad['hs-mud-pump-1'].accept = [];
    bad['hs-bit'] = { name: 'Найдите долото', clue: 'Найдите то, что бурит', hint: 'Оно внизу.' };
    const text = validateClues(bad).join('\n');
    expect(text).toMatch(/hs-bop: clue cannot be shown and spoken/);
    expect(text).toMatch(/hs-mast: hint is empty/);
    expect(text).toMatch(/repeats another text/);
    expect(text).toMatch(/hs-mud-pump-2: has no task text/);
    expect(text).toMatch(/hs-bit: underground/);
  });
});

describe('find game: play', () => {
  it('is deterministic for a given rng and never repeats a task', () => {
    const run = (seed, level) => createFindGame({ level, rng: seededRng(seed) }).tasks.map((t) => t.item + t.kind);
    expect(run(3, 'normal')).toEqual(run(3, 'normal'));
    expect(run(3, 'normal')).not.toEqual(run(4, 'normal'));
    for (let s = 0; s < 100; s++) {
      const items = createFindGame({ level: 'normal', rng: seededRng(s) }).tasks.map((t) => t.item);
      expect(new Set(items).size).toBe(items.length);
    }
  });

  it('asks mostly by name on easy, mostly by function on normal, and keeps minor items for normal', () => {
    let minor = 0;
    for (let s = 0; s < 60; s++) {
      const easy = createFindGame({ level: 'easy', rng: seededRng(s) });
      const normal = createFindGame({ level: 'normal', rng: seededRng(s) });
      expect(easy.tasks.length).toBe(LEVELS.easy.count);
      expect(normal.tasks.length).toBe(LEVELS.normal.count);
      expect(easy.tasks.filter((t) => t.kind === 'function').length).toBe(2);
      expect(normal.tasks.filter((t) => t.kind === 'function').length).toBe(5);
      expect(easy.tasks.every((t) => byId(t.item).priority <= 2)).toBe(true);
      minor += normal.tasks.filter((t) => byId(t.item).priority === 3).length;
      for (const t of [...easy.tasks, ...normal.tasks]) {
        expect(byId(t.item).underground).toBeFalsy();
        expect(t.prompt).toMatch(/^Найдите .+\.$/);
      }
    }
    expect(minor).toBeGreaterThan(0);
  });

  it('limits the count and falls back to the easy level', () => {
    expect(createFindGame({ level: 'easy', count: 3, rng: seededRng(1) }).tasks.length).toBe(3);
    expect(createFindGame({ level: 'easy', count: 0, rng: seededRng(1) }).tasks.length).toBe(1);
    expect(createFindGame({ level: 'normal', count: 999, rng: seededRng(1) }).tasks.length).toBe(Object.keys(CLUES).length);
    expect(createFindGame({ level: 'expert', rng: seededRng(1) }).level).toBe('easy');
    expect(createFindGame().tasks.length).toBe(LEVELS.easy.count);
  });

  it('gives full points and three stars for a game without misses', () => {
    const g = createFindGame({ level: 'normal', rng: seededRng(5) });
    expect(gameView(g)).toMatchObject({ index: 0, count: 8, done: false, points: 0, stars: 0, progressText: '1 из 8', review: [] });
    for (let i = 0; i < 8; i++) {
      const r = answer(g, right(g));
      expect(r).toMatchObject({ ok: true, points: 3 });
      expect(r.text).toMatch(/^Верно! Это .+\. .+\.$/);
    }
    expect(gameView(g)).toMatchObject({ done: true, points: 24, maxPoints: 24, found: 8, stars: 3, review: [], prompt: null });
    expect(gameView(g).resultText).toMatch(/Отлично/);
    expect(answer(g, 'hs-mast')).toMatchObject({ ok: false, ignored: true });
    expect(gameView(g).points).toBe(24);
  });

  it('leads from the area to a stronger hint to the answer, and then moves on', () => {
    const g = createFindGame({ level: 'normal', rng: seededRng(9) });
    const id = right(g);
    const first = answer(g, wrong(g));
    expect(first).toMatchObject({ ok: false, points: 0 });
    expect(first.reveal).toBeUndefined();
    expect(first.text).toContain(AREA_HINTS[byId(id).area]);
    expect(gameView(g)).toMatchObject({ index: 0, misses: 1, hintText: AREA_HINTS[byId(id).area] });
    const second = answer(g, wrong(g));
    expect(second.text).toContain(CLUES[id].hint);
    expect(gameView(g).hintText).toBe(CLUES[id].hint);
    const third = answer(g, wrong(g));
    expect(third).toMatchObject({ ok: false, points: 0, reveal: id });
    expect(third.text).toMatch(/^Показываю ответ: /);
    expect(gameView(g)).toMatchObject({ index: 1, misses: 0, hintText: '', points: 0 });
  });

  it('gives fewer points after misses or hints but never takes points away', () => {
    const g = createFindGame({ level: 'normal', rng: seededRng(2), count: 5 });
    let last = 0;
    const tap = (id, opts) => {
      const r = answer(g, id, opts);
      expect(g.points).toBeGreaterThanOrEqual(last);
      last = g.points;
      return r;
    };
    tap(wrong(g));
    expect(tap(right(g)).points).toBe(2);
    tap(wrong(g));
    tap(wrong(g));
    expect(tap(right(g)).points).toBe(1);
    expect(tap(right(g), { usedHint: true }).points).toBe(2);
    expect(askHint(g).text).toMatch(/^Ищите /);
    expect(askHint(g).text).toBe(CLUES[right(g)].hint);
    expect(tap(right(g)).points).toBe(2);
    const shown = right(g);
    for (let i = 0; i < 3; i++) tap(wrong(g));
    const v = gameView(g);
    expect(v).toMatchObject({ done: true, points: 7, maxPoints: 15, found: 4, stars: 1 });
    expect(v.review).toContain(shown);
    expect(v.review.length).toBe(2);
    expect(askHint(g).text).toBe('');
  });

  it('ignores taps on nothing', () => {
    const g = createFindGame({ rng: seededRng(1) });
    for (const id of [null, undefined, '', 'hs-nowhere', 'toString']) expect(answer(g, id)).toMatchObject({ ok: false, ignored: true });
    expect(gameView(g).misses).toBe(0);
  });

  it('accepts either mud pump', () => {
    const g = createFindGame({ level: 'normal', count: 99, rng: seededRng(1) });
    while (right(g) !== 'hs-mud-pump-1') answer(g, right(g));
    const r = answer(g, 'hs-mud-pump-2');
    expect(r.ok).toBe(true);
    expect(r.text).toMatch(/номер два/);
  });

  it('turns points into one to three stars', () => {
    expect([0, 5, 11, 15, 17, 18].map((p) => starsFor(p, 18))).toEqual([1, 1, 2, 2, 3, 3]);
    expect(starsFor(0, 0)).toBe(1);
  });

  it('calls itself a game, not an assessment', () => {
    expect(gameView(createFindGame()).note).toBe(GAME_NOTE);
    expect(GAME_NOTE).toMatch(/игра/);
    expect(GAME_NOTE).toMatch(/не оценивают/);
  });
});
