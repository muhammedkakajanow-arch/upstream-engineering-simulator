// The training report (ROADMAP 1h.10): what somebody has tried on this device, put together from the results
// that are kept anyway. No names, nothing leaves the device. A self-check, not a record of competence.
import { getLang, t } from '../i18n/i18n.js';
import { BRAND } from '../ui/brand.js';

export const QUIZ_KEY = 'use.quiz.last';
const whole = (v, max) => Math.min(max, Math.max(0, Math.floor(Number(v)) || 0));

/** Last result of the knowledge check per environment. storage: { getItem, setItem } or null. */
export function createQuizMemory(storage = null) {
  const read = () => { try { const d = JSON.parse(storage.getItem(QUIZ_KEY)); return d && typeof d === 'object' ? d : {}; } catch (e) { return {}; } };
  return {
    get(environment) {
      const r = read()[environment], count = r ? whole(r.count, 99) : 0;
      return count ? { correct: whole(r.correct, count), count } : null;
    },
    record(environment, { correct, count }) { try { storage.setItem(QUIZ_KEY, JSON.stringify({ ...read(), [environment]: { correct, count } })); } catch (e) { /* no storage */ } },
  };
}

/** groups: [{ id, modules }]; progress: createProgress(); quiz: createQuizMemory(). */
export function trainingReport({ groups, progress, quiz, date = new Date() }) {
  const environments = groups.map(({ id, modules }) => ({
    id, quiz: quiz.get(id),
    modules: modules.map((m) => { const s = progress.summary(m); return { id: m.id, title: t('ops.' + m.id + '.title'), done: s.done, count: s.count }; }),
  }));
  const all = environments.flatMap((e) => e.modules), sum = (k) => all.reduce((n, m) => n + m[k], 0);
  return { brand: BRAND, date: date.toLocaleDateString(getLang(), { year: 'numeric', month: 'long', day: 'numeric' }), done: sum('done'), count: sum('count'), environments, empty: !sum('done') && environments.every((e) => !e.quiz) };
}

/** The report as plain text, to be passed on by hand. */
export function reportText(r) {
  const say = (k, v) => t('ui.report.' + k, v), of = (n, total) => say('of', { n, total });
  const lines = [r.brand, t('boot.title'), say('title') + ', ' + r.date, '', say('lessons') + ': ' + of(r.done, r.count)];
  for (const e of r.environments) {
    lines.push('', t('ui.env.' + e.id));
    for (const m of e.modules) lines.push('- ' + m.title + ': ' + of(m.done, m.count));
    lines.push('- ' + say('quiz') + ': ' + (e.quiz ? of(e.quiz.correct, e.quiz.count) : say('notYet')));
  }
  return [...lines, '', say('note')].join('\n');
}
