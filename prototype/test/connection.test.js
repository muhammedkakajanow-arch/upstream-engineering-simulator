// Making a connection (ROADMAP 1h.7a): what the machine allows, where the picture has the stand, and the panel at the left hand.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { FIXED_DT, createMachine, dispatch, tick, viewOf } from '../src/ops/machine.js';
import { moduleById } from '../src/ops/index.js';
import { CONNECTION as C } from '../src/ops/modules/connection.js';
import { BLOCK_HIGH, BLOCK_LOW, blockY } from '../src/scene/opsBinding.js';
import { LINKS, STAND, createStand, elevatorAt, stepStand } from '../src/scene/standPose.js';
import { PEOPLE } from '../src/core/loadPlan.js';
import { HANDS, beginAt } from '../src/hands/points.js';
import { flatOn, gripOf, gripPoint, tipOf } from '../src/hands/grip.js';
import { decodeNavGrid, floorAt } from '../src/nav/navGrid.js';
import { palm } from '../src/people/acts.js';
import { about, add, dot, len, mul, sub, turn } from '../src/people/math.js';
import { readPeople } from '../src/people/model.js';
import { createMotion, createRig, placeOf, solve, stepMotion } from '../src/people/motion.js';
import { seededRng } from '../src/learn/rng.js';
import { ASSETS, readGlb } from './glb.js';

const connection = moduleById('connection');
const make = (over) => createMachine(connection.machine, over);
const run = (m, seconds) => { for (let k = Math.round(seconds / FIXED_DT); k > 0; k--) tick(m); return m; };
const v = (m) => viewOf(m);
const infoOf = (name) => JSON.parse(readFileSync(ASSETS + `equipment/${name}.json`, 'utf8'));
const HUNG = { height: 0.7, seat: 0, slips: true, slipsPos: 1, connected: false, load: 0, brake: false, brakePos: 0 };

const HELD = { ...HUNG, height: 0.95, stand: 'held', shut: true, shutPos: 1, holds: 'stand' }, SET = { ...HELD, height: C.stand + C.gap, seat: C.stand, stand: 'stabbed' };
// drilling, before the stand, at the board, with the stand above the joint, in the joint, with the wrench at it, tight
const BEGIN = [{}, { ...HUNG, height: 0.815, links: true, linksPos: 1 }, { ...HELD, links: true, linksPos: 1 }, HELD, SET, { ...SET, wrench: true, wrenchPos: 1 }, { ...SET, wrench: true, wrenchPos: 1, stand: 'string', holds: 'string', spin: 1, torque: 1 }];

/** Everything that must be true at every moment, whatever somebody does with the switches. */
function wrongWith(s, w) {
  const out = [], say = (bad, text) => { if (bad) out.push(text); };
  say(!s.connected && !s.slips, 'nothing holds the string');
  say(s.connected && !s.slips && w.load < 0.5, 'the hook carries nothing though the slips are out');
  say((w.stand === 'held' || (w.stand === 'stabbed' && s.spin < 1)) && !(s.shut && s.holds === 'stand'), 'nothing holds the stand');
  say(w.stand === 'held' && s.linksPos < 0.98 && s.linksPos > 0.02 && s.height < s.stub + C.clear - 0.012, 'the stand swings through the joint');
  say(w.stand === 'held' && s.height < s.stub + C.stand - 1e-4 && s.linksPos < 0.02, 'the stand is below the joint');
  say(s.wrenchPos > 0.05 && !s.slips, 'the wrench is at a pipe that nothing holds');
  say(s.wrenchPos > 0.05 && w.stand !== 'stabbed' && w.stand !== 'string' && s.height < s.stub + C.over - 0.002, 'the drive touches the wrench');
  say(s.job && s.wrenchPos < 1, 'the wrench works although it is not there');
  say(s.rpm > 0 && (s.slips || (s.shut && s.linksPos < 0.3)), 'the string turns in the slips or in the elevator');
  say(s.shut && !s.holds && s.linksPos > 0.02 && s.linksPos < 0.3 && (s.connected || s.height - s.seat < 0.024), 'the closed elevator swings into the pipe');
  say(s.pumps && !s.connected, 'the pumps deliver into the open');
  say(s.connected && w.stand === 'stabbed', 'the drive sits on a joint that is not tight');
  say(s.spin < 1 && s.torque > 0, 'tightened before it was spun in');
  say(s.height < -1e-6 || s.height > 1, 'the block is out of its way');
  return out;
}

describe('the machine while a stand is added', () => {
  it('never leaves a pipe without something that holds it, whatever is tried', () => {
    const cmds = Object.keys(connection.machine.commands), seen = new Set();
    for (let seed = 1; seed <= 200; seed++) {
      const rng = seededRng(seed * 37), m = make(BEGIN[seed % BEGIN.length]);
      for (let k = 0; k < 220; k++) {
        const cmd = rng() < 0.35 ? 'lever' : cmds[Math.floor(rng() * cmds.length)];
        dispatch(m, cmd, cmd === 'lever' ? Math.floor(rng() * 5) - 2 : undefined);
        for (let i = Math.round((rng() * rng() * 8) / FIXED_DT); i > 0; i--) {
          tick(m);
          const w = v(m), bad = wrongWith(m.s, w);
          seen.add(w.stand + ' ' + w.joint);
          if (bad.length) throw new Error(`seed ${seed} step ${k} ${cmd}: ${bad.join(', ')} ${JSON.stringify(m.s)}`);
        }
      }
    }
    for (const x of ['rack open', 'leaned open', 'held open', 'stabbed stabbed', 'stabbed turning', 'stabbed spun', 'string tight']) expect([...seen]).toContain(x);
  }, 60000);
  it('brings a stand only to an open elevator that waits at the right height', () => {
    for (const [over, comes] of [[{ height: 0.815 }, true], [{ height: 0.78 }, false], [{ height: 0.86 }, false], [{ height: 0.815, shut: true, shutPos: 1 }, false], [{ height: 0.815, links: false, linksPos: 0 }, false]]) {
      const m = run(make({ ...HUNG, links: true, linksPos: 1, ...over }), 6);
      expect(v(m).stand, JSON.stringify(over)).toBe(comes ? 'leaned' : 'rack');
    }
  });
  it('lets the fast speed hurt the thread and the slow one not', () => {
    for (const [lever, hard] of [[-1, false], [-2, true]]) {
      const m = make(HELD);
      dispatch(m, 'lever', lever);
      let hit = false;
      for (let k = 0; k < 6 / FIXED_DT; k++) { tick(m); hit = hit || v(m).hit; }
      expect(v(m).stand).toBe('stabbed');
      expect(hit, String(lever)).toBe(hard);
    }
  });
  it('has the top drive on the new stand as soon as it stands in the joint', () => {
    const m = make({ ...HUNG, height: C.stand + C.gap, seat: C.stand, stand: 'string', spin: 1, torque: 1, shut: true, shutPos: 1, holds: 'string' });
    expect(dispatch(m, 'connect')).toEqual({ ok: true, key: null });
  });
});

describe('the picture of the stand', () => {
  const at = (h, links, fx) => stepStand(createStand(), { lean: 0, lifted: false, stub: 0, spin: 0, torque: 0, ...fx }, { block: blockY(h), links }, 1 / 60);
  const top = (p) => p.at.map((q, i) => q + p.up[i] * STAND.length);
  it('uses the way of the block that the model is built for', () => {
    expect(STAND.length).toBeCloseTo(C.stand * (BLOCK_HIGH - BLOCK_LOW), 6);
    const { moves } = infoOf('drill_floor');
    expect(moves.rn_head.range[1]).toBeGreaterThan(blockY(C.joint) - BLOCK_LOW); // the wrench reaches the highest joint that is allowed
    expect(infoOf('top_drive').moves.links.range[1]).toBeCloseTo(LINKS.swing, 3);
  });
  it('leans into the elevator at the racking board and hangs straight above the joint afterwards', () => {
    const h = (C.board[0] + C.board[1]) / 2, E = elevatorAt(blockY(h), 1), leaned = at(h, 1, { stand: 'elevator' });
    // the axis of the pipe passes through the elevator, whose upper edge is just below the thick end
    const along = dot(sub(E, leaned.at), leaned.up), off = len(sub(E, add(leaned.at, mul(leaned.up, along))));
    expect(off).toBeLessThan(0.03);
    expect(STAND.length - along).toBeGreaterThan(STAND.box * 0.5);
    expect(STAND.length - along).toBeLessThan(2.2);
    const hung = at(C.clear + 0.01, 0, { stand: 'elevator', lifted: true }), s = createStand();
    let p = hung;
    for (let k = 0; k < 600; k++) p = stepStand(s, { stand: 'elevator', lifted: true, lean: 1 }, { block: blockY(C.clear + 0.01), links: 0 }, 1 / 60);
    expect(Math.hypot(p.at[0], p.at[2])).toBeLessThan(0.02);
    expect(p.at[1]).toBeGreaterThan(blockY(0)); // its end is above the joint
    expect(p.up[1]).toBeGreaterThan(0.9999);
  });
  it('goes on without a jump from the elevator into the joint and into the string', () => {
    const s = createStand(), fx = { stand: 'elevator', lifted: true, lean: 1, stub: 0, spin: 0, torque: 0 }, h = C.stand + C.gap;
    let p;
    for (let k = 0; k < 600; k++) p = stepStand(s, fx, { block: blockY(h), links: 0 }, 1 / 60);
    const q = stepStand(s, { ...fx, stand: 'joint' }, { block: blockY(h), links: 0 }, 1 / 60);
    expect(len(sub(p.at, q.at))).toBeLessThan(0.13);
    const done = stepStand(s, { ...fx, stand: 'joint', spin: 1, torque: 1 }, { block: blockY(h), links: 0 }, 1 / 60);
    expect(done.at).toEqual([0, blockY(0), 0]);
    expect(top(done)[1]).toBeCloseTo(blockY(C.stand), 3); // the drive finds the upper end where the model has it
    expect(done.turn).toBeCloseTo(0, 6);
  });
  it('never leaves the mast or the floor on its way', () => {
    const s = createStand(), way = [[0.815, 0, 1, 'rack', 0], [0.815, 1, 1, 'rack', 1], [0.815, 1, 1, 'elevator', 0], [0.95, 1, 1, 'elevator', 1], [0.95, 0, 1, 'elevator', 1], [0.8933, 0, 1, 'elevator', 1], [0.8933, 0, 1, 'joint', 0]];
    for (let n = 1; n < way.length; n++) for (let k = 0; k <= 120; k++) {
      const u = k / 120, a = way[n - 1], b = way[n], mix = (i) => a[i] + (b[i] - a[i]) * u;
      const p = stepStand(s, { stand: b[3], lean: b[3] === 'rack' ? mix(4) : 1, lifted: b[3] === 'elevator' && mix(0) > C.lifts, stub: 0, spin: 0, torque: 0 }, { block: blockY(mix(0)), links: mix(1) }, 1 / 60);
      for (const q of [p.at, top(p)]) { expect(Math.max(Math.abs(q[0]), Math.abs(q[2]))).toBeLessThan(3.2); expect(q[1]).toBeGreaterThan(7.04); }
      expect(Math.hypot(...p.up)).toBeCloseTo(1, 6);
    }
  });
});

describe('the panel for the pipe', () => {
  const packed = inflateSync(readFileSync(ASSETS + PEOPLE[0])), RIG = createRig(readPeople(packed.buffer.slice(packed.byteOffset, packed.byteOffset + packed.byteLength)).jointsOf('player'));
  const { nodes, rows } = readGlb('equipment/pipe_panel.glb'), info = infoOf('pipe_panel');
  const PARTS = HANDS.connection.points.filter((p) => p.model === 'pipe_panel').map((p) => {
    const own = nodes.filter((n) => n.id === 'move_' + p.move), points = [], m = info.moves[p.move];
    for (const n of own) { const pts = n.points(); points.push(...pts); const idx = rows(n.prim.indices).map((r) => pts[r[0]]); for (let i = 0; i + 2 < idx.length; i += 3) points.push(mul(add(add(idx[i], idx[i + 1]), idx[i + 2]), 1 / 3)); }
    return { ...p, pivot: own[0].at, axis: m.axis, range: m.range, kind: m.kind, points };
  });
  const moved = (part, x) => part.points.map((q) => (part.kind === 'slide' ? add(q, mul(part.axis, x)) : add(part.pivot, turn(about(part.axis, x), sub(q, part.pivot)))));
  it('has a control for every command that the desk does not have', () => {
    const desk = infoOf('driller_desk'), names = connection.controls.map((c) => c.id), cmds = Object.keys(connection.machine.commands);
    for (const p of HANDS.connection.points) {
      expect((p.model === 'pipe_panel' ? info : desk).moves[p.move], p.id).toBeTruthy();
      if (p.cmd) expect(cmds, p.id).toContain(p.cmd); else expect(names, p.id).toContain(p.control);
    }
    const reached = HANDS.connection.points.map((p) => p.control).filter(Boolean), pressed = HANDS.connection.points.map((p) => p.cmd).filter(Boolean);
    for (const c of connection.controls) expect(reached.includes(c.id) || pressed.includes(c.cmd) || pressed.includes(c.on), c.id).toBe(true);
  });
  it('is worked from one place on free floor, a step to the left of the desk', () => {
    const b = readFileSync(ASSETS + 'models/site_nav.bin'), grid = decodeNavGrid(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)), home = beginAt('connection', 0);
    for (const part of PARTS) {
      expect(part.stand).toEqual(PARTS[0].stand);
      const [x, y, z] = part.stand;
      expect(floorAt(grid, x, z, y)).not.toBe(null);
      expect(Math.hypot(x - home.x, z - home.z)).toBeLessThan(0.6);
      const at = { x, y, z, yaw: home.yaw + Math.PI };
      for (const w of part.range) {
        const m = createMotion(RIG, { ...at, seed: 0.3 }), hands = gripOf(part, w, { from: HANDS.connection.from, side: part.side });
        for (let i = 0; i < 100; i++) { stepMotion(m, 1 / 60, { ...at, pose: 'work', stoop: true, hands, look: gripPoint(part, w) }); solve(m); }
        expect(len(sub(placeOf(m, part.side ? 'handR' : 'handL'), hands[part.side].at)), part.id).toBeLessThan(0.02);
      }
    }
  });
  it('is touched where its knobs and buttons really are, from above', () => {
    for (const part of PARTS) for (const w of part.range) {
      const h = gripOf(part, w, { from: HANDS.connection.from, side: part.side })[part.side], pts = moved(part, w);
      const q = flatOn(part) ? add(h.at, tipOf(part.side, h.dir, h.thumb)) : add(add(h.at, mul(h.dir, 0.085)), mul(palm(part.side, h.dir, h.thumb), 0.03));
      expect(pts.reduce((d, x) => Math.min(d, len(sub(x, q))), Infinity), part.id).toBeLessThan(0.035);
      expect(dot(h.dir, part.axis), part.id).toBeGreaterThan(0.4);
    }
  });
});
