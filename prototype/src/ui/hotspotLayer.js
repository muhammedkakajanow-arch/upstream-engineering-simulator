// DOM layer for the equipment markers (ROADMAP 1c.1, extended for the explorable site): marker
// buttons over the 3D canvas and a show/hide toggle. The card itself is the sheet of
// exploreUi.js. State and placement rules live in ../learn/hotspots.js; the scene supplies
// projected anchors. Presentation only.
import { onLang } from '../i18n/i18n.js';
import { setHotspotsEnabled, hotspotView, placeOnScreen, declutter, placeLabels, PLACEMENT } from '../learn/hotspots.js';

export const MIN_MARKER_GAP_PX = 30;
// a marker of this priority shows only when the camera is nearer than this (m)
export const PRIORITY_RANGE = { 1: 400, 2: 190, 3: 74 };

export function createHotspotLayer({ state, onTap, doc = document, onChange = () => {} }) {
  const root = doc.getElementById('hotspotLayer');
  const toggle = doc.getElementById('hotspotToggle');
  let markers = [];
  const makeMarker = (h) => {
    const el = doc.createElement('button');
    el.type = 'button';
    el.className = 'hotspot p' + h.priority;
    el.id = h.id;
    el.dataset.hotspot = h.id;
    el.setAttribute('aria-expanded', 'false');
    const dot = doc.createElement('span');
    dot.className = 'hs-dot';
    dot.setAttribute('aria-hidden', 'true');
    const label = doc.createElement('span');
    label.className = 'hs-label';
    el.append(dot, label);
    el.style.display = 'none';
    el.addEventListener('click', () => onTap(h.id));
    root.appendChild(el);
    return { item: h, id: h.id, priority: h.priority, labelW: 0, label, el, shown: false, text: false, left: NaN, top: NaN, opacity: NaN, scale: NaN };
  };
  function build() { root.replaceChildren(); markers = state.list.map(makeMarker); }
  build();

  function name() { for (const m of markers) { m.label.textContent = m.item.label; m.el.setAttribute('aria-label', m.item.title); m.labelW = 32 + m.item.label.length * 7.5; } }
  name();
  onLang(name);

  let active = false;
  let blockers = [], texts = [];
  let filter = null;

  function sync() {
    const v = hotspotView(state);
    for (const m of markers) {
      const isOpen = Boolean(v.open && v.open.id === m.id);
      m.el.classList.toggle('active', isOpen);
      m.el.classList.toggle('viewed', state.viewed.has(m.id));
      m.el.setAttribute('aria-expanded', String(isOpen));
    }
    toggle.setAttribute('aria-pressed', String(v.enabled));
    root.hidden = !(active && state.enabled);
    onChange({ ...v, open: v.open ? v.open.id : null });
    return v;
  }
  function setActive(on) {
    if (on === active) return;
    active = on;
    toggle.hidden = !on || !state.list.length;
    sync();
  }
  toggle.addEventListener('click', () => { setHotspotsEnabled(state, !state.enabled); sync(); });

  /**
   * projected: scene.project(anchors), same order as state.list; viewport: { width, height }
   * in CSS pixels; on: whether markers may be shown now (mode, overlay, scene ready).
   * Writes styles only when a value changed. Returns the number of markers shown.
   */
  function update(projected, viewport, on) {
    setActive(on);
    if (!active || !state.enabled) return 0;
    const wide = viewport.width > 700;
    const items = markers.map((m, i) => {
      const p = projected[i];
      const open = state.open === m.id;
      const range = PRIORITY_RANGE[m.priority] * (wide ? 1 : 0.92);
      const allowed = filter ? filter(m.item, p) : !m.item.underground;
      return {
        id: m.id, priority: m.priority, distance: p.distance, labelW: m.labelW,
        place: allowed && (open || p.distance < range) ? placeOnScreen(p, viewport, PLACEMENT, blockers) : { visible: false },
      };
    });
    const keep = declutter(items, MIN_MARKER_GAP_PX, state.open);
    const text = placeLabels(items.filter((i) => keep.has(i.id)), state.open, viewport.width, texts.filter((e) => e.style.visibility !== 'hidden').map((e) => e.getBoundingClientRect()));
    items.forEach((it, i) => {
      const m = markers[i];
      const on1 = keep.has(it.id);
      if (on1 !== m.shown) { m.el.style.display = on1 ? '' : 'none'; m.shown = on1; }
      if (!on1) return;
      if (text.has(it.id) !== m.text) { m.text = !m.text; m.el.classList.toggle('lab', m.text); }
      const p = it.place;
      // written as !(<=) so that the initial NaN values always trigger the first write
      if (!(Math.abs(p.left - m.left) <= 0.3 && Math.abs(p.top - m.top) <= 0.3 && Math.abs(p.scale - m.scale) <= 0.005)) {
        m.left = p.left;
        m.top = p.top;
        m.scale = p.scale;
        m.el.style.transform = 'translate(' + p.left.toFixed(1) + 'px,' + p.top.toFixed(1) + 'px) scale(' + p.scale.toFixed(3) + ')';
      }
      if (!(Math.abs(p.opacity - m.opacity) <= 0.01)) { m.opacity = p.opacity; m.el.style.opacity = p.opacity.toFixed(2); }
    });
    return keep.size;
  }

  sync();
  return {
    update, sync,
    /** New markers after state.list changed (another environment or installation). */
    rebuild() { build(); name(); toggle.hidden = !active || !state.list.length; sync(); },
    /** Screen rectangles of UI that markers must not show through. */
    setBlockers(rects) { blockers = rects.filter(Boolean).map((r) => ({ left: r.left, top: r.top, right: r.right, bottom: r.bottom })); },
    /** Elements with words of their own on the picture; the name of a marker does not go behind them. */
    setTexts(els) { texts = els; },
    /** (item, projected) => boolean; null restores the default (everything above ground). */
    setFilter(f) { filter = f; },
  };
}
