// The jack-up rig on the move (ROADMAP 1h.3b). The model of ./jackup.js stands still; for the positioning
// exercise its parts are taken apart into what rides together: the hull with everything on it, the three
// legs, the cantilever, the drill floor with the derrick on top of the cantilever, and the pressure control
// equipment. While the exercise runs, one group per part is moved; afterwards every mesh goes back to its
// place, so that the rig that is walked on is exactly the one from before.
// Nothing is loaded: the moving copies share vertices and materials with the standing rig.
// ILLUSTRATIVE (Class C).
import * as THREE from 'three';
import { kitIdOf } from '../details.js';
import { PLACE } from '../../ops/modules/jackup.js';

const LOOSE = { cantilever: /^cantilever__/, floor: /^(floor|derrick|rotary)__/ };
/** The simple machines that ride on something else than the hull; null: the links between hull and cantilever, left out while it moves. */
export const RIDERS = {
  cantilever: ['far_shaker', 'far_shaker2', 'far_lamp_c'], floor: ['far_drawworks', 'far_fast_line', 'far_crown', 'far_standpipe', 'far_lamp_f'],
  stack: ['far_bop', 'far_bopdeck'], none: ['far_links'],
};
const CODES = { h: 'hull', c: 'cantilever', f: 'floor', b: 'stack', l: null }; // 'rides' of the placement files
/** Way of the pressure control equipment into its place, m. */
const ASIDE = 5, RISE = 5.7;

/**
 * rig: { dry, wet, root, far, sets: [{ group, plan }], legs, wells, onFloor }: groups and meshes of ./jackup.js;
 * onFloor: more objects that ride on the drill floor; idle: objects that are left out meanwhile.
 */
export function createJackupMove(rig) {
  const groups = Object.fromEntries(['hull', 'legs', 'cantilever', 'floor', 'stack', 'well'].map((k) => [k, Object.assign(new THREE.Group(), { name: 'move_' + k, visible: false })]));
  rig.dry.add(groups.hull, groups.cantilever, groups.stack);
  rig.wet.add(groups.legs, groups.well);
  groups.cantilever.add(groups.floor);
  const replaced = []; // standing meshes of which moving copies exist
  let built = false, running = false, borrowed = [], hidden = [];

  /** Copies of what stands in one mesh together with parts of the hull. Made once, kept for the next time. */
  function build() {
    built = true;
    const m = new THREE.Matrix4();
    for (const { group, plan } of rig.sets()) {
      for (const o of group.children) {
        const kit = plan.kits[kitIdOf(o.name)], rides = kit && kit.rides;
        if (!rides || !o.isInstancedMesh || !/[^h]/.test(rides)) continue;
        replaced.push(o);
        for (const code of new Set(rides)) {
          if (!CODES[code]) continue;
          const which = [...rides].flatMap((c, i) => (c === code ? [i] : [])), copy = new THREE.InstancedMesh(o.geometry, o.material, which.length);
          which.forEach((from, to) => { o.getMatrixAt(from, m); copy.setMatrixAt(to, m); });
          copy.name = o.name;
          copy.castShadow = o.castShadow;
          copy.receiveShadow = o.receiveShadow;
          copy.computeBoundingSphere();
          groups[CODES[code]].add(copy);
        }
      }
    }
    for (const part of ['cantilever', 'floor', 'stack']) { const list = rig.far.copyOf(RIDERS[part]); if (list.length) groups[part].add(...list); }
  }
  const lend = (o, group) => { borrowed.push([o, o.parent]); group.add(o); };
  const leaveOut = (o) => { if (o) { hidden.push([o, o.visible]); o.visible = false; } };

  return {
    groups, get running() { return running; }, names: Object.values(RIDERS).flat(),
    start() {
      if (running) return;
      if (!built) build();
      running = true;
      for (const [part, test] of Object.entries(LOOSE)) for (const o of [...rig.root().children, ...rig.near.children].filter((k) => test.test(k.name))) lend(o, groups[part]);
      for (const o of rig.onFloor()) lend(o, groups.floor);
      for (const o of rig.legs()) lend(o, groups.legs);
      for (const o of [...rig.wet.children].filter((k) => /^well(__|$)/.test(k.name))) lend(o, groups.well);
      for (const o of [...replaced, ...rig.idle()]) leaveOut(o);
      for (const g of Object.values(groups)) g.visible = true;
    },
    /** m: metres from the working position { away, hull, legs, reach, side }; slot: { x, side } of the well; set: 0..1 pressure control equipment in its place. */
    pose(m, slot, set) {
      rig.dry.position.set(m.away, m.hull, 0);
      groups.legs.position.set(m.away, m.legs, 0);
      groups.cantilever.position.x = PLACE.package - m.reach;
      groups.floor.position.z = -m.side;
      const up = Math.min(1, set * 2), over = Math.max(0, set * 2 - 1), ease = (k) => k * k * (3 - 2 * k);
      groups.well.visible = set > 0;
      groups.well.position.set(slot.x, -RISE * (1 - ease(up)), -slot.side);
      groups.stack.visible = set > 0.5;
      groups.stack.position.set(slot.x + ASIDE * (1 - ease(over)), 0, -slot.side);
    },
    stop() {
      if (!running) return;
      running = false;
      for (const [o, parent] of borrowed.splice(0)) parent.add(o);
      for (const [o, was] of hidden.splice(0)) o.visible = was;
      for (const g of Object.values(groups)) { g.visible = false; g.position.set(0, 0, 0); }
      rig.dry.position.set(0, 0, 0);
    },
  };
}
