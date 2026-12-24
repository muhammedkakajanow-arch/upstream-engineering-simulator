// The geological block below the rig (ROADMAP 1f.4): beds can be taken off, the cut can be moved into
// the block, rocks can be tapped, structures are drawn in, the well shows which beds it crosses.
// Geometry and colours come from src/geo/model.js. ILLUSTRATIVE (Class C): an invented place.
// Scale: 1 scene unit = 50 m; rig, well and the pattern of the rocks are drawn far too large.
import * as THREE from 'three';
import { BLOCK, DATUM, FAULT, FLUIDS, FOLD, INTERVALS, UNITS, UNIT_INDEX, WELL, WELL_LENGTH, faultX, inHangingWall, surfaceOf, topOf, unconformity, unitIndexAt, wellAt } from '../../geo/model.js';
import { GEOLOGY_GLSL } from './glsl.js';
import { LIGHT_GLSL, TAIL_GLSL, createBackdrop } from './rocks.js';

export const M = 50; // metres per scene unit
export const at = (x, y, d, out = new THREE.Vector3()) => out.set(x / M, -d / M, -y / M);
export const CUT_MAX = 640;
// w, h: what has to fit into the free part of the screen, in scene units
export const BLOCK_VIEWS = {
  whole: { pos: [-33, 14, 57], target: [-5, -22, -5], w: 86, h: 63 },
  section: { pos: [-4, -22, 74], target: [-5, -22, 0], w: 76, h: 50 },
  anticline: { pos: [-15, -13, 41], target: [-9, -20, -1], w: 37, h: 31 },
  syncline: { pos: [4, -15, 40], target: [9.6, -22, -1], w: 34, h: 31 },
  fault: { pos: [27, -14, 40], target: [20, -22, -1], w: 27, h: 30 },
  unconformity: { pos: [-14, 0, 32], target: [-5, -8, -1], w: 36, h: 20 },
  trap: { pos: [-12, -15, 27], target: [-9, -21, 0], w: 24, h: 13 },
  dome: { pos: [-34, 14, 34], target: [-6, -23, -8], w: 77, h: 52 },
  well: { pos: [-20, -8, 48], target: [-6, -16, 0], w: 24, h: 38 },
};
const BEDDED = { alluvium: 0.12, claystone: 0.14, conglomerate: 0.16, greyshale: 0.3, dunesand: 0.24, redmud: 0.26, limestone: 0.26, dolomite: 0.2, anhydrite: 0.12, reservoir: 0.24, blackshale: 0.3, basement: 0 };

function rockMaterial(rocks, rich) {
  return new THREE.ShaderMaterial({
    defines: rich ? { RICH: 1 } : {},
    uniforms: {
      rocks: { value: rocks }, sel: { value: -1 }, dim: { value: 0 }, fluids: { value: 0 }, clock: { value: 0 }, codes: { value: 0 }, least: { value: 0 },
      bed: { value: UNITS.map((u) => BEDDED[u.id]) },
    },
    vertexShader: /* glsl */`
      varying vec3 vP; varying vec3 vN;
      void main() { vP = position; vN = normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */`
      precision highp float; precision highp int; precision highp sampler2DArray;
      uniform sampler2DArray rocks; uniform float sel, dim, fluids, clock, codes, least; uniform float bed[${UNITS.length}];
      varying vec3 vP; varying vec3 vN;
      ${GEOLOGY_GLSL}
      ${LIGHT_GLSL}
      void main() {
        vec3 n = normalize(vN);
        vec3 g = vec3(vP.x, -vP.z, -vP.y) * ${M.toFixed(1)};
        float top = smoothstep(0.35, 0.75, n.y);
        int unit; float s, along, edge, young;
        geology(g + vec3(0.0, 0.0, 0.8 * step(0.2, n.y)), unit, s, along, edge, young);
        if (top > 0.5) unit = max(unit, int(least)); // the mesh of the laid-bare bed is coarse and touches the bed that was taken off
        if (codes > 0.5) { gl_FragColor = vec4((float(unit) + 1.0) / 16.0, gFluid(unit, g) / 4.0, 0.0, 1.0); return; }
        bool massive = unit == ${UNITS.length - 1};
        float side = step(0.7, abs(n.x));
        vec2 q = mix(vec2(along, massive ? g.z : s), vec2(g.y, massive ? g.z : s), side);
        q = mix(q, vec2(g.x, g.y), step(0.5, top));
        float layer = float(unit);
        vec4 a = texture(rocks, vec3(q / 125.0, layer));
        vec3 c = a.rgb;
        float h = a.a;
        float px = max(fwidth(g.x) + fwidth(g.y) + fwidth(g.z), 0.01) * 0.6;
        float line = (1.0 - top) * (1.0 - smoothstep(1.4 * px, 2.6 * px + 1.5, edge));
        #ifdef RICH
          vec4 b = texture(rocks, vec3(q / 517.0 + 0.31, layer));
          c *= 0.62 + 0.75 * dot(b.rgb, vec3(0.333)) / max(0.18, dot(c, vec3(0.333))) * 0.5 + 0.1 * b.a;
          h += 0.35 * b.a;
          float slow = texture(rocks, vec3(g.xy / 2300.0 + g.z / 3100.0, 0.0)).a + texture(rocks, vec3(g.yz / 1700.0 + g.x / 1500.0, 1.0)).a;
          c *= 0.80 + 0.36 * slow * 0.5 + 0.1 * a.a;
        #endif
        if (unit == 0 && top > 0.5) { // the ground: sand, tracks, the levelled pad below the rig
          vec2 w = g.xy - vec2(${WELL.x.toFixed(1)}, 26.0);
          float wind = texture(rocks, vec3(g.xy / vec2(900.0, 390.0), 4.0)).a;
          c = mix(c, vec3(0.47, 0.35, 0.23) * (0.75 + 0.5 * a.a), 0.55) * (0.72 + 0.5 * wind);
          vec2 e = abs(w - vec2(-45.0, 0.0)) - vec2(225.0, 120.0);
          float pad = 1.0 - smoothstep(-6.0, 6.0, max(e.x, e.y));
          float road = 1.0 - smoothstep(9.0, 16.0, abs(w.y - 60.0 - 40.0 * sin((g.x + 200.0) * 0.004) * step(0.0, w.x)));
          c = mix(c, vec3(0.50, 0.45, 0.38) * (0.7 + 0.5 * a.a), max(pad, road * step(0.0, w.x)) * 0.8);
          line = 0.0;
        }
        // single beds inside a unit: harder and softer, lighter and darker
        float wide = texture(rocks, vec3(along / 5200.0, s / 610.0, 3.0)).a, thin = texture(rocks, vec3(along / 2900.0 + 0.4, s / 170.0, 3.0)).a;
        float beds = (wide - 0.55) * 1.6 + (thin - 0.55) * 1.1;
        c *= 1.0 + beds * bed[unit] * 2.2 * (1.0 - top);
        h += beds * bed[unit] * 2.6 * (1.0 - top);
        #ifdef RICH
          // relief from two neighbouring samples: smoother than derivatives of the finished value
          vec2 qx = dFdx(q), qy = dFdy(q);
          float hx = texture(rocks, vec3((q + qx) / 125.0, layer)).a - a.a, hy = texture(rocks, vec3((q + qy) / 125.0, layer)).a - a.a;
          n = geoTilt(vP, n, hx, hy, 0.12);
        #endif
        c *= 1.0 - 0.62 * line;
        if (young < 0.5) {
          float f = abs(g.x - gFaultX(g.y, g.z)) * ${Math.sin(FAULT.dip).toFixed(4)};
          float gouge = 1.0 - smoothstep(5.0, 11.0 + px, f);
          c = mix(c, vec3(0.33, 0.28, 0.24) * (0.5 + 0.9 * a.a), 0.75 * gouge * (1.0 - top * 0.6));
          c *= 1.0 - 0.75 * (1.0 - smoothstep(1.6 * px, 2.8 * px + 1.0, f));
        }
        if (fluids > 0.0) {
          float k = gFluid(unit, g);
          vec3 tint = k < 0.5 ? c : k < 1.5 ? vec3(0.95, 0.30, 0.16) : k < 2.5 ? vec3(0.10, 0.42, 0.13) : vec3(0.12, 0.36, 0.72);
          c = mix(c, tint * (0.35 + 1.1 * a.a), k < 0.5 ? 0.0 : 0.62 * fluids);
          if (k > 0.5 && g.x < ${FLUIDS.xMax.toFixed(1)}) c *= 1.0 - 0.5 * fluids * (1.0 - smoothstep(px, 2.0 * px, min(abs(g.z - ${FLUIDS.gasOil.toFixed(1)}), abs(g.z - ${FLUIDS.oilWater.toFixed(1)}))));
        }
        float mine = sel < -0.5 ? 0.0 : 1.0 - step(0.5, abs(sel - layer));
        if (sel > -0.5) {
          float grey = dot(c, vec3(0.3, 0.5, 0.2));
          c = mix(mix(vec3(grey), c, 0.35) * 0.42, c * (1.12 + 0.07 * sin(clock * 3.0)), mine);
        }
        c *= 1.0 - dim;
        float ao = mix(0.55, 1.0, smoothstep(0.1, 0.75, a.a));
        ao *= mix(1.0, 0.72, smoothstep(-34.0, -46.0, vP.y) * (1.0 - top));
        vec3 v = normalize(cameraPosition - vP);
        vec3 lit = geoLight(c, n, v, ao, massive || unit == ${UNIT_INDEX.anhydrite} ? 0.35 : 0.08);
        gl_FragColor = vec4(lit, 1.0);
        ${TAIL_GLSL}
      }`,
  });
}

/** Top, front, back and the two ends of the block; heights follow the beds that are still there. */
function blockGeometry(nx, ny) {
  const top = (nx + 1) * (ny + 1), wallX = (nx + 1) * 2, wallY = (ny + 1) * 2;
  const count = top + wallX * 2 + wallY * 2;
  const pos = new Float32Array(count * 3), nor = new Float32Array(count * 3), idx = [];
  const T = (i, j) => j * (nx + 1) + i;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) idx.push(T(i, j), T(i + 1, j), T(i, j + 1), T(i + 1, j), T(i + 1, j + 1), T(i, j + 1));
  const strip = (at0, n, flip) => { for (let i = 0; i < n; i++) { const a = at0 + i * 2; idx.push(...(flip ? [a, a + 2, a + 1, a + 2, a + 3, a + 1] : [a, a + 1, a + 2, a + 2, a + 1, a + 3])); } };
  const F = top, B = F + wallX, L = B + wallX, R = L + wallY;
  strip(F, nx, false);
  strip(B, nx, true);
  strip(L, ny, true);
  strip(R, ny, false);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3).setUsage(THREE.DynamicDrawUsage));
  g.setIndex(idx);
  const wallNormals = [[F, wallX, 0, 1], [B, wallX, 0, -1], [L, wallY, -1, 0], [R, wallY, 1, 0]];
  for (const [a, n, x, z] of wallNormals) for (let k = 0; k < n; k++) nor.set([x, 0, z], (a + k) * 3);
  const X = (i) => BLOCK.x0 + ((BLOCK.x1 - BLOCK.x0) * i) / nx;
  /** depth(x, y): upper side of the block; cut: where the front lies (m to the north). */
  g.userData.shape = (depth, cut) => {
    const Y = (j) => cut + ((BLOCK.y1 - cut) * j) / ny;
    const put = (k, x, y, d) => { pos[k * 3] = x / M; pos[k * 3 + 1] = -d / M; pos[k * 3 + 2] = -y / M; };
    const H = new Float32Array(top);
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { H[T(i, j)] = Math.min(BLOCK.depth - 5, depth(X(i), Y(j))); put(T(i, j), X(i), Y(j), H[T(i, j)]); }
    const sx = (BLOCK.x1 - BLOCK.x0) / nx, sy = (BLOCK.y1 - cut) / ny;
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
      const i0 = Math.max(0, i - 1), i1 = Math.min(nx, i + 1), j0 = Math.max(0, j - 1), j1 = Math.min(ny, j + 1);
      const dx = (H[T(i1, j)] - H[T(i0, j)]) / ((i1 - i0) * sx), dy = (H[T(i, j1)] - H[T(i, j0)]) / ((j1 - j0) * sy);
      const l = Math.hypot(dx, dy, 1); // height = -depth, north = -z
      nor.set([dx / l, 1 / l, -dy / l], T(i, j) * 3);
    }
    for (let i = 0; i <= nx; i++) for (const [a, j] of [[F, 0], [B, ny]]) { put(a + i * 2, X(i), Y(j), H[T(i, j)]); put(a + i * 2 + 1, X(i), Y(j), BLOCK.depth); }
    for (let j = 0; j <= ny; j++) for (const [a, i] of [[L, 0], [R, nx]]) { put(a + j * 2, X(i), Y(j), H[T(i, j)]); put(a + j * 2 + 1, X(i), Y(j), BLOCK.depth); }
    g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true;
    g.computeBoundingSphere();
    g.computeBoundingBox();
  };
  return g;
}

/** A small rig, drawn about six times too large so that it can be seen. */
function miniRig() {
  const boxes = [];
  const v = (x, y, z) => new THREE.Vector3(x, y, z);
  const bar = (p, q, w, color) => { const d = q.clone().sub(p); boxes.push({ p: p.clone().add(q).multiplyScalar(0.5), q: new THREE.Quaternion().setFromUnitVectors(v(0, 1, 0), d.clone().normalize()), s: v(w, d.length(), w), color }); };
  const box = (x, y, z, sx, sy, sz, color) => boxes.push({ p: v(x, y, z), q: new THREE.Quaternion(), s: v(sx, sy, sz), color });
  const Y = 0xe0a21c, S = 0x51606e, G = 0x5f7350, W = 0xd9d8d2, B = 0x2f62a0;
  const f = 0.62, foot = 0.42, head = 0.12, h = 4.4;
  for (const x of [-1, 1]) for (const z of [-1, 1]) { bar(v(x * 0.62, 0, z * 0.55), v(x * 0.62, f, z * 0.55), 0.07, S); bar(v(x * foot, f, z * foot), v(x * head, h, z * head), 0.05, Y); }
  const k = (y) => foot + ((head - foot) * (y - f)) / (h - f);
  for (let i = 0; i < 6; i++) {
    const y0 = f + ((h - f) * i) / 6, y1 = f + ((h - f) * (i + 1)) / 6, a = k(y0), b = k(y1);
    for (const [p, q] of [[[-1, -1], [1, -1]], [[1, -1], [1, 1]], [[1, 1], [-1, 1]], [[-1, 1], [-1, -1]]]) { bar(v(p[0] * a, y0, p[1] * a), v(q[0] * b, y1, q[1] * b), 0.022, Y); bar(v(p[0] * b, y1, p[1] * b), v(q[0] * b, y1, q[1] * b), 0.022, Y); }
  }
  for (const x of [-0.62, 0.62]) { bar(v(x, 0, -0.55), v(x, f, 0.55), 0.035, S); bar(v(x, 0, 0.55), v(x, f, -0.55), 0.035, S); }
  box(0, f, 0, 1.6, 0.06, 1.35, S);
  box(0, h + 0.05, 0, 0.34, 0.1, 0.3, Y);
  box(-0.62, f + 0.2, 0.3, 0.3, 0.34, 0.4, W);
  box(0.66, f + 0.2, -0.3, 0.3, 0.34, 0.5, W);
  bar(v(0, 0.02, 0), v(0, 3.0, 0), 0.035, 0x39414a);
  box(0, 2.95, 0, 0.16, 0.4, 0.16, B);
  for (let i = 0; i < 3; i++) box(-2.1 - i * 1.15, 0.17, 0.8, 1.05, 0.3, 0.42, G);
  for (let i = 0; i < 2; i++) { box(-2.2 - i * 1.2, 0.14, 1.6, 0.7, 0.24, 0.3, B); box(-1.8 - i * 1.2, 0.16, 1.6, 0.16, 0.3, 0.2, 0xa52a20); }
  for (let i = 0; i < 4; i++) box(-2.0 - i * 0.7, 0.2, -1.0, 0.55, 0.36, 0.3, i ? Y : W);
  for (let i = 0; i < 8; i++) bar(v(1.6 + i * 0.07, 0.12, 0.4), v(1.6 + i * 0.07, 0.12, 2.0), 0.035, 0x454d57);
  bar(v(0.9, f, 0.9), v(1.8, 0.1, 1.0), 0.09, Y);
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ roughness: 0.55, metalness: 0.15 }), boxes.length);
  const m = new THREE.Matrix4(), c = new THREE.Color();
  boxes.forEach((b, i) => { mesh.setMatrixAt(i, m.compose(b.p, b.q, b.s)); mesh.setColorAt(i, c.setHex(b.color)); });
  mesh.frustumCulled = false;
  return mesh;
}

class WellCurve extends THREE.Curve {
  constructor(a, b) { super(); this.a = a; this.b = b; }

  getPoint(t, out = new THREE.Vector3()) { const p = wellAt(this.a + (this.b - this.a) * t); return at(p.x, p.y - 7, p.d, out); }
}
const flatMat = (color, extra = {}) => new THREE.MeshBasicMaterial({ color, toneMapped: false, ...extra });
class Line3 extends THREE.Curve { constructor(pts) { super(); this.pts = pts; } getPoint(t, out = new THREE.Vector3()) { const k = t * (this.pts.length - 1), i = Math.min(this.pts.length - 2, Math.floor(k)); return out.lerpVectors(this.pts[i], this.pts[i + 1], k - i); } }

export function createBlockView({ rocks, rich = true, cells = [128, 32] }) {
  const group = new THREE.Group();
  group.name = 'geoBlock';
  const material = rockMaterial(rocks, rich);
  const U = material.uniforms;
  const geometry = blockGeometry(...cells);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'block';
  group.add(mesh, createBackdrop(220));

  // floor under the block with a soft shadow
  const plinth = new THREE.Mesh(new THREE.PlaneGeometry(190, 120).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    vertexShader: 'varying vec2 q; void main() { q = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying vec2 q; void main() { vec2 e = max(abs(q) - vec2(31.0, 8.0), 0.0); float s = exp(-length(e) * 0.17); gl_FragColor = vec4(0.0, 0.0, 0.0, 0.75 * s); }',
  }));
  plinth.position.set(0, -BLOCK.depth / M - 0.02, -9);
  group.add(plinth);

  const rig = miniRig();
  rig.position.copy(at(WELL.x, 26, 0));
  group.add(rig);

  // ------------------------------------------------------------ depth scale
  const ruler = new THREE.Group();
  const ticks = [];
  for (let d = 0; d <= BLOCK.depth; d += 100) ticks.push(d);
  const white = flatMat(0xdfe6ea);
  const RX = BLOCK.x0 / M - 0.7;
  const bars = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), white, ticks.length + 1);
  const mm = new THREE.Matrix4();
  bars.setMatrixAt(0, mm.makeScale(0.07, BLOCK.depth / M, 0.07).setPosition(RX, -BLOCK.depth / M / 2, 0));
  ticks.forEach((d, i) => { const w = d % 500 ? 0.45 : 1.05; bars.setMatrixAt(i + 1, mm.makeScale(w, d % 500 ? 0.05 : 0.09, 0.07).setPosition(RX - w / 2, -d / M, 0)); });
  ruler.add(bars);
  group.add(ruler);

  // ------------------------------------------------------------ well
  const wellGroup = new THREE.Group();
  const SEG = 300, RAD = 10;
  const drilled = new THREE.Mesh(new THREE.TubeGeometry(new WellCurve(0, WELL_LENGTH), SEG, 0.15, RAD), new THREE.MeshStandardMaterial({ color: 0xe9edf0, metalness: 0.55, roughness: 0.3, emissive: 0x3b4650 }));
  const halo = new THREE.Mesh(new THREE.TubeGeometry(new WellCurve(0, WELL_LENGTH), SEG, 0.24, RAD), flatMat(0x0c1116, { side: THREE.BackSide }));
  const plan = new THREE.InstancedMesh(new THREE.SphereGeometry(0.13, 8, 6), flatMat(0xffe08a), 60);
  { const c = new WellCurve(0, WELL_LENGTH); for (let i = 0; i < 60; i++) { const p = c.getPoint((i + 0.5) / 60); plan.setMatrixAt(i, mm.makeTranslation(p.x, p.y, p.z)); } }
  const bit = new THREE.Mesh(new THREE.ConeGeometry(0.4, 0.75, 12).rotateX(Math.PI), new THREE.MeshStandardMaterial({ color: 0xffb020, emissive: 0x7a4a00, metalness: 0.4, roughness: 0.4 }));
  const rings = new THREE.InstancedMesh(new THREE.TorusGeometry(0.33, 0.07, 6, 20).rotateX(Math.PI / 2), flatMat(0xffd257), INTERVALS.length - 1);
  INTERVALS.slice(1).forEach((v, i) => { const p = wellAt(v.from); const o = at(p.x, p.y - 7, p.d); mm.makeRotationZ(-p.inc); mm.setPosition(o); rings.setMatrixAt(i, mm); });
  rings.count = 0;
  plan.frustumCulled = rings.frustumCulled = false;
  wellGroup.add(halo, drilled, plan, bit, rings);
  group.add(wellGroup);

  // ------------------------------------------------------------ lines that explain the structures
  const notes = new THREE.Group();
  group.add(notes);
  const PAINT = { axis: 0xffffff, bed: 0xffd257, move: 0xff6a3d, old: 0xffffff, contact: 0x9fe0ff };
  const S = { level: 0, shown: 0, from: null, cut: 0, unit: -1, structure: null, md: 0, clock: 0, sel: 0, fluid: 0, fluidTo: 0 };
  const near = (x, d) => at(x, S.cut - 4, d);
  function stroke(pts, color, width = 0.09, dashed = false) {
    const c = new Line3(pts), n = Math.max(2, pts.length * 2);
    if (!dashed) { notes.add(new THREE.Mesh(new THREE.TubeGeometry(c, n, width, 6), flatMat(color)), new THREE.Mesh(new THREE.TubeGeometry(c, n, width * 1.7, 6), flatMat(0x0c1116, { side: THREE.BackSide }))); return; }
    const L = pts[0].distanceTo(pts[pts.length - 1]), k = Math.max(3, Math.round(L / 1.5));
    for (let i = 0; i < k; i++) notes.add(new THREE.Mesh(new THREE.TubeGeometry(new Line3([c.getPoint(i / k), c.getPoint((i + 0.6) / k)]), 1, width, 6), flatMat(color)));
  }
  function arrow(p, q, color) {
    const d = q.clone().sub(p), l = d.length();
    stroke([p, p.clone().addScaledVector(d, 1 - 0.9 / l)], color, 0.13);
    const c = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.05, 14), flatMat(color));
    c.position.copy(q).addScaledVector(d.normalize(), -0.5);
    c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d);
    notes.add(c);
  }
  /** Top of a unit along the cut, in pieces without the fault. */
  function bedLine(i, x0, x1, color, width) {
    let run = [];
    const flush = () => { if (run.length > 1) stroke(run, color, width); run = []; };
    let was = null;
    for (let x = x0; x <= x1; x += 16) {
      const d = topOf(i, x, S.cut);
      if (d === null || d > BLOCK.depth || (was !== null && Math.abs(d - was) > 90)) flush();
      was = d;
      if (d !== null && d < BLOCK.depth) run.push(near(x, d));
    }
    flush();
  }
  function drawNotes() {
    for (const o of notes.children) { o.geometry.dispose(); o.material.dispose(); }
    notes.clear();
    const y = S.cut, k = S.structure;
    if (!k || S.level > 0) return;
    const A = FOLD.anticline;
    const res = UNIT_INDEX.reservoir, lime = UNIT_INDEX.limestone;
    if (k === 'anticline' || k === 'syncline') {
      const f = FOLD[k];
      stroke([near(f.x, 120), near(f.x, 2240)], PAINT.axis, 0.075, true);
      const [x0, x1] = k === 'anticline' ? [-1350, 60] : [-60, 800];
      bedLine(lime, x0, x1, PAINT.bed, 0.1);
      bedLine(res, x0, x1, PAINT.bed, 0.1);
      const s = k === 'anticline' ? 1 : -1;
      for (const side of [-1, 1]) { const x = f.x + side * f.width * 0.45, x2 = f.x + side * f.width * 0.85, i = UNIT_INDEX.dunesand + 1; const d = (q) => (topOf(i, q, y) ?? unconformity(q, y) + 90) + 65; arrow(...(s > 0 ? [near(x, d(x)), near(x2, d(x2))] : [near(x2, d(x2)), near(x, d(x))]), PAINT.move); }
    }
    if (k === 'fault') {
      const p = (d) => near(faultX(y, d), d);
      stroke([p(unconformity(faultX(y, DATUM), y)), p(Math.min(2290, DATUM + (BLOCK.x1 - FAULT.x - FAULT.strike * y) * Math.tan(FAULT.dip)))], PAINT.move, 0.12);
      const ux = Math.cos(FAULT.dip), ud = Math.sin(FAULT.dip);
      const half = (d, off, sign) => { const x = faultX(y, d) + off; arrow(near(x - sign * ux * 95, d - sign * ud * 95), near(x + sign * ux * 95, d + sign * ud * 95), PAINT.axis); };
      half(1180, 120, 1);
      half(1180, -120, -1);
      bedLine(lime, 380, 1590, PAINT.bed, 0.1);
      bedLine(res, 380, 1590, PAINT.bed, 0.1);
    }
    if (k === 'unconformity') {
      const pts = [];
      for (let x = BLOCK.x0; x <= BLOCK.x1; x += 20) pts.push(near(x, unconformity(x, y)));
      stroke(pts, PAINT.bed, 0.11);
      for (const i of [UNIT_INDEX.dunesand, UNIT_INDEX.redmud]) bedLine(i, -1000, 100, PAINT.axis, 0.06);
    }
    if (k === 'trap') {
      bedLine(res, -1100, 200, PAINT.axis, 0.08);
      for (const d of [FLUIDS.gasOil, FLUIDS.oilWater]) {
        let a = null, b = null;
        for (let x = A.x - 700; x < A.x + 700; x += 4) if (unitIndexAt(x, y, d) === res) { if (a === null) a = x; b = x; }
        if (a !== null) stroke([near(a, d), near(b, d)], PAINT.contact, 0.07);
      }
    }
  }

  // ------------------------------------------------------------ state
  const dune = (x, y) => { const r = Math.hypot((x - WELL.x + 45) / 2, y - 26); return -Math.min(1, Math.max(0, (r - 150) / 260)) * (7 + 5 * Math.sin(x * 0.011 + y * 0.004) + 4 * Math.sin(x * 0.027 - y * 0.013)); };
  const upper = (i, x, y) => (i === 0 ? dune(x, y) : surfaceOf(i, x, y));
  let shownLevel = 0; // follows S.level, may lie between two beds during the change
  function shape() {
    U.least.value = Math.floor(shownLevel + 1e-6);
    const a = Math.floor(shownLevel), k = shownLevel - a, e = k * k * (3 - 2 * k);
    geometry.userData.shape(e > 0 ? (x, y) => upper(a, x, y) * (1 - e) + upper(a + 1, x, y) * e : (x, y) => upper(a, x, y), S.cut);
    rig.visible = shownLevel < 0.02 && S.cut < 30;
  }
  function setMd(md) {
    S.md = Math.max(0, Math.min(WELL_LENGTH, md));
    const n = Math.round((S.md / WELL_LENGTH) * SEG) * RAD * 6;
    drilled.geometry.setDrawRange(0, n);
    halo.geometry.setDrawRange(0, n);
    const p = wellAt(S.md);
    at(p.x, p.y - 7, p.d, bit.position);
    bit.rotation.z = -p.inc;
    rings.count = INTERVALS.filter((v) => v.from > 0 && v.from <= S.md).length;
  }
  shape();
  setMd(WELL_LENGTH);

  const ray = new THREE.Raycaster();
  return {
    group, state: S,
    /** Takes off everything above unit i; 0 = the whole block. */
    setLevel(i, instant = false) { S.level = Math.max(0, Math.min(UNITS.length - 1, i)); if (instant) { shownLevel = S.level; shape(); } drawNotes(); },
    setCut(y) { S.cut = Math.max(0, Math.min(CUT_MAX, y)); shape(); drawNotes(); },
    setUnit(i) { S.unit = i; U.sel.value = i; },
    setStructure(id) { S.structure = id; S.fluidTo = id === 'trap' ? 1 : 0; drawNotes(); },
    /** Places for the words of the structure that is drawn in: [[text key, x, depth]]. */
    tags() {
      const k = S.structure, y = S.cut;
      if (!k || S.level > 0) return [];
      const spots = {
        anticline: [['tag', FOLD.anticline.x, 560]], syncline: [['tag', FOLD.syncline.x, 780]],
        fault: [['tag', faultX(y, 560), 560], ['down', faultX(y, 900) + 260, 860], ['up', faultX(y, 1400) - 330, 1500]],
        unconformity: [['tag', -900, unconformity(-900, y) + 4]],
        trap: [['seal', FOLD.anticline.x - 20, 950], ['gas', FOLD.anticline.x - 75, 1036], ['liquid', FOLD.anticline.x + 110, 1104], ['water', FOLD.anticline.x + 330, 1190]],
      }[k];
      return spots.map(([key, x, d]) => ({ key, pos: [x / M, -d / M, -(y - 6) / M] }));
    },
    setMd,
    showWell(on) { wellGroup.visible = on; },
    pick(origin, direction) {
      ray.set(origin, direction);
      const hit = ray.intersectObject(mesh)[0];
      if (!hit) return null;
      const g = { x: hit.point.x * M, y: -hit.point.z * M, d: -hit.point.y * M + (hit.face.normal.y > 0.2 ? 1 : 0) };
      return { ...g, unit: unitIndexAt(g.x, g.y, g.d), hanging: inHangingWall(g.x, g.y, g.d) };
    },
    /** Unit under a point of the front, for labels: [{ i, x, d }] in the middle of every bed at x. */
    column(x) {
      const out = [];
      let from = surfaceOf(S.level, x, S.cut), cur = unitIndexAt(x, S.cut, from + 1);
      for (let d = from + 8; d <= BLOCK.depth; d += 8) {
        const i = d >= BLOCK.depth - 8 ? -2 : unitIndexAt(x, S.cut, d);
        if (i === cur) continue;
        out.push({ i: cur, x, from, to: d, d: (from + d) / 2 });
        cur = i;
        from = d;
      }
      return out;
    },
    /** For the check against the model: draws unit numbers instead of rock. */
    codes(on) { U.codes.value = on ? 1 : 0; group.children.forEach((o) => { if (o !== mesh) o.visible = !on; }); },
    update(dt) {
      S.clock += dt;
      U.clock.value = S.clock;
      if (shownLevel !== S.level) {
        const step = dt * Math.max(2.2, Math.abs(S.level - shownLevel) * 3);
        shownLevel = shownLevel < S.level ? Math.min(S.level, shownLevel + step) : Math.max(S.level, shownLevel - step);
        shape();
      }
      if (U.fluids.value !== S.fluidTo) U.fluids.value = S.fluidTo > U.fluids.value ? Math.min(1, U.fluids.value + dt * 1.6) : Math.max(0, U.fluids.value - dt * 3);
      bit.rotation.y += dt * 4;
    },
    dispose() { geometry.dispose(); material.dispose(); },
  };
}
