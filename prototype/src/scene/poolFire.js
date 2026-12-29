// Oil that burns on a deck (ROADMAP 1h.7f): a handful of quads that turn to the camera around their upright middle, one draw
// call, the flames worked out on the graphics card. It lights nothing. Scenery only; ILLUSTRATIVE (Class C): no model of a fire.
import * as THREE from 'three';

/** at: middle of the fire; flames: [{ x, z: place from the middle, w, h: m, phase }]. */
export function createPoolFire(at, flames) {
  const n = flames.length, quad = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), g = new THREE.InstancedBufferGeometry();
  g.index = quad.index;
  g.setAttribute('position', quad.attributes.position);
  g.setAttribute('uv', quad.attributes.uv);
  g.setAttribute('foot', new THREE.InstancedBufferAttribute(new Float32Array(flames.flatMap((f) => [f.x, 0, f.z])), 3));
  g.setAttribute('shape', new THREE.InstancedBufferAttribute(new Float32Array(flames.flatMap((f) => [f.w, f.h, f.phase])), 3));
  g.instanceCount = n;
  const uniforms = { time: { value: 0 }, amount: { value: 0 }, wind: { value: new THREE.Vector3(0.45, 0, -0.22) } };
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    name: 'PoolFire', uniforms, transparent: true, premultipliedAlpha: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `attribute vec3 foot; attribute vec3 shape; uniform float time; uniform float amount; uniform vec3 wind; varying vec2 vUv; varying float vPhase;
      void main() {
        vUv = uv; vPhase = shape.z;
        float k = 0.35 + 0.65 * amount, h = shape.y * k * (0.93 + 0.07 * sin(time * 3.1 + shape.z * 5.0));
        vec3 p = (modelMatrix * vec4(foot * k, 1.0)).xyz, to = cameraPosition - p;
        vec3 side = normalize(vec3(to.z, 0.0, -to.x) + vec3(1e-4));
        p += side * position.x * shape.x * k + vec3(0.0, position.y * h, 0.0) + wind * position.y * position.y * h * (0.5 + 0.14 * sin(time * 1.9 + shape.z));
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: `uniform float time; varying vec2 vUv; varying float vPhase;
      float hash(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 7.13); }
      float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y); }
      void main() {
        float x = vUv.x * 2.0 - 1.0, y = vUv.y, s = vPhase * 17.0;
        float big = noise(vec2(x * 1.7 + s, y * 2.3 - time * 1.9)), small = noise(vec2(x * 4.2 - s, y * 5.0 - time * 3.7)), fine = noise(vec2(x * 9.0 + s, y * 9.0 - time * 5.6));
        x += (big - 0.5) * 1.1 * y;
        float d = 1.25 * (1.0 - abs(x) * (1.0 + 0.9 * y)) * (1.0 - 0.72 * y) + ((big * 0.45 + small * 0.4 + fine * 0.15) - 0.62) * (0.45 + 1.5 * y);
        float a = smoothstep(0.02, 0.42, d) * smoothstep(0.0, 0.08 + 0.12 * abs(x), y) * smoothstep(1.0, 0.8, y);
        if (a < 0.01) discard;
        vec3 c = mix(vec3(0.85, 0.10, 0.012), vec3(1.35, 0.34, 0.035), smoothstep(0.05, 0.45, d));
        c = mix(c, vec3(1.75, 0.78, 0.15), smoothstep(0.5, 1.2, d));
        gl_FragColor = vec4(c * a, a * 0.7);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  mesh.name = 'pool-fire';
  mesh.position.set(...at);
  mesh.frustumCulled = false;
  mesh.renderOrder = 7;
  mesh.visible = false;
  return {
    mesh,
    /** amount: 0..1, how high it burns. */
    set(amount, clock) { uniforms.amount.value = amount; uniforms.time.value = clock; mesh.visible = amount > 0.03; },
  };
}
