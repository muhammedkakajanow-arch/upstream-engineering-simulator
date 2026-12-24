// The fixed production platform (ROADMAP 1g.4): file contract, how it stands on the seabed, where one
// can walk and what the program shows of it. Everything is ILLUSTRATIVE (Class C); nothing here checks
// a real platform.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { MODELS, OFFSHORE, PLATFORM_START, readGlbTriangles, buildPlatformNav, platformDigest } from '../tools/build_nav.mjs';
import { decodeNavGrid, encodeNavGrid, floorAt, nearestFloor } from '../src/nav/navGrid.js';
import { createWalker, stepWalker, freeRun } from '../src/nav/walker.js';
import { validateDetailsManifest } from '../src/scene/details.js';
import { planOf } from '../src/core/loadPlan.js';
import { CREW, CREW_OFFSHORE, CREW_PLATFORM, crewCard, validateCrew } from '../src/learn/crewCatalogue.js';
import { DECK, DECKS, HULL, PLATFORM_AREA, PLATFORM_AT, PLATFORM_POSTS, POSTS, SEABED, SEA_LEVEL, jacketLeg } from '../src/scene/offshore/layout.js';
import { PLACES, PLATFORM_PLACE } from '../src/scene/offshore/index.js';
import { MAX_WAVE } from '../src/scene/offshore/waves.js';

const [AX, , AZ] = PLATFORM_AT;
const json = (f) => JSON.parse(readFileSync(OFFSHORE + f, 'utf8'));
const layout = json('platform_layout.json');
const plans = { 'platform_details.json': 'offshore/platform_kit.glb', 'platform_shared.json': 'offshore/offshore_kit.glb', 'platform_fittings.json': 'models/detail_kit.glb' };
const buf = readFileSync(OFFSHORE + 'platform_nav.bin');
const nav = decodeNavGrid(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength)); // counts from the platform, not from the world
const main = readGlbTriangles(OFFSHORE + 'platform_main.glb');
const boundsOf = (list, name) => {
  const b = new THREE.Box3(), v = new THREE.Vector3();
  for (const m of list) if (name.test(m.name)) for (let i = 0; i < m.tris.length; i += 3) b.expandByPoint(v.fromArray(m.tris, i));
  return b;
};
const triangles = (list) => list.reduce((s, m) => s + m.tris.length / 9, 0);
const local = ([x, z]) => [x - AX, z - AZ];

describe('production platform: files', () => {
  it('uses the placement format of the land rig and says that it is illustrative', () => {
    expect(layout.class).toMatch(/^C\b/);
    expect(layout.units).toBe('m');
    for (const f of Object.keys(plans)) {
      const m = json(f);
      expect(m.class, f).toMatch(/^C\b/);
      expect(validateDetailsManifest(m).errors, f).toEqual([]);
    }
  });
  it('has every repeated part in its kit, and stays within the budget of the model', () => {
    let drawn = triangles(main);
    for (const [plan, kitFile] of Object.entries(plans)) {
      const kit = readGlbTriangles(MODELS + '../' + kitFile);
      for (const [name, def] of Object.entries(json(plan).kits)) {
        const own = kit.filter((m) => m.name.split('__')[0] === name);
        expect(own.length, plan + ' ' + name).toBeGreaterThan(0);
        drawn += def.instances.length * triangles(own);
      }
    }
    expect(drawn).toBeLessThan(230000);
    expect(readFileSync(OFFSHORE + 'platform_main.glb').length + readFileSync(OFFSHORE + 'platform_kit.glb').length).toBeLessThan(4.5e6);
  });
  it('is loaded after the rig, as an optional part', () => {
    const { tasks, stages } = planOf('offshore');
    expect(stages.find((s) => s.id === 'platform').required).toBe(false);
    expect(tasks.filter((t) => t.stage === 'platform' && t.bytes).map((t) => t.id).every((id) => id.startsWith('offshore/platform_'))).toBe(true);
    expect(planOf('onshore').tasks.some((t) => t.id.startsWith('offshore/'))).toBe(false);
  });
});

describe('production platform: how it stands', () => {
  it('the program and the model use the same places', () => {
    expect([layout.seaLevel, layout.seabed]).toEqual([SEA_LEVEL, SEABED]);
    expect(layout.decks).toEqual(DECKS);
    expect(layout.outline.map(([x, z]) => [Math.abs(x), Math.abs(z)])).toEqual([0, 1, 2, 3].map(() => [DECK.x, DECK.z]));
    for (const [list, y] of [[layout.legsAtSea, SEA_LEVEL], [layout.legsAtSeabed, SEABED]]) {
      layout.legs.forEach(([x, z], i) => {
        const [lx, lz] = local(jacketLeg(x, Math.sign(z), y));
        expect(lx).toBeCloseTo(list[i][0], 2);
        expect(lz).toBeCloseTo(list[i][1], 2);
      });
    }
  });
  it('the jacket stands on the seabed, its piles are driven into it', () => {
    const jacket = boundsOf(main, /^jacket/), piles = boundsOf(main, /^piles/);
    expect(jacket.min.y).toBeLessThan(SEABED + 0.5);
    expect(jacket.max.y).toBeCloseTo(layout.jacketTop, 0);
    expect(boundsOf(main, /^decks/).min.y).toBeLessThanOrEqual(jacket.max.y); // the legs of the decks stand on it
    expect(piles.min.y).toBeLessThan(SEABED - 1);
    expect(piles.max.y).toBeGreaterThan(SEABED + 3);
    // wider below than above
    const wide = layout.legsAtSeabed, top = layout.legs;
    expect(Math.max(...wide.map((p) => p[0]))).toBeGreaterThan(Math.max(...top.map((p) => p[0])) + 4);
    // at any depth the steel of the jacket surrounds the place of every leg
    const cut = (y) => { // where the edges of the jacket pass this height
      const out = [];
      for (const { name, tris: T } of main) if (/^jacket/.test(name)) for (let i = 0; i < T.length; i += 9) for (const [a, b] of [[0, 3], [3, 6], [6, 0]]) {
        const ya = T[i + a + 1], yb = T[i + b + 1];
        if (ya > y === yb > y) continue;
        const q = (y - ya) / (yb - ya);
        out.push([T[i + a] + (T[i + b] - T[i + a]) * q, T[i + a + 2] + (T[i + b + 2] - T[i + a + 2]) * q]);
      }
      return out;
    };
    for (const y of [SEA_LEVEL, -45, SEABED + 1]) {
      const steel = cut(y);
      for (const [x, z] of layout.legs) {
        const [lx, lz] = local(jacketLeg(x, Math.sign(z), y)), near = steel.filter((p) => Math.hypot(p[0] - lx, p[1] - lz) < 1.2);
        expect(near.length, `${x} ${z} at ${y}`).toBeGreaterThan(8);
      }
    }
  });
  it('the wells lead from the trees down to the seabed', () => {
    const sea = boundsOf(main, /^pipes_sea/);
    expect(sea.min.y).toBeLessThan(SEABED + 1);
    expect(sea.max.y).toBeGreaterThan(-1);
    const trees = json('platform_details.json').kits.xmas_tree.instances;
    expect(trees.map((p) => [p[0], p[2]]).sort().join(' ')).toBe(layout.wells.slice().sort().join(' '));
  });
  it('the decks hang clear of the waves, and the boat landing is close to them', () => {
    expect(DECKS[0] - 2).toBeGreaterThan(SEA_LEVEL + MAX_WAVE + 8);
    expect(layout.boatLanding).toBeGreaterThan(SEA_LEVEL + MAX_WAVE);
    expect(layout.boatLanding).toBeLessThan(SEA_LEVEL + 5);
  });
  it('the flame burns far away from the people: over the sea, on the other side than the quarters', () => {
    expect(layout.flare[0]).toBeLessThan(-DECK.x - 20);
    expect(layout.flare[1]).toBeGreaterThan(DECKS[2] + 15);
    expect(boundsOf(main, /^quarters/).min.x).toBeGreaterThan(10);
    expect(layout.helideck[0]).toBeGreaterThan(20);
  });
  it('stands apart from the rig, and foam appears where steel meets the water', () => {
    const gap = Math.min(...HULL.map(([x, z]) => Math.hypot(Math.max(0, Math.abs(x - AX) - DECK.x), Math.max(0, Math.abs(z - AZ) - DECK.z))));
    expect(gap).toBeGreaterThan(40);
    expect(PLATFORM_POSTS.length).toBe(POSTS.length); // the sea counts with a fixed number
    for (const [x, z] of PLATFORM_POSTS) expect(x > PLATFORM_AREA.minX && x < PLATFORM_AREA.maxX && z > PLATFORM_AREA.minZ && z < PLATFORM_AREA.maxZ).toBe(true);
  });
});

describe('production platform: walking', () => {
  it('the walking grid was built from the committed models (node tools/build_nav.mjs platform)', () => {
    expect(json('platform_nav.json').digest).toBe(platformDigest());
  });
  it('is the same on every build', () => {
    expect(Buffer.from(encodeNavGrid(buildPlatformNav())).equals(Buffer.from(encodeNavGrid(nav)))).toBe(true);
  }, 20000);
  it('leads from the lower deck to every level and room', () => {
    const levels = {
      'boat landing': [0, -16, layout.boatLanding], 'lower deck, wells': [-19.3, 0.5, 0], 'lower deck, boats': [23, 11, 0], 'switch room': [10, -5.3, 0],
      'main deck, separators': [-8, 4.6, 7], 'main deck, compressors': [-10, -8.6, 7], 'control room': [9.2, -5, 7.03], 'beside the first separator': [-14, 9, 9.06],
      'upper deck': [0, 0, 14], 'laydown area': [-3, 10.5, 14], 'roof of the quarters': [17, 4, layout.roof], 'helideck': [layout.helideck[0], 0, layout.helideck[1]],
    };
    for (const [name, [x, z, y]] of Object.entries(levels)) expect(nearestFloor(nav, x, z, y, 1.2, 0.3), name).not.toBe(null);
  });
  it('nobody can walk into the sea or stand in it', () => { // the lowest floor: the fender beam of the boat landing
    for (let i = 0; i < nav.index.length; i++) {
      const x = nav.minX + ((nav.index[i] % nav.nx) + 0.5) * nav.cell, z = nav.minZ + (Math.floor(nav.index[i] / nav.nx) + 0.5) * nav.cell, y = nav.height[i] / 100;
      if (y < layout.boatLanding - 0.4) throw new Error(`a floor at ${x}, ${y}, ${z}`);
    }
    for (const [x, z] of [[-29, 0], [29, 4], [0, 18], [-20, 18], [-29, -10]]) expect(nearestFloor(nav, x, z, 0, 0.8, 1), `${x}, ${z}`).toBe(null);
    for (const y of DECKS) for (const [x, z] of [[-27.4, 3], [-5, 15.4], [-5, -15.4]]) expect(floorAt(nav, x, z, y, 0.6, 0.6)).toBe(null);
  });
  it('a walk that runs against the rail stays on board', () => {
    const { startWalk: s } = PLATFORM_PLACE, start = nearestFloor(nav, s.x - AX, s.z - AZ, s.y, 2, 1);
    expect(start).not.toBe(null);
    expect(freeRun(nav, ...start, s.yaw, 5)).toBeGreaterThan(3);
    for (let k = 0; k < 8; k++) {
      const w = createWalker(...start, (k * Math.PI) / 4);
      for (let i = 0; i < 1200; i++) stepWalker(w, { forward: 1, strafe: 0, run: true }, nav, 1 / 60);
      expect([w.x, w.y, w.z].every(Number.isFinite)).toBe(true);
      expect(w.y).toBeGreaterThan(layout.boatLanding - 0.4);
      expect(Math.abs(w.x) < 40 && Math.abs(w.z) < 19).toBe(true);
    }
    expect(PLATFORM_START.every(Number.isFinite)).toBe(true);
  });
  it('the people stand on a floor and have cards in both languages', () => {
    for (const lang of ['en', 'ru']) expect(validateCrew(CREW_PLATFORM, lang)).toEqual([]);
    const ids = [...CREW, ...CREW_OFFSHORE, ...CREW_PLATFORM].map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const c of CREW_PLATFORM) {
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

describe('production platform: views', () => {
  it('a touch finds the first deck on its way, a touch on the sea finds none', () => {
    const { deckAt } = PLATFORM_PLACE;
    expect(deckAt([AX, 40, AZ], [0, -1, 0])).toEqual([AX, 14, AZ]);
    expect(deckAt([AX, 10, AZ], [0, -1, 0])).toEqual([AX, 7, AZ]);
    expect(deckAt([AX, 3, AZ], [0, -1, 0])).toEqual([AX, 0, AZ]);
    expect(deckAt([AX + 60, 40, AZ], [0, -1, 0])).toBe(null);
    expect(deckAt([AX, 40, AZ], [1, 0, 0])).toBe(null);
  });
  it('both installations have a view from outside, above and under the water', () => {
    for (const [id, [above, below]] of Object.entries(PLACES)) {
      for (const v of [above.overview, above.portrait]) expect(v.pos[1], id).toBeGreaterThan(SEA_LEVEL + MAX_WAVE + 1);
      for (const v of [below.overview, below.portrait]) expect(v.pos[1] < SEA_LEVEL - MAX_WAVE && v.pos[1] > SEABED, id).toBe(true);
    }
    for (const v of PLACES.platform.flatMap((p) => [p.overview, p.portrait])) expect(Math.abs(v.pos[0] - AX) > DECK.x || Math.abs(v.pos[2] - AZ) > DECK.z).toBe(true);
  });
});
