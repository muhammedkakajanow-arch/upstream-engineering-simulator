import { describe, it, expect } from 'vitest';
import { HOTSPOTS } from '../src/learn/equipmentCatalogue.js';
import {
  QUESTIONS, TOPICS, KINDS, RESULT_NOTE, validateQuestions, createQuiz, quizView, answerQuiz, nextQuestion, quizSummary,
} from '../src/learn/quiz.js';
import { seededRng } from '../src/learn/rng.js';

const rightAnswer = (cur) => {
  if (cur.options) return 'o' + cur.q.key;
  return cur.cards ? cur.q.items : cur.q.accept[0];
};
const wrongAnswer = (cur) => {
  if (cur.options) return cur.options.find((o) => o.id !== 'o' + cur.q.key).id;
  return cur.cards ? [...cur.q.items].reverse() : HOTSPOTS.find((h) => !cur.q.accept.includes(h.id)).id;
};
const play = (quiz, choose) => {
  while (!quiz.done) {
    answerQuiz(quiz, choose(quiz.questions[quiz.index], quiz.index));
    nextQuestion(quiz);
  }
  return quizSummary(quiz);
};

describe('quiz bank', () => {
  it('is valid: keys, ids, options, explanations', () => {
    expect(validateQuestions()).toEqual([]);
    expect(QUESTIONS.length).toBeGreaterThanOrEqual(24);
    for (const kind of KINDS) expect(QUESTIONS.filter((q) => q.kind === kind).length, kind).toBeGreaterThanOrEqual(4);
    for (const t of Object.keys(TOPICS)) expect(QUESTIONS.filter((q) => q.topic === t).length, t).toBeGreaterThanOrEqual(2);
  });

  it('keeps explanations short and conceptual', () => {
    for (const q of QUESTIONS) {
      expect(q.explain.length, q.id).toBeLessThanOrEqual(200);
      expect(q.prompt.length, q.id).toBeLessThanOrEqual(220);
      expect(q.explain, q.id).toMatch(/^[А-ЯЁ].*\.$/);
      expect(q.prompt, q.id).toMatch(/[.?]$/);
    }
  });

  it('does not make the right option the longest one every time', () => {
    const withOptions = QUESTIONS.filter((q) => q.options);
    const longest = withOptions.filter((q) => q.options.every((o, i) => i === q.key || o.length < q.options[q.key].length));
    expect(longest.length / withOptions.length).toBeLessThan(0.85);
  });

  it('agrees with the flow direction in the catalogue', () => {
    // neighbours in an ordering question are linked in the catalogue (either way round)
    const linked = (a, b) => HOTSPOTS.find((h) => h.id === a).connects.some((c) => c.to === b);
    const viaWellhead = new Set(['hs-annulus>hs-flowline', 'hs-standpipe>hs-drill-string']); // an item between them is left out
    for (const q of QUESTIONS.filter((x) => x.kind === 'order')) {
      for (let i = 0; i + 1 < q.items.length; i++) {
        const [a, b] = [q.items[i], q.items[i + 1]];
        if (!viaWellhead.has(a + '>' + b)) expect(linked(a, b) || linked(b, a), q.id + ' ' + a + ' ' + b).toBe(true);
      }
    }
  });

  it('the validator finds broken questions', () => {
    const bad = structuredClone(QUESTIONS);
    const of = (kind) => bad.find((q) => q.kind === kind);
    of('choice').key = 4;
    of('choice').options[1] = of('choice').options[2];
    of('order').items = ['hs-bop', 'hs-bop', 'hs-flare'];
    of('locate').accept = ['hs-bit'];
    of('reason').prompt = 'Давление упало на 20 атмосфер. Почему?';
    bad[1].explain = '';
    bad[2].review = ['hs-nowhere'];
    bad[3].id = bad[4].id;
    const text = validateQuestions(bad).join('\n');
    for (const m of [/key is not an option/, /options repeat/, /three or more different ids/, /underground items/, /teaching situation/,
      /prompt cannot be shown/, /explain is empty/, /unknown item hs-nowhere/, /duplicate id/]) expect(text).toMatch(m);
  });
});

describe('quiz session', () => {
  it('mixes kinds and topics the same way for every seed', () => {
    for (let s = 0; s < 200; s++) {
      const quiz = createQuiz({ rng: seededRng(s) });
      const kinds = quiz.questions.map((c) => c.q.kind);
      const n = (k) => kinds.filter((x) => x === k).length;
      expect([n('choice'), n('order'), n('locate'), n('reason')]).toEqual([5, 1, 2, 2]);
      expect(new Set(quiz.questions.map((c) => c.q.id)).size).toBe(10);
      expect(new Set(quiz.questions.map((c) => c.q.topic)).size).toBeGreaterThanOrEqual(5);
    }
    const ids = (s) => createQuiz({ rng: seededRng(s) }).questions.map((c) => c.q.id);
    expect(ids(1)).toEqual(ids(1));
    expect(ids(1)).not.toEqual(ids(2));
  });

  it('can be shorter or use the whole bank', () => {
    expect(createQuiz({ rng: seededRng(1), count: 3 }).questions.length).toBe(3);
    expect(createQuiz({ rng: seededRng(1), count: 0 }).questions.length).toBe(1);
    const all = createQuiz({ rng: seededRng(1), count: 500 });
    expect(new Set(all.questions.map((c) => c.q.id)).size).toBe(QUESTIONS.length);
    expect(createQuiz().questions.length).toBe(10);
  });

  it('shuffles options and cards, and hides the solution until the answer is given', () => {
    const places = new Set();
    for (let s = 0; s < 60; s++) {
      const quiz = createQuiz({ rng: seededRng(s) });
      for (const cur of quiz.questions) {
        if (cur.options) places.add(cur.options.findIndex((o) => o.id === 'o' + cur.q.key));
        if (cur.cards) expect(cur.cards.map((c) => c.id)).not.toEqual(cur.q.items);
      }
    }
    expect([...places].sort()).toEqual([0, 1, 2, 3]);
    const quiz = createQuiz({ rng: seededRng(1) });
    const v = quizView(quiz);
    expect(v).toMatchObject({ index: 0, count: 10, progressText: '1 из 10', answered: false, correct: null, feedback: '', solution: null, done: false });
    expect(JSON.stringify(v)).not.toContain('explain');
    expect(v.question).not.toHaveProperty('key');
  });

  it('counts every kind of right answer', () => {
    const r = play(createQuiz({ rng: seededRng(4), count: 28 }), rightAnswer);
    expect(r).toMatchObject({ correct: r.count, review: [] });
    expect(r.byTopic.map((t) => t.topic)).toEqual(Object.keys(TOPICS));
    expect(r.text).toMatch(/Все ответы верные/);
  });

  it('allows one attempt per question and explains the answer', () => {
    const quiz = createQuiz({ rng: seededRng(6) });
    const cur = quiz.questions[0];
    expect(nextQuestion(quiz).index).toBe(0); // cannot skip without an answer
    const r = answerQuiz(quiz, wrongAnswer(cur));
    expect(r).toMatchObject({ ok: true, correct: false });
    expect(r.text).toBe('Не совсем так. ' + cur.q.explain);
    expect(r.solution.text).toBeTruthy();
    expect(answerQuiz(quiz, rightAnswer(cur))).toMatchObject({ ok: false, ignored: true });
    expect(quizView(quiz)).toMatchObject({ answered: true, correct: false, feedback: r.text });
    expect(nextQuestion(quiz).index).toBe(1);
  });

  it('ignores stray input', () => {
    const quiz = createQuiz({ rng: seededRng(2), count: 28 });
    for (const cur of quiz.questions) {
      for (const bad of [null, undefined, '', 'o9', 'hs-nowhere', [], ['hs-bop'], 3]) expect(answerQuiz(quiz, bad), cur.q.id).toMatchObject({ ignored: true });
      expect(cur.answered).toBe(false);
      answerQuiz(quiz, rightAnswer(cur));
      nextQuestion(quiz);
    }
    expect(quizSummary(quiz).correct).toBe(quiz.questions.length);
    expect(answerQuiz(quiz, 'o0').ignored).toBe(true);
  });

  it('accepts either pump and only a full order', () => {
    const quiz = createQuiz({ rng: seededRng(3), count: 28 });
    quiz.index = quiz.questions.findIndex((c) => c.q.id === 'q-find-pump');
    expect(answerQuiz(quiz, 'hs-mud-pump-2').correct).toBe(true);
    quiz.index = quiz.questions.findIndex((c) => c.q.id === 'q-order-gas');
    expect(answerQuiz(quiz, ['hs-bop', 'hs-choke-manifold']).ignored).toBe(true);
    const r = answerQuiz(quiz, ['hs-bop', 'hs-gas-separator', 'hs-choke-manifold', 'hs-flare']);
    expect(r).toMatchObject({ ok: true, correct: false });
    expect(r.solution.text).toBe('ПВО → Манифольд → Сепаратор → Факел');
  });

  it('sums up by topic and lists what to read again', () => {
    const quiz = createQuiz({ rng: seededRng(8) });
    const r = play(quiz, (cur, i) => (i < 4 ? wrongAnswer(cur) : rightAnswer(cur)));
    expect(r).toMatchObject({ correct: 6, count: 10, scoreText: 'Верных ответов: 6 из 10' });
    expect(r.byTopic.reduce((a, t) => a + t.total, 0)).toBe(10);
    expect(r.byTopic.reduce((a, t) => a + t.correct, 0)).toBe(6);
    const wrong = quiz.questions.slice(0, 4).flatMap((c) => c.q.review);
    expect([...r.review].sort()).toEqual([...new Set(wrong)].sort());
    for (const id of r.review) expect(HOTSPOTS.some((h) => h.id === id)).toBe(true);
    expect(r.text).toMatch(/повторить/);
  });

  it('states that it is a self-check and not a certification', () => {
    const quiz = createQuiz({ rng: seededRng(1) });
    expect(quizView(quiz).note).toBe(RESULT_NOTE);
    expect(quizSummary(quiz).note).toBe(RESULT_NOTE);
    expect(RESULT_NOTE).toMatch(/самопроверка/);
    expect(RESULT_NOTE).toMatch(/не является экзаменом или аттестацией/);
    // no other text may promise more
    const other = JSON.stringify(QUESTIONS) + play(quiz, rightAnswer).text;
    expect(other).not.toMatch(/сертификат|квалификац|аттестац|экзамен|компетен|сдали/i);
  });
});
