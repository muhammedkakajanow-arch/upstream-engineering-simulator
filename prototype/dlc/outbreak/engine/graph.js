// Rooms and doors as a graph: the way of the threat and the way of a sound (pure logic). Rooms are
// rectangles without an obstacle in the middle; a link is a door or an open passage with a point on
// each side of the wall, so that nobody walks along inside it.

const middle = (p) => [(p.x[0] + p.x[1]) / 2, (p.z[0] + p.z[1]) / 2];
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/**
 * The shortest way from a point in room `from` to a point in room `to`.
 * cost(link) -> extra metres for this link, or Infinity where it is closed.
 * Returns { points: [{ at: [x, z], door }], links: [...], length } or null; door: the one that has to be
 * open on the way to this point.
 */
export function findWay(links, from, start, to, end, cost = () => 0) {
  if (from === to) return { points: [{ at: end, door: null }], links: [], length: dist(start, end) };
  const best = new Map(); // link id -> { length, link, room, prev }
  const open = [];
  const push = (link, room, length, prev) => {
    const extra = cost(link);
    if (!Number.isFinite(extra)) return;
    const l = length + extra, known = best.get(link.id);
    if (known && known.length <= l) return;
    const node = { length: l, link, room, prev };
    best.set(link.id, node);
    open.push(node);
  };
  const other = (link, room) => (link.rooms[0] === room ? link.rooms[1] : link.rooms[1] === room ? link.rooms[0] : null);
  for (const l of links) { const r = other(l, from); if (r) push(l, r, dist(start, l.at), null); }
  let done = null;
  while (open.length) {
    open.sort((a, b) => a.length - b.length || (a.link.id < b.link.id ? -1 : 1)); // the same way every time
    const n = open.shift();
    if (best.get(n.link.id) !== n) continue;
    if (done && n.length >= done.length) break;
    if (n.room === to) { const length = n.length + dist(n.link.at, end); if (!done || length < done.length) done = { length, node: n }; continue; }
    for (const l of links) { if (l === n.link) continue; const r = other(l, n.room); if (r) push(l, r, n.length + dist(n.link.at, l.at), n); }
  }
  if (!done) return null;
  const via = [], points = [];
  for (let n = done.node; n; n = n.prev) {
    via.unshift(n.link);
    points.unshift({ at: n.link.sides[other(n.link, n.room)], door: null }, { at: n.link.sides[n.room], door: n.link.door || null });
  }
  return { points: [...points, { at: end, door: null }], links: via, length: done.length };
}

/** The links of a zone: doors (def.rooms) and open passages. side: the wall runs along x or z. */
export function linksOf(episode, zone) {
  const link = (d, door) => {
    const mid = middle(episode.spaces.find((p) => p.id === d.rooms[0])), k = d.side === 'x' ? 1 : 0;
    const sign = Math.sign(mid[k] - d.at[k]) || 1, at = (s) => (d.side === 'x' ? [d.at[0], d.at[1] + s * 0.65] : [d.at[0] + s * 0.65, d.at[1]]);
    return { id: d.id, door, at: [...d.at], rooms: d.rooms, sides: { [d.rooms[0]]: at(sign), [d.rooms[1]]: at(-sign) } };
  };
  return [
    ...episode.doors.filter((d) => d.zone === zone && d.rooms).map((d) => link(d, d.id)),
    ...(episode.passages || []).filter((p) => p.zone === zone).map((p) => link(p, null)),
  ];
}
export { middle, dist };
