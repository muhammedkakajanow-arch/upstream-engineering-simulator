// Places of the offshore environment (ROADMAP 1g.5b, 1g.6): the same structure and the same rules as in
// equipmentCatalogue.js, texts in src/i18n/locales/<lang>/offshore.json. Content class: ILLUSTRATIVE
// (Class C). The installations, the vessel and all positions are our own and no real place.
import { bindText } from '../i18n/i18n.js';
import { bindCatalogue } from './equipmentCatalogue.js';
import { LANDING, PLATFORM_AT, SEA_LEVEL, VESSEL_AT } from '../scene/offshore/layout.js';

export const OFFSHORE_SYSTEMS = bindText({}, 'offshore.systems', ['lifting', 'supply']);
export const OFFSHORE_AREAS = bindText({}, 'offshore.areas', ['topdeck', 'sea']);
/** Where markers may be placed: around both installations, from the water to the top of the derrick. */
export const OFFSHORE_LIMITS = { surface: { min: [-60, SEA_LEVEL, -175], max: [190, 75, 70], minBoundsY: SEA_LEVEL - 6 }, underground: { min: [0, 0, 0], max: [0, 0, 0] } };

const at = (x, y, z) => [PLATFORM_AT[0] + x, y, PLATFORM_AT[2] + z], [VX, VY, VZ] = VESSEL_AT;
/** On and beside the production platform. */
export const PLATFORM_HOTSPOTS = bindCatalogue([
  {
    id: 'hs-pedestal-crane', system: 'lifting', area: 'topdeck', priority: 1, registerCandidate: null,
    anchor: at(1.5, 27.6, 12.4), bounds: [at(-1.9, 14, 9.2), at(5.2, 31.2, 15.6)],
    connects: [{ to: 'hs-supply-vessel' }, { to: 'hs-landing-area' }],
  },
  {
    id: 'hs-landing-area', system: 'lifting', area: 'topdeck', priority: 1, registerCandidate: null,
    anchor: at(LANDING[0], LANDING[1] + 1.2, LANDING[2]), bounds: [at(-16.3, 13.9, 3.7), at(-11.9, 14.5, 11.3)],
    connects: [{ to: 'hs-pedestal-crane' }],
  },
  {
    id: 'hs-supply-vessel', system: 'supply', area: 'sea', priority: 1, registerCandidate: null,
    anchor: [VX + 16, VY + 17.6, VZ], bounds: [[VX - 37, VY - 1, VZ - 8.2], [VX + 38, VY + 18, VZ + 8.2]],
    connects: [{ to: 'hs-pedestal-crane' }],
  },
], 'offshore');
