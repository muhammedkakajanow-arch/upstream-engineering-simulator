// What workers hold in their hands: a spanner, a clipboard and a pen, a hand torch, a radio. Small shapes made
// in code, in the rest position of the hand that holds them. ILLUSTRATIVE (Class C), no product of a maker.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { palm } from './acts.js';
import { add, mul } from './math.js';

const dye = (g, hex) => {
  const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  g.deleteAttribute('uv');
  return g.setAttribute('color', new THREE.BufferAttribute(a, 3));
};
const box = (x, y, z, at, hex) => dye(new THREE.BoxGeometry(x, y, z).translate(...at), hex);
const rod = (r0, r1, l, at, hex, turn = null) => { const g = new THREE.CylinderGeometry(r1, r0, l, 8); if (turn) g.applyMatrix4(turn); return dye(g.translate(...at), hex); };

// x: out of the palm, y: along the thumb, z: along the fingers; origin: the middle of the grip
const SHAPES = {
  wrench: () => [box(0.010, 0.34, 0.026, [0, 0.09, 0], '#9aa1a6'), box(0.016, 0.055, 0.060, [0, 0.275, 0], '#8b9297'), box(0.017, 0.030, 0.022, [0, 0.305, 0], '#23272a'), rod(0.017, 0.017, 0.12, [0, -0.01, 0], '#a3281e')],
  board: () => [box(0.006, 0.225, 0.315, [0.012, 0.035, 0.09], '#7a5a38'), box(0.002, 0.205, 0.275, [0.0165, 0.035, 0.080], '#ecebe4'), box(0.012, 0.085, 0.022, [0.018, 0.035, 0.232], '#b9bec2'),
    ...[0, 1, 2, 3, 4, 5].map((i) => box(0.0006, 0.150 - 0.02 * (i % 3), 0.0032, [0.0178, 0.030, 0.185 - i * 0.032], '#5a6470'))],
  pen: () => [rod(0.0042, 0.0042, 0.13, [0.004, 0.012, 0.028], '#1c3f8a', new THREE.Matrix4().makeRotationX(-0.9)), rod(0.0008, 0.0042, 0.012, [0.004, -0.0315, 0.083], '#d9dcd6', new THREE.Matrix4().makeRotationX(-0.9))],
  torch: () => [rod(0.015, 0.015, 0.15, [0, 0, 0], '#23272a'), rod(0.008, 0.011, 0.09, [0, 0.115, 0], '#b4793c'), rod(0.007, 0.008, 0.05, [0, 0.172, 0.012], '#b4793c', new THREE.Matrix4().makeRotationX(0.5)), rod(0.009, 0.009, 0.22, [0, -0.16, -0.03], '#17191b', new THREE.Matrix4().makeRotationX(0.3))],
  spark: () => [dye(new THREE.IcosahedronGeometry(0.018, 1).translate(0, 0.205, 0.03), '#ffffff')],
  radio: () => [box(0.032, 0.125, 0.056, [0.004, 0.005, 0], '#1a1d1f'), box(0.004, 0.045, 0.040, [0.022, 0.030, 0], '#33383b'), rod(0.0065, 0.0045, 0.12, [0.004, 0.125, -0.017], '#121415'), rod(0.007, 0.007, 0.016, [0.004, 0.075, 0.014], '#0d0f10'), box(0.003, 0.012, 0.010, [0.004, 0.030, 0.029], '#c8551c')],
};

/** Shape of a tool in the rest position of the hand of a body. rig: createRig(), side: 0 left, 1 right. */
export function toolShape(name, rig, side) {
  const { fingers: f, thumb: t } = rig.arm[side], n = palm(side, f, t), o = add(add(rig.of(side ? 'handR' : 'handL'), mul(f, 0.085)), mul(n, 0.03));
  const g = mergeGeometries(SHAPES[name]()), m = new THREE.Matrix4().set(n[0], t[0], f[0], o[0], n[1], t[1], f[1], o[1], n[2], t[2], f[2], o[2], 0, 0, 0, 1);
  if (m.determinant() < 0) { const i = g.index.array; for (let k = 0; k < i.length; k += 3) [i[k + 1], i[k + 2]] = [i[k + 2], i[k + 1]]; }
  g.applyMatrix4(m);
  return g;
}
export const TOOL_NAMES = Object.keys(SHAPES);
