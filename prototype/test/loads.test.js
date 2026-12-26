// Lifting, carrying and putting down, and talking to the crew (ROADMAP 1h.5). The pictures are looked at in the browser.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { KINDS, NEAR, LIFT, THINGS, besideThing, bothHands, carriedAt, carryHands, createCarrying, put, sendHome, spotFor, stepCarrying, take, thingBody, thingNear, thingsOf, personNear } from '../src/hands/loads.js';
import { decodeNavGrid, floorAt } from '../src/nav/navGrid.js';
import { PERSON, createBodies, overlap } from '../src/nav/bodies.js';
import { WALK, createWalker, stepWalker } from '../src/nav/walker.js';
import { createTraffic } from '../src/nav/traffic.js';
import { doorsOf, seenFrom } from '../src/nav/doors.js';
import { ONSHORE_PLACE } from '../src/nav/cameraDirector.js';
import { PLACES as SEA } from '../src/scene/offshore/index.js';
import { PLATFORM_AT } from '../src/scene/offshore/layout.js';
import { CREW, CREW_OFFSHORE, CREW_PLATFORM, ROLES } from '../src/learn/crewCatalogue.js';
import { textFaults } from '../src/learn/hotspots.js';
import { unspeakable } from '../src/learn/speakable.js';
import { actOf } from '../src/people/acts.js';
import { attend, check, dismiss, release, stepHeed } from '../src/people/heed.js';
import { PEOPLE } from '../src/core/loadPlan.js';
import { readPeople } from '../src/people/model.js';
import { createMotion, createRig, placeOf, solve, stepMotion } from '../src/people/motion.js';
import { LANGS, raw } from '../src/i18n/i18n.js';

const bytes = (f) => { const b = readFileSync(new URL('../public/assets3d/' + f, import.meta.url)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
const point = (p) => [p.x, p.y || 0, p.z];
const less = (p) => [p[0] - PLATFORM_AT[0], p[1], p[2] - PLATFORM_AT[2]];
const PLACE = {
  site: { nav: decodeNavGrid(bytes('models/site_nav.bin')), crew: CREW, start: point(ONSHORE_PLACE.startWalk) },
  jackup: { nav: decodeNavGrid(bytes('offshore/jackup_nav.bin')), crew: CREW_OFFSHORE, start: point(SEA.rig[0].startWalk) },
  platform: { nav: decodeNavGrid(bytes('offshore/platform_nav.bin')), crew: CREW_PLATFORM, start: less(point(SEA.platform[0].startWalk)) },
};
const CARRIED = Object.keys(KINDS).filter((k) => !KINDS[k].stays);
const things = Object.keys(THINGS).flatMap((place) => thingsOf(place).map((d) => [d.id, place]));
const fresh = (place, id) => thingsOf(place).find((d) => d.id === id);
const personOf = (place, id) => { const c = PLACE[place].crew.find((q) => q.id === id); return c && { id: c.id, pos: { x: c.place[0], y: c.place[1], z: c.place[2] } }; };

/** Every cell that can be reached on foot from a point, as [x, y, z] by key; shut: without going through a door. */
const reached = {};
function flood(place, shut = false) {
  if (reached[place + shut]) return reached[place + shut];
  const doors = shut ? doorsOf(place) : [], wall = (x, y, z) => doors.some((d) => { const [a, b] = seenFrom(d, x, z); return Math.abs(y - d.hinge[1]) < 1 && a > -0.3 && a < d.leaf + 0.3 && Math.abs(b) < 0.35; });
  const { nav, start } = PLACE[place], step = 0.3, key = (x, y, z) => Math.round(x / step) + ',' + Math.round(y / 0.5) + ',' + Math.round(z / step), seen = new Map();
  const y0 = floorAt(nav, start[0], start[2], start[1], 1, 1), open = [[start[0], y0, start[2]]];
  expect(y0, place).not.toBeNull();
  while (open.length) {
    const [x, y, z] = open.pop();
    for (const [dx, dz] of [[step, 0], [-step, 0], [0, step], [0, -step]]) {
      let h = y;
      for (let k = 1; k <= 3 && h !== null; k++) h = floorAt(nav, x + (dx * k) / 3, z + (dz * k) / 3, h);
      if (h === null || wall(x + dx, h, z + dz) || seen.has(key(x + dx, h, z + dz))) continue;
      seen.set(key(x + dx, h, z + dz), [x + dx, h, z + dz]);
      open.push([x + dx, h, z + dz]);
    }
  }
  return (reached[place + shut] = [...seen.values()]);
}
const near = (list, p, r) => list.filter((q) => Math.abs(q[1] - p[1]) < 0.4 && Math.hypot(q[0] - p[0], q[2] - p[2]) < r);

describe.each(things)('%s', (id, place) => {
  const { nav, crew } = PLACE[place];
  it('stands level on the floor, in nobody’s way', () => {
    const d = fresh(place, id), b = thingBody(d);
    for (const [i, j] of [[0, 0], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const c = Math.cos(d.yaw), s = Math.sin(d.yaw), p = i * b.hx, q = j * b.hz, y = floorAt(nav, d.at[0] + p * c + q * s, d.at[2] - p * s + q * c, d.at[1], 0.3, 0.3);
      expect(y, [i, j].join()).not.toBeNull();
      expect(Math.abs(y - d.at[1])).toBeLessThan(0.05);
    }
    for (const c of crew) if (c.place && Math.abs(c.place[1] - d.at[1]) < 1) expect(overlap(b, c.place[0], c.place[2], PERSON.r), c.id).toBeNull();
    for (const c of crew) if (c.route) c.route.forEach((a, i) => { const e = c.route[(i + 1) % c.route.length]; for (let k = 0; k <= 20; k++) expect(overlap(b, a[0] + ((e[0] - a[0]) * k) / 20, a[1] + ((e[1] - a[1]) * k) / 20, 0.05) && d.at[1] < 1, c.id).toBeFalsy(); });
    for (const o of thingsOf(place)) if (o.id !== id) expect(Math.hypot(o.at[0] - d.at[0], o.at[2] - d.at[2])).toBeGreaterThan(1);
  });
  it('can be fetched on foot and brought to somebody who works there', () => {
    const d = fresh(place, id), who = personOf(place, d.who), ways = flood(place);
    expect(who, d.who).toBeTruthy();
    const from = near(ways, d.at, 1.2), to = near(ways, [who.pos.x, who.pos.y, who.pos.z], NEAR.give - 0.3);
    expect(from.length).toBeGreaterThan(3);
    expect(to.length).toBeGreaterThan(3);
    // from somewhere there one sees it, stands clear of it and reaches it
    const w = { x: from[0][0], y: from[0][1], z: from[0][2] };
    w.yaw = Math.atan2(-(d.at[0] - w.x), -(d.at[2] - w.z));
    expect(thingNear([d], w)).toBe(d);
    const feet = besideThing(d, w);
    expect(overlap(thingBody(d), feet[0], feet[2], PERSON.r)).toBeNull();
    expect(Math.hypot(feet[0] - d.at[0], feet[2] - d.at[2])).toBeLessThan(0.75);
    // in front of the person there is room for it
    const bodies = createBodies();
    for (const c of crew) if (c.place) bodies.put(c.id, { kind: 'person', x: c.place[0], y: c.place[1], z: c.place[2], r: PERSON.r, h: PERSON.h });
    const spots = to.map((q) => { const v = { x: q[0], y: q[1], z: q[2], yaw: Math.atan2(-(who.pos.x - q[0]), -(who.pos.z - q[2])) }; return bodies.hit(v.x, v.y, v.z) ? null : personNear([who], v, NEAR.give, 1.1) && spotFor(d, v, nav, (x, y, z, r, h) => !bodies.hit(x, y, z, r, h)); });
    expect(spots.filter(Boolean).length).toBeGreaterThan(2);
  });
  it('is never carried through a door when it takes both hands', () => {
    const d = fresh(place, id), who = personOf(place, d.who);
    if (!bothHands(d)) return;
    const ways = flood(place, true); // a door needs a hand
    expect(near(ways, d.at, 1.2).length).toBeGreaterThan(3);
    expect(near(ways, [who.pos.x, who.pos.y, who.pos.z], NEAR.give - 0.3).length).toBeGreaterThan(3);
  });
});

describe('taking, carrying, putting down', () => {
  const flatFloor = PLACE.site.nav, w = { x: 0, y: 0, z: 28.5, yaw: 0.4 };
  const person = { x: w.x, y: 0, z: w.z, yaw: w.yaw + Math.PI, size: 1 };
  const inFront = (d) => Object.assign(d, { at: [w.x - Math.sin(w.yaw) * 0.48, 0, w.z - Math.cos(w.yaw) * 0.48], yaw: w.yaw + (bothHands(d) ? Math.PI : Math.PI / 2) });
  const of = (kind) => thingsOf('site').find((d) => d.kind === kind);

  it.each(CARRIED.flatMap((k) => [[k, 60], [k, 4]]))('%s at %i pictures a second', (kind, fps) => {
    const S = createCarrying(), d = inFront(of(kind)), start = [...d.at], dt = 1 / fps, events = [];
    expect(take(S, d)).toBe(true);
    expect(take(S, d)).toBe(false);
    let last = [...d.at];
    for (let t = 0; t < 2.5; t += dt) {
      const out = stepCarrying(S, dt, person);
      if (out && out.event) events.push(out.event);
      expect(d.at[1]).toBeGreaterThanOrEqual(-1e-6);
      expect(Math.hypot(...d.at.map((v, i) => v - last[i]))).toBeLessThan(3.2 * dt + 0.001);
      last = [...d.at];
    }
    expect(events).toEqual(['took', 'done']);
    expect(S.held).toBe(d);
    expect(d.at[1]).toBeGreaterThan(0.25);
    expect(start[1]).toBe(0);
    const spot = spotFor(d, w, flatFloor);
    expect(spot).not.toBeNull();
    expect(put(S, spot)).toBe(true);
    for (let t = 0; t < 2.5; t += dt) { const out = stepCarrying(S, dt, person); if (out && out.event) events.push(out.event); expect(d.at[1]).toBeGreaterThanOrEqual(-1e-6); }
    expect(events).toEqual(['took', 'done', 'put', 'done']);
    expect(S.held).toBeNull();
    expect(d.at).toEqual(spot.at);
    expect(overlap(thingBody(d), w.x, w.z, PERSON.r - 0.02)).toBeNull();
  });
  it('the hands stay on it from the floor to the hip', () => {
    const file = (() => { const p = inflateSync(readFileSync(new URL('../public/assets3d/' + PEOPLE[0], import.meta.url))); return readPeople(p.buffer.slice(p.byteOffset, p.byteOffset + p.byteLength)); })();
    for (const kind of CARRIED) {
      const S = createCarrying(), d = inFront(of(kind)), m = createMotion(createRig(file.jointsOf('player')), { x: w.x, y: 0, z: w.z, yaw: person.yaw, seed: 0.3 }), me = { ...person, size: m.rig.height / 1.63 };
      const step = (act) => { stepMotion(m, 1 / 60, { pose: act.pose, hands: act.hands, stoop: true, bend: act.bend, x: w.x, y: 0, z: w.z, yaw: person.yaw, quick: 7 }); solve(m); };
      const off = (hands) => hands.map((h, i) => (h ? Math.hypot(...placeOf(m, i ? 'handR' : 'handL').map((v, k) => v - h.at[k])) : 0));
      for (let i = 0; i < 40; i++) step({ pose: 'idle', hands: null });
      take(S, d);
      const far = [];
      for (let out; (out = stepCarrying(S, 1 / 60, me));) { step({ pose: out.k > 0.5 ? 'lift' : bothHands(d) ? 'loadBoth' : 'load', hands: out.hands, bend: out.bend }); if (S.held) far.push(Math.max(...off(out.hands))); }
      expect(Math.max(...far), kind + ' while it is lifted').toBeLessThan(0.04);
      // and down again, where the player would put it
      const low = [], spot = spotFor(d, w, flatFloor);
      put(S, spot);
      for (let out; (out = stepCarrying(S, 1 / 60, me));) { step({ pose: out.k > 0.5 ? 'lift' : bothHands(d) ? 'loadBoth' : 'load', hands: out.hands, bend: out.bend }); if (S.held) low.push(Math.max(...off(out.hands))); }
      expect(Math.max(...low), kind + ' while it is put down').toBeLessThan(0.06);
      // carried: the thing follows the figure, the hands follow the thing
      const s = Math.sin(me.yaw), c = Math.cos(me.yaw), hands = carryHands(d, 0).map((h) => h && { ...h, at: [w.x + (h.at[0] * c + h.at[2] * s) * me.size, h.at[1] * me.size, w.z + (-h.at[0] * s + h.at[2] * c) * me.size], dir: [h.dir[0] * c + h.dir[2] * s, h.dir[1], -h.dir[0] * s + h.dir[2] * c], thumb: [h.thumb[0] * c + h.thumb[2] * s, h.thumb[1], -h.thumb[0] * s + h.thumb[2] * c] });
      for (let i = 0; i < 60; i++) step({ pose: bothHands(d) ? 'loadBoth' : 'load', hands });
      expect(Math.max(...off(hands)), kind + ' while it is carried').toBeLessThan(0.03);
    }
  });
  it('is not carried through the legs or the floor, whichever way one looks', () => {
    for (const kind of CARRIED) for (let yaw = 0; yaw < 6.3; yaw += 0.7) for (let step = 0; step < 3; step += 0.2) {
      const d = of(kind), now = carriedAt(d, { x: 0, y: 0, z: 0, yaw, size: 1 }, step), b = thingBody({ ...d, ...now });
      expect(now.at[1], kind).toBeGreaterThan(0.2);
      expect(overlap(b, 0, 0, 0.155), kind).toBeNull();
    }
  });
  it('goes back where it stood when nobody holds it any more', () => {
    const S = createCarrying(), d = of('bucket');
    S.held = d;
    d.at = [1, 2, 3];
    sendHome(S, d);
    expect([S.held, d.at]).toEqual([null, d.home]);
  });
  it('nobody runs with it; without it walking is as before', () => {
    const way = (load, run) => { const p = createWalker(0, 0, 28.5, 0); if (load) p.load = true; for (let i = 0; i < 60; i++) stepWalker(p, { forward: 0, right: -1, run }, PLACE.site.nav, 1 / 60); return p.stride; };
    expect(way(true, true)).toBeCloseTo(way(true, false), 6);
    expect(way(true, false) / way(false, false)).toBeCloseTo(WALK.laden, 2);
    expect(way(false, true)).toBeGreaterThan(way(false, false) * 1.5);
  });
});

describe('talking to the crew', () => {
  const figure = (over = {}) => ({ id: 'a', role: 'mechanic', act: 'wrench', home: 'work', anim: 'work', yaw: 1, go: 0, pos: { x: 0, y: 0, z: 0 }, ...over });
  it('stops, turns round, speaks, looks at what was brought and goes back to work', () => {
    const p = figure();
    attend(p);
    for (let i = 0; i < 90; i++) stepHeed(p, 1 / 60, -2, i < 45);
    expect(Math.abs(p.yaw + 2)).toBeLessThan(0.15);
    p.heed.speaks = true;
    const eye = [1, 1.7, 1], act = actOf(p, 3, 0.2, [0, 0, 0], p.yaw, eye);
    expect([act.pose, act.talk, act.look, act.tools]).toEqual(['talk', true, eye, ['wrench']]);
    check(p, 0.5, 2);
    for (let i = 0; i < 60; i++) stepHeed(p, 1 / 60);
    expect(actOf(p, 4, 0.2, [0, 0, 0], p.yaw, eye).pose).toBe('squat');
    for (let i = 0; i < 240; i++) stepHeed(p, 1 / 60);
    expect([p.heed, p.yaw]).toEqual([null, 1]);
    expect(actOf(p, 4, 0.2, [0, 0, 0], p.yaw).pose).toBe('work');
  });
  it('who sits at a desk stays seated, and a lesson gets its people back at once', () => {
    const p = figure({ act: 'desk' });
    attend(p);
    for (let i = 0; i < 60; i++) stepHeed(p, 1 / 60, -2, true);
    expect(p.yaw).toBe(1);
    const act = actOf(p, 3, 0.2, [0, 0, 0], 1, [1, 1.7, 1]);
    expect([act.pose, act.seat > 0.4, act.talk]).toEqual(['sit', true, true]);
    const q = figure();
    attend(q);
    stepHeed(q, 0.5, -2, true);
    dismiss(q);
    expect([q.heed, q.yaw]).toEqual([null, 1]);
  });
  it('somebody on a round waits and then walks on', () => {
    const c = CREW.find((k) => k.route), p = { ...figure({ id: c.id, route: c.route, act: null, anim: 'walk', home: 'walk' }), dist: 0, stride: 0, pos: { x: 0, y: 0, z: 0 } }, T = createTraffic({ grid: PLACE.site.nav, people: [p] });
    for (let i = 0; i < 60; i++) T.step(1 / 60);
    expect(p.go).toBeGreaterThan(0.8);
    attend(p);
    for (let i = 0; i < 30; i++) T.step(1 / 60);
    const at = { ...p.pos };
    for (let i = 0; i < 120; i++) { T.step(1 / 60); stepHeed(p, 1 / 60, 0.3, true); }
    expect([p.go, p.pos]).toEqual([0, at]);
    release(p);
    expect(p.heed).toBeNull();
    for (let i = 0; i < 90; i++) T.step(1 / 60);
    expect(Math.hypot(p.pos.x - at.x, p.pos.z - at.z)).toBeGreaterThan(0.8);
  });
  it('one speaks to somebody in front, not behind one’s back or a floor above', () => {
    const list = [{ id: 'a', pos: { x: 0, y: 0, z: -1.5 } }, { id: 'b', pos: { x: 0.3, y: 0, z: 1.2 } }], w = { x: 0, y: 0, z: 0, yaw: 0 };
    expect(personNear(list, w).id).toBe('a');
    expect(personNear(list, { ...w, yaw: Math.PI }).id).toBe('b');
    expect(personNear(list, { ...w, y: 3 })).toBeNull();
    expect(personNear(list, { ...w, yaw: Math.PI / 2 })).toBeNull();
  });
});

describe.each(LANGS.map((l) => l.id))('texts (%s)', (lang) => {
  const T = raw('talk', lang), sentences = (text) => text.split(/(?<=[.!?])\s+/);
  it('there is one for every role, thing and errand, and nothing else', () => {
    expect(Object.keys(T.say).sort()).toEqual(Object.keys(ROLES).sort());
    expect(Object.keys(T.errand).sort()).toEqual(things.map(([id]) => id).sort());
    for (const part of [T.take, T.what]) expect(Object.keys(part).sort()).toEqual(CARRIED.sort());
  });
  it('can be read aloud: whole short sentences without digits', () => {
    const lines = [...Object.entries(T.say).flatMap(([k, v]) => v.map((x) => [k, x])), ...Object.entries(T.errand).flatMap(([k, v]) => Object.values(v).map((x) => [k, x]))];
    for (const [k, line] of lines) {
      expect(textFaults(line, lang), k).toEqual([]);
      expect(unspeakable(line, lang), k + ': ' + line).toBe(false);
      for (const s of sentences(line)) { expect(s, k).toMatch(/[.!?]$/); expect(s.split(/\s+/).length, k + ': ' + s).toBeLessThanOrEqual(22); }
      expect(line.length, k).toBeLessThanOrEqual(190);
    }
    for (const v of Object.values(T.say)) expect(v.length).toBeGreaterThanOrEqual(2);
  });
  it('promises no certificate and no real rule', () => {
    expect(JSON.stringify(T)).not.toMatch(/certif|competen|qualif|сертиф|квалиф/i);
    expect(LIFT.reach).toBeGreaterThan(0);
  });
});
