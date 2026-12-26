// The learner's hands on the controls of a machine (ROADMAP 1h.4): the controls exist in the models, the hands
// get there and stay there while the part moves, the machine hears of it at the moment of contact.
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { PEOPLE } from '../src/core/loadPlan.js';
import { HANDS, PER_MACHINE, actionOf, beginAt, machineNear, pointOf } from '../src/hands/points.js';
import { gripOf, gripPoint, tipOf } from '../src/hands/grip.js';
import { REACH, TIMES, answer, begin, busy, createHands, letGo, standFor, stepHands, withinReach } from '../src/hands/reach.js';
import { add, dot, len, mul, sub, turn, about } from '../src/people/math.js';
import { palm } from '../src/people/acts.js';
import { readPeople, shapeOf } from '../src/people/model.js';
import { BONES, createMotion, createRig, placeOf, solve, stepMotion } from '../src/people/motion.js';
import { act, createTraining, tickTraining, trainingView } from '../src/ops/training.js';
import { moduleById } from '../src/ops/index.js';
import { ASSETS, readGlb } from './glb.js';

const packed = inflateSync(readFileSync(ASSETS + PEOPLE[0])), FILE = readPeople(packed.buffer.slice(packed.byteOffset, packed.byteOffset + packed.byteLength));
const RIG = createRig(FILE.jointsOf('player')), DT = 1 / 60, FROM = [1, 0, 0], FLOOR = beginAt('mudPump', 0).y;
const glb = new Map(), file = (n) => { if (!glb.has(n)) glb.set(n, { ...readGlb(`equipment/${n}.glb`), info: JSON.parse(readFileSync(ASSETS + `equipment/${n}.json`, 'utf8')) }); return glb.get(n); };
const POINTS = HANDS.mudPump.points;
function partOf(p) {
  const { nodes, info } = file(p.model), own = nodes.filter((n) => n.id === 'move_' + p.move);
  // points all over the surface, not only its corners
  const skin = own.flatMap((n) => { const pts = n.points(), idx = file(p.model).rows(n.prim.indices).map((r) => pts[r[0]]), out = [...pts]; for (let i = 0; i + 2 < idx.length; i += 3) for (const [a, b, c] of [[1, 1, 1], [1, 1, 0], [0, 1, 1], [1, 0, 1], [2, 1, 1], [1, 2, 1], [1, 1, 2]]) out.push(mul(add(add(mul(idx[i], a), mul(idx[i + 1], b)), mul(idx[i + 2], c)), 1 / (a + b + c))); return out; });
  return { ...p, pivot: own[0].at, axis: info.moves[p.move].axis, range: info.moves[p.move].range, kind: info.moves[p.move].kind, points: skin };
}
/** The points of the part as it stands at v. */
const moved = (part, v) => part.points.map((q) => (part.kind === 'slide' ? add(q, mul(part.axis, v)) : add(part.pivot, turn(about(part.axis, v), sub(q, part.pivot)))));
const nearest = (pts, q) => pts.reduce((d, x) => Math.min(d, len(sub(x, q))), Infinity);
const steps = (part, n = 5) => Array.from({ length: n + 1 }, (_, i) => part.range[0] + ((part.range[1] - part.range[0]) * i) / n);

describe('controls that hands can work', () => {
  it('are moves of the models and commands of the machine', () => {
    const module = moduleById('mudPump');
    for (const p of POINTS) {
      expect(PER_MACHINE.has(p.model), p.id).toBe(true);
      expect(file(p.model).info.moves[p.move], p.id).toBeTruthy();
      if (p.cmd) expect(module.machine.commands[p.cmd], p.id).toBeTruthy();
      else expect(module.controls.some((c) => c.id === p.control), p.id).toBe(true);
      if (p.behind) { expect(pointOf('mudPump', p.opener), p.id).toBeTruthy(); expect(trainingView(createTraining(module, 'practice', { seed: 1, byHand: true })).machine).toHaveProperty(p.behind); }
    }
  });
  it('are grasped where the part really is, wherever it stands', () => {
    for (const p of POINTS) {
      const part = partOf(p);
      for (const v of steps(part)) {
        const pts = moved(part, v);
        gripOf(part, v, { from: FROM, turned: v, side: p.side }).forEach((h, i) => {
          if (!h) return;
          // a finger tip on the button, or the middle of the closed hand on the bar
          const q = p.how === 'press' ? add(h.at, tipOf(i, h.dir, h.thumb)) : add(add(h.at, mul(h.dir, 0.085)), mul(palm(i, h.dir, h.thumb), 0.03));
          if (p.how !== 'wheel' || h.grip > 0.5) expect(nearest(pts, q), `${p.id} at ${v.toFixed(2)}`).toBeLessThan(p.how === 'wheel' ? 0.04 : 0.03);
        });
      }
    }
  });
  it('are within an arm\'s length of somebody who stands in front of them and bends if need be', () => {
    for (const p of POINTS) {
      const part = partOf(p), foot = standFor(gripPoint(part, 0), FROM, p.how === 'wheel' ? null : p.side, p.far || 0.5), at = { x: foot[0] + 0.1, y: FLOOR, z: foot[2], yaw: -Math.PI / 2 };
      const h = gripPoint(part, 0)[1] - FLOOR;
      expect(h, p.id).toBeGreaterThan(REACH.low);
      expect(h, p.id).toBeLessThan(REACH.high);
      for (const v of steps(part, 4)) {
        const m = createMotion(RIG, { ...at, seed: 0.3 }), hands = gripOf(part, v, { from: FROM, turned: v, side: p.side });
        for (let i = 0; i < 100; i++) { stepMotion(m, DT, { ...at, pose: 'work', stoop: true, hands, look: gripPoint(part, v) }); solve(m); }
        hands.forEach((g, i) => { if (g) expect(len(sub(placeOf(m, i ? 'handR' : 'handL'), g.at)), `${p.id} at ${v.toFixed(2)}`).toBeLessThan(0.02); });
      }
    }
  });
  it('the back of the hand is to be seen on a wheel, not the palm', () => {
    for (const p of POINTS.filter((x) => x.how === 'wheel')) {
      const part = partOf(p);
      for (const v of steps(part, 9)) gripOf(part, v, { from: FROM, turned: v }).forEach((h, i) => { expect(dot(palm(i, h.dir, h.thumb), FROM), `${p.id} hand ${i} at ${v.toFixed(2)}`).toBeLessThan(0.25); });
    }
  });
});

describe('one hold', () => {
  const lever = partOf(pointOf('mudPump', 'bleed_valve'));
  function run(part, job, moves, seconds = 12) {
    const h = createHands(), seen = [];
    let v = part.range[0], t = 0;
    begin(h, { part, from: FROM, ...job });
    for (; t < seconds && busy(h); t += DT) {
      const out = stepHands(h, DT, { value: v });
      if (out.event) seen.push([out.event, h.phase, t]);
      if (out.event === 'contact') answer(h, moves);
      if (moves && h.phase === 'follow') v = Math.min(part.range[1], v + DT * 1.2);
    }
    return { h, seen, t, v };
  }
  it('gives the command when the hand is there, goes along to the end and lets go', () => {
    const a = run(lever, { side: 0 }, true);
    expect(a.seen.map((s) => s[0])).toEqual(['contact', 'done']);
    expect(a.seen[0][2]).toBeGreaterThan(TIMES.reach);
    expect(a.v).toBeCloseTo(lever.range[1], 5);
    expect(a.t).toBeLessThan(3);
    expect(run(lever, { side: 0 }, true)).toEqual(a);
  });
  it('a control that does not give way is let go at once', () => {
    const a = run(lever, { side: 0 }, false);
    expect(a.seen.map((s) => s[0])).toEqual(['contact', 'done']);
    expect(a.v).toBe(lever.range[0]);
    expect(a.t).toBeLessThan(1.8);
  });
  it('a button goes in and comes out again; a second hold waits for the first', () => {
    const part = partOf(pointOf('mudPump', 'stop')), h = createHands(), depth = [];
    expect(begin(h, { part, side: 1, from: FROM })).toBe(true);
    expect(begin(h, { part, side: 1, from: FROM })).toBe(false);
    while (busy(h)) depth.push(stepHands(h, DT, { value: 0 }).pressed);
    expect(Math.max(...depth)).toBeCloseTo(1, 2);
    expect(depth[0]).toBe(0);
    expect(depth[depth.length - 1]).toBe(0);
  });
  it('can be broken off, and the machine then hears nothing', () => {
    const h = createHands(), seen = [];
    begin(h, { part: lever, side: 0, from: FROM });
    stepHands(h, 0.1, { value: 0 });
    letGo(h);
    while (busy(h)) seen.push(stepHands(h, DT, { value: 0 }).event);
    expect(seen).not.toContain('contact');
  });
});

describe('what is within reach', () => {
  const list = POINTS.map((p) => ({ id: p.id, at: gripPoint(partOf(p), 0) }));
  it('from where one begins: the box and the two levers, not the valves further along', () => {
    const at = beginAt('mudPump', 0), ids = withinReach(list, at).map((p) => p.id);
    expect(ids).toEqual(expect.arrayContaining(['stop', 'cover', 'relief']));
    expect(ids).not.toContain('suction_valve');
    expect(withinReach(list, { ...at, yaw: at.yaw + Math.PI })).toEqual([]);
    expect(withinReach(list, { ...at, y: 0 }).map((p) => p.id)).not.toContain('discharge_valve');
  });
  it('the machine beside which one stands offers itself', () => {
    const a = beginAt('mudPump', 0), b = beginAt('mudPump', 1);
    expect(machineNear(a.x, a.y, a.z)).toMatchObject({ module: 'mudPump', n: 0, item: 'hs-mud-pump-1' });
    expect(machineNear(b.x, b.y, b.z)).toMatchObject({ n: 1, item: 'hs-mud-pump-2' });
    expect(machineNear(0, 7.2, 0)).toBe(null);
  });
});

describe('the lesson on foot', () => {
  const see = (t, id) => trainingView(t).controls.find((c) => c.id === id);
  const go = (t, s) => { for (let i = 0; i < s * 10; i++) tickTraining(t, 0.1); };
  it('has the flap of the box as one more control, and the other lessons do not', () => {
    const m = moduleById('mudPump'), on = createTraining(m, 'practice', { seed: 1, byHand: true }), off = createTraining(m, 'practice', { seed: 1 });
    expect(see(on, 'cover')).toBeTruthy();
    expect(see(off, 'cover')).toBeFalsy();
    expect(trainingView(on).machine.coverOpen).toBe(false);
    expect(act(on, 'openCover').ok).toBe(true);
    go(on, 1.5);
    expect(trainingView(on).machine.coverOpen).toBe(true);
  });
  it('every guided and assessed lesson can be done with what the hands reach', () => {
    const m = moduleById('mudPump');
    for (const l of m.lessons.filter((x) => x.mode !== 'learn')) {
      const t = createTraining(m, l.id, { seed: 3, byHand: true });
      // what is looked at, repaired or chosen as a condition stays in the details of the lesson
      for (const c of trainingView(t).controls.filter((x) => !/^(inspect|repair|condition)/.test(x.id))) {
        const cmds = c.actions.map((a) => a.cmd);
        expect(POINTS.some((p) => p.control === c.id) || cmds.every((cmd) => POINTS.some((p) => p.cmd === cmd)), `${l.id}: ${c.id}`).toBe(true);
      }
    }
  });
  it('a button without a control of its own still says what it does', () => {
    const t = createTraining(moduleById('mudPump'), 'practice', { seed: 1, byHand: true }), controls = trainingView(t).controls;
    expect(actionOf(pointOf('mudPump', 'stop'), controls)).toMatchObject({ cmd: 'stop' });
    expect(actionOf(pointOf('mudPump', 'suction_valve'), controls)).toMatchObject({ cmd: 'openSuction' });
  });
});

describe('finger tips', () => {
  it('are where the hands think they are', () => { // measured on the mesh of the player, so that a press ends on the button
    const { bones, weights } = FILE.data, shape = shapeOf(FILE, 'player');
    for (const side of [0, 1]) {
      const dir = [0, 0, 1], thumb = [side ? 1 : -1, 0, 0], at = [side ? -0.16 : 0.16, 1.2, 0.36], m = createMotion(RIG, { seed: 0.3 }), b = BONES.indexOf(side ? 'fing2R' : 'fing2L'), tip = add(at, tipOf(side, dir, thumb));
      const hands = [null, null];
      hands[side] = { at, dir, thumb, grip: 0.12 };
      for (let i = 0; i < 100; i++) { stepMotion(m, DT, { x: 0, y: 0, z: 0, yaw: 0, pose: 'work', hands }); solve(m); }
      const M = m.bones.subarray(b * 16, b * 16 + 16), [, first, count] = FILE.parts.find((p) => p[0] === 'hands');
      let d = Infinity;
      for (let i = first; i < first + count; i++) for (let k = 0; k < 4; k++) if (bones[i * 4 + k] === b && weights[i * 4 + k] > 150) d = Math.min(d, len(sub([0, 1, 2].map((r) => M[r] * shape[i * 3] + M[4 + r] * shape[i * 3 + 1] + M[8 + r] * shape[i * 3 + 2] + M[12 + r]), tip)));
      expect(d, side ? 'right' : 'left').toBeLessThan(0.02);
    }
  });
});
