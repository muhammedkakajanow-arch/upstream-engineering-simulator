// Shared shader additions for every lit material of the site (ROADMAP 1b.3 / 1d):
//  - light pools: one top-down map of all floodlights, added at night as diffuse light. It
//    stands in for dozens of real light sources at the cost of one texture read;
//  - selection glow: fragments inside one world box light up, so the selected equipment is
//    highlighted on its real shape without extra meshes.
// Works together with the weathering patch (./weathering.js). Presentation only: the light map
// is ILLUSTRATIVE (Class C), not a lighting calculation.
import * as THREE from 'three';

export const POOL_AREA = { minX: -72, minZ: -56, maxX: 72, maxZ: 64 };

export const fxUniforms = {
  fxPool: { value: null },
  fxPoolRect: { value: new THREE.Vector4(POOL_AREA.minX, POOL_AREA.minZ, 1 / (POOL_AREA.maxX - POOL_AREA.minX), 1 / (POOL_AREA.maxZ - POOL_AREA.minZ)) },
  fxNight: { value: 0 },
  fxPoolColor: { value: new THREE.Color(1.0, 0.78, 0.5) },
  fxSelMin: { value: new THREE.Vector3(1, 1, 1) },
  fxSelMax: { value: new THREE.Vector3(-1, -1, -1) },
  fxSelColor: { value: new THREE.Color(0.1, 0.62, 0.95) },
  fxSelAmt: { value: 0 },
};

const VERT_DECL = 'varying vec3 vFxPos;\nvarying vec3 vFxNrm;\n';
const VERT_MAIN = `
  vec4 fxP = vec4(transformed, 1.0);
  vec3 fxN = objectNormal;
  #ifdef USE_INSTANCING
    fxP = instanceMatrix * fxP;
    fxN = mat3(instanceMatrix) * fxN;
  #endif
  vFxPos = (modelMatrix * fxP).xyz;
  vFxNrm = mat3(modelMatrix) * fxN;
`;
const FRAG_DECL = `${VERT_DECL}
uniform sampler2D fxPool;
uniform vec4 fxPoolRect;
uniform float fxNight;
uniform vec3 fxPoolColor;
uniform vec3 fxSelMin;
uniform vec3 fxSelMax;
uniform vec3 fxSelColor;
uniform float fxSelAmt;
`;
const FRAG_SELECT = `
  if (fxSelAmt > 0.0) {
    vec3 fxIn = step(fxSelMin, vFxPos) * step(vFxPos, fxSelMax);
    float fxRim = 1.0 - abs(dot(normal, normalize(vViewPosition)));
    totalEmissiveRadiance += fxSelColor * (fxIn.x * fxIn.y * fxIn.z * fxSelAmt * (0.07 + 0.6 * fxRim * fxRim));
  }
`;
const FRAG_POOL = `
  if (fxNight > 0.0) {
    vec2 fxUv = (vFxPos.xz - fxPoolRect.xy) * fxPoolRect.zw;
    vec4 fxT = texture2D(fxPool, fxUv);
    vec3 fxNn = normalize(vFxNrm);
    float fxH = vFxPos.y;
    // R: lamps over the ground; G: lamps over the drill floor (7 m)
    float fxLow = fxT.r * fxT.r * 4.0 * (1.0 - smoothstep(3.0, 11.0, fxH));
    float fxHigh = fxT.g * fxT.g * 4.0 * smoothstep(6.2, 6.9, fxH) * (1.0 - smoothstep(9.0, 20.0, fxH));
    // mast floodlights: a soft column of light around the well axis
    float fxR = dot(vFxPos.xz, vFxPos.xz);
    float fxMast = exp(-fxR / 16.0) * smoothstep(7.0, 13.0, fxH) * (1.0 - smoothstep(38.0, 52.0, fxH)) * 0.85;
    float fxWrap = 0.42 + 0.58 * max(fxNn.y, 0.0);
    reflectedLight.indirectDiffuse += fxPoolColor * (fxNight * ((fxLow + fxHigh) * fxWrap + fxMast * 0.6)) * BRDF_Lambert(material.diffuseColor);
  }
`;

function after(source, chunk, code) {
  const tag = `#include <${chunk}>`;
  if (!source.includes(tag)) throw new Error('worldFx: shader chunk not found: ' + chunk);
  return source.replace(tag, `${tag}\n${code}`);
}

/** Add the light-pool and selection code to a MeshStandardMaterial shader (exported for tests). */
export function patchWorldFxShader(shader) {
  shader.vertexShader = after(after(shader.vertexShader, 'common', VERT_DECL), 'fog_vertex', VERT_MAIN);
  let f = after(shader.fragmentShader, 'common', FRAG_DECL);
  f = after(f, 'emissivemap_fragment', FRAG_SELECT);
  shader.fragmentShader = after(f, 'lights_fragment_end', FRAG_POOL);
}

/** Patch one material; keeps an earlier onBeforeCompile (weathering) and its cache key. */
export function applyWorldFx(material) {
  if (material.userData.fx || !material.isMeshStandardMaterial) return false;
  material.userData.fx = true;
  const prev = material.onBeforeCompile;
  const prevKey = material.customProgramCacheKey ? material.customProgramCacheKey.bind(material) : () => '';
  const own = Object.prototype.hasOwnProperty.call(material, 'customProgramCacheKey');
  material.onBeforeCompile = (shader, renderer) => {
    if (prev) prev.call(material, shader, renderer);
    Object.assign(shader.uniforms, fxUniforms);
    patchWorldFxShader(shader);
  };
  material.customProgramCacheKey = () => 'fx|' + (own ? prevKey() : material.userData.fxKey || '');
  material.needsUpdate = true;
  return true;
}

export function setSelection(bounds) {
  if (!bounds) { fxUniforms.fxSelMin.value.set(1, 1, 1); fxUniforms.fxSelMax.value.set(-1, -1, -1); return; }
  fxUniforms.fxSelMin.value.fromArray(bounds[0]).subScalar(0.06);
  fxUniforms.fxSelMax.value.fromArray(bounds[1]).addScalar(0.06);
}

/**
 * Top-down light map. lamps: [{ pos: [x, y, z], aim?: [dx, dy, dz], level: 'low' | 'high', gain? }].
 * Returns { data: Uint8Array RGBA, width, height }; R = ground lamps, G = drill-floor lamps,
 * stored as sqrt so that dim areas keep their gradient.
 */
export function bakeLightPools(lamps, width = 192, area = POOL_AREA) {
  const height = Math.round((width * (area.maxZ - area.minZ)) / (area.maxX - area.minX));
  const data = new Uint8Array(width * height * 4);
  const acc = [new Float32Array(width * height), new Float32Array(width * height)];
  for (const l of lamps) {
    const out = acc[l.level === 'high' ? 1 : 0];
    const floor = l.level === 'high' ? 7 : 0;
    const h = Math.max(1.2, l.pos[1] - floor);
    const reach = Math.min(34, h * 4.5 + 6);
    const a = l.aim ? Math.hypot(...l.aim) || 1 : 1;
    const gain = (l.gain || 1) * h * h * 2.6; // about the same brightness under every lamp
    const i0 = Math.max(0, Math.floor(((l.pos[0] - reach - area.minX) / (area.maxX - area.minX)) * width));
    const i1 = Math.min(width - 1, Math.ceil(((l.pos[0] + reach - area.minX) / (area.maxX - area.minX)) * width));
    const j0 = Math.max(0, Math.floor(((l.pos[2] - reach - area.minZ) / (area.maxZ - area.minZ)) * height));
    const j1 = Math.min(height - 1, Math.ceil(((l.pos[2] + reach - area.minZ) / (area.maxZ - area.minZ)) * height));
    for (let j = j0; j <= j1; j++) {
      const z = area.minZ + ((j + 0.5) / height) * (area.maxZ - area.minZ);
      for (let i = i0; i <= i1; i++) {
        const x = area.minX + ((i + 0.5) / width) * (area.maxX - area.minX);
        const dx = x - l.pos[0], dz = z - l.pos[2];
        const d2 = dx * dx + dz * dz + h * h;
        const d = Math.sqrt(d2);
        let v = (gain * (h / d)) / d2;
        if (l.aim) {
          const c = (dx * l.aim[0] - h * l.aim[1] + dz * l.aim[2]) / (d * a);
          v *= c > 0 ? c * c : 0;
        }
        const edge = 1 - Math.min(1, Math.hypot(dx, dz) / reach);
        out[j * width + i] += v * Math.min(1, edge * 2.5);
      }
    }
  }
  for (let k = 0; k < width * height; k++) {
    for (let c = 0; c < 2; c++) {
      const v = acc[c][k];
      data[k * 4 + c] = Math.min(255, Math.round(Math.sqrt((1.9 * v) / (1 + v * 0.8) / 4) * 255));
    }
    data[k * 4 + 3] = 255;
  }
  return { data, width, height };
}

export function createPoolTexture(lamps) {
  const m = bakeLightPools(lamps);
  const t = new THREE.DataTexture(m.data, m.width, m.height, THREE.RGBAFormat);
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  fxUniforms.fxPool.value = t;
  return t;
}
