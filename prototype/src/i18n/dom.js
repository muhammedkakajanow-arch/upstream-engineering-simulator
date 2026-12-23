// Static page texts: elements carry data-t="key" (text) and data-t-label / data-t-title /
// data-t-placeholder (attributes). applyStatic() fills them in the current language.
import { t, getLang } from './i18n.js';

const ATTR = [['data-t-label', 'aria-label'], ['data-t-title', 'title'], ['data-t-placeholder', 'placeholder']];

export function applyStatic(root = document) {
  for (const el of root.querySelectorAll('[data-t]')) el.textContent = t(el.getAttribute('data-t'));
  for (const [from, to] of ATTR) for (const el of root.querySelectorAll('[' + from + ']')) el.setAttribute(to, t(el.getAttribute(from)));
  if (root === document) document.documentElement.lang = getLang();
}
