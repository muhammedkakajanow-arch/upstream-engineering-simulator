import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { muster, MUSTER, NAMES, TO_LEAVE } from '../src/ops/modules/muster.js';
import { createMachine, dispatch, tick, viewOf } from '../src/ops/machine.js';
import { seededRng } from '../src/learn/rng.js';
import { boatOf } from '../src/ui/boatSide.js';
import { MODELS, PART_AT, VIEWS } from '../src/scene/offshore/musterLesson.js';
import { ALL_ABOARD, AT_BOARD, DOOR, HOME, PEOPLE, SEAT_HIGH, boardAt, comeAt, sailAt } from '../src/scene/offshore/musterPlaces.js';
import { MUSTER_PARTS } from '../src/scene/opsBinding.js';
import { ON_PLATFORM } from '../src/scene/equipment.js';
import { HANDS, beginAt } from '../src/hands/points.js';
import { CREW_PLATFORM } from '../src/learn/crewCatalogue.js';
import { ACTS } from '../src/people/acts.js';
import { decodeNavGrid, floorAt } from '../src/nav/navGrid.js';
import { PLATFORM_AT, SEA_POSTS, VESSEL_AT, VESSEL_HULL, WELLHEAD } from '../src/scene/offshore/layout.js';
import { ASSETS } from './glb.js';

// Muster area and lifeboat (ROADMAP 1h.7f2). ILLUSTRATIVE (Class C): names, places and times for a clear picture, no emergency plan.
const make = (state = {}) => { const m = createMachine(muster.machine); Object.assign(m.s, state); return m; };
const run = (m, seconds, each) => { for (let k = 0; k < Math.round(seconds * 10); k++) { tick(m); if (each) each(viewOf(m)); } return m; };
const v = (m) => viewOf(m), give = (m, cmd, arg) => expect(dispatch(m, cmd, arg), cmd).toMatchObject({ ok: true }), no = (m, cmd, key, arg) => expect(dispatch(m, cmd, arg), cmd).toMatchObject({ ok: false, key });
const COMING = MUSTER.walk + MUSTER.gap * NAMES + 3; // seconds until everybody is there

describe('muster area', () => {
  it('stays empty until the alarm, and everybody on the list comes', () => {
    expect(v(run(make(), 60))).toMatchObject({ gather: false, heads: 0, tags: 0, people: 'work', boat: 'tied' });
    const m = make({ plan: 'muster' }); run(m, 6); no(m, 'count', 'nobodyHere'); run(m, 7); no(m, 'count', 'stillComing'); run(m, COMING); expect(v(m)).toMatchObject({ gathered: true, heads: NAMES, tags: NAMES });
  });
  it('knows whether somebody is missing only from heads and tags together', () => {
    const states = { absent: 4, forgot: 7, guest: 1 }, seen = Object.fromEntries(Object.entries(states).map(([k, x]) => { const m = run(make({ plan: 'muster', [k]: x }), COMING); give(m, 'count'); return [k, [v(m).headsCounted, v(m).tagsCounted]]; }));
    expect(seen).toEqual({ absent: [NAMES - 1, NAMES - 1], forgot: [NAMES, NAMES - 1], guest: [NAMES + 1, NAMES] });
  });
  it('sends for the one who is missing, and the number changes', () => {
    const m = run(make({ plan: 'muster', absent: 6 }), COMING); give(m, 'count'); give(m, 'report', 'missing'); expect(v(m).seeks).toBe(true); run(m, MUSTER.search + COMING); expect(v(m)).toMatchObject({ found: 1, heads: NAMES, fresh: false });
    no(m, 'report', 'countAgain', 'all'); give(m, 'count'); give(m, 'report', 'all'); run(m, MUSTER.answer + 1); expect(v(m).order).toBe('down'); run(m, COMING); expect(v(m)).toMatchObject({ back: true, heads: 0, tags: 0 });
  });
  it('turns the forgotten tag when the names are called', () => { const m = run(make({ plan: 'muster', forgot: 3 }), COMING); expect(v(m).tag3).toBe(false); give(m, 'call'); expect(v(m).tag3).toBe(true); });
  it('goes on only with a true report', () => { const m = run(make({ plan: 'muster', absent: 2 }), COMING); give(m, 'count'); give(m, 'report', 'all'); run(m, 20); expect(v(m)).toMatchObject({ order: 'none', waits: false, seeks: false }); });
});

describe('lifeboat', () => {
  it('goes down only while the brake is held open, and not while a strap holds it', () => {
    const m = make(); no(m, 'lift', 'gripeHolds'); give(m, 'freeOne'); no(m, 'lift', 'gripeHolds'); give(m, 'freeTwo'); give(m, 'lift'); run(m, 5); give(m, 'letGo'); run(m, 2); const at = v(m).drop; expect(at).toBeGreaterThan(0.2); run(m, 20); expect(v(m).drop).toBe(at);
    no(m, 'openHooks', 'boatHangs'); give(m, 'lift'); run(m, 14); expect(v(m)).toMatchObject({ afloat: true, boat: 'afloat' });
  });
  it('comes up with the winch, empty, and stops by itself at the top', () => { const m = make({ gripe1: 0, gripe2: 0, drop: 1 }); give(m, 'hoistOn'); run(m, 25); expect(v(m)).toMatchObject({ home: true, hoisting: false, trips: 1 }); no(make({ gripe1: 0, gripe2: 0, drop: 1, inside: 1 }), 'hoistOn', 'peopleInside'); });
  it('takes nobody without the order, and leaves with everybody', () => {
    const m = make({ ...TO_LEAVE }); no(m, 'board', 'noOrder'); run(m, MUSTER.first + 0.2); for (const c of ['freeOne', 'freeTwo', 'engineOn', 'board']) give(m, c); no(m, 'shutHatch', 'someoneInDoor'); run(m, MUSTER.board + 0.2);
    for (const c of ['shutHatch', 'lift']) give(m, c); run(m, 16); give(m, 'openHooks'); give(m, 'goAhead'); run(m, 40); expect(v(m)).toMatchObject({ clear: true, boat: 'clear', people: 'aboard' });
  });
  it('keeps every number in its range for random hands, and never tells what is wrong', () => {
    const names = Object.keys(muster.machine.commands), args = ['all', 'missing', 'extra'];
    for (let seed = 1; seed <= 40; seed++) {
      const rng = seededRng(seed * 17), m = make([{ plan: 'muster', absent: 4 }, { plan: 'muster', forgot: 2 }, { ...TO_LEAVE }, {}][seed % 4]);
      for (let k = 0; k < 60; k++) {
        dispatch(m, names[Math.floor(rng() * names.length)], args[k % 3]); run(m, rng() * 6); const x = v(m), { moves, effects } = muster.scene(x);
        for (const [n, y] of [...Object.entries(moves), ...Object.entries(effects)]) expect(y >= 0 && y <= 1.0001, `${n} ${y}`).toBe(true);
        for (const k2 of ['absent', 'forgot', 'guest', 'plan']) expect(x, k2).not.toHaveProperty(k2);
        expect(x.hooksOpen && x.drop < 1 && !x.away).toBe(false);
      }
    }
  });
});

describe('people on their way', () => {
  const bytes = readFileSync(ASSETS + 'offshore/platform_nav.bin'), nav = decodeNavGrid(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)), all = PEOPLE.map((_, i) => i);
  const apart = (list) => { let d = Infinity; list.forEach((a, i) => list.slice(i + 1).forEach((b) => { if (a && b) d = Math.min(d, Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)); })); return d; };
  /** All of them in a lesson, ten times a second; on: those who are to be seen. */
  const follow = (state, seconds, each, m = make(state)) => { const was = all.map(() => 0), back = all.map(() => false); run(m, seconds, (x) => { const e = muster.scene(x).effects; each(all.map((i) => { const u = e['person' + i]; if (u !== was[i]) { back[i] = u < was[i]; was[i] = u; } return e.inside > 0 && i < NAMES ? boardAt(i, e.inside) : u > 0 ? comeAt(i, u, back[i]) : null; }), e); }); return m; };
  it('are people of the platform, each once', () => { expect(PEOPLE).toHaveLength(NAMES + 1); expect(new Set(PEOPLE).size).toBe(PEOPLE.length); for (const id of PEOPLE) expect(CREW_PLATFORM.some((c) => c.id === id), id).toBe(true); });
  it('walk one behind the other past the board, on floor, and never through each other', () => {
    for (const state of [{ plan: 'muster' }, { plan: 'muster', guest: 1 }, { plan: 'muster', absent: 6 }]) {
      const m = make(state); let d = Infinity; const look = (list) => { d = Math.min(d, apart(list)); for (const p of list) if (p) expect(floorAt(nav, p.x, p.z, p.y), `${p.x} ${p.z}`).not.toBe(null); };
      follow(state, COMING, look, m); if (state.absent) { give(m, 'count'); give(m, 'report', 'missing'); follow(state, 20, look, m); } give(m, 'count'); give(m, 'report', state.guest ? 'extra' : 'all'); follow(state, 30, look, m); expect(v(m).back).toBe(true); expect(d).toBeGreaterThan(0.6);
    }
  });
  it('turn the tag when they are past the board', () => { for (const i of all) { const k = comeAt(i, MUSTER.turns); expect(Math.hypot(k.x - AT_BOARD[0], k.z - AT_BOARD[1]), String(i)).toBeLessThan(0.05); } });
  it('leave room for whoever works at the board or at the winch', () => {
    const places = HANDS.muster.points.map((p) => p.stand || Object.values(beginAt('muster', p.place)).slice(0, 3)).map(([x, , z]) => [x - PLATFORM_AT[0], z - PLATFORM_AT[2]]); let d = Infinity;
    follow({ plan: 'muster', guest: 1 }, COMING, (list) => { for (const p of list) if (p) for (const [x, z] of places) d = Math.min(d, Math.hypot(p.x - x, p.z - z)); }); expect(d).toBeGreaterThan(0.62);
  });
  it('go up into the boat one after the other, and everybody has a seat on a bench', () => {
    let d = Infinity; const m = run(make({ ...TO_LEAVE, order: 'leave' }), 0.2); give(m, 'board'); follow({}, MUSTER.board, (list) => { d = Math.min(d, apart(list.slice(0, NAMES))); for (const p of list.slice(0, NAMES)) if (p.z < DOOR[2] - 0.5) expect(floorAt(nav, p.x, p.z, p.y), `${p.x} ${p.z}`).not.toBe(null); }, m); expect(d).toBeGreaterThan(0.5);
    const seats = JSON.parse(readFileSync(ASSETS + 'equipment/boat_station.json', 'utf8')).boat.seats, end = all.slice(0, NAMES).map((i) => boardAt(i, 1)); expect(boardAt(NAMES, 1)).toBe(null); expect(MUSTER.board / ALL_ABOARD).toBeGreaterThan(0.8);
    for (const p of end) { expect(p).toMatchObject({ sits: true, goes: false, in: true }); const s = seats.find(([x, , z]) => Math.hypot(x - p.x, z - p.z) < 0.25); expect(s, `${p.x} ${p.z}`).toBeTruthy(); expect(p.y + SEAT_HIGH).toBeCloseTo(s[1], 2); expect(Math.cos(p.yaw) * s[3]).toBeLessThan(0); } // looks to the middle of the boat
    expect(new Set(end.map((p) => p.x + ' ' + p.z)).size).toBe(NAMES); expect(ACTS.aboard(0, 0)).toMatchObject({ pose: 'sit', seat: SEAT_HIGH });
  });
  it('sail clear of the legs, the wellhead platform and the ship', () => {
    let last = sailAt(0); expect([last.x, last.z, last.yaw]).toEqual([HOME[0], HOME[2], expect.closeTo(0, 6)]);
    for (let k = 1; k <= 200; k++) {
      const q = sailAt(k / 200), x = q.x + PLATFORM_AT[0], z = q.z + PLATFORM_AT[2]; expect(Math.hypot(q.x - last.x, q.z - last.z)).toBeLessThan(0.4); expect(Math.abs(q.yaw - last.yaw)).toBeLessThan(0.08); last = q;
      for (const [px, pz, r] of SEA_POSTS.platform) expect(Math.hypot(px - x, pz - z), `${k}`).toBeGreaterThan(r + 1.8);
      expect(z > WELLHEAD.maxZ + 3 || x < WELLHEAD.minX - 3).toBe(true); expect(Math.hypot(Math.max(0, Math.abs(x - VESSEL_AT[0]) - VESSEL_HULL.half), Math.max(0, Math.abs(z - VESSEL_AT[2]) - VESSEL_HULL.beam)), `${x} ${z}`).toBeGreaterThan(4);
    }
  });
});

describe('muster area and boat on the screen', () => {
  const info = Object.fromEntries(MODELS.map((m) => [m, JSON.parse(readFileSync(ASSETS + `equipment/${m}.json`, 'utf8'))])), scene = (m) => muster.scene(v(m));
  it('has a place for every part of the exercise, and a camera', () => {
    expect(ON_PLATFORM).toEqual(expect.arrayContaining(MODELS)); expect(MUSTER_PARTS).toEqual(muster.parts); expect(Object.keys(PART_AT).sort()).toEqual([...muster.parts].sort()); expect(Object.keys(VIEWS).sort()).toEqual([...muster.parts].sort());
    for (const [part, at] of Object.entries(PART_AT)) if (typeof at === 'string') { const [m, a] = at.split(':'); expect(Object.keys(info[m].anchors), part).toContain(a); }
  });
  it('moves only what the models have, and everything on the board', () => {
    const moves = Object.keys(scene(make()).moves), known = new Set(MODELS.flatMap((m) => Object.keys(info[m].moves))); for (const n of moves) expect(known.has(n), n).toBe(true);
    for (const [n, m] of Object.entries(info.muster_board.moves)) if (m.kind !== 'slide') expect(moves, n).toContain(n);
  });
  it('draws tags, people and boat as they are', () => {
    const m = make({ plan: 'muster', absent: 6 }); expect(boatOf(scene(m))).toMatchObject({ siren: false, straps: [true, true], down: 0, seats: 0 }); run(m, COMING); const a = boatOf(scene(m)); expect(a.tags.map(Number)).toEqual([1, 1, 1, 1, 1, 1, 0, 1, 1]); expect(a.people.filter((p) => p.u === 1)).toHaveLength(NAMES - 1);
    const b = boatOf(scene(make({ ...TO_LEAVE, order: 'leave', boards: 1, inside: 0.5, gripe1: 0 }))); expect(b).toMatchObject({ seats: 4, straps: [false, true], shut: false }); expect(b.people.filter((p) => p.in === 1)).toHaveLength(4);
  });
});
