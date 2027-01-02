// The machines one can sit at in the onshore field (ROADMAP 1k), by station id. See ../operate.js.
import { ctuUnit } from './ctu.js';
import { slicklineUnit } from './slickline.js';
import { pickupUnit } from './pickup.js';
import { craneUnit } from './crane.js';
import { workoverUnit } from './workover.js';

export { ctuUnit, slicklineUnit, pickupUnit, craneUnit, workoverUnit };
export const STATION_IDS = ['pickup', 'crane', 'slickline', 'ctu', 'workover'];
