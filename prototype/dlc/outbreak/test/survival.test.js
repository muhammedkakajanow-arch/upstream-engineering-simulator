// «Survival»: four people, ten minutes, no weapon. That it can be done, that it can be lost, and that it leaves «Investigation» alone.
import { describe, expect, it } from 'vitest';
import { newState, readSave } from '../engine/game.js';
import { EPISODE as EP } from '../content/incident/episode1.js';
import { DECKS } from '../content/incident/deck.js';
import { ROOMS } from '../content/incident/place.js';
import { SURVIVAL as SV } from '../content/incident/survival.js';
import { buildPlace } from '../place/build.js';
import { createPlayer } from './play.js';
import { createRescuer } from './rescuer.js';

const start = () => { const p = createPlayer(null, SV); p.wait(2); return p; };
/** In the corridor of the quarters, the one who walks there put somewhere and left there. */
const inside = (at = [20.7, 7, -2]) => { const p = start(), s = p.game.state; expect(p.goUse('w-in', { gait: 'run' })).toBe('used'); s.at = [...at]; Object.assign(s.threat, { mode: 'patrol', x: 20.7, z: 11, room: 'corridor', pause: 999, calm: 0, alert: 0, way: null, goal: null, yaw: 0 }); s.hunt = 1e6; p.tick(); return p; };
const grab = (p) => { const s = p.game.state; Object.assign(s.threat, { mode: 'chase', x: s.at[0], z: s.at[2] + 0.5, room: s.place, calm: 0, pause: 0, alert: 1 }); const n = p.log.length; for (let i = 0; i < 60 && !p.log.slice(n).some((e) => ['hurt', 'rewind'].includes(e.type)); i++) p.tick(); return p.log.slice(n); };

describe('the way through', () => {
  for (const order of [['santos', 'tan', 'kool', 'tarr'], ['kool', 'santos', 'tan', 'tarr']]) it('a careful player brings all four on board in time: ' + order.join(', '), () => {
    const r = createRescuer();
    for (const id of order) expect([id, r.save(id)]).toEqual([id, true]);
    expect(r.board()).toBe(true);
    const o = r.game.state.over;
    expect(o).toMatchObject({ mode: 'survival', how: 'boat', lost: [], left: [], all: 4 });
    expect([...o.saved].sort()).toEqual([...order].sort());
    expect(o.late).toBeGreaterThan(240); // a person with a phone needs much longer than this one, who knows every corner
    expect(r.log.filter((e) => e.type === 'end')).toHaveLength(1);
  });
  it('whoever does nothing sees the vessel leave without them', () => {
    const p = start();
    for (let t = 0; t < 700 && !p.game.state.over; t += 1) p.wait(1);
    expect(p.game.state.over).toMatchObject({ how: 'late', late: 0, saved: [], left: SV.rules.rescue });
    expect(p.log.filter((e) => e.type === 'say').map((e) => e.id)).toEqual(expect.arrayContaining(['x-master', 'x-half', 'x-two', 'x-last']));
    expect(p.log.filter((e) => e.type === 'sound' && e.id === 'horn').length).toBe(3);
    expect(p.game.state.t).toBeCloseTo(SV.rules.clock, 0);
  });
  it('one may leave earlier, and those who are still inside are named', () => {
    const r = createRescuer();
    r.save('santos');
    r.board(['leave', 'yes']);
    expect(r.game.state.over).toMatchObject({ how: 'boat', saved: ['santos'], left: ['tan', 'kool', 'tarr'] });
  });
  it('the player chooses whom the arrow shows, and those who are out are not offered', () => {
    const r = createRescuer(), g = r.game;
    expect(g.aim('kool')).toBeTruthy();
    r.wait(0.5);
    expect(g.state.goal).toBe('p-kool');
    r.save('santos');
    expect(g.aim('santos')).toBeFalsy();
  });
});

describe('what one has left', () => {
  it('somebody who runs gets out of breath, has to walk, and can run again', () => {
    const p = start(), s = p.game.state;
    let run = 0;
    while (!s.winded && run < 30) { expect(p.walk(run % 2 ? [6.38, 7, 1.82] : [12.98, 7, 11.2], { gait: 'run' })).toBe('there'); run += 1; }
    expect(p.said('winded')).toBe(true);
    p.wait(4);
    expect(s.winded).toBe(false);
    p.wait(8);
    expect(s.breath).toBe(1);
  });
  it('one tears loose twice, with a bandage once more; then it goes on from the last save, with the clock of that save', () => {
    const p = inside(), s = () => p.game.state;
    expect(grab(p).filter((e) => e.type === 'hurt')).toMatchObject([{ health: 2 }]);
    expect(s().threat.mode).not.toBe('chase');
    s().kit.aid = 1;
    grab(p);
    expect([s().health, s().kit.aid]).toEqual([2, 0]);
    grab(p);
    expect(s().health).toBe(1);
    const { t } = p.log.filter((e) => e.type === 'checkpoint').pop().save;
    expect(grab(p).some((e) => e.type === 'rewind')).toBe(true);
    expect(s().t - t).toBeLessThan(0.3);
    expect(s().left).toBeGreaterThan(590);
    expect(s().health).toBeGreaterThan(1);
    expect(s().over).toBeNull();
  });
  it('a cloud of powder makes it lose the player for as long as the rules say; one bottle, one cloud', () => {
    const p = inside([20.7, 7, 6]), g = p.game, s = g.state;
    s.kit.spray = 1;
    Object.assign(s.threat, { mode: 'chase', x: 20.7, z: 10, calm: 0, pause: 0 });
    p.face(20.7, 10);
    expect(g.second()).toMatchObject({ alt: 'spray' });
    g.useAlt(); p.tick();
    expect(p.said('spray')).toBe(true);
    expect(s.kit.spray).toBe(0);
    let t = 0;
    while (s.threat.mode !== 'chase' && t < 30) { p.tick(); t += 0.1; }
    expect(t).toBeGreaterThan(SV.rules.spray - 0.5);
    expect(g.second()).toBeNull();
  });
  it('a wedge does not hold forever, and not even a locked door does', () => {
    const p = inside(), g = p.game, s = g.state;
    if (s.doors['d-store'].state !== 'open') p.goUse('d-store');
    p.walk([17.6, 7, 10.6]);
    if (s.doors['d-store'].state === 'open') p.goUse('d-store');
    p.walk([18.6, 7, 10.6], { near: 0.4 }); p.face(19.6, 10.6);
    expect(g.second()).toMatchObject({ alt: 'wedge' });
    g.useAlt();
    p.walk([15, 7, 9.5], { near: 0.6, gait: 'quiet' });
    Object.assign(s.threat, { mode: 'search', x: 20.7, z: 10.6, room: 'corridor', goal: { room: 'store', at: [s.at[0], s.at[2]] }, way: null, pause: 0, calm: 0, door: null, wait: 0 });
    let t = 0;
    while (s.doors['d-store'].state !== 'open' && t < 60) { p.tick(); t += 0.1; }
    expect(t).toBeGreaterThan(SV.rules.wedge * 0.7);
    expect(t).toBeLessThan(30);
  });
  it('whoever comes along is not left behind by mistake', () => {
    const r = createRescuer(), g = r.game, s = g.state;
    r.enter();
    for (let n = 0; n < 10 && s.people.santos.mode !== 'follow'; n++) if (r.reach('s-santos')) r.talk(['name', 'come', 'go']);
    expect(s.people.santos.mode).toBe('follow');
    s.people.santos.at = [24, 7, 4];
    s.at = [15.1, 7, 0]; r.face(14.4, 0);
    Object.assign(s.threat, { mode: 'patrol', x: 20.7, z: 12, room: 'corridor', pause: 999, calm: 99 });
    expect(g.target()).toMatchObject({ id: 'w-out' });
    g.use(); r.tick();
    expect(s.zone).toBe('quarters');
    expect(r.log.filter((e) => e.type === 'refused').pop()).toMatchObject({ why: 'behind' });
    s.people.santos.at = [24, 7, 4];
    g.use(); r.tick();
    expect(s.zone).toBe('deck');
  });
  it('every red bottle that can be taken hangs in its room, and all that hang there can be taken', () => {
    const made = buildPlace(ROOMS, EP.doors.filter((d) => d.zone === 'quarters'), EP.plan.floor), bottles = SV.spots.filter((p) => p.takes);
    const faces = ({ room, at }) => { const r = made.rooms.find((q) => q.id === room), near = (i) => Math.abs(r.pos[i * 3] - at[0]) < 0.16 && Math.abs(r.pos[i * 3 + 2] - at[2]) < 0.16 && r.pos[i * 3 + 1] > at[1] - 0.01 && r.pos[i * 3 + 1] < at[1] + 0.62; let n = 0; for (let i = 0; i < r.index.length; i += 3) if ([0, 1, 2].every((k) => near(r.index[i + k]))) n += 1; return n; };
    const n = bottles.map((b) => faces(b.takes));
    expect(n.every((v) => v > 300 && v === n[0])).toBe(true);
    let hang = 0;
    for (const r of [...ROOMS]) if (r.fill) r.fill((kind) => { if (kind === 'extinguisher') hang += 1; }, { at() {}, box() { return this; } });
    expect(hang).toBe(bottles.length);
    expect(DECKS.length).toBeGreaterThan(0);
  });
});

describe('two ways to play', () => {
  it('Investigation has none of this: no clock, no wounds, no breath, no powder', () => {
    const p = createPlayer(), s = p.game.state;
    expect(EP.rules).toBeUndefined();
    expect([s.left, s.health, s.breath, s.kit.spray]).toEqual([null, 0, 1, undefined]);
    for (let i = 0; i < 6; i++) p.walk([i % 2 ? 6 : -4, -17.6, -14], { gait: 'run' });
    expect([s.breath, s.winded, s.left]).toEqual([1, false, null]);
    expect(EP.spots.some((x) => x.label || x.id.startsWith('x-'))).toBe(false);
  });
  it('a save belongs to its own mode, and one of Survival goes on with its clock', () => {
    const r = createRescuer();
    r.save('santos');
    const save = JSON.parse(JSON.stringify(r.log.filter((e) => e.type === 'checkpoint').pop().save));
    expect(readSave(EP, save)).toBeNull();
    expect(readSave(SV, newState(EP))).toBeNull();
    const again = createRescuer({ saved: save }), s = again.game.state;
    expect(s.flags['safe:santos']).toBe(true);
    expect(s.left).toBeLessThan(600);
    expect([again.save('tarr'), again.board()]).toEqual([true, true]);
    expect([...s.over.saved].sort()).toEqual(['santos', 'tarr']);
  });
});
