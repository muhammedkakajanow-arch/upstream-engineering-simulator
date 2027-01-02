// The coiled tubing unit at its operator console (ROADMAP 1k): hydraulic power pack, injector with its traction
// skates, the stripper, the reel and its brake, running in and pulling out at a chosen speed, and the pump truck that
// circulates down the tubing. Pure logic for ../operate.js; what it moves in the world: src/scene/fieldOps.js.
//
// ILLUSTRATIVE (Class C): every number below is chosen for a believable response in a training view. None is a
// rating, a limit or an operating value of any real unit, tubing or well, and the sequence of the training steps is
// a simplified teaching order, not an operating procedure.
import { follow, keysOf, round, toward } from '../machine.js';

export const CTU = {
  bottom: 1200, // m: where the nozzle reaches the bottom of the well of the training run
  vMax: 40, vMin: 2, vStep: 2, vStart: 12, // m/min: speed setpoint
  accel: 10, // m/min per second; four times as fast on the emergency stop
  powerUp: 4, // s from start to full hydraulic pressure
  hpuBar: 150, // bar shown at full pressure of the power pack
  hang: 0.018, // kN per metre of tubing in the well (buoyed)
  drag: 0.12, // friction in the well, as part of the hanging weight
  stripper: 1.5, // kN: the stripper element holds the tubing
  well: 3.0, // kN: the well pressure pushes the tubing out of the well
  rateMax: 300, rateStep: 50, rateStart: 150, // L/min
  pumpBar: 180, // bar of circulating pressure at the highest rate
  whp: 20, // bar at the wellhead
  returnLag: 8, // s until the returns at the surface follow the pump rate
  reelWrap: 1.42, // m: radius of the outer wrap of tubing on the reel (tools/blender/build_intervention.py, REEL_R[1])
};

const moving = (s) => Math.abs(s.v) > 0.01;

export const ctuMachine = {
  id: 'ctu',
  initial: {
    hpu: false, hpuP: 0, grip: false, stripper: false, brake: true, dir: 0, set: CTU.vStart, v: 0, depth: 0, travel: 0,
    pump: false, rateSet: CTU.rateStart, rate: 0, returns: 0, estop: false, stopped: null,
  },
  commands: {
    hpu: { when: (s) => (s.estop ? 'estop' : s.hpu && (moving(s) || s.grip) ? 'still_working' : null), do: (s) => { s.hpu = !s.hpu; } },
    grip: {
      when: (s) => (s.hpuP < 0.9 ? 'no_power' : moving(s) ? 'moving' : s.grip && s.depth > 0.05 ? 'tubing_in_well' : null),
      do: (s) => { s.grip = !s.grip; },
    },
    stripper: {
      when: (s) => (s.hpuP < 0.9 ? 'no_power' : s.stripper && (s.depth > 0.05 || s.rate > 0) ? 'well_open' : null),
      do: (s) => { s.stripper = !s.stripper; },
    },
    brake: { when: (s) => (moving(s) ? 'moving' : s.brake && s.hpuP < 0.9 ? 'no_power' : null), do: (s) => { s.brake = !s.brake; } },
    run: { when: (s) => ready(s) || (s.depth >= CTU.bottom - 0.01 ? 'at_bottom' : null), do: (s) => { s.dir = 1; s.stopped = null; } },
    pull: { when: (s) => ready(s) || (s.depth <= 0.01 ? 'at_surface' : null), do: (s) => { s.dir = -1; s.stopped = null; } },
    stop: { do: (s) => { s.dir = 0; } },
    faster: { when: (s) => (s.set >= CTU.vMax ? 'limit' : null), do: (s) => { s.set = Math.min(CTU.vMax, s.set + CTU.vStep); } },
    slower: { when: (s) => (s.set <= CTU.vMin ? 'limit' : null), do: (s) => { s.set = Math.max(CTU.vMin, s.set - CTU.vStep); } },
    pump: { when: (s) => (s.estop ? 'estop' : !s.pump && !s.stripper ? 'no_seal' : null), do: (s) => { s.pump = !s.pump; } },
    more: { when: (s) => (s.rateSet >= CTU.rateMax ? 'limit' : null), do: (s) => { s.rateSet = Math.min(CTU.rateMax, s.rateSet + CTU.rateStep); } },
    less: { when: (s) => (s.rateSet <= CTU.rateStep ? 'limit' : null), do: (s) => { s.rateSet = Math.max(CTU.rateStep, s.rateSet - CTU.rateStep); } },
    estop: { do: (s) => { s.estop = true; s.dir = 0; s.pump = false; } },
    reset: { when: (s) => (!s.estop ? 'not_stopped' : moving(s) ? 'moving' : null), do: (s) => { s.estop = false; } },
    release: { do: (s) => { s.dir = 0; } },
  },
  step(s, dt) {
    s.hpuP = toward(s.hpuP, s.hpu && !s.estop ? 1 : 0, dt / CTU.powerUp);
    if (s.hpuP < 0.5 && s.dir) s.dir = 0; // no hydraulic pressure: the injector stops
    if (s.estop) s.brake = true;
    const target = s.dir * s.set;
    s.v = toward(s.v, target, CTU.accel * (s.estop ? 4 : 1) * dt);
    let d = s.depth + (s.v / 60) * dt;
    if (d >= CTU.bottom) { d = CTU.bottom; s.v = 0; s.dir = 0; s.stopped = 'bottom'; }
    if (d <= 0) { d = 0; if (s.v < 0) { s.v = 0; s.dir = 0; s.stopped = 'surface'; } }
    s.travel += d - s.depth;
    s.depth = d;
    s.rate = toward(s.rate, s.pump && !s.estop ? s.rateSet : 0, 120 * dt);
    s.returns = follow(s.returns, s.rate, CTU.returnLag, dt);
    if (s.returns < 0.5 && s.rate === 0) s.returns = 0;
  },
  view(s) {
    const hang = CTU.hang * s.depth, rub = moving(s) ? CTU.drag * hang + CTU.stripper : 0;
    const weight = hang - CTU.well - Math.sign(s.v) * rub; // positive: the tubing pulls on the injector
    const q = s.rate / CTU.rateMax;
    const circ = s.rate > 0 ? CTU.whp + CTU.pumpBar * q ** 1.8 * (1 + 0.15 * (s.depth / CTU.bottom)) : 0;
    return {
      power: round(s.hpuP * CTU.hpuBar), powered: s.hpuP >= 0.9, grip: s.grip, stripper: s.stripper, brake: s.brake, dir: s.dir,
      set: s.set, speed: round(s.v, 1), depth: round(s.depth, 1), travel: s.travel,
      weight: round(weight, 1), load: round(Math.abs(weight), 1),
      pump: s.pump, rateSet: s.rateSet, rate: round(s.rate), returns: round(s.returns), circulating: round(circ), wellhead: round(CTU.whp + 0.02 * s.returns),
      estop: s.estop, stopped: s.stopped,
      reelTurn: s.travel / CTU.reelWrap, // rad of the reel since the start: the tubing comes off its outer wrap
    };
  },
};

/** Why the tubing cannot move now, or null. */
function ready(s) {
  return s.estop ? 'estop' : s.hpuP < 0.9 ? 'no_power' : !s.grip ? 'no_grip' : !s.stripper ? 'no_seal' : s.brake ? 'brake_on' : null;
}

export const ctuUnit = {
  id: 'ctu',
  machine: ctuMachine,
  estop: 'estop', reset: 'reset', release: 'release',
  busy: (s) => moving(s) || s.rate > 0,
  controls: [
    { id: 'hpu', cmd: 'hpu', kind: 'toggle', group: 'power', on: (s) => s.hpu, key: 'KeyP' },
    { id: 'grip', cmd: 'grip', kind: 'toggle', group: 'prepare', on: (s) => s.grip, key: 'KeyG' },
    { id: 'stripper', cmd: 'stripper', kind: 'toggle', group: 'prepare', on: (s) => s.stripper, key: 'KeyK' },
    { id: 'brake', cmd: 'brake', kind: 'toggle', group: 'prepare', on: (s) => s.brake, key: 'KeyB' },
    { id: 'run', cmd: 'run', kind: 'button', group: 'move', on: (s) => s.dir > 0, key: 'KeyW' },
    { id: 'stop', cmd: 'stop', kind: 'button', group: 'move', on: (s) => s.dir === 0, key: 'Space' },
    { id: 'pull', cmd: 'pull', kind: 'button', group: 'move', on: (s) => s.dir < 0, key: 'KeyS' },
    { id: 'slower', cmd: 'slower', kind: 'button', group: 'speed', key: 'KeyA' },
    { id: 'faster', cmd: 'faster', kind: 'button', group: 'speed', key: 'KeyD' },
    { id: 'pump', cmd: 'pump', kind: 'toggle', group: 'fluid', on: (s) => s.pump, key: 'KeyU' },
    { id: 'less', cmd: 'less', kind: 'button', group: 'fluid', key: 'KeyJ' },
    { id: 'more', cmd: 'more', kind: 'button', group: 'fluid', key: 'KeyL' },
    { id: 'estop', cmd: 'estop', kind: 'button', group: 'safety', danger: true, key: 'KeyX' },
    { id: 'reset', cmd: 'reset', kind: 'button', group: 'safety', key: 'KeyR' },
  ],
  gauges: [
    { id: 'depth', of: (v) => v.depth, unit: 'm', max: CTU.bottom },
    { id: 'speed', of: (v) => v.speed, unit: 'mmin', max: CTU.vMax },
    { id: 'set', of: (v) => v.set, unit: 'mmin', max: CTU.vMax },
    { id: 'weight', of: (v) => v.weight, unit: 'kN', warn: (v) => v.weight < 0 },
    { id: 'load', of: (v) => v.load, unit: 'kN' },
    { id: 'power', of: (v) => v.power, unit: 'bar', max: CTU.hpuBar, warn: (v) => !v.powered },
    { id: 'rate', of: (v) => v.rate, unit: 'lmin', max: CTU.rateMax },
    { id: 'circulating', of: (v) => v.circulating, unit: 'bar', max: CTU.pumpBar + CTU.whp },
    { id: 'returns', of: (v) => v.returns, unit: 'lmin', max: CTU.rateMax },
    { id: 'wellhead', of: (v) => v.wellhead, unit: 'bar' },
  ],
  warnings: (v) => keysOf([['estop', v.estop], ['snubbing', v.weight < 0 && v.depth > 0], ['bottom', v.stopped === 'bottom'], ['surface', v.stopped === 'surface']]),
  steps: [
    { id: 'power', done: (s) => s.hpuP >= 0.95 },
    { id: 'prepare', done: (s) => s.grip && s.stripper && !s.brake },
    { id: 'run', done: (s) => s.v > 0.5 },
    { id: 'watch', done: (s) => s.depth >= 15 },
    { id: 'monitor', done: (s) => s.rate > 0 && s.returns > 0.6 * s.rate },
    { id: 'stop', done: (s) => s.dir === 0 && Math.abs(s.v) < 0.01 && s.depth > 0 },
    { id: 'pull', done: (s) => s.depth <= 0.01 && s.stopped === 'surface' },
    { id: 'shutdown', done: (s) => !s.pump && s.rate === 0 && s.brake && !s.grip && !s.stripper && !s.hpu && s.hpuP < 0.05 },
  ],
};

