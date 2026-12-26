// The positioning exercise in the scene (ROADMAP 1h.3b): which part of the model rides on which, what the
// rig passes on its way, that the standing rig comes back whole, and the drawing from the side.
// The exercise itself (states, refusals, lessons) is tested in ops.*.test.js. ILLUSTRATIVE (Class C).
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { MODELS, OFFSHORE, readGlbTriangles } from '../tools/build_nav.mjs';
import { placementMatrix } from '../src/scene/details.js';
import { createJackupMove, RIDERS } from '../src/scene/offshore/jackupMove.js';
import { middle } from '../src/scene/offshore/jackupLesson.js';
import { joinFarParts } from '../src/scene/farParts.js';
import { sideOf } from '../src/ui/jackupSide.js';
import { HULL, SEABED, SEA_LEVEL, SEA_POSTS, LEGS, WELLHEAD, WELLHEAD_DECKS, SLOTS } from '../src/scene/offshore/layout.js';
import { MAX_WAVE } from '../src/scene/offshore/waves.js';
import { jackup, metersOf, PLACE, STANDING, TARGETS, viewJackup, JACKUP_STATE } from '../src/ops/modules/jackup.js';

const json = (f) => JSON.parse(readFileSync(OFFSHORE + f, 'utf8'));
const layout = json('jackup_layout.json'), plans = [json('jackup_details.json'), json('jackup_fittings.json')];
const main = readGlbTriangles(OFFSHORE + 'jackup_main.glb'), kits = [readGlbTriangles(OFFSHORE + 'offshore_kit.glb'), readGlbTriangles(MODELS + 'detail_kit.glb')];
const shown = (over = {}) => { const v = viewJackup({ ...JACKUP_STATE, ...over }); return jackup.scene(v); };

/** All triangles of one riding part, in the working position of the rig. */
const FAR = { c: RIDERS.cantilever, f: RIDERS.floor }, LOOSE = { c: /^cantilever__/, f: /^(floor|derrick|rotary)__/ };
function boxOf(code) {
  const b = new THREE.Box3(), v = new THREE.Vector3(), m = new THREE.Matrix4();
  for (const o of main) if (LOOSE[code].test(o.name) || FAR[code].includes(o.name.split('__')[0])) for (let i = 0; i < o.tris.length; i += 3) b.expandByPoint(v.fromArray(o.tris, i));
  plans.forEach((plan, p) => {
    for (const [name, kit] of Object.entries(plan.kits)) [...(kit.rides || '')].forEach((c, i) => {
      if (c !== code) return;
      placementMatrix(kit.instances[i], m);
      for (const o of kits[p]) if (o.name.split('__')[0] === name) for (let k = 0; k < o.tris.length; k += 3) b.expandByPoint(v.fromArray(o.tris, k).applyMatrix4(m));
    });
  });
  return b;
}

describe('jack-up rig: what rides on what', () => {
  it('every repeated part says on what it rides', () => {
    for (const plan of plans) for (const [name, kit] of Object.entries(plan.kits)) {
      if (!kit.rides) continue;
      expect(kit.rides.length, name).toBe(kit.instances.length);
      expect(kit.rides, name).toMatch(/^[hcfbl]+$/);
    }
    expect(plans.flatMap((p) => Object.values(p.kits)).filter((k) => /c/.test(k.rides || '')).length).toBeGreaterThan(1);
  });
  it('every simple machine that has to ride exists in the model', () => {
    const names = new Set(main.map((o) => o.name.split('__')[0]));
    expect(Object.values(RIDERS).flat().filter((n) => !names.has(n))).toEqual([]);
  });
  const cant = boxOf('c'), floor = boxOf('f');
  it('nothing of the pulled-in rig reaches over the platform while it comes', () => {
    const back = PLACE.package; // the model stands with the drill floor over the middle slot
    expect(cant.min.x + back).toBeGreaterThan(WELLHEAD.maxX);
    expect(floor.min.x + back).toBeGreaterThan(WELLHEAD.maxX);
    expect(Math.min(...HULL.map((p) => p[0]))).toBeGreaterThan(WELLHEAD.maxX + 3);
  });
  it('the cantilever clears the weather deck and the deck of the hull', () => {
    expect(cant.min.y).toBeGreaterThan(0);
    expect(cant.min.y - WELLHEAD_DECKS[1]).toBeGreaterThan(4);
  });
  it('the drill floor stays on the cantilever at both ends of its way', () => {
    for (const side of [0, PLACE.side]) {
      expect(floor.min.z - side).toBeGreaterThan(cant.min.z - PLACE.side - 1);
      expect(floor.max.z - side).toBeLessThan(cant.max.z);
    }
  });
});

describe('jack-up rig: the moving copy', () => {
  const mesh = (name, x = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial({ name: name.split('__')[1] || 'M' })); o.name = name; o.position.x = x; return o; };
  function rig() {
    const dry = new THREE.Group(), wet = new THREE.Group(), root = new THREE.Group(), near = new THREE.Group(), hung = new THREE.Group(), crew = new THREE.Group();
    wet.visible = true;
    for (const n of ['hull__A', 'cantilever__A', 'floor__B', 'derrick__B', 'rotary__A', 'far_shaker__A', 'far_drawworks__A', 'far_bop__A', 'far_links__A', 'static__A']) root.add(mesh(n));
    const well = mesh('well__A'), leg = mesh('leg_bay__A');
    wet.add(well, leg);
    dry.add(root, near, hung, crew);
    const posts = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial(), 5);
    posts.name = 'rail_post__A';
    for (let i = 0; i < 5; i++) posts.setMatrixAt(i, new THREE.Matrix4().makeTranslation(i, 0, 0));
    near.add(posts);
    const far = joinFarParts(root);
    const move = createJackupMove({ dry, wet, near, far, root: () => root, sets: () => [{ meshes: [posts], plan: { kits: { rail_post: { rides: 'hcfch' } } } }], legs: () => [leg], onFloor: () => [hung], idle: () => [crew, null] });
    return { dry, wet, root, near, hung, crew, posts, move, all: () => { const l = []; for (const g of [dry, wet]) g.traverse((o) => { if (!/^move_/.test(o.name)) l.push([o.name || o.type, o.parent && o.parent.name, o.visible].join()); }); return l.sort(); } };
  }
  const at = (o) => { o.updateWorldMatrix(true, false); return new THREE.Vector3().setFromMatrixPosition(o.matrixWorld).toArray().map((v) => Math.round(v * 100) / 100); };
  it('moves hull, legs, cantilever and drill floor each on its own way', () => {
    const r = rig(), g = r.move.groups;
    r.move.start();
    r.move.pose({ away: 5, hull: -4, legs: 10, reach: 6, side: 2 }, { x: 0, side: 3 }, 0);
    expect(at(r.root)).toEqual([5, -4, 0]);
    expect(at(g.legs)).toEqual([5, 10, 0]);
    expect(at(g.cantilever)).toEqual([5 + PLACE.package - 6, -4, 0]);
    expect(at(g.floor)).toEqual([5 + PLACE.package - 6, -4, -2]);
    expect([g.well.visible, g.stack.visible, r.crew.visible, r.posts.visible]).toEqual([false, false, false, false]);
    const count = (group) => group.children.filter((o) => o.isInstancedMesh).map((o) => o.count);
    expect([count(g.hull), count(g.cantilever), count(g.floor)]).toEqual([[2], [2], [1]]);
    expect(g.floor.children).toContain(r.hung);
  });
  it('sets the conductor and the pressure control equipment into the chosen slot', () => {
    const r = rig(), g = r.move.groups, slot = { x: -3, side: 0 };
    r.move.start();
    r.move.pose({ away: 0, hull: 0, legs: 0, reach: 19, side: 0 }, slot, 0.5);
    expect([g.well.visible, at(g.well), g.stack.visible]).toEqual([true, [-3, 0, 0], false]);
    r.move.pose({ away: 0, hull: 0, legs: 0, reach: 19, side: 0 }, slot, 1);
    expect([g.stack.visible, at(g.stack)]).toEqual([true, [-3, 0, 0]]);
  });
  it('gives everything back, also the second time', () => {
    const r = rig(), before = r.all();
    for (let k = 0; k < 2; k++) {
      r.move.start();
      r.move.pose({ away: 40, hull: -16.5, legs: 46, reach: 0, side: 0 }, TARGETS['1'], 0);
      r.move.stop();
      expect(at(r.root)).toEqual([0, 0, 0]);
      expect(Object.values(r.move.groups).every((g) => !g.visible)).toBe(true);
    }
    const kept = r.all().filter((x) => before.includes(x));
    expect(kept.length).toBeGreaterThanOrEqual(before.length);
  });
});

describe('positioning exercise: the drawing from the side', () => {
  it('shows the well centre over the slot exactly when the model says so', () => {
    for (const [id, t] of Object.entries(TARGETS)) {
      const s = sideOf(shown({ ...STANDING, slot: id, reach: PLACE.package - t.x, side: t.side }));
      expect(s.line, id).toBe(true);
      s.cross.forEach((v, i) => expect(v).toBeCloseTo(s.slot[i], 2));
      expect(SLOTS.some(([x, z]) => Math.hypot(x - s.slot[0], z - s.slot[1]) < 0.01)).toBe(true);
    }
    expect(sideOf(shown({ ...STANDING })).line).toBe(false);
  });
  it('puts the feet on the seabed and the hull above the waves when the rig stands', () => {
    const s = sideOf(shown({ ...STANDING }));
    expect(s.feet).toBeCloseTo(SEABED, 1);
    expect(s.floats).toBe(false);
    expect(s.hull[1] - 8).toBeGreaterThan(SEA_LEVEL + MAX_WAVE);
    const far = sideOf(shown({ away: 26 }));
    expect([far.floats, far.hull[1] - 8 < SEA_LEVEL, far.feet > SEA_LEVEL - 12]).toEqual([true, true, true]);
  });
  it('is drawn with the legs of the model', () => {
    const src = readFileSync(new URL('../src/ui/jackupSide.js', import.meta.url), 'utf8');
    expect(Number(/LEG_TOP = ([\d.]+)/.exec(src)[1])).toBe(layout.legTops[0][1]);
    expect(Number(/BED = (-\d+)/.exec(src)[1])).toBe(SEABED);
    expect(Number(/SEA = (-\d+)/.exec(src)[1])).toBe(SEA_LEVEL);
  });
  it('the picture and the foam know the same legs', () => {
    LEGS.forEach(([x, z], i) => { const c = SEA_POSTS.rig.slice(1 + i * 3, 4 + i * 3); expect(Math.hypot(c.reduce((a, p) => a + p[0], 0) / 3 - x, c.reduce((a, p) => a + p[1], 0) / 3 - z)).toBeLessThan(0.5); });
    expect(middle(0)[0]).toBeLessThan(middle(40)[0]);
    expect(metersOf(shown().moves).hull).toBeLessThan(0);
  });
});
