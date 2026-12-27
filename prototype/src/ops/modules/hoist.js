// Training module "Drawworks, slips and top drive" (ROADMAP 1e.7). ILLUSTRATIVE (Class C): the block
// moves in a scaled-down mast, loads are shares of the weight of the string, the automatic stop is
// shown as a function without distances. The refusals are logic of this training model; real rigs have
// their own interlocks and procedures.
import { clamp, keysOf, round, toward } from '../machine.js';

const P = Object.freeze({
  speeds: { '-2': -0.12, '-1': -0.04, 0: 0, 1: 0.04, 2: 0.12 }, // share of the travel per second
  accel: 0.06, brakeAccel: 0.5,
  top: 0.97, floor: 0.03, // the automatic stop keeps the block between these heights
  lift: 0.02, // travel in which the weight passes from the slips to the hook
  rpmMax: 120, rpmStep: 20, rpmRamp: 25, // illustrative scale of the control
});
export const HOIST_STATE = {
  height: 0.2, v: 0, lever: 0, brake: true, brakePos: 1, limit: null, slips: true, slipsPos: 1, connected: false, seat: 0.1, load: 0,
  rotating: false, rpmTarget: 40, rpm: 0, ridden: 0, jerk: 0, landed: false,
};

/** env: lowest height of the block with the slips out, its name, and the share of the string that hangs on the hook there
 *  (the cabin module puts the bottom of the hole there). low, top: other ends of the way just now, with the names of what
 *  stops the block there (the connection module: a stand, the closed elevator, the wrench at the well). */
export function stepHoist(s, dt, env = { floor: P.floor, onFloor: 'floor', rest: 1 }) {
  s.brakePos = toward(s.brakePos, s.brake ? 1 : 0, dt / 0.6);
  s.slipsPos = toward(s.slipsPos, s.slips ? 1 : 0, dt / 1.2);
  const held = s.brakePos >= 0.5;
  // seat: height of the block at which the string rests in the slips (connected) or the pipe end stands (not connected)
  const low = env.low === undefined ? (s.slips ? s.seat : env.floor) : env.low, top = env.top === undefined ? P.top : env.top;
  const up = top - s.height, down = s.height - low;
  // near an end the speed follows a braking curve that ends in standstill exactly there
  const curve = (way) => 0.8 * Math.sqrt(2 * P.accel * Math.max(0, way - Math.abs(s.v) * dt));
  const asked = held ? 0 : P.speeds[s.lever];
  const want = clamp(asked, -curve(down), curve(up));
  s.limit = want === asked ? null : asked > 0 ? (env.top === undefined ? 'crown' : env.onTop) : env.low !== undefined ? env.onLow : !s.slips ? env.onFloor : s.connected ? 'slips' : 'pipe';
  s.jerk = held && Math.abs(s.v) > 0.03 ? 1 : 0;
  s.v = toward(s.v, want, (held ? P.brakeAccel : P.accel) * dt);
  s.height = clamp(s.height + s.v * dt, Math.min(low, s.height), Math.max(top, s.height));
  if (s.limit && (asked > 0 ? top - s.height : s.height - low) < 0.001) { s.v = 0; if (asked < 0) { s.height = low; s.landed = true; } } // arrived
  if (s.height > low + 0.004) s.landed = false;
  if (s.slips && s.connected) {
    if (s.height > s.seat + P.lift) { s.ridden += s.height - P.lift - s.seat; s.seat = s.height - P.lift; } // the pipe is drawn up through the slips
    s.load = clamp((s.height - s.seat) / P.lift, 0, 1);
  } else if (!s.connected) { s.load = 0; s.ridden = 0; } else { s.load = s.landed ? env.rest : 1; s.ridden = 0; }
  s.rpm = toward(s.rpm, s.rotating ? s.rpmTarget : 0, P.rpmRamp * dt);
}

export function viewHoist(s) {
  const moving = Math.abs(s.v) > 0.004;
  return {
    height: round(s.height, 4), heightPercent: round(s.height * 100), v: round(s.v, 4), block: moving ? (s.v > 0 ? 'up' : 'down') : 'still', lever: s.lever,
    brake: s.brake, brakePos: round(s.brakePos, 2), limit: s.limit, limitWord: s.limit || 'none', slips: s.slips, slipsPos: round(s.slipsPos, 2), connected: s.connected,
    load: round(s.load, 3), loadPercent: round(s.load * 100), clear: round(s.height - s.seat, 3), atPipe: !s.connected && s.height - s.seat < 0.008,
    rotating: s.rotating, rpmTarget: s.rpmTarget, rpm: round(s.rpm), atRpm: s.rotating && Math.abs(s.rpm - s.rpmTarget) < 0.5, jerk: s.jerk > 0, ridden: s.ridden > 0.03,
  };
}

const still = (s) => Math.abs(s.v) < 0.005;
export const hoistCommands = {
  releaseBrake: { when: (s) => (s.brake ? null : 'already'), do: (s) => { s.brake = false; } },
  setBrake: { when: (s) => (s.brake ? 'already' : null), do: (s) => { s.brake = true; } },
  lever: { when: (s, arg) => (!Number.isInteger(arg) || Math.abs(arg) > 2 ? 'unknown' : s.lever === arg ? 'already' : null), do: (s, arg) => { s.lever = arg; } },
  connect: { when: (s) => (s.connected ? 'connected' : !still(s) ? 'blockMoves' : s.height - s.seat >= 0.008 ? 'tooHigh' : null), do: (s) => { s.connected = true; s.seat = s.height; } },
  disconnect: { when: (s) => (!s.connected ? 'notConnected' : !s.slips ? 'wouldDrop' : s.rpm > 0 || s.rotating ? 'turns' : s.load > 0.02 ? 'weightOnHook' : null), do: (s) => { s.connected = false; s.seat = s.height; } },
  setSlips: { when: (s) => (s.slips ? 'already' : s.rpm > 0 || s.rotating ? 'turns' : !still(s) ? 'blockMoves' : null), do: (s) => { s.slips = true; s.seat = Math.max(0, s.height - P.lift); } },
  pullSlips: { when: (s) => (!s.slips ? 'slipsOut' : !s.connected ? 'pullNotConnected' : s.load < 0.98 ? 'weightInSlips' : null), do: (s) => { s.slips = false; } },
  startRotation: { when: (s) => (s.rotating ? 'already' : !s.connected ? 'rotateNotConnected' : s.slips ? 'rotateInSlips' : null), do: (s) => { s.rotating = true; } },
  stopRotation: { when: (s) => (s.rotating ? null : 'already'), do: (s) => { s.rotating = false; } },
  rpmUp: { when: (s) => (s.rpmTarget >= P.rpmMax ? 'highest' : null), do: (s) => { s.rpmTarget += P.rpmStep; } },
  rpmDown: { when: (s) => (s.rpmTarget <= P.rpmStep ? 'lowest' : null), do: (s) => { s.rpmTarget -= P.rpmStep; } },
};

export const hoistEffects = (a, b) => {
  const lever = b.lever !== a.lever;
  return keysOf([
    ['brakeOff', !b.brake && a.brake], ['brakeOn', b.brake && !a.brake],
    ['leverBraked', lever && b.brake && b.lever !== 0], ['goesUp', lever && !b.brake && b.lever > 0], ['goesDown', lever && !b.brake && b.lever < 0], ['leverZero', lever && b.lever === 0],
    ['hardStop', b.jerk && !a.jerk],
    ['limitCrown', b.limit === 'crown' && a.limit !== 'crown'], ['limitFloor', b.limit === 'floor' && a.limit !== 'floor'],
    ['landsOnPipe', b.limit === 'pipe' && a.limit !== 'pipe'], ['restsInSlips', b.limit === 'slips' && a.limit !== 'slips'],
    ['slipsSet', b.slips && !a.slips], ['slipsPulled', !b.slips && a.slips],
    ['connects', b.connected && !a.connected], ['disconnects', !b.connected && a.connected],
    ['takesWeight', b.connected && b.load >= 0.98 && a.load < 0.98 && b.slips && a.slips], ['givesWeight', b.slips && b.connected && b.load <= 0.02 && a.load > 0.02],
    ['rides', b.ridden && !a.ridden],
    ['rotates', b.rotating && !a.rotating], ['rotationStops', !b.rotating && a.rotating],
    ['rpmUp', b.rpmTarget > a.rpmTarget && b.rotating], ['rpmDown', b.rpmTarget < a.rpmTarget && b.rotating], ['rpmSet', b.rpmTarget !== a.rpmTarget && !b.rotating],
  ]);
};
export const hoistRules = {
  releaseBrake: (v) => (v.lever !== 0 ? 'releaseLever' : null),
  setBrake: (v) => (v.block !== 'still' ? 'brakeMoving' : null),
  lever: (v, arg) => (arg === 2 && v.height > 0.85 && !v.brake ? 'fastAtTop' : null),
};
export const hoistHints = {
  brakeHolds: { cmd: 'releaseBrake' }, leverUp: { cmd: 'lever', arg: 1 }, leverDown: { cmd: 'lever', arg: -1 }, leverZero: { cmd: 'lever', arg: 0 }, blockStops: { part: 'block' }, setBrake: { cmd: 'setBrake' },
  goingUp: { part: 'block' }, goingDown: { part: 'block' }, connect: { cmd: 'connect' }, lifting: { part: 'weight' },
  pullSlips: { cmd: 'pullSlips' }, startRotation: { cmd: 'startRotation' }, turning: { part: 'quill' },
};

/** Lever at zero and the block at rest: what is missing. */
export const restHelp = (v) => (v.lever !== 0 ? 'leverZero' : v.block !== 'still' ? 'blockStops' : null);
export const go = (v, dir, on) => (v.brake ? (v.lever !== 0 ? 'leverZero' : 'brakeHolds') : Math.sign(v.lever) !== dir ? (dir > 0 ? 'leverUp' : 'leverDown') : on);
/** Help towards "connected, slips pulled, whole string on the hook". */
export const hookHelp = (v) => {
  if (!v.connected) return v.atPipe ? restHelp(v) || 'connect' : go(v, -1, 'goingDown');
  if (!v.slips) return null;
  return v.load < 0.98 ? go(v, 1, 'lifting') : 'pullSlips';
};

export const hoistControls = [
  { id: 'lever', kind: 'lever', cmd: 'lever', field: 'lever', part: 'lever', positions: [['downFast', -2], ['downSlow', -1], ['stop', 0], ['upSlow', 1], ['upFast', 2]].map(([id, arg]) => ({ id, arg })) },
  { id: 'brake', kind: 'toggle', on: 'setBrake', off: 'releaseBrake', field: 'brake', words: 'brake', part: 'brake' },
  { id: 'slips', kind: 'toggle', on: 'setSlips', off: 'pullSlips', field: 'slips', words: 'slips', part: 'slips' },
  { id: 'connection', kind: 'toggle', on: 'connect', off: 'disconnect', field: 'connected', words: 'connection', part: 'quill' },
  { id: 'rotation', kind: 'toggle', on: 'startRotation', off: 'stopRotation', field: 'rotating', words: 'rotation', part: 'top_drive' },
  { id: 'rpm', kind: 'stepper', down: 'rpmDown', up: 'rpmUp', field: 'rpmTarget', readout: 'rpm', part: 'top_drive' },
];
export const hoistReadouts = [
  { id: 'height', field: 'heightPercent', max: 100 }, { id: 'block', words: 'block' }, { id: 'load', field: 'loadPercent', max: 100 }, { id: 'rpm', max: P.rpmMax }, { id: 'limit', field: 'limitWord', words: 'limit' },
];
export const hoistScene = (v) => ({
  moves: { drum: round(v.v / P.speeds[2], 3), brake: v.brakePos, block: v.height, quill: v.rpm, slips: v.slipsPos, lever: v.lever / 2, slips_switch: v.slips ? 1 : 0, connect_switch: v.connected ? 1 : 0, drive_knob: round(v.rpmTarget / P.rpmMax, 3), drive_lamp: v.rotating ? 1 : 0 },
  effects: { load: v.load, connected: v.connected ? 1 : 0, stringHeight: v.connected ? v.height : round(v.height - v.clear, 4), limit: v.limit },
});

const machine = { id: 'hoist', initial: HOIST_STATE, commands: hoistCommands, step: (s, dt) => stepHoist(s, dt), view: viewHoist };
const BLOCK = ['lever', 'brake'];

export const hoist = {
  id: 'hoist',
  items: ['hs-drawworks', 'hs-top-drive', 'hs-crown-block'],
  parts: ['drum', 'brake', 'lever', 'line', 'crown', 'block', 'top_drive', 'quill', 'slips', 'string', 'weight'],
  machine, effects: hoistEffects, rules: hoistRules, hints: hoistHints,
  controls: hoistControls, readouts: hoistReadouts,
  /**
   * moves   drum -1..1 speed (up is positive); brake 0 released .. 1 set; block 0..1 height; quill turns per minute; slips 0 out .. 1 set
   *         on the desk of the driller: lever -1 down .. 1 up; slips_switch, connect_switch, drive_lamp 0 | 1; drive_knob 0..1
   * effects load 0..1 share of the string on the hook; connected 0 | 1; stringHeight 0..1 height of the pipe end (same scale as
   *         block); limit null | 'crown' | 'floor' | 'pipe' | 'slips'
   */
  scene: hoistScene,
  lessons: [
    {
      id: 'works', mode: 'learn', start: { height: 0.3, seat: 0.1 },
      steps: [
        { id: 'drum', part: 'drum' },
        { id: 'brake', part: 'brake', demo: [['lever', 1], 3, ['lever', 0]] },
        { id: 'lever', part: 'lever', demo: [['releaseBrake'], 1, ['lever', 1], 4, ['lever', 2], (v) => v.height > 0.6, ['lever', 0], (v) => v.block === 'still'] },
        { id: 'crown', part: 'crown', demo: [['lever', 1], (v) => v.limit === 'crown' && v.block === 'still', 2, ['lever', 0]] },
        { id: 'slips', part: 'slips', demo: [['lever', -2], (v) => v.height < 0.3, ['lever', -1], (v) => v.atPipe && v.block === 'still', ['lever', 0], 1, ['connect']] },
        { id: 'weight', part: 'weight', demo: [1, ['lever', 1], (v) => v.load >= 0.98, ['pullSlips'], 3, ['lever', 0], (v) => v.block === 'still'] },
        { id: 'rotation', part: 'top_drive', demo: [['startRotation'], (v) => v.atRpm, 3] },
      ],
    },
    {
      id: 'raiseLower', mode: 'guided', controls: BLOCK, start: { height: 0.2, seat: 0.05 },
      steps: [
        { id: 'release', part: 'brake', goal: (v) => !v.brake, help: (v) => (v.lever !== 0 ? 'leverZero' : 'brakeHolds') },
        { id: 'up', part: 'block', goal: (v) => v.height >= 0.5, help: (v) => go(v, 1, 'goingUp') },
        { id: 'stop', part: 'lever', hold: 1, goal: (v) => !restHelp(v), help: restHelp },
        { id: 'down', part: 'block', goal: (v) => v.height <= 0.35, help: (v) => go(v, -1, 'goingDown') },
        { id: 'hold', part: 'brake', hold: 1, goal: (v) => !restHelp(v) && v.brake, help: (v) => restHelp(v) || 'setBrake' },
      ],
    },
    {
      id: 'takeWeight', mode: 'guided', start: { height: 0.18, seat: 0.1 },
      steps: [
        { id: 'connect', part: 'quill', goal: (v) => v.connected, help: hookHelp },
        { id: 'weight', part: 'weight', goal: (v) => v.connected && (v.load >= 0.98 || !v.slips), help: hookHelp },
        { id: 'pull', part: 'slips', goal: (v) => !v.slips, help: hookHelp },
        { id: 'rotate', part: 'top_drive', hold: 3, goal: (v) => !v.slips && !restHelp(v) && v.atRpm, help: (v) => hookHelp(v) || restHelp(v) || (v.rotating ? 'turning' : 'startRotation') },
      ],
    },
    { id: 'practice', mode: 'practice', start: { height: 0.3 }, discover: ['leverBraked', 'hardStop', 'limitCrown', 'landsOnPipe', 'takesWeight', 'rides'] },
    {
      id: 'hangOff', mode: 'assess',
      start(rng) {
        const height = 0.35 + 0.05 * Math.floor(rng() * 7), rpm = 40 + 20 * Math.floor(rng() * 3), up = rng() < 0.4;
        return { height, seat: height, connected: true, slips: false, slipsPos: 0, load: 1, rotating: true, rpm, rpmTarget: rpm, brake: !up, brakePos: up ? 0 : 1, lever: up ? 1 : 0, v: up ? P.speeds[1] : 0 };
      },
      criteria: [
        { id: 'hung', repeat: 'takeWeight', test: ({ view: v }) => v.slips && !v.connected },
        { id: 'clearHeld', repeat: 'raiseLower', test: ({ view: v }) => !v.connected && v.clear >= 0.1 && !restHelp(v) && v.brake },
        { id: 'noForce', repeat: 'practice', test: ({ refused }) => !refused('wouldDrop') && !refused('weightOnHook') },
        { id: 'smooth', must: false, repeat: 'raiseLower', test: ({ harm, seen }) => harm() === 0 && !seen('hardStop', 'limitCrown', 'rides') },
        { id: 'noRefusal', must: false, repeat: 'takeWeight', test: ({ refused }) => refused() === 0 },
      ],
    },
  ],
};
