// A player without a screen: walks on the same grids as the real one and presses the same button.
import { readFileSync } from 'node:fs';
import { createGame } from '../engine/game.js';
import { doorBox, ladderBoxes, makeFloor, solidBox, withFloors, without } from '../engine/floor.js';
import { EPISODE as EP } from '../content/incident/episode1.js';
import * as incident from '../content/incident/index.js';
import { buildDecks, buildPlace } from '../place/build.js';
import { decodeNavGrid, makeLadder, startClimb } from '../host.js';
import { route } from './route.js';

const file = readFileSync(new URL('../../../public/assets3d/offshore/platform_nav.bin', import.meta.url));
const deck = decodeNavGrid(file.buffer.slice(file.byteOffset, file.byteOffset + file.length));
/** The walking grids of a place. What the game puts on the decks and into the rooms there stands in the way, as on the stage (world/index.js). */
export function placeOf(ep, { ROOMS, DECKS }) {
  const doors = ep.doors.filter((d) => d.zone === 'quarters');
  const SOLIDS = [...buildPlace(ROOMS, doors, ep.plan.floor).rooms, ...buildDecks(DECKS)].flatMap((r) => r.solids.map((b) => ({ at: r.id, b })));
  return { SOLIDS, GRIDS: { deck: without(withFloors(deck, ep.floors), SOLIDS.map((s) => solidBox(s.b))), quarters: makeFloor(ep.plan, doors), bare: deck } };
}
export const { SOLIDS, GRIDS } = placeOf(EP, incident);
export const DT = 0.1;
const SPEED = { quiet: 1.2, walk: 2.6, run: 5.6 };

/** ep: the episode; grids: those of its place; carry: flags of the chapter before. */
export function createPlayer(saved = null, ep = EP, { grids = GRIDS, carry } = {}) {
  const game = createGame(ep, saved, carry), log = [], cache = new Map();
  const gridNow = () => {
    const s = game.state, closed = ep.doors.filter((d) => d.zone === s.zone && s.doors[d.id].state !== 'open');
    const here = ep.ladders.filter((l) => l.zone === s.zone), isOpen = (l) => !l.needs || Boolean(s.flags[l.needs]);
    const key = s.zone + closed.map((d) => d.id).join() + here.filter((l) => l.hatch && isOpen(l)).map((l) => l.id).join();
    if (!cache.has(key)) cache.set(key, without(grids[s.zone], [...closed.map((d) => doorBox(d)), ...ladderBoxes(here, isOpen)]));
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
      const pace = typeof gait === 'function' ? gait() : gait;
      let left = SPEED[pace] * DT, p = [...at];
      while (left > 0 && i < way.length) {
        const d = Math.hypot(way[i][0] - p[0], way[i][2] - p[2]);
        if (d <= left) { p = [...way[i]]; left -= d; i += 1; } else { p = [p[0] + ((way[i][0] - p[0]) * left) / d, way[i][1], p[2] + ((way[i][2] - p[2]) * left) / d]; left = 0; }
      }
      game.step(DT, { x: p[0], y: p[1], z: p[2], moving: pace === 'run' ? 'run' : 'walk', quiet: pace === 'quiet' });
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
    const spot = ep.spots.find((s) => s.id === id) || ep.ways.find((w) => w.id === id), door = ep.doors.find((d) => d.id === id);
    const now = () => { const a = spot && (spot.reach && game.where(id) || spot.at); return a ? [a[0], game.state.at[1], a[2]] : [door.at[0], game.state.at[1], door.at[1]]; }; // people walk about
    let at = now();
    const y = spot ? Math.max(...[-17.6, 0, 7, 14, ...ep.floors.map((f) => f.y), ep.plan.floor.y].filter((v) => v <= spot.at[1] - 0.2 || v === -17.6 || v === spot.at[1])) : door.y === undefined ? 7 : door.y;
    for (const near of [1.35, 1.1, 0.9, 1.7, 2.2, 0.7, 3, 4.5, 5.2]) {
      at = now();
      const r = walk([at[0], y, at[2]], { ...opts, near });
      if (r === 'moved' || r === 'stopped') return r;
      at = now();
      face(at[0], at[2]);
      if (r === 'there' && use(id)) return 'used';
    }
    return 'not usable';
  }
  /** Goes to an end of a ladder and climbs with the real movement. turns: { seconds: input } on the way. Returns the climb. */
  function climb(id, end, { run = false, pause = 0 } = {}) {
    const def = ep.ladders.find((l) => l.id === id), l = makeLadder(def), at = end === 'foot' ? [l.stand[0], l.foot[1], l.stand[1]] : [l.land[0], l.top, l.land[1]];
    const r = walk(at, { near: 0.3 });
    if (r !== 'there') return r;
    face(l.foot[0], l.foot[2]);
    const t = game.target();
    if (!t || t.id !== id || t.end !== end) return 'not usable: ' + (t && t.id);
    game.use();
    const s = game.state, start = game.drain();
    log.push(...start.map((e) => ({ t: s.t, ...e })));
    if (!start.some((e) => e.type === 'climb')) return 'refused';
    const w = { x: s.at[0], y: s.at[1], z: s.at[2], yaw: s.yaw, pitch: 0, vx: 0, vz: 0, eyeY: s.at[1] + 1.68, stride: 0, moving: false }, c = startClimb(w, l, end);
    let waited = 0;
    for (let n = 0; w.ride && n < 2000; n++) {
      const half = c.phase === 'climb' && waited < pause && Math.abs(w.y - (l.foot[1] + l.top) / 2) < 0.6;
      if (half) waited += DT;
      c.step({ forward: half ? 0 : end === 'foot' ? 1 : -1, run }, gridNow(), DT);
      if (w.ride && game.target()) return 'something can be used on the ladder';
      tick({ x: w.x, y: w.y, z: w.z, yaw: w.yaw, moving: 'walk', climb: Boolean(w.ride) });
    }
    return c.end;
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
  const far = () => { const s = game.state, t = s.threat; return t.mode === 'away' || s.zone !== ep.threat.zone ? 99 : Math.hypot(t.x - s.at[0], t.z - s.at[2]); };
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
  return { game, log, climb, tick, face, far, repairLine, wait, walk, use, goUse, talk, grid: gridNow, said: (type, id) => log.some((e) => e.type === type && (!id || e.id === id)) };
}
