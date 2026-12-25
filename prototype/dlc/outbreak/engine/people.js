// People who do something of their own accord (pure logic, deterministic, no chance). What somebody can do is data
// of the episode, `movers`: { zone, at, yaw, start, modes: { name: mode } }. A mode is one of
//   { round: [{ at, yaw, pose, stay }], speed }    goes from place to place; stops while the player is near (mind)
//   { path: [at, …], speed, then }                 goes along and then into the mode `then`
//   { follow: true, pace, hum: seconds }           walks in the steps of the player; pace: the fastest they can; hum: how often one hears them
//   { keep: metres, track: [at, …], home, speed }  steps aside along the track when somebody comes too near; home: metres from its start
//   { pose, yaw, alone: { beyond, pose, yaw } }   stays; alone: how they stand while nobody is nearer than `beyond`
// and may have pose, hears (how well, 0 not at all), low (crouches), prey (the one in the corridor may take them).
// Every mode of a frightened person may have scared: the pose while a loud sound is fresh.

export const createPerson = (def) => ({ mode: def.start, zone: def.zone, at: [...def.at], yaw: def.yaw || 0, i: 0, wait: 0, shock: 0, turn: 0, back: def.modes[def.start].home || 0, cry: 0, pose: '', go: false, low: false });

const flat = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);
/** Puts somebody into another mode; a path begins at the point that is nearest to them. */
export function enter(p, def, mode) {
  const m = def.modes[mode];
  if (!m) return;
  let i = 0;
  if (m.path) { const far = m.path.map((q) => Math.hypot(flat(p.at, q), (p.at[1] - q[1]) * 3)); i = far.indexOf(Math.min(...far)); }
  Object.assign(p, { mode, i, wait: 0, go: false, low: false, back: m.home || 0 });
}

const heading = (a, b) => Math.atan2(b[0] - a[0], b[2] - a[2]);
/** One stride towards a place; true when it is reached. */
function stride(p, to, left) {
  const d = flat(p.at, to);
  if (d <= left) { p.at = [...to]; return left - d; }
  p.yaw = heading(p.at, to);
  p.at = p.at.map((v, i) => v + ((to[i] - v) * left) / d);
  return -1;
}
/** The place `far` metres along a track. */
function along(track, far) {
  for (let i = 1; i < track.length; i++) {
    const d = flat(track[i - 1], track[i]);
    if (far <= d) return track[i - 1].map((v, k) => v + ((track[i][k] - v) * far) / d);
    far -= d;
  }
  return [...track[track.length - 1]];
}
const lengthOf = (track) => track.slice(1).reduce((s, b, i) => s + flat(track[i], b), 0);

/**
 * One fixed step. ctx: { player: { zone, at, quiet, hidden, run }, loud: [{ zone, at, reach }], trail: [at, …] the steps of the player,
 * gap: metres to the one in front, threat: distance to the one in the corridor, chased, trusts: does this person trust the player, blocked(from, to): a door in the way }
 * Returns what one hears of them: [{ id, reach }].
 */
export function stepPerson(p, def, dt, ctx) {
  const m = def.modes[p.mode], out = [], { player } = ctx, here = player.zone === p.zone && Math.abs(player.at[1] - p.at[1]) < 2.5, d = here ? flat(p.at, player.at) : 99;
  if (!m || m.gone) { p.pose = ''; return out; }
  p.shock = Math.max(0, p.shock - dt);
  if (m.hears !== 0) for (const n of ctx.loud) {
    if (n.zone !== p.zone) continue;
    const far = Math.hypot(n.at[0] - p.at[0], (n.at[1] - p.at[1]) * 2, n.at[2] - p.at[2]);
    if (far > 0.4 && far < n.reach * (m.hears || 1)) { p.shock = m.scared ? 2.4 : 1.3; p.turn = heading(p.at, n.at); }
  }
  p.pose = m.pose || 'idle';
  p.go = false;
  const speed = m.speed || 1.2;
  if (m.round) {
    const stop = m.round[p.i % m.round.length], there = flat(p.at, stop.at) < 0.02, mind = d < (m.mind === undefined ? 2.4 : m.mind);
    if (there) {
      Object.assign(p, { pose: stop.pose || p.pose, yaw: stop.yaw === undefined ? p.yaw : stop.yaw });
      if (!mind) p.wait += dt; // with somebody at their side people do not walk off
      if (p.wait >= stop.stay) { p.wait = 0; p.i = (p.i + 1) % m.round.length; }
    } else if (!mind && p.shock <= 0) { stride(p, stop.at, speed * dt); p.go = true; }
  } else if (m.path) {
    let left = speed * dt;
    if (p.i < m.path.length && ctx.blocked(p.at, m.path[p.i])) left = 0; // waits at the door
    while (left > 0 && p.i < m.path.length) { left = stride(p, m.path[p.i], left); if (left >= 0) p.i += 1; }
    p.go = p.i < m.path.length;
    if (!p.go) enter(p, def, m.then);
  } else if (m.keep) {
    const long = lengthOf(m.track), room = ctx.trusts ? m.keep * 0.55 : m.keep, near = d < room, fit = (v) => Math.max(0, Math.min(long, v)), before = p.back;
    if (near) { // to the side that brings more distance
      const [a, b] = [fit(p.back - 0.4), fit(p.back + 0.4)].map((v) => flat(along(m.track, v), player.at));
      if (Math.max(a, b) > d) p.back = fit(p.back + (b > a ? 1 : -1) * speed * dt);
    }
    if (d < room + 0.7) p.pose = m.ward || 'ward';
    else if (d > m.keep + 1.3) p.back += Math.max(-1, Math.min(1, (m.home - p.back) * 20)) * Math.min(Math.abs(m.home - p.back), speed * 0.6 * dt);
    if (Math.abs(p.back - before) > 1e-6) { p.at = along(m.track, p.back); p.go = true; }
    if (d < m.keep + 3) p.yaw = heading(p.at, player.at); // never turns the back on anybody
  } else if (m.follow) {
    p.low = player.quiet || player.hidden;
    const scared = ctx.threat < 6.5 || ctx.chased;
    const way = [p.at, ...ctx.trail], rest = lengthOf(way);
    let left = Math.min(Math.min(m.pace || 9, p.low ? 1.35 : player.run || rest > 3 ? 5 : 2.7) * dt, Math.max(0, rest - (ctx.gap || 1.15)));
    while (left > 0 && ctx.trail.length && !player.hidden) {
      if (ctx.blocked(p.at, ctx.trail[0])) break;
      left = stride(p, ctx.trail[0], left);
      p.go = true;
      if (left >= 0) ctx.trail.shift(); else break;
    }
    p.pose = p.low ? 'hide' : 'fear';
    if (p.go) p.pose = p.low ? 'sneak' : scared ? 'panic' : 'idle';
    if (m.hum && (p.cry -= dt) <= 0) { p.cry = m.hum; out.push({ id: 'hum', reach: 9 }); }
    if (m.steady) p.pose = p.go ? 'idle' : m.steady;
    else if (scared && !ctx.trusts) { p.pose = p.go ? 'panic' : 'fear'; if ((p.cry -= dt) <= 0) { p.cry = 5; out.push({ id: 'sob', reach: 9 }); } }
  } else if (m.alone && d > m.alone.beyond) Object.assign(p, { pose: m.alone.pose, yaw: m.alone.yaw });
  else if (m.yaw !== undefined) p.yaw = m.yaw;
  if (m.low) p.low = true;
  if (p.shock > 0 && !p.go) { p.pose = m.scared || p.pose; if (!m.still) p.yaw = p.turn; }
  return out;
}
