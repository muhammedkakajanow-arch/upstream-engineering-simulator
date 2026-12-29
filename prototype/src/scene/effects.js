// Living-site effects (ROADMAP 1b.3 / 1b.4): exhaust smoke, dust, lamp glow, obstruction lights,
// the water pit surface and the windsock. Purely visual, driven by real time, no simulation.
import * as THREE from 'three';

/**
 * Soft puffs in one instanced draw call, moved entirely on the GPU.
 * sources: [{ pos: [x, y, z], rate?, size?, rise?, kind? }]; kind 0 smoke, 1 dust.
 */
export function createSmoke(sources, puffs = 12) {
  const n = sources.length * puffs;
  const quad = new THREE.PlaneGeometry(1, 1);
  const g = new THREE.InstancedBufferGeometry();
  g.index = quad.index;
  g.setAttribute('position', quad.attributes.position);
  g.setAttribute('uv', quad.attributes.uv);
  const src = new Float32Array(n * 3), par = new Float32Array(n * 4), power = new Float32Array(n);
  sources.forEach((s, i) => {
    for (let k = 0; k < puffs; k++) {
      const j = i * puffs + k;
      src.set(s.pos, j * 3);
      par.set([(k + (i * 0.37) % 1) / puffs, s.size || 1, s.rise || 1, ((i * 7 + k * 13) % 17) / 17], j * 4);
      power[j] = 1;
    }
  });
  const srcA = new THREE.InstancedBufferAttribute(src, 3);
  const powA = new THREE.InstancedBufferAttribute(power, 1);
  g.setAttribute('src', srcA);
  g.setAttribute('par', new THREE.InstancedBufferAttribute(par, 4));
  g.setAttribute('power', powA);
  g.instanceCount = n;
  const u = { time: { value: 0 }, color: { value: new THREE.Color(0.4, 0.4, 0.4) }, wind: { value: new THREE.Vector3(1.5, 0, -0.7) }, opacity: { value: 0.5 } };
  const mat = new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false,
    vertexShader: `
      attribute vec3 src; attribute vec4 par; attribute float power;
      uniform float time; uniform vec3 wind;
      varying vec2 vUv; varying float vA; varying float vS;
      void main() {
        float t = fract(par.x + time * 0.13);
        float age = t * 7.7;
        vec3 c = src + vec3(0.0, (1.0 - exp(-age * 0.55)) * 5.2 * par.z, 0.0) + wind * age * (0.35 + 0.65 * t);
        c.x += sin(par.w * 40.0 + age) * 0.25 * t; c.z += cos(par.w * 57.0 + age * 0.9) * 0.25 * t;
        float s = par.y * (1.1 + 5.0 * t);
        float r = par.w * 6.283 + time * 0.12;
        vec2 q = mat2(cos(r), -sin(r), sin(r), cos(r)) * position.xy * s;
        vec4 mv = viewMatrix * vec4(c, 1.0);
        mv.xy += q;
        gl_Position = projectionMatrix * mv;
        vUv = uv;
        vS = par.w * 91.0;
        vA = power * smoothstep(0.0, 0.07, t) * pow(1.0 - t, 1.6);
      }`,
    fragmentShader: `
      uniform vec3 color; uniform float opacity; varying vec2 vUv; varying float vA; varying float vS;
      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        // round puff with a cloudy edge, different for every puff
        float n = sin(p.x * 5.1 + vS) * sin(p.y * 4.3 - vS * 1.7) + 0.5 * sin(p.x * 9.7 - vS * 2.3) * sin(p.y * 8.9 + vS);
        float a = smoothstep(1.0, 0.0, length(p) * (1.08 + 0.16 * n));
        a *= a;
        gl_FragColor = vec4(color, a * vA * opacity);
        if (gl_FragColor.a < 0.004) discard;
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const born = new Float32Array(n);
  const mesh = new THREE.Mesh(g, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 5;
  mesh.name = 'smoke';
  return {
    mesh, uniforms: u,
    /** Move one source (for a driving vehicle) and set how strongly it emits, 0..1. */
    setSource(i, pos, strength = 1) {
      for (let k = 0; k < puffs; k++) { srcA.setXYZ(i * puffs + k, pos[0], pos[1], pos[2]); powA.setX(i * puffs + k, strength); }
      srcA.needsUpdate = true;
      powA.needsUpdate = true;
    },
    /** Trail of a moving source: every puff starts where the source is when the puff is born. */
    trail(i, pos, time) {
      for (let k = 0; k < puffs; k++) {
        const j = i * puffs + k;
        const t = (g.attributes.par.getX(j) + time * 0.13) % 1;
        if (t < born[j]) { srcA.setXYZ(j, pos.x, pos.y, pos.z); srcA.needsUpdate = true; }
        born[j] = t;
      }
    },
  };
}

/** Lamp glow and blinking obstruction lights. points: [{ pos, size, color, kind }]; kind 0 lamp (night only), 1 beacon. */
export function createGlow(points) {
  const g = new THREE.BufferGeometry();
  const pos = new Float32Array(points.length * 3), col = new Float32Array(points.length * 3), inf = new Float32Array(points.length * 2);
  points.forEach((p, i) => { pos.set(p.pos, i * 3); col.set(p.color, i * 3); inf.set([p.size, p.kind || 0], i * 2); });
  const posA = new THREE.BufferAttribute(pos, 3);
  g.setAttribute('position', posA);
  g.setAttribute('tint', new THREE.BufferAttribute(col, 3));
  g.setAttribute('inf', new THREE.BufferAttribute(inf, 2));
  const u = { night: { value: 0 }, time: { value: 0 }, scale: { value: 600 } };
  const mat = new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `
      attribute vec3 tint; attribute vec2 inf; uniform float night; uniform float time; uniform float scale;
      varying vec3 vC;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        float blink = smoothstep(0.55, 0.62, fract(time * 0.55)) * (1.0 - smoothstep(0.86, 0.95, fract(time * 0.55)));
        float a = inf.y > 0.5 ? blink * (0.45 + 0.55 * night) : night;
        vC = tint * a;
        gl_Position = projectionMatrix * mv;
        gl_Position.z -= 0.0006 * gl_Position.w;
        gl_PointSize = a > 0.003 ? clamp(inf.x * scale / max(0.1, -mv.z), 3.0, 180.0) : 0.0;
      }`,
    fragmentShader: `
      varying vec3 vC;
      void main() {
        float d = length(gl_PointCoord * 2.0 - 1.0);
        float a = pow(max(0.0, 1.0 - d), 2.6) + 0.9 * smoothstep(0.16, 0.0, d);
        gl_FragColor = vec4(vC * a, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Points(g, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 6;
  mesh.name = 'glow';
  return { mesh, uniforms: u, setPoint(i, p) { posA.setXYZ(i, p[0], p[1], p[2]); posA.needsUpdate = true; } };
}

/**
 * Light in the dusty air under the floodlights (1f.2): soft cones, one instanced draw call.
 * beams: [{ pos, aim: [x, y, z], length, radius, gain }]. Night only; purely visual.
 */
export function createBeams(beams, color = [1, 0.86, 0.66]) {
  const cone = new THREE.CylinderGeometry(0.05, 1, 1, 28, 6, true).translate(0, -0.5, 0); // tip at the lamp, along -y
  const mat = new THREE.ShaderMaterial({
    uniforms: { night: { value: 0 }, color: { value: new THREE.Color(...color) } },
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: `
      attribute float gain; varying vec3 vN; varying vec3 vV; varying float vT; varying float vG;
      void main() {
        vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0);
        vN = mat3(viewMatrix) * normalize(mat3(instanceMatrix) * vec3(normal.x, 0.0, normal.z));
        vec4 mv = viewMatrix * w;
        vV = -mv.xyz; vT = -position.y; vG = gain;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform float night; uniform vec3 color; varying vec3 vN; varying vec3 vV; varying float vT; varying float vG;
      void main() {
        float edge = abs(dot(normalize(vN), normalize(vV)));
        float near = smoothstep(0.6, 3.5, length(vV)); // no wall of light in front of the eyes
        float a = edge * edge * edge * pow(1.0 - vT, 1.7) * smoothstep(0.0, 0.03, vT) * vG * night * near;
        gl_FragColor = vec4(color * a * 0.16, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.InstancedMesh(cone, mat, beams.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), down = new THREE.Vector3(0, -1, 0), d = new THREE.Vector3();
  const gain = new Float32Array(beams.length);
  beams.forEach((b, i) => {
    q.setFromUnitVectors(down, d.fromArray(b.aim).normalize());
    mesh.setMatrixAt(i, m.compose(new THREE.Vector3(...b.pos), q, new THREE.Vector3(b.radius, b.length, b.radius)));
    gain[i] = b.gain || 1;
  });
  cone.setAttribute('gain', new THREE.InstancedBufferAttribute(gain, 1));
  mesh.frustumCulled = false;
  mesh.renderOrder = 6;
  mesh.name = 'beams';
  return { mesh, night(v) { mat.uniforms.night.value = v; mesh.visible = v > 0.02; } };
}

/** normalMap: a texture of its own, it drifts. */
export function createWater(plane, normalMap) {
  const mat = new THREE.MeshStandardMaterial({ color: 0x1b3a3a, roughness: 0.09, metalness: 0.15, envMapIntensity: 1.6 });
  if (normalMap) {
    normalMap.repeat.set(5, 2.4);
    mat.normalMap = normalMap;
    mat.normalScale.set(0.16, 0.16);
  }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(plane.size[0], plane.size[1]), mat);
  m.rotation.x = -Math.PI / 2;
  m.position.set(...plane.centre);
  m.receiveShadow = true;
  m.name = 'water';
  return { mesh: m, update(t) { if (mat.normalMap) mat.normalMap.offset.set(t * 0.006, t * 0.004); } };
}

export function createWindsock(top) {
  const geo = new THREE.CylinderGeometry(0.13, 0.33, 2.3, 12, 10, true);
  geo.rotateZ(-Math.PI / 2);
  geo.translate(1.15, 0, 0); // mouth at the origin, tail along +x
  const p = geo.attributes.position;
  const col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const band = Math.floor((p.getX(i) / 2.3) * 4.999) % 2 === 0; col.set(band ? [0.8, 0.13, 0.02] : [0.85, 0.85, 0.82], i * 3); }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const base = p.array.slice();
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide }));
  mesh.position.set(...top);
  mesh.rotation.y = 0.44; // along the smoke wind
  mesh.castShadow = true;
  mesh.name = 'windsock';
  return {
    mesh,
    update(t) {
      for (let i = 0; i < p.count; i++) {
        const x = base[i * 3], k = x / 2.3;
        p.setY(i, base[i * 3 + 1] - k * k * (0.55 + 0.2 * Math.sin(t * 1.3)) + Math.sin(t * 5 - x * 3.2) * 0.07 * k);
        p.setZ(i, base[i * 3 + 2] + Math.sin(t * 3.4 - x * 2.4) * 0.11 * k);
      }
      p.needsUpdate = true;
    },
  };
}
