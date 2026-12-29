// Where things stand in the offshore environment (ROADMAP Stage 1g). Metres, y up. y = 0 is the main
// deck of the jack-up rig, so that heights, light maps, dirt and the walking grid work as on land.
// All depths and distances are ILLUSTRATIVE (Class C): chosen so that the whole height from the
// seabed to the deck can be seen at once, not taken from a real field.
export const SEA_LEVEL = -20; // the raised hull stands well clear of the waves
export const WATER_DEPTH = 50;
export const SEABED = SEA_LEVEL - WATER_DEPTH;

/** Buoys [x, z, kind]. The first one hangs on a chain with depth marks, seen in the underwater view. */
export const BUOYS = [[30, 60, 'marker'], [-64, 84, 'can'], [96, -58, 'marker'], [-104, -72, 'can']];
export const DEPTH_MARKS = [0, 10, 20, 30, 40, WATER_DEPTH];

// ---- jack-up rig (1g.3), as built by tools/blender/build_jackup.py; test/jackup.test.js compares both
export const LEGS = [[22, -23], [22, 23], [54, 0]]; // centres of the three legs, x and z
export const LEG_RADIUS = 5.8; // from the centre of a leg to each of its three chords
export const HULL = [[10, -28], [14, -32], [44, -32], [78, -15], [80, -12], [80, 12], [78, 15], [44, 32], [14, 32], [10, 28]];
/** Steel of the rig at the water line [x, z, radius]: the pipe around the well and the chords of the legs. */
export const POSTS = [[0, 0, 0.5], ...LEGS.flatMap(([x, z], i) => [0, 1, 2].map((k) => {
  const a = (Math.PI * 2 * k) / 3 + [Math.PI / 2, -Math.PI / 2, 0][i];
  return [x + Math.cos(a) * LEG_RADIUS, z - Math.sin(a) * LEG_RADIUS, 0.62];
}))];
/** Where the machines of the shared models (assets3d/equipment) stand on this rig, and their simple twins. */
const at = (replaces, offset = [0, 0, 0]) => ({ offset, replaces });
export const MACHINES = {
  drill_floor: [at([])], drawworks: [at(['far_drawworks', 'far_fast_line'])], top_drive: [at(['top_drive'])], crown_block: [at(['far_crown'])],
  standpipe_manifold: [at(['far_standpipe'])], bop_stack: [at(['far_bop'])],
  shale_shaker: [at(['far_shaker']), at(['far_shaker2'], [-3, 0, 0])],
  mud_pump: [-5.2, 0, 5.2].map((z, i) => at(['far_pump' + (i + 1)], [53.5, -7, z - 22.01])),
  driller_desk: [at([])], pipe_panel: [at([])], choke_manifold: [at(['far_choke'], [2.5, 0, 7])], choke_panel: [at([])], accumulator: [at(['far_accumulator'], [2, 0, -2])],
};
/** Area of the light map: the hull with the drill floor, the wellhead platform, the helideck and a strip of sea. */
export const DECK_AREA = { minX: -20, minZ: -42, maxX: 98, maxZ: 42 };

// ---- wellhead platform (1h.3), as built by tools/blender/build_wellhead.py; test/wellhead.test.js compares both.
// The rig stands beside it and reaches over it with the cantilever; the drill string goes through one of its slots.
/** Heights of its two decks: the wells stand on the lower one, the rig works through hatches in the upper one. */
export const WELLHEAD_DECKS = [-10.6, -5];
/** Its outline, x and z: the hull of the rig begins 4.4 m further on. */
export const WELLHEAD = { minX: -16, maxX: 5.6, minZ: -11.2, maxZ: 11.2 };
/** The nine slots [x, z], number 1 to 9; the one with the index DRILLED lies on the axis of the drill string. */
export const SLOTS = [0, -3, -6].flatMap((x) => [-3, 0, 3].map((z) => [x, z]));
export const DRILLED = 1;
/** Its four legs at the water line. */
export const WELLHEAD_POSTS = [[-13.165, -8.196], [-13.165, 8.196], [3.265, -8.196], [3.265, 8.196]].map(([x, z]) => [x, z, 0.62]);
/** The bridge to the production platform: from where to where along x, its middle line, its half width. */
export const BRIDGE = { x: [-43, -16], z: 9.9, half: 0.85 };

// ---- fixed production platform (1g.4), as built by tools/blender/build_platform.py; test/platform.test.js compares both
/** Where the middle of its lower deck stands. The model, its people and its walking grid count from there. */
export const PLATFORM_AT = [-70, 0, 9];
export const DECKS = [0, 7, 14];
export const DECK = { x: 27, z: 15 }; // half length and half width
const lean = (y) => (-15.5 - y) / (-15.5 - SEABED); // the legs spread from the top of the jacket to the seabed
/** Middle of a leg of the jacket at height y, x and z in the world. */
export const jacketLeg = (x, side, y) => [PLATFORM_AT[0] + x * (1 + 0.36 * lean(y)), PLATFORM_AT[2] + side * (9 + 7.5 * lean(y))];
/** Its steel at the water line. */
export const PLATFORM_POSTS = [
  ...[-18, -6, 6, 18].flatMap((x) => [-1, 1].map((side) => [...jacketLeg(x, side, SEA_LEVEL), 0.74])),
  ...[[11, 6.2], [13, 6.2]].map(([x, z]) => [PLATFORM_AT[0] + x, PLATFORM_AT[2] + z, 0.44]),
];
/** What the sea has to know at each place; both lists are of the same length, because it counts with a fixed number. */
/** What the water mirrors of the installations, as plain boxes (1h.9b): middle, half size, colour with the share of the view it hides. */
export const STANDS = [
  { at: [28, -4, 0], half: [18, 4, 32], look: [0.030, 0.034, 0.060, 0.85] }, // hull of the jack-up
  { at: [63, -4, 0], half: [17, 4, 22], look: [0.030, 0.034, 0.060, 0.85] },
  { at: [68, 10.5, -1.4], half: [7, 10.5, 15], look: [0.42, 0.43, 0.42, 0.6] }, // its quarters
  { at: [-5.2, -7.5, 0], half: [10.8, 3.6, 11.2], look: [0.10, 0.10, 0.09, 0.55] }, // wellhead platform
  { at: [PLATFORM_AT[0], 5.5, PLATFORM_AT[2]], half: [27, 8.5, 15.5], look: [0.09, 0.095, 0.10, 0.6] }, // decks of the production platform
  { at: [PLATFORM_AT[0] + 20.7, 13.8, PLATFORM_AT[2] - 0.6], half: [6.4, 6.8, 13.8], look: [0.42, 0.43, 0.42, 0.6] }, // and its quarters
];
export const SEA_POSTS = { rig: [...POSTS, ...WELLHEAD_POSTS], platform: [...PLATFORM_POSTS, ...WELLHEAD_POSTS] };
/** Area of its light map: the decks with the stairs, the helideck and the boat landing. */
export const PLATFORM_AREA = { minX: PLATFORM_AT[0] - 40, minZ: PLATFORM_AT[2] - 28, maxX: PLATFORM_AT[0] + 46, maxZ: PLATFORM_AT[2] + 28 };

// ---- supply vessel and cranes (1g.5), as built by tools/blender/build_vessel.py; test/vessel.test.js compares both
/** Where the vessel keeps its place beside the platform: amidships on the water line, bow towards +x. */
export const VESSEL_AT = [PLATFORM_AT[0] + 9, SEA_LEVEL, PLATFORM_AT[2] + 32];
/** What the sea has to know about it: half length, half width, where the bow begins to narrow (m). */
export const VESSEL_HULL = { half: 36, beam: 8, taper: 15 };
/** Free place on the upper deck of the platform where the crane puts a load down, from the middle of the platform. */
export const LANDING = [-14.1, DECKS[2], 7.5];
