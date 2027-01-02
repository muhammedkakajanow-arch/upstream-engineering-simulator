// The slickline unit at its operator console (ROADMAP 1k): the power of the unit, the drum brake, running the
// toolstring in and pulling it out at a chosen speed, with the depth from the measuring wheel and the line tension
// from the load cell. Pure logic for ../operate.js; what it moves in the world: src/scene/fieldOps.js.
//
// ILLUSTRATIVE (Class C): every number below is chosen for a believable response in a training view. None is a
// rating, a limit or an operating value of any real unit, wire, toolstring or well; the training steps are a
// simplified teaching order, not an operating procedure.
import { keysOf, round, toward } from '../machine.js';

export const SLICKLINE = {
  bottom: 900, // m: where the toolstring stops in the well of the training run (set per job: ./index.js)
  vMax: 120, vMin: 10, vStep: 10, vStart: 40, // m/min
  accel: 30, // m/min per second; four times as fast on the emergency stop
  powerUp: 3, // s
  powerBar: 140,
  tool: 0.55, // kN: the toolstring in the well
  wire: 0.0004, // kN per metre of wire in the well
  drag: 0.08, // kN of friction when it moves, the stuffing box included
  drumR: 0.56, // m: outer layer of wire on the drum (tools/blender/build_intervention.py, SL_R[1])
};
const moving = (s) => Math.abs(s.v) > 0.01;

export const slicklineMachine = {
  id: 'slickline',
  initial: { power: false, powerP: 0, brake: true, dir: 0, set: SLICKLINE.vStart, v: 0, depth: 0, travel: 0, bottom: SLICKLINE.bottom, estop: false, stopped: null },
  commands: {
    power: { when: (s) => (s.estop ? 'estop' : s.power && (moving(s) || !s.brake) ? 'still_working' : null), do: (s) => { s.power = !s.power; } },
    brake: { when: (s) => (moving(s) ? 'moving' : s.brake && s.powerP < 0.9 ? 'no_power' : null), do: (s) => { s.brake = !s.brake; } },
    run: { when: (s) => ready(s) || (s.depth >= s.bottom - 0.01 ? 'at_bottom' : null), do: (s) => { s.dir = 1; s.stopped = null; } },
    pull: { when: (s) => ready(s) || (s.depth <= 0.01 ? 'at_surface' : null), do: (s) => { s.dir = -1; s.stopped = null; } },
    stop: { do: (s) => { s.dir = 0; } },
    faster: { when: (s) => (s.set >= SLICKLINE.vMax ? 'limit' : null), do: (s) => { s.set = Math.min(SLICKLINE.vMax, s.set + SLICKLINE.vStep); } },
    slower: { when: (s) => (s.set <= SLICKLINE.vMin ? 'limit' : null), do: (s) => { s.set = Math.max(SLICKLINE.vMin, s.set - SLICKLINE.vStep); } },
    estop: { do: (s) => { s.estop = true; s.dir = 0; } },
    reset: { when: (s) => (!s.estop ? 'not_stopped' : moving(s) ? 'moving' : null), do: (s) => { s.estop = false; } },
    release: { do: (s) => { s.dir = 0; } },
  },
  step(s, dt) {
    s.powerP = toward(s.powerP, s.power && !s.estop ? 1 : 0, dt / SLICKLINE.powerUp);
    if (s.powerP < 0.5 && s.dir) s.dir = 0;
    if (s.estop) s.brake = true;
    // slow down near the ends: the operator would, the model does it for the learner
    const near = s.dir > 0 ? s.bottom - s.depth : s.dir < 0 ? s.depth : Infinity;
    const cap = Math.max(SLICKLINE.vMin, Math.min(s.set, near * 1.5));
    s.v = toward(s.v, s.dir * cap, SLICKLINE.accel * (s.estop ? 4 : 1) * dt);
    let d = s.depth + (s.v / 60) * dt;
    if (d >= s.bottom) { d = s.bottom; s.v = 0; s.dir = 0; s.stopped = 'bottom'; }
    if (d <= 0) { d = 0; if (s.v < 0) { s.v = 0; s.dir = 0; s.stopped = 'surface'; } }
    s.travel += d - s.depth;
    s.depth = d;
  },
  view(s) {
    const sitting = s.stopped === 'bottom' && !moving(s); // the toolstring rests on its stop: the wire carries itself only
    const hang = (sitting ? 0 : SLICKLINE.tool) + SLICKLINE.wire * s.depth;
    const tension = hang + (moving(s) ? Math.sign(-s.v) * SLICKLINE.drag : 0);
    return {
      power: round(s.powerP * SLICKLINE.powerBar), powered: s.powerP >= 0.9, brake: s.brake, dir: s.dir, set: s.set,
      speed: round(s.v), depth: round(s.depth, 1), bottom: s.bottom, travel: s.travel, tension: round(Math.max(0, tension), 2),
      estop: s.estop, stopped: s.stopped, sitting,
      drumTurn: s.travel / SLICKLINE.drumR,
    };
  },
};
function ready(s) {
  return s.estop ? 'estop' : s.powerP < 0.9 ? 'no_power' : s.brake ? 'brake_on' : null;
}

export const slicklineUnit = {
  id: 'slickline',
  machine: slicklineMachine,
  estop: 'estop', reset: 'reset', release: 'release',
  busy: (s) => moving(s),
  controls: [
    { id: 'power', cmd: 'power', kind: 'toggle', group: 'power', on: (s) => s.power, key: 'KeyP' },
    { id: 'brake', cmd: 'brake', kind: 'toggle', group: 'prepare', on: (s) => s.brake, key: 'KeyB' },
    { id: 'run', cmd: 'run', kind: 'button', group: 'move', on: (s) => s.dir > 0, key: 'KeyW' },
    { id: 'stop', cmd: 'stop', kind: 'button', group: 'move', on: (s) => s.dir === 0, key: 'Space' },
    { id: 'pull', cmd: 'pull', kind: 'button', group: 'move', on: (s) => s.dir < 0, key: 'KeyS' },
    { id: 'slower', cmd: 'slower', kind: 'button', group: 'speed', key: 'KeyA' },
    { id: 'faster', cmd: 'faster', kind: 'button', group: 'speed', key: 'KeyD' },
    { id: 'estop', cmd: 'estop', kind: 'button', group: 'safety', danger: true, key: 'KeyX' },
    { id: 'reset', cmd: 'reset', kind: 'button', group: 'safety', key: 'KeyR' },
  ],
  gauges: [
    { id: 'depth', of: (v) => v.depth, unit: 'm', max: SLICKLINE.bottom },
    { id: 'speed', of: (v) => v.speed, unit: 'mmin', max: SLICKLINE.vMax },
    { id: 'set', of: (v) => v.set, unit: 'mmin', max: SLICKLINE.vMax },
    { id: 'tension', of: (v) => v.tension, unit: 'kN', warn: (v) => v.sitting },
    { id: 'power', of: (v) => v.power, unit: 'bar', max: SLICKLINE.powerBar, warn: (v) => !v.powered },
  ],
  warnings: (v) => keysOf([['estop', v.estop], ['bottom', v.stopped === 'bottom'], ['surface', v.stopped === 'surface']]),
  steps: [
    { id: 'power', done: (s) => s.powerP >= 0.95 },
    { id: 'brake', done: (s) => !s.brake },
    { id: 'run', done: (s) => s.depth >= 30 },
    { id: 'stop', done: (s) => s.dir === 0 && !moving(s) && s.depth > 0 },
    { id: 'pull', done: (s) => s.depth <= 0.01 && s.stopped === 'surface' },
    { id: 'shutdown', done: (s) => s.brake && !s.power && s.powerP < 0.05 },
  ],
};
