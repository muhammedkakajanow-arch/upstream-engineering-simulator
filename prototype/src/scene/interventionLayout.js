// Where the well intervention equipment stands (ROADMAP 1j): the service pad south of the production pad, where the
// slickline unit and the coiled tubing spread wait, and the rig-up of one of them at a producing well. Plain data,
// shared by ./terrain.js, ./intervention.js, the catalogue and the tests. The same numbers are in
// tools/blender/build_intervention.py (SERVICE_PAD, BAYS, FLUIDS_AT, STAND).
// ILLUSTRATIVE (Class C): positions and distances are chosen for a believable small wellsite, not taken from a rule.
import { WELLS } from './productionLayout.js';

/** Gravel of the service pad (m, three.js: x east, z south); the pad road runs along its east side. */
export const SERVICE_PAD = { minX: -146, maxX: -119, minZ: 48, maxZ: 74 };
/** Is (x, z) on the service pad (with a margin)? */
export const onServicePad = (x, z, m = 0) => x > SERVICE_PAD.minX - m && x < SERVICE_PAD.maxX + m && z > SERVICE_PAD.minZ - m && z < SERVICE_PAD.maxZ + m;

/** Parking of each unit on the service pad: the rear of the vehicle [x, z], facing east (yaw 0). */
export const BAYS = { sl_unit: [-141, 51.5], ct_unit: [-144.5, 57.2], ct_pump: [-141, 62.6] };
/** The fluid tanks while they wait, centre [x, z]; the injector on its stand, the CT stack on its skid [x, y, z]. */
export const FLUIDS_AT = [-136, 68.6];
export const STAND = [-124, 1.62, 63];
export const STACK_SKID = [-120.8, 0.2, 63];

/** Height of the top of each tree above the ground (m), from the generated model (int_staging.json: tops). */
export const TREE_TOPS = { esp: 1.74, jet: 1.9 };
/** Height of the CT stack (flow cross, BOP, riser, stripper) from the tree top to the injector base (m). */
export const CT_STACK = 4.75;

/**
 * The jobs one can choose. Each puts at most one unit on a well, and never both on the same well; the other stays on
 * the service pad. Which service suits which well follows from the completion:
 *  - the beam pump well (P-1) has its rods in the tubing: neither wireline nor coiled tubing passes them;
 *  - the ESP well (P-2): slickline works in the tubing above the pump; coiled tubing cannot pass the pump either,
 *    and a coiled tubing job above an ESP is not shown here;
 *  - the jet pump well (P-3): the tubing is open down to the pump cavity.
 * The positions are world coordinates; yaw turns a model about y (three.js: +x of the model goes to (cos, 0, -sin)).
 */
export const SCENARIOS = {
  staged: { well: null, unit: null },
  'sl-p2': {
    well: 'esp', unit: 'sl', tool: 'gauge',
    truck: { at: [-118.6, 0, 1.0], yaw: 0 },
  },
  'sl-p3': {
    well: 'jet', unit: 'sl', tool: 'pull',
    truck: { at: [-118.6, 0, 24.9], yaw: 0 },
  },
  'ct-p3': {
    well: 'jet', unit: 'ct', tool: 'jet',
    // the tractor is unhooked and waits on the service pad: with it, the spread would stand on the flowline
    trailer: { at: [-118.4, 0, 25.35], yaw: 0 },
    pump: { at: [-107.8, 0, 22.6], yaw: Math.PI / 2 }, // rear to the reel, cab to the north, in the pad lane
    fluids: { at: [-114, 0, 17], yaw: -Math.PI / 2 },
  },
};
export const SCENARIO_KEYS = Object.keys(SCENARIOS);
/** Shown first: the coiled tubing rig-up, the larger of the two spreads. */
export const DEFAULT_SCENARIO = 'ct-p3';
/** Jobs that are not shown, with the reason (for the card). */
export const NOT_SHOWN = ['srp-any', 'ct-p2'];

/**
 * The exclusion zone taped off round a rig-up: corners [x, z] of the ring of posts about the wellhead, and lines
 * [x0, x1, z] (flowline, cable tray) where no post may stand. The tape opens where the wire or the tubing passes.
 */
export const ZONES = {
  esp: { ring: [[-135, 2], [-126, 2], [-126, 11], [-135, 11]], keep: [[-131, -100, 8]] },
  jet: { ring: [[-134.5, 22], [-125.5, 22], [-125.5, 30.8], [-134.5, 30.8]], keep: [[-129.5, -100, 27.3], [-136, -119, 29.5]] },
};
/** Posts along a closed ring, about every `step` m, leaving out those that would stand on a kept line. */
export function zonePosts(zone, step = 2.2) {
  const out = [];
  const { ring, keep } = zone;
  for (let i = 0; i < ring.length; i++) {
    const [ax, az] = ring[i], [bx, bz] = ring[(i + 1) % ring.length];
    const n = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / step));
    for (let k = 0; k < n; k++) {
      const x = ax + ((bx - ax) * k) / n, z = az + ((bz - az) * k) / n;
      if (keep.some(([x0, x1, lz]) => x > x0 - 0.4 && x < x1 + 0.4 && Math.abs(z - lz) < 0.45)) continue;
      out.push([x, z]);
    }
  }
  return out;
}

/** The wellhead [x, y, z] of a scenario, or null. */
export const wellOf = (key) => (SCENARIOS[key] && SCENARIOS[key].well ? WELLS[SCENARIOS[key].well] : null);
/** The yaw that points +x of a model at (x, z) towards the point (tx, tz). */
export const yawTowards = (x, z, tx, tz) => Math.atan2(-(tz - z), tx - x);
/** A point [x, y, z] of a model placed at `at` with `yaw`, in the world. */
export function place(local, at, yaw = 0) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  return [at[0] + local[0] * c + local[2] * s, at[1] + local[1], at[2] - local[0] * s + local[2] * c];
}
/** Extension of the injector support legs: the scale of the inner tubes so that they reach the ground. */
export const legScale = (baseY, sleeve = 1.6, inner = 1.0) => Math.max(0.05, (baseY - sleeve) / inner);
