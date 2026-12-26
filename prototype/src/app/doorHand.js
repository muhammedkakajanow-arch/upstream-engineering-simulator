// Opening a door with one's own hand (ROADMAP 1h.5): step beside the swing, take the handle, pull or push, let go.
// The leaf moves by ../nav/doors.js, the hand by ../hands/reach.js as at the machines. ILLUSTRATIVE (Class C).
import { begin, createHands, letGo, stepHands } from '../hands/reach.js';
import { SWING, doorNear, handleAt, leafAlong, seenFrom, spot, standAt } from '../nav/doors.js';
import { PERSON } from '../nav/bodies.js';
import { turnTo } from '../people/acts.js';
import { clearWay, steer } from './byHand.js';

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
/** So long (s) somebody leans against a shut door until he opens it without being asked to. */
const LEAN = 0.35;
/** So far (rad) the own eyes follow the handle away from the way through. */
const ASIDE = 0.55;

export function createDoorHand({ scene, ambience }) {
  const { director } = scene, H = createHands();
  let on = null; // { door, outer, to, t, last, stuck, part, dip, pitch }
  let leaning = 0, after = null, open = null; // after: { yaw, pitch, t } the eyes go to the way through; open: { door, outer } it was opened just now

  const facing = (p, w) => Math.atan2(-(p[0] - w.x), -(p[2] - w.z));
  /** Somebody else stands there. */
  const free = (x, y, z) => { const T = scene.traffic, c = T && T.bodies.hit(x, y, z, PERSON.r, PERSON.h, 'player'); return !c || c.body.kind === 'door'; };

  function use({ door, outer }, forced = false) {
    const w = director.walker;
    if (on || !w || w.ride || !scene.doors) return false;
    let to = standAt(door, outer, scene.nav, free);
    if (to && !clearWay(scene.nav, w, to)) to = null; // from where the feet are, then
    on = { door, outer, to, t: 0, last: Infinity, stuck: 0, forced, part: null, dip: 0, pitch: w.pitch };
    after = open = null;
    return true;
  }
  /** The handle as something to take hold of; it turns about the hinge with the leaf. */
  function partOf({ door, outer }) {
    const [x, y, z] = door.hinge, at = handleAt(door, outer, 0), y1 = at[1];
    return { how: 'lever', pivot: [x, y1, z], axis: [0, 1, 0], tip: [at[0] - x, 0, at[2] - z], bar: [0, 0, 0], y };
  }
  /** Where the person stands, seen from the handle, and which way the lever lies now. */
  function follow(job) {
    const { door, outer, part } = job, [x, z] = leafAlong(door), half = door.angle * 0.5, k = outer ? 1 : -1;
    part.bar = [x, 0, z];
    job.from = [0, 1].map((i) => k * (door.out[i] * Math.cos(half) - door.along[i] * Math.sin(half)));
    job.from = [job.from[0], 0, job.from[1]];
    if (H.job) H.job.from = job.from;
  }
  function stop() {
    if (on && scene.doors) scene.doors.press(on.door, 0);
    on = null;
    leaning = 0;
    Object.assign(H, createHands());
    if (director.walker) director.walker.act = null;
  }

  return {
    use, stop,
    get busy() { return Boolean(on); }, get state() { return on && { door: on.door.id, outer: on.outer, phase: H.phase, to: on.to }; },
    near: (w) => (on || !scene.doors ? null : doorNear(scene.doors.list, w)),
    /** Every drawn picture, before the walker moves; input is changed while the hand works. idle: the hands have nothing else to do. */
    frame(dt, input, idle = true) {
      const w = director.walker;
      if (!w || !scene.doors) { if (on) stop(); return; }
      const wants = Math.hypot(input.forward, input.right) > 0.3;
      if (after) { if (after.t > 0.8 || director.third || Math.abs(wrap(w.yaw - after.seen)) > 0.004) after = null; else { after.t += dt; eyes(w, after.yaw, after.pitch, dt); after.seen = w.yaw; } }
      if (open) through(w, input);
      if (!on) { // whoever walks against a shut door opens it
        leaning = wants && idle && !w.ride && w.touch && w.touch.kind === 'door' ? leaning + dt : 0;
        const d = leaning > LEAN && doorNear(scene.doors.list, w);
        if (!d || !use(d, true)) return;
      }
      const { door, outer } = on, grip = handleAt(door, outer), look = facing(grip, w), way = spot(door, door.leaf / 2, outer ? -1 : 1), ahead = facing(way, w);
      const seen = ahead + Math.max(-ASIDE, Math.min(ASIDE, wrap(look - ahead)));
      on.t += dt;
      if (!H.job) {
        if (!wants) on.forced = false; else if (!on.forced) { stop(); return; } // the player goes somewhere else
        const far = on.to ? Math.hypot(on.to[0] - w.x, on.to[2] - w.z) : 0;
        on.stuck = far < on.last - 0.002 ? 0 : on.stuck + dt;
        on.last = Math.min(on.last, far);
        Object.assign(input, { forward: 0, right: 0, run: false });
        if (far > 0.06 && on.stuck < 0.5 && on.t < 3) { Object.assign(input, steer(w, on.to)); eyes(w, look, -0.42, dt); return; }
        if (Math.hypot(grip[0] - w.x, grip[2] - w.z) > 0.95 || door.phase === 'opening') { scene.doors.open(door); stop(); return; }
        on.part = partOf(on);
        follow(on);
        begin(H, { id: door.id, part: on.part, side: 1, from: on.from, how: 'lever' });
      }
      Object.assign(input, { forward: 0, right: 0, run: false });
      if (on.gone) eyes(w, ahead, on.pitch, dt); else eyes(w, seen, -0.42, dt);
      follow(on);
      const out = stepHands(H, dt, { value: door.sign * door.angle });
      if (!out || out.event === 'done') { open = { door, outer }; if (!director.third) after = { yaw: ahead, pitch: on.pitch, t: 0, seen: w.yaw }; stop(); return; }
      if (out.event === 'contact') { scene.doors.open(door); ambience.hand('latch'); }
      // the arm is at its end, or it has done enough
      if (H.phase === 'follow' && (door.angle > (outer ? SWING.pull : SWING.push) || Math.hypot(grip[0] - w.x, grip[2] - w.z) > 0.92)) { letGo(H); on.gone = true; }
      on.dip += ((H.phase === 'close' || (H.phase === 'follow' && door.angle < 0.3) ? 1 : 0) - on.dip) * (1 - Math.exp(-dt * 16));
      scene.doors.press(door, on.dip);
      w.act = { pose: 'work', hands: out.hands, look: out.look, yaw: look + Math.PI, moves: true };
    },
  };
  /** One has opened the door from beside it: whoever now walks forward comes to the middle of the opening, not to the wall. */
  function through(w, input) {
    const { door, outer } = open, k = outer ? 1 : -1, [a, b] = seenFrom(door, w.x, w.z), way = spot(door, door.leaf / 2, -k), pace = Math.hypot(input.forward, input.right);
    if (door.phase === 'shut' || w.ride || b * k < -0.25 || b * k > 1.6 || Math.abs(a - door.leaf / 2) > 1.2) { open = null; return; }
    if (input.forward < 0.3 || Math.abs(wrap(facing(way, w) - w.yaw)) > 0.8) return;
    const to = b * k > 0.2 && Math.abs(a - door.leaf / 2) > 0.12 ? spot(door, door.leaf / 2, 0.1 * k) : way;
    Object.assign(input, steer(w, to, Math.min(1, pace)));
  }
  /** The own eyes go to the handle; the camera behind the player stays where it is. */
  function eyes(w, yaw, pitch, dt) {
    if (director.third) return;
    w.yaw = turnTo(w.yaw, yaw, dt, 3.4);
    w.pitch += (pitch - w.pitch) * (1 - Math.exp(-dt * 4));
  }
}
