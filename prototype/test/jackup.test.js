// The jack-up drilling rig (ROADMAP 1g.3): file contract, how its parts belong together, and where one
// can walk. Everything is ILLUSTRATIVE (Class C); nothing here checks a real rig.
import { describe, it, expect, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { MODELS, OFFSHORE, JACKUP_START, readGlbTriangles, buildJackupNav, jackupDigest } from '../tools/build_nav.mjs';
import { decodeNavGrid, encodeNavGrid, floorAt, nearestFloor } from '../src/nav/navGrid.js';
import { createWalker, stepWalker, freeRun } from '../src/nav/walker.js';
import { buildInstancedDetails, validateDetailsManifest } from '../src/scene/details.js';
import { planOf } from '../src/core/loadPlan.js';
import { CREW, CREW_OFFSHORE, crewCard, validateCrew } from '../src/learn/crewCatalogue.js';
import { BUOYS, DECK_AREA, HULL, LEGS, LEG_RADIUS, MACHINES, POSTS, SEABED, SEA_LEVEL } from '../src/scene/offshore/layout.js';
import { OFFSHORE_PLACE, UNDERWATER_PLACE } from '../src/scene/offshore/index.js';
import { MAX_WAVE } from '../src/scene/offshore/waves.js';
import { createMudFlow } from '../src/scene/mudFlow.js';
import { FLOOR_TOOLS } from '../src/scene/props.js';

const json = (f) => JSON.parse(readFileSync(OFFSHORE + f, 'utf8'));
const layout = json('jackup_layout.json');
const details = json('jackup_details.json'), fittings = json('jackup_fittings.json');
const buf = readFileSync(OFFSHORE + 'jackup_nav.bin');
const nav = decodeNavGrid(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
const main = readGlbTriangles(OFFSHORE + 'jackup_main.glb'), kit = readGlbTriangles(OFFSHORE + 'offshore_kit.glb');
const boundsOf = (list, name) => {
  const b = new THREE.Box3(), v = new THREE.Vector3();
  for (const m of list) if (name.test(m.name)) for (let i = 0; i < m.tris.length; i += 3) b.expandByPoint(v.fromArray(m.tris, i));
  return b;
};
const inside = ([x, z]) => {
  let on = false;
  HULL.forEach(([ax, az], i) => { const [bx, bz] = HULL[(i + 1) % HULL.length]; if ((az > z) !== (bz > z) && x < ax + ((z - az) / (bz - az)) * (bx - ax)) on = !on; });
  return on;
};

describe('jack-up rig: files', () => {
  it('uses the placement format of the land rig and says that it is illustrative', () => {
    for (const m of [details, fittings, layout]) expect(m.class).toMatch(/^C\b/);
    for (const m of [details, fittings]) expect(validateDetailsManifest(m).errors).toEqual([]);
    expect(layout.units).toBe('m');
  });
  it('has every repeated part in its kit', () => {
    const own = new Set(kit.map((m) => m.name.split('__')[0]));
    expect(Object.keys(details.kits).filter((k) => !own.has(k))).toEqual([]);
    const shared = new Set(readGlbTriangles(MODELS + 'detail_kit.glb').map((m) => m.name.split('__')[0]));
    expect(Object.keys(fittings.kits).filter((k) => !shared.has(k))).toEqual([]);
  });
  it('keeps within the budget of the model', () => {
    const count = (list) => list.reduce((s, m) => s + m.tris.length / 9, 0);
    expect(count(main)).toBeLessThan(70000);
    const drawn = Object.entries(details.kits).reduce((s, [k, d]) => s + d.instances.length * count(kit.filter((m) => m.name.startsWith(k + '__') || m.name === k)), 0);
    expect(drawn).toBeLessThan(135000);
    expect(readFileSync(OFFSHORE + 'jackup_main.glb').length).toBeLessThan(3.2e6);
  });
});

describe('jack-up rig: how it stands', () => {
  it('the program and the model use the same places', () => {
    expect(layout.legs).toEqual(LEGS);
    expect(layout.legRadius).toBe(LEG_RADIUS);
    expect(layout.outline).toEqual(HULL);
    expect([layout.seaLevel, layout.seabed]).toEqual([SEA_LEVEL, SEABED]);
  });
  it('three legs reach from above the derrick floor down into the seabed, on wide feet', () => {
    const bays = details.kits.leg_bay.instances, feet = details.kits.spudcan.instances;
    const bay = boundsOf(kit, /^leg_bay/), foot = boundsOf(kit, /^spudcan/);
    expect(feet.length).toBe(3);
    for (const [x, z] of LEGS) {
      const mine = bays.filter((p) => Math.hypot(p[0] - x, p[2] - z) < 0.01).map((p) => p[1]).sort((a, b) => a - b);
      for (let i = 1; i < mine.length; i++) expect(mine[i] - mine[i - 1]).toBeCloseTo(bay.max.y - bay.min.y, 0); // no gap between the bays
      expect(mine[0] + bay.min.y).toBeLessThan(SEABED + 0.5);
      expect(mine.at(-1) + bay.max.y).toBeGreaterThan(layout.floorY + 20);
      const f = feet.find((p) => Math.hypot(p[0] - x, p[2] - z) < 0.01);
      expect(f[1] + foot.min.y).toBeLessThan(SEABED); // sunk in
      expect(foot.max.x - foot.min.x).toBeGreaterThan(LEG_RADIUS * 1.6);
    }
  });
  it('the hull hangs on the legs, clear of the waves', () => {
    const hull = boundsOf(main, /^hull/);
    expect(hull.min.y).toBeGreaterThan(SEA_LEVEL + MAX_WAVE + 6);
    for (const leg of LEGS) {
      expect(inside(leg)).toBe(true);
      const near = details.kits.jack_case.instances.filter((p) => Math.hypot(p[0] - leg[0], p[2] - leg[1]) < LEG_RADIUS + 3);
      expect(near.length).toBe(3); // a jacking case at every chord
    }
  });
  it('the cantilever carries the well centre over the stern', () => {
    expect(inside([0, 0])).toBe(false);
    const beams = boundsOf(main, /^cantilever/), aft = Math.min(...HULL.map((p) => p[0]));
    expect(beams.min.x).toBeLessThan(0);
    expect(beams.max.x).toBeGreaterThan(aft + 20); // most of it rests on the hull
    const mast = boundsOf(main, /^derrick/).getCenter(new THREE.Vector3());
    expect(Math.hypot(mast.x, mast.z)).toBeLessThan(1.5); // the derrick stands over the well
  });
  it('foam appears where steel meets the water, and the buoys keep away', () => {
    expect(POSTS.length).toBe(1 + 3 * LEGS.length);
    for (const [x, z] of POSTS.slice(1)) expect(Math.min(...LEGS.map((l) => Math.abs(Math.hypot(x - l[0], z - l[1]) - LEG_RADIUS)))).toBeLessThan(1e-9);
    for (const [x, z] of BUOYS) expect(inside([x, z])).toBe(false);
  });
  it('the legs under water are left out until the learner dives', () => {
    const list = details.kits.leg_bay.instances;
    for (let i = 1; i < list.length; i++) expect(list[i][1]).toBeLessThanOrEqual(list[i - 1][1]); // from the top
    const top = Math.max(...kit.filter((m) => /^leg_bay/.test(m.name)).map((m) => new THREE.Box3().setFromArray(m.tris).max.y));
    for (const p of list.slice(layout.legBaysAbove)) expect(p[1] + top).toBeLessThan(SEA_LEVEL - MAX_WAVE);
  });
});

describe('jack-up rig: machines', () => {
  it('the detailed machines stand where their simple twins are', () => {
    for (const [id, places] of Object.entries(MACHINES)) {
      const file = readGlbTriangles(MODELS + '../equipment/' + id + '.glb');
      const own = boundsOf(file, /./);
      for (const { offset, replaces } of places) {
        const twins = replaces.filter((r) => r !== 'top_drive' && r !== 'far_fast_line');
        for (const r of twins) {
          const far = boundsOf(main, new RegExp('^' + r + '(__|$)')), at = own.clone().translate(new THREE.Vector3(...offset));
          const a = at.getCenter(new THREE.Vector3()), b = far.getCenter(new THREE.Vector3());
          expect(far.isEmpty(), r).toBe(false);
          expect(Math.hypot(a.x - b.x, a.z - b.z), id + ' ' + r).toBeLessThan(1.6);
          expect(Math.abs(at.min.y - far.min.y), id + ' ' + r).toBeLessThan(0.8);
        }
      }
    }
  });
  it('the mud makes a closed way: pit room, pumps, derrick, shakers and back', () => {
    const flow = createMudFlow([...layout.flowPath, [0, 25, 0], [0, 7, 0], ...layout.returnPath], 20);
    expect(flow.mesh.isInstancedMesh || flow.mesh.isPoints || flow.mesh.isMesh).toBeTruthy();
    expect(layout.flowPath[0][1]).toBeLessThan(-5); // suction in the hull
    expect(layout.flowPath.at(-1)).toEqual(layout.gooseneck);
    expect(layout.returnPath.at(-1)[1]).toBeLessThan(-2); // back into the pits
  });
});

describe('jack-up rig: walking', () => {
  const reach = (x, z, y) => nearestFloor(nav, x, z, y, 1.6, 0.4);
  it('the walking grid was built from the committed models (node tools/build_nav.mjs jackup)', () => {
    expect(json('jackup_nav.json').digest).toBe(jackupDigest());
    expect(FLOOR_TOOLS.length).toBeGreaterThan(0);
  });
  it('is the same on every build', () => {
    expect(Buffer.from(encodeNavGrid(buildJackupNav())).equals(Buffer.from(encodeNavGrid(nav)))).toBe(true);
  }, 20000);
  it('leads from the main deck to every level', () => {
    const levels = {
      'main deck, stern': [12, 26, 0], 'main deck, bow': [77, 8, 0], 'beside the well': [3, 3, 0], 'drill floor': [3, 5, layout.floorY], 'cabin of the driller': [-4.8, 5, layout.floorY],
      'pipe deck': [30, -5, 4.4], 'shakers': [6, 16, 2.77], 'pump room': [30, -9, -7], 'pits': [20, 9, -3.95], 'walkway of the quarters': [61.7, 3, 6.2], 'roof': [70, 0, 12.4], 'helideck': [82, 0, 16.6],
    };
    for (const [name, p] of Object.entries(levels)) expect(reach(...p), name).not.toBe(null);
  });
  it('nobody can walk into the sea: every step from the edge ends at the rail', () => {
    for (let i = 0; i < HULL.length; i++) {
      const a = HULL[i], b = HULL[(i + 1) % HULL.length];
      for (let k = 1; k < 10; k++) {
        const x = a[0] + ((b[0] - a[0]) * k) / 10, z = a[1] + ((b[1] - a[1]) * k) / 10;
        const l = Math.hypot(b[0] - a[0], b[1] - a[1]), out = [(b[1] - a[1]) / l, -(b[0] - a[0]) / l];
        const s = inside([x + out[0], z + out[1]]) ? -1 : 1;
        if (x < 10.5 && Math.abs(z) < 10) continue; // the cantilever leaves the hull here
        for (const d of [0.6, 1.5, 3]) expect(floorAt(nav, x + s * out[0] * d, z + s * out[1] * d, 0, 0.6, 0.6), `${x}, ${z}`).toBe(null);
      }
    }
    for (const [x, z] of [[-20, 0], [0, 40], [60, 34], [95, 14]]) expect(nearestFloor(nav, x, z, 0, 1, 40)).toBe(null);
  });
  it('a walk that runs against the rail stays on deck', () => {
    const { startWalk: s } = OFFSHORE_PLACE, start = nearestFloor(nav, s.x, s.z, 0, 2);
    expect(start).not.toBe(null);
    expect(freeRun(nav, ...start, s.yaw, 5)).toBeGreaterThan(3);
    for (let k = 0; k < 8; k++) {
      const w = createWalker(...start, (k * Math.PI) / 4);
      for (let i = 0; i < 1200; i++) stepWalker(w, { forward: 1, strafe: 0, run: true }, nav, 1 / 60);
      expect([w.x, w.y, w.z].every(Number.isFinite)).toBe(true);
      expect(w.y).toBeGreaterThan(layout.hullLow);
      expect(w.x > DECK_AREA.minX && w.x < DECK_AREA.maxX && Math.abs(w.z) < 33).toBe(true);
    }
    expect(JACKUP_START.every(Number.isFinite)).toBe(true);
  });
  it('the people stand on a floor and have cards in both languages', () => {
    for (const lang of ['en', 'ru']) expect(validateCrew(CREW_OFFSHORE, lang)).toEqual([]);
    const ids = [...CREW, ...CREW_OFFSHORE].map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const c of CREW_OFFSHORE) {
      expect(crewCard(c.id)).toBeTruthy();
      for (const [x, y, z] of c.route ? c.route.map((p) => [p[0], 0, p[1]]) : [c.place]) {
        const f = nearestFloor(nav, x, z, y, 0.9, 0.35);
        expect(f, c.id + ' ' + [x, y, z]).not.toBe(null);
        expect(Math.abs(f[1] - y), c.id).toBeLessThan(0.12);
      }
      if (c.route) c.route.forEach((p, i) => { // the way from point to point is free
        const q = c.route[(i + 1) % c.route.length], n = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 0.4);
        for (let k = 0; k <= n; k++) expect(nearestFloor(nav, p[0] + ((q[0] - p[0]) * k) / n, p[1] + ((q[1] - p[1]) * k) / n, 0, 0.5, 0.2), c.id).not.toBe(null);
      });
    }
  });
});

describe('jack-up rig: views and loading', () => {
  it('a touch on the deck finds the deck, a touch on the sea does not', () => {
    const { deckAt } = OFFSHORE_PLACE;
    expect(deckAt([40, 20, 24], [0, -1, 0])).toEqual([40, 0, 24]);
    expect(deckAt([40, 20, 60], [0, -1, 0])).toBe(null);
    expect(deckAt([40, 20, 24], [0, 1, 0])).toBe(null);
  });
  it('the overviews look at the rig from outside it, above or under the water', () => {
    for (const v of [OFFSHORE_PLACE.overview, OFFSHORE_PLACE.portrait, UNDERWATER_PLACE.overview, UNDERWATER_PLACE.portrait]) expect(inside([v.pos[0], v.pos[2]])).toBe(false);
  });
  it('only what must stand first is required', () => {
    const { tasks, stages } = planOf('offshore');
    const need = tasks.filter((t) => stages.find((s) => s.id === t.stage).required).reduce((s, t) => s + (t.bytes || 0), 0);
    expect(need).toBeLessThan(4.5e6);
  });
  it('counts the instances that are drawn', () => {
    const root = new THREE.Group();
    for (const k of Object.keys(details.kits)) { const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial()); m.name = k + '__Paint'; root.add(m); }
    const { group, stats } = buildInstancedDetails(root, details);
    expect(stats.missing).toEqual([]);
    const legs = group.children.filter((o) => o.name.includes('leg_bay'));
    expect(legs.reduce((s, o) => s + o.count, 0)).toBe(60);
    expect(layout.legBaysAbove).toBeLessThan(60);
  });
});
