// The sound of a moment (pure logic): takes the state of the game and the data of an episode (content/*/sound.js) and says how loud
// everything is that goes on all the time, and which single sounds are due. Everything follows from the time and the state.
import { holds, spaceAt } from '../engine/rules.js';
import { linksOf } from '../engine/graph.js';
import { farAway, floorUnder, hear } from './hear.js';

/** Wind and sea are never the same for long. */
export const weather = (t) => ({ wind: 0.82 + 0.26 * Math.sin(t * 0.31) + 0.16 * Math.sin(t * 0.83 + 1) + 0.08 * Math.sin(t * 2.1), surf: Math.max(0, Math.sin(t * 0.82) + 0.35 * Math.sin(t * 0.37 + 2)) ** 1.6 });

export function createScene(episode, content) {
  const scenes = {}, sceneOf = (zone, doors) => { const s = scenes[zone] || (scenes[zone] = { spaces: episode.spaces, links: linksOf(episode, zone), lone: content.LONE }); s.doors = doors; return s; };
  let far = 0, next = 9, calls = 0, call = 0;
  const earOf = (s) => ({ zone: s.zone, place: s.place, at: [s.at[0], s.at[1] + 1.6, s.at[2]], yaw: s.yaw });
  const value = (v, s) => { if (!Array.isArray(v)) return v; const hit = v.find((x) => holds(x[1], s)); return hit ? hit[0] : 0; };
  /** What the ear gets of a sound. from: { at: [x, y, z], zone, place }; without a zone it is the zone of the player. */
  function ear(s, from, reach) {
    const zone = from.zone || s.zone, at = from.at;
    return hear(sceneOf(s.zone, s.doors), earOf(s), { zone, place: from.place || spaceAt(episode.spaces, zone, at[0], at[1], at[2]), at }, reach);
  }
  return {
    ear,
    floor: (s) => floorUnder(content.FLOORS, s.place, s.at),
    /** How one hears somebody speak: { who, by, ear } or null. */
    voice(id, s) {
      const who = content.VOICES[id];
      if (!who) return null;
      const by = who.by.find((x) => holds(x[1], s))[0];
      const p = s.people[id], at = p ? [p.at[0], p.at[1] + 1.55, p.at[2]] : who.at; // people walk
      const e = by === 'radio' || !at ? null : ear(s, { at, zone: s.zone, place: s.place }, 26);
      return { who, by, ear: { v: e ? e.v : 1, pan: e ? e.pan / 2 : 0, cut: 16000 } };
    },
    /** Once per picture; t: seconds since the game was opened, dt: since the last picture. fan: position of a running fan. Returns { levels, room, play: [[id, ear, caption?]] }. */
    now(s, t, dt, fan = null) {
      const p = content.PLACES[s.place] || content.PLACES.process, w = weather(t), levels = {}, play = [];
      for (const [bed, v] of Object.entries(p.levels)) levels[bed] = value(v, s) * (bed === 'wind' || bed === 'rail' ? w.wind : bed === 'surf' ? w.surf : 1);
      const add = (bed, v) => { levels[bed] = (levels[bed] || 0) + v; };
      for (const m of content.MACHINES) { const e = ear(s, { at: m.at, zone: 'deck', place: m.place }, m.reach); add(m.bed, m.v * e.v * (e.shut ? 0.6 : 1)); }
      if (fan) add('fan', 0.34 * ear(s, { at: fan }, 30).v);
      next -= dt;
      if (next <= 0) {
        const f = farAway(content.FAR[p.far === 'inside' && s.flags.dark && !s.flags.power ? 'dark' : p.far] || [], far);
        far += 1;
        next = f.after;
        if (f.id) play.push([f.id, { v: f.v, pan: f.pan, cut: f.cut }]);
      }
      const a = content.ALARM;
      if (a && holds(a.when, s)) {
        call -= dt;
        if (call <= 0) { calls += 1; call = calls % a.calls ? a.every : a.rest; play.push(['alarm', ear(s, { at: a.at, zone: 'deck', place: a.place }, a.reach), calls % a.calls === 1]); }
      } else { calls = 0; call = 1.5; }
      return { levels, room: p.room, play };
    },
  };
}
