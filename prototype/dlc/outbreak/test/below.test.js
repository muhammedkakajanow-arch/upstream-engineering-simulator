// The second chapter (ROADMAP D5b): the bot plays it to its ends, and its place agrees with the plan the player walks on.
import { describe, expect, it } from 'vitest';
import * as below from '../content/below/index.js';
import { PLAN_BOXES } from './below-place.js';
import { EPISODE } from '../content/incident/episode1.js';
import { WAYS } from '../content/levels.js';
import { createGame, readSave } from '../engine/game.js';
import { doorBox, ladderBoxes, without } from '../engine/floor.js';
import { linksOf } from '../engine/graph.js';
import { holds, spaceAt } from '../engine/rules.js';
import { OWN, floorAt, makeLadder } from '../host.js';
import { buildDecks, buildLater, buildPlace, printOf } from '../place/build.js';
import { BEDS } from '../sound/index.js';
import { EP, PLACE, cage, chapter, enter, live, lure, sneak, start, toDuty } from './below-story.js';
import { unpacked } from './files.js';
import { DT } from './play.js';
import { route } from './route.js';
import * as THREE from 'three';
import { grids, volumeSize } from '../place/volume.js';
import { createLadders } from '../world/ladders.js';
import { readAir } from '../world/place.js';

const { GRIDS } = PLACE, F = EP.plan.floor.y, doors = EP.doors.filter((d) => d.zone === 'quarters');
const post = (g, x, z, room, more = {}) => Object.assign(g.state.threat, { mode: 'patrol', x, z, room, way: null, goal: null, pause: 999, calm: 0, alert: 0, yaw: 0, ...more });

describe('the chapter can be played to its end', () => {
  it('with everything found, everybody calm and the other one behind the bar', () => {
    const p = start(null, ['has:tag', 'count:23', 'rand:in']), end = chapter(p, { first: ['tag'] });
    expect(end).toMatchObject({ chapter: 'below-1', is: { stays: 'novy', ekdal: 'in', demir: 'calm', copy: 'barred', radio: 'on', heli: 'on' }, saved: ['ekdal'], lost: [], alone: [], contacts: 0 });
    // what level 1 handed on goes on to level 3 together with what happened here
    for (const f of ['has:tag', 'count:23', 'rand:in', 'told:tag', 'safe:ekdal', 'calm:demir', 'barred', 'given:drops', 'saw:hand', 'stays:novy', 'line:radio', 'line:heli']) expect(end.hands).toContain(f);
    expect(p.game.state.notes).toEqual(expect.arrayContaining(['valvetag', 'hours', 'burn', 'bandage']));
    expect(p.game.state.items).toContain('tag23');
  });
  it('with the man from the walkway kept apart, and other lines', () => {
    const end = chapter(start(), { ekdal: 'kept', stays: 'ilin', lines: ['crane', 'flood'] });
    expect(end.is).toMatchObject({ stays: 'ilin', ekdal: 'kept', radio: 'off', heli: 'off' });
    expect(end.hands).toEqual(expect.arrayContaining(['kept:ekdal', 'line:crane', 'line:flood']));
    expect(end.saved).toEqual([]);
  });
  it('and also without the bell and the bar, by going quietly while the other one walks about', () => {
    const p = start(), end = chapter(p, { cage: false, stays: 'ekdal' });
    expect(end.is).toMatchObject({ stays: 'ekdal', ekdal: 'in', copy: 'free' });
    const q = start(), least = chapter(q, { cage: false, demir: false, search: false, ekdal: 'out', stays: 'none', first: ['c23', 'cold'] });
    expect(least.is).toMatchObject({ stays: 'none', ekdal: 'out', demir: 'alone', copy: 'free' });
    expect(least.alone).toEqual(['demir']);
  });
  it('only somebody who is inside can be asked to stay', () => {
    for (const [flags, who] of [[{ 'safe:ekdal': true }, true], [{ 'kept:ekdal': true }, false], [{}, false]]) {
      const p = start(), g = p.game, s = g.state;
      Object.assign(s.flags, { 'met:brandt': true, running: true, power: true, ...flags });
      Object.assign(s, { zone: 'quarters', at: [13.4, F, 2.6] }); s.done.push('e-threat');
      p.tick();
      expect(p.goUse('s-brandt')).toBe('used');
      expect([flags, g.options().includes('ekdal')]).toEqual([flags, who]);
      p.talk(['none', 'yes']);
      expect(s.over.is.stays).toBe('none');
    }
  });
  it('a save goes on where it was', () => {
    const p = toDuty(start(null, ['has:tag'])), save = JSON.parse(JSON.stringify(p.log.filter((e) => e.type === 'checkpoint').pop().save));
    const s = readSave(EP, save);
    expect(s).toMatchObject({ zone: 'quarters', goal: 'toWheel' });
    const q = start(save);
    expect(q.game.state.flags).toMatchObject({ 'met:brandt': true, 'has:tag': true });
    expect(cage(q) || sneak(q, 's-idris') === 'used').toBe(true);
    expect(readSave(EP, { ...save, episode: 'incident-1' })).toBe(null); // a save of the first chapter is none of this one
  });
});

describe('what the first chapter hands on', () => {
  const way = WAYS.find((w) => w.id === 'below');
  it('follows from its result, also from one of an older version', () => {
    expect(way.hand({ electrician: 'in', count: '23', trace: true, saved: ['tarr'], lost: ['santos'] })).toEqual(expect.arrayContaining(['rand:in', 'count:23', 'has:tag', 'safe:tarr', 'lost:santos']));
    expect(way.hand({ electrician: 'out', count: '22' })).toEqual(expect.arrayContaining(['rand:out', 'count:22']));
    expect(() => way.hand({})).not.toThrow();
    expect(EP.hands).toEqual(expect.arrayContaining(way.hand({ electrician: 'in', count: '23', trace: true, saved: ['tarr', 'santos'], lost: ['santos'] })));
  });
  it('and the tag is in the bag only for those who took it', () => {
    const with23 = start(null, ['has:tag']), none = start();
    with23.wait(1); none.wait(1);
    expect([with23.game.state.items, none.game.state.items]).toEqual([['tag23'], []]);
  });
});

describe('the ladders', () => {
  it('stand between two floors, and only they lead down to the valve', () => {
    const open = without(GRIDS.deck, ladderBoxes(EP.ladders, () => true));
    for (const d of EP.ladders) {
      const l = makeLadder(d);
      for (const [end, [x, z], y] of [['foot', l.stand, l.foot[1]], ['top', l.land, l.top]]) expect([d.id, end, floorAt(open, x, z, y, 0.1, 0.1)]).toEqual([d.id, end, y]);
    }
    const l = makeLadder(EP.ladders.find((x) => x.id === 'l-valve'));
    expect(route(open, [l.land[0], l.top, l.land[1]], [l.stand[0], l.foot[1], l.stand[1]], 0.5)).toBe(null);
    expect(route(open, EP.start.at, [l.land[0], l.top, l.land[1]], 0.5)).toBe(null); // and to the walkway only the hatch
  });
  it('are whole shapes, wherever their foot stands', () => {
    const material = new THREE.MeshBasicMaterial();
    for (const e of [EP, EPISODE]) createLadders({ ladders: e.ladders.map(makeLadder), floors: e.floors, materials: { steel: material, grating: material } }).group.traverse((o) => { if (o.isMesh) expect([e.id, [...o.geometry.attributes.position.array].every(Number.isFinite)]).toEqual([e.id, true]); });
  });
  it('can be climbed again and again, up and down, with a stop on the way', () => {
    const p = start();
    p.tick();
    for (let n = 0; n < 3; n++) {
      expect(p.climb('l-hatch', 'top', { pause: n })).toBe('foot');
      expect([p.game.state.place, p.game.ladder]).toEqual(['under', null]);
      expect(p.climb('l-valve', 'top', { run: n === 1 })).toBe('foot');
      expect(p.game.state.place).toBe('valve');
      expect(p.climb('l-valve', 'foot', { pause: n })).toBe('top');
      expect(p.climb('l-hatch', 'foot')).toBe('top');
      expect([p.game.state.place, p.game.state.at[1]]).toEqual(['lower', 0]);
    }
  });
});

describe('doors', () => {
  it('the one in the passage never gets through the door of the shift, not even when it stands open', () => {
    const p = toDuty(start()), g = p.game, s = live(p);
    post(g, 12.0, 2.6, 'trunk');
    p.walk([13.5, F, 2.6], { near: 0.3 });
    expect(p.goUse('d-duty')).toBe('used');
    Object.assign(s.threat, { mode: 'chase', goal: { room: 'duty', at: [13.5, 2.6] }, way: null, alert: 1 });
    p.walk([15.3, F, 1.6], { near: 0.3 });
    for (let t = 0; t < 20; t += DT) { p.tick(); expect(s.threat.room).not.toBe('duty'); }
    expect(s.allContacts).toBe(0);
    expect(s.doors['d-duty'].state).toBe('closed'); // it fell shut although somebody stands behind it
    expect(p.log.filter((e) => e.type === 'threat' && e.id === 'handle').length).toBeLessThan(12); // it tries the handle, it does not rattle
  });
  it('a door with a closer waits for whoever stands in it', () => {
    const p = toDuty(start()), s = live(p);
    post(p.game, 14.0, -7.9, 'tank');
    expect(p.goUse('d-duty')).toBe('used');
    p.walk([12.8, F, 2.6], { near: 0.15 });
    p.wait(6);
    expect(s.doors['d-duty'].state).toBe('open');
    p.walk([12.0, F, 1.0], { near: 0.2 });
    p.wait(4);
    expect(s.doors['d-duty'].state).toBe('closed');
  });
  it('the bell calls it into the tank room, and the bar keeps it there', () => {
    const p = toDuty(start()), s = live(p);
    expect(sneak(p, 's-idris')).toBe('used'); p.talk(['bell', 'go']);
    expect(lure(p, 'tank')).toBe(true);
    expect(cage(p)).toBe(true);
    p.wait(1);
    expect(s.threat.mode).toBe('away');
    expect(p.goUse('d-tank')).toBe('not usable');
    p.wait(3);
    expect(p.said('say', 'copy2')).toBe(true);
    expect(enter(p, 'generator')).toBe('there'); // and nobody walks any more
  });
  it('whoever is led is lost when the player is caught, and it is said', () => {
    const p = toDuty(start()), g = p.game, s = live(p);
    Object.assign(s.flags, { southOpen: true, 'met:ekdal': true });
    s.people.ekdal = { ...s.people.ekdal, zone: 'quarters', mode: 'wait', at: [9.0, F, 6.4] };
    post(g, 10.4, 6.0, 'pumps', { pause: 0 });
    for (let t = 0; t < 120 && !s.flags['lost:ekdal']; t++) p.wait(1);
    expect(s.flags['lost:ekdal']).toBe(true);
    expect(p.said('say', 'ekdalLost')).toBe(true);
    expect(g.proofOf(EP.crew.find((c) => c.id === 'ekdal'))).toBe('missing');
  });
});

describe('the module', () => {
  const place = buildPlace(below.ROOMS, doors, EP.plan.floor), later = below.LATER.flatMap((l) => buildLater(below.ROOMS, l.rooms, EP.plan.floor));
  const inside = (b, x, z, more = 0) => x > b.x[0] - more && x < b.x[1] + more && z > b.z[0] - more && z < b.z[1] + more;
  it('stays between floor and ceiling and is light enough for a phone', () => {
    let all = 0;
    for (const r of [...place.rooms, ...later]) {
      for (let i = 1; i < r.pos.length; i += 3) if (r.pos[i] < F - 0.08 || r.pos[i] > F + EP.plan.floor.height + 0.001) throw new Error(`${r.id}: ${r.pos[i]}`);
      all += r.index.length / 3;
    }
    expect(all).toBeLessThan(150000);
  });
  it('furniture in the picture has its place in the plan', () => {
    const wrong = {}, LOOSE = [[12.0, -7.9, 0.8], [9.6, -3.0, 0.2]]; // the torn tape at the north door and a cone: one walks through
    for (const r of place.rooms) {
      const R = below.ROOMS.find((q) => q.id === r.id);
      for (let i = 0; i < r.pos.length; i += 3) {
        const [x, h, z] = [r.pos[i], r.pos[i + 1] - F, r.pos[i + 2]];
        if (h < 0.5 || h > 1.3 || x < R.x[0] + 0.4 || x > R.x[1] - 0.4 || z < R.z[0] + 0.4 || z > R.z[1] - 0.4) continue;
        if (LOOSE.some(([u, v, w]) => Math.abs(x - u) < w && Math.abs(z - v) < 0.2)) continue;
        if (!EP.plan.boxes.some((b) => inside(b, x, z, 0.2))) wrong[`${r.id} ${x.toFixed(1)} ${z.toFixed(1)}`] = h.toFixed(2);
      }
    }
    expect(wrong).toEqual({});
  });
  it('and the plan has nothing that cannot be seen', () => {
    for (const b of EP.plan.boxes) {
      let n = 0;
      for (const r of place.rooms) for (let i = 0; i < r.pos.length; i += 3) if (inside(b, r.pos[i], r.pos[i + 2], 0.02) && r.pos[i + 1] > F + 0.1) n++;
      expect([b.kind, b.x, b.z, n > 8]).toEqual([b.kind, b.x, b.z, true]);
    }
  });
  it('every door, work place and telephone can be reached, and people stand on a floor', () => {
    const open = GRIDS.quarters, from = [12.0, F, 0];
    for (const d of doors) for (const s of [-0.6, 0.6]) { const at = d.side === 'z' ? [d.at[0] + s, F, d.at[1]] : [d.at[0], F, d.at[1] + s]; expect([d.id, s, Boolean(route(open, from, at, 0.3))]).toEqual([d.id, s, true]); }
    for (const q of EP.spots.filter((x) => x.zone === 'quarters')) expect([q.id, Boolean(route(open, from, [q.at[0], F, q.at[2]], q.reach - 0.1))]).toEqual([q.id, true]);
    for (const q of EP.spots.filter((x) => x.zone === 'deck')) { const y = q.at[1] < -6.5 ? -10 : F; expect([q.id, floorAt(GRIDS.deck, q.at[0], q.at[2], y, 0.3, 0.3) !== null || Boolean(route(GRIDS.deck, y < -5 ? [14.6, y, 12] : [12, y, 10], [q.at[0], y, q.at[2]], q.reach - 0.1))]).toEqual([q.id, true]); }
    for (const [room, at] of Object.entries(EP.phones)) expect([room, spaceAt(EP.spaces, 'quarters', at[0], F, at[1]), Boolean(route(open, from, [at[0], F, at[1]], 0.6))]).toEqual([room, room, true]);
    for (const [id, m] of Object.entries(EP.movers)) for (const [name, mode] of Object.entries(m.modes)) {
      const way = mode.path || (mode.round && [...mode.round.map((r) => r.at), mode.round[0].at]);
      if (!way) continue;
      const bad = [];
      for (let i = 1; i < way.length; i++) for (let k = 0; k <= 1; k += 0.05) { const [x, y, z] = way[i].map((v, n) => way[i - 1][n] + (v - way[i - 1][n]) * k); if (floorAt(GRIDS[m.zone === 'deck' && name === 'cold' ? 'deck' : 'quarters'], x, z, y, 0.45, 0.45) === null) { bad.push([i, x.toFixed(2), z.toFixed(2)].join(' ')); break; } }
      expect([id, name, bad]).toEqual([id, name, []]);
    }
  });
  it('leaves the straight ways of the one in the passage free', () => {
    const links = linksOf(EP, 'quarters');
    for (const r of EP.spaces.filter((p) => p.zone === 'quarters' && p.id !== 'duty')) {
      const pts = [...links.filter((l) => l.rooms.includes(r.id)).map((l) => l.sides[r.id]), ...EP.threat.posts.filter((p) => p.room === r.id).map((p) => p.at)];
      expect([r.id, PLAN_BOXES(EP, r, pts).filter((w) => !w.startsWith('caisson'))]).toEqual([r.id, []]);
    }
  });
  it('and it goes round the caissons, wherever it is called', () => {
    for (const [x, z] of [[9.0, 7.6], [15.2, 7.4], [11, 7.9], [13.0, 5.0], [8.2, 6.2], [12, 7.9]]) {
      const p = toDuty(start()), g = p.game, t = g.state.threat;
      g.state.at = [15.3, F, 1.6]; // the player stays with the others
      post(g, 15.6, 6.2, 'pumps', { mode: 'search', goal: { room: 'pumps', at: [x, z] } });
      let near = 9, n = 0;
      for (; n < 400 && !t.look; n++) { p.tick(); for (const [u, v] of EP.threat.pillars) near = Math.min(near, Math.hypot(t.x - u, t.z - v)); }
      expect([x, z, n < 400, near > 0.7]).toEqual([x, z, true, true]);
    }
  });
  it('what comes later hangs on something that happens, and what lies outside is light', () => {
    const said = JSON.stringify([EP.events, EP.spots, EP.talks]);
    for (const l of below.LATER) { expect(said.includes(`"${l.when}"`), l.when).toBe(true); for (const id of Object.keys(l.rooms)) expect(below.ROOMS.some((r) => r.id === id), id).toBe(true); }
    for (const d of buildDecks(below.DECKS)) expect([d.id, d.index.length / 3 < 30000]).toEqual([d.id, true]);
    for (const t of below.ITEMS) expect(typeof holds(t.when, createGame(EP).state)).toBe('boolean');
  });
  it('from the deck one cannot walk into it: the doors open with the story', () => {
    const shut = without(GRIDS.deck, EP.doors.filter((d) => d.zone === 'deck').map((d) => doorBox(d)));
    expect(floorAt(shut, 12, 0, F, 0.2, 0.2)).toBe(null);
    for (const w of EP.ways) { const [x, y, z] = w.to.at; expect([w.id, floorAt(GRIDS[w.to.zone === 'deck' ? 'deck' : 'quarters'], x, z, y, 0.2, 0.2) !== null]).toEqual([w.id, true]); }
  });
});

describe('the light of the module', () => {
  it('was computed for exactly these rooms (otherwise: node tools/place/export.mjs <folder> below, bake.py)', () => {
    const place = buildPlace(below.ROOMS, doors, EP.plan.floor), air = readAir(unpacked('below_air.bin')), grid = volumeSize(grids(below.ROOMS, EP.plan.floor));
    expect(air.print).toBe(printOf(place));
    expect(air.map).toEqual([place.atlas.width, place.atlas.height]);
    expect(air.size).toEqual([grid.width, grid.height, grid.depth]);
    expect([below.LIGHT, below.AIR].map((k) => OWN[k].of)).toEqual(['below', 'below']);
  });
  it('comes from lamps that hang in their rooms', () => {
    for (const [x, z, , name] of below.LAMPS.rooms) expect(below.ROOMS.some((r) => (!name || r.id === name) && x > r.x[0] && x < r.x[1] && z > r.z[0] && z < r.z[1]), `${x} ${z}`).toBe(true);
  });
});

describe('the sound of the module', () => {
  const S = below.SOUND;
  it('every place has a floor, a bed and an answer; everybody who speaks has a voice', () => {
    for (const p of EP.spaces) {
      const q = S.PLACES[p.id];
      expect([p.id, Boolean(q), Boolean(S.FLOORS.places[p.id])]).toEqual([p.id, true, true]);
      expect(Object.keys(q.levels).filter((b) => !BEDS.includes(b))).toEqual([]);
      expect(S.FAR[q.far].length).toBeGreaterThan(2);
    }
    const by = new Set([...Object.values(EP.talks).flatMap((t) => Object.values(t.nodes).map((n) => n.by)), ...EP.events.flatMap((e) => (e.do || []).filter((d) => d.say).map((d) => d.by))]);
    for (const id of by) if (id !== 'self') expect([id, Boolean(S.VOICES[id])]).toEqual([id, true]);
  });
});
