// The well from inside (ROADMAP 1c.2, 1h.2): one cut through rock, casing, cement, drill string and bit
// with the mud going down inside the pipe and up the annulus. It crosses the same rocks at the same
// depths along the hole as the geological block (../geo/model.js), but the hole is drawn straight.
// ILLUSTRATIVE (Class C) and NOT TO SCALE: depth is pressed together (about 60 m per scene unit), the
// width is drawn many times too large. Casing depth, tools and particle speed are placeholders; the
// particles only show direction, they are no flow calculation.
import * as THREE from 'three';
import { INTERVALS, UNITS, WELL_LENGTH } from '../geo/model.js';

export const WELL = { top: -3, shoe: -15.2, collars: -22, bitTop: -27.4, bottom: -29, pipeR: 0.42, collarR: 0.62, holeR: 1.25, casingR: 1.42 };
export const WELL_VIEW = { pos: [9, -13, 27], target: [0, -16.5, 0] };
const FLOOR = -36, W = WELL;
export const PER_UNIT = WELL_LENGTH / (W.top - W.bottom); // metres along the hole per scene unit
export const yAt = (md) => W.top - md / PER_UNIT;
export const mdAt = (y) => (W.top - y) * PER_UNIT;
/** Depth along the hole of the casing shoe. */
export const SHOE = mdAt(W.shoe);
// what can be pointed at; `scene.well.<key>` is its name, `geology.hole.parts.<key>` what it does
export const PARTS = ['casing', 'cement', 'open', 'pipe', 'collars', 'bit', 'annulus', 'mud', 'cuttings'];

/** Sizes with the hole drilled to `md` and the bit standing at `at` (both along the hole). */
export function wellAtDepth(md = WELL_LENGTH, at = md) {
  const cased = md > SHOE + 1, bottom = yAt(md), bitY = Math.max(bottom, yAt(at));
  return {
    ...W, cased, bottom, bitBottom: bitY, bitTop: bitY + W.bitTop - W.bottom, collars: Math.min(W.top, bitY + W.collars - W.bottom),
    // before the casing is run the top part of the hole is as wide as the casing will need it
    holeR: cased ? W.holeR : W.casingR + 0.26, bitK: cased ? 1 : (W.casingR + 0.26) / W.holeR,
  };
}
/** Points for the names of the parts: { key: [x, y, z] }; a part that is not there is left out. */
export function partPoints(v = wellAtDepth()) {
  const r = v.holeR, mid = (a, b) => (a + b) / 2, out = { pipe: [0.5, Math.max(v.collars + 0.8, mid(W.top, v.collars) + 1), 0.2], collars: [0.7, mid(v.collars, v.bitTop), 0.3], bit: [1, v.bitTop - 0.7, 0.4], annulus: [-0.95 * r * 0.85, mid(v.collars, v.bitTop) + 1, 0.2] };
  if (v.collars > W.top - 1.6) delete out.pipe;
  if (v.bitTop > W.top - 1.2) { delete out.collars; delete out.annulus; }
  if (v.cased) { out.casing = [-1.6, -7, 0]; out.cement = [-1.75, -12.3, 0]; if (v.bottom < W.shoe - 3) out.open = [-W.holeR, W.shoe - 1.6, 0]; }
  return out;
}

/** The few names on the plain view of a tour: [x, y, z, key], text `scene.well.<key>`. */
export const WELL_LABELS = [...['casing', 'cement', 'pipe', 'collars'].map((k) => [...partPoints()[k], k]), [-6.5, -22.5, 0, 'rock']];

/** Path of one mud particle, u in 0..1: down inside the string, around the bit, up the annulus. */
export function mudPoint(u, side, jitter = 0, w = W) {
  const down = 0.4, low = w.bitBottom === undefined ? w.bottom : w.bitBottom;
  if (u < down) return { x: jitter * 0.22, y: w.top + (low - 0.05 - w.top) * (u / down), phase: 'down' };
  if (u < down + 0.04) { const k = (u - down) / 0.04; return { x: side * (0.1 + 0.85 * k), y: Math.min(w.top, low - 0.1 + 0.25 * k * k), phase: 'bit' }; }
  const k = (u - down - 0.04) / (1 - down - 0.04);
  const y = Math.min(w.top, low + 0.15) + Math.max(0, w.top - low - 0.15) * k;
  const r0 = y < w.bitTop ? 0.98 * (w.bitK || 1) : y < w.collars ? w.collarR + 0.09 : w.pipeR + 0.12;
  const wall = w.cased === false ? w.holeR : W.holeR;
  return { x: side * (r0 + (wall - 0.1 - r0) * (0.5 + 0.5 * jitter)), y, phase: 'up' };
}

// plain colours until the pictures of the rocks are there (./geology/rocks.js)
const PLAIN = { alluvium: 0xb9a27a, claystone: 0x8c7458, conglomerate: 0xa9927a, greyshale: 0x6f757c, dunesand: 0xc08a52, redmud: 0x7d4234, limestone: 0xb7ae97, dolomite: 0xa3957a, anhydrite: 0xcfcdc6, reservoir: 0xd0c08f, blackshale: 0x34353a, basement: 0xa08d88 };
/** The rock column in pieces of one rock and one width of hole: { i, y0, y1, r }. */
export function column() {
  const out = [];
  INTERVALS.forEach((v, k) => {
    const y0 = yAt(v.from), y1 = k === INTERVALS.length - 1 ? FLOOR : yAt(v.to);
    for (const [a, b, r] of [[y0, Math.max(y1, W.shoe), W.casingR + 0.26], [Math.min(y0, W.shoe), Math.max(y1, W.bottom), W.holeR], [Math.min(y0, W.bottom), y1, 0]]) if (a - b > 1e-6) out.push({ i: v.i, y0: a, y1: b, r });
  });
  return out;
}
const tint = new THREE.Color();
function paint(g, i) { // colour for the plain material, number of the rock for the pictures
  const n = g.attributes.position.count, c = new Float32Array(n * 3);
  tint.setHex(PLAIN[UNITS[i].id]);
  for (let k = 0; k < n; k++) tint.toArray(c, k * 3);
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  g.setAttribute('layer', new THREE.BufferAttribute(new Float32Array(n).fill(i), 1));
  return g;
}
function slab({ i, y0, y1, r }) {
  const X = 30, D = 11, s = new THREE.Shape();
  s.moveTo(-X, 0);
  if (r > 0) { s.lineTo(-r, 0); s.absarc(0, 0, r, Math.PI, 0, true); } // half bore, open to the viewer
  s.lineTo(X, 0);
  s.lineTo(X, D);
  s.lineTo(-X, D);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: y0 - y1, bevelEnabled: false, curveSegments: 20 });
  g.rotateX(-Math.PI / 2); // shape y -> -z, depth -> +y
  g.translate(0, y1, 0);
  const uv = g.attributes.uv, p = g.attributes.position;
  for (let k = 0; k < uv.count; k++) uv.setXY(k, p.getX(k) / 7, (p.getY(k) + p.getZ(k)) / 7);
  return paint(g, i);
}
function merged(list) {
  const out = new THREE.BufferGeometry();
  for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 3], ['layer', 1]]) {
    const a = new Float32Array(list.reduce((s, g) => s + g.attributes[name].array.length, 0));
    let n = 0;
    for (const g of list) { a.set(g.attributes[name].array, n); n += g.attributes[name].array.length; }
    out.setAttribute(name, new THREE.BufferAttribute(a, size));
  }
  list.forEach((g) => g.dispose());
  return out;
}

const halfPipe = (r, y0, y1, seg = 28) => new THREE.CylinderGeometry(r, r, y0 - y1, seg, 1, true, Math.PI / 2, Math.PI).translate(0, (y0 + y1) / 2, 0);
const shell = (r, y0, y1, mat, seg) => new THREE.Mesh(halfPipe(r, y0, y1, seg), mat);

export function createSubsurface(applySet) {
  const group = new THREE.Group();
  group.name = 'subsurface';
  const pieces = column();
  const plain = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });
  if (applySet) { applySet(plain, 'ground', { tint: true, normalScale: 1.4 }, 1); plain.metalnessMap = null; plain.metalness = 0; }
  const rock = new THREE.Mesh(merged(pieces.map(slab)), plain);
  // rock that the bit has not reached yet, and the bottom of the hole
  const plug = new THREE.Mesh(new THREE.BufferGeometry(), plain), floor = new THREE.Mesh(new THREE.CircleGeometry(1, 28, 0, Math.PI).rotateX(-Math.PI / 2), plain);
  plug.frustumCulled = false;
  group.add(rock, plug, floor);
  function fill(v) {
    const list = [];
    for (const { i, y0, y1, r } of pieces) {
      const a = Math.min(y0, v.bottom);
      if (r === 0 || a - y1 < 1e-6) continue;
      const g = new THREE.PlaneGeometry(2 * r, a - y1).translate(0, (a + y1) / 2, 0).toNonIndexed(), uv = g.attributes.uv, p = g.attributes.position;
      for (let k = 0; k < uv.count; k++) uv.setXY(k, p.getX(k) / 7, p.getY(k) / 7);
      list.push(paint(g, i));
    }
    plug.geometry.dispose();
    plug.visible = list.length > 0;
    plug.geometry = list.length ? merged(list) : new THREE.BufferGeometry();
    paint(floor.geometry, (pieces.find((q) => q.y1 < v.bottom - 1e-6) || pieces[pieces.length - 1]).i);
    floor.position.y = v.bottom + 0.005;
    floor.scale.set(v.holeR, 1, v.holeR);
  }

  const std = (o) => new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, ...o });
  const steel = std({ color: 0x8f979f, metalness: 0.85, roughness: 0.38 });
  const cement = std({ color: 0xb8b6ae, roughness: 0.95 });
  const pipe = std({ color: 0x4d5968, metalness: 0.75, roughness: 0.4 });
  // edges of the cut shells: thin strips that show the wall thickness
  const strip = (into, x0, x1, y0, y1, mat, z = 0.01) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, y0 - y1), mat); m.position.set((x0 + x1) / 2, (y0 + y1) / 2, z); into.add(m); };
  const sides = (into, a, b, ...rest) => { strip(into, -b, -a, ...rest); strip(into, a, b, ...rest); };
  const casing = new THREE.Group();
  casing.add(shell(W.casingR + 0.25, W.top, W.shoe, cement), shell(W.casingR + 0.05, W.top, W.shoe - 0.1, steel), shell(W.casingR, W.top, W.shoe - 0.1, steel));
  sides(casing, W.casingR + 0.05, W.casingR + 0.26, W.top, W.shoe, cement);
  sides(casing, W.casingR - 0.03, W.casingR + 0.06, W.top, W.shoe - 0.1, steel, 0.015);
  group.add(casing);

  // the string hangs from the top: a pipe of any length, joints at equal distances above the collars
  const string = new THREE.Group(); // one unit long, from 0 down to -1
  string.add(shell(W.pipeR, 0, -1, pipe), shell(W.pipeR - 0.1, 0, -1, pipe));
  sides(string, W.pipeR - 0.1, W.pipeR, 0, -1, pipe, 0.02);
  const joints = [];
  for (let k = 0; k < 6; k++) { const j = new THREE.Group(); j.add(shell(W.pipeR + 0.1, 0.55, 0, pipe)); sides(j, W.pipeR - 0.02, W.pipeR + 0.1, 0.55, 0, pipe, 0.025); joints.push(j); group.add(j); }
  // everything that keeps its distance from the bit; y = 0 at the lowest point of the bit
  const lower = new THREE.Group(), L = { collars: W.collars - W.bottom, bitTop: W.bitTop - W.bottom };
  lower.add(shell(W.collarR, L.collars, L.bitTop, pipe), shell(W.collarR - 0.26, L.collars, L.bitTop, pipe));
  sides(lower, W.collarR - 0.26, W.collarR, L.collars, L.bitTop, pipe, 0.02);
  for (const y of [L.bitTop + 0.9, L.bitTop + 3.4]) { // stabilizers: blades that keep the collars in the middle of the hole
    lower.add(shell(W.collarR + 0.06, y + 0.9, y, steel));
    for (const a of [0.55, 1.57, 2.6]) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.8, W.holeR - W.collarR - 0.08), steel); b.position.set(Math.cos(a) * -(W.holeR + W.collarR) / 2, y + 0.45, -Math.sin(a) * (W.holeR + W.collarR) / 2); b.rotation.y = Math.PI / 2 - a; lower.add(b); }
  }
  const bit = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x59606a, metalness: 0.8, roughness: 0.35 });
  const cutMat = new THREE.MeshStandardMaterial({ color: 0x16181b, metalness: 0.4, roughness: 0.25 });
  const T = L.bitTop;
  bit.add(new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.78, 0.75, 24).translate(0, T - 0.35, 0), bodyMat));
  bit.add(new THREE.Mesh(new THREE.SphereGeometry(0.8, 24, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).scale(1, 0.75, 1).translate(0, T - 0.7, 0), bodyMat));
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2;
    bit.add(new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.15, 6, 14, Math.PI * 0.62).rotateZ(-Math.PI / 2).translate(0.34, T - 0.62, 0).rotateY(a), bodyMat));
    for (let c = 0; c < 5; c++) {
      const t = -0.25 - c * 0.3, r = 0.34 + Math.cos(t) * 0.8, y = T - 0.62 + Math.sin(t) * 0.86;
      bit.add(new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.08, 10).rotateX(Math.PI / 2).translate(r, y, 0.16).rotateY(a), cutMat));
    }
  }
  lower.add(bit);
  group.add(string, lower);

  const N = { mud: 210, cut: 70 };
  const mud = new THREE.InstancedMesh(new THREE.SphereGeometry(0.075, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff }), N.mud);
  const cuttings = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.075, 0), new THREE.MeshStandardMaterial({ color: 0x5b4326, roughness: 1 }), N.cut);
  const cDown = new THREE.Color(0.1, 0.62, 0.95), cUp = new THREE.Color(0.78, 0.5, 0.2), c = new THREE.Color();
  for (let i = 0; i < N.mud; i++) mud.setColorAt(i, cDown);
  mud.frustumCulled = cuttings.frustumCulled = false;
  group.add(mud, cuttings);
  const m = new THREE.Matrix4(), e = new THREE.Euler(), s3 = new THREE.Vector3();
  let phase = 0, now = null, hole = NaN, at = NaN;
  /** Hole drilled to `md`, bit at `bitMd` (it cannot be deeper), both in metres along the hole. */
  function setDepth(md = WELL_LENGTH, bitMd = md) {
    const h = Math.max(4, Math.min(WELL_LENGTH, md)), b = Math.max(4, Math.min(h, bitMd));
    if (h === hole && b === at) return;
    const v = wellAtDepth(h, b), was = now;
    now = v;
    if (h !== hole) { fill(v); casing.visible = v.cased; }
    hole = h;
    at = b;
    lower.position.y = v.bitBottom;
    if (!was || was.bitK !== v.bitK) bit.scale.set(v.bitK, 1, v.bitK);
    // close to the surface only the part below the top is there
    for (const o of lower.children) if (o !== bit) { const box = o.userData.top || (o.userData.top = topOf(o)); o.visible = v.bitBottom + box <= W.top + 0.05; }
    const len = W.top - v.collars;
    string.visible = len > 0.05;
    string.position.y = W.top;
    string.scale.y = Math.max(0.01, len);
    joints.forEach((j, k) => { const y = v.collars + 0.15 + k * 4.5; j.position.y = y; j.visible = y + 0.55 < W.top; });
  }
  function topOf(o) { if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); return o.position.y + o.geometry.boundingBox.max.y; }
  setDepth();
  return {
    group, setDepth, get depth() { return hole; }, get bitDepth() { return at; }, get sizes() { return now; }, points: () => partPoints(now),
    /** The same rock as in the block, as soon as its pictures are loaded. */
    useRocks(material) { rock.material = plug.material = floor.material = material; },
    /** flow 0..1: share of the illustrative full flow; the particles stop with the pumps. */
    update(dt, flow, turning = flow > 0.01) {
      phase = (phase + dt * 0.055 * flow) % 1;
      bit.rotation.y -= dt * 2.4 * (turning ? 1 : 0);
      for (let i = 0; i < N.mud; i++) {
        const j = ((i * 0.618) % 1) * 2 - 1;
        const p = mudPoint((i / N.mud + phase) % 1, i % 2 ? 1 : -1, j, now);
        mud.setMatrixAt(i, m.makeTranslation(p.x, p.y, 0.06 + 0.05 * ((i * 7) % 5)));
        mud.setColorAt(i, c.copy(p.phase === 'down' ? cDown : cUp));
      }
      mud.instanceMatrix.needsUpdate = true;
      mud.instanceColor.needsUpdate = true;
      for (let i = 0; i < N.cut; i++) {
        const u = 0.44 + 0.56 * ((i / N.cut + phase * 1.6) % 1);
        const p = mudPoint(u, i % 2 ? 1 : -1, ((i * 0.37) % 1) * 2 - 1, now), k = 0.6 + ((i * 0.29) % 1);
        m.makeRotationFromEuler(e.set(i, i * 2 + phase * 30, 0)).scale(s3.set(k, k, k)).setPosition(p.x, p.y, 0.12 + 0.06 * (i % 4));
        cuttings.setMatrixAt(i, m);
      }
      cuttings.instanceMatrix.needsUpdate = true;
    },
  };
}
