// The bit at the bottom of the hole (ROADMAP 1f.5). The rock is cut open in front of the bit; its
// layers, their tilt and the moment they change come from the geological model through
// src/geo/drill.js. The hole exists only where the bit has been: its shape is the profile of the bit.
// Scale: 1 scene unit = 0.1 m. ILLUSTRATIVE (Class C): no rock mechanics, generic bits.
import * as THREE from 'three';
import { UNITS } from '../../geo/model.js';
import { windowAt } from '../../geo/drill.js';
import { LIGHT_GLSL, TAIL_GLSL, createBackdrop } from './rocks.js';
import { wornSteel } from './surfaces.js';

export const HOLE = 1.55;          // radius of the hole in scene units
export const OPEN = (64 * Math.PI) / 180; // half of the angle that is cut out in front
export const BIT_VIEWS = {
  front: { pos: [3.6, 2.6, 13.4], target: [0, 1.2, 0], w: 7, h: 8.2 },
  close: { pos: [3.0, 0.6, 7.2], target: [0, 0.5, 0], w: 4.6, h: 5.2 },
  bottom: { pos: [2.6, 6.4, 8.2], target: [0, 0.7, -0.4], w: 6.4, h: 6 },
};
export const LIFT = 8.5;
const TILE = 0.62;                 // metres per rock picture
const UP = 15, DOWN = -9, WIDE = 13, BACK = 9;
// how the wall of the hole looks after a while: 0 keeps its size .. 1 washes out (qualitative)
const WASH = { alluvium: 1, claystone: 0.55, conglomerate: 0.35, greyshale: 0.6, dunesand: 0.14, redmud: 0.4, limestone: 0.05, dolomite: 0.05, anhydrite: 0.1, reservoir: 0.12, blackshale: 0.7, basement: 0.02 };

/** Height of the bottom of the hole at a distance from the axis: the shape that the bit leaves. */
export function bottomAt(bit, r) {
  const q = Math.min(1, r / HOLE);
  if (bit === 'cone') return 0.13 * (1 - Math.min(1, q / 0.2)) + 0.03 + Math.max(0, q - 0.9) * 1.6;
  const s = q * 1.5;
  if (s < 0.82) return 0.3 * (1 - s / 0.82) ** 1.35;
  return 0.8 * (1 - Math.sqrt(Math.max(0, 1 - ((s - 0.82) / 0.69) ** 2)));
}

const WINDOW = 5; // most layers around the bit at one time
const COMMON = /* glsl */`
  uniform float md, layers[${WINDOW}], limits[${WINDOW}], tilts[${WINDOW}], wash[${UNITS.length}];
  uniform int count;
  // p: scene units, y = 0 at the lowest point of the hole; down: metres below that point
  int slot(vec3 p) {
    float down = -p.y * 0.1; int k = 0;
    for (int i = 1; i < ${WINDOW}; i++) { if (i >= count) break; float w = 0.012 * sin(p.x * 1.9 + limits[i] * 31.0) + 0.006 * sin(p.x * 5.3 + p.z * 3.1); if (down - p.x * 0.1 * tan(tilts[i]) + w > limits[i]) k = i; }
    return k;
  }
  float hash(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
  float wave(float x) { float i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(hash(i), hash(i + 1.0), f); }
  float holeRadius(vec3 p, float turn) {
    float m = md - p.y * 0.1, w = wash[int(layers[slot(vec3(0.0, p.y, 0.0))])];
    float later = smoothstep(2.2, 7.5, p.y);
    return ${HOLE.toFixed(3)} + later * w * (0.10 + 0.62 * wave(m * 5.0) * wave(m * 1.7 + 3.0) + 0.10 * sin(turn * 3.0 + m * 9.0));
  }`;

function rockMaterial(rocks, rich) {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    defines: rich ? { RICH: 1 } : {},
    uniforms: {
      rocks: { value: rocks }, md: { value: 0 }, mdT: { value: 0 }, count: { value: 1 }, cone: { value: 0 }, turn: { value: 0 }, fresh: { value: 1 }, lift: { value: 0 },
      layers: { value: new Array(WINDOW).fill(0) }, limits: { value: new Array(WINDOW).fill(0) }, tilts: { value: new Array(WINDOW).fill(0) }, wash: { value: UNITS.map((u) => WASH[u.id]) },
    },
    // part: 0 hole wall, 1 bottom, 2 cut face, 3 outside
    vertexShader: /* glsl */`
      precision highp float; precision highp int;
      attribute float part, edge; varying vec3 vP; varying vec3 vN; varying float vPart;
      ${COMMON}
      void main() {
        vec3 p = position; vPart = part; vN = normal;
        if (edge > 0.5) { float a = atan(p.x, p.z), r = holeRadius(p, a); p.x = sin(a) * r; p.z = cos(a) * r; }
        vP = p; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */`
      precision highp float; precision highp int; precision highp sampler2DArray;
      uniform sampler2DArray rocks; uniform float mdT, cone, turn, fresh, lift;
      varying vec3 vP; varying vec3 vN; varying float vPart;
      ${COMMON}
      ${LIGHT_GLSL}
      vec4 rockAt(vec2 q, float layer) { return texture(rocks, vec3(q / ${TILE.toFixed(2)}, layer)); }
      void main() {
        vec3 p = vP, n = normalize(vN); // points out of the rock on every surface
        int k = slot(p); float layer = layers[k], t = layer > ${(UNITS.length - 1.5).toFixed(1)} ? 0.0 : tilts[k];
        float c = cos(t), s = sin(t), down = mdT - p.y * 0.1;
        // the bedding goes on inside the rock: every surface shows the same body from its own side
        vec2 qx = vec2(c * p.x * 0.1 + s * down, c * down - s * p.x * 0.1), qz = vec2(p.z * 0.1 + 0.27, c * down - s * p.x * 0.1), qy = vec2(p.x * 0.1, p.z * 0.1 + 0.4);
        vec3 w = pow(abs(n), vec3(5.0)); w /= w.x + w.y + w.z;
        vec4 a = rockAt(qx, layer) * w.z + rockAt(qz, layer) * w.x;
        if (w.y > 0.02) a = mix(a, rockAt(qy, layer), w.y);
        vec3 col = a.rgb; float h = a.a;
        #ifdef RICH
          vec2 q = w.z > w.x ? qx : qz; vec2 e1 = dFdx(q), e2 = dFdy(q);
          float base = rockAt(q, layer).a;
          n = geoTilt(vP, n, rockAt(q + e1, layer).a - base, rockAt(q + e2, layer).a - base, vPart > 1.5 ? 0.12 : 0.2);
          vec4 big = texture(rocks, vec3(q / 2.9 + 0.37, layer));
          col *= 0.74 + 0.42 * big.a;
        #endif
        // a thin dark seam where one formation lies on the next
        float seam = 0.0;
        for (int i = 1; i < ${WINDOW}; i++) { if (i >= count) break; float wv = 0.012 * sin(p.x * 1.9 + limits[i] * 31.0) + 0.006 * sin(p.x * 5.3 + p.z * 3.1); seam = max(seam, 1.0 - smoothstep(0.002, 0.007, abs(-p.y * 0.1 - p.x * 0.1 * tan(tilts[i]) + wv - limits[i]))); }
        col *= 1.0 - 0.55 * seam;
        float r = length(p.xz), ao = 1.0, gloss = 0.05;
        if (vPart < 1.5) {
          float ang = atan(p.x, p.z);
          if (vPart > 0.5) { // what the bit has just cut: rings from fixed cutters, dents from teeth
            float ring = r / 0.21, g;
            if (cone < 0.5) { g = abs(fract(ring + 0.25 * sin(ang * 3.0 + turn)) - 0.5) * 2.0; col *= 0.80 + 0.30 * g; n = normalize(n + vec3(sin(ang), 0.0, cos(ang)) * (g - 0.5) * 0.5); gloss = 0.18; }
            else { float row = floor(r / 0.3), num = 5.0 + row * 6.0; vec2 cell = vec2(fract(r / 0.3) - 0.5, fract(ang / 6.2832 * num + 0.37 * row + floor(turn * 0.7) * 0.41) - 0.5); g = 1.0 - smoothstep(0.12, 0.46, length(cell)); col *= mix(1.12, 0.52, g); n = normalize(n + vec3(cell.x, 0.0, cell.y) * g * 2.2); }
            col = mix(col, vec3(dot(col, vec3(0.333))) * 1.15, 0.12);
          } else {
            float score = cone < 0.5 ? sin((mdT - p.y * 0.1) * 420.0 + ang) : sin((mdT - p.y * 0.1) * 170.0 + ang * 2.0) * sin(ang * 9.0 + p.y);
            col *= 1.0 + 0.05 * score * (1.0 - smoothstep(3.0, 9.0, p.y));
            float cake = smoothstep(3.0, 12.0, p.y); // thin wet film of mud higher up
            col = mix(col, vec3(0.20, 0.16, 0.12), 0.30 * cake); gloss = 0.12 + 0.25 * cake;
          }
          ao = mix(vPart > 0.5 ? 0.62 : 0.34, 1.0, smoothstep(-1.75, 0.9, p.z));
          ao *= mix(1.0, 0.55, (1.0 - smoothstep(0.0, 2.6, p.y)) * (1.0 - lift));
        } else {
          ao = 1.0 - 0.45 * (1.0 - smoothstep(0.0, 0.35, r - ${HOLE.toFixed(2)})) * step(1.2, p.y);
          ao *= mix(0.45, 1.0, smoothstep(0.1, 0.7, h));
          // fine bright saw edge along the cut
          col *= 1.0 + 0.35 * (1.0 - smoothstep(0.0, 0.05, abs(r - ${HOLE.toFixed(2)}))) * step(1.2, p.y);
        }
        float fade = smoothstep(${WIDE.toFixed(1)}, ${(WIDE - 6).toFixed(1)}, r) * smoothstep(${UP.toFixed(1)}, ${(UP - 4).toFixed(1)}, p.y) * smoothstep(${DOWN.toFixed(1)}, ${(DOWN + 3.5).toFixed(1)}, p.y);
        vec3 nl = vPart > 1.5 && vPart < 2.5 ? normalize(vec3(n.x * 0.7, n.y, n.z)) : n;
        col *= mix(1.9, 1.0, smoothstep(0.01, 0.11, dot(col, vec3(0.333)))); // a lamp for very dark rock
        vec3 lit = geoLight(col, nl, normalize(cameraPosition - vP), ao, gloss) * mix(0.16, 1.0, fade);
        gl_FragColor = vec4(lit, 1.0);
        ${TAIL_GLSL}
      }`,
  });
}

/** Hole, bottom, the two cut faces and the outside of the rock for one kind of bit. */
export function cutRock(bit, { around = 40, rows = 64 } = {}) {
  const pos = [], nor = [], part = [], edge = [], idx = [];
  const vert = (x, y, z, nx, ny, nz, p, e) => { pos.push(x, y, z); nor.push(nx, ny, nz); part.push(p); edge.push(e); return part.length - 1; };
  const grid = (n, m, f) => { const a = part.length; for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) f(i / n, j / m); for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const q = a + j * (n + 1) + i; idx.push(q, q + 1, q + n + 1, q + 1, q + n + 2, q + n + 1); } };
  const A = (u) => OPEN + u * (2 * Math.PI - 2 * OPEN); // azimuth from +z over the back
  const rim = bottomAt(bit, HOLE);
  const Y = (v) => rim + (UP - rim) * v ** 1.6;
  grid(around, rows, (u, v) => { const a = A(u); vert(Math.sin(a) * HOLE, Y(v), Math.cos(a) * HOLE, -Math.sin(a), 0, -Math.cos(a), 0, 1); });
  grid(around, 26, (u, v) => { const a = A(u), r = HOLE * v, e = 0.01, sl = (bottomAt(bit, Math.min(HOLE, r + e)) - bottomAt(bit, Math.max(0, r - e))) / (2 * e), l = Math.hypot(1, sl); vert(Math.sin(a) * r, bottomAt(bit, r), Math.cos(a) * r, (-sl / l) * Math.sin(a), 1 / l, (-sl / l) * Math.cos(a), 1, 0); });
  for (const s of [-1, 1]) {
    const a = s * OPEN, dx = Math.sin(a), dz = Math.cos(a), nx = -s * Math.cos(a), nz = Math.sin(OPEN); // faces look forward and inward
    grid(26, 10, (u, v) => { const r = HOLE * u; vert(dx * r, DOWN + (bottomAt(bit, r) - DOWN) * (1 - (1 - v) ** 2.2), dz * r, nx, 0, nz, 2, 0); });
    grid(8, rows, (u, v) => { const r = HOLE + (WIDE - HOLE) * u ** 1.8; vert(dx * r, Y(v), dz * r, nx, 0, nz, 2, u === 0 ? 1 : 0); });
    grid(8, 6, (u, v) => { const r = HOLE + (WIDE - HOLE) * u ** 1.8; vert(dx * r, DOWN + (rim - DOWN) * v, dz * r, nx, 0, nz, 2, 0); });
    // outer end and back
    const ex = dx * WIDE, ez = dz * WIDE;
    grid(1, 1, (u, v) => vert(ex, DOWN + (UP - DOWN) * v, ez + (-BACK - ez) * u, s, 0, 0, 3, 0));
  }
  grid(1, 1, (u, v) => vert(-Math.sin(OPEN) * WIDE * (1 - 2 * u), DOWN + (UP - DOWN) * v, -BACK, 0, 0, -1, 3, 0));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('part', new THREE.Float32BufferAttribute(part, 1));
  g.setAttribute('edge', new THREE.Float32BufferAttribute(edge, 1));
  g.setIndex(idx);
  return g;
}

/** Broken pieces of rock, drawn with the picture of their own formation. */
export function chipMaterial(rocks) {
  return new THREE.ShaderMaterial({
    uniforms: { rocks: { value: rocks } },
    vertexShader: /* glsl */`
      attribute float layer; varying float vL; varying vec3 vN, vP, vO;
      void main() { vL = layer; vO = position + instanceMatrix[3].xyz * 0.13; vec4 p = instanceMatrix * vec4(position, 1.0); vN = mat3(modelMatrix) * mat3(instanceMatrix) * normal; p = modelMatrix * p; vP = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }`,
    fragmentShader: /* glsl */`
      precision highp float; precision highp sampler2DArray; uniform sampler2DArray rocks; varying float vL; varying vec3 vN, vP, vO;
      ${LIGHT_GLSL}
      void main() { vec4 a = texture(rocks, vec3(vO.xy * 0.21 + vO.z * 0.17, floor(vL + 0.5))); gl_FragColor = vec4(geoLight(a.rgb * 1.12, normalize(vN), normalize(cameraPosition - vP), 1.0, 0.1), 1.0);${TAIL_GLSL} }`,
  });
}
/** kind 'flat': platelets and shavings, 'block': blunt chips. */
export function chipGeometry(kind) {
  const g = new THREE.IcosahedronGeometry(1, 0), p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const k = 0.72 + 0.5 * Math.abs(Math.sin(v.x * 12.7 + v.y * 7.1 + v.z * 5.3));
    v.multiplyScalar(k);
    if (kind === 'flat') { v.z *= 0.24; v.x *= 1.3; v.z += 0.22 * v.x * v.x; }
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

const frac = (v) => v - Math.floor(v);
export function createBitView({ rocks, bits, rich = true, chips = 150 }) {
  const group = new THREE.Group();
  group.name = 'geoBit';
  const material = rockMaterial(rocks, rich);
  const U = material.uniforms;
  const rock = new THREE.Mesh(cutRock('pdc'), material);
  const shapes = { pdc: rock.geometry, cone: cutRock('cone') };
  rock.frustumCulled = false;
  const string = new THREE.Group(); // everything that moves with the drill string
  const models = {};
  for (const [id, scene] of Object.entries(bits)) {
    const g = new THREE.Group();
    g.add(scene);
    const cones = [];
    if (id === 'cone') for (let k = 0; k < 3; k++) { const nodes = []; scene.traverse((o) => { if (o.isMesh && o.name.startsWith(`move_cone${k}__`)) nodes.push(o); }); const a = (k * 2 * Math.PI) / 3, b = (33 * Math.PI) / 180; cones.push({ nodes, axis: new THREE.Vector3(Math.cos(b) * Math.cos(a), Math.sin(b), -Math.cos(b) * Math.sin(a)) }); }
    models[id] = { group: g, cones };
    g.visible = false;
    string.add(g);
  }
  const steel = new THREE.MeshStandardMaterial({ color: 0x5a5e63, metalness: 0.75, roughness: 0.5 });
  if (rich) wornSteel(steel);
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(1.06, 1.06, 14, 40, 1, true).translate(0, 12.1, 0), steel);
  string.add(collar);

  // jets of mud from the nozzles: short translucent cones, only while the bit drills
  const jetMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { power: { value: 0 }, clock: { value: 0 } },
    vertexShader: 'varying float k; void main() { k = 0.5 - position.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform float power, clock; varying float k; void main() { float w = 0.75 + 0.25 * sin(k * 26.0 - clock * 40.0); gl_FragColor = vec4(0.72, 0.62, 0.46, power * w * (1.0 - k) * 0.55); }',
  });
  const jets = new THREE.Group();
  for (const [a, r, y] of [[32, 0.86, 0.6], [152, 0.86, 0.6], [272, 0.86, 0.6], [92, 0.62, 0.55], [212, 0.62, 0.55]]) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.19, 1, 12, 1, true), jetMat), t = (a * Math.PI) / 180;
    m.scale.y = y;
    m.position.set(Math.cos(t) * r, y / 2 + 0.05, -Math.sin(t) * r);
    jets.add(m);
  }
  string.add(jets);

  const N = chips;
  const mat = chipMaterial(rocks);
  const make = (kind) => { const g = chipGeometry(kind); g.setAttribute('layer', new THREE.InstancedBufferAttribute(new Float32Array(N), 1).setUsage(THREE.DynamicDrawUsage)); const m = new THREE.InstancedMesh(g, mat, N); m.frustumCulled = false; m.visible = false; return m; };
  const cuttings = { pdc: make('flat'), cone: make('block') };
  group.add(rock, string, cuttings.pdc, cuttings.cone, createBackdrop(120, 0x26313b, 0x090d11));
  const born = new Float32Array(N).fill(-1); // round in which each chip was cut last
  const mm = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), pv = new THREE.Vector3(), sc = new THREE.Vector3();
  const S = { flow: 0, power: 0, bit: null, spin: 0, base: null };

  function place(i, u, bit, cuttingsMesh) {
    const h1 = frac(i * 0.618), h2 = frac(i * 0.7548 + 0.13), h3 = frac(i * 0.5698 + 0.41);
    const a0 = h1 * Math.PI * 2 - u * 1.9;
    let r, y;
    if (u < 0.16) { const k = u / 0.16; r = 0.45 + 0.75 * h2 + k * (1.36 - 0.45 - 0.75 * h2); y = 0.12 + 0.1 * h3 + bottomAt(bit, r) + 0.25 * k * k; } else { const k = (u - 0.16) / 0.84; r = 1.2 + 0.24 * h2 + 0.03 * Math.sin(u * 30 + i); y = bottomAt(bit, 1.36) + 0.4 + 13.5 * k; }
    const size = (bit === 'pdc' ? 0.062 : 0.056) * (0.55 + 1.1 * h3 * h3) * Math.min(1, u / 0.03);
    e.set(i + u * 17 * (h2 + 0.3), i * 2 + u * 11, i * 3 + u * 9 * h1);
    cuttingsMesh.setMatrixAt(i, mm.compose(pv.set(Math.sin(a0) * r, y, Math.cos(a0) * r), q.setFromEuler(e), sc.setScalar(size)));
  }

  return {
    group, state: S,
    /** view: drillView(); s: the drill state itself; dt: frame time. */
    update(view, s, dt) {
      if (S.bit !== view.bit) {
        S.bit = view.bit;
        rock.geometry = shapes[view.bit];
        for (const [id, m] of Object.entries(models)) m.group.visible = id === view.bit;
        for (const [id, m] of Object.entries(cuttings)) m.visible = id === view.bit;
        U.cone.value = view.bit === 'cone' ? 1 : 0;
      }
      if (S.base === null || view.md < S.base || view.md - S.base > 4) S.base = view.md;
      // the view waits until the bit has gone a little deeper, then it follows
      S.base += Math.max(0, view.md - S.base - 0.16) * Math.min(1, dt * 1.6);
      const y = -(view.md - S.base) * 10;
      rock.position.y = 0;
      group.position.y = y;
      const w = windowAt(view.md);
      U.count.value = Math.min(WINDOW, w.layers.length);
      for (let k = 0; k < WINDOW; k++) { U.layers.value[k] = w.layers[Math.min(k, w.layers.length - 1)]; U.limits.value[k] = k ? w.limits[Math.min(k - 1, w.limits.length - 1)] ?? 99 : -99; U.tilts.value[k] = w.tilts[Math.min(k, w.tilts.length - 1)]; }
      U.md.value = view.md % 1000;
      U.mdT.value = view.md % (TILE * 64);
      S.power += ((view.running ? 1 : 0) - S.power) * Math.min(1, dt * 4);
      const spin = -s.turns * Math.PI * 2;
      string.rotation.y = spin + (view.bit === 'cone' ? 1.25 : 0); // begins with the cones in sight, not with the back of a leg
      U.turn.value = s.turns * 6.2832;
      const l = view.lift * view.lift * (3 - 2 * view.lift);
      string.position.y = l * LIFT;
      U.lift.value = l;
      const roll = -spin * (HOLE / 0.76);
      for (const c of models[view.bit].cones) for (const o of c.nodes) o.quaternion.setFromAxisAngle(c.axis, roll);
      jetMat.uniforms.power.value = S.power;
      jetMat.uniforms.clock.value += dt;
      jets.visible = S.power > 0.02;
      // cuttings: more of them the faster the bit goes; each keeps the rock it was cut from
      S.flow += dt * 0.34 * S.power;
      const mesh = cuttings[view.bit], lay = mesh.geometry.attributes.layer;
      const shown = Math.round(N * (0.25 + 0.75 * view.pace));
      for (let i = 0; i < N; i++) {
        const t = S.flow + i / N, round = Math.floor(t);
        if (born[i] !== round) { born[i] = round; lay.array[i] = frac(i * 0.37 + round * 0.61) < view.face.share ? view.face.below : view.face.above; if (i % N < shown) lay.needsUpdate = true; }
        if (S.power < 0.01 && S.flow === 0) { mesh.setMatrixAt(i, mm.makeScale(0, 0, 0)); continue; }
        place(i, i < shown ? frac(t) : 0, view.bit, mesh);
      }
      lay.needsUpdate = true;
      mesh.instanceMatrix.needsUpdate = true;
    },
    reset() { S.base = null; S.flow = 0; born.fill(-1); },
    offset: () => group.position.y,
  };
}
