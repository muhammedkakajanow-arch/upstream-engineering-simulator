// The measures of cabin 03 as the game has them, for blender/cabin.py: floor, walls, openings and ceiling lamp.
//   npx vite-node dlc/outbreak/realism/tools/cabin_spec.mjs <out.json>
import { writeFileSync } from 'node:fs';
import { openingsOf } from '../../place/shell.js';
import { ROOMS } from '../../content/incident/place.js';
import { EPISODES } from '../../content/incident/index.js';

export function cabinSpec(id = 'cabin3') {
  const episode = Object.values(EPISODES)[0], room = ROOMS.find((r) => r.id === id);
  const { y, height } = room.floor || episode.plan.floor;
  return { id, x: room.x, z: room.z, y, height, openings: openingsOf(room, episode.doors.filter((d) => d.zone === 'quarters')).map(({ side, from, to }) => ({ side, from, to })) };
}

if (process.argv[2] && process.argv[2].endsWith('.json')) writeFileSync(process.argv[2], JSON.stringify(cabinSpec()));
