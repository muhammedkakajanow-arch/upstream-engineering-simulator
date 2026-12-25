// A player without a screen: walks on the same grids as the real one and presses the same button.
import { readFileSync } from 'node:fs';
import { createGame } from '../engine/game.js';
import { doorBox, makeFloor, without } from '../engine/floor.js';
import { EPISODE as EP } from '../content/incident/episode1.js';
import { decodeNavGrid } from '../host.js';
import { route } from './route.js';

const file = readFileSync(new URL('../../../public/assets3d/offshore/platform_nav.bin', import.meta.url));
const deck = decodeNavGrid(file.buffer.slice(file.byteOffset, file.byteOffset + file.length));
const quarters = makeFloor(EP.plan, EP.doors.filter((d) => d.zone === 'quarters'));
export const GRIDS = { deck, quarters };
export const DT = 0.1;
const SPEED = { quiet: 1.2, walk: 2.6, run: 5.6 };

export function createPlayer(saved = null) {
  const game = createGame(EP, saved), log = [], cache = new Map();
  const gridNow = () => {
    const s = game.state, closed = EP.doors.filter((d) => d.zone === s.zone && s.doors[d.id].state !== 'open');
    const key = s.zone + closed.map((d) => d.id).join();
    if (!cache.has(key)) cache.set(key, without(GRIDS[s.zone], closed.map((d) => doorBox(d))));
    return cache.get(key);
  };
  const note = () => { for (const e of game.drain()) log.push({ t: +game.state.t.toFixed(1), ...e }); };
  const tick = (input = {}) => { const s = game.state; game.step(DT, { x: s.at[0], y: s.at[1], z: s.at[2], ...input }); note(); };
  const wait = (seconds) => { for (let t = 0; t < seconds; t += DT) tick(); };
  /** Walks to the place; 'there', 'no way', 'moved' (somebody took the player elsewhere) or 'stopped' (stop() said so). */
  function walk(to, { gait = 'walk', near = 0.5, stop = null } = {}) {
    const way = route(gridNow(), game.state.at, to, near);
    if (!way) return 'no way';
    let i = 1;
    while (i < way.length) {
      const s = game.state, at = s.at, zone = s.zone;
      let left = SPEED[gait] * DT, p = [...at];
      while (left > 0 && i < way.length) {
        const d = Math.hypot(way[i][0] - p[0], way[i][2] - p[2]);
        if (d <= left) { p = [...way[i]]; left -= d; i += 1; } else { p = [p[0] + ((way[i][0] - p[0]) * left) / d, way[i][1], p[2] + ((way[i][2] - p[2]) * left) / d]; left = 0; }
      }
      game.step(DT, { x: p[0], y: p[1], z: p[2], moving: gait === 'run' ? 'run' : 'walk', quiet: gait === 'quiet' });
      const jumped = game.state.zone !== zone || Math.hypot(game.state.at[0] - p[0], game.state.at[2] - p[2]) > 0.01;
      note();
      if (jumped) return 'moved';
      if (stop && stop()) return 'stopped';
    }
    return 'there';
  }
  const face = (x, z) => { const s = game.state; if (Math.hypot(x - s.at[0], z - s.at[2]) > 0.05) s.yaw = Math.atan2(-(x - s.at[0]), -(z - s.at[2])); };
  const use = (id) => { const t = game.target(); if (!t || t.id !== id) return false; game.use(); note(); return true; };
  /** Goes close to a spot, a door or a way and uses it; closer when something else is nearer. */
  function goUse(id, opts = {}) {
    const spot = EP.spots.find((s) => s.id === id) || EP.ways.find((w) => w.id === id), door = EP.doors.find((d) => d.id === id);
    const at = spot ? [spot.at[0], game.state.at[1], spot.at[2]] : [door.at[0], game.state.at[1], door.at[1]];
    const y = spot ? (spot.at[1] > 6 ? 7 : spot.at[1] > -1 ? 0 : -17.6) : door.y === undefined ? 7 : door.y;
    for (const near of [1.35, 1.1, 0.9, 1.7, 2.2, 0.7, 3, 4.5, 5.2]) {
      const r = walk([at[0], y, at[2]], { ...opts, near });
      if (r === 'moved' || r === 'stopped') return r;
      face(at[0], at[2]);
      if (r === 'there' && use(id)) return 'used';
    }
    return 'not usable';
  }
  /** Answers with the first of the wanted options that is offered, until the conversation is over. */
  function talk(wanted = []) {
    for (let n = 0; game.state.talk && n < 40; n++) {
      const o = game.options();
      game.choose(wanted.find((w) => o.includes(w)) || o[o.length - 1]);
      note();
    }
    return !game.state.talk;
  }
  // ---- a careful player: looks where the one in the corridor is, goes quietly, leaves in time
  const far = () => { const s = game.state, t = s.threat; return t.mode === 'away' || s.zone !== EP.threat.zone ? 99 : Math.hypot(t.x - s.at[0], t.z - s.at[2]); };
  const danger = (d) => game.state.threat.mode === 'chase' || far() < d;
  /** From the switch room to the finished cabinet. Returns how often it had to begin again. */
  function repairLine({ patience = 40, margin = 5 } = {}) {
    for (let n = 1; n <= patience; n++) {
      const s = game.state;
      if (s.flags.line) return n;
      if (s.zone !== 'quarters') { if (goUse('w-in', { gait: 'run' }) !== 'used') return -1; }
      const drop = game.state.dropped.part, stop = () => danger(margin);
      if (drop) { if (walk([drop.at[0], 7, drop.at[2]], { gait: 'quiet', near: 0.9, stop }) === 'there') { face(drop.at[0], drop.at[2]); use('drop:part'); } }
      if (!game.state.dropped.part) {
        const r = walk([20.7, 7, -12.5], { gait: 'quiet', near: 1.1, stop });
        if (r === 'there') { face(20.7, -12.5); while (!game.state.flags.line && !danger(3.2) && game.target() && game.target().id === 's-cabinet') tick({ hold: true }); }
      }
      if (game.state.flags.line) return n;
      if (game.state.zone === 'quarters') { if (walk([14.75, 7, 0], { gait: 'run', near: 1.1 }) === 'there') { face(14.75, 0); use('w-out'); } }
      wait(1);
    }
    return -1;
  }
  return { game, log, tick, face, far, repairLine, wait, walk, use, goUse, talk, grid: gridNow, said: (type, id) => log.some((e) => e.type === type && (!id || e.id === id)) };
}
