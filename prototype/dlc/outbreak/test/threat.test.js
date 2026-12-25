// Nobody can get stuck, and what the one in the corridor hears, sees and does.
import { describe, expect, it } from 'vitest';
import { newState } from '../engine/game.js';
import { holds, spaceAt } from '../engine/rules.js';
import { EPISODE as EP } from '../content/incident/episode1.js';
import { SURVIVAL } from '../content/incident/survival.js';
import { makeLadder } from '../host.js';
import { GRIDS } from './play.js';
import { route } from './route.js';
import { finish, untilPower } from './story.js';

describe('nobody can get stuck', () => {
  it('every place that can be used is within reach on foot or by a ladder, with all doors open', () => {
    const start = { deck: EP.start.at, quarters: EP.ways.find((w) => w.id === 'w-in').to.at };
    for (const p of [...EP.spots, ...EP.ways, ...SURVIVAL.spots.filter((x) => !EP.spots.some((o) => o.id === x.id))]) {
      const y = [-17.6, 0, 7, 14].filter((v) => v <= p.at[1] + 0.1).pop(), grid = GRIDS[p.zone];
      const up = EP.ladders.find((l) => l.zone === p.zone && Math.abs(p.at[1] - 0.6 - l.top) < 0.6 && l.top > 14); // its floor begins where the ladder ends
      const must = [].concat(p.when || []).filter((c) => typeof c === 'string' && c.startsWith('in:')).map((c) => c.slice(3))[0], room = EP.spaces.find((x) => x.id === must && x.x[1] - x.x[0] < 12);
      const within = (v, [a, b]) => Math.max(a + 0.5, Math.min(b - 0.5, v));
      const fits = (way) => { const end = way && way[way.length - 1]; return Boolean(end) && Math.hypot(Math.hypot(end[0] - p.at[0], end[2] - p.at[2]), (p.at[1] - end[1] - 1.1) * 0.6) <= p.reach && (!must || must === spaceAt(EP.spaces, p.zone, ...end)); };
      const ok = [0.5, 0.9, 1.3, 1.8, 2.4, 3.5, 5].filter((n) => n < p.reach).some((near) => fits(up ? route(grid, [...makeLadder(up).land.slice(0, 1), up.top, makeLadder(up).land[1]], [p.at[0], up.top, p.at[2]], near) : route(grid, start[p.zone], [p.at[0], y, p.at[2]], near))
        || (room && fits(route(grid, start[p.zone], [within(p.at[0], room.x), y, within(p.at[2], room.z)], 0.35 * near)))); // from the right side of a wall
      expect([p.id, ok]).toEqual([p.id, true]);
    }
  });
  it('the task always has a place to point at, wherever the player is', () => {
    for (const [ep, goal, list] of [EP, SURVIVAL].flatMap((e) => Object.entries(e.goals).map((g) => [e, ...g]))) for (const space of EP.spaces) for (const items of [[], ['part']]) {
      const s = { ...newState(ep), zone: space.zone, place: space.id, items };
      const found = list.find((x) => holds(x.when, s));
      expect([goal, space.id, Boolean(found && (found.at || found.way || found.dropped || found.who || found.exits))]).toEqual([goal, space.id, true]);
    }
  });
  it('a player who stands still is caught, loses the module where it happened and can go on', () => {
    const p = untilPower(['light', 'cams']), g = p.game;
    p.goUse('w-in');
    p.walk([20.7, 7, -2], { near: 0.5 });
    for (let t = 0; t < 400 && !p.said('caught'); t++) p.wait(1);
    expect(p.said('caught')).toBe(true);
    expect(g.state.items).not.toContain('part');
    expect(g.state.dropped.part.zone).toBe('quarters');
    expect(g.state.place).toBe('lobby');
    expect(g.guide().at).toEqual(g.state.dropped.part.at);
    expect(finish(p, 'in', 'unknown').contacts).toBeGreaterThan(0);
  });
  it('the third contact goes back to the last save, not to the beginning', () => {
    const p = untilPower(['light', 'cams']), g = p.game;
    p.goUse('w-in');
    for (let t = 0; t < 3000 && !p.said('rewind'); t++) { if (g.state.zone === 'quarters') p.walk([20.7, 7, 0], { near: 0.4 }); p.wait(1); if (g.state.zone !== 'quarters') break; }
    expect(p.said('rewind')).toBe(true);
    expect(g.state.flags.power).toBe(true);
    expect(g.state.items).toContain('part');
    expect(g.state.contacts).toBe(0);
    expect(finish(p, 'out', 'n22').rewinds).toBeGreaterThan(0);
  });
});

describe('the one in the corridor', () => {
  /** A short scene: the player stands still at a place, the threat starts at another. */
  function scene({ power, player, threat, doors = {}, hide = null, torch = false, seconds = 20 }) {
    const p = untilPower(power), g = p.game;
    p.goUse('w-in');
    const s = g.state;
    s.at = [player[0], 7, player[1]];
    for (const d of EP.doors.filter((x) => x.zone === 'quarters')) s.doors[d.id].state = doors[d.id] || 'closed';
    p.tick();
    Object.assign(s.threat, { x: threat[0], z: threat[1], room: spaceAt(EP.spaces, 'quarters', threat[0], 7, threat[1]), calm: 0, mode: 'patrol', way: null, goal: null, pause: 99, yaw: threat[2] || 0 });
    s.torch.on = torch;
    if (hide) { const h = EP.spots.find((x) => x.id === hide); s.hidden = hide; s.at = [h.at[0], 7, h.at[2]]; }
    const n = p.log.length;
    p.wait(seconds);
    return { p, g, log: p.log.slice(n), heard: p.log.slice(n).some((e) => e.type === 'threat' && e.id === 'chase') };
  }
  it('sees farther when the corridor is lit', () => {
    // it looks along the corridor (towards +z) at somebody 4.5 m away
    const at = { player: [20.7, 4.5], threat: [20.7, 0, 0], seconds: 2 };
    expect(scene({ ...at, power: ['light', 'cams'] }).heard).toBe(true);
    expect(scene({ ...at, power: ['locks', 'cams'] }).heard).toBe(false);
    expect(scene({ ...at, power: ['locks', 'cams'], torch: true }).heard).toBe(true);
  });
  it('is held by a closed door only while the locks have power', () => {
    const at = { player: [24, -9.5], threat: [20.7, -5], seconds: 40 };
    const run = (power) => {
      const { p, g } = scene({ ...at, power, seconds: 0.2 });
      g.state.threat.pause = 0;
      g.state.threat.mode = 'search';
      g.state.threat.goal = { room: 'cabin1', at: [24, -9.5] };
      g.state.threat.way = null;
      p.wait(12);
      return [g.state.doors['d-cabin1'].state, p.said('caught')];
    };
    expect(run(['locks', 'cams'])).toEqual(['closed', false]);
    expect(run(['light', 'cams'])[0]).toBe('open');
  });
  it('passes by a hiding place unless it saw the player going in', () => {
    const quiet = scene({ power: ['light', 'cams'], player: [25, -1.7], threat: [23, -3], hide: 'h-bunk', seconds: 15 });
    expect(quiet.p.said('caught')).toBe(false);
  });
  it('goes to a fan that was switched on far from the player', () => {
    const { p, g } = scene({ power: ['vent', 'cams'], player: [16.2, 6.8], threat: [20.7, -11], doors: { 'd-mess2': 'open', 'd-mess1': 'open' }, seconds: 0.5 });
    g.state.threat.pause = 0;
    expect(p.goUse('s-hood')).toBe('used');
    p.walk([17, 7, 0], { gait: 'quiet', near: 0.6 });
    p.goUse('w-out', { gait: 'quiet' });
    expect(p.log.some((e) => e.type === 'threat' && e.id === 'listen')).toBe(true);
  });
});
