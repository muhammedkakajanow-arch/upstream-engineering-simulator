// DOM layer for the equipment hotspots (ROADMAP 1c.1): marker buttons over the 3D canvas,
// one information card and a show/hide toggle. State and placement rules live in
// ../learn/hotspots.js; the scene supplies projected anchors. Presentation only.
import { tapHotspot, closeHotspot, setHotspotsEnabled, hotspotView, placeOnScreen, declutter, PLACEMENT } from '../learn/hotspots.js';
import { CLASS_NOTE } from '../learn/equipmentCatalogue.js';

export const MIN_MARKER_GAP_PX = 34;

export function createHotspotLayer({ state, doc = document, onChange = () => {} }) {
  const $ = (id) => doc.getElementById(id);
  const root = $('hotspotLayer');
  const card = $('hotspotCard');
  const toggle = $('hotspotToggle');
  const ui = {
    title: $('hotspotCardTitle'), system: $('hotspotCardSystem'), what: $('hotspotCardWhat'),
    purpose: $('hotspotCardPurpose'), note: $('hotspotCardNote'), progress: $('hotspotCardProgress'),
  };
  ui.note.textContent = CLASS_NOTE;

  const markers = state.list.map((h) => {
    const el = doc.createElement('button');
    el.type = 'button';
    el.className = 'hotspot';
    el.id = h.id;
    el.dataset.hotspot = h.id;
    el.setAttribute('aria-label', h.title);
    el.setAttribute('aria-controls', 'hotspotCard');
    el.setAttribute('aria-expanded', 'false');
    const dot = doc.createElement('span');
    dot.className = 'hs-dot';
    dot.setAttribute('aria-hidden', 'true');
    const label = doc.createElement('span');
    label.className = 'hs-label';
    label.textContent = h.label;
    el.append(dot, label);
    el.style.display = 'none';
    el.addEventListener('click', () => { tapHotspot(state, h.id); sync(); });
    root.appendChild(el);
    return { id: h.id, priority: h.priority, el, shown: false, left: NaN, top: NaN, opacity: NaN, scale: NaN };
  });

  let active = false;
  let blockers = [];

  function sync() {
    const v = hotspotView(state);
    card.hidden = !(active && v.open);
    if (v.open) {
      ui.title.textContent = v.open.title;
      ui.system.textContent = v.system;
      ui.what.textContent = v.open.what;
      ui.purpose.textContent = v.open.purpose;
      ui.progress.textContent = 'Изучено ' + v.viewed + ' из ' + v.total;
    }
    for (const m of markers) {
      const isOpen = v.open && v.open.id === m.id;
      m.el.classList.toggle('active', Boolean(isOpen));
      m.el.classList.toggle('viewed', state.viewed.has(m.id));
      m.el.setAttribute('aria-expanded', String(Boolean(isOpen)));
    }
    toggle.setAttribute('aria-pressed', String(v.enabled));
    toggle.textContent = v.enabled ? 'Метки: вкл' : 'Метки: выкл';
    onChange({ ...v, open: v.open ? v.open.id : null });
    return v;
  }

  function setActive(on) {
    if (on === active) return;
    active = on;
    toggle.hidden = !on;
    root.hidden = !(on && state.enabled);
    sync();
  }

  toggle.addEventListener('click', () => {
    setHotspotsEnabled(state, !state.enabled);
    root.hidden = !(active && state.enabled);
    sync();
  });
  $('hotspotCardClose').addEventListener('click', () => { closeHotspot(state); sync(); });
  doc.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && state.open) { closeHotspot(state); sync(); }
  });

  /**
   * projected: scene.project(anchors), same order as state.list; viewport: { width, height }
   * in CSS pixels; on: whether markers may be shown now (mode, overlay, scene ready).
   * Writes styles only when a value changed. Returns the number of markers shown.
   */
  function update(projected, viewport, on) {
    setActive(on);
    if (!active || !state.enabled) return 0;
    const items = markers.map((m, i) => ({
      id: m.id, priority: m.priority, distance: projected[i].distance,
      place: placeOnScreen(projected[i], viewport, PLACEMENT, blockers),
    }));
    const keep = declutter(items, MIN_MARKER_GAP_PX, state.open);
    let count = 0;
    items.forEach((it, i) => {
      const m = markers[i];
      const on1 = keep.has(it.id);
      if (on1 !== m.shown) {
        m.el.style.display = on1 ? '' : 'none';
        m.shown = on1;
      }
      if (!on1) return;
      count += 1;
      const p = it.place;
      // written as !(<=) so that the initial NaN values always trigger the first write
      if (!(Math.abs(p.left - m.left) <= 0.3 && Math.abs(p.top - m.top) <= 0.3 && Math.abs(p.scale - m.scale) <= 0.005)) {
        m.left = p.left;
        m.top = p.top;
        m.scale = p.scale;
        m.el.style.transform = 'translate(' + p.left.toFixed(1) + 'px,' + p.top.toFixed(1) + 'px) scale(' + p.scale.toFixed(3) + ')';
      }
      if (!(Math.abs(p.opacity - m.opacity) <= 0.01)) {
        m.opacity = p.opacity;
        m.el.style.opacity = p.opacity.toFixed(2);
      }
    });
    return count;
  }

  function close() {
    if (closeHotspot(state)) sync();
  }

  /** Screen rectangles of opaque UI (the driller panel) that markers must not show through. */
  function setBlockers(rects) {
    blockers = rects.filter(Boolean).map((r) => ({ left: r.left, top: r.top, right: r.right, bottom: r.bottom }));
  }

  sync();
  return { update, sync, close, setBlockers };
}
