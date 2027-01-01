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
// The benchmark of the realism work: the pump bay of the process deck, the same places before and after.
const BENCH = [
  v('bench_1_area', 'bench', ['investigation', 'survival'], [-6.4, 10.6, -1.6], [0.6, 7.8, 5.6], 66),
  v('bench_2_eye', 'bench', ['investigation', 'survival'], [-0.6, 8.75, -0.9], [-0.2, 7.7, 5.0], 62),
  v('bench_3_machines', 'bench', ['investigation', 'survival'], [-4.2, 8.5, 6.4], [0.2, 7.6, 4.6], 58),
  v('bench_4_closeup', 'bench', ['investigation', 'survival'], [-2.7, 8.25, 2.0], [-0.6, 7.7, 3.8], 46),
  v('bench_5_surface', 'bench', ['investigation', 'survival'], [-2.9, 8.5, 0.6], [-3.2, 7.1, 3.8], 52),
  // the player as the third-person view shows them, between the pumps
  v('bench_6_worker', 'bench', ['survival'], [-1.3, 8.7, -0.5], [-0.3, 7.9, 3.0], 56, { player: [-0.5, 7.03, 1.7], yaw: 2.9 }),
];
const VIEWS = [
  ...BENCH,
  // cabin 03, the room Blender has built again
  room('cabin3_door', 'interiors', ['investigation', 'survival'], [22.2, 8.62, 2.55], [25.6, 7.75, 3.0], 7.0, 68),
  room('cabin3_window', 'interiors', ['investigation', 'survival'], [26.0, 8.62, 4.35], [22.9, 7.8, 1.6], 7.0, 68),
  room('cabin3_bed', 'interiors', ['investigation', 'survival'], [24.3, 8.5, 1.35], [26.0, 7.62, 3.0], 7.0, 62),
  // the other rooms of the quarters and of the module
  room('mess_room', 'interiors', ['investigation'], [16.6, 8.65, 2.2], [18.6, 7.6, 7.0], 7.0, 70),
  room('cabin1_bunk', 'interiors', ['investigation'], [23.6, 8.5, -9.6], [25.8, 7.4, -11.9], 7.0, 66),
  room('cabin4_bunk', 'interiors', ['investigation'], [23.6, 8.5, 8.9], [25.8, 7.4, 11.4], 7.0, 66),
  room('corridor_in', 'interiors', ['investigation'], [20.7, 8.6, -6.2], [20.75, 7.9, 6], 7.0, 66),
  room('cabin2_in', 'interiors', ['investigation'], [23.4, 8.55, -4.4], [25.9, 7.4, -0.9], 7.0, 68),
  room('control_in', 'interiors', ['investigation'], [7.5, 8.65, -5.0], [12.2, 7.8, -10.5], 7.0, 70),
  room('generator_in', 'interiors', ['below'], [10.8, -2.75, -2.9], [7.4, -3.7, -7.6], -4.4, 70),
  room('pumps_in', 'interiors', ['below'], [7.4, -2.75, 5.0], [14.5, -3.7, 7.8], -4.4, 70),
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
  v('fire_pump_a', 'equipment', ['investigation'], [6.6, 1.7, 1.3], [10.2, 0.8, 4.5], 60),
  v('fire_pump_b', 'equipment', ['investigation'], [13.6, 1.6, 2.4], [9.6, 0.8, 4.5], 62),
  v('column_and_base', 'equipment', ['investigation'], [-9.6, 1.5, 5.6], [-6, 2.0, 9.0], 68),
  v('under_the_upper_deck', 'exterior', ['investigation'], [-2.0, 8.8, -4.0], [-13, 11.0, 5.0], 72),
  v('under_the_lower_deck', 'exterior', ['below'], [21, -3.2, -9], [12, -4, 2], 68),
  v('muster_place', 'exterior', ['signal'], [16.0, 3.4, 1.0], [24, 0.6, 11], 68),
  v('helideck', 'exterior', ['signal'], [19.4, 25.6, -11], [32, 23, 2], 62, { all: true }),
  v('control_room_deck', 'interiors', ['survival'], [7.6, 8.7, -5.2], [11.5, 8.0, -10], 70),
];
module.exports = { WAYS, VIEWS, room };
