// What lies and floats below the surface (ROADMAP 1g.2): the seabed with sand ripples and stones, fine
// particles in the water and shafts of light. It is on the stage only while the camera is under water.
// ILLUSTRATIVE (Class C) scenery: no survey, no soil data.
import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { noise2, seeded } from '../terrain.js';
import { SEABED, SEA_LEVEL } from './layout.js';

/** Height of the seabed (m); gentle, never more than about a metre from the nominal depth. */
export function seabedAt(x, z) {
  return SEABED + (noise2(x / 41, z / 41) - 0.5) * 1.3 + (noise2(x / 13 + 7, z / 13) - 0.5) * 0.4;
}

function bedGeometry(half, n) {
  const g = new THREE.PlaneGeometry(half * 2, half * 2, n, n).rotateX(-Math.PI / 2);
  const p = g.attributes.position, uv = g.attributes.uv, col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    p.setY(i, seabedAt(x, z));
    uv.setXY(i, x / 6.5, z / 6.5);
    const k = 0.72 + (noise2(x / 19 + 3, z / 19) - 0.5) * 0.7 + (noise2(x / 5, z / 5 + 9) - 0.5) * 0.24;
    col.set([k, k, k], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

function stoneGeometry() {
  const g = mergeVertices(new THREE.IcosahedronGeometry(1, 2).deleteAttribute('normal').deleteAttribute('uv')), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const v = new THREE.Vector3().fromBufferAttribute(p, i), k = 0.78 + noise2(v.x * 2.1 + 4, v.z * 2.1 + v.y * 3) * 0.44;
    p.setXYZ(i, v.x * k, v.y * k * 0.62, v.z * k);
  }
  g.computeVertexNormals();
  return g;
}

const PARTICLES = {
  vertexShader: 'uniform float uTime; uniform float uSize; varying float vA; void main() { vec3 p = position * 26.0 + vec3(uTime * 0.11, -uTime * 0.035, uTime * 0.05); p = mod(p - cameraPosition + 13.0, 26.0) - 13.0; float d = length(p); vA = smoothstep(13.0, 6.0, d) * smoothstep(0.5, 2.0, d); gl_Position = projectionMatrix * viewMatrix * vec4(p + cameraPosition, 1.0); gl_PointSize = max(1.0, uSize * (0.6 + position.x) / max(d, 0.5)); }',
  fragmentShader: `uniform vec3 uColor; varying float vA; void main() { float r = length(gl_PointCoord - 0.5); if (r > 0.5) discard; gl_FragColor = vec4(uColor, vA * 0.5 * smoothstep(0.5, 0.1, r));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`,
};
const SHAFTS = {
  vertexShader: 'varying vec2 vUv; varying float vD; void main() { vUv = uv; vec4 mv = modelViewMatrix * instanceMatrix * vec4(position, 1.0); vD = -mv.z; gl_Position = projectionMatrix * mv; }',
  fragmentShader: 'uniform vec3 uColor; uniform float uTime; varying vec2 vUv; varying float vD; void main() { float w = sin(vUv.x * 3.14159); float f = 0.55 + 0.45 * sin(uTime * 0.5 + vUv.x * 11.0) * sin(uTime * 0.31 + vUv.x * 5.0 + 1.7); float a = w * w * f * smoothstep(0.0, 0.75, vUv.y) * smoothstep(3.0, 14.0, vD) * smoothstep(120.0, 40.0, vD); gl_FragColor = vec4(uColor * a, 1.0); }',
};

export function createSeabed({ applySet, detail, pixelRatio }) {
  const group = new THREE.Group();
  group.name = 'seabed';
  const sand = new THREE.MeshStandardMaterial({ name: 'Seabed', vertexColors: true, roughness: 1, metalness: 0 });
  applySet(sand, 'ground', { tint: false, normalScale: 1.4 }, 1);
  sand.metalnessMap = null;
  sand.color.set(0xb4bcc4);
  sand.userData.noGrowth = true;
  const bed = new THREE.Mesh(bedGeometry(170, [44, 80, 130][detail]), sand);
  bed.receiveShadow = true;
  group.add(bed);

  const stoneMat = new THREE.MeshStandardMaterial({ name: 'Seabed_Stone', color: 0x625f5c, roughness: 0.95, metalness: 0 });
  stoneMat.userData.noGrowth = true;
  const count = [40, 110, 220][detail], stones = new THREE.InstancedMesh(stoneGeometry(), stoneMat, count);
  const rand = seeded(77), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), c = new THREE.Color();
  for (let i = 0; i < count; i++) {
    const a = rand() * Math.PI * 2, r = 12 + 120 * rand() ** 0.8, x = Math.cos(a) * r, z = Math.sin(a) * r, s = 0.12 + rand() ** 4 * 1.1;
    m.compose(new THREE.Vector3(x, seabedAt(x, z) + s * 0.12, z), q.setFromAxisAngle(up, rand() * 6.3), new THREE.Vector3(s * (0.8 + rand() * 0.6), s, s));
    stones.setMatrixAt(i, m);
    stones.setColorAt(i, c.setScalar(0.6 + rand() * 0.7));
  }
  group.add(stones);

  const tint = { uColor: { value: new THREE.Color() }, uTime: { value: 0 } };
  if (detail) {
    const n = detail > 1 ? 900 : 420, pos = new Float32Array(n * 3).map(() => rand());
    const g = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const dust = new THREE.Points(g, new THREE.ShaderMaterial({ ...PARTICLES, uniforms: { ...tint, uSize: { value: 34 * pixelRatio } }, transparent: true, depthWrite: false }));
    dust.frustumCulled = false;
    dust.renderOrder = 3;
    group.add(dust);
    const shafts = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).translate(0, -0.5, 0), new THREE.ShaderMaterial({ ...SHAFTS, uniforms: tint, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }), detail > 1 ? 26 : 14);
    const lean = new THREE.Quaternion().setFromUnitVectors(up, new THREE.Vector3(-0.3, 0.9, 0.3).normalize());
    for (let i = 0; i < shafts.count; i++) {
      const a = i * 2.4, r = 10 + 62 * Math.sqrt((i + 0.5) / shafts.count);
      m.compose(new THREE.Vector3(Math.cos(a) * r, SEA_LEVEL - 0.4, Math.sin(a) * r), q.setFromAxisAngle(up, i * 1.9).premultiply(lean), new THREE.Vector3(5 + rand() * 9, 26 + rand() * 18, 1));
      shafts.setMatrixAt(i, m);
    }
    shafts.frustumCulled = false;
    shafts.renderOrder = 2;
    group.add(shafts);
  }
  return {
    group,
    update(t) { tint.uTime.value = t % 2000; },
    applyTime(light) { tint.uColor.value.copy(light).multiplyScalar(0.05); },
  };
}
