// Where things stand in the offshore environment (ROADMAP Stage 1g). Metres, y up. y = 0 is the main
// deck of the jack-up rig, so that heights, light maps, dirt and the walking grid work as on land.
// All depths and distances are ILLUSTRATIVE (Class C): chosen so that the whole height from the
// seabed to the deck can be seen at once, not taken from a real field.
export const SEA_LEVEL = -20; // the raised hull stands well clear of the waves
export const WATER_DEPTH = 50;
export const SEABED = SEA_LEVEL - WATER_DEPTH;

/** Buoys [x, z, kind]. The first one hangs on a chain with depth marks, seen in the underwater view. */
export const BUOYS = [[40, 34, 'marker'], [-64, 84, 'can'], [96, -58, 'marker'], [-104, -72, 'can']];
export const DEPTH_MARKS = [0, 10, 20, 30, 40, WATER_DEPTH];
