// What there is to explore and to learn in each environment (ROADMAP 1g.1). Pure data: the catalogue
// of the places and how the views treat them. Lessons, tours and questions name places by their id,
// so an id belongs to exactly one environment.
import { HOTSPOTS, AREAS } from './equipmentCatalogue.js';
import { PLATFORM_HOTSPOTS, OFFSHORE_AREAS } from './offshoreCatalogue.js';
import { SEA_LEVEL, PLATFORM_AT } from '../scene/offshore/layout.js';
import { SOURCES } from '../audio/ambience.js';

const list = (ids) => new Set(ids);

export const CONTENT = {
  onshore: {
    hotspots: HOTSPOTS, areas: AREAS,
    search: true,
    tours: ['site-tour', 'mud-path'], // the first one is offered in the bar
    machines: SOURCES, // where the diesels and mud pumps can be heard
    wells: true, // has the schematic well and the pump cutaway
    see: list(['hs-mast', 'hs-drill-string', 'hs-gate', 'hs-water-pit', 'hs-pipe-rack', 'hs-flare', 'hs-camp', 'hs-crane']), // open structures: they hide nothing behind them
    flat: list(['hs-drill-floor', 'hs-camp', 'hs-water-pit', 'hs-mud-tanks', 'hs-pipe-rack']), // seen from higher up
    noWalk: list(['hs-flare', 'hs-crown-block', 'hs-racking-board', 'hs-top-drive', 'hs-mast']),
    around: list(['hs-mast', 'hs-camp', 'hs-drill-floor']), // the walker stands inside these
    floorOf: (y) => (y > 5 ? 7 : 0), // the walking level for a height
    walkBelow: 9, // m; a view focus higher than this starts the walk at the entrance
  },
  // the catalogue began with the lifting exercise (1g.5b); the rest of it, and the search, follow in 1g.6
  offshore: {
    dive: true, // the view under water
    sea: SEA_LEVEL, machines: { gens: [50, 2, 14.6], pumps: [39.5, -5.5, 0] },
    hotspots: [], areas: OFFSHORE_AREAS, tours: [], wells: false, see: list([]), flat: list([]), noWalk: list([]), around: list([]),
    floorOf: (y) => (y > 5.6 ? 7 : y > 3 ? 4.4 : y < -3 ? -7 : 0), walkBelow: 9,
    // on the production platform (1g.4) these take the place of the lines above
    stations: {
      platform: { hotspots: PLATFORM_HOTSPOTS, flat: list(['hs-landing-area']), around: list(['hs-landing-area']), noWalk: list(['hs-supply-vessel']), machines: { gens: [PLATFORM_AT[0] + 9.7, 8.5, PLATFORM_AT[2] + 5.4], pumps: null }, floorOf: (y) => (y > 12.5 ? 14 : y > 5.5 ? 7 : 0), walkBelow: 18 },
    },
  },
};
export const contentOf = (environment) => CONTENT[environment];
