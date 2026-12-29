// Muster area and lifeboat of the production platform in the scene (ROADMAP 1h.7f2): shows what src/ops/modules/muster.js
// says: people who come, turn their tags and stand to be counted, the straps, the boat on its ropes, on the waves and on its
// way. Outside a lesson the boat hangs strapped in its frame and everybody is at work. It reads the state and never changes
// it. Everything is counted like the platform. ILLUSTRATIVE (Class C): the waves only move the picture, no force is calculated.
import * as THREE from 'three';
import { moveValue } from '../equipment.js';
import { muster, NAMES } from '../../ops/modules/muster.js';
import { turnTo } from '../../people/acts.js';
import { createRopes } from './cranes.js';
import { PLATFORM_AT, SEA_LEVEL } from './layout.js';
import { HOME, PEOPLE, boardAt, comeAt, sailAt } from './musterPlaces.js';
import { MAX_WAVE, surfaceAt } from './waves.js';
import { createWake } from './wake.js';

export const MODELS = ['muster_board', 'boat_station'];
/** Name of a part in the exercise -> anchor in one of the models, or a place of the platform. */
export const PART_AT = {
  people: [22.1, 2.0, 10.4], board: 'muster_board:board', radio: 'muster_board:radio', gripe1: 'boat_station:gripe1', gripe2: 'boat_station:gripe2', brake: 'boat_station:brake', winch: 'boat_station:winch',
  boat: 'boat_station:boat', engine: 'boat_station:engine', hatch: 'boat_station:hatch', hooks: 'boat_station:hooks', ropes: 'boat_station:ropes',
};
const ABOARD = new Set(['boat', 'engine', 'hatch', 'hooks']); // these go along with the boat
// cameras, counted like the platform; w, h: m that have to be seen; ride: goes along with the boat
const WHOLE = { pos: [31.5, 7.5, 27.0], target: [21.9, 3.0, 13.6], w: 11, h: 6.5 };
const BOARD = { pos: [20.2, 2.0, 11.9], target: [20.35, 1.42, 14.25], w: 1.25, h: 0.85 };
const BOARDING = { pos: [29.5, 5.8, 10.4], target: [23.2, 2.7, 14.0], w: 4.6, h: 4.6 }; // the stair and the door, once the order to leave has come
const WATER = { pos: [36, 7.0, 25.5], target: [22.2, 3.6, 16.4], w: 11, h: 7, ride: true };
export const VIEWS = {
  people: { pos: [25.9, 5.2, 4.6], target: [21.7, 1.0, 11.6], w: 6.0, h: 3.2 }, board: BOARD, radio: BOARD,
  gripe1: { pos: [29.0, 2.95, 17.3], target: [24.7, 2.5, 14.8], w: 2.4, h: 3.0 }, gripe2: { pos: [15.0, 2.95, 17.3], target: [19.3, 2.5, 14.8], w: 2.4, h: 3.0 },
  brake: { pos: [22.7, 2.6, 11.2], target: [22.4, 1.05, 14.0], w: 2.4, h: 1.4 }, winch: { pos: [22.7, 2.6, 11.2], target: [22.4, 1.05, 14.0], w: 2.4, h: 1.4 },
  boat: WATER, ropes: WATER, hooks: { pos: [30, 8.4, 23.4], target: [23.2, 5.2, 16.8], w: 7, h: 3.4, ride: true },
  hatch: { pos: [22.6, 5.1, 11.6], target: [22.75, 4.5, 15.6], w: 3.0, h: 2.2, ride: true }, engine: { pos: [13.2, 5.8, 21.6], target: [18.6, 3.7, 16.8], w: 4.2, h: 2.6, ride: true },
};
const BOARD_AT = [20.35, 1.45, 14.25], FLOAT = 0.62, LOW = SEA_LEVEL - FLOAT - MAX_WAVE - 0.1; // the keel lies this deep in the water; and where the ropes are at their end
const UP = new THREE.Vector3(0, 1, 0), { min, max, sin, cos } = Math, clamp01 = (k) => min(1, max(0, k)), smooth = (k) => k * k * (3 - 2 * k);

export function createMusterLesson({ shell, platform }) {
  const { equipment } = platform, { director } = shell, rest = muster.scene(muster.machine.view(muster.machine.initial));
  rest.moves.hatch = 1; // at rest the door is shut
  const world = ([x, y, z]) => [x + PLATFORM_AT[0], y + PLATFORM_AT[1], z + PLATFORM_AT[2]];
  const at = new THREE.Vector3(...HOME), lean = new THREE.Quaternion(), slope = new THREE.Vector3(), way = new THREE.Quaternion(), point = new THREE.Vector3();
  let state = null, running = null, body = null, led = null, riding = false, from = null, last = null, since = [0, 0], was = [0, 0], angle = 0;
  const stand = {}, ease = (n, want, most) => (stand[n] = stand[n] === undefined ? want : stand[n] + max(-most, min(most, want - stand[n])));

  function build() {
    const place = equipment.place('boat_station#0'), hull = new THREE.Group();
    hull.name = 'lifeboat';
    place.group.add(hull);
    for (const { obj } of place.moves.boat.objs) hull.add(obj); // the door, the hooks and the propeller hang on its first part
    const ropes = createRopes(2, new THREE.MeshStandardMaterial({ name: 'Boat_Rope', color: 0x4a4d50, metalness: 0.6, roughness: 0.5 })), wake = createWake();
    place.group.add(ropes.mesh);
    platform.dry.add(wake.mesh);
    body = { place, hull, ropes, wake, info: equipment.info('boat_station').boat };
  }
  const put = (p, name, share) => { const m = p.moves[name]; if (m) equipment.set(m, m.kind === 'lamp' ? share : moveValue(m, share)); };
  const show = (p, name, on) => { for (const { obj } of p.moves[name].objs) obj.visible = on; };
  /** A point of the boat, counted like the platform, for where the boat is now. */
  const carried = ([x, y, z]) => point.set(x - HOME[0], y - HOME[1], z - HOME[2]).applyQuaternion(lean).add(at);

  /** Where the boat is: on its ropes, on the waves, on its way. */
  function floatBoat(e, clock) {
    const on = sailAt(e.away), rope = HOME[1] + (LOW - HOME[1]) * e.drop, sea = surfaceAt(on.x + PLATFORM_AT[0], on.z + PLATFORM_AT[2], clock), water = SEA_LEVEL + sea.y - FLOAT, k = clamp01((water - rope) / 0.5);
    at.set(on.x, rope < water ? water : rope, on.z);
    slope.set(-sea.sx * 0.9 * k, 1, -sea.sz * 0.9 * k).normalize();
    lean.setFromUnitVectors(UP, slope).multiply(way.setFromAxisAngle(UP, on.yaw));
    return on;
  }
  function boat({ moves: v, effects: e }, dt, clock) {
    const { place, hull, ropes, info } = body, on = floatBoat(e, clock);
    hull.quaternion.copy(lean);
    hull.position.set(-HOME[0], -HOME[1], -HOME[2]).applyQuaternion(lean).add(at);
    put(place, 'hatch', ease('hatch', v.hatch, dt * 1.2));
    put(place, 'brake', ease('brake', v.brake, dt * 3));
    for (const k of ['hook1', 'hook2']) put(place, k, e.hooks);
    equipment.set(place.moves.rudder, max(-0.5, min(0.5, on.turn * 1.4)));
    if (e.speed) { angle = (angle + dt * 16 * e.speed) % (2 * Math.PI); equipment.set(place.moves.propeller, angle); }
    equipment.set(place.moves.drum, -(HOME[1] - LOW) * e.drop / 0.19);
    [v.gripe1, v.gripe2].forEach((free, i) => {
      if (free !== was[i]) { was[i] = free; since[i] = 0; }
      since[i] += dt;
      const n = i + 1, off = ease('gripe' + n, free, dt * 3) > 0.7;
      put(place, 'gripe' + n, stand['gripe' + n]);
      show(place, 'strap' + n, !off);
      show(place, 'loose' + n, off);
      if (off) equipment.set(place.moves['loose' + n], (running ? 0.9 * Math.exp(-since[i] * 0.55) : 0) * cos(since[i] * 2.1) + 0.02 * sin(clock * 0.8 + i));
    });
    // the ropes: from the arms to the blocks, which stay behind when the hooks are open
    const loose = smooth(clamp01(e.hooks)), high = SEA_LEVEL + MAX_WAVE + 1.1;
    info.blocks.forEach((b, i) => {
      const p = carried(b), x = p.x + (b[0] - p.x) * loose, y = p.y + (high + b[1] - HOME[1] - FLOAT - p.y) * loose, z = p.z + (b[2] - p.z) * loose;
      for (const o of place.moves['fall' + (i + 1)].objs) o.obj.position.copy(o.pos).add(point.set(x - b[0], y - b[1], z - b[2]));
      ropes.set(i, info.falls[i], [x, y + 0.28, z], 0.014);
    });
    ropes.done();
    body.wake.set(running ? min(1, e.away * 8) * min(1, (1 - e.away) * 12) : 0, at.x, at.z, on.yaw, clock);
  }
  function board({ moves: v }, dt, clock) {
    const p = equipment.place('muster_board#0');
    for (let i = 0; i < NAMES; i++) put(p, 'tag' + i, ease('tag' + i, v['tag' + i], dt * 2.4));
    put(p, 'report', ease('report', v.report, dt * 4));
    put(p, 'lamp_siren', v.lamp_siren && clock % 1.1 < 0.55 ? 1 : 0);
  }

  // ---- people
  const byName = (id) => platform.figures.find((p) => p.id === id);
  function lead() {
    led = PEOPLE.map(byName).map((p) => ({ p, pos: p.pos.clone(), yaw: p.yaw, anim: p.anim, route: p.route, stay: p.stay, duty: p.duty, go: p.go, u: 0 }));
    platform.company && (platform.company.away = true);
    for (const { p } of led) Object.assign(p, { led: 'foot', route: null, stay: false, duty: null, go: 0 });
  }
  function release() {
    for (const { p, pos, ...own } of led || []) { p.pos.copy(pos); Object.assign(p, { led: null, yaw: own.yaw, anim: own.anim, route: own.route, stay: own.stay, duty: own.duty, go: own.go }); }
    if (led && platform.company) platform.company.away = false;
    led = null;
  }
  function movePeople(e, dt, clock) {
    led.forEach((q, i) => {
      const { p } = q, u = e['person' + i], b = e.inside > 0 && i < NAMES ? boardAt(i, e.inside) : null;
      if (u !== q.u) { q.back = u < q.u; q.u = u; }
      const k = b || comeAt(i, u, q.back);
      if (b && b.in) p.pos.copy(carried([k.x, k.y, k.z])); else p.pos.set(k.x, k.y, k.z);
      p.led = b && b.in ? 'boat' : 'foot';
      if (b && b.sits && (e.shut || e.away > 0)) p.pos.y = -400; // behind the door nobody sees them
      const step = k.goes ? Math.hypot(k.x - (q.x ?? k.x), k.z - (q.z ?? k.z)) : 0;
      [q.x, q.z] = [k.x, k.z];
      if (step < 1) p.dist += step;
      p.anim = k.goes ? 'walk' : 'idle';
      p.yaw = turnTo(p.yaw, k.yaw + (b && b.in ? sailAt(e.away).yaw : 0), dt, 7);
      p.duty = k.goes ? null : b && b.sits ? { kind: 'act', name: 'aboard', t: clock + i } : u >= 1 ? { kind: 'watch', look: BOARD_AT } : { kind: 'act', name: 'wait', t: clock + i * 3 };
    });
  }

  const moved = () => [at.x - HOME[0], at.y - HOME[1], at.z - HOME[2]];
  return {
    get running() { return running; },
    /** Asks for the models, also where the picture does without close-ups. */
    async load() { for (const id of MODELS) await equipment.load(id); if (!body) { build(); await shell.compile(body.place.group); await shell.compile(body.wake.mesh); } },
    set(s) { state = s; },
    start(id) { running = id; equipment.pin(MODELS.map((m) => m + '#0')); lead(); for (const q of led) q.p.yaw = 0; shell.redrawShadows(); },
    /** The camera goes along with the boat while it looks at a part of it. */
    follow(on) { riding = Boolean(on && from); last = riding ? from : null; },
    before(dt, clock) {
      if (!running || !state || !riding || !body) return;
      floatBoat(state.effects, clock);
      const now = moved(), k = min(1, dt * (state.effects.drop >= 1 ? 0.9 : 6)); // the eyes do not go up and down with every wave
      now[1] = max(now[1] - 1.5, min(now[1] + 1.5, last[1] + (now[1] - last[1]) * k));
      director.carry(...now.map((v, i) => v - last[i]));
      last = now;
    },
    stop() {
      if (!running) return;
      running = state = last = null;
      riding = false;
      for (const k of Object.keys(stand)) delete stand[k];
      since = [9, 9];
      release();
      equipment.pin([]);
      boat(rest, 1, 0);
      board(rest, 1, 0);
      shell.redrawShadows();
    },
    /** Once a picture, whenever the visitor is on this platform. */
    update(dt, clock) {
      if (!body) { if (MODELS.every((m) => equipment.place(m + '#0'))) build(); else return; }
      const s = running && state ? state : rest, seen = MODELS.map((m) => equipment.place(m + '#0').group.visible);
      if (seen[1]) boat(s, dt, clock);
      if (seen[0]) board(s, dt, clock);
      if (running && state) movePeople({ ...s.effects, shut: stand.hatch > 0.97 }, dt, clock);
    },
    anchor(part) {
      const p = PART_AT[part];
      if (Array.isArray(p)) return world(p);
      const [model, name] = (p || ':').split(':'), info = model && equipment.info(model);
      if (!info || !info.anchors[name]) return null;
      return world(body && ABOARD.has(part) ? carried(info.anchors[name]).toArray() : info.anchors[name]);
    },
    view(part) {
      if (part && !VIEWS[part]) return null;
      const v = part === 'people' && state && state.effects.leave ? BOARDING : part ? VIEWS[part] : WHOLE, go = v.ride && body && running && state ? moved() : [0, 0, 0], shift = (p) => world(p.map((k, i) => k + go[i]));
      from = v.ride ? go : null; // the camera goes to where the boat is now, and from there along with it
      return { ...v, pos: shift(v.pos), target: shift(v.target) };
    },
  };
}
