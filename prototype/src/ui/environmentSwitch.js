// The choice ONSHORE | OFFSHORE (ROADMAP 1g.1): the same two buttons on the start page and in the
// settings. Every instance follows the present environment and the language.
import { t, onLang } from '../i18n/i18n.js';
import { ENVIRONMENTS, getEnvironment, onEnvironment, setEnvironment } from '../core/environments.js';
import { h, icon } from './dom.js';

export const ENVIRONMENT_ICON = { onshore: 'mast', offshore: 'jackup' };

export function environmentSwitch() {
  const buttons = ENVIRONMENTS.map((e) => h('button', { type: 'button', data: { environment: e.id }, onclick: () => setEnvironment(e.id) }, icon(ENVIRONMENT_ICON[e.id]), h('span', {}, h('b', {}), h('small', {}))));
  const box = h('div', { class: 'env', role: 'group' }, buttons);
  let shown = false, off = [];
  const mark = () => {
    if (shown && !box.isConnected) { off.forEach((f) => f()); return; } // the sheet it stood in is gone
    shown = box.isConnected;
    box.setAttribute('aria-label', t('ui.env.label'));
    for (const b of buttons) {
      const id = b.dataset.environment;
      b.setAttribute('aria-pressed', String(id === getEnvironment()));
      b.querySelector('b').textContent = t('ui.env.' + id);
      b.querySelector('small').textContent = t('ui.env.' + id + 'Text');
    }
  };
  off = [onLang(mark), onEnvironment(mark)];
  mark();
  return box;
}
