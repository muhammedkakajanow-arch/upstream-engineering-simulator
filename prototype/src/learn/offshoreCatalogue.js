// Places of the offshore environment (ROADMAP 1g.5b, 1g.6): the same structure and the same rules as in
// equipmentCatalogue.js, texts in src/i18n/locales/<lang>/offshore.json. Content class: ILLUSTRATIVE
// (Class C). The installations, the vessel and all positions are our own and no real place.
//
// Three properties more than on land:
// station: 'rig' (jack-up drilling rig) or 'platform' (production platform): where the visitor has to
//   be to see the place. Connections stay within one station.
// like: id of the same kind of machine, on land or on the other installation. Card texts that the
//   entry does not have in offshore.json come from there, so that no machine is described twice.
// floor: height of the deck from which it is looked at on foot, where content.js would guess wrong.
// wet: true = under water, area 'seabed'. Shown in the view under water only.
import { bindText } from '../i18n/i18n.js';
import { bindCatalogue } from './equipmentCatalogue.js';
import { BRIDGE, LANDING, LEGS, PLATFORM_AT, SEA_LEVEL, SEABED, VESSEL_AT, WELLHEAD, WELLHEAD_DECKS, jacketLeg } from '../scene/offshore/layout.js';

/** Systems at sea; those with the same meaning as on land keep their name from there. */
export const OFFSHORE_SYSTEMS = Object.defineProperties(
  bindText({}, 'offshore.systems', ['structure', 'process', 'safety', 'living', 'lifting', 'supply']),
  Object.getOwnPropertyDescriptors(bindText({}, 'catalogue.systems', ['mud', 'hoist', 'pipe', 'control', 'wellcontrol', 'power', 'well'])));
const AREA_IDS = ['drillfloor', 'cantilever', 'wellhead', 'rigdeck', 'hull', 'living', 'lowerdeck', 'processdeck', 'topdeck', 'sea', 'seabed'];
export const OFFSHORE_AREAS = bindText({}, 'offshore.areas', AREA_IDS);
/** Where markers may be placed: around both installations, from the water to the top of the derrick, and below the water. */
export const OFFSHORE_LIMITS = {
  surface: { min: [-130, SEA_LEVEL, -60], max: [100, 75, 55], minBoundsY: SEA_LEVEL - 6 },
  underground: { min: [0, 0, 0], max: [0, 0, 0] },
  wet: { min: [-140, SEABED - 2, -60], max: [100, SEA_LEVEL - 2, 55], minBoundsY: SEABED - 10 },
};

const to = (...ids) => ids.map((id) => ({ to: id }));
const place = (station) => (id, system, area, priority, anchor, bounds, connects, more = {}) => ({ id, station, system, area, priority, registerCandidate: null, anchor, bounds, connects: to(...connects), ...more });

// ------------------------------------------------------------------ the jack-up rig
const ju = place('rig');
const [LX, LZ] = LEGS[1]; // the leg whose lower end is shown
const [CELLAR, WEATHER] = WELLHEAD_DECKS;
export const RIG_HOTSPOTS = bindCatalogue([
  ju('hs-ju-derrick', 'hoist', 'drillfloor', 1, [0, 38, 6.2], [[-7.2, 7, -7.2], [7.2, 51, 7.2]], ['hs-ju-crown', 'hs-ju-drill-floor', 'hs-ju-cantilever']),
  ju('hs-ju-crown', 'hoist', 'drillfloor', 2, [0, 49.2, 0], [[-1.8, 46.5, -1.8], [1.8, 48.5, 1.8]], ['hs-ju-drawworks', 'hs-ju-top-drive', 'hs-ju-derrick'], { like: 'hs-crown-block' }),
  ju('hs-ju-drawworks', 'hoist', 'drillfloor', 1, [-4.6, 9.8, 0], [[-6, 7, -2.8], [-3.4, 9.1, 2.8]], ['hs-ju-crown', 'hs-ju-top-drive', 'hs-ju-engines'], { like: 'hs-drawworks' }),
  ju('hs-ju-top-drive', 'hoist', 'drillfloor', 1, [0.6, 26.2, 0], [[-1.6, 20.5, -1.6], [1.6, 29, 1.6]], ['hs-ju-standpipe', 'hs-ju-drawworks', 'hs-ju-cabin'], { like: 'hs-top-drive' }),
  ju('hs-ju-cabin', 'control', 'drillfloor', 1, [-4.5, 10.1, 4.6], [[-5.7, 7.6, 2.9], [-3.4, 9.5, 6.2]], ['hs-ju-drawworks', 'hs-ju-top-drive', 'hs-ju-mud-pumps'], { like: 'hs-driller-cabin' }),
  ju('hs-ju-standpipe', 'mud', 'drillfloor', 1, [-3.1, 18, -3.1], [[-5.9, 7, -3.9], [-2.3, 24.7, -1.9]], ['hs-ju-top-drive', 'hs-ju-mud-pumps'], { like: 'hs-standpipe' }),
  ju('hs-ju-drill-floor', 'pipe', 'drillfloor', 1, [0, 7.9, 0], [[-8.6, 6.6, -8.6], [7.6, 7.3, 8.6]], ['hs-ju-pipe-deck', 'hs-ju-cabin', 'hs-ju-bop'], { like: 'hs-drill-floor' }),
  ju('hs-ju-roughneck', 'pipe', 'drillfloor', 1, [-1.4, 10.6, -1.5], [[-2.28, 7.32, -2.6], [-0.42, 10.25, -0.42]], ['hs-ju-drill-floor', 'hs-ju-cabin'], { like: 'hs-iron-roughneck' }),
  ju('hs-ju-bop', 'wellcontrol', 'cantilever', 1, [0, 5.4, 1.5], [[-1.5, 0, -1.4], [1.5, 6.6, 1.4]], ['hs-ju-conductor', 'hs-ju-choke', 'hs-ju-accumulator'], { like: 'hs-bop' }),
  ju('hs-ju-cantilever', 'structure', 'cantilever', 1, [12, 3.2, 8.3], [[-9, 0.7, -8.4], [30.5, 4.2, 8.4]], ['hs-ju-drill-floor', 'hs-ju-hull', 'hs-wh-slots']),
  ju('hs-ju-pipe-deck', 'pipe', 'cantilever', 1, [20, 6.4, 4.2], [[9, 4.3, -8.4], [30.5, 5.8, 8.4]], ['hs-ju-drill-floor', 'hs-ju-crane']),
  ju('hs-ju-shaker', 'mud', 'cantilever', 1, [-0.9, 5.4, 14.1], [[-3.5, 2.8, 12.6], [1.8, 4.7, 15.6]], ['hs-ju-mud-pits', 'hs-ju-bop'], { like: 'hs-shaker', floor: 2.8 }),
  ju('hs-ju-mud-pits', 'mud', 'hull', 1, [20, -2.9, 0], [[14, -7, -12.8], [26, -3.9, 12.8]], ['hs-ju-mud-pumps', 'hs-ju-shaker', 'hs-ju-bulk-tanks'], { floor: -4 }),
  ju('hs-ju-mud-pumps', 'mud', 'hull', 1, [39.5, -2.9, 0], [[36.1, -6.95, -6.4], [42.9, -3.7, 6.4]], ['hs-ju-standpipe', 'hs-ju-mud-pits', 'hs-ju-engines'], { like: 'hs-mud-pump-1' }),
  ju('hs-ju-bulk-tanks', 'mud', 'rigdeck', 2, [38.3, 8, 14.4], [[30.7, 0, 12.5], [45.9, 7.2, 16.3]], ['hs-ju-mud-pits']),
  ju('hs-ju-choke', 'wellcontrol', 'rigdeck', 1, [14, 2.6, 13.8], [[12.1, 0, 11.3], [16, 1.7, 16.4]], ['hs-ju-separator', 'hs-ju-bop'], { like: 'hs-choke-manifold' }),
  ju('hs-ju-accumulator', 'wellcontrol', 'rigdeck', 1, [14, 2.7, -12], [[11.9, 0, -12.8], [16.1, 1.8, -11.2]], ['hs-ju-bop'], { like: 'hs-bop-accumulator' }),
  ju('hs-ju-separator', 'wellcontrol', 'rigdeck', 2, [12.6, 7.9, 19.6], [[11.8, 0, 18.8], [13.4, 7.3, 20.4]], ['hs-ju-mud-pits', 'hs-ju-choke'], { like: 'hs-gas-separator' }),
  ju('hs-ju-burner', 'well', 'rigdeck', 2, [8, 4, -40], [[2.8, 0.6, -48.8], [13.8, 4.6, -31.2]], ['hs-ju-hull', 'hs-ju-quarters']),
  ju('hs-ju-engines', 'power', 'rigdeck', 1, [50.5, 4.4, 14.7], [[48.4, 0, 12.4], [52.6, 9.4, 17]], ['hs-ju-drawworks', 'hs-ju-mud-pumps', 'hs-ju-jacking']),
  ju('hs-ju-hull', 'structure', 'rigdeck', 1, [66, 1, -20.4], [[10, -8, -32], [80, 0, 32]], ['hs-ju-legs', 'hs-ju-jacking', 'hs-ju-cantilever']),
  ju('hs-ju-legs', 'structure', 'rigdeck', 1, [22, 34, -17], [[15.6, 8, -29.6], [28.4, 44.5, -18.6]], ['hs-ju-jacking', 'hs-ju-spudcans', 'hs-ju-hull'], { floor: 0 }),
  ju('hs-ju-jacking', 'structure', 'rigdeck', 1, [22, 8.6, 28.8], [[15.4, 0, 18.4], [28.6, 7.8, 30.6]], ['hs-ju-legs', 'hs-ju-engines', 'hs-ju-control']),
  ju('hs-ju-crane', 'lifting', 'rigdeck', 1, [37, 19.6, -28.2], [[34.6, 0, -30.6], [39.4, 19, -25.8]], ['hs-ju-pipe-deck', 'hs-ju-hull']),
  ju('hs-ju-quarters', 'living', 'living', 1, [68, 13.4, 8], [[62.4, 0, -13.6], [75, 12.4, 13.6]], ['hs-ju-helideck', 'hs-ju-lifeboats', 'hs-ju-control']),
  ju('hs-ju-control', 'control', 'living', 1, [60.6, 11.6, 0], [[60.7, 9.3, -7], [62.4, 12.3, 7]], ['hs-ju-jacking', 'hs-ju-quarters', 'hs-ju-helideck']),
  ju('hs-ju-helideck', 'living', 'living', 1, [82, 17.8, 0], [[71, 16, -11], [93, 17, 11]], ['hs-ju-quarters'], { floor: 16.6 }),
  ju('hs-ju-lifeboats', 'safety', 'living', 1, [56.6, 5, 26], [[52.6, 0, 22.6], [60.6, 6.2, 27.4]], ['hs-ju-quarters']),
  ju('hs-ju-conductor', 'well', 'seabed', 1, [0.8, SEA_LEVEL - 16, 0.8], [[-0.7, SEABED, -0.7], [0.7, SEA_LEVEL - 1, 0.7]], ['hs-ju-bop', 'hs-ju-seabed', 'hs-wh-jacket'], { wet: true }),
  ju('hs-ju-spudcans', 'structure', 'seabed', 1, [LX, SEABED + 5, LZ], [[LX - 7.4, SEABED - 6.6, LZ - 7.4], [LX + 7.4, SEABED + 3.4, LZ + 7.4]], ['hs-ju-legs', 'hs-ju-seabed'], { wet: true }),
  ju('hs-ju-seabed', 'structure', 'seabed', 1, [18, SEABED + 1.4, 4], [[2, SEABED - 1, -7], [34, SEABED + 0.6, 12]], ['hs-ju-spudcans', 'hs-ju-conductor'], { wet: true }),
  // the wellhead platform beside it, over which the rig drills (1h.3)
  ju('hs-wh-platform', 'structure', 'wellhead', 1, [-14, -3.6, -9.6], [[WELLHEAD.minX, CELLAR - 0.9, WELLHEAD.minZ], [WELLHEAD.maxX, WEATHER + 1.1, WELLHEAD.maxZ]], ['hs-wh-slots', 'hs-wh-bridge', 'hs-wh-jacket'], { floor: WEATHER }),
  ju('hs-wh-slots', 'well', 'wellhead', 1, [-3, WEATHER + 1.2, 0], [[-7.2, WEATHER - 0.1, -4.2], [1.5, WEATHER + 0.5, 4.2]], ['hs-ju-cantilever', 'hs-wh-trees', 'hs-wh-platform'], { floor: WEATHER }),
  ju('hs-wh-trees', 'well', 'wellhead', 1, [-3, CELLAR + 3.6, 0], [[-6.7, CELLAR, -3.7], [0.7, CELLAR + 2.9, 4.4]], ['hs-wh-slots', 'hs-wh-bridge', 'hs-wh-panel'], { like: 'hs-pf-wells', floor: CELLAR }),
  ju('hs-wh-panel', 'control', 'wellhead', 2, [-14.9, WEATHER + 2.7, -0.4], [[-15.35, WEATHER, -2.2], [-14.55, WEATHER + 2.1, 1.4]], ['hs-wh-trees'], { like: 'hs-pf-well-panel', floor: WEATHER }),
  ju('hs-wh-bridge', 'structure', 'wellhead', 1, [(BRIDGE.x[0] + BRIDGE.x[1]) / 2, 3.4, BRIDGE.z], [[BRIDGE.x[0], -0.9, BRIDGE.z - 1.1], [BRIDGE.x[1], 2.6, BRIDGE.z + 1.1]], ['hs-wh-platform', 'hs-wh-trees'], { floor: 0 }),
  ju('hs-wh-jacket', 'structure', 'seabed', 2, [-13.6, SEA_LEVEL - 15, 8.9], [[-17.3, SEABED, -12.5], [7.4, SEA_LEVEL - 1, 12.5]], ['hs-wh-platform', 'hs-ju-conductor'], { wet: true, like: 'hs-pf-jacket' }),
], 'offshore');

// ------------------------------------------------------------------ the production platform and its vessel
const pf = place('platform'), at = (x, y, z) => [PLATFORM_AT[0] + x, y, PLATFORM_AT[2] + z], [VX, VY, VZ] = VESSEL_AT;
const box = (x0, y0, z0, x1, y1, z1) => [at(x0, y0, z0), at(x1, y1, z1)];
const foot = jacketLeg(-18, 1, SEABED + 4); // a corner of the jacket at the seabed
export const PLATFORM_HOTSPOTS = bindCatalogue([
  pf('hs-pedestal-crane', 'lifting', 'topdeck', 1, at(1.5, 27.6, 12.4), box(-1.9, 14, 9.2, 5.2, 31.2, 15.6), ['hs-supply-vessel', 'hs-landing-area']),
  pf('hs-landing-area', 'lifting', 'topdeck', 1, at(LANDING[0], LANDING[1] + 1.2, LANDING[2]), box(-16.3, 13.9, 3.7, -11.9, 14.5, 11.3), ['hs-pedestal-crane']),
  pf('hs-supply-vessel', 'supply', 'sea', 1, [VX + 16, VY + 17.6, VZ], [[VX - 37, VY - 1, VZ - 8.2], [VX + 38, VY + 18, VZ + 8.2]], ['hs-pedestal-crane']),
  // lower deck
  pf('hs-pf-wells', 'well', 'lowerdeck', 1, at(-12, 3.6, 0), box(-16, 0, -2.6, -8, 2.9, 2.6), ['hs-pf-manifold', 'hs-pf-well-panel', 'hs-pf-conductors']),
  pf('hs-pf-well-panel', 'control', 'lowerdeck', 2, at(-20.2, 2.8, 0), box(-20.7, 0, -2, -19.7, 2.2, 2), ['hs-pf-wells', 'hs-pf-control']),
  pf('hs-pf-manifold', 'process', 'lowerdeck', 1, at(-3.4, 2.4, 0.8), box(-5.3, 0, -4.3, -1.4, 1.6, 5.9), ['hs-pf-wells', 'hs-pf-separators', 'hs-pf-test-separator']),
  pf('hs-pf-test-separator', 'process', 'lowerdeck', 2, at(-22, 3.4, 7), box(-24.9, 0.2, 6.1, -19, 2.7, 7.9), ['hs-pf-manifold', 'hs-pf-separators']),
  pf('hs-pf-water', 'process', 'lowerdeck', 2, at(-12.6, 3, 7), box(-15.3, 0, 6.1, -10, 2.3, 7.9), ['hs-pf-separators']),
  pf('hs-pf-export-pumps', 'process', 'lowerdeck', 1, at(0, 3, -8.9), box(-2.2, 0, -12.4, 2.3, 2.4, -5.4), ['hs-pf-separators', 'hs-pf-metering', 'hs-pf-pipeline']),
  pf('hs-pf-metering', 'process', 'lowerdeck', 2, at(-9.8, 2.6, -12), box(-14.6, 0, -13.4, -5, 1.8, -10.6), ['hs-pf-export-pumps', 'hs-pf-launcher']),
  pf('hs-pf-launcher', 'process', 'lowerdeck', 1, at(-21.5, 2.6, -12), box(-25.5, 0.2, -12.7, -16.4, 1.9, -11.3), ['hs-pf-pipeline', 'hs-pf-metering']),
  pf('hs-pf-sea-pumps', 'supply', 'lowerdeck', 2, at(-3.6, 3.6, 11.6), box(-5.8, 0, 10.8, 3, 2.9, 12.8), ['hs-pf-exchangers', 'hs-pf-fire-pump']),
  pf('hs-pf-switch-room', 'power', 'lowerdeck', 2, at(8.6, 2.9, -4), box(7, 0, -13.4, 17.2, 3.5, -4.6), ['hs-pf-generators', 'hs-pf-control']),
  pf('hs-pf-fire-pump', 'safety', 'lowerdeck', 1, at(10.1, 2.4, 4.5), box(7.6, 0, 3.6, 12.6, 1.7, 5.4), ['hs-pf-sea-pumps', 'hs-pf-firewall']),
  pf('hs-pf-lifeboats', 'safety', 'lowerdeck', 1, at(22, 4, 17.4), box(18, 0, 13.4, 26, 6.2, 19.8), ['hs-pf-quarters'], { like: 'hs-ju-lifeboats' }),
  // process deck
  pf('hs-pf-separators', 'process', 'processdeck', 1, at(-16, 11.2, 5), box(-21.6, 7, 1.6, -10.2, 10.4, 8.3), ['hs-pf-manifold', 'hs-pf-compressors', 'hs-pf-export-pumps']),
  pf('hs-pf-exchangers', 'process', 'processdeck', 2, at(-17.4, 10.3, -1.2), box(-20.4, 7, -1.9, -14.4, 9.7, -0.5), ['hs-pf-sea-pumps', 'hs-pf-separators']),
  pf('hs-pf-compressors', 'process', 'processdeck', 1, at(-10.8, 11, -6), box(-21, 7, -7.8, -0.6, 10.4, -4.2), ['hs-pf-separators', 'hs-pf-coolers']),
  pf('hs-pf-chemicals', 'process', 'processdeck', 3, at(-2.2, 9, 11.7), box(-4.1, 7, 11.2, -0.3, 8.4, 12.4), ['hs-pf-separators', 'hs-landing-area']),
  pf('hs-pf-firewall', 'safety', 'processdeck', 2, at(4, 11.6, 10), box(3.8, 7, -14.5, 4.2, 13.6, 14.5), ['hs-pf-control', 'hs-pf-quarters', 'hs-pf-fire-pump']),
  pf('hs-pf-control', 'control', 'processdeck', 1, at(8, 10, -3.8), box(6.9, 7, -13.4, 13.2, 10.4, -4.4), ['hs-pf-well-panel', 'hs-pf-separators', 'hs-pf-switch-room']),
  pf('hs-pf-generators', 'power', 'processdeck', 1, at(9.7, 10.6, 5.4), box(6.6, 7, 2, 12.8, 13.9, 8.8), ['hs-pf-switch-room']),
  // upper deck
  pf('hs-pf-coolers', 'process', 'topdeck', 2, at(-8.2, 19, -8), box(-14.5, 14, -12.3, -2, 18.7, -3.7), ['hs-pf-compressors', 'hs-pf-gas-drying']),
  pf('hs-pf-gas-drying', 'process', 'topdeck', 1, at(-21.2, 24.6, -8.2), box(-22.1, 14, -9.1, -20.3, 23.8, -7.3), ['hs-pf-coolers', 'hs-pf-pipeline']),
  pf('hs-pf-flare', 'process', 'topdeck', 1, at(-44, 30, 0), box(-55, 14, -2, -18, 36, 6), ['hs-pf-flare-drum']),
  pf('hs-pf-flare-drum', 'process', 'topdeck', 2, at(-21.5, 17.2, 6.2), box(-24.6, 14, 5.2, -18.4, 16.5, 7.2), ['hs-pf-flare', 'hs-pf-separators']),
  // living area and the water line
  pf('hs-pf-quarters', 'living', 'living', 1, at(16, 20.2, 8), box(14.5, 7, -13, 27, 19.4, 13), ['hs-pf-helideck', 'hs-pf-lifeboats', 'hs-pf-firewall'], { like: 'hs-ju-quarters' }),
  pf('hs-pf-helideck', 'living', 'living', 1, at(28.4, 23, 0), box(17.4, 21.4, -11, 39.5, 22.4, 11), ['hs-pf-quarters'], { like: 'hs-ju-helideck', floor: 21.9 }),
  pf('hs-pf-boat-landing', 'supply', 'sea', 2, at(1, -16.2, -14), box(-6.6, -18.6, -17.6, 8.7, -14, -12.2), ['hs-pf-jacket'], { floor: -17.6 }),
  // under water
  pf('hs-pf-jacket', 'structure', 'seabed', 1, at(-20.4, SEA_LEVEL - 14, 14.2), box(-25.5, SEABED, -17.6, 25.5, SEA_LEVEL - 1, 17.6), ['hs-pf-piles', 'hs-pf-boat-landing', 'hs-pf-conductors'], { wet: true }),
  pf('hs-pf-piles', 'structure', 'seabed', 1, [foot[0], SEABED + 7, foot[1]], [[foot[0] - 4, SEABED - 2, foot[1] - 3.6], [foot[0] + 3, SEABED + 13.4, foot[1] + 4]], ['hs-pf-jacket'], { wet: true }),
  pf('hs-pf-conductors', 'well', 'seabed', 1, at(-12, SEA_LEVEL - 26, 0), box(-15.6, SEABED, -2.3, -8.4, SEA_LEVEL - 1, 2.3), ['hs-pf-wells', 'hs-pf-jacket'], { wet: true }),
  pf('hs-pf-pipeline', 'process', 'seabed', 1, at(-44, SEABED + 2, -22.7), box(-64.5, SEABED - 0.6, -24.4, -24, SEABED + 1.4, -20.6), ['hs-pf-launcher', 'hs-pf-gas-drying', 'hs-pf-jacket'], { wet: true }),
], 'offshore');
export const OFFSHORE_HOTSPOTS = bindCatalogue([...RIG_HOTSPOTS, ...PLATFORM_HOTSPOTS], 'offshore');
