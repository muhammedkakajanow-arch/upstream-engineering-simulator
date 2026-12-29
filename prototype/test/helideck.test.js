import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { helideck, DECK_TIMES, WINDS } from '../src/ops/modules/helideck.js';
import { createMachine, dispatch, tick, viewOf } from '../src/ops/machine.js';
import { deckOf, VIEW } from '../src/ui/deckSide.js';
import { FLYER, MODELS, PART_AT, PEOPLE, VIEWS } from '../src/scene/offshore/deckLesson.js';
import { AT_MONITOR, DECK, HELPER, LOOSE, NOSE, PACE, PAD, ROOF, SIDE, craneAt, enterAt, fetchAt, flightAt, leaveAt, onDeck, postAt, strayAt, wedgeAt } from '../src/scene/offshore/deckPlaces.js';
import { HELIDECK_PARTS } from '../src/scene/opsBinding.js';
import { ON_PLATFORM } from '../src/scene/equipment.js';
import { planOf } from '../src/core/loadPlan.js';
import { HANDS, beginAt } from '../src/hands/points.js';
import { CREW_PLATFORM } from '../src/learn/crewCatalogue.js';
import { decodeNavGrid, floorAt } from '../src/nav/navGrid.js';
import { PLATFORM_AT } from '../src/scene/offshore/layout.js';
import { ASSETS } from './glb.js';

// Helideck (ROADMAP 1h.7f3). ILLUSTRATIVE (Class C): ways and times for a clear picture, no procedure of a real helideck.
const make = (state = {}) => { const m = createMachine(helideck.machine); Object.assign(m.s, state); return m; };
const run = (m, seconds, each) => { for (let k = 0; k < Math.round(seconds * 10); k++) { tick(m); if (each) each(viewOf(m)); } return m; };
const v = (m) => viewOf(m), give = (m, cmd, arg) => expect(dispatch(m, cmd, arg), cmd).toMatchObject({ ok: true }), no = (m, cmd, key, arg) => expect(dispatch(m, cmd, arg), cmd).toMatchObject({ ok: false, key });
const T = DECK_TIMES, infoOf = (n) => JSON.parse(readFileSync(ASSETS + `equipment/${n}.json`, 'utf8'));
const READY = { plan: 'once', heli: 'holds', crane: 0, asked: 1, loose: 0, toPosts: 1, post: 1, foam: 1, wind: 0, told: 'left' }, STANDS = { ...READY, heli: 'stands', stood: 20 };

describe('helideck', () => {
  it('lets a helicopter land on a clear deck', () => { const m = make(READY); give(m, 'clear'); no(m, 'clear', 'already'); run(m, T.come + 1); expect(v(m)).toMatchObject({ stands: true, landings: 1, rounds: 0, blown: 0 }); });
  it.each([['a crane beside the deck', { crane: 1 }, 'saw'], ['somebody on the deck', { stray: 1, strays: 1 }, 'saw'], ['a wrong word about the wind', { told: 'right' }, 'wind'], ['something loose', { loose: 1 }, 'blown']])('turns away from %s', (_, more, why) => {
    const m = make({ ...READY, ...more }); give(m, 'clear'); run(m, T.come + 1); expect(v(m)).toMatchObject({ landings: 0, rounds: 1, why }); run(m, T.round + 1); expect(v(m)).toMatchObject({ holds: true, landings: 0 });
  });
  it('is called off by one word, until it is nearly down', () => {
    const m = make(READY); give(m, 'clear'); run(m, T.come * 0.6); give(m, 'no'); expect(v(m)).toMatchObject({ turns: true, why: 'said' });
    const late = make(READY); give(late, 'clear'); run(late, T.come * 0.95); no(late, 'no', 'tooLate');
  });
  it('nobody goes near before the sign, and it leaves only from a free deck', () => {
    const m = make({ ...STANDS, stood: 0 }); for (const c of ['chocksOn', 'out', 'in']) no(m, c, 'waitSign'); no(m, 'clear', 'peopleWait');
    run(m, T.sign + 1); give(m, 'chocksOn'); run(m, T.chock + 1); give(m, 'out'); no(m, 'in', 'peopleComeOut'); run(m, T.out + 1); give(m, 'in'); no(m, 'clear', 'peopleOnDeck'); run(m, T.in + 1); no(m, 'clear', 'wedgesLie');
    give(m, 'chocksOff'); no(m, 'clear', 'peopleOnDeck'); run(m, T.chock + 1); give(m, 'clear'); run(m, T.leave + 1); expect(v(m)).toMatchObject({ flights: 1, heli: 'away' });
  });
});

describe('ways in the air', () => {
  const near = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z), STEPS = 400;
  /** One way after the other in small steps: no jump, and never lower than the deck. */
  const along = (list) => { let last = null, most = 0; for (const e of list) { const q = flightAt(e, 0); expect([q.x, q.y, q.z, q.yaw].every(Number.isFinite)).toBe(true); expect(q.y).toBeGreaterThanOrEqual(DECK - 1e-6); if (last) most = Math.max(most, near(q, last)); last = q; } return { last, most }; };
  it.each(WINDS.map((w, i) => [w, i]))('land against the wind and leave into it: %s', (_, sock) => {
    const down = along(Array.from({ length: STEPS + 1 }, (_, k) => ({ heli: 2, way: k / STEPS, sock }))); expect(down.most).toBeLessThan(1.2); expect([down.last.x, down.last.z, down.last.yaw]).toEqual([PAD[0], PAD[1], NOSE[sock]].map((k) => expect.closeTo(k, 6))); expect(down.last.y).toBeCloseTo(DECK, 6);
    const up = along(Array.from({ length: STEPS + 1 }, (_, k) => ({ heli: 5, up: k / STEPS, sock }))); expect(up.most).toBeLessThan(1.6); expect(up.last.y).toBeGreaterThan(DECK + 15);
    const tail = [-Math.cos(NOSE[sock]), Math.sin(NOSE[sock])], wind = [[0, -1], [1, 0], [0, 1]][sock]; expect(tail[0] * wind[0] + tail[1] * wind[1]).toBeCloseTo(1, 6); // the tail lies where the windsock points to
  });
  it('turn away from wherever it is and come back to where it waits', () => {
    for (const sock of [0, 1, 2]) for (const from of [0.3, T.sees, T.wind, T.wash, 0.92]) {
      const go = along(Array.from({ length: STEPS + 1 }, (_, k) => ({ heli: 3, from, turn: k / STEPS, sock }))); expect(go.most).toBeLessThan(1.4);
      expect(near(flightAt({ heli: 3, from, turn: 0, sock }), flightAt({ heli: 2, way: from, sock }))).toBeLessThan(0.01); expect(near(go.last, flightAt({ heli: 1, way: 0, sock }, 0))).toBeLessThan(3);
    }
  });
});

describe('people at the helideck', () => {
  const bytes = readFileSync(ASSETS + 'offshore/platform_nav.bin'), nav = decodeNavGrid(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
  const shares = Array.from({ length: 301 }, (_, k) => k / 300), floor = (q, where) => expect(floorAt(nav, q.x, q.z, q.y), `${where} ${q.x.toFixed(2)} ${q.y.toFixed(2)} ${q.z.toFixed(2)}`).not.toBe(null);
  /** A point counted from the mast of the standing helicopter: along its nose, to its right. */
  const seen = (sock, q) => { const n = NOSE[sock], dx = q.x - PAD[0], dz = q.z - PAD[1]; return [dx * Math.cos(n) - dz * Math.sin(n), dx * Math.sin(n) + dz * Math.cos(n)]; };
  it('are people of the platform, each once', () => { expect(PEOPLE).toHaveLength(9); expect(new Set(PEOPLE).size).toBe(9); for (const id of PEOPLE) expect(CREW_PLATFORM.some((c) => c.id === id), id).toBe(true); });
  it('walk on floor, up and down the stair, at the pace of a walk', () => {
    // the small post is just wide enough for the one who holds the monitor, too narrow for the visitor
    for (const u of shares) { for (const back of [false, true]) { for (const i of [0, 1]) { const q = postAt(i, u, back); if (i && q.z > -5.5) expect(q.x > 17.4 && q.x < 17.8).toBe(true); else floor(q, 'post'); } floor(strayAt(u, back), 'stray'); for (const w of [0, 1, 2]) floor(wedgeAt(w, u, back), 'wedge'); } floor(fetchAt(u), 'fetch'); }
    for (const w of [0, 1, 2]) for (const i of [0, 1, 2]) for (const u of shares) for (const q of [leaveAt(w, i, u), enterAt(w, i, u)]) if (!q.inside && Math.abs(seen(w, q)[1]) > 1.85) floor(q, `passenger ${w} ${i}`);
    for (const p of [...PACE.out, ...PACE.in]) { expect(p).toBeGreaterThan(1.1); expect(p).toBeLessThan(1.85); }
  });
  it('keep out of each other’s way', () => {
    for (const w of [0, 1, 2]) for (const u of shares) for (const way of [leaveAt, enterAt]) { const at = [0, 1, 2].map((i) => way(w, i, u)).filter((q) => !q.inside); at.forEach((a, i) => at.slice(i + 1).forEach((b) => expect(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z), `${w} ${u}`).toBeGreaterThan(0.55))); }
  });
  it('never go to the tail, and use the door on the side of the stair', () => {
    for (const w of [0, 1, 2]) for (const u of shares) for (const q of [leaveAt(w, 0, u), leaveAt(w, 2, u), enterAt(w, 0, u), enterAt(w, 2, u), wedgeAt(w, u, false)]) {
      if (q.inside || q.y < DECK - 0.1) continue; const [a, r] = seen(w, q); expect(a > -2.4 || Math.hypot(a + 7.7, r) > 4, `${w} ${a.toFixed(1)} ${r.toFixed(1)}`).toBe(true); if (Math.abs(a) < 2) expect(r * SIDE[w]).toBeGreaterThan(-0.1);
    }
  });
  it('bend down to the loose thing, bring it to the roof, and stand at the monitors', () => {
    const half = fetchAt(0.5); expect(half).toMatchObject({ stoops: true, carries: true }); expect(Math.hypot(half.x - LOOSE[0], half.z - LOOSE[1])).toBeLessThan(1.4); const end = fetchAt(1); expect([end.x, end.y, end.z]).toEqual([HELPER[0], expect.closeTo(ROOF, 5), HELPER[2]]);
    const { monitor1, monitor2 } = infoOf('helideck_gear').anchors; [monitor1, monitor2].forEach((m, i) => expect(Math.hypot(AT_MONITOR[i][0] - m[0], AT_MONITOR[i][2] - m[2])).toBeLessThan(1)); expect(onDeck(strayAt(1))).toBe(true); expect(onDeck(postAt(0, 0))).toBe(false);
  });
  it('leave room for whoever works at the panel or at the valve', () => {
    const places = [0, 1].map((n) => beginAt('helideck', n)).map(({ x, y, z }) => [x - PLATFORM_AT[0], y, z - PLATFORM_AT[2]]); expect(HANDS.helideck.machines).toHaveLength(2);
    for (const u of shares) for (const q of [postAt(0, u), postAt(1, u), fetchAt(u), strayAt(u), ...[0, 1, 2].flatMap((w) => [leaveAt(w, 0, u), enterAt(w, 0, u), wedgeAt(w, u)])]) for (const [x, y, z] of places) if (Math.abs(q.y - y) < 1) expect(Math.hypot(q.x - x, q.z - z)).toBeGreaterThan(0.6);
  });
});

describe('the crane beside the deck', () => {
  it('works on that side, and swings away smoothly when it is told to rest', () => {
    let slew = 1.65, seenOver = 0; for (let t = 0; t < 40; t += 0.1) { const next = craneAt(slew, 1, t, 0.1); expect(Math.abs(next - slew)).toBeLessThanOrEqual(0.0200001); slew = next; if (slew < 1.4) seenOver += 1; } expect(seenOver).toBeGreaterThan(0);
    for (let t = 0; t < 12; t += 0.1) slew = craneAt(slew, 0, t, 0.1); const rest = slew; expect(rest).toBeGreaterThanOrEqual(2.349); for (let t = 0; t < 5; t += 0.1) slew = craneAt(slew, 0, t, 0.1); expect(slew).toBe(rest);
  });
});

describe('helideck on the screen', () => {
  const info = Object.fromEntries([...MODELS, FLYER].map((m) => [m, infoOf(m)])), scene = (m) => helideck.scene(v(m));
  it('has a place for every part of the exercise, and a camera', () => {
    expect(ON_PLATFORM).toEqual(expect.arrayContaining(MODELS)); for (const m of [...MODELS, FLYER]) expect(JSON.stringify(planOf('offshore')), m).toContain(`equipment/${m}.glb`); expect(HELIDECK_PARTS).toEqual(helideck.parts); expect(Object.keys(PART_AT).sort()).toEqual([...helideck.parts].sort()); expect(Object.keys(VIEWS).sort()).toEqual([...helideck.parts].sort());
    for (const [part, at] of Object.entries(PART_AT)) if (typeof at === 'string') { const [m, a] = at.split(':'); expect(Object.keys(info[m].anchors), part).toContain(a); }
  });
  it('moves only what the models have, and everything on the panel', () => {
    const moves = Object.keys(scene(make()).moves), known = new Set(MODELS.flatMap((m) => Object.keys(info[m].moves))); for (const n of moves) expect(known.has(n), n).toBe(true);
    for (const [n, m] of Object.entries(info.deck_panel.moves)) if (m.kind !== 'slide') expect(moves, n).toContain(n);
  });
  it('draws the deck from above, and says nothing about what has to be found', () => {
    const calm = deckOf(scene(make(READY))); expect(calm).toMatchObject({ red: false, foam: true, sock: 0, out: [null, null, null] }); expect(calm.heli).toMatchObject({ stands: false }); for (const q of [calm.heli]) { expect(q.x >= 0 && q.x <= VIEW.w && q.y >= 0 && q.y <= VIEW.h).toBe(true); }
    expect(deckOf(scene(make({ ...READY, crane: 1, loose: 1, stray: 1, strays: 1, post: 0 })))).toEqual(calm);
    const m = make({ ...STANDS, chocks: 1, wedge: 1, outs: 1, out: 0.5 }), s = deckOf(scene(m)); expect(s).toMatchObject({ wedges: true }); expect(s.heli).toMatchObject({ stands: true, far: false, size: 1 }); expect(s.out.some(Boolean)).toBe(true); expect(deckOf(scene(make({ red: 1 })))).toMatchObject({ red: true, heli: null });
  });
});
