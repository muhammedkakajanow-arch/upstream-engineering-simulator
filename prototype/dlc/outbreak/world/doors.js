// Door leaves: one drawing for all doors of a zone. They only follow the state of the rules.
import * as THREE from 'three';
import { createShape } from './shapes.js';
import { doorWidth } from '../engine/floor.js';

const HEIGHT = 2.06;
/** The side into which a leaf swings: rooms, never the corridor. */
const swing = (d) => (d.side === 'z' ? (d.at[0] < 20.7 ? -1 : 1) : d.zone === 'deck' ? -1 : 1);

export function createDoors(list, material) {
  const shape = createShape().box([0, 0.02, -0.025], [1, HEIGHT, 0.025], 0x5f7480, { foot: 0.25 })
    .box([0, 0.02, -0.031], [1, 0.3, 0.031], 0x8d979b).box([0.84, 0.98, -0.075], [0.95, 1.03, 0.075], 0xc9ced0).box([0.36, 1.45, -0.03], [0.64, 1.75, 0.03], 0x20292e);
  const mesh = new THREE.InstancedMesh(shape.build(), material, list.length);
  mesh.name = 'outbreak_doors';
  mesh.frustumCulled = false;
  const now = list.map(() => -1), m = new THREE.Matrix4(), s = new THREE.Matrix4();
  return {
    mesh,
    /** open(id) -> boolean; dt: 0 puts them there at once. */
    update(dt, open) {
      let moved = false;
      list.forEach((d, i) => {
        const want = open(d.id) ? 1 : 0;
        if (now[i] === want) return;
        now[i] = now[i] < 0 || !dt ? want : now[i] + Math.sign(want - now[i]) * Math.min(Math.abs(want - now[i]), dt * 3.2);
        const w = doorWidth(d), y = d.y === undefined ? 7 : d.y, k = now[i] * now[i] * (3 - 2 * now[i]), side = swing(d);
        // the hinge is at the smaller end of the opening
        const along = d.side === 'x' ? 0 : -Math.PI / 2, turn = d.side === 'x' ? -side : side;
        m.makeRotationY(along + turn * k * 1.62);
        m.setPosition(d.at[0] - (d.side === 'x' ? w / 2 : 0), y, d.at[1] - (d.side === 'z' ? w / 2 : 0));
        mesh.setMatrixAt(i, m.multiply(s.makeScale(w, 1, 1)));
        moved = true;
      });
      if (moved) mesh.instanceMatrix.needsUpdate = true;
      return moved;
    },
  };
}
