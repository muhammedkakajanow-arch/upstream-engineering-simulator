// The picture of the quarters has to agree with the plan the player walks on.
import { readFileSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { EPISODE as EP } from '../content/incident/episode1.js';
import { CUTS, DECKS, PUDDLES, SIGNS } from '../content/incident/deck.js';
import { LAMPS, LATER, ROOMS } from '../content/incident/place.js';
import { blocked, doorBox, without } from '../engine/floor.js';
import { linksOf } from '../engine/graph.js';
import { OWN, floorAt, unpack } from '../host.js';
import { unpacked } from './files.js';
import { buildDecks, buildLater, buildPlace, printOf } from '../place/build.js';
import { LAYERS, createMesh } from '../place/mesh.js';
import { PARTS } from '../place/parts.js';
import { SURFACES } from '../place/surfaces.js';
import { grids, volumeSize } from '../place/volume.js';
import { readAir } from '../world/place.js';
import { wallPieces } from '../world/quarters.js';
import { rectOf } from '../world/screens.js';
import { GRIDS, SOLIDS } from './play.js';
import { route } from './route.js';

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
  const air = readAir(unpacked('place_air.bin')), grid = volumeSize(grids(ROOMS, EP.plan.floor));
  it('was computed for exactly these rooms (otherwise: node tools/place/export.mjs, bake.py)', () => {
    expect(air.print).toBe(printOf(place));
    expect(air.map).toEqual([place.atlas.width, place.atlas.height]);
    expect(air.size).toEqual([grid.width, grid.height, grid.depth]);
    expect(air.data.length).toBe(grid.width * grid.height * grid.depth * 4);
  });
  it('is named in host.js with its real size, so the loading bar is right', async () => {
    for (const f of Object.values(OWN)) expect([f.id, statSync(asset(f.id)).size]).toEqual([f.id, f.bytes]);
    // the packed texts are those of locales/ (otherwise: node tools/words/pack.mjs)
    for (const [k, f] of Object.entries(OWN).filter(([, x]) => x.words)) expect([k, JSON.parse(new TextDecoder().decode(unpacked(f.id)))]).toEqual([k, Object.fromEntries(['en', 'ru'].map((l) => [l, JSON.parse(readFileSync(new URL(`../locales/${l}/${k}.json`, import.meta.url), 'utf8'))]))]);
    const file = readFileSync(asset(OWN.air.id));
    expect(new Uint8Array(await unpack(file.buffer.slice(file.byteOffset, file.byteOffset + file.length)))).toEqual(new Uint8Array(unpacked(OWN.air.id)));
  });
  it('comes from lamps that hang in their rooms', () => {
    for (const [x, z, , name] of LAMPS.rooms) expect(ROOMS.some((r) => (!name || r.id === name) && x > r.x[0] && x < r.x[1] && z > r.z[0] && z < r.z[1]), `${x} ${z}`).toBe(true);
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
    let all = 0;
    for (const r of [...place.rooms, ...later]) {
      const { y, height } = ROOMS.find((q) => q.id === r.id).floor || EP.plan.floor;
      for (let i = 1; i < r.pos.length; i += 3) if (r.pos[i] < y - 0.08 || r.pos[i] > y + height + 0.001) throw new Error(`${r.id}: ${r.pos[i]}`);
      if (ROOMS.find((q) => q.id === r.id).zone === 'deck') expect([r.id, r.index.length / 3 < 34000]).toEqual([r.id, true]); else all += r.index.length / 3; // those on deck are seen one at a time
    }
    expect(all).toBeLessThan(150000);
  });
  it('stand where nobody can walk: furniture in the picture has its place in the plan', () => {
    // points of the picture at the height of legs and hips, away from the walls
    const wrong = {};
    for (const r of place.rooms.filter((q) => q.id !== 'medical' && ROOMS.find((o) => o.id === q.id).zone !== 'deck')) { // the sick bay stays locked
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

describe('the decks and the rooms there', () => {
  const decks = buildDecks(DECKS), LEVEL = { control: 7.03, switchroom: 0.03, process: 7, lower: 0, jetty: -17.6, top: 14 };
  it('what lies outside stands on its deck and is light enough for a phone', () => {
    for (const d of decks) {
      let lo = 1e9;
      for (let i = 1; i < d.pos.length; i += 3) lo = Math.min(lo, d.pos[i]);
      expect([d.id, Math.abs(lo - LEVEL[d.id]) < 0.03, d.index.length / 3 < 30000]).toEqual([d.id, true, true]);
    }
    for (const [id] of PUDDLES) expect(DECKS.some((d) => d.id === id), id).toBe(true);
    for (const [id] of SIGNS) expect(id in LEVEL || id === 'quarters', id).toBe(true);
  });
  it('things and puddles lie where there is a floor, not over the edge', () => {
    const near = (x, z, y) => [0, 0.3, 0.6, 0.9].some((r) => Array.from({ length: 8 }, (_, k) => [x + r * Math.cos(k * 0.785), z + r * Math.sin(k * 0.785)]).some(([a, b]) => floorAt(GRIDS.bare, a, b, y, 0.1, 0.1) !== null));
    for (const { at, b: [p, q] } of SOLIDS) expect([at, p.map((v) => +v.toFixed(1)).join(), near((p[0] + q[0]) / 2, (p[2] + q[2]) / 2, LEVEL[at]) || ['control', 'switchroom'].includes(at)]).toEqual([at, p.map((v) => +v.toFixed(1)).join(), true]);
    for (const [id, x, z] of PUDDLES) expect([id, x, z, near(x, z, LEVEL[id])]).toEqual([id, x, z, true]);
  });
  it('stop nobody: people, ways, doors and ladders stay free', () => {
    const start = EP.start.at, free = (x, z, y, reach) => route(GRIDS.deck, start, [x, y, z], reach);
    for (const w of EP.ways) { const [x, y, z] = w.to.at; if (w.to.zone === 'deck') expect([w.id, floorAt(GRIDS.deck, x, z, y, 0.2, 0.2) !== null]).toEqual([w.id, true]); }
    for (const d of EP.doors.filter((q) => q.zone === 'deck')) for (const s of [-0.55, 0.55]) expect([d.id, s, Boolean(free(d.at[0], d.at[1] + s, d.y === undefined ? 7 : d.y, 0.3))]).toEqual([d.id, s, true]);
    for (const l of EP.ladders.filter((q) => q.zone === 'deck' && !q.clear)) expect([l.id, Boolean(free(l.foot[0], l.foot[2], l.foot[1], 0.9))]).toEqual([l.id, true]);
    for (const p of EP.people.filter((q) => q.zone === 'deck')) {
      const hit = SOLIDS.filter(({ b: [a, b] }) => p.at[0] > a[0] - 0.12 && p.at[0] < b[0] + 0.12 && p.at[2] > a[2] - 0.12 && p.at[2] < b[2] + 0.12 && a[1] > p.at[1] - 0.5 && a[1] < p.at[1] + 1.6);
      expect([p.id, p.at, hit.map((h) => h.b)]).toEqual([p.id, p.at, []]);
    }
  });
  it('a locked room is really shut, on every deck', () => {
    // the lowest deck is kept in another way than the others: a door there did not close it before D3.3b
    for (const d of EP.doors.filter((q) => q.zone === 'deck')) {
      const y = d.y === undefined ? 7 : d.y, inside = [d.at[0] + 0.3, y, d.at[1] - 1.6], shut = without(GRIDS.deck, [doorBox(d)]);
      expect([d.id, Boolean(route(GRIDS.deck, EP.start.at, inside, 0.4)), Boolean(route(shut, EP.start.at, inside, 0.4))]).toEqual([d.id, true, false]);
    }
  });
  it('everything that shines has its picture, and the rooms stand between the walls that stay', () => {
    for (const g of [...place.rooms, ...decks].flatMap((r) => r.glow)) { const [u0, v0, u1, v1] = rectOf(g.what); expect([g.what, typeof g.what === 'number' ? g.what < 8 : ['green', 'amber', 'red', 'blue', 'white', 'off', 'beacon'].includes(g.what), u0 >= 0 && v0 >= 0 && u1 <= 1 && v1 <= 1]).toEqual([g.what, true, true]); }
    ROOMS.filter((r) => r.zone === 'deck').forEach((r, i) => { for (const [k, side] of [[0, r.x], [2, r.z]]) { expect(side[0]).toBeGreaterThan(CUTS[i][0][k] - 0.06); expect(side[1]).toBeLessThan(CUTS[i][1][k] + 0.06); } });
  });
});
