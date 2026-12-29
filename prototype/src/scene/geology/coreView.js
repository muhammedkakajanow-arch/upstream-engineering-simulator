// Samples from the well (ROADMAP 1f.6): a box with a sawn core and a dish with the cuttings of the
// same formation. Bedding, tilt and rock come from the geological model; how often a core breaks,
// the size of the pieces and of the chips are drawn (Class C, ILLUSTRATIVE).
import * as THREE from 'three';
import { INTERVALS, UNITS } from '../../geo/model.js';
import { tiltAt } from '../../geo/drill.js';
import { LIGHT_GLSL, TAIL_GLSL, createBackdrop } from './rocks.js';
import { chipGeometry, chipMaterial } from './bitView.js';
import { sawnWood } from './surfaces.js';

const R = 0.52, LONG = 6.6, ROWS = 3, STEP = 1.24; // radius and length of a row, rows, distance between them
export const CORE_VIEWS = {
  wide: { pos: [1.1, 7.2, 7.6], target: [1.85, 0.3, 0.1], w: 12.8, h: 5.6 },
  tall: { pos: [0, 9.6, 9.0], target: [0, 0.3, 1.5], w: 7.7, h: 7.8 },
  core: { pos: [-1.6, 3.9, 3.7], target: [-1.6, 0.5, 0], w: 3.6, h: 3.4 },
};
// how often the core is broken: thinly bedded and loose rock falls apart, massive rock stays whole
const BREAKS = { alluvium: 8, claystone: 3, conglomerate: 3, greyshale: 7, dunesand: 2, redmud: 3, limestone: 1, dolomite: 2, anhydrite: 1, reservoir: 2, blackshale: 8, basement: 1 };
const hash = (n) => { const s = Math.sin(n * 12.9898) * 43758.5453; return s - Math.floor(s); };

/** Two rows of sawn halves, flat side up, and a front row of whole cores, all broken into pieces. */
function corePieces(unit) {
  const pos = [], nor = [], idx = [];
  const put = (x, y, z, nx, ny, nz) => { pos.push(x, y, z); nor.push(nx, ny, nz); return pos.length / 3 - 1; };
  const N = 14;
  const breaks = BREAKS[UNITS[unit].id];
  for (let row = 0; row < ROWS; row++) {
    const cz = (row - (ROWS - 1) / 2) * STEP;
    const cuts = [0, 1];
    for (let k = 0; k < breaks; k++) cuts.push((k + 0.35 + 0.5 * hash(unit * 31 + row * 7 + k)) / breaks);
    cuts.sort((a, b) => a - b);
    for (let k = 0; k + 1 < cuts.length; k++) {
      const h1 = hash(unit * 5 + row * 13 + k * 3), h2 = hash(unit * 11 + row * 17 + k * 5);
      const gap = 0.02 + 0.03 * h1, x0 = -LONG / 2 + cuts[k] * LONG + gap, x1 = -LONG / 2 + cuts[k + 1] * LONG - gap;
      if (x1 - x0 < 0.08) continue;
      const slant0 = k ? (h1 - 0.5) * 0.24 : 0, slant1 = k + 2 < cuts.length ? (h2 - 0.5) * 0.24 : 0, turn = (h2 - 0.5) * 0.05, sink = (h1 - 0.5) * 0.02;
      const M = Math.max(2, Math.round((x1 - x0) * 3));
      const X = (u, z) => { const l = x0 + slant0 * z * (1 - u) + (x1 - x0) * u + slant1 * z * u; return l; };
      const place = (x, y, z, n) => put(x, 0.62 + sink + y + z * turn, cz + z, ...n);
      let a = pos.length / 3; // sawn face
      if (row < ROWS - 1) {
        for (let j = 0; j <= M; j++) for (const z of [-R, R]) place(X(j / M, z), 0, z, [0, 1, 0]);
        for (let j = 0; j < M; j++) { const q = a + j * 2; idx.push(q, q + 1, q + 2, q + 2, q + 1, q + 3); }
      }
      for (const s of row < ROWS - 1 ? [-1] : [-1, 1]) { // round side, below and above
        a = pos.length / 3;
        for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) { const w = Math.PI * (i / N), z = -Math.cos(w) * R, y = s * Math.sin(w) * R; place(X(j / M, z), y, z, [0, y / R, z / R]); }
        for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) { const q = a + j * (N + 1) + i; idx.push(q, q + N + 1, q + 1, q + 1, q + N + 1, q + N + 2); }
      }
      for (const [u, s] of [[0, -1], [1, 1]]) { // broken ends
        a = pos.length / 3;
        const E = row < ROWS - 1 ? N : 2 * N;
        for (let i = 0; i <= E; i++) { const w = Math.PI * (i / N), z = -Math.cos(w) * R; place(X(u, z), -Math.sin(w) * R, z, [s, 0, 0]); }
        for (let i = 1; i < E; i++) idx.push(a, a + i, a + i + 1);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  return g;
}

function coreMaterial(rocks, rich) {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide, defines: rich ? { RICH: 1 } : {},
    uniforms: { rocks: { value: rocks }, layer: { value: 0 }, tilt: { value: 0 }, from: { value: 0 } },
    vertexShader: 'varying vec3 vP, vN; void main() { vP = position; vN = normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */`
      precision highp float; precision highp sampler2DArray;
      uniform sampler2DArray rocks; uniform float layer, tilt, from; varying vec3 vP, vN;
      ${LIGHT_GLSL}
      vec4 rockAt(vec2 q) { return texture(rocks, vec3(q / 3.4, layer)); }
      void main() {
        vec3 n = normalize(vN);
        float row = floor(vP.z / ${STEP.toFixed(2)} + 0.5), across = vP.z - row * ${STEP.toFixed(2)};
        float s = vP.x + ${(LONG / 2).toFixed(2)} + (row + 1.0) * ${LONG.toFixed(2)} + from, c = cos(tilt), t = sin(tilt);
        float up = max(vP.y - 0.63, 0.0), A = up > 0.0 ? ${R.toFixed(2)} * atan(across, up) : across; // around a whole core
        vec2 q = abs(n.x) > 0.6 ? vec2(across, vP.y + from) : n.y > 0.5 || up > 0.0 ? vec2(c * A + t * s, c * s - t * A) : vec2(vP.y * 1.3 + 0.9, c * s - t * across);
        vec4 a = rockAt(q);
        vec3 col = a.rgb;
        #ifdef RICH
          vec2 e1 = dFdx(q), e2 = dFdy(q);
          n = geoTilt(vP, n, rockAt(q + e1).a - a.a, rockAt(q + e2).a - a.a, n.y > 0.5 ? 0.05 : 0.10);
          col *= 0.78 + 0.36 * texture(rocks, vec3(q / 15.0 + 0.37, layer)).a;
        #endif
        bool open = vN.y > 0.5 || up > 0.0;
        float ao = open ? mix(0.62, 1.0, a.a) * (1.0 - 0.5 * smoothstep(0.38, 0.55, abs(across)) * (1.0 - smoothstep(0.0, 0.25, up))) : 0.45 + 0.4 * smoothstep(-0.5, 0.0, vP.y - 0.62);
        gl_FragColor = vec4(geoLight(col, n, normalize(cameraPosition - vP), ao, open ? 0.24 : 0.06), 1.0);
        ${TAIL_GLSL}
      }`,
  });
}

export function createCoreView({ rocks, rich = true, chips = 260 }) {
  const group = new THREE.Group();
  group.name = 'geoCore';
  const material = coreMaterial(rocks, rich);
  const core = new THREE.Mesh(new THREE.BufferGeometry(), material);
  // box of planks with three channels
  const wood = new THREE.MeshStandardMaterial({ color: 0x8d6b43, roughness: 0.82, metalness: 0 });
  if (rich) sawnWood(wood);
  const planks = [];
  const H = 0.66, W = ROWS * STEP + 0.12, L = LONG + 0.34;
  planks.push([0, 0.05, 0, L, 0.1, W]);
  for (let k = 0; k <= ROWS; k++) planks.push([0, H / 2, (k - ROWS / 2) * STEP, L, H, 0.09]);
  for (const s of [-1, 1]) planks.push([(s * (L + 0.08)) / 2, H / 2 + 0.02, 0, 0.1, H + 0.04, W + 0.06]);
  const box = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), wood, planks.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), s = new THREE.Vector3(), col = new THREE.Color();
  planks.forEach((b, i) => { box.setMatrixAt(i, m.makeScale(b[3], b[4], b[5]).setPosition(b[0], b[1], b[2])); box.setColorAt(i, col.setScalar(0.86 + 0.24 * hash(i + 3))); });
  // ruler: ten dark and light parts on the front edge
  const ruler = new THREE.InstancedMesh(new THREE.BoxGeometry(LONG / 10, 0.03, 0.16), new THREE.MeshStandardMaterial({ roughness: 0.6 }), 10);
  for (let i = 0; i < 10; i++) { ruler.setMatrixAt(i, m.makeTranslation(-LONG / 2 + ((i + 0.5) * LONG) / 10, H + 0.03, (ROWS / 2) * STEP + 0.02)); ruler.setColorAt(i, col.setHex(i % 2 ? 0xe9ecee : 0x15191d)); }
  // dish of cuttings
  const dish = new THREE.Group();
  const pan = new THREE.Mesh(new THREE.LatheGeometry([[0, 0.05], [1.38, 0.05], [1.5, 0.34], [1.6, 0.36], [1.6, 0.31], [1.53, 0.29], [1.42, 0], [0, 0]].map((p) => new THREE.Vector2(...p)), 56), new THREE.MeshStandardMaterial({ color: 0xc8ced3, metalness: 0.75, roughness: 0.32, side: THREE.DoubleSide }));
  const cm = chipMaterial(rocks), half = Math.floor(chips / 2);
  const heaps = ['flat', 'block'].map((kind) => {
    const g = chipGeometry(kind);
    g.setAttribute('layer', new THREE.InstancedBufferAttribute(new Float32Array(half), 1));
    const heap = new THREE.InstancedMesh(g, cm, half);
    heap.frustumCulled = false;
    return heap;
  });
  heaps.forEach((heap, h) => {
    for (let i = 0; i < half; i++) {
      const k = i * 2 + h, a = k * 2.39996, r = 1.2 * Math.sqrt((k + 0.5) / (half * 2)), size = 0.055 + 0.085 * hash(k + 0.5) ** 2;
      const y = 0.06 + 0.42 * Math.exp(-r * r * 1.5) * hash(k * 3.1) + size * 0.4;
      e.set(hash(k * 1.7) * 1.1 - 0.55 + (h ? hash(k) * 3 : Math.PI / 2), hash(k * 2.3) * 6, hash(k * 4.1) * 1.1);
      heap.setMatrixAt(i, m.compose(v.set(Math.cos(a) * r, y, Math.sin(a) * r), q.setFromEuler(e), s.setScalar(size)));
    }
  });
  dish.add(pan, ...heaps);
  const table = new THREE.Mesh(new THREE.PlaneGeometry(46, 46).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    vertexShader: 'varying vec2 q; void main() { q = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    uniforms: { dishAt: { value: new THREE.Vector2() } },
    fragmentShader: `uniform vec2 dishAt; varying vec2 q; void main() {
      vec2 e = max(abs(q) - vec2(${(L / 2 - 0.3).toFixed(2)}, ${(W / 2 - 0.3).toFixed(2)}), 0.0); float a = 1.0 - 0.72 * exp(-length(e) * 1.9);
      a *= 1.0 - 0.7 * (1.0 - smoothstep(1.2, 2.1, length(q - dishAt)));
      vec3 c = mix(vec3(0.052, 0.062, 0.073), vec3(0.008, 0.011, 0.015), smoothstep(2.0, 15.0, length(q))) * a; gl_FragColor = vec4(c, 1.0);\n#include <colorspace_fragment>\n}`,
  }));
  group.add(core, box, ruler, dish, table, createBackdrop(60, 0x10161c, 0x080c10));
  const S = { unit: -1 };
  return {
    group, state: S,
    /** k: number of the interval along the well. */
    set(k) {
      if (S.unit === k) return;
      S.unit = k;
      const at = INTERVALS[k], old = core.geometry;
      core.geometry = corePieces(at.i);
      old.dispose();
      material.uniforms.layer.value = at.i;
      material.uniforms.tilt.value = UNITS[at.i].id === 'basement' ? 0 : tiltAt((at.from + at.to) / 2);
      material.uniforms.from.value = (at.i * 1.37) % 3.4;
      // the mud mixes them: a few pieces come from the bed above
      heaps.forEach((heap, h) => { const l = heap.geometry.attributes.layer; for (let i = 0; i < half; i++) l.array[i] = k > 0 && hash(i * 7.7 + h * 3 + k) < 0.1 ? INTERVALS[k - 1].i : at.i; l.needsUpdate = true; });
    },
    /** Dish beside the box, or in front of it on a tall screen. */
    setTall(on) { dish.position.set(on ? 0 : 5.55, 0, on ? 4.0 : 0.1); table.material.uniforms.dishAt.value.set(dish.position.x, dish.position.z); },
  };
}
