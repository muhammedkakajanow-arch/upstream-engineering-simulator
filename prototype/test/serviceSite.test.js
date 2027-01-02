// The well service base of 1l: the generated models (tools/blender/build_service_site.py) and the layout the world
// uses (src/scene/serviceSiteLayout.js) must agree; every sign must have its words in every language; and the ground
// the walker and the pickup use must be blocked by the fence and open at the gates, from the real fence model.
import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import * as THREE from 'three';
import { BASE, FENCE_X, GATES, LIFT_ZONE, RIG_MATS, ROADS, SLABS, ZONES_1L, inRect } from '../src/scene/serviceSiteLayout.js';
import { SERVICE_SITE_MODELS, PARKED } from '../src/scene/serviceSite.js';
import { SERVICE_SITE } from '../src/core/loadPlan.js';
import { BAYS, FLUIDS_AT, SERVICE_PAD, STAND } from '../src/scene/interventionLayout.js';
import { CONTAINER_AT, CRANE_AT, LIGHT_TOWER_AT, LOADS_AT, SET_DOWN, FIELD_YARD } from '../src/scene/fieldOpsLayout.js';
import { PROD_PAD } from '../src/scene/productionLayout.js';
import { createFieldGround, FIELD_AREA } from '../src/nav/fieldGround.js';
import { createWalker, stepWalker } from '../src/nav/walker.js';
import { LOCALES } from '../src/i18n/locales/index.js';
import { readGlb } from './glb.js';
import { PICKUP, PICKUP_EDGE } from '../src/ops/units/pickup.js';

const json = (q, m) => JSON.parse(readFileSync(new URL(`../public/assets3d/servicesite/${q}/${m}.json`, import.meta.url), 'utf8'));
const asRect = (a) => ({ minX: a[0], maxX: a[1], minZ: a[2], maxZ: a[3] });

/** The still meshes of a generated model as three.js objects (the models stand at the world origin, unrotated). */
function sceneOf(file) {
  const { nodes, rows, doc } = readGlb(file);
  const root = new THREE.Group();
  for (const n of nodes) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(rows(n.prim.attributes.POSITION).flat(), 3));
    if (n.prim.indices !== undefined) g.setIndex(rows(n.prim.indices).flat());
    const m = new THREE.Mesh(g);
    m.name = n.name;
    m.position.set(...n.at);
    root.add(m);
  }
  root.userData.doc = doc;
  return root;
}

describe('service base models', () => {
  it('are one list for the world and the load plan', () => {
    expect(SERVICE_SITE).toEqual(SERVICE_SITE_MODELS);
  });
  for (const q of ['high', 'mobile']) {
    it(`${q}: every model is there and the plan in it is the layout of the world`, () => {
      for (const m of SERVICE_SITE_MODELS) {
        expect(existsSync(new URL(`../public/assets3d/servicesite/${q}/${m}.glb`, import.meta.url)), m).toBe(true);
        expect(json(q, m).class || json(q, m).note || '', m).toBeTruthy();
      }
      const plan = json(q, 'ss_civil').plan;
      expect(plan.fence).toBeCloseTo(FENCE_X, 6);
      expect(asRect(plan.base)).toEqual(BASE);
      for (const k of Object.keys(GATES)) expect(plan.gates[k], k).toEqual(GATES[k]);
      for (const k of Object.keys(ROADS)) expect(asRect(plan.roads[k]), k).toEqual(ROADS[k]);
      for (const k of Object.keys(SLABS)) expect(asRect(plan.slabs[k]), k).toEqual(SLABS[k]);
      expect(Object.keys(plan.roads).sort()).toEqual(Object.keys(ROADS).sort());
      expect(Object.keys(plan.slabs).sort()).toEqual(Object.keys(SLABS).sort());
      expect(asRect(plan.liftZone)).toEqual(LIFT_ZONE);
      expect(plan.rigMats.map(asRect)).toEqual(RIG_MATS);
    });
  }
  it('the MASTER models are kept apart and never shipped', () => {
    for (const m of SERVICE_SITE_MODELS) expect(existsSync(new URL(`../assets/master/servicesite/${m}.glb`, import.meta.url)), m).toBe(true);
    expect(existsSync(new URL('../public/assets3d/servicesite/master', import.meta.url))).toBe(false);
  });
  it('carry the illustrative label', () => {
    for (const m of SERVICE_SITE_MODELS) expect(JSON.stringify(json('mobile', m)), m).toMatch(/illustrative|Class C/i);
  });
});

describe('service base layout', () => {
  it('takes in the service pad and the crane yard with what stands on them', () => {
    const pts = [...Object.values(BAYS), FLUIDS_AT, [STAND[0], STAND[2]], CRANE_AT, ...Object.values(LOADS_AT), SET_DOWN, CONTAINER_AT, LIGHT_TOWER_AT, ...PARKED, ...Object.values(ZONES_1L)];
    for (const [x, z] of pts) expect(inRect(BASE, x, z, -0.5), `${x}, ${z}`).toBe(true);
    expect(SERVICE_PAD.minX).toBeGreaterThan(BASE.minX);
    expect(SERVICE_PAD.maxX).toBeLessThan(BASE.maxX);
    expect(FIELD_YARD.minX).toBeGreaterThan(BASE.minX);
  });
  it('stays off the production pad and keeps its gates on the east fence', () => {
    expect(BASE.minZ).toBeGreaterThan(PROD_PAD.maxZ);
    const spans = Object.values(GATES).sort((a, b) => a[0] - b[0]);
    for (let i = 0; i < spans.length; i++) {
      expect(spans[i][0]).toBeGreaterThan(BASE.minZ);
      expect(spans[i][1]).toBeLessThan(BASE.maxZ);
      if (i) expect(spans[i][0]).toBeGreaterThan(spans[i - 1][1]);
    }
    // the inner road starts at the main gate
    expect(ROADS.inner.minZ).toBe(GATES.main[0]);
    expect(ROADS.inner.maxZ).toBe(GATES.main[1]);
  });
  it('leaves the working areas apart (slabs do not overlap, the bund does not touch the roads)', () => {
    const list = Object.entries(SLABS);
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const [a, A] = list[i], [b, B] = list[j];
      const apart = A.maxX <= B.minX || B.maxX <= A.minX || A.maxZ <= B.minZ || B.maxZ <= A.minZ;
      expect(apart, `${a} / ${b}`).toBe(true);
    }
    for (const r of Object.values(ROADS)) {
      const B = SLABS.bund;
      expect(r.maxX <= B.minX || B.maxX <= r.minX || r.maxZ <= B.minZ || B.maxZ <= r.minZ).toBe(true);
    }
  });
});

describe('service base signs', () => {
  const signs = json('mobile', 'ss_support').signs;
  it('have their words in every language', () => {
    expect(signs.length).toBeGreaterThanOrEqual(10);
    for (const [lang, L] of Object.entries(LOCALES)) for (const s of signs) {
      const text = L.fieldops.signs && L.fieldops.signs[s.key];
      expect(typeof text, `${lang} ${s.key}`).toBe('string');
      expect(text.length).toBeGreaterThan(2);
      if (lang === 'en') expect(text).not.toMatch(/[\u0400-\u04FF]/);
    }
  });
  it('stand in or at the base and face the way one comes', () => {
    for (const s of signs) {
      expect(inRect(BASE, s.pos[0], s.pos[2], 2), s.key).toBe(true);
      expect(Math.hypot(s.n[0], s.n[2])).toBeCloseTo(1, 3);
      expect(s.pos[1]).toBeGreaterThan(1);
    }
  });
  it('give no speed, rating or other number that would read as a rule', () => {
    for (const L of Object.values(LOCALES)) for (const text of Object.values(L.fieldops.signs)) expect(text).not.toMatch(/\d/);
  });
});

describe('field ground (walking and driving off the rig pad)', () => {
  const box = (c, s) => { const m = new THREE.Mesh(new THREE.BoxGeometry(...s)); m.position.set(...c); return m; };
  it('is blocked by what stands in the body height band, not by low slabs or roofs', () => {
    const root = new THREE.Group();
    root.add(box([-150, 1, 60], [0.05, 2, 6])); // a thin wall along z
    root.add(box([-140, 0.1, 60], [4, 0.2, 4])); // a low slab
    root.add(box([-130, 3, 60], [4, 0.1, 4])); // a roof
    const g = createFieldGround({ heightAt: () => 0 });
    g.layer('still', () => [root]);
    g.build();
    expect(g.blocked(-150, 60)).toBe(true);
    expect(g.blocked(-150.2, 60)).toBe(true); // widened by the body's radius
    expect(g.blocked(-150.6, 60)).toBe(false);
    expect(g.blocked(-140, 60)).toBe(false);
    expect(g.blocked(-130, 60)).toBe(false);
    expect(g.blocked(0, 0)).toBe(false); // outside its area: the rig pad has its own grid
  });
  it('follows a unit that moves, layer by layer', () => {
    const unit = box([-120, 1.5, 20], [8, 3, 2.5]);
    const still = box([-160, 1, 100], [1, 2, 1]);
    const g = createFieldGround({ heightAt: () => 0 });
    g.layer('still', () => [still]);
    g.layer('units', () => [unit]);
    g.build();
    expect(g.blocked(-120, 20)).toBe(true);
    unit.position.set(-120, 1.5, 60);
    g.build('units');
    expect(g.blocked(-120, 20)).toBe(false);
    expect(g.blocked(-120, 60)).toBe(true);
    expect(g.blocked(-160, 100)).toBe(true);
    unit.visible = false;
    g.build('units');
    expect(g.blocked(-120, 60)).toBe(false);
  });
  it('from the real model: the fence closes the base and the gates are open', () => {
    const civil = sceneOf('servicesite/mobile/ss_civil.glb');
    const g = createFieldGround({ heightAt: () => 0 });
    g.layer('still', () => [civil]);
    g.build();
    // the fence between the gates, on every side
    for (const z of [48, 73, 100, 112]) expect(g.blocked(FENCE_X, z), `east ${z}`).toBe(true);
    for (const x of [-170, -140]) { expect(g.blocked(x, BASE.minZ), `north ${x}`).toBe(true); expect(g.blocked(x, BASE.maxZ), `south ${x}`).toBe(true); }
    expect(g.blocked(BASE.minX, 80)).toBe(true);
    // the gates: a lane the pickup fits through at the main gate and the heavy gate, a walker's way at the people's gate
    for (const [z0, z1] of [GATES.main, GATES.heavy]) {
      let free = 0;
      for (let z = z0; z <= z1; z += 0.1) if (!g.blocked(FENCE_X, z)) free += 0.1;
      expect(free, `${z0}-${z1}`).toBeGreaterThan(Math.min(5.5, z1 - z0 - 1.5));
    }
    expect(g.blocked(FENCE_X, (GATES.people[0] + GATES.people[1]) / 2)).toBe(false);
    // the inner road is clear from the gate to the west road
    for (let x = -118.5; x > -156; x -= 1) expect(g.blocked(x, 81), `road ${x}`).toBe(false);
  });
  it('a walker cannot pass the fence but walks in at the gate, and one set down in scenery walks out', () => {
    const civil = sceneOf('servicesite/mobile/ss_civil.glb');
    const ground = createFieldGround({ heightAt: () => 0 });
    ground.layer('still', () => [civil]);
    ground.build();
    const on = (x, z, y, up, down) => (Math.abs(y) <= Math.max(up, down) + 1e-3 ? 0 : null);
    const grid = {
      minX: 1000, minZ: 1000, nx: 0, nz: 0, cell: 1, // the rig pad's grid is far away: all of this is the open field
      outside: (x, z, y, up, down) => (ground.blocked(x, z) ? null : on(x, z, y, up, down)),
      escape: (x0, z0, x1, z1, y) => (ground.blocked(x0, z0) ? on(x1, z1, y, 0.42, 0.62) : null),
    };
    const walk = (w, yaw, s) => { w.yaw = yaw; for (let t = 0; t < s; t += 0.1) stepWalker(w, { forward: 1 }, grid, 0.1); };
    // towards the west (yaw +pi/2 looks to -x) through the fence beside the gate: stopped at it
    const a = createWalker(-115, 0, 74, Math.PI / 2);
    walk(a, Math.PI / 2, 8);
    expect(a.x).toBeGreaterThan(FENCE_X - 0.1);
    // through the main gate: in
    const b = createWalker(-115, 0, 81, Math.PI / 2);
    walk(b, Math.PI / 2, 8);
    expect(b.x).toBeLessThan(FENCE_X - 3);
    // standing on the fence line: walks out
    const c = createWalker(FENCE_X, 0, 100, -Math.PI / 2);
    walk(c, -Math.PI / 2, 3);
    expect(c.x).toBeGreaterThan(FENCE_X + 1);
  });
  it('covers the production pad and the whole base', () => {
    for (const r of [PROD_PAD, BASE]) {
      expect(r.minX).toBeGreaterThanOrEqual(FIELD_AREA.minX);
      expect(r.maxX).toBeLessThanOrEqual(FIELD_AREA.maxX);
      expect(r.minZ).toBeGreaterThanOrEqual(FIELD_AREA.minZ);
      expect(r.maxZ).toBeLessThanOrEqual(FIELD_AREA.maxZ);
    }
  });
});

describe('the pickup on the base roads', () => {
  // A vehicle of the 1k pickup's size, wheelbase and turning circle (src/ops/units/pickup.js), moved the way that unit moves
  // it, with the steering rate of that unit, follows the roads from outside the main gate to the car park. It must never touch
  // scenery of the real models: the base is not too tight for the pickup. (Illustrative, Class C, as the pickup itself.)
  const glbs = [...SERVICE_SITE_MODELS.map((m) => `servicesite/mobile/${m}.glb`), 'fieldops/mobile/fo_yard.glb', 'intervention/mobile/int_staging.glb'];
  it('gets from the gate to the car park without touching anything', () => {
    const ground = createFieldGround({ heightAt: () => 0 });
    const parked = PARKED.map(([x, z, yaw]) => { const c = sceneOf('fieldops/mobile/fo_pickup.glb'); c.position.set(x, 0, z); c.rotation.set(0, yaw, 0); c.updateMatrixWorld(true); return c; });
    ground.layer('still', () => [...glbs.map(sceneOf), ...parked]);
    ground.build();
    for (const [x, z] of PARKED) { // the parked pickups count
      let n = 0;
      for (let dx = -1.5; dx <= 1.5; dx += 0.2) for (let dz = -3.5; dz <= 3.5; dz += 0.2) if (ground.blocked(x + dx, z + dz)) n++;
      expect(n).toBeGreaterThan(100);
    }
    const path = [];
    const line = (a, b) => { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.25); for (let i = 0; i <= n; i++) path.push([a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n]); };
    const arc = (c, r, a0, a1) => { const n = 40; for (let i = 0; i <= n; i++) { const a = a0 + ((a1 - a0) * i) / n; path.push([c[0] + r * Math.cos(a), c[1] + r * Math.sin(a)]); } };
    // in at the main gate, west on the inner road, south on the west road, east into the car park (x east, z south)
    line([-106, 81], [-152, 81]);
    arc([-152, 88], 7, -Math.PI / 2, -Math.PI);
    line([-159, 88], [-159, 98]);
    arc([-152, 98], 7, Math.PI, Math.PI / 2);
    line([-152, 105], [-146, 105]);
    const s = { x: -106, z: 81, yaw: Math.PI, steer: 0 }, dt = 1 / 60, v = 2.5;
    let k = 0, touched = null;
    const touches = () => { const c = Math.cos(s.yaw), n = Math.sin(s.yaw); for (const [lx, lz] of PICKUP_EDGE) { const x = s.x + lx * c + lz * n, z = s.z - lx * n + lz * c; if (ground.blocked(x, z)) return [x, z]; } return null; };
    for (let t = 0; t < 120 && k < path.length - 1; t += dt) {
      while (k < path.length - 1 && Math.hypot(path[k][0] - s.x, path[k][1] - s.z) < 4) k++;
      const [tx, tz] = path[k];
      const e = Math.atan2(Math.sin(Math.atan2(-(tz - s.z), tx - s.x) - s.yaw), Math.cos(Math.atan2(-(tz - s.z), tx - s.x) - s.yaw));
      const want = Math.max(-PICKUP.steerMax, Math.min(PICKUP.steerMax, Math.atan((2 * PICKUP.wheelbase * Math.sin(e)) / 4)));
      s.steer += Math.max(-PICKUP.steerRate * dt, Math.min(PICKUP.steerRate * dt, want - s.steer));
      const ds = v * dt;
      s.yaw += (ds * Math.tan(s.steer)) / PICKUP.wheelbase;
      s.x += Math.cos(s.yaw) * ds;
      s.z -= Math.sin(s.yaw) * ds;
      touched = touched || touches();
    }
    expect(touched).toBe(null);
    expect(Math.hypot(s.x - -146, s.z - 105)).toBeLessThan(4.5);
    expect(inRect(SLABS.parking, s.x, s.z)).toBe(true);
  });
});
