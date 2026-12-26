// People with a skeleton (ROADMAP 1h.5): who they are, how they walk and work, how many are drawn. The
// pictures are looked at in the browser; here is what can be counted.
import { readFileSync, statSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import LOOKS from '../src/people/looks.json';
import { CREW, CREW_OFFSHORE, CREW_PLATFORM, CREW_VESSEL } from '../src/learn/crewCatalogue.js';
import { PEOPLE } from '../src/core/loadPlan.js';
import { QUALITY_TIERS } from '../src/core/quality.js';
import { ACTS, TOOLS, actOf, partOf, placed, turnTo } from '../src/people/acts.js';
import { chooseBodies, createCrowd, levelFor } from '../src/people/crowd.js';
import { len, sub } from '../src/people/math.js';
import { createDresser, partsOf, readPeople, shapeOf } from '../src/people/model.js';
import { BONES, FLAT, createMotion, createRig, placeOf, solve, stepMotion } from '../src/people/motion.js';
import { toolShape } from '../src/people/tools.js';
import { PARTS, createCrew } from '../src/scene/crew.js';

const at = (f) => new URL('../public/assets3d/' + f, import.meta.url);
const packed = inflateSync(readFileSync(at(PEOPLE[0]))), FILE = readPeople(packed.buffer.slice(packed.byteOffset, packed.byteOffset + packed.byteLength));
const DT = 1 / 60, rigs = new Map(), rigOf = (id) => { if (!rigs.has(id)) rigs.set(id, createRig(FILE.jointsOf(id))); return rigs.get(id); };
const ALL = [...CREW, ...CREW_OFFSHORE, ...CREW_PLATFORM, ...CREW_VESSEL];
const straight = (v) => (t) => ({ x: 0, z: v * t, yaw: 0 }), round = (v, r) => (t) => ({ x: r * (1 - Math.cos((v * t) / r)), z: r * Math.sin((v * t) / r), yaw: (v * t) / r });
function walk(id, way, seconds, see = () => {}, more = {}) {
  const m = createMotion(rigOf(id), { ...way(0), y: 0, seed: 0.4 });
  for (let i = 1; i <= seconds * 60; i++) { stepMotion(m, DT, { y: 0, pose: 'idle', ...way(i * DT), ...more, ...(more.at ? more.at(i * DT) : {}) }); see(m, i * DT); }
  return m;
}

describe('who they are', () => {
  it('everybody on the sites and the player has a face, a body and clothes; nobody is left over', () => {
    const used = new Set([...ALL.map((c) => c.look), 'player']);
    expect([...used].sort()).toEqual(LOOKS.map((l) => l.id).sort());
    expect(FILE.people.map((p) => p.id).sort()).toEqual(LOOKS.map((l) => l.id).sort());
    const seen = new Set();
    for (const look of LOOKS) {
      const shape = shapeOf(FILE, look.id);
      expect(shape.every(Number.isFinite), look.id).toBe(true);
      expect(partsOf(look), look.id).toEqual(expect.arrayContaining(['head', 'eyes', 'suit', 'hands', 'boots']));
      let top = 0;
      for (const [name, first, count] of FILE.parts) if (name === 'head') for (let i = first; i < first + count; i++) top = Math.max(top, shape[i * 3 + 1]);
      expect(top, look.id).toBeGreaterThan(1.52);
      expect(top, look.id).toBeLessThan(2.0);
      seen.add(JSON.stringify([look.suit, look.skin, look.hair, look.gear, FILE.people.find((p) => p.id === look.id).mix]));
    }
    expect(seen.size).toBe(LOOKS.length);
  });
  it('two people of one crew never look the same', () => {
    for (const list of [CREW, CREW_OFFSHORE, CREW_PLATFORM, CREW_VESSEL]) expect(new Set(list.map((c) => c.look)).size).toBe(list.length);
  });
  it('whoever works at a machine or under a crane wears a helmet or a welding shield', () => {
    for (const c of ALL) {
      const { gear } = LOOKS.find((l) => l.id === c.look);
      if (['guard', 'offshift', 'controlroom', 'shipmate'].includes(c.role)) continue;
      expect(gear.includes('helmet') || gear.includes('shield'), c.id).toBe(true);
    }
  });
  it('the files stay small', () => {
    expect(PEOPLE.reduce((s, f) => s + statSync(at(f)).size, 0)).toBeLessThan(700e3);
  });
});

describe('how they move', () => {
  it('a foot on the floor stays where it is, at every speed and in a curve', () => {
    for (const [id, way] of [['pusher', straight(0.5)], ['patrol', straight(1.15)], ['rounds', straight(1.9)], ['player', straight(2.6)], ['player', straight(5.6)], ['camp2', round(1.15, 1.2)]]) {
      const last = [null, null];
      let slid = 0, steps = 0;
      walk(id, way, 5, (m) => m.feet.forEach((f, i) => {
        if (!f.air && last[i]) slid = Math.max(slid, Math.hypot(f.x - last[i][0], f.z - last[i][1]));
        if (f.air && last[i]) steps++;
        last[i] = f.air ? null : [f.x, f.z];
      }));
      expect([id, slid]).toEqual([id, 0]);
      expect(steps, id).toBeGreaterThan(4);
    }
  });
  it('on a stair every foot stands on a step, up and down', () => {
    const rise = 0.2, tread = 0.25, step = (z) => (z < 0.5 ? 0 : Math.min(8, Math.ceil((z - 0.5) / tread)) * rise);
    for (const down of [false, true]) {
      const floor = (x, z) => step(down ? 4 - z : z);
      let wrong = 0, checked = 0;
      walk('player', straight(0.9), 4, (m) => m.feet.forEach((f) => { if (!f.air) { checked++; wrong = Math.max(wrong, Math.abs(f.y - floor(f.x, f.z))); } }), { ground: floor, at: (t) => ({ y: floor(0, 0.9 * t) }) });
      expect(checked).toBeGreaterThan(200);
      expect(wrong, down ? 'down' : 'up').toBeLessThan(0.03);
    }
  });
  it('all bones stay finite in every pose, and a change of pose is no jump', () => {
    for (const pose of Object.keys(FLAT)) {
      const m = createMotion(rigOf('driller'), { yaw: 0.3, seed: 1 });
      const go = (p) => { stepMotion(m, DT, { x: 0, y: 0, z: 0, yaw: 0.3, pose: p }); solve(m); return Array.from(m.bones); };
      let before = null, jump = 0;
      for (let i = 0; i < 20; i++) before = go('idle');
      for (let i = 0; i < 90; i++) { const now = go(pose); for (let k = 0; k < now.length; k++) jump = Math.max(jump, Math.abs(now[k] - before[k])); before = now; }
      expect([pose, before.every(Number.isFinite), jump < 0.28]).toEqual([pose, true, true]);
    }
  });
  it('who sits has the hips on the seat and the feet in front of it', () => {
    const m = createMotion(rigOf('control1'), {});
    for (let i = 0; i < 60; i++) stepMotion(m, DT, { x: 0, y: 0, z: 0, yaw: 0, pose: 'sit', rest: { kind: 'sit', y: 0.6 } });
    solve(m);
    expect(placeOf(m, 'hips')[1]).toBeCloseTo(0.6, 2);
    for (const f of ['footL', 'footR']) { const p = placeOf(m, f); expect(p[2]).toBeGreaterThan(0.3); expect(p[1]).toBeGreaterThan(0); expect(p[1]).toBeLessThan(0.2); }
  });
});

describe('what they do', () => {
  it('everybody has something to do that exists; who walks a round needs none', () => {
    for (const c of ALL) if (c.route) expect(c.act, c.id).toBeUndefined(); else expect(ACTS, c.id).toHaveProperty(c.act);
  });
  it('every act asks for poses and tools that exist and for hands that the arms can reach', () => {
    const who = Object.fromEntries(ALL.filter((c) => c.act).map((c) => [c.act, c.look]));
    for (const [name, act] of Object.entries(ACTS)) {
      const id = who[name] || 'player', rig = rigOf(id), size = rig.height / 1.63;
      for (let t = 0.7; t < 60; t += 4.3) {
        const a = placed(act(t, 0.37), [3, 1, -2], 0.8, size), m = createMotion(rig, { x: 3, y: 1, z: -2, yaw: 0.8, seed: 0.3, pose: a.pose });
        expect(FLAT, name).toHaveProperty(a.pose);
        for (const k of a.tools || []) expect(TOOLS, name).toHaveProperty(k);
        for (let i = 0; i < 50; i++) stepMotion(m, DT, { ...a, x: 3, y: 1, z: -2, yaw: 0.8, rest: a.seat ? { kind: 'sit', y: 1 + a.seat + 0.095 } : null });
        solve(m);
        (a.hands || []).forEach((h, i) => { if (h) expect(len(sub(placeOf(m, i ? 'handR' : 'handL'), h.at)), `${name} at ${t.toFixed(1)}`).toBeLessThan(0.06); });
      }
    }
  });
  it('the same moment gives the same act, and two with the same work are not in step', () => {
    expect(ACTS.wrench(12.3, 0.2)).toEqual(ACTS.wrench(12.3, 0.2));
    expect(ACTS.wrench(12.3, 0.2)).not.toEqual(ACTS.wrench(12.3, 0.7));
    expect([0, 3, 5, 9].map((t) => partOf(t, [[4, 'a'], [2, 'b']]).name)).toEqual(['a', 'a', 'b', 'a']);
  });
  it('looks at a visitor who comes near, and a lesson that leads somebody decides what they do', () => {
    const p = { act: 'idle', home: 'idle', anim: 'idle', go: 0 }, o = [0, 0, 0];
    expect(actOf(p, 5, 0.1, o, 0, [0.5, 1.7, 2]).look).toEqual([0.5, 1.7, 2]);
    expect(actOf(p, 5, 0.1, o, 0, [0, 1.7, -2]).look).not.toEqual([0, 1.7, -2]); // behind the back
    expect(actOf(p, 5, 0.1, o, 0, [0, 1.7, 9]).look).not.toEqual([0, 1.7, 9]);
    expect(actOf({ ...p, anim: 'walk' }, 5, 0.1, o, 0).pose).toBe('idle');
    expect(actOf({ ...p, anim: 'signal' }, 5, 0.1, o, 0)).toEqual(actOf({ ...p, act: 'signal' }, 5, 0.1, o, 0));
    expect(actOf({ ...p, route: [], go: 1, act: 'weld' }, 5, 0.1, o, 0).tools).toBeUndefined();
  });
  it('turns the short way and never faster than a person', () => {
    expect(turnTo(3, -3, 0.1)).toBeGreaterThan(3);
    expect(Math.abs(turnTo(0, 3, 0.1) - 0)).toBeLessThanOrEqual(0.26 + 1e-9);
  });
  it('tools are small shapes that lie in the hand', () => {
    for (const [name, bone] of Object.entries(TOOLS)) {
      const rig = rigOf('mechanic'), g = toolShape(name, rig, bone === 'handR' ? 1 : 0), hand = rig.of(bone);
      g.computeBoundingBox();
      expect((g.index || g.attributes.position).count / 3, name).toBeLessThan(200);
      expect(g.boundingBox.distanceToPoint(new THREE.Vector3(...hand)), name).toBeLessThan(0.3);
    }
  });
});

describe('who gets a body', () => {
  it('the nearest ones, never more than allowed, and without changing back and forth', () => {
    expect(chooseBodies([30, 5, 2, 9, Infinity], 2, 20)).toEqual([2, 1]);
    expect(chooseBodies([30, 5, 2, 9], 9, 20)).toEqual([2, 1, 3]);
    expect(chooseBodies([5], 0, 20)).toEqual([]);
    expect(chooseBodies([5.1, 5], 1, 20, new Set([0]))).toEqual([0]);
    expect(chooseBodies([20.5], 1, 20)).toEqual([]);
    expect(chooseBodies([20.5], 1, 20, new Set([0]))).toEqual([0]);
  });
  it('detail follows the distance with some slack at the borders', () => {
    expect([1, 4, 9, 30].map((d) => levelFor(d, [3, 10]))).toEqual([0, 1, 1, 2]);
    expect([levelFor(3.05, [3, 10], 0), levelFor(3.05, [3, 10], 1)]).toEqual([0, 1]);
  });
});

describe('on the site', () => {
  beforeAll(() => { globalThis.document = globalThis.document || { createElement: () => ({ getContext: () => ({ createRadialGradient: () => ({ addColorStop() {} }), fillRect() {} }) }) }; });
  const kit = () => ({ file: FILE, dresser: createDresser(FILE, { colour: new THREE.Texture(), relief: new THREE.Texture(), masks: new THREE.Texture() }) });
  function crewOf(list) {
    const root = new THREE.Group();
    for (const name of PARTS) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.2), new THREE.MeshStandardMaterial()); m.name = name; root.add(m); }
    return createCrew(root, Object.fromEntries(PARTS.map((k) => [k, [0, 1, 0]])), list);
  }
  const eyeAt = (id, d) => { const [x, y, z] = CREW.find((c) => c.id === id).place; return new THREE.Vector3(x + d, y + 1.7, z); };
  it('stands in for the simple figures near the camera and costs what the phone can carry', async () => {
    const crew = crewOf(CREW), limit = QUALITY_TIERS.medium.people, crowd = createCrowd(kit(), { people: crew.people, looks: [...CREW.map((c) => c.look), 'player'], limit });
    await crowd.build(async () => {});
    crew.bodies = crowd;
    const eye = eyeAt('crew-floor-1', 3), m = new THREE.Matrix4(), simple = crew.group.children.find((o) => o.name === PARTS[0]);
    for (let i = 0; i < 120; i++) crew.update(i / 30, 1 / 30, null, eye);
    const shown = crowd.shown;
    expect(shown.length).toBeGreaterThan(2);
    expect(shown.length).toBeLessThanOrEqual(limit.count);
    expect(shown.find((s) => s.id === 'crew-floor-1').level).toBe(0);
    expect(shown.reduce((s, q) => s + q.triangles, 0)).toBeLessThan(45000);
    crew.people.forEach((p, i) => { simple.getMatrixAt(i, m); expect(m.determinant() === 0, p.id).toBe(shown.some((s) => s.id === p.id)); });
    for (const p of crew.people) if (!shown.some((s) => s.id === p.id)) expect(crowd.figure(crew.people.indexOf(p)).body.mesh.visible).toBe(false);
    // the player's own figure only in the view from behind
    crew.update(5, 1 / 30, { x: 0, y: 7, z: 4, yaw: 0, stride: 0, moving: false }, eye);
    expect(crowd.shown.some((s) => s.id === 'player')).toBe(true);
    crew.update(5.1, 1 / 30, null, eye);
    expect(crowd.shown.some((s) => s.id === 'player')).toBe(false);
    crowd.dispose();
    expect(crew.group.children).not.toContain(crowd.group);
  });
  it('moving hands count as a change for the shadows, somebody at rest does not', async () => {
    const list = [CREW.find((c) => c.id === 'crew-mechanic'), CREW.find((c) => c.id === 'crew-camp-1')].map((c, i) => ({ ...c, place: [i * 2, 0, 0] })), crew = crewOf(list);
    const crowd = createCrowd(kit(), { people: crew.people, looks: list.map((c) => c.look), limit: QUALITY_TIERS.high.people });
    await crowd.build(async () => {});
    crew.bodies = crowd;
    for (let i = 0; i < 60; i++) crew.update(i / 30, 1 / 30, null, new THREE.Vector3(1, 1.7, 3));
    expect(crowd.figure(0).body.mesh.userData.motion).toBeGreaterThan(20);
    expect(crowd.figure(1).body.mesh.userData.motion).toBe(0);
  });
  it('knows every bone that carries a tool', () => { for (const b of Object.values(TOOLS)) expect(BONES).toContain(b); });
});
