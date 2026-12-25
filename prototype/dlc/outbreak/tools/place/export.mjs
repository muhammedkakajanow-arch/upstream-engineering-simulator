// Writes the rooms for the light tool: node tools/place/export.mjs <folder> [level]   (see bake.py)
import { mkdirSync, writeFileSync } from 'node:fs';
import { buildPlace, printOf } from '../../place/build.js';
import { grids } from '../../place/volume.js';
import { doorWidth, swingOf } from '../../engine/floor.js';

const [, , out, name = 'incident'] = process.argv;
if (!out) throw new Error('usage: node tools/place/export.mjs <folder> [name of the level in content/]');
mkdirSync(out, { recursive: true });
const { ROOMS, LAMPS, HALLS } = await import(`../../content/${name}/place.js`), { EPISODE } = await import(`../../content/${name}/${name === 'incident' ? 'episode1' : 'episode'}.js`);
const floor = EPISODE.plan.floor, doors = EPISODE.doors.filter((d) => d.zone === 'quarters'), place = buildPlace(ROOMS, doors, floor), { atlas } = place;

// every point of the map: where it is and where it looks
const N = atlas.width * atlas.height, P = new Float32Array(N * 3), NN = new Float32Array(N * 3), space = new Int16Array(N).fill(-1), albedo = new Float32Array(N);
const pos = [], col = [], tri = [], triAt = [], triRoom = [];
let base = 0;
place.rooms.forEach((r, room) => {
  for (const v of r.pos) pos.push(v);
  for (const v of r.col) col.push(v);
  for (let i = 0; i < r.index.length; i += 3) {
    const k = [r.index[i], r.index[i + 1], r.index[i + 2]];
    tri.push(...k.map((v) => v + base));
    triRoom.push(room);
    const at = k.flatMap((v) => [r.at[v * 2], r.at[v * 2 + 1]]);
    triAt.push(...at);
    if (at[0] < 0) continue;
    const [ax, ay, bx, by, cx, cy] = at, area = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
    if (Math.abs(area) < 1e-9) continue;
    const mid = [0, 1, 2].map((q) => (r.pos[k[0] * 3 + q] + r.pos[k[1] * 3 + q] + r.pos[k[2] * 3 + q]) / 3);
    for (let y = Math.floor(Math.min(ay, by, cy)); y <= Math.max(ay, by, cy); y++) for (let x = Math.floor(Math.min(ax, bx, cx)); x <= Math.max(ax, bx, cx); x++) {
      const px = x + 0.5, py = y + 0.5, w1 = ((px - ax) * (cy - ay) - (cx - ax) * (py - ay)) / area, w2 = ((bx - ax) * (py - ay) - (px - ax) * (by - ay)) / area, w0 = 1 - w1 - w2;
      if (Math.min(w0, w1, w2) < -1e-3) continue;
      const o = y * atlas.width + x;
      for (let q = 0; q < 3; q++) {
        const p = w0 * r.pos[k[0] * 3 + q] + w1 * r.pos[k[1] * 3 + q] + w2 * r.pos[k[2] * 3 + q];
        P[o * 3 + q] = p + Math.sign(mid[q] - p) * Math.min(0.006, Math.abs(mid[q] - p)); // not on the very edge
        NN[o * 3 + q] = w0 * r.nor[k[0] * 3 + q] + w1 * r.nor[k[1] * 3 + q] + w2 * r.nor[k[2] * 3 + q];
      }
      albedo[o] = [0, 1, 2].reduce((a, q) => a + r.col[k[0] * 3 + q] ** 2 * [0.3, 0.55, 0.15][q], 0) * 0.95;
      space[o] = room;
    }
  }
  base += r.pos.length / 3;
});
const write = (f, a) => writeFileSync(`${out}/${f}.bin`, Buffer.from(a.buffer, a.byteOffset, a.byteLength));
write('texel_pos', P); write('texel_nor', NN); write('texel_room', space); write('texel_albedo', albedo);
write('pos', Float32Array.from(pos)); write('col', Float32Array.from(col)); write('tri', Int32Array.from(tri)); write('tri_at', Float32Array.from(triAt)); write('tri_room', Int16Array.from(triRoom));
writeFileSync(`${out}/place.json`, JSON.stringify({
  print: printOf(place), width: atlas.width, height: atlas.height, floor, lamps: LAMPS,
  rooms: ROOMS.map((r) => ({ id: r.id, x: r.x, z: r.z, y: (r.floor || floor).y, top: (r.floor || floor).y + (r.floor || floor).height, hall: HALLS.includes(r.id) })), grids: grids(ROOMS, floor),
  doors: doors.map((d) => ({ id: d.id, at: d.at, side: d.side, w: doorWidth(d), swing: swingOf(d), hall: d.rooms.some((r) => HALLS.includes(r)) })),
}));
console.log('rooms', ROOMS.length, 'triangles', tri.length / 3, 'map', atlas.width, atlas.height, 'print', printOf(place));
