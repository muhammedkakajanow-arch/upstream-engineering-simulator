// What moves at the mixing hopper in its lesson (ROADMAP 1h.7g): powder and mud in the cone, the sack on its way from the
// table to the opening and the person who carries it, dust, water, the jet of the sample tap. It only reads the effects of
// the lesson (src/ops/modules/hopper.js). ILLUSTRATIVE (Class C): shapes that can be told apart, no measured flow.
import * as THREE from 'three';
import { turnTo } from '../people/acts.js';

const PI = Math.PI, { min, max, cos, sin } = Math;
const ease = (from, to, dt, rate) => from + (to - from) * (1 - Math.exp(-rate * dt));
const clamp = (x) => max(0, min(1, x)), smooth = (x) => { const t = clamp(x); return t * t * (3 - 2 * t); };
/** Middle of the hopper; its inside: the hole, where the cone begins and ends, the rim. */
export const HOPPER = { x: -27.6, z: 13.6, low: 0.702, high: 1.142, rim: 1.41, throat: 0.14, wide: 0.536 };
/** Height of the powder for a share of the cone 0..1, and how wide the hopper is inside at a height. */
export const powderAt = (share) => HOPPER.low + 0.42 * clamp(share) ** 0.42;
export const insideAt = (y) => (y >= HOPPER.high ? HOPPER.wide : HOPPER.throat + (HOPPER.wide - HOPPER.throat) * clamp((y - HOPPER.low) / (HOPPER.high - HOPPER.low)));
/** Height at which something that falls this far from the middle meets the wall of the cone. */
export const wallAt = (r) => HOPPER.low + (HOPPER.high - HOPPER.low) * clamp((r - HOPPER.throat) / (HOPPER.wide - HOPPER.throat));
const liquidAt = (up) => 0.67 + (HOPPER.rim + 0.008 - 0.67) * clamp(up);
const BARITE = new THREE.Color(0xb4aa9c), CLAY = new THREE.Color(0xc9b182), MUD = 0x6b4a2f, WATER = 0x9fb7bd;
/** The next sack of each powder on the table, over the opening, and turned so that its mouth hangs into the hopper. */
export const SACK_FROM = { barite: [-26.83, 1.348, 13.89], clay: [-26.46, 1.348, 13.89] };
const OVER = [-27.36, 1.60, 14.21], TILT = 0.62, FEET = 14.68, REST = -26.82, POURER = 'crew-helper', RETURNS = 0.9; // s until the next sack lies there

/** Way of a sack: t seconds since it was taken; before, pour, away: how long its parts take. { at, tilt 0..1, full 1..0, feet: x of who carries it } or null. */
export function sackAt(kind, t, { before, pour, away }) {
  if (!SACK_FROM[kind] || t < 0 || t > before + pour + away) return null;
  const from = SACK_FROM[kind], up = smooth(t / (0.42 * before)), over = smooth((t - 0.3 * before) / (0.62 * before)), tilt = smooth((t - 0.8 * before) / (0.32 * before)), gone = smooth((t - before - pour) / away);
  const at = [from[0] + (OVER[0] - from[0]) * over, from[1] + 0.27 * up * (1 - over) + (OVER[1] - from[1]) * over - 0.62 * gone, from[2] + 0.13 * up * (1 - over) + (OVER[2] - from[2]) * over + 0.26 * gone];
  return { at, tilt: tilt * (1 - gone), full: 1 - 0.78 * smooth((t - before) / pour), feet: t < 0.3 * before ? REST + (from[0] - 0.02 - REST) * smooth(t / (0.25 * before)) : from[0] - 0.02 + (OVER[0] + 0.03 - from[0]) * over + (REST - OVER[0]) * gone, pours: t >= before && t <= before + pour * 0.96 };
}

/** A round surface, 1 m in radius and 1 m high in the middle, so that scale.y makes it a heap or a hollow. */
function mound() {
  const g = new THREE.CircleGeometry(1, 26, 0, PI * 2).rotateX(-PI / 2), rings = 4, p = [], idx = [], n = 26;
  p.push(0, 1, 0);
  for (let r = 1; r <= rings; r++) for (let k = 0; k < n; k++) { const a = (k / n) * PI * 2, q = r / rings; p.push(q * cos(a), (1 - q) ** 1.3, q * sin(a)); }
  for (let k = 0; k < n; k++) idx.push(0, 1 + ((k + 1) % n), 1 + k);
  for (let r = 1; r < rings; r++) for (let k = 0; k < n; k++) { const a = 1 + (r - 1) * n + k, b = 1 + (r - 1) * n + ((k + 1) % n); idx.push(a, b, a + n, b, b + n, a + n); }
  g.dispose();
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  out.setIndex(idx);
  out.computeVertexNormals();
  return out;
}

/** crew: { people, company } while somebody of the crew pours, null while the player does it with the own hands; walker: () => the player on foot, or null; eyes: () => how far down the player looks at the sack, or null when seen from behind. */
export function createHopperLesson({ equipment, parent, crew, walker = () => null, eyes = () => null }) {
  const group = new THREE.Group(), made = [], v = new THREE.Vector3(), q = new THREE.Quaternion(), e = new THREE.Euler(), m4 = new THREE.Matrix4(), sc = new THREE.Vector3();
  group.name = 'hopper';
  const mesh = (geometry, color, more = {}) => { const m = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color, roughness: 0.95, ...more })); m.visible = false; made.push(m); group.add(m); return m; };
  const soft = { transparent: true, depthWrite: false, side: THREE.DoubleSide }, { x: hx, z: hz } = HOPPER;
  const powder = mesh(mound(), 0xffffff, { side: THREE.DoubleSide }), liquid = mesh(new THREE.CircleGeometry(1, 28).rotateX(-PI / 2), MUD, { roughness: 0.16, metalness: 0 });
  const pouring = mesh(new THREE.CylinderGeometry(0.055, 0.085, 1, 9, 1, true).translate(0, -0.5, 0), 0xffffff, { side: THREE.DoubleSide }), water = mesh(new THREE.CylinderGeometry(0.019, 0.026, 1, 8, 1, true).translate(0, -0.5, 0), WATER, { ...soft, opacity: 0.6, roughness: 0.1 });
  // over the front rim, down the collar and the cone, into a puddle
  const film = mesh(new THREE.CylinderGeometry(0.579, 0.565, 0.29, 20, 1, true, -0.95, 1.9), MUD, { ...soft, opacity: 0.94, roughness: 0.16 }), fall = mesh(new THREE.CylinderGeometry(0.55, 0.5, 1.12, 14, 1, true, -0.55, 1.1), MUD, { ...soft, opacity: 0.8, roughness: 0.16 }), puddle = mesh(new THREE.CircleGeometry(1, 24).rotateX(-PI / 2), MUD, { transparent: true, opacity: 0.92, roughness: 0.12, depthWrite: false });
  const tap = mesh(new THREE.CylinderGeometry(0.008, 0.010, 0.13, 7), MUD, { roughness: 0.2 });
  film.position.set(hx, 1.27, hz); fall.position.set(hx, 0.56, hz); puddle.position.set(hx + 0.02, 0.022, hz + 0.62); tap.position.set(-26.36, 1.17, 15.06);
  const N = 14, dust = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ color: 0xd8cfbe, transparent: true, opacity: 0.1, depthWrite: false, roughness: 1 }), N);
  dust.frustumCulled = false;
  dust.count = 0;
  made.push(dust);
  group.add(dust);
  parent.add(group);
  const s = { dip: 0, share: 0, up: 0, over: 0, puddle: 0, dust: 0, still: { barite: 9, clay: 9 }, kind: null, t: 0 }, puffs = Array.from({ length: N }, (_, i) => ({ t: i / N, a: i * 2.4, r: 0.1 + ((i * 37) % 10) / 26 }));
  let led = null, work = null;

  function lead() {
    const p = crew && crew.people && crew.people.find((x) => x.id === POURER);
    if (!p) return;
    led = { p, pos: p.pos.clone(), yaw: p.yaw, anim: p.anim, route: p.route, stay: p.stay, duty: p.duty, go: p.go, hold: p.hold, x: REST };
    if (crew.company) crew.company.away = true;
    Object.assign(p, { led: 'foot', route: null, stay: false, duty: null, go: 0, hold: null, anim: 'idle', yaw: PI });
    p.pos.set(REST, 0, FEET);
  }
  function release() {
    if (!led) return;
    const { p, pos, yaw, anim, route, stay, duty, go, hold } = led;
    p.pos.copy(pos);
    Object.assign(p, { led: null, yaw, anim, route, stay, duty, go, hold });
    if (crew.company) crew.company.away = false;
    led = null;
  }
  /** Both hands at the sides of the sack, the left one first, in the world. */
  const grips = ({ at, tilt }) => { const a = tilt * TILT; return [1, -1].map((side) => ({ at: [at[0] - side * 0.165, at[1] - 0.03 + 0.06 * sin(a), at[2] + 0.07 * cos(a)], dir: [side * 0.25, -0.15 - 0.4 * sin(a), -0.95], thumb: [0, 1, 0], grip: 0.45 })); };
  /** The same, seen from the person: x to the left hand, z ahead. */
  function local(p, list) {
    const c = cos(p.yaw), n = sin(p.yaw), k = p.size || 1, turn = ([x, y, z]) => [x * c - z * n, y, x * n + z * c];
    return list.map((h) => ({ ...h, at: turn(h.at.map((v, i) => (v - p.pos.getComponent(i)) / k)), dir: turn(h.dir) }));
  }
  const inHands = (w) => Boolean(w && s.t > 0.18 && w.at[1] > 1.0);
  function person(w, dt, clock) {
    const { p } = led, x = w ? w.feet : REST, step = x - led.x;
    led.x = x;
    p.pos.set(x, 0, FEET - 0.05 * (w ? w.tilt : 0));
    p.yaw = turnTo(p.yaw, PI + (w ? 0.32 * clamp((-27.0 - x) / 0.35) : 0.12), dt, 5);
    const walks = Math.abs(step) > 0.12 * dt;
    if (walks) p.dist += Math.abs(step);
    p.anim = 'idle';
    p.hold = inHands(w) ? { both: true, hands: local(p, grips(w)) } : null;
    p.duty = p.hold ? { kind: 'watch', look: [hx, 1.2, hz + 0.1] } : { kind: 'act', name: 'wait', t: clock };
  }
  /** On foot it is the player who carries it: some steps along the table, both hands at the sack, the eyes on the opening. */
  function own(w, dt) {
    const me = walker();
    work = me && inHands(w) ? { pose: 'loadBoth', hands: grips(w), look: null, yaw: PI, moves: true } : null;
    if (!me || !w || Math.hypot(me.x - w.feet, me.z - FEET) > 1.4) return;
    me.x = ease(me.x, w.feet, dt, 7);
    me.z = ease(me.z, FEET + 0.08, dt, 7); // the sack is not to lie before the eyes
    const down = eyes();
    if (!work || down === null) return;
    me.yaw = turnTo(me.yaw, 0.18 * w.tilt, dt, 2);
    me.pitch = ease(me.pitch, down, dt, 5);
  }
  /** The sack that is under way; the ones on the table lie still. */
  function sacks(fx, dt) {
    const place = equipment.place('mixing_hopper#0'), w = fx.sack === 'none' ? null : sackAt(fx.sack, s.t, fx);
    if (place) for (const kind of ['barite', 'clay']) {
      const mine = w && fx.sack === kind;
      s.still[kind] = mine ? 0 : s.still[kind] + dt;
      for (const o of place.moves['sack_' + kind].objs) {
        o.obj.visible = mine ? w.at[1] > 1.02 : s.still[kind] > RETURNS;
        if (mine) { o.obj.position.fromArray(w.at); o.obj.quaternion.setFromEuler(e.set(-TILT * w.tilt, 0, 0)).multiply(q.copy(o.quat)); o.obj.scale.set(1 + 0.08 * (1 - w.full), max(0.2, w.full), 1); } else { o.obj.position.copy(o.pos); o.obj.quaternion.copy(o.quat); o.obj.scale.setScalar(1); }
      }
    }
    return w;
  }

  lead();
  return {
    group,
    get led() { return led && led.p; },
    /** What the player's own figure does while a sack is in its hands (./ownFigure.js), or null. */
    get work() { return work; },
    /** Every frame. fx, moves: of the lesson. */
    update(moves, fx, dt, clock) {
      // the model counts in tenths of a second: its time leads, the picture runs in between
      if (fx.sack !== s.kind || Math.abs(fx.time - s.t) > 0.25) { s.kind = fx.sack; s.t = fx.time; } else s.t = min(s.t + dt, fx.time + 0.1);
      const w = sacks(fx, dt), share = fx.barite + fx.clay, tone = share > 0.001 ? clamp(fx.clay / share) : s.tone || 0;
      s.tone = tone;
      if (led) person(w, dt, clock); else own(w, dt);
      s.share = ease(s.share, share, dt, 5);
      s.dip = ease(s.dip, w && w.pours ? 0.10 : fx.sinks ? -0.20 : fx.hangs ? 0.03 : 0.02, dt, 2.2);
      const y = powderAt(s.share);
      powder.visible = s.share > 0.004;
      powder.position.set(hx, y - (s.dip < 0 ? s.dip * 0.25 : 0), hz);
      powder.scale.set(insideAt(y), max(-0.8 * (y - HOPPER.low) - 0.004, s.dip), insideAt(y));
      powder.material.color.copy(BARITE).lerp(CLAY, tone);
      s.up = ease(s.up, min(1, fx.up), dt, 5);
      const top = liquidAt(s.up);
      liquid.visible = s.up > 0.02;
      liquid.position.set(hx, top + 0.004 * sin(clock * 5), hz);
      liquid.scale.setScalar(top > HOPPER.rim - 0.02 ? 0.572 : insideAt(top)); // brim-full it lies over the rim
      s.over = ease(s.over, fx.over, dt, 4);
      film.visible = fall.visible = s.over > 0.03;
      film.material.opacity = 0.94 * min(1, s.over * 1.5);
      fall.material.opacity = 0.75 * s.over;
      s.puddle = fx.over ? min(1, s.puddle + dt * 0.12) : max(0, s.puddle - dt * 0.004);
      puddle.visible = s.puddle > 0.01;
      puddle.scale.set(0.25 + 0.75 * s.puddle, 1, 0.12 + 0.42 * s.puddle);
      // powder out of the mouth of the sack, dust above it
      pouring.visible = Boolean(w && w.pours);
      if (pouring.visible) {
        const a = TILT * w.tilt, mouth = [w.at[0], w.at[1] - 0.29 * sin(a), w.at[2] - 0.29 * cos(a)];
        pouring.position.fromArray(mouth);
        pouring.scale.set(1 + 0.12 * sin(clock * 23), max(0.05, mouth[1] - max(y, liquid.visible ? top : 0, wallAt(Math.hypot(mouth[0] - hx, mouth[2] - hz) + 0.085))), 1 + 0.12 * sin(clock * 19 + 1));
        pouring.material.color.copy(fx.sack === 'clay' ? CLAY : BARITE);
      }
      s.dust = ease(s.dust, w && w.pours ? 1 : 0, dt, w && w.pours ? 3 : 0.8);
      dust.count = s.dust > 0.03 ? N : 0;
      for (let i = 0; i < dust.count; i++) {
        const p = puffs[i];
        p.t += dt * 0.32;
        if (p.t > 1) { p.t -= 1; p.a += 2.1; }
        const size = (0.05 + 0.24 * p.t) * s.dust * (p.t < 0.75 ? 1 : (1 - p.t) * 4);
        m4.compose(v.set(hx + p.r * cos(p.a) - 0.3 * p.t, 1.2 + 0.62 * p.t, hz + 0.1 + p.r * sin(p.a)), q.identity(), sc.setScalar(max(0.001, size)));
        dust.setMatrixAt(i, m4);
      }
      if (dust.count) dust.instanceMatrix.needsUpdate = true;
      water.visible = moves.water > 0.4;
      if (water.visible) { water.position.set(hx - 0.33, 1.32, hz + 0.20); water.scale.set(1, max(0.05, 1.32 - (liquid.visible ? top : 0.98)), 1); }
      tap.visible = moves.cup > 0.5;
    },
    dispose() {
      release();
      const place = equipment.place('mixing_hopper#0');
      if (place) for (const kind of ['barite', 'clay']) for (const o of place.moves['sack_' + kind].objs) { o.obj.visible = true; o.obj.position.copy(o.pos); o.obj.quaternion.copy(o.quat); o.obj.scale.setScalar(1); }
      group.removeFromParent();
      for (const m of made) { m.geometry.dispose(); m.material.dispose(); if (m.dispose) m.dispose(); }
    },
  };
}
