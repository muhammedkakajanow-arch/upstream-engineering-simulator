// Drops that fall: water out of nozzles, oil out of a leak (ROADMAP 1h.7f). One draw call for all of them; every drop
// is a streak along its way, worked out on the graphics card. Scenery only; ILLUSTRATIVE (Class C).
import * as THREE from 'three';

/**
 * jets: [{ pos, dir: speed at the nozzle in m/s, spread: how much it opens (m/s), floor: height at which a drop ends,
 * kind: number of the group that is switched together, color, size }]; each: drops per jet.
 */
export function createSpray(jets, each = 36) {
  const n = jets.length * each, quad = new THREE.PlaneGeometry(1, 1), g = new THREE.InstancedBufferGeometry();
  g.index = quad.index;
  g.setAttribute('position', quad.attributes.position);
  g.setAttribute('uv', quad.attributes.uv);
  const src = new Float32Array(n * 3), way = new Float32Array(n * 4), par = new Float32Array(n * 4), tint = new Float32Array(n * 3), c = new THREE.Color();
  jets.forEach((j, i) => {
    c.set(j.color);
    for (let k = 0; k < each; k++) {
      const q = i * each + k, a = k * 2.39996 + i, r = Math.sqrt((k + 0.5) / each) * j.spread, [x, y, z] = j.dir;
      const vx = x + Math.cos(a) * r, vz = z + Math.sin(a) * r, fall = Math.max(0.2, j.pos[1] - j.floor);
      src.set(j.pos, q * 3);
      way.set([vx, y, vz, (y + Math.sqrt(y * y + 19.6 * fall)) / 9.8], q * 4); // the last one: how long it falls
      par.set([((k * 7) % each) / each + i * 0.13, j.kind || 0, (k * 0.618) % 1, j.size || 0.012], q * 4);
      tint.set([c.r, c.g, c.b], q * 3);
    }
  });
  g.setAttribute('src', new THREE.InstancedBufferAttribute(src, 3));
  g.setAttribute('way', new THREE.InstancedBufferAttribute(way, 4));
  g.setAttribute('par', new THREE.InstancedBufferAttribute(par, 4));
  g.setAttribute('tint', new THREE.InstancedBufferAttribute(tint, 3));
  g.instanceCount = n;
  const uniforms = { time: { value: 0 }, power: { value: new THREE.Vector2() }, light: { value: 1 } };
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    name: 'Spray', uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `attribute vec3 src; attribute vec4 way; attribute vec4 par; attribute vec3 tint; uniform float time; uniform vec2 power; varying vec2 vUv; varying vec4 vC;
      void main() {
        float p = par.y < 0.5 ? power.x : power.y, u = fract(par.x + time / way.w), t = u * way.w;
        vec3 v = vec3(way.x, way.y - 9.8 * t, way.z), at = src + vec3(way.x, way.y, way.z) * t * (0.55 + 0.45 * p) - vec3(0.0, 4.9 * t * t, 0.0);
        vec4 mv = viewMatrix * modelMatrix * vec4(at, 1.0);
        vec3 d = normalize((viewMatrix * vec4(v, 0.0)).xyz + vec3(1e-4)), s = normalize(cross(d, normalize(mv.xyz)));
        float on = step(par.z + 0.001, p), w = max(par.w, -mv.z * 0.0011);
        mv.xyz += (s * position.x * w + d * position.y * (0.05 + 0.022 * length(v))) * on;
        gl_Position = projectionMatrix * mv;
        vUv = uv;
        vC = vec4(tint, on * smoothstep(0.0, 0.05, u) * smoothstep(1.0, 0.93, u) * par.w / w);
      }`,
    fragmentShader: `uniform float light; varying vec2 vUv; varying vec4 vC;
      void main() {
        float a = vC.a * (1.0 - abs(vUv.x * 2.0 - 1.0)) * smoothstep(0.0, 0.3, vUv.y) * smoothstep(1.0, 0.7, vUv.y) * 0.8;
        if (a < 0.01) discard;
        gl_FragColor = vec4(vC.rgb * light, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  mesh.name = 'spray';
  mesh.frustumCulled = false;
  mesh.renderOrder = 6;
  mesh.visible = false;
  return {
    mesh, uniforms,
    /** How much comes out of the jets of kind 0 and of kind 1, 0..1. */
    set(a, b, clock) { uniforms.power.value.set(a, b); uniforms.time.value = clock; mesh.visible = a > 0.01 || b > 0.01; },
  };
}
