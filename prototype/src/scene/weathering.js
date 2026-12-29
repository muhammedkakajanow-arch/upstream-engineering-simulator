// Material weathering (ROADMAP 1b.2): rust patches, paint chips, dirt near walking level,
// vertical oil / water streaks and roughness variation on the painted and steel surfaces.
//
// The mask is generated in code (seeded, deterministic, no third-party asset) and sampled
// in world space, so it needs no extra UVs and works on instanced parts.
// Presentation only and ILLUSTRATIVE (Class C): it says nothing about the condition,
// corrosion or maintenance state of any equipment.
import * as THREE from 'three';

// channel use: R = rust blotches, G = dirt, B = streaks, A = chips / roughness variation
const LATTICE = { r: [8, 16, 32, 128], g: [4, 8, 24, 96], b: [16, 32, 64, 128], a: [32, 64, 128, 256] };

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
    const [o1, o2, o3, o4] = LATTICE[ch].map((cells) => valueNoise(size, cells, rand));
    for (let i = 0; i < size * size; i++) {
      const v = o1[i] * 0.5 + o2[i] * 0.28 + o3[i] * 0.14 + o4[i] * 0.08;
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

const VERT_DECL = 'varying vec3 vWxPos;\nvarying vec3 vWxNrm;\n#ifdef WX_PLATE\nvarying float vWxFace;\n#endif\n';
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
  #ifdef WX_PLATE
    vWxFace = wxFace;
  #endif
`;
const FRAG_DECL = `${VERT_DECL}uniform sampler2D wxMap;\nuniform vec4 wxAmt;\nuniform float wxHold;\nuniform float wxMean;\n`;
// 1f.2: a second, eight times finer read breaks up the edges of every patch, so that rust, chips and
// dirt have crisp, flaky borders at arm's length instead of soft clouds. Dust settles on faces that
// look up; paint is a little bleached by the sun; the drill floor has wet, dark, mirror-like places.
const FRAG_COLOR = `
  vec4 wxSet = wxAmt;
  #ifdef FX_INDOOR
    wxSet *= vec4(0.08, 0.35, 0.12, 0.8) * FX_INDOOR + (1.0 - FX_INDOOR); // nothing rusts and no rain runs down in a room (./worldFx.js)
  #endif
  vec3 wxNn = normalize(vWxNrm);
  vec3 wxAn = abs(wxNn);
  #ifdef FX_INDOOR
    // on round parts the two views of the pattern meet in a crooked line and not in a mirror image (1h.9c)
    vec2 wxUv = wxAn.y > max(wxAn.x, wxAn.z) ? vWxPos.xz : (wxAn.x + 0.5 * abs(fract(vWxPos.y * 0.83) - 0.5) + 0.3 * abs(fract(vWxPos.y * 2.9) - 0.5) - 0.2 > wxAn.z ? vWxPos.zy + vec2(3.7, 1.9) : vWxPos.xy);
  #else
    vec2 wxUv = wxAn.y > max(wxAn.x, wxAn.z) ? vWxPos.xz : (wxAn.x > wxAn.z ? vWxPos.zy : vWxPos.xy);
  #endif
  vec4 wxA = texture2D(wxMap, wxUv * 0.19);
  vec4 wxF = texture2D(wxMap, wxUv.yx * 1.53 + 0.37);
  // streaks: narrow across, long downwards, on upright faces only
  vec4 wxB = texture2D(wxMap, vec2((vWxPos.x + vWxPos.z) * 1.35, vWxPos.y * 0.09));
  float wxR0 = wxA.r + (wxF.r - 0.5) * 0.5 + (wxF.a - 0.5) * 0.22;
  #ifdef WX_PLATE
    // big flat faces (1h.9c). 1: shell plates of steel with welds; 2: panels, and tiles on floor and ceiling, in rooms only.
    // The size of a face comes with the model (markFaces).
    float wxBig = smoothstep(0.30, 0.42, vWxFace);
    vec2 wxAt = wxAn.y > 0.7 ? vWxPos.xz : vec2(wxAn.x > wxAn.z ? vWxPos.z : vWxPos.x, vWxPos.y);
    float wxPx = max(fwidth(wxAt.x), fwidth(wxAt.y)); // meters for each pixel
    #if WX_PLATE == 1
      const float wxHalf = 0.011; vec2 wxGrid = vec2(5.6, 2.3), wxCell = wxAt / wxGrid;
      wxCell.x += 0.5 * mod(floor(wxCell.y), 2.0); // the seams of two rows do not meet
    #else
      const float wxHalf = 0.003; vec2 wxGrid = wxAn.y > 0.7 ? vec2(0.6) : vec2(1.2, 40.0), wxCell = wxAt / wxGrid;
      wxBig *= FX_INDOOR;
    #endif
    vec2 wxTo = (0.5 - abs(fract(wxCell) - 0.5)) * wxGrid; // meters to the next joint
    float wxGap = min(wxTo.x, wxTo.y);
    float wxJoint = (1.0 - smoothstep(wxHalf, wxHalf + 0.004 + wxPx, wxGap)) * min(1.0, 2.5 * wxHalf / (wxHalf + wxPx)) * wxBig;
    vec2 wxNo = floor(wxCell);
    float wxTone = (fract(dot(wxNo * wxNo, vec2(0.3713, 0.6177)) + dot(wxNo, vec2(0.6180, 0.2749))) - 0.5) * wxBig; // no two plates have the same shade
    #if WX_PLATE == 1
      wxR0 += 0.055 * max(0.0, 1.0 - 4.0 * wxGap) * wxBig; // rust begins at the welds
    #endif
  #endif
  float wxRust = smoothstep(0.715, 0.755, wxR0) * wxSet.x;
  float wxHalo = smoothstep(0.64, 0.715, wxR0) * wxSet.x * (1.0 - wxRust);
  float wxChip = smoothstep(0.80, 0.82, wxF.a * 0.62 + wxA.a * 0.48) * wxSet.x;
  // dirt is strongest close to the ground and to the drill floor (7 m)
  float wxH = min(abs(vWxPos.y), abs(vWxPos.y - 7.0));
  float wxLow = 1.0 - smoothstep(0.0, 1.5 + wxA.g, wxH + wxF.g * 0.5);
  float wxDirt = clamp(smoothstep(0.36, 0.74, wxA.g + (wxF.g - 0.5) * 0.45) * (0.25 + 0.55 * wxLow) + 0.35 * wxLow * wxF.b, 0.0, 1.0) * wxSet.y;
  float wxStreak = smoothstep(0.58, 0.72, wxB.b + (wxF.b - 0.5) * 0.18) * wxSet.z * (1.0 - wxAn.y);
  #if defined(WX_PLATE) && WX_PLATE == 1
    wxStreak *= 1.0 - 0.6 * wxBig; // the paint of a hull or a house is kept
  #endif
  float wxDust = max(wxNn.y, 0.0) * smoothstep(0.32, 0.78, wxA.b * 0.6 + wxF.g * 0.5) * wxSet.y * 0.5;
  float wxLum = dot(diffuseColor.rgb, vec3(0.30, 0.59, 0.11));
  #ifdef FX_INDOOR
    float wxShade = 0.45 + 0.55 * smoothstep(0.0, 0.12, wxLum); // dark corners are baked into the colours of the models
  #else
    const float wxShade = 1.0;
  #endif
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(wxLum), 0.05 + 0.13 * wxA.b * wxSet.y);
  float wxVary = 1.0;
  #ifdef FX_INDOOR
    wxVary -= 0.75 * FX_INDOOR;
    #ifdef WX_PLATE
      wxVary *= 1.0 - 0.5 * wxBig;
    #endif
  #endif
  diffuseColor.rgb *= 1.0 + ((wxA.a - 0.5) * 0.16 + (wxF.a - 0.5) * 0.14) * wxVary;
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.72, 0.56, 0.42) + vec3(0.020, 0.010, 0.004), wxHalo * 0.75);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.040, 0.037, 0.034), wxChip * 0.7);
  diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.052, 0.022, 0.011), vec3(0.185, 0.064, 0.020), wxF.g * 1.25 - 0.12) * wxShade, wxRust * 0.93);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.118, 0.088, 0.058) * wxShade, wxDirt * 0.72);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.34, 0.27, 0.19) * wxShade, wxDust * 0.6);
  diffuseColor.rgb *= 1.0 - 0.5 * wxStreak * (1.0 - wxRust);
  #ifdef WX_PLATE
    diffuseColor.rgb *= (1.0 + wxTone * (WX_PLATE == 1 ? 0.08 : 0.02)) * (1.0 - wxJoint * (WX_PLATE == 1 ? 0.30 : 0.34));
  #endif
  float wxWet = 0.0;
  #ifdef WX_WET
    // the working area around the well is washed down again and again
    float wxZone = (1.0 - smoothstep(3.0, 7.5, length(vWxPos.xz * vec2(1.0, 0.8)))) * step(6.5, vWxPos.y) * step(vWxPos.y, 8.0) * wxAn.y;
    float wxW0 = wxA.r * 0.6 + wxA.g * 0.4 + wxZone * 0.12 + (wxF.b - 0.5) * 0.10;
    wxWet = smoothstep(0.585, 0.625, wxW0) * smoothstep(0.02, 0.4, wxZone);
    diffuseColor.rgb *= 1.0 - 0.42 * smoothstep(0.50, 0.61, wxW0) * smoothstep(0.02, 0.4, wxZone); // damp around it
  #endif
  #ifdef FX_OPEN_AIR
    // decks and roofs at sea: spray and rain stand in shallow places wherever nothing is above them (./worldFx.js)
    float wxOut = FX_OPEN_AIR * smoothstep(0.93, 0.985, wxNn.y) * wxHold;
    float wxW1 = wxA.r * 0.5 + wxA.g * 0.5 + (wxF.b - 0.5) * 0.09;
    wxWet = max(wxWet, smoothstep(0.575, 0.612, wxW1) * wxOut);
    diffuseColor.rgb *= 1.0 - 0.34 * smoothstep(0.49, 0.60, wxW1) * wxOut;
  #endif
`;
// walls of rooms are washed, and plates are painted in one go: less of the stains of the paint picture
const FRAG_CLEAN = `
  #ifdef USE_MAP
    if (wxMean > 0.0) {
      #ifdef WX_PLATE
        float wxClean = max(0.55, 0.85 * FX_INDOOR);
      #else
        float wxClean = 0.7 * FX_INDOOR;
      #endif
      diffuseColor.rgb *= mix(1.0, wxMean / max(sampledDiffuseColor.g, 0.05), wxClean);
    }
  #endif
`;
const FRAG_ROUGH = `
  roughnessFactor = clamp(roughnessFactor + (wxA.a - 0.5) * wxSet.w + (wxF.a - 0.5) * wxSet.w * 0.7 + wxRust * 0.45 + wxHalo * 0.15 + wxDirt * 0.3 + wxDust * 0.45 - wxStreak * 0.12, 0.05, 1.0);
  #if defined(WX_PLATE) && WX_PLATE == 1
    roughnessFactor *= 1.0 - 0.34 * wxBig * (1.0 - wxAn.y) * (1.0 - max(wxRust, wxDirt)); // gloss paint
  #endif
  roughnessFactor = mix(roughnessFactor, 0.07, wxWet * 0.93);
`;
const FRAG_METAL = `
  metalnessFactor *= 1.0 - max(wxRust, max(wxDirt, wxDust)) * 0.92;
  metalnessFactor *= 1.0 - 0.6 * wxWet;
`;
// flaked paint and rust are uneven; standing water is flat
const FRAG_NORMAL = `
  normal = normalize(normal + (wxF.rgb - 0.5) * (0.85 * wxRust + 0.3 * wxChip + 0.05));
  #if defined(WX_PLATE) && WX_PLATE == 1
  {
    // between two frames, 0.7 m apart, the plate is drawn in a little, more in some bays than in others; not on floors
    float wxBay = wxAt.x / 0.7, wxB0 = floor(wxBay), wxB1 = 2.0 * (wxBay - wxB0) - 1.0, wxRow = wxCell.y - wxNo.y; // wxB1: -1 to 1 across a bay
    float wxDent = -2.6 * wxB1 * (1.0 - wxB1 * wxB1) * (0.35 + 0.65 * fract(wxB0 * (0.618 + 0.137 * wxNo.y))) * 4.0 * wxRow * (1.0 - wxRow);
    vec3 wxSide = cross(viewMatrix[1].xyz, normal); // along the wall
    normal = normalize(normal + wxSide * (0.062 * wxDent * wxBig * (1.0 - wxAn.y) * (1.0 - smoothstep(0.08, 0.3, wxPx))));
  }
  #endif
  #if defined(WX_WET) || defined(FX_OPEN_AIR)
    normal = normalize(mix(normal, nonPerturbedNormal, wxWet * 0.88));
  #endif
`;

function after(source, chunk, code) {
  const tag = `#include <${chunk}>`;
  if (!source.includes(tag)) throw new Error('weathering: shader chunk not found: ' + chunk);
  return source.replace(tag, `${tag}\n${code}`);
}

/**
 * Tells the shader how big the flat face is that a point lies on, so that joints and welds appear on walls and hulls
 * and not on handrails: attribute wxFace, the shorter side of the face in quarters (1 = 4 m and more).
 */
export function markFaces(geometry) {
  const p = geometry.attributes.position, idx = geometry.index, n = idx ? idx.count : p.count, out = new Uint8Array(p.count);
  const at = (i) => (idx ? idx.getX(i) : i), side = (a, b) => Math.hypot(p.getX(a) - p.getX(b), p.getY(a) - p.getY(b), p.getZ(a) - p.getZ(b));
  for (let i = 0; i < n; i += 3) {
    const v = [at(i), at(i + 1), at(i + 2)], s = [side(v[0], v[1]), side(v[1], v[2]), side(v[2], v[0])], k = Math.min(255, Math.round(Math.min(...s) * 63.75));
    for (const j of v) out[j] = Math.max(out[j], k);
  }
  geometry.setAttribute('wxFace', new THREE.BufferAttribute(out, 1, true));
  return geometry;
}

/**
 * Gives the named parts of a model a material of their own that draws plates (1) or, in rooms, panels (2).
 * plates: { 'quarters': 1 }; `far` stands for all parts far_…, because parts that are joined later (./farParts.js) must be alike.
 */
export function plateParts(root, plates) {
  const made = new Map();
  root.traverse((o) => {
    const part = o.isMesh && o.name.split('__')[0], kind = part && (plates[part] || plates[part.split('_')[0]]);
    if (!kind || !/^(Paint_VC|Site_VC|Room_VC|Paint_White)$/.test(o.material.name)) return;
    const key = kind + o.material.uuid;
    if (!made.has(key)) { const m = o.material.clone(); m.userData = { ...m.userData, plate: kind }; made.set(key, m); }
    o.material = made.get(key);
    markFaces(o.geometry);
  });
}

/** Add the weathering code to a MeshStandardMaterial shader (exported for tests). */
export function patchWeatherShader(shader) {
  shader.vertexShader = after(after(shader.vertexShader, 'common', '#ifdef WX_PLATE\nattribute float wxFace;\n#endif\n' + VERT_DECL), 'fog_vertex', VERT_MAIN);
  let f = after(shader.fragmentShader, 'common', FRAG_DECL);
  // with the light of 1h.9a (./worldFx.js) the wear lies on top of the colours that come with a model, or rust on a dark hull would be black
  f = after(f, 'map_fragment', `#ifndef FX_INDOOR\n${FRAG_COLOR}#endif`);
  f = after(f, 'color_fragment', `#ifdef FX_INDOOR\n${FRAG_CLEAN}${FRAG_COLOR}#endif`);
  f = after(f, 'roughnessmap_fragment', FRAG_ROUGH);
  f = after(f, 'metalnessmap_fragment', FRAG_METAL);
  shader.fragmentShader = after(f, 'normal_fragment_maps', FRAG_NORMAL);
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
 * otherwise it is fixed to the world. wet: may the drill floor be wet around the well; at the origin of
 * the object if local. Returns false when the material stays clean.
 */
export function applyWeathering(material, texture, { local = false, wet: mayBeWet = !local } = {}) {
  const amt = weatherRuleFor(material.name) || (material.userData.plate ? [0, 0.05, 0, 0.1] : null);
  if (!amt) return false;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.wxMap = { value: texture };
    shader.uniforms.wxAmt = { value: new THREE.Vector4(...amt) };
    shader.uniforms.wxHold = { value: material.name === 'Grating' ? 0 : 1 }; // water falls through a grating
    shader.uniforms.wxMean = { value: /^Paint_/.test(material.name) ? 0.778 : 0 }; // brightness of assets/textures/paint_diff.jpg as a whole
    patchWeatherShader(shader);
  };
  const wet = /^Floor_Plate/.test(material.name) && mayBeWet;
  const plate = material.userData.plate || 0;
  if (local || wet || plate) material.defines = { ...(material.defines || {}), ...(local ? { WX_LOCAL: '' } : {}), ...(wet ? { WX_WET: '' } : {}), ...(plate ? { WX_PLATE: plate } : {}) };
  const key = (local ? (wet ? 'wx-local-wet' : 'wx-local') : wet ? 'wx-wet' : 'wx-world') + (plate ? '-plate' + plate : '');
  material.customProgramCacheKey = () => key;
  material.needsUpdate = true;
  return true;
}
