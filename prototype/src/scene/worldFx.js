// Shared shader additions for every lit material of the site (ROADMAP 1b.3 / 1d):
//  - light pools: one top-down map of all floodlights, added at night as diffuse light. It
//    stands in for dozens of real light sources at the cost of one texture read;
//  - near lamps (1f.2): the few floodlights around the viewer shine as real directed lights with
//    highlights, so that steel, wet plates and rivets show their shape at night. They are plain
//    uniforms, so choosing other lamps never compiles a shader again;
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
  fxPoolColor: { value: new THREE.Color(1.0, 0.84, 0.62) },
  fxSelMin: { value: new THREE.Vector3(1, 1, 1) },
  fxSelMax: { value: new THREE.Vector3(-1, -1, -1) },
  fxSelColor: { value: new THREE.Color(0.1, 0.62, 0.95) },
  fxSelAmt: { value: 0 },
  fxPoolMix: { value: 1 }, // how much of the light map is used where near lamps take over
  fxSea: { value: new THREE.Vector2(0, 0) }, // height of the sea; 1 = the camera is under water
  fxShip: { value: new THREE.Vector4(0, -999, 0, 0) }, // floodlights of the supply vessel, xyz world; it lies outside the light map
  fxOther: { value: new THREE.Vector4(0, 0, 0, 0) }, // the installation beside the one that is visited: middle and half size; the light map does not reach it
  fxSky: { value: null }, // how much of the sky each place sees (./daylight.js)
  fxSkyMin: { value: new THREE.Vector3() },
  fxSkyInv: { value: new THREE.Vector3(1, 1, 1) },
  fxSkyAmt: { value: 0 },
  fxRoom: { value: new THREE.Vector3() }, // colour and strength of the lamps in rooms
  fxLampPos: { value: [] }, // xyz world, w intensity (0 = off)
  fxLampAim: { value: [] }, // xyz direction, w 1 = drill floor lamp (does not shine through the floor)
};

let lampSlots = 0;
let sea = false, other = false;
/**
 * At sea (1g.2): materials that are patched from now on carry growth and wet dirt below and just above
 * the water line, and lose their colours with the depth while the camera is under water. Without a sea
 * (null, the land rig) the shaders stay as they are. pair: two installations side by side, see setOther().
 */
export function setSea(level, pair = false) {
  sea = level !== null;
  other = sea && pair;
  setOther(null);
  fxUniforms.fxSea.value.set(sea ? level : 0, 0);
}
/** At night the lamps of the installation that is not visited shine as well, only simpler (1h.9b). area: [x, z, half x, half z], or null. */
export function setOther(area) { fxUniforms.fxOther.value.set(...(area || [0, 0, 0, 0])); }
let daylight = false, blocks = [], here = null;
/** Materials that are patched from now on read the block of daylight (1h.9); off: the shaders stay as they are. */
export function useDaylight(on) {
  daylight = on;
  if (on) return;
  setDaylight(null);
  for (const d of blocks) d.texture.dispose();
  blocks = [];
}
/** d: what readDaylight() gave, with its texture and its place in the world (at); null: every place is in the open. It fades in (stepDaylight). */
export function setDaylight(d) {
  const u = fxUniforms;
  if (d && here === d) return;
  here = d;
  u.fxSky.value = d ? d.texture : null;
  u.fxSkyAmt.value = 0;
  if (!d) return;
  if (!blocks.includes(d)) blocks.push(d);
  u.fxSkyMin.value.fromArray(d.min).add(new THREE.Vector3(...d.at));
  u.fxSkyInv.value.set(1 / (d.nx * d.cell), 1 / (d.ny * d.cell), 1 / (d.nz * d.cell));
}
/** The block of the place that is shown, or null. */
export const daylightHere = () => here;
/** Every picture: wish 0..1 is how much of it shall be seen. */
export function stepDaylight(dt, wish) {
  const u = fxUniforms.fxSkyAmt;
  if (fxUniforms.fxSky.value) u.value = wish > u.value ? Math.min(wish, u.value + dt * 1.5) : Math.max(wish, u.value - dt * 1.5);
}
let lampList = [];
const slots = [];
/** Number of near lamps for this quality tier; must be set before the first material is patched. */
export function setLampSlots(n) {
  lampSlots = n;
  slots.length = 0;
  for (let i = 0; i < n; i++) slots.push({ lamp: -1, w: 0 });
  fxUniforms.fxLampPos.value = Array.from({ length: n }, () => new THREE.Vector4(0, -999, 0, 0));
  fxUniforms.fxLampAim.value = Array.from({ length: n }, () => new THREE.Vector4(0, -1, 0, 0));
}
/** Index of the lamps that matter most around a point (pure; exported for tests). */
export function nearestLamps(lamps, at, n, reach = 34) {
  return lamps.map((l, i) => {
    const d = Math.hypot(l.pos[0] - at[0], (l.pos[1] - at[1]) * 0.8, l.pos[2] - at[2]);
    return { i, d: d / Math.sqrt(l.gain || 1) + (l.level === 'high' && at[1] < 6 ? 14 : 0) };
  }).filter((x) => x.d < reach).sort((a, b) => a.d - b.d).slice(0, n).map((x) => x.i);
}
/**
 * Moves the lamp slots to the lamps around `focus`. far 0..1: 1 = the camera looks from far away,
 * where the light map alone is enough. A lamp fades out before its slot is given to another one.
 */
export function updateLamps(focus, far, dt) {
  fxUniforms.fxPoolMix.value = lampSlots ? 0.45 + 0.55 * far : 1;
  if (!lampSlots) return;
  const want = fxUniforms.fxNight.value > 0 && far < 1 ? nearestLamps(lampList, focus, lampSlots) : [];
  const free = want.filter((i) => !slots.some((s) => s.lamp === i));
  const step = Math.min(1, dt * 2.5);
  slots.forEach((s, k) => {
    const keep = want.includes(s.lamp);
    if (!keep && s.w <= 0.01 && free.length) { s.lamp = free.shift(); s.w = 0; }
    s.w += ((want.includes(s.lamp) ? 1 : 0) - s.w) * step;
    const l = lampList[s.lamp];
    if (!l) { fxUniforms.fxLampPos.value[k].w = 0; return; }
    const h = Math.max(1.2, l.pos[1] - (l.level === 'high' ? 7 : 0));
    fxUniforms.fxLampPos.value[k].set(l.pos[0], l.pos[1], l.pos[2], (l.gain || 1) * h * h * 1.7 * s.w * (1 - far));
    const a = l.aim || [0, -1, 0], n = Math.hypot(...a) || 1;
    fxUniforms.fxLampAim.value[k].set(a[0] / n, a[1] / n, a[2] / n, l.level === 'high' ? 1 : 0);
  });
}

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
uniform float fxPoolMix;
#if FX_LAMPS > 0
uniform vec4 fxLampPos[FX_LAMPS];
uniform vec4 fxLampAim[FX_LAMPS];
#endif
`;
const FRAG_GROWTH = `
  {
    float fxN = 0.5 + 0.25 * sin(vFxPos.x * 5.1 + sin(vFxPos.y * 3.7) * 1.7) + 0.25 * sin(vFxPos.z * 5.9 + vFxPos.y * 4.3 + sin(vFxPos.x * 2.3));
    float fxW = fxSea.x - vFxPos.y;
    float fxWet = smoothstep(-3.4, -1.4, fxW + fxN * 1.4), fxGrow = smoothstep(-1.5, 0.5, fxW + fxN * 0.9);
    diffuseColor.rgb *= 1.0 - 0.4 * fxWet;
    diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.030, 0.042, 0.016), vec3(0.115, 0.098, 0.058), fxN * (0.4 + 0.6 * smoothstep(3.0, 16.0, fxW))), fxGrow * (0.62 + 0.3 * fxN));
  }
`;
// water takes the red out of the light first, then the green (a qualitative stand-in)
const FRAG_DEPTH = 'gl_FragColor.rgb *= mix(vec3(1.0), exp(-max(fxSea.x - vFxPos.y, 0.0) * vec3(0.034, 0.0065, 0.0040)), fxSea.y);';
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
    // R: lamps over the ground or the main deck and in the rooms below it; G: lamps over the drill floor (7 m)
    float fxLow = fxT.r * fxT.r * 4.0 * (1.0 - smoothstep(3.0, 11.0, fxH)) * smoothstep(-19.0, -6.5, fxH);
    float fxHigh = fxT.g * fxT.g * 4.0 * smoothstep(6.2, 6.9, fxH) * (1.0 - smoothstep(9.0, 20.0, fxH));
    // mast floodlights: a soft column of light around the well axis
    float fxR = dot(vFxPos.xz, vFxPos.xz);
    float fxMast = exp(-fxR / 16.0) * smoothstep(7.0, 13.0, fxH) * (1.0 - smoothstep(38.0, 52.0, fxH)) * 0.85;
    float fxWrap = 0.42 + 0.58 * max(fxNn.y, 0.0);
    reflectedLight.indirectDiffuse += fxPoolColor * (fxNight * fxPoolMix * ((fxLow + fxHigh) * fxWrap + fxMast * 0.6)) * BRDF_Lambert(material.diffuseColor);
    #if FX_LAMPS > 0
    for (int i = 0; i < FX_LAMPS; i++) {
      vec4 lp = fxLampPos[i];
      if (lp.w <= 0.0) continue;
      vec3 toL = lp.xyz - vFxPos;
      float d2 = max(dot(toL, toL), 0.6);
      vec3 ld = toL * inversesqrt(d2);
      vec4 la = fxLampAim[i];
      float cone = smoothstep(0.12, 0.72, -dot(ld, la.xyz)) + 0.04;
      float win = clamp(1.0 - d2 * d2 / 2.6e6, 0.0, 1.0);
      float gate = mix(1.0, smoothstep(6.5, 6.95, vFxPos.y), la.w);
      vec3 lv = normalize((viewMatrix * vec4(ld, 0.0)).xyz);
      float nl = clamp(dot(normal, lv), 0.0, 1.0);
      float e = lp.w * cone * win * gate / d2;
      vec3 irr = fxPoolColor * (fxNight * nl * e / (1.0 + e * 0.42)); // eyes and cameras adapt close to a lamp
      reflectedLight.directDiffuse += irr * BRDF_Lambert(material.diffuseColor);
      reflectedLight.directSpecular += irr * BRDF_GGX(lv, normalize(vViewPosition), normal, material);
    }
    #endif
  }
`;

// Light from all around, dimmed by what stands in its way; what is left there comes back from walls and ground and is a
// little warmer. The place is read half a step in front of the surface, outside the thing itself.
const FRAG_DAYLIGHT_READ = `
  vec4 fxS = vec4(1.0, 1.0, 0.0, 0.0);
  vec3 fxUp = normalize(vFxNrm);
  #ifdef DOUBLE_SIDED
    fxUp *= gl_FrontFacing ? 1.0 : -1.0;
  #endif
  float fxK = 0.0;
  if (fxSkyAmt > 0.0) {
    vec3 fxQ = (vFxPos + fxUp * 0.62 - fxSkyMin) * fxSkyInv;
    fxS = texture(fxSky, fxQ.xzy);
    vec2 fxE = smoothstep(vec2(0.0), vec2(0.03), fxQ.xz) * smoothstep(vec2(0.0), vec2(0.03), 1.0 - fxQ.xz);
    fxK = fxSkyAmt * fxE.x * fxE.y * smoothstep(0.0, 0.12, 1.0 - fxQ.y) * smoothstep(-0.25, 0.0, fxQ.y);
  }
  float fxIndoor = smoothstep(0.35, 0.65, fxS.a) * fxK;
  #define FX_INDOOR fxIndoor
`;
// how much sky is above a place at sea, for the wet decks (./weathering.js); inserted later, so it needs its own read order
const FRAG_OPEN_AIR = '#define FX_OPEN_AIR smoothstep(0.45, 0.8, mix(1.0, fxS.r, fxK))\n';
const FRAG_DAYLIGHT = `
  if (fxK > 0.0) {
    float fxV = mix(1.0, 0.24 + 0.76 * mix(fxS.g, fxS.r, max(fxUp.y, 0.0)), fxK);
    vec3 fxTint = mix(vec3(1.05, 0.98, 0.88), vec3(1.0), fxV) * fxV;
    reflectedLight.indirectDiffuse *= fxTint;
    reflectedLight.indirectSpecular *= fxTint;
    reflectedLight.indirectDiffuse += material.diffuseColor * fxRoom * (fxS.b * fxS.b * fxK * (0.80 + 0.20 * fxUp.y));
  }
`;

// one wide light over the cargo deck, and a little light on the walls of the house from its own lamps
const FRAG_SHIP = `
  if (fxNight > 0.0) {
    vec3 fxL = fxShip.xyz - vFxPos;
    float fxD = dot(fxL, fxL), fxN1 = max(dot(normalize(vFxNrm), fxL * inversesqrt(fxD)), 0.0);
    float fxE = 2600.0 * fxN1 / (fxD + 60.0);
    reflectedLight.indirectDiffuse += fxPoolColor * (fxNight * fxShip.w * (2.4 * fxE / (1.0 + fxE * 0.42) + 0.22)) * BRDF_Lambert(material.diffuseColor);
  }
`;

// lamps every few metres under and over the decks of the other installation, without a picture of them
const FRAG_OTHER = `
  if (fxNight > 0.0 && fxOther.z > 0.0) {
    vec2 fxO = abs(vFxPos.xz - fxOther.xy) / fxOther.zw;
    float fxG = (1.0 - smoothstep(0.9, 1.05, max(fxO.x, fxO.y))) * smoothstep(-14.0, -3.0, vFxPos.y) * (1.0 - smoothstep(18.0, 34.0, vFxPos.y));
    float fxP = 0.5 + 0.5 * cos(vFxPos.x * 0.70) * cos(vFxPos.z * 0.62);
    reflectedLight.indirectDiffuse += fxPoolColor * (fxNight * fxG * (0.16 + 0.80 * fxP * fxP) * (0.5 + 0.5 * max(normalize(vFxNrm).y, 0.0))) * BRDF_Lambert(material.diffuseColor);
  }
`;

function after(source, chunk, code) {
  const tag = `#include <${chunk}>`;
  if (!source.includes(tag)) throw new Error('worldFx: shader chunk not found: ' + chunk);
  return source.replace(tag, `${tag}\n${code}`);
}

/** Add the light-pool and selection code to a MeshStandardMaterial shader (exported for tests). */
export function patchWorldFxShader(shader, { growth = true, ship = false } = {}) {
  shader.vertexShader = after(after(shader.vertexShader, 'common', VERT_DECL), 'fog_vertex', VERT_MAIN);
  let f = after(shader.fragmentShader, 'common', `#define FX_LAMPS ${lampSlots}\n${FRAG_DECL}`);
  f = after(f, 'emissivemap_fragment', FRAG_SELECT);
  f = after(f, 'lights_fragment_end', (daylight ? FRAG_DAYLIGHT : '') + (ship ? FRAG_SHIP : '') + (other ? FRAG_OTHER : '') + FRAG_POOL);
  if (daylight) f = after(after(f, 'clipping_planes_fragment', FRAG_DAYLIGHT_READ), 'common', 'uniform mediump sampler3D fxSky;\nuniform vec3 fxSkyMin;\nuniform vec3 fxSkyInv;\nuniform float fxSkyAmt;\nuniform vec3 fxRoom;');
  if (daylight && other) f = after(f, 'clipping_planes_fragment', FRAG_OPEN_AIR);
  if (ship) f = after(f, 'common', 'uniform vec4 fxShip;');
  if (other) f = after(f, 'common', 'uniform vec4 fxOther;');
  if (sea) {
    f = after(f, 'common', 'uniform vec2 fxSea;');
    if (growth) f = after(f, daylight ? 'alphamap_fragment' : 'color_fragment', FRAG_GROWTH);
    f = after(f, 'opaque_fragment', FRAG_DEPTH);
  }
  shader.fragmentShader = f;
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
    patchWorldFxShader(shader, { growth: !material.userData.noGrowth, ship: Boolean(material.userData.ship) });
  };
  const kind = (sea ? (material.userData.noGrowth ? 'sea|bare|' : 'sea|') : '') + (material.userData.ship ? 'ship|' : '') + (other ? 'pair|' : '') + (daylight ? 'day|' : '');
  material.customProgramCacheKey = () => 'fx|' + kind + (own ? prevKey() : material.userData.fxKey || '');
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

/** No lamps: the light of an environment that is left must not fall into the next one. */
export function clearPools() {
  lampList = [];
  for (const s of slots) { s.lamp = -1; s.w = 0; }
  for (const v of fxUniforms.fxLampPos.value) v.w = 0;
  if (fxUniforms.fxPool.value) fxUniforms.fxPool.value.dispose();
  fxUniforms.fxPool.value = null;
}

export function createPoolTexture(lamps, area = POOL_AREA) {
  lampList = lamps;
  fxUniforms.fxPoolRect.value.set(area.minX, area.minZ, 1 / (area.maxX - area.minX), 1 / (area.maxZ - area.minZ));
  const m = bakeLightPools(lamps, 192, area);
  const t = new THREE.DataTexture(m.data, m.width, m.height, THREE.RGBAFormat);
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  fxUniforms.fxPool.value = t;
  return t;
}
