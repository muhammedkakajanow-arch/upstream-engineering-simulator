// Lessons of the offshore environment (ROADMAP 1g.6b): three tours, the task texts of the
// find-the-equipment game and the questions of the self-check. Data only, in the form that tours.js,
// findGame.js and quiz.js describe; those modules play it with the same rules as on land. All texts
// are in src/i18n/locales/<lang>/offshoreLearning.json. Content class C: no numbers, no procedures.
import { bindText } from '../i18n/i18n.js';

const stops = (list) => list.map(([id, item]) => ({ id, item }));

export const SEA_TOURS = {
  // the rig over the wells, the bridge to the platform, the vessel and what carries the platform
  'sea-tour': {
    id: 'sea-tour',
    loop: false,
    stops: stops([
      ['sea-01-rig', 'hs-ju-hull'], ['sea-02-legs', 'hs-ju-legs'], ['sea-03-jacking', 'hs-ju-jacking'], ['sea-04-cantilever', 'hs-ju-cantilever'], ['sea-04b-slots', 'hs-wh-slots'],
      ['sea-05-floor', 'hs-ju-drill-floor'], ['sea-06-quarters', 'hs-ju-quarters'], ['sea-07-helideck', 'hs-ju-helideck'], ['sea-08-lifeboats', 'hs-ju-lifeboats'], ['sea-08b-bridge', 'hs-wh-bridge'],
      ['sea-09-wells', 'hs-pf-wells'], ['sea-10-separators', 'hs-pf-separators'], ['sea-11-flare', 'hs-pf-flare'], ['sea-12-control', 'hs-pf-control'],
      ['sea-13-vessel', 'hs-supply-vessel'], ['sea-14-jacket', 'hs-pf-jacket'],
    ]),
  },
  // the mud loop on the jack-up rig, through the water and back
  'sea-mud': {
    id: 'sea-mud',
    loop: true,
    stops: stops([
      ['smud-01-pits', 'hs-ju-mud-pits'], ['smud-02-pumps', 'hs-ju-mud-pumps'], ['smud-03-standpipe', 'hs-ju-standpipe'], ['smud-04-top-drive', 'hs-ju-top-drive'],
      ['smud-05-conductor', 'hs-ju-conductor'], ['smud-06-seabed', 'hs-ju-seabed'], ['smud-07-bop', 'hs-ju-bop'], ['smud-08-shaker', 'hs-ju-shaker'], ['smud-09-pits', 'hs-ju-mud-pits'],
    ]),
    check: { items: ['hs-ju-mud-pits', 'hs-ju-mud-pumps', 'hs-ju-standpipe', 'hs-ju-top-drive', 'hs-ju-seabed', 'hs-ju-bop', 'hs-ju-shaker'] },
  },
  // from the wells of the platform to the pipelines
  'oil-path': {
    id: 'oil-path',
    loop: false,
    stops: stops([
      ['oil-01-conductors', 'hs-pf-conductors'], ['oil-02-wells', 'hs-pf-wells'], ['oil-03-manifold', 'hs-pf-manifold'], ['oil-04-separators', 'hs-pf-separators'],
      ['oil-05-pumps', 'hs-pf-export-pumps'], ['oil-06-metering', 'hs-pf-metering'], ['oil-07-launcher', 'hs-pf-launcher'], ['oil-08-compressors', 'hs-pf-compressors'],
      ['oil-09-coolers', 'hs-pf-coolers'], ['oil-10-drying', 'hs-pf-gas-drying'], ['oil-11-water', 'hs-pf-water'], ['oil-12-pipeline', 'hs-pf-pipeline'],
    ]),
    check: { items: ['hs-pf-wells', 'hs-pf-manifold', 'hs-pf-separators', 'hs-pf-export-pumps', 'hs-pf-metering', 'hs-pf-launcher', 'hs-pf-pipeline'] },
  },
};

/** Hint of the game per area of the offshore catalogue. */
export const SEA_AREA_HINTS = bindText({}, 'offshoreLearning.areaHints', ['drillfloor', 'cantilever', 'wellhead', 'rigdeck', 'hull', 'living', 'lowerdeck', 'processdeck', 'topdeck', 'sea']);

const clues = (ids) => Object.fromEntries(ids.map((id) => [id, bindText({}, 'offshoreLearning.clues.' + id, ['name', 'clue', 'hint'])]));
/** Task texts of the game: it is played on one installation at a time. What stands under water is left out. */
export const RIG_CLUES = clues([
  'hs-ju-derrick', 'hs-ju-crown', 'hs-ju-drawworks', 'hs-ju-top-drive', 'hs-ju-cabin', 'hs-ju-standpipe', 'hs-ju-drill-floor', 'hs-ju-roughneck', 'hs-ju-bop', 'hs-ju-cantilever', 'hs-ju-pipe-deck',
  'hs-ju-shaker', 'hs-ju-mud-pits', 'hs-ju-mud-pumps', 'hs-ju-bulk-tanks', 'hs-ju-choke', 'hs-ju-accumulator', 'hs-ju-separator', 'hs-ju-burner', 'hs-ju-engines', 'hs-ju-hull', 'hs-ju-legs',
  'hs-ju-jacking', 'hs-ju-crane', 'hs-ju-quarters', 'hs-ju-control', 'hs-ju-helideck', 'hs-ju-lifeboats',
  'hs-wh-platform', 'hs-wh-slots', 'hs-wh-trees', 'hs-wh-panel', 'hs-wh-bridge',
]);
export const PLATFORM_CLUES = clues([
  'hs-pedestal-crane', 'hs-landing-area', 'hs-supply-vessel', 'hs-pf-wells', 'hs-pf-well-panel', 'hs-pf-manifold', 'hs-pf-test-separator', 'hs-pf-water', 'hs-pf-export-pumps', 'hs-pf-metering',
  'hs-pf-launcher', 'hs-pf-sea-pumps', 'hs-pf-switch-room', 'hs-pf-fire-pump', 'hs-pf-lifeboats', 'hs-pf-separators', 'hs-pf-exchangers', 'hs-pf-compressors', 'hs-pf-chemicals', 'hs-pf-firewall',
  'hs-pf-control', 'hs-pf-generators', 'hs-pf-coolers', 'hs-pf-gas-drying', 'hs-pf-flare', 'hs-pf-flare-drum', 'hs-pf-quarters', 'hs-pf-helideck', 'hs-pf-boat-landing',
]);

export const SEA_TOPICS = bindText({}, 'offshoreLearning.topics', ['stand', 'offdrill', 'process', 'safety', 'supply']);

export const SEA_QUESTIONS = [
  // --------------------------------------------------------------------------- choice
  { id: 'sq-jackup-stands', kind: 'choice', topic: 'stand', review: ['hs-ju-legs', 'hs-ju-hull'], key: 0 },
  { id: 'sq-jacking', kind: 'choice', topic: 'stand', review: ['hs-ju-jacking'], key: 0 },
  { id: 'sq-cantilever', kind: 'choice', topic: 'offdrill', review: ['hs-ju-cantilever'], key: 0 },
  { id: 'sq-slots', kind: 'choice', topic: 'offdrill', review: ['hs-wh-slots', 'hs-ju-cantilever'], key: 0 },
  { id: 'sq-bop-place', kind: 'choice', topic: 'offdrill', review: ['hs-ju-bop', 'hs-ju-conductor'], key: 0 },
  { id: 'sq-conductor', kind: 'choice', topic: 'offdrill', review: ['hs-ju-conductor'], key: 0 },
  { id: 'sq-jacket', kind: 'choice', topic: 'stand', review: ['hs-pf-jacket', 'hs-pf-piles'], key: 0 },
  { id: 'sq-tree', kind: 'choice', topic: 'process', review: ['hs-pf-wells'], key: 0 },
  { id: 'sq-separator', kind: 'choice', topic: 'process', review: ['hs-pf-separators'], key: 0 },
  { id: 'sq-pig', kind: 'choice', topic: 'process', review: ['hs-pf-launcher', 'hs-pf-pipeline'], key: 0 },
  { id: 'sq-gas-dry', kind: 'choice', topic: 'process', review: ['hs-pf-gas-drying'], key: 0 },
  { id: 'sq-fire-wall', kind: 'choice', topic: 'safety', review: ['hs-pf-firewall', 'hs-pf-control'], key: 0 },
  { id: 'sq-panel', kind: 'choice', topic: 'safety', review: ['hs-pf-well-panel', 'hs-pf-wells'], key: 0 },
  { id: 'sq-thrusters', kind: 'choice', topic: 'supply', review: ['hs-supply-vessel'], key: 0 },
  { id: 'sq-quarters-place', kind: 'choice', topic: 'supply', review: ['hs-pf-quarters', 'hs-pf-firewall'], key: 0 },
  // --------------------------------------------------------------------------- order
  { id: 'sq-order-weight', kind: 'order', topic: 'stand', review: ['hs-ju-jacking', 'hs-ju-spudcans'], items: ['hs-ju-hull', 'hs-ju-jacking', 'hs-ju-legs', 'hs-ju-spudcans', 'hs-ju-seabed'] },
  { id: 'sq-order-mud', kind: 'order', topic: 'offdrill', review: ['hs-ju-mud-pits', 'hs-ju-standpipe'], items: ['hs-ju-mud-pits', 'hs-ju-mud-pumps', 'hs-ju-standpipe', 'hs-ju-top-drive'] },
  { id: 'sq-order-oil', kind: 'order', topic: 'process', review: ['hs-pf-manifold', 'hs-pf-export-pumps'], items: ['hs-pf-wells', 'hs-pf-manifold', 'hs-pf-separators', 'hs-pf-export-pumps', 'hs-pf-metering'] },
  { id: 'sq-order-gas', kind: 'order', topic: 'process', review: ['hs-pf-compressors', 'hs-pf-gas-drying'], items: ['hs-pf-separators', 'hs-pf-compressors', 'hs-pf-coolers', 'hs-pf-gas-drying', 'hs-pf-pipeline'] },
  { id: 'sq-order-cargo', kind: 'order', topic: 'supply', review: ['hs-pedestal-crane', 'hs-landing-area'], items: ['hs-supply-vessel', 'hs-pedestal-crane', 'hs-landing-area'] },
  // --------------------------------------------------------------------------- locate (asked on the installation of the first id)
  { id: 'sq-find-jacking', kind: 'locate', topic: 'stand', review: ['hs-ju-jacking'], accept: ['hs-ju-jacking'] },
  { id: 'sq-find-bop', kind: 'locate', topic: 'offdrill', review: ['hs-ju-bop'], accept: ['hs-ju-bop'] },
  { id: 'sq-find-helideck', kind: 'locate', topic: 'supply', review: ['hs-ju-helideck'], accept: ['hs-ju-helideck'] },
  { id: 'sq-find-shaker', kind: 'locate', topic: 'offdrill', review: ['hs-ju-shaker'], accept: ['hs-ju-shaker'] },
  { id: 'sq-find-wells', kind: 'locate', topic: 'process', review: ['hs-pf-wells'], accept: ['hs-pf-wells'] },
  { id: 'sq-find-flare', kind: 'locate', topic: 'safety', review: ['hs-pf-flare'], accept: ['hs-pf-flare'] },
  { id: 'sq-find-crane', kind: 'locate', topic: 'supply', review: ['hs-pedestal-crane'], accept: ['hs-pedestal-crane'] },
  // --------------------------------------------------------------------------- reason
  { id: 'sq-pits-rise', kind: 'reason', topic: 'offdrill', review: ['hs-ju-mud-pits', 'hs-ju-bop'], key: 0 },
  { id: 'sq-smoke', kind: 'reason', topic: 'safety', review: ['hs-pf-fire-pump', 'hs-pf-sea-pumps'], key: 0 },
  { id: 'sq-panel-lost', kind: 'reason', topic: 'safety', review: ['hs-pf-well-panel'], key: 0 },
  { id: 'sq-rough-sea', kind: 'reason', topic: 'supply', review: ['hs-pf-helideck', 'hs-supply-vessel'], key: 0 },
  { id: 'sq-weak-well', kind: 'reason', topic: 'process', review: ['hs-pf-test-separator', 'hs-pf-manifold'], key: 0 },
  { id: 'sq-move-on', kind: 'reason', topic: 'stand', review: ['hs-ju-legs', 'hs-ju-hull'], key: 0 },
].map((q) => bindText(q, 'offshoreLearning.questions.' + q.id, q.key === undefined ? ['prompt', 'explain'] : ['prompt', 'options', 'explain']));
