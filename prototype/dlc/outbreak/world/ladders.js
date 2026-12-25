// Ladders of the episode (ROADMAP D3.1): the platform has the first two, their upper landings and the hatch
// with its ladder are built here, all from the plan in content/. Metres from the middle of the platform.
// ILLUSTRATIVE (Class C).
import * as THREE from 'three';
import { createShape } from './shapes.js';

const C = { yellow: 0xd0a02c, steel: 0x8c969b, galv: 0xa9b0b2, frame: 0x6b7376, dark: 0x2c3438, red: 0xa83a2c, cream: 0xd9d2bd };

/** A guard rail along the points at height y. */
function rail(s, y, points) {
  for (const h of [0.55, 1.08]) for (let i = 0; i + 1 < points.length; i++) s.tube([[points[i][0], y + h, points[i][1]], [points[i + 1][0], y + h, points[i + 1][1]]], 0.02, C.yellow, { sides: 6 });
  for (const [x, z] of points) s.tube([[x, y, z], [x, y + 1.1, z]], 0.023, C.yellow, { sides: 6 });
}

/** Floors of the game's own out there: { y, seen: [x0, x1, z0, z1] of the grating, rails: lines of points, hang: [x, z] of the bars it hangs on, up: height they reach }. */
function walkway(s, mesh, f) {
  const [x0, x1, z0, z1] = f.seen, y = f.y;
  mesh.box([x0, y - 0.03, z0], [x1, y, z1], 0xffffff);
  for (const [a, b] of [[[x0, z0], [x1, z0 + 0.08]], [[x0, z1 - 0.08], [x1, z1]], [[x0, z0], [x0 + 0.08, z1]], [[x1 - 0.08, z0], [x1, z1]]]) s.box([a[0], y - 0.17, a[1]], [b[0], y - 0.031, b[1]], C.frame);
  const long = x1 - x0 > z1 - z0, n = Math.max(1, Math.round((long ? x1 - x0 : z1 - z0) / 1.6));
  for (let i = 1; i < n; i++) { const q = long ? x0 + ((x1 - x0) * i) / n : z0 + ((z1 - z0) * i) / n; s.box(long ? [q - 0.03, y - 0.13, z0] : [x0, y - 0.13, q - 0.03], long ? [q + 0.03, y - 0.031, z1] : [x1, y - 0.031, q + 0.03], C.frame); }
  for (const line of f.rails || []) { rail(s, y, line); for (let i = 0; i + 1 < line.length; i++) { const [[ax, az], [bx, bz]] = [line[i], line[i + 1]], k = Math.floor(Math.hypot(bx - ax, bz - az) / 1.7); for (let j = 1; j <= k; j++) s.tube([[ax + ((bx - ax) * j) / (k + 1), y, az + ((bz - az) * j) / (k + 1)], [ax + ((bx - ax) * j) / (k + 1), y + 1.08, az + ((bz - az) * j) / (k + 1)]], 0.02, C.yellow, { sides: 6 }); s.box([Math.min(ax, bx) - 0.004, y, Math.min(az, bz) - 0.004], [Math.max(ax, bx) + 0.004, y + 0.1, Math.max(az, bz) + 0.004], C.yellow); } }
  for (const [x, z] of f.hang || []) s.box([x - 0.05, y - 0.17, z - 0.05], [x + 0.05, f.up, z + 0.05], C.frame);
}

/** materials: { steel, grating, paint }; the hatch opens with open(id). */
export function createLadders({ ladders, floors, materials }) {
  const group = new THREE.Group(), hatches = [];
  group.name = 'outbreak_ladders';
  const add = (shape, material, parent = group) => { const m = new THREE.Mesh(shape.build(), material); parent.add(m); return m; };
  const s = createShape(), mesh = createShape({ metric: 1 });

  // the landing below the cabin of the crane
  const f = floors.find((p) => p.id === 'crane'), l = ladders.find((p) => p.id === 'l-crane');
  if (f && l) {
    const [x0, x1] = f.x, [z0, z1] = f.z, y = f.y, mx = l.foot[0] - 1.42, mz = l.foot[2]; // middle of the pedestal
    mesh.box([x0, y - 0.03, z0], [x1, y, z1], 0xffffff);
    for (const [a, b] of [[[x0, z0], [x1, z0 + 0.08]], [[x0, z1 - 0.08], [x1, z1]], [[x0, z0], [x0 + 0.08, z1]], [[x1 - 0.08, z0], [x1, z1]]]) s.box([a[0], y - 0.17, a[1]], [b[0], y - 0.031, b[1]], C.frame);
    for (const x of [x0 + 0.1, x1 - 0.25]) s.tube([[x, y - 0.12, z1 - 0.15], [mx + (x - mx) * 0.62, y - 1.75, mz + 0.95]], 0.045, C.frame);
    rail(s, y, [[2.5, z0 + 0.05], [x0 + 0.04, z0 + 0.5], [x0 + 0.04, z1 - 0.04], [x1 - 0.04, z1 - 0.04], [x1 - 0.04, z0 + 0.04], [3.78, z0 + 0.04]]);
    // somebody has been living up here: a stool, a flask, a blanket, the notebook; strokes on the pedestal
    s.box([2.42, y + 0.4, 14.22], [2.8, y + 0.44, 14.58], 0x7a4b3e);
    for (const [px, pz] of [[2.45, 14.25], [2.77, 14.25], [2.45, 14.55], [2.77, 14.55]]) s.tube([[px, y, pz], [px, y + 0.4, pz]], 0.012, C.steel, { sides: 5 });
    s.box([2.5, y + 0.44, 14.3], [2.68, y + 0.46, 14.54], 0x2d3f56).box([2.51, y + 0.46, 14.31], [2.67, y + 0.465, 14.53], 0xe6e2d5);
    s.tube([[2.98, y, 14.5], [2.98, y + 0.24, 14.5], [2.98, y + 0.25, 14.5]], [0.045, 0.045, 0.03], 0x39604f).tube([[2.98, y + 0.25, 14.5], [2.98, y + 0.3, 14.5]], 0.032, C.dark);
    s.box([3.35, y, 14.1], [4.1, y + 0.05, 14.6], 0x566570).box([3.38, y + 0.05, 14.14], [4.05, y + 0.09, 14.55], 0x5f7080);
    for (let i = 0; i < 23; i++) {
      const row = Math.floor(i / 10), k = i % 10, slash = k % 5 === 4, a = 0.62 + (Math.floor(k / 5) * 5.6 + (slash ? 0 : k % 5)) * 0.03, h = y + 1.45 - row * 0.2;
      const at = (w, up) => [mx + Math.sin(w) * 1.304, up, mz + Math.cos(w) * 1.304];
      s.tube(slash ? [at(a - 0.01, h), at(a + 0.1, h + 0.12)] : [at(a, h), at(a, h + 0.13)], 0.004, C.cream, { sides: 4, closed: false });
    }
  }
  const t = floors.find((p) => p.id === 'tower');
  if (t) s.box([t.at[0] + 0.86, t.y, t.at[1] - 1.12], [t.at[0] + 1.12, t.y + 0.16, t.at[1] - 0.9], C.red); // a tool box; the battery lies on it

  for (const p of floors) if (p.seen) walkway(s, mesh, p);
  // ladders of the game's own from one of its floors to another; out is +z or -z here
  for (const d of ladders.filter((p) => p.own)) {
    const [x, y0, z] = d.foot, o = d.out[1], r = d.width / 2;
    for (const k of [-1, 1]) {
      s.box([x + k * r - 0.012, y0, z - 0.03], [x + k * r + 0.012, d.end, z + 0.03], C.yellow).box([x + k * r - 0.05, y0, z - 0.08], [x + k * r + 0.05, y0 + 0.012, z + 0.08], C.steel);
      s.tube([[x + k * r, d.end, z], [x + k * r, d.end + 0.05, z - 0.08 * o], [x + k * r, d.end + 0.05, z - 0.3 * o], [x + k * r, d.end - 0.05, z - 0.4 * o], [x + k * r, d.top, z - 0.4 * o]], 0.02, C.yellow);
    }
    for (let i = 1; i * d.pitch < d.top - y0 + 0.01; i++) s.tube([[x - r, y0 + i * d.pitch, z], [x + r, y0 + i * d.pitch, z]], 0.014, C.yellow, { sides: 6, closed: false });
    for (let h = 2.4; h < d.end - y0; h += 0.9) s.tube([[x + r, y0 + h, z], ...Array.from({ length: 11 }, (_, i) => { const q = (i / 10) * Math.PI; return [x + Math.cos(q) * 0.37, y0 + h, z + (0.24 + Math.sin(q) * 0.48) * o]; }), [x - r, y0 + h, z]], 0.012, C.yellow, { sides: 5, closed: false });
    for (const i of [2, 5, 8]) { const q = (i / 10) * Math.PI, px = x + Math.cos(q) * 0.37, pz = z + (0.24 + Math.sin(q) * 0.48) * o; s.box([px - 0.014, y0 + 2.38, pz - 0.004], [px + 0.014, d.end - 0.1, pz + 0.004], C.yellow); }
  }

  // hatches with a ladder below them; out is +z or -z here
  for (const d of ladders.filter((p) => p.hatch)) {
    const [x, y0, z] = d.foot, o = d.out[1], y = d.top, w = d.hatch.wide / 2, a = z - 0.08 * o, b = z + (d.hatch.deep - 0.07) * o, [z0, z1] = [Math.min(a, b), Math.max(a, b)];
    const still = createShape(), up = createShape(), shut = createShape(), pitch = d.pitch, r = d.width / 2;
    for (const k of [-1, 1]) {
      still.box([x + k * r - 0.012, y0, z - 0.03], [x + k * r + 0.012, y - 0.05, z + 0.03], C.yellow).box([x + k * r - 0.05, y0, z - 0.08], [x + k * r + 0.05, y0 + 0.012, z + 0.08], C.steel);
      up.tube([[x + k * r, y - 0.05, z], [x + k * r, y + 0.92, z], [x + k * r, d.end, z - 0.06 * o], [x + k * r, d.end, z - 0.2 * o], [x + k * r, y + 0.9, z - 0.3 * o], [x + k * r, y, z - 0.3 * o]], 0.02, C.yellow);
    }
    for (let i = 1; i * pitch < y - y0 - 0.1; i++) still.tube([[x - r, y0 + i * pitch, z], [x + r, y0 + i * pitch, z]], 0.014, C.yellow, { sides: 6, closed: false });
    // hoops around the climber
    const hoop = (h) => { const p = []; for (let i = 0; i <= 10; i++) { const q = (i / 10) * Math.PI; p.push([x + Math.cos(q) * 0.37, h, z + (0.24 + Math.sin(q) * 0.48) * o]); } return [[x + r, h, z], ...p, [x - r, h, z]]; };
    const hoops = [2.4, 3.3, 4.2, 5.1, 6.0].filter((h) => h < y - y0 - 0.8).map((h) => y0 + h);
    for (const h of hoops) still.tube(hoop(h), 0.012, C.yellow, { sides: 5, closed: false });
    for (const i of [2, 4, 6, 8, 10]) { const p = hoop(0)[i]; still.box([p[0] - 0.014, hoops[0] - 0.02, p[2] - 0.004], [p[0] + 0.014, hoops[hoops.length - 1] + 0.02, p[2] + 0.004], C.yellow); }
    // the frame in the deck and the lid: lying in it or standing open
    for (const [p, q] of [[[x - w - 0.05, z0 - 0.05], [x + w + 0.05, z0]], [[x - w - 0.05, z1], [x + w + 0.05, z1 + 0.05]], [[x - w - 0.05, z0], [x - w, z1]], [[x + w, z0], [x + w + 0.05, z1]]]) still.box([p[0], y - 0.2, p[1]], [q[0], y + 0.045, q[1]], C.yellow);
    shut.box([x - w, y + 0.012, z0], [x + w, y + 0.035, z1], C.galv).box([x - 0.3, y + 0.035, z0 + 0.1], [x - 0.1, y + 0.055, z0 + 0.14], C.dark).box([x - w + 0.05, y - 0.05, z0 + 0.4], [x + w - 0.05, y + 0.011, z0 + 0.48], C.frame);
    const lid = o > 0 ? z1 + 0.05 : z0 - 0.09;
    up.box([x - w, y + 0.05, lid], [x + w, y + 0.95, lid + 0.03], C.galv).box([x - w, y + 0.4, lid + (o > 0 ? -0.03 : 0.03)], [x + w, y + 0.48, lid + (o > 0 ? 0 : 0.06)], C.frame);
    // the lever that holds the lid from below
    still.box([x + r + 0.18, y0 + 1.0, z - 0.06], [x + r + 0.3, y0 + 1.6, z + 0.06], C.dark).tube([[x + r + 0.24, y0 + 1.3, z + 0.05 * o], [x + r + 0.24, y0 + 1.38, z + 0.13 * o], [x + r + 0.24, y0 + 1.6, z + 0.15 * o]], 0.014, C.red).tube([[x + r + 0.24, y0, z], [x + r + 0.24, y - 0.2, z]], 0.012, C.steel, { sides: 5 });
    add(still, materials.steel);
    hatches.push({ def: d, up: add(up, materials.steel), shut: add(shut, materials.steel) });
  }
  add(s, materials.steel);
  add(mesh, materials.grating);
  return {
    group,
    /** Openings that the decks of the platform need: [[x, y, z], [x, y, z]]. */
    holes: ladders.filter((p) => p.hatch || p.clear).map((d) => {
      if (d.clear) return [[d.foot[0] - 0.185, d.top + 0.1, d.foot[2] - 0.05], [d.foot[0] + 0.185, d.end + 0.1, d.foot[2] + 0.05]];
      const a = d.foot[2] - 0.08 * d.out[1], b = d.foot[2] + (d.hatch.deep - 0.07) * d.out[1], w = d.hatch.wide / 2; return [[d.foot[0] - w, d.top - 0.3, Math.min(a, b)], [d.foot[0] + w, d.top + 0.05, Math.max(a, b)]]; }),
    update(open) { for (const h of hatches) { const o = open(h.def); h.up.visible = o; h.shut.visible = !o; } },
  };
}
