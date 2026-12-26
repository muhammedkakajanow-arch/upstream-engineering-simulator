// The training report on the screen (ROADMAP 1h.10): reads the kept results, offers what to do next and
// a text to copy. The content comes from ../learn/report.js.
import { t } from '../i18n/i18n.js';
import { ENVIRONMENTS, getEnvironment } from '../core/environments.js';
import { modulesOf } from '../ops/index.js';
import { reportText, trainingReport } from '../learn/report.js';
import { h, icon } from '../ui/dom.js';

export function createReport({ show, btn, close, toast, progress, quiz, openModule, startQuiz }) {
  const say = (k, v) => t('ui.report.' + k, v), of = (n, total) => say('of', { n, total });
  const bar = (share) => h('i', { class: 'rep-bar', 'aria-hidden': 'true' }, h('i', { style: `width:${Math.round(share * 100)}%` }));

  function open() {
    const here = getEnvironment();
    const r = trainingReport({ groups: ENVIRONMENTS.map(({ id }) => ({ id, modules: modulesOf(id) })), progress, quiz });
    // a row of the present environment opens its exercise; the others are only read
    const row = (env, name, value, share, go) => h(env === here ? 'button' : 'div', { class: 'rep-row', ...(env === here ? { type: 'button', onclick: go } : {}) }, h('span', {}, name), h('b', {}, value), bar(share));
    show('report', t('boot.title'), [
      h('h2', {}, say('title')), h('p', { class: 'lead' }, r.date),
      h('p', { class: 'rep-sum' }, h('b', {}, of(r.done, r.count)), ' ' + say('lessonsDone')),
      r.empty ? h('p', {}, say('empty')) : null,
      r.environments.map((e) => [h('h3', {}, t('ui.env.' + e.id)), h('div', { class: 'rep' },
        e.modules.map((m) => row(e.id, m.title, of(m.done, m.count), m.done / m.count, () => openModule(m.id))),
        row(e.id, say('quiz'), e.quiz ? of(e.quiz.correct, e.quiz.count) : say('notYet'), e.quiz ? e.quiz.correct / e.quiz.count : 0, startQuiz))]),
      h('p', { class: 'note' }, say('note')),
    ], [btn(say('copy'), () => copy(r), '', 'labels'), btn(t('ui.close'), close, 'main', 'close')], open);
  }
  async function copy(r) {
    try { await navigator.clipboard.writeText(reportText(r)); toast(say('copied')); } catch (e) { toast(say('copyFailed')); }
  }
  return { open };
}
