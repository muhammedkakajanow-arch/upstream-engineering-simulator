// A small drawing beside the 3D picture of a lesson for what the picture cannot show (ROADMAP 1h.3b, 1h.7c). A tap makes
// it larger. What is on it: ./jackupSide.js, ./stackSide.js, ./manifoldSide.js.
const NS = 'http://www.w3.org/2000/svg';

/** view: { x, top, w, h } of the drawing, y upwards. Gives back { el, svg, make(name, attributes, parent), place }. */
export function createSide(view, label) {
  const el = document.createElement('button');
  el.type = 'button';
  el.className = 'ops-side';
  el.setAttribute('aria-expanded', 'false');
  const make = (name, attrs, parent) => { const e = document.createElementNS(NS, name); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); if (parent) parent.append(e); return e; };
  const svg = make('svg', { viewBox: `${view.x} ${-view.top} ${view.w} ${view.h}`, 'aria-hidden': 'true' });
  el.append(svg);
  el.addEventListener('click', () => { const on = el.getAttribute('aria-expanded') !== 'true'; el.setAttribute('aria-expanded', String(on)); });
  return {
    el, svg, make,
    /** Puts the drawing between two heights of the screen, px, as large as fits, at the left edge or left of `right`; gives back what it covers: { l, r, t, b }. */
    place(top, bottom, right = null) {
      el.setAttribute('aria-label', label());
      el.style.top = Math.round(top) + 'px';
      Object.assign(el.style, right === null ? { left: '', right: '' } : { left: 'auto', right: Math.round(innerWidth - right + 10) + 'px' });
      el.style.maxWidth = Math.max(90, Math.round((bottom - top - 10) * view.w / view.h + 10)) + 'px';
      const r = el.getBoundingClientRect();
      return { l: r.left, r: r.right, t: r.top, b: r.bottom };
    },
  };
}
