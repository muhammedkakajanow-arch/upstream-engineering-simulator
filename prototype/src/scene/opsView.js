// Shows a running training lesson on the detailed machines (ROADMAP 1e.5): valves and levers turn,
// the block travels, mud lies on the shaker. It only reads `sceneOf(training)`; what happens is
// decided by the lesson model in src/ops. ILLUSTRATIVE (Class C).
import * as THREE from 'three';
import { FLOWS, OPS_VIEWS, blockY, partOf } from './opsBinding.js';
import { moveValue } from './equipment.js';
import { PER_MACHINE } from '../hands/points.js';
import { LINKS, STAND, createStand, elevatorAt, stepStand } from './standPose.js';
import { createSolidsFlow } from './solidsFlow.js';
import { ringFlow } from './ringFlow.js';
import { createHopperLesson } from './hopperLesson.js';

const ease = (from, to, dt, rate = 9) => from + (to - from) * (1 - Math.exp(-rate * dt));
/** The model steps ten times a second, a hand on a wheel is seen in every picture: an even way in between. */
const TAKE = { lift: 0.8, gone: 1.3, back: 3.5 }; // s: a new screen out of the rack, away with it, the next one there
const glide = (from, to, dt, perSecond) => (from === undefined ? to : from + Math.max(-perSecond * dt, Math.min(perSecond * dt, to - from)));
const MUD = 0x6b4a2f;
const HOISTING = new Set(['hoist', 'cabin', 'connection']), SLIPS = ['slip1', 'slip2', 'slip3'];
const wetColor = new THREE.Color(0x6a5238);

/** Mud, cuttings and the runaway over the end on the shaker deck; `deck` is the shaking node. */
function shakerMud(deck) {
  const g = new THREE.Group();
  deck.updateWorldMatrix(true, false);
  const base = new THREE.Matrix4().copy(deck.matrixWorld).invert();
  g.applyMatrix4(base); // children are written in world coordinates
  const mud = new THREE.MeshStandardMaterial({ color: MUD, roughness: 0.18, metalness: 0, transparent: true, opacity: 0.94 });
  // the deck rises from the feed end (z 13.45) to the discharge end (z 15.62)
  const Z0 = 13.45, Z1 = 15.62, Y0 = 3.905, Y1 = 4.165, X = 0.5, W = 1.46;
  const slope = (Y1 - Y0) / (Z1 - Z0);
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(W, 1, 1, 8).rotateX(-Math.PI / 2).translate(0, 0, 0.5), mud);
  pool.position.set(X, Y0 + 0.02, Z0);
  pool.rotation.x = -Math.atan(slope);
  const film = new THREE.Mesh(new THREE.PlaneGeometry(W, Math.hypot(Z1 - Z0, Y1 - Y0)).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x4a3a2a, roughness: 0.9, transparent: true, opacity: 0, depthWrite: false }));
  film.position.set(X, (Y0 + Y1) / 2 + 0.012, (Z0 + Z1) / 2);
  film.rotation.x = -Math.atan(slope);
  const fall = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.62), mud.clone());
  fall.material.side = THREE.DoubleSide;
  fall.position.set(X, Y1 - 0.27, Z1 + 0.13);
  const feed = new THREE.Mesh(new THREE.PlaneGeometry(1.36, 0.4), mud.clone());
  feed.material.side = THREE.DoubleSide;
  feed.position.set(X, 4.14, Z0 - 0.02);
  const N = 70;
  const chips = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.024, 0), new THREE.MeshStandardMaterial({ color: 0x8d8373, roughness: 0.95 }), N);
  chips.frustumCulled = false;
  g.add(pool, film, fall, feed, chips);
  for (const m of [pool, film, feed]) m.receiveShadow = true;
  deck.add(g);
  const s = { pool: 0, over: 0, feed: 0, cut: 0, blind: 0, wet: 0, t: 0 };
  const m4 = new THREE.Matrix4(), v = new THREE.Vector3(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), e = new THREE.Euler();
  const rnd = Array.from({ length: N }, (_, i) => [(((i * 97) % N) / N - 0.5) * (W - 0.12), ((i * 41) % N) / N, 0.55 + (((i * 57) % N) / N) * 0.9]);
  return {
    group: g,
    set(fx, shake, dt) {
      s.pool = ease(s.pool, Math.min(1, fx.pool || 0), dt, 4);
      s.over = ease(s.over, fx.overflow || 0, dt, 4);
      s.feed = ease(s.feed, fx.feed || 0, dt, 6);
      s.cut = ease(s.cut, fx.cuttings || 0, dt, 2);
      s.blind = ease(s.blind, (fx.screen && fx.screen.blinded) || 0, dt, 3);
      s.wet = ease(s.wet, fx.wet || 0, dt, 3);
      s.t += dt * (0.05 + 0.3 * shake);
      const len = Math.hypot(Z1 - Z0, Y1 - Y0);
      pool.visible = s.pool > 0.02;
      pool.scale.z = Math.max(0.02, s.pool * len);
      film.material.opacity = Math.min(0.85, s.blind * 0.85);
      fall.visible = s.over > 0.03;
      fall.scale.x = 0.35 + 0.65 * Math.min(1, s.over);
      fall.material.opacity = 0.35 + 0.6 * Math.min(1, s.over);
      feed.visible = s.feed > 0.03;
      feed.scale.x = 0.4 + 0.6 * s.feed;
      feed.material.opacity = 0.3 + 0.6 * s.feed;
      const n = Math.round(N * Math.min(1, s.cut));
      chips.count = n;
      chips.material.color.setHex(0xa2937c).lerp(wetColor, Math.min(1, s.wet));
      for (let i = 0; i < n; i++) {
        const [x, off, size] = rnd[i];
        const u = Math.min(1, s.pool * 0.9) + ((off + s.t) % 1) * (1.12 - Math.min(1, s.pool * 0.9));
        const z = Z0 + Math.min(u, 1.06) * (Z1 - Z0);
        const y = Y0 + (z - Z0) * slope + 0.03 - Math.max(0, u - 1.03) * 5;
        m4.compose(v.set(X + x, y, z), q.setFromEuler(e.set(off * 9, i, off * 5)), sc.setScalar(size));
        chips.setMatrixAt(i, m4);
      }
      chips.instanceMatrix.needsUpdate = true;
    },
    dispose() { deck.remove(g); },
  };
}

/** One stand of drill pipe with its thick ends; built along +Y from its lower end. The marks show that it turns. */
function standMesh() {
  const g = new THREE.Group(), steel = new THREE.MeshStandardMaterial({ color: 0x3d4450, metalness: 0.6, roughness: 0.45 }), bright = new THREE.MeshStandardMaterial({ color: 0x9aa0a6, metalness: 0.8, roughness: 0.3 }), paint = new THREE.MeshStandardMaterial({ color: 0xe8e6de, roughness: 0.7 });
  const add = (geometry, material, y) => { const m = new THREE.Mesh(geometry, material); m.position.y = y; m.castShadow = true; g.add(m); return m; }, L = STAND.length;
  add(new THREE.CylinderGeometry(0.064, 0.064, L, 10), steel, L / 2);
  add(new THREE.CylinderGeometry(0.075, 0.045, 0.1, 14), bright, -0.05); // the thread at the lower end
  for (let k = 0; k < 3; k++) {
    const y = L - (k * L) / 3;
    add(new THREE.CylinderGeometry(0.088, 0.088, STAND.box, 14), steel, y - STAND.box / 2);
    add(new THREE.BoxGeometry(0.03, 0.34, 0.012), paint, y - STAND.box / 2).position.z = 0.088;
    add(new THREE.CylinderGeometry(0.088, 0.088, STAND.pin, 14), steel, y - L / 3 + STAND.pin / 2);
  }
  const from = new THREE.Vector3(0, 1, 0), to = new THREE.Vector3(), about = new THREE.Quaternion();
  return { group: g, set(p) { g.visible = Boolean(p); if (p) { g.position.fromArray(p.at); g.quaternion.setFromUnitVectors(from, to.fromArray(p.up)).multiply(about.setFromAxisAngle(from, p.turn)); } } };
}

/** crew: () => { people, company } of the site; a lesson may lead one of them while it is worked from the screen; walker: () => the player on foot; eyes: () => how far down the eyes go to a load in both hands, null from behind. */
export function createOpsView({ parent, equipment, setStage, desk = () => null, crew = () => null, walker = () => null, eyes = () => null }) {
  let run = null; // the lesson on the screen: { module, place, ... }
  const flows = {};
  let stand = null;
  let collar = null;
  const spin = { drive: 0, sheave: 0, quill: 0, roller: 0, bowl: 0, stir: [0, 0, 0], engine: [0, 0], charge: 0 };

  /** Keys of the machines that a lesson works with; one that stands here several times is there as often as the lesson says. */
  const keysOf = (def, pump) => def.models.flatMap((m) => Array.from({ length: (def.places && def.places[m]) || 1 }, (_, i) => m + '#' + (PER_MACHINE.has(m) ? pump : i)));
  const place = (model) => equipment.place(model + '#' + (run && PER_MACHINE.has(model) ? run.pump : 0)) || equipment.stage(model);
  const put = (p, name, v) => { if (p && p.moves[name]) equipment.set(p.moves[name], v); };
  const part = (p, name, v) => { if (p && p.moves[name]) equipment.set(p.moves[name], moveValue(p.moves[name], v)); };

  /** What swings or moves while a stand is added: its label goes along. Null: the part stays where the model has it. */
  function goingAlong(id, blockAt) {
    const links = run.at.swing || 0, p = run.pose;
    if (id === 'elevator') return elevatorAt(blockAt, links);
    if (id === 'links') { const e = elevatorAt(blockAt, links); return [e[0] * 0.55, e[1] + (blockAt + LINKS.pivot - e[1]) * 0.45, 0.2]; }
    if (id === 'stand' && p) { const along = run.stand.where === 'joint' ? 1.7 : STAND.length - 2.2; return p.at.map((v, i) => v + p.up[i] * along); }
    return null;
  }
  /** The same place at the second machine of a kind. */
  const moved = (model, of, v) => { const o = of === 'B' && equipment.place(model + '#1'); return o ? v.map((q, i) => q + o.offset[i]) : v; };
  /** World position of a part, or null when its model is not there. blockAt: height of the block now; of: 'A' | 'B', which of two alike. */
  function anchor(moduleId, id, blockAt = 0, of = null) {
    const p = partOf(moduleId, id), live = run && run.module === 'connection' && moduleId === run.module && goingAlong(id, blockAt);
    if (live) return live;
    if (!p || !p.at) return null;
    const shift = (v) => (run && run.module === 'mudPump' && run.pump ? [v[0] + 10, v[1], v[2]] : v);
    if (Array.isArray(p.at)) return shift(p.at);
    const [model, any] = p.at.split(':'), name = any.replace('*', of === 'B' ? 'b' : 'a');
    if (model === 'desk') return desk() ? desk().anchor(name) : null;
    const info = equipment.info(model);
    if (!info || !info.anchors[name]) return null;
    const a = info.anchors[name];
    if (model === 'top_drive') return [a[0], a[1] + blockAt, a[2]];
    if (p.each) return moved(model, of, a);
    return PER_MACHINE.has(model) ? shift(a) : a;
  }
  /** Camera for a module or one of its parts: { pos, target }, { bounds, hint } or null. */
  function view(moduleId, id = null, blockAt = 0, of = null) {
    const def = OPS_VIEWS[moduleId];
    const p = id ? partOf(moduleId, id) : null;
    const v = p ? p.view : def.view;
    if (!v) return null;
    if (p && p.each) { const model = p.at.split(':')[0]; return { ...v, pos: moved(model, of, v.pos), target: moved(model, of, v.target) }; }
    if (v.pos) return def.follow && (!p || v.ride) ? { ...v, pos: [v.pos[0], v.pos[1] + blockAt - blockY(0), v.pos[2]], target: [v.target[0], v.target[1] + blockAt - blockY(0), v.target[2]] } : v;
    const info = equipment.info(v.model);
    if (!info) return null;
    const x = PER_MACHINE.has(v.model) && run && run.pump ? 10 : 0;
    return { bounds: info.bounds.map((b) => [b[0] + x, b[1], b[2]]), hint: { az: info.view.az, el: info.view.el, wide: v.wide || 1, near: true, floor: def.stage ? -50 : 1.2 } };
  }

  function start(moduleId, itemId, foot = false) {
    stop();
    const def = OPS_VIEWS[moduleId];
    run = { module: moduleId, def, pump: itemId === 'hs-mud-pump-2' ? 1 : 0, block: null, mud: null, at: {} };
    equipment.pin(keysOf(def, run.pump));
    if (def.open && !foot) lookInside(def.open.walls, def.open.lids, true);
    if (def.stage) setStage(def.stage);
    if (moduleId === 'mudPump') for (const id of Object.keys(FLOWS)) {
      flows[id] = flows[id] || ringFlow(FLOWS[id]);
      flows[id].mesh.position.x = run.pump * 10;
      parent.add(flows[id].mesh);
    }
    if (moduleId === 'connection') {
      stand = stand || standMesh();
      run.stand = createStand();
      parent.add(stand.group);
    }
    if (moduleId === 'solids') {
      const [cones, bowl] = ['hydrocyclones', 'centrifuge'].map((id) => (equipment.info(id) || {}).flow);
      run.solids = createSolidsFlow(cones, bowl);
      parent.add(run.solids.group);
    }
    if (moduleId === 'hopper') run.hopper = createHopperLesson({ equipment, parent, crew: foot ? null : crew(), walker, eyes });
    const deck = place('shale_shaker');
    if ((moduleId === 'shaker' || moduleId === 'circulation') && deck) run.mud = shakerMud(deck.moves.deck.objs[0].obj);
  }
  /** Walls and roofs away, or back again. */
  function lookInside(walls, lids, on) {
    equipment.uncover(on ? walls : []);
    for (const key of keysOf(run.def, 0)) { const p = key.startsWith(lids + '#') && equipment.place(key); if (p) for (const o of p.moves.lid.objs) o.obj.visible = !on; }
  }
  function stop() {
    if (!run) return;
    if (run.def.open) lookInside(run.def.open.walls, run.def.open.lids, false);
    if (run.mud) run.mud.dispose();
    if (run.solids) run.solids.dispose();
    if (run.hopper) { run.hopper.dispose(); const p = place('mixing_hopper'); if (p) for (const o of p.moves.mask.objs) o.obj.visible = true; }
    for (const f of Object.values(flows)) f.mesh.removeFromParent();
    if (stand) stand.group.removeFromParent();
    if (run.def.stage) setStage('surface');
    const rack = place('shaker_panel');
    if (rack) for (const name of ['screen_fine', 'screen_coarse']) if (rack.moves[name]) for (const o of rack.moves[name].objs) o.obj.visible = true;
    // valves and levers go back to the pose of the file; the normal picture drives the rest again
    for (const key of keysOf(run.def, run.pump)) { const p = equipment.place(key) || equipment.stage(key.split('#')[0]); if (p) for (const mv of Object.values(p.moves)) if (mv.kind !== 'static') equipment.set(mv, 0); }
    equipment.pin([]);
    run = null;
  }

  /** The three wedges of the powered slips: 0 around the pipe .. 1 lifted. */
  function setSlips(p, up, dt) {
    run.at.up = ease(run.at.up === undefined ? up : run.at.up, up, dt, 6);
    for (const n of SLIPS) part(p, n, run.at.up);
  }
  /** A new screen leaves the rack upwards and is gone while it is fitted; then the next new one stands there. */
  function takeScreen(box, fx, dt) {
    if (run.fitted !== undefined && fx.fitted > run.fitted) run.taken = { name: 'screen_' + fx.screen.type, t: 0 };
    run.fitted = fx.fitted;
    for (const name of ['screen_fine', 'screen_coarse']) {
      if (!box || !box.moves[name]) continue;
      const t = run.taken && run.taken.name === name ? (run.taken.t += dt) : Infinity;
      part(box, name, t < TAKE.gone ? Math.min(1, t / TAKE.lift) : 0);
      for (const o of box.moves[name].objs) o.obj.visible = t < TAKE.gone || t > TAKE.back;
    }
  }
  /** Elevator, iron roughneck, the stand between them and their panel. */
  function pipeHandling(m, fx, dt) {
    const top = place('top_drive'), floor = place('drill_floor'), box = place('pipe_panel');
    const smooth = (name, to, perSecond) => (run.at[name] = glide(run.at[name], to, dt, perSecond)), move = (p, name, to, perSecond) => part(p, name, smooth((p ? p.id : '') + name, to, perSecond));
    const links = smooth('swing', m.links, 0.6), there = smooth('travel', m.wrench, 0.4);
    part(top, 'links', links);
    put(top, 'elevator', -LINKS.swing * links); // it hangs upright, however far the links are out
    part(top, 'elev_door', 1 - smooth('door', m.elevator, 2));
    part(floor, 'rn_travel', there);
    part(floor, 'rn_head', there * m.wrench_lift);
    part(floor, 'rn_torque', smooth('pull', m.squeeze ? fx.torque : 0, 0.6));
    spin.roller += m.rollers * dt * 14;
    for (const k of [1, 2, 3, 4]) put(floor, 'rn_roller' + k, spin.roller);
    for (const [k, to] of [[1, 0.6], [2, m.rollers ? 0.45 : 0], [3, m.squeeze ? 0.8 * fx.torque : 0]]) part(floor, 'rn_needle' + k, run.at['n' + k] = ease(run.at['n' + k] || 0, to, dt, 5));
    for (const [name, on] of [['links', m.links_switch], ['elevator', m.elevator_switch], ['roughneck', m.wrench_switch]]) move(box, name, on, 3.5);
    part(box, 'torque', run.at.torque = ease(run.at.torque || 0, m.torque, dt, 6));
    for (const [name, on] of [['lamp_there', m.wrench > 0.99], ['lamp_tight', fx.tight], ['lamp_stand', fx.stand === 'elevator' || (fx.stand === 'joint' && m.elevator > 0.99)]]) part(box, name, on ? 1 : 0);
    run.pose = stepStand(run.stand, fx, { block: run.block, links, quill: spin.quill }, dt);
    stand.set(run.pose);
  }

  /** Two engines with their local gauges, and the cabinets in the switch house. */
  function showPower(m, fx, dt) {
    const box = place('switchboard'), needle = (p, name, to, at = name) => part(p, name, run.at[at] = ease(run.at[at] === undefined ? to : run.at[at], to, dt, 6));
    const knob = (name, to, perSecond = 3) => part(box, name, run.at[name] = glide(run.at[name], to, dt, perSecond));
    for (const [i, n, k] of [[0, 'A', '_a'], [1, 'B', '_b']]) {
      const p = equipment.place('genset#' + i), speed = fx['speed' + n];
      spin.engine[i] += dt * 17 * speed;
      put(p, 'fan', spin.engine[i]); put(p, 'belt', spin.engine[i] * 1.4); put(p, 'shaft', spin.engine[i] * 1.4);
      needle(p, 'heat', m['heat' + n], 'there' + n); needle(p, 'speed', speed / 1.4, 'speed' + n);
      needle(box, 'load' + k, m['load' + n]); needle(box, 'heat' + k, m['heat' + n]);
      knob('knob' + k, m['knob' + n], 1.4); knob('switch' + k, m['switch' + n], 5);
      for (const l of ['lamp_run', 'lamp_on', 'lamp_warn', 'lamp_trip']) part(box, l + k, m[l + n]);
      part(p, 'lamp_run', m['lamp_run' + n]); part(p, 'lamp_trip', m['lamp_trip' + n]);
    }
    // the needle goes round and round: always the short way to where it stands now
    const was = run.at.scope === undefined ? m.scope : run.at.scope;
    run.at.scope = was + (m.scope - was - Math.round(m.scope - was)) * (1 - Math.exp(-14 * dt));
    part(box, 'scope', run.at.scope - Math.floor(run.at.scope));
    for (const n of ['freq', 'leak', 'drive']) needle(box, n, m[n]);
    needle(box, 'mud', 0.8 * fx.mud);
    knob('pumps', m.pumps, 1.6); knob('top', m.top, 5); knob('lights', m.lights, 5);
    part(box, 'lamp_top', fx.topAt); part(box, 'lamp_lights', m.lamp_light);
    for (const n of ['lamp_live', 'lamp_hold', 'lamp_leak', 'lamp_hot', 'lamp_battery', 'lamp_light', 'lamp_step']) part(box, n, m[n]);
    run.engines = ['A', 'B'].map((n) => (fx['speed' + n] > 0.4 ? 0.45 + 0.55 * Math.max(0, fx['give' + n]) : 0)); // smoke
    run.dark = !m.lamp_light; // the lamps of the site; only what hangs on the batteries goes on shining
  }

  /** Cone, gate, pump and tools of the mixing hopper; what is in it and who pours: ./hopperLesson.js. */
  function showHopper(m, fx, dt, clock) {
    const p = place('mixing_hopper'), box = place('hopper_panel');
    const gate = run.at.gate = glide(run.at.gate, m.gate, dt, 1.2), mask = run.at.mask = glide(run.at.mask, m.mask, dt, 1.4);
    part(p, 'gate', gate);
    part(p, 'gate_plate', gate);
    part(p, 'water', run.at.water = glide(run.at.water, m.water, dt, 2.2));
    part(p, 'shaker', m.shake ? 0.5 + 0.5 * Math.sin(clock * 83) : 0);
    part(p, 'cup', run.at.cup = glide(run.at.cup, m.cup, dt, 2.5));
    part(p, 'mask', mask);
    if (p) for (const o of p.moves.mask.objs) o.obj.visible = mask < 0.95; // worn
    spin.charge += dt * 24 * m.pump;
    put(p, 'shaft', spin.charge);
    part(box, 'draught', Math.max(0, run.at.draught = ease(run.at.draught === undefined ? m.draught : run.at.draught, m.draught * 0.8, dt, 5)) + (m.draught > 0.1 ? 0.008 * Math.sin(clock * 27) : 0));
    part(box, 'lamp_run', m.lamp_run);
    part(box, 'lamp_shake', m.lamp_shake);
    run.hopper.update(m, fx, dt, clock);
  }

  /**
   * Every frame. s: { moves, effects } of the lesson. Returns what the site around it has to follow:
   * { block, quill, string, connected } (heights in metres) or null.
   */
  function update(s, dt, clock) {
    if (!run) return null;
    const m = s.moves, fx = s.effects;
    let around = null;
    if (run.module === 'mudPump') {
      const p = place('mud_pump');
      spin.drive += (m.drive / 60) * dt;
      for (const k of [1, 2, 3]) put(p, 'rod' + k, 0.16 * Math.sin((spin.drive + (k - 1) / 3) * Math.PI * 2));
      put(p, 'sheave', spin.drive * Math.PI * 2 * 3.5);
      for (const n of ['suction_valve', 'discharge_valve', 'bleed_valve']) part(p, n, run.at[n] = glide(run.at[n], m[n], dt, 0.74));
      part(p, 'relief_reset', run.at.relief = glide(run.at.relief, m.relief, dt * (m.relief > run.at.relief ? 4 : 1), 2.5));
      part(p, 'needle', m.needle);
      const box = place('pump_control');
      part(box, 'cover', run.at.cover = glide(run.at.cover, m.cover, dt, 1.6));
      part(box, 'lamp', m.lamp);
      part(box, 'rate', run.at.rate = ease(run.at.rate || 0, m.rate, dt, 6));
      if (p) p.group.position.set(p.offset[0] + (fx.knock ? Math.sin(clock * 71) * 0.006 * fx.knock : 0), p.offset[1] + (fx.knock ? Math.abs(Math.sin(clock * 47)) * 0.006 * fx.knock : 0), p.offset[2]);
      flows.suction.set(m.suction_valve > 0.05 ? fx.lineFlow + fx.bleedFlow + fx.reliefFlow : 0, dt);
      flows.discharge.set(fx.lineFlow, dt);
      flows.relief.set(fx.reliefFlow, dt);
      flows.bleed.set(fx.bleedFlow, dt);
    }
    if (run.module === 'circulation' || run.module === 'cabin') {
      const p = place('mud_pump'), sp = place('standpipe_manifold');
      spin.drive += (m.drive / 60) * dt;
      for (const k of [1, 2, 3]) put(p, 'rod' + k, 0.16 * Math.sin((spin.drive + (k - 1) / 3) * Math.PI * 2));
      put(p, 'sheave', spin.drive * Math.PI * 2 * 3.5);
      part(p, 'needle', m.needle);
      part(sp, 'sp_valve_a', m.standpipe_valve);
      part(sp, 'needle', m.needle);
      const deck = place('shale_shaker');
      put(deck, 'deck', m.shaker ? Math.sin(clock * 61) * 0.004 : 0);
      if (run.mud) run.mud.set({ pool: 0.25 * Math.min(1, fx.flowOut * 1.5) + (m.shaker ? 0.2 * fx.flowOut : fx.overflow ? 1 : 0.4), overflow: fx.overflow, feed: fx.flowOut, cuttings: m.shaker ? 0.35 * fx.flowOut : 0.1, wet: 0.4 }, m.shaker ? 1 : 0, dt);
    }
    if (run.module === 'tanks') {
      const p = place('tank_fittings');
      for (const n of ['tank1_suction', 'tank2_suction', 'tank3_suction', 'equalizer12', 'equalizer23']) part(p, n, m[n]);
      [['agitator1'], ['agitator2a', 'agitator2b'], ['agitator3a', 'agitator3b']].forEach((names, i) => { spin.stir[i] += dt * 5 * m['agitator' + (i + 1)]; for (const n of names) put(p, n, spin.stir[i]); });
      const box = place('pit_panel');
      for (const n of [1, 2, 3]) {
        part(p, 'level' + n, fx['level' + n]);
        part(box, 'level' + n, fx['level' + n]);
        part(box, 'lamp' + n, m['agitator' + n] > 0.05 ? 1 : 0);
      }
      part(box, 'flow', run.at.flow = ease(run.at.flow || 0, Math.min(1, fx.draw * 0.8), dt, 6));
      part(box, 'lamp_pump', fx.pump);
      part(box, 'lamp_air', fx.air);
    }
    if (run.module === 'shaker') {
      const p = place('shale_shaker');
      put(p, 'deck', Math.sin(clock * 61) * 0.004 * m.deck);
      part(p, 'tilt', m.tilt);
      part(p, 'feed_gate', m.feed_gate);
      if (run.mud) run.mud.set({ ...fx, feed: m.feed_gate }, m.deck, dt);
      const box = place('shaker_panel');
      part(box, 'shake', Math.max(0, run.at.shake = ease(run.at.shake || 0, m.deck * 0.7, dt, 6)) + (m.deck > 0.05 ? 0.012 * Math.sin(clock * 29) : 0));
      part(box, 'lamp_run', m.deck > 0.05 ? 1 : 0);
      part(box, 'lamp_over', fx.overflow > 0 ? 1 : 0);
      part(box, 'feed', run.at.knob = glide(run.at.knob, fx.feedSet, dt, 1.2));
      part(box, 'angle', run.at.angle = glide(run.at.angle, fx.tiltSet, dt, 1.2));
      takeScreen(box, fx, dt);
    }
    if (run.module === 'solids') {
      const cones = place('hydrocyclones'), box = place('cone_panel'), bowl = place('centrifuge'), panel = place('bowl_panel');
      for (const n of ['1', '2']) {
        const open = run.at['apex' + n] = glide(run.at['apex' + n], m['apex' + n], dt, 0.8), head = run.at['head' + n] = ease(run.at['head' + n] || 0, m['head' + n], dt, 6);
        part(cones, 'apex' + n, open);
        part(cones, 'lever' + n, open);
        const shown = Math.min(1, head * 0.66 + (head > 0.05 ? 0.008 * Math.sin(clock * 23 + Number(n)) : 0)); // the usual head stands well below the end of the scale
        part(cones, 'gauge' + n, shown);
        part(box, 'head' + n, shown);
        part(box, 'lamp' + n, m['lamp' + n]);
      }
      part(box, 'lamp_plug', m.lamp_plug);
      spin.bowl += dt * 26 * m.speed;
      put(bowl, 'bowl', spin.bowl);
      part(bowl, 'feed_valve', run.at.valve = glide(run.at.valve, m.feed, dt, 1.6));
      part(panel, 'speed', run.at.speed = ease(run.at.speed || 0, m.speed * 0.8, dt, 6));
      part(panel, 'load', run.at.load = ease(run.at.load || 0, m.load * 0.85, dt, 6));
      for (const n of ['lamp_bowl', 'lamp_feed', 'lamp_fault']) part(panel, n, m[n]);
      run.solids.set(fx, dt);
    }
    if (run.module === 'closing') {
      const p = place('accumulator'), move = (name, to, perSecond) => part(p, name, run.at[name] = glide(run.at[name], to, dt, perSecond));
      for (const n of ['lever_annular', 'lever_pipe', 'lever_blind']) move(n, m[n], 1.8);
      for (const n of ['electric', 'air']) move(n, m[n], 3.5);
      move('cover', m.cover, 1.5);
      move('bank', m.bank, 1.6);
      for (const n of ['store', 'on_annular', 'on_rams']) part(p, n, run.at[n] = ease(run.at[n] === undefined ? m[n] : run.at[n], m[n], dt, 6)); // a full store stands at the end of the scale
      for (const n of ['lamp_run', 'lamp_air', 'lamp_annular_open', 'lamp_annular_shut', 'lamp_pipe_open', 'lamp_pipe_shut', 'lamp_blind_open', 'lamp_blind_shut']) part(p, n, m[n]);
    }
    if (run.module === 'manifold') {
      const p = place('choke_manifold'), box = place('choke_panel');
      for (const n of [1, 2, 3, 4, 5, 6, 7, 8, 9]) for (const name of ['valve_', 'flag_']) part(p, name + n, m['valve_' + n]);
      part(p, 'choke_hand', m.choke_hand);
      const needle = (q, name, to) => part(q, name, run.at[name] = ease(run.at[name] === undefined ? to : run.at[name], to, dt, 6));
      needle(p, 'needle1', m.needle1); needle(p, 'needle2', m.needle2);
      needle(box, 'before', m.needle1); needle(box, 'position', m.position);
      part(box, 'lamp_end', m.needle1 > 0.96 ? 1 : 0);
    }
    if (run.module === 'power') showPower(m, fx, dt);
    if (run.module === 'hopper') showHopper(m, fx, dt, clock);
    if (HOISTING.has(run.module)) {
      run.block = run.block === null ? blockY(m.block) : ease(run.block, blockY(m.block), dt, 14);
      part(place('drawworks'), 'brake', m.brake);
      setSlips(place('drill_floor'), 1 - m.slips, dt);
      if (desk()) desk().set({ lever: m.lever, brake: m.brake, rotation: m.drive_lamp, pump: m.pump_lamp || 0 }, dt);
      const d = place('driller_desk'), move = (name, to, perSecond) => part(d, name, run.at[name] = glide(run.at[name], to, dt, perSecond));
      move('lever', 0.5 + m.lever / 2, 1.5);
      move('brake', m.brake, 2.2);
      move('slips', m.slips_switch, 3.5);
      move('connection', m.connect_switch, 3.5);
      move('drive_rate', m.drive_knob, 0.9);
      move('pumps_rate', m.pump_knob || 0, 0.9);
      for (const [name, on] of [['drive_lamp', m.drive_lamp], ['pumps_lamp', m.pump_lamp], ['lamp_slips', m.slips > 0.98], ['lamp_limit', Boolean(fx.limit)], ['lamp_relief', m.relief]]) part(d, name, on ? 1 : 0);
      spin.quill -= (m.quill / 60) * Math.PI * 2 * dt;
      around = { block: run.block, quill: spin.quill, string: fx.connected ? run.block : blockY(fx.stringHeight), connected: Boolean(fx.connected) };
      if (run.module === 'connection') pipeHandling(m, fx, dt);
    }
    if (run.module === 'bop') {
      const p = place('bop_cut');
      if (p) {
        for (const n of p.info.groups.annular || []) part(p, n, 1 - m.annular);
        for (const side of ['_l', '_r']) { part(p, 'ram_pipe' + side, 1 - m.ram_pipe); part(p, 'ram_blind' + side, 1 - m.ram_blind); }
        const pipe = p.moves.pipe.objs[0].obj;
        if (!collar) { collar = pipe.clone(); collar.scale.set(1.62, 1, 1.62); pipe.parent.add(collar); }
        pipe.visible = fx.hole === 'pipe';
        collar.visible = fx.hole === 'collar';
      }
    }
    return around;
  }

  return { start, stop, update, anchor, view, get work() { return run && run.hopper ? run.hopper.work : null; }, get running() { return run ? run.module : null; }, get block() { return run ? run.block : null; }, owns: (key) => Boolean(run && keysOf(run.def, run.pump).includes(key)), get engines() { return run && run.engines ? run.engines : null; }, get supply() { return run && run.dark ? 0.16 : 1; } };
}
