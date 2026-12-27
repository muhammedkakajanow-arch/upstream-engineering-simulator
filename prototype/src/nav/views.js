// Hand-picked camera directions for equipment that is boxed in by the mast or the substructure.
// az: azimuth of the camera around the target (0 = from +z / south, PI/2 = from +x / east);
// el: elevation in radians; dist: metres (optional). Everything else is framed automatically.
import OFFSHORE_VIEWS from './offshoreViews.json';
import { PLATFORM_AT } from '../scene/offshore/layout.js';

// At sea nearly everything has a deck above it or steel around it. offshoreViews.json is found by
// tools/view_hints.mjs (lines of sight through the models); what is set by hand here comes last.
export const VIEW_HINTS = {
  ...OFFSHORE_VIEWS,
  'hs-ju-hull': { az: 5.4, el: 0.2, wide: 0.72 },
  'hs-ju-cantilever': { az: 5.5, el: 0.05, wide: 0.75 },
  'hs-ju-mud-pits': { az: 2.26, el: 0.27, max: 14.8 },
  'hs-ju-quarters': { az: 0.75, el: 0.16 },
  'hs-wh-panel': { az: 1.31, el: 0.2, max: 8 }, // from below the working deck of the rig
  'hs-ju-seabed': { az: 0.5, el: 0.2, wide: 0.8 },
  'hs-standpipe': { az: -2.5, el: 0.12, dist: 21 },
  'hs-top-drive': { az: 1.57, el: 0.1, dist: 17 },
  'hs-drill-string': { az: 1.57, el: 0.12, dist: 19 },
  'hs-racking-board': { az: 1.15, el: 0.32, dist: 14 },
  'hs-driller-cabin': { az: 1.2, el: 0.3 },
  'hs-iron-roughneck': { az: 0.75, el: 0.3, dist: 7 },
  'hs-hydrocyclones': { az: 3.45, el: 0.16, dist: 6.5 }, // from the tank: cones, tips and panel
  'hs-centrifuge': { az: 3.6, el: 0.2, dist: 8 },
  'hs-bop': { az: 0.2, el: 0.02, dist: 10 },
  'hs-wellhead': { az: 0.35, el: 0.2, dist: 6.2 },
  'hs-cuttings': { az: -0.75, el: 0.5 },
  'hs-workshop': { az: 0.95, el: 0.3 },
  'hs-flowline': { az: 1.05, el: 0.12, dist: 15 },
};

// Rooms one can walk into: where to stand and where to look (yaw 0 = towards -z, positive = left).
export const ROOMS = {
  'hs-driller-cabin': { x: -5.2, y: 7.07, z: 4.57, yaw: -Math.PI / 2, pitch: -0.24, portrait: { x: -5.6 } },
  'hs-doghouse': { x: 3.0, y: 7.05, z: -9.45, yaw: 1.25, pitch: -0.12 },
  // at sea (1g.6a)
  'hs-ju-cabin': { x: -5.2, y: 7.07, z: 4.57, yaw: -Math.PI / 2, pitch: -0.24, portrait: { x: -5.6 } },
  'hs-pf-control': { x: PLATFORM_AT[0] + 7.9, y: 7, z: PLATFORM_AT[2] - 5.4, yaw: -0.62, pitch: -0.16 },
  'hs-pf-switch-room': { x: PLATFORM_AT[0] + 7.9, y: 0, z: PLATFORM_AT[2] - 5.6, yaw: -1.1, pitch: -0.06 },
};
