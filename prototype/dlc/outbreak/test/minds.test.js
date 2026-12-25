// People with a will of their own, and what the player can do besides using things: wedges, bells, cameras, trust.
import { describe, expect, it } from 'vitest';
import { createGame, readSave } from '../engine/game.js';
import { createPerson, enter, stepPerson } from '../engine/people.js';
import { EPISODE as EP } from '../content/incident/episode1.js';
import { SURVIVAL } from '../content/incident/survival.js';
import { floorAt } from '../host.js';
import { GRIDS, createPlayer } from './play.js';
import { finish, untilPower } from './story.js';

const flat = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);
const ctx = (more = {}) => ({ player: { zone: 'deck', at: [99, 7, 99], quiet: false, hidden: false, run: false }, loud: [], trail: [], threat: 99, chased: false, trusts: false, blocked: () => false, ...more });
/** The one in the corridor is put somewhere and stays there. */
const post = (g, x, z, more = {}) => Object.assign(g.state.threat, { mode: 'patrol', x, z, room: x > 19.6 && x < 21.8 ? 'corridor' : 'mess', way: null, goal: null, pause: 999, calm: 0, alert: 0, yaw: 0, ...more });

describe('people', () => {
  it('walk only where there is a floor: every way of theirs, stairs too', () => {
    for (const [id, m] of [EP, SURVIVAL].flatMap((e) => Object.entries(e.movers))) for (const [name, mode] of Object.entries(m.modes)) {
      const way = mode.path || mode.track || (mode.round && [...mode.round.map((r) => r.at), mode.round[0].at]);
      if (!way) continue;
      const grid = GRIDS[m.zone === 'deck' || ['out', 'aft'].includes(name) ? 'deck' : 'quarters'], bad = [];
      for (let i = 1; i < way.length; i++) for (let k = 0; k <= 1; k += 0.05) {
        const [x, y, z] = way[i].map((v, n) => way[i - 1][n] + (v - way[i - 1][n]) * k), f = floorAt(grid, x, z, y, 0.45, 0.45);
        if (f === null) { bad.push([i, x.toFixed(2), y.toFixed(2), z.toFixed(2)].join(' ')); break; }
      }
      expect([id, name, bad]).toEqual([id, name, []]);
    }
  });
  it('work on their round, stop while somebody is at their side, and look round when something bangs', () => {
    const def = EP.movers.saar, p = createPerson(def), poses = new Set(), places = new Set();
    for (let t = 0; t < 90; t += 0.05) { stepPerson(p, def, 0.05, ctx()); poses.add(p.pose); if (!p.go) places.add(p.at.map((v) => v.toFixed(1)).join()); }
    expect([...poses]).toEqual(expect.arrayContaining(['work', 'idle', 'wait']));
    expect(places.size).toBeGreaterThan(2);
    const at = [...p.at], q = createPerson(EP.movers.tarr);
    for (let t = 0; t < 60; t += 0.05) stepPerson(q, EP.movers.tarr, 0.05, ctx({ player: { zone: 'deck', at: [q.at[0] + 1, 0, q.at[2]] } }));
    expect(q.at).toEqual(EP.movers.tarr.at);
    stepPerson(q, EP.movers.tarr, 0.05, ctx({ loud: [{ zone: 'deck', at: [q.at[0] + 4, 0, q.at[2]], reach: 9 }] }));
    expect(q.yaw).toBeCloseTo(Math.PI / 2);
    expect(at).toHaveLength(3);
  });
  it('the crane operator steps back from everybody, less from somebody he trusts, and never turns his back', () => {
    const def = EP.movers.vild;
    const near = (trusts) => { const p = createPerson(def), me = [9.2, 7, 7.4]; for (let t = 0; t < 8; t += 0.05) stepPerson(p, def, 0.05, ctx({ trusts, player: { zone: 'deck', at: me } })); return { d: flat(p.at, me), p, me }; };
    const a = near(false), b = near(true);
    expect(a.p.pose).toBe('ward');
    expect(b.p.pose).toBe('wait');
    expect(a.d).toBeGreaterThan(b.d);
    expect(Math.cos(a.p.yaw - Math.atan2(a.me[0] - a.p.at[0], a.me[2] - a.p.at[2]))).toBeCloseTo(1);
  });
  it('a way begins at the point that is nearest, so nobody jumps when a mode changes', () => {
    const def = EP.movers.tarr, p = createPerson(def);
    p.at = [6.23, 0, 2];
    enter(p, def, 'up');
    let last = p.at, far = 0;
    for (let t = 0; t < 60 && p.mode === 'up'; t += 0.05) { stepPerson(p, def, 0.05, ctx()); far = Math.max(far, flat(p.at, last)); last = p.at; }
    expect(p.mode).toBe('safe');
    expect(far).toBeLessThan(0.05 * 2.3 + 1e-6);
  });
});

describe('the mechanic', () => {
  it('gives a wedge, loses his nerve in the dark and comes up when one says the right thing', () => {
    const p = createPlayer(), g = p.game;
    p.tick();
    expect(p.goUse('s-saar')).toBe('used'); p.talk(['part', 'ok']);
    expect(p.goUse('s-tarr')).toBe('used'); p.talk(['sleep', 'who']);
    expect(g.state.kit.wedge).toBe(1);
    expect(g.facts('tarr')).toEqual(['tarr1', 'tarr2']);
    expect(p.goUse('w-in')).toBe('used'); expect(p.goUse('d-store')).toBe('used'); expect(p.goUse('s-part')).toBe('used');
    p.wait(1);
    expect(g.state.people.tarr.mode).toBe('panic');
    expect(p.goUse('s-bolt')).toBe('used'); expect(p.goUse('w-fire-out')).toBe('used');
    expect(p.goUse('s-tarr')).toBe('used'); p.talk(['hush', 'name', 'up']);
    expect(g.state.people.tarr.mode).toBe('up');
    p.wait(45);
    expect(g.state.people.tarr.mode).toBe('safe');
    expect(p.said('say', 'saarTarr')).toBe(true);
    expect(g.state.flags['safe:tarr']).toBe(true);
  });
});

/** Behind the power board, back in the quarters, the one in the corridor far away and held there. */
function inQuarters(power) { const p = untilPower(power); expect(p.goUse('w-in')).toBe('used'); post(p.game, 20.7, -12, { yaw: Math.PI }); return p; }
/** The painter comes along. */
function lead(p) { expect(p.goUse('d-cabin3', { gait: 'quiet' })).toBe('used'); expect(p.goUse('s-santos', { gait: 'quiet' })).toBe('used'); p.talk(['name', 'come', 'go']); expect(p.game.state.people.santos.mode).toBe('follow'); }

describe('the painter', () => {
  it('can be led out: he walks in the steps of the player and is safe on deck', () => {
    const p = inQuarters(['light', 'cams']), g = p.game;
    lead(p);
    expect(p.walk([16, 7, 0], { gait: 'quiet', near: 0.6 })).toBe('there');
    expect(flat(g.state.people.santos.at, g.state.at)).toBeLessThan(2.2);
    expect(p.goUse('w-out', { gait: 'quiet' })).toBe('used');
    expect(g.state.people.santos).toMatchObject({ zone: 'deck', mode: 'out' });
    p.wait(20);
    expect(g.state.flags['safe:santos']).toBe(true);
    expect(p.goUse('s-santos')).toBe('used'); p.talk(['toivo']);
    expect(g.state.flags['told:song']).toBe(true);
    const end = finish(p, 'out', 'n23');
    expect(end).toMatchObject({ saved: ['santos'], lost: [], alone: [] });
  });
  it('is taken when he is left standing in the corridor, and the board knows it', () => {
    const p = inQuarters(['light', 'cams']), g = p.game;
    lead(p);
    p.walk([20.7, 7, 5], { near: 0.5 });
    expect(p.goUse('s-santos')).toBe('used'); p.talk(['wait']);
    expect(g.state.people.santos.mode).toBe('wait');
    p.goUse('d-cabin4'); p.goUse('h-wardrobe');
    post(g, 20.7, 0, { yaw: 0, pause: 0 });
    for (let t = 0; t < 200 && !g.state.flags['lost:santos']; t++) p.wait(1);
    expect(g.state.flags['lost:santos']).toBe(true);
    expect(g.proofOf(EP.crew.find((c) => c.id === 'santos'))).toBe('missing');
    expect(g.state.contacts).toBe(0);
    expect(p.said('caught')).toBe(false);
  });
  it('left behind the bunk he is remembered at the end', () => {
    expect(finish(untilPower(['light', 'cams']), 'in', 'n22')).toMatchObject({ alone: ['santos'], saved: [], lost: [] });
  });
});

describe('what holds it off', () => {
  /** The player in the dry store behind a shut door, the one in the corridor in front of it and sure that somebody is there. */
  function door(wedge) {
    const p = inQuarters(['light', 'cams']), g = p.game, s = g.state;
    s.kit.wedge = 1;
    if (s.doors['d-store'].state !== 'open') expect(p.goUse('d-store')).toBe('used');
    expect(p.walk([17.6, 7, 10.6], { near: 0.5 })).toBe('there');
    if (s.doors['d-store'].state === 'open') expect(p.goUse('d-store')).toBe('used');
    p.walk([18.6, 7, 10.6], { near: 0.4 }); p.face(19.6, 10.6);
    expect(g.target()).toMatchObject({ id: 'd-store', alt: 'wedge' });
    if (wedge) { expect(g.useAlt()).toBeTruthy(); expect(s.kit.wedge).toBe(0); }
    p.walk([15, 7, 9.5], { near: 0.6, gait: 'quiet' });
    Object.assign(s.threat, { mode: 'search', x: 20.7, z: 10.6, room: 'corridor', goal: { room: 'store', at: [s.at[0], s.at[2]] }, way: null, pause: 0, calm: 0, door: null, wait: 0 });
    let t = 0;
    while (s.doors['d-store'].state !== 'open' && t < 60) { p.tick(); t += 0.1; }
    return { p, g, t };
  }
  it('a wedge under a door gives a quarter of a minute more, and no more', () => {
    const a = door(false), b = door(true);
    expect(a.t).toBeLessThan(6);
    expect(b.t - a.t).toBeGreaterThan(9);
    expect(b.t).toBeLessThan(25);
    expect(b.p.log.filter((e) => e.type === 'wedge')).toMatchObject([{ on: true }, { on: false, broken: true }]);
    expect(b.p.log.some((e) => e.type === 'threat' && e.id === 'push')).toBe(true);
    expect(b.g.state.kit.wedge).toBe(0);
  });
  it('a wedge can be pulled out again, and nobody opens a wedged door from the other side', () => {
    const p = inQuarters(['light', 'cams']), g = p.game, s = g.state;
    s.kit.wedge = 1;
    s.doors['d-store'].state = 'closed';
    s.at = [18.7, 7, 10.6]; p.tick(); p.face(19.6, 10.6);
    expect(g.useAlt()).toBeTruthy();
    s.at = [20.4, 7, 10.6]; p.tick(); p.face(19.6, 10.6);
    p.use('d-store');
    expect(p.log.filter((e) => e.type === 'refused').pop()).toMatchObject({ why: 'wedge' });
    s.at = [18.7, 7, 10.6]; p.tick(); p.face(19.6, 10.6);
    expect(g.target().wedged).toBe(true);
    p.use('d-store');
    expect(s.kit.wedge).toBe(1);
    expect(s.wedges).toEqual({});
  });
  it('a bell calls it, and the medic opens once to somebody who has helped her', () => {
    const p = inQuarters(['light', 'cams']), g = p.game, s = g.state;
    expect(p.goUse('s-phone', { gait: 'quiet' })).toBe('used');
    p.talk(['north']);
    post(g, 20.7, 8, { pause: 0 });
    p.goUse('d-dry2'); 
    for (let t = 0; t < 40 && s.threat.z > -9; t++) p.wait(1);
    expect(p.said('sound', 'ring')).toBe(true);
    const q = inQuarters(['light', 'cams']), h = q.game;
    h.state.items.push('pills');
    h.state.flags['met:odell'] = true;
    expect(q.goUse('s-odell', { gait: 'quiet' })).toBe('used'); q.talk(['give']);
    expect(h.state.items).not.toContain('pills');
    post(h, 20.7, -2, { mode: 'search', pause: 0, goal: { room: 'corridor', at: [20.7, -3.7] } });
    expect(q.goUse('s-odell')).toBe('used'); q.talk(['in']);
    expect(h.state.hidden).toBe('h-medical');
    q.wait(25);
    expect(q.said('caught')).toBe(false);
    h.use();
    expect(h.state.hidden).toBe(null);
    expect(h.options().includes('in')).toBe(false);
  });
});

describe('the cameras', () => {
  it('show the quarters only with power, and what they show goes on meanwhile', () => {
    const p = createPlayer(), g = p.game;
    p.tick();
    expect(p.goUse('s-saar')).toBe('used'); p.talk(['part', 'ok']);
    expect(p.goUse('s-cams')).toBe('used');
    expect(p.said('panel', 'cams')).toBe(true);
    expect(g.watch('north')).toBe(true);
    expect(g.target()).toBe(null);
    p.wait(4);
    expect(g.state.flags['cam:north']).toBe(true); // somebody stood there
    g.watch(null);
    p.wait(3);
    expect(p.said('say', 'saarGhost')).toBe(true);
    expect(g.watch('nowhere')).toBe(false);
    const q = untilPower(['light', 'locks']);
    expect(q.game.watch('north')).toBe(false);
    q.walk([11.6, 7, -9.5], { near: 0.6 });
    q.goUse('s-cams');
    expect(q.log.filter((e) => e.type === 'refused').pop()).toMatchObject({ why: 'nocams' });
    const r = untilPower(['light', 'cams']);
    r.walk([11.6, 7, -9.5], { near: 0.6 });
    expect(r.goUse('s-cams')).toBe('used');
    r.game.watch('north');
    const { x, z } = r.game.state.threat;
    r.wait(12);
    expect(Math.hypot(r.game.state.threat.x - x, r.game.state.threat.z - z)).toBeGreaterThan(1);
    expect(r.game.ring()).toBe(true);
    expect(r.game.ring()).toBe(false); // it rings already
    expect(r.said('caught')).toBe(false);
  });
});

describe('searching and saves', () => {
  it('every place that can be searched gives something, once, and costs time', () => {
    for (const q of EP.spots.filter((s) => s.search)) { expect([q.id, q.hold >= 2, q.do.length > 0]).toEqual([q.id, true, true]); }
    const p = createPlayer(), g = p.game;
    p.tick();
    expect(p.goUse('s-saar')).toBe('used'); p.talk(['part', 'ok']);
    expect(p.goUse('w-in')).toBe('used');
    p.walk([16.1, 7, -0.6], { near: 0.35 }); p.face(16.1, -1.25);
    expect(g.target()).toMatchObject({ id: 'q-coats', search: true });
    for (let t = 0; t < 20; t++) p.tick({ hold: true });
    expect(g.state.notes).not.toContain('letter');
    for (let t = 0; t < 12; t++) p.tick({ hold: true });
    expect(g.state.notes).toContain('letter');
    p.tick();
    expect((g.target() || {}).id).not.toBe('q-coats');
    expect(g.examine('card')).toBe(true);
    expect(g.examine('tag23')).toBe(false);
  });
  it('a save without the people of this version goes on, and they are where their story puts them', () => {
    const p = untilPower(['light', 'cams']), old = JSON.parse(JSON.stringify(p.log.filter((e) => e.type === 'checkpoint').pop().save));
    for (const k of ['kit', 'wedges', 'trust', 'people', 'lure', 'watch']) delete old[k];
    old.done = old.done.filter((id) => !EP.events.some((e) => e.id === id && e.do.some((d) => d.who)));
    const s = readSave(EP, old), q = createPlayer(s);
    expect(s).toBeTruthy();
    q.wait(1);
    expect(q.game.state.people).toMatchObject({ santos: { mode: 'hide' }, tan: { mode: 'gone' }, tarr: { mode: 'panic' }, saar: { mode: 'desk' } });
    expect(finish(q, 'in', 'n23').count).toBe('23');
    expect(() => createGame(EP, { ...s, people: { saar: { mode: 'nonsense' } } })).not.toThrow();
  });
});
