// Equipment-hotspot state and screen placement (ROADMAP 1c.1). Pure logic: no DOM, no three.js.
// The scene projects the anchors (src/scene/rig.js, project()); the DOM layer
// (src/ui/hotspotLayer.js) draws the markers and the card. Presentation only: nothing here
// reads or changes simulation values.
import { HOTSPOTS, HOTSPOT_SCHEMA, CONTENT_CLASS, SYSTEMS, AREAS, catalogueIn, isBound } from './equipmentCatalogue.js';
import { getLang } from '../i18n/i18n.js';

const ID_RE = /^hs-[a-z0-9]+(-[a-z0-9]+)*$/;
const DIGIT_RE = /\d/;
const CYRILLIC_RE = /[А-Яа-яЁё]/;
const LATIN_RE = /[A-Za-z]/;
/**
 * What texts of each language must look like. unspeakable: what a speech synthesiser reads badly
 * in that language: the other alphabet, signs that stand for words, capital and written
 * abbreviations. Extend this table when a language is added.
 */
const TEXT_RULES = {
  en: {
    name: 'English', script: LATIN_RE,
    unspeakable: /[А-Яа-яЁё№#&/%+=°]|[A-Z]{2,}|\bNo\.|\b(?:e\.g|i\.e|etc|vs|approx|psi|rpm|spm|gpm|ppg)\b/,
    synonymsOk: (list) => !list.some((s) => CYRILLIC_RE.test(s)), synonyms: 'must be English words',
  },
  ru: {
    name: 'Russian', script: CYRILLIC_RE,
    unspeakable: /[A-Za-z№]|[А-ЯЁ]{2,}/,
    synonymsOk: (list) => list.some((s) => CYRILLIC_RE.test(s)) && list.some((s) => LATIN_RE.test(s)), synonyms: 'need Russian and English words',
  },
};
/** Longest marker label by language, in characters. */
export const LABEL_MAX = { en: 15, ru: 12 };
export const PARTS_RANGE = [2, 5];
export const CONNECTS_RANGE = [1, 3];
/** An anchor may lie at most this far (m, per axis) outside the item's bounds. */
export const ANCHOR_SLACK_M = 2;
/**
 * Where markers may be placed (scene metres). surface: the site plan of 22 Dec 2026, from the
 * warehouse in the west to the flare in the east and up to the crown; bounds may reach
 * minBoundsY below grade for a pit. underground: the schematic subsurface view. An environment at
 * sea also has wet: what is seen under water.
 */
export const SITE_LIMITS = {
  surface: { min: [-150, 0.5, -44], max: [115, 52, 78], minBoundsY: -2 }, // x from -150: the production pad beside the site (1i); z to 78: the service pad (1j)
  underground: { min: [-3, -30, -3], max: [3, -1, 3] },
};

const isText = (t) => typeof t === 'string' && t.trim().length > 0;
const isPoint = (p) => Array.isArray(p) && p.length === 3 && p.every(Number.isFinite);
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

/** Every text of a card that is shown or spoken as a sentence: [[key, text], ...]. */
export function cardTexts(h) {
  const out = [['what', h.what], ['purpose', h.purpose], ['who', h.who]];
  (Array.isArray(h.parts) ? h.parts : []).forEach((p, i) => {
    out.push(['parts[' + i + '].name', p && p.name], ['parts[' + i + '].text', p && p.text]);
  });
  (Array.isArray(h.connects) ? h.connects : []).forEach((c, i) => out.push(['connects[' + i + '].how', c && c.how]));
  return out;
}

/** Title as it should be spoken and used inside sentences. */
export const spokenTitle = (h) => h.say || h.title;

/**
 * What is wrong with a text that is shown and read aloud (empty list = nothing): empty, in another
 * language, not speakable, or with a digit (Class C texts carry no numbers).
 */
export function textFaults(text, lang = getLang()) {
  const rules = TEXT_RULES[lang];
  if (!isText(text)) return ['is empty'];
  const faults = [];
  if (!rules.script.test(text)) faults.push('must be ' + rules.name + ' text');
  else if (rules.unspeakable.test(text)) faults.push('cannot be spoken as written');
  if (DIGIT_RE.test(text)) faults.push('contains a digit');
  return faults;
}

function checkGeometry(h, at, errors, limits) {
  if (!isPoint(h.anchor)) errors.push(at + ': anchor must be [x, y, z]');
  const b = h.bounds;
  if (!Array.isArray(b) || b.length !== 2 || !b.every(isPoint)) {
    errors.push(at + ': bounds must be [[minx, miny, minz], [maxx, maxy, maxz]]');
    return;
  }
  const [lo, hi] = b;
  if (!lo.every((v, i) => v < hi[i])) errors.push(at + ': bounds must be ordered, min below max');
  if (!isPoint(h.anchor)) return;
  if (h.anchor.some((v, i) => v < lo[i] - ANCHOR_SLACK_M || v > hi[i] + ANCHOR_SLACK_M)) {
    errors.push(at + ': anchor is not in or near the bounds');
  }
  const lim = h.underground ? limits.underground : h.wet && limits.wet ? limits.wet : limits.surface;
  if (h.anchor.some((v, i) => v < lim.min[i] || v > lim.max[i])) errors.push(at + ': anchor is outside the site limits');
  const lowest = h.underground ? lim.min[1] : lim.minBoundsY;
  if (lo[1] < lowest || (h.underground && hi[1] > 0)) errors.push(at + ': bounds are outside the height limits');
}

/**
 * Checks a hotspot catalogue by the rules of one language; returns a list of problems (empty =
 * valid). A catalogue of the application is read in that language; any other list is checked as
 * it is. limits, systems, areas: of the environment to which the list belongs.
 */
export function validateCatalogue(list = HOTSPOTS, lang = getLang(), { limits = SITE_LIMITS, systems = SYSTEMS, areas = AREAS } = {}) {
  const rules = TEXT_RULES[lang];
  if (!rules) return ['no text rules for the language ' + lang];
  if (isBound(list)) list = catalogueIn(lang, list);
  const errors = [];
  if (!Array.isArray(list) || list.length === 0) return ['catalogue must be a non-empty array'];
  const seen = new Set();
  const ids = new Set(list.map((h) => h && h.id));
  for (const h of list) {
    if (!h || typeof h !== 'object') {
      errors.push('(no id): entry must be an object');
      continue;
    }
    const at = h.id ? h.id : '(no id)';
    if (typeof h.id !== 'string' || !ID_RE.test(h.id)) errors.push(at + ': id must match ' + ID_RE);
    else if (seen.has(h.id)) errors.push(at + ': duplicate id');
    else seen.add(h.id);
    if (!own(systems, h.system)) errors.push(at + ': unknown system ' + h.system);
    if (!own(areas, h.area)) errors.push(at + ': unknown area ' + h.area);
    if (![1, 2, 3].includes(h.priority)) errors.push(at + ': priority must be 1, 2 or 3');
    if (h.underground !== undefined && typeof h.underground !== 'boolean') errors.push(at + ': underground must be true, false or absent');
    if (Boolean(h.underground) !== (h.area === 'underground')) errors.push(at + ': underground items belong to the area underground, and only they do');
    if (Boolean(h.wet) !== (h.area === 'seabed')) errors.push(at + ': items under water belong to the area seabed, and only they do');
    checkGeometry(h, at, errors, limits);

    // one entry per text, so that a missing text is reported once and never crashes the check
    const texts = [['label', h.label], ['title', h.title], ...cardTexts(h)];
    if (h.say !== undefined) texts.push(['say', h.say]);
    for (const [key, text] of texts) {
      if (key === 'label' || key === 'title') {
        if (!isText(text)) errors.push(at + ': ' + key + ' is empty');
        else if (!rules.script.test(text)) errors.push(at + ': ' + key + ' must be ' + rules.name + ' text');
        continue;
      }
      // Class C cards carry no numbers: no ratings, sizes or limits can slip in. They are also
      // spoken, so everything must read as plain words of the language.
      for (const fault of textFaults(text, lang)) errors.push(at + ': ' + key + ' ' + fault);
    }
    if (isText(h.title) && h.say === undefined && (rules.unspeakable.test(h.title) || DIGIT_RE.test(h.title))) {
      errors.push(at + ': title needs a spoken variant (say)');
    }
    if (typeof h.label === 'string' && h.label.length > LABEL_MAX[lang]) errors.push(at + ': label longer than ' + LABEL_MAX[lang]);

    const parts = h.parts;
    if (!Array.isArray(parts) || parts.length < PARTS_RANGE[0] || parts.length > PARTS_RANGE[1]) {
      errors.push(at + ': parts must have ' + PARTS_RANGE.join(' to ') + ' entries');
    }
    const links = h.connects;
    if (!Array.isArray(links) || links.length < CONNECTS_RANGE[0] || links.length > CONNECTS_RANGE[1]) {
      errors.push(at + ': connects must have ' + CONNECTS_RANGE.join(' to ') + ' entries');
    } else {
      const to = links.map((c) => c && c.to);
      for (const id of to) {
        if (id === h.id) errors.push(at + ': connects to itself');
        else if (!ids.has(id)) errors.push(at + ': connects to unknown id ' + id);
      }
      if (new Set(to).size !== to.length) errors.push(at + ': connects twice to the same id');
    }
    const syn = h.synonyms;
    if (!Array.isArray(syn) || syn.length === 0 || !syn.every(isText)) errors.push(at + ': synonyms must be a list of words');
    else {
      if (syn.some((s) => s !== s.toLowerCase().trim())) errors.push(at + ': synonyms must be lowercase');
      if (new Set(syn).size !== syn.length) errors.push(at + ': synonyms repeat');
      if (!rules.synonymsOk(syn)) errors.push(at + ': synonyms ' + rules.synonyms);
    }
    if (h.registerCandidate !== null && !/^(EQ|ASM)-LR-[A-Z0-9-]+-\d{3}$/.test(String(h.registerCandidate))) {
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

/** The same state for the catalogue of another environment: what was viewed there stays marked. */
export function useCatalogue(state, list) {
  state.list = list;
  state.byId = new Map(list.map((h) => [h.id, h]));
  state.open = null;
  return state;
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
    viewed: state.list.filter((h) => state.viewed.has(h.id)).length,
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
 * priority (1 before 2 before 3), then the nearer one; a marker is kept when no kept marker lies
 * within minPx. items: [{ id, priority, distance, place }] with place from placeOnScreen.
 * Returns the set of ids to show.
 */
export function declutter(items, minPx, openId = null) {
  const order = byImportance(items, openId);
  const kept = [];
  const min2 = minPx * minPx;
  for (const it of order) {
    const clash = kept.some((k) => (k.place.left - it.place.left) ** 2 + (k.place.top - it.place.top) ** 2 < min2);
    if (!clash) kept.push(it);
  }
  return new Set(kept.map((k) => k.id));
}

function byImportance(items, openId) {
  return items.filter((i) => i.place.visible).sort((a, b) =>
    (b.id === openId) - (a.id === openId) || a.priority - b.priority || a.distance - b.distance || (a.id < b.id ? -1 : 1));
}

/**
 * Which of the shown markers get their text: a label is dropped when it would cover another
 * dot or label or run off the screen. items as in declutter() plus labelW (px, from the dot
 * centre to the end of the text). The open marker always keeps its label. others: rectangles of
 * other words on the picture (depths under water).
 */
export function placeLabels(items, openId = null, viewportWidth = Infinity, others = []) {
  const list = byImportance(items, openId);
  const taken = [...list.map((i) => ({ id: i.id, x0: i.place.left - 10, x1: i.place.left + 10, y0: i.place.top - 10, y1: i.place.top + 10 })), ...others.map((r) => ({ id: null, x0: r.left, x1: r.right, y0: r.top, y1: r.bottom }))];
  const out = new Set();
  for (const i of list) {
    const r = { x0: i.place.left + 11, x1: i.place.left + (i.labelW || 0), y0: i.place.top - 12, y1: i.place.top + 12 };
    const free = r.x1 < viewportWidth && !taken.some((t) => t.id !== i.id && r.x0 < t.x1 && r.x1 > t.x0 && r.y0 < t.y1 && r.y1 > t.y0);
    if (!free && i.id !== openId) continue;
    out.add(i.id);
    taken.push({ ...r, id: i.id });
  }
  return out;
}
