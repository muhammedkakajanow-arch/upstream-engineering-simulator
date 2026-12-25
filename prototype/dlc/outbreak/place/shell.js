// Floors, walls and ceilings of the rooms from their plan (pure logic). A room is a rectangle between the middle
// lines of its walls; each room draws only what is seen from inside, so that rooms behind closed doors need not be
// drawn. ILLUSTRATIVE (Class C) shapes.
export const T = 0.06, DOOR = 2.1; // half a wall, height of an opening

/** Openings in the four sides of a room: { side: 'x-' | 'x+' | 'z-' | 'z+', from, to, door, lo, hi }; lo, hi: only between these heights over the floor (a window, a doorway of the platform). */
export function openingsOf(room, doors) {
  const out = (room.gaps || []).map(([side, from, to, lo, hi]) => ({ side, from, to, door: null, lo, hi }));
  doors.forEach((d) => {
    if (d.zone !== room.zone || !(d.rooms || []).includes(room.id)) return;
    const w = (d.w || 1.1) / 2, k = d.side === 'x' ? 1 : 0, line = d.at[k], [lo, hi] = k ? room.z : room.x, along = d.at[1 - k];
    out.push({ side: (k ? 'z' : 'x') + (Math.abs(line - lo) < Math.abs(line - hi) ? '-' : '+'), from: along - w, to: along + w, door: d.id });
  });
  return out;
}

/** Draws the empty room into the mesh m. y: height of the floor, h: of the room. */
export function drawRoom(m, room, doors, floor) {
  const { y, height: h } = room.floor || floor;
  const [X0, X1] = room.x, [Z0, Z1] = room.z, open = room.open || '', s = room.style, holes = openingsOf(room, doors);
  const x0 = X0 + (open.includes('x-') ? -T : T), x1 = X1 + (open.includes('x+') ? T : -T), z0 = Z0 + T, z1 = Z1 - T, top = y + h;
  m.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], s.floor[0], s.floor[1], { fine: 1.35 });
  m.quad([x0, top, z0], [x1, top, z0], [x1, top, z1], [x0, top, z1], s.ceiling || 0xc9ccc6, s.above || 'panel', { fine: 0.7 });
  // a wall seen from the front: along runs to the right, out points into the room
  const SIDE = { 'x-': [x0, z1, z0, (u, v, d) => [x0 + d, v, z1 - u], (w) => z1 - w], 'x+': [x1, z0, z1, (u, v, d) => [x1 - d, v, z0 + u], (w) => w - z0], 'z-': [z0, x0, x1, (u, v, d) => [x0 + u, v, z0 + d], (w) => w - x0], 'z+': [z1, x1, x0, (u, v, d) => [x1 - u, v, z1 - d], (w) => x1 - w] };
  for (const [side, [, , , p, along]] of Object.entries(SIDE)) {
    if (open.includes(side)) continue;
    const L = side[0] === 'x' ? z1 - z0 : x1 - x0;
    const cut = holes.filter((o) => o.side === side).map((o) => ({ ...o, a: Math.min(along(o.from), along(o.to)), b: Math.max(along(o.from), along(o.to)) })).sort((a, b) => a.a - b.a);
    const wall = (a, b, lo, hi, color, layer, d = 0, opt = {}) => { if (b - a > 0.005 && hi - lo > 0.005) m.quad(p(a, lo, d), p(b, lo, d), p(b, hi, d), p(a, hi, d), color, layer, opt); };
    /** A bar on the wall: front, both long edges and the ends. */
    const bar = (a, b, lo, hi, d, color, layer = 'paint') => {
      wall(a, b, lo, hi, color, layer, d, { light: false });
      m.quad(p(a, hi, d), p(b, hi, d), p(b, hi, 0), p(a, hi, 0), color, layer, { light: false }).quad(p(a, lo, 0), p(b, lo, 0), p(b, lo, d), p(a, lo, d), color, layer, { light: false });
      m.quad(p(a, lo, 0), p(a, lo, d), p(a, hi, d), p(a, hi, 0), color, layer, { light: false }).quad(p(b, lo, d), p(b, lo, 0), p(b, hi, 0), p(b, hi, d), color, layer, { light: false });
    };
    const piece = (a, b, end = top) => {
      if (b - a < 0.01) return;
      const D = s.dado ? Math.min(s.dado[2] || 1, end - y) : 0;
      if (s.dado) { wall(a, b, y, y + D, s.dado[0], s.dado[1], 0, { fine: 1.1, fade: [0.7, 0.7, 1, 1] }); bar(a, b, y + D - 0.015, y + D + 0.015, 0.01, s.trim || 0x8f979a, 'steel'); }
      wall(a, b, y + D, end, s.wall[0], s.wall[1] || 'paint');
      bar(a, b, y, y + 0.09, 0.012, s.foot || 0x30383c, 'rubber');
    };
    let a = 0;
    for (const o of cut) {
      piece(a, o.a);
      if (o.hi !== undefined) {
        if (o.lo > 0.05) piece(o.a, o.b, y + o.lo);
        wall(o.a, o.b, y + o.hi, top, s.wall[0], s.wall[1] || 'paint');
        const F = s.frame || 0xa9afad;
        for (const [u0, u1, v0, v1] of [[o.a - 0.05, o.a, o.lo - 0.05, o.hi + 0.05], [o.b, o.b + 0.05, o.lo - 0.05, o.hi + 0.05], [o.a, o.b, o.hi, o.hi + 0.05], ...(o.lo > 0.05 ? [[o.a - 0.05, o.b + 0.05, o.lo - 0.05, o.lo]] : [])]) {
          const [A, B] = [p(u0, y + Math.max(0, v0), v1 === o.lo ? 0.09 : 0.02), p(u1, y + v1, -0.02)];
          m.box(A.map((v, i) => Math.min(v, B[i])), A.map((v, i) => Math.max(v, B[i])), F, 'paint', { r: 0.005 });
        }
      } else if (o.door) {
        wall(o.a, o.b, y + DOOR, top, s.wall[0], s.wall[1] || 'paint');
        // half of the frame, from the middle of the wall to a little in front of it, and half of the sill
        const F = 0xa9afad, solid = (u0, u1, v0, v1) => { const [A, B] = [p(u0, v0, 0.016), p(u1, v1, -T)]; m.box(A.map((v, i) => Math.min(v, B[i])), A.map((v, i) => Math.max(v, B[i])), F, 'paint', { r: 0.006 }); };
        solid(o.a - 0.07, o.a + 0.02, y, y + DOOR + 0.05); solid(o.b - 0.02, o.b + 0.07, y, y + DOOR + 0.05); solid(o.a + 0.02, o.b - 0.02, y + DOOR - 0.02, y + DOOR + 0.05);
        const [A, B] = [p(o.a, y - 0.03, 0.03), p(o.b, y + 0.008, -T)];
        m.box(A.map((v, i) => Math.min(v, B[i])), A.map((v, i) => Math.max(v, B[i])), 0x9ba1a0, 'steel', { skip: 'y-' });
      }
      a = o.b;
    }
    piece(a, L);
    // coving under the ceiling
    const gap = (o) => !o.door && o.hi === undefined;
    if (!cut.some(gap)) bar(0, L, top - 0.035, top, 0.02, 0xb9bdb7); else { let u = 0; for (const o of cut.filter(gap)) { bar(u, o.a, top - 0.035, top, 0.02, 0xb9bdb7); u = o.b; } bar(u, L, top - 0.035, top, 0.02, 0xb9bdb7); }
  }
}
