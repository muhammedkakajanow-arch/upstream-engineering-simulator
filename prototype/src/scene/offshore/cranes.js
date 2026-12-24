// The pedestal cranes in the scene (ROADMAP 1g.5): house, boom and hook block are repeated parts of
// offshore_kit.glb and get a new place in every frame; ropes and slings are thin cylinders between two
// points, all of them one mesh. How the parts move together: ./cranePose.js.
// ILLUSTRATIVE (Class C): it shows a pose and calculates no force.
import * as THREE from 'three';
import { cranePoints } from './cranePose.js';

const PARTS = /^crane_(house|boom|hook)__/;
const A = new THREE.Vector3(), B = new THREE.Vector3(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), S = new THREE.Vector3(1, 1, 1), UP = new THREE.Vector3(0, 1, 0), AXIS = new THREE.Vector3(0, 0, 1), M = new THREE.Matrix4();

/** n straight pieces of rope; set(i, from, to, radius), radius 0 hides one. */
export function createRopes(n, material) {
  const mesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 6, 1, true).translate(0, 0.5, 0), material, n);
  mesh.name = 'ropes';
  mesh.castShadow = true;
  mesh.frustumCulled = false;
  const set = (i, a, b, r) => {
    A.fromArray(a);
    B.fromArray(b).sub(A);
    const l = B.length();
    if (!(r > 0) || l < 1e-4) { mesh.setMatrixAt(i, M.makeScale(0, 0, 0)); return; }
    mesh.setMatrixAt(i, M.compose(A, Q.setFromUnitVectors(UP, B.divideScalar(l)), S.set(r, l, r)));
  };
  for (let i = 0; i < n; i++) set(i, [0, 0, 0], [0, 0, 0], 0);
  return { mesh, set, done() { mesh.instanceMatrix.needsUpdate = true; } };
}

const PER = 9; // two pendants, hoist rope, two falls, four slings
/**
 * details: group of the instanced parts of the installation; cranes: from its layout. All points count in
 * the frame of that group.
 */
export function createCranes(details, cranes) {
  const parts = { house: [], boom: [], hook: [] };
  for (const o of details.children) { const m = PARTS.exec(o.name); if (m) { parts[m[1]].push(o); o.frustumCulled = false; } }
  for (const [k, list] of Object.entries(parts)) if (!list.length || list[0].count !== cranes.length) throw new Error('cranes: ' + k + ' is missing');
  const ropes = createRopes(cranes.length * PER, new THREE.MeshStandardMaterial({ name: 'Crane_Rope', color: 0x2f3133, metalness: 0.6, roughness: 0.55 }));
  const hooks = cranes.map(() => [0, 0, 0]);
  const put = (list, i, x, y, z, slew, tilt = 0) => {
    Q.setFromAxisAngle(UP, slew);
    if (tilt) Q.multiply(Q2.setFromAxisAngle(AXIS, tilt));
    M.compose(A.set(x, y, z), Q, S.set(1, 1, 1));
    for (const o of list) o.setMatrixAt(i, M);
  };
  return {
    ropes: ropes.mesh, hooks,
    /** p: { slew, luff, rope }; sway: [x, z] the hook is off the plumb line; slings: four points of the load, or null. */
    set(i, p, sway = null, slings = null) {
      const c = cranes[i], g = cranePoints(c, p), h = hooks[i];
      h[0] = g.hook[0] + (sway ? sway[0] : 0); h[1] = g.hook[1]; h[2] = g.hook[2] + (sway ? sway[1] : 0);
      put(parts.house, i, ...c.pedestal, p.slew);
      put(parts.boom, i, ...g.foot, p.slew, p.luff);
      put(parts.hook, i, ...h, p.slew);
      const k = i * PER, cs = Math.cos(p.slew) * 0.3, sn = -Math.sin(p.slew) * 0.3;
      g.lines.forEach((l, j) => ropes.set(k + j, l[0], l[1], j < 2 ? 0.045 : 0.028));
      ropes.set(k + 3, g.falls[0], [h[0] + cs, h[1] + 1.55, h[2] + sn], 0.028);
      ropes.set(k + 4, g.falls[1], [h[0] - cs, h[1] + 1.55, h[2] - sn], 0.028);
      for (let j = 0; j < 4; j++) ropes.set(k + 5 + j, h, slings ? slings[j] : h, slings ? 0.024 : 0);
    },
    done() { for (const list of Object.values(parts)) for (const o of list) o.instanceMatrix.needsUpdate = true; ropes.done(); },
  };
}
