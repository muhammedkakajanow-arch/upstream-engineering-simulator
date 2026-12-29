// What is photographed and exported. All places are measured from the middle of the platform, as the rules of the
// game count (metres, y up). Rooms are not listed here: they are read from the running game.
// group: exterior | interiors | equipment | chapters. ways: the ways to play in which the view is taken.
const ALL = ['investigation', 'below', 'signal', 'survival'];
const v = (id, group, ways, pos, at, fov = 62, more = {}) => ({ id, group, ways, pos, at, fov, zone: 'deck', ...more });

/** Every way to play: its place, and where the player stands while the outside is photographed. */
const WAYS = {
  investigation: { chapter: 1, mode: 'investigation', pack: 'incident', boat: 'waits' },
  below: { chapter: 2, mode: 'investigation', pack: 'below', boat: false },
  signal: { chapter: 3, mode: 'investigation', pack: 'signal', boat: 'waits' },
  survival: { chapter: 1, mode: 'survival', pack: 'incident', boat: 'waits' },
};

/** all: from far away, so that every deck is drawn. */
const EXTERIOR = [
  v('platform_overview', 'root', ALL, [-34, 16, -46], [12, 0, 2], 55, { all: true }),
  v('platform_south_east', 'exterior', ['investigation'], [62, 20, 46], [10, 0, 0], 55, { all: true }),
  v('platform_north_east', 'exterior', ['investigation'], [58, 8, -48], [10, 0, 0], 55, { all: true }),
  v('platform_west', 'exterior', ['investigation'], [-58, 6, 30], [6, 0, 0], 55, { all: true }),
  v('platform_from_above', 'exterior', ['investigation'], [-6, 66, 30], [12, 4, 0], 55, { all: true }),
  v('structure_below_deck', 'exterior', ['investigation'], [34, -15, -30], [6, -6, 0], 60, { all: true }),
  v('structure_legs', 'exterior', ['investigation'], [-26, -16, 24], [4, -7, 0], 60, { all: true }),
  v('jetty_and_vessel', 'exterior', ['investigation', 'survival'], [-16, -14, -34], [-2, -18, -17], 62),
  v('jetty_walk', 'exterior', ['investigation'], [5.4, -15.9, -14.2], [-6, -17, -15], 68),
  v('accommodation_block', 'exterior', ['investigation'], [-6, 14, -20], [20, 8, 0], 60, { all: true }),
  v('accommodation_front', 'exterior', ['investigation'], [4, 9.4, 6], [16, 8.4, -1], 66),
  v('lower_deck_walk', 'exterior', ['investigation'], [5.0, 1.7, -2.0], [12, 1.1, 7], 70),
  v('process_deck_walk', 'exterior', ['investigation'], [5.0, 8.7, 12.0], [11, 7.8, 0], 70),
];
const EQUIPMENT = [
  v('process_installations', 'equipment', ['investigation'], [4.6, 9.2, -1.0], [-4, 8, 1], 68),
  v('wellhead_area', 'equipment', ['investigation'], [-3, 2.6, 9.5], [-9, 1, 0], 68),
  v('crane_and_ladder', 'equipment', ['investigation'], [4.0, 2.2, 8.0], [12, 3.5, 12.6], 70),
  v('power_board', 'equipment', ['investigation'], [13.4, 1.75, -8.2], [9.8, 1.1, -5.4], 70),
  v('deck_stores_and_props', 'equipment', ['investigation'], [9.6, 8.9, -3.4], [5.6, 7.3, 0.4], 66),
  v('lower_deck_machinery', 'equipment', ['investigation'], [-2, 2.4, -9], [-8, 1, -1], 68),
  v('supply_vessel', 'equipment', ['investigation'], [-12, -16, -27], [-5, -18.6, -18], 55),
];
const CHAPTERS = [
  v('under_the_lower_deck', 'chapters', ['below'], [21, -3.2, -9], [12, -4, 2], 68),
  v('valve_on_the_leg', 'chapters', ['below'], [13.0, -7.4, 13.4], [17, -9, 10.6], 68),
  v('mast_and_roof', 'chapters', ['signal'], [32, 30, -16], [17, 22, 4], 60, { all: true }),
  v('mast_platform', 'chapters', ['signal'], [19.6, 28.2, 8.4], [16.4, 26.6, 10.2], 66),
  v('roof_of_the_quarters', 'chapters', ['signal'], [25.5, 21.6, -13], [16, 20, 0], 66),
  v('muster_place', 'chapters', ['signal'], [18.0, 2.6, 4.0], [24, 0.9, 11], 68),
  v('helideck', 'chapters', ['signal'], [19.4, 25.6, -11], [32, 23, 2], 62, { all: true }),
  v('lower_deck_at_dawn_muster', 'chapters', ['signal'], [26, 3.2, 14], [20, 0.8, 6], 66),
  v('control_room_survival', 'chapters', ['survival'], [7.6, 8.7, -5.2], [11.5, 8.0, -10], 70),
  v('lower_deck_survival', 'chapters', ['survival'], [5.0, 1.7, -2.0], [12, 1.1, 7], 70),
];
module.exports = { WAYS, VIEWS: [...EXTERIOR, ...EQUIPMENT, ...CHAPTERS] };
