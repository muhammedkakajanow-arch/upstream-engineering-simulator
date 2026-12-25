// The supply boat: a small workboat with a wheelhouse aft. In the first story it leaves, in «Survival» it waits at the jetty.
// ILLUSTRATIVE (Class C): no particular boat, metres from its middle at the water line, bow towards +x.
import * as THREE from 'three';
import { createShape } from './shapes.js';

/** Sections of the hull: x, half width and height of keel, chine, rubbing strake and top of the bulwark. */
const HULL = [
  [-6.4, [0.05, -0.45], [1.6, 0.1], [1.86, 1.05], [1.84, 1.85]], [-2.5, [0.05, -0.5], [1.66, 0.1], [1.94, 1.05], [1.92, 1.85]], [1.5, [0.05, -0.48], [1.58, 0.16], [1.93, 1.1], [1.92, 1.95]],
  [4.2, [0.05, -0.3], [1.12, 0.42], [1.66, 1.3], [1.72, 2.2]], [6.1, [0.05, 0.15], [0.5, 0.85], [1.0, 1.62], [1.16, 2.55]], [7.4, [0.03, 1.15], [0.05, 1.5], [0.12, 2.0], [0.2, 2.9]],
];
const DECK = 1.15, NAVY = 0x1d3341, RUST = 0x5a2f26, CREAM = 0xc9ccc3, ORANGE = 0xc4622d, DARK = 0x14191c, GREY = 0x59656a;

function hull(s) {
  for (const side of [1, -1]) {
    for (let i = 0; i + 1 < HULL.length; i++) for (let k = 1; k < 4; k++) {
      const [x0, ...a] = HULL[i], [x1, ...b] = HULL[i + 1], q = [[x0, a[k][1], a[k][0] * side], [x1, b[k][1], b[k][0] * side], [x1, b[k + 1] ? b[k + 1][1] : 0, b[k + 1] ? b[k + 1][0] * side : 0], [x0, a[k + 1] ? a[k + 1][1] : 0, a[k + 1] ? a[k + 1][0] * side : 0]];
      if (k < 3) s.quad(side > 0 ? q : q.reverse(), k === 1 ? NAVY : NAVY);
      const low = [[x0, a[0][1], a[0][0] * side], [x1, b[0][1], b[0][0] * side], [x1, b[1][1], b[1][0] * side], [x0, a[1][1], a[1][0] * side]];
      if (k === 1) s.quad(side > 0 ? low : low.reverse(), RUST);
      if (k === 1) { const inn = [[x0, a[3][1], a[3][0] * side * 0.96], [x1, b[3][1], b[3][0] * side * 0.96], [x1, Math.min(DECK, b[3][1]), b[2][0] * side * 0.95], [x0, DECK, a[2][0] * side * 0.95]]; s.quad(side > 0 ? inn : inn.reverse(), CREAM, 0.8); }
    }
    // rubbing strake, rail on the bulwark, tyres on ropes
    s.tube(HULL.map(([x, , , r]) => [x, r[1], r[0] * side * 1.02]), 0.07, DARK, { sides: 6 }).tube(HULL.map(([x, , , , t]) => [x, t[1], t[0] * side]), 0.045, ORANGE, { sides: 6 });
    for (const x of [-5.2, -3.4, 0.4, 2.2]) s.tube(Array.from({ length: 11 }, (_, i) => [x + Math.cos((i / 10) * Math.PI * 2) * 0.27, 0.95 + Math.sin((i / 10) * Math.PI * 2) * 0.27, 2.06 * side]), 0.1, DARK, { sides: 7, closed: false }).tube([[x, 1.24, 2.02 * side], [x, 1.85, 1.95 * side]], 0.015, 0x8d8468, { sides: 4 });
  }
  for (let i = 0; i + 1 < HULL.length; i++) { const [x0, , , a] = HULL[i], [x1, , , b] = HULL[i + 1]; s.quad([[x0, DECK, a[0] * 0.95], [x1, DECK, b[0] * 0.95], [x1, DECK, -b[0] * 0.95], [x0, DECK, -a[0] * 0.95]], 0x3c464a); }
  const [x, k, c, r, t] = HULL[0]; // the stern
  s.quad([[x, c[1], -c[0]], [x, c[1], c[0]], [x, t[1], t[0]], [x, t[1], -t[0]]], NAVY).quad([[x, k[1], -k[0]], [x, k[1], k[0]], [x, c[1], c[0]], [x, c[1], -c[0]]], RUST).quad([[x + 0.05, t[1], -t[0]], [x + 0.05, t[1], t[0]], [x + 0.05, DECK, r[0]], [x + 0.05, DECK, -r[0]]], CREAM, 0.8);
}

/** Where it lies off, in sight of the decks, and the way from there round the platform to the jetty: [x, z]. */
export const OFF = [2, 84];
const WAY = [OFF, [36, 74], [56, 40], [56, 4], [42, -17], [12, -18.12], [-5.2, -18.12]], LENGTHS = WAY.slice(1).map((p, i) => Math.hypot(p[0] - WAY[i][0], p[1] - WAY[i][1])), ALL = LENGTHS.reduce((a, b) => a + b, 0);
const onWay = (d) => { let i = 0; while (i < LENGTHS.length - 1 && d > LENGTHS[i]) d -= LENGTHS[i++]; const [a, b] = [WAY[i], WAY[i + 1]], k = Math.min(1, d / LENGTHS[i]); return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]; };

/** level: height of the sea. go(): it casts off and gets smaller; wait(): it lies alongside; off(): it lies off with its lights on; come(share): on the way from there to the jetty, 0 to 1 of the time it takes; the rules count it (episode.berth), so that a pause or a room without windows does not hold it up; stop(): it is away. */
export function createBoat(material, level) {
  const s = createShape(), lit = createShape();
  hull(s);
  // wheelhouse: a band of windows leaning forward, a door, a roof that sticks out
  s.box([-4.9, DECK, -1.25], [-1.5, 2.35, 1.25], CREAM, { foot: 0.35 }).box([-4.9, 3.05, -1.25], [-1.35, 3.25, 1.25], CREAM).box([-5.1, 3.25, -1.45], [-1.05, 3.34, 1.45], ORANGE);
  for (const [x, z] of [[-4.87, -1.22], [-4.87, 1.22], [-3.2, -1.22], [-3.2, 1.22], [-1.5, -1.22], [-1.5, 1.22], [-1.5, 0]]) s.box([x - 0.05, 2.35, z - 0.05], [x + 0.05, 3.05, z + 0.05], CREAM);
  lit.box([-4.8, 2.36, -1.2], [-1.52, 3.04, 1.2], 0x33271a).box([-1.7, 2.36, -1.1], [-1.505, 2.62, 1.1], 0x20483f); // light of the instruments behind the glass
  s.box([-4.1, DECK, 1.25], [-3.4, 2.3, 1.29], 0x9aa39c).box([-4.1, DECK, -1.29], [-3.4, 2.3, -1.25], 0x9aa39c);
  // mast, radar, aerials, searchlight, deck lamp, life rings, winch, rope, crates
  s.tube([[-3.2, 3.34, 0], [-3.2, 5.7, 0]], 0.06, 0x8d979b).tube([[-3.2, 4.6, -0.6], [-3.2, 4.6, 0.6]], 0.03, 0x8d979b).box([-3.35, 4.95, -0.62], [-3.15, 5.09, 0.62], 0xd9dcd8).tube([[-4.6, 3.34, 0.9], [-4.6, 6.1, 0.9]], 0.014, 0xd9dcd8, { sides: 4 }).tube([[-4.6, 3.34, -0.9], [-4.6, 5.5, -0.9]], 0.014, 0xd9dcd8, { sides: 4 });
  s.tube([[-1.5, 3.34, 0.7], [-1.5, 3.62, 0.7]], 0.04, GREY).tube([[-1.72, 3.74, 0.7], [-1.62, 3.74, 0.7], [-1.3, 3.76, 0.7]], [0.06, 0.15, 0.17], GREY, { sides: 12 });
  lit.tube([[-1.31, 3.76, 0.7], [-1.285, 3.76, 0.7]], 0.15, 0xffffff, { sides: 12 }).box([-3.28, 5.7, -0.07], [-3.12, 5.85, 0.07], 0xffffff).box([-1.2, 3.17, -0.3], [-1.08, 3.24, 0.3], 0xffffff);
  for (const z of [1.31, -1.31]) s.tube(Array.from({ length: 13 }, (_, i) => [-2.4 + Math.cos((i / 12) * Math.PI * 2) * 0.27, 1.95 + Math.sin((i / 12) * Math.PI * 2) * 0.27, z]), 0.055, ORANGE, { sides: 7, closed: false });
  s.box([3.4, DECK, -0.35], [4.0, 1.5, 0.35], GREY).tube([[3.7, 1.68, -0.42], [3.7, 1.68, 0.42]], 0.2, 0x6f6a58, { sides: 10 }).box([0.2, DECK, 0.5], [1.3, 1.75, 1.35], 0x3b5f86, { foot: 0.3 }).box([0.9, DECK, -1.35], [1.7, 1.6, -0.7], 0x4b5b3c, { foot: 0.3 });
  for (const r of [0.34, 0.27, 0.2]) s.tube(Array.from({ length: 13 }, (_, i) => [2.4 + Math.cos((i / 12) * Math.PI * 2) * r, DECK + 0.05 + (0.34 - r) * 0.5, 0.2 + Math.sin((i / 12) * Math.PI * 2) * r]), 0.04, 0xa89b74, { sides: 5, closed: false });
  // steps with rails on both sides, for getting over to a jetty
  for (const z of [1, -1]) { s.box([-0.95, DECK, Math.min(z * 1.05, z * 1.75)], [-0.1, 1.65, Math.max(z * 1.05, z * 1.75)], GREY).box([-0.95, 1.65, Math.min(z * 1.4, z * 1.98)], [-0.1, 2.15, Math.max(z * 1.4, z * 1.98)], GREY); for (const x of [-0.98, -0.07]) s.tube([[x, DECK, z * 1.0], [x, 2.35, z * 1.0], [x, 3.15, z * 1.6], [x, 3.15, z * 1.96], [x, 2.1, z * 1.98]], 0.028, ORANGE, { sides: 6 }); }
  const g = new THREE.Group(), lamp = new THREE.Mesh(lit.build(), new THREE.MeshBasicMaterial({ name: 'Outbreak_BoatLamp', color: 0xffe2b0, vertexColors: true }));
  lamp.material.color.multiplyScalar(2);
  // out at sea a lamp is smaller than a pixel: three points of light that do not get smaller, only while it is not at the jetty
  const far = new THREE.Points(new THREE.BufferGeometry().setFromPoints([[-3.2, 5.8, 0], [-1.6, 2.7, 1.3], [-4.4, 2.7, -1.3]].map((p) => new THREE.Vector3(...p))), new THREE.PointsMaterial({ name: 'Outbreak_BoatLights', color: 0xffe2b0, size: 4, sizeAttenuation: false }));
  far.material.color.multiplyScalar(1.6);
  g.add(new THREE.Mesh(s.build(), material), lamp, far);
  g.visible = false;
  let t = -1, waits = false, sails = -1, gone = 0; // sails: share of the time it takes to come in, 0: it still lies off; gone: the same, smooth: the rules count in steps of 1/20 s
  return {
    group: g, go() { t = waits ? 4 : 0; waits = false; sails = -1; }, stop() { t = sails = -1; waits = g.visible = false; }, wait() { t = sails = -1; waits = g.visible = true; },
    off() { t = -1; waits = false; sails = 0; g.visible = true; }, come(share = 0) { t = -1; waits = false; sails = Math.min(1, Math.max(1e-6, share)); g.visible = true; },
    update(dt, clock) {
      far.visible = sails >= 0 || t > 12;
      if (sails >= 0) {
        gone = Math.abs(sails - gone) > 0.05 ? sails : gone + (sails - gone) * (1 - Math.exp(-dt * 8));
        const d = (1 - (1 - gone) ** 2) * ALL, [x, z] = onWay(d), [u, v] = onWay(Math.min(ALL, d + 3)), going = sails > 0 && d < ALL - 3;
        g.position.set(x, level + Math.sin(clock * 1.1) * 0.3, z);
        g.rotation.set(Math.sin(clock * 0.9) * 0.06, going ? Math.atan2(z - v, u - x) : sails > 0 ? Math.PI : 0.12, Math.cos(clock * 1.1) * 0.035);
        return;
      }
      if (waits) { g.position.set(-5.2, level + Math.sin(clock * 1.1) * 0.22, -18.12 + Math.sin(clock * 0.7) * 0.07); g.rotation.set(Math.sin(clock * 0.9) * 0.035, Math.PI, Math.cos(clock * 1.1) * 0.025); return; }
      if (t < 0) return;
      t += dt;
      const run = t < 5 ? 0 : Math.min(9, (t - 5) * 0.45), way = t < 5 ? 0 : (t - 5) * run * 0.55, turn = Math.min(1, Math.max(0, (t - 4) / 14));
      g.visible = way < 420;
      if (!g.visible) t = -1;
      const yaw = Math.PI + turn * 0.9;
      g.position.set(-14 - way * Math.cos(turn * 0.45), level + Math.sin(clock * 1.1) * 0.25, -21 - way * Math.sin(turn * 0.45) * 1.15);
      g.rotation.set(Math.sin(clock * 0.9) * 0.05, yaw, Math.cos(clock * 1.1) * 0.03);
    },
  };
}
