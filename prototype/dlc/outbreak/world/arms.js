// The player's own arms on a ladder, seen in first person: gloves around the rungs, sleeves of a dark blue
// overall. They follow limbs() of the climbing (src/nav/climb.js) and are there only while the player climbs.
import * as THREE from 'three';
import { createShape } from './shapes.js';

const GLOVE = 0xb08d57, PALM = 0x4a4f52, SLEEVE = 0x26364a, BAND = 0xc9cdbf, UPPER = 0.3, FORE = 0.27;

/** Points on a smooth curve through the given ones. */
function smooth(points, n = 4) {
  const c = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  return c.getPoints((points.length - 1) * n).map((p) => p.toArray());
}
/** Thickness along a finger: fuller at the joints, narrow at the tip. */
const along = (n, from, to, joints) => Array.from({ length: n }, (_, i) => { const t = i / (n - 1); return (from + (to - from) * t) * (1 + 0.09 * joints.reduce((s, j) => s + Math.exp(-(((t - j) / 0.07) ** 2)), 0)) * (t > 0.96 ? 0.7 : 1); });

/** A right hand that holds a bar along x at the origin; the climber is at +z. */
function hand() {
  const s = createShape();
  for (let i = 0; i < 4; i++) { // four fingers over the bar, each a little different
    const x = -0.034 + i * 0.0235, r = [0.0118, 0.0125, 0.0118, 0.0104][i], reach = [4.5, 4.7, 4.55, 4.25][i], p = [];
    for (let k = 0; k <= 12; k++) { const a = 0.75 + ((reach - 0.75) * k) / 12, d = 0.031 + 0.002 * Math.sin(k); p.push([x + (i - 1.5) * 0.0012 * k * 0.2, Math.sin(a) * d, Math.cos(a) * d]); }
    s.tube(p, along(13, r * 1.08, r * 0.86, [0.02, 0.42, 0.74]), GLOVE, { sides: 9 });
    // the back of the hand runs from every knuckle to the wrist
    const back = smooth([[x, 0.0235, 0.027], [x * 0.98, 0.002, 0.05], [x * 0.8, -0.03, 0.064], [x * 0.62, -0.062, 0.073]]);
    s.tube(back, along(back.length, r * 1.32, r * 1.75, [0]), GLOVE, { sides: 9 });
  }
  const thumb = smooth([[-0.03, -0.055, 0.058], [-0.05, -0.034, 0.036], [-0.044, -0.037, 0.008], [-0.022, -0.036, -0.014]]);
  s.tube(thumb, along(thumb.length, 0.0185, 0.0118, [0.36, 0.7]), GLOVE, { sides: 9 });
  s.tube(smooth([[0, -0.045, 0.066], [0, -0.075, 0.075], [0, -0.1, 0.085]], 2), [0.03, 0.033, 0.035, 0.038, 0.041], PALM, { sides: 12 });
  return s.build();
}
/** A sleeve along +y, from the wrist (0) to the elbow. */
const sleeve = () => createShape().tube([[0, -0.012, 0], [0, 0.0, 0], [0, 0.03, 0]], [0.039, 0.044, 0.044], SLEEVE, { sides: 12, closed: false }).tube([[0, 0.03, 0], [0, 0.09, 0], [0, 0.17, 0], [0, FORE, 0]], [0.042, 0.047, 0.053, 0.058], SLEEVE, { sides: 12 }).tube([[0, 0.1, 0], [0, 0.135, 0]], [0.0505, 0.053], BAND, { sides: 12, closed: false }).build();
const upper = () => createShape().tube([[0, -0.03, 0], [0, 0.02, 0], [0, 0.16, 0], [0, UPPER, 0]], [0.05, 0.06, 0.066, 0.07], SLEEVE, { sides: 12 }).build();

export function createArms(material) {
  const group = new THREE.Group(), hands = hand(), low = sleeve(), high = upper(), Y = new THREE.Vector3(0, 1, 0);
  group.name = 'outbreak_arms';
  group.visible = false;
  const arms = [-1, 1].map((side) => {
    const h = new THREE.Mesh(hands, material), f = new THREE.Mesh(low, material), u = new THREE.Mesh(high, material);
    if (side < 0) h.scale.x = -1;
    group.add(h, f, u);
    for (const m of [h, f, u]) m.frustumCulled = false;
    return { side, h, f, u };
  });
  const wrist = new THREE.Vector3(), shoulder = new THREE.Vector3(), elbow = new THREE.Vector3(), d = new THREE.Vector3(), low2 = new THREE.Vector3(), right = new THREE.Vector3(), back = new THREE.Vector3(), tilt = new THREE.Quaternion(), spin = new THREE.Quaternion();
  return {
    group,
    /** pose: limbs() of the climb; ladder: its definition; body: { x, y, z } of the feet; grip 0..1. All in one frame. */
    update(pose, ladder, body, grip) {
      group.visible = Boolean(pose) && grip > 0.02;
      if (!group.visible) return;
      const yaw = Math.atan2(ladder.out[0], ladder.out[1]);
      right.set(ladder.out[1], 0, -ladder.out[0]);
      back.set(ladder.out[0], 0, ladder.out[1]);
      spin.setFromAxisAngle(Y, yaw);
      arms.forEach((a, i) => {
        const p = pose.hands[i], stile = p.stile;
        shoulder.set(body.x, body.y + 1.4, body.z).addScaledVector(right, a.side * 0.19).addScaledVector(back, 0.03);
        a.h.position.set(...p.at);
        if (grip < 1) a.h.position.lerp(wrist.copy(shoulder).addScaledVector(back, -0.12).addScaledVector(Y, -0.42), 1 - grip); // comes from below
        // on a rung the bar lies across, on a stile it stands upright
        a.h.quaternion.copy(spin);
        if (stile) a.h.quaternion.multiply(tilt.setFromAxisAngle(d.set(0, 0, 1), a.side * 1.45));
        if (p.free > 0.02) a.h.quaternion.multiply(tilt.setFromAxisAngle(d.set(1, 0, 0), -p.free * 0.35));
        wrist.set(0, -0.085, 0.08).applyQuaternion(a.h.quaternion).add(a.h.position);
        // elbow: between shoulder and wrist, bent down and outwards
        d.copy(wrist).sub(shoulder);
        const l = Math.min(d.length(), UPPER + FORE - 0.005), k = (UPPER ** 2 - FORE ** 2 + l * l) / (2 * l), out = Math.sqrt(Math.max(0, UPPER ** 2 - k * k));
        d.normalize();
        low2.set(0, -1, 0).addScaledVector(right, a.side * 0.55).addScaledVector(back, 0.35);
        low2.addScaledVector(d, -low2.dot(d)).normalize();
        elbow.copy(shoulder).addScaledVector(d, k).addScaledVector(low2, out);
        a.f.position.copy(wrist);
        a.f.quaternion.setFromUnitVectors(Y, d.copy(elbow).sub(wrist).normalize());
        a.u.position.copy(elbow);
        a.u.quaternion.setFromUnitVectors(Y, d.copy(shoulder).sub(elbow).normalize());
      });
    },
  };
}
