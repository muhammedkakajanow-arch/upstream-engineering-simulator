// CC0 prop placements (see prototype/assets/LICENSES.md): prop id -> [[x, z, yaw], ...], on grade.
// Positions are ILLUSTRATIVE (Class C) dressing and carry no engineering meaning. Kept as plain data
// so tests can check that no prop sits inside equipment (ROADMAP 1b.1d: the propane tanks and one
// jerrycan had been inside the footprint of mud tank 3 since 0.4).
export const PROP_PLACEMENTS = {
  barrel_03: [[11.2, 18.6, 0], [12.0, 18.9, 1], [11.6, 19.6, 2], [10.6, 19.4, 0.4], [-26.5, 21.0, 0], [-25.8, 21.6, 1]],
  wooden_crate_01: [[33.2, 2.5, 0.3], [33.4, 3.4, 1.2], [-17.0, 27.0, 0.2]],
  propane_tank: [[-2.6, -18.3, 0], [-2.2, -18.7, 0], [-1.8, -18.2, 0]],
  korean_fire_extinguisher_01: [[8.3, -18.6, 0], [-1.6, 26.0, 0], [-21.8, 9.8, 1.6], [14.5, -9.7, 0]],
  utility_box_01: [[-22.4, 7.3, -1.57], [-22.4, -2.0, -1.57]],
  industrial_pastic_container: [[9.6, 18.2, 0.3], [-8.0, 26.0, 0]],
  metal_jerrycan: [[-9.2, -17.0, 0.5], [12.6, 18.4, 2]],
};

// Tools of equipment/drill_floor.glb that nobody can walk through (1f.2), for the navigation grid:
// [x, z, width along x, depth along z, height above the drill floor (7 m)]
export const FLOOR_TOOLS = [
  [-1.86, -2.0, 0.9, 0.9, 2.2], [-1.0, -1.08, 0.9, 0.9, 2.2], [2.2, 4.35, 1.1, 1.1, 1.0], [-0.55, 4.75, 1.5, 0.5, 0.9], [2.1, 2.05, 0.6, 0.6, 0.3], [-3.03, 6.0, 0.42, 0.5, 1.05],
];
