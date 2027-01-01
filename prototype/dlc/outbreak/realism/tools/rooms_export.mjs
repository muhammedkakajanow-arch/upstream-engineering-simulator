// The rooms of the game as finished arrays, for blender/rooms.py: every place that has rooms, built by the same
// code as the game builds them.   npx vite-node dlc/outbreak/realism/tools/rooms_export.mjs <out folder>
import { mkdirSync, writeFileSync } from 'node:fs';
import { buildPlace } from '../../place/build.js';
import { openingsOf } from '../../place/shell.js';
import { LAYERS } from '../../place/mesh.js';
import * as incident from '../../content/incident/place.js';
import * as below from '../../content/below/place.js';
import { EPISODES as first } from '../../content/incident/index.js';
import { EPISODES as second } from '../../content/below/index.js';

/** Level -> its rooms and an episode that is played in it (chapter 3 and Survival play in the first one). */
export const LEVELS = { incident: { content: incident, episode: first.investigation }, below: { content: below, episode: second.below } };

export function exportLevel(name) {
  const { content, episode } = LEVELS[name], { ROOMS, LAMPS, HALLS } = content, floor = episode.plan.floor;
  const doors = episode.doors.filter((d) => d.zone === 'quarters'), made = buildPlace(ROOMS, doors, floor);
  const rooms = made.rooms.map((r, i) => {
    const room = ROOMS[i], at = room.floor || floor;
    return { id: r.id, space: i, x: room.x, z: room.z, y: at.y, height: at.height, hall: HALLS.includes(r.id), points: r.pos.length / 3, triangles: r.index.length / 3,
      doors: openingsOf(room, doors).filter((o) => o.door).map(({ side, from, to }) => ({ side, from, to })), marks: r.marks, arrays: r };
  });
  return { name, layers: Object.keys(LAYERS), lamps: LAMPS, rooms };
}

const out = process.argv[process.argv.length - 1];
if (process.argv.length > 2 && !out.endsWith('.mjs') && !out.startsWith('-')) {
  mkdirSync(out, { recursive: true });
  for (const name of Object.keys(LEVELS)) {
    const level = exportLevel(name), parts = [];
    let offset = 0;
    for (const room of level.rooms) {
      const { pos, nor, col, info, index } = room.arrays, layer = Uint8Array.from({ length: room.points }, (_, i) => info[i * 2]);
      room.at = {};
      for (const [key, array] of Object.entries({ pos, nor, col, layer, index })) {
        const bytes = Buffer.from(array.buffer, array.byteOffset, array.byteLength), padded = Buffer.alloc((bytes.length + 3) & ~3);
        bytes.copy(padded);
        room.at[key] = [offset, array.length];
        parts.push(padded);
        offset += padded.length;
      }
      delete room.arrays;
    }
    writeFileSync(`${out}/${name}.bin`, Buffer.concat(parts));
    writeFileSync(`${out}/${name}.json`, JSON.stringify(level));
    console.log(name, level.rooms.length, 'rooms', level.rooms.reduce((a, r) => a + r.triangles, 0), 'triangles');
  }
}
