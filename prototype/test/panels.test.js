// Machines worked by hand from their own panels, some with several places to stand (ROADMAP 1h.7b, 1h.7b2): every control of
// the lesson is within reach from floor one can walk on, and the hand is where the part really is.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { moduleById } from '../src/ops/index.js';
import { OPS_VIEWS } from '../src/scene/opsBinding.js';
import { CREW } from '../src/learn/crewCatalogue.js';
import { PEOPLE } from '../src/core/loadPlan.js';
import { HANDS, beginAt, fromOf, machineNear } from '../src/hands/points.js';
import { wayTo } from '../src/app/byHand.js';
import { flatOn, gripOf, gripPoint, tipOf } from '../src/hands/grip.js';
import { REACH, withinReach } from '../src/hands/reach.js';
import { partName } from '../src/ops/training.js';
import { decodeNavGrid, floorAt } from '../src/nav/navGrid.js';
import { palm } from '../src/people/acts.js';
import { about, add, len, mul, sub, turn } from '../src/people/math.js';
import { readPeople } from '../src/people/model.js';
import { createMotion, createRig, placeOf, solve, stepMotion } from '../src/people/motion.js';
import { ASSETS, readGlb } from './glb.js';

const infoOf = (name) => JSON.parse(readFileSync(ASSETS + `equipment/${name}.json`, 'utf8'));
const bytes = (p) => { const b = readFileSync(ASSETS + p); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
const nav = decodeNavGrid(bytes('models/site_nav.bin'));
const files = new Map(), file = (n) => { if (!files.has(n)) files.set(n, { ...readGlb(`equipment/${n}.glb`), info: infoOf(n) }); return files.get(n); };
const packed = inflateSync(readFileSync(ASSETS + PEOPLE[0])), RIG = createRig(readPeople(packed.buffer.slice(packed.byteOffset, packed.byteOffset + packed.byteLength)).jointsOf('player'));

describe.each(['solids', 'tanks', 'shaker', 'closing', 'manifold'])('hands on the controls: %s', (id) => {
  const module = moduleById(id), DEF = HANDS[id];
  const PARTS = DEF.points.map((p) => {
    const { nodes, rows, info } = file(p.model), own = nodes.filter((n) => n.id === 'move_' + p.move), points = [], m = info.moves[p.move];
    for (const n of own) { const pts = n.points(); points.push(...pts); const idx = rows(n.prim.indices).map((r) => pts[r[0]]); for (let i = 0; i + 2 < idx.length; i += 3) for (const [a, b, c] of [[1, 1, 1], [1, 1, 0], [0, 1, 1], [1, 0, 1]]) points.push(mul(add(add(mul(idx[i], a), mul(idx[i + 1], b)), mul(idx[i + 2], c)), 1 / (a + b + c))); }
    return { ...p, pivot: own[0].at, axis: m.axis, range: m.range, kind: m.kind, points };
  });
  const moved = (part, x) => part.points.map((q) => (part.kind === 'slide' ? add(q, mul(part.axis, x)) : add(part.pivot, turn(about(part.axis, x), sub(q, part.pivot)))));
  /** Both ends of a way; a wheel is taken hold of again and again. */
  const waysOf = (part) => (part.how === 'wheel' ? [0, 0.5, 1.1, 1.8, 2.6, part.range[1]] : part.range);
  const homeOf = (part) => part.stand || Object.values(beginAt(id, part.place || 0)).slice(0, 3);
  it('reach every control of the lesson', () => {
    for (const p of DEF.points) if (p.cmd) expect(module.machine.commands[p.cmd], p.id).toBeTruthy(); else expect(module.controls.map((c) => c.id), p.id).toContain(p.control);
    const reached = DEF.points.map((p) => p.control).filter(Boolean), pressed = DEF.points.map((p) => p.cmd).filter(Boolean);
    for (const c of module.controls) expect(reached.includes(c.id) || pressed.includes(c.cmd) || (pressed.includes(c.on) && pressed.includes(c.off)) || (pressed.includes(c.down) && pressed.includes(c.up)), c.id).toBe(true);
  });
  it('work from free floor, with nobody of the crew in that place', () => {
    for (const part of PARTS) {
      const [x, y, z] = homeOf(part);
      expect(floorAt(nav, x, z, y), part.id).not.toBe(null);
      for (const p of CREW.filter((c) => c.place && Math.abs(c.place[1] - y) < 1)) expect(Math.hypot(p.place[0] - x, p.place[2] - z), part.id + ' ' + p.id).toBeGreaterThan(0.56);
    }
  });
  it('can be walked to from each other, also past what sticks out of the machine', () => {
    for (const a of PARTS) for (const b of PARTS) {
      if ((a.place || 0) !== (b.place || 0)) continue;
      const [x, y, z] = homeOf(a), legs = wayTo(nav, { x, y, z }, homeOf(b), fromOf(id, b));
      expect(legs, `${a.id} to ${b.id}`).not.toBe(null);
      expect(legs[legs.length - 1]).toEqual(homeOf(b));
    }
  });
  it('get to each of them, at both ends of its way', () => {
    for (const part of PARTS) {
      const [x, y, z] = homeOf(part), at = { x, y, z, yaw: beginAt(id, part.place || 0).yaw + Math.PI };
      for (const w of waysOf(part)) {
        const m = createMotion(RIG, { ...at, seed: 0.3 }), hands = gripOf(part, w, { from: fromOf(id, part), turned: w, side: part.side });
        for (let i = 0; i < 100; i++) { stepMotion(m, 1 / 60, { ...at, pose: 'work', stoop: true, hands, look: gripPoint(part, w) }); solve(m); }
        hands.forEach((h, i) => { if (h) expect(len(sub(placeOf(m, i ? 'handR' : 'handL'), h.at)), part.id).toBeLessThan(0.02); });
      }
    }
  });
  it('touch them where they really are', () => {
    for (const part of PARTS) for (const w of waysOf(part)) {
      const pts = moved(part, w), wheel = part.how === 'wheel';
      gripOf(part, w, { from: fromOf(id, part), turned: w, side: part.side }).forEach((h, i) => {
        if (!h || (wheel && h.grip < 0.5)) return; // the other hand of a wheel is on its way to the next hold
        const q = flatOn(part) ? add(h.at, tipOf(i, h.dir, h.thumb)) : add(add(h.at, mul(h.dir, 0.085)), mul(palm(i, h.dir, h.thumb), 0.03));
        expect(pts.reduce((d, p) => Math.min(d, len(sub(p, q))), Infinity), part.id).toBeLessThan(wheel ? 0.04 : 0.035);
      });
    }
  });
  it('are offered from where one stands to work them, by day and with the eyes on them', () => {
    for (const part of PARTS) {
      const [x, y, z] = homeOf(part), { yaw, pitch } = beginAt(id, part.place || 0);
      for (const w of part.range) {
        const at = gripPoint(part, w);
        expect(at[1] - y, part.id).toBeLessThan(REACH.high);
        expect(withinReach([{ id: part.id, at }], { x, y, z, yaw }, { pitch: part.pitch === undefined ? pitch : part.pitch }), part.id).toHaveLength(1);
      }
    }
  });
  it('have names for their places, and the machine to each', () => {
    const names = DEF.machines.filter((m) => m.part).map((m) => { expect(module.parts, m.part).toContain(m.part); expect(OPS_VIEWS[id].parts[m.part], m.part).toBeTruthy(); return partName(module, m.part); });
    expect(new Set(names).size).toBe(names.length);
    if (DEF.apart && DEF.machines.length > 2) expect(names).toHaveLength(DEF.machines.length);
  });
  it('are offered at the machine one stands at', () => {
    DEF.machines.forEach(({ item }, n) => { const { x, y, z } = beginAt(id, n); expect(machineNear(x, y, z)).toMatchObject({ module: id, n, item }); });
  });
});
