// Lamps in the damp night air of the sea: around every lamp of the platform the mist itself is lit, a soft glow that
// always faces the eye. One draw for all of them. Places from platform_layout.json (model coordinates of the
// platform). ILLUSTRATIVE (Class C) looks.
import * as THREE from 'three';

/** Kinds of lamp: size of the lit mist in metres, colour, how strong. */
export const GLOWS = {
  lamps: { size: 7.0, colour: [1.0, 0.86, 0.62], power: 0.5 }, // floodlights high up
  lowLamps: { size: 2.6, colour: [1.0, 0.84, 0.6], power: 0.55 },
  highLamps: { size: 2.6, colour: [1.0, 0.84, 0.6], power: 0.55 },
  wallLamps: { size: 1.8, colour: [1.0, 0.72, 0.42], power: 0.6 },
  deckLights: { size: 1.1, colour: [1.0, 0.8, 0.55], power: 0.45 },
};

/** The instances of the glow: centre, size, colour and strength, for every lamp of the layout. */
export function glowsOf(layout) {
  const out = [];
  for (const [key, g] of Object.entries(GLOWS)) {
    for (const p of layout[key] || []) if (Array.isArray(p) && p.length === 3) out.push({ at: p, ...g });
  }
  return out;
}

const vertexShader = /* glsl */ `
  attribute vec3 aAt; attribute vec4 aLook; // colour and strength
  varying vec2 vUv; varying vec4 vLook; varying float vFade;
  void main() {
    vec4 centre = modelViewMatrix * vec4(aAt, 1.0);
    vec2 corner = position.xy;
    float s = instanceMatrix[0][0]; // the size, kept in the scale of the instance
    float far = -centre.z;
    vFade = smoothstep(0.6, 3.0, far) * (1.0 - smoothstep(260.0, 420.0, far));
    centre.xyz += normalize(-centre.xyz) * min(s * 0.5, far * 0.5); // towards the eye: the housing of the lamp does not cut it
    centre.xy += corner * s;
    vUv = corner; vLook = aLook;
    gl_Position = projectionMatrix * centre;
  }`;
const fragmentShader = /* glsl */ `
  uniform float uStrength; varying vec2 vUv; varying vec4 vLook; varying float vFade;
  void main() {
    float r = length(vUv) * 2.0;
    float glow = exp(-r * r * 4.0) * 0.8 + exp(-r * 9.0) * 0.5;
    glow *= 1.0 - smoothstep(0.75, 1.0, r);
    gl_FragColor = vec4(vLook.rgb * glow * vLook.a * uStrength * vFade, 1.0);
  }`;

export function createAir(layout) {
  const list = glowsOf(layout);
  if (!list.length) return null;
  const geometry = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1, 1));
  const at = new Float32Array(list.length * 3), look = new Float32Array(list.length * 4);
  list.forEach((g, i) => { at.set(g.at, i * 3); look.set([...g.colour, g.power], i * 4); });
  geometry.setAttribute('aAt', new THREE.InstancedBufferAttribute(at, 3));
  geometry.setAttribute('aLook', new THREE.InstancedBufferAttribute(look, 4));
  const uniforms = { uStrength: { value: 0 } };
  const material = new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  const mesh = new THREE.InstancedMesh(geometry, material, list.length);
  list.forEach((g, i) => mesh.setMatrixAt(i, new THREE.Matrix4().makeScale(g.size, g.size, g.size)));
  mesh.frustumCulled = false;
  mesh.renderOrder = 5;
  mesh.name = 'realism_air';
  return {
    mesh,
    count: list.length,
    /** night: 0 by day, 1 in the dark; lamps: how bright the lamps of the platform are now; inside: the eye is in the rooms. */
    set({ night, lamps = 1, inside = false }) { uniforms.uStrength.value = inside ? 0 : night * lamps; mesh.visible = uniforms.uStrength.value > 0.01; },
    dispose() { mesh.removeFromParent(); geometry.dispose(); material.dispose(); },
  };
}
