// Lifting something from the floor, carrying it and putting it down (ROADMAP 1h.5): what the player is offered, the
// step to it, the look of the eyes and what is said about it. The hands and the thing itself move by ../hands/loads.js,
// who asked for it is in ./meeting.js. ILLUSTRATIVE (Class C): no rule for lifting by hand.
import { NEAR, besideThing, bothHands, personNear, put, take, thingNear } from '../hands/loads.js';
import { floorAt } from '../nav/navGrid.js';
import { turnTo } from '../people/acts.js';
import { clearWay, steer } from './byHand.js';

/** So far down (rad) the own eyes look while the hands are at the floor. */
const DOWN = -0.82;
/** The view from behind goes so far round to the side meanwhile, and down (rad). */
const BESIDE = 0.95, FROM_ABOVE = -0.3;
const off = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
const facing = (p, w) => Math.atan2(-(p[0] - w.x), -(p[2] - w.z));

/** say(key): one of the short messages talk.msg; taken(d, waiting): it was lifted, somebody waits for it or not; given(d, person): it was handed over. */
export function createLoadHand({ scene, ambience, say, taken, given }) {
  const { director } = scene;
  let on = null; // { d, to, t, last, stuck }: on the way to it
  let back = null; // how the eyes looked before
  let whom = null; // who gets what is being put down
  let round = 0; // the view from behind goes round to this side while the player bends down (rad)
  let told = null; // what the player has been told about this place: once is enough
  const held = () => (scene.loads ? scene.loads.held : null), busy = () => Boolean(on || (scene.loads && (scene.loads.busy || scene.loads.facing !== null)));

  /** The people of the place, in the world: { id, pos, figure }. */
  function folk() {
    const T = scene.traffic;
    if (!T) return [];
    const [ox, oz] = T.origin;
    return T.people.map((figure) => ({ id: figure.id, figure, pos: { x: figure.pos.x + ox, y: figure.pos.y, z: figure.pos.z + oz } }));
  }
  /** Who waits for this thing, if that is somebody here. */
  const waits = (d) => (d.done ? null : folk().find((p) => p.id === d.who) || null);
  /** Whoever got it is still looking it over. */
  const looksAt = (d) => folk().some((p) => p.id === d.who && p.figure.heed);
  const tell = (key, about) => { if (told !== key + about) { told = key + about; say(key); } };

  function lift(d) {
    const w = director.walker;
    if (busy() || held() || !w) return false;
    let to = besideThing(d, w);
    if (!clearWay(scene.nav, w, to)) to = null; // from where the feet are, then
    on = { d, to, t: 0, last: Infinity, stuck: 0 };
    back = w.pitch;
    return true;
  }
  /** person: who gets it, or null to put it down anywhere. */
  function lower(person = null) {
    const w = director.walker, spot = !busy() && w && scene.loads.spot(w);
    if (!spot) { if (!busy()) say('nospot'); return false; }
    back = w.pitch;
    whom = person;
    if (director.third) turnAside(w, w.yaw);
    return put(scene.loads.carrying, spot);
  }
  function eyes(w, yaw, pitch, dt) {
    if (director.third) return;
    if (yaw !== null) w.yaw = turnTo(w.yaw, yaw, dt, 3.4);
    w.pitch += (pitch - w.pitch) * (1 - Math.exp(-dt * 5));
  }

  /** To which side the view from behind has more room: 1 or -1, or 0 for neither. */
  function roomier(w, yaw) {
    const far = (s) => { const v = yaw + s * BESIDE; let l = 0; while (l < 3 && director.clearAt(w.x + Math.sin(v) * (l + 0.5), w.y + 2.3, w.z + Math.cos(v) * (l + 0.5)) && director.clearAt(w.x + Math.sin(v) * (l + 0.5), w.y + 1.4, w.z + Math.cos(v) * (l + 0.5))) l += 0.5; return l; };
    const left = far(1), right = far(-1);
    return Math.max(left, right) < 2 ? 0 : left >= right ? 1 : -1;
  }
  function turnAside(w, yaw) { scene.loads.facing = yaw; round = roomier(w, yaw) * BESIDE; }
  function aside(w, turn, pitch, dt) {
    w.yaw = turnTo(w.yaw, scene.loads.facing + turn, dt, 4);
    if (pitch !== null) w.pitch += (pitch - w.pitch) * (1 - Math.exp(-dt * 5));
  }

  return {
    lift, lower, folk, waits,
    get held() { return held(); }, get busy() { return busy(); }, get full() { const d = held(); return Boolean(d && bothHands(d)); },
    /**
     * What the hands could do here: { key, run } or null. door, ladder, machine: what else the player stands in front of; talk: somebody to speak to.
     * key: text below talk.
     */
    offer(w, { door = null, ladder = null, machine = null, talk = false } = {}) {
      if (!scene.loads || busy()) return null;
      const d = held();
      if (!d) { const near = thingNear(scene.loads.list.filter((q) => scene.loads.shown && !(q.done && (talk || looksAt(q)))), w); told = null; return near && { key: 'take.' + near.kind, run: () => lift(near) }; }
      if (door && bothHands(d)) tell('door', door.door.id);
      else if (machine) tell('machine', machine.item || machine.module);
      else if (ladder) tell('ladder', ladder.ladder.id || ladder.end);
      const who = waits(d), near = who && personNear([who], w, NEAR.give, 1.1);
      return near ? { key: 'give', run: () => lower(near) } : { key: 'put', run: () => lower() };
    },
    /** Every drawn picture, before the walker moves; input is changed while the hands are at it. */
    frame(dt, input) {
      const w = director.walker, L = scene.loads;
      if (!w || !L) { on = whom = null; return; }
      for (const e of L.heard()) {
        if (e === 'took') { ambience.hand('latch'); taken(held(), Boolean(waits(held()))); }
        if (e !== 'put') continue;
        ambience.hand('clunk');
        if (whom) { const p = whom; whom = null; const d = L.list.find((q) => q.who === p.id && !q.done); if (d) { d.done = true; given(d, p); } }
      }
      if (on) {
        const { d, to } = on, far = to ? Math.hypot(to[0] - w.x, to[2] - w.z) : 0;
        if (Math.hypot(input.forward, input.right) > 0.3 && on.t > 0.35) { on = null; return; } // the player goes somewhere else
        on.t += dt;
        on.stuck = far < on.last - 0.002 ? 0 : on.stuck + dt;
        on.last = Math.min(on.last, far);
        Object.assign(input, { forward: 0, right: 0, run: false });
        eyes(w, facing(d.at, w), DOWN * 0.8, dt);
        if (far > 0.06 && on.stuck < 0.5 && on.t < 3) { Object.assign(input, steer(w, to)); return; }
        if (director.third) w.yaw = turnTo(w.yaw, facing(d.at, w), dt, 5);
        if (off(facing(d.at, w), w.yaw) > 0.25 && on.t < 4) return; // first it turns to it
        on = null;
        if (Math.hypot(d.at[0] - w.x, d.at[2] - w.z) < 1.05 && take(L.carrying, d) && director.third) turnAside(w, facing(d.at, w));
        return;
      }
      if (L.busy) {
        const { job, t } = L.carrying, low = job.kind === 'take' ? t < 0.84 : t < 1.15;
        Object.assign(input, { forward: 0, right: 0, run: false });
        eyes(w, job.kind === 'take' && t < 0.84 ? facing(job.d.at, w) : null, low ? DOWN : back === null ? 0 : back, dt);
        if (L.facing !== null) aside(w, low ? round : 0, low ? FROM_ABOVE : back, dt);
        return;
      }
      if (L.facing !== null) { // the view comes back behind the player
        Object.assign(input, { forward: 0, right: 0, run: false });
        aside(w, 0, back, dt);
        if (director.third && off(L.facing, w.yaw) > 0.03) return;
        w.yaw = L.facing;
        L.facing = null;
      }
      if (back !== null && !director.third) { eyes(w, null, back, dt); if (Math.abs(w.pitch - back) < 0.03 || Math.hypot(input.forward, input.right) > 0.3) back = null; }
      // a box before the body does not go into the wall
      const d = held();
      if (d && bothHands(d) && input.forward > 0) { const s = Math.sin(w.yaw), c = Math.cos(w.yaw); if (floorAt(scene.nav, w.x - s * 0.24, w.z - c * 0.24, w.y) === null) input.forward = 0; }
    },
    stop() { on = null; whom = null; back = null; if (scene.loads) scene.loads.facing = null; },
  };
}
