// The jack-up rig beside the wellhead platform (ROADMAP 1h.3): what stands where, that nothing goes
// through anything else, and that people get from the rig over the wells to the production platform.
import { readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import { BRIDGE, DECK, DRILLED, HULL, LEGS, LEG_RADIUS, PLATFORM_AT, PLATFORM_POSTS, POSTS, SEABED, SEA_LEVEL, SEA_POSTS, SLOTS, VESSEL_AT, VESSEL_HULL, WELLHEAD, WELLHEAD_DECKS, WELLHEAD_POSTS } from '../src/scene/offshore/layout.js';
import { planOf } from '../src/core/loadPlan.js';
import { decodeNavGrid, floorAt } from '../src/nav/navGrid.js';
import { OFFSHORE, collectWellhead, readGlbTriangles } from '../tools/build_nav.mjs';

const layout = JSON.parse(readFileSync(OFFSHORE + 'wellhead_layout.json', 'utf8'));
const grid = (name) => { const b = readFileSync(OFFSHORE + name + '_nav.bin'); return decodeNavGrid(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };
const rig = grid('jackup'), platform = grid('platform');
const nodes = (file, re) => readGlbTriangles(OFFSHORE + file).filter((m) => re.test(m.name));
const [CELLAR, WEATHER] = WELLHEAD_DECKS;
const each = (tris, f) => { for (let i = 0; i < tris.length; i += 3) f(tris[i], tris[i + 1], tris[i + 2]); };

describe('wellhead platform', () => {
  it('is built as the scene expects it', () => {
    expect(layout.decks).toEqual(WELLHEAD_DECKS);
    expect(layout.slots).toEqual(SLOTS);
    expect([layout.drilled, layout.bridge.x, layout.bridge.z, layout.bridge.half]).toEqual([DRILLED, BRIDGE.x, BRIDGE.z, BRIDGE.half]);
    const xs = layout.outline.map((p) => p[0]), zs = layout.outline.map((p) => p[1]);
    expect([Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)]).toEqual([WELLHEAD.minX, WELLHEAD.maxX, WELLHEAD.minZ, WELLHEAD.maxZ]);
    expect(layout.legsAtSea).toEqual(WELLHEAD_POSTS.map(([x, z]) => [x, z]));
    expect(layout.class).toMatch(/illustrative/i);
  });
  it('has nine slots; the drill string of the rig hangs over one of them', () => {
    expect(SLOTS.length).toBe(9);
    expect(SLOTS[DRILLED]).toEqual([0, 0]);
    expect(POSTS[0].slice(0, 2)).toEqual(SLOTS[DRILLED]);
    expect(layout.trees.length).toBe(5);
    for (const t of layout.trees) { expect(SLOTS.some(([x, z]) => x === t[0] && z === t[1])).toBe(true); expect(t).not.toEqual(SLOTS[DRILLED]); }
  });
  it('carries every conductor from the seabed to the lower deck', () => {
    const tris = nodes('wellhead_main.glb', /^conductors/).flatMap((m) => [...m.tris]);
    for (const [x, z] of SLOTS) {
      if (x === 0 && z === 0) continue; // the pipe of the well that is being drilled belongs to the rig
      let lo = Infinity, hi = -Infinity;
      each(tris, (a, y, c) => { if (Math.hypot(a - x, c - z) < 0.6) { lo = Math.min(lo, y); hi = Math.max(hi, y); } });
      expect(lo, `${x} ${z}`).toBeLessThan(SEABED + 0.1);
      expect(hi, `${x} ${z}`).toBeGreaterThan(CELLAR - 0.2);
    }
  });
});

describe('the rig, the wells and the platform beside each other', () => {
  it('leave each other room: legs, hull and jackets do not touch', () => {
    const tris = collectWellhead();
    let leg = Infinity;
    const hullX = Math.min(...HULL.map((p) => p[0]));
    let past = 0;
    const own = [...nodes('wellhead_main.glb', /./)].flatMap((m) => (/^gangway/.test(m.name) ? [] : [...m.tris]));
    each(own, (x, y, z) => { for (const [lx, lz] of LEGS) leg = Math.min(leg, Math.hypot(x - lx, z - lz) - LEG_RADIUS); if (y > SEA_LEVEL && x > hullX - 1.5) past += 1; });
    expect(leg).toBeGreaterThan(6);
    expect(past, 'only the stair reaches the hull').toBe(0);
    expect(tris.length).toBeGreaterThan(1e5);
    for (const [x, z, r] of PLATFORM_POSTS) for (const [a, b, q] of WELLHEAD_POSTS) expect(Math.hypot(x - a, z - b) - r - q).toBeGreaterThan(15);
  });
  it('the vessel keeps clear of both', () => {
    const [vx, , vz] = VESSEL_AT, { half, beam } = VESSEL_HULL;
    for (const [x, z] of [...WELLHEAD_POSTS, ...LEGS]) expect(Math.max(Math.abs(x - vx) - half, Math.abs(z - vz) - beam)).toBeGreaterThan(5);
    expect(vz - beam).toBeGreaterThan(BRIDGE.z + 5);
  });
  it('the bridge spans the gap exactly, high above the waves', () => {
    expect(BRIDGE.x[1]).toBe(WELLHEAD.minX);
    expect(BRIDGE.x[0]).toBeCloseTo(PLATFORM_AT[0] + DECK.x, 5);
    expect(Math.abs(BRIDGE.z - PLATFORM_AT[2]) + BRIDGE.half).toBeLessThan(DECK.z);
    let low = Infinity;
    for (const m of nodes('wellhead_bridge.glb', /^bridge/)) each(m.tris, (x, y) => { low = Math.min(low, y); });
    expect(low).toBeGreaterThan(SEA_LEVEL + 15);
  });
  it('foam and waves know what stands in the water', () => {
    for (const s of ['rig', 'platform']) for (const p of WELLHEAD_POSTS) expect(SEA_POSTS[s]).toContainEqual(p);
  });
});

describe('on foot from the rig to the platform', () => {
  it('leads down the stair, over the wells, up to the bridge and across', () => {
    // the grid holds only what is reached from the main deck
    const way = [[12, 0, -10.2], [7.2, (WEATHER * 2.8) / 5.6, -10.2], [2, WEATHER, -9.8], [-10, WEATHER, 5], [-15, 0, 9.9], [-29.5, 0, 9.9], [BRIDGE.x[0] - 1.5, 0, 9.9]];
    for (const [x, y, z] of way) expect(Math.abs((floorAt(rig, x, z, y) ?? 99) - y), [x, y, z].join(' ')).toBeLessThan(0.35);
    expect(floorAt(rig, -9, 0, CELLAR), 'between the finished wells').toBeCloseTo(CELLAR, 1);
  });
  it('does not lead into the open hatch, and over the closed ones', () => {
    expect(floorAt(rig, 0, 0, WEATHER)).toBe(null);
    for (const [x, z] of SLOTS) if (x < 0) expect(Math.abs(floorAt(rig, x, z, WEATHER) - WEATHER), `${x} ${z}`).toBeLessThan(0.3);
  });
  it('the platform alone keeps its rail closed there', () => {
    expect(nodes('platform_main.glb', /^bridge_gate/).length).toBeGreaterThan(0);
    for (const z of [0.5, 0.9, 1.3]) expect(floorAt(platform, DECK.x + 0.1, z, 0)).toBe(null);
  });
});

describe('loading', () => {
  it('the platform stands before the first picture, the bridge comes with the details', () => {
    const { filesOf, stages } = planOf('offshore'), required = (f) => stages.find((s) => filesOf(s.id).includes(f)).required;
    expect(required('offshore/wellhead_main.glb')).toBe(true);
    for (const f of ['offshore/wellhead_bridge.glb', 'offshore/wellhead_fittings.json', 'offshore/wellhead_details.json']) expect(required(f), f).toBe(false);
    // the add-on reads the files of the platform by their place in this list
    expect(filesOf('platform').some((f) => f.includes('wellhead'))).toBe(false);
  });
});
