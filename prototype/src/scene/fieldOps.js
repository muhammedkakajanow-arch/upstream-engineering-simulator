// The machines one drives or operates in the onshore field (ROADMAP 1k): the field pickup, the mobile crane of the
// equipment yard with its loads, and the workover rig at the ESP well. Models: tools/blender/build_field_ops.py.
// The states come from the machine models of src/ops/units/ through src/app/operate.js (apply): every moving part
// is put where the state says, so what one sees is what the model does. The slickline unit and the coiled tubing
// unit are drawn by ./intervention.js, which takes their states the same way (operate).
//
// ILLUSTRATIVE (Class C): positions and motions for a believable picture; no equipment data.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { productionQuality } from './production.js';
import { WELLS } from './productionLayout.js';
import { CRANE_AT, FLOOR_YAW, OUTLINES, PICKUP_START, STATIONS, TREE_CUT, WORKOVER_AT, WORKOVER_PARK, toWorld } from './fieldOpsLayout.js';
import { CRANE_GEO, jackLiftOf as craneLift } from '../ops/units/crane.js';
import { WORKOVER_GEO, crownAt, jackLiftOf as rigLift } from '../ops/units/workover.js';

export const FIELD_OPS_MODELS = ['fo_pickup', 'fo_crane', 'fo_yard', 'fo_workover', 'fo_wo_floor'];
export const fieldOpsFiles = (q) => FIELD_OPS_MODELS.flatMap((n) => [`fieldops/${q}/${n}.glb`, `fieldops/${q}/${n}.json`]);
/** The moving parts of each model: everything else is joined into one mesh per material. */
const LIVE = {
  fo_pickup: ['wheel_fl', 'wheel_fr', 'wheel_rl', 'wheel_rr', 'steering_wheel', 'gear_lever'],
  fo_crane: ['beam_fl', 'beam_fr', 'beam_rl', 'beam_rr', 'pad_fl', 'pad_fr', 'pad_rl', 'pad_rr', 'turret', 'boom_base', 'boom_mid', 'boom_fly', 'lift_barrel', 'lift_rod', 'hook_block'],
  fo_yard: ['basket', 'bundle', 'tank'],
  fo_workover: ['mast', 'mast_upper', 'block', 'drum', 'jack_rl', 'jack_rr', 'ram_barrel_l', 'ram_barrel_r', 'ram_mid_l', 'ram_mid_r', 'ram_rod_l', 'ram_rod_r'],
  fo_wo_floor: ['slips'],
};
const FALLS = 4; // lines between crown and traveling block (shown)

export function createFieldOps({ files, parent, tier, prepare, compile, fx = () => {}, renderer = null, heightAt = () => 0, production = null }) {
  const q = productionQuality(tier);
  const group = new THREE.Group();
  group.name = 'fieldops';
  group.visible = false;
  parent.add(group);
  const M = {};
  const info = { workover: 'well' };
  const rig = { turret: null, boom: null, mast: null, lines: null, lineMat: null, rope: null, stub: null, joint: null, laid: null, blend: 1, lockedWas: false, drum: 0, blockWas: null };
  const lamps = {};
  const views = { pickup: null, crane: null, workover: null };
  let cut = null; // the clipping of the tree of P-2

  async function load() {
    const loaded = await Promise.all(FIELD_OPS_MODELS.map(async (name) => {
      const [bytes, json] = await Promise.all([files.bytes(`fieldops/${q}/${name}.glb`), files.bytes(`fieldops/${q}/${name}.json`)]);
      const glb = await files.model(`fieldops/${q}/${name}.glb`, bytes);
      return { name, scene: glb.scene, info: JSON.parse(new TextDecoder().decode(json)) };
    }));
    for (const m of loaded) {
      prepare(m.scene);
      m.scene.name = 'fieldops_' + m.name;
      const nodes = new Map(), rest = new Map();
      for (const o of [...m.scene.children]) {
        const mm = /^move_(.+?)__/.exec(o.name);
        if (!mm) continue;
        if (!nodes.has(mm[1])) nodes.set(mm[1], []);
        nodes.get(mm[1]).push(o);
        rest.set(o, o.position.clone());
      }
      M[m.name] = { ...m, nodes, rest };
      mergeStill(M[m.name], new Set(LIVE[m.name] || []));
      group.add(m.scene);
    }
    ownLamps();
    clearCabs();
    buildCrane();
    buildWorkover();
    placeWorkover(true);
    group.traverse((o) => { if (o.isMesh && o.material && o.material.isMeshStandardMaterial) fx(o.material); });
    applyPickup(null);
    applyCrane(null);
    applyWorkover(null);
    await compile(group);
    group.visible = true;
    return group;
  }

  /** As ./intervention.js: the parts that do not move are joined per material (far fewer draw calls). */
  function mergeStill(m, live) {
    const bins = new Map();
    for (const o of m.scene.children) {
      if (!o.isMesh || o.isInstancedMesh) continue;
      const mm = /^move_(.+?)__/.exec(o.name);
      if (mm && live.has(mm[1])) continue;
      const g = o.geometry;
      const key = o.material.name + '|' + Object.keys(g.attributes).sort().join(',') + '|' + (g.index ? 'i' : 'n');
      if (!bins.has(key)) bins.set(key, []);
      bins.get(key).push(o);
    }
    for (const list of bins.values()) {
      if (list.length < 2) continue;
      const merged = mergeGeometries(list.map((o) => { o.updateMatrix(); return o.geometry.clone().applyMatrix4(o.matrix); }), false);
      if (!merged) continue;
      const mesh = new THREE.Mesh(merged, list[0].material);
      mesh.name = 'still__' + list[0].material.name;
      mesh.castShadow = mesh.receiveShadow = true;
      for (const o of list) {
        m.scene.remove(o);
        o.geometry.dispose();
        const mm = /^move_(.+?)__/.exec(o.name);
        if (mm) m.nodes.delete(mm[1]);
      }
      m.scene.add(mesh);
    }
  }
  const each = (name, move, f) => { for (const o of M[name].nodes.get(move) || []) f(o, M[name].rest.get(o)); };
  const put = (obj, x, y, z, yaw) => { obj.position.set(x, y, z); obj.rotation.set(0, yaw, 0); };
  /** The lamps of the pickup are its own: they light up without lighting any other model. */
  /** The windows of the cabs one sits in: clearer than the site's shared glass, so that the view out is free. */
  function clearCabs() {
    let glass = null;
    for (const name of ['fo_pickup', 'fo_crane', 'fo_workover']) {
      if (!M[name]) continue;
      M[name].scene.traverse((o) => {
        if (!o.isMesh || o.material.name !== 'Glass') return;
        if (!glass) glass = Object.assign(o.material.clone(), { transparent: true, opacity: 0.16, depthWrite: false });
        o.material = glass;
      });
    }
  }
  function ownLamps() {
    M.fo_pickup.scene.traverse((o) => {
      if (!o.isMesh || !/^Lamp_/.test(o.material.name)) return;
      const k = o.material.name;
      if (!lamps[k]) { lamps[k] = o.material.clone(); lamps[k].emissive = new THREE.Color(k === 'Lamp_Tail' ? 0xff2a1a : 0xfff4dc); lamps[k].emissiveIntensity = 0; }
      o.material = lamps[k];
    });
  }
  const unitCyl = new THREE.CylinderGeometry(1, 1, 1, 6, 1).translate(0, 0.5, 0); // a line from its foot up one metre
  const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3(), tmpQ = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  /** A straight line (rope, wire) as a thin cylinder from a to b; world coordinates. */
  function stretch(mesh, a, b, r) {
    tmpA.subVectors(b, a);
    const L = tmpA.length();
    mesh.position.copy(a);
    mesh.quaternion.setFromUnitVectors(up, tmpA.normalize());
    mesh.scale.set(r, Math.max(1e-3, L), r);
  }
  const ropeMat = new THREE.MeshStandardMaterial({ color: 0x3e4043, metalness: 0.8, roughness: 0.5, name: 'Rope_Wire' });
  const pipeMat = new THREE.MeshStandardMaterial({ color: 0x8f3b2a, metalness: 0.55, roughness: 0.55, name: 'Tubing' });
  const line = (name) => { const m = new THREE.Mesh(unitCyl, ropeMat); m.name = name; m.castShadow = true; m.frustumCulled = false; group.add(m); return m; };

  // ------------------------------------------------------------ crane
  function buildCrane() {
    const m = M.fo_crane, G = CRANE_GEO, foot = new THREE.Vector3(G.axis + G.foot[0], G.deck + G.foot[1], 0);
    const turret = new THREE.Group(), boom = new THREE.Group();
    turret.name = 'crane_turret';
    boom.name = 'crane_boom';
    turret.position.set(G.axis, G.deck, 0);
    boom.position.set(foot.x - G.axis, foot.y - G.deck, 0);
    m.scene.add(turret);
    turret.add(boom);
    const into = (move, parentObj, origin) => each('fo_crane', move, (o, r) => { parentObj.add(o); o.userData.at = r.clone().sub(origin); o.position.copy(o.userData.at); });
    const axis = new THREE.Vector3(G.axis, G.deck, 0);
    into('turret', turret, axis);
    into('lift_barrel', turret, axis);
    into('lift_rod', turret, axis);
    into('boom_base', boom, foot);
    into('boom_mid', boom, foot);
    into('boom_fly', boom, foot);
    rig.turret = turret;
    rig.boom = boom;
    rig.rope = [line('crane_rope_a'), line('crane_rope_b')];
  }
  function applyCrane(v) {
    const m = M.fo_crane, G = CRANE_GEO, I = m.info.operate;
    const s = v || { beams: 0, jacks: 0, slew: 0, luff: G.luffRest, tele: 0, rope: 6, lift: 0, loads: null, hook: null, head: null };
    const lift = craneLift(s.jacks);
    put(m.scene, CRANE_AT[0], lift, CRANE_AT[1], CRANE_AT[2]);
    for (const [name, k] of [['fl', 0], ['fr', 0], ['rl', 1], ['rr', 1]]) {
      const [, hw, reach] = I.beams[k], side = name[1] === 'l' ? -1 : 1, d = side * s.beams * (reach - hw - 0.15);
      each('fo_crane', 'beam_' + name, (o, r) => o.position.set(r.x, r.y, r.z + d));
      each('fo_crane', 'pad_' + name, (o, r) => o.position.set(r.x, r.y - I.padDrop * Math.min(1, s.jacks / 0.75) - lift, r.z + d));
    }
    rig.turret.rotation.y = s.slew;
    rig.boom.rotation.z = s.luff;
    each('fo_crane', 'boom_mid', (o) => o.position.set(o.userData.at.x + 6 * s.tele, o.userData.at.y, o.userData.at.z));
    each('fo_crane', 'boom_fly', (o) => o.position.set(o.userData.at.x + 12 * s.tele, o.userData.at.y, o.userData.at.z));
    // the lift cylinder between its pin on the turret and its pin under the boom
    const [p0, p1] = I.liftPins, c = Math.cos(s.luff), n = Math.sin(s.luff);
    const fx = G.axis + G.foot[0], fy = G.deck + G.foot[1], bx = p1[0] - fx, by = p1[1] - fy;
    const hx = fx + bx * c - by * n, hy = fy + bx * n + by * c;
    const phi = Math.atan2(hy - p0[1], hx - p0[0]);
    each('fo_crane', 'lift_barrel', (o) => { o.position.copy(o.userData.at); o.rotation.set(0, 0, phi); });
    each('fo_crane', 'lift_rod', (o) => { o.position.set(hx - G.axis, hy - G.deck, 0); o.rotation.set(0, 0, phi); });
    m.scene.updateMatrixWorld(true);
    // hook block under the head sheave; the rope from the sheave down to it
    const head = s.head ? tmpA.set(...s.head) : rig.boom.localToWorld(tmpA.set(G.boom, -G.head, 0));
    const hookTop = tmpB.set(head.x, (s.hook ? s.hook[1] : head.y - s.rope) + 1.47, head.z);
    const local = m.scene.worldToLocal(hookTop.clone());
    each('fo_crane', 'hook_block', (o, r) => { void r; o.position.copy(local); o.rotation.set(0, s.slew, 0); });
    const side = new THREE.Vector3(Math.sin(CRANE_AT[2] + s.slew), 0, Math.cos(CRANE_AT[2] + s.slew)).multiplyScalar(0.09);
    stretch(rig.rope[0], hookTop.clone().add(side), head.clone().add(side), 0.011);
    stretch(rig.rope[1], hookTop.clone().sub(side), head.clone().sub(side), 0.011);
    // the loads
    const Y = M.fo_yard.info.yard.loads;
    if (s.loads) for (const l of s.loads) each('fo_yard', l.id, (o, r) => { const at = Y[l.id]; o.position.set(r.x + l.x - at[0], r.y + l.y, r.z + l.z - at[1]); o.rotation.set(0, l.yaw - at[2], 0); });
  }

  // ------------------------------------------------------------ pickup
  function applyPickup(v) {
    const m = M.fo_pickup, s = v || { x: PICKUP_START[0], z: PICKUP_START[1], yaw: PICKUP_START[2], steer: 0, wheel: 0, roll: 0, lights: false, braking: false, reversing: false };
    const wb = m.info.operate.wheelbase / 2, c = Math.cos(s.yaw), n = Math.sin(s.yaw);
    const hf = heightAt(s.x + c * wb, s.z - n * wb), hr = heightAt(s.x - c * wb, s.z + n * wb);
    m.scene.position.set(s.x, (hf + hr) / 2, s.z);
    m.scene.rotation.set(0, s.yaw, 0);
    m.scene.rotateZ(Math.atan2(hf - hr, 2 * wb));
    const roll = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -s.roll);
    for (const w of ['wheel_fl', 'wheel_fr', 'wheel_rl', 'wheel_rr']) {
      const steer = w[6] === 'f' ? new THREE.Quaternion().setFromAxisAngle(up, s.steer) : new THREE.Quaternion();
      each('fo_pickup', w, (o) => o.quaternion.copy(steer.multiply(roll)));
    }
    const ax = new THREE.Vector3(...m.info.steeringAxis);
    each('fo_pickup', 'steering_wheel', (o) => o.quaternion.setFromAxisAngle(ax, -s.wheel));
    if (lamps.Lamp_Head) lamps.Lamp_Head.emissiveIntensity = s.lights ? 2.2 : 0;
    if (lamps.Lamp_Tail) lamps.Lamp_Tail.emissiveIntensity = s.braking ? 2.4 : s.lights ? 0.8 : 0;
    if (lamps.Lamp_Reverse) lamps.Lamp_Reverse.emissiveIntensity = s.reversing ? 2.0 : 0;
    m.scene.updateMatrixWorld(true);
  }

  // ------------------------------------------------------------ workover rig
  function buildWorkover() {
    const m = M.fo_workover, G = WORKOVER_GEO, piv = new THREE.Vector3(G.pivot[0], G.pivot[1], 0);
    const mast = new THREE.Group();
    mast.name = 'workover_mast';
    mast.position.copy(piv);
    m.scene.add(mast);
    const into = (move) => each('fo_workover', move, (o, r) => { mast.add(o); o.userData.at = r.clone().sub(piv); o.position.copy(o.userData.at); });
    into('mast');
    into('mast_upper');
    rig.mast = mast;
    rig.lines = Array.from({ length: FALLS + 2 }, (_, i) => line('workover_line_' + i)); // the falls, the fast line, the dead line
    rig.stub = new THREE.Mesh(unitCyl, pipeMat);
    rig.stub.name = 'workover_string';
    rig.joint = new THREE.Mesh(unitCyl, pipeMat);
    rig.joint.name = 'workover_joint';
    const laid = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.037, 0.037, WORKOVER_GEO.joint, 10).rotateZ(Math.PI / 2), pipeMat, 24);
    laid.name = 'workover_laid';
    laid.count = 0;
    rig.laid = laid;
    group.add(rig.stub, rig.joint, laid);
    // the stack takes the place of the tree of P-2: the tree is cut away inside a box about the wellhead
    if (renderer) renderer.localClippingEnabled = true;
    const B = TREE_CUT, planes = [
      new THREE.Plane(new THREE.Vector3(1, 0, 0), -B.maxX), new THREE.Plane(new THREE.Vector3(-1, 0, 0), B.minX),
      new THREE.Plane(new THREE.Vector3(0, 0, 1), -B.maxZ), new THREE.Plane(new THREE.Vector3(0, 0, -1), B.minZ),
      new THREE.Plane(new THREE.Vector3(0, -1, 0), B.minY),
    ];
    cut = { planes, mats: [] };
    const esp = production && production.group && production.group.getObjectByName('production_esp_surface');
    if (esp) {
      const own = new Map();
      esp.traverse((o) => {
        if (!o.isMesh) return;
        if (!own.has(o.material)) { const c = o.material.clone(); c.clippingPlanes = planes; c.clipIntersection = true; c.clipShadows = true; fx(c); own.set(o.material, c); cut.mats.push(c); }
        o.material = own.get(o.material);
      });
    }
  }
  function placeWorkover(atWell) {
    info.workover = atWell ? 'well' : 'yard';
    const at = atWell ? WORKOVER_AT : WORKOVER_PARK;
    put(M.fo_workover.scene, at[0], 0, at[2], at[3]);
    M.fo_wo_floor.scene.visible = atWell;
    put(M.fo_wo_floor.scene, WELLS.esp[0], 0, WELLS.esp[2], FLOOR_YAW);
    for (const c of cut ? cut.mats : []) c.clippingPlanes = atWell ? cut.planes : [];
    rig.stub.visible = rig.joint.visible = rig.laid.visible = atWell;
    M.fo_workover.scene.updateMatrixWorld(true);
    M.fo_wo_floor.scene.updateMatrixWorld(true);
  }
  function applyWorkover(v, dt = 0) {
    const m = M.fo_workover, G = WORKOVER_GEO, I = m.info.operate;
    const s = v || { jacks: 0, angle: 0, ext: 0, block: null, mastLock: false, elevator: false, slips: true, laid: 0, joint: 'made', pos: 0 };
    const lift = rigLift(s.jacks), at = info.workover === 'well' ? WORKOVER_AT : WORKOVER_PARK;
    m.scene.position.y = lift;
    for (const j of ['jack_rl', 'jack_rr']) each('fo_workover', j, (o, r) => o.position.set(r.x, r.y - I.padDrop * Math.min(1, s.jacks / 0.75) - lift, r.z));
    rig.mast.rotation.z = s.angle;
    each('fo_workover', 'mast_upper', (o) => o.position.set(o.userData.at.x + G.upper * s.ext, o.userData.at.y, o.userData.at.z));
    // raising cylinders: barrel from the carrier pin, rod from the mast pin, the middle stage between
    const [rx, ry, rz] = I.ramLow, [ax, ay] = I.ramHigh, c = Math.cos(s.angle), n = Math.sin(s.angle);
    const hx = G.pivot[0] + ax * c - ay * n, hy = G.pivot[1] + ax * n + ay * c, phi = Math.atan2(hy - ry, hx - rx);
    for (const sd of ['l', 'r']) {
      const z = (sd === 'l' ? -1 : 1) * rz;
      each('fo_workover', 'ram_barrel_' + sd, (o) => { o.position.set(rx, ry, z); o.rotation.set(0, 0, phi); });
      each('fo_workover', 'ram_rod_' + sd, (o) => { o.position.set(hx, hy, z); o.rotation.set(0, 0, phi + Math.PI); });
      each('fo_workover', 'ram_mid_' + sd, (o) => { o.position.set((rx + hx) / 2, (ry + hy) / 2, z); o.rotation.set(0, 0, phi); });
    }
    // the traveling block: stowed in the mast until the mast stands, then it hangs under the crown
    const crown = crownAt(s.angle, s.ext);
    const hangs = s.block !== null;
    if (hangs && !rig.lockedWas) rig.blend = 0;
    rig.lockedWas = hangs;
    rig.blend = Math.min(1, rig.blend + dt / 1.6);
    const sx = G.pivot[0] + I.stowed * c, sy = G.pivot[1] + I.stowed * n;
    const k = hangs ? rig.blend * rig.blend * (3 - 2 * rig.blend) : 0;
    const bx = hangs ? sx + (crown[0] - sx) * k : sx, by = hangs ? sy + (s.block - sy) * k : sy;
    const brot = hangs ? s.angle + (Math.PI / 2 - s.angle) * k : s.angle;
    each('fo_workover', 'block', (o) => { o.position.set(bx, by, 0); o.rotation.set(0, 0, brot); });
    // the drum turns with the block: the line on it is the travel of the block times the falls
    if (hangs && rig.blockWas !== null) rig.drum += ((s.block - rig.blockWas) * FALLS) / I.drum[2];
    rig.blockWas = hangs ? s.block : null;
    each('fo_workover', 'drum', (o) => o.rotation.set(0, 0, rig.drum));
    m.scene.updateMatrixWorld(true);
    const W = (x, y, z = 0) => m.scene.localToWorld(new THREE.Vector3(x, y, z));
    const crownW = W(crown[0], crown[1]), topW = W(bx + Math.cos(brot) * 3.15, by + Math.sin(brot) * 3.15);
    for (let i = 0; i < FALLS; i++) {
      const dz = (i - (FALLS - 1) / 2) * 0.12;
      stretch(rig.lines[i], W(bx + Math.cos(brot) * 3.15, by + Math.sin(brot) * 3.15, dz), W(crown[0], crown[1], dz), 0.009);
    }
    const drumTop = W(I.drum[0], I.drum[1] + I.drum[2], 0.3);
    stretch(rig.lines[FALLS], drumTop, W(crown[0] + 0.25 * n, crown[1] - 0.25 * c + 0.2, 0.3), 0.01); // fast line up along the mast
    stretch(rig.lines[FALLS + 1], W(...I.deadline), W(crown[0] + 0.2 * n, crown[1] - 0.2 * c, -0.3), 0.01); // dead line to its anchor
    void topW; void crownW; void at;
    // the string at the floor: up to the elevator while it is latched, else the coupling in the slips
    const F = M.fo_wo_floor.info.operate, well = new THREE.Vector3(WELLS.esp[0], F.headTop, WELLS.esp[2]);
    const top = s.elevator && hangs ? by : F.floor + G.latch;
    stretch(rig.stub, well, tmpA.set(well.x, top, well.z), 0.037);
    rig.joint.visible = false;
    // the joints laid down on the racks beside the catwalk
    const L = Math.min(rig.laid.instanceMatrix.count, s.laid), mat = new THREE.Matrix4(), [r0, r1] = F.rack;
    for (let i = 0; i < L; i++) {
      const z = r0[2] + (i % 15) * 0.1, y = r0[1] + 0.04 + Math.floor(i / 15) * 0.075;
      const p = M.fo_wo_floor.scene.localToWorld(new THREE.Vector3((r0[0] + r1[0]) / 2, y, z));
      mat.makeRotationY(FLOOR_YAW).setPosition(p);
      rig.laid.setMatrixAt(i, mat);
    }
    rig.laid.count = L;
    rig.laid.instanceMatrix.needsUpdate = true;
    each('fo_wo_floor', 'slips', (o, r) => o.position.set(r.x, r.y + (s.slips ? 0 : 0.25), r.z));
  }

  // ------------------------------------------------------------ where one sits, where one climbs in
  /** World eye, walker yaw offset and door of a station; the models of ./intervention.js are passed in by name. */
  function station(id, other = null) {
    const d = STATIONS[id], scene = M[d.model] ? M[d.model].scene : other;
    if (!scene) return null;
    scene.updateMatrixWorld(true);
    const frame = d.turret ? rig.turret : scene;
    const eye = d.turret ? rig.turret.localToWorld(new THREE.Vector3(d.eye[0] - CRANE_GEO.axis, d.eye[1] - CRANE_GEO.deck, d.eye[2])) : scene.localToWorld(new THREE.Vector3(...d.eye));
    const door = scene.localToWorld(new THREE.Vector3(...d.door));
    const yaw = new THREE.Euler().setFromQuaternion(frame.getWorldQuaternion(tmpQ), 'YXZ').y;
    return { id, eye: eye.toArray(), door: [door.x, 0, door.z], yaw, look: d.look, pitch: d.pitch, reach: d.reach };
  }
  /** Solid outlines for the walker and the pickup (./../nav/bodies.js), from OUTLINES in the frame of each model. */
  function outlines() {
    const list = [];
    for (const [name, boxes] of Object.entries(OUTLINES)) {
      const m = M[name];
      if (!m || !boxes) continue;
      const p = m.scene.position, yaw = m.scene.rotation.y;
      boxes.forEach(([cx, cz, hx, hz], i) => { const [x, z] = toWorld([p.x, p.z], yaw, cx, cz); list.push({ id: `${name}_${i}`, kind: 'vehicle', x, y: 0, z, h: 3.5, hx, hz, yaw }); });
    }
    if (M.fo_wo_floor.scene.visible) list.push({ id: 'fo_wo_floor', kind: 'equipment', x: WELLS.esp[0], y: 0, z: WELLS.esp[2], h: 2.5, hx: 1.7, hz: 1.7, yaw: 0 });
    const Yd = M.fo_yard.info.yard;
    list.push({ id: 'fo_container', kind: 'equipment', x: Yd.container[0], y: 0, z: Yd.container[1], h: 2.6, hx: 3.05, hz: 1.22, yaw: 0 });
    return list;
  }

  return {
    group, load, info, quality: q,
    /** The state of a machine from its model (src/ops/units/*.js: view); null puts it back at rest. */
    apply(id, v, dt = 0) {
      if (!M.fo_crane) return;
      views[id] = v;
      if (id === 'pickup') applyPickup(v);
      if (id === 'crane') applyCrane(v);
      if (id === 'workover') applyWorkover(v, dt);
    },
    /** Each frame: what changes on its own (the block swinging to the well). */
    update(dt) { if (group.visible && M.fo_workover && rig.blend < 1) applyWorkover(views.workover, dt); },
    /** The workover rig at P-2, or waiting on the yard while the slickline unit works there. */
    setWorkover(atWell) { if (M.fo_workover && (info.workover === 'well') !== atWell) { placeWorkover(atWell); applyWorkover(views.workover); } },
    station, outlines,
    get models() { return M; },
    dispose() { unitCyl.dispose(); ropeMat.dispose(); pipeMat.dispose(); },
  };
}
