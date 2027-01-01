// What the inspection view shows and says (ROADMAP 1i, 1j): the down-hole completions of the production wells and
// the well intervention equipment. Pure data and logic, no DOM and no three.js. The geometry, the moving parts and
// the flow paths come from the generated models (tools/blender/build_production.py → <key>_completion.json,
// tools/blender/build_intervention.py → <key>.json); the texts come from the `production` and `intervention`
// namespaces. Everything is illustrative (Class C): no figure here comes from a manufacturer.
import { raw, t } from '../i18n/i18n.js';

/** The three completions, from the top of the well downwards; outer: the shells that can be made clear or hidden. */
export const COMPLETION_KEYS = ['srp', 'esp', 'jet'];
/** The intervention equipment (1j): slickline, then coiled tubing, from the surface down. */
export const INTERVENTION_KEYS = ['sl_unit', 'sl_pce', 'sl_tools', 'ct_unit', 'ct_injector', 'ct_pce', 'ct_bha'];
export const INSPECT_KEYS = [...COMPLETION_KEYS, ...INTERVENTION_KEYS];

const PROD = { ns: 'production', dir: 'production', lie: true, size: 'axial' };
const INT = { ns: 'intervention', dir: 'intervention', lie: true, size: 'axial', flows: [] };
export const ASSEMBLIES = {
  srp: {
    ...PROD,
    parts: ['wellhead', 'polished_rod', 'stuffing_box', 'casing', 'tubing', 'rod_string', 'rod_couplings', 'rod_guides', 'tubing_anchor', 'seating_nipple', 'hold_down', 'pump_barrel', 'valve_rod', 'plunger', 'travelling_valve', 'standing_valve', 'gas_anchor'],
    outer: ['casing', 'tubing'],
    flows: ['produced'],
    animation: 'stroke',
  },
  esp: {
    ...PROD,
    parts: ['wellhead', 'casing', 'tubing', 'drain_valve', 'check_valve', 'discharge_head', 'pump_housing', 'diffusers', 'impellers', 'pump_shaft', 'stage_diffuser', 'stage_impeller', 'gas_separator', 'intake', 'protector', 'seal_bags', 'mechanical_seals', 'thrust_bearing', 'seal_shaft', 'shaft_couplings', 'motor_housing', 'pothead', 'stator', 'rotor', 'motor_shaft', 'sensor', 'power_cable', 'cable_clamps', 'cable_guards'],
    outer: ['casing'],
    flows: ['produced', 'gas'],
    animation: 'spin',
    enlarged: { stage_diffuser: 2, stage_impeller: 2 }, // one stage set apart beside the pump at twice the diameter
  },
  jet: {
    ...PROD,
    parts: ['wellhead', 'casing', 'tubing', 'cavity', 'fishing_neck', 'pump_body', 'nozzle', 'throat', 'diffuser', 'packer', 'tail_pipe', 'standing_valve'],
    outer: ['casing'],
    flows: ['power', 'produced', 'mixed'],
    animation: 'flow',
  },
  // ---- 1j: well intervention. lie: false keeps a vehicle on its wheels on a wide screen.
  sl_unit: {
    ...INT, lie: false, size: 'box', animation: 'turn',
    parts: ['cab', 'chassis', 'deck', 'lockers', 'control_house', 'console', 'drum_stand', 'drum', 'wire', 'drum_drive', 'drum_brake', 'level_wind', 'measuring_head', 'hydraulic_tank', 'hydraulic_pump'],
    outer: ['control_house', 'cab'],
  },
  sl_pce: {
    ...INT, size: 'box', animation: 'turn', // valves and gin pole stand out sideways: a box, not a diameter
    parts: ['stuffing_box', 'top_sheave', 'tool_catcher', 'lifting_clamp', 'lubricator_upper', 'lubricator_middle', 'lubricator_lower', 'bleed_valve', 'toolstring', 'wireline_valve', 'wellhead_adapter', 'hay_pulley', 'load_cell', 'anchor_chain', 'gin_pole', 'wire'],
    outer: ['lubricator_upper', 'lubricator_middle', 'lubricator_lower'],
  },
  sl_tools: {
    ...INT, animation: 'jar',
    parts: ['wire', 'rope_socket', 'fishing_necks', 'stem', 'jar_housing', 'jar_mandrel', 'knuckle_joint', 'gauge_cutter', 'pulling_tool', 'running_tool', 'lock_mandrel', 'well_tubing'],
    outer: ['well_tubing'],
    variants: ['gauge', 'pull', 'run'],
  },
  ct_unit: {
    ...INT, lie: false, size: 'box', animation: 'turn',
    parts: ['tractor', 'trailer', 'reel_stands', 'reel', 'coiled_tubing', 'reel_drive', 'reel_brake', 'reel_swivel', 'level_wind', 'depth_counter', 'power_pack', 'engine_pumps', 'hydraulic_tank', 'control_cab', 'console', 'accumulators', 'hose_reels'],
    outer: ['control_cab', 'power_pack'],
  },
  ct_injector: {
    ...INT, lie: false, size: 'box', animation: 'chains',
    parts: ['gooseneck', 'coiled_tubing', 'side_frames', 'chains', 'sprockets', 'traction_system', 'drive_motors', 'hydraulic_hoses', 'depth_encoder', 'load_cells', 'base_frame', 'support_legs'],
    outer: ['side_frames'],
  },
  ct_pce: {
    ...INT, size: 'box', animation: null,
    parts: ['stripper_piston', 'stripper_body', 'packer_elements', 'riser', 'bop_body', 'blind_rams', 'shear_rams', 'slip_rams', 'pipe_rams', 'flow_cross', 'wellhead_adapter', 'coiled_tubing', 'control_hoses'],
    outer: ['bop_body', 'stripper_body', 'riser'],
  },
  ct_bha: {
    ...INT, animation: 'turn',
    parts: ['coiled_tubing', 'ct_connector', 'check_valves', 'hydraulic_disconnect', 'circulating_sub', 'jetting_nozzle', 'motor_power_section', 'motor_bearing_section', 'mill', 'well_tubing'],
    outer: ['well_tubing'],
    flows: ['pumped', 'returns'],
    variants: ['jet', 'mill'],
  },
};
/** Where the files of an assembly are: public/assets3d/<dir>/<quality>/<name>.glb|json */
export const assetOf = (key) => ({ dir: ASSEMBLIES[key].dir, name: ASSEMBLIES[key].dir === 'production' ? key + '_completion' : key });

/**
 * Where verified documents and drawings will go: per assembly and part, a list of
 * { title, kind: 'document' | 'drawing', file, pages, verified } entries. Empty today: no manufacturer document or
 * engineering drawing is in the project sources. The viewer shows what is listed here without a rebuild.
 */
export const SOURCES = Object.fromEntries(INSPECT_KEYS.map((k) => [k, {}]));
export const sourcesOf = (key, id) => (SOURCES[key] && SOURCES[key][id]) || [];

/**
 * The downhole tools of the two services (1j), grouped by what they are run for. A tool with `variant` is modelled:
 * choosing it in the view makes up that toolstring or assembly; the others are named only. Which tools a job needs
 * depends on the well and the job: no toolstring here is universal.
 */
export const TOOL_LIBRARY = {
  sl_tools: [
    { group: 'basic', tools: [{ id: 'rope_socket', part: 'rope_socket' }, { id: 'stem', part: 'stem' }, { id: 'jar', part: 'jar_housing' }, { id: 'knuckle_joint', part: 'knuckle_joint' }] },
    { group: 'gauge', tools: [{ id: 'gauge_cutter', variant: 'gauge', part: 'gauge_cutter' }, { id: 'lead_block' }] },
    { group: 'pulling', tools: [{ id: 'pulling_tool', variant: 'pull', part: 'pulling_tool' }] },
    { group: 'running', tools: [{ id: 'running_tool', variant: 'run', part: 'running_tool' }, { id: 'lock_mandrel', variant: 'run', part: 'lock_mandrel' }] },
    { group: 'fishing', tools: [{ id: 'wire_grab' }, { id: 'overshot' }] },
  ],
  ct_bha: [
    { group: 'connection', tools: [{ id: 'ct_connector', part: 'ct_connector' }, { id: 'check_valves', part: 'check_valves' }, { id: 'hydraulic_disconnect', part: 'hydraulic_disconnect' }] },
    { group: 'circulation', tools: [{ id: 'circulating_sub', part: 'circulating_sub' }] },
    { group: 'cleaning', tools: [{ id: 'jetting_nozzle', variant: 'jet', part: 'jetting_nozzle' }, { id: 'rotating_wash' }] },
    { group: 'milling', tools: [{ id: 'motor', variant: 'mill', part: 'motor_power_section' }, { id: 'mill', variant: 'mill', part: 'mill' }] },
  ],
};

/** The part a node of the generated model belongs to: `move_<part>__<Material>` → part; anything else → null. */
export function partOfNode(name) {
  const m = /^move_(.+?)__/.exec(String(name || ''));
  return m ? m[1] : null;
}

/**
 * The part a move of the model shows: itself, or the part it only follows — gauge needles follow the wellhead,
 * and the pieces listed in the model's `follow` (a turning wheel, a run of a chain, the far half of a pair of rams).
 */
export function followerOf(name, move, follow = {}) {
  if (follow && follow[name]) return follow[name];
  return move && move.kind === 'needle' ? 'wellhead' : name;
}

/**
 * The parts of the model that the view lists: in the order of ASSEMBLIES, then any unknown ones so none is lost.
 * Pieces that follow a part are not parts of their own.
 */
export function partsOf(key, moves, follow = {}) {
  const spec = ASSEMBLIES[key];
  const names = Object.keys(moves || {}).filter((n) => followerOf(n, moves[n], follow) === n);
  const known = spec.parts.filter((p) => names.includes(p));
  const extra = names.filter((n) => !spec.parts.includes(n));
  return [...known, ...extra];
}

/**
 * The moves hidden by a choice of toolstring (variants of the model: { name: [moves] }): those of the other choices
 * that the chosen one does not share.
 */
export function hiddenByVariant(variants, chosen) {
  if (!variants || !chosen || !variants[chosen]) return new Set();
  const keep = new Set(variants[chosen]);
  return new Set(Object.entries(variants).filter(([v]) => v !== chosen).flatMap(([, list]) => list).filter((m) => !keep.has(m)));
}

/** Offset of a part in the exploded view at share e (0 = assembled, 1 = fully apart): along its axis by its range. */
export function explodeOffset(move, e, scale = 1) {
  if (!move || move.kind !== 'slide' || !move.range) return [0, 0, 0];
  const d = move.range[1] * e * scale;
  return [move.axis[0] * d, move.axis[1] * d, move.axis[2] * d];
}
/** The move whose way out a node takes: its own when it is a slide with a way of its own, else its part's. */
export const explodeMoveOf = (own, partMove) => (own && own.kind === 'slide' && own.range && own.range[1] ? own : partMove);

/** A text of the assembly: title, principle, config, open (the words of its button). */
export const assemblyText = (key, field, lang) => (lang ? raw(`${ASSEMBLIES[key].ns}.${key}.${field}`, lang) : t(`${ASSEMBLIES[key].ns}.${key}.${field}`));

/** The texts of a part in one language (the one selected when lang is left out). */
export function partText(key, id, lang) {
  const base = ASSEMBLIES[key].ns + '.' + key + '.parts.' + id;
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
/** Model size of a piece of equipment (metres): length × width × height, one decimal. */
export function boxText(size) {
  const f = (v) => (v >= 1 ? v.toFixed(1) : v.toFixed(2));
  return t('intervention.inspect.sizeBox', { x: f(size[0]), z: f(size[2]), y: f(size[1]) });
}
export const sizeOf = (key, id, size) => (ASSEMBLIES[key].size === 'box' ? boxText(size) : sizeText(size, (ASSEMBLIES[key].enlarged && ASSEMBLIES[key].enlarged[id]) || 1));

/** The three views of the outer shells, in the order the button steps through them. */
export const CASING_MODES = ['shown', 'ghost', 'hidden'];
export const nextCasing = (mode) => CASING_MODES[(CASING_MODES.indexOf(mode) + 1) % CASING_MODES.length];

/** Runs in and out for the view (seconds per direction): the motion shows the purpose, it is not a speed of the unit. */
export const direction = (time, period) => (period && Math.floor(time / period) % 2 ? -1 : 1);
/** A jar's stroke in the view: slow opening under the pull, a quick close (the blow). 0..1 */
export const jarStroke = (u) => { const x = ((u % 1) + 1) % 1; return x < 0.8 ? x / 0.8 : 1 - (x - 0.8) / 0.2; };
