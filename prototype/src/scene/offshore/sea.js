// The surface of the sea (ROADMAP 1g.2): real waves near the viewer, ripples from a picture computed
// here, the same sky mirrored in it, foam on crests and around everything that stands in the water,
// shadows of the installation, and the surface seen from below. One mesh, one draw call; the waves
// come from ./waves.js. ILLUSTRATIVE (Class C) scenery, no hydrodynamics.
import * as THREE from 'three';
import { noise2, SKY_GLSL } from '../terrain.js';
import { WAVE_GLSL, phasesAt } from './waves.js';
import { VESSEL_HULL } from './layout.js';

const RADIUS = 2100; // m; from there on the haze of the horizon hides everything

/** Ripples: slope in R and G, two foam patterns in B and A (seeded, repeats without a seam). */
export function rippleData(n = 256) {
  const h = new Float32Array(n * n), data = new Uint8Array(n * n * 4), waves = [];
  for (let k = 0; k < 30; k++) {
    const kx = Math.round((noise2(k * 1.7, 3.1) - 0.5) * 36), kz = Math.round((noise2(k * 2.3, 9.4) - 0.35) * 32);
    if (kx || kz) waves.push([kx, kz, noise2(k * 3.9, 5.2) * 6.283, 1 / Math.hypot(kx, kz) ** 1.05]);
  }
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    let v = 0;
    for (const [kx, kz, p, a] of waves) v += Math.sin(((i * kx + j * kz) / n) * 6.28318 + p) * a;
    h[j * n + i] = v;
  }
  // cell noise that wraps: the web of bubbles that foam leaves behind
  const cells = (c, x, y, seed) => {
    let a = 9, b = 9;
    const cx = Math.floor(x * c), cy = Math.floor(y * c);
    for (let q = -1; q <= 1; q++) for (let p = -1; p <= 1; p++) {
      const ix = (cx + p + c) % c, iy = (cy + q + c) % c;
      const d = Math.hypot(cx + p + noise2(ix * 7.13 + seed, iy * 3.77) - x * c, cy + q + noise2(ix * 2.91, iy * 8.31 + seed) - y * c);
      if (d < a) { b = a; a = d; } else if (d < b) b = d;
    }
    return b - a;
  };
  let steep = 0;
  for (let i = 1; i < n * n; i++) steep = Math.max(steep, Math.abs(h[i] - h[i - 1]));
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const dx = h[j * n + ((i + 1) % n)] - h[j * n + ((i + n - 1) % n)], dz = h[((j + 1) % n) * n + i] - h[((j + n - 1) % n) * n + i];
    // the web is bent by the ripples and torn into patches
    const u = i / n + Math.sin((j / n) * 25.13 + h[j * n + i] * 2) * 0.012, w = j / n + Math.sin((i / n) * 18.85 + h[j * n + i] * 3) * 0.014;
    const web = Math.max(0, 1 - cells(13, u, w, 3) * 3.4) * 0.5 + Math.max(0, 1 - cells(37, u, w, 8) * 2.2) * 0.62 - 0.12 + h[j * n + i] * 0.1;
    data.set([127.5 + (dx / steep) * 62, 127.5 + (dz / steep) * 62, web * 255, 127.5 + h[j * n + i] * 42].map((v) => Math.max(0, Math.min(255, v))), (j * n + i) * 4);
  }
  return data;
}

/** The sky picture made small: tiny ripples blur what the water mirrors, a sharp picture looks like glass. */
function softSky(map, k = 8) {
  const { data, width, height } = map.image, w = width / k, h = height / k, out = new Uint16Array(w * h * 4);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const s = [0, 0, 0];
    for (let q = 0; q < k; q += 2) for (let p = 0; p < k; p += 2) for (let c = 0; c < 3; c++) s[c] += Math.min(8, THREE.DataUtils.fromHalfFloat(data[((j * k + q) * width + i * k + p) * 4 + c]));
    for (let c = 0; c < 3; c++) out[(j * w + i) * 4 + c] = THREE.DataUtils.toHalfFloat((s[c] * 4) / (k * k));
    out[(j * w + i) * 4 + 3] = THREE.DataUtils.toHalfFloat(1);
  }
  const t = new THREE.DataTexture(out, w, h, THREE.RGBAFormat, THREE.HalfFloatType);
  Object.assign(t, { flipY: map.flipY, wrapS: THREE.RepeatWrapping, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter, generateMipmaps: false, needsUpdate: true });
  return t;
}

/** Rings around the middle of the field: dense where the installations stand, wide apart at the horizon. */
export function seaGeometry(rings, spokes, dense = 190) {
  const pos = [0, 0, 0], idx = [];
  const near = Math.round(rings * 0.72);
  for (let r = 1; r <= rings; r++) {
    const R = r <= near ? dense * (r / near) : dense * (RADIUS / dense) ** ((r - near) / (rings - near));
    for (let s = 0; s < spokes; s++) { const a = ((s + (r % 2) * 0.5) / spokes) * Math.PI * 2; pos.push(Math.cos(a) * R, 0, Math.sin(a) * R); }
  }
  const at = (r, s) => 1 + (r - 1) * spokes + (s % spokes);
  for (let s = 0; s < spokes; s++) idx.push(0, at(1, s + 1), at(1, s));
  for (let r = 1; r < rings; r++) for (let s = 0; s < spokes; s++) {
    const a = at(r, s), b = at(r, s + 1), odd = r % 2, c = at(r + 1, s + odd), d = at(r + 1, s + odd + 1);
    if (odd) idx.push(a, b, c, b, d, c); else idx.push(a, b, d, a, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), RADIUS + 5);
  return g;
}

const VERT = `
${WAVE_GLSL}
varying vec2 vRest; varying vec3 vPos; varying float vCrest; varying float vDepth;
#include <common>
#include <shadowmap_pars_vertex>
void main() {
  vec3 rest = (modelMatrix * vec4(position, 1.0)).xyz, offset, n; float crest;
  swell(rest.xz, distance(rest, cameraPosition), offset, n, crest);
  vec4 worldPosition = vec4(rest + offset, 1.0);
  vec4 mvPosition = viewMatrix * worldPosition;
  gl_Position = projectionMatrix * mvPosition;
  vRest = rest.xz; vPos = worldPosition.xyz; vCrest = crest; vDepth = -mvPosition.z;
  vec3 transformedNormal = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
  #include <shadowmap_vertex>
}`;

const f1 = (v) => v.toFixed(2);
const v3 = (v) => `vec3(${v.map(f1).join(', ')})`;
const FRAG = (posts, detail, stands) => `
${WAVE_GLSL}
${SKY_GLSL}
uniform sampler2D uRipple; uniform vec4 uDrift; uniform vec3 uLight; uniform vec3 uFogColor; uniform vec2 uFog; uniform float uUnder; uniform float uTime; uniform float uMoon;
varying vec2 vRest; varying vec3 vPos; varying float vCrest; varying float vDepth;
#include <common>
#include <packing>
#include <lights_pars_begin>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
#define POSTS ${posts.length}
#define MIRROR ${detail > 0 ? 1 : 0}
#define STANDS ${detail > 0 ? stands.length : 0}
uniform vec4 uHull; // vessel: x, z, cos and sin of its heading; far away when there is none
uniform float uHullLight;
vec2 aboard(vec2 p) { return vec2(p.x * uHull.z - p.y * uHull.w, p.x * uHull.w + p.y * uHull.z); }
#if MIRROR
// what a mirrored ray meets of the vessel: distance to a box (middle and half size, heights above the sea), or none
float meets(vec3 o, vec3 d, vec3 c, vec3 s) {
  vec3 a = (c - s - o) / d, b = (c + s - o) / d, lo = min(a, b), hi = max(a, b);
  float n = max(max(lo.x, lo.y), lo.z), e = min(min(hi.x, hi.y), hi.z);
  return e > max(n, 0.0) ? max(n, 0.0) : 1.0e5;
}
#endif
#if POSTS > 0
uniform vec3 post[POSTS];
#endif
#if STANDS > 0
// what stands above the water, as plain boxes: middle, half size, colour and how much of the view it hides
uniform float uStands;
const vec3 standAt[STANDS] = vec3[STANDS](${stands.map((s) => v3(s.at)).join(', ')});
const vec3 standHalf[STANDS] = vec3[STANDS](${stands.map((s) => v3(s.half)).join(', ')});
const vec4 standLook[STANDS] = vec4[STANDS](${stands.map((s) => `vec4(${s.look.map((v) => v.toFixed(3)).join(', ')})`).join(', ')});
// the nearest box on the way of a mirrored ray; the edges are soft, the more so the farther away it is
void mirrored(vec3 o, vec3 d, vec3 c, vec3 s, vec4 look, inout float n, inout vec4 got) {
  vec3 a = (c - s - o) / d, b = (c + s - o) / d, lo = min(a, b), hi = max(a, b);
  float t = max(max(lo.x, lo.y), max(lo.z, 0.0)), e = min(min(hi.x, hi.y), hi.z);
  if (e > t && t < n) { n = t; got = vec4(look.rgb, look.a * smoothstep(0.0, 0.8 + 0.12 * t, e - t)); }
}
#endif
void main() {
  vec3 toEye = cameraPosition - vPos; float dist = length(toEye); vec3 V = toEye / dist;
  // the wind works in fields: darker and lighter ones, waves in groups; far out the crests bend, or a few waves would draw stripes to the horizon
  vec4 wide = texture2D(uRipple, vRest / 410.0 + uDrift.zw * 0.03);
  float gust = wide.a;
  #if STANDS > 0
    vec4 field = texture2D(uRipple, vec2(vRest.x * 0.8 - vRest.y * 0.6, vRest.x * 0.6 + vRest.y * 0.8) / 1370.0 - uDrift.xy * 0.01);
    float far = smoothstep(45.0, 240.0, dist), group = mix(1.0, 0.25 + 0.65 * smoothstep(0.3, 0.7, field.a * 0.6 + gust * 0.4), far);
    vec2 rest = vRest + ((wide.xy - 0.5) * 46.0 + (field.xy - 0.5) * 150.0) * far;
  #else
    vec2 rest = vRest; float far = 0.0, group = 1.0;
  #endif
  vec3 offset, N; float crest;
  swell(rest, dist, offset, N, crest);
  N.xz *= group;
  // ripples at three sizes; the small ones end where a pixel can no longer show them
  vec4 r1 = texture2D(uRipple, vRest / 31.0 + uDrift.xy), r2 = texture2D(uRipple, vRest.yx / 9.7 + uDrift.zw), r3 = texture2D(uRipple, vRest / 2.9 - uDrift.yx * 2.0);
  float fine = 1.0 / (1.0 + dist * 0.045), mid = 1.0 / (1.0 + dist * 0.011);
  vec2 slope = ((r1.xy - 0.5) * 0.34 + (r2.xy - 0.5) * 0.42 * mid + (r3.xy - 0.5) * 0.52 * fine) * mix(0.45, 1.25, gust);
  #if STANDS > 0
    vec4 r0 = texture2D(uRipple, vec2(vRest.x * 0.6 + vRest.y * 0.8, vRest.y * 0.6 - vRest.x * 0.8) / 127.0 - uDrift.zw * 0.3); // a fourth size, turned, for the distance
    slope = mix(slope, slope * 0.7 + (r0.xy - 0.5) * 0.24, far);
  #endif
  N = normalize(N + vec3(-slope.x, 0.0, -slope.y));
  float shade = 1.0;
  #ifdef USE_SHADOWMAP
    shade = getShadowMask();
  #endif
  // foam: thin on the highest crests, thick and moving where the water meets steel
  float web = mix(r2.b, r3.b, 0.45);
  float foam = smoothstep(0.58, 1.0, crest + (r1.a - 0.5) * 1.1) * smoothstep(0.34, 0.8, web + (gust - 0.5) * 0.3) * 0.6 * mid;
  #if STANDS > 0
    // white caps: here and there a crest breaks, more of them where the wind is stronger
    float cap = smoothstep(0.33, 0.70, crest * 0.8 + (r1.a - 0.5) * 0.9 + (field.a - 0.5) * 0.7 + (gust - 0.5) * 0.5);
    foam = max(foam, cap * smoothstep(0.34, 0.76, r1.b * 0.4 + web * 0.7) * 0.62 * (1.0 - smoothstep(260.0, 900.0, dist)));
  #endif
  #if POSTS > 0
  for (int i = 0; i < POSTS; i++) {
    float e = distance(vPos.xz, post[i].xy) - post[i].z;
    float wash = 1.0 - smoothstep(0.0, 1.1 + 0.8 * sin(uTime * 0.9 + float(i) * 2.1 + vPos.x * 0.6), e);
    foam = max(foam, wash * smoothstep(0.10, 0.75, web + wash * 0.45));
  }
  #endif
  vec2 q = aboard(vPos.xz - uHull.xy);
  float bow = clamp((q.x - ${f1(VESSEL_HULL.taper)}) / ${f1(VESSEL_HULL.half - VESSEL_HULL.taper)}, 0.0, 1.0);
  float gap = max(abs(q.y) - ${f1(VESSEL_HULL.beam)} * (1.0 - bow * bow * 0.96), abs(q.x) - ${f1(VESSEL_HULL.half)});
  float churn = 0.0;
  if (gap < 24.0) {
    float wash = 1.0 - smoothstep(-0.2, 0.75 + 0.45 * sin(uTime * 0.8 + vPos.x * 0.35), gap);
    foam = max(foam, wash * smoothstep(0.2, 0.9, web + wash * 0.4) * 0.85);
    // water stirred up by the thrusters that hold the vessel in its place
    vec2 w1 = (q - vec2(${f1(-VESSEL_HULL.half - 5)}, 0.0)) / vec2(15.0, 7.0), w2 = (q - vec2(${f1(VESSEL_HULL.half - 11)}, 8.5)) / vec2(6.0, 5.0);
    churn = max(1.0 - smoothstep(0.05, 1.0, length(w1 + (gust - 0.5) * 0.7)), 0.55 - 0.55 * smoothstep(0.0, 1.0, length(w2 + (gust - 0.5)))) * step(0.0, gap);
    churn *= 0.75 + 0.25 * sin(uTime * 0.5);
    foam = max(foam, churn * smoothstep(0.42, 0.95, web + churn * 0.3) * 0.7);
  }
  vec3 c;
  if (uUnder < 0.5) {
    float nv = max(dot(N, V), 0.02);
    float F = 0.02 + 0.98 * pow(1.0 - nv, 5.0) * mix(1.0, 0.62, smoothstep(60.0, 900.0, dist));
    vec3 R = reflect(-V, N); R.y = abs(R.y) + 0.02 + 0.07 * far; R = normalize(R); // far out one sees the sides of the waves that face the eye
    vec3 mirror = skyColor(R);
    #if MIRROR && STANDS == 0
    if (gap < 70.0) { // the vessel in the water: hull, house and bridge as plain boxes, broken up by the ripples
      vec3 o = vec3(q.x, 0.0, q.y), d = vec3(aboard(R.xz), R.y).xzy;
      float hull = meets(o, d, vec3(-1.0, 1.4, 0.0), vec3(33.0, 1.4, 8.0)), house = min(meets(o, d, vec3(22.0, 7.5, 0.0), vec3(10.0, 5.0, 7.0)), meets(o, d, vec3(19.7, 14.0, 0.0), vec3(5.7, 3.0, 5.9)));
      float bowed = meets(o, d, vec3(22.0, 4.2, 0.0), vec3(12.0, 1.5, 7.2));
      float near = min(min(hull, bowed), house);
      if (near < 9.0e4) mirror = mix(mirror, (house < min(hull, bowed) ? vec3(0.52, 0.53, 0.50) : vec3(0.016, 0.042, 0.060)) * uLight * 0.75 + uHullLight * vec3(0.10, 0.085, 0.06), 0.85);
    }
    #endif
    #if STANDS > 0
    if (uStands > 0.0 && dist < 700.0) {
      float n = 1.0e4; vec4 look = vec4(0.0);
      for (int i = 0; i < STANDS; i++) mirrored(vPos, R, standAt[i], standHalf[i], standLook[i], n, look);
      mirror = mix(mirror, look.rgb * uLight + uHullLight * look.rgb * 0.25, look.a * uStands * (1.0 - smoothstep(30.0, 150.0, n)));
    }
    if (gap < 90.0) { // the vessel: hull, bow and house
      vec3 o = vec3(q.x, 0.0, q.y), d = vec3(aboard(R.xz), R.y).xzy;
      float n = 1.0e4; vec4 look = vec4(0.0);
      const vec4 dark = vec4(0.012, 0.031, 0.045, 0.85), white = vec4(0.39, 0.40, 0.375, 0.85);
      mirrored(o, d, vec3(-1.0, 1.4, 0.0), vec3(33.0, 1.4, 8.0), dark, n, look);
      mirrored(o, d, vec3(22.0, 4.2, 0.0), vec3(12.0, 1.5, 7.2), dark, n, look);
      mirrored(o, d, vec3(22.0, 7.5, 0.0), vec3(10.0, 5.0, 7.0), white, n, look);
      mirrored(o, d, vec3(19.7, 14.0, 0.0), vec3(5.7, 3.0, 5.9), white, n, look);
      mirror = mix(mirror, look.rgb * uLight + uHullLight * vec3(0.10, 0.085, 0.06), look.a);
    }
    #endif
    float low = smoothstep(80.0, 700.0, dist);
    mirror += sunColor * pow(max(dot(R, sunDir), 0.0), mix(420.0, 90.0, low)) * mix(5.0, 1.3, low) * (1.0 + uMoon * 4.0) * shade; // glitter
    mirror += haze * uMoon * 1.6;
    // light that comes back out of the water: bluish green, brighter where a crest is thin
    float thin = clamp(crest * 0.55 + 0.35, 0.0, 1.0);
    vec3 body = mix(vec3(0.0050, 0.0215, 0.0310), vec3(0.0165, 0.0640, 0.0690), thin * thin * 0.55 + (1.0 - nv) * 0.12 + gust * 0.12);
    body = mix(body, vec3(0.030, 0.150, 0.150), churn * 0.7); // full of bubbles
    body *= uLight * mix(0.62, 1.0, shade);
    c = mix(body, mirror * mix(0.75, 1.0, shade), F);
    c = mix(c, vec3(0.62, 0.68, 0.69) * uLight * mix(0.45, 1.0, shade), clamp(foam, 0.0, 0.92));
    c = mix(c, haze, smoothstep(uFog.x, uFog.y, vDepth));
  } else {
    // from below: the whole sky is seen through a round window, outside it the sea mirrors itself
    vec3 M = -N, T = refract(-V, M, 1.333);
    float lit = dot(T, T) > 0.0 ? 1.0 - pow(1.0 - max(dot(M, V), 0.0), 3.0) : 0.0;
    vec3 sky = lit > 0.0 ? skyColor(normalize(T)) : vec3(0.0);
    c = mix(uFogColor * 1.25 + uLight * vec3(0.004, 0.022, 0.026) * (1.0 + r1.a), sky * vec3(0.50, 0.92, 0.95) * 1.15, lit * lit);
    c += uLight * vec3(0.10, 0.16, 0.16) * foam;
  }
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  // like the fog of every other material: after the tone mapping
  if (uUnder > 0.5) gl_FragColor.rgb = mix(gl_FragColor.rgb, linearToOutputTexel(vec4(uFogColor, 1.0)).rgb, smoothstep(uFog.x, uFog.y, vDepth));
}`;

/**
 * posts: [x, z, radius] of everything that stands in the water; sky: uniforms of the sky dome; stands: what is mirrored
 * besides the vessel, [{ at, half, look: [r, g, b, density] }]. With stands the sea also gets its wide fields, white caps
 * and bent crests (1h.9b); the game asks for none of it and keeps its water.
 */
export function createSea({ level, detail, sky, posts = [], stands = [] }) {
  const n = detail ? 256 : 128;
  const ripple = new THREE.DataTexture(rippleData(n), n, n, THREE.RGBAFormat);
  Object.assign(ripple, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, magFilter: THREE.LinearFilter, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true, needsUpdate: true, anisotropy: detail > 1 ? 4 : 1 });
  const own = {
    uRipple: { value: ripple }, uPhase: { value: phasesAt(0) }, uDrift: { value: new THREE.Vector4() }, uTime: { value: 0 }, uLight: { value: new THREE.Color(1, 1, 1) },
    map: { value: null }, post: { value: [] }, uFogColor: { value: new THREE.Color() }, uFog: { value: new THREE.Vector2(120, 1500) }, uUnder: { value: 0 }, uMoon: { value: 0 },
    uHull: { value: new THREE.Vector4(1e4, 1e4, 1, 0) }, uHullLight: { value: 0 }, uStands: { value: 1 },
  };
  const material = new THREE.ShaderMaterial({
    name: 'Sea', vertexShader: VERT, fragmentShader: FRAG(posts, detail, stands), lights: true, side: THREE.DoubleSide,
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.lights), ...sky, ...own },
  });
  const [rings, spokes] = [[34, 72], [62, 128], [96, 200]][detail];
  const mesh = new THREE.Mesh(seaGeometry(rings, spokes), material);
  mesh.name = 'sea';
  mesh.position.y = level;
  mesh.receiveShadow = true;
  const setSky = (map) => { if (own.map.value) own.map.value.dispose(); own.map.value = softSky(map); };
  if (sky.map.value) setSky(sky.map.value);
  /** Another installation: the foam moves to its steel. The list must be as long as the first one. */
  const setPosts = (list) => { if (list.length !== posts.length) throw new Error('sea: ' + posts.length + ' posts expected'); own.post.value = list.map((p) => new THREE.Vector3(...p)); };
  setPosts(posts);
  const group = new THREE.Group();
  group.name = 'sea';
  group.add(mesh);
  return {
    group, setSky, setPosts,
    /** The supply vessel: { x, z, yaw }, or null. */
    setHull(p) { if (p) own.uHull.value.set(p.x, p.z, Math.cos(p.yaw), Math.sin(p.yaw)); else own.uHull.value.set(1e4, 1e4, 1, 0); },
    /** 0 while one of them is on its way. */
    set standing(v) { own.uStands.value = v; },
    update(t) {
      phasesAt(t, own.uPhase.value);
      own.uTime.value = t % 1000;
      own.uDrift.value.set((t * 0.0085) % 1, (t * 0.0050) % 1, (-t * 0.0190) % 1, (t * 0.0120) % 1);
    },
    /** s: state of the time of day; under: the camera is in the water. */
    applyTime(s, under) {
      const sun = Math.max(0, s.sunDir[1]) * s.sunI * 0.62 * (1 - 0.9 * s.stars);
      own.uLight.value.setRGB(...[0, 1, 2].map((i) => s.hemiSky[i] * (0.32 + s.skyGain * 0.85 + s.stars * 1.1) + s.sun[i] * sun));
      own.uMoon.value = s.stars;
      own.uHullLight.value = s.lamps;
      own.uUnder.value = under ? 1 : 0;
      if (!under) own.uFog.value.set(s.fogNear, s.fogFar);
    },
    /** The colour of the water changes with the depth of the camera. */
    applyWater(w) { own.uFogColor.value.copy(w.color); own.uFog.value.set(w.near, w.far); },
  };
}
