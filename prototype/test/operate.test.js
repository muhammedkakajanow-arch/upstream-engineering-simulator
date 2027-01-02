// The first-person operator framework and the five machines of the field (ROADMAP 1k).
import { describe, expect, it } from 'vitest';
import { createOperator, enter, leave, press, release, emergency, pause, stepOperator, readout, ENTER_S, EXIT_S, OP_STATES } from '../src/ops/operate.js';
import { ctuUnit, slicklineUnit, pickupUnit, craneUnit, workoverUnit } from '../src/ops/units/index.js';
import { CTU } from '../src/ops/units/ctu.js';
import { SLICKLINE } from '../src/ops/units/slickline.js';
import { PICKUP } from '../src/ops/units/pickup.js';
import { CRANE_GEO, CRANE_LOADS, capacity } from '../src/ops/units/crane.js';
import { WORKOVER_GEO, crownAt } from '../src/ops/units/workover.js';

const run = (op, seconds, dt = 1 / 30) => { for (let t = 0; t < seconds; t += dt) stepOperator(op, dt); return op; };
const sit = (unit, over) => { const op = createOperator(unit, over); enter(op); run(op, ENTER_S + 0.1); return op; };
const ok = (op, id, arg) => { const r = press(op, id, arg); expect(r, `${id}: ${r.key}`).toMatchObject({ ok: true }); return r; };
const until = (op, cond, limit = 600) => { let t = 0; while (!cond(op) && t < limit) { stepOperator(op, 1 / 30); t += 1 / 30; } expect(cond(op), `not reached in ${limit} s`).toBe(true); return t; };

describe('operator framework', () => {
  it('goes through its explicit states', () => {
    const op = createOperator(ctuUnit);
    expect(OP_STATES).toEqual(['idle', 'entering', 'ready', 'operating', 'paused', 'estop', 'exiting']);
    expect(op.state).toBe('idle');
    expect(press(op, 'hpu').key).toBe('not_seated');
    expect(enter(op)).toBe(true);
    expect(op.state).toBe('entering');
    expect(enter(op)).toBe(false);
    run(op, ENTER_S + 0.05);
    expect(op.state).toBe('ready');
    expect(pause(op, true)).toBe(true);
    expect(op.state).toBe('paused');
    expect(press(op, 'hpu').key).toBe('not_seated');
    pause(op, false);
    expect(op.state).toBe('ready');
    expect(leave(op)).toBe(true);
    expect(op.state).toBe('exiting');
    run(op, EXIT_S + 0.05);
    expect(op.state).toBe('idle');
  });
  it('the emergency stop locks every control but its reset', () => {
    const op = sit(ctuUnit);
    ok(op, 'hpu');
    run(op, CTU.powerUp + 0.5);
    ok(op, 'estop');
    stepOperator(op, 0.05);
    expect(op.state).toBe('estop');
    expect(press(op, 'grip').key).toBe('estop');
    run(op, 2);
    ok(op, 'reset');
    stepOperator(op, 0.05);
    expect(op.state).toBe('ready');
    expect(emergency(op).ok).toBe(true); // also from outside the cab
  });
  it('is deterministic: the same presses at the same steps give the same state', () => {
    const go = () => { const op = sit(slicklineUnit); ok(op, 'power'); run(op, 4); ok(op, 'brake'); ok(op, 'run'); run(op, 20); return JSON.stringify(op.m.s); };
    expect(go()).toBe(go());
  });
});

describe('coiled tubing unit', () => {
  it('runs the eight training steps from power on to shut down', () => {
    const op = sit(ctuUnit);
    const step = () => readout(op).step;
    expect(step()).toBe('power');
    expect(press(op, 'run').key).toBe('no_power');
    ok(op, 'hpu');
    until(op, () => step() === 'prepare');
    expect(press(op, 'run').key).toBe('no_grip');
    ok(op, 'grip'); ok(op, 'stripper'); ok(op, 'brake');
    stepOperator(op, 0.05);
    expect(step()).toBe('run');
    for (let i = 0; i < 9; i++) ok(op, 'faster'); // 30 m/min
    ok(op, 'run');
    until(op, () => step() === 'monitor');
    expect(op.m.s.depth).toBeGreaterThanOrEqual(15);
    const v = readout(op).view;
    expect(v.speed).toBeGreaterThan(0);
    expect(v.reelTurn).toBeCloseTo(v.travel / CTU.reelWrap, 9); // the reel follows the tubing
    ok(op, 'pump');
    until(op, () => step() === 'stop');
    expect(readout(op).view.circulating).toBeGreaterThan(CTU.whp);
    expect(press(op, 'grip').key).toBe('moving');
    ok(op, 'stop');
    until(op, () => step() === 'pull');
    const deep = op.m.s.depth;
    ok(op, 'pull');
    run(op, 1);
    expect(readout(op).view.speed).toBeLessThan(0);
    expect(op.m.s.depth).toBeLessThan(deep);
    until(op, () => step() === 'shutdown');
    expect(op.m.s.depth).toBe(0);
    expect(press(op, 'hpu').key).toBe('still_working');
    ok(op, 'pump');
    run(op, 3);
    ok(op, 'brake'); ok(op, 'grip'); ok(op, 'stripper'); ok(op, 'hpu');
    until(op, () => step() === null);
    expect(readout(op).stepAt).toBe(ctuUnit.steps.length);
  });
  it('cannot release the grip or open the stripper with tubing in the well', () => {
    const op = sit(ctuUnit);
    ok(op, 'hpu'); run(op, 5); ok(op, 'grip'); ok(op, 'stripper'); ok(op, 'brake'); ok(op, 'run');
    run(op, 10);
    ok(op, 'stop'); run(op, 3);
    expect(press(op, 'grip').key).toBe('tubing_in_well');
    expect(press(op, 'stripper').key).toBe('well_open');
  });
  it('shows the injector pushing at shallow depth and the tubing pulling when deep', () => {
    const view = (depth, v) => ctuUnit.machine.view({ ...ctuUnit.machine.initial, depth, v });
    expect(view(5, 20).weight).toBeLessThan(0);
    expect(view(1000, 20).weight).toBeGreaterThan(0);
    expect(view(1000, -20).weight).toBeGreaterThan(view(1000, 20).weight); // pulling out: friction adds
  });
  it('stops on the emergency stop and trips the pump', () => {
    const op = sit(ctuUnit);
    ok(op, 'hpu'); run(op, 5); ok(op, 'grip'); ok(op, 'stripper'); ok(op, 'brake'); ok(op, 'pump'); ok(op, 'run');
    run(op, 6);
    ok(op, 'estop');
    run(op, 2);
    expect(op.m.s.v).toBe(0);
    expect(op.m.s.pump).toBe(false);
    expect(op.m.s.brake).toBe(true);
  });
});

describe('slickline unit', () => {
  it('runs in and out; depth, drum and tension follow', () => {
    const op = sit(slicklineUnit, { bottom: 60 });
    ok(op, 'power'); run(op, SLICKLINE.powerUp + 0.5); ok(op, 'brake'); ok(op, 'run');
    run(op, 10);
    const v = readout(op).view;
    expect(v.depth).toBeGreaterThan(3);
    expect(v.drumTurn).toBeCloseTo(v.travel / SLICKLINE.drumR, 9);
    const runTension = v.tension;
    until(op, () => op.m.s.stopped === 'bottom');
    expect(op.m.s.depth).toBe(60);
    expect(readout(op).view.sitting).toBe(true);
    expect(readout(op).view.tension).toBeLessThan(runTension); // the toolstring sits down: the weight falls off
    expect(press(op, 'run').key).toBe('at_bottom');
    ok(op, 'pull');
    run(op, 3);
    expect(readout(op).view.tension).toBeGreaterThan(runTension); // pulling: friction adds to the weight
    until(op, () => op.m.s.stopped === 'surface');
    expect(press(op, 'power').key).toBe('still_working');
    ok(op, 'brake'); ok(op, 'power');
    until(op, () => readout(op).step === null);
  });
});

describe('field pickup', () => {
  it('drives forward, turns left with a positive steer and reverses', () => {
    const op = sit(pickupUnit, { x: 0, z: 0, yaw: 0 });
    expect(press(op, 'gearD').key).toBe('engine_off');
    ok(op, 'engine'); ok(op, 'gearD'); ok(op, 'gas');
    run(op, 3);
    expect(op.m.s.x).toBeGreaterThan(5); // yaw 0: to +x
    expect(Math.abs(op.m.s.z)).toBeLessThan(1e-9);
    ok(op, 'left');
    run(op, 2);
    expect(op.m.s.yaw).toBeGreaterThan(0.2);
    expect(op.m.s.z).toBeLessThan(0); // a left turn from east goes north (-z)
    release(op, 'left'); release(op, 'gas');
    ok(op, 'brake');
    run(op, 4);
    expect(op.m.s.v).toBe(0);
    release(op, 'brake');
    ok(op, 'gearR'); ok(op, 'gas');
    const x = op.m.s.x;
    run(op, 1.5);
    expect(op.m.s.v).toBeLessThan(0);
    expect(op.m.s.v).toBeGreaterThanOrEqual(-PICKUP.vBack);
    expect(press(op, 'gearD').key).toBe('moving');
    void x;
  });
  it('keeps to a turning circle of about twelve metres', () => {
    const r = PICKUP.wheelbase / Math.tan(PICKUP.steerMax);
    expect(2 * r).toBeGreaterThan(11);
    expect(2 * r).toBeLessThan(14);
  });
  it('stops dead on a bump and parks on release', () => {
    const op = sit(pickupUnit);
    ok(op, 'engine'); ok(op, 'gearD'); ok(op, 'gas'); run(op, 2);
    press(op, 'gas'); // already held
    const m = op.m;
    m.def.commands.bump.do(m.s, { x: 1, z: 2, yaw: 0.5 });
    expect(m.s).toMatchObject({ v: 0, x: 1, z: 2, yaw: 0.5 });
    leave(op);
    expect(op.m.s.gear).toBe('P');
  });
});

describe('mobile crane', () => {
  const base = { x: 0, z: 0, yaw: 0 };
  const setUp = (op) => { if (!op.m.s.engine) ok(op, 'engine'); ok(op, 'beamsOut'); run(op, 4); release(op, 'beamsOut'); ok(op, 'jacksDown'); run(op, 4); release(op, 'jacksDown'); };
  it('needs its outriggers before the boom moves', () => {
    const op = sit(craneUnit({ base }));
    ok(op, 'engine');
    expect(press(op, 'boomUp').key).toBe('outriggers');
    expect(press(op, 'jacksDown').key).toBe('beams_in');
    setUp(op);
    expect(readout(op).view.setUp).toBe(true);
    ok(op, 'boomUp'); run(op, 3); release(op, 'boomUp');
    expect(op.m.s.luff).toBeGreaterThan(CRANE_GEO.luffRest + 0.1);
    expect(press(op, 'jacksUp').key).toBe('boom_up');
  });
  it('hooks, lifts, slews, lowers and releases a load; it cannot put it through the ground', () => {
    // a load right under the hook of the raised boom
    const probe = sit(craneUnit({ base }));
    setUp(probe);
    ok(probe, 'boomUp'); run(probe, 8); release(probe, 'boomUp');
    const hook = readout(probe).view.hook;
    const L = CRANE_LOADS[0];
    const op = sit(craneUnit({ base, loads: [{ ...L, x: hook[0], y: 0, z: hook[2], yaw: 0 }] }));
    setUp(op);
    ok(op, 'boomUp'); run(op, 8); release(op, 'boomUp');
    expect(press(op, 'hook').key).toBe('no_load');
    ok(op, 'hoistDown');
    until(op, () => readout(op).view.near === L.id || op.held.size === 0, 30);
    release(op, 'hoistDown');
    expect(readout(op).view.near).toBe(L.id);
    ok(op, 'hook');
    expect(op.m.s.hooked).toBe(L.id);
    ok(op, 'hoistUp'); run(op, 3); release(op, 'hoistUp');
    const lifted = op.m.s.loads[0];
    expect(lifted.landed).toBe(false);
    expect(lifted.y).toBeGreaterThan(1);
    expect(press(op, 'hook').key).toBe('load_hanging');
    ok(op, 'slewLeft'); run(op, 4); release(op, 'slewLeft');
    expect(Math.hypot(op.m.s.loads[0].x - hook[0], op.m.s.loads[0].z - hook[2])).toBeGreaterThan(1);
    ok(op, 'hoistDown');
    until(op, () => op.m.s.loads[0].landed, 60);
    release(op, 'hoistDown');
    expect(op.m.s.loads[0].y).toBe(0); // on the ground, not in it
    ok(op, 'hook');
    expect(op.m.s.hooked).toBe(null);
  });
  it('the load moment indicator stops a lift beyond the capacity', () => {
    expect(capacity(5, true)).toBeGreaterThan(capacity(20, true));
    expect(capacity(5, false)).toBe(0);
    const probe = sit(craneUnit({ base }));
    setUp(probe);
    ok(probe, 'boomUp'); run(probe, 4); release(probe, 'boomUp');
    ok(probe, 'teleOut'); run(probe, 20); release(probe, 'teleOut');
    const v = readout(probe).view;
    const heavy = { id: 'heavy', mass: capacity(v.radius, true) * 1.5, lift: 2, top: 1, hx: 1, hz: 1 };
    const op = sit(craneUnit({ base, loads: [{ ...heavy, x: v.hook[0], y: 0, z: v.hook[2], yaw: 0 }] }));
    setUp(op);
    ok(op, 'boomUp'); run(op, 4); release(op, 'boomUp');
    ok(op, 'teleOut'); run(op, 20); release(op, 'teleOut');
    ok(op, 'hoistDown'); until(op, () => readout(op).view.near === 'heavy' || op.held.size === 0, 60); release(op, 'hoistDown');
    ok(op, 'hook');
    ok(op, 'hoistUp'); run(op, 4); release(op, 'hoistUp');
    expect(op.m.s.loads[0].landed).toBe(true);
    expect(readout(op).warnings).toContain('overload');
  });
});

describe('workover rig', () => {
  it('raises its mast over the well and pulls one joint of tubing', () => {
    const op = sit(workoverUnit);
    const hold = (id, s) => { ok(op, id); run(op, s); release(op, id); };
    ok(op, 'engine');
    expect(press(op, 'mastUp').key).toBe('jacks_up');
    hold('jacksDown', 4);
    hold('mastUp', 25);
    expect(op.m.s.mast).toBe(1);
    ok(op, 'mastLock');
    expect(press(op, 'mastDown').key).toBe('locked');
    hold('extend', 20);
    ok(op, 'extLock');
    ok(op, 'brake');
    const v = readout(op).view;
    expect(v.crown[0]).toBeLessThan(0); // over the well, behind the rear of the carrier
    expect(v.crown[1]).toBeGreaterThan(WORKOVER_GEO.floor + WORKOVER_GEO.latch + WORKOVER_GEO.joint + WORKOVER_GEO.blockLen);
    ok(op, 'speed');
    hold('hoist', 1);
    expect(press(op, 'elevator').key).toBe('not_at_coupling');
    ok(op, 'lower');
    until(op, () => op.held.size === 0, 30);
    hold('hoist', 0.55);
    ok(op, 'elevator');
    const before = readout(op).view.hookLoad;
    ok(op, 'slips');
    expect(readout(op).view.hookLoad).toBeGreaterThan(before + 50); // the string now hangs on the hook
    ok(op, 'hoist');
    until(op, () => op.m.s.pos >= WORKOVER_GEO.joint - 0.1, 60);
    release(op, 'hoist');
    ok(op, 'slips');
    expect(readout(op).view.pos).toBe(WORKOVER_GEO.joint);
    ok(op, 'breakOut');
    ok(op, 'layDown');
    expect(readout(op).view.laid).toBe(1);
    expect(press(op, 'brake').ok).toBe(true); // brake on
    ok(op, 'brake');
    ok(op, 'lower'); until(op, () => op.held.size === 0, 60);
    ok(op, 'brake');
    stepOperator(op, 0.05);
    expect(readout(op).step).toBe(null);
  });
  it('the crown is over the well only with the mast raised and extended', () => {
    const up = crownAt(WORKOVER_GEO.raised, 1);
    expect(up[1]).toBeGreaterThan(20);
    expect(up[0]).toBeCloseTo(-0.9, 1); // the block line hangs on the well axis, 0.9 m behind the rear of the carrier
    expect(crownAt(WORKOVER_GEO.raised, 0)[1]).toBeLessThan(up[1] - 7); // the top section not yet out
    expect(crownAt(0, 0)[1]).toBeLessThan(3.5); // lying on the carrier, over the cab
  });
});
