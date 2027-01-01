// Down-hole completions of the production wells (ROADMAP 1i): what the inspection view shows and says.
// Pure data and logic, no DOM and no three.js. The geometry, the moving parts and the flow paths come from
// the generated model (tools/blender/build_production.py → <key>_completion.json); the texts come from the
// `production` namespace. Everything is illustrative (Class C): no figure here comes from a manufacturer.
import { raw, t } from '../i18n/i18n.js';

/** The three completions, from the top of the well downwards; outer: the shells that can be made clear or hidden. */
export const COMPLETION_KEYS = ['srp', 'esp', 'jet'];
export const ASSEMBLIES = {
  srp: {
    parts: ['wellhead', 'polished_rod', 'stuffing_box', 'casing', 'tubing', 'rod_string', 'rod_couplings', 'rod_guides', 'tubing_anchor', 'seating_nipple', 'hold_down', 'pump_barrel', 'valve_rod', 'plunger', 'travelling_valve', 'standing_valve', 'gas_anchor'],
    outer: ['casing', 'tubing'],
    flows: ['produced'],
    animation: 'stroke',
  },
  esp: {
    parts: ['wellhead', 'casing', 'tubing', 'drain_valve', 'check_valve', 'discharge_head', 'pump_housing', 'diffusers', 'impellers', 'pump_shaft', 'stage_diffuser', 'stage_impeller', 'gas_separator', 'intake', 'protector', 'seal_bags', 'mechanical_seals', 'thrust_bearing', 'seal_shaft', 'shaft_couplings', 'motor_housing', 'pothead', 'stator', 'rotor', 'motor_shaft', 'sensor', 'power_cable', 'cable_clamps', 'cable_guards'],
    outer: ['casing'],
    flows: ['produced', 'gas'],
    animation: 'spin',
    enlarged: { stage_diffuser: 2, stage_impeller: 2 }, // one stage set apart beside the pump at twice the diameter
  },
  jet: {
    parts: ['wellhead', 'casing', 'tubing', 'cavity', 'fishing_neck', 'pump_body', 'nozzle', 'throat', 'diffuser', 'packer', 'tail_pipe', 'standing_valve'],
    outer: ['casing'],
    flows: ['power', 'produced', 'mixed'],
    animation: 'flow',
  },
};

/**
 * Where verified documents and drawings will go: per completion and part, a list of
 * { title, kind: 'document' | 'drawing', file, pages, verified } entries. Empty today: no manufacturer document or
 * engineering drawing is in the project sources. The viewer shows what is listed here without a rebuild.
 */
export const SOURCES = { srp: {}, esp: {}, jet: {} };
export const sourcesOf = (key, id) => (SOURCES[key] && SOURCES[key][id]) || [];

/** The part a node of the generated model belongs to: `move_<part>__<Material>` → part; anything else → null. */
export function partOfNode(name) {
  const m = /^move_(.+?)__/.exec(String(name || ''));
  return m ? m[1] : null;
}

/**
 * The moves of the model that the view uses: parts (slides, in the order of ASSEMBLIES) and the pieces that only
 * follow a part (gauge needles follow the wellhead). Unknown parts of the model are listed last so none is lost.
 */
export function partsOf(key, moves) {
  const spec = ASSEMBLIES[key];
  const names = Object.keys(moves || {});
  const known = spec.parts.filter((p) => names.includes(p));
  const extra = names.filter((n) => !spec.parts.includes(n) && moves[n].kind !== 'needle');
  return [...known, ...extra];
}
export const followerOf = (name, move) => (move && move.kind === 'needle' ? 'wellhead' : name);

/** Offset of a part in the exploded view at share e (0 = assembled, 1 = fully apart): along its axis by its range. */
export function explodeOffset(move, e, scale = 1) {
  if (!move || move.kind !== 'slide' || !move.range) return [0, 0, 0];
  const d = move.range[1] * e * scale;
  return [move.axis[0] * d, move.axis[1] * d, move.axis[2] * d];
}

/** The texts of a part in one language (the one selected when lang is left out). */
export function partText(key, id, lang) {
  const base = 'production.' + key + '.parts.' + id;
  const get = (f) => (lang ? raw(base + '.' + f, lang) : raw(base + '.' + f));
  return { name: get('name') || id, fn: get('fn'), build: get('build'), links: get('links'), material: get('material'), params: get('params') };
}
/** English and Russian names side by side, as on the information panel. */
export const partNames = (key, id) => ({ en: partText(key, id, 'en').name, ru: partText(key, id, 'ru').name });

/** Model size of a part (metres) as a sentence: diameter across the well axis, drawn length along it. enlarged: drawn wider by. */
export function sizeText(size, enlarged = 1) {
  const d = (Math.max(size[0], size[2]) * 1000) / enlarged;
  const l = size[1];
  const round = (v) => (v >= 100 ? Math.round(v / 5) * 5 : Math.round(v));
  return t('production.inspect.sizeModel', { d: String(round(d)), l: l >= 1 ? l.toFixed(1) : l.toFixed(2) });
}

/** The three views of the outer shells, in the order the button steps through them. */
export const CASING_MODES = ['shown', 'ghost', 'hidden'];
export const nextCasing = (mode) => CASING_MODES[(CASING_MODES.indexOf(mode) + 1) % CASING_MODES.length];
