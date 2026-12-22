// Schematic view below the ground (ROADMAP 1c.2): a cut through rock, casing, cement, drill
// string and bit with the mud going down inside the pipe and up the annulus.
// ILLUSTRATIVE (Class C) and NOT TO SCALE: a real well is far deeper and far narrower. The
// particle speed only shows direction; it is not a flow calculation.
import * as THREE from 'three';

export const WELL = { top: -3, shoe: -15.2, collars: -22, bitTop: -27.4, bottom: -29, pipeR: 0.42, collarR: 0.62, holeR: 1.25, casingR: 1.42 };
export const WELL_VIEW = { pos: [9, -13, 27], target: [0, -16.5, 0] };
// static labels: [x, y, z, text]
export const WELL_LABELS = [
  [-1.6, -8, 0, 'Обсадная колонна'], [-1.75, -12.3, 0, 'Цементное кольцо'], [0.5, -10, 0.2, 'Бурильные трубы'], [0.7, -24.2, 0.3, 'Утяжелённые трубы'], [-6.5, -22.5, 0, 'Горная порода'],
];

/** Path of one mud particle, u in 0..1: down inside the string, around the bit, up the annulus. */
export function mudPoint(u, side, jitter = 0) {
  const down = 0.4;
  if (u < down) return { x: jitter * 0.22, y: WELL.top + (WELL.bottom - 0.05 - WELL.top) * (u / down), phase: 'down' };
  if (u < down + 0.04) { const k = (u - down) / 0.04; return { x: side * (0.1 + 0.85 * k), y: WELL.bottom - 0.1 + 0.25 * k * k, phase: 'bit' }; }
  const k = (u - down - 0.04) / (1 - down - 0.04);
  const y = WELL.bottom + 0.15 + (WELL.top - WELL.bottom - 0.15) * k;
  const r0 = y < WELL.bitTop ? 0.98 : y < WELL.collars ? WELL.collarR + 0.09 : WELL.pipeR + 0.12;
  return { x: side * (r0 + (WELL.holeR - 0.1 - r0) * (0.5 + 0.5 * jitter)), y, phase: 'up' };
}

function layer(y0, y1, color, r, applySet) {
  const W = 30, D = 11;
  const s = new THREE.Shape();
  s.moveTo(-W, 0);
  if (r > 0) { s.lineTo(-r, 0); s.absarc(0, 0, r, Math.PI, 0, true); } // half bore, open to the viewer
  s.lineTo(W, 0);
  s.lineTo(W, D);
  s.lineTo(-W, D);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: y0 - y1, bevelEnabled: false, curveSegments: 20 });
  g.rotateX(-Math.PI / 2); // shape y -> -z, depth -> +y
  g.translate(0, y1, 0);
  const uv = g.attributes.uv, p = g.attributes.position;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) / 7, (p.getY(i) + p.getZ(i)) / 7);
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.95 });
  if (applySet) { applySet(m, 'ground', { tint: true, normalScale: 1.4 }, 1); m.metalnessMap = null; m.metalness = 0; }
  return new THREE.Mesh(g, m);
}

const shell = (r, y0, y1, mat, seg = 28) => {
  const g = new THREE.CylinderGeometry(r, r, y0 - y1, seg, 1, true, Math.PI / 2, Math.PI); // back half
  g.translate(0, (y0 + y1) / 2, 0);
  return new THREE.Mesh(g, mat);
};

export function createSubsurface(applySet) {
  const group = new THREE.Group();
  group.name = 'subsurface';
  const W = WELL;
  [[-3, -6.4, 0xb9a27a], [-6.4, -10.6, 0x8c7458], [-10.6, W.shoe, 0xa9927a], [W.shoe, -19.4, 0x6f6a66], [-19.4, -24.6, 0x9a938a], [-24.6, W.bottom, 0x7d6a4c], [W.bottom, -36, 0x7d6a4c]].forEach(([a, b, c], i) => {
    group.add(layer(a, b, c, i < 3 ? W.casingR + 0.26 : i < 6 ? W.holeR : 0, applySet));
  });
  const std = (o) => new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, ...o });
  const steel = std({ color: 0x8f979f, metalness: 0.85, roughness: 0.38 });
  const cement = std({ color: 0xb8b6ae, roughness: 0.95 });
  const pipe = std({ color: 0x4d5968, metalness: 0.75, roughness: 0.4 });
  group.add(shell(W.casingR + 0.25, W.top, W.shoe, cement), shell(W.casingR + 0.05, W.top, W.shoe - 0.1, steel), shell(W.casingR, W.top, W.shoe - 0.1, steel));
  // edges of the cut shells: thin strips that show the wall thickness
  const strip = (x0, x1, y0, y1, mat, z = 0.01) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, y0 - y1), mat); m.position.set((x0 + x1) / 2, (y0 + y1) / 2, z); group.add(m); };
  for (const s of [-1, 1]) {
    const o = (a, b) => (s < 0 ? [-b, -a] : [a, b]);
    strip(...o(W.casingR + 0.05, W.casingR + 0.26), W.top, W.shoe, cement);
    strip(...o(W.casingR - 0.03, W.casingR + 0.06), W.top, W.shoe - 0.1, steel, 0.015);
    strip(...o(W.pipeR - 0.1, W.pipeR), W.top, W.collars, pipe, 0.02);
    strip(...o(W.collarR - 0.26, W.collarR), W.collars, W.bitTop, pipe, 0.02);
  }
  group.add(shell(W.pipeR, W.top, W.collars, pipe), shell(W.pipeR - 0.1, W.top, W.collars, pipe), shell(W.collarR, W.collars, W.bitTop, pipe), shell(W.collarR - 0.26, W.collars, W.bitTop, pipe));
  for (let y = W.top - 3; y > W.collars; y -= 4.5) { const j = shell(W.pipeR + 0.1, y, y - 0.55, pipe); group.add(j); for (const s of [-1, 1]) strip(s < 0 ? -W.pipeR - 0.1 : W.pipeR - 0.02, s < 0 ? -W.pipeR + 0.02 : W.pipeR + 0.1, y, y - 0.55, pipe, 0.025); }
  // bit: a body with blades and cutters, turning at runtime
  const bit = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x59606a, metalness: 0.8, roughness: 0.35 });
  const cutMat = new THREE.MeshStandardMaterial({ color: 0x16181b, metalness: 0.4, roughness: 0.25 });
  bit.add(new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.78, 0.75, 24).translate(0, W.bitTop - 0.35, 0), bodyMat));
  bit.add(new THREE.Mesh(new THREE.SphereGeometry(0.8, 24, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).scale(1, 0.75, 1).translate(0, W.bitTop - 0.7, 0), bodyMat));
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2;
    const blade = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.15, 6, 14, Math.PI * 0.62).rotateZ(-Math.PI / 2).translate(0.34, W.bitTop - 0.62, 0).rotateY(a), bodyMat);
    bit.add(blade);
    for (let c = 0; c < 5; c++) {
      const t = -0.25 - c * 0.3;
      const r = 0.34 + Math.cos(t) * 0.8, y = W.bitTop - 0.62 + Math.sin(t) * 0.86;
      bit.add(new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.08, 10).rotateX(Math.PI / 2).translate(r, y, 0.16).rotateY(a), cutMat));
    }
  }
  group.add(bit);

  const N = { mud: 210, cut: 70 };
  const mud = new THREE.InstancedMesh(new THREE.SphereGeometry(0.075, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff }), N.mud);
  const cuttings = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.075, 0), new THREE.MeshStandardMaterial({ color: 0x5b4326, roughness: 1 }), N.cut);
  const cDown = new THREE.Color(0.1, 0.62, 0.95), cUp = new THREE.Color(0.78, 0.5, 0.2), c = new THREE.Color();
  for (let i = 0; i < N.mud; i++) mud.setColorAt(i, cDown);
  mud.frustumCulled = cuttings.frustumCulled = false;
  group.add(mud, cuttings);
  const m = new THREE.Matrix4();
  let phase = 0;
  return {
    group,
    /** flow 0..1: share of the illustrative full flow; the particles stop with the pumps. */
    update(dt, flow) {
      phase = (phase + dt * 0.055 * flow) % 1;
      bit.rotation.y -= dt * 2.4 * (flow > 0.01 ? 1 : 0);
      for (let i = 0; i < N.mud; i++) {
        const j = ((i * 0.618) % 1) * 2 - 1;
        const p = mudPoint((i / N.mud + phase) % 1, i % 2 ? 1 : -1, j);
        mud.setMatrixAt(i, m.makeTranslation(p.x, p.y, 0.06 + 0.05 * ((i * 7) % 5)));
        mud.setColorAt(i, c.copy(p.phase === 'down' ? cDown : cUp));
      }
      mud.instanceMatrix.needsUpdate = true;
      mud.instanceColor.needsUpdate = true;
      for (let i = 0; i < N.cut; i++) {
        const u = 0.44 + 0.56 * ((i / N.cut + phase * 1.6) % 1);
        const p = mudPoint(u, i % 2 ? 1 : -1, ((i * 0.37) % 1) * 2 - 1);
        const s = 0.6 + ((i * 0.29) % 1);
        m.makeRotationFromEuler(new THREE.Euler(i, i * 2 + phase * 30, 0)).scale(new THREE.Vector3(s, s, s)).setPosition(p.x, p.y, 0.12 + 0.06 * (i % 4));
        cuttings.setMatrixAt(i, m);
      }
      cuttings.instanceMatrix.needsUpdate = true;
    },
  };
}
