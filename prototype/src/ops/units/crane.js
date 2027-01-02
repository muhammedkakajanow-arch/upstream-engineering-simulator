// The mobile telescopic crane of the equipment yard (ROADMAP 1k), run from its superstructure cab: outrigger beams
// and jacks, slewing, raising and lowering the boom, telescoping, the hoist at a chosen speed, the hook, and a
// simplified load moment indicator. A load on the hook hangs under it, lands on what is below and cannot be moved
// through the ground or through the equipment of the yard. Pure logic for ../operate.js; the geometry is that of
// tools/blender/build_field_ops.py (fo_crane), the world below the hook comes from src/scene/fieldOps.js (groundAt).
//
// ILLUSTRATIVE (Class C): the capacity curve, the masses of the loads, the speeds and the sizes are chosen for a
// believable training response. They are no load chart, rating or data of any crane, and the safeguards are
// simplified: they show why a real crane has them, they are not those of any real limiter.
import { keysOf, round } from '../machine.js';
import { OP_DT } from '../operate.js';

/** Geometry of fo_crane (model frame: x to the front of the carrier, y up, origin on the ground under its middle). */
export const CRANE_GEO = {
  axis: -1.6, // m: x of the slewing axis
  deck: 1.95, // m: top of the slewing ring
  foot: [-1.1, 2.6], // boom foot pin in the turret frame [along the boom azimuth, from the slewing axis; above the deck]
  boom: 9.0, tele: 12.0, // m: boom length retracted (foot pin to head sheave), and what the two inner sections add
  head: 0.45, // m: the head sheave below the boom axis
  luffMax: 1.31, luffRest: 0.03, // rad: highest boom angle, the boom on its rest over the cab
  ropeMin: 1.2, ropeMax: 38, // m: hook block below the head sheave
  beams: [[3.1, 1.25, 3.4], [-4.7, 1.25, 3.4]], // outrigger beams: x, half width in, half width out
  jackLift: 0.12, // m the carrier rises on its jacks, in the last quarter of their stroke (the first three bring the pads down)
  padDrop: 0.3, // m from the pads of the retracted jacks down to the mats
  cab: [0.15, 1.42, -1.05], // operator's eye in the turret frame [from the axis, above the deck, left of the boom], facing along it
};
/** How far the jacks have lifted the carrier off its wheels (m), from their stroke 0..1. */
export const jackLiftOf = (j) => CRANE_GEO.jackLift * Math.max(0, (j - 0.75) / 0.25);
export const CRANE = {
  slew: 0.16, luff: 0.05, tele: 0.05, hoist: 0.7, beams: 0.35, jacks: 0.3, // rad/s, fraction/s, m/s
  speeds: [0.25, 0.5, 1], // hoist speed settings
  hookMass: 0.35, // t
  warnAt: 0.9, // share of the capacity where the indicator warns
};
/** Capacity in tonnes at a radius in metres, on outriggers: a simplified curve, not a load chart. */
export const capacity = (r, onOutriggers) => (onOutriggers ? Math.min(25, 90 / Math.max(3, r)) : 0);

/** Loads of the yard: lifting point `lift` m above the base, footprint half sizes, mass in tonnes. */
export const CRANE_LOADS = [
  { id: 'basket', mass: 1.6, lift: 2.6, top: 1.0, hx: 1.2, hz: 0.6 },
  { id: 'bundle', mass: 4.2, lift: 2.4, top: 0.75, hx: 3.1, hz: 0.35 },
  { id: 'tank', mass: 7.5, lift: 3.4, top: 2.2, hx: 1.25, hz: 1.0 },
];

export function craneMachine({ base = { x: 0, z: 0, yaw: 0 }, loads = [], groundAt = () => 0 } = {}) {
  const G = CRANE_GEO;
  const setUp = (s) => s.beams >= 1 && s.jacks >= 1;
  const resting = (s) => s.luff <= G.luffRest + 1e-3 && Math.abs(s.slew) < 0.01 && s.tele <= 1e-3;
  /** Hook, boom head, slewing axis in the world; radius from the axis. */
  function pose(s) {
    const c = Math.cos(base.yaw), n = Math.sin(base.yaw), lift = jackLiftOf(s.jacks);
    const ax = base.x + c * G.axis, az = base.z - n * G.axis;
    const L = G.boom + G.tele * s.tele;
    const reach = G.foot[0] + L * Math.cos(s.luff) + G.head * Math.sin(s.luff);
    const headY = lift + G.deck + G.foot[1] + L * Math.sin(s.luff) - G.head * Math.cos(s.luff);
    const az2 = base.yaw + s.slew;
    const hx = ax + Math.cos(az2) * reach, hz = az - Math.sin(az2) * reach;
    return { ax, az, reach, radius: Math.abs(reach), head: [hx, headY, hz], hook: [hx, headY - s.rope, hz], azimuth: az2, lift };
  }
  const loadOf = (s) => (s.hooked ? s.loads.find((l) => l.id === s.hooked) : null);
  /** Top of what stands at (x, z): the ground and the equipment of the yard, and the loads that stand there. */
  const inside = (l, x, z) => { const dx = x - l.x, dz = z - l.z, c = Math.cos(l.yaw), n = Math.sin(l.yaw); return Math.abs(dx * c - dz * n) <= l.hx && Math.abs(dx * n + dz * c) <= l.hz; };
  const solidTop = (s, x, z, skip) => { let top = groundAt(x, z); for (const o of s.loads) if (o.id !== skip && o.landed && inside(o, x, z)) top = Math.max(top, o.y + o.top); return top; };
  const floorUnder = (s, l, x, z) => {
    const c = Math.cos(l.yaw), n = Math.sin(l.yaw);
    let top = -Infinity;
    for (const [a, b] of [[0, 0], [1, 1], [1, -1], [-1, 1], [-1, -1], [1, 0], [-1, 0]]) top = Math.max(top, solidTop(s, x + c * a * l.hx + n * b * l.hz, z - n * a * l.hx + c * b * l.hz, l.id));
    return top;
  };
  const suspended = (s) => { const l = loadOf(s); return Boolean(l && !l.landed); };
  const weight = (s) => CRANE.hookMass + (suspended(s) ? loadOf(s).mass : 0);
  /** Would this boom motion take a load past the capacity? */
  const overloaded = (s) => weight(s) > capacity(pose(s).radius, setUp(s)) + 1e-9;
  /**
   * One motion of the boom or the hoist: applied, then checked. A hanging load that would go into the ground or
   * into equipment, a hook in the ground, a load beyond the capacity: the motion is taken back and named.
   */
  function move(s, f) {
    const keep = { slew: s.slew, luff: s.luff, tele: s.tele, rope: s.rope };
    f(s);
    const p = pose(s);
    const l = loadOf(s);
    let bad = null;
    if (l) {
      const base0 = p.hook[1] - l.lift, under = floorUnder(s, l, p.hook[0], p.hook[2]);
      if (l.landed) {
        if (base0 > l.y + 0.02) { // the slings come tight: it lifts off, if the crane can take it
          if (weight({ ...s, hooked: null }) + l.mass > capacity(p.radius, setUp(s)) + 1e-9) bad = 'overload';
          else { l.landed = false; Object.assign(l, { x: p.hook[0], z: p.hook[2], y: Math.max(under, base0) }); }
        } else if (base0 < l.y - 0.6) bad = 'slack'; // no more than a little slack in the slings
        else if (Math.hypot(p.hook[0] - l.x, p.hook[2] - l.z) > 0.8) bad = 'side_pull';
      } else if (base0 < under - 1e-3) {
        if (s.rope > keep.rope && s.slew === keep.slew && s.luff === keep.luff && s.tele === keep.tele) { l.landed = true; l.y = under; Object.assign(l, { x: p.hook[0], z: p.hook[2] }); } // set down
        else bad = 'blocked';
      } else {
        l.yaw += s.slew - keep.slew;
        Object.assign(l, { x: p.hook[0], y: base0, z: p.hook[2] });
      }
    } else if (p.hook[1] < solidTop(s, p.hook[0], p.hook[2], null) + 0.25) bad = 'hook_low';
    if (!bad && suspended(s) && overloaded(s) && (s.luff < keep.luff || s.tele > keep.tele)) bad = 'overload';
    if (bad) { Object.assign(s, keep); if (l && !l.landed) { const q = pose(s); Object.assign(l, { x: q.hook[0], z: q.hook[2], y: q.hook[1] - l.lift }); } s.blocked = bad; return bad; }
    s.blocked = null;
    return null;
  }
  const needBoom = (s) => (s.estop ? 'estop' : !s.engine ? 'engine_off' : !setUp(s) ? 'outriggers' : null);
  const boom = (f) => ({ when: (s) => needBoom(s), do: (s) => move(s, f) });
  const dt = OP_DT; // a held lever moves this much per fixed step
  return {
    id: 'crane',
    initial: {
      engine: false, beams: 0, jacks: 0, slew: 0, luff: G.luffRest, tele: 0, rope: 3.0, speed: 1, hooked: null, blocked: null, estop: false,
      loads: loads.map((l) => ({ ...l, landed: true })),
    },
    commands: {
      engine: { when: (s) => (s.estop ? 'estop' : null), do: (s) => { s.engine = !s.engine; } },
      beamsOut: { when: (s) => (!s.engine ? 'engine_off' : s.beams >= 1 ? 'limit' : null), do: (s) => { s.beams = Math.min(1, s.beams + CRANE.beams * dt); } },
      beamsIn: { when: (s) => (!s.engine ? 'engine_off' : s.jacks > 0 ? 'jacks_down' : s.beams <= 0 ? 'limit' : null), do: (s) => { s.beams = Math.max(0, s.beams - CRANE.beams * dt); } },
      jacksDown: { when: (s) => (!s.engine ? 'engine_off' : s.beams < 1 ? 'beams_in' : s.jacks >= 1 ? 'limit' : null), do: (s) => { s.jacks = Math.min(1, s.jacks + CRANE.jacks * dt); } },
      jacksUp: { when: (s) => (!s.engine ? 'engine_off' : !resting(s) ? 'boom_up' : s.hooked ? 'load_on_hook' : s.jacks <= 0 ? 'limit' : null), do: (s) => { s.jacks = Math.max(0, s.jacks - CRANE.jacks * dt); } },
      slewLeft: boom((s) => { s.slew += CRANE.slew * dt; }),
      slewRight: boom((s) => { s.slew -= CRANE.slew * dt; }),
      boomUp: { when: (s) => needBoom(s) || (s.luff >= G.luffMax ? 'limit' : null), do: (s) => move(s, (t) => { t.luff = Math.min(G.luffMax, t.luff + CRANE.luff * dt); }) },
      boomDown: {
        when: (s) => needBoom(s) || (s.luff <= (Math.abs(s.slew) < 0.01 && s.tele <= 1e-3 ? G.luffRest : 0.12) ? 'limit' : null),
        do: (s) => move(s, (t) => { t.luff = Math.max(Math.abs(t.slew) < 0.01 && t.tele <= 1e-3 ? G.luffRest : 0.12, t.luff - CRANE.luff * dt); }),
      },
      teleOut: { when: (s) => needBoom(s) || (s.tele >= 1 ? 'limit' : s.luff < 0.12 ? 'boom_low' : null), do: (s) => move(s, (t) => { t.tele = Math.min(1, t.tele + CRANE.tele * dt); }) },
      teleIn: { when: (s) => needBoom(s) || (s.tele <= 0 ? 'limit' : null), do: (s) => move(s, (t) => { t.tele = Math.max(0, t.tele - CRANE.tele * dt); }) },
      hoistUp: { when: (s) => needBoom(s) || (s.rope <= G.ropeMin ? 'limit' : null), do: (s) => move(s, (t) => { t.rope = Math.max(G.ropeMin, t.rope - CRANE.hoist * CRANE.speeds[t.speed] * dt); }) },
      hoistDown: { when: (s) => needBoom(s) || (s.rope >= G.ropeMax ? 'limit' : null), do: (s) => move(s, (t) => { t.rope = Math.min(G.ropeMax, t.rope + CRANE.hoist * CRANE.speeds[t.speed] * dt); }) },
      speed: { do: (s) => { s.speed = (s.speed + 1) % CRANE.speeds.length; } },
      hook: {
        when: (s) => {
          if (s.estop) return 'estop';
          const l = loadOf(s);
          if (l) return l.landed ? null : 'load_hanging';
          return nearestLoad(s) ? null : 'no_load';
        },
        do: (s) => { if (s.hooked) s.hooked = null; else s.hooked = nearestLoad(s).id; },
      },
      estop: { do: (s) => { s.estop = true; } },
      reset: { when: (s) => (!s.estop ? 'not_stopped' : null), do: (s) => { s.estop = false; } },
      release: { do: () => {} },
      settle: { do: () => {} },
    },
    step(s) { void s; }, // nothing moves unless a lever is held: the crane holds where it is
    view(s) {
      const p = pose(s), l = loadOf(s), cap = capacity(p.radius, setUp(s)), w = weight(s), util = cap > 0 ? w / cap : suspended(s) ? Infinity : 0;
      return {
        engine: s.engine, beams: s.beams, jacks: s.jacks, setUp: setUp(s), slew: s.slew, luff: s.luff, tele: s.tele, rope: s.rope,
        speed: CRANE.speeds[s.speed], hooked: s.hooked, suspended: suspended(s), blocked: s.blocked, estop: s.estop,
        hook: p.hook, head: p.head, axis: [p.ax, p.lift + G.deck, p.az], azimuth: p.azimuth, lift: p.lift,
        radius: round(p.radius, 1), hookHeight: round(p.hook[1], 1), boomAngle: round((s.luff * 180) / Math.PI), boomLength: round(G.boom + G.tele * s.tele, 1),
        capacity: round(cap, 1), weight: round(w, 2), utilisation: util === Infinity ? 999 : round(util * 100),
        loads: s.loads.map((x) => ({ id: x.id, x: x.x, y: x.y, z: x.z, yaw: x.yaw, landed: x.landed })),
        near: l ? null : (nearestLoad(s) || {}).id || null,
      };
    },
  };
  function nearestLoad(s) {
    const p = pose(s);
    let best = null, bd = 0.7;
    for (const l of s.loads) {
      const d = Math.hypot(p.hook[0] - l.x, p.hook[1] - (l.y + l.lift), p.hook[2] - l.z);
      if (d < bd) { bd = d; best = l; }
    }
    return best;
  }
}

export function craneUnit(world) {
  const machine = craneMachine(world);
  return {
    id: 'crane',
    machine,
    estop: 'estop', reset: 'reset', release: 'release',
    busy: () => false, // the state is 'operating' while a lever is held: see ../operate.js (held)
    controls: [
      { id: 'engine', cmd: 'engine', kind: 'toggle', group: 'power', on: (s) => s.engine, key: 'KeyP' },
      { id: 'beamsOut', cmd: 'beamsOut', kind: 'hold', group: 'outriggers', key: 'KeyO' },
      { id: 'beamsIn', cmd: 'beamsIn', kind: 'hold', group: 'outriggers', key: 'KeyI' },
      { id: 'jacksDown', cmd: 'jacksDown', kind: 'hold', group: 'outriggers', key: 'KeyK' },
      { id: 'jacksUp', cmd: 'jacksUp', kind: 'hold', group: 'outriggers', key: 'KeyJ' },
      { id: 'slewLeft', cmd: 'slewLeft', kind: 'hold', group: 'slew', key: 'KeyA' },
      { id: 'slewRight', cmd: 'slewRight', kind: 'hold', group: 'slew', key: 'KeyD' },
      { id: 'boomUp', cmd: 'boomUp', kind: 'hold', group: 'boom', key: 'KeyW' },
      { id: 'boomDown', cmd: 'boomDown', kind: 'hold', group: 'boom', key: 'KeyS' },
      { id: 'teleOut', cmd: 'teleOut', kind: 'hold', group: 'tele', key: 'KeyE' },
      { id: 'teleIn', cmd: 'teleIn', kind: 'hold', group: 'tele', key: 'KeyQ' },
      { id: 'hoistUp', cmd: 'hoistUp', kind: 'hold', group: 'hoist', key: 'KeyR' },
      { id: 'hoistDown', cmd: 'hoistDown', kind: 'hold', group: 'hoist', key: 'KeyF' },
      { id: 'speed', cmd: 'speed', kind: 'button', group: 'hoist', key: 'KeyC' },
      { id: 'hook', cmd: 'hook', kind: 'toggle', group: 'hook', on: (s) => Boolean(s.hooked), key: 'KeyH' },
      { id: 'estop', cmd: 'estop', kind: 'button', group: 'safety', danger: true, key: 'KeyX' },
      { id: 'reset', cmd: 'reset', kind: 'button', group: 'safety', key: 'KeyZ' },
    ],
    gauges: [
      { id: 'radius', of: (v) => v.radius, unit: 'm' },
      { id: 'boomAngle', of: (v) => v.boomAngle, unit: 'deg' },
      { id: 'boomLength', of: (v) => v.boomLength, unit: 'm' },
      { id: 'hookHeight', of: (v) => v.hookHeight, unit: 'm' },
      { id: 'weight', of: (v) => v.weight, unit: 't' },
      { id: 'capacity', of: (v) => v.capacity, unit: 't', warn: (v) => !v.setUp },
      { id: 'utilisation', of: (v) => v.utilisation, unit: 'pct', max: 100, warn: (v) => v.utilisation >= CRANE.warnAt * 100 },
      { id: 'speed', of: (v) => v.speed * 100, unit: 'pct' },
    ],
    warnings: (v) => keysOf([
      ['estop', v.estop], ['outriggers', v.engine && !v.setUp], ['overload', v.blocked === 'overload' || v.utilisation > 100],
      ['near_limit', v.utilisation >= CRANE.warnAt * 100 && v.utilisation <= 100], ['blocked', v.blocked === 'blocked'], ['hook_low', v.blocked === 'hook_low'],
      ['slack', v.blocked === 'slack'], ['side_pull', v.blocked === 'side_pull'], ['can_hook', Boolean(v.near)],
    ]),
    steps: [
      { id: 'engine', done: (s) => s.engine },
      { id: 'beams', done: (s) => s.beams >= 1 },
      { id: 'jacks', done: (s) => s.jacks >= 1 },
      { id: 'boom', done: (s) => s.luff > 0.3 },
      { id: 'hook', done: (s) => Boolean(s.hooked) },
      { id: 'lift', done: (s) => s.loads.some((l) => l.id === s.hooked && !l.landed && l.y > 0.5) },
      { id: 'land', done: (s) => s.loads.some((l) => l.id === s.hooked && l.landed) },
      { id: 'free', done: (s) => !s.hooked },
    ],
  };
}
