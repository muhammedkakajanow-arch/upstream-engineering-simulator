// Rock pictures as one array texture, and the GLSL every geological view shares (ROADMAP 1f.4).
// rgb: colour, a: relief. Layer number = index of the unit in src/geo/model.js.
import * as THREE from 'three';
import { UNITS } from '../../geo/model.js';
import { assetUrl } from '../assets.js';
import { fetchAsset } from '../../core/fetchAsset.js';

export const ATLAS = { cols: 4, rows: 3, files: ['geology/rocks_color.jpg', 'geology/rocks_height.jpg'] };
/** Part of the atlas that shows unit i, for a box with the class `rock-pic` (background-size 400 % 300 %). */
export const swatchAt = (i) => `${((i % ATLAS.cols) / (ATLAS.cols - 1)) * 100}% ${(Math.floor(i / ATLAS.cols) / (ATLAS.rows - 1)) * 100}%`;

async function picture(file) {
  const bytes = await fetchAsset(assetUrl(file));
  return createImageBitmap(new Blob([bytes], { type: 'image/jpeg' }));
}

/** size: pixels per tile (512 or 256). Returns { texture, small }: small = canvas with the whole atlas for panels. */
export async function loadRocks(size = 512, anisotropy = 4) {
  const [color, height] = await Promise.all(ATLAS.files.map(picture));
  const tile = color.width / ATLAS.cols;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const g = canvas.getContext('2d', { willReadFrequently: true });
  const n = UNITS.length, layer = size * size * 4;
  const data = new Uint8Array(layer * n);
  for (let k = 0; k < n; k++) {
    const at = [(k % ATLAS.cols) * tile, Math.floor(k / ATLAS.cols) * tile, tile, tile, 0, 0, size, size];
    g.drawImage(color, ...at);
    data.set(g.getImageData(0, 0, size, size).data, k * layer);
    g.drawImage(height, ...at);
    const h = g.getImageData(0, 0, size, size).data;
    for (let i = 0; i < layer; i += 4) data[k * layer + i + 3] = h[i];
  }
  const small = document.createElement('canvas');
  small.width = 768;
  small.height = 576;
  const sg = small.getContext('2d');
  sg.imageSmoothingQuality = 'high';
  sg.drawImage(color, 0, 0, small.width, small.height);
  color.close();
  height.close();
  const tex = new THREE.DataArrayTexture(data, size, size, n);
  tex.format = THREE.RGBAFormat;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return { texture: tex, small };
}

/** Light for all rock surfaces: one key light from the left above the viewer, a cool fill, sky and ground. */
export const LIGHT_GLSL = /* glsl */`
const vec3 KEY = normalize(vec3(-0.46, 0.52, 0.72));
const vec3 FILL = normalize(vec3(0.75, 0.15, 0.5));
vec3 geoLight(vec3 c, vec3 n, vec3 v, float ao, float gloss) {
  float k = max(dot(n, KEY), 0.0), f = max(dot(n, FILL), 0.0);
  vec3 e = vec3(1.0, 0.95, 0.88) * 2.5 * k * mix(0.6, 1.0, ao) + vec3(0.62, 0.75, 1.0) * 0.42 * f;
  e += mix(vec3(0.36, 0.31, 0.27), vec3(0.62, 0.70, 0.82), n.y * 0.5 + 0.5) * 0.85 * ao;
  float s = pow(max(dot(n, normalize(KEY + v)), 0.0), mix(12.0, 90.0, gloss)) * gloss * 1.4 * k;
  return c * e * 0.47 + vec3(s) * ao;
}
// tilts the normal by the change of the relief over one pixel to the right and one up
vec3 geoTilt(vec3 p, vec3 n, float hx, float hy, float amount) {
  vec3 px = dFdx(p), py = dFdy(p);
  vec3 r1 = cross(py, n), r2 = cross(n, px);
  float det = dot(px, r1);
  return normalize(abs(det) * n - sign(det) * (hx * r1 + hy * r2) * amount);
}`;
export const TAIL_GLSL = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';

/** Studio background: a large sphere with a soft light spot, so that dark rock stands out. */
export function createBackdrop(radius, inner = 0x2d3b48, outer = 0x0b1015) {
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: { a: { value: new THREE.Color(inner) }, b: { value: new THREE.Color(outer) }, size: { value: new THREE.Vector2(1, 1) } },
    vertexShader: 'varying vec4 vP; void main() { vP = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = vP; }',
    fragmentShader: `uniform vec3 a; uniform vec3 b; varying vec4 vP;
      void main() { vec2 q = vP.xy / vP.w; float r = length(q * vec2(0.75, 0.9) - vec2(-0.1, 0.18)); gl_FragColor = vec4(mix(a, b, smoothstep(0.0, 1.25, r)), 1.0);
        gl_FragColor.rgb += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5) - 0.5) / 255.0;\n#include <colorspace_fragment>\n}`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 24, 12), m);
  mesh.name = 'backdrop';
  mesh.renderOrder = -1;
  mesh.frustumCulled = false;
  return mesh;
}
