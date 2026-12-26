// People, vehicles, loads and the player do not pass through each other (ROADMAP 1h.1).
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { createBodies, overlap, PERSON } from '../src/nav/bodies.js';
import { createTraffic, createWay, drillString, routePoint, DRIVING } from '../src/nav/traffic.js';
import { createWalker, stepWalker } from '../src/nav/walker.js';
import { buildNavGrid, decodeNavGrid, floorAt } from '../src/nav/navGrid.js';
import { mixPose, poseWorker } from '../src/scene/crew.js';
import { DRIVERS, driverOf } from '../src/scene/vehicles.js';
import { signPosts } from '../src/scene/markings.js';
import { CREW, CREW_OFFSHORE, CREW_PLATFORM } from '../src/learn/crewCatalogue.js';
import { PLATFORM_AT } from '../src/scene/offshore/layout.js';

const A = new URL('../public/assets3d/', import.meta.url);
const read = (f) => { const b = readFileSync(new URL(f, A)); return decodeNavGrid(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };
const sizes = JSON.parse(readFileSync(new URL('models/site_layout.json', A), 'utf8')).vehicleSizes;
const site = read('models/site_nav.bin');
const plain = buildNavGrid([], { minX: -30, maxX: 30, minZ: -30, maxZ: 30, start: [0, 0] });
const figures = (list) => list.map((c, i) => ({ id: c.id, route: c.route || null, dist: i * 3.1, stride: 0, pos: { x: (c.place || [0])[0], y: (c.place || [0, 0])[1] || 0, z: (c.place || [0, 0, 0])[2] }, yaw: c.yaw || 0 }));
const cars = () => DRIVERS.map((d) => driverOf(d, sizes[d.kit]));
const go = (w, input, grid, seconds, bodies, each) => { for (let t = 0; t < seconds; t += 1 / 30) { stepWalker(w, input, grid, 1 / 30, bodies); if (each) each(w); } return w; };
/** The deepest overlap of two bodies that are not both built in. */
function deepest(bodies) {
  let worst = { depth: 0 };
  const all = [...bodies].filter((b) => b.kind !== 'thing');
  for (const a of all) for (const b of bodies) {
    if (a === b || a.hx || a.y > b.y + b.h || a.y + a.h < b.y) continue;
    const o = overlap(b, a.x, a.z, a.r);
    if (o && o[2] > worst.depth) worst = { depth: o[2], who: a.id, in: b.id };
  }
  return worst;
}

describe('bodies', () => {
  it('push apart a post and a post, a post and a turned box, on the same level only', () => {
    expect(overlap({ x: 0, z: 0, r: 0.3 }, 1, 0, 0.3)).toBe(null);
    const p = overlap({ x: 0, z: 0, r: 0.3 }, 0.5, 0, 0.3);
    expect(p[0]).toBeCloseTo(1); expect(p[2]).toBeCloseTo(0.1);
    const box = { x: 5, z: 5, hx: 2, hz: 1, yaw: Math.PI / 2 }; // its long side lies along z now
    expect(overlap(box, 5, 6.9, 0.3)).not.toBe(null);
    expect(overlap(box, 6.9, 5, 0.3)).toBe(null);
    const inside = overlap(box, 5.6, 5, 0.3); // out by the nearest side
    expect(inside[0]).toBeCloseTo(1); expect(inside[2]).toBeCloseTo(0.7);
    const b = createBodies();
    b.put('a', { kind: 'person', x: 0, y: 7, z: 0, r: 0.3, h: 1.8 });
    expect(b.hit(0.1, 0, 0)).toBe(null);
    expect(b.hit(0.1, 7, 0).body.id).toBe('a');
    expect(b.hit(0.1, 7, 0, 0.27, 1.8, 'a')).toBe(null);
  });
  it('know a load above the head', () => {
    const b = createBodies();
    b.put('load', { kind: 'load', x: 0, y: 6, z: 0, hx: 2, hz: 1, h: 2, hanging: true });
    expect(b.above(1, 0, 0.5).id).toBe('load');
    expect(b.above(5, 0, 0.5)).toBe(null);
    b.put('load', { hanging: false });
    expect(b.above(1, 0, 0.5)).toBe(null);
  });
});

describe('the player', () => {
  it('walks into nobody and slides past instead of sticking', () => {
    const b = createBodies();
    b.put('a', { kind: 'person', x: 0, y: 0, z: -4, r: PERSON.r, h: PERSON.h });
    let least = 9;
    const w = go(createWalker(0.05, 0, 0, 0), { forward: 1 }, plain, 4, b, (q) => { least = Math.min(least, Math.hypot(q.x, q.z + 4)); });
    expect(least).toBeGreaterThan(2 * PERSON.r - 0.005);
    expect(w.z).toBeLessThan(-6); // got past
  });
  it('stops at the side of a vehicle, at a sign, at the drill string', () => {
    const b = createBodies();
    b.put('car', { kind: 'vehicle', x: 0, y: 0, z: -5, hx: 2.72, hz: 1.09, yaw: 0, h: 2 });
    const w = go(createWalker(0, 0, 0, 0), { forward: 1, run: true }, plain, 4, b);
    expect(w.z).toBeGreaterThan(-5 + 1.09 + PERSON.r - 0.005);
    expect(w.touch.id).toBe('car');
    b.drop('car');
    for (const s of [drillString(0), ...signPosts()]) {
      b.put('s', { kind: 'thing', ...s, x: 0, z: -5 });
      const from = createWalker(0, 0, 0, 0);
      go(from, { forward: 1 }, plain, 5, b, (q) => expect(b.hit(q.x, q.y, q.z, PERSON.r - 0.005)).toBe(null));
    }
  });
  it('is not pressed into a wall and not left inside when somebody comes', () => {
    const b = createBodies(), w = createWalker(site.minX + 64.05, 0, 0, 0);
    Object.assign(w, { x: 4, z: 44 });
    b.put('a', { kind: 'person', x: 4.1, y: 0, z: 44, r: PERSON.r, h: PERSON.h });
    stepWalker(w, {}, site, 1 / 30, b);
    expect(b.hit(w.x, w.y, w.z, PERSON.r - 0.005)).toBe(null);
    expect(floorAt(site, w.x, w.z, w.y)).not.toBe(null);
  });
  it('moves exactly as before where nobody is told', () => {
    const a = createWalker(4, 0, 44, 0.3), b = createWalker(4, 0, 44, 0.3);
    go(a, { forward: 1, right: 0.2 }, site, 6);
    go(b, { forward: 1, right: 0.2 }, site, 6, createBodies());
    expect([a.x, a.y, a.z, a.stride]).toEqual([b.x, b.y, b.z, b.stride]);
    expect('touch' in a).toBe(false);
  });
});

describe('the site', () => {
  const world = (extra = {}) => createTraffic({ grid: site, people: figures(CREW), vehicles: cars(), things: [drillString(7), ...signPosts()], ...extra });
  it('runs for a quarter of an hour without anybody inside anybody, and everybody gets on', () => {
    const t = world(), rounds = t.walkers.map((p) => p.dist), way = { pickup: 0, tanker: 0 };
    let worst = { depth: 0 }, held = 0;
    for (let i = 0; i < 15 * 60 * 20; i++) {
      const was = t.vehicles.map((v) => v.dist);
      t.step(1 / 20);
      t.vehicles.forEach((v, k) => { const d = v.dist - was[k]; if (d > 0) way[v.id] += d; held = Math.max(held, v.held); });
      const d = deepest(t.bodies);
      if (d.depth > worst.depth) worst = d;
    }
    expect(worst.depth, JSON.stringify(worst)).toBeLessThan(0.02);
    expect(held).toBeLessThan(30); // nobody blocks a vehicle for good
    expect(way.pickup).toBeGreaterThan(2.5 * t.vehicles[0].way.length);
    t.walkers.forEach((p, i) => expect(p.dist - rounds[i], p.id).toBeGreaterThan(600));
    for (const p of t.walkers) expect(floorAt(site, p.pos.x, p.pos.z, p.pos.y), p.id).not.toBe(null);
  });
  it('the pickup slows down, stops in front of the player at a distance, and drives on afterwards', () => {
    const t = world({ people: [] }), car = t.vehicles[0], at = car.way.at(car.dist + 25), player = { x: at.x, y: 0, z: at.z, vx: 0, vz: 0 };
    let slower = false;
    for (let i = 0; i < 400; i++) { t.step(1 / 30, player); if (car.v < car.cruise * 0.7 && car.v > 0.5) slower = true; }
    expect(slower).toBe(true);
    expect(car.v).toBe(0);
    const front = t.bodies.get('pickup'), gap = Math.hypot(front.x - at.x, front.z - at.z) - car.half[0];
    expect(gap).toBeGreaterThan(DRIVING.gap - 0.8);
    expect(gap).toBeLessThan(DRIVING.gap + 1.6);
    expect(t.waiting.id).toBe('pickup');
    expect(t.waiting.seconds).toBeGreaterThan(1);
    for (let i = 0; i < 240; i++) t.step(1 / 30, { ...player, x: at.x + at.tz * 6, z: at.z - at.tx * 6 });
    expect(car.v).toBeGreaterThan(2);
    expect(t.waiting).toBe(null);
  });
  it('never drives over somebody who steps in front of the wheels', () => {
    const t = world({ people: [] }), car = t.vehicles[0];
    const front = car.way.at(car.dist + car.half[0] + 0.6), player = { x: front.x, y: 0, z: front.z, vx: 0, vz: 0 };
    for (let i = 0; i < 120; i++) { t.step(1 / 30, player); expect(overlap(t.bodies.get('pickup'), player.x, player.z, PERSON.r - 0.01)).toBe(null); }
    expect(car.v).toBe(0);
  });
  it('people on a round go around the player and around each other', () => {
    const route = [[-10, 0], [10, 0], [10, 6], [-10, 6]], one = { id: 'one', route, dist: 2, stride: 0, pos: { x: 0, y: 0, z: 0 }, yaw: 0 }, two = { ...one, id: 'two', route: [...route].reverse(), dist: 20, pos: { x: 0, y: 0, z: 0 } };
    const t = createTraffic({ grid: plain, people: [one, two] }), player = { x: 0, y: 0, z: 0.05, vx: 0, vz: 0 }, from = [one.dist, two.dist];
    let worst = 0;
    for (let i = 0; i < 6000; i++) { t.step(1 / 30, player); worst = Math.max(worst, deepest(t.bodies).depth); }
    expect(worst).toBeLessThan(0.01);
    expect(one.dist - from[0]).toBeGreaterThan(130);
    expect(two.dist - from[1]).toBeGreaterThan(130);
  });
  it('gives the same picture for the same steps', () => {
    const a = world(), b = world();
    for (let i = 0; i < 900; i++) { a.step(1 / 30); b.step(1 / 30); }
    expect([...a.bodies]).toEqual([...b.bodies]);
  });
});

describe('at sea', () => {
  it.each([['jack-up', 'offshore/jackup_nav.bin', CREW_OFFSHORE, [0, 0]], ['platform', 'offshore/platform_nav.bin', CREW_PLATFORM, [PLATFORM_AT[0], PLATFORM_AT[2]]]])('the people of the %s keep to the decks and to their round', (_, file, list, origin) => {
    const grid = read(file);
    grid.minX += origin[0];
    grid.minZ += origin[1];
    const people = figures(list), t = createTraffic({ grid, people, origin, things: [drillString(7)] }), from = t.walkers.map((p) => p.dist);
    let worst = 0;
    for (let i = 0; i < 5 * 60 * 20; i++) { t.step(1 / 20); worst = Math.max(worst, deepest(t.bodies).depth); }
    expect(worst).toBeLessThan(0.02);
    expect(t.walkers.length).toBeGreaterThan(0);
    t.walkers.forEach((p, i) => { expect(p.dist - from[i], p.id).toBeGreaterThan(200); expect(floorAt(grid, p.pos.x + origin[0], p.pos.z + origin[1], p.pos.y)).not.toBe(null); });
  });
});

describe('ways and poses', () => {
  it('a closed way has no step where it begins', () => {
    const w = createWay((u) => [Math.cos(u * 2 * Math.PI) * 10, Math.sin(u * 2 * Math.PI) * 10], 20 * Math.PI, true);
    const a = w.at(w.length - 0.01), b = w.at(0.01);
    expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeLessThan(0.05);
    expect(a.tx * b.tx + a.tz * b.tz).toBeGreaterThan(0.999);
    expect(routePoint([[0, 0], [4, 0], [4, 3]], 12).x).toBeCloseTo(0);
  });
  it('somebody who stops comes to rest instead of freezing in the middle of a step', () => {
    const walk = poseWorker('walk', 0, 0, 0.3), idle = poseWorker('idle', 0, 0);
    expect(mixPose(idle, walk, 0)).toEqual(idle);
    expect(mixPose(idle, walk, 1)).toEqual(walk);
    expect(Math.abs(mixPose(idle, walk, 0.5).legL)).toBeCloseTo(Math.abs(walk.legL) / 2);
  });
});
