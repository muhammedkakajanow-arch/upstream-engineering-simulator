// Desander, desilter and centrifuge (ROADMAP 1h.7b): two panels, two levers and a valve for the hands, and what the picture shows.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import * as THREE from 'three';
import { moduleById } from '../src/ops/index.js';
import { OPS_VIEWS } from '../src/scene/opsBinding.js';
import { TIP_LOOK, createSolidsFlow } from '../src/scene/solidsFlow.js';
import { CREW } from '../src/learn/crewCatalogue.js';
import { PEOPLE } from '../src/core/loadPlan.js';
import { HANDS, beginAt, machineNear } from '../src/hands/points.js';
import { flatOn, gripOf, gripPoint, tipOf } from '../src/hands/grip.js';
import { decodeNavGrid, floorAt } from '../src/nav/navGrid.js';
import { palm } from '../src/people/acts.js';
import { about, add, len, mul, sub, turn } from '../src/people/math.js';
import { readPeople } from '../src/people/model.js';
import { createMotion, createRig, placeOf, solve, stepMotion } from '../src/people/motion.js';
import { ASSETS, readGlb } from './glb.js';

const solids = moduleById('solids'), DEF = HANDS.solids;
const infoOf = (name) => JSON.parse(readFileSync(ASSETS + `equipment/${name}.json`, 'utf8'));
const bytes = (p) => { const b = readFileSync(ASSETS + p); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
const nav = decodeNavGrid(bytes('models/site_nav.bin'));
const files = new Map(), file = (n) => { if (!files.has(n)) files.set(n, { ...readGlb(`equipment/${n}.glb`), info: infoOf(n) }); return files.get(n); };

describe('hands at the cones and at the centrifuge', () => {
  const packed = inflateSync(readFileSync(ASSETS + PEOPLE[0])), RIG = createRig(readPeople(packed.buffer.slice(packed.byteOffset, packed.byteOffset + packed.byteLength)).jointsOf('player'));
  const PARTS = DEF.points.map((p) => {
    const { nodes, rows, info } = file(p.model), own = nodes.filter((n) => n.id === 'move_' + p.move), points = [], m = info.moves[p.move];
    for (const n of own) { const pts = n.points(); points.push(...pts); const idx = rows(n.prim.indices).map((r) => pts[r[0]]); for (let i = 0; i + 2 < idx.length; i += 3) for (const [a, b, c] of [[1, 1, 1], [1, 1, 0], [0, 1, 1], [1, 0, 1]]) points.push(mul(add(add(mul(idx[i], a), mul(idx[i + 1], b)), mul(idx[i + 2], c)), 1 / (a + b + c))); }
    return { ...p, pivot: own[0].at, axis: m.axis, range: m.range, kind: m.kind, points };
  });
  const moved = (part, x) => part.points.map((q) => (part.kind === 'slide' ? add(q, mul(part.axis, x)) : add(part.pivot, turn(about(part.axis, x), sub(q, part.pivot)))));
  const homeOf = (part) => part.stand || Object.values(beginAt('solids', part.place || 0)).slice(0, 3);
  it('reach every control of the lesson', () => {
    for (const p of DEF.points) if (p.cmd) expect(solids.machine.commands[p.cmd], p.id).toBeTruthy(); else expect(solids.controls.map((c) => c.id), p.id).toContain(p.control);
    const reached = DEF.points.map((p) => p.control).filter(Boolean), pressed = DEF.points.map((p) => p.cmd).filter(Boolean);
    for (const c of solids.controls) expect(reached.includes(c.id) || pressed.includes(c.cmd) || (pressed.includes(c.on) && pressed.includes(c.off)), c.id).toBe(true);
  });
  it('work from free floor, with nobody of the crew in that place', () => {
    for (const part of PARTS) {
      const [x, y, z] = homeOf(part);
      expect(floorAt(nav, x, z, y), part.id).not.toBe(null);
      for (const p of CREW.filter((c) => c.place && Math.abs(c.place[1] - y) < 1)) expect(Math.hypot(p.place[0] - x, p.place[2] - z), part.id + ' ' + p.id).toBeGreaterThan(0.56);
    }
  });
  it('get to each of them, at both ends of its way', () => {
    for (const part of PARTS) {
      const [x, y, z] = homeOf(part), at = { x, y, z, yaw: DEF.begin.yaw + Math.PI };
      for (const w of part.range) {
        const m = createMotion(RIG, { ...at, seed: 0.3 }), hands = gripOf(part, w, { from: DEF.from, side: part.side });
        for (let i = 0; i < 100; i++) { stepMotion(m, 1 / 60, { ...at, pose: 'work', stoop: true, hands, look: gripPoint(part, w) }); solve(m); }
        expect(len(sub(placeOf(m, part.side ? 'handR' : 'handL'), hands[part.side].at)), part.id).toBeLessThan(0.02);
      }
    }
  });
  it('touch them where they really are', () => {
    for (const part of PARTS) for (const w of part.range) {
      const h = gripOf(part, w, { from: DEF.from, side: part.side })[part.side], pts = moved(part, w);
      const q = flatOn(part) ? add(h.at, tipOf(part.side, h.dir, h.thumb)) : add(add(h.at, mul(h.dir, 0.085)), mul(palm(part.side, h.dir, h.thumb), 0.03));
      expect(pts.reduce((d, p) => Math.min(d, len(sub(p, q))), Infinity), part.id).toBeLessThan(0.035);
    }
  });
  it('are offered at the machine one stands at', () => {
    DEF.machines.forEach(({ item }, n) => { const { x, y, z } = beginAt('solids', n); expect(machineNear(x, y, z)).toMatchObject({ module: 'solids', n, item }); });
  });
});

describe('the picture of the cleaning', () => {
  it('has a place for every part, and a model behind it', () => {
    for (const id of solids.parts) { const at = OPS_VIEWS.solids.parts[id].at, [model, name] = at.split(':'); expect(OPS_VIEWS.solids.models).toContain(model); expect(infoOf(model).anchors[name], at).toBeTruthy(); }
  });
  const flow = createSolidsFlow(infoOf('hydrocyclones').flow, infoOf('centrifuge').flow), NONE = { tip1: 'none', tip2: 'none', flow1: 0, flow2: 0, cake: 0 };
  const settle = (fx, n = 200) => { for (let i = 0; i < n; i++) flow.set({ ...NONE, ...fx }, 1 / 30); };
  const width = (mesh) => { const p = mesh.geometry.attributes.position.array; let r = 0; for (let i = 0; i < p.length; i += 3) r = Math.max(r, Math.hypot(p[i], p[i + 2])); return r; };
  it('shows a wide spray, a thin rope, and nothing while the pumps stand', () => {
    const [big, small] = flow.parts.bank;
    settle({ tip1: 'spray', flow1: 1 });
    const spray = width(big.mesh);
    expect(big.mesh.visible).toBe(true);
    expect(small.mesh.visible).toBe(false);
    settle({ tip1: 'rope', flow1: 1 });
    expect(width(big.mesh)).toBeLessThan(spray * 0.6);
    settle({});
    expect(big.mesh.visible || flow.parts.trough.mesh.visible || flow.paste.bed[0].mesh.visible).toBe(false);
    expect(flow.parts.grit.mesh.count).toBe(0);
  });
  it('knows a look for every state of a tip', () => {
    for (const how of ['spray', 'rope', 'wet', 'plugged']) expect(TIP_LOOK[how], how).toBeTruthy();
  });
  it('lets the paste slide down the chute into the bin, never beside it', () => {
    settle({ cake: 1 });
    const m = new THREE.Matrix4(), p = new THREE.Vector3(), { lumps } = flow.paste, chute = infoOf('centrifuge').flow.chute;
    expect(lumps.mesh.count).toBeGreaterThan(20);
    let low = Infinity;
    for (let i = 0; i < lumps.mesh.count; i++) {
      lumps.mesh.getMatrixAt(i, m);
      p.setFromMatrixPosition(m);
      expect(Math.abs(p.x - chute[0][0])).toBeLessThan(0.16);
      expect(p.z).toBeGreaterThan(chute[0][2] - 0.01);
      expect(p.z).toBeLessThan(chute[2][2] + 0.2);
      low = Math.min(low, p.y);
    }
    expect(low).toBeLessThan(chute[2][1]);
  });
});
