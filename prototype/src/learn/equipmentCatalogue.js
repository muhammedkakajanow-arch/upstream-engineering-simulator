// Equipment catalogue for the interactive learning layer (ROADMAP 1c.1 and the living-site
// extension directed by the Project Owner on 22 Dec 2026). Presentation only.
//
// Plain data: one entry per place on the 3D site. The same entries feed the markers and cards,
// the guided tours (tours.js), the find game (findGame.js), the self-check (quiz.js), the search
// (search.js) and the offline helper (assistant.js). Ids are stable: never rename one.
//
// Structure is here, every text is in src/i18n/locales/<lang>/catalogue.json under the id of the
// entry. The text properties (label, title, say, what, purpose, who, parts, synonyms and
// connects[i].how) are live: they always give the selected language, so do not build indexes from
// them at import time. catalogueIn(lang) gives a plain copy in one language.
//
// Content class: ILLUSTRATIVE (Class C). The texts are short, generic teaching descriptions.
// They contain no ratings, sizes, limits or other numbers (validateCatalogue() rejects any digit
// in a card text), describe no specific manufacturer's design and are not operating
// instructions, field procedures or safety rules.
//
// Card texts are also spoken: no abbreviations in them, and in Russian no Latin letters. Where the
// written title would sound wrong, `say` holds the spoken variant (use spokenTitle() from
// hotspots.js); an entry has `say` in all languages or in none.
//
// synonyms: words of one language that people type or say when they look for the entry, including
//   rig slang. The Russian lists also hold the English names.
// ask (only at sea; on land it is taken from the clues of the find game): how the thing is called
//   after "Show me …" and "Find …", in Russian the accusative.
// anchor: marker position in scene coordinates (three.js, metres, y up), on or just above the
//   object. bounds: [[minx, miny, minz], [maxx, maxy, maxz]] world box of the object, used for
//   tapping on the model, highlighting and camera framing. Boxes can be nested (the mast box
//   contains the drill string), so a tap should pick the SMALLEST box that is hit.
//   Sources: tools/blender/build_rig.py (rig, mud system, power, water tank) and the site plan
//   of 22 Dec 2026 with the footprints of the new site models. All positions are illustrative.
// underground: true = drawn only in the schematic subsurface view, which is not to scale.
// like, station, wet: only at sea, see offshoreCatalogue.js.
// priority: 1 = on the mud-circulation path of the MVP, 2 = other main equipment, 3 = minor,
//   shown only when zoomed in. When markers overlap, the lower number stays visible.
// registerCandidate: the matching CANDIDATE record in USC-RIG-EQP-REG-001 (Land Rig Equipment
//   Configuration & System Interface Register, Draft; all its IDs are "proposed pending
//   approval"), or null where that register has no one-to-one candidate record. This is a
//   traceability pointer only, not an approved equipment tag.
import { bindText, has, onLang, raw, t } from '../i18n/i18n.js';

export const HOTSPOT_SCHEMA = 'use.hotspots/2';
export const CONTENT_CLASS = 'C';

// Names by key, always in the selected language.
export const SYSTEMS = bindText({}, 'catalogue.systems', ['mud', 'hoist', 'pipe', 'control', 'wellcontrol', 'power', 'well', 'supply', 'service', 'camp', 'production', 'intervention']);

// Parts of the site, for the search list, the map and the hints of the find game.
const AREA_IDS = ['rig', 'mud', 'wellcontrol', 'pipe', 'power', 'yard', 'camp', 'field', 'underground', 'production', 'intervention'];
export const AREAS = bindText({}, 'catalogue.areas', AREA_IDS);

// One whole sentence per area: "where to look".
export const AREA_HINTS = bindText({}, 'catalogue.areaHints', AREA_IDS);

// Importers see the new value after a language change: an ES module import is a live binding.
export let CLASS_NOTE = t('catalogue.classNote');
onLang(() => { CLASS_NOTE = t('catalogue.classNote'); });

export const HOTSPOTS = [
  // ---------------------------------------------------------------- mud circulation (priority 1)
  {
    id: 'hs-mud-tanks', system: 'mud', area: 'mud', priority: 1, registerCandidate: null,
    anchor: [-8.75, 3.6, 14.0], bounds: [[-26.1, 0, 12.4], [8.6, 2.8, 15.6]],
    connects: [{ to: 'hs-mud-pump-1' }, { to: 'hs-shaker' }, { to: 'hs-mixing-hopper' }],
  },
  {
    id: 'hs-mud-pump-1', system: 'mud', area: 'mud', priority: 1, registerCandidate: 'EQ-LR-MUDPUMP-001',
    anchor: [-14.0, 3.2, 22.0], bounds: [[-17.6, 0, 20.3], [-9.6, 3.5, 23.7]],
    connects: [{ to: 'hs-standpipe' }, { to: 'hs-mud-tanks' }, { to: 'hs-vfd-house' }],
  },
  {
    id: 'hs-mud-pump-2', system: 'mud', area: 'mud', priority: 1, registerCandidate: null,
    anchor: [-4.0, 3.2, 22.0], bounds: [[-7.6, 0, 20.3], [0.4, 3.5, 23.7]],
    connects: [{ to: 'hs-standpipe' }, { to: 'hs-mud-tanks' }],
  },
  {
    id: 'hs-standpipe', system: 'mud', area: 'rig', priority: 1, registerCandidate: 'EQ-LR-STANDPIPE-001',
    anchor: [-2.95, 20.0, -2.95], bounds: [[-3.3, 7.6, -3.3], [-2.3, 24.7, -1.9]],
    connects: [{ to: 'hs-top-drive' }, { to: 'hs-mud-pump-1' }],
  },
  {
    id: 'hs-top-drive', system: 'hoist', area: 'rig', priority: 1, registerCandidate: 'EQ-LR-TOPDRIVE-001',
    anchor: [0.0, 27.2, 0.0], bounds: [[-1.1, 23.9, -1.0], [0.9, 32.4, 1.0]],
    connects: [{ to: 'hs-drill-string' }, { to: 'hs-standpipe' }, { to: 'hs-drawworks' }],
  },
  {
    id: 'hs-drill-string', system: 'mud', area: 'rig', priority: 1, registerCandidate: 'ASM-LR-DRILLSTRING-001',
    anchor: [0.0, 12.0, 0.0], bounds: [[-0.4, 7.3, -0.4], [0.4, 23.9, 0.4]],
    connects: [{ to: 'hs-bit' }, { to: 'hs-top-drive' }, { to: 'hs-drill-floor' }],
  },
  {
    id: 'hs-bit', system: 'well', area: 'underground', underground: true, priority: 1, registerCandidate: 'EQ-LR-DRILLBIT-001',
    anchor: [0.0, -26.0, 0.0], bounds: [[-3, -30, -3], [3, -24, 3]],
    connects: [{ to: 'hs-annulus' }, { to: 'hs-drill-string' }],
  },
  {
    id: 'hs-annulus', system: 'well', area: 'underground', underground: true, priority: 1, registerCandidate: null,
    anchor: [0.0, -14.0, 0.0], bounds: [[-3, -20, -3], [3, -8, 3]],
    connects: [{ to: 'hs-wellhead' }, { to: 'hs-bit' }],
  },
  {
    id: 'hs-flowline', system: 'mud', area: 'rig', priority: 1, registerCandidate: null,
    anchor: [0.3, 5.4, 6.5], bounds: [[-0.4, 4.4, 1.5], [0.9, 6.1, 12.6]],
    connects: [{ to: 'hs-shaker' }, { to: 'hs-bop' }],
  },
  {
    id: 'hs-shaker', system: 'mud', area: 'mud', priority: 1, registerCandidate: 'EQ-LR-SHAKER-001',
    anchor: [0.5, 4.9, 14.1], bounds: [[-0.9, 2.8, 12.6], [1.9, 4.8, 15.7]],
    connects: [{ to: 'hs-mud-tanks' }, { to: 'hs-cuttings' }, { to: 'hs-flowline' }],
  },
  // ------------------------------------------------------------------- mud system, other equipment
  {
    id: 'hs-hydrocyclones', system: 'mud', area: 'mud', priority: 2, registerCandidate: null,
    anchor: [4.3, 5.8, 15.0], bounds: [[3.05, 2.8, 14.4], [5.65, 5.6, 15.5]],
    connects: [{ to: 'hs-shaker' }, { to: 'hs-centrifuge' }, { to: 'hs-mud-tanks' }],
  },
  {
    id: 'hs-centrifuge', system: 'mud', area: 'mud', priority: 2, registerCandidate: null,
    anchor: [-20.4, 5.6, 14.2], bounds: [[-22.2, 2.8, 13.5], [-18.6, 5.4, 14.8]],
    connects: [{ to: 'hs-hydrocyclones' }, { to: 'hs-mud-tanks' }],
  },
  {
    id: 'hs-cuttings', system: 'mud', area: 'mud', priority: 2, registerCandidate: null,
    anchor: [4.5, 2.4, 18.1], bounds: [[0.8, 0, 16.9], [8.2, 1.7, 19.3]],
    connects: [{ to: 'hs-shaker' }],
  },
  {
    id: 'hs-mixing-hopper', system: 'mud', area: 'mud', priority: 3, registerCandidate: null,
    anchor: [-27.4, 2.1, 13.6], bounds: [[-28.5, 0, 12.9], [-26.1, 1.7, 14.4]],
    connects: [{ to: 'hs-mud-tanks' }, { to: 'hs-chem-store' }],
  },
  {
    id: 'hs-water-tank', system: 'supply', area: 'mud', priority: 3, registerCandidate: null,
    anchor: [-29.0, 3.7, 23.6], bounds: [[-32.6, 0, 22.3], [-25.4, 3.2, 24.9]],
    connects: [{ to: 'hs-mud-tanks' }, { to: 'hs-water-pit' }],
  },
  {
    id: 'hs-water-pit', system: 'supply', area: 'yard', priority: 3, registerCandidate: null,
    anchor: [38.0, 2.2, -30.0], bounds: [[23.0, -1.6, -38.0], [53.0, 1.9, -21.2]],
    connects: [{ to: 'hs-water-tank' }],
  },
  // ------------------------------------------------------------------- hoisting and drill floor
  {
    id: 'hs-mast', system: 'hoist', area: 'rig', priority: 2, registerCandidate: null,
    anchor: [-1.7, 32.0, 1.7], bounds: [[-3.0, 7.3, -3.0], [3.0, 46.4, 3.0]],
    connects: [{ to: 'hs-crown-block' }, { to: 'hs-racking-board' }, { to: 'hs-drill-floor' }],
  },
  {
    id: 'hs-crown-block', system: 'hoist', area: 'rig', priority: 3, registerCandidate: null,
    anchor: [0.0, 50.7, 0.0], bounds: [[-1.9, 46.4, -1.9], [1.9, 50.3, 1.9]],
    connects: [{ to: 'hs-drawworks' }, { to: 'hs-top-drive' }, { to: 'hs-mast' }],
  },
  {
    id: 'hs-racking-board', system: 'pipe', area: 'rig', priority: 3, registerCandidate: null,
    anchor: [3.5, 35.8, 0.0], bounds: [[1.7, 33.8, -2.4], [5.4, 35.3, 2.4]],
    connects: [{ to: 'hs-drill-floor' }, { to: 'hs-top-drive' }, { to: 'hs-mast' }],
  },
  {
    id: 'hs-drawworks', system: 'hoist', area: 'rig', priority: 2, registerCandidate: 'EQ-LR-DRAWWORKS-001',
    anchor: [-4.6, 8.6, 0.0], bounds: [[-6.1, 7.3, -2.9], [-3.3, 9.1, 2.9]],
    connects: [{ to: 'hs-crown-block' }, { to: 'hs-top-drive' }, { to: 'hs-vfd-house' }],
  },
  {
    id: 'hs-drill-floor', system: 'pipe', area: 'rig', priority: 2, registerCandidate: null,
    anchor: [1.6, 7.5, 1.6], bounds: [[-6.3, 6.6, -8.0], [6.3, 7.3, 8.0]],
    connects: [{ to: 'hs-drill-string' }, { to: 'hs-pipe-rack' }, { to: 'hs-driller-cabin' }],
  },
  {
    id: 'hs-iron-roughneck', system: 'pipe', area: 'rig', priority: 2, registerCandidate: null,
    anchor: [-1.4, 10.6, -1.5], bounds: [[-2.28, 7.32, -2.6], [-0.42, 10.25, -0.42]],
    connects: [{ to: 'hs-drill-string' }, { to: 'hs-driller-cabin' }, { to: 'hs-drill-floor' }],
  },
  {
    id: 'hs-driller-cabin', system: 'control', area: 'rig', priority: 2, registerCandidate: null,
    anchor: [-4.75, 9.4, 4.6], bounds: [[-6.2, 7.3, 2.9], [-3.3, 10.1, 6.5]],
    connects: [{ to: 'hs-drawworks' }, { to: 'hs-top-drive' }, { to: 'hs-mud-pump-1' }],
  },
  {
    id: 'hs-doghouse', system: 'control', area: 'rig', priority: 3, registerCandidate: null,
    anchor: [0.0, 10.8, -10.0], bounds: [[-4.1, 6.9, -11.5], [4.6, 10.3, -8.7]],
    connects: [{ to: 'hs-drill-floor' }],
  },
  // ------------------------------------------------------------------- well control
  {
    id: 'hs-bop', system: 'wellcontrol', area: 'wellcontrol', priority: 2, registerCandidate: null,
    anchor: [0.0, 3.4, 1.4], bounds: [[-1.7, 1.1, -1.5], [1.7, 6.5, 1.5]],
    connects: [{ to: 'hs-flowline' }, { to: 'hs-choke-manifold' }, { to: 'hs-bop-accumulator' }],
  },
  {
    id: 'hs-wellhead', system: 'well', area: 'wellcontrol', priority: 3, registerCandidate: null,
    anchor: [1.2, 1.3, 1.9], bounds: [[-1.75, 0, -1.75], [1.75, 1.05, 1.75]],
    connects: [{ to: 'hs-bop' }, { to: 'hs-casing' }, { to: 'hs-annulus' }],
  },
  {
    id: 'hs-bop-accumulator', system: 'wellcontrol', area: 'wellcontrol', priority: 2, registerCandidate: null,
    anchor: [12.0, 2.6, -10.0], bounds: [[9.8, 0, -10.9], [14.2, 2.2, -9.1]],
    connects: [{ to: 'hs-bop' }],
  },
  {
    id: 'hs-choke-manifold', system: 'wellcontrol', area: 'wellcontrol', priority: 2, registerCandidate: null,
    anchor: [11.5, 2.4, 5.2], bounds: [[9.4, 0, 4.0], [13.6, 1.8, 6.6]],
    connects: [{ to: 'hs-gas-separator' }, { to: 'hs-bop' }],
  },
  {
    id: 'hs-gas-separator', system: 'wellcontrol', area: 'wellcontrol', priority: 2, registerCandidate: null,
    anchor: [12.0, 6.8, 9.4], bounds: [[11.0, 0, 8.4], [13.1, 6.2, 10.9]],
    connects: [{ to: 'hs-flare' }, { to: 'hs-mud-tanks' }, { to: 'hs-choke-manifold' }],
  },
  {
    id: 'hs-flare', system: 'wellcontrol', area: 'field', priority: 2, registerCandidate: null,
    anchor: [108.0, 6.5, -24.0], bounds: [[99.0, 0, -32.5], [117.0, 5.0, -15.5]],
    connects: [{ to: 'hs-gas-separator' }],
  },
  // ------------------------------------------------------------------- pipe yard
  {
    id: 'hs-pipe-rack', system: 'pipe', area: 'pipe', priority: 2, registerCandidate: null,
    anchor: [25.0, 2.3, 0.0], bounds: [[19.0, 0, -6.2], [31.2, 1.8, 6.2]],
    connects: [{ to: 'hs-drill-floor' }, { to: 'hs-crane' }],
  },
  {
    id: 'hs-casing', system: 'pipe', area: 'pipe', priority: 3, registerCandidate: null,
    anchor: [44.0, 2.1, -11.0], bounds: [[38.4, 0, -13.1], [49.6, 1.5, -8.9]],
    connects: [{ to: 'hs-wellhead' }, { to: 'hs-drill-floor' }],
  },
  {
    id: 'hs-crane', system: 'service', area: 'yard', priority: 3, registerCandidate: null,
    anchor: [38.0, 5.0, 18.0], bounds: [[32.5, 0, 11.5], [43.4, 9.0, 21.8]],
    connects: [{ to: 'hs-pipe-rack' }, { to: 'hs-casing' }],
  },
  // ------------------------------------------------------------------- power
  {
    id: 'hs-generators', system: 'power', area: 'power', priority: 2, registerCandidate: null,
    anchor: [-29.0, 3.6, -2.3], bounds: [[-35.3, 0, -7.4], [-22.7, 4.3, 2.8]],
    connects: [{ to: 'hs-vfd-house' }, { to: 'hs-fuel-tank' }],
  },
  {
    id: 'hs-vfd-house', system: 'power', area: 'power', priority: 2, registerCandidate: null,
    anchor: [-29.0, 3.6, 5.1], bounds: [[-35.3, 0, 3.2], [-22.7, 3.1, 6.4]],
    connects: [{ to: 'hs-mud-pump-1' }, { to: 'hs-drawworks' }, { to: 'hs-top-drive' }],
  },
  {
    id: 'hs-fuel-tank', system: 'power', area: 'power', priority: 3, registerCandidate: null,
    anchor: [-29.0, 3.5, 17.5], bounds: [[-33.1, 0, 16.1], [-24.9, 3.0, 18.9]],
    connects: [{ to: 'hs-generators' }],
  },
  // ------------------------------------------------------------------- yard and camp
  {
    id: 'hs-chem-store', system: 'supply', area: 'yard', priority: 3, registerCandidate: null,
    anchor: [-46.0, 4.9, 14.0], bounds: [[-51.4, 0, 9.6], [-40.6, 4.3, 18.4]],
    connects: [{ to: 'hs-mixing-hopper' }],
  },
  {
    id: 'hs-warehouse', system: 'supply', area: 'yard', priority: 3, registerCandidate: null,
    anchor: [-50.0, 5.8, -34.6], bounds: [[-56.2, 0, -39.3], [-43.2, 5.3, -29.9]],
    connects: [{ to: 'hs-workshop' }],
  },
  {
    id: 'hs-workshop', system: 'service', area: 'yard', priority: 3, registerCandidate: null,
    anchor: [-42.0, 6.0, 38.0], bounds: [[-48.8, 0, 33.0], [-35.2, 5.5, 43.0]],
    connects: [{ to: 'hs-warehouse' }, { to: 'hs-mud-pump-1' }],
  },
  {
    id: 'hs-camp', system: 'camp', area: 'camp', priority: 2, registerCandidate: null,
    anchor: [37.5, 4.4, 40.0], bounds: [[19.5, 0, 33.5], [55.5, 3.8, 46.5]],
    connects: [{ to: 'hs-gate' }],
  },
  {
    id: 'hs-gate', system: 'camp', area: 'camp', priority: 3, registerCandidate: null,
    anchor: [6.0, 3.8, 50.0], bounds: [[-2.2, 0, 46.3], [15.1, 3.0, 53.2]],
    connects: [{ to: 'hs-camp' }],
  },
  // ------------------------------------------------------------------- production area beside the site (1i)
  // positions: tools/blender/build_production.py; inspect: the completion shown by src/app/inspect.js
  {
    id: 'hs-prod-srp', system: 'production', area: 'production', priority: 2, registerCandidate: null, inspect: 'srp',
    anchor: [-135.0, 7.2, -10.0], bounds: [[-141.2, 0, -12.1], [-129.7, 6.5, -7.9]],
    connects: [{ to: 'hs-prod-manifold' }, { to: 'hs-prod-esp' }],
  },
  {
    id: 'hs-prod-esp', system: 'production', area: 'production', priority: 2, registerCandidate: null, inspect: 'esp',
    anchor: [-130.0, 3.0, 9.0], bounds: [[-133.8, 0, 6.2], [-119.1, 2.5, 13.1]],
    connects: [{ to: 'hs-prod-manifold' }, { to: 'hs-prod-jet' }],
  },
  {
    id: 'hs-prod-jet', system: 'production', area: 'production', priority: 2, registerCandidate: null, inspect: 'jet',
    anchor: [-136.0, 3.0, 26.0], bounds: [[-142.8, 0, 24.2], [-129.4, 2.4, 27.8]],
    connects: [{ to: 'hs-prod-manifold' }, { to: 'hs-prod-srp' }],
  },
  {
    id: 'hs-prod-manifold', system: 'production', area: 'production', priority: 2, registerCandidate: null,
    anchor: [-100.0, 2.2, 8.0], bounds: [[-101.6, 0, 0.0], [-98.4, 1.5, 15.6]],
    connects: [{ to: 'hs-prod-srp' }, { to: 'hs-prod-esp' }, { to: 'hs-prod-jet' }],
  },
  // ------------------------------------------------------------------- well intervention (1j)
  // positions: tools/blender/build_intervention.py and src/scene/interventionLayout.js. The units move with the job
  // chosen on the card of the service pad (jobs); src/scene/intervention.js then gives their anchors and bounds, and
  // these are the ones of the job shown first (DEFAULT_SCENARIO). inspect: the assemblies of the inspection view.
  {
    id: 'hs-int-area', system: 'intervention', area: 'intervention', priority: 2, registerCandidate: null, jobs: true,
    anchor: [-123.2, 4.6, 61.0], bounds: [[-126.4, 0, 48.6], [-119.2, 3.0, 73.6]], // the storage side of the pad: racks, container, stands
    connects: [{ to: 'hs-int-sl' }, { to: 'hs-int-ct' }],
  },
  {
    id: 'hs-int-sl', system: 'intervention', area: 'intervention', priority: 2, registerCandidate: null, inspect: ['sl_unit', 'sl_pce', 'sl_tools'], unit: 'sl',
    anchor: [-136.6, 5.0, 51.5], bounds: [[-141.2, 0, 49.9], [-132.3, 3.8, 53.1]],
    connects: [{ to: 'hs-int-area' }, { to: 'hs-prod-esp' }, { to: 'hs-prod-jet' }],
  },
  {
    id: 'hs-int-ct', system: 'intervention', area: 'intervention', priority: 2, registerCandidate: null, inspect: ['ct_unit', 'ct_injector', 'ct_pce', 'ct_bha'], unit: 'ct',
    anchor: [-119.4, 12.7, 25.2], bounds: [[-133.0, 0, 23.2], [-105.8, 11.6, 27.2]],
    connects: [{ to: 'hs-int-pump' }, { to: 'hs-prod-jet' }, { to: 'hs-int-area' }],
  },
  {
    id: 'hs-int-pump', system: 'intervention', area: 'intervention', priority: 3, registerCandidate: null, unit: 'pump',
    anchor: [-112.0, 5.1, 16.1], bounds: [[-117.7, 0, 9.3], [-106.2, 3.9, 22.9]],
    connects: [{ to: 'hs-int-ct' }],
  },
];

const TEXTS = ['label', 'title', 'say', 'ask', 'what', 'purpose', 'who', 'parts', 'synonyms'];
const spaces = new Map(); // list of places -> namespace of its texts
/**
 * A text of an entry. like: the same kind of machine elsewhere (in the same list or on land), whose
 * card texts are used where the entry has none; what it is connected to is always its own.
 */
function textOf(h, space, field, lang) {
  const own = raw(space + '.' + h.id, lang) || {};
  if (own[field] !== undefined || !h.like || (field === 'say' && own.title !== undefined)) return own[field];
  return (raw((has(space + '.' + h.like, lang) ? space : 'catalogue') + '.' + h.like, lang) || {})[field];
}
/** Gives the entries of a list their live texts from src/i18n/locales/<lang>/<space>.json. */
export function bindCatalogue(list, space) {
  spaces.set(list, space);
  for (const h of list) {
    const key = space + '.' + h.id;
    for (const f of TEXTS) Object.defineProperty(h, f, { enumerable: true, configurable: true, get: () => textOf(h, space, f) });
    for (const c of h.connects) Object.defineProperty(c, 'how', { enumerable: true, configurable: true, get: () => raw(key + '.connects.' + c.to) });
  }
  return list;
}
bindCatalogue(HOTSPOTS, 'catalogue');
export const isBound = (list) => spaces.has(list);

/** Plain copy of a catalogue with the texts of one language, whatever language is selected. */
export function catalogueIn(lang, list = HOTSPOTS) {
  const space = spaces.get(list);
  return list.map((h) => {
    const links = (raw(space + '.' + h.id, lang) || {}).connects || {};
    const copy = { ...h, connects: h.connects.map((c) => ({ to: c.to, how: links[c.to] })) };
    for (const f of TEXTS) copy[f] = textOf(h, space, f, lang);
    return copy;
  });
}
