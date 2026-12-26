// Climbing a vertical ladder (ROADMAP D3.1, in the simulator since 1h.5). Pure logic: no DOM, no three.js.
//
// The walking grid treats a ladder as an obstacle, and that stays so. Climbing is a movement of its own:
// startClimb() puts a "ride" on the walker, and as long as it is there the camera director lets the ride
// move the walker instead of stepWalker() (cameraDirector.js). Where nothing calls startClimb(), walking
// is what it always was. The ladders of the simulator are in ./ladders.js.
//
// ladder: { id, foot: [x, y, z], top, out: [x, z], pitch, width, end, land: [x, z], stand: [x, z], tight }
//   foot   middle of the ladder at the lower floor        top    height of the upper floor
//   out    horizontal direction to the climber's side     pitch  distance of the rungs, the first one is one pitch above the foot
//   end    height of the upper end of the stiles          land   where one stands above, stand: where one stands below
//   rungs  height up to which there are rungs; above it one holds the stiles
//   turn   how far one turns on the upper landing, to have the way before one's eyes
//   tight  heights of openings that leave little room for a camera behind the climber
// ILLUSTRATIVE (Class C): a game movement, not a rule for the use of ladders.
import { floorAt, nearestFloor } from './navGrid.js';
import { WALK } from './walker.js';

export const CLIMB = {
  speed: 0.95, fast: 1.5, accel: 9, settle: 0.32, // m/s; settle: how fast hands and feet find their rung after a stop
  gap: 0.44, // from the rungs to the middle of the body
  eye: 1.6, hands: 5, // the hands hold five rungs above the opposite foot
  onFoot: 0.65, onTop: 1.5, over: 1.05, off: 0.6, // seconds for getting on and off
  look: 2.2, arm: 2.3, // how far the head turns; length of the camera arm in third person
};
const ease = (t) => t * t * (3 - 2 * t), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), mix = (a, b, k) => a + (b - a) * k;

/** Fills in what a definition leaves out. */
export function makeLadder(d) {
  const l = Math.hypot(...d.out), out = [d.out[0] / l, d.out[1] / l], pitch = d.pitch || 0.32, [x, y, z] = d.foot;
  const rise = Math.floor((d.top - y) / pitch + 0.2) * pitch; // the highest rung a foot needs
  return {
    width: 0.42, end: d.top + 1, rungs: d.top, tight: [], turn: 0, ...d, out, pitch, rise,
    land: d.land || [x - out[0] * 0.62, z - out[1] * 0.62], stand: d.stand || [x + out[0] * 0.74, z + out[1] * 0.74],
  };
}
/** The heading of somebody who looks at the rungs (yaw 0 looks to -z). */
export const facing = (l) => Math.atan2(l.out[0], l.out[1]);
/** Both ends have a floor of the grid under them. */
export const ladderStands = (l, grid) => floorAt(grid, ...at2(l.stand), l.foot[1], 0.15, 0.15) !== null && floorAt(grid, ...at2(l.land), l.top, 0.15, 0.15) !== null;
const at2 = (p) => [p[0], p[1]];

/** end: 'foot' or 'top', where the climber stands. The walker keeps the ride until it has arrived. */
export function startClimb(w, ladder, end) {
  const l = ladder, yaw = facing(l), p = l.pitch;
  const hold = (s) => [l.foot[0] + l.out[0] * CLIMB.gap, l.foot[1] + s, l.foot[2] + l.out[1] * CLIMB.gap];
  const low = p / 2, high = l.rise - p / 2; // one foot on the floor and one on the first rung; both on the highest two
  const c = { ladder: l, from: end, phase: 'on', end: null, t: 0, s: end === 'foot' ? low : high, v: 0, way: end === 'foot' ? 1 : -1, yaw, grip: 0, rungs: 0, arm: CLIMB.arm, step };
  const here = { at: [w.x, w.y, w.z], body: w.yaw };
  const [lx, lz] = l.land, [hx, , hz] = hold(0);
  let keys = end === 'foot'
    ? [{ t: 0, ...here }, { t: CLIMB.onFoot, at: hold(low), body: yaw }]
    : [{ t: 0, ...here }, { t: 0.62, at: [lx, l.top, lz], body: yaw }, { t: 1.1, at: [hx, l.top, hz], body: yaw }, { t: CLIMB.onTop, at: hold(high), body: yaw }];
  c.body = w.yaw;
  Object.assign(w, { ride: c, vx: 0, vz: 0, moving: true });

  function follow() {
    let i = 1;
    while (i < keys.length - 1 && keys[i].t < c.t) i += 1;
    const b = keys[i], a = keys[i - 1], k = ease(Math.min(1, (c.t - a.t) / (b.t - a.t)));
    [w.x, w.y, w.z] = a.at.map((v, j) => mix(v, b.at[j], k));
    const turn = wrap(b.body - a.body), before = c.body;
    c.body = a.body + turn * k;
    w.yaw = wrap(w.yaw + wrap(c.body - before)); // the view turns with the body
    return c.t >= keys[keys.length - 1].t - 1e-9;
  }
  function leave(up, grid) {
    c.phase = up ? 'over' : 'off';
    c.t = 0;
    const from = { t: 0, at: [w.x, w.y, w.z], body: yaw }, to = up ? [lx, l.top, lz] : [l.stand[0], l.foot[1], l.stand[1]];
    // the floor of the grid decides where one stands in the end
    const y = floorAt(grid, to[0], to[2], to[1], 0.3, 0.3), spot = y === null ? nearestFloor(grid, to[0], to[2], to[1], 1.2, 0.3) || to : [to[0], y, to[2]];
    keys = up ? [from, { t: 0.42, at: [hx, l.top, hz], body: yaw }, { t: CLIMB.over, at: spot, body: yaw + l.turn }] : [from, { t: CLIMB.off, at: spot, body: yaw }];
  }
  function step(input, grid, dt) {
    const total = Math.min(Math.max(dt, 0), 0.5), y0 = w.y;
    if (c.phase === 'climb') {
      const n = Math.max(1, Math.ceil(total / 0.02)), h = total / n, want = Math.max(-1, Math.min(1, input.forward || 0)) * (input.run ? CLIMB.fast : CLIMB.speed);
      for (let i = 0; i < n && c.phase === 'climb'; i++) {
        c.v += (want - c.v) * (1 - Math.exp(-CLIMB.accel * h));
        if (Math.abs(want) < 0.05 && Math.abs(c.v) < 0.2) { // a stop: hand and foot that are in the air go to their rung
          c.v = 0;
          const m = (c.s - low) / p, to = low + (c.way > 0 ? Math.ceil(m - 0.08) : Math.floor(m + 0.08)) * p;
          c.s += Math.sign(to - c.s) * Math.min(Math.abs(to - c.s), CLIMB.settle * h);
        } else c.s += c.v * h * (1 + 0.3 * Math.sin((2 * Math.PI * (c.s - low)) / p)); // a push from every rung
        if (Math.abs(c.v) > 0.05) c.way = Math.sign(c.v);
        c.s = Math.min(high, Math.max(low, c.s));
        if (c.s >= high && want > 0.05) leave(true, grid); else if (c.s <= low && want < -0.05) leave(false, grid);
      }
      if (c.phase === 'climb') {
        const [x, y, z] = hold(c.s), sway = Math.sin((Math.PI * (c.s - low)) / p) * 0.022; // the weight goes from one side to the other
        w.x = x + l.out[1] * sway; w.y = y; w.z = z - l.out[0] * sway;
        const r = wrap(w.yaw - yaw);
        if (Math.abs(r) > CLIMB.look) w.yaw = wrap(yaw + Math.sign(r) * CLIMB.look);
      }
      const rung = Math.round((c.s - low) / p);
      if (rung !== c.last) { if (c.last !== undefined) c.rungs += 1; c.last = rung; }
    } else {
      c.t += total;
      const there = follow(), k = Math.min(1, c.t / keys[keys.length - 1].t);
      c.grip = c.phase === 'on' ? Math.max(0, k * 2 - 1) : Math.max(0, 1 - k * 1.6);
      if (there && c.phase === 'on') { c.phase = 'climb'; c.grip = 1; } else if (there) { c.end = c.phase === 'over' ? 'top' : 'foot'; w.ride = null; }
    }
    if (c.phase === 'climb') c.grip = 1;
    const eye = w.y + mix(WALK.eye, CLIMB.eye, c.grip);
    w.eyeY += (eye - w.eyeY) * (1 - Math.exp(-14 * total));
    w.moving = c.phase !== 'climb' || Math.abs(w.y - y0) > 0.001;
    // in an opening the camera comes close
    c.arm = l.tight.some((t) => w.eyeY > t - 1.5 && w.eyeY < t + 1.3) ? 0.55 : CLIMB.arm;
  }
  return c;
}

/**
 * Where hands and feet are: { hands: [left, right], feet: [left, right] }, each { at: [x, y, z], free }.
 * free: 0 on a rung or stile, up to 1 in the middle of the way to the next one. Left hand and right foot
 * move together. It follows from the height alone, so that the same height always looks the same.
 */
export function limbs(c) {
  const l = c.ladder, p = l.pitch, m = (c.s + p / 2) / p; // whole numbers: all four hold
  const limb = (odd, side, spread, up) => {
    const u = (m + 1) / 2 + (odd ? 0.5 : 0), n = Math.floor(u + 1e-9), f = Math.max(0, u - n), k = Math.min(1, f * 2);
    let y = l.foot[1] + p * (2 * n - 2 + 2 * ease(k) - (odd ? 1 : 0) + up), lift = Math.sin(Math.PI * k), across = side * spread, onStile = false;
    const last = l.end - 0.12 - (odd ? 0 : 0.16);
    if (y > last || (up && y > l.rungs + 0.02)) { y = Math.min(y, last); across = side * (l.width / 2); onStile = true; } // above the last rung there are only the stiles
    const o = lift * 0.07 + (up ? 0 : 0.05);
    return { at: [l.foot[0] + l.out[1] * across + l.out[0] * o, y, l.foot[2] - l.out[0] * across + l.out[1] * o], free: lift, stile: onStile };
  };
  const wide = l.width / 2;
  return { hands: [limb(true, -1, wide - 0.09, CLIMB.hands), limb(false, 1, wide - 0.09, CLIMB.hands)], feet: [limb(false, -1, wide - 0.1, 0), limb(true, 1, wide - 0.1, 0)] };
}
