// The well service base of the onshore field (ROADMAP 1l): one fenced site beside the production road that takes in
// the service pad of the intervention units (1j) and the equipment yard of the crane (1k), and adds what a working
// service location has round them: gates, inner roads, a bunded fluid area, the support and personnel strip, tubing
// storage, a workshop, a car park, a waste point, the assembly point and the lifting zone of the crane.
// Plain data for ./terrain.js, ./serviceSite.js, src/nav/fieldGround.js and the tests. The models are built from the
// same numbers (tools/blender/build_service_site.py); test/serviceSite.test.js compares them through the JSON.
//
// World: x east, z south (three.js). Rectangles are { minX, maxX, minZ, maxZ } in metres.
// ILLUSTRATIVE (Class C): a believable arrangement for training, not a site plan, a design rule or a safety distance
// of any real field or company.

const rect = ([minX, maxX, minZ, maxZ]) => ({ minX, maxX, minZ, maxZ });

/** The east fence, beside the production road. */
export const FENCE_X = -117.8;
/** The fenced base. */
export const BASE = rect([-178, FENCE_X, 45, 116]);
/** Openings in the east fence (z from, to): the wide gate of the service pad (also the emergency way in), the main gate
 * of the inner road with its sliding leaf and boom barrier, the people's gate beside the gatehouse. */
export const GATES = { heavy: [52, 70], main: [77.5, 84.5], people: [85.6, 86.8] };
/** Concrete surfaces: the inner road from the main gate, the west road, the apron from the gate to the production road. */
export const ROADS = {
  inner: rect([-177, FENCE_X, 77.5, 84.5]),
  west: rect([-161.5, -156.5, 47, 115]),
  apron: rect([FENCE_X, -115.6, 77.5, 84.5]),
};
/** Concrete slabs of the working areas. */
export const SLABS = {
  bund: rect([-176.5, -164.5, 47.5, 73.5]),
  workshop: rect([-155.5, -142.5, 86.5, 100]),
  parking: rect([-156, -142, 103, 115]),
  waste: rect([-177, -164, 104, 115]),
  office: rect([-154.6, -150.4, 52.8, 75]),
};
/** The painted line round the crane's working area, open at the north where one walks to the crane cab. */
export const LIFT_ZONE = rect([-137.8, -119.4, 91.2, 110.6]);
/** Steel rig mats: under the workover rig at P-2 and under the coiled tubing trailer at P-3. */
export const RIG_MATS = [rect([-147, -135.6, 5.2, 10.8]), rect([-119.6, -100.2, 23.4, 27.2])];
/** The parts of the base (centre [x, z]), for the checks and the evidence views. */
export const ZONES_1L = {
  gate: [-119.5, 81], staging: [-132.5, 61], fluids: [-170.5, 60.5], support: [-152.5, 62], tubing: [-170.5, 92.8],
  workshop: [-149, 92], parking: [-149, 109], waste: [-170.5, 109.5], lifting: [-128.6, 100.9], assembly: [-152.5, 49.6],
};

export const inRect = (r, x, z, m = 0) => x > r.minX - m && x < r.maxX + m && z > r.minZ - m && z < r.maxZ + m;
export const onBase = (x, z, m = 0) => inRect(BASE, x, z, m);
