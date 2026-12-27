// What leaves the cones and the centrifuge in the lesson "Desander, desilter and centrifuge" (ROADMAP 1h.7b): a spray, a
// rope or a wet stream at every tip, mud in the trough, on the chutes and at their ends, paste from the centrifuge.
// It only reads the effects of the lesson; the places come with the models (`flow` in their .json files).
// ILLUSTRATIVE (Class C): shapes that can be told apart, no measured flow.
import * as THREE from 'three';

const ease = (from, to, dt, rate) => from + (to - from) * (1 - Math.exp(-rate * dt));
const UP = new THREE.Vector3(0, 1, 0);
/** Look of a tip: r0, r1 radius above and below as a multiple of the outlet; opacity; wobble. The same drop for all, down to the trough. */
export const TIP_LOOK = { spray: { r0: 0.9, r1: 4.6, opacity: 0.55, wobble: 0 }, rope: { r0: 0.75, r1: 0.85, opacity: 0.96, wobble: 0.35 }, wet: { r0: 1.1, r1: 1.5, opacity: 0.75, wobble: 0 }, plugged: { r0: 0.9, r1: 0.5, opacity: 1, wobble: 0 } };
const SAND = 0xa08860, SILT = 0x857055, PASTE = 0x5b4a38, WET = 0x6b4a2f;

/** A layer lying on a chute from a to b, `width` wide; `amount` 0..1 makes it longer and thicker to the eye. */
function layer(a, b, width, color) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), way = B.clone().sub(A), length = way.length();
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, 1, 1, 1).rotateX(-Math.PI / 2).translate(0, 0, 0.5), new THREE.MeshStandardMaterial({ color, roughness: 0.35, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false }));
  const forward = way.clone().normalize(), side = new THREE.Vector3().crossVectors(UP, forward).normalize(), up = new THREE.Vector3().crossVectors(forward, side);
  mesh.position.copy(A).addScaledVector(up, 0.02);
  mesh.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(side, up, forward));
  mesh.scale.z = length;
  return { mesh, A, B, up, forward, length, width };
}

/** Lumps that slide down one or two chutes and drop off the end. points: the way; drop: height of the fall behind it (m). */
function lumps(points, { n, size, color, width, drop }) {
  const P = points.map((p) => new THREE.Vector3(...p)), legs = P.slice(1).map((p, i) => ({ from: P[i], to: p, length: p.distanceTo(P[i]) }));
  const all = legs.reduce((s, l) => s + l.length, 0) + drop, mesh = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(size, 0), new THREE.MeshStandardMaterial({ color, roughness: 0.8 }), n);
  const last = legs[legs.length - 1], out = last.to.clone().sub(last.from).setY(0).normalize(), across = new THREE.Vector3(-out.z, 0, out.x);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(), v = new THREE.Vector3();
  let run = 0;
  mesh.frustumCulled = false;
  mesh.count = 0;
  return {
    mesh,
    set(amount, dt) {
      run += dt * 0.22;
      const count = Math.round(n * Math.min(1, amount));
      mesh.count = count;
      for (let i = 0; i < count; i++) {
        let d = (((i * 0.618) % 1) + run) % 1 * all, leg = 0;
        while (leg < legs.length && d > legs[leg].length) { d -= legs[leg].length; leg += 1; }
        if (leg < legs.length) v.lerpVectors(legs[leg].from, legs[leg].to, d / legs[leg].length);
        else v.copy(last.to).addScaledVector(out, 0.12 * Math.sqrt(d / drop)).setY(last.to.y - d);
        v.addScaledVector(across, (((i * 97) % n) / n - 0.5) * width);
        v.y += size * 0.7;
        const k = 0.7 + ((i * 57) % n) / n * 0.8;
        m.compose(v, q.setFromEuler(e.set(i, i * 2.1, i * 0.7)), s.set(k, k * 0.7, k));
        mesh.setMatrixAt(i, m);
      }
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}

/** One bank of cones: the same jet at each tip. */
function jets(tips, radius, floor, color) {
  const drop = tips[0][1] - floor - 0.01, wall = new THREE.CylinderGeometry(1, 1, drop, 12, 4, true).translate(0, -drop / 2, 0);
  const mesh = new THREE.InstancedMesh(wall, new THREE.MeshStandardMaterial({ color, roughness: 0.4, transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false }), tips.length);
  const flat = wall.attributes.position.array.slice(), m = new THREE.Matrix4(), look = { r0: 1, r1: 1, opacity: 0, wobble: 0 };
  let t = 0;
  tips.forEach((p, i) => mesh.setMatrixAt(i, m.makeTranslation(...p)));
  mesh.frustumCulled = false;
  mesh.visible = false;
  return {
    mesh, look,
    set(how, dt) {
      const to = TIP_LOOK[how];
      t += dt;
      look.opacity = ease(look.opacity, to ? to.opacity : 0, dt, 6);
      if (to) for (const k of ['r0', 'r1', 'wobble']) look[k] = ease(look[k], to[k], dt, 5);
      mesh.visible = look.opacity > 0.02;
      if (!mesh.visible) return;
      mesh.material.opacity = look.opacity;
      const p = wall.attributes.position.array, short = how === 'plugged' ? 0.12 : 1;
      for (let i = 0; i < p.length; i += 3) {
        const down = -flat[i + 1] / drop, r = radius * (look.r0 + (look.r1 - look.r0) * down), sway = radius * look.wobble * down * Math.sin(t * 7 + down * 9);
        p[i] = flat[i] * r + sway;
        p[i + 1] = flat[i + 1] * short;
        p[i + 2] = flat[i + 2] * r + sway * 0.6;
      }
      wall.attributes.position.needsUpdate = true;
    },
  };
}

/** cones, bowl: `flow` of the hydrocyclones and of the centrifuge; either may be missing while its model is. */
export function createSolidsFlow(cones, bowl) {
  const group = new THREE.Group(), at = { spill1: 0, spill2: 0, cake: 0 };
  group.name = 'solids';
  let parts = null, paste = null;
  if (cones) {
    const floor = Math.max(cones.trough[0][1], cones.trough[1][1]);
    parts = {
      bank: [jets(cones.tips[0], cones.radius[0], floor, SAND), jets(cones.tips[1], cones.radius[1], floor, SILT)],
      trough: layer(cones.trough[0], cones.trough[1], 0.26, WET), chute: layer(cones.chute[0], cones.chute[1], 0.26, WET),
      grit: lumps([cones.trough[0], cones.trough[1], ...cones.chute], { n: 46, size: 0.02, color: SAND, width: 0.2, drop: 0.45 }),
    };
    group.add(parts.bank[0].mesh, parts.bank[1].mesh, parts.trough.mesh, parts.chute.mesh, parts.grit.mesh);
  }
  if (bowl) {
    paste = { bed: bowl.chute.slice(1).map((p, i) => layer(bowl.chute[i], p, 0.3, PASTE)), lumps: lumps(bowl.chute, { n: 40, size: 0.045, color: PASTE, width: 0.26, drop: 0.35 }) };
    group.add(...paste.bed.map((l) => l.mesh), paste.lumps.mesh);
  }
  const wet = new THREE.Color(WET), sand = new THREE.Color(SAND), silt = new THREE.Color(SILT);
  return {
    group, parts, paste,
    /** fx: effects of the lesson (src/ops/modules/solids.js). */
    set(fx, dt) {
      const out = (how, flow) => (how === 'spray' ? 0.75 : how === 'wet' ? 1 : how === 'rope' ? 0.4 : 0) * flow;
      at.spill1 = ease(at.spill1, out(fx.tip1, fx.flow1), dt, 2);
      at.spill2 = ease(at.spill2, out(fx.tip2, fx.flow2), dt, 2);
      at.cake = ease(at.cake, fx.cake, dt, 1.5);
      if (parts) {
        parts.bank[0].set(fx.tip1, dt);
        parts.bank[1].set(fx.tip2, dt);
        const all = Math.min(1, at.spill1 + at.spill2 * 0.7), runny = fx.tip1 === 'wet' || fx.tip2 === 'wet';
        for (const l of [parts.trough, parts.chute]) {
          l.mesh.visible = all > 0.03;
          l.mesh.material.opacity = 0.35 + 0.6 * all;
          l.mesh.material.color.copy(sand).lerp(silt, at.spill2 / (at.spill1 + at.spill2 + 1e-6)).lerp(wet, runny ? 0.8 : 0.35);
        }
        parts.grit.set(all * (runny ? 0.35 : 1), dt);
      }
      if (paste) {
        for (const l of paste.bed) { l.mesh.visible = at.cake > 0.04; l.mesh.material.opacity = 0.3 + 0.6 * Math.min(1, at.cake * 1.4); }
        paste.lumps.set(at.cake * 1.2, dt);
      }
    },
    dispose() { group.removeFromParent(); group.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } }); },
  };
}

const AT_WORK = { tip1: 'spray', tip2: 'spray', flow1: 0.45, flow2: 0.45, cake: 0.4 }, AT_REST = { tip1: 'none', tip2: 'none', flow1: 0, flow2: 0, cake: 0 };
/** The same picture on the site while no lesson moves these machines: seen when their detailed models are. */
export function createSolidsAtWork(equipment, parent) {
  const flows = {};
  return {
    update(on, dt, lesson) {
      for (const id of ['hydrocyclones', 'centrifuge']) {
        const p = equipment.place(id + '#0'), seen = Boolean(p && p.group.visible && !lesson);
        if (seen && !flows[id]) { flows[id] = createSolidsFlow(id === 'hydrocyclones' ? p.info.flow : null, id === 'centrifuge' ? p.info.flow : null); parent.add(flows[id].group); }
        if (!flows[id]) continue;
        flows[id].group.visible = seen;
        if (seen) flows[id].set(on ? AT_WORK : AT_REST, dt);
      }
    },
  };
}
