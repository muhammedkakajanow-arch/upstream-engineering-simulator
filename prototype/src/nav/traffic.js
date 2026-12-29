// People on their rounds and vehicles on their way take care of each other and of the player (ROADMAP 1h.1).
// Pure logic on top of ./navGrid.js and ./bodies.js: no DOM, no three.js, no chance. A figure walks its round,
// goes around what stands there and waits for what drives; a vehicle looks along its own way and stops in front
// of anybody. ILLUSTRATIVE (Class C): speeds and distances are chosen for a believable picture. They are no
// traffic rule and no safe distance for a real site.
import { floorAt } from './navGrid.js';
import { createBodies, overlap, PERSON } from './bodies.js';

export const WALKING = { speed: 1.15, look: 2.1, carrot: 1.3, room: 0.14, turn: 6, spin: 4, ease: 5, ahead: 1.3 };
export const DRIVING = { gap: 2.4, room: 0.5, soft: 1.5, brake: 4.5, pull: 1.0, look: 45, ahead: 1.1 };
const STEP = 0.05; // longest piece of a frame, s: a slow picture must not let anybody jump over another

/** The pipe that turns in the middle of the drill floor. */
export const drillString = (floorY) => ({ x: 0, y: floorY, z: 0, r: 0.16, h: 16 });

/** Position on a closed way-point route after `dist` metres: { x, z, yaw, length }. */
export function routePoint(route, dist) {
  const n = route.length;
  let length = 0;
  for (let i = 0; i < n; i++) { const a = route[i], b = route[(i + 1) % n]; length += Math.hypot(b[0] - a[0], b[1] - a[1]); }
  let d = ((dist % length) + length) % length, i = 0, l = 0;
  for (; ; i = (i + 1) % n) { const a = route[i], b = route[(i + 1) % n]; l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (d <= l) break; d -= l; }
  const a = route[i], b = route[(i + 1) % n], f = l ? d / l : 0;
  return { x: a[0] + (b[0] - a[0]) * f, z: a[1] + (b[1] - a[1]) * f, yaw: Math.atan2(b[0] - a[0], b[1] - a[1]), length };
}

/** A way for wheels as a table of points: at(d) -> { x, z, tx, tz } after d metres. pointAt(share) -> [x, z]. */
export function createWay(pointAt, length, closed, step = 0.5) {
  const n = Math.max(2, Math.ceil(length / step)), X = new Float64Array(n + 1), Z = new Float64Array(n + 1), DX = new Float64Array(n + 1), DZ = new Float64Array(n + 1);
  for (let i = 0; i <= n; i++) [X[i], Z[i]] = pointAt(i / n);
  for (let i = 0; i <= n; i++) { // heading at every point, from its neighbours, so that it turns without steps
    const a = i > 0 ? i - 1 : closed ? n - 1 : 0, b = i < n ? i + 1 : closed ? 1 : n;
    DX[i] = X[b] - X[a];
    DZ[i] = Z[b] - Z[a];
  }
  return {
    length, closed,
    at(d) {
      const s = (closed ? ((d % length) + length) % length : Math.max(0, Math.min(length, d))) / length * n, i = Math.min(n - 1, Math.floor(s)), f = s - i;
      const dx = DX[i] + (DX[i + 1] - DX[i]) * f, dz = DZ[i] + (DZ[i + 1] - DZ[i]) * f, l = Math.hypot(dx, dz) || 1;
      return { x: X[i] + (X[i + 1] - X[i]) * f, z: Z[i] + (Z[i + 1] - Z[i]) * f, tx: dx / l, tz: dz / l };
    },
  };
}

const TURNS = [0, 0.3, -0.3, 0.6, -0.6, 0.95, -0.95, 1.35, -1.35, 1.8, -1.8];
const angle = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/**
 * people: figures of ../scene/crew.js { id, route, dist, pos, yaw, go, stride }; vehicles: { id, way, dist, cruise, half: [hx, hz], h };
 * things: bodies that stay; origin: [x, z] from which the people count (the platform has its own middle).
 */
export function createTraffic({ grid = null, people = [], vehicles = [], things = [], origin = [0, 0] }) {
  const bodies = createBodies(), [ox, oz] = origin;
  things.forEach((t, i) => bodies.put('thing' + i, { kind: 'thing', ...t }));
  const walkers = people.filter((p) => p.route);
  const show = (p) => bodies.put(p.id, { kind: 'person', x: p.pos.x + ox, y: p.pos.y, z: p.pos.z + oz, r: PERSON.r, h: PERSON.h });
  const wheels = (v) => { const q = v.way.at(v.dist); bodies.put(v.id, { kind: 'vehicle', x: q.x, y: v.y || 0, z: q.z, hx: v.half[0], hz: v.half[1], yaw: Math.atan2(-q.tz, q.tx), h: v.h, vx: q.tx * (v.v || 0), vz: q.tz * (v.v || 0) }); };
  for (const p of people) {
    if (p.route) { const q = routePoint(p.route, p.dist); p.pos.x = q.x; p.pos.z = q.z; p.yaw = q.yaw; }
    p.go = 0;
    p.bias = 0;
    show(p);
  }
  for (const v of vehicles) { v.v = v.cruise; v.heldBy = null; v.held = 0; wheels(v); }

  /** Free metres for a figure from (x, z) along a heading; a vehicle counts from where it is to where it will be. */
  function room(id, x, y, z, a) {
    const dx = Math.sin(a), dz = Math.cos(a), R = PERSON.r + WALKING.room;
    let h = y;
    for (let d = 0.15; d <= WALKING.look; d += 0.15) {
      const px = x + dx * d, pz = z + dz * d;
      if (grid) { h = floorAt(grid, px, pz, h); if (h === null) return d - 0.15; }
      for (const b of bodies) {
        if (b.id === id || y > b.y + b.h || y + PERSON.h < b.y) continue;
        let o = overlap(b, px, pz, R);
        if (!o && b.kind === 'vehicle') for (let k = 0.3; k <= WALKING.ahead && !o; k += 0.25) o = overlap(b, px - b.vx * k, pz - b.vz * k, R);
        if (!o) continue;
        const now = overlap(b, x, z, R);
        if (now && dx * now[0] + dz * now[1] > 0.1) continue; // already close to it: the way out is free
        return d - 0.15;
      }
    }
    return WALKING.look;
  }

  function walk(p, dt) {
    if (p.led) { show(p); return; } // a lesson says where this person is
    if (p.heed || p.stay) { // somebody speaks to this person, or there is something to do here (../people/company.js)
      p.go = Math.max(0, p.go - dt * WALKING.ease);
      p.vx = p.vz = 0;
      show(p);
      Object.assign(bodies.get(p.id), { vx: 0, vz: 0 });
      return;
    }
    const x = p.pos.x + ox, z = p.pos.z + oz, y = p.pos.y, aim = routePoint(p.route, p.dist + WALKING.carrot);
    const want = Math.atan2(aim.x + ox - x, aim.z + oz - z);
    let best = null;
    for (const t of TURNS) {
      const free = room(p.id, x, y, z, want + t), score = free - Math.abs(t) * 0.55 - Math.abs(t - p.bias) * 0.25 - (free < 0.3 ? 3 : 0);
      if (!best || score > best.score + 1e-9) best = { t, free, score };
      if (t === 0 && free >= WALKING.look && Math.abs(p.bias) < 0.2) break;
    }
    p.bias += (best.t - p.bias) * Math.min(1, dt * 4);
    const speed = WALKING.speed * (p.pace || 1) * Math.max(0, Math.min(1, (best.free - 0.12) / 0.7));
    p.go += (speed / WALKING.speed - p.go) * Math.min(1, dt * WALKING.ease);
    if (best.free < 0.13) p.go = 0;
    const a = want + best.t, s = p.go * WALKING.speed * dt;
    p.vx = p.vz = 0;
    if (s > 1e-5) {
      // straight, or along the edge of what is built when the corner of a cell is in the way
      let to = null;
      const before = bodies.hit(x, y, z, PERSON.r, PERSON.h, p.id);
      for (const [nx, nz] of [[x + Math.sin(a) * s, z + Math.cos(a) * s], [x + Math.sign(Math.sin(a)) * s, z], [x, z + Math.sign(Math.cos(a)) * s]]) {
        const floor = grid ? floorAt(grid, nx, nz, y) : y, after = floor === null ? null : bodies.hit(nx, y, nz, PERSON.r, PERSON.h, p.id);
        if (floor !== null && !(after && after.depth > (before ? before.depth : 0))) { to = [nx, floor, nz]; break; }
      }
      if (to) {
        const [nx, floor, nz] = to;
        p.pos.x = nx - ox;
        p.pos.z = nz - oz;
        p.pos.y = floor;
        p.stride += s;
        p.vx = Math.sin(a) * p.go * WALKING.speed;
        p.vz = Math.cos(a) * p.go * WALKING.speed;
        const round = angle(a - p.yaw) * Math.min(1, dt * WALKING.turn), most = WALKING.spin * dt;
        p.yaw += Math.max(-most, Math.min(most, round));
      } else p.go = 0;
    }
    // how far along the round that is: the nearest point of the piece that lies ahead
    let near = Infinity, on = 0;
    for (let d = 0; d <= WALKING.carrot + 1e-9; d += 0.1) { const q = routePoint(p.route, p.dist + d), l = Math.hypot(q.x - p.pos.x, q.z - p.pos.z); if (l < near - 1e-6) { near = l; on = d; } }
    p.dist += on;
    show(p);
    Object.assign(bodies.get(p.id), { vx: p.vx, vz: p.vz });
  }

  /** Free metres in front of the bumper, along the way the vehicle will take, and who is in it. */
  function ahead(v) {
    const [hx, hz] = v.half, reach = hx + Math.min(DRIVING.look, DRIVING.gap + 1 + (v.cruise * v.cruise) / (2 * DRIVING.soft)), R = hz + DRIVING.room;
    let found = null;
    for (const b of bodies) {
      if (b.id === v.id || b.kind === 'thing' || (v.y || 0) > b.y + b.h || (v.y || 0) + v.h < b.y) continue;
      const me = bodies.get(v.id);
      if (Math.hypot(b.x - me.x, b.z - me.z) > reach + (b.hx || b.r) + 3) continue;
      const moving = b.kind !== 'vehicle' && Math.hypot(b.vx, b.vz) > 0.2;
      for (let s = hx; s <= reach; s += 0.5) {
        const q = v.way.at(v.dist + s);
        if (!overlap(b, q.x, q.z, R) && !(moving && overlap({ ...b, x: b.x + b.vx * DRIVING.ahead, z: b.z + b.vz * DRIVING.ahead }, q.x, q.z, R))) continue;
        if (!found || s - hx < found.free) found = { free: s - hx, by: b };
        break;
      }
    }
    return found;
  }

  function drive(v, dt) {
    const f = ahead(v), want = f ? Math.min(v.cruise, Math.sqrt(2 * DRIVING.soft * Math.max(0, f.free - DRIVING.gap))) : v.cruise;
    v.v = want < v.v ? Math.max(want, v.v - DRIVING.brake * dt) : Math.min(want, v.v + DRIVING.pull * dt);
    if (v.v < 0.02 && want === 0) v.v = 0;
    const was = v.dist;
    v.dist = v.way.closed ? (v.dist + v.v * dt) % v.way.length : v.dist + v.v * dt;
    if (!v.way.closed && v.dist >= v.way.length) v.dist = 0;
    v.heldBy = f && v.v < 0.15 ? f.by.id : null;
    wheels(v);
    // it never drives into anybody, not even one who steps in front of the wheels
    const me = bodies.get(v.id);
    for (const b of bodies) {
      if (b.kind !== 'person' || me.y > b.y + b.h || me.y + me.h < b.y || !overlap(me, b.x, b.z, b.r)) continue;
      const deep = overlap(me, b.x, b.z, b.r)[2];
      v.dist = was;
      wheels(v);
      const old = overlap(bodies.get(v.id), b.x, b.z, b.r);
      if (old && old[2] >= deep) { v.dist = was + v.v * dt; wheels(v); continue; } // it leaves him behind
      v.v = 0;
      v.heldBy = b.id;
      Object.assign(bodies.get(v.id), { vx: 0, vz: 0 });
      break;
    }
    v.held = v.heldBy ? v.held + dt : 0;
  }

  return {
    bodies, walkers, vehicles, people, origin,
    /** Before the picture: everybody one step further. player: the walker of ./walker.js, or null while nobody walks. */
    step(dt, player = null) {
      if (player) bodies.put('player', { kind: 'person', x: player.x, y: player.y, z: player.z, r: PERSON.r, h: PERSON.h, vx: player.vx, vz: player.vz }); else bodies.drop('player');
      const total = Math.min(Math.max(dt, 0), 0.5), n = Math.max(1, Math.ceil(total / STEP));
      for (let i = 0; i < n; i++) { for (const p of walkers) walk(p, total / n); for (const v of vehicles) drive(v, total / n); }
    },
    /** People that something else moves (a lesson) are where they are now. */
    refresh() { for (const p of people) if (!p.route) show(p); },
    /** The vehicle that waits for the player, or null: { id, seconds }. */
    get waiting() { const v = vehicles.find((q) => q.heldBy === 'player'); return v ? { id: v.id, seconds: v.held } : null; },
  };
}
