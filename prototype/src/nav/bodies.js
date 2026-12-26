// Solid things that are not part of the walking grid (ROADMAP 1h.1): people, vehicles, loads on a crane,
// a sign on a post. The grid of ./navGrid.js holds what is built; this holds what moves or was put there
// later. Every body is an upright post (radius r) or an upright box (half sizes hx along its own x, hz across),
// from height y to y + h. A few dozen of them at most, so a list is enough and no physics engine is needed.
// Pure logic: no DOM, no three.js. It pushes apart; it knows no forces and no weights.

export const PERSON = { r: 0.27, h: 1.8 };

/** Shortest way out of body b for a post of radius r at (x, z): [nx, nz, depth], or null when they do not touch. */
export function overlap(b, x, z, r) {
  const dx = x - b.x, dz = z - b.z;
  if (!b.hx) {
    const d = Math.hypot(dx, dz), depth = b.r + r - d;
    if (depth <= 0) return null;
    return d > 1e-6 ? [dx / d, dz / d, depth] : [1, 0, depth];
  }
  // in the frame of the box; its +x points along yaw, as the vehicles of the scene do
  const c = Math.cos(b.yaw || 0), s = Math.sin(b.yaw || 0), lx = dx * c - dz * s, lz = dx * s + dz * c;
  const px = Math.max(-b.hx, Math.min(b.hx, lx)), pz = Math.max(-b.hz, Math.min(b.hz, lz));
  let nx = lx - px, nz = lz - pz, d = Math.hypot(nx, nz), depth = r - d;
  if (depth <= 0) return null;
  if (d > 1e-6) { nx /= d; nz /= d; } else { // the middle of the post is inside the box: out by the nearest side
    const sx = b.hx - Math.abs(lx), sz = b.hz - Math.abs(lz);
    if (sx < sz) { nx = lx < 0 ? -1 : 1; nz = 0; depth = sx + r; } else { nx = 0; nz = lz < 0 ? -1 : 1; depth = sz + r; }
  }
  return [nx * c + nz * s, -nx * s + nz * c, depth];
}
const level = (b, y, h) => y < b.y + b.h && y + h > b.y;

export function createBodies() {
  const all = new Map();
  return {
    /** b: { kind, x, y, z, h, r } or { kind, x, y, z, h, hx, hz, yaw }; vx, vz: its speed, where somebody has to know it. */
    put(id, b) { const old = all.get(id); if (old) Object.assign(old, b); else all.set(id, { id, vx: 0, vz: 0, ...b }); },
    drop(id) { all.delete(id); }, get: (id) => all.get(id) || null, get size() { return all.size; },
    [Symbol.iterator]: () => all.values(),
    /** Everything a post at (x, z) touches: calls fn(body, [nx, nz, depth]). */
    touching(x, y, z, r, h, skip, fn) { for (const b of all.values()) if (b.id !== skip && level(b, y, h)) { const o = overlap(b, x, z, r); if (o) fn(b, o); } },
    /** The deepest contact there: { body, n: [nx, nz], depth } or null. */
    hit(x, y, z, r = PERSON.r, h = PERSON.h, skip = null) {
      let best = null;
      for (const b of all.values()) {
        if (b.id === skip || !level(b, y, h)) continue;
        const o = overlap(b, x, z, r);
        if (o && (!best || o[2] > best.depth)) best = { body: b, n: [o[0], o[1]], depth: o[2] };
      }
      return best;
    },
    /** What hangs above the head at (x, z): the body, or null. */
    above(x, y, z, reach = 0.6) { for (const b of all.values()) if (b.hanging && b.y >= y + 1.2 && overlap(b, x, z, reach)) return b; return null; },
  };
}
