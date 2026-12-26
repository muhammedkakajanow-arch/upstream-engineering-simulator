// The desk of the driller worked with one's own hands (ROADMAP 1h.4c).
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { PEOPLE } from '../src/core/loadPlan.js';
import { HANDS, actionsOf, beginAt, machineNear, pointOf, wantedOf } from '../src/hands/points.js';
import { flatOn, gripOf, gripPoint, tipOf } from '../src/hands/grip.js';
import { REACH, withinReach } from '../src/hands/reach.js';
import { about, add, dot, len, mul, sub, turn } from '../src/people/math.js';
import { palm } from '../src/people/acts.js';
import { readPeople } from '../src/people/model.js';
import { createMotion, createRig, placeOf, solve, stepMotion } from '../src/people/motion.js';
import { act, advance, createTraining, tickTraining, trainingView } from '../src/ops/training.js';
import { moduleById } from '../src/ops/index.js';
import { DESK } from '../src/scene/console.js';
import { ASSETS, readGlb } from './glb.js';

const packed = inflateSync(readFileSync(ASSETS + PEOPLE[0])), RIG = createRig(readPeople(packed.buffer.slice(packed.byteOffset, packed.byteOffset + packed.byteLength)).jointsOf('player'));
const { nodes, rows } = readGlb('equipment/driller_desk.glb'), info = JSON.parse(readFileSync(ASSETS + 'equipment/driller_desk.json', 'utf8'));
const POINTS = HANDS.cabin.points, FROM = HANDS.cabin.from, HOME = beginAt('cabin', 0), DT = 1 / 60;
function partOf(p) {
  const own = nodes.filter((n) => n.id.startsWith('move_' + p.move + '__') || n.id === 'move_' + p.move), points = [];
  for (const n of own) { const pts = n.points(); points.push(...pts); const idx = rows(n.prim.indices).map((r) => pts[r[0]]); for (let i = 0; i + 2 < idx.length; i += 3) points.push(mul(add(add(idx[i], idx[i + 1]), idx[i + 2]), 1 / 3)); }
  return { ...p, pivot: own[0].at, axis: info.moves[p.move].axis, range: info.moves[p.move].range, kind: info.moves[p.move].kind, points };
}
const PARTS = POINTS.map(partOf);
const moved = (part, v) => part.points.map((q) => (part.kind === 'slide' ? add(q, mul(part.axis, v)) : add(part.pivot, turn(about(part.axis, v), sub(q, part.pivot)))));
const nearest = (pts, q) => pts.reduce((d, x) => Math.min(d, len(sub(x, q))), Infinity);
const steps = (part, n = 4) => Array.from({ length: n + 1 }, (_, i) => part.range[0] + ((part.range[1] - part.range[0]) * i) / n);

describe('the controls on the desk', () => {
  it('are moves of the model, and commands of both lessons that use it', () => {
    for (const id of ['cabin', 'hoist']) {
      const module = moduleById(id);
      expect(HANDS[id].points.length).toBe(id === 'cabin' ? 10 : 7);
      for (const p of HANDS[id].points) {
        expect(info.moves[p.move], p.id).toBeTruthy();
        if (p.cmd) expect(module.machine.commands[p.cmd], `${id} ${p.id}`).toBeTruthy(); else expect(module.controls.some((c) => c.id === p.control), `${id} ${p.id}`).toBe(true);
      }
    }
  });
  it('stand where the simple desk shows them from afar', () => {
    for (const [far, near] of [['pump', 'pumps_start'], ['brake', 'brake'], ['slips', 'slips'], ['connection', 'connection'], ['lever', 'lever'], ['rotation', 'drive_start']]) expect(Math.abs(gripPoint(PARTS.find((p) => p.id === near), 0)[2] - DESK[far].z), far).toBeLessThan(0.11);
  });
  it('are grasped where they really are, wherever they stand', () => {
    for (const part of PARTS) for (const v of steps(part)) {
      const h = gripOf(part, v, { from: FROM, side: part.side })[part.side], pts = moved(part, v);
      const q = flatOn(part) ? add(h.at, tipOf(part.side, h.dir, h.thumb)) : add(add(h.at, mul(h.dir, 0.085)), mul(palm(part.side, h.dir, h.thumb), 0.03));
      expect(nearest(pts, q), `${part.id} at ${v.toFixed(2)}`).toBeLessThan(0.035);
    }
  });
  it('are touched from above: no finger comes through the panel', () => {
    for (const part of PARTS.filter(flatOn)) for (const v of steps(part)) {
      const h = gripOf(part, v, { from: FROM, side: part.side })[part.side];
      expect(dot(h.dir, part.axis), part.id).toBeGreaterThan(0.4); // the axis points into the panel
      expect(dot(sub(h.at, part.pivot), part.axis), part.id).toBeLessThan(-0.05);
    }
  });
  it('are all within reach of somebody who stands still in front of the desk', () => {
    const at = { x: HOME.x, y: HOME.y, z: HOME.z, yaw: HOME.yaw + Math.PI };
    for (const part of PARTS) {
      const h = gripPoint(part, 0)[1] - HOME.y;
      expect(h, part.id).toBeGreaterThan(REACH.low);
      for (const v of steps(part, 2)) {
        const m = createMotion(RIG, { ...at, seed: 0.3 }), hands = gripOf(part, v, { from: FROM, side: part.side });
        for (let i = 0; i < 100; i++) { stepMotion(m, DT, { ...at, pose: 'work', stoop: true, hands, look: gripPoint(part, v) }); solve(m); }
        expect(len(sub(placeOf(m, part.side ? 'handR' : 'handL'), hands[part.side].at)), `${part.id} at ${v.toFixed(2)}`).toBeLessThan(0.02);
        expect(m.stoop, part.id).toBeLessThan(0.95); // bent, not folded
      }
    }
  });
  it('one hand stays on the lever while the other one works the brake', () => {
    const at = { x: HOME.x, y: HOME.y, z: HOME.z, yaw: HOME.yaw + Math.PI }, lever = PARTS.find((p) => p.id === 'lever'), brake = PARTS.find((p) => p.id === 'brake');
    const m = createMotion(RIG, { ...at, seed: 0.3 }), hands = [gripOf(brake, 0, { from: FROM, side: 0 })[0], gripOf(lever, 0.4, { from: FROM, side: 1 })[1]];
    for (let i = 0; i < 120; i++) { stepMotion(m, DT, { ...at, pose: 'work', stoop: true, hands, look: gripPoint(brake, 0) }); solve(m); }
    for (const i of [0, 1]) expect(len(sub(placeOf(m, i ? 'handR' : 'handL'), hands[i].at))).toBeLessThan(0.02);
  });
  it('the lever and the brake come first, and the cabin offers itself to somebody inside', () => {
    const list = PARTS.map((p) => ({ id: p.id, at: gripPoint(p, 0), weight: p.weight })), ids = withinReach(list, HOME, { pitch: HOME.pitch }).map((p) => p.id);
    expect(ids.slice(0, 2).sort()).toEqual(['brake', 'lever']);
    expect(ids.length).toBeGreaterThan(7);
    expect(machineNear(HOME.x, HOME.y, HOME.z)).toMatchObject({ module: 'cabin', item: 'hs-driller-cabin' });
    expect(machineNear(0, 7.2, 0)).toBe(null);
  });
});

describe('what a control offers', () => {
  const start = (id, lesson) => createTraining(moduleById(id), lesson, { seed: 3, byHand: true });
  const at = (t, id) => actionsOf(pointOf(t.module, id), trainingView(t).controls).map((a) => [a.sign, a.cmd, a.arg]);
  it('the lever goes one notch at a time, or straight to the middle', () => {
    const t = start('hoist', 'practice');
    expect(at(t, 'lever')).toEqual([['▼', 'lever', -1], ['▲', 'lever', 1]]);
    act(t, 'setBrake'); act(t, 'releaseBrake'); act(t, 'lever', 1);
    expect(at(t, 'lever')).toEqual([['■', 'lever', 0], ['▲', 'lever', 2]]);
    act(t, 'lever', 2);
    expect(at(t, 'lever')).toEqual([['■', 'lever', 0], ['▲', 'lever', 1]].map((x, i) => (i ? ['▼', 'lever', 1] : x)));
    act(t, 'lever', -2);
    expect(at(t, 'lever').map((x) => x[2])).toEqual([-1, 0]);
  });
  it('a knob goes one step to either side', () => { expect(at(start('cabin', 'practice'), 'pumps_rate').map((x) => x[0])).toEqual(['−', '+']); });
  it('knows which way leads to what the lesson asks for', () => {
    const ways = [{ cmd: 'lever', arg: 0 }, { cmd: 'lever', arg: 1 }];
    expect(wantedOf(ways, { cmd: 'lever', arg: 2 })).toBe(ways[1]);
    expect(wantedOf(ways, { cmd: 'lever', arg: 0 })).toBe(ways[0]);
    expect(wantedOf(ways, { cmd: 'setBrake' })).toBe(null);
    expect(wantedOf([], { cmd: 'lever', arg: 1 })).toBe(null);
  });
  it('every guided lesson can be done from beginning to end with the controls on the desk alone', () => {
    for (const id of ['cabin', 'hoist']) for (const l of moduleById(id).lessons.filter((x) => x.mode === 'guided')) {
      const t = start(id, l.id), module = moduleById(id), did = new Set();
      for (let i = 0; i < 6000 && trainingView(t).phase !== 'done'; i++) {
        const v = trainingView(t), hint = t.helpKey ? module.hints[t.helpKey] : null;
        if (i % 12 === 0 && hint && hint.cmd) {
          const p = HANDS[id].points.find((x) => wantedOf(actionsOf(x, v.controls), hint));
          expect(p, `${id} ${l.id}: nothing on the desk does ${hint.cmd} ${hint.arg ?? ''}`).toBeTruthy();
          const a = wantedOf(actionsOf(p, v.controls), hint);
          act(t, a.cmd, a.arg);
          did.add(p.id);
        }
        if (v.can.next) advance(t);
        tickTraining(t, 0.1);
      }
      expect(trainingView(t).phase, `${id} ${l.id} ${[...did]}`).toBe('done');
    }
  });
});

