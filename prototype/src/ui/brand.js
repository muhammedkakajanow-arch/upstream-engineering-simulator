// The name of the company on the screens of the application (ROADMAP 1h.10): plain lettering, no logo.
// It says whose training application this is. It is never put on the machines, it stands for no maker of
// equipment and for no approval; the notes "illustrative" and "self-check" stay beside it.
import { h } from './dom.js';

export const BRAND = 'YAZ Energy';
const [FIRST, SECOND] = BRAND.split(' ');

/** The lettering as an element: the first word heavy, the second light. */
export const brandMark = (cls = '') => h('span', { class: ('yaz ' + cls).trim() }, h('b', {}, FIRST), ' ' + SECOND);

/** The same lettering in a canvas, right-aligned at (x, y). */
export function drawBrand(g, x, y, size, color) {
  g.save();
  g.textAlign = 'right';
  g.textBaseline = 'alphabetic';
  g.fillStyle = color;
  g.font = `400 ${size}px sans-serif`;
  const w = g.measureText(' ' + SECOND).width;
  g.fillText(SECOND, x, y);
  g.font = `800 ${size}px sans-serif`;
  g.fillText(FIRST, x - w, y);
  g.restore();
}
