// One way to sit at the controls of a machine in the field and run it (ROADMAP 1k): the field pickup, the mobile
// crane, the slickline unit, the coiled tubing unit and the workover rig all use it, and later pumps, compressors or
// generators can too. Pure logic: no DOM, no three.js, no clock, no texts.
//
// A unit (./units/*.js) gives
//   id, machine      the model of the machine: a def of ./machine.js (commands, fixed step, view)
//   controls         [{ id, cmd, arg?, kind: 'button' | 'hold' | 'toggle', on?(s), group, key?, danger? }]
//                    'hold' sends its command at every fixed step while it is held (arg: the value); a button once
//   gauges           [{ id, of(view) -> number | string, unit?, max?, warn?(view) }]: what the instruments show
//   steps            [{ id, done(s) }]: the training run, one step after the other (optional)
//   estop, reset     names of the commands of the emergency stop and of its reset
//   release          command sent when the operator gets up: every motion that needs a hand on a lever stops
//   busy(s)          true while something moves or runs: the state is then 'operating', else 'ready'
//
// The operator goes through explicit states:
//   idle -> entering -> ready <-> operating -> exiting -> idle,   any seated state -> estop -> (reset) -> ready,
//   any seated state <-> paused (a sheet or menu over the controls: the machine goes on, the hands are off).
// Only a seated operator (ready, operating, estop) can give commands; in estop only the reset and the emergency stop.
//
// ILLUSTRATIVE (Class C): a training model of how such controls behave, not an operating procedure of any machine.
import { createMachine, dispatch, viewOf } from './machine.js';

export const OP_STATES = ['idle', 'entering', 'ready', 'operating', 'paused', 'estop', 'exiting'];
/** Seconds to climb in and sit down, and to stand up and climb out (the camera moves meanwhile). */
export const ENTER_S = 0.9, EXIT_S = 0.7;
/** Fixed step of the machines one drives by hand: fine enough for smooth motion (the drilling kernel steps at 0.1 s). */
export const OP_DT = 1 / 60;
const SEATED = new Set(['ready', 'operating', 'estop']);
const MAX_STEPS = 20; // fixed steps per frame at most: a long frame does not become a jump

/**
 * guard (optional): { before(s) -> memo, after(m, memo) }, called round every fixed step. The scene uses it for what
 * the pure model cannot know, such as a vehicle that meets an obstacle (it then dispatches the 'bump' of the model).
 */
export function createOperator(unit, overrides = {}, guard = null) {
  return { unit, state: 'idle', was: 'idle', t: 0, acc: 0, m: createMachine(unit.machine, overrides), held: new Set(), stepAt: 0, done: [], last: null, guard };
}

export const seated = (op) => SEATED.has(op.state);
export const controlOf = (op, id) => op.unit.controls.find((c) => c.id === id) || null;

/** Climbs in. False when somebody already sits there or is on the way. */
export function enter(op) {
  if (op.state !== 'idle') return false;
  op.state = 'entering';
  op.t = 0;
  return true;
}

/** Gets up and climbs out: the hands leave the levers first. */
export function leave(op) {
  if (!SEATED.has(op.state) && op.state !== 'paused') return false;
  op.held.clear();
  if (op.unit.release) dispatch(op.m, op.unit.release);
  op.state = 'exiting';
  op.t = 0;
  return true;
}

/** A sheet or a menu over the controls: the hands are off the levers, the machine keeps what it does. */
export function pause(op, on) {
  if (on && SEATED.has(op.state)) {
    op.was = op.state;
    op.held.clear();
    if (op.unit.release) dispatch(op.m, op.unit.release);
    op.state = 'paused';
    return true;
  }
  if (!on && op.state === 'paused') { op.state = op.m.s.estop ? 'estop' : 'ready'; return true; }
  return false;
}

/**
 * A button, a toggle or the start of a hold. Returns { ok, key }: key names why nothing happened
 * ('not_seated', 'estop', 'unknown' or the reject key of the machine).
 */
export function press(op, id, arg) {
  const c = controlOf(op, id);
  if (!c) return (op.last = { id, ok: false, key: 'unknown' });
  if (id === op.unit.estop) return (op.last = { id, ...emergency(op) });
  if (!SEATED.has(op.state)) return (op.last = { id, ok: false, key: 'not_seated' });
  if (op.state === 'estop' && c.cmd !== op.unit.reset) return (op.last = { id, ok: false, key: 'estop' });
  if (c.kind === 'hold') {
    const r = dispatch(op.m, c.cmd, c.arg); // the first step at once: a refusal is seen at once
    if (r.ok) op.held.add(id);
    return (op.last = { id, ...r });
  }
  const r = dispatch(op.m, c.cmd, arg !== undefined ? arg : c.arg);
  if (r.ok && c.cmd === op.unit.reset) op.state = 'ready';
  return (op.last = { id, ...r });
}

/** End of a hold (finger or key up). */
export function release(op, id) {
  if (!op.held.delete(id)) return false;
  const c = controlOf(op, id);
  if (c && c.off) dispatch(op.m, c.off, c.offArg);
  return true;
}

/** The emergency stop: from any seated or paused state, and from outside too (a second person on the site). */
export function emergency(op) {
  op.held.clear();
  const r = dispatch(op.m, op.unit.estop);
  if (r.ok && (SEATED.has(op.state) || op.state === 'paused')) op.state = 'estop';
  return r;
}

/** One frame: the way in or out, the fixed steps of the machine, the held controls, the training steps. */
export function stepOperator(op, dt) {
  op.t += dt;
  if (op.state === 'entering' && op.t >= ENTER_S) op.state = op.m.s.estop ? 'estop' : 'ready';
  if (op.state === 'exiting' && op.t >= EXIT_S) op.state = 'idle';
  op.acc = Math.min(op.acc + Math.max(0, dt), OP_DT * MAX_STEPS);
  while (op.acc >= OP_DT - 1e-9) {
    op.acc -= OP_DT;
    for (const id of op.held) {
      const c = controlOf(op, id);
      if (!c || !dispatch(op.m, c.cmd, c.arg).ok) op.held.delete(id); // a limit or a lock: the lever springs back
    }
    const before = op.guard ? op.guard.before(op.m.s) : null;
    op.m.def.step(op.m.s, OP_DT);
    op.m.n += 1;
    if (op.guard) op.guard.after(op.m, before); // the world answers the motion: an obstacle, the ground
    trainStep(op);
  }
  if (op.m.s.estop && SEATED.has(op.state)) op.state = 'estop';
  else if (op.state === 'ready' || op.state === 'operating') op.state = op.unit.busy(op.m.s) || op.held.size ? 'operating' : 'ready';
  return op;
}

function trainStep(op) {
  const steps = op.unit.steps || [];
  if (op.stepAt >= steps.length) return;
  if (steps[op.stepAt].done(op.m.s)) { op.done.push({ id: steps[op.stepAt].id, n: op.m.n }); op.stepAt += 1; }
}
/** Back to the first step of the training run (the machine stays as it is). */
export function restartSteps(op) { op.stepAt = 0; op.done = []; }

/** Everything the instruments and the panel show. */
export function readout(op) {
  const view = viewOf(op.m);
  const steps = op.unit.steps || [];
  return {
    state: op.state,
    view,
    gauges: op.unit.gauges.map((g) => ({ id: g.id, value: g.of(view), unit: g.unit || '', max: g.max || null, warn: g.warn ? Boolean(g.warn(view)) : false })),
    on: Object.fromEntries(op.unit.controls.filter((c) => c.on).map((c) => [c.id, Boolean(c.on(op.m.s))])),
    held: [...op.held],
    step: op.stepAt < steps.length ? steps[op.stepAt].id : null,
    stepAt: op.stepAt,
    steps: steps.length,
    warnings: op.unit.warnings ? op.unit.warnings(view) : [],
  };
}
