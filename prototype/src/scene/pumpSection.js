// The cut-open mud pump (ROADMAP 1d.8): geometry and animation for src/learn/pumpSection.js.
// Drawn on its own stage, away from the site. ILLUSTRATIVE (Class C) schematic, not a drawing of a
// real pump.
import * as THREE from 'three';
import { PUMP, PUMP_PARTS, pumpPose, pumpMud } from '../learn/pumpSection.js';

export const PUMP_VIEW = { bounds: [[-2.1, -3.5, -1], [12.4, 5.3, 1]], hint: { az: 0.1, el: 0.09, wide: 0.74 } };
// label anchors per part: [x, y, z]
export const PUMP_ANCHORS = {
  crank: [0, 1.75, 0.4], conrod: [2.1, 0.75, 0.4], crosshead: [3.6, -0.95, 0.4], piston: [6.3, 0.05, 0.7], liner: [6.2, 1.1, 0.4],
  suction: [8.55, -1.95, 0.6], discharge: [8.55, 1.75, 0.6], dampener: [10.6, 4.7, 0.6],
};

const HALF = Math.PI;
export function createPumpSection() {
  const group = new THREE.Group();
  group.name = 'pumpSection';
  const P = PUMP;
  const std = (color, metalness, roughness, extra = {}) => new THREE.MeshStandardMaterial({ color, metalness, roughness, side: THREE.DoubleSide, ...extra });
  const housing = std(0x2f5e8c, 0.2, 0.5), cut = std(0xc9502c, 0.1, 0.65), steel = std(0x9aa1a8, 0.85, 0.35), dark = std(0x4c545e, 0.7, 0.42), chrome = std(0xd8dadc, 1, 0.16);
  const rubber = std(0x1c1d20, 0, 0.8), block = std(0x6e737a, 0.35, 0.5), brass = std(0xb98a3c, 0.8, 0.35), red = std(0xa8241d, 0.25, 0.45);
  const parts = Object.fromEntries(PUMP_PARTS.map((p) => [p.id, []]));
  const add = (geo, mat, part = null, parent = group) => {
    const m = new THREE.Mesh(geo, part ? mat.clone() : mat);
    if (part) parts[part].push(m);
    parent.add(m);
    return m;
  };
  const boxG = (x0, x1, y0, y1, z0, z1) => new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  const barX = (r, x0, x1, seg = 24) => new THREE.CylinderGeometry(r, r, x1 - x0, seg).rotateZ(-Math.PI / 2).translate((x0 + x1) / 2, 0, 0);
  // half tube along x, open towards the viewer (+z), with cut faces
  const tubeX = (r0, r1, x0, x1, mat, part) => {
    const back = (r) => new THREE.CylinderGeometry(r, r, x1 - x0, 28, 1, true, HALF / 2, HALF).rotateZ(-Math.PI / 2).translate((x0 + x1) / 2, 0, 0);
    add(back(r0), mat, part);
    add(back(r1), mat, part);
    for (const s of [-1, 1]) add(boxG(x0, x1, s > 0 ? r0 : -r1, s > 0 ? r1 : -r0, -0.02, 0.01), cut);
  };
  const tubeY = (x, r0, r1, y0, y1, mat, part) => {
    const back = (r) => new THREE.CylinderGeometry(r, r, y1 - y0, 28, 1, true, HALF / 2, HALF).translate(x, (y0 + y1) / 2, 0);
    add(back(r0), mat, part);
    add(back(r1), mat, part);
    for (const s of [-1, 1]) add(boxG(s > 0 ? x + r0 : x - r1, s > 0 ? x + r1 : x - r0, y0, y1, -0.02, 0.01), cut);
  };

  // power end: back wall and cut walls of the housing
  add(boxG(-1.9, 4.9, -1.75, 1.75, -1.5, -1.38), housing);
  for (const b of [[-2.05, -1.9, -1.9, 1.9], [4.9, 5.05, 0.34, 1.9], [4.9, 5.05, -1.9, -0.34], [-1.9, 4.9, 1.75, 1.9], [-1.9, 4.9, -1.9, -1.75]]) { add(boxG(b[0], b[1], b[2], b[3], -1.5, -0.02), housing); add(boxG(b[0], b[1], b[2], b[3], -0.02, 0.01), cut); }
  for (const s of [-1, 1]) add(boxG(2.1, 4.9, s > 0 ? 0.5 : -0.62, s > 0 ? 0.62 : -0.5, -1.0, 0), steel); // crosshead guides

  const crank = new THREE.Group();
  group.add(crank);
  add(new THREE.CylinderGeometry(0.34, 0.34, 2.3, 24).rotateX(Math.PI / 2).translate(0, 0, -0.3), steel, 'crank', crank);
  add(new THREE.CylinderGeometry(1.32, 1.32, 0.2, 40).rotateX(Math.PI / 2).translate(0, 0, -0.75), dark, 'crank', crank);
  add(new THREE.CylinderGeometry(0.24, 0.24, 1.0, 20).rotateX(Math.PI / 2).translate(P.crank, 0, -0.35), chrome, 'crank', crank);
  add(boxG(-0.95, -0.35, -0.55, 0.55, -0.66, -0.5), dark, 'crank', crank); // counterweight

  const rod = new THREE.Group();
  group.add(rod);
  add(boxG(0.3, P.rod - 0.2, -0.13, 0.13, -0.42, -0.18), steel, 'conrod', rod);
  add(new THREE.TorusGeometry(0.36, 0.12, 12, 28).translate(0, 0, -0.3), steel, 'conrod', rod);
  add(new THREE.TorusGeometry(0.24, 0.09, 12, 24).translate(P.rod, 0, -0.3), steel, 'conrod', rod);

  const slide = new THREE.Group(); // crosshead, rod and piston move together; x = crosshead pin
  group.add(slide);
  add(boxG(-0.5, 0.5, -0.49, 0.49, -0.9, -0.45), dark, 'crosshead', slide);
  add(new THREE.CylinderGeometry(0.15, 0.15, 0.7, 16).rotateX(Math.PI / 2).translate(0, 0, -0.35), chrome, 'crosshead', slide);
  add(barX(0.14, 0.45, P.pistonOffset - 0.35).translate(0, 0, -0.1), chrome, 'piston', slide);
  add(barX(P.bore - 0.08, P.pistonOffset - 0.42, P.pistonOffset - 0.06), steel, 'piston', slide);
  for (const x of [-0.36, -0.2]) add(barX(P.bore - 0.005, P.pistonOffset + x, P.pistonOffset + x + 0.1), rubber, 'piston', slide);
  add(barX(0.2, P.pistonOffset - 0.06, P.pistonOffset + 0.05), brass, 'piston', slide);

  // fluid end
  tubeX(P.bore, P.bore + 0.17, 5.05, P.chamberX0, steel, 'liner');
  const x0 = P.chamberX0, x1 = P.chamberX1, w = 0.42;
  add(boxG(x0, x1 + w, -2.05, 2.05, -1.25, -0.95), block); // back of the module
  for (const b of [[x1, x1 + w, -2.05, 2.05], [x0, P.valveX - 0.55, 0.8, 2.05], [P.valveX + 0.55, x1, 0.8, 2.05], [x0, P.valveX - 0.55, -2.05, -0.8], [P.valveX + 0.55, x1, -2.05, -0.8]]) { add(boxG(b[0], b[1], b[2], b[3], -0.95, -0.02), block); add(boxG(b[0], b[1], b[2], b[3], -0.02, 0.01), cut); }
  const valve = (y, part) => {
    tubeY(P.valveX, 0.33, 0.56, y - 0.22, y, brass, part); // seat
    const v = new THREE.Group();
    v.position.set(P.valveX, y, 0);
    group.add(v);
    add(new THREE.CylinderGeometry(0.47, 0.36, 0.17, 28).translate(0, 0.085, 0), chrome, part, v);
    add(new THREE.CylinderGeometry(0.075, 0.075, 0.95, 12).translate(0, 0.25, 0), chrome, part, v);
    const pts = Array.from({ length: 90 }, (_, i) => { const t = i / 89; return new THREE.Vector3(Math.cos(t * 31.4) * 0.25, 0.17 + t * 0.62, Math.sin(t * 31.4) * 0.25); });
    const spring = add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 160, 0.03, 6), dark, part);
    spring.position.set(P.valveX, y, 0);
    return { v, spring, y };
  };
  const vs = valve(P.suctionY, 'suction'), vd = valve(P.dischargeY, 'discharge');
  tubeY(P.valveX, 0.56, 0.66, -2.2, -2.05, steel);
  tubeY(P.valveX, 0.56, 0.66, 2.05, 2.25, steel);
  // manifolds: suction below (from the tanks), discharge above (to the standpipe)
  const pipeAlong = (y, a, b, mat) => { const g = (r) => new THREE.CylinderGeometry(r, r, b - a, 28, 1, true, HALF / 2, HALF).rotateZ(-Math.PI / 2).translate((a + b) / 2, y, 0); add(g(0.5), mat); add(g(0.6), mat); for (const s of [-1, 1]) add(boxG(a, b, s > 0 ? y + 0.5 : y - 0.6, s > 0 ? y + 0.6 : y - 0.5, -0.02, 0.01), cut); };
  pipeAlong(-P.manifoldY, 6.9, 10.2, block);
  pipeAlong(P.manifoldY, 7.9, 12.4, red);
  // dampener: half shell, diaphragm
  add(new THREE.SphereGeometry(0.95, 32, 20, Math.PI, Math.PI).translate(10.6, 4.25, 0), red, 'dampener');
  add(new THREE.RingGeometry(0.87, 0.97, 48).translate(10.6, 4.25, 0.01), cut);
  add(boxG(10.45, 10.75, 3.3, 3.42, -0.2, 0), red, 'dampener');
  const membrane = add(new THREE.SphereGeometry(0.86, 28, 10, Math.PI, Math.PI, Math.PI / 2, Math.PI / 2).scale(1, 0.55, 1), rubber, 'dampener');
  membrane.position.set(10.6, 4.25, 0);

  // mud in the cylinder and moving particles
  const fluid = add(new THREE.CylinderGeometry(P.bore - 0.03, P.bore - 0.03, 1, 28, 1, false, HALF / 2, HALF).rotateZ(-Math.PI / 2), std(0x2e9fd0, 0, 0.5, { transparent: true, opacity: 0.42, depthWrite: false }));
  fluid.renderOrder = 2;
  const N = 130;
  const dots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.075, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }), N);
  dots.frustumCulled = false;
  const colors = { in: new THREE.Color(0.1, 0.62, 0.95), out: new THREE.Color(0.16, 0.8, 0.85), leak: new THREE.Color(1, 0.32, 0.05) };
  for (let i = 0; i < N; i++) dots.setColorAt(i, colors.in);
  group.add(dots);
  // soft backdrop so that the metal has something to stand out from
  const back = new THREE.Mesh(new THREE.PlaneGeometry(90, 60), new THREE.MeshBasicMaterial({ color: 0x34434f, toneMapped: false }));
  back.position.set(5, 0, -9);
  group.add(back);

  const m = new THREE.Matrix4();
  let marked = null;
  return {
    group,
    /** a: crank angle; worn: leaking discharge valve; t: seconds, for the pulse of the marked part. */
    update(a, worn, t) {
      const p = pumpPose(a);
      crank.rotation.z = a;
      rod.position.set(p.pin[0], p.pin[1], 0);
      rod.rotation.z = Math.asin(-p.pin[1] / P.rod);
      slide.position.x = p.crosshead;
      const lift = (o, k) => { o.v.position.y = o.y + k * P.lift; o.spring.position.y = o.y + k * P.lift; o.spring.scale.y = 1 - (k * P.lift) / 0.8; };
      lift(vs, p.suctionLift);
      lift(vd, Math.max(p.dischargeLift, worn ? 0.26 : 0));
      const len = Math.max(0.02, P.chamberX1 - p.piston - 0.05);
      fluid.scale.set(len, 1, 1);
      fluid.position.x = p.piston + 0.05 + len / 2;
      membrane.scale.y = 1 - 0.28 * Math.max(0, p.speed);
      for (let i = 0; i < N; i++) {
        const d = pumpMud(a, (i + 0.5) / N, worn);
        dots.setMatrixAt(i, m.makeTranslation(d.pos[0] + Math.sin(i * 12.9) * 0.09, d.pos[1] + Math.cos(i * 7.7) * 0.09, d.pos[2] + 0.12));
        dots.setColorAt(i, colors[d.kind]);
      }
      dots.instanceMatrix.needsUpdate = true;
      dots.instanceColor.needsUpdate = true;
      for (const [id, list] of Object.entries(parts)) {
        const on = id === marked;
        for (const o of list) { o.material.emissive.setRGB(0.06, 0.42, 0.62); o.material.emissiveIntensity = on ? 0.55 + 0.3 * Math.sin(t * 4) : 0; }
      }
      return p;
    },
    mark(id) { marked = id; },
  };
}
