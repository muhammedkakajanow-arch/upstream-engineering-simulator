// Equipment-hotspot state and screen placement (ROADMAP 1c.1). Pure logic: no DOM, no three.js.
// The scene projects the anchors (src/scene/rig.js, project()); the DOM layer
// (src/ui/hotspotLayer.js) draws the markers and the card. Presentation only: nothing here
// reads or changes simulation values.
import { HOTSPOTS, HOTSPOT_SCHEMA, CONTENT_CLASS, SYSTEMS } from './equipmentCatalogue.js';

const ID_RE = /^hs-[a-z0-9]+(-[a-z0-9]+)*$/;
const DIGIT_RE = /\d/;
const CYRILLIC_RE = /[А-Яа-яЁё]/;
export const LABEL_MAX = 12;

/** Checks a hotspot catalogue; returns a list of problems (empty = valid). */
export function validateCatalogue(list = HOTSPOTS) {
  const errors = [];
  if (!Array.isArray(list) || list.length === 0) return ['catalogue must be a non-empty array'];
  const seen = new Set();
  for (const h of list) {
    const at = h && h.id ? h.id : '(no id)';
    if (!h || typeof h.id !== 'string' || !ID_RE.test(h.id)) errors.push(at + ': id must match ' + ID_RE);
    else if (seen.has(h.id)) errors.push(at + ': duplicate id');
    else seen.add(h.id);
    if (!h || !Object.prototype.hasOwnProperty.call(SYSTEMS, h.system)) errors.push(at + ': unknown system ' + (h && h.system));
    if (!h || (h.priority !== 1 && h.priority !== 2)) errors.push(at + ': priority must be 1 or 2');
    if (!h || !Array.isArray(h.anchor) || h.anchor.length !== 3 || !h.anchor.every(Number.isFinite)) errors.push(at + ': anchor must be [x, y, z]');
    for (const key of ['label', 'title', 'what', 'purpose']) {
      const text = h && h[key];
      if (typeof text !== 'string' || !text.trim()) errors.push(at + ': ' + key + ' is empty');
      else if (!CYRILLIC_RE.test(text)) errors.push(at + ': ' + key + ' must be Russian text');
    }
    if (h && typeof h.label === 'string' && h.label.length > LABEL_MAX) errors.push(at + ': label longer than ' + LABEL_MAX);
    // Class C cards carry no numbers: no ratings, sizes or limits can slip in.
    for (const key of ['what', 'purpose']) if (h && DIGIT_RE.test(h[key] || '')) errors.push(at + ': ' + key + ' contains a digit');
    if (h && h.registerCandidate !== null && !/^(EQ|ASM)-LR-[A-Z0-9-]+-\d{3}$/.test(String(h.registerCandidate))) {
      errors.push(at + ': registerCandidate must be null or an EQ-LR-…/ASM-LR-… id');
    }
  }
  return errors;
}

export function catalogueInfo(list = HOTSPOTS) {
  return { schema: HOTSPOT_SCHEMA, class: CONTENT_CLASS, count: list.length };
}

export function createHotspotState(list = HOTSPOTS) {
  return { list, byId: new Map(list.map((h) => [h.id, h])), enabled: true, open: null, viewed: new Set(), opens: 0 };
}

/** Opens the card of one hotspot. Unknown ids and a disabled layer are rejected. */
export function openHotspot(state, id) {
  if (!state.enabled) return { ok: false, reason: 'disabled' };
  if (!state.byId.has(id)) return { ok: false, reason: 'unknown' };
  state.open = id;
  state.viewed.add(id);
  state.opens += 1;
  return { ok: true };
}

export function closeHotspot(state) {
  const was = state.open;
  state.open = null;
  return was !== null;
}

/** Marker tap: opens the card, or closes it when the same marker is tapped again. */
export function tapHotspot(state, id) {
  if (state.open === id) {
    closeHotspot(state);
    return { ok: true, open: null };
  }
  const r = openHotspot(state, id);
  return { ...r, open: state.open };
}

/** Shows or hides all markers; hiding also closes an open card. */
export function setHotspotsEnabled(state, on) {
  state.enabled = Boolean(on);
  if (!state.enabled) state.open = null;
  return state.enabled;
}

export function hotspotView(state) {
  const item = state.open ? state.byId.get(state.open) : null;
  return {
    enabled: state.enabled,
    open: item,
    system: item ? SYSTEMS[item.system] : null,
    viewed: state.viewed.size,
    total: state.list.length,
  };
}

// ----------------------------------------------------------------- screen placement
export const PLACEMENT = {
  margin: 0.04, // NDC units beyond the edge before a marker is hidden
  nearM: 35, // closer than this: full size and opacity
  farM: 160, // farther than this: minimum size and opacity
  minOpacity: 0.5,
  minScale: 0.72,
};

/**
 * Maps one projected anchor to CSS pixels.
 * p: { x, y, z } normalised device coordinates (after the perspective divide),
 *    distance (m, camera to anchor), behind (true when the anchor is behind the camera).
 * viewport: { width, height } in CSS pixels.
 * blockers: screen rectangles { left, top, right, bottom } (CSS px) covered by UI panels;
 *   a marker whose centre falls inside one is hidden instead of showing through the panel.
 */
export function placeOnScreen(p, viewport, opts = PLACEMENT, blockers = []) {
  const off = { visible: false, left: 0, top: 0, opacity: 0, scale: 1 };
  if (!p || p.behind || !Number.isFinite(p.x) || !Number.isFinite(p.y)) return off;
  if (p.z > 1 || Math.abs(p.x) > 1 + opts.margin || Math.abs(p.y) > 1 + opts.margin) return off;
  const left = ((p.x + 1) / 2) * viewport.width;
  const top = ((1 - p.y) / 2) * viewport.height;
  if (blockers.some((r) => left >= r.left && left <= r.right && top >= r.top && top <= r.bottom)) return off;
  const t = Math.min(1, Math.max(0, ((p.distance || 0) - opts.nearM) / (opts.farM - opts.nearM)));
  return {
    visible: true,
    left,
    top,
    opacity: 1 - t * (1 - opts.minOpacity),
    scale: 1 - t * (1 - opts.minScale),
  };
}

/**
 * Hides markers that would overlap on screen. Greedy: the open marker first, then by
 * priority (1 before 2), then the nearer one; a marker is kept when no kept marker lies
 * within minPx. items: [{ id, priority, distance, place }] with place from placeOnScreen.
 * Returns the set of ids to show.
 */
export function declutter(items, minPx, openId = null) {
  const order = items.filter((i) => i.place.visible).sort((a, b) =>
    (b.id === openId) - (a.id === openId) || a.priority - b.priority || a.distance - b.distance || (a.id < b.id ? -1 : 1));
  const kept = [];
  const min2 = minPx * minPx;
  for (const it of order) {
    const clash = kept.some((k) => (k.place.left - it.place.left) ** 2 + (k.place.top - it.place.top) ** 2 < min2);
    if (!clash) kept.push(it);
  }
  return new Set(kept.map((k) => k.id));
}
