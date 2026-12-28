// Doors that are opened by hand (ROADMAP 1h.5): where they are, how the leaf moves, who stops it.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { DOORS, SWING, doorNear, doorsOf, handleAt, inRoom, inTheWay, leafAlong, leafBody, openDoor, seenFrom, spot, standAt, stepDoor } from '../src/nav/doors.js';
import { decodeNavGrid, floorAt } from '../src/nav/navGrid.js';
import { PERSON, createBodies, overlap } from '../src/nav/bodies.js';
import { ONSHORE_PLACE, createCameraDirector } from '../src/nav/cameraDirector.js';
import { PLACES as SEA } from '../src/scene/offshore/index.js';
import { PLATFORM_AT } from '../src/scene/offshore/layout.js';
import { CREW, CREW_OFFSHORE, CREW_PLATFORM } from '../src/learn/crewCatalogue.js';

const grid = (f) => { const b = readFileSync(new URL('../public/assets3d/' + f, import.meta.url)); return decodeNavGrid(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)); };
const PLACES = {
  site: { nav: grid('models/site_nav.bin'), crew: CREW },
  jackup: { nav: grid('offshore/jackup_nav.bin'), crew: CREW_OFFSHORE },
  platform: { nav: grid('offshore/platform_nav.bin'), crew: CREW_PLATFORM },
};
const all = Object.keys(DOORS).flatMap((place) => doorsOf(place).map((d) => [place, d.id]));
const fresh = (place, id) => doorsOf(place).find((d) => d.id === id);
const run = (d, seconds, how = {}) => { const out = []; for (let t = 0; t < seconds; t += 1 / 60) { const e = stepDoor(d, 1 / 60, how); if (e) out.push(e); } return out; };

describe.each(all)('%s: door %s', (place, id) => {
  const { nav, crew } = PLACES[place];
  const others = (except) => crew.filter((c) => c.place && c.id !== except).map((c) => ({ x: c.place[0], y: c.place[1], z: c.place[2] }));
  it('has floor on both sides and in the opening', () => {
    const d = fresh(place, id), mid = d.leaf / 2;
    for (const b of [1.2, 0.5, 0, -0.5, -1.0]) { const near = [0, 0.1, -0.1, 0.2, -0.2, 0.3].some((s) => { const [x, y, z] = spot(d, mid + s, b); return floorAt(nav, x, z, y + 0.05) !== null; }); expect(near, b).toBe(true); }
    // next to the opening is wall
    for (const a of [-0.5, d.leaf + 0.5]) { const [x, y, z] = spot(d, a, -0.05); expect(floorAt(nav, x, z, y + 0.05, 0.3, 0.3)).toBeNull(); }
  });
  it('has a place for the feet on both sides, clear of the swing and of the people who work there', () => {
    for (const outer of [true, false]) {
      const d = fresh(place, id), people = others(), free = (x, y, z) => people.every((p) => Math.abs(p.y - y) > 1 || Math.hypot(p.x - x, p.z - z) > 2 * PERSON.r);
      const at = standAt(d, outer, nav, free);
      expect(at, String(outer)).not.toBeNull();
      const reach = (angle) => { const h = handleAt(d, outer, angle); return Math.hypot(h[0] - at[0], h[2] - at[2]); };
      expect(reach(0)).toBeLessThan(0.75);
      for (let a = 0; a <= SWING.open; a += 0.02) expect(overlap(leafBody(d, a), at[0], at[2], PERSON.r), 'angle ' + a).toBeNull();
      expect(seenFrom(d, at[0], at[2])[1] > 0).toBe(outer);
    }
  });
  it('nobody stands in its way', () => {
    const d = fresh(place, id), bodies = createBodies();
    for (let a = 0; a <= SWING.open; a += 0.05) { bodies.put('leaf', leafBody(d, a)); for (const p of others()) expect(bodies.hit(p.x, p.y, p.z)).toBeNull(); }
  });
  it('is offered from both sides, only near and only to somebody who looks at it', () => {
    const list = doorsOf(place), d = list.find((q) => q.id === id), yaw = Math.atan2(d.out[0], d.out[1]);
    for (const outer of [true, false]) {
      const [x, , z] = spot(d, d.leaf * 0.6, outer ? 0.8 : -0.8), y = d.hinge[1] + 0.05, look = yaw + (outer ? 0 : Math.PI);
      expect(doorNear(list, { x, y, z, yaw: look })).toEqual({ door: d, outer });
      expect(doorNear(list, { x, y, z, yaw: look + Math.PI })).toBeNull();
      expect(doorNear(list, { x, y: y + 3, z, yaw: look })).toBeNull();
    }
    const [x, , z] = spot(d, d.leaf / 2, 2.4);
    expect(doorNear(list, { x, y: d.hinge[1], z, yaw })).toBeNull();
    const [ix, , iz] = spot(d, d.leaf / 2, -0.8), [ox, , oz] = spot(d, d.leaf / 2, 0.8);
    expect([inRoom(d, ix, d.hinge[1] + 1.6, iz), inRoom(d, ox, d.hinge[1] + 1.6, oz)]).toEqual([true, false]);
  });
});

describe('the leaf', () => {
  it('swings open to the outside, waits and falls shut', () => {
    const d = fresh('site', 'cabin');
    expect(leafAlong(d)).toEqual([-1, 0]);
    expect(openDoor(d)).toBe(true);
    expect(run(d, 2)).toEqual(['open']);
    expect(d.angle).toBeCloseTo(SWING.open);
    expect(leafAlong(d)[1]).toBeGreaterThan(0.95); // out of the cabin
    expect(run(d, 5)).toEqual(['latch']);
    expect([d.angle, d.phase]).toEqual([0, 'shut']);
    expect(run(d, 3)).toEqual([]);
  });
  it('gives the same result for the same steps', () => {
    const [a, b] = [0, 1].map(() => { const d = fresh('platform', 'switch'); openDoor(d); const out = []; for (let i = 0; i < 300; i++) { stepDoor(d, 0.016 + (i % 3) * 0.004); out.push(d.angle); } return out; });
    expect(a).toEqual(b);
  });
  it('stays open for whoever stands in the opening and never pushes through anybody', () => {
    const d = fresh('site', 'cabin');
    openDoor(d);
    run(d, 2);
    const [x, , z] = spot(d, 0.45, 0);
    expect(inTheWay(d, x, 7.07, z)).toBe(true);
    expect(run(d, 8, { busy: inTheWay(d, x, 7.07, z) })).toEqual([]);
    expect(d.phase).toBe('open');
    // somebody comes back while it closes: it stops, and can be opened again from there
    run(d, SWING.wait + 0.8);
    expect(d.phase).toBe('closing');
    const at = d.angle;
    run(d, 1, { free: () => false });
    expect(d.angle).toBe(at);
    expect(doorNear([d], { x: x, y: 7.07, z: z + 0.9, yaw: 0 })).toBeNull(); // still far open: one just walks through
    expect(openDoor(d)).toBe(true);
    expect(run(d, 2)).toEqual(['open']);
  });
  it('turns the way the hand goes: about the hinge, by the angle of the leaf', () => {
    for (const [place, id] of all) {
      const d = fresh(place, id), c = Math.cos(d.sign * 0.7), s = Math.sin(d.sign * 0.7), [x, z] = d.along;
      expect([x * c + z * s, -x * s + z * c].map((v) => +v.toFixed(6))).toEqual(leafAlong(d, 0.7).map((v) => +v.toFixed(6)));
      const p = handleAt(d, true, 0.7), q = handleAt(d, true, 0), dx = q[0] - d.hinge[0], dz = q[2] - d.hinge[2];
      expect([dx * c + dz * s + d.hinge[0], -dx * s + dz * c + d.hinge[2]].map((v) => +v.toFixed(6))).toEqual([p[0], p[2]].map((v) => +v.toFixed(6)));
    }
  });
  it('is solid as wide as it is drawn', () => {
    const d = fresh('platform', 'control'), b = leafBody(d, 0.4), [x, z] = leafAlong(d, 0.4);
    expect(overlap(b, d.hinge[0] + x * d.leaf * 0.98, d.hinge[2] + z * d.leaf * 0.98, 0.01)).not.toBeNull();
    expect(overlap(b, d.hinge[0] + x * d.leaf * 1.04, d.hinge[2] + z * d.leaf * 1.04, 0.01)).toBeNull();
  });
  it('stands where the model stands', () => {
    const [d] = doorsOf('platform', PLATFORM_AT), [m] = doorsOf('platform');
    expect(d.hinge.map((v, i) => +(v - m.hinge[i]).toFixed(6))).toEqual(PLATFORM_AT);
    expect(d.room[0][0] - m.room[0][0]).toBeCloseTo(PLATFORM_AT[0]);
  });
});

describe('camera behind somebody in a room with a door', () => {
  const canvas = () => ({ style: {}, addEventListener() {}, removeEventListener() {}, setPointerCapture() {}, getRootNode: () => canvas(), clientWidth: 400, clientHeight: 700 });
  const [px, , pz] = PLATFORM_AT, afar = grid('offshore/platform_nav.bin');
  afar.minX += px;
  afar.minZ += pz;
  for (const [id, view, nav, k, least = 1.4] of [['doghouse', ONSHORE_PLACE, PLACES.site.nav, 1], ['switchhouse', ONSHORE_PLACE, PLACES.site.nav, 2, 1.2 /* the way in front of the cabinets is less than two metres wide */], ['switch', SEA.platform[0], afar, 0], ['control', SEA.platform[0], afar, 1]]) it('stays inside: ' + id, () => {
    const camera = new THREE.PerspectiveCamera(), d = createCameraDirector(camera, canvas()), clear = (x, y, z) => floorAt(nav, x, z, y - 1.4, 1.6, 9) !== null;
    d.setPlace(view);
    d.setGrid(nav);
    d.clearAt = clear;
    d.setThird(true);
    const room = d.place.rooms[k], inside = (q, m) => q.x > room.x[0] + m && q.x < room.x[1] - m && q.z > room.z[0] + m && q.z < room.z[1] - m && q.y < room.y[1];
    let n = 0, far = 0;
    for (let x = room.x[0] + 0.5; x < room.x[1]; x += 0.9) for (let z = room.z[0] + 0.5; z < room.z[1]; z += 0.9) {
      if (floorAt(nav, x, z, room.y[0] + 0.05, 0.1, 0.2) === null || !d.enterWalk({ x, y: room.y[0], z, yaw: 0, faceItem: true })) continue;
      for (let yaw = -3; yaw < 3; yaw += 0.75) {
        Object.assign(d.walker, { yaw, pitch: -0.1 });
        for (let i = 0; i < 30; i++) d.update(1 / 20);
        const p = camera.position;
        n += 1;
        far += Math.hypot(p.x - d.walker.x, p.z - d.walker.z);
        expect(inside(p, 0.02), `${id} ${[x, z, yaw].map((v) => v.toFixed(2))}: ${p.toArray().map((v) => v.toFixed(2))}`).toBe(true);
      }
    }
    expect(n).toBeGreaterThan(30);
    expect(far / n, 'most of the time one sees more than a back').toBeGreaterThan(least);
  });
});
