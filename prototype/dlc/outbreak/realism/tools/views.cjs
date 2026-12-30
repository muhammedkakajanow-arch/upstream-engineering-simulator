// Where the pictures of the game are taken: metres from the middle of the platform, as the rules count, y up.
// ways: the ways to play in which the view is taken. empty: nobody stands in front of the lens.
const ALL = ['investigation', 'below', 'signal', 'survival'];
const v = (id, group, ways, pos, at, fov = 62, more = {}) => ({ id, group, ways, pos, at, fov, zone: 'deck', ...more });
const room = (id, group, ways, pos, at, floor = 7.0, fov = 70) => v(id, group, ways, pos, at, fov, { zone: 'quarters', floor, empty: true });

const WAYS = {
  investigation: { boat: 'waits' },
  below: { boat: false },
  signal: { boat: 'waits' },
  survival: { boat: 'waits' },
};
const VIEWS = [
  v('platform_overview', 'exterior', ALL, [-34, 16, -46], [12, 0, 2], 55, { all: true }),
  v('accommodation_block', 'exterior', ['investigation'], [-6, 14, -20], [20, 8, 0], 60, { all: true }),
  v('lower_deck_walk', 'exterior', ['investigation', 'survival'], [5.0, 1.7, -2.0], [12, 1.1, 7], 70),
  v('process_deck_walk', 'exterior', ['investigation'], [5.0, 8.7, 12.0], [11, 7.8, 0], 70),
  v('wellhead_area', 'equipment', ['investigation'], [-3, 2.6, 9.5], [-9, 1, 0], 68),
  v('pumps_close', 'equipment', ['investigation', 'survival'], [-3.6, 8.8, 8.6], [0.4, 7.7, 5.0], 58),
  v('lower_deck_machinery', 'equipment', ['investigation'], [-2, 2.4, -9], [-8, 1, -1], 68),
  v('deck_stores_and_props', 'equipment', ['investigation'], [9.6, 8.9, -3.4], [5.6, 7.3, 0.4], 66),
  v('crane_and_ladder', 'equipment', ['investigation'], [4.0, 2.2, 8.0], [12, 3.5, 12.6], 70),
  v('pipework_under_main_deck', 'equipment', ['investigation'], [-16.0, 3.4, -2.0], [-20, 5.2, -7.5], 66),
  v('column_and_base', 'equipment', ['investigation'], [-9.6, 1.5, 5.6], [-6, 2.0, 9.0], 68),
  v('under_the_upper_deck', 'exterior', ['investigation'], [-2.0, 8.8, -4.0], [-13, 11.0, 5.0], 72),
  v('under_the_lower_deck', 'exterior', ['below'], [21, -3.2, -9], [12, -4, 2], 68),
  v('muster_place', 'exterior', ['signal'], [16.0, 3.4, 1.0], [24, 0.6, 11], 68),
  v('helideck', 'exterior', ['signal'], [19.4, 25.6, -11], [32, 23, 2], 62, { all: true }),
  v('control_room_deck', 'interiors', ['survival'], [7.6, 8.7, -5.2], [11.5, 8.0, -10], 70),
];
module.exports = { WAYS, VIEWS, room };
