// The places of the game that nothing new may cover: ladders, the spots one acts on and doors on deck, of every
// chapter and mode.   npx vite-node dlc/outbreak/realism/tools/keep_clear.mjs <out.json>
import { writeFileSync } from 'node:fs';
import { buildDecks } from '../../place/build.js';
import { CUTS as incidentRooms, DECKS as incidentDecks } from '../../content/incident/deck.js';
import { DECKS as belowDecks } from '../../content/below/deck.js';
import { DECKS as signalDecks } from '../../content/signal/deck.js';
import { EPISODES as incident } from '../../content/incident/index.js';
import { EPISODES as below } from '../../content/below/index.js';
import { EPISODES as signal } from '../../content/signal/index.js';

const out = [];
for (const ep of [...Object.values(incident), ...Object.values(below), ...Object.values(signal)]) {
  for (const l of ep.ladders) out.push({ kind: 'ladder', x: l.foot[0], z: l.foot[2], y: [l.foot[1], (l.end || l.top) + 1], r: 1.3 });
  for (const s of ep.spots) if (s.at) out.push({ kind: 'spot', x: s.at[0], z: s.at[2], y: [s.at[1] - 1.6, s.at[1] + 1.2], r: 1.0 });
  for (const d of ep.doors) if (d.zone === 'deck') out.push({ kind: 'door', x: d.at[0], z: d.at[1], y: [d.y === undefined ? 7 : d.y, (d.y === undefined ? 7 : d.y) + 2.4], r: 1.2 });
}
// the rooms that the game builds on the decks, where it takes the platform's own walls out: nothing goes in there
for (const [a, b] of incidentRooms) out.push({ kind: 'room', min: a, max: b });

// what the chapters put on the decks while the game runs: Blender treats it as part of the platform
const things = [incidentDecks, belowDecks, signalDecks].flatMap((list) => buildDecks(list).map((d) => ({ pos: Array.from(d.pos, (v) => Math.round(v * 1000) / 1000), index: Array.from(d.index) })));
writeFileSync(process.argv[2], JSON.stringify({ places: out, things }));
console.log(out.length, 'places to keep clear,', things.length, 'sets of things on the decks');
