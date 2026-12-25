// The third chapter as the bot plays it (a helper of the tests).
import * as signal from '../content/signal/index.js';
import { createPlayer, DT, placeOf } from './play.js';

export const EP = signal.EPISODES.signal;
export const PLACE = placeOf(EP, signal);
/** What the second chapter hands on when all went well, and when little did. */
export const WELL = ['has:tag', 'count:23', 'rand:in', 'safe:tarr', 'safe:santos', 'safe:ekdal', 'calm:demir', 'barred', 'stays:novy', 'line:radio', 'line:heli'];
export const BADLY = ['count:22', 'rand:out', 'lost:santos', 'stays:ilin', 'line:crane', 'line:flood'];
export const start = (saved = null, carry = WELL) => createPlayer(saved, EP, { grids: PLACE.GRIDS, carry });
const must = (what, r, want = 'used') => { if (r !== want) throw new Error(`${what}: ${r}`); };
const spot = (id) => EP.spots.find((s) => s.id === id);

/** Holds the button until the work is done. */
export function work(p, id) {
  for (let t = 0; t < spot(id).hold + 2 && !p.game.state.done.includes(id); t += DT) p.tick({ hold: true });
  return p.game.state.done.includes(id);
}
export const ask = (p, id, answers = []) => { must(id, p.goUse(id)); if (!p.talk([...answers, 'go'])) throw new Error(id + ' does not end'); };
export const lines = (p, two) => { if (p.game.state.doors['d-switch'].state !== 'open') must('d-switch', p.goUse('d-switch')); must('s-lines', p.goUse('s-lines')); if (!p.game.setPower(two)) throw new Error('the board refuses ' + two); p.wait(0.5); };

/** From the control room to the vessel on the radio. */
export function call(p, { word = 'a', aloud = false } = {}) {
  p.tick();
  ask(p, 's-saar', ['twice', 'learn', word]);
  p.wait(0.5);
  if (!p.game.state.power.radio) lines(p, ['radio', 'crane']);
  must('up', p.climb('l-mast', 'foot'), 'top');
  must('note', p.goUse('s-mastnote'));
  must('feeder', p.goUse('s-feeder'));
  if (!work(p, 's-feeder')) throw new Error('the cable is not joined');
  ask(p, 's-mast', ['who', aloud ? 'aloud' : 'paper', 'list']);
  p.wait(6);
  must('down', p.climb('l-mast', 'top'), 'foot');
  return p;
}
/** Everybody who can be brought to the others. search: with every question that says something about them. */
export function gather(p, { ring = 'no', search = true } = {}) {
  const s = () => p.game.state;
  ask(p, 's-tan', ['two', 'down']);
  ask(p, 's-falk', search ? ['dog', 'other', 'come'] : ['come']);
  if (s().power.heli) ask(p, 's-moe', ['wands', 'lit']); else ask(p, 's-moe', ['wands', 'go']);
  if (s().flags.ringing || ring !== 'none') { p.walk([14.2, 14, -11.6], { near: 0.6 }); p.wait(1); if (s().flags.ringing && !s().flags.answered) ask(p, 's-ring', [ring]); }
  ask(p, 's-vild', ['perin']);
  must('w-in', p.goUse('w-in'));
  ask(p, 's-odell', ['boat', 'code']);
  p.wait(0.5);
  ask(p, 's-ruth', ['fever', 'come']);
  ask(p, 's-reis', ['plates', 'come']);
  must('w-out', p.goUse('w-out'));
  return p;
}
/** Kool out of his cabin and through the corridor, while the other one is somewhere else. Returns whether he got out. */
export function lead(p) {
  const s = () => p.game.state, far = (d) => s().zone !== 'quarters' || (s().threat.mode === 'patrol' && p.far() > d), kool = () => s().people.kool.mode;
  const over = () => s().flags['here:kool'] || s().flags['lost:kool'];
  for (let n = 0; n < 30 && !over(); n++) {
    if (s().zone !== 'quarters') { if (['out', 'aft'].includes(kool())) { p.wait(1); continue; } must('w-in', p.goUse('w-in')); }
    for (let i = 0; i < 60 && !far(7); i++) p.wait(0.5);
    const stop = () => !far(3.5), gait = () => (p.far() < 8 ? 'quiet' : 'walk');
    if (kool() !== 'follow') {
      if (s().doors['d-cabin1'].state !== 'open') { const r = p.goUse('d-cabin1', { gait, stop }); if (r !== 'used') { p.goUse('w-out', { gait: 'run' }); p.wait(4); continue; } }
      if (p.goUse('s-kool', { gait, stop }) !== 'used') { p.goUse('w-out', { gait: 'run' }); p.wait(4); continue; }
      p.talk(['up', 'come', 'go']);
    }
    p.walk([14.9, 7, 0], { gait: 'walk', near: 1 });
    for (let i = 0; i < 40 && kool() === 'follow' && Math.hypot(s().people.kool.at[0] - s().at[0], s().people.kool.at[2] - s().at[2]) > 4; i++) p.wait(0.25);
    p.goUse('w-out');
    p.wait(1);
  }
  return Boolean(s().flags['here:kool']);
}
/** At the muster: talks to everybody who is there and has two voices checked. */
export function round(p, checks = ['tan', 'novy']) {
  p.walk([21.6, 0, 9.2], { near: 0.6 });
  p.wait(60); // whoever is still on the way arrives
  ask(p, 's-brandt', ['who', 'blue']);
  must('s-idris', p.goUse('s-idris'));
  for (const o of ['check', checks[0], 'more', 'check', checks[1], 'more']) p.game.choose(o);
  p.talk(['demir', 'go']);
  for (const id of ['ilin', 'novy', 'ekdal', 'santos', 'aune', 'havlik', 'perin', 'tarr']) if (EP.spots.some((q) => q.id === 's-' + id) && (p.game.state.people[id] || {}).mode === 'muster') ask(p, 's-' + id, ['hand', 'cap', 'sleep', 'eats']);
  return p;
}
/** The list as the evidence says, or as `marks` says; then to the radio. */
export function send(p, marks = null) {
  must('s-board', p.goUse('s-board'));
  const g = p.game;
  for (const c of g.crew()) { const m = marks ? marks[c.id] || marks.all : g.proofOf(c); if (m && m !== 'stays') g.mark(c.id, m); }
  ask(p, 's-radio', ['read', 'yes']);
  p.wait(3);
  return p;
}
/** Down to the vessel; the answers there decide how it ends. */
/** Until the vessel is at the jetty. */
export const berth = (p) => { for (let i = 0; i < 60 && !p.game.state.flags.berthed; i++) p.wait(1); return p; };
export function leave(p, answers) {
  berth(p);
  must('s-boat', p.goUse('s-boat'));
  p.talk(answers);
  p.wait(0.5);
  return p.game.state.over;
}
