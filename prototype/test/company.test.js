// What the crew does together (ROADMAP 1h.5e): two talk, a helper hands over a spanner, somebody stops on a round,
// somebody carries a box. All of it by rule, on the real floors and with the real people of the three places.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CREW, CREW_OFFSHORE, CREW_PLATFORM } from '../src/learn/crewCatalogue.js';
import { COMPANY, PASS, createCompany, crewThings, handsOnTool } from '../src/people/company.js';
import { actOf } from '../src/people/acts.js';
import { attend, release, stepHeed } from '../src/people/heed.js';
import { createTraffic, drillString, routePoint } from '../src/nav/traffic.js';
import { decodeNavGrid, floorAt } from '../src/nav/navGrid.js';
import { overlap, PERSON } from '../src/nav/bodies.js';
import { THINGS, thingBody } from '../src/hands/loads.js';
import { PLATFORM_AT } from '../src/scene/offshore/layout.js';

const grid = (f) => { const b = readFileSync(new URL('../public/assets3d/' + f, import.meta.url)); return decodeNavGrid(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };
const moved = (g, [x, , z]) => { g.minX += x; g.minZ += z; return g; };
const LEVELS = {
  site: { nav: grid('models/site_nav.bin'), crew: CREW, at: [0, 0, 0], extra: [drillString(7)] },
  jackup: { nav: grid('offshore/jackup_nav.bin'), crew: CREW_OFFSHORE, at: [0, 0, 0], extra: [drillString(7)] },
  platform: { nav: moved(grid('offshore/platform_nav.bin'), PLATFORM_AT), crew: CREW_PLATFORM, at: PLATFORM_AT, extra: [] },
};
const NAMES = Object.keys(LEVELS), DT = 1 / 15;
const figures = (list) => list.map((c, i) => ({ id: c.id, role: c.role, anim: c.anim, home: c.anim, act: c.act || null, route: c.route || null, dist: i * 3.1, stride: i * 3.1, go: 0, pos: { x: c.place ? c.place[0] : 0, y: c.place ? c.place[1] : 0, z: c.place ? c.place[2] : 0 }, yaw: c.yaw || 0 }));
function world(name) {
  const L = LEVELS[name], { nav } = L, people = figures(L.crew), traffic = createTraffic({ grid: nav, people, origin: [L.at[0], L.at[2]], things: L.extra });
  const things = crewThings(name, L.at), company = createCompany({ plan: COMPANY[name], people, bodies: traffic.bodies, origin: [L.at[0], L.at[2]], things, floor: (x, z, y) => floorAt(nav, x, z, y) });
  const run = (seconds, each = () => {}) => { for (let t = 0; t < seconds; t += DT) { company.step(DT); traffic.step(DT); company.settle(); for (const d of things) if (d.up) traffic.bodies.drop('load-' + d.id); else traffic.bodies.put('load-' + d.id, thingBody(d)); each(t); } };
  run(DT);
  return { nav, people, traffic, things, company, run, of: (id) => people.find((p) => p.id === id), at: L.at };
}
const angle = (a) => Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));

describe('the plan', () => {
  it.each(NAMES)('%s: everybody is there, nobody has two jobs', (name) => {
    const plan = COMPANY[name], ids = [...plan.talks.flatMap((d) => [d.a, d.b]), ...plan.passes.flatMap((d) => [d.a, d.b]), ...plan.rounds.flatMap((r) => [r.who, ...r.stops.filter((s) => s.with).map((s) => s.with)])], crew = LEVELS[name].crew;
    for (const id of ids) expect(crew.some((c) => c.id === id), id).toBe(true);
    expect(new Set(ids).size).toBe(ids.length);
    for (const r of plan.rounds) expect(crew.find((c) => c.id === r.who).route, r.who).toBeTruthy();
    expect(plan.things.map((d) => d.id).filter((id) => THINGS[name].some((t) => t.id === id))).toEqual([]);
  });
  it.each(NAMES)('%s: who talks or works together stands close by, on the floor and not inside each other', (name) => {
    const { nav, of, at, things } = world(name);
    for (const { a, b } of [...COMPANY[name].talks, ...COMPANY[name].passes]) {
      const p = of(a), q = of(b), far = Math.hypot(p.pos.x - q.pos.x, p.pos.z - q.pos.z);
      expect(far, a).toBeGreaterThan(0.6);
      expect(far, a).toBeLessThan(1.5);
      for (const r of [p, q]) if (r.act !== 'desk') expect(floorAt(nav, r.pos.x + at[0], r.pos.z + at[2], r.pos.y, 0.1, 0.1), r.id).not.toBe(null);
    }
    for (const d of COMPANY[name].passes) { const b = of(d.b), box = things.find((t) => t.id === d.box), l = Math.hypot(box.at[0] - at[0] - b.pos.x, box.at[2] - at[2] - b.pos.z); expect(l).toBeGreaterThan(0.45); expect(l).toBeLessThan(1.1); expect(overlap(thingBody(box), b.pos.x + at[0], b.pos.z + at[2], PERSON.r - 0.02)).toBe(null); }
  });
  it.each(NAMES)('%s: a stop lies on the round', (name) => {
    for (const r of COMPANY[name].rounds) {
      const { route } = LEVELS[name].crew.find((c) => c.id === r.who), { length } = routePoint(route, 0);
      for (const s of r.stops) { let near = Infinity; for (let l = 0; l < length; l += 0.05) { const q = routePoint(route, l); near = Math.min(near, Math.hypot(q.x - s.at[0], q.z - s.at[1])); } expect(near, r.who).toBeLessThan(0.4); }
    }
  });
});

describe('two who talk', () => {
  it.each(NAMES)('%s: they turn to each other, take turns and go back to work', (name) => {
    const w = world(name), [d] = COMPANY[name].talks, a = w.of(d.a), b = w.of(d.b), was = [a.yaw, b.yaw], said = { a: 0, b: 0, both: 0 }, seen = new Set();
    w.run(140, () => {
      seen.add(a.duty ? 'talk' : 'work');
      if (!a.duty) return;
      if (a.duty.speaks) said.a += DT;
      if (b.duty.speaks) said.b += DT;
      if (a.duty.speaks && b.duty.speaks) said.both += DT;
    });
    expect([...seen].sort()).toEqual(['talk', 'work']);
    expect(said.a).toBeGreaterThan(5);
    expect(said.b).toBeGreaterThan(5);
    expect(said.both).toBe(0);
    let done = false;
    w.run(80, () => { if (!a.duty && a.yaw === was[0] && b.yaw === was[1]) done = true; });
    expect(done).toBe(true);
  });
  it('they look into each other\'s faces', () => {
    const w = world('site'), a = w.of('crew-shaker'), b = w.of('crew-mud-engineer');
    let checked = 0;
    w.run(120, () => {
      if (!a.duty || w.company.pairs[0].t < 4) return;
      checked += 1;
      expect(angle(a.yaw - Math.atan2(b.pos.x - a.pos.x, b.pos.z - a.pos.z))).toBeLessThan(0.06);
      const act = actOf(a, w.company.pairs[0].t, 0.3, [a.pos.x, a.pos.y, a.pos.z], a.yaw, null, 1);
      expect(Math.hypot(act.look[0] - b.pos.x, act.look[2] - b.pos.z)).toBeLessThan(0.01);
      expect(act.talk).toBe(a.duty.speaks);
    });
    expect(checked).toBeGreaterThan(50);
  });
});

describe('the spanner', () => {
  it('both hands are on one shaft, and nobody has to jump', () => {
    const [give, take] = handsOnTool([0, 0, 0], [1.2, 0, 0.3]);
    const n = (h) => [h.thumb[1] * h.dir[2] - h.thumb[2] * h.dir[1], h.thumb[2] * h.dir[0] - h.thumb[0] * h.dir[2], h.thumb[0] * h.dir[1] - h.thumb[1] * h.dir[0]], grip = (h) => h.at.map((v, i) => v + h.dir[i] * 0.085 + n(h)[i] * 0.03);
    const [p, q] = [grip(give), grip(take)], along = q.map((v, i) => v - p[i]);
    expect(Math.hypot(...along)).toBeCloseTo(0.2, 6);
    along.forEach((v, i) => expect(v / 0.2).toBeCloseTo(give.thumb[i], 6));
    for (const h of [give, take]) { expect(Math.hypot(...h.dir)).toBeCloseTo(1, 6); expect(h.dir[0] * h.thumb[0] + h.dir[1] * h.thumb[1] + h.dir[2] * h.thumb[2]).toBeCloseTo(0, 6); }
    expect(give.dir[0]).toBeGreaterThan(0); // the fingers of each point to the other
    expect(take.dir[0]).toBeLessThan(0);
  });
  it.each(NAMES)('%s: there is always one spanner, it goes to the helper and comes back', (name) => {
    const w = world(name), [d] = COMPANY[name].passes, a = w.of(d.a), b = w.of(d.b), who = [];
    const tools = (p, t) => (actOf(p, t, 0.4, [p.pos.x, p.pos.y, p.pos.z], p.yaw, null, 1).tools || []).filter((x) => x === 'wrench').length;
    w.run((d.work + 13) * 2, (t) => { const n = [tools(a, t), tools(b, t)]; expect(n[0] + n[1]).toBeLessThan(2); const h = n[0] ? 'a' : n[1] ? 'b' : 'box'; if (who[who.length - 1] !== h) who.push(h); });
    expect(who.slice(0, 5).join()).toBe('a,b,box,b,a');
  });
  it('a hand-over takes a little time, not the whole shift', () => { const s = Object.values(PASS).reduce((x, y) => x + y, 0); expect(s).toBeGreaterThan(8); expect(s).toBeLessThan(15); });
});

describe('on a round', () => {
  it.each(NAMES)('%s: everybody gets to every stop and on again', (name) => {
    const w = world(name), done = new Map(w.company.rounds.map((r) => [r.p.id, new Set()])), last = new Map(w.company.rounds.map((r) => [r.p.id, r.p.dist]));
    w.run(300, () => { for (const r of w.company.rounds) if (r.stay && r.stay.now) done.get(r.p.id).add(r.stops.indexOf(r.stay.stop)); });
    for (const r of w.company.rounds) { expect(done.get(r.p.id).size, r.p.id).toBe(r.stops.length); expect(r.p.dist - last.get(r.p.id), r.p.id).toBeGreaterThan(60); }
  });
  it.each(NAMES)('%s: nobody leaves the floor, jumps or stands in somebody else', (name) => {
    const w = world(name), walkers = w.company.rounds.map((r) => r.p), was = new Map(walkers.map((p) => [p.id, { ...p.pos }]));
    w.run(240, () => {
      for (const p of walkers) {
        const q = was.get(p.id);
        expect(Math.hypot(p.pos.x - q.x, p.pos.z - q.z), p.id).toBeLessThan(0.16);
        expect(floorAt(w.nav, p.pos.x + w.at[0], p.pos.z + w.at[2], p.pos.y, 0.1, 0.1), p.id).not.toBe(null);
        const hit = w.traffic.bodies.hit(p.pos.x + w.at[0], p.pos.y, p.pos.z + w.at[2], PERSON.r - 0.12, PERSON.h, p.id);
        expect(hit && hit.id, p.id).toBe(null);
        Object.assign(q, p.pos);
      }
    });
  });
  it('the box goes from one end of the deck to the other and back, in somebody\'s hands', () => {
    const w = world('jackup'), box = w.things.find((d) => d.id === 'deck-box'), p = w.of('of-crew-deck-2'), places = [];
    let was = [...box.at];
    w.run(420, () => {
      const step = Math.hypot(...box.at.map((v, i) => v - was[i]));
      expect(step).toBeLessThan(0.3); // it never jumps
      if (step > 1e-6) expect(Math.hypot(box.at[0] - p.pos.x, box.at[2] - p.pos.z)).toBeLessThan(0.9);
      was = [...box.at];
      if (!box.up && !(p.duty && p.duty.busy)) { const key = Math.round(box.at[0]); if (places[places.length - 1] !== key) places.push(key); }
    });
    expect(places.slice(0, 3)).toEqual([38, 55, 38]);
  });
  it.each(NAMES)('%s: no stop is walked past, however the metres fall', (name) => {
    for (const shift of [0, 0.02, 0.05, 0.1, 0.33]) {
      const w = world(name), count = new Map(w.company.rounds.map((r) => [r, 0])), was = new Map();
      for (const r of w.company.rounds) { r.p.dist += shift; r.passed = r.p.dist; was.set(r, r.p.dist); }
      w.run(260, () => { for (const r of w.company.rounds) { if (r.stay && !r.seen) count.set(r, count.get(r) + 1); r.seen = !!r.stay; } });
      for (const [r, n] of count) expect(n, r.p.id + ' ' + shift).toBeGreaterThanOrEqual(Math.floor((r.p.dist - was.get(r)) / r.length) * r.stops.length);
    }
  });
  it('the electrician puts the toolbox down while looking at something and takes it along again', () => {
    const w = world('site'), box = w.things.find((d) => d.id === 'crew-kit'), p = w.of('crew-patrol');
    let stood = 0, inspects = 0, carried = 0;
    w.run(160, () => { if (box.up) carried += DT; else stood += DT; if (p.duty && p.duty.kind === 'act') { inspects += DT; expect(box.up).toBe(false); expect(box.at[1]).toBeCloseTo(0, 5); } });
    expect(inspects).toBeGreaterThan(10);
    expect(stood).toBeGreaterThan(inspects);
    expect(carried).toBeGreaterThan(60);
  });
  it('what is carried is in the hands of the figure', () => {
    const w = world('jackup'), box = w.things.find((d) => d.id === 'deck-box'), p = w.of('of-crew-deck-2');
    let checked = 0;
    w.run(200, (t) => {
      if (!p.hold || p.go < 0.5) return;
      const act = actOf(p, t, 0.1, [p.pos.x, p.pos.y, p.pos.z], p.yaw, null, 1);
      expect(act.pose).toBe('loadBoth');
      for (const h of act.hands) { const l = Math.hypot(h.at[0] - box.at[0], h.at[1] - box.at[1] - 0.17, h.at[2] - box.at[2]); expect(l).toBeGreaterThan(0.12); expect(l).toBeLessThan(0.42); }
      checked += 1;
    });
    expect(checked).toBeGreaterThan(100);
  });
});

describe('the player comes first', () => {
  it('whoever is spoken to in the middle of a talk goes back to the own work afterwards', () => {
    const w = world('site'), a = w.of('crew-shaker'), b = w.of('crew-mud-engineer'), home = CREW.find((c) => c.id === a.id).yaw;
    let t = 0;
    while (!(a.duty && w.company.pairs[0].t > 4) && (t += 1) < 100) w.run(0.5);
    expect(angle(a.yaw - home)).toBeGreaterThan(0.3);
    attend(a);
    w.run(3, () => stepHeed(a, DT, 0.7, true));
    expect(a.duty).toBe(null);
    expect(b.duty).toBe(null);
    expect(b.yaw).toBeCloseTo(CREW.find((c) => c.id === b.id).yaw, 5);
    expect(actOf(a, 1, 0.2, [0, 0, 0], 0).talk).toBe(true);
    release(a);
    w.run(3, () => stepHeed(a, DT));
    expect(a.heed).toBe(null);
    expect(a.yaw).toBeCloseTo(home, 5);
  });
  it('somebody who carries a box keeps it while speaking, and carries on', () => {
    const w = world('jackup'), p = w.of('of-crew-deck-2'), box = w.things.find((d) => d.id === 'deck-box');
    let t = 0;
    while (!(p.hold && p.go > 0.8) && (t += 1) < 500) w.run(0.2);
    attend(p);
    const at = { ...p.pos };
    w.run(5, () => stepHeed(p, DT, 1, true));
    expect(Math.hypot(p.pos.x - at.x, p.pos.z - at.z)).toBeLessThan(0.1);
    expect(box.up).toBe(true);
    expect(actOf(p, 1, 0.2, [0, 0, 0], 0)).toMatchObject({ pose: 'loadBoth', talk: true });
    release(p);
    w.run(4, () => stepHeed(p, DT));
    expect(Math.hypot(p.pos.x - at.x, p.pos.z - at.z)).toBeGreaterThan(2);
  });
});

describe('who stands where a machine moves', () => {
  it('steps back, looks at it, and goes on with the work afterwards', () => {
    const w = world('site'), { asides } = w.company, before = asides.map(({ p }) => [p.pos.x, p.pos.z, p.yaw]);
    w.run(5);
    asides.forEach(({ p }, i) => expect([p.pos.x, p.pos.z, p.yaw]).toEqual(before[i]));
    w.company.standClear(true);
    let steps = 0;
    const last = asides.map(({ p }) => [p.pos.x, p.pos.z]);
    const walkers = () => asides.forEach(({ p }, i) => {
      const s = Math.hypot(p.pos.x - last[i][0], p.pos.z - last[i][1]);
      expect(s).toBeLessThan(1.05 * DT); // nobody jumps
      if (s > 0.9 * DT) { steps += 1; expect(p.anim).toBe('walk'); }
      expect(floorAt(w.nav, p.pos.x, p.pos.z, 7), p.id).not.toBe(null);
      last[i] = [p.pos.x, p.pos.z];
      const b = w.traffic.bodies.get(p.id);
      expect(Math.hypot(b.x - p.pos.x, b.z - p.pos.z)).toBeLessThan(1e-9);
    });
    w.run(9, walkers);
    expect(steps).toBeGreaterThan(50);
    for (const { p, look } of asides) {
      expect(Math.hypot(p.pos.x, p.pos.z), p.id).toBeGreaterThan(3.5); // from the middle of the rotary table
      expect(angle(p.yaw - Math.atan2(look[0] - p.pos.x, look[2] - p.pos.z))).toBeLessThan(0.05);
      expect(p.duty.kind).toBe('watch');
    }
    expect(Math.hypot(asides[0].p.pos.x - asides[1].p.pos.x, asides[0].p.pos.z - asides[1].p.pos.z)).toBeGreaterThan(1);
    w.company.standClear(false);
    w.run(1.7, walkers);
    w.company.standClear(true); // turned around half way
    w.run(6, walkers);
    for (const { p } of asides) expect(Math.hypot(p.pos.x, p.pos.z)).toBeGreaterThan(3.5);
    w.company.standClear(false);
    w.run(10, walkers);
    asides.forEach(({ p }, i) => { expect([p.pos.x, p.pos.z]).toEqual(before[i].slice(0, 2)); expect(angle(p.yaw - before[i][2])).toBeLessThan(0.04); expect(p.anim).toBe(p.home); expect(p.duty).toBe(null); });
  });
  it('waits while the player speaks to them or stands in the way', () => {
    const w = world('site'), [A] = w.company.asides, { p } = A, eye = [p.pos.x + 1, 8.6, p.pos.z + 1];
    attend(p, eye);
    w.company.standClear(true);
    w.run(3);
    expect(A.at).toBe(0);
    release(p);
    for (let k = 0; k < 60 && p.heed; k++) stepHeed(p, DT);
    w.traffic.bodies.put('somebody', { kind: 'person', x: 1.15, y: 7, z: 2.3, r: PERSON.r, h: PERSON.h });
    w.run(6);
    expect(A.at).toBeGreaterThan(0);
    expect(A.at).toBeLessThan(1);
    w.traffic.bodies.drop('somebody');
    w.run(8);
    expect(A.at).toBe(A.length);
  });
});
