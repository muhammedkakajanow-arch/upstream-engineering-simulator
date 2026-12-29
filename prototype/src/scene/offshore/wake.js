// The foam behind a small boat on its way (ROADMAP 1h.7f2): one sheet that lies on the waves. Drawn only, nothing is calculated.
import * as THREE from 'three';
import { PLATFORM_AT, SEA_LEVEL } from './layout.js';
import { surfaceAt } from './waves.js';

const LONG = 26, WIDE = 9, NX = 26, NZ = 8, BOW = 3.4; // m; cells; how far in front of the middle of the boat it begins

export function createWake() {
  const uniforms = { power: { value: 0 }, time: { value: 0 } }, geometry = new THREE.PlaneGeometry(LONG, WIDE, NX, NZ).rotateX(-Math.PI / 2).translate(BOW - LONG / 2, 0, 0);
  const own = geometry.attributes.position.array.slice(), place = geometry.attributes.position;
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    name: 'Boat_Wake', uniforms, transparent: true, depthWrite: false,
    vertexShader: 'varying vec2 vP; void main() { vP = vec2(1.0 - uv.x, (uv.y - 0.5) * 2.0); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    // vP.x: 0 at the bow .. 1 at the end; two arms that open slowly, and the churned water between them
    fragmentShader: `uniform float power, time; varying vec2 vP;
      float cell(vec2 p) { return fract(sin(dot(floor(p), vec2(127.1, 311.7))) * 43758.5453); }
      float soft(vec2 p) { vec2 f = fract(p), u = f * f * (3.0 - 2.0 * f); p = floor(p); return mix(mix(cell(p), cell(p + vec2(1.0, 0.0)), u.x), mix(cell(p + vec2(0.0, 1.0)), cell(p + vec2(1.0, 1.0)), u.x), u.y); }
      void main() {
        float x = vP.x, y = abs(vP.y), arm = 0.30 + 0.62 * x, n = soft(vec2(x * 30.0 + time * 1.7, vP.y * 8.0)) * 0.6 + soft(vec2(x * 76.0 + time * 3.1, vP.y * 21.0)) * 0.4;
        float edge = smoothstep(0.09 + 0.12 * x, 0.0, abs(y - arm)) * (1.0 - x), mid = smoothstep(0.34, 0.05, y) * smoothstep(0.26, 0.36, x) * (1.0 - x) * 1.1;
        gl_FragColor = vec4(vec3(0.80, 0.86, 0.88), clamp((edge + mid) * smoothstep(0.22, 0.7, n) * power, 0.0, 0.85));
      }`,
  }));
  mesh.name = 'wake';
  mesh.visible = false;
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  return {
    mesh,
    /** power 0..1; x, z: middle of the boat, counted like the platform; yaw: its heading; clock: that of the waves. */
    set(power, x, z, yaw, clock) {
      mesh.visible = power > 0.01;
      if (!mesh.visible) return;
      uniforms.power.value = power;
      uniforms.time.value = clock;
      const c = Math.cos(yaw), s = Math.sin(yaw), a = place.array;
      for (let i = 0; i < a.length; i += 3) {
        a[i] = x + own[i] * c + own[i + 2] * s;
        a[i + 2] = z - own[i] * s + own[i + 2] * c;
        a[i + 1] = SEA_LEVEL + 0.09 + surfaceAt(a[i] + PLATFORM_AT[0], a[i + 2] + PLATFORM_AT[2], clock).y;
      }
      place.needsUpdate = true;
    },
  };
}
