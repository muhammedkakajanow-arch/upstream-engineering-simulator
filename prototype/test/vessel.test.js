// The supply vessel and the moving cranes (ROADMAP 1g.5): file contract, the vessel on its place and on
// the waves, the geometry of the cranes and the way of the load. Everything is ILLUSTRATIVE (Class C);
// nothing here checks a real vessel, a crane or a lift.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { MODELS, OFFSHORE, readGlbTriangles } from '../tools/build_nav.mjs';
import { validateDetailsManifest } from '../src/scene/details.js';
import { planOf } from '../src/core/loadPlan.js';
import { CREW, CREW_OFFSHORE, CREW_PLATFORM, CREW_VESSEL, crewCard, validateCrew } from '../src/learn/crewCatalogue.js';
import { DECK, DECKS, LANDING, PLATFORM_AT, SEABED, SEA_LEVEL, VESSEL_AT, VESSEL_HULL } from '../src/scene/offshore/layout.js';
import { onVessel, vesselPose } from '../src/scene/offshore/vesselMotion.js';
import { aimAt, around, cranePoints, restPose, workCycle } from '../src/scene/offshore/cranePose.js';
import { createCranes } from '../src/scene/offshore/cranes.js';
import { CRANE, createLifting, slingHeight } from '../src/scene/offshore/lifting.js';
import { MAX_WAVE, surfaceAt } from '../src/scene/offshore/waves.js';

const json = (f) => JSON.parse(readFileSync(OFFSHORE + f, 'utf8'));
const layout = json('vessel_layout.json'), platform = json('platform_layout.json'), jackup = json('jackup_layout.json');
const main = readGlbTriangles(OFFSHORE + 'vessel_main.glb');
const boundsOf = (list, name) => {
  const b = new THREE.Box3(), v = new THREE.Vector3();
  for (const m of list) if (name.test(m.name)) for (let i = 0; i < m.tris.length; i += 3) b.expandByPoint(v.fromArray(m.tris, i));
  return b;
};
const triangles = (list) => list.reduce((s, m) => s + m.tris.length / 9, 0);
const TIMES = Array.from({ length: 400 }, (_, i) => i * 1.7);

describe('supply vessel: files', () => {
  it('uses the placement format of the land rig and says that it is illustrative', () => {
    expect(layout.class).toMatch(/^C\b/);
    const fit = json('vessel_fittings.json');
    expect(fit.class).toMatch(/^C\b/);
    expect(validateDetailsManifest(fit).errors).toEqual([]);
  });
  it('has every part the program asks for and stays within its budget', () => {
    for (const n of ['hull', 'deck', 'cargo', 'house', 'glass', 'radar', ...Object.keys(layout.loads)]) expect(main.some((m) => m.name.split('__')[0] === n), n).toBe(true);
    const kit = readGlbTriangles(MODELS + 'detail_kit.glb');
    let drawn = triangles(main);
    for (const [name, def] of Object.entries(json('vessel_fittings.json').kits)) drawn += def.instances.length * triangles(kit.filter((m) => m.name.split('__')[0] === name));
    expect(drawn).toBeLessThan(50000);
    expect(readFileSync(OFFSHORE + 'vessel_main.glb').length).toBeLessThan(1.5e6);
  });
  it('is an optional part after the platform and never loaded on land', () => {
    const { tasks, stages } = planOf('offshore'), ids = stages.map((s) => s.id);
    expect(stages.find((s) => s.id === 'vessel').required).toBe(false);
    expect(ids.indexOf('vessel')).toBeGreaterThan(ids.indexOf('platform'));
    expect(tasks.filter((t) => t.stage === 'vessel' && t.bytes).map((t) => t.id).sort()).toEqual(['offshore/vessel_fittings.json', 'offshore/vessel_layout.json', 'offshore/vessel_main.glb']);
    expect(planOf('onshore').tasks.some((t) => /vessel/.test(t.id))).toBe(false);
  });
});

describe('supply vessel: shape and place', () => {
  const hull = boundsOf(main, /^hull/), house = boundsOf(main, /^house/), cargo = boundsOf(main, /^cargo/);
  it('the sea knows the same hull as the model', () => {
    expect(hull.min.x).toBeCloseTo(-VESSEL_HULL.half, 0);
    expect(hull.max.x).toBeGreaterThan(VESSEL_HULL.half);
    expect(hull.max.z).toBeGreaterThanOrEqual(VESSEL_HULL.beam);
    expect(hull.max.z).toBeLessThan(VESSEL_HULL.beam + 0.7); // fenders
    const wet = layout.waterLine;
    expect(Math.max(...wet.map((p) => p[1]))).toBeCloseTo(VESSEL_HULL.beam, 1);
    for (const [x, w] of wet) expect(w, 'half width at ' + x).toBeGreaterThan(0);
    expect(wet[wet.length - 1][1]).toBeLessThan(VESSEL_HULL.beam * 0.5); // it narrows to the bow
  });
  it('floats: part of the hull is under water, the cargo deck and the cargo are above it', () => {
    expect(hull.min.y).toBeLessThan(-4);
    expect(cargo.min.y).toBeGreaterThan(2);
    expect(house.min.x).toBeGreaterThan(cargo.max.x - 3); // the house stands forward of the cargo
    expect(hull.min.y + VESSEL_AT[1]).toBeGreaterThan(SEABED + 10);
  });
  it('lies beside the platform, clear of its decks and legs at any time', () => {
    const edge = PLATFORM_AT[2] + DECK.z;
    let last = null;
    for (const t of TIMES) {
      const p = vesselPose(t);
      expect(vesselPose(t)).toEqual(p); // the same second gives the same place
      for (const x of [-36, 0, 36]) for (const y of [0, 24]) expect(onVessel(p, [x, y, -8.6])[2] - edge).toBeGreaterThan(5);
      expect(Math.hypot(p.x - VESSEL_AT[0], p.z - VESSEL_AT[2])).toBeLessThan(1.2);
      expect(Math.abs(p.y - SEA_LEVEL)).toBeLessThan(MAX_WAVE);
      for (const a of [p.yaw, p.pitch, p.roll]) expect(Math.abs(a)).toBeLessThan(0.06);
      if (last) expect(Math.abs(p.y - last.y)).toBeLessThan(1);
      last = p;
    }
    const heights = TIMES.map((t) => vesselPose(t).y);
    expect(Math.max(...heights) - Math.min(...heights)).toBeGreaterThan(0.1); // it does move
    for (const [x, z] of platform.legsAtSea) expect(VESSEL_AT[2] - PLATFORM_AT[2] - 9.5 - z, `leg ${x}`).toBeGreaterThan(5);
  });
  it('leans with the water: the side where the sea is higher goes up', () => {
    let same = 0;
    for (const t of TIMES) {
      const p = vesselPose(t), slope = [-26, -9, 9, 26].reduce((s, l) => s + l * (surfaceAt(p.x + l, p.z, t).y), 0);
      const nose = onVessel(p, [30, 0, 0])[1] - onVessel(p, [-30, 0, 0])[1];
      if (slope * nose > 0) same += 1;
    }
    expect(same / TIMES.length).toBeGreaterThan(0.9);
  });
  it('a point of the vessel is where three.js puts it', () => {
    for (const t of [3, 61, 240]) {
      const p = vesselPose(t), g = new THREE.Object3D();
      g.rotation.order = 'YZX';
      g.position.set(p.x, p.y, p.z);
      g.rotation.set(p.roll, p.yaw, p.pitch);
      g.updateMatrixWorld();
      for (const at of [[30, 6, 4], [-30, 3, -7]]) onVessel(p, at).forEach((v, i) => expect(v).toBeCloseTo(new THREE.Vector3(...at).applyMatrix4(g.matrixWorld).getComponent(i), 6));
    }
  });
  it('its people stand on a deck of the vessel and have cards in both languages', () => {
    for (const lang of ['en', 'ru']) expect(validateCrew(CREW_VESSEL, lang)).toEqual([]);
    const ids = [...CREW, ...CREW_OFFSHORE, ...CREW_PLATFORM, ...CREW_VESSEL].map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
    const ray = new THREE.Ray(new THREE.Vector3(), new THREE.Vector3(0, -1, 0)), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), hit = new THREE.Vector3();
    for (const man of CREW_VESSEL) {
      expect(crewCard(man.id)).toBeTruthy();
      const [x, y, z] = man.place;
      ray.origin.set(x, y + 1, z);
      let floor = -Infinity;
      for (const { name, tris: T } of main) if (!/^(load|radar)/.test(name)) for (let i = 0; i < T.length; i += 9) if (ray.intersectTriangle(a.fromArray(T, i), b.fromArray(T, i + 3), c.fromArray(T, i + 6), false, hit)) floor = Math.max(floor, hit.y);
      expect(Math.abs(floor - y), man.id + ' stands at ' + floor).toBeLessThan(0.06);
    }
  });
});

describe('pedestal cranes', () => {
  const crane = platform.cranes[CRANE];
  it('every crane has a house, a boom and a hook block', () => {
    for (const [f, l] of [['platform_shared.json', platform], ['jackup_details.json', jackup]]) {
      const kits = json(f).kits;
      for (const k of ['crane_house', 'crane_boom', 'crane_hook']) expect(kits[k].instances.length, f + ' ' + k).toBe(l.cranes.length);
    }
    for (const f of ['platform_main.glb', 'jackup_main.glb']) expect(readGlbTriangles(OFFSHORE + f).some((m) => /rope/.test(m.name)), f).toBe(false); // the ropes move now
  });
  it('the movements that are asked for a point bring the hook to that point', () => {
    for (const at of [[1.6, -11.5, 35.2], [-14.1, 19, 7.5], [20, 10, 30]]) {
      const p = aimAt(crane, at);
      cranePoints(crane, p).hook.forEach((v, i) => expect(v).toBeCloseTo(at[i], 6));
    }
    expect(aimAt(crane, [90, 0, 0])).toBe(null); // out of reach
    expect(aimAt(crane, [crane.pedestal[0] + 1, 0, crane.pedestal[2]])).toBe(null); // too close
  });
  it('the boom keeps its length and turns with the house', () => {
    for (const slew of [0, 1, -2.5]) for (const luff of [0.1, 0.8, 1.2]) {
      const g = cranePoints(crane, { slew, luff, rope: 10 });
      expect(Math.hypot(...g.head.map((v, i) => v - g.foot[i]))).toBeCloseTo(Math.hypot(crane.boom + 0.35, 0.1), 6);
      const [x, , z] = around(crane, slew, 1, 0);
      expect((g.foot[0] - crane.pedestal[0]) * (x - crane.pedestal[0]) + (g.foot[2] - crane.pedestal[2]) * (z - crane.pedestal[2])).toBeGreaterThan(1.6);
    }
  });
  it('a crane at rest moves slowly and only a little', () => {
    for (const c of [...platform.cranes, ...jackup.cranes]) for (let t = 0; t < 95; t += 0.5) {
      const a = restPose(c, t), b = restPose(c, t + 0.5);
      expect(Math.abs(a.slew - c.yaw)).toBeLessThan(0.3);
      for (const k of ['slew', 'luff', 'rope']) expect(Math.abs(a[k] - b[k])).toBeLessThan(0.08);
    }
  });
});

describe('the crane at work', () => {
  // the same objects as in the program, without a picture
  const group = new THREE.Group(), geo = new THREE.BufferGeometry(), mat = new THREE.MeshBasicMaterial();
  for (const n of ['house', 'boom', 'hook']) { const m = new THREE.InstancedMesh(geo, mat, platform.cranes.length); m.name = `crane_${n}__x`; group.add(m); }
  const cranes = createCranes(group, platform.cranes);
  let pose = vesselPose(0);
  const loads = Object.fromEntries(Object.entries(layout.loads).map(([k, d]) => [k, { ...d, group: new THREE.Group() }])), tilt = new THREE.Quaternion();
  const vessel = {
    loads, get tilt() { return tilt; }, berth: (n, out) => out.fromArray(onVessel(pose, loads[n].at)),
    place(n, at, turn) { loads[n].group.position.copy(at); loads[n].turn = turn; },
  };
  const lift = createLifting({ cranes, list: platform.cranes, vessel }), load = loads[lift.name];
  const steps = [];
  for (let t = 0; t < lift.film.length; t += 0.25) {
    pose = vesselPose(t);
    lift.update(t);
    steps.push({ t, state: lift.now.load, hook: lift.now.hook, at: load.group.position.toArray(), turn: load.turn, berth: onVessel(pose, load.at) });
  }
  it('takes the load from the vessel to the platform and brings it back', () => {
    const order = steps.map((s) => s.state).filter((s, i, a) => s !== a[i - 1]);
    expect(order.join(' ')).toBe('from hook to hook from');
    for (const s of steps) {
      if (s.state === 'from') s.at.forEach((v, i) => expect(v).toBeCloseTo(s.berth[i], 6));
      if (s.state === 'to') { expect(s.at[0] - PLATFORM_AT[0]).toBeCloseTo(LANDING[0], 6); expect(s.at[1]).toBeCloseTo(DECKS[2] + 0.12, 6); }
    }
  });
  it('moves without jumps: neither the load nor the hook', () => {
    steps.forEach((s, i) => {
      const n = steps[(i + 1) % steps.length];
      if (!i || i === steps.length - 1) return;
      expect(Math.hypot(...s.at.map((v, k) => v - n.at[k])), `load at ${s.t}`).toBeLessThan(1.1);
      expect(Math.hypot(...s.hook.map((v, k) => v - n.hook[k])), `hook at ${s.t}`).toBeLessThan(1.1);
    });
  });
  it('the slings are taut while the load hangs: the hook stands above it', () => {
    const up = load.size[1] + slingHeight(load.size);
    for (const s of steps) if (s.state === 'hook') {
      expect(Math.hypot(s.at[0] - s.hook[0], s.at[2] - s.hook[2]), `at ${s.t}`).toBeLessThan(1.6);
      expect(s.hook[1] - s.at[1], `at ${s.t}`).toBeGreaterThan(up - 1.3);
      expect(s.hook[1] - s.at[1], `at ${s.t}`).toBeLessThan(up + 1.3);
    }
  });
  it('the landing place is on the upper deck, within the painted corners', () => {
    const [x0, x1, z0, z1] = platform.landing, [l, , w] = load.size;
    expect(LANDING[0] - w / 2).toBeGreaterThan(x0); // turned by a quarter
    expect(LANDING[0] + w / 2).toBeLessThan(x1);
    expect(LANDING[2] - l / 2).toBeGreaterThan(z0);
    expect(LANDING[2] + l / 2).toBeLessThan(z1);
    expect(LANDING[1]).toBe(DECKS[2]);
  });
  it('the load never goes through steel and never hangs over people', () => {
    const solid = [], box = new THREE.Box3(), tri = new THREE.Triangle(), v = new THREE.Vector3();
    for (const m of readGlbTriangles(OFFSHORE + 'platform_main.glb')) if (!/^(jacket|piles|pipes_sea|wells|far_)/.test(m.name)) for (let i = 0; i < m.tris.length; i += 9) solid.push(m.tris.slice(i, i + 9));
    const top = solid.filter((T) => Math.max(T[1], T[4], T[7]) > 0);
    for (const s of steps) if (s.state === 'hook' && s.t % 1 === 0) {
      const [x, y, z] = [s.at[0] - PLATFORM_AT[0], s.at[1], s.at[2] - PLATFORM_AT[2]], [l, h, w] = load.size, c = Math.abs(Math.cos(s.turn)), n = Math.abs(Math.sin(s.turn));
      const hx = (l * c + w * n) / 2, hz = (l * n + w * c) / 2;
      const low = y - LANDING[1] < 0.6 && Math.abs(x - LANDING[0]) < 1 ? 0.5 : 0.02; // on the timber
      box.min.set(x - hx, y + low, z - hz);
      box.max.set(x + hx, y + h, z + hz);
      for (const T of top) {
        if (Math.max(T[0], T[3], T[6]) < box.min.x || Math.min(T[0], T[3], T[6]) > box.max.x || Math.max(T[2], T[5], T[8]) < box.min.z || Math.min(T[2], T[5], T[8]) > box.max.z || Math.max(T[1], T[4], T[7]) < box.min.y || Math.min(T[1], T[4], T[7]) > box.max.y) continue;
        tri.a.fromArray(T, 0);
        tri.b.fromArray(T, 3);
        tri.c.fromArray(T, 6);
        if (box.intersectsTriangle(tri)) throw new Error(`steel at ${tri.getMidpoint(v).toArray().map((q) => q.toFixed(1))} at second ${s.t}`);
      }
      for (const man of CREW_PLATFORM) for (const [px, py, pz] of man.route ? man.route.map((r) => [r[0], man.place ? man.place[1] : 0, r[1]]) : [man.place]) if (py > 10) expect(Math.max(Math.abs(px - x) - hx, Math.abs(pz - z) - hz), man.id + ' at ' + s.t).toBeGreaterThan(1.5);
    }
  });
  it('a film can be started at any second', () => {
    const { film } = lift;
    expect(film.at(-3)).toEqual(film.at(film.length - 3));
    expect(workCycle(platform.cranes[CRANE], [8.8, -12, 32.2], [-14.1, 19, 7.5], { travel: 27 }).length).toBe(film.length);
    lift.update(500);
    lift.jump(2);
    lift.update(500);
    expect(lift.now.load).toBe('from');
  });
});
