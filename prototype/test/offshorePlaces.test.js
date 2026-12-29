// The places at sea (ROADMAP 1g.6a): what the visitor sees from the camera, where they stand beside a
// place on foot, and what is hidden behind a deck. Checked against the committed models and walk grids.
import { readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import { OFFSHORE_HOTSPOTS, PLATFORM_HOTSPOTS, RIG_HOTSPOTS } from '../src/learn/offshoreCatalogue.js';
import { allPlaces, contentOf, levelOf, onLevel } from '../src/learn/content.js';
import { ROOMS, VIEW_HINTS } from '../src/nav/views.js';
import { decodeNavGrid, floorAt, standBeside } from '../src/nav/navGrid.js';
import { PLATFORM_AT, SEABED, SEA_LEVEL } from '../src/scene/offshore/layout.js';
import { OFFSHORE } from '../tools/build_nav.mjs';
import { createRayScene, seen, surfacePoints } from '../tools/ray_scene.mjs';
import { LISTS, SCREENS, poseOf, stationTriangles } from '../tools/view_hints.mjs';

const sea = contentOf('offshore'), content = { rig: sea, platform: { ...sea, ...sea.stations.platform } };
const grid = (name, [x, , z] = [0, 0, 0]) => { const b = readFileSync(OFFSHORE + name + '_nav.bin'); const g = decodeNavGrid(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); g.minX += x; g.minZ += z; return g; };
const nav = { rig: grid('jackup'), platform: grid('platform', PLATFORM_AT) };

// how much of the surface in the box is in sight at least where most of it is covered
const COVERED = { 'hs-ju-hull': 0.007, /* most of its steel is inside: rooms, tanks, frames */ 'hs-ju-quarters': 0.035, 'hs-pf-quarters': 0.05, /* floors and walls inside */ 'hs-pf-switch-room': 0.015, 'hs-pf-control': 0.015, /* one wall and the door */ 'hs-ju-mud-pits': 0.02, /* tanks in a low room, seen from the walkway */ 'hs-ju-cantilever': 0.012 /* the pipe deck lies on it, half of it is above the hull */ };

describe('places at sea', () => {
  it('belong to the right installation', () => {
    expect(allPlaces(sea)).toBe(OFFSHORE_HOTSPOTS);
    expect(sea.hotspots).toBe(RIG_HOTSPOTS);
    expect(content.platform.hotspots).toBe(PLATFORM_HOTSPOTS);
    for (const s of ['rig', 'platform']) for (const h of LISTS[s]) expect(h.station, h.id).toBe(s);
    for (const set of ['see', 'noWalk', 'around']) for (const id of sea[set]) expect(OFFSHORE_HOTSPOTS.some((h) => h.id === id), set + ' ' + id).toBe(true);
  });

  for (const station of ['rig', 'platform']) {
    const tris = stationTriangles(station), scene = createRayScene(tris);
    it('are in sight from their view: ' + station, () => {
      for (const h of LISTS[station]) {
        const hint = VIEW_HINTS[h.id];
        expect(hint, h.id).toBeDefined();
        const points = surfacePoints(tris, h.bounds, COVERED[h.id] ? 2000 : 160); // a small part in sight needs many points to be measured
        expect(points.length, h.id + ' has something in its box').toBeGreaterThan(100);
        if (h.id === 'hs-ju-seabed') continue; // the ground itself is not part of a model: only what stands on it is found here
        for (const screen of SCREENS) {
          const { pos, dist } = poseOf(h, hint, screen);
          if (h.wet) expect(dist, h.id + ' is not lost in the haze').toBeLessThan(41);
          expect(seen(scene, points, pos), h.id).toBeGreaterThan(COVERED[h.id] || 0.05);
          if (h.wet) { expect(pos[1], h.id).toBeLessThan(SEA_LEVEL - 2.9); expect(pos[1], h.id).toBeGreaterThan(SEABED + 1); }
          else expect(pos[1], h.id).toBeGreaterThan(SEA_LEVEL + 1.5);
        }
      }
    }, 30000);

    it('have a floor beside them for a walker: ' + station, () => {
      const c = content[station], g = nav[station];
      for (const h of LISTS[station]) {
        if (h.wet || c.noWalk.has(h.id)) continue;
        const y = levelOf(c, h), [lo, hi] = h.bounds;
        const at = standBeside(g, h.bounds, y, [(lo[0] + hi[0]) / 2, (lo[2] + hi[2]) / 2 + 30]);
        expect(at, h.id).not.toBeNull();
        expect(Math.abs(at[1] - y), h.id + ' stands on its own deck').toBeLessThan(0.7);
        expect(floorAt(g, at[0], at[2], at[1]), h.id).not.toBeNull();
        const off = Math.hypot(Math.max(lo[0] - at[0], 0, at[0] - hi[0]), Math.max(lo[2] - at[2], 0, at[2] - hi[2]));
        expect(off, h.id + ' is near').toBeLessThan(5);
        expect(onLevel(c, h, at[1]), h.id + ' is shown there').toBe(true);
      }
    });
  }

  it('have rooms one can stand in', () => {
    const rooms = OFFSHORE_HOTSPOTS.filter((h) => ROOMS[h.id]);
    expect(rooms.map((h) => h.id)).toEqual(['hs-ju-cabin', 'hs-pf-switch-room', 'hs-pf-control']);
    for (const h of rooms) for (const p of [ROOMS[h.id], { ...ROOMS[h.id], ...ROOMS[h.id].portrait }]) {
      const [lo, hi] = h.bounds;
      expect(floorAt(nav[h.station], p.x, p.z, p.y), h.id).toBeCloseTo(p.y, 1);
      expect(p.x > lo[0] && p.x < hi[0] && p.z > lo[2] && p.z < hi[2], h.id).toBe(true);
    }
  });
  it('show a walker only what stands on the same deck', () => {
    const item = (id) => OFFSHORE_HOTSPOTS.find((h) => h.id === id), at = (station, id, y) => onLevel(content[station], item(id), y);
    expect([at('rig', 'hs-ju-mud-pumps', -7), at('rig', 'hs-ju-mud-pumps', 0)]).toEqual([true, false]);
    expect([at('rig', 'hs-ju-crane', -7), at('rig', 'hs-ju-crane', 0)]).toEqual([false, true]);
    expect([at('rig', 'hs-ju-derrick', -7), at('rig', 'hs-ju-derrick', 0), at('rig', 'hs-ju-derrick', 7)]).toEqual([false, true, true]);
    expect([at('rig', 'hs-ju-drawworks', 7), at('rig', 'hs-ju-drawworks', 0)]).toEqual([true, false]);
    expect([0, 7, 14].map((y) => at('platform', 'hs-pf-separators', y))).toEqual([false, true, false]);
    expect([0, 7, 14].map((y) => at('platform', 'hs-pf-wells', y))).toEqual([true, false, false]);
    expect([0, 7, 14].map((y) => at('platform', 'hs-pf-coolers', y))).toEqual([false, false, true]);
    expect(onLevel(contentOf('onshore'), { id: 'x', bounds: [[0, 50, 0], [1, 60, 1]] }, 0), 'on land nothing changes').toBe(true);
  });
});
