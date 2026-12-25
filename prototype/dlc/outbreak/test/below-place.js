// Which boxes of the plan stand in the straight ways between points of a room (a helper of the tests).
import { blocked } from '../engine/floor.js';

export const PLAN_BOXES = (ep, room, pts) => pts.flatMap((a) => pts.flatMap((b) => ep.plan.boxes.filter((x) => (x.y || 0) < 1.7 && blocked([[[x.x[0], 0, x.z[0]], [x.x[1], 2, x.z[1]]]], [a[0], 1, a[1]], [b[0] + 1e-7, 1, b[1]], 0.12)).map((x) => `${x.kind} ${a.map((v) => v.toFixed(1))} to ${b.map((v) => v.toFixed(1))}`)));
