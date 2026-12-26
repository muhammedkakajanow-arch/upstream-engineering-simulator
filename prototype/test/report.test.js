// Training report and the lettering of the company (ROADMAP 1h.10).
import { afterEach, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { createQuizMemory, reportText, trainingReport, QUIZ_KEY } from '../src/learn/report.js';
import { createProgress } from '../src/ops/progress.js';
import { modulesOf } from '../src/ops/index.js';
import { ENVIRONMENTS } from '../src/core/environments.js';
import { BRAND } from '../src/ui/brand.js';
import { PLATES } from '../src/scene/markings.js';
import { setLang, t } from '../src/i18n/i18n.js';

const memory = (box = {}) => ({ box, getItem: (k) => box[k] ?? null, setItem: (k, v) => { box[k] = v; } });
const groups = ENVIRONMENTS.map(({ id }) => ({ id, modules: modulesOf(id) }));
const make = (store) => ({ progress: createProgress(store), quiz: createQuizMemory(store) });
afterEach(() => setLang('en', { persist: false }));

describe('training report', () => {
  it('counts every exercise of both environments and starts empty', () => {
    const r = trainingReport({ groups, ...make(memory()) });
    expect(r.environments.map((e) => e.id)).toEqual(['onshore', 'offshore']);
    expect(r.count).toBe(groups.flatMap((g) => g.modules).reduce((n, m) => n + m.lessons.length, 0));
    expect([r.done, r.empty]).toEqual([0, true]);
  });
  it('shows what was completed and the last knowledge check of each environment', () => {
    const store = memory(), { progress, quiz } = make(store), [module] = groups[0].modules;
    progress.record(module.id, module.lessons[0].id, { passed: true, stars: 2 });
    progress.record(module.id, module.lessons[1].id, { passed: false, stars: 0 });
    quiz.record('offshore', { correct: 7, count: 10, byTopic: [] });
    const r = trainingReport({ groups, ...make(store) }); // read again from the device
    expect([r.done, r.empty, r.environments[0].modules[0].done, r.environments[0].quiz]).toEqual([1, false, 1, null]);
    expect(r.environments[1].quiz).toEqual({ correct: 7, count: 10 });
  });
  it('survives damaged data, senseless numbers and no storage', () => {
    for (const bad of ['{', 'null', '7', '{"onshore":{"correct":99,"count":-3}}', '{"onshore":"x"}']) expect(createQuizMemory(memory({ [QUIZ_KEY]: bad })).get('onshore'), bad).toBeNull();
    expect(createQuizMemory(memory({ [QUIZ_KEY]: '{"onshore":{"correct":99,"count":5}}' })).get('onshore')).toEqual({ correct: 5, count: 5 });
    const none = createQuizMemory(null);
    none.record('onshore', { correct: 1, count: 2 });
    expect(none.get('onshore')).toBeNull();
  });
  it('as text: company, date, every exercise, and that it is no certificate, in both languages', () => {
    for (const [lang, not] of [['en', 'no certificate'], ['ru', 'не удостоверение']]) {
      setLang(lang, { persist: false });
      const r = trainingReport({ groups, ...make(memory()), date: new Date(2026, 11, 26) }), text = reportText(r);
      expect(text.startsWith(BRAND + '\n')).toBe(true);
      expect(text).toContain('2026');
      expect(text).toContain(not);
      for (const m of r.environments.flatMap((e) => e.modules)) expect(text).toContain(m.title);
      expect(text).not.toMatch(/undefined|ui\.|ops\./);
    }
  });
});

describe('the lettering', () => {
  const page = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  it('is spelled the same everywhere and stands on the loading, start, training and result screens', () => {
    expect(BRAND).toBe('YAZ Energy');
    const marks = page.match(/<span class="yaz[^"]*">.*?<\/span>/g);
    expect(marks).toHaveLength(7);
    for (const m of marks) expect(m.replace(/<[^>]*>/g, '')).toBe(BRAND);
    for (const place of ['class="boot-yaz"', 'class="home-yaz"', 'id="sheetKicker"', 'top-yaz', 'with-yaz']) expect(page).toContain(place);
  });
  it('is on one sign at the entrance and on no plate of a machine', () => {
    expect(PLATES.filter((p) => p.style === 'company').map((p) => p.id)).toEqual(['sign_site']);
    expect(PLATES.filter((p) => /yaz/i.test(p.text || ''))).toEqual([]);
    expect(t('scene.sign.site')).toMatch(/training/i);
  });
});
