// The mobile workover rig (well servicing unit, агрегат КРС) at a producing well (ROADMAP 1k), run from its
// operator's station at the rear of the carrier: jacks, raising the mast and extending its top section, the
// drawworks with its brake, the traveling block on the hoisting line, the elevator, the slips, breaking out a joint of
// tubing and laying it down on the rack. Pure logic for ../operate.js; the geometry is that of
// tools/blender/build_field_ops.py (fo_workover).
//
// ILLUSTRATIVE (Class C): every number below is chosen for a believable training response. None is a rating, a load,
// a limit or a dimension of any rig, tubing or well, and the order of the steps is a simplified teaching order, not a
// well servicing procedure. Well control during the job is shown by the stack on the wellhead, not simulated.
import { keysOf, round } from '../machine.js';
import { OP_DT } from '../operate.js';

/** Geometry of fo_workover (model frame: x to the front of the carrier, y up, origin on the ground at the rear). */
export const WORKOVER_GEO = {
  pivot: [0.55, 2.9], // mast foot pin [x, y]: high enough that the lying mast clears the cab and the power unit
  raised: 1.632, // rad from lying forward on the carrier to raised: past vertical, leaning back over the well
  lower: 10.85, upper: 8.0, // m: from the pin to the crown sheaves with the top section in, and the travel of the top section
  hang: 0.32, // m: the block line hangs this far behind the mast axis (towards the well)
  floor: 2.6, // m: the working floor over the well control stack
  latch: 0.75, // m above the floor: the elevator latches a coupling there
  blockLen: 3.2, // m from the crown sheaves down to the elevator when the block is at the top
  jackLift: 0.1, // m the carrier rises on its rear jacks, in the last quarter of their stroke
  padDrop: 0.34, // m from the pads of the retracted jacks down to the ground
  joint: 9.5, // m: one joint of tubing
  station: [0.55, 4.28, -1.95], // operator's eye on the platform at the rear left: beside the floor, looking at the well
};
/** How far the jacks have lifted the rear of the carrier (m), from their stroke 0..1. */
export const jackLiftOf = (j) => WORKOVER_GEO.jackLift * Math.max(0, (j - 0.75) / 0.25);
export const WORKOVER = {
  jacks: 0.3, mast: 0.045, ext: 0.06, // fraction per second
  hoist: [0.3, 0.6, 1.1], // m/s of the block at the three speed settings
  block: 8, // kN: traveling block, hook and elevator
  perM: 0.11, // kN per metre of the string in the well (tubing with the pump and its cable, buoyed)
  string: 1150, // m of string in the well at the start
};

/** The crown hang point of the raised mast [x, y] in the model frame, for an extension e (0..1). */
export function crownAt(angle, e, G = WORKOVER_GEO) {
  const L = G.lower + G.upper * e, c = Math.cos(angle), s = Math.sin(angle);
  return [G.pivot[0] + L * c - G.hang * s, G.pivot[1] + L * s + G.hang * c];
}

const tol = 0.2;
export const LATCH_TOL = 0.4; // m: how near the coupling the elevator has to be to latch it
export const workoverMachine = {
  id: 'workover',
  initial: {
    engine: false, jacks: 0, mast: 0, mastLock: false, ext: 0, extLock: false, brake: true, speed: 1, block: null, elevator: false, slips: true,
    pos: 0, joint: 'made', laid: 0, string: WORKOVER.string, estop: false, blocked: null,
  },
  commands: {
    engine: { when: (s) => (s.estop ? 'estop' : s.engine && !s.brake ? 'brake_off' : null), do: (s) => { s.engine = !s.engine; } },
    jacksDown: { when: (s) => (!s.engine ? 'engine_off' : s.jacks >= 1 ? 'limit' : null), do: (s) => { s.jacks = Math.min(1, s.jacks + WORKOVER.jacks * OP_DT); } },
    jacksUp: { when: (s) => (!s.engine ? 'engine_off' : s.mast > 0 ? 'mast_up' : s.jacks <= 0 ? 'limit' : null), do: (s) => { s.jacks = Math.max(0, s.jacks - WORKOVER.jacks * OP_DT); } },
    mastUp: { when: (s) => mastFree(s) || (s.mast >= 1 ? 'limit' : null), do: (s) => { s.mast = Math.min(1, s.mast + WORKOVER.mast * OP_DT); } },
    mastDown: { when: (s) => mastFree(s) || (s.mast <= 0 ? 'limit' : null), do: (s) => { s.mast = Math.max(0, s.mast - WORKOVER.mast * OP_DT); } },
    mastLock: {
      when: (s) => (s.estop ? 'estop' : s.mastLock ? (s.ext > 0 ? 'extended' : null) : s.mast < 1 ? 'not_raised' : null),
      do: (s) => { s.mastLock = !s.mastLock; },
    },
    extend: { when: (s) => extFree(s) || (s.ext >= 1 ? 'limit' : null), do: (s) => { s.ext = Math.min(1, s.ext + WORKOVER.ext * OP_DT); } },
    retract: { when: (s) => extFree(s) || (s.ext <= 0 ? 'limit' : null), do: (s) => { s.ext = Math.max(0, s.ext - WORKOVER.ext * OP_DT); } },
    extLock: {
      when: (s) => (s.estop ? 'estop' : s.extLock ? (s.elevator || s.block > lowBlock() + 1 ? 'block_high' : null) : s.ext < 1 ? 'not_extended' : null),
      do: (s) => { s.extLock = !s.extLock; if (s.extLock && s.block === null) s.block = lowBlock(); },
    },
    brake: {
      when: (s) => (s.estop ? 'estop' : s.brake ? (!s.engine ? 'engine_off' : !(s.mastLock && s.extLock) ? 'mast_not_ready' : null) : null),
      do: (s) => { s.brake = !s.brake; },
    },
    speed: { do: (s) => { s.speed = (s.speed + 1) % WORKOVER.hoist.length; } },
    hoist: { when: (s) => hoistFree(s) || (s.block >= topBlock() - 1e-3 ? 'crown' : null), do: (s) => hoist(s, 1) },
    lower: { when: (s) => hoistFree(s) || (s.block <= lowBlock() + 1e-3 ? 'floor' : s.elevator && !s.slips && s.pos <= 0 ? 'string_down' : s.elevator && s.slips && s.joint !== 'free' && s.block <= latchY() + s.pos + 1e-3 ? 'on_slips' : null), do: (s) => hoist(s, -1) },
    elevator: {
      when: (s) => {
        if (s.estop) return 'estop';
        if (s.block === null) return 'mast_not_ready';
        if (!s.elevator) return Math.abs(s.block - latchY()) > LATCH_TOL ? 'not_at_coupling' : s.joint !== 'made' ? 'no_coupling' : null;
        return !s.slips ? 'string_on_elevator' : s.joint === 'free' ? 'joint_on_elevator' : null;
      },
      do: (s) => { s.elevator = !s.elevator; if (s.elevator) s.block = latchY(); },
    },
    slips: {
      when: (s) => {
        if (s.estop) return 'estop';
        if (s.slips) return !s.elevator ? 'no_elevator' : s.joint !== 'made' ? 'no_coupling' : null;
        return Math.abs(s.pos - WORKOVER_GEO.joint) > tol && Math.abs(s.pos) > tol ? 'no_coupling' : null;
      },
      do: (s) => { s.slips = !s.slips; if (s.slips && Math.abs(s.pos - WORKOVER_GEO.joint) <= tol) { s.pos = WORKOVER_GEO.joint; s.block = latchY() + s.pos; } },
    },
    breakOut: {
      when: (s) => (s.estop ? 'estop' : !s.slips || !s.elevator ? 'not_held' : s.joint !== 'made' || Math.abs(s.pos - WORKOVER_GEO.joint) > tol ? 'no_joint' : null),
      do: (s) => { s.joint = 'free'; },
    },
    layDown: {
      when: (s) => (s.estop ? 'estop' : s.joint !== 'free' ? 'no_joint' : null),
      do: (s) => { s.laid += 1; s.string = Math.max(0, s.string - WORKOVER_GEO.joint); s.joint = 'made'; s.elevator = false; s.pos = 0; },
    },
    estop: { do: (s) => { s.estop = true; s.brake = true; } },
    reset: { when: (s) => (!s.estop ? 'not_stopped' : null), do: (s) => { s.estop = false; } },
    release: { do: () => {} },
  },
  step(s) { void s; }, // nothing moves unless a lever is held
  view(s) {
    const G = WORKOVER_GEO, angle = G.raised * s.mast, crown = crownAt(angle, s.ext);
    const onHook = s.elevator && (!s.slips || s.joint === 'free');
    const stringLoad = s.elevator && !s.slips ? WORKOVER.perM * s.string : 0;
    const jointLoad = s.joint === 'free' ? WORKOVER.perM * G.joint : 0;
    return {
      engine: s.engine, jacks: s.jacks, lift: jackLiftOf(s.jacks), mast: s.mast, angle, mastDeg: round((angle * 180) / Math.PI), mastLock: s.mastLock, ext: s.ext, extLock: s.extLock,
      brake: s.brake, speed: WORKOVER.hoist[s.speed], crown, block: s.block, blockHeight: s.block === null ? null : round(s.block - G.floor, 2),
      elevator: s.elevator, slips: s.slips, pos: s.pos, joint: s.joint, laid: s.laid, string: round(s.string, 1), onHook,
      hookLoad: round(WORKOVER.block + stringLoad + jointLoad, 1), estop: s.estop, blocked: s.blocked,
    };
  },
};
function lowBlock() { return WORKOVER_GEO.floor + 0.45; }
function latchY() { return WORKOVER_GEO.floor + WORKOVER_GEO.latch; }
function topBlock() { const G = WORKOVER_GEO; return crownAt(G.raised, 1)[1] - G.blockLen; }
function mastFree(s) {
  return s.estop ? 'estop' : !s.engine ? 'engine_off' : s.jacks < 1 ? 'jacks_up' : s.mastLock ? 'locked' : s.ext > 0 ? 'extended' : !s.brake ? 'brake_off' : null;
}
function extFree(s) {
  return s.estop ? 'estop' : !s.engine ? 'engine_off' : !s.mastLock ? 'mast_not_ready' : s.extLock ? 'locked' : !s.brake ? 'brake_off' : null;
}
function hoistFree(s) {
  return s.estop ? 'estop' : !s.engine ? 'engine_off' : s.block === null || !s.extLock ? 'mast_not_ready' : s.brake ? 'brake_on' : null;
}
/** One fixed step of the drawworks: the block moves; a latched string that is free of the slips moves with it. */
function hoist(s, dir) {
  const dy = dir * WORKOVER.hoist[s.speed] * OP_DT;
  let b = Math.min(topBlock(), Math.max(lowBlock(), s.block + dy));
  if (s.elevator && !s.slips) { // the string hangs on the elevator: it cannot go below where it was
    b = Math.max(latchY(), b);
    s.pos = b - latchY();
  } else if (s.elevator && s.slips && s.joint !== 'free') b = Math.max(latchY() + s.pos, Math.min(b, latchY() + s.pos + 0.3)); // held in the slips: the slack of the elevator only
  s.block = b;
}

export const workoverUnit = {
  id: 'workover',
  machine: workoverMachine,
  estop: 'estop', reset: 'reset', release: 'release',
  busy: () => false,
  controls: [
    { id: 'engine', cmd: 'engine', kind: 'toggle', group: 'power', on: (s) => s.engine, key: 'KeyP' },
    { id: 'jacksDown', cmd: 'jacksDown', kind: 'hold', group: 'jacks', key: 'KeyK' },
    { id: 'jacksUp', cmd: 'jacksUp', kind: 'hold', group: 'jacks', key: 'KeyJ' },
    { id: 'mastUp', cmd: 'mastUp', kind: 'hold', group: 'mast', key: 'KeyM' },
    { id: 'mastDown', cmd: 'mastDown', kind: 'hold', group: 'mast', key: 'KeyN' },
    { id: 'mastLock', cmd: 'mastLock', kind: 'toggle', group: 'mast', on: (s) => s.mastLock, key: 'KeyL' },
    { id: 'extend', cmd: 'extend', kind: 'hold', group: 'ext', key: 'KeyE' },
    { id: 'retract', cmd: 'retract', kind: 'hold', group: 'ext', key: 'KeyQ' },
    { id: 'extLock', cmd: 'extLock', kind: 'toggle', group: 'ext', on: (s) => s.extLock, key: 'KeyO' },
    { id: 'brake', cmd: 'brake', kind: 'toggle', group: 'draw', on: (s) => s.brake, key: 'KeyB' },
    { id: 'hoist', cmd: 'hoist', kind: 'hold', group: 'draw', key: 'KeyW' },
    { id: 'lower', cmd: 'lower', kind: 'hold', group: 'draw', key: 'KeyS' },
    { id: 'speed', cmd: 'speed', kind: 'button', group: 'draw', key: 'KeyC' },
    { id: 'elevator', cmd: 'elevator', kind: 'toggle', group: 'pipe', on: (s) => s.elevator, key: 'KeyV' },
    { id: 'slips', cmd: 'slips', kind: 'toggle', group: 'pipe', on: (s) => s.slips, key: 'KeyI' },
    { id: 'breakOut', cmd: 'breakOut', kind: 'button', group: 'pipe', key: 'KeyT' },
    { id: 'layDown', cmd: 'layDown', kind: 'button', group: 'pipe', key: 'KeyY' },
    { id: 'estop', cmd: 'estop', kind: 'button', group: 'safety', danger: true, key: 'KeyX' },
    { id: 'reset', cmd: 'reset', kind: 'button', group: 'safety', key: 'KeyZ' },
  ],
  gauges: [
    { id: 'mastDeg', of: (v) => v.mastDeg, unit: 'deg' },
    { id: 'ext', of: (v) => round(v.ext * 100), unit: 'pct', max: 100 },
    { id: 'blockHeight', of: (v) => (v.blockHeight === null ? '—' : v.blockHeight), unit: 'm' },
    { id: 'hookLoad', of: (v) => v.hookLoad, unit: 'kN' },
    { id: 'speed', of: (v) => v.speed, unit: 'ms' },
    { id: 'laid', of: (v) => v.laid },
  ],
  warnings: (v) => keysOf([['estop', v.estop], ['jacks', v.engine && v.jacks < 1], ['mast_unlocked', v.mast >= 1 && !v.mastLock], ['on_hook', v.onHook]]),
  steps: [
    { id: 'engine', done: (s) => s.engine },
    { id: 'jacks', done: (s) => s.jacks >= 1 },
    { id: 'mast', done: (s) => s.mastLock },
    { id: 'extend', done: (s) => s.extLock },
    { id: 'latch', done: (s) => s.elevator || s.laid > 0 },
    { id: 'pull', done: (s) => (!s.slips && s.pos >= WORKOVER_GEO.joint - tol) || s.laid > 0 },
    { id: 'break', done: (s) => (s.slips && s.joint === 'free') || s.laid > 0 },
    { id: 'lay', done: (s) => s.laid >= 1 },
    { id: 'idle', done: (s) => s.laid >= 1 && s.brake && !s.elevator && s.block !== null && s.block <= lowBlock() + 1.6 },
  ],
};
