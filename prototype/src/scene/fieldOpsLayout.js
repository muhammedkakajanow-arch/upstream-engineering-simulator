// Where the machines one drives or operates stand in the onshore field (ROADMAP 1k), and where one sits in each.
// Pure data and small functions: no three.js. The sizes are those of tools/blender/build_field_ops.py (checked by
// test/fieldOps.test.js) and of the 1j units (tools/blender/build_intervention.py).
//
// World: x east, y up, z south (three.js); a yaw turns a model about y, +x of the model goes to (cos yaw, 0, -sin yaw).
// Model frames: x to the front of a vehicle (to the rear of the workover rig: its origin is the rear), z to its right.
//
// ILLUSTRATIVE (Class C): a believable arrangement, not a site plan or a safety distance of any real field.
import { WELLS } from './productionLayout.js';

/** The equipment yard beside the production road, west of it: the mobile crane and what it lifts. */
export const FIELD_YARD = { minX: -141, maxX: -116, minZ: 86, maxZ: 112 };
export const onFieldYard = (x, z, m = 0) => x > FIELD_YARD.minX - m && x < FIELD_YARD.maxX + m && z > FIELD_YARD.minZ - m && z < FIELD_YARD.maxZ + m;
/** The crane on the yard, facing the road; the loads at their first places [x, z, yaw]; the dunnage where loads go. */
export const CRANE_AT = [-130, 99, 0];
export const LOADS_AT = { basket: [-125, 107, 0], bundle: [-133, 107.5, 0], tank: [-127, 89.3, 0] };
export const SET_DOWN = [-122, 106];
export const CONTAINER_AT = [-137, 88.5];
export const LIGHT_TOWER_AT = [-119, 110];

/** The field pickup waits on the rig pad inside the gate, facing it (the road to the field leaves the gate). */
export const PICKUP_START = [6.5, 41, -Math.PI / 2];

/**
 * The workover rig is spotted at the ESP well P-2: it pulls the tubing with the pump, the usual work of such a rig
 * on an ESP well. The rear of the carrier at the well, the carrier to the west; the working floor with its well
 * control stack over the wellhead (the tree is off), the catwalk and the pipe racks to the north of it.
 * While the slickline unit works on P-2 (job 'sl-p2'), the rig waits on the yard.
 */
export const WORKOVER_WELL = 'esp';
export const WORKOVER_AT = [WELLS.esp[0] - 0.9, 0, WELLS.esp[2], Math.PI]; // origin (rear) 0.9 m beyond the well axis, yaw
export const WORKOVER_PARK = [-140.5, 0, 110.6, 0];
export const FLOOR_YAW = Math.PI / 2; // catwalk (+x of fo_wo_floor) to the north (-z)
/** The box about the wellhead of P-2 where the tree is hidden while the stack stands there: from the tubing head up. */
export const TREE_CUT = { minX: WELLS.esp[0] - 0.75, maxX: WELLS.esp[0] + 0.62, minZ: WELLS.esp[2] - 0.75, maxZ: WELLS.esp[2] + 0.75, minY: 0.72 };

/**
 * The operator positions. eye: in the frame of the model (the crane: of its turret at rest), look: yaw of the view
 * in that frame (0 along +x, +pi/2 to -z), pitch; door: where one stands to climb in and where one steps out;
 * reach: how near the door one has to be. At a well the view turns to the work (src/app/operate.js): the pitch is then
 * added to the elevation of the injector, the lubricator or the well floor.
 */
export const STATIONS = {
  pickup: { model: 'fo_pickup', eye: [-0.2, 1.5, -0.42], look: 0, pitch: -0.1, door: [0.35, 0, -1.6], reach: 1.6 },
  crane: { model: 'fo_crane', eye: [-1.45, 3.37, -1.05], look: 0, pitch: 0.25, door: [-0.6, 0, -2.3], reach: 1.8, turret: true },
  slickline: { model: 'sl_unit', eye: [4.4, 2.62, 0.1], look: Math.PI, pitch: 0.0, door: [4.3, 0, 1.75], reach: 1.8 },
  ctu: { model: 'ct_unit', eye: [9.4, 3.12, 0.0], look: Math.PI, pitch: 0.06, door: [8.6, 0, 2.0], reach: 1.8 },
  workover: { model: 'fo_workover', eye: [0.55, 4.28, -1.95], look: -2.2, pitch: 0.18, door: [4.35, 0, -2.0], reach: 1.8 },
};
export const STATION_ORDER = ['pickup', 'crane', 'slickline', 'ctu', 'workover'];

/** The solid outline of each machine in its model frame, for the walker and the pickup: [cx, cz, hx, hz]. */
export const OUTLINES = {
  fo_pickup: [[-0.05, 0, 3.05, 0.98]],
  fo_crane: [[0.5, 0, 6.1, 1.3]],
  fo_workover: [[6.4, 0, 6.45, 1.3]],
  sl_unit: null, ct_unit: null, ct_pump: null, ct_fluids: null, // from their bounds
};

/** Depth of the well the wireline reaches in each job, for the training model (illustrative). */
export const SLICKLINE_BOTTOM = { 'sl-p2': 900, 'sl-p3': 1000 };

/** Point [x, z] of the model frame in the world, for a model at [x, z] turned by yaw. */
export const toWorld = (at, yaw, lx, lz) => [at[0] + lx * Math.cos(yaw) + lz * Math.sin(yaw), at[1] - lx * Math.sin(yaw) + lz * Math.cos(yaw)];
/** A yaw of the model frame as a yaw of the walker (the walker looks along (-sin yaw, -cos yaw)). */
export const walkerYaw = (modelYaw, look) => modelYaw + look - Math.PI / 2;
