// Broken cloud over the platform: one dome drawn behind everything, coloured by the sky of the stage and moved
// slowly by the wind. ILLUSTRATIVE (Class C) scenery.
import * as THREE from 'three';

const VERT = 'varying vec3 vDir; void main() { vDir = position; vec4 p = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.0); gl_Position = p.xyww; }';
const FRAG = `
uniform sampler2D uDetail; uniform float uTime; uniform vec3 zenith; uniform vec3 haze; uniform vec3 sunDir; uniform vec3 sunColor;
varying vec3 vDir;
void main() {
  vec3 d = normalize(vDir);
  if (d.y < 0.015) discard;
  vec2 at = d.xz / (d.y + 0.22), wind = vec2(0.0023, 0.0011) * uTime;
  float n = texture2D(uDetail, at * 0.11 + wind).b * 0.62 + texture2D(uDetail, at * 0.31 + wind * 1.7 + 0.4).b * 0.27 + texture2D(uDetail, at * 0.93 - wind * 0.6).b * 0.11;
  float cover = smoothstep(0.46, 0.74, n), thin = 1.0 - smoothstep(0.55, 0.9, n);
  float near = max(dot(d, sunDir), 0.0);
  vec3 c = mix(zenith, haze, 0.55) * (0.75 + 0.8 * thin) + sunColor * (pow(near, 6.0) * 0.35 + pow(near, 60.0) * 0.8) * thin;
  gl_FragColor = vec4(c, cover * 0.85 * smoothstep(0.015, 0.2, d.y));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/** sky: the uniforms of the sky dome, shared so that the clouds follow the time of day. */
export function createClouds(detail, sky) {
  const { zenith, haze, sunDir, sunColor } = sky;
  const material = new THREE.ShaderMaterial({
    name: 'Realism_Clouds', vertexShader: VERT, fragmentShader: FRAG, side: THREE.BackSide, transparent: true, depthWrite: false, fog: false,
    uniforms: { uDetail: detail, uTime: { value: 0 }, zenith, haze, sunDir, sunColor },
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), material);
  mesh.name = 'realism_clouds';
  mesh.frustumCulled = false;
  mesh.renderOrder = -9;
  mesh.onBeforeRender = () => { material.uniforms.uTime.value = (performance.now() / 1000) % 3000; };
  return mesh;
}
