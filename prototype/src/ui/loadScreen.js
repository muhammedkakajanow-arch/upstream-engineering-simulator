// Loading screen, background-loading chip and graphics notices (ROADMAP 1e.1). It only shows what
// the tracker reports. While a required part is missing it offers a retry and a way on without 3D.
import { t, getLang, setLang, onLang, LANGS } from '../i18n/i18n.js';
import { applyStatic } from '../i18n/dom.js';
import { h } from './dom.js';

const $ = (id) => document.getElementById(id);
const SLOW_MS = 12000; // without any progress for this long, the screen says so and offers a way on
const mb = (n) => (n / 1e6).toFixed(1);

/** Two or more buttons EN | RU; every instance follows the current language. */
export function languageSwitch(cls = '') {
  const box = h('div', { class: 'lang ' + cls, role: 'group' }, LANGS.map((l) => h('button', { type: 'button', lang: l.id, title: l.name, data: { lang: l.id }, onclick: () => setLang(l.id) }, l.short)));
  const mark = () => { box.setAttribute('aria-label', t('boot.language')); for (const b of box.children) b.setAttribute('aria-pressed', String(b.dataset.lang === getLang())); };
  onLang(mark);
  mark();
  return box;
}

export function createLoadScreen(tracker) {
  const root = $('boot'), bar = $('bootBar'), list = $('bootStages'), note = $('bootNote'), title = $('bootProblem'), actions = $('bootActions'), count = $('bootCount'), chip = $('loadChip');
  let handlers = { retry: null, skip: null };
  let mode = 'loading'; // loading | failed | app-failed | no-gl | lost | stuck
  let last = tracker.snapshot();
  let moved = performance.now();
  let open = true;
  let hideTimer = 0;
  let dismissed = false;
  $('bootLang').replaceChildren(languageSwitch());

  const rows = new Map(last.stages.map((s) => [s.id, h('li', {}, h('span', {}), h('i', {}))]));
  list.replaceChildren(...rows.values());
  const button = (key, fn, cls = '') => h('button', { type: 'button', class: cls, onclick: fn }, t(key));

  function draw() {
    if (open) {
      const slow = mode === 'loading' && performance.now() - moved > SLOW_MS;
      root.dataset.mode = mode;
      const pct = Math.floor(last.requiredShare * 100);
      bar.firstElementChild.style.width = pct + '%';
      bar.setAttribute('aria-valuenow', pct);
      count.textContent = pct + ' % · ' + t('boot.progress', { done: last.filesDone, total: last.files, mb: mb(last.bytes), totalMb: mb(last.totalBytes) });
      for (const s of last.stages) {
        const li = rows.get(s.id);
        li.className = s.state + (s.required ? '' : ' later');
        li.firstElementChild.textContent = t('boot.stage.' + s.id);
        li.lastElementChild.textContent = s.state === 'running' && s.share > 0 && s.share < 1 ? Math.floor(s.share * 100) + ' %' : t('boot.stageState.' + s.state);
      }
      const problem = { failed: 'boot.failedTitle', 'app-failed': 'boot.appFailedTitle', 'no-gl': 'boot.noGlTitle', lost: 'boot.lostTitle', stuck: 'boot.lostTitle' }[mode];
      title.hidden = !problem;
      if (problem) title.textContent = t(problem);
      const failed = last.failed.filter((f) => f.required).map((f) => f.id.split('/').pop()).join(', ');
      note.textContent = {
        failed: t('boot.failedText', { files: failed }), 'app-failed': t('boot.appFailedText'), 'no-gl': t('boot.noGlText'), lost: t('boot.lostText'), stuck: t('boot.lostStuck'),
      }[mode] || (last.retrying ? t('boot.retrying', { name: last.retrying.split('/').pop() }) : slow ? t('boot.slow') : '');
      const reload = button('boot.reload', () => location.reload(), 'main');
      const skip = handlers.skip && (mode === 'failed' || mode === 'no-gl' || slow || last.retrying) ? button('boot.withoutScene', () => handlers.skip()) : null;
      const key = [mode, slow, Boolean(skip), getLang()].join();
      if (actions.dataset.key !== key) {
        actions.dataset.key = key;
        actions.replaceChildren(...[mode === 'failed' ? button('boot.retry', () => { mode = 'loading'; moved = performance.now(); draw(); handlers.retry(); }, 'main') : null, mode === 'app-failed' || mode === 'stuck' ? reload : null, skip].filter(Boolean));
      }
    }
    drawChip();
  }
  function drawChip() {
    const bad = last.complete && last.failed.length > 0;
    const show = !open && !dismissed && (!last.complete || bad);
    if (chip.hidden === show) chip.hidden = !show;
    if (!show) return;
    const text = bad ? t('boot.partial') : t('boot.background', { pct: Math.floor(last.optionalShare * 100) });
    if (chip.firstElementChild.textContent !== text) chip.firstElementChild.textContent = text;
    chip.querySelector('button').hidden = !bad;
    chip.querySelector('button').textContent = t('boot.retry');
    if (bad && !hideTimer) hideTimer = setTimeout(() => { dismissed = true; drawChip(); }, 20000);
  }
  chip.querySelector('button').addEventListener('click', () => { clearTimeout(hideTimer); hideTimer = 0; handlers.retry && handlers.retry(); });

  tracker.on((s) => { if (s.bytes !== last.bytes || s.share !== last.share) moved = performance.now(); last = s; schedule(); });
  let queued = false;
  function schedule() { if (queued) return; queued = true; setTimeout(() => { queued = false; draw(); }, 60); }
  const pulse = setInterval(() => { if (open) draw(); }, 1000);
  onLang(() => { applyStatic(); draw(); });
  applyStatic();
  draw();

  return {
    get open() { return open; },
    get mode() { return mode; },
    on(h2) { handlers = { ...handlers, ...h2 }; draw(); },
    close() { if (!open) return; open = false; clearInterval(pulse); root.classList.add('gone'); setTimeout(() => { root.hidden = true; }, 400); draw(); },
    failed() { mode = 'failed'; reopen(); },
    appFailed() { mode = 'app-failed'; reopen(); },
    noGl() { mode = 'no-gl'; reopen(); },
    lost() { mode = 'lost'; reopen(); },
    stuck() { mode = 'stuck'; reopen(); },
    restored(ready) { if (mode === 'lost' || mode === 'stuck') { mode = 'loading'; if (ready) this.close(); else draw(); } },
  };
  function reopen() { open = true; root.hidden = false; root.classList.remove('gone'); draw(); }
}
