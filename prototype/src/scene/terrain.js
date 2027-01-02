// Surroundings of the site (ROADMAP 1d.2): desert terrain with hills, the graded pad with
// contact shading and wheel tracks, the access road, shrubs, stones, a power line and the sky.
// Everything is generated in code (seeded, deterministic). ILLUSTRATIVE (Class C) scenery.
import * as THREE from 'three';
import { PROD_PAD, PROD_ROAD, GATHERING, lineDistance } from './productionLayout.js';
import { SERVICE_PAD } from './interventionLayout.js';
import { FIELD_YARD } from './fieldOpsLayout.js';
import { BASE, ROADS as BASE_ROADS, SLABS } from './serviceSiteLayout.js';
import { openGround } from '../nav/navGrid.js';

export const PAD = { minX: -60, maxX: 60, minZ: -44, maxZ: 52 };
// 1i: the production pad beside it, its road and the gathering line (./productionLayout.js)
// centre line of the access road from the gate to the field road, and of the field road (x, z)
export const ACCESS_ROAD = [[4, 50], [4, 62], [3, 84], [10, 112], [30, 138], [62, 152]];
export const FIELD_ROAD = [[-640, 262], [-420, 214], [-240, 172], [-90, 150], [62, 152], [210, 176], [380, 168], [660, 236]];

export function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const hash = (i, j) => {
  let h = Math.imul(i, 374761393) + Math.imul(j, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
const fade = (t) => t * t * (3 - 2 * t);
export function noise2(x, z) {
  const i = Math.floor(x), j = Math.floor(z);
  const u = fade(x - i), v = fade(z - j);
  return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v;
}
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

const roadCurve = (pts) => new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal');
let roadSamples = null;
function roads() {
  if (!roadSamples) {
    roadSamples = [];
    for (const [pts, n] of [[ACCESS_ROAD, 60], [FIELD_ROAD, 220], [PROD_ROAD, 50]]) for (const p of roadCurve(pts).getSpacedPoints(n)) roadSamples.push(p.x, p.z);
  }
  return roadSamples;
}
export function roadDistance(x, z) {
  const r = roads();
  let best = Infinity;
  for (let i = 0; i < r.length; i += 2) {
    const d = (r[i] - x) ** 2 + (r[i + 1] - z) ** 2;
    if (d < best) best = d;
  }
  return Math.sqrt(best);
}

/**
 * Hides the repetition of a ground picture: from some distance the same picture is mixed with a
 * turned, larger copy of itself, and a slow change of brightness runs over it. Two more reads per
 * pixel; the weakest tiers leave it out.
 * mask (1f.2): the weathering mask at three scales lays dark stony crust, pale drifted sand and, on
 * the pad, wet and oily stains over it, so that open ground never looks like one flat colour.
 */
export function patchGroundShader(shader, mask = null, pad = false) {
  const tag = '#include <map_fragment>';
  if (!shader.fragmentShader.includes(tag)) throw new Error('terrain: shader chunk not found');
  if (mask) {
    shader.uniforms.gdMask = { value: mask };
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D gdMask;\nfloat gdStain = 0.0;');
    if (pad) shader.fragmentShader = shader.fragmentShader.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n  roughnessFactor = mix(roughnessFactor, 0.32, gdStain * 0.8);');
  }
  shader.fragmentShader = shader.fragmentShader.replace(tag, `
  #ifdef USE_MAP
    vec4 gdA = texture2D(map, vMapUv);
    vec2 gdUv = mat2(0.8, -0.6, 0.6, 0.8) * vMapUv;
    vec4 gdB = texture2D(map, gdUv * 0.231);
    float gdFar = smoothstep(14.0, 90.0, length(vViewPosition));
    vec4 gdMix = mix(gdA, gdB, 0.25 + 0.45 * gdFar);
    float gdSlow = texture2D(map, gdUv * 0.031).g;
    gdMix.rgb *= 0.78 + 0.62 * gdSlow;
    ${mask ? `
    vec4 gdM1 = texture2D(gdMask, gdUv * 0.0135), gdM2 = texture2D(gdMask, vMapUv.yx * 0.071 + 0.31), gdM3 = texture2D(gdMask, gdUv * 0.43);
    float gdN = gdM1.r * 0.5 + gdM2.g * 0.3 + gdM3.b * 0.2;
    ${pad ? `
    float gdWear = smoothstep(0.44, 0.60, gdN);
    gdMix.rgb *= mix(vec3(0.80, 0.77, 0.73), vec3(1.10, 1.08, 1.04), gdWear);
    gdStain = smoothstep(0.60, 0.68, gdM2.r * 0.62 + gdM3.g * 0.36 + (gdM3.a - 0.5) * 0.2);
    gdMix.rgb *= 1.0 - 0.45 * gdStain;` : `
    float gdCrust = smoothstep(0.45, 0.62, gdN + (gdM3.a - 0.5) * 0.22);
    float gdSand = smoothstep(0.52, 0.36, gdN + (gdM3.g - 0.5) * 0.2);
    gdMix.rgb = mix(gdMix.rgb, vec3(dot(gdMix.rgb, vec3(0.4, 0.4, 0.2))) * vec3(0.78, 0.72, 0.68), gdCrust * 0.6);
    gdMix.rgb = mix(gdMix.rgb, gdMix.rgb * 0.45 + vec3(0.235, 0.185, 0.125), gdSand * 0.45);
    gdMix.rgb *= 0.86 + 0.28 * gdM3.a;`}` : ''}
    diffuseColor *= gdMix;
  #endif`);
}

/** Terrain height in metres; 0 at the pad and along the roads. */
export function terrainHeight(x, z) {
  const dx = Math.max(PAD.minX - x, 0, x - PAD.maxX), dz = Math.max(PAD.minZ - z, 0, z - PAD.maxZ);
  const px = Math.max(PROD_PAD.minX - x, 0, x - PROD_PAD.maxX), pz = Math.max(PROD_PAD.minZ - z, 0, z - PROD_PAD.maxZ);
  const sx = Math.max(SERVICE_PAD.minX - x, 0, x - SERVICE_PAD.maxX), sz = Math.max(SERVICE_PAD.minZ - z, 0, z - SERVICE_PAD.maxZ); // 1j
  const yx = Math.max(FIELD_YARD.minX - x, 0, x - FIELD_YARD.maxX), yz = Math.max(FIELD_YARD.minZ - z, 0, z - FIELD_YARD.maxZ); // 1k
  const bx = Math.max(BASE.minX - x, 0, x - BASE.maxX), bz = Math.max(BASE.minZ - z, 0, z - BASE.maxZ); // 1l
  const away = Math.min(Math.hypot(dx, dz), Math.hypot(px, pz), Math.hypot(sx, sz), Math.hypot(yx, yz), Math.hypot(bx, bz));
  if (away <= 2) return 0;
  const dunes = (noise2(x / 62 + 9.1, z / 48 + 3.7) - 0.42) * 4.6 + (noise2(x / 19, z / 15) - 0.5) * 0.9;
  const R = Math.hypot(x, z);
  const ridge = Math.abs(noise2(x / 210 + 40.3, z / 260 + 11.9) - 0.5) * 2;
  const hills = smooth(430, 900, R) * (24 + 92 * (1 - ridge) ** 2 * (0.55 + noise2(x / 90, z / 90) * 0.6));
  // the flare pit area stays level
  const flare = smooth(16, 34, Math.hypot(x - 108, z + 24));
  const road = smooth(7, 30, roadDistance(x, z));
  return (dunes * smooth(4, 60, away) * flare + hills) * road;
}

function groundGeometry(cells) {
  // square grid with fine cells near the site and coarse ones towards the horizon
  const S = 1050;
  const n = cells + 1;
  const warp = (k) => { const u = (k / cells) * 2 - 1; return Math.sign(u) * (0.12 * Math.abs(u) + 0.88 * Math.abs(u) ** 2.6) * S; };
  const pos = new Float32Array(n * n * 3), uv = new Float32Array(n * n * 2), col = new Float32Array(n * n * 3);
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const k = j * n + i;
      const x = warp(i), z = warp(j) + 4;
      const h = terrainHeight(x, z);
      const inPad = x > PAD.minX - 1 && x < PAD.maxX + 1 && z > PAD.minZ - 1 && z < PAD.maxZ + 1;
      pos.set([x, inPad ? -2.4 : h - 0.03, z], k * 3); // below the pad: leaves room for the pit
      uv.set([x / 5, z / 5], k * 2);
      // large-scale colour variation hides the texture tiling; hills turn greyer and darker
      const v = 0.86 + noise2(x / 34, z / 34) * 0.2 + noise2(x / 140 + 7, z / 140) * 0.14 - 0.1;
      const g = smooth(20, 85, h);
      col.set([v * (1 - 0.3 * g), v * (0.97 - 0.3 * g), v * (0.93 - 0.22 * g)], k * 3);
    }
  }
  const idx = [];
  for (let j = 0; j < cells; j++) for (let i = 0; i < cells; i++) { const a = j * n + i; idx.push(a, a + n, a + 1, a + 1, a + n, a + n + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// skirt of the terrain that joins the pad edge
function apronGeometry() {
  const { minX, maxX, minZ, maxZ } = PAD;
  const ring = [];
  const step = 6;
  const edge = [];
  for (let x = minX; x < maxX; x += step) edge.push([x, minZ, 0, -1]);
  for (let z = minZ; z < maxZ; z += step) edge.push([maxX, z, 1, 0]);
  for (let x = maxX; x > minX; x -= step) edge.push([x, maxZ, 0, 1]);
  for (let z = maxZ; z > minZ; z -= step) edge.push([minX, z, -1, 0]);
  const pos = [], uv = [], col = [], idx = [];
  const n = edge.length;
  edge.forEach(([x, z], k) => {
    const cx = (x - (minX + maxX) / 2), cz = (z - (minZ + maxZ) / 2);
    for (const s of [0, 1, 2, 3]) {
      const f = 1 + [0, 0.05, 0.14, 0.3][s];
      const px = (minX + maxX) / 2 + cx * f, pz = (minZ + maxZ) / 2 + cz * f;
      pos.push(px, s === 0 ? -0.02 : terrainHeight(px, pz) + 0.012, pz);
      uv.push(px / 5, pz / 5);
      const v = 0.86 + noise2(px / 34, pz / 34) * 0.2 + noise2(px / 140 + 7, pz / 140) * 0.14 - 0.1;
      col.push(v, v * 0.97, v * 0.93);
    }
    const a = k * 4, b = ((k + 1) % n) * 4;
    for (let s = 0; s < 3; s++) idx.push(a + s, a + s + 1, b + s, b + s, a + s + 1, b + s + 1);
  });
  void ring;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const nrm = g.attributes.normal;
  if (nrm.getY(0) < 0) { for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; } g.setIndex(idx); g.computeVertexNormals(); }
  return g;
}

/** Flat concrete rectangles just above the gravel, one a little above the other where they overlap; uv in metres / 3. */
function slabGeometry(rects) {
  const pos = [], uv = [], idx = [];
  rects.forEach((r, i) => {
    const y = 0.04 + 0.003 * i, n = pos.length / 3;
    for (const [x, z] of [[r.minX, r.minZ], [r.minX, r.maxZ], [r.maxX, r.maxZ], [r.maxX, r.minZ]]) { pos.push(x, y, z); uv.push(x / 3, z / 3); }
    idx.push(n, n + 1, n + 2, n, n + 2, n + 3);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Gravel of the production pad: a grid with a soft edge that runs out onto the ground. */
function prodPadGeometry(pad = PROD_PAD) {
  const { minX, maxX, minZ, maxZ } = pad, m = 2, step = 2;
  const nx = Math.round((maxX - minX + 2 * m) / step), nz = Math.round((maxZ - minZ + 2 * m) / step);
  const pos = [], uv = [], col = [], idx = [];
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const x = minX - m + i * step, z = minZ - m + j * step;
    const edge = Math.min(i, j, nx - i, nz - j) === 0;
    const v = (0.9 + noise2(x / 9, z / 9) * 0.14) * (edge ? 0.93 : 1);
    pos.push(x, edge ? Math.max(terrainHeight(x, z), 0) - 0.02 : 0.03, z);
    uv.push(x / 4, z / 4);
    col.push(v, v * 0.98, v * 0.95);
    if (i < nx && j < nz) { const a = j * (nx + 1) + i; idx.push(a, a + nx + 1, a + 1, a + 1, a + nx + 1, a + nx + 2); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function roadGeometry(points, width, n) {
  const c = roadCurve(points);
  const pos = [], uv = [], col = [], idx = [];
  const prof = [[-0.5, 0.86], [-0.33, 0.98], [-0.2, 0.82], [0, 1.02], [0.2, 0.82], [0.33, 0.98], [0.5, 0.86]]; // two wheel tracks
  let run = 0;
  let prev = null;
  for (let i = 0; i <= n; i++) {
    const p = c.getPointAt(i / n), t = c.getTangentAt(i / n);
    if (prev) run += p.distanceTo(prev);
    prev = p.clone();
    for (const [s, v] of prof) {
      const x = p.x - t.z * s * width, z = p.z + t.x * s * width;
      const j = 0.94 + noise2(x / 7, z / 7) * 0.12;
      pos.push(x, Math.max(terrainHeight(x, z), 0) + 0.035, z);
      uv.push((s * width) / 4, run / 4);
      col.push(v * j, v * j * 0.98, v * j * 0.95);
    }
    if (i > 0) for (let k = 0; k < prof.length - 1; k++) { const a = (i - 1) * prof.length + k, b = i * prof.length + k; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  if (g.attributes.normal.getY(3) < 0) { for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; } g.setIndex(idx); g.computeVertexNormals(); }
  return g;
}

/** Contact shading (from the navigation grid) and wheel tracks for the pad, one byte per texel. */
export function padShade(grid, tracks = [], w = 480) {
  const W = PAD.maxX - PAD.minX, H = PAD.maxZ - PAD.minZ;
  const h = Math.round((w * H) / W);
  let a = new Float32Array(w * h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) a[j * w + i] = grid && !openGround(grid, PAD.minX + ((i + 0.5) / w) * W, PAD.minZ + ((j + 0.5) / h) * H) ? 1 : 0;
  const blur = (src, r) => {
    const tmp = new Float32Array(w * h), out = new Float32Array(w * h);
    for (let j = 0; j < h; j++) { let s = 0; for (let i = -r; i < w; i++) { if (i + r < w) s += src[j * w + i + r]; if (i - r - 1 >= 0) s -= src[j * w + i - r - 1]; if (i >= 0) tmp[j * w + i] = s / (2 * r + 1); } }
    for (let i = 0; i < w; i++) { let s = 0; for (let j = -r; j < h; j++) { if (j + r < h) s += tmp[(j + r) * w + i]; if (j - r - 1 >= 0) s -= tmp[(j - r - 1) * w + i]; if (j >= 0) out[j * w + i] = s / (2 * r + 1); } }
    return out;
  };
  const near = blur(blur(a, 2), 2);
  const wide = blur(blur(a, 7), 7);
  a = null;
  const track = new Float32Array(w * h);
  for (const pts of tracks) {
    for (const [x, z, s] of pts) {
      const ci = ((x - PAD.minX) / W) * w, cj = ((z - PAD.minZ) / H) * h;
      for (let j = Math.floor(cj - 2); j <= cj + 2; j++) for (let i = Math.floor(ci - 2); i <= ci + 2; i++) {
        if (i < 0 || j < 0 || i >= w || j >= h) continue;
        const d = Math.hypot(i + 0.5 - ci, j + 0.5 - cj);
        track[j * w + i] = Math.max(track[j * w + i], Math.max(0, 1 - d / 1.7) * s);
      }
    }
  }
  const out = new Uint8Array(w * h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const k = j * w + i;
    const x = PAD.minX + (i / w) * W, z = PAD.minZ + (j / h) * H;
    const macro = 0.9 + (noise2(x / 9, z / 9) - 0.5) * 0.16 + (noise2(x / 27 + 5, z / 27) - 0.5) * 0.2;
    const v = macro * (1 - 0.42 * near[k]) * (1 - 0.34 * wide[k]) * (1 - 0.2 * track[k]);
    out[k] = Math.max(0, Math.min(255, Math.round(v * 200)));
  }
  return { data: out, width: w, height: h };
}

function shadeTexture(m) {
  const rgba = new Uint8Array(m.width * m.height * 4);
  for (let i = 0; i < m.data.length; i++) { rgba[i * 4] = rgba[i * 4 + 1] = rgba[i * 4 + 2] = m.data[i]; rgba[i * 4 + 3] = 255; }
  const t = new THREE.DataTexture(rgba, m.width, m.height, THREE.RGBAFormat);
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

function padGeometry(hole) {
  const { minX, maxX, minZ, maxZ } = PAD;
  const e = 0.6;
  const s = new THREE.Shape([new THREE.Vector2(minX - e, minZ - e), new THREE.Vector2(maxX + e, minZ - e), new THREE.Vector2(maxX + e, maxZ + e), new THREE.Vector2(minX - e, maxZ + e)]);
  if (hole) {
    const [x0, z0, x1, z1] = hole;
    s.holes.push(new THREE.Path([new THREE.Vector2(x0, z0), new THREE.Vector2(x0, z1), new THREE.Vector2(x1, z1), new THREE.Vector2(x1, z0)]));
  }
  const g = new THREE.ShapeGeometry(s);
  g.rotateX(Math.PI / 2); // shape (x, y) -> (x, 0, z)
  const idx = g.index.array;
  for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; } // face up
  const p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 4, p.getZ(i) / 4);
  g.computeVertexNormals();
  return g;
}

function shrubGeometry(rand) {
  const pos = [], col = [];
  for (let k = 0; k < 26; k++) {
    const a = rand() * Math.PI * 2, lean = 0.2 + rand() * 1.1, h = 0.3 + rand() * 0.42, w = 0.05 + rand() * 0.06;
    const bx = Math.cos(a) * 0.2 * rand(), bz = Math.sin(a) * 0.2 * rand();
    const tx = bx + Math.cos(a) * lean * h, tz = bz + Math.sin(a) * lean * h;
    const sx = -Math.sin(a) * w, sz = Math.cos(a) * w;
    pos.push(bx - sx, 0, bz - sz, bx + sx, 0, bz + sz, tx, h, tz);
    const c = 0.7 + rand() * 0.5;
    col.push(0.2, 0.16, 0.095, 0.2, 0.16, 0.095, 0.42 * c, 0.4 * c, 0.22 * c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((v, i) => (i % 3 === 1 ? 1 : 0)), 3));
  return g;
}

export function poleGeometry() {
  const parts = [[0.16, 9, 0.16, 0, 4.5, 0], [0.12, 0.14, 2.4, 0, 8.5, 0], [0.08, 0.26, 0.08, 0, 8.7, -1.05], [0.08, 0.26, 0.08, 0, 9.12, 0], [0.08, 0.26, 0.08, 0, 8.7, 1.05]];
  const pos = [], nrm = [], idx = [];
  for (const [w, h, d, x, y, z] of parts) {
    const b = new THREE.BoxGeometry(w, h, d).translate(x, y, z);
    const o = pos.length / 3;
    pos.push(...b.attributes.position.array);
    nrm.push(...b.attributes.normal.array);
    idx.push(...Array.from(b.index.array, (i) => i + o));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setIndex(idx);
  return g;
}

/** The colour of the sky in a direction; the sea mirrors the same sky (./offshore/sea.js). */
export const SKY_GLSL = `
uniform sampler2D map; uniform float hasMap; uniform float gain; uniform vec3 tint; uniform vec3 zenith; uniform vec3 haze; uniform float hazeAmt; uniform float stars; uniform vec3 sunDir; uniform vec3 sunColor;
float h31(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
vec3 skyColor(vec3 d) {
  float up = max(d.y, 0.0);
  vec3 grad = mix(haze, zenith, pow(up, 0.42));
  vec2 uv = vec2(atan(d.z, d.x) * 0.15915494 + 0.5, asin(clamp(d.y, -1.0, 1.0)) * 0.31830989 + 0.5);
  vec3 c = mix(grad, texture2D(map, uv).rgb * gain * tint, hasMap * smoothstep(0.0, 0.22, d.y));
  c += grad * 0.35 * (1.0 - hasMap);
  if (stars > 0.0) {
    vec3 cell = floor(d * 150.0);
    float s = step(0.9955, h31(cell)) * (0.3 + 0.7 * h31(cell + 7.0)) * smoothstep(0.26, 0.02, length(fract(d * 150.0) - 0.5));
    c = mix(c, zenith + haze * (1.0 - up) * 0.5, stars * 0.55) + s * stars * smoothstep(0.06, 0.4, d.y) * vec3(0.75, 0.82, 1.0) * 0.8;
  }
  float sd = max(dot(d, sunDir), 0.0);
  c += sunColor * (pow(sd, 1800.0) * 6.0 + pow(sd, 24.0) * 0.16);
  return mix(c, haze, hazeAmt * (1.0 - smoothstep(-0.01, 0.2, d.y)));
}`;
const SKY_FRAG = `${SKY_GLSL}
varying vec3 vDir;
void main() {
  gl_FragColor = vec4(skyColor(normalize(vDir)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export function createSky() {
  const u = {
    map: { value: null }, hasMap: { value: 0 }, gain: { value: 0.9 }, tint: { value: new THREE.Color(1, 1, 1) }, zenith: { value: new THREE.Color() }, haze: { value: new THREE.Color() },
    hazeAmt: { value: 0.8 }, stars: { value: 0 }, sunDir: { value: new THREE.Vector3(0, 1, 0) }, sunColor: { value: new THREE.Color() },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms: u, side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false,
    vertexShader: 'varying vec3 vDir; void main() { vDir = position; vec4 p = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.0); gl_Position = p.xyww; }',
    fragmentShader: SKY_FRAG,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 20), mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;
  mesh.name = 'sky';
  return { mesh, uniforms: u };
}

/**
 * scenery: 0 none, 1 low, 2 full; mask: weathering mask of the tiers that use it. applySet(material, name, opts, repeat) adds the CC0 texture set.
 * Returns { group, setGrid(grid, tracks), dispose() }.
 */
export function createTerrain({ applySet, scenery = 2, hole = null, mask = null }) {
  const natural = (sh) => patchGroundShader(sh, mask), worked = (sh) => patchGroundShader(sh, mask, true);
  const group = new THREE.Group();
  group.name = 'terrain';
  const std = (extra) => new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, ...extra });

  const groundMat = std({ vertexColors: true });
  applySet(groundMat, 'ground', { tint: false, normalScale: 0.9 }, 1);
  groundMat.metalnessMap = null;
  groundMat.color.set(0xd6cbb9);
  if (scenery > 0) { groundMat.onBeforeCompile = natural; groundMat.userData.fxKey = 'ground'; }
  const ground = new THREE.Mesh(groundGeometry(scenery > 1 ? 120 : scenery > 0 ? 88 : 56), groundMat);
  ground.name = 'ground';
  const apron = new THREE.Mesh(apronGeometry(), groundMat);
  apron.name = 'apron';
  ground.receiveShadow = apron.receiveShadow = true;
  group.add(ground, apron);

  const padMat = std({});
  applySet(padMat, 'pad', { tint: false, normalScale: 1 }, 1);
  padMat.metalnessMap = null;
  padMat.color.set(0xd2ccc0);
  const shade = { value: shadeTexture(padShade(null, [], 32)) };
  const e = 0;
  padMat.onBeforeCompile = (sh) => {
    sh.uniforms.padShade = shade;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vPadUv;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvPadUv = vec2((position.x - ${(PAD.minX - e).toFixed(1)}) / ${(PAD.maxX - PAD.minX).toFixed(1)}, (position.z - ${(PAD.minZ - e).toFixed(1)}) / ${(PAD.maxZ - PAD.minZ).toFixed(1)});`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vPadUv;\nuniform sampler2D padShade;')
      .replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb *= texture2D(padShade, vPadUv).r * 1.275;');
    if (scenery > 0) worked(sh);
  };
  padMat.userData.fxKey = 'pad' + Math.min(1, scenery);
  const pad = new THREE.Mesh(padGeometry(hole), padMat);
  pad.name = 'pad';
  pad.position.y = 0.012;
  pad.receiveShadow = true;
  group.add(pad);

  const roadMat = std({ vertexColors: true });
  applySet(roadMat, 'pad', { tint: false, normalScale: 1 }, 1);
  roadMat.metalnessMap = null;
  roadMat.color.set(0xcabfae);
  if (scenery > 0) { roadMat.onBeforeCompile = worked; roadMat.userData.fxKey = 'road'; }
  for (const [pts, w, n] of [[ACCESS_ROAD, 8.5, 60], [FIELD_ROAD, 9.5, 180], [PROD_ROAD, 7, 50]]) {
    const m = new THREE.Mesh(roadGeometry(pts, w, n), roadMat);
    m.receiveShadow = true;
    m.name = 'road';
    group.add(m);
  }

  // 1i: the gravel of the production pad, the same surface as the roads
  const prod = new THREE.Mesh(prodPadGeometry(), roadMat);
  prod.name = 'prod_pad';
  prod.receiveShadow = true;
  group.add(prod);
  // 1l: the gravel of the well service base, which takes in the service pad (1j) and the crane yard (1k)
  const base = new THREE.Mesh(prodPadGeometry(BASE), roadMat);
  base.name = 'service_base';
  base.receiveShadow = true;
  group.add(base);
  // its concrete roads and slabs
  const concMat = std({});
  applySet(concMat, 'concrete', { tint: false, normalScale: 0.8 }, 1);
  concMat.metalnessMap = null;
  concMat.color.set(0xbdb8ae);
  if (scenery > 0) { concMat.onBeforeCompile = worked; concMat.userData.fxKey = 'conc'; }
  const conc = new THREE.Mesh(slabGeometry([...Object.values(BASE_ROADS), ...Object.values(SLABS)]), concMat);
  conc.name = 'service_concrete';
  conc.receiveShadow = true;
  group.add(conc);

  if (scenery > 0) {
    const rand = seeded(41);
    const free = (x, z) => {
      const out = x < PAD.minX - 5 || x > PAD.maxX + 5 || z < PAD.minZ - 5 || z > PAD.maxZ + 5;
      if (x < PROD_PAD.maxX + 6 && x > PROD_PAD.minX - 6 && z < PROD_PAD.maxZ + 6 && z > PROD_PAD.minZ - 6) return false;
      if (x < SERVICE_PAD.maxX + 6 && x > SERVICE_PAD.minX - 6 && z < SERVICE_PAD.maxZ + 6 && z > SERVICE_PAD.minZ - 6) return false;
      if (x < BASE.maxX + 5 && x > BASE.minX - 5 && z < BASE.maxZ + 5 && z > BASE.minZ - 5) return false;
      if (x < FIELD_YARD.maxX + 6 && x > FIELD_YARD.minX - 6 && z < FIELD_YARD.maxZ + 6 && z > FIELD_YARD.minZ - 6) return false;
      if (lineDistance(GATHERING, x, z) < 5) return false;
      return out && roadDistance(x, z) > 8 && Math.hypot(x - 108, z + 24) > 17 && !(x > 60 && x < 108 && Math.abs(z - (10.6 - ((x - 60) * 32.6) / 44)) < 3);
    };
    const scatter = (geo, mat, count, rMax, size, sink = 0) => {
      const im = new THREE.InstancedMesh(geo, mat, count);
      const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
      let n = 0;
      for (let tries = 0; n < count && tries < count * 8; tries++) {
        const a = rand() * Math.PI * 2, r = 66 + (rMax - 66) * rand() ** 1.7;
        const x = Math.cos(a) * r * 1.1, z = 4 + Math.sin(a) * r;
        if (!free(x, z) || noise2(x / 40 + 3, z / 40) < 0.34) continue;
        const k = size[0] + (size[1] - size[0]) * rand() ** 2;
        p.set(x, terrainHeight(x, z) - sink * k - 0.03, z);
        q.setFromAxisAngle(up, rand() * 6.283);
        s.set(k * (0.8 + rand() * 0.4), k * (0.75 + rand() * 0.5), k * (0.8 + rand() * 0.4));
        im.setMatrixAt(n, m.compose(p, q, s));
        n += 1;
      }
      im.count = n;
      im.computeBoundingSphere();
      group.add(im);
      return im;
    };
    const full = scenery > 1;
    scatter(shrubGeometry(rand), std({ vertexColors: true, side: THREE.DoubleSide }), full ? 1100 : 420, full ? 330 : 210, [0.7, 1.9]).name = 'shrubs';
    scatter(new THREE.IcosahedronGeometry(0.5, 0), std({ color: 0x8b7a63, flatShading: true }), full ? 320 : 120, 260, [0.15, 1.3], 0.2).name = 'stones';
    // power line along the field road
    const curve = roadCurve(FIELD_ROAD);
    const poles = new THREE.InstancedMesh(poleGeometry(), std({ color: 0x5b4a39 }), 26);
    const tops = [];
    const m = new THREE.Matrix4();
    for (let i = 0; i < 26; i++) {
      const t = 0.08 + (0.84 * i) / 25;
      const c = curve.getPointAt(t), tan = curve.getTangentAt(t);
      const x = c.x - tan.z * 16, z = c.z + tan.x * 16, y = terrainHeight(x, z);
      m.makeRotationY(Math.atan2(-tan.z, tan.x)).setPosition(x, y - 0.1, z);
      poles.setMatrixAt(i, m);
      tops.push([-1.05, 0, 1.05].map((o) => new THREE.Vector3(0, o === 0 ? 9.2 : 8.8, o).applyMatrix4(m)));
    }
    poles.computeBoundingSphere();
    poles.name = 'poles';
    const wire = [];
    for (let i = 1; i < tops.length; i++) for (let w = 0; w < 3; w++) {
      const a = tops[i - 1][w], b = tops[i][w];
      let prev = a;
      for (let s = 1; s <= 6; s++) { const t = s / 6; const p = a.clone().lerp(b, t); p.y -= Math.sin(Math.PI * t) * 1.1; wire.push(prev.x, prev.y, prev.z, p.x, p.y, p.z); prev = p; }
    }
    const wg = new THREE.BufferGeometry();
    wg.setAttribute('position', new THREE.Float32BufferAttribute(wire, 3));
    const lines = new THREE.LineSegments(wg, new THREE.LineBasicMaterial({ color: 0x2a2a2a, transparent: true, opacity: 0.55 }));
    group.add(poles, lines);
  }
  return {
    group,
    setGrid(grid, tracks) { shade.value.dispose(); shade.value = shadeTexture(padShade(grid, tracks)); },
    dispose() { shade.value.dispose(); },
  };
}
