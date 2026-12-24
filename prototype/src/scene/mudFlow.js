// Moving markers along the mud lines of a rig. Shared by the land rig (./rig.js) and the jack-up rig
// (./offshore/jackup.js). A picture of the direction of flow, not a flow calculation.
import * as THREE from 'three';

/** points: [x, y, z] or Vector3 along the way of the mud; count: number of markers. */
export function createMudFlow(points, count) {
  const P = points.map((p) => (p.isVector3 ? p : new THREE.Vector3(...p)));
  const path = new THREE.CurvePath();
  for (let i = 0; i < P.length - 1; i++) if (P[i].distanceToSquared(P[i + 1]) > 1e-6) path.add(new THREE.LineCurve3(P[i], P[i + 1]));
  const length = path.getLength();
  const mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.14, 8, 6), new THREE.MeshBasicMaterial({ color: 0x3fd0ff }), count);
  mesh.frustumCulled = false;
  mesh.count = 0;
  const m4 = new THREE.Matrix4();
  let phase = 0;
  const flow = {
    mesh, on: true,
    /** share: flow as a share of the greatest one, 0 = standing still. */
    update(dt, share) {
      phase = (phase + (dt * 7 * share) / length) % 1;
      const n = share > 0.01 && flow.on ? mesh.instanceMatrix.count : 0;
      mesh.count = n;
      for (let i = 0; i < n; i++) {
        m4.makeTranslation(path.getPointAt((i / n + phase) % 1));
        mesh.setMatrixAt(i, m4);
      }
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
  return flow;
}
