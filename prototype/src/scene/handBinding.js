// Where the grips of the detailed machines are in the world (ROADMAP 1h.4). Reads the models that stand on the
// site and how far each part has moved; src/hands works out from it where a hand goes. ILLUSTRATIVE (Class C).
import * as THREE from 'three';
import { HANDS, PER_MACHINE, fromOf } from '../hands/points.js';
import { gripPoint } from '../hands/grip.js';

export function createHandBinding(equipment) {
  const v = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
  const parts = new Map(); // machines stand still: worked out once
  const place = ({ model, nth = 0 }, n) => equipment.place(model + '#' + (PER_MACHINE.has(model) ? n : nth));

  /** One grip as grip.js wants it, in world coordinates, or null when its model is not there. */
  function partOf(module, point, n) {
    const key = module + point.id + n;
    if (parts.has(key)) return parts.get(key);
    const at = place(point, n), move = at && at.moves[point.move], o = move && move.objs[0];
    if (!o) return null;
    const holder = o.obj.parent;
    holder.updateWorldMatrix(true, false);
    holder.matrixWorld.decompose(p, q, s);
    const world = (d) => v.fromArray(d).applyQuaternion(q).toArray();
    const part = { how: point.how, r: point.r, hold: point.hold, sweep: point.sweep, deep: point.deep, move, pivot: holder.localToWorld(v.copy(o.pos)).toArray(), axis: world(move.axis), tip: point.tip && world(point.tip), bar: point.bar && world(point.bar), from: world(fromOf(module, point)) };
    parts.set(key, part);
    return part;
  }
  return {
    /** The grips of machine number n: [{ id, part, value: how far it has moved, at: middle of the grip now }]. */
    list(module, n = 0) {
      if (!HANDS[module]) return [];
      return HANDS[module].points.map((point) => { const part = partOf(module, point, n), value = part ? part.move.at || 0 : 0; return part && { id: point.id, point, part, value, at: gripPoint(part, point.how === 'press' ? 0 : value) }; }).filter(Boolean);
    },
    /** Moves a button in and out: 0 out .. 1 in. */
    press(module, n, id, k) {
      const point = HANDS[module].points.find((x) => x.id === id), at = place(point, n), move = at && at.moves[point.move];
      if (move) equipment.set(move, move.range[1] * k);
    },
  };
}
