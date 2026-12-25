// A player of «Survival» without a screen: brings people out one after the other, with what the rules give.
import { createPlayer } from './play.js';
import { spaceAt } from '../engine/rules.js';
import { SURVIVAL } from '../content/incident/survival.js';

/** care: false plays without bottles and without stepping aside. */
export function createRescuer({ care = true, saved = null } = {}) {
  const p = createPlayer(saved, SURVIVAL), g = p.game, S = () => g.state, count = { spray: 0, fled: 0 };
  const chased = (d = 6) => S().zone === 'quarters' && S().threat.mode === 'chase' && p.far() < d;
  const slow = () => S().people.kool.mode === 'follow'; // somebody who cannot run, and running can be heard
  const gait = () => (slow() || S().winded || S().breath < 0.08 ? 'walk' : 'run');
  const over = () => Boolean(S().over);
  const leading = () => Object.values(S().people).some((q) => q.mode === 'follow');
  const armed = () => S().kit.spray > 0;
  /** What one does with it close behind: a cloud, or out into the open. */
  function help() {
    if (!care || over()) return;
    const t = S().threat;
    p.face(t.x, t.z);
    const k = g.second();
    if (k && k.alt === 'spray') { g.useAlt(); count.spray += 1; return; }
    if (!leading() && S().zone === 'quarters') { count.fled += 1; p.goUse('w-out', { gait }); p.wait(4); }
  }
  /** Opens the shut doors between here and a place. */
  function doors(id) {
    const at = g.where(id) || SURVIVAL.ways.find((w) => w.id === id)?.at, room = at && spaceAt(SURVIVAL.spaces, S().zone, at[0], 7.5, at[2]);
    for (const d of SURVIVAL.doors) if (d.zone === S().zone && d.rooms && d.lock !== 'never' && S().doors[d.id].state !== 'open' && (d.rooms.includes(S().place) || d.rooms.includes(room)) && d.id !== 'd-wash') p.goUse(d.id, { gait, stop: () => chased() || over() });
  }
  /** Goes there and uses it; false when it does not come to that. */
  function reach(id, tries = 40) {
    const inside = S().zone === 'quarters' && !id.startsWith('w-'), stop = () => over() || (chased() && care && (armed() || (!leading() && inside)));
    for (let n = 0; n < tries && !over(); n++) {
      if (inside && S().zone !== 'quarters') enter(); // it had to begin again from the last save
      const r = p.goUse(id, { gait, stop });
      if (r === 'used') return true;
      if (r === 'no way' || r === 'not usable') doors(id);
      if (r === 'stopped') { help(); if (inside && !over()) enter(); }
      p.wait(0.3);
    }
    return false;
  }
  const enter = () => {
    if (S().zone !== 'quarters' && p.goUse('w-in', { gait }) !== 'used') return false;
    if (care && !armed() && !S().done.includes('x-spray1')) p.goUse('x-spray1', { gait });
    return true;
  };
  const out = () => {
    if (S().zone !== 'quarters') return true;
    if (leading()) {
      p.walk([14.9, 7, 0], { gait, near: 1, stop: () => over() || !leading() || (chased() && care && armed()) });
      for (let i = 0; i < 60 && !over() && Object.values(S().people).some((q) => q.mode === 'follow' && Math.hypot(q.at[0] - S().at[0], q.at[2] - S().at[2]) > 4); i++) { if (chased()) help(); p.wait(0.2); }
    }
    return reach('w-out');
  };
  /** Nothing begins while it is near and looking. */
  const quiet = () => { for (let i = 0; i < 100 && care && !over() && (S().threat.mode !== 'patrol' || p.far() < 7); i++) { if (chased()) { help(); enter(); } else p.wait(0.3); } };
  const gone = (id) => Boolean(S().flags['safe:' + id] || S().flags['lost:' + id]);
  function lead(id, talk, words) {
    for (let n = 0; n < 12 && !over() && !gone(id); n++) {
      enter();
      if (S().people[id].mode !== 'follow') { if (!reach(talk)) return false; quiet(); if (!S().talk && !reach(talk)) return false; p.talk(words); if (care && !armed() && id === 'tan') p.goUse('x-spray4', { gait }); }
      out();
      for (let i = 0; i < 40 && !gone(id) && !over() && ['out', 'aft'].includes(S().people[id].mode); i++) p.wait(0.2);
    }
    return Boolean(S().flags['safe:' + id]);
  }
  /** Holds the button at a place that is searched. */
  function search(id, item) {
    for (let n = 0; n < 12 && !S().items.includes(item) && !over(); n++) {
      const spot = SURVIVAL.spots.find((q) => q.id === id);
      enter();
      if (p.walk([spot.at[0] + 0.5, 7, spot.at[2] + 0.5], { gait, near: 0.7, stop: () => chased() || over() }) !== 'there') { if (chased()) help(); else doors(id); continue; }
      p.face(spot.at[0], spot.at[2]);
      for (let i = 0; i < 45 && !S().items.includes(item) && !chased() && !over(); i++) p.tick({ hold: true });
      if (chased()) help();
    }
    return S().items.includes(item);
  }
  const jobs = {
    santos: () => lead('santos', 's-santos', ['name', 'come', 'go']),
    tan: () => lead('tan', 's-tan', ['come', 'go']),
    kool: () => {
      enter();
      if (!S().items.includes('dose')) { if (!search('q-freezer', 'pills') || !reach('s-odell')) return false; p.talk(['kool', 'go']); }
      return lead('kool', 's-kool', ['how', 'up', 'come', 'go']);
    },
    tarr: () => { out(); if (!reach('s-tarr')) return false; p.talk(['boat', 'go']); for (let n = 0; n < 200 && !gone('tarr') && !over(); n++) p.wait(0.5); return Boolean(S().flags['safe:tarr']); },
  };
  const board = (words = ['leave', 'yes']) => { out(); if (!reach('x-boat')) return false; return p.talk(words); };
  return { ...p, count, reach, enter, out, save: (id) => !over() && jobs[id](), board };
}
