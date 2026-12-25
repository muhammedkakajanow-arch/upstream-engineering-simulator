// The third chapter (ROADMAP D6): the bot plays it to each of its ends, and what it brings to the platform fits there.
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import * as signal from '../content/signal/index.js';
import * as incident from '../content/incident/index.js';
import { COPIES, ILL } from '../content/signal/crew.js';
import { EPISODE as BELOW } from '../content/below/episode.js';
import { wayOf } from '../content/levels.js';
import { ladderBoxes, without } from '../engine/floor.js';
import { newState, readSave } from '../engine/game.js';
import { holds, spaceAt } from '../engine/rules.js';
import { OWN, floorAt, makeLadder } from '../host.js';
import { buildDecks } from '../place/build.js';
import { BEDS } from '../sound/index.js';
import { OFF, createBoat } from '../world/boat.js';
import { route } from './route.js';
import { BADLY, EP, PLACE, WELL, ask, berth, call, gather, lead, leave, lines, round, send, start } from './signal-story.js';

const { GRIDS } = PLACE, person = (id) => EP.crew.find((c) => c.id === id);
/** On the way to the vessel, with the list already sent: the ends differ only from here on. */
const ready = (more = {}, marks = { saar: 'aboard' }) => {
  const p = start(null, WELL), s = p.game.state;
  Object.assign(s.flags, { word: true, contact: true, sent: true, 'seen:muster': true, fed: true, ...more });
  Object.assign(s.values, { word: 'b' }); Object.assign(s.marks, marks);
  s.items.push('wordb'); s.power = { ...s.power, radio: true, crane: true };
  s.at = [3.0, -17.6, -14.0]; s.done.push('e-start', 'e-word', 'e-contact', 'e-tan', 'e-ring', 'e-ring2');
  p.wait(2);
  return p;
};

describe('the chapter can be played to its end', () => {
  it('with everybody asked, Kool led out and the list as the evidence says', () => {
    const p = call(start()); gather(p); expect(lead(p)).toBe(true); round(p); send(p);
    const end = leave(p, ['a', 'aboard', 'yes']);
    expect(end).toMatchObject({ chapter: 'signal-1', is: { fate: 'aboard', copies: 'none', locked: 'none', ill: 'none', tag: 'yes' }, contacts: 0 });
    expect(end.marked).toBe(end.known);
    expect(end.lists.cabins.sort()).toEqual(['havlik', 'kool', 'lund']);
    expect([end.lists.copies, end.lists.behind, end.lists.lost]).toEqual([[], [], []]);
    expect(end.lists.aboard).toEqual(expect.arrayContaining(['saar', 'vild', 'ekdal', 'demir', 'tarr', 'santos', 'moe', 'falk', 'reis']));
    expect(p.game.state.notes).toEqual(expect.arrayContaining(['mast', 'helilog', 'plates', 'drawing']));
    // nobody of those on board still stands about, and those who are not on the list went to the rail
    for (const id of ['moe', 'lund', 'kool', 'demir']) expect([id, p.game.state.people[id].mode]).toEqual([id, 'aboard']);
    for (const id of ['tan', 'perin']) expect([id, ['rail', 'above'].includes(p.game.state.people[id].mode)]).toEqual([id, true]);
  });
  it('with little handed on and everybody on the list; the voice on the telephone got the word', () => {
    const p = call(start(null, BADLY), { word: 'c' }); gather(p, { ring: 'say' }); round(p, ['ekdal', 'perin']);
    expect(p.game.state.flags.aloud).toBe(true);
    send(p, { all: 'aboard' });
    const end = leave(p, ['c', 'cabin', 'yes']);
    expect(end).toMatchObject({ is: { fate: 'cabin', copies: 'many', ill: 'loose', tag: 'no' }, how: 'boat' });
    expect(end.lists.copies.sort()).toEqual(['ekdal', 'novy', 'perin', 'tan']);
    expect(end.lists.behind.sort()).toEqual(['demir', 'ilin', 'kool', 'moe', 'tarr']); // never fetched, so on no list
    expect(end.lists.aboard).not.toContain('santos'); // lost in the first chapter
  });
  it('and in all the other ways', () => {
    expect(leave(ready(), ['b', 'aboard', 'yes']).is.fate).toBe('aboard');
    expect(leave(ready(), ['b', 'cabin', 'yes']).is.fate).toBe('cabin');
    expect(leave(ready({ aloud: true }), ['b', 'left', 'yes']).is.fate).toBe('left');
    expect(leave(ready(), ['a', 'left', 'yes']).is.fate).toBe('left'); // another word than the one on the paper
    expect(leave(ready(), ['stay', 'yes']).is.fate).toBe('stayed');
    expect(leave(ready(), ['a', 'stay', 'yes']).is.fate).toBe('stayed');
    const p = ready(); p.game.state.notes.push('mast');
    const none = leave(p, ['nobody', 'yes']);
    expect([none.is, none.lists.aboard, none.lists.behind]).toEqual([{ fate: 'nobody', copies: 'none', locked: 'none', ill: 'none', tag: 'no' }, [], []]);
    const q = ready(); q.game.state.at = [21.6, 0, 9.2]; q.tick();
    ask(q, 's-lifeboat', ['yes']); q.wait(0.3);
    expect([q.game.state.over.is.fate, q.game.state.over.how]).toEqual(['lifeboat', 'launch']);
  });
  it('one can think it over beside the boat, but only who read the paper can send it away empty', () => {
    const p = ready(), g = p.game;
    expect([p.goUse('s-boat'), g.state.flags.berthed || false]).toEqual(['not usable', false]); // it is still on its way
    berth(p);
    expect(p.goUse('s-boat')).toBe('used');
    expect(g.options()).toEqual(['a', 'b', 'c', 'stay', 'go']);
    p.talk(['go']);
    expect(p.goUse('s-boat')).toBe('used');
    expect(g.state.talk.node).toBe('back');
    p.game.choose('stay'); p.game.choose('no'); p.talk(['go']);
    expect(g.state.over).toBeFalsy();
  });
  it('the same actions always give the same course', () => {
    const run = () => { const p = call(start()); gather(p, { search: false }); return JSON.stringify(p.game.state); };
    expect(run()).toBe(run());
  });
});

describe('the list', () => {
  it('has three cabins and no more, and only people who can be named', () => {
    const p = call(start()), g = p.game;
    gather(p); round(p);
    for (const id of ['lund', 'havlik', 'tan']) expect([id, g.mark(id, 'cabin')]).toEqual([id, true]);
    expect([g.full('cabin', 'aune'), g.mark('aune', 'cabin')]).toEqual([true, false]);
    expect(g.full('cabin', 'tan')).toBe(false); // whoever is in it can stay in it
    g.mark('tan', 'aboard');
    expect(g.mark('aune', 'cabin')).toBe(true);
    expect(g.mark('kool', 'aboard')).toBe(false); // still in his bunk
    const names = g.crew().map((c) => c.id);
    expect(names).toContain('rand');
    for (const id of ['thiel', 'novy', 'kool']) expect([id, names.includes(id)]).toEqual([id, false]); // gone, below, in bed
  });
  it('with three locked cabins there is none left for the player', () => {
    const p = ready({}, { lund: 'cabin', havlik: 'cabin', kool: 'cabin' }), g = p.game;
    g.state.flags.sent = false; g.state.done = g.state.done.filter((x) => x !== 'e-sent'); g.state.flags.sent = true;
    p.wait(1);
    berth(p).goUse('s-boat'); g.choose('b');
    expect(g.options()).toEqual(['aboard', 'stay']);
  });
  it('every one who is not who they say gives away at least two signs; nobody else gives any of them', () => {
    const signs = (id) => (person(id).facts || []).map((f) => f.id);
    const TELLING = ['late', 'full', 'perin3', 'perin4', 'novy6', 'novy7', 'novy8', 'tan3', 'ekdal6', 'rand6'];
    for (const id of COPIES.filter((x) => x !== 'rand')) expect([id, signs(id).filter((f) => TELLING.includes(f)).length >= 2]).toEqual([id, true]);
    for (const c of EP.crew.filter((x) => ![...COPIES, 'ekdal'].includes(x.id))) expect([c.id, signs(c.id).filter((f) => TELLING.includes(f))]).toEqual([c.id, []]);
    for (const id of ILL) expect([id, signs(id).includes('fever')]).toEqual([id, true]);
  });
  it('and whoever was left below can be called up, but never two with one name', () => {
    const p = start(null, ['stays:ilin', 'calm:demir', 'line:radio', 'line:heli']), g = p.game;
    p.tick(); Object.assign(g.state.flags, { contact: true }); g.state.at = [21.6, 0, 9.2]; p.wait(2);
    expect(g.crew().map((c) => c.id)).not.toContain('ilin');
    ask(p, 's-idris', ['ilin']); ask(p, 's-idris', ['demir']); p.wait(25);
    expect(['ilin', 'demir'].map((id) => g.state.people[id].mode)).toEqual(['muster', 'muster']);
    for (const [carry, offered] of [[['stays:ekdal', 'barred'], true], [['stays:ekdal'], false]]) {
      const q = start(null, carry); q.tick(); q.game.state.at = [21.6, 0, 9.2]; q.wait(1); q.goUse('s-idris');
      expect([carry, q.game.options().includes('ekdal')]).toEqual([carry, offered]);
    }
  });
});

describe('what the one with the borrowed voices has learnt', () => {
  it('a telephone calls him once; the second time he knows it', () => {
    const p = start(), g = p.game, s = () => g.state;
    p.tick(); expect(p.goUse('w-in')).toBe('used'); p.wait(0.2);
    // he stands in the store and listens; the player is at the wall telephone, twice
    const stay = () => Object.assign(s().threat, { mode: 'patrol', room: 'store', x: 17.5, z: 10.6, way: null, goal: null, pause: 99, calm: 0, alert: 0 });
    const ring = () => { stay(); s().at = [21.2, 7, -3.2]; p.tick(); ask(p, 's-phone', ['mess']); p.wait(1); };
    ring();
    expect([s().threat.goal && s().threat.goal.room, Boolean(s().flags.learnt)]).toEqual(['mess', false]);
    for (let n = 0; n < 60 && s().fan; n++) { stay(); p.wait(1); }
    ring(); p.wait(1);
    expect([Boolean(s().threat.goal && s().threat.goal.room === 'mess'), s().flags.learnt, p.said('say', 'learnt')]).toEqual([false, true, true]);
  });
  it('the word said aloud, on the mast or on the telephone, is his as well', () => {
    const p = call(start(), { aloud: true });
    p.walk([14.2, 14, -11.6], { near: 0.6 }); p.wait(2);
    expect(p.game.state.flags.ringing).toBeFalsy(); // he need not ask any more
    const q = call(start()); q.walk([14.2, 14, -11.6], { near: 0.6 }); q.wait(2);
    expect(q.said('sound', 'ring')).toBe(true);
    ask(q, 's-ring', ['who', 'no']);
    expect(q.game.state.flags.aloud).toBeFalsy();
    q.game.state.at = [9.95, 7, -6.3]; ask(q, 's-saar', ['rang']);
    expect(q.game.state.flags['told:rang']).toBe(true);
  });
});

describe('saves', () => {
  it('a save goes on where it was, and one of another chapter is none of this one', () => {
    const p = call(start()), save = JSON.parse(JSON.stringify(p.log.filter((e) => e.type === 'checkpoint').pop().save));
    expect(readSave(EP, save)).toMatchObject({ goal: 'gather' });
    const q = start(save); expect(q.climb('l-mast', 'top')).toBe('foot'); gather(q); round(q); send(q);
    expect(leave(q, ['a', 'aboard', 'yes']).is.fate).toBe('aboard');
    expect(readSave(BELOW, save)).toBe(null);
  });
  it('begins with what the second chapter hands on, also with nothing', () => {
    const way = wayOf('signal');
    expect(way.hand({ hands: WELL })).toEqual(WELL);
    expect(() => way.hand({})).not.toThrow();
    for (const carry of [[], way.hand({}), WELL, BADLY]) {
      const p = start(null, carry); p.wait(1);
      const on = EP.lines.filter((l) => p.game.state.power[l]);
      expect([carry, on.length]).toEqual([carry, 2]);
      expect(p.game.state.items.includes('tag23')).toBe(carry.includes('has:tag'));
    }
    for (const f of WELL.concat(BADLY)) expect([f, BELOW.hands.includes(f)]).toEqual([f, true]);
    expect(newState(EP, WELL).flags['met:saar']).toBe(true);
  });
  it('without power on the mast the board sends one down first', () => {
    const p = start(null, BADLY); p.tick(); ask(p, 's-saar', ['learn', 'a']); p.wait(0.5);
    expect(p.game.state.goal).toBe('toLines');
    expect(p.climb('l-mast', 'foot')).toBe('top');
    expect(p.goUse('s-feeder0')).toBe('used'); p.wait(0.5);
    expect(p.said('say', 'dead')).toBe(true);
    p.climb('l-mast', 'top'); lines(p, ['radio', 'flood']);
    expect(p.game.state.goal).toBe('toMast');
  });
});

describe('the place', () => {
  const near = (zone, y, at, reach) => route(GRIDS[zone], zone === 'deck' ? EP.start.at : [15.5, 7, 0], [at[0], y, at[2]], reach);
  const LEVELS = [-17.6, 0, 7, 14, 19.4, 26.5];
  it('the ladder on the mast stands between the roof and its platform, and only it leads there', () => {
    const l = makeLadder(EP.ladders.find((x) => x.id === 'l-mast')), open = without(GRIDS.deck, ladderBoxes(EP.ladders, () => true));
    for (const [end, [x, z], y] of [['foot', l.stand, l.foot[1]], ['top', l.land, l.top]]) expect([end, floorAt(open, x, z, y, 0.1, 0.1)]).toEqual([end, y]);
    expect(route(open, [l.stand[0], 19.4, l.stand[1]], [l.land[0], 26.5, l.land[1]], 0.4)).toBe(null);
    const p = start();
    p.tick();
    for (let n = 0; n < 3; n++) {
      expect(p.climb('l-mast', 'foot', { pause: n, run: n === 1 })).toBe('top');
      expect([p.game.state.place, p.game.ladder]).toEqual(['mast', null]);
      expect(p.climb('l-mast', 'top', { pause: n })).toBe('foot');
      expect(p.game.state.place).toBe('roof');
    }
  });
  it('everything that can be used can be reached', () => {
    for (const q of EP.spots) {
      const y = Math.max(...LEVELS.filter((v) => v <= q.at[1] - 0.2 || v === -17.6));
      const from = y === 26.5 ? [16.5, 26.5, 9.85] : null, r = q.reach - 0.1;
      expect([q.id, Boolean(from ? route(GRIDS.deck, from, [q.at[0], y, q.at[2]], r) : near(q.zone, q.id === 's-boat' ? -17.6 : y, q.at, r))]).toEqual([q.id, true]);
    }
  });
  it('people stand on a floor, clear of each other, and walk on floors', () => {
    const on = (zone, [x, y, z]) => floorAt(GRIDS[zone], x, z, y, 0.45, 0.45) !== null, stand = [];
    for (const [id, m] of Object.entries(EP.movers)) {
      for (const [name, mode] of Object.entries(m.modes)) {
        if (!mode.path) continue;
        const bad = [], zone = m.zone === 'quarters' && !['out', 'aft'].includes(name) ? 'quarters' : 'deck';
        for (let i = 1; i < mode.path.length; i++) for (let k = 0; k <= 1; k += 0.05) { const p = mode.path[i].map((v, n) => mode.path[i - 1][n] + (v - mode.path[i - 1][n]) * k); if (Math.abs(mode.path[i][1] - mode.path[i - 1][1]) < 0.3 && !on(zone, p)) { bad.push([i, ...p.map((v) => v.toFixed(2))].join(' ')); break; } }
        expect([id, name, bad]).toEqual([id, name, []]);
        if (mode.then === 'muster' && !stand.some((s) => s[0] === id)) stand.push([id, mode.path[mode.path.length - 1]]);
      }
      if (m.start === 'gone' && !stand.some((s) => s[0] === id)) stand.push([id, m.at]);
    }
    expect(stand.length).toBe(18);
    for (const [id, at] of stand) {
      expect([id, on('deck', at), spaceAt(EP.spaces, 'deck', ...at)]).toEqual([id, true, 'muster']);
      for (const [other, b] of stand) if (other !== id) expect([id, other, Math.hypot(at[0] - b[0], at[2] - b[2]) > 0.75]).toEqual([id, other, true]);
    }
  });
  it('what stands on the decks is light, has its place in the plan and leaves the way free', () => {
    let more = 0;
    const plain = new Map(buildDecks(incident.DECKS).map((d) => [d.id, d.index.length / 3]));
    for (const d of buildDecks(signal.DECKS)) { expect([d.id, d.index.length / 3 < 30000]).toEqual([d.id, true]); more += d.index.length / 3 - (plain.get(d.id) || 0); }
    expect(more).toBeLessThan(20000);
    for (const t of signal.ITEMS) expect(typeof holds(t.when, newState(EP))).toBe('boolean');
  });
  it('the vessel lies off and comes round the platform to the jetty, never through it', () => {
    const boat = createBoat(new THREE.MeshBasicMaterial(), -21), g = boat.group.position, way = [];
    boat.off();
    boat.update(0.1, 0);
    expect([g.x, g.z]).toEqual(OFF);
    for (let i = 0; i <= 500; i++) { boat.come(i / 500); boat.update(0.1, i * 0.1); way.push([g.x, g.z]); }
    for (const [x, z] of way) expect([x, z, Math.abs(x) < 29 && z > -16.5 && z < 17]).toEqual([x, z, false]);
    for (let i = 1; i < way.length; i++) expect(Math.hypot(way[i][0] - way[i - 1][0], way[i][1] - way[i - 1][1])).toBeLessThan(1.5); // no jump
    expect(way.at(-1)[0]).toBeCloseTo(-5.2);
    expect(way.at(-1)[1]).toBeCloseTo(-18.12, 0);
    boat.wait();
    boat.update(0.1, 50);
    expect(Math.hypot(g.x - way.at(-1)[0], g.z - way.at(-1)[1])).toBeLessThan(0.2);
    boat.stop();
    expect(boat.group.visible).toBe(false);
  });
  it('uses the rooms and the light of the first chapter as they are', () => {
    expect(signal.ROOMS).toBe(incident.ROOMS);
    expect([signal.LIGHT, signal.AIR]).toEqual([incident.LIGHT, incident.AIR]);
    for (const k of [signal.LIGHT, signal.AIR]) expect(OWN[k].of).toEqual(['incident', 'signal']);
  });
  it('every place has a floor and a bed of sound, and everybody who speaks has a voice', () => {
    const S = signal.SOUND;
    for (const p of EP.spaces) { const q = S.PLACES[p.id]; expect([p.id, Boolean(q), Boolean(S.FLOORS.places[p.id])]).toEqual([p.id, true, true]); expect(Object.keys(q.levels).filter((b) => !BEDS.includes(b))).toEqual([]); expect(S.FAR[q.far].length).toBeGreaterThan(2); }
    const by = new Set([...Object.values(EP.talks).flatMap((t) => Object.values(t.nodes).map((n) => n.by)), ...EP.events.flatMap((e) => (e.do || []).filter((d) => d.say).map((d) => d.by))]);
    for (const id of by) if (id !== 'self') expect([id, Boolean(S.VOICES[id])]).toEqual([id, true]);
  });
});
