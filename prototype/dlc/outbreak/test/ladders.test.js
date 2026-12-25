// Ladders in the episode (ROADMAP D3.1): the bot climbs them with the movement of the real game.
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { EPISODE as EP } from '../content/incident/episode1.js';
import { readSave } from '../engine/game.js';
import { ladderBoxes, withFloors, without } from '../engine/floor.js';
import { floorAt, makeLadder } from '../host.js';
import { cutHole, outside } from '../world/cut.js';
import { GRIDS, createPlayer } from './play.js';
import { route } from './route.js';
import { finish, untilPower } from './story.js';

const D2 = JSON.parse(readFileSync(new URL('./saves/d2.json', import.meta.url), 'utf8')).saves;
const ladder = (id) => EP.ladders.find((l) => l.id === id);

describe('ladders of the episode', () => {
  it('stand between two floors, and no way on foot leads up', () => {
    const open = without(GRIDS.deck, ladderBoxes(EP.ladders, () => true));
    for (const d of EP.ladders) {
      const l = makeLadder(d);
      for (const [end, [x, z], y] of [['foot', l.stand, l.foot[1]], ['top', l.land, l.top]]) expect([d.id, end, floorAt(open, x, z, y, 0.1, 0.1)]).toEqual([d.id, end, y]);
    }
    for (const id of ['l-crane', 'l-tower']) { const l = makeLadder(ladder(id)); expect([id, route(open, EP.start.at, [l.land[0], l.top, l.land[1]], 0.5)]).toEqual([id, null]); }
  });
  it('lead up and down, with a stop on the way, and the player walks on after every one', () => {
    const p = createPlayer(), g = p.game;
    p.tick();
    for (const [id, spot] of [['l-crane', 's-watch'], ['l-tower', 's-battery3']]) {
      expect([id, p.climb(id, 'foot', { pause: 1.5 })]).toEqual([id, 'top']);
      expect([id, g.state.at[1], g.ladder]).toEqual([id, ladder(id).top, null]);
      expect([spot, p.goUse(spot)]).toEqual([spot, 'used']);
      expect([id, p.climb(id, 'top', { run: true })]).toEqual([id, 'foot']);
      expect([id, g.state.at[1]]).toEqual([id, 14]);
    }
    expect(g.state.notes).toContain('watch');
    expect(p.goUse('s-saar')).toBe('used'); // back on the main deck without a climb
  });
  it('a hatch that is shut leads nowhere: it opens from below and stays a short way', () => {
    const p = untilPower(['light', 'locks']), g = p.game, l = makeLadder(ladder('l-hatch'));
    // from above it is only a lid one can walk over
    expect(g.state.flags.hatchOpen).toBeUndefined();
    expect(floorAt(p.grid(), l.foot[0], l.foot[2] + 0.4, 7, 0.1, 0.1)).toBe(7);
    expect(p.climb('l-hatch', 'foot')).toContain('not usable');
    expect(p.goUse('s-hatch')).toBe('used');
    expect(g.state.flags.hatchOpen).toBe(true);
    expect(floorAt(p.grid(), l.foot[0], l.foot[2] + 0.4, 7, 0.1, 0.1)).toBe(null); // nobody falls into it either
    expect(p.climb('l-hatch', 'foot')).toBe('top');
    expect(g.state.place).toBe('process');
    expect(p.climb('l-hatch', 'top')).toBe('foot');
    expect(finish(p, 'in', 'n23')).toMatchObject({ electrician: 'in' });
  });
  it('above it says why it does not open', () => {
    const p = createPlayer(), l = makeLadder(ladder('l-hatch'));
    p.tick();
    p.walk([l.land[0], 7, l.land[1]], { near: 0.3 });
    p.face(l.foot[0], l.foot[2]);
    expect(p.game.target()).toMatchObject({ id: 'l-hatch', end: 'top', locked: true });
    p.use('l-hatch');
    expect(p.log.filter((e) => e.type === 'refused').pop()).toMatchObject({ why: 'hatch' });
    expect(p.game.ladder).toBe(null);
  });
  it('nobody hangs on a ladder after a save, and a climb the screen never began is forgotten', () => {
    const p = createPlayer(), g = p.game, l = makeLadder(ladder('l-crane'));
    p.tick();
    p.walk([l.stand[0], 14, l.stand[1]], { near: 0.3 });
    p.face(l.foot[0], l.foot[2]);
    expect(p.use('l-crane')).toBe(true);
    expect(g.target()).toBe(null);
    p.wait(1.3);
    expect(g.ladder).toBe(null);
    expect(g.target()).toMatchObject({ id: 'l-crane' });
  });
});

describe('saves of the version without ladders', () => {
  it('are read, keep everything, and the story goes on to its end', () => {
    for (const save of D2) {
      const s = readSave(EP, save);
      expect(s).toMatchObject({ t: save.t, items: save.items, notes: save.notes, marks: save.marks, goal: save.goal });
    }
    const p = createPlayer(D2[1]);
    expect(finish(p, 'out', 'n23tag')).toMatchObject({ electrician: 'out', trace: true });
  });
});

describe('floors and openings', () => {
  it('more floor keeps the grid searchable and changes nothing elsewhere', () => {
    const g = GRIDS.deck, ring = EP.floors.find((f) => f.ring);
    for (let i = 1; i < g.index.length; i++) if (g.index[i] < g.index[i - 1] || (g.index[i] === g.index[i - 1] && g.height[i] < g.height[i - 1])) throw new Error('not in order at ' + i);
    expect(floorAt(g, ring.at[0], ring.at[1], ring.y, 0.1, 0.1)).toBe(null); // inside the column
    expect(floorAt(g, ring.at[0] + 1.2, ring.at[1], ring.y, 0.1, 0.1)).toBe(ring.y);
    expect(withFloors(g, [])).toBe(g);
  });
  it('a hole keeps the area around it, the surface data and the edges', () => {
    const area = (poly) => { let a = 0; for (let i = 1; i + 1 < poly.length; i++) { const [p, q, r] = [poly[0], poly[i], poly[i + 1]].map((v) => new THREE.Vector3(...v)); a += q.sub(p).cross(r.sub(p)).length() / 2; } return a; };
    const tri = [[0, 0, 0], [4, 0, 0], [0, 0, 4]], box = [[0.5, -1, 0.5], [1.5, 1, 1.5]];
    expect(outside(tri, box).reduce((s, p) => s + area(p), 0)).toBeCloseTo(7, 6);
    const g = new THREE.PlaneGeometry(4, 4, 2, 2).rotateX(-Math.PI / 2), mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial());
    expect(cutHole([mesh], [[-0.4, -0.1, -0.3], [0.5, 0.1, 0.6]])).toBeGreaterThan(0);
    const all = [mesh, ...mesh.children].reduce((s, m) => { const { position: P } = m.geometry.attributes, I = m.geometry.index.array; for (let i = 0; i < I.length; i += 3) s += area([0, 1, 2].map((k) => [P.getX(I[i + k]), P.getY(I[i + k]), P.getZ(I[i + k])])); return s; }, 0);
    expect(all).toBeCloseTo(16 - 0.81, 4);
    expect(Object.keys(mesh.children[0].geometry.attributes).sort()).toEqual(Object.keys(g.attributes).sort());
    const ray = new THREE.Raycaster(new THREE.Vector3(0, 2, 0), new THREE.Vector3(0, -1, 0));
    expect(ray.intersectObject(mesh, true).length).toBe(0);
    ray.ray.origin.set(0.7, 2, 0.1);
    expect(ray.intersectObject(mesh, true).length).toBeGreaterThan(0);
  });
});
