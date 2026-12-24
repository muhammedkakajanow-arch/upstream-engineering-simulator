// The lifting exercise in the scene (ROADMAP 1g.5b): shows what src/ops/modules/crane.js says. While a
// lesson runs, it moves the crane, the load and the people instead of the film of ./lifting.js; the camera
// rides along with the hook. It reads the state of the lesson and never changes it.
// ILLUSTRATIVE (Class C): the vessel moves in the picture only, no force is calculated.
import * as THREE from 'three';
import { CRANE } from './lifting.js';
import { restPose, around } from './cranePose.js';
import { TIMBER, slingHeight, hookAt, craneFor, swayOf, turnFor, wayOf, TEAM, teamOnDeck } from './liftPlaces.js';
import { EDGE, LOADS } from '../../ops/modules/crane.js';
import { LANDING, PLATFORM_AT, SEA_LEVEL, VESSEL_AT } from './layout.js';

const UP = new THREE.Vector3(0, 1, 0), LEVEL = new THREE.Quaternion();
const [AX, , AZ] = PLATFORM_AT;
const world = ([x, y, z]) => [x + AX, y, z + AZ];
const BLUE = 0x39b8ff, GREEN = 0x4be08a;
/** Cameras that do not ride along, from the middle of the platform. w, h: m that have to be seen. */
const CAMERAS = {
  house: { pos: [27, 37, 47], target: [2, 30, 12.5], w: 26, h: 22 },
  wide: { pos: [-34, 47, 86], target: [-2, 11, 22], w: 50, h: 52 },
};
const VIEW_OF = { house: 'house', winch: 'wide', boom: 'wide', rails: 'wide' };
const RIDE = { back: [-9, 15, 34], below: 7.5, least: 3, w: 21, h: 25 }; // camera beside the hook; it looks between the hook and what is below, at most `below` m under the hook
const RAIL = [-9, 15.1, 14.9]; // edge of the upper deck on the way of the load

export function createCraneLesson({ shell, platform, vessel }) {
  const list = platform.craneList, crane = list[CRANE], { cranes } = platform, { director } = shell;
  const berth = new THREE.Vector3(), hang = new THREE.Vector3(), corner = new THREE.Vector3(), tilt = new THREE.Quaternion(), origin = new THREE.Vector3(...PLATFORM_AT);
  const guide = new THREE.Group(), paint = (color, opacity) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, toneMapped: false, fog: false, side: THREE.DoubleSide });
  guide.name = 'lift-guide';
  guide.visible = false;
  guide.position.copy(origin);
  const plumb = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1, 6, 1, true).translate(0, -0.5, 0), paint(BLUE, 0.75));
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.75, 1.05, 32).rotateX(-Math.PI / 2), paint(BLUE, 0.85));
  const frame = new THREE.Mesh(frameShape(4, 7.2, 0.22), paint(BLUE, 0.6));
  frame.position.set(LANDING[0], LANDING[1] + 0.07, LANDING[2]);
  guide.add(plumb, ring, frame);
  const ways = {}; // one line for every load, made when it is needed
  function wayFor(name) {
    if (!ways[name]) {
      const path = new THREE.CurvePath(), p = wayOf(crane, name).map((q) => new THREE.Vector3(...q));
      for (let i = 1; i < p.length; i++) path.add(new THREE.LineCurve3(p[i - 1], p[i]));
      ways[name] = new THREE.Mesh(new THREE.TubeGeometry(path, 90, 0.07, 5), paint(BLUE, 0.4));
      guide.add(ways[name]);
    }
    return ways[name];
  }
  shell.surface.add(guide);

  let state = null, running = null, riding = false, last = null, homes = [], anchors = {}, leaving = null;
  const nameOf = (s) => 'load_' + s.effects.load;
  const upOf = (name) => { const { size } = vessel.loads[name]; return size[1] + slingHeight(size); };
  const groundAt = (slew, deck) => (slew < 0.5 ? deck : slew < EDGE ? SEA_LEVEL : LANDING[1]);
  let below = null; // changes gently, although the ground below the hook does not
  function target(s, dt = 0) {
    const h = hookAt(crane, s.moves.slew, s.moves.reach, s.moves.hook), want = Math.max(RIDE.least, Math.min(RIDE.below, (h[1] - groundAt(s.moves.slew, VESSEL_AT[1] + 3)) / 2));
    below = below === null || !dt ? want : below + (want - below) * Math.min(1, dt * 1.5);
    return [h[0], h[1] - below, h[2]];
  }

  /** Puts a figure on its way between two places; k: 0 the first, 1 the second. */
  function walk(p, [a, b], k, look, y, dt, busy) {
    const x = a[0] + (b[0] - a[0]) * k, z = a[1] + (b[1] - a[1]) * k, dx = x - p.pos.x, dz = z - p.pos.z, step = Math.hypot(dx, dz), going = k > 0 && k < 1 && step > 1e-4;
    p.pos.set(x, y, z);
    if (going) p.dist += step;
    p.anim = going ? 'walk' : k >= 1 ? 'work' : busy;
    const want = going ? Math.atan2(dx, dz) : Math.atan2(look[0] - x, look[1] - z), d = Math.atan2(Math.sin(want - p.yaw), Math.cos(want - p.yaw));
    p.yaw += d * Math.min(1, dt * 6);
  }
  function movePeople(s, dt) {
    const { load, at, crew } = s.effects, size = vessel.loads[nameOf(s)].size, L = vessel.loads[nameOf(s)].at;
    const sea = vessel.figures.slice(0, 2), deck = platform.figures.filter((p) => p.id.startsWith('pf-crew-rigger'));
    TEAM[load].forEach((way, i) => walk(sea[i], way, at === 'vessel' ? crew : 0, [L[0], L[2]], L[1], dt, i ? 'idle' : 'signal'));
    teamOnDeck(size[2] / 2).forEach((way, i) => walk(deck[i], way, at === 'platform' ? crew : 0, [LANDING[0], LANDING[2]], LANDING[1], dt, i ? 'idle' : 'signal'));
    const man = at === 'platform' ? deck[0] : sea[0], q = [man.pos.x, man.pos.y + 1.9, man.pos.z];
    anchors.crew = at === 'platform' ? world(q) : vessel.group.localToWorld(corner.set(...q)).toArray();
  }

  /** Crane, load, slings and helping lines for the present state. */
  function pose(s, dt, clock) {
    const { slew, reach, hook: height } = s.moves, e = s.effects, name = nameOf(s), load = vessel.loads[name], [l, h, w] = load.size, up = upOf(name), L = LOADS[e.load];
    const p = craneFor(crane, slew, reach, height), sway = swayOf(slew, e.swingT, e.swingR);
    cranes.set(CRANE, p, sway);
    const hook = [...cranes.hooks[CRANE]], turn = (e.at === 'hook' ? turnFor(slew) : e.at === 'platform' ? 1 : 0) * (Math.PI / 2);
    vessel.berth(name, berth).sub(origin);
    tilt.copy(LEVEL);
    if (e.at === 'hook') {
      hang.set(hook[0], hook[1] - up, hook[2]);
      if (e.place === 'load') { const k = 1 - THREE.MathUtils.smoothstep(height - L.hook, 0.004, 0.035); hang.lerp(berth, k); tilt.slerp(vessel.tilt, k); } // close to the vessel it belongs to the deck
      if (e.place === 'marks') hang.y = Math.max(hang.y, LANDING[1] + TIMBER);
    } else {
      const now = hookAt(crane, e.loadSlew, e.loadReach, 0);
      if (e.at === 'platform') hang.set(now[0], LANDING[1] + TIMBER, now[2]);
      else { const own = hookAt(crane, L.slew, L.reach, 0); hang.copy(berth); hang.x += now[0] - own[0]; hang.z += now[2] - own[2]; tilt.copy(vessel.tilt); }
    }
    const slings = e.slung ? [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => corner.set(a * (l / 2 - 0.08), h, b * (w / 2 - 0.08)).applyAxisAngle(UP, turn).applyQuaternion(tilt).add(hang).toArray()) : null;
    if (slings) cranes.set(CRANE, p, sway, slings);
    cranes.set(1, restPose(list[1], clock + 31), [0.05 * Math.sin(clock * 0.6), 0.05 * Math.sin(clock * 0.5)]);
    cranes.done();
    // ---- helping lines: what is below the hook, the way, the marks
    const low = e.at === 'hook' ? hook[1] - up : hook[1] - 0.6, ground = groundAt(slew, berth.y) + (slew < EDGE ? 0 : 0.08), free = Math.max(0, low - ground), good = e.place !== null;
    plumb.position.set(hook[0], low, hook[2]);
    plumb.scale.set(1, Math.max(0.001, free), 1);
    ring.position.set(hook[0], ground + 0.12, hook[2]);
    plumb.visible = ring.visible = free > 0.3;
    for (const m of [plumb, ring]) m.material.color.setHex(good ? GREEN : BLUE);
    frame.material.color.setHex(e.at === 'platform' || e.place === 'marks' ? GREEN : BLUE);
    frame.material.opacity = 0.5 + 0.2 * Math.sin(clock * 2.6);
    for (const [k, m] of Object.entries(ways)) m.visible = k === e.load;
    wayFor(e.load).visible = true;
    const mid = (a, b) => a.map((v, i) => (v + b[i]) / 2), g = crane.pedestal;
    Object.assign(anchors, {
      house: world(around(crane, p.slew, 1.2, 4.4)), winch: world(around(crane, p.slew, -2.4, 3.4)), boom: world(mid(around(crane, p.slew, crane.foot[0], crane.foot[1]), [hook[0], g[1] + crane.foot[1] + Math.sin(p.luff) * crane.boom, hook[2]])),
      hook: world([hook[0], hook[1] + 0.9, hook[2]]), slings: world([(hook[0] + hang.x) / 2, (hook[1] + hang.y + h) / 2, (hook[2] + hang.z) / 2]), load: world([hang.x, hang.y + h * 0.5, hang.z]),
      rails: world(RAIL), marks: world([LANDING[0], LANDING[1] + 0.3, LANDING[2] + 3]),
    });
    vessel.place(name, hang.add(origin), turn, tilt);
  }

  return {
    get running() { return running; }, get load() { return state ? nameOf(state) : null; },
    set(s) { state = s; },
    start(id) {
      running = id;
      last = null;
      leaving = null;
      homes = [...vessel.figures.slice(0, 2), ...platform.figures].map((p) => ({ p, pos: p.pos.clone(), yaw: p.yaw, anim: p.anim }));
      guide.visible = true;
    },
    follow(on) { riding = Boolean(on); last = null; },
    stop() {
      if (!running) return;
      leaving = state ? { pose: craneFor(crane, state.moves.slew, state.moves.reach, state.moves.hook), t: 0 } : null;
      running = null;
      state = null;
      riding = false;
      guide.visible = false;
      for (const h of homes) { h.p.pos.copy(h.pos); h.p.yaw = h.yaw; h.p.anim = h.anim; }
      homes = [];
      shell.redrawShadows();
    },
    /** Before the camera of this frame: it goes along with the hook. */
    before(dt) {
      if (!running || !state || !riding) return;
      const at = target(state, last ? dt : 0);
      if (last) director.carry(...at.map((v, i) => v - last[i]));
      last = at;
    },
    update(dt, clock) { pose(state, dt, clock); movePeople(state, dt); },
    /** After a lesson the crane goes over to its film without a jump: share of the film 0..1 and the last pose. */
    fade(dt) { if (!leaving) return null; leaving.t += dt / 12; if (leaving.t >= 1) { leaving = null; return null; } return { from: leaving.pose, k: leaving.t }; },
    anchor(part) { return (part !== 'slings' || (state && (state.effects.slung || state.effects.crew > 0)) ? anchors[part] : null) || null; }, // loose slings lie somewhere on the deck
    view(part) {
      if (part && !VIEW_OF[part]) return null;
      const fixed = part && CAMERAS[VIEW_OF[part]];
      if (fixed) return { ...fixed, pos: world(fixed.pos), target: world(fixed.target) };
      const at = world(state ? target(state) : LANDING);
      return { pos: at.map((v, i) => v + RIDE.back[i]), target: at, w: RIDE.w, h: RIDE.h };
    },
  };
}
/** Flat frame of a rectangle. */
function frameShape(l, w, t) {
  const s = new THREE.Shape(), hole = new THREE.Path(), box = (o, a, b) => { o.moveTo(-a, -b); o.lineTo(a, -b); o.lineTo(a, b); o.lineTo(-a, b); o.closePath(); };
  box(s, l / 2 + t, w / 2 + t);
  box(hole, l / 2, w / 2);
  s.holes.push(hole);
  return new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2);
}
