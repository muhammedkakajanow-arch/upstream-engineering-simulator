// First / third person movement on the navigation grid (ROADMAP 1d.1). Pure logic: no DOM,
// no three.js. Presentation only; it never touches the simulation.
import { floorAt } from './navGrid.js';

export const WALK = {
  eye: 1.68, // m above the feet
  speed: 2.6, // m/s: a brisk game walk
  run: 5.6,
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

/**
 * input: { forward, right } in -1..1 and run. yaw 0 looks to -z, positive yaw turns left.
 * Long frames are split so that a slow frame cannot tunnel through an obstacle.
 */
export function stepWalker(w, input, grid, dt) {
  let f = input.forward || 0, r = input.right || 0;
  const mag = Math.hypot(f, r);
  if (mag > 1) { f /= mag; r /= mag; }
  const speed = input.run ? WALK.run : WALK.speed;
  const sin = Math.sin(w.yaw), cos = Math.cos(w.yaw);
  const tx = (-sin * f + cos * r) * speed, tz = (-cos * f - sin * r) * speed;
  const total = Math.min(Math.max(dt, 0), 0.5);
  const n = Math.max(1, Math.ceil(total / 0.02));
  const h = total / n;
  const x0 = w.x, z0 = w.z;
  for (let i = 0; i < n; i++) {
    const k = 1 - Math.exp(-WALK.accel * h);
    w.vx += (tx - w.vx) * k;
    w.vz += (tz - w.vz) * k;
    const nx = w.x + w.vx * h, nz = w.z + w.vz * h;
    let y = floorAt(grid, nx, nz, w.y);
    if (y !== null) { w.x = nx; w.z = nz; w.y = y; continue; }
    // slide along the obstacle: try one axis at a time
    y = floorAt(grid, nx, w.z, w.y);
    if (y !== null) { w.x = nx; w.y = y; w.vz = 0; continue; }
    y = floorAt(grid, w.x, nz, w.y);
    if (y !== null) { w.z = nz; w.y = y; w.vx = 0; continue; }
    w.vx = 0;
    w.vz = 0;
  }
  const dist = Math.hypot(w.x - x0, w.z - z0);
  w.moving = dist > 0.002;
  w.stride += dist;
  w.eyeY += (w.y + WALK.eye - w.eyeY) * (1 - Math.exp(-WALK.climbRate * total));
  return w;
}
