// The crane of the platform at work between the supply vessel and the upper deck (ROADMAP 1g.5): it
// moves one load, hook and slings along the film of ./cranePose.js. The load stands on the moving deck
// of the vessel, hangs on the hook or stands on the platform.
// ILLUSTRATIVE (Class C) scenery: no lifting plan, no forces, no limits.
import * as THREE from 'three';
import { workCycle, restPose } from './cranePose.js';
import { TIMBER, slingHeight } from './liftPlaces.js';
import { LANDING, PLATFORM_AT, VESSEL_AT } from './layout.js';

export const CRANE = 0; // the crane on the side of the vessel
export { slingHeight };

/** cranes: of the platform (./cranes.js); list: their data; vessel: ./vessel.js. All points here count from the platform. */
export function createLifting({ cranes, list, vessel, load: name = 'load_tank' }) {
  const crane = list[CRANE], L = vessel.loads[name], [l, h, w] = L.size, up = h + slingHeight(L.size);
  const from = [0, 1, 2].map((i) => VESSEL_AT[i] - PLATFORM_AT[i] + L.at[i]), to = [LANDING[0], LANDING[1] + TIMBER, LANDING[2]];
  const film = workCycle(crane, [from[0], from[1] + up, from[2]], [to[0], to[1] + up, to[2]], { travel: 27.5 });
  const berth = new THREE.Vector3(), hang = new THREE.Vector3(), tilt = new THREE.Quaternion(), LEVEL = new THREE.Quaternion(), corner = new THREE.Vector3();
  const eyes = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [a * (l / 2 - 0.08), h, b * (w / 2 - 0.08)]);
  const origin = new THREE.Vector3(...PLATFORM_AT);
  let shift = 0, last = 0, where = 'from', held = false;
  return {
    film, name,
    /** What the crane does now, for checks: where the load is and the place of the hook in the world. */
    get now() { const h = cranes.hooks[CRANE]; return { load: where, hook: [h[0] + PLATFORM_AT[0], h[1], h[2] + PLATFORM_AT[2]], at: vessel.loads[name].group.position.toArray() }; },
    /** Go on from second u of the film. */
    jump(u) { shift = u - last; },
    /** To a time at which the hook hangs empty above the vessel: after a lesson nothing is in the air. */
    rest() { shift = film.idle - last; },
    /** Keeps the film where it is: the crane rests while something flies near it. */
    set hold(on) { held = on; },
    /** fade: { from, k } leads the crane from another pose over to the film. */
    update(t, fade = null) {
      if (held) shift -= t - last;
      last = t;
      const p = film.at(t + shift), k = fade ? fade.k * fade.k * (3 - 2 * fade.k) : 1;
      if (fade) for (const m of ['slew', 'luff', 'rope']) p[m] = fade.from[m] + (p[m] - fade.from[m]) * k;
      if (fade) p.rope -= 13 * Math.sin(Math.PI * k); // over the rails, not through them
      const s = p.load === 'hook' ? 1 : 0.35, sway = [0.16 * s * Math.sin(t * 0.83), 0.13 * s * Math.sin(t * 0.71 + 1.3)];
      vessel.berth(name, berth).sub(origin);
      const turn = p.turn * (Math.PI / 2);
      where = p.load;
      cranes.set(CRANE, p, sway);
      const hook = cranes.hooks[CRANE];
      if (p.load === 'to') hang.set(...to);
      else hang.set(hook[0], hook[1] - up, hook[2]);
      // close to a deck the load belongs to it: the vessel moves, the hook does not
      const near = (y) => 1 - THREE.MathUtils.smoothstep(hang.y - y, 0, 1.1);
      if (p.load === 'from') { hang.copy(berth); tilt.copy(vessel.tilt); } else if (p.load === 'hook' && p.turn < 0.02) { const k = near(from[1]); hang.lerp(berth, k); tilt.copy(LEVEL).slerp(vessel.tilt, k); } else {
        tilt.identity();
        if (p.load === 'hook' && p.turn > 0.98) { const k = near(to[1]); hang.x += (to[0] - hang.x) * k; hang.z += (to[2] - hang.z) * k; hang.y = Math.max(hang.y, to[1]); }
      }
      const slings = p.load === 'hook' ? eyes.map((e) => corner.set(...e).applyAxisAngle(UP, turn).applyQuaternion(tilt).add(hang).toArray()) : null;
      cranes.set(CRANE, p, sway, slings);
      vessel.place(name, hang.add(origin), turn, tilt);
      cranes.set(1, restPose(list[1], t + 31), [0.05 * Math.sin(t * 0.6), 0.05 * Math.sin(t * 0.5)]);
      cranes.done();
    },
  };
}
const UP = new THREE.Vector3(0, 1, 0);
/** Loads that nobody lifts just now stand where they belong. */
export function settleLoads(vessel, skip) {
  for (const name of Object.keys(vessel.loads)) if (name !== skip) vessel.place(name, vessel.berth(name), 0, vessel.tilt);
}
/** Both cranes of an installation at rest. */
export function restCranes(cranes, list, t) {
  list.forEach((c, i) => cranes.set(i, restPose(c, t + i * 47), [0.05 * Math.sin(t * 0.6 + i), 0.05 * Math.sin(t * 0.5 + i)]));
  cranes.done();
}
