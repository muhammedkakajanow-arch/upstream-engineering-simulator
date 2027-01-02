// The field pickup (ROADMAP 1k): engine, gear selector, accelerator, brake and steering, driven from the driver's
// seat along the roads of the field. A plain kinematic vehicle (bicycle model): no tyre forces, no skidding, steady
// and forgiving, because it is there to get about the field. Pure logic for ../operate.js; collisions are found by
// src/scene/fieldOps.js, which then sends 'bump'. Position in world metres (x east, z south), yaw as the vehicles of
// the scene: +x of the vehicle points to (cos yaw, 0, -sin yaw), a positive yaw turns to the left.
//
// ILLUSTRATIVE (Class C): sizes, speeds and the turning circle are chosen to feel like a pickup; no vehicle's data.
import { clamp, keysOf, round, toward } from '../machine.js';

export const PICKUP = {
  wheelbase: 3.3, // m
  steerMax: 0.5, // rad at the front wheels: a turning circle of about twelve metres
  steerRate: 1.1, centreRate: 1.6, // rad/s
  wheelRatio: 15, // turns of the steering wheel per turn of the road wheels (shown only)
  accel: 2.2, brake: 6.5, coast: 0.35, drag: 0.004, // m/s², 1/m
  vMax: 11, vBack: 3, // m/s: forward on the site roads, in reverse
  wheelR: 0.39, // m, for the turning wheels
};
/** Points round the body (x forward, z to the right of the vehicle, m from its centre) that must stay on open ground. */
export const PICKUP_EDGE = [[3.0, 0.95], [3.0, -0.95], [3.05, 0], [-3.1, 0.95], [-3.1, -0.95], [-3.15, 0], [1.5, 0.98], [1.5, -0.98], [-1.5, 0.98], [-1.5, -0.98], [0, 0.98], [0, -0.98]];
const stillish = (s) => Math.abs(s.v) < 0.3;

export const pickupMachine = {
  id: 'pickup',
  initial: { engine: false, gear: 'P', gas: 0, brakeIn: 0, steerIn: 0, steer: 0, v: 0, x: 0, z: 0, yaw: 0, odo: 0, lights: false, estop: false, bumped: 0 },
  commands: {
    engine: { when: (s) => (s.engine && !stillish(s) ? 'moving' : null), do: (s) => { s.engine = !s.engine; if (!s.engine) s.gear = 'P'; } },
    gear: {
      when: (s, g) => (!['P', 'R', 'N', 'D'].includes(g) ? 'unknown' : !s.engine && g !== 'P' && g !== 'N' ? 'engine_off' : !stillish(s) && g !== s.gear ? 'moving' : null),
      do: (s, g) => { s.gear = g; },
    },
    gas: { when: (s) => (!s.engine ? 'engine_off' : null), do: (s) => { s.gas = 1; } },
    gasOff: { do: (s) => { s.gas = 0; } },
    brake: { do: (s) => { s.brakeIn = 1; } },
    brakeOff: { do: (s) => { s.brakeIn = 0; } },
    left: { do: (s) => { s.steerIn = 1; } },
    right: { do: (s) => { s.steerIn = -1; } },
    centre: { do: (s) => { s.steerIn = 0; } },
    lights: { do: (s) => { s.lights = !s.lights; } },
    bump: { do: (s, at) => { s.v = 0; if (at) { s.x = at.x; s.z = at.z; s.yaw = at.yaw; } s.bumped += 1; } },
    estop: { do: (s) => { s.estop = true; s.gas = 0; s.brakeIn = 1; } }, // stop the vehicle: full brake
    reset: { when: (s) => (!s.estop ? 'not_stopped' : !stillish(s) ? 'moving' : null), do: (s) => { s.estop = false; s.brakeIn = 0; } },
    release: { do: (s) => { s.gas = 0; s.steerIn = 0; s.brakeIn = 0; if (stillish(s)) { s.v = 0; s.gear = 'P'; } } },
  },
  step(s, dt) {
    // steering: towards the side held, back to the middle when let go
    const want = s.steerIn * PICKUP.steerMax;
    s.steer = toward(s.steer, want, (s.steerIn ? PICKUP.steerRate : PICKUP.centreRate) * dt);
    const dir = s.gear === 'D' ? 1 : s.gear === 'R' ? -1 : 0;
    let a = 0;
    if (s.engine && dir && s.gas && !s.estop) a += dir * PICKUP.accel;
    const stop = s.brakeIn || s.gear === 'P' ? PICKUP.brake * (s.gear === 'P' && !s.brakeIn ? 0.6 : 1) : PICKUP.coast + PICKUP.drag * s.v * s.v;
    const v0 = s.v;
    let v = v0 + a * dt;
    const slow = stop * dt;
    if (Math.abs(v) <= slow && !a) v = 0; else if (!a || s.brakeIn || Math.sign(a) !== Math.sign(v)) v -= Math.sign(v) * Math.min(Math.abs(v), slow);
    s.v = clamp(v, -PICKUP.vBack, PICKUP.vMax);
    const ds = ((v0 + s.v) / 2) * dt;
    s.yaw += (ds * Math.tan(s.steer)) / PICKUP.wheelbase;
    s.yaw = Math.atan2(Math.sin(s.yaw), Math.cos(s.yaw));
    s.x += Math.cos(s.yaw) * ds;
    s.z -= Math.sin(s.yaw) * ds;
    s.odo += ds;
  },
  view(s) {
    return {
      engine: s.engine, gear: s.gear, speed: round(s.v * 3.6), v: s.v, steer: s.steer, wheel: s.steer * PICKUP.wheelRatio,
      x: s.x, z: s.z, yaw: s.yaw, roll: s.odo / PICKUP.wheelR, rpm: s.engine ? round(800 + Math.abs(s.v) * 180 + s.gas * 900, -1) : 0,
      braking: Boolean(s.brakeIn) || s.estop, reversing: s.gear === 'R', lights: s.lights, estop: s.estop, gas: s.gas,
    };
  },
};

export const pickupUnit = {
  id: 'pickup',
  machine: pickupMachine,
  estop: 'estop', reset: 'reset', release: 'release',
  busy: (s) => !stillish(s),
  controls: [
    { id: 'engine', cmd: 'engine', kind: 'toggle', group: 'power', on: (s) => s.engine, key: 'KeyP' },
    { id: 'lights', cmd: 'lights', kind: 'toggle', group: 'power', on: (s) => s.lights, key: 'KeyL' },
    { id: 'gearD', cmd: 'gear', arg: 'D', kind: 'button', group: 'gear', on: (s) => s.gear === 'D', key: 'Digit1' },
    { id: 'gearN', cmd: 'gear', arg: 'N', kind: 'button', group: 'gear', on: (s) => s.gear === 'N', key: 'Digit2' },
    { id: 'gearR', cmd: 'gear', arg: 'R', kind: 'button', group: 'gear', on: (s) => s.gear === 'R', key: 'Digit3' },
    { id: 'gearP', cmd: 'gear', arg: 'P', kind: 'button', group: 'gear', on: (s) => s.gear === 'P', key: 'Digit4' },
    { id: 'left', cmd: 'left', off: 'centre', kind: 'hold', group: 'steer', key: 'KeyA' },
    { id: 'right', cmd: 'right', off: 'centre', kind: 'hold', group: 'steer', key: 'KeyD' },
    { id: 'brake', cmd: 'brake', off: 'brakeOff', kind: 'hold', group: 'pedals', key: 'KeyS' },
    { id: 'gas', cmd: 'gas', off: 'gasOff', kind: 'hold', group: 'pedals', key: 'KeyW' },
    { id: 'estop', cmd: 'estop', kind: 'button', group: 'safety', danger: true, key: 'KeyX' },
    { id: 'reset', cmd: 'reset', kind: 'button', group: 'safety', key: 'KeyR' },
  ],
  gauges: [
    { id: 'speed', of: (v) => Math.abs(v.speed), unit: 'kmh', max: 40 },
    { id: 'gear', of: (v) => v.gear },
    { id: 'rpm', of: (v) => v.rpm, unit: 'rpm', max: 3500 },
  ],
  warnings: (v) => keysOf([['estop', v.estop], ['reversing', v.reversing && Math.abs(v.v) > 0.1]]),
  steps: [
    { id: 'engine', done: (s) => s.engine },
    { id: 'drive', done: (s) => s.gear === 'D' && s.v > 0.5 },
    { id: 'travel', done: (s) => s.odo > 40 },
    { id: 'park', done: (s) => s.gear === 'P' && stillish(s) && s.odo > 40 },
    { id: 'off', done: (s) => !s.engine && s.odo > 40 },
  ],
};
