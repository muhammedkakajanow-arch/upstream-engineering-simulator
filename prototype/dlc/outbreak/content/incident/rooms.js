// The one floor of the quarters that can be entered (episode 1), as plain measures in metres: walls and
// furniture. The engine makes the walking grid of it, the picture draws it. Grey shapes (ROADMAP D2).
export const FLOOR = { y: 7, height: 2.5, x: [14.62, 26.88], z: [-12.7, 12.7] };

/** Walls: [axis, position, from, to]. axis 'x': the wall runs along x at z = position. Doors cut their own gaps. */
export const WALLS = [
  ['z', 14.62, -12.7, 12.7], ['z', 26.88, -12.7, 12.7], ['x', -12.7, 14.62, 26.88], ['x', 12.7, 14.62, 26.88],
  ['z', 19.6, -12.7, -1.4], ['z', 19.6, 1.4, 12.7], ['z', 21.8, -12.7, 12.7],
  ['x', -6.0, 14.62, 19.6], ['x', -1.4, 14.62, 19.6], ['x', 1.4, 14.62, 19.6], ['x', 8.4, 14.62, 19.6],
  ['x', -6.4, 21.8, 26.88], ['x', -0.2, 21.8, 26.88], ['x', 6.0, 21.8, 26.88],
];

/** Furniture: kind, x and z from-to, height, height of the lower edge. */
const box = (kind, x0, x1, z0, z1, h, y = 0) => ({ kind, x: [x0, x1], z: [z0, z1], h, y });
export const BOXES = [
  box('bench', 15.4, 16.8, -1.3, -0.95, 0.45),
  // mess: counter, stove with the hood above it, a table, a sideboard to hide behind
  box('counter', 14.7, 15.35, 2.2, 4.2, 1.0), box('stove', 14.7, 15.4, 6.5, 7.9, 0.9), box('hood', 14.7, 15.4, 6.5, 7.9, 0.4, 1.7),
  box('table', 15.7, 16.3, 4.7, 6.0, 0.75), box('counter', 16.0, 17.4, 7.75, 8.25, 1.0),
  // store
  box('shelf', 14.7, 15.25, 8.7, 12.4, 1.9), box('shelf', 16.2, 18.6, 12.15, 12.6, 1.9), box('part', 15.0, 15.4, 10.45, 10.75, 0.14, 1.0),
  // drying room: lockers, dryer, coats, a shelf
  box('locker', 16.3, 18.3, -12.6, -12.1, 1.9), box('dryer', 14.7, 15.4, -9.8, -8.6, 1.5), box('coats', 16.0, 18.0, -6.5, -6.15, 1.2, 0.6), box('shelf', 14.7, 15.45, -12.6, -11.7, 1.0),
  // cabins
  box('bunk', 24.9, 26.8, -12.6, -11.6, 0.5), box('sleeper', 25.0, 26.7, -12.4, -11.8, 0.28, 0.5), box('bunk', 24.9, 26.8, -7.5, -6.5, 0.5), box('table', 26.1, 26.8, -10.3, -9.2, 0.75),
  box('desk', 26.0, 26.8, -6.3, -4.7, 0.75), box('bunk', 24.8, 26.8, -1.35, -0.3, 0.5),
  box('shelf', 26.1, 26.8, 0.0, 1.2, 1.0), box('wardrobe', 25.9, 26.8, 4.9, 5.9, 2.0), box('bunk', 25.1, 26.8, 2.2, 3.2, 0.5),
  box('bunk', 24.9, 26.8, 11.6, 12.6, 0.5), box('bunk', 24.9, 26.8, 9.7, 10.7, 0.5), box('blanket', 25.0, 26.6, 11.7, 12.5, 0.12, 0.5), box('blanket', 25.0, 26.6, 9.8, 10.6, 0.12, 0.5), box('boots', 22.2, 22.9, 12.2, 12.6, 0.3),
  // corridor: the cabinet of the lines at its north end
  box('cabinet', 20.15, 21.25, -12.65, -12.3, 1.9),
];
