// The helideck of the production platform in the scene (ROADMAP 1h.7f3): shows what src/ops/modules/helideck.js says: the
// helicopter on its ways, the deck crew, passengers, wedges, red lights, the crane beside the deck and where the wind goes.
// Outside a lesson no helicopter is there and the deck is empty. It reads the state and never changes it. Everything is
// counted like the platform. ILLUSTRATIVE (Class C): the helicopter follows drawn lines, no force and no air is calculated.
import * as THREE from 'three';
import { moveValue } from '../equipment.js';
import { helideck } from '../../ops/modules/helideck.js';
import { turnTo } from '../../people/acts.js';
import { restPose } from './cranePose.js';
import { PLATFORM_AT } from './layout.js';
import { AT_MONITOR, DECK, HELPER, LOOSE, PAD, ROOF, SIDE, craneAt, enterAt, fetchAt, flightAt, holdAt, leaveAt, outAt, postAt, strayAt, wedgeAt } from './deckPlaces.js';

export const MODELS = ['helideck_gear', 'deck_panel'], FLYER = 'helicopter';
/** Name of a part in the exercise -> anchor in one of the models, a place of the platform, or a point that moves along (null). */
export const PART_AT = {
  panel: 'deck_panel:wind', heli: null, crane: null, deck: null, crew: [AT_MONITOR[0][0], AT_MONITOR[0][1] + 2.0, AT_MONITOR[0][2]], foam: 'helideck_gear:foam', sock: [19.66, 25.3, 8.2], red: 'helideck_gear:light', radio: 'deck_panel:radio',
  sign: null, wheels: null, people: null, tail: null,
};
/** Who of the platform helps here: two at the monitors, one on the deck, three who come and three who leave. */
export const PEOPLE = ['rigger-1', 'rigger-2', 'helper', 'boats', 'mechanic', 'instrument', 'separator', 'round', 'control-2'].map((n) => 'pf-crew-' + n);
// cameras, counted like the platform; w, h: m that have to be seen
/** Over the deck to a point far out, where the helicopter waits or where it flies to; so flat that both are seen on a phone, and a little from the side, so that it is on the right of the drawing. */
export function over([x, , z], w) {
  const a = Math.atan2(PAD[1] - z, PAD[0] - x) - 0.17, target = [PAD[0], 27, PAD[1]];
  return { pos: [target[0] + 40 * Math.cos(a), target[1] + 4, target[2] + 40 * Math.sin(a)], target, w, h: 11 };
}
const COMES = [0, 1, 2].map((w) => over(holdAt(w), 34)), LEAVES = [0, 1, 2].map((w) => over(outAt(w), 28));
/** The side with the door while it stands. */
const STANDS = [{ pos: [8, 34, -20], target: [26.5, 23, -0.4], w: 13, h: 5.4 }, { pos: [13, 33, -26], target: [27.2, 23, -1.4], w: 14, h: 5.2 }, { pos: [8, 34, -20], target: [26.5, 23, -0.4], w: 13, h: 5.4 }];
export const VIEWS = {
  heli: COMES[0], crane: { pos: [44, 46, 34], target: [12, 26, -14], w: 44, h: 17 }, deck: { pos: [9, 36, -14], target: [23.4, 22, 2.2], w: 13, h: 5 }, crew: { pos: [10, 27, -1], target: [17.4, 21.8, -0.9], w: 10, h: 2.8 },
  foam: { pos: [15.2, 24.2, 4.4], target: [18.0, 21.75, 1.6], w: 1.9, h: 1.0 }, sock: { pos: [8, 30, -9], target: [20.4, 24.4, 6.4], w: 9, h: 4 }, red: { pos: [11, 28, -4], target: [20, 22.2, 1.6], w: 10, h: 3.4 },
  panel: { pos: [16.0, 23.4, 0.15], target: [17.78, 21.92, 0.15], w: 1.35, h: 0.75 }, radio: { pos: [16.2, 23.0, 0.15], target: [17.8, 21.98, 0.15], w: 1.1, h: 0.6 }, sign: { pos: [16, 28, -16], target: [27.6, 24.4, 0], w: 8, h: 3.2 }, wheels: { pos: [17, 26, -9], target: [26, 22.6, -0.6], w: 7, h: 2.8 },
  people: STANDS[0], tail: STANDS[0],
};
const { sin, cos, min, max, PI } = Math, clamp = (k, m) => min(m, max(-m, k)), clamp01 = (k) => min(1, max(0, k));
const SOCK = [PI / 2, 0, -PI / 2], AS_USUAL = 0.44; // its tail to the left, out to the sea, to the right of the panel; and along the smoke
const CARRY = [{ at: [0.27, 0.98, 0.4], dir: [0, -0.2, 0.98], thumb: [0, 1, 0], grip: 0.4 }, { at: [-0.27, 0.98, 0.4], dir: [0, -0.2, 0.98], thumb: [0, 1, 0], grip: 0.4 }];

export function createDeckLesson({ shell, platform }) {
  const { equipment } = platform, rest = helideck.scene(helideck.machine.view(helideck.machine.initial));
  const world = ([x, y, z]) => [x + PLATFORM_AT[0], y + PLATFORM_AT[1], z + PLATFORM_AT[2]];
  let state = null, running = null, flyer = null, led = null, slew = null, blown = 0, flung = 9, spin = 0, landed = false, sock = AS_USUAL;
  const air = { at: new THREE.Vector3(), yaw: 0, speed: 0, pitch: 0, roll: 0, on: false, far: 0 }, stand = {}, point = new THREE.Vector3(), turn = new THREE.Euler(0, 0, 0, 'YZX');
  const ease = (n, want, most) => (stand[n] = stand[n] === undefined ? want : stand[n] + max(-most, min(most, want - stand[n])));
  const put = (p, name, share) => { const m = p.moves[name]; if (m) equipment.set(m, m.kind === 'lamp' ? share : moveValue(m, share)); };
  const show = (p, name, on) => { for (const { obj } of p.moves[name].objs) obj.visible = on; };

  function build() {
    const place = equipment.stage(FLYER), group = place.group, clean = new Map();
    // it is washed more often than the platform: no rust and no salt on its paint
    group.traverse((o) => {
      if (!o.isMesh || !/^Paint_/.test(o.material.name)) return;
      if (!clean.has(o.material)) clean.set(o.material, new THREE.MeshStandardMaterial({ name: 'Heli_' + o.material.name, color: o.material.color, vertexColors: o.material.vertexColors, roughness: 0.34, metalness: 0.05, emissive: o.material.emissive }));
      if (!/^move_lamp/.test(o.name)) o.material = clean.get(o.material);
    });
    // what the eye sees of blades that turn fast
    const disc = new THREE.Mesh(new THREE.RingGeometry(0.5, equipment.info(FLYER).heli.radius - 0.1, 40).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ name: 'Rotor_Blur', color: 0x2c3034, transparent: true, opacity: 0.13, depthWrite: false, side: THREE.DoubleSide }));
    disc.position.y = 3.6;
    group.add(disc);
    group.name = 'flyer';
    group.visible = false;
    platform.dry.add(group);
    flyer = { place, group };
  }
  /** A point of the helicopter, counted like the platform. */
  const onFlyer = (p) => point.set(...p).applyEuler(turn).add(air.at).toArray();

  function fly(e, dt, clock) {
    const { place, group } = flyer, q = flightAt(e, clock);
    if (!q) { group.visible = air.on = false; return; }
    if (!air.on) Object.assign(air, { on: true, speed: 0, pitch: 0, roll: 0, yaw: q.yaw, far: e.heli === 1 && e.way === 0 ? 1 : 0 });
    air.far *= Math.exp(-dt * 0.9); // it comes from farther out to where it waits
    const x = q.x + 110 * air.far * 0.35, z = q.z + 110 * air.far * Math.sign(q.z || 1), y = q.y + 16 * air.far;
    const still = e.heli === 4, was = air.yaw, step = Math.hypot(x - air.at.x, z - air.at.z), v = dt > 0 && step < 25 ? min(45, step / dt) : 0;
    air.yaw = turnTo(air.yaw, q.yaw, dt, 1.5);
    if (still && Math.abs(Math.sin((air.yaw - q.yaw) / 2)) < 0.01) air.yaw = q.yaw;
    const soft = 1 - Math.exp(-dt * 2.2), gain = dt > 0 ? (v - air.speed) * soft / dt : 0, rate = dt > 0 ? Math.atan2(sin(air.yaw - was), cos(air.yaw - was)) / dt : 0;
    air.speed += (v - air.speed) * soft;
    air.pitch += ((still ? 0 : clamp(-0.05 * gain - 0.003 * air.speed, 0.22)) - air.pitch) * soft; // the nose goes down to get faster and up to stop
    air.roll += ((still ? 0 : clamp(-0.045 * rate * air.speed, 0.4)) - air.roll) * soft;
    if (still) air.pitch = air.roll = 0;
    air.at.set(x, y, z);
    turn.set(air.roll, air.yaw, air.pitch);
    group.position.copy(air.at);
    group.rotation.copy(turn);
    group.visible = true;
    spin = (spin + dt * 23) % (2 * PI);
    equipment.set(place.moves.rotor, spin);
    equipment.set(place.moves.tail_rotor, (spin * 3) % (2 * PI));
    put(place, 'lamp_beacon', e.beacon);
    const open = still && e.out > 0 && e.in < 1 ? 1 : 0;
    put(place, SIDE[e.sock] > 0 ? 'door_r' : 'door_l', ease('door', open, dt * 0.9));
    show(place, 'chocks', still && e.wedge > 0.9);
    if (still !== landed) {
      landed = still;
      shell.redrawShadows();
      const { bodies } = platform.traffic, [bx, , bz] = world([PAD[0] + 0.7 * cos(q.yaw), 0, PAD[1] - 0.7 * sin(q.yaw)]);
      if (still) bodies.put('helicopter', { kind: 'thing', x: bx, y: DECK, z: bz, hx: 3.9, hz: 1.2, h: 3, yaw: q.yaw }); else bodies.drop('helicopter');
    }
  }
  function gear({ moves: v, effects: e }, dt) {
    const p = equipment.place('helideck_gear#0'), d = equipment.place('deck_panel#0');
    put(d, 'wind', ease('wind', v.wind, dt * 3));
    for (const q of [p, d]) put(q, 'lamp_red', v.lamp_red);
    put(d, 'red', ease('red', v.red, dt * 5));
    put(p, 'foam', ease('foam', v.foam, dt * 1.6));
    AT_MONITOR.forEach(([x, , z], i) => {
      const m = p.moves['aim' + (i + 1)], look = e.post >= 1 && air.on ? clamp(Math.atan2(-(air.at.z - z), max(4, air.at.x - x)), 0.65) : 0;
      equipment.set(m, ease('aim' + i, look, dt * 0.5));
    });
    // the loose thing: lies there, is carried away, or the air of the rotor takes it
    if (e.blown !== blown) { if (e.blown > blown) flung = 0; blown = e.blown; }
    flung += dt;
    const held = e.fetch && e.swept >= 0.5 ? fetchAt(e.swept) : null, u = flung / 2.4, objs = p.moves.loose.objs;
    show(p, 'loose', Boolean(e.loose || (held && held.y > ROOF + 0.3) || u < 1));
    const go = held ? [held.x + 0.62 * sin(held.yaw) - LOOSE[0], held.y + 0.78 - DECK, held.z + 0.62 * cos(held.yaw) - LOOSE[1]] : u < 1 && !e.loose ? [-7 * u, 5.5 * u - 9 * u * u, 13 * u] : [0, 0, 0];
    for (const o of objs) { o.obj.position.copy(o.pos).add(point.set(...go)); o.obj.scale.setScalar(held ? 0.42 : 1); o.obj.rotation.set(u < 1 && !e.loose ? 5 * u : 0, held ? held.yaw : 0, 0); } // folded in the arms, tumbling in the wind
  }
  /** The crane beside the deck does what the lesson says; the one above the ship keeps its boom over the platform. */
  function crane(e, dt, clock) {
    if (!platform.cranes) return;
    if (slew === null) slew = e.crane ? 1.65 + 0.7 * sin(clock * 0.21) : 2.6;
    slew = craneAt(slew, e.crane, clock, dt);
    platform.cranes.set(1, { slew, luff: 0.34 + 0.05 * sin(slew * 3), rope: 6.4 }, [0.06 * sin(clock * 0.6), 0.06 * sin(clock * 0.5)]);
    platform.cranes.set(0, restPose(platform.craneList[0], clock), [0.05 * sin(clock * 0.6), 0.05 * sin(clock * 0.5)]);
    platform.cranes.done();
  }

  // ---- people
  const byName = (id) => platform.figures.find((p) => p.id === id);
  function lead() {
    led = PEOPLE.map(byName).map((p) => ({ p, pos: p.pos.clone(), yaw: p.yaw, anim: p.anim, route: p.route, stay: p.stay, duty: p.duty, go: p.go, hold: p.hold, u: 0 }));
    if (platform.company) platform.company.away = true;
    for (const { p } of led) Object.assign(p, { led: 'foot', route: null, stay: false, duty: null, go: 0, hold: null });
  }
  function release() {
    for (const { p, pos, ...own } of led || []) { p.pos.copy(pos); Object.assign(p, { led: null, yaw: own.yaw, anim: own.anim, route: own.route, stay: own.stay, duty: own.duty, go: own.go, hold: own.hold }); }
    if (led && platform.company) platform.company.away = false;
    led = null;
  }
  const back = (q, u) => { if (u !== q.u) { q.back = u < q.u; q.u = u; } return q.back; };
  function place(q, k, dt, duty) {
    const { p } = q;
    if (k.inside) { p.pos.set(k.x, -400, k.z); q.x = undefined; return; } // behind the door nobody sees them
    const step = k.goes ? Math.hypot(k.x - (q.x ?? k.x), k.z - (q.z ?? k.z)) : 0;
    p.yaw = q.x === undefined ? k.yaw : turnTo(p.yaw, k.yaw, dt, 7);
    [q.x, q.z] = [k.x, k.z];
    p.pos.set(k.x, k.y, k.z);
    if (step < 1.5) p.dist += step;
    p.anim = k.goes ? 'walk' : 'idle';
    p.duty = k.goes ? null : duty;
  }
  function movePeople(e, dt, clock) {
    const w = e.sock, wait = (i) => ({ kind: 'act', name: 'wait', t: clock + i * 3 }), look = air.on && e.heli !== 1 ? { kind: 'watch', look: [air.at.x, air.at.y + 2, air.at.z] } : null;
    for (const i of [0, 1]) place(led[i], postAt(i, e.post, back(led[i], e.post)), dt, e.post >= 1 ? look || wait(i) : wait(i));
    const h = led[2], fetch = e.fetch ? fetchAt(e.swept) : null, turnBack = back(h, e.wedge), k = fetch || (e.wedge > 0 ? wedgeAt(w, e.wedge, turnBack) : { x: HELPER[0], y: HELPER[1], z: HELPER[2], yaw: PI / 2, goes: false });
    place(h, k, dt, k.stoops ? { kind: 'act', name: 'inspect', t: 3 } : wait(2)); // the first seconds of "inspect" are spent squatting
    h.p.hold = fetch && fetch.carries && fetch.y > ROOF + 0.3 ? { both: true, hands: CARRY } : null;
    if (e.heli === 0 && e.flights > 0) return; // who has come stays where they are until the next one calls
    for (const i of [0, 1, 2]) {
      place(led[3 + i], e.out > 0 ? leaveAt(w, i, e.out) : { ...leaveAt(w, i, 0), inside: true }, dt, wait(3 + i));
      const q = led[6 + i], early = i === 0 && e.stray > 0;
      place(q, early ? strayAt(e.stray, back(q, e.stray)) : enterAt(w, i, e.in), dt, early ? wait(9) : look || wait(6 + i));
    }
  }

  const passenger = () => { const q = led && led.slice(3).find(({ p }) => p.pos.y > 0 && p.anim === 'walk'); return q ? [q.p.pos.x, q.p.pos.y + 1.9, q.p.pos.z] : null; };
  return {
    get running() { return running; },
    /** Where the rotor is, for its sound; null while none turns. */
    get rotor() { return running && air.on ? world(air.at.toArray()) : null; },
    /** Asks for the models, also where the picture does without close-ups. */
    async load() { for (const id of [...MODELS, FLYER]) await equipment.load(id); if (!flyer) { build(); await shell.compile(flyer.group); } },
    set(s) { state = s; },
    start(id) { running = id; blown = state ? state.effects.blown : 0; flung = 9; slew = null; equipment.pin(MODELS.map((m) => m + '#0')); lead(); shell.redrawShadows(); },
    follow() {}, before() {},
    stop() {
      if (!running) return;
      running = state = null;
      for (const k of Object.keys(stand)) delete stand[k];
      release();
      equipment.pin([]);
      flung = 9;
      fly(rest.effects, 0, 0);
      if (landed) { landed = false; platform.traffic.bodies.drop('helicopter'); }
      gear(rest, 1);
      platform.wind = sock = AS_USUAL;
      shell.redrawShadows();
    },
    /** Once a picture, whenever the visitor is on this platform; after the cranes have got their usual pose. */
    update(dt, clock) {
      const seen = MODELS.map((m) => equipment.place(m + '#0')), s = running && state ? state : rest;
      if (running && state && flyer) {
        fly(s.effects, dt, clock);
        crane(s.effects, dt, clock);
        movePeople(s.effects, dt, clock);
        platform.wind = sock = sock === AS_USUAL ? SOCK[s.effects.sock] : turnTo(sock, SOCK[s.effects.sock], dt, 0.8);
      }
      if (seen.every(Boolean) && (seen[0].group.visible || running)) gear(s, dt);
    },
    anchor(part) {
      const p = PART_AT[part], e = state ? state.effects : rest.effects, heli = equipment.info(FLYER);
      if (Array.isArray(p)) return world(p);
      if (typeof p === 'string') { const [model, name] = p.split(':'), info = equipment.info(model); return info && info.anchors[name] ? world(info.anchors[name]) : null; }
      if (part === 'crane') return world([1.5 + 17 * cos(slew ?? 2.6), 30.5, -12.4 - 17 * sin(slew ?? 2.6)]);
      if (part === 'deck') return world(e.stray > 0 && led ? [led[6].p.pos.x, led[6].p.pos.y + 2, led[6].p.pos.z] : e.loose ? [LOOSE[0], DECK + 1.1, LOOSE[1]] : [PAD[0], DECK + 0.3, PAD[1]]);
      if (part === 'people') return world(passenger() || [15.3, ROOF + 2, 1.1]);
      if (!heli || !air.on) return null;
      return world(onFlyer({ heli: heli.anchors.rotor, sign: heli.anchors.beacon, wheels: heli.anchors.wheels.map((v, i) => (i === 2 ? v * SIDE[e.sock] : v)), tail: heli.anchors.tail }[part]));
    },
    view(part) {
      if (part && !VIEWS[part]) return null;
      const e = state ? state.effects : rest.effects, v = !part || part === 'heli' ? (e.heli > 3 ? LEAVES : COMES)[e.sock] : part === 'people' || part === 'tail' ? STANDS[e.sock] : VIEWS[part];
      return { ...v, pos: world(v.pos), target: world(v.target) };
    },
  };
}
