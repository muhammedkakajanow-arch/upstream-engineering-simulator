// Moving rings that show the way of what flows in a pipe (ROADMAP 1e.5). Used by ./opsView.js and ./offshore/separatorLesson.js.
import * as THREE from 'three';

/** Rings that run along a line; `amount` 0..1 sets how many are seen and how fast they are. */
export function ringFlow({ points, r, color = 0x46c8ff }) {
  const path = new THREE.CurvePath();
  const P = points.map((p) => new THREE.Vector3(...p));
  for (let i = 1; i < P.length; i++) path.add(new THREE.LineCurve3(P[i - 1], P[i]));
  const n = Math.max(3, Math.round(path.getLength() / 0.42));
  const mesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(r, r, 0.16, 18, 1, true), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false }), n);
  mesh.frustumCulled = false;
  mesh.visible = false;
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1);
  let phase = 0, level = 0;
  return {
    mesh,
    set(amount, dt) {
      level += (amount - level) * (1 - Math.exp(-5 * dt));
      mesh.visible = level > 0.02;
      if (!mesh.visible) return;
      phase = (phase + (dt * (0.35 + 1.6 * level)) / path.getLength()) % 1;
      for (let i = 0; i < n; i++) {
        const u = (i / n + phase) % 1;
        mesh.setMatrixAt(i, m.compose(path.getPointAt(u), q.setFromUnitVectors(up, path.getTangentAt(u)), one));
      }
      mesh.instanceMatrix.needsUpdate = true;
      mesh.material.opacity = 0.2 + 0.5 * Math.min(1, level * 1.6);
    },
  };
}
