// The things somebody takes from a cabinet and carries (ROADMAP 1h.4): the control unit of the crane and the radio,
// where they are in this picture and how their levers stand. Reads what src/app/carried.js says; the models are
// equipment/crane_station and equipment/crane_unit. ILLUSTRATIVE (Class C).
import * as THREE from 'three';
import { createEquipment, moveValue } from './equipment.js';
import { CARRY, WORN, gripOn, onRadio } from '../hands/carry.js';

const smooth = (k) => k * k * (3 - 2 * k);
/** Nothing is taken: how pose() begins and what it goes back to. */
const AT_HOME = Object.freeze({ unit: false, radio: 'home', levers: {} });

/**
 *  onLoaded(place in the world, [half width, height, half depth]): the cabinet stands there now.
 *  parent: group of the installation; origin: its place in the world; carries: id of the module in src/ops. */
export function createCarryBinding({ files, parent, prepare, compile, origin, carries, onShown, onLoaded = () => {} }) {
  const models = createEquipment({ files, parent, prepare, compile, far: { hide() {} }, getTopDrive: () => null, onShown });
  const def = CARRY[carries], station = new THREE.Vector3(...def.cabinet), hook = new THREE.Vector3(...def.unitAt).add(station), belly = new THREE.Vector3(), eye = new THREE.Vector3();
  const upright = new THREE.Quaternion(), worn = new THREE.Quaternion(), tilt = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), WORN.tilt), up = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3();
  const world = (p) => [p[0] + origin[0], p[1] + origin[1], p[2] + origin[2]], own = (p) => p && [p[0] - origin[0], p[1] - origin[1], p[2] - origin[2]];
  const home = world(def.cabinet);
  let asked = false, unit = null, cabinet = null, k = 0, now = AT_HOME, doing = null; // k: 0 the unit hangs on its hook .. 1 on the person
  const stand = { slew: 0.5, boom: 0.5, hoist: 0.5, speed: 0, stop: 0 };
  const show = (place, name, on) => { for (const o of place.moves[name].objs) o.obj.visible = on; };

  async function load() {
    await Promise.all([models.load('crane_station'), models.load('crane_unit')]);
    if (unit) return;
    cabinet = models.place('crane_station#0');
    unit = models.stage('crane_unit');
    parent.add(unit.group);
    unit.group.traverse((o) => { if (o.isMesh) o.castShadow = false; }); // it moves with the person
    models.set(cabinet.moves.lamp, 1);
    place(null, 1);
    const [lo, hi] = cabinet.info.bounds;
    onLoaded(world(def.cabinet), [(hi[0] - lo[0]) / 2, hi[1] - lo[1], (hi[2] - lo[2]) / 2]);
  }
  /** Puts the unit where it is now. person: { x, y, z, yaw, size } in the frame of the installation, own: seen from its own eyes. */
  function place(person, dt) {
    if (!unit) return;
    k = Math.max(0, Math.min(1, k + (now.unit ? dt : -dt) / 0.55));
    if (!person) k = 0;
    const g = unit.group, w = smooth(k);
    if (k > 0) {
      const { x, y, z, yaw, size = 1 } = person, s = Math.sin(yaw), c = Math.cos(yaw), d = WORN.at[2] * size;
      belly.set(x + s * d, y + WORN.at[1] * size, z + c * d);
      worn.setFromAxisAngle(up, yaw).multiply(tilt);
      g.position.lerpVectors(hook, belly, w);
      g.position.y += Math.sin(Math.PI * w) * 0.05; // off the hook, over the lip of the cabinet
      g.quaternion.slerpQuaternions(upright, worn, w);
    } else { g.position.copy(hook); g.quaternion.identity(); }
    g.visible = k > 0 || cabinet.group.visible;
    show(unit, 'strap_worn', k > 0.6);
    show(unit, 'strap_neck', k > 0.6 && !(person && person.own));
    show(unit, 'strap_hung', k <= 0.6);
    show(unit, 'radio', now.radio === 'strap');
    show(cabinet, 'radio', now.radio === 'home');
    const L = now.levers, want = { slew: (1 + (L.slew || 0)) / 2, boom: (1 + (L.boom || 0)) / 2, hoist: (1 - (L.hoist || 0)) / 2, speed: L.fast ? 1 : 0, stop: L.stop ? 1 : 0 };
    for (const id of Object.keys(stand)) {
      stand[id] += Math.max(-dt * 6, Math.min(dt * 6, want[id] - stand[id]));
      models.set(unit.moves[id], moveValue(unit.moves[id], stand[id]));
    }
    models.set(unit.moves.lamp, k === 1 ? 1 : 0);
  }

  return {
    carries, load, place,
    /** Tiers that load no close-ups ahead of time fetch the cabinet when somebody walks towards it. at: feet in the world, or null. */
    approach(at) {
      const near = Boolean(at) && Math.abs(at[1] - home[1]) < 3 && Math.hypot(at[0] - home[0], at[2] - home[2]) < 25;
      if (near && !unit && !asked) load().catch(() => {}); // missing files: tried again after going away and coming back
      asked = near;
    },
    get ready() { return Boolean(unit); },
    /** Shows the cabinet when somebody is near. camera in the world. */
    look(camera, dist, dt) { if (cabinet) models.select(eye.copy(camera).sub(v.fromArray(origin)), { count: 0, dist }, dt); },
    /** What the person does: see ./crew.js for pose, hands, look, yaw; also unit: on the strap, radio: 'home' | 'strap' | 'hand', levers. World coordinates; null: everything is back. */
    pose(p) {
      doing = p;
      now = p ? { ...AT_HOME, ...p } : AT_HOME;
    },
    /** The same for the figure, in the frame of the installation. */
    get act() { return doing && { ...doing, look: own(doing.look), hands: doing.hands && doing.hands.map((h) => h && { ...h, at: own(h.at) }), tools: now.radio === 'hand' ? ['radio'] : [] }; },
    /** Where a thing is taken hold of in this moment, in the world: hands [left, right] and the middle of it. */
    grips(id) {
      if (!unit) return null;
      if (id === 'radio') { const p = world(v.fromArray(def.radioAt).add(station).toArray()); return { at: p, hands: [null, onRadio(p, [0, 0, 1])] }; } // the person looks to +z there
      unit.group.updateMatrix();
      const put = (p, direction) => (direction ? v.fromArray(p).applyQuaternion(unit.group.quaternion).toArray() : world(v.fromArray(p).applyMatrix4(unit.group.matrix).toArray()));
      return { at: put([0, 0, 0]), hands: [gripOn(0, [0, 0, 0], put), gripOn(1, [0, 0, 0], put)] };
    },
    /** On the strap, or still on the way there or back. */
    get worn() { return k; },
  };
}
