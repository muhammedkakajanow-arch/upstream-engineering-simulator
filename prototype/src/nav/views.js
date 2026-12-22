// Hand-picked camera directions for equipment that is boxed in by the mast or the substructure.
// az: azimuth of the camera around the target (0 = from +z / south, PI/2 = from +x / east);
// el: elevation in radians; dist: metres (optional). Everything else is framed automatically.
export const VIEW_HINTS = {
  'hs-standpipe': { az: -2.5, el: 0.12, dist: 21 },
  'hs-top-drive': { az: 1.57, el: 0.1, dist: 17 },
  'hs-drill-string': { az: 1.57, el: 0.12, dist: 19 },
  'hs-racking-board': { az: 1.15, el: 0.32, dist: 14 },
  'hs-driller-cabin': { az: 1.2, el: 0.3 },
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
};
