// The machinery module under the lower deck (level 2), as plain measures in metres: walls and what stands in the rooms.
// The engine makes the walking grid of it. ILLUSTRATIVE (Class C) measures, no plan to build from. Fiction.
export const FLOOR = { y: -4.4, height: 2.7, x: [6.9, 17.1], z: [-8.4, 8.4] };

/** Walls: [axis, position, from, to]. axis 'x': the wall runs along x at z = position. Doors cut their own gaps. */
export const WALLS = [
  ['z', 6.9, -8.4, 8.4], ['z', 17.1, -8.4, 8.4], ['x', -8.4, 6.9, 17.1], ['x', 8.4, 6.9, 17.1],
  ['z', 11.2, -8.4, 4.6], ['z', 12.8, -8.4, 4.6], ['x', 4.6, 6.9, 17.1],
  ['x', -2.4, 6.9, 11.2], ['x', 0.6, 6.9, 11.2], ['x', -5.0, 12.8, 17.1], ['x', 0.6, 12.8, 17.1],
];

/** What stands on the floor: where nobody can walk, and what a camera does not look through. The picture of it is in place.js. */
const box = (kind, x0, x1, z0, z1, h, y = 0) => ({ kind, x: [x0, x1], z: [z0, z1], h, y });
export const BOXES = [
  // trunk: hose box, a drum somebody has rolled in front of the wall
  box('firebox', 12.44, 12.74, -4.35, -3.65, 0.9), box('drum', 11.27, 11.86, -7.6, -7.0, 0.9), box('extinguisher', 11.26, 11.5, 4.2, 4.5, 0.6),
  // generator
  box('genset', 7.95, 9.25, -7.75, -4.05, 1.75), box('genpanel', 9.9, 10.9, -8.34, -7.56, 2.0), box('drum', 9.25, 9.88, -8.3, -7.65, 0.9), box('worklamp', 10.5, 11.14, -6.75, -5.95, 1.8), box('daytank', 6.97, 7.67, -3.4, -2.5, 1.7), box('batteries', 10.62, 11.14, -4.35, -2.75, 1.1),
  // electrical
  box('cubicle', 6.96, 7.78, -2.3, 0.5, 2.1), box('cabledrum', 8.35, 8.95, 0.0, 0.5, 0.7), box('steps', 10.27, 11.13, -0.2, 0.36, 1.7),
  // workshop
  box('workbench', 6.97, 7.65, 1.2, 3.6, 0.9), box('lockers', 9.6, 11.1, 0.66, 1.18, 1.9), box('crate', 6.98, 7.5, 0.82, 1.18, 0.33), box('cylinders', 6.98, 8.0, 4.15, 4.52, 1.6), box('shelf', 7.9, 9.1, 0.66, 1.1, 1.9), box('medicine', 10.74, 11.14, 3.2, 4.17, 1.8),
  // tank room
  box('tank', 14.3, 16.9, -7.6, -5.9, 2.1), box('drums', 16.4, 17.02, -5.75, -5.1, 0.9), box('bucket', 12.95, 13.4, -5.45, -5.05, 0.3), box('valve', 14.2, 14.5, -5.6, -5.1, 0.8),
  // compressors
  box('compressor', 15.35, 17.02, -4.75, -3.65, 1.5), box('compressor', 15.35, 17.02, -3.2, -2.1, 1.5), box('receiver', 16.2, 17.0, -1.5, -0.7, 2.1), box('receiver', 15.3, 16.1, 0.0, 0.52, 0.4), box('crate', 12.9, 13.6, -4.9, -4.3, 0.6), box('drum', 12.9, 13.5, -0.1, 0.54, 0.9), box('coats', 12.86, 13.12, -4.35, -3.65, 1.4, 0.4),
  // the room of the shift
  box('table', 14.75, 15.75, 2.1, 3.5, 0.75), box('chair', 14.25, 14.65, 2.95, 3.35, 0.45), box('chair', 15.85, 16.25, 2.3, 2.7, 0.45), box('bunk', 14.9, 16.9, 3.55, 4.52, 0.5), box('counter', 12.92, 14.2, 0.66, 1.14, 0.92), box('bin', 13.0, 13.3, 4.15, 4.45, 0.4), box('coats', 16.75, 17.04, 2.25, 3.5, 1.4, 0.4), box('duffel', 16.55, 17.0, 1.0, 1.7, 0.35),
  // pump room: the caissons come up through the floor, their pumps stand on them
  box('caisson', 10.3, 11.5, 5.7, 6.7, 2.0), box('caisson', 12.5, 13.7, 5.7, 6.7, 2.0), box('pump', 7.0, 8.7, 7.0, 7.9, 1.0), box('pump', 14.9, 16.6, 7.0, 7.9, 1.0), box('crate', 15.9, 17.0, 4.72, 5.5, 1.2), box('drums', 7.0, 7.65, 4.75, 5.95, 0.9), box('valve', 9.8, 10.2, 7.65, 8.3, 1.0), box('valve', 14.0, 14.4, 7.65, 8.3, 1.0), box('mop', 14.25, 14.8, 4.66, 5.15, 1.3),
];
