// Material weathering (ROADMAP 1b.2): rust patches, paint chips, dirt near walking level,
// vertical oil / water streaks and roughness variation on the painted and steel surfaces.
//
// The mask is generated in code (seeded, deterministic, no third-party asset) and sampled
// in world space, so it needs no extra UVs and works on instanced parts.
// Presentation only and ILLUSTRATIVE (Class C): it says nothing about the condition,
// corrosion or maintenance state of any equipment.
import * as THREE from 'three';

// channel use: R = rust blotches, G = dirt, B = streaks, A = chips / roughness variation
const LATTICE = { r: [8, 16, 32], g: [4, 8, 24], b: [16, 32, 64], a: [32, 64, 128] };

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// value noise on a lattice that wraps, so the texture tiles without seams
function valueNoise(size, cells, rand) {
  const lat = new Float32Array(cells * cells).map(() => rand());
  const out = new Float32Array(size * size);
  const fade = (t) => t * t * (3 - 2 * t);
  for (let y = 0; y < size; y++) {
    const fy = (y / size) * cells;
    const y0 = Math.floor(fy);
    const ty = fade(fy - y0);
    for (let x = 0; x < size; x++) {
      const fx = (x / size) * cells;
      const x0 = Math.floor(fx);
      const tx = fade(fx - x0);
      const at = (i, j) => lat[(j % cells) * cells + (i % cells)];
      const top = at(x0, y0) * (1 - tx) + at(x0 + 1, y0) * tx;
      const bot = at(x0, y0 + 1) * (1 - tx) + at(x0 + 1, y0 + 1) * tx;
      out[y * size + x] = top * (1 - ty) + bot * ty;
    }
  }
  return out;
}

/** RGBA8 weathering mask, size x size, the same bytes for the same seed. */
export function generateWeatherData(size = 256, seed = 20261222) {
  const rand = mulberry32(seed);
  const data = new Uint8Array(size * size * 4);
  ['r', 'g', 'b', 'a'].forEach((ch, c) => {
    const [o1, o2, o3] = LATTICE[ch].map((cells) => valueNoise(size, cells, rand));
    for (let i = 0; i < size * size; i++) {
      const v = o1[i] * 0.55 + o2[i] * 0.3 + o3[i] * 0.15;
      data[i * 4 + c] = Math.max(0, Math.min(255, Math.round(v * 255)));
    }
  });
  return data;
}

// material name -> strength [rust + chips, dirt, streaks, roughness variation]
const RULES = [
  { test: /^Paint_(Yellow|Red)$/, amt: [0.8, 0.55, 0.55, 0.25] },
  { test: /^Paint_(Green|Grey|Steel|Dark)$/, amt: [1.0, 0.7, 0.8, 0.3] },
  { test: /^Paint_/, amt: [0.55, 0.55, 0.6, 0.25] },
  { test: /^Container_/, amt: [0.6, 0.65, 0.7, 0.2] },
  { test: /^Line_/, amt: [0.6, 0.45, 0.35, 0.25] },
  { test: /^(Floor_Plate|Grating)$/, amt: [0.45, 0.8, 0.0, 0.35] },
  { test: /^Concrete$/, amt: [0.0, 0.7, 0.45, 0.15] },
  { test: /^Site_VC$/, amt: [0.22, 0.5, 0.38, 0.25] }, // site models with vertex colours (1d.2)
];

/** Strengths for a material name, or null when the material stays clean (glass, lamps, chrome...). */
export function weatherRuleFor(name) {
  const rule = RULES.find((r) => r.test.test(name || ''));
  return rule ? rule.amt : null;
}

const VERT_DECL = 'varying vec3 vWxPos;\nvarying vec3 vWxNrm;\n';
const VERT_MAIN = `
  vec4 wxP = vec4(transformed, 1.0);
  vec3 wxN = objectNormal;
  #ifdef USE_INSTANCING
    wxP = instanceMatrix * wxP;
    wxN = mat3(instanceMatrix) * wxN;
  #endif
  #ifndef WX_LOCAL
    wxP = modelMatrix * wxP;
    wxN = mat3(modelMatrix) * wxN;
  #endif
  vWxPos = wxP.xyz;
  vWxNrm = normalize(wxN);
`;
const FRAG_DECL = `${VERT_DECL}uniform sampler2D wxMap;\nuniform vec4 wxAmt;\n`;
const FRAG_COLOR = `
  vec3 wxAn = abs(normalize(vWxNrm));
  vec2 wxUv = wxAn.y > max(wxAn.x, wxAn.z) ? vWxPos.xz : (wxAn.x > wxAn.z ? vWxPos.zy : vWxPos.xy);
  vec4 wxA = texture2D(wxMap, wxUv * 0.19);
  // streaks: narrow across, long downwards, on upright faces only
  vec4 wxB = texture2D(wxMap, vec2((vWxPos.x + vWxPos.z) * 0.55, vWxPos.y * 0.07));
  float wxRust = smoothstep(0.62, 0.77, wxA.r) * wxAmt.x;
  float wxChip = smoothstep(0.73, 0.79, wxA.a) * wxAmt.x;
  // dirt is strongest close to the ground and to the drill floor (7 m)
  float wxH = min(abs(vWxPos.y), abs(vWxPos.y - 7.0));
  float wxDirt = smoothstep(0.30, 0.70, wxA.g) * wxAmt.y * (0.3 + 0.7 * (1.0 - smoothstep(0.0, 2.2, wxH)));
  float wxStreak = smoothstep(0.55, 0.78, wxB.b) * wxAmt.z * (1.0 - wxAn.y);
  diffuseColor.rgb *= 1.0 + (wxA.a - 0.5) * 0.3;
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.045, 0.040, 0.036), wxChip * 0.55);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.150, 0.048, 0.014), wxRust * 0.85);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.150, 0.105, 0.062), wxDirt * 0.75);
  diffuseColor.rgb *= 1.0 - 0.45 * wxStreak;
`;
const FRAG_ROUGH = `
  roughnessFactor = clamp(roughnessFactor + (wxA.a - 0.5) * wxAmt.w + wxRust * 0.35 + wxDirt * 0.3 - wxStreak * 0.2, 0.05, 1.0);
`;
const FRAG_METAL = `
  metalnessFactor *= 1.0 - max(wxRust, wxDirt) * 0.9;
`;

function after(source, chunk, code) {
  const tag = `#include <${chunk}>`;
  if (!source.includes(tag)) throw new Error('weathering: shader chunk not found: ' + chunk);
  return source.replace(tag, `${tag}\n${code}`);
}

/** Add the weathering code to a MeshStandardMaterial shader (exported for tests). */
export function patchWeatherShader(shader) {
  shader.vertexShader = after(after(shader.vertexShader, 'common', VERT_DECL), 'fog_vertex', VERT_MAIN);
  let f = after(shader.fragmentShader, 'common', FRAG_DECL);
  f = after(f, 'map_fragment', FRAG_COLOR);
  f = after(f, 'roughnessmap_fragment', FRAG_ROUGH);
  shader.fragmentShader = after(f, 'metalnessmap_fragment', FRAG_METAL);
}

export function createWeatherTexture(size) {
  const t = new THREE.DataTexture(generateWeatherData(size), size || 256, size || 256, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

/**
 * Weather one material. local = true keeps the pattern fixed to the object (moving parts),
 * otherwise it is fixed to the world. Returns false when the material stays clean.
 */
export function applyWeathering(material, texture, { local = false } = {}) {
  const amt = weatherRuleFor(material.name);
  if (!amt) return false;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.wxMap = { value: texture };
    shader.uniforms.wxAmt = { value: new THREE.Vector4(...amt) };
    patchWeatherShader(shader);
  };
  if (local) material.defines = { ...(material.defines || {}), WX_LOCAL: '' };
  material.customProgramCacheKey = () => (local ? 'wx-local' : 'wx-world');
  material.needsUpdate = true;
  return true;
}
