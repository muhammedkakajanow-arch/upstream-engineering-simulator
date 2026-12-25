// The one floor of the quarters that can be entered (episode 1), as plain measures in metres: walls and
// what stands in the rooms. The engine makes the walking grid of it. ILLUSTRATIVE (Class C) measures.
export const FLOOR = { y: 7, height: 2.5, x: [14.62, 26.88], z: [-12.7, 12.7] };

/** Walls: [axis, position, from, to]. axis 'x': the wall runs along x at z = position. Doors cut their own gaps. */
export const WALLS = [
  ['z', 14.62, -12.7, 12.7], ['z', 26.88, -12.7, 12.7], ['x', -12.7, 14.62, 26.88], ['x', 12.7, 14.62, 26.88],
  ['z', 19.6, -12.7, -1.4], ['z', 19.6, 1.4, 12.7], ['z', 21.8, -12.7, 12.7],
  ['x', -6.0, 14.62, 19.6], ['x', -1.4, 14.62, 19.6], ['x', 1.4, 14.62, 19.6], ['x', 8.4, 14.62, 19.6],
  ['x', -6.4, 21.8, 26.88], ['x', -0.2, 21.8, 26.88], ['x', 6.0, 21.8, 26.88],
];

/**
 * What stands on the floor or hangs into the room: where nobody can walk, and what a camera does not look through
 * (from 1.4 m). The picture of it is in place.js; test/place.test.js keeps both together. kind, x and z from-to,
 * height, height of the lower edge.
 */
const box = (kind, x0, x1, z0, z1, h, y = 0) => ({ kind, x: [x0, x1], z: [z0, z1], h, y });
export const BOXES = [
  // lobby
  box('bench', 15.4, 16.8, -1.34, -0.95, 0.45), box('duffel', 17.05, 17.55, -1.34, -0.95, 0.35), box('coats', 15.35, 16.85, -1.34, -1.05, 0.7, 1.1), box('hose', 18.2, 18.9, 1.1, 1.34, 0.8, 0.75),
  // mess: counter, sink, stove with the hood above it, a table, a sideboard to hide behind, two tables of the crew
  box('fridge', 14.68, 15.37, 1.46, 2.18, 1.9), box('counter', 14.7, 15.35, 2.2, 4.2, 1.0), box('counter', 14.7, 15.3, 4.3, 6.4, 0.92), box('stove', 14.7, 15.4, 6.5, 7.9, 0.9), box('hood', 14.7, 15.4, 6.5, 7.9, 0.4, 1.7),
  box('table', 15.7, 16.3, 4.7, 6.0, 0.75), box('counter', 16.0, 17.4, 7.75, 8.25, 1.0),
  box('table', 18.83, 19.53, 2.05, 3.45, 0.75), box('table', 18.83, 19.53, 3.85, 5.25, 0.75), box('chair', 18.57, 18.95, 2.15, 3.35, 0.45), box('chair', 18.57, 18.95, 3.95, 5.15, 0.45), box('bin', 19.15, 19.45, 5.47, 5.77, 0.3),
  // store: shelves, freezer, sacks, crates
  box('shelf', 14.7, 15.25, 8.7, 12.4, 1.9), box('shelf', 16.2, 18.6, 12.15, 12.6, 1.9), box('freezer', 15.8, 16.9, 8.46, 9.08, 0.9), box('sacks', 17.15, 18.35, 8.46, 9.2, 0.6), box('crate', 18.5, 19.0, 8.46, 8.95, 0.6), box('carton', 19.0, 19.5, 11.7, 12.55, 0.35),
  // drying room: lockers, dryer, washer, coats, a shelf, a bench
  box('locker', 16.3, 18.3, -12.64, -12.1, 1.9), box('locker', 18.05, 18.3, -12.1, -11.85, 1.9), box('dryer', 14.7, 15.4, -9.8, -8.6, 1.5), box('washer', 14.7, 15.35, -8.52, -7.84, 0.9), box('coats', 16.0, 18.0, -6.5, -6.06, 1.2, 0.6), box('shelf', 14.7, 15.45, -12.6, -11.7, 1.0), box('crate', 14.8, 15.4, -11.25, -10.75, 0.34), box('bench', 19.17, 19.54, -9.95, -8.25, 0.45),
  // cabin 01
  box('bunk', 24.7, 26.8, -12.64, -11.6, 0.5), box('stool', 24.0, 24.65, -12.6, -11.6, 0.45), box('bunk', 24.9, 26.8, -7.5, -6.46, 0.5), box('desk', 26.1, 26.8, -10.3, -9.2, 0.75), box('chair', 25.4, 26.1, -10.15, -9.65, 0.45), box('wardrobe', 21.86, 22.42, -12.05, -11.05, 2.0), box('wetunit', 21.86, 23.26, -7.56, -6.46, 2.35), box('duffel', 21.86, 22.4, -11.0, -10.4, 0.35),
  // cabin 02
  box('desk', 26.0, 26.8, -6.3, -4.7, 0.75), box('chair', 25.3, 25.8, -5.7, -5.2, 0.5), box('bin', 25.8, 26.1, -4.6, -4.3, 0.3), box('bunk', 24.8, 26.8, -1.35, -0.26, 0.5), box('wardrobe', 23.55, 24.55, -6.34, -5.76, 2.0), box('wetunit', 21.86, 23.26, -6.34, -5.24, 2.35), box('armchair', 21.86, 22.62, -2.98, -2.22, 0.8), box('stool', 21.9, 22.3, -2.15, -1.75, 0.45), box('crate', 26.35, 26.8, -3.6, -3.0, 0.3),
  // cabin 03
  box('shelf', 26.1, 26.8, 0.0, 1.2, 1.0), box('crate', 26.35, 26.8, 1.2, 1.8, 0.3), box('wardrobe', 25.9, 26.8, 4.9, 5.9, 2.0), box('bunk', 25.1, 26.8, 2.2, 3.2, 0.5), box('stool', 24.55, 24.95, 3.15, 3.55, 0.45), box('bench', 23.35, 24.65, 5.55, 5.94, 0.45), box('wetunit', 21.86, 23.26, 4.84, 5.94, 2.35),
  // cabin 04
  box('bunk', 24.9, 26.8, 11.6, 12.64, 0.5), box('bunk', 24.9, 26.8, 9.7, 10.7, 0.5), box('desk', 26.0, 26.8, 6.6, 7.9, 0.75), box('chair', 25.3, 25.8, 7.05, 7.55, 0.45), box('armchair', 25.95, 26.7, 8.35, 9.15, 0.8), box('wardrobe', 21.86, 22.42, 10.25, 11.25, 2.0), box('wetunit', 21.86, 23.26, 6.06, 7.16, 2.35), box('stool', 22.1, 22.65, 12.05, 12.6, 0.45),
  // corridor: the cabinet of the lines at its north end, a trolley, rubbish at the sick bay
  box('cabinet', 20.15, 21.25, -12.65, -12.3, 1.9), box('trolley', 19.66, 20.06, 4.42, 5.28, 0.9), box('bag', 19.66, 20.08, -2.5, -1.5, 0.6),
];
