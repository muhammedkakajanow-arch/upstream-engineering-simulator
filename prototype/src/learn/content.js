// What there is to explore and to learn in each environment (ROADMAP 1g.1). Pure data: the catalogue
// of the places and how the views treat them. Lessons, tours and questions name places by their id,
// so an id belongs to exactly one environment.
import { HOTSPOTS, AREAS } from './equipmentCatalogue.js';
import { OFFSHORE_HOTSPOTS, PLATFORM_HOTSPOTS, RIG_HOTSPOTS, OFFSHORE_AREAS } from './offshoreCatalogue.js';
import { SEA_LEVEL, PLATFORM_AT, WELLHEAD_DECKS } from '../scene/offshore/layout.js';
import { SOURCES } from '../audio/ambience.js';

const list = (ids) => new Set(ids);

export const CONTENT = {
  onshore: {
    hotspots: HOTSPOTS, areas: AREAS,
    search: true,
    tours: ['site-tour', 'mud-path'], // the first one is offered in the bar
    game: 'site', // which places the find-the-equipment game asks for (findGame.js)
    machines: SOURCES, // where the diesels and mud pumps can be heard
    wells: true, // has the schematic well and the pump cutaway
    rock: { 'hs-bit': 'bit', 'hs-annulus': 'hole', 'hs-wellhead': 'hole', 'hs-bop': 'hole', 'hs-drill-string': 'hole' }, // from which cards the geology can be opened, and what of it
    see: list(['hs-mast', 'hs-drill-string', 'hs-gate', 'hs-water-pit', 'hs-pipe-rack', 'hs-flare', 'hs-camp', 'hs-crane']), // open structures: they hide nothing behind them
    flat: list(['hs-drill-floor', 'hs-camp', 'hs-water-pit', 'hs-mud-tanks', 'hs-pipe-rack']), // seen from higher up
    noWalk: list(['hs-flare', 'hs-crown-block', 'hs-racking-board', 'hs-top-drive', 'hs-mast']),
    around: list(['hs-mast', 'hs-camp', 'hs-drill-floor']), // the walker stands inside these
    floorOf: (y) => (y > 5 ? 7 : 0), // the walking level for a height
    walkBelow: 9, // m; a view focus higher than this starts the walk at the entrance
  },
  // hotspots, areas and the sets are those of the drilling rig; on the platform the entries of `stations` take their place
  offshore: {
    dive: true, // the view under water
    decks: true, // several decks above each other: a walker is shown what stands on the same one
    sea: SEA_LEVEL, machines: { gens: [50, 2, 14.6], pumps: [39.5, -5.5, 0] },
    all: OFFSHORE_HOTSPOTS, hotspots: RIG_HOTSPOTS, areas: OFFSHORE_AREAS, search: true,
    tours: ['sea-tour', 'sea-mud', 'oil-path'], game: 'rig',
    asked: { site: 'sea-tour', mud: 'sea-mud', oil: 'oil-path', platform: 'oil-path' }, // which tour the helper starts
    offers: ['tour', 'find-game', 'quiz', 'geology'], // what the helper can start
    rock: { 'hs-ju-seabed': 'rocks', 'hs-ju-conductor': 'well', 'hs-pf-conductors': 'well', 'hs-ju-bop': 'hole', 'hs-pf-wells': 'hole', 'hs-wh-slots': 'hole' },
    wells: false, flat: list([]),
    see: list(['hs-ju-derrick', 'hs-ju-hull', 'hs-ju-cantilever', 'hs-ju-legs', 'hs-ju-drill-floor', 'hs-ju-helideck', 'hs-wh-platform', 'hs-wh-bridge', 'hs-wh-slots', 'hs-pf-flare', 'hs-pf-helideck', 'hs-pf-firewall']),
    noWalk: list(['hs-ju-derrick', 'hs-ju-crown', 'hs-ju-top-drive', 'hs-ju-burner', 'hs-ju-control', 'hs-pf-flare', 'hs-supply-vessel']),
    around: list(['hs-ju-derrick', 'hs-ju-hull', 'hs-ju-drill-floor', 'hs-ju-cantilever', 'hs-ju-helideck', 'hs-wh-platform', 'hs-wh-slots', 'hs-wh-bridge', 'hs-landing-area', 'hs-pf-helideck']),
    floorOf: (y) => (y > 5.6 ? 7 : y > 3 ? 4.4 : y < -9 ? WELLHEAD_DECKS[0] : y < -3 ? -7 : 0), walkBelow: 9,
    stations: {
      platform: { hotspots: PLATFORM_HOTSPOTS, tours: ['oil-path', 'sea-tour', 'sea-mud'], game: 'platform', machines: { gens: [PLATFORM_AT[0] + 9.7, 8.5, PLATFORM_AT[2] + 5.4], pumps: null }, floorOf: (y) => (y > 12.5 ? 14 : y > 5.5 ? 7 : 0), walkBelow: 18 },
    },
  },
};
/** Every place of an environment, on all its installations. */
export const allPlaces = (content) => content.all || content.hotspots;
/** The deck or the ground from which a place is looked at on foot. */
export const levelOf = (content, item) => (item.floor === undefined ? content.floorOf(item.bounds[0][1]) : item.floor);
/** Can a walker whose feet are at height y see the place without a deck between them? */
export function onLevel(content, item, y) {
  if (!content.decks) return true;
  if (content.noWalk.has(item.id)) return y > -3; // out of reach but in the open; not from the rooms in the hull
  return Math.abs(levelOf(content, item) - y) < 1.6 || (item.bounds[0][1] - 0.7 < y + 2.2 && item.bounds[1][1] + 0.7 > y);
}
export const contentOf = (environment) => CONTENT[environment];
