// First / third person movement on the navigation grid (ROADMAP 1d.1). Pure logic: no DOM,
// no three.js. Presentation only; it never touches the simulation.
import { floorAt } from './navGrid.js';
import { PERSON } from './bodies.js';

export const WALK = {
  eye: 1.68, // m above the feet
  speed: 2.6, // m/s: a brisk game walk
  run: 5.6,
  laden: 0.78, // share of the speed with something in the hands (w.load); nobody runs with it
  accel: 14, // 1/s, velocity smoothing
  climbRate: 9, // 1/s, eye-height smoothing on steps
  pitchMax: 1.35,
};

export function createWalker(x = 0, y = 0, z = 0, yaw = 0) {
  return { x, y, z, eyeY: y + WALK.eye, yaw, pitch: 0, vx: 0, vz: 0, stride: 0, moving: false };
}

export function look(w, dYaw, dPitch) {
  w.yaw = Math.atan2(Math.sin(w.yaw + dYaw), Math.cos(w.yaw + dYaw));
  w.pitch = Math.max(-WALK.pitchMax, Math.min(WALK.pitchMax, w.pitch + dPitch));
}

/** How far (m, up to max) a person can walk straight ahead from here. */
export function freeRun(grid, x, y, z, yaw, max = 6) {
  let h = y;
  for (let d = 0.3; d <= max; d += 0.3) {
    const n = floorAt(grid, x - Math.sin(yaw) * d, z - Math.cos(yaw) * d, h);
    if (n === null) return d - 0.3;
    h = n;
  }
  return max;
}

/** The heading closest to `yaw` that leaves room to walk. */
export function openHeading(grid, x, y, z, yaw, need = 3.5) {
  let best = { yaw, run: -1 };
  for (let k = 0; k < 16; k++) {
    const a = yaw + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * (Math.PI / 8);
    const run = freeRun(grid, x, y, z, a);
    if (run >= need) return a;
    if (run > best.run) best = { yaw: a, run };
  }
  return best.yaw;
}

/** One short step with the present speed; slides along what is built. */
function advance(w, grid, h) {
  const nx = w.x + w.vx * h, nz = w.z + w.vz * h;
  let y = floorAt(grid, nx, nz, w.y);
  if (y !== null) { w.x = nx; w.z = nz; w.y = y; return; }
  // standing in the scenery of the open field (a unit was set down on the spot): walk out of it (1l)
  y = grid.escape ? grid.escape(w.x, w.z, nx, nz, w.y) : null;
  if (y !== null) { w.x = nx; w.z = nz; w.y = y; return; }
  // slide along the obstacle: try one axis at a time
  y = floorAt(grid, nx, w.z, w.y);
  if (y !== null) { w.x = nx; w.y = y; w.vz = 0; return; }
  y = floorAt(grid, w.x, nz, w.y);
  if (y !== null) { w.z = nz; w.y = y; w.vx = 0; return; }
  w.vx = 0;
  w.vz = 0;
}

/** Out of whatever the walker has run into, along its surface and never off the floor; back: where it stood before. */
function keepOff(w, grid, bodies, back) {
  const at = (x, y, z) => bodies.hit(x, y, z, PERSON.r, PERSON.h, 'player');
  let c = at(w.x, w.y, w.z);
  if (!c) return;
  w.touch = c.body;
  for (let k = 0; c && k < 3; k++) {
    const [nx, nz] = c.n, into = w.vx * nx + w.vz * nz, way = c.depth + 1e-3;
    if (into < 0) { w.vx -= into * nx; w.vz -= into * nz; }
    // straight out; along a wall when there is no floor that way
    let free = null;
    for (const [a, b] of [[nx, nz], [nx, 0], [0, nz], [-nz, nx], [nz, -nx]]) { const x = w.x + a * way, z = w.z + b * way, y = floorAt(grid, x, z, w.y); if (y !== null) { free = [x, y, z]; break; } }
    if (!free) break;
    [w.x, w.y, w.z] = free;
    c = at(w.x, w.y, w.z);
  }
  if (!c) return;
  const was = at(...back);
  if (!was || was.depth <= c.depth) { [w.x, w.y, w.z] = back; w.vx = w.vz = 0; } // no room between it and the wall
}

/**
 * input: { forward, right } in -1..1 and run. yaw 0 looks to -z, positive yaw turns left.
 * Long frames are split so that a slow frame cannot tunnel through an obstacle.
 * bodies (./bodies.js, optional): people, vehicles and loads; w.touch is the one the walker leans against.
 */
export function stepWalker(w, input, grid, dt, bodies = null) {
  let f = input.forward || 0, r = input.right || 0;
  const mag = Math.hypot(f, r);
  if (mag > 1) { f /= mag; r /= mag; }
  const speed = w.load ? WALK.speed * WALK.laden : input.run ? WALK.run : WALK.speed;
  const sin = Math.sin(w.yaw), cos = Math.cos(w.yaw);
  const tx = (-sin * f + cos * r) * speed, tz = (-cos * f - sin * r) * speed;
  const total = Math.min(Math.max(dt, 0), 0.5);
  const n = Math.max(1, Math.ceil(total / 0.02));
  const h = total / n;
  const x0 = w.x, z0 = w.z;
  if (bodies) w.touch = null;
  for (let i = 0; i < n; i++) {
    const back = bodies ? [w.x, w.y, w.z] : null;
    const k = 1 - Math.exp(-WALK.accel * h);
    w.vx += (tx - w.vx) * k;
    w.vz += (tz - w.vz) * k;
    advance(w, grid, h);
    if (bodies) keepOff(w, grid, bodies, back);
  }
  const dist = Math.hypot(w.x - x0, w.z - z0);
  w.moving = dist > 0.002;
  w.stride += dist;
  w.eyeY += (w.y + WALK.eye - w.eyeY) * (1 - Math.exp(-WALK.climbRate * total));
  return w;
}
