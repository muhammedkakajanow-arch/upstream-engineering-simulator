// The rooms and places as the source of the game lists them, for the coverage check: independent of the capture.
//   npx vite-node dlc/outbreak/tools/graphics/source_rooms.mjs <file.json>
import { writeFileSync } from 'node:fs';
import * as incident from '../../content/incident/index.js';
import * as below from '../../content/below/index.js';
import * as signal from '../../content/signal/index.js';

const out = {};
for (const [name, pack] of Object.entries({ incident, below, signal })) out[name] = [...new Set([...pack.ROOMS, ...pack.DECK_ROOMS].map((r) => r.id))];
writeFileSync(process.argv[process.argv.length - 1], JSON.stringify(out, null, 1));
