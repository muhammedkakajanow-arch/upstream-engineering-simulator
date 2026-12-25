// The second chapter as the bot plays it (a helper of the tests).
import * as below from '../content/below/index.js';
import { findWay, linksOf } from '../engine/graph.js';
import { createPlayer, DT, placeOf } from './play.js';

export const EP = below.EPISODES.below;
export const PLACE = placeOf(EP, below);
const F = EP.plan.floor.y, INSIDE = EP.spaces.filter((r) => r.zone === 'quarters'), SAFE = 'duty';
export const start = (saved = null, carry = []) => createPlayer(saved, EP, { grids: PLACE.GRIDS, carry });
const roomOf = ([x, , z]) => (INSIDE.find((r) => x >= r.x[0] && x <= r.x[1] && z >= r.z[0] && z <= r.z[1]) || {}).id;
const spot = (id) => EP.spots.find((s) => s.id === id) || EP.ways.find((w) => w.id === id);

/** The state of the game, also after it went back to a checkpoint (then it is another object). */
export const live = (p) => new Proxy({}, { get: (_, k) => p.game.state[k] });

/** How far the one in the passage has to walk to a place (to the player, if none is given); a shut door counts for four metres, as it does for sounds. */
const LINKS = linksOf(EP, 'quarters');
export function apart(p, room = null, at = null) {
  const s = live(p), t = s.threat;
  if (t.mode === 'away' || s.zone !== 'quarters') return 99;
  const way = findWay(LINKS, t.room, [t.x, t.z], room || s.place, at || [s.at[0], s.at[2]], (l) => (l.door && s.doors[l.door].state !== 'open' ? EP.threat.doorDamping : 0));
  return way ? way.length : 99;
}
/** The doors on the way from one room to another, those that cannot be opened from here left out. */
function doorsTo(s, from, to) {
  const seen = { [from]: [] }, list = [from];
  for (const r of list) for (const d of EP.doors) {
    if (!d.rooms || !d.rooms.includes(r) || (d.lock === 'bolt' && !s.doors[d.id].free && d.from !== r) || s.flags[d.shut]) continue;
    const next = d.rooms.find((x) => x !== r);
    if (!seen[next]) { seen[next] = [...seen[r], [d, next]]; list.push(next); }
  }
  return seen[to];
}
/** Walks into a room, through doors. stop(): the bot breaks off. Returns 'there' or why not. */
export function enter(p, to, { gait = 'walk', stop = null } = {}) {
  const s = live(p);
  for (let n = 0; s.place !== to && n < 8; n++) {
    const way = doorsTo(s, s.place, to);
    if (!way || !way.length) return 'no door to ' + to;
    const [d, next] = way[0], sign = d.side === 'z' ? Math.sign(d.at[0] - (roomSide(next, 0))) : Math.sign(d.at[1] - roomSide(next, 1));
    if (s.doors[d.id].state !== 'open') { const r = p.goUse(d.id, { gait, stop }); if (r !== 'used') return r; }
    const beyond = d.side === 'z' ? [d.at[0] - sign * 0.95, F, d.at[1]] : [d.at[0], F, d.at[1] - sign * 0.95], r = p.walk(beyond, { gait, stop, near: 0.25 });
    if (r !== 'there') return r;
  }
  return 'there';
}
const roomSide = (id, k) => { const r = INSIDE.find((q) => q.id === id); return k ? (r.z[0] + r.z[1]) / 2 : (r.x[0] + r.x[1]) / 2; };

/** Goes to a spot in the module and uses it; whoever walks there is avoided. Returns 'used' or what went wrong. */
export function sneak(p, id, { patience = 300, margin = 4.5 } = {}) {
  const s = live(p), at = spot(id), room = at.zone === 'quarters' && roomOf(at.at), danger = () => s.zone === 'quarters' && s.place !== SAFE && (s.threat.mode === 'chase' || apart(p) < margin);
  for (let n = 0; n < patience; n++) {
    if (at.hold && s.done.includes(id)) return 'used';
    if (danger()) { retreat(p); p.wait(2); continue; }
    if (n % 20 === 19 && s.flags['told:bell'] && s.threat.mode !== 'away' && id !== 's-phone' && room !== SAFE) lure(p, ['tank', 'compressor'].includes(room) ? 'pumps' : 'tank');
    if (s.place === SAFE && room && room !== SAFE) { // one hears behind the doors where he is
      const [first] = doorsTo(s, SAFE, room);
      if (apart(p, room, [at.at[0], at.at[2]]) < 8 || (first[0].id === 'd-duty' && apart(p) < 9)) { p.wait(1); continue; }
    }
    const opts = { gait: () => (apart(p) < 10 ? 'quiet' : 'walk'), stop: danger };
    // what was lost when somebody caught the player lies where that happened
    const lost = s.dropped.wheel;
    if (lost && s.zone === lost.zone) { const r = enter(p, roomOf(lost.at), opts); if (r === 'there' && p.walk([lost.at[0], F, lost.at[2]], { ...opts, near: 0.8 }) === 'there') { p.face(lost.at[0], lost.at[2]); p.use('drop:wheel'); } if (s.dropped.wheel) p.wait(1); continue; }
    let r = room && s.zone === 'quarters' ? enter(p, room, opts) : 'there';
    if (r === 'there' && at.noise > 4) { // loud work: behind shut doors, and only while he is far away
      const open = EP.doors.find((d) => d.rooms && d.rooms.includes(room) && s.doors[d.id].state === 'open' && !d.closer);
      if (open) { p.goUse(open.id, opts); continue; }
      if (apart(p) < at.noise + 1) { p.wait(0.5); continue; }
    }
    if (r === 'there') r = p.goUse(id, opts);
    if (r === 'used' && (!at.hold || work(p, id))) return 'used';
    if (r === 'moved') p.wait(1);
  }
  return 'no luck with ' + id;
}
/** Rings a telephone, waits behind the door until he is there. */
export function lure(p, where) {
  const s = live(p);
  if (sneak(p, 's-phone', { patience: 15 }) !== 'used') return false;
  p.talk([where === 'generator' ? 'gen' : where, 'go']);
  if (s.threat.room !== where) enter(p, SAFE);
  for (let t = 0; t < 40 && s.threat.room !== where; t++) p.wait(1);
  return s.threat.room === where;
}
/** Holds the button until the work is done; stops when somebody comes. */
export function work(p, id) {
  const s = live(p);
  for (let t = 0; t < spot(id).hold + 3; t += DT) {
    if (s.done.includes(id)) return true;
    if (s.zone === 'quarters' && (p.far() < 2.2 || (s.threat.mode !== 'patrol' && apart(p) < 9))) return false;
    const now = p.game.target();
    if (!now || now.id !== id) return s.done.includes(id);
    p.tick({ hold: true });
  }
  return false;
}
/** Into a hiding place of the room, back to the people behind their door, or out onto the walkway, or simply away. */
export function retreat(p) {
  const s = live(p);
  if (s.zone !== 'quarters' || s.place === SAFE) return;
  const hole = EP.spots.find((h) => h.hide && roomOf(h.at) === s.place);
  if (hole && s.threat.mode !== 'chase' && s.threat.room !== s.place && p.goUse(hole.id) === 'used') {
    for (let t = 0; t < 60 && s.hidden && (s.threat.mode !== 'patrol' || apart(p) < 7); t++) p.wait(1);
    if (s.hidden) p.use(hole.id);
    return;
  }
  if (enter(p, SAFE, { gait: () => (s.threat.mode === 'chase' ? 'run' : 'quiet') }) === 'there') { p.walk([13.6, F, 3.2], { near: 0.3 }); return; }
  for (const w of ['w-south-out', 'w-north-out']) if (p.goUse(w, { gait: 'run' }) === 'used') { p.wait(6); p.goUse(w.slice(0, 7), {}); return; }
}
/** Rings the tank room, waits behind a door, and drops the bar once it is inside and the door has shut. Returns true when it is held. */
export function cage(p, { tries = 6 } = {}) {
  const s = live(p);
  for (let n = 0; n < tries && !s.flags.barred; n++) {
    if (sneak(p, 's-phone') !== 'used') return false;
    p.talk(['tank', 'go']);
    if (s.threat.room !== 'tank') enter(p, SAFE);
    for (let t = 0; t < 60 && !(s.threat.room === 'tank' && s.doors['d-tank'].state !== 'open'); t += 1) p.wait(1);
    const gone = () => s.threat.room !== 'tank';
    if (enter(p, 'trunk', { stop: gone }) === 'there' && p.goUse('s-bar', { stop: gone }) === 'used') p.tick();
  }
  return Boolean(s.flags.barred);
}
/** Down the hatch, along the walkway and in to the people. first: the first answers at the telephone at the door. */
export function toDuty(p, first = ['not']) {
  p.tick();
  const at = (r, want = 'used') => { if (r !== want) throw new Error(`${r} at ${p.game.state.at.map((v) => v.toFixed(2))}, ${p.game.state.goal}`); };
  at(p.climb('l-hatch', 'top'), 'foot');
  at(p.goUse('s-hood')); p.talk([...first, 'go']); p.wait(1);
  at(p.goUse('w-north')); at(p.goUse('s-knock'));
  if (!work(p, 's-knock')) throw new Error('nobody opens');
  p.walk([13.3, F, 2.4], { near: 0.4 });
  at(p.goUse('s-brandt')); p.talk(['two', 'which', 'diesel', 'how', 'ok']); p.wait(12);
  return p;
}
/**
 * The whole chapter. ekdal: what becomes of the man outside ('in' with a proof, 'kept' behind the other door, 'out': left there);
 * cage: the other one is locked in; demir: he is calmed first; search: everything that can be found; lines: the two that get power; stays: who stays below.
 */
export function chapter(p, { first, ekdal = 'in', cage: lock = true, demir = true, search = true, lines = ['radio', 'heli'], stays = 'novy' } = {}) {
  const s = live(p), must = (what, r) => { if (r !== 'used' && r !== true) throw new Error(`${what}: ${r} in ${s.place}, contacts ${s.allContacts}, rewinds ${s.rewinds}`); };
  // whoever was caught three times is back at the last checkpoint: what is no longer done is done again
  const until = (what, done, run) => { for (let n = 0; !done(); n++) { if (n > 8) throw new Error(`${what} never done, contacts ${s.allContacts}, rewinds ${s.rewinds}`); run(); p.wait(0.5); } };
  toDuty(p, first);
  const talk = (id, answers) => { must(id, sneak(p, id)); p.talk([...answers, 'go']); };
  talk('s-idris', ['tape', 'bell']);
  if (search) { talk('s-ilin', ['eyes']); talk('s-novy', ['c23']); must('hours', sneak(p, 's-hours')); must('bin', sneak(p, 'q-bin')); }
  const caged = () => until('cage', () => s.flags.barred, () => { if (!s.flags['told:bell']) talk('s-idris', ['bell']); cage(p); });
  if (lock) { caged(); must('behind', p.goUse('s-behind')); p.talk(['who', 'go']); }
  until('fuel', () => s.flags.fuel, () => {
    if (!s.items.includes('wheel')) must('wheel', sneak(p, 's-wheel'));
    if (search) for (const id of ['q-medicine', 'q-shelf', 's-burn']) if (!s.done.includes(id)) must(id, sneak(p, id));
    if (!s.flags.southOpen) must('bolt', sneak(p, 's-south'));
    must('out', sneak(p, 'w-south-out'));
    if (ekdal !== 'out' && !s.flags['met:ekdal']) { must('ekdal', p.goUse('s-ekdal')); p.talk(['inside', 'proof', 'go']); }
    if (p.climb('l-valve', 'top') !== 'foot') throw new Error('no way down to the valve');
    if (search) must('tag', p.goUse('s-tag'));
    must('valve', p.goUse('s-valve')); must('turn', work(p, 's-valve')); p.wait(0.5);
    if (p.climb('l-valve', 'foot') !== 'top') throw new Error('no way up from the valve');
  });
  if (ekdal !== 'out') {
    must('ekdal', p.goUse('s-ekdal')); p.talk(['come', 'go']);
    must('in', p.goUse('w-south'));
    must('two', sneak(p, 's-brandt')); p.talk(ekdal === 'in' ? ['tag', 'tape', 'go'] : ['leave', 'go']);
    p.wait(6);
  } else must('in', p.goUse('w-south'));
  if (search) { talk('s-ilin', ['give']); talk('s-novy', ['hand']); if (lock === false) for (const id of ['s-battery1', 's-battery2']) must(id, sneak(p, id)); }
  until('air', () => s.flags.air, () => must('air', sneak(p, 's-air')));
  if (demir) until('demir', () => s.flags['calm:demir'], () => { talk('s-demir', ['number']); p.wait(9); });
  until('start', () => s.flags.running, () => must('start', sneak(p, demir ? 's-start2' : 's-start')));
  p.wait(5);
  until('lines', () => s.flags.power, () => { must('panel', sneak(p, 's-lines')); if (!p.game.setPower(lines)) throw new Error('the board refuses ' + lines); p.wait(1); });
  p.wait(4);
  until('end', () => s.over, () => { must('brandt', sneak(p, 's-brandt')); p.talk([stays, 'yes', 'later']); });
  return s.over;
}
