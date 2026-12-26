// The body of a figure: reads people.bin (tools/people/build.py), mixes the shape of one person and dresses
// it. All people share one mesh, three pictures and one shader; a person is a set of numbers and colours.
// ILLUSTRATIVE (Class C): invented people, no real person. Base mesh: MakeHuman, CC0 1.0 (assets/LICENSES.md).
import * as THREE from 'three';
import { BONES } from './motion.js';

const TYPES = { u1: Uint8Array, i1: Int8Array, u2: Uint16Array, i2: Int16Array };
const WHITE = [1, 1, 1];

export function readPeople(buffer) {
  const view = new DataView(buffer), mark = String.fromCharCode(...new Uint8Array(buffer, 0, 4));
  if (mark !== 'USEP') throw new Error('people: not the file of the figures');
  const n = view.getUint32(4, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 8, n))), data = {};
  for (const [k, [at, size, type]] of Object.entries(head.sections)) data[k] = new TYPES[type](buffer, 8 + n + at, size);
  if (head.bones.join() !== BONES.join()) throw new Error('people: other bones than in motion.js');
  const joints = (i) => Float32Array.from(data.joints.subarray(i * BONES.length * 3, (i + 1) * BONES.length * 3), (v) => v / 10000);
  return { ...head, data, jointsOf: (id) => joints(head.people.findIndex((p) => p.id === id)) };
}

/** Places of all points for one person (3 numbers each). */
export function shapeOf(file, id) {
  const { data, points, low, size, parts, zones } = file, person = file.people.find((p) => p.id === id), out = new Float32Array(points * 3), at = {};
  if (!person) throw new Error('people: nobody is called ' + id);
  for (let i = 0; i < points; i++) for (let k = 0; k < 3; k++) out[i * 3 + k] = low[k] + (data.mean[i * 3 + k] / 65535) * size[k];
  for (const [name, first, count] of parts) {
    const z = zones[name], mix = person.mix[z], base = data[z], n = base.length / mix.length, from = at[z] || 0;
    for (let b = 0; b < mix.length; b++) for (let k = 0, m = mix[b]; k < count * 3; k++) out[first * 3 + k] += m * base[b * n + from + k];
    at[z] = from + count * 3;
  }
  return out;
}

/** What one still sees of oneself, looking down. */
const ON_BODY = ['belt', 'harness', 'radio', 'meter'];
/** Which parts somebody wears. own: what one sees of oneself. */
export function partsOf(look, own = false) {
  const g = look.gear || [], style = look.hair.style, covered = ['helmet', 'cap', 'beanie'].some((k) => g.includes(k));
  const parts = own ? ['suit', 'hands', 'boots', ...g.filter((k) => ON_BODY.includes(k))] : ['head', 'eyes', 'teeth', 'suit', 'lining', 'shirt', 'hands', 'boots', ...(style === 'crop' ? [] : ['hair']), ...(style === 'bob' ? ['skirt'] : []), ...(look.beard && look.beard.style !== 'stubble' ? ['beard'] : []), ...g];
  return covered ? parts.filter((p) => p !== 'bun' || !g.includes('helmet')) : parts;
}

const linear = (hex) => new THREE.Color(hex).toArray();
/** Colour of every part of a person, linear. */
function tints(look) {
  const suit = linear(look.suit.colour), skin = linear(look.skin), hair = linear(look.hair.colour), dark = linear('#23272a');
  return {
    head: skin, hands: look.glove ? linear(look.glove) : skin, eyes: WHITE, teeth: WHITE, suit, vest: linear(look.vest || look.suit.colour), boots: linear(look.boots),
    hair, skirt: hair, bun: hair, tail: hair, beard: linear((look.beard && look.beard.colour) || look.hair.colour), helmet: linear(look.helmet || '#d9d6cc'), cap: linear(look.cap || '#30363a'), beanie: linear(look.cap || '#30363a'), headset: dark, glasses: dark,
    lining: suit.map((v) => v * 0.6), shirt: linear(look.shirt || '#5b6166'), muffs: linear(look.muffs || '#26292c'), strap: dark, shades: linear(look.shades || '#0d0f11'), shield: linear(look.shield || '#23272a'),
    belt: linear(look.belt || '#17191b'), harness: linear(look.harness || '#c7a51f'), radio: linear('#121415'), meter: linear('#d9b21c'),
  };
}

/** What all figures share. pictures: { colour, relief, masks }; uniforms: values all of them read. */
export function createDresser(file, pictures, { torch = { value: 0 } } = {}) {
  const { data, points } = file;
  const shared = {
    uv: new THREE.BufferAttribute(data.uv, 2, true), skinIndex: new THREE.BufferAttribute(data.bones, 4), skinWeight: new THREE.BufferAttribute(data.weights, 4, true),
    kind: new THREE.BufferAttribute(Float32Array.from(data.kind), 1),
  };
  const levels = [data.index0, data.index1, data.index2];

  function geometry(id, look, own) {
    const pos = shapeOf(file, id), g = new THREE.BufferGeometry(), index = [], draw = [];
    for (const [l, wear] of [...[0, 1, 2].map((k) => [k, partsOf(look)]), ...(own ? [[0, partsOf(look, true)]] : [])]) { // the last one: the own body, seen from its eyes
      const from = index.length;
      for (const row of file.parts) if (wear.includes(row[0])) for (let k = 0, a = row[3 + l * 2]; k < row[4 + l * 2]; k++) index.push(levels[l][a + k]);
      draw.push([from, index.length - from]);
    }
    // normals over the places of the mesh, so that borders of the pictures do not show
    const n = new Float32Array(points * 3), weld = data.weld, e1 = [0, 0, 0], e2 = [0, 0, 0];
    for (let k = draw[0][0]; k < draw[0][0] + draw[0][1]; k += 3) {
      const [a, b, c] = [index[k] * 3, index[k + 1] * 3, index[k + 2] * 3];
      for (let j = 0; j < 3; j++) { e1[j] = pos[b + j] - pos[a + j]; e2[j] = pos[c + j] - pos[a + j]; }
      const x = e1[1] * e2[2] - e1[2] * e2[1], y = e1[2] * e2[0] - e1[0] * e2[2], z = e1[0] * e2[1] - e1[1] * e2[0];
      for (let j = 0; j < 3; j++) { const w = weld[index[k + j]] * 3; n[w] += x; n[w + 1] += y; n[w + 2] += z; }
    }
    const small = new Int8Array(points * 4);
    for (let i = 0; i < points; i++) {
      const w = weld[i] * 3, l = Math.hypot(n[w], n[w + 1], n[w + 2]) || 1;
      for (let j = 0; j < 3; j++) small[i * 4 + j] = Math.round((n[w + j] / l) * 127);
    }
    // colour of every point, stored as a root so that dark cloth keeps its steps; alpha: hair on the scalp
    const colour = tints(look), tint = new Uint8Array(points * 4), top = look.hair.style === 'crop' ? look.hair.top : 1;
    for (const [name, first, count] of file.parts) {
      const c = colour[name].map((v) => Math.round(Math.sqrt(Math.min(1, v)) * 255));
      for (let i = first; i < first + count; i++) {
        tint.set(c, i * 4);
        // a bald head keeps its hair at the sides
        const high = top < 0.5 ? THREE.MathUtils.smoothstep(pos[i * 3 + 1] - file.people.find((p) => p.id === id).ball[1], 0.035, 0.075) : 0;
        tint[i * 4 + 3] = data.scalp[i] > 8 ? 255 * Math.max(top < 0.1 ? 0 : 0.85 * (1 - high), top >= 0.5 ? top : 0) : 255;
      }
    }
    for (const [k, v] of Object.entries(shared)) g.setAttribute(k, v);
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(small, 4, true));
    g.setAttribute('tint', new THREE.BufferAttribute(tint, 4, true));
    g.setIndex(new THREE.BufferAttribute(Uint16Array.from(index), 1));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.95, 0), 1.5);
    return { g, draw };
  }

  function material(look) {
    const beard = look.beard || { amount: 0 };
    const own = {
      uMasks: { value: pictures.masks }, uTorch: torch, uHair: { value: new THREE.Color(look.hair.colour) }, uBeard: { value: new THREE.Color(beard.colour || look.hair.colour) },
      uEye: { value: new THREE.Color(look.eyes) }, uSecond: { value: new THREE.Color(look.suit.second) }, uWear: { value: new THREE.Vector4(beard.amount || 0, look.suit.bands ? 1 : 0, 0.95 * (look.suit.dirt === undefined ? 0.6 : look.suit.dirt), look.glove ? 1 : 0) }, // stubble, bands, dirt, gloves
      uBand: { value: new THREE.Color(look.suit.band || '#d9dcd6') }, uPatch: { value: new THREE.Color(look.patch || look.glove || '#000000') },
    };
    const m = new THREE.MeshStandardMaterial({ name: 'Person', map: pictures.colour, normalMap: pictures.relief, normalScale: new THREE.Vector2(1, -1), roughness: 0.8, metalness: 0 });
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, own);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 tint;\nattribute float kind;\nvarying vec4 vTint;\nvarying float vKind;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n vTint = vec4(tint.rgb * tint.rgb, tint.a); vKind = kind;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', FRAG_HEAD)
        .replace('#include <map_fragment>', FRAG_COLOUR).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = pRough;')
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n if (pSkin > 0.5) normal = normalize(mix(normal, nonPerturbedNormal, 0.15));')
        .replace('#include <emissivemap_fragment>', FRAG_BAND);
    };
    m.customProgramCacheKey = () => 'person';
    m.userData.noGrowth = true;
    m.userData.look = own;
    return m;
  }
  let bodies = 0;
  return {
    geometry, material, file, shared: Object.keys(shared), join() { bodies += 1; }, leave() { bodies -= 1; return bodies; },
    dispose() { for (const t of Object.values(pictures)) { t.dispose(); if (t.image && t.image.close) t.image.close(); } },
  };
}

const FRAG_HEAD = `#include <common>
varying vec4 vTint; varying float vKind;
uniform sampler2D uMasks; uniform vec3 uHair, uBeard, uEye, uSecond, uBand, uPatch; uniform vec4 uWear; uniform float uTorch;
float pEdge(float v) { float w = clamp(fwidth(v) * 0.75, 0.02, 0.5); return smoothstep(0.5 - w, 0.5 + w, v); }`;
// the pictures are painted on a light neutral ground; dividing by it gives the colour of the person
const FRAG_COLOUR = `
 vec4 pTex = texture2D(map, vMapUv); vec3 pMask = texture2D(uMasks, vMapUv).rgb;
 float pRough = 0.9, pBand = 0.0, pSkin = 0.0; vec3 pBase = pTex.rgb;
 if (vKind < 0.5) { // skin, or a glove on the hands
   bool hand = vMapUv.x < 0.5 && vMapUv.y < 0.68;
   pSkin = 1.0;
   if (uWear.w > 0.5 && hand) { pBase = mix(vTint.rgb, uPatch, pEdge(pMask.g)) * (0.35 + 0.65 * dot(pTex.rgb, vec3(0.7, 0.9, 0.9))) * 1.15; pRough = 0.82; pSkin = 0.0; }
   else {
     pBase = pTex.rgb / vec3(0.711, 0.420, 0.307) * vTint.rgb;
     pBase = mix(pBase, uHair * (0.35 + 0.65 * pMask.r), pMask.r * vTint.a * 0.93);
     pBase = mix(pBase, uBeard * 0.8, clamp(pMask.g * uWear.x, 0.0, 1.0) * 0.72 * float(!hand));
     pRough = mix(0.56, 0.72, pMask.r * vTint.a);
   }
 } else if (vKind < 1.5) { // cloth
   vec3 dye = mix(vTint.rgb, uSecond, pEdge(pMask.b)); // the pictures are small: borders are drawn sharp again
   float band = pEdge(pMask.r) * uWear.y;
   // twill, only from near by
   float rib = (vMapUv.x + vMapUv.y) * 1500.0, near = 1.0 - smoothstep(0.25, 0.9, fwidth(rib));
   dye *= 1.0 + 0.16 * near * (sin(rib * 6.2832) - 0.2);
   dye *= 1.0 + 0.125 * pMask.r * (1.0 - uWear.y);
   pBase = mix(pTex.rgb / 0.79 * dye, pTex.rgb * uBand * 1.1, band);
   pBase = mix(pBase, pBase * vec3(0.42, 0.37, 0.32), pMask.g * uWear.z);
   pBand = band * (1.0 - 0.6 * pMask.g * uWear.z);
   pRough = mix(0.94, 0.5, band);
 } else if (vKind < 2.5) { pBase = pTex.rgb / 0.72 * vTint.rgb; pBase = mix(pBase, pBase * vec3(0.55, 0.48, 0.42), pMask.g * 0.55); pRough = 0.5 + 0.3 * pMask.g; }
 else if (vKind < 3.5) { pBase = vTint.rgb * (0.25 + 1.05 * pTex.r); pRough = 0.62; }
 else if (vKind < 4.5) { pBase = mix(pTex.rgb, pTex.rgb * uEye * 2.4 + uEye * 0.05, pMask.r); pRough = 0.12; }
 else { pBase = vTint.rgb; pRough = 0.07; } // the pane of safety glasses
 diffuseColor.rgb *= pBase;`;
// woven bands send the light of the torch back to the one who holds it
const FRAG_BAND = `#include <emissivemap_fragment>
 if (pBand > 0.0) { float d = length(vViewPosition); vec3 v = vViewPosition / d; totalEmissiveRadiance += vec3(0.86, 0.95, 0.88) * pBand * uTorch * smoothstep(0.84, 0.97, v.z) * clamp(dot(normal, v) * 1.6, 0.0, 1.0) * 2.6 / (1.0 + d * d * 0.07); }`;

/** Bones whose matrices come from motion.js instead of a tree of objects. */
class Bones extends THREE.Skeleton {
  constructor(matrices) {
    super(BONES.map(() => new THREE.Bone()));
    this.source = matrices;
  }
  update() {
    if (this.boneTexture === null) this.computeBoneTexture();
    this.boneMatrices.set(this.source);
    this.boneTexture.needsUpdate = true;
  }
}

/** One figure on the stage. m: its motion (motion.js). level 0..2: near, further away, far; 3 with own: without the head, for the first person. */
export function createBody(dresser, id, look, m, { own = false } = {}) {
  const { g, draw } = dresser.geometry(id, look, own), mat = dresser.material(look), mesh = new THREE.SkinnedMesh(g, mat);
  mesh.name = 'person_' + id;
  mesh.bindMode = 'detached';
  mesh.skeleton = new Bones(m.bones);
  mesh.bindMatrix.identity();
  mesh.bindMatrixInverse.identity();
  mesh.boundingSphere = g.boundingSphere.clone();
  mesh.raycast = () => {};
  const body = {
    mesh, id, level: 0,
    show(level) { body.level = level; g.setDrawRange(...draw[level]); },
    triangles: draw.map((d) => d[1] / 3),
    place() { mesh.position.set(m.x, m.y, m.z); },
    /** Where the points of the clothes and the skin are now, in the place of the figure: [x, y, z, …]. */
    points() {
      const at = g.attributes.position.array, bones = g.attributes.skinIndex.array, weights = g.attributes.skinWeight.array, B = m.bones, used = [...new Set(g.index.array.subarray(draw[0][0], draw[0][0] + draw[0][1]))], out = new Float32Array(used.length * 3);
      used.forEach((v, n) => {
        const p = [m.x, m.y, m.z], [x, y, z] = at.subarray(v * 3, v * 3 + 3);
        for (let j = 0; j < 4; j++) { const w = weights[v * 4 + j] / 255, b = bones[v * 4 + j] * 16; if (w) for (let k = 0; k < 3; k++) p[k] += w * (B[b + k] * x + B[b + 4 + k] * y + B[b + 8 + k] * z + B[b + 12 + k]); }
        out.set(p, n * 3);
      });
      return out;
    },
    /** The buffers that all figures share go with the last one. */
    dispose() { if (dresser.leave() > 0) for (const k of dresser.shared) g.deleteAttribute(k); g.dispose(); mat.dispose(); mesh.skeleton.dispose(); },
  };
  dresser.join();
  body.show(0);
  return body;
}

/** A picture as the figures need it: rows from the top, as in the file. */
export function pictureOf(bitmap, colour) {
  const t = new THREE.Texture(bitmap);
  t.flipY = false;
  if (colour) t.colorSpace = THREE.SRGBColorSpace;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}
