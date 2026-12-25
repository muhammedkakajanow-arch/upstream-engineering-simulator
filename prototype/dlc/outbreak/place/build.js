// From the description of the rooms to finished arrays (pure logic): the same for the game and for the tool that
// computes the light (tools/place), so that both speak of the same points.
import { createMesh, packCharts, texelOf } from './mesh.js';
import { PARTS } from './parts.js';
import { drawRoom } from './shell.js';

export const ATLAS = 1024; // width of the map of the light in points

function filler(m, y) {
  return (kind, x, z, turn, options = {}, up = 0, tilt = null, mirror = false) => {
    if (up < -1) return; // put away
    if (!PARTS[kind]) throw new Error('no such part: ' + kind);
    m.at(x, y + up, z, turn, () => PARTS[kind](m, options), tilt, mirror);
  };
}
/** The same, and it notes the box of everything that stands in the way of a walker: low enough to bump into, too high to step over. */
function noting(m, y, solids) {
  const put = filler(m, y);
  return (kind, x, z, turn, options = {}, up = 0, tilt = null, mirror = false) => {
    const box = m.measure(() => put(kind, x, z, turn, options, up, tilt, mirror));
    if (!options.free && box[0][1] < y + 1.2 && box[1][1] > y + 0.22) solids.push(box);
  };
}
/** rooms: content (see content/incident/place.js); doors: of the plan; floor: { y, height }. */
export function buildPlace(rooms, doors, floor) {
  const list = rooms.map((r, i) => {
    const m = createMesh();
    m.space(i);
    drawRoom(m, r, doors, floor);
    const y = (r.floor || floor).y, solids = [];
    if (r.fill) r.fill(r.zone === 'deck' ? noting(m, y, solids) : filler(m, y), m);
    return { id: r.id, ...m.build(), solids };
  });
  const all = list.flatMap((r) => r.charts), atlas = packCharts(all, { wide: ATLAS });
  let first = 0;
  for (const r of list) { // from chart and place in it to a point of the map; without a chart: -1
    r.at = new Float32Array((r.luv.length / 3) * 2).fill(-1);
    for (let k = 0; k < r.at.length / 2; k++) if (r.luv[k * 3] >= 0) { const [x, y] = texelOf(atlas.at[first + r.luv[k * 3]], r.luv[k * 3 + 1], r.luv[k * 3 + 2]); r.at[k * 2] = x; r.at[k * 2 + 1] = y; }
    first += r.charts.length;
  }
  return { rooms: list, atlas };
}
/** Things that appear later: no light of their own. */
export function buildLater(rooms, fills, floor) {
  return rooms.map((r, i) => {
    if (!fills[r.id]) return null;
    const m = createMesh({ charts: false });
    m.space(i);
    fills[r.id](filler(m, (r.floor || floor).y), m);
    return { id: r.id, ...m.build() };
  }).filter(Boolean);
}
/**
 * Things out on the decks: no room, no light of their own. places: [{ id, y, fill(put, m) }].
 * Returns { id, ...arrays, solids }: solids are the boxes [[x, y, z], [x, y, z]] of what stands in the way.
 */
export function buildDecks(places) {
  return places.map((q) => {
    const m = createMesh({ charts: false }), solids = [];
    q.fill(noting(m, q.y, solids), m);
    return { id: q.id, ...m.build(), solids };
  });
}
/** A number for the shape of everything that has light of its own: a test compares it with that of the map. */
export function printOf({ rooms, atlas }) {
  let h = 2166136261;
  const eat = (v) => { h = Math.imul(h ^ (Math.round(v * 200) & 0xffff), 16777619) >>> 0; };
  eat(atlas.height);
  for (const r of rooms) for (let i = 0; i < r.pos.length; i += 3) if (r.at[(i / 3) * 2] >= 0) { eat(r.pos[i]); eat(r.pos[i + 1]); eat(r.pos[i + 2]); }
  return h.toString(16);
}
