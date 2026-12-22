// Driving vehicles (ROADMAP 1b.4): a pickup on its round through the pad and a tanker on the
// field road. Visual only; routes are ILLUSTRATIVE (Class C), not a traffic plan.
import * as THREE from 'three';
import { FIELD_ROAD, terrainHeight } from './terrain.js';

// closed round on the pad (x, z); test/site.test.js checks that it stays clear of equipment
export const PAD_LOOP = [
  [5.5, 45], [5.5, 36], [14, 27.5], [34, 28], [44.5, 26.5], [47, 20], [47, 14], [47, 8], [48.6, 2], [51.6, -5], [51.8, -13], [44, -17.8], [22, -17.6], [6, -24], [-18, -27], [-38, -26],
  [-52, -23], [-56, -10], [-56, 24], [-55.5, 41], [-50, 47.6], [-37, 47], [-31.2, 44], [-29.6, 38.6], [-20, 35.5], [-4, 35.5], [2, 40],
];

const curveOf = (pts, closed) => new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0, z)), closed, 'centripetal');

/** Points of both wheel tracks of the pad round, [x, z, strength], for the pad shading. */
export function wheelTracks() {
  const c = curveOf(PAD_LOOP, true);
  const n = Math.round(c.getLength() / 0.14);
  const a = [], b = [];
  for (let i = 0; i < n; i++) {
    const p = c.getPointAt(i / n), t = c.getTangentAt(i / n);
    const s = 0.75 + 0.25 * Math.sin(i * 0.05);
    a.push([p.x - t.z * 0.85, p.z + t.x * 0.85, s]);
    b.push([p.x + t.z * 0.85, p.z - t.x * 0.85, s]);
  }
  return [a, b];
}

const beamMaterial = () => new THREE.ShaderMaterial({
  uniforms: { night: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform float night; varying vec2 vUv;
    void main() { float w = 0.12 + 0.88 * vUv.x; float y = abs(vUv.y - 0.5) * 2.0 / w; float a = (1.0 - vUv.x) * (1.0 - vUv.x) * smoothstep(1.0, 0.0, y) * smoothstep(0.0, 0.05, vUv.x);
    gl_FragColor = vec4(vec3(1.0, 0.86, 0.6) * a * night * 0.75, 1.0);
    #include <colorspace_fragment>
    }`,
});

/** kits: Map kit name -> [{ geometry, material }]. */
export function createVehicles(kits, layout, { shadows = true, groundAt = () => 0 } = {}) {
  const group = new THREE.Group();
  group.name = 'vehicles';
  const beamMat = beamMaterial();
  const beamGeo = new THREE.PlaneGeometry(13, 7).rotateX(-Math.PI / 2).translate(6.5, 0, 0);
  const make = (kit, curve, speed, start, heightAt) => {
    const g = new THREE.Group();
    for (const k of kits.get(kit) || []) {
      const m = new THREE.Mesh(k.geometry, k.material);
      m.castShadow = shadows;
      m.receiveShadow = true;
      g.add(m);
    }
    const nose = layout.headlights[kit][0][0];
    const beam = new THREE.Mesh(beamGeo, beamMat);
    beam.position.set(nose, 0.09, 0);
    beam.renderOrder = 4;
    g.add(beam);
    group.add(g);
    return { kit, obj: g, curve, len: curve.getLength(), speed, dist: start, heightAt, heads: layout.headlights[kit], yaw: 0, pos: g.position };
  };
  const list = [
    make('pickup', curveOf(PAD_LOOP, true), 3.6, 40, groundAt), // follows the ramp over the flare line
    make('tanker_truck', curveOf(FIELD_ROAD, false), 11, 520, (x, z) => Math.max(0, terrainHeight(x, z)) + 0.03),
  ];
  const p = new THREE.Vector3(), t = new THREE.Vector3();
  let settle = 1;
  return {
    group, list, beam: beamMat.uniforms,
    update(dt) {
      for (const v of list) {
        v.dist = (v.dist + v.speed * dt) % v.len;
        const u = v.dist / v.len;
        v.curve.getPointAt(u, p);
        v.curve.getTangentAt(u, t);
        const side = v.kit === 'tanker_truck' ? 2.2 : 0;
        const y = v.heightAt(p.x, p.z);
        const old = v.obj.position.y;
        v.obj.position.set(p.x - t.z * side, settle ? y : old + (y - old) * Math.min(1, dt * 6), p.z + t.x * side);
        v.yaw = Math.atan2(-t.z, t.x);
        v.obj.rotation.y = v.yaw;
      }
      settle = 0;
    },
  };
}
