// Door leaves: one drawing for all doors of a zone. They only follow the state of the rules.
import * as THREE from 'three';
import { createShape } from './shapes.js';
import { doorWidth } from '../engine/floor.js';

const HEIGHT = 2.06;
/** The side into which a leaf swings: rooms, never the corridor. */
const swing = (d) => (d.side === 'z' ? (d.at[0] < 20.7 ? -1 : 1) : d.zone === 'deck' ? -1 : 1);

/** A leaf one metre wide; the instances make it as wide as its opening. */
const LEAVES = {
  // painted steel with a window, for the rooms on deck
  deck: () => [createShape().box([0, 0.02, -0.025], [1, HEIGHT, 0.025], 0x5f7480, { foot: 0.25 }).box([0, 0.02, -0.031], [1, 0.3, 0.031], 0x8d979b).box([0.84, 0.98, -0.075], [0.95, 1.03, 0.075], 0xc9ced0).box([0.36, 1.45, -0.03], [0.64, 1.75, 0.03], 0x20292e)],
  // inside: a smooth leaf with a kick plate, a grille for the air and a handle on both sides; the pane is a drawing of its own
  room: () => {
    const c = 0x7f8f92, s = createShape(), w0 = 0.34, w1 = 0.66, v0 = 1.32, v1 = 1.78;
    for (const [a, b] of [[[0.012, 0.012], [0.988, v0]], [[0.012, v0], [w0, v1]], [[w1, v0], [0.988, v1]], [[0.012, v1], [0.988, HEIGHT]]]) s.box([a[0], a[1], -0.02], [b[0], b[1], 0.02], c, { foot: a[1] < 1 ? 0.18 : 0, top: 0.9 });
    for (const [a, b] of [[[w0 - 0.022, v0 - 0.022], [w1 + 0.022, v0]], [[w0 - 0.022, v1], [w1 + 0.022, v1 + 0.022]], [[w0 - 0.022, v0], [w0, v1]], [[w1, v0], [w1 + 0.022, v1]]]) s.box([a[0], a[1], -0.027], [b[0], b[1], 0.027], 0x596368);
    s.box([0.03, 0.03, -0.0235], [0.97, 0.27, 0.0235], 0xaeb5b6);
    for (let i = 0; i < 7; i++) s.box([0.28, 0.36 + i * 0.03, -0.026], [0.72, 0.376 + i * 0.03, 0.026], 0x59666a);
    for (const k of [-1, 1]) {
      s.box([0.865, 0.93, Math.min(k * 0.02, k * 0.027)], [0.92, 1.13, Math.max(k * 0.02, k * 0.027)], 0xc3c8c9);
      s.tube([[0.893, 1.06, k * 0.025], [0.893, 1.06, k * 0.066], [0.885, 1.06, k * 0.07], [0.775, 1.06, k * 0.07]], 0.0095, 0xd3d7d7, { sides: 8 });
      s.tube([[0.893, 0.975, k * 0.026], [0.893, 0.975, k * 0.031]], 0.013, 0x8a9294, { sides: 10 });
    }
    return [s, createShape().box([w0, v0, -0.004], [w1, v1, 0.004], 0xb7c2c0)]; // frosted
  },
};

/** A wedge of rubber, its thin end at 0, 0 pointing to -z. */
function wedgeShape() { const s = createShape(); for (let i = 0; i < 5; i++) s.box([-0.024, 0, i * 0.026], [0.024, 0.008 + i * 0.0075, (i + 1) * 0.026], i % 2 ? 0xa8501f : 0xb85a25); return s.build(); }

/** pane: material of the small windows, if they are a drawing of their own. */
export function createDoors(list, material, kind = 'deck', pane = material) {
  const mesh = new THREE.Group(), leaves = LEAVES[kind]().map((shape, i) => {
    const m = new THREE.InstancedMesh(shape.build(), i ? pane : material, list.length);
    m.name = i ? 'outbreak_panes' : 'outbreak_doors';
    m.frustumCulled = false;
    mesh.add(m);
    return m;
  });
  const wedges = new THREE.InstancedMesh(wedgeShape(), material, 6), jolt = list.map(() => 0);
  wedges.name = 'outbreak_wedges';
  wedges.frustumCulled = false;
  wedges.count = 0;
  mesh.add(wedges);
  let under = '';
  const now = list.map(() => -1), m = new THREE.Matrix4(), s = new THREE.Matrix4(), at = Object.fromEntries(list.map((d, i) => [d.id, i]));
  return {
    mesh, openness: (id) => Math.max(0, now[at[id]]),
    /** Light behind the panes: glow(door) -> colour */
    shine(glow) { list.forEach((d, i) => leaves[1].setColorAt(i, glow(d))); leaves[1].instanceColor.needsUpdate = true; },
    /** Somebody throws themselves against it. */
    jolt(id) { if (id in at) jolt[at[id]] = 0.5; },
    /** state.wedges: { door: { side } } */
    wedge(all) {
      const key = Object.entries(all).map(([id, w]) => id + w.side).join();
      if (key === under) return;
      under = key;
      let n = 0;
      for (const [id, w] of Object.entries(all)) {
        const d = list[at[id]];
        if (!d || n >= 6) continue;
        const off = 0.028 * w.side, along = doorWidth(d) * 0.28;
        m.makeRotationY(d.side === 'x' ? (w.side > 0 ? 0 : Math.PI) : (w.side > 0 ? Math.PI / 2 : -Math.PI / 2));
        m.setPosition(d.at[0] + (d.side === 'x' ? along : off), (d.y === undefined ? 7 : d.y) + 0.004, d.at[1] + (d.side === 'x' ? off : along));
        wedges.setMatrixAt(n++, m);
      }
      wedges.count = n;
      wedges.instanceMatrix.needsUpdate = true;
    },
    /** open(id) -> boolean; dt: 0 puts them there at once. */
    update(dt, open) {
      let moved = false;
      list.forEach((d, i) => {
        const want = open(d.id) ? 1 : 0;
        if (now[i] === want && !jolt[i]) return;
        jolt[i] = Math.max(0, jolt[i] - dt);
        now[i] = now[i] < 0 || !dt ? want : now[i] + Math.sign(want - now[i]) * Math.min(Math.abs(want - now[i]), dt * 3.2);
        const w = doorWidth(d), y = d.y === undefined ? 7 : d.y, k = now[i] * now[i] * (3 - 2 * now[i]), side = swing(d);
        // the hinge is at the smaller end of the opening
        const along = d.side === 'x' ? 0 : -Math.PI / 2, turn = d.side === 'x' ? -side : side;
        m.makeRotationY(along + turn * (k * 1.62 + (jolt[i] ? 0.03 * Math.abs(Math.sin(jolt[i] * 25)) * jolt[i] * 2 : 0)));
        m.setPosition(d.at[0] - (d.side === 'x' ? w / 2 : 0), y, d.at[1] - (d.side === 'z' ? w / 2 : 0));
        m.multiply(s.makeScale(w, 1, 1));
        for (const l of leaves) l.setMatrixAt(i, m);
        moved = true;
      });
      if (moved) for (const l of leaves) l.instanceMatrix.needsUpdate = true;
      return moved;
    },
  };
}
