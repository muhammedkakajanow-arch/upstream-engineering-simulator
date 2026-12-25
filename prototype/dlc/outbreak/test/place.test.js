// The picture of the quarters has to agree with the plan the player walks on.
import { readFileSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { EPISODE as EP } from '../content/incident/episode1.js';
import { LAMPS, LATER, ROOMS } from '../content/incident/place.js';
import { blocked } from '../engine/floor.js';
import { linksOf } from '../engine/graph.js';
import { OWN } from '../host.js';
import { buildLater, buildPlace, printOf } from '../place/build.js';
import { LAYERS, createMesh } from '../place/mesh.js';
import { PARTS } from '../place/parts.js';
import { SURFACES } from '../place/surfaces.js';
import { grids, volumeSize } from '../place/volume.js';
import { readAir } from '../world/place.js';
import { wallPieces } from '../world/quarters.js';

const doors = EP.doors.filter((d) => d.zone === 'quarters'), pieces = wallPieces(EP.plan, doors), y = EP.plan.floor.y;
const wallAt = (side, at, along, height) => pieces.some(([axis, line, a, b, lo, hi]) => axis === side && Math.abs(line - at) < 0.1 && along > a && along < b && height > lo && height < hi);

describe('walls of the quarters', () => {
  it('leave every door and passage free and close above it', () => {
    for (const d of [...doors, ...EP.passages]) {
      const [at, along] = d.side === 'x' ? [d.at[1], d.at[0]] : [d.at[0], d.at[1]];
      expect(wallAt(d.side, at, along, y + 1), d.id).toBe(false);
      if (doors.includes(d)) expect(wallAt(d.side, at, along, y + 2.3), d.id + ' above').toBe(true);
    }
  });
  it('are closed everywhere else', () => {
    for (const [axis, line, a, b] of EP.plan.walls) for (let t = a + 0.05; t < b; t += 0.1) {
      const door = doors.some((d) => d.side === axis && Math.abs((axis === 'x' ? d.at[1] : d.at[0]) - line) < 0.1 && Math.abs((axis === 'x' ? d.at[0] : d.at[1]) - t) < 0.6);
      if (!door) expect(wallAt(axis, line, t, y + 1), `${axis} ${line} ${t.toFixed(1)}`).toBe(true);
    }
  });
});

const asset = (f) => new URL('../assets/' + f, import.meta.url);
const place = buildPlace(ROOMS, doors, EP.plan.floor), later = LATER.flatMap((l) => buildLater(ROOMS, l.rooms, EP.plan.floor));
const inside = (b, x, z, more = 0) => x > b.x[0] - more && x < b.x[1] + more && z > b.z[0] - more && z < b.z[1] + more;

describe('the light of the quarters', () => {
  const file = readFileSync(asset('place_air.bin')), air = readAir(file.buffer.slice(file.byteOffset, file.byteOffset + file.length)), grid = volumeSize(grids(ROOMS, EP.plan.floor));
  it('was computed for exactly these rooms (otherwise: node tools/place/export.mjs, bake.py)', () => {
    expect(air.print).toBe(printOf(place));
    expect(air.map).toEqual([place.atlas.width, place.atlas.height]);
    expect(air.size).toEqual([grid.width, grid.height, grid.depth]);
    expect(air.data.length).toBe(grid.width * grid.height * grid.depth * 4);
  });
  it('is named in host.js with its real size, so the loading bar is right', () => {
    for (const f of Object.values(OWN)) expect([f.id, statSync(asset(f.id)).size]).toEqual([f.id, f.bytes]);
  });
  it('comes from lamps that hang in their rooms', () => {
    for (const [x, z] of LAMPS.rooms) expect(ROOMS.some((r) => x > r.x[0] && x < r.x[1] && z > r.z[0] && z < r.z[1]), `${x} ${z}`).toBe(true);
  });
});

describe('the things in the rooms', () => {
  it('every part can be built with nothing said about it, and is whole', () => {
    for (const [name, draw] of Object.entries(PARTS)) {
      const m = createMesh();
      m.space(0);
      draw(m, {});
      const r = m.build(), n = r.pos.length / 3;
      if (name !== 'tubes') expect([name, r.index.length > 0]).toEqual([name, true]);
      expect([name, [...r.pos, ...r.nor, ...r.col].every(Number.isFinite), [...r.index].every((i) => i < n)]).toEqual([name, true, true]);
    }
    expect(SURFACES).toEqual(Object.keys(LAYERS));
  });
  it('stay between floor and ceiling, and the rooms are light enough for a phone', () => {
    const { y, height } = EP.plan.floor;
    let all = 0;
    for (const r of [...place.rooms, ...later]) {
      for (let i = 1; i < r.pos.length; i += 3) if (r.pos[i] < y - 0.08 || r.pos[i] > y + height + 0.001) throw new Error(`${r.id}: ${r.pos[i]}`);
      all += r.index.length / 3;
    }
    expect(all).toBeLessThan(150000);
  });
  it('stand where nobody can walk: furniture in the picture has its place in the plan', () => {
    // points of the picture at the height of legs and hips, away from the walls
    const wrong = {};
    for (const r of place.rooms.filter((q) => q.id !== 'medical')) { // the sick bay stays locked
      const R = ROOMS.find((q) => q.id === r.id), boxes = EP.plan.boxes;
      for (let i = 0; i < r.pos.length; i += 3) {
        const [x, h, z] = [r.pos[i], r.pos[i + 1] - EP.plan.floor.y, r.pos[i + 2]];
        if (h < 0.5 || h > 1.3 || x < R.x[0] + 0.4 || x > R.x[1] - 0.4 || z < R.z[0] + 0.4 || z > R.z[1] - 0.4) continue;
        if (!boxes.some((b) => inside(b, x, z, 0.2))) wrong[`${r.id} ${x.toFixed(1)} ${z.toFixed(1)}`] = h.toFixed(2);
      }
    }
    expect(wrong).toEqual({});
  });
  it('and the plan has nothing that cannot be seen', () => {
    for (const b of EP.plan.boxes) {
      let n = 0;
      for (const r of place.rooms) for (let i = 0; i < r.pos.length; i += 3) if (inside(b, r.pos[i], r.pos[i + 2], 0.02) && r.pos[i + 1] > EP.plan.floor.y + 0.1) n++;
      expect([b.kind, b.x, b.z, n > 8]).toEqual([b.kind, b.x, b.z, true]);
    }
  });
  it('leave the straight ways of the one in the corridor free', () => {
    const links = linksOf(EP, 'quarters');
    for (const r of EP.spaces.filter((p) => p.zone === 'quarters')) {
      const pts = [...links.filter((l) => l.rooms.includes(r.id)).map((l) => l.sides[r.id]), ...EP.threat.posts.filter((p) => p.room === r.id).map((p) => p.at)];
      for (const a of pts) for (const b of pts) for (const x of EP.plan.boxes) if ((x.y || 0) < 1.7) expect([r.id, a, b, x.kind, blocked([[[x.x[0], 0, x.z[0]], [x.x[1], 2, x.z[1]]]], [a[0], 1, a[1]], [b[0] + 1e-7, 1, b[1]], 0.12)]).toEqual([r.id, a, b, x.kind, false]);
    }
  });
  it('what comes later only appears in rooms that exist and after something that happens', () => {
    const said = JSON.stringify([EP.events, EP.spots, EP.talks]);
    for (const l of LATER) {
      expect(said.includes(`"${l.when}"`), l.when).toBe(true);
      for (const id of Object.keys(l.rooms)) expect(ROOMS.some((r) => r.id === id), id).toBe(true);
    }
  });
});
