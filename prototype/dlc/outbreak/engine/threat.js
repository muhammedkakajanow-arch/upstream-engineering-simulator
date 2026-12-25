// The one who walks the corridor (pure logic, deterministic, no chance). It knows no name and no kind:
// senses, speeds and its round come from the data of the episode.
//   away     is not there yet            patrol   goes from room to room
//   listen   stands and turns            search   looks at the place of a sound
//   chase    faster than a walk, slower than a run      lost     has lost the trail, then patrol again
import { dist, findWay, middle } from './graph.js';
import { spaceAt } from './rules.js';

export const createThreat = () => ({ mode: 'away', x: 0, z: 0, yaw: 0, room: null, stop: 0, wait: 0, alert: 0, way: null, goal: null, door: null, calm: 0, moved: 0, pause: 0, look: 0, heard: 0, since: 0 });

const turn = (from, to, step) => { const d = Math.atan2(Math.sin(to - from), Math.cos(to - from)); return from + Math.max(-step, Math.min(step, d)); };

/**
 * One fixed step. ctx: { spec, spaces, zone, links, doors, power, wedges: { door: { left } }, breakWedge(id), anger: factor of its speed (1), breaks: seconds a locked door holds (none: for good), breakDoor(id), player: { x, z, room, hidden, torch, quiet }, noises: [{ x, z, room, reach, kind }], openDoor(id), fast(id): a door it never passes, not even an open one }
 * Returns what happened: { seen, caught, sounds: ['handle' | 'push' | 'door' | 'chase' | 'listen' | 'lost'] }.
 */
export function stepThreat(t, dt, ctx) {
  const { spec, player } = ctx, out = { seen: false, caught: false, sounds: [] };
  if (t.mode === 'away') return out;
  const closed = (l) => l.door && ctx.doors[l.door].state !== 'open';
  const wedges = ctx.wedges || {};
  const fast = (id) => Boolean(ctx.fast && ctx.fast(id));
  const barred = (l) => Boolean(l.door && fast(l.door)) || (closed(l) && (ctx.power.locks || Boolean(wedges[l.door]))); // with power on the locks a closed door holds, and so does a wedge
  const soundCost = (l) => (closed(l) ? spec.doorDamping : 0);
  const spaceOf = (id) => ctx.spaces.find((p) => p.id === id);
  const go = (mode, room, at) => { t.mode = mode; t.goal = { room, at }; t.way = null; t.door = null; t.wait = 0; };
  const patrol = () => { t.stop = (t.stop + 1) % spec.round.length; go('patrol', spec.round[t.stop], middle(spaceOf(spec.round[t.stop]))); };
  t.calm = Math.max(0, t.calm - dt);

  // --- sight: builds up while the player is in view, faster when near
  const d = dist([t.x, t.z], [player.x, player.z]);
  const sameSpace = t.room === player.room || Boolean(spaceOf(t.room) && player.room && spaceOf(player.room) && spaceOf(t.room).open && spaceOf(t.room).open === spaceOf(player.room).open);
  const through = !sameSpace && ctx.links.some((l) => l.rooms.includes(t.room) && l.rooms.includes(player.room) && !closed(l));
  const open = through && ctx.links.some((l) => l.rooms.includes(t.room) && l.rooms.includes(player.room) && !closed(l) && !barred(l)); // it can come through, not only look
  const facing = Math.cos(Math.atan2(player.x - t.x, player.z - t.z) - t.yaw);
  const s = spec.sight;
  let range = (s.dark + (ctx.power.light ? s.light : 0) + (player.torch ? s.torch : 0) - (player.quiet ? s.quiet : 0)) * (sameSpace ? 1 : through ? 0.5 : 0);
  if (facing < 0.35) range = Math.min(range, s.behind);
  const inView = !player.hidden && t.calm <= 0 && d < range;
  t.alert = inView ? Math.min(1, t.alert + dt * (0.6 + 2 * (1 - d / range))) : Math.max(0, t.alert - dt * 0.35);
  out.seen = inView;
  if (inView && (t.alert >= 1 || t.mode === 'chase')) {
    if (t.mode !== 'chase') out.sounds.push('chase');
    if (t.mode === 'chase') { t.goal = { room: player.room, at: [player.x, player.z] }; t.way = null; } // it stays at the door it is standing at
    else go('chase', player.room, [player.x, player.z]);
    t.since = 0;
  }

  // --- hearing: the loudest sound that reaches it through the open ways
  if (t.mode !== 'chase' && t.calm <= 0) {
    let best = null;
    for (const n of ctx.noises) {
      const reach = n.reach * (ctx.power.vent && n.kind !== 'fan' ? spec.masking : 1);
      const way = findWay(ctx.links, t.room, [t.x, t.z], n.room, [n.x, n.z], soundCost);
      if (way && way.length < reach && (!best || way.length / reach < best.share)) best = { share: way.length / reach, n };
    }
    if (best) {
      const { n } = best;
      if (t.mode === 'listen' && t.heard > 0.6) go('search', n.room, [n.x, n.z]);
      else if (t.mode !== 'listen' && !(t.mode === 'search' && t.goal.room === n.room)) { t.mode = 'listen'; out.sounds.push('listen'); t.wait = 0; t.heard = 0; t.goal = { room: n.room, at: [n.x, n.z] }; t.way = null; }
    }
  }

  // --- what it does
  const walk = (speed, stopShort = 0) => {
    if (!t.way) {
      const found = findWay(ctx.links, t.room, [t.x, t.z], t.goal.room, t.goal.at, (l) => (barred(l) ? Infinity : closed(l) ? 3 : 0));
      // no open way: it goes to the door that keeps it out
      const near = found || findWay(ctx.links, t.room, [t.x, t.z], t.goal.room, t.goal.at, (l) => (barred(l) ? 40 : closed(l) ? 3 : 0));
      if (!near) return 'nowhere';
      // whoever stands in the opening already does not step back to its near side
      t.way = { points: near.points, i: near.links.length && dist([t.x, t.z], near.points[0].at) < 0.7 ? 1 : 0 };
    }
    const w = t.way;
    let left = speed * (ctx.anger || 1) * dt;
    while (left > 1e-6 && w.i < w.points.length) {
      const { door, at: [x, z] } = w.points[w.i], far = dist([t.x, t.z], [x, z]);
      if (door && (ctx.doors[door].state !== 'open' || fast(door))) {
        t.yaw = turn(t.yaw, Math.atan2(x - t.x, z - t.z), dt * 6);
        if (t.door !== door) { t.door = door; t.wait = 0; out.sounds.push('handle'); }
        t.wait += dt;
        const w = wedges[door], shut = ctx.power.locks || fast(door);
        if ((w || shut) && (t.mode === 'patrol' || fast(door) || (shut && !ctx.breaks))) return t.wait > spec.giveUp ? 'barred' : 'door';
        const knock = (left) => { if (Math.floor(left / 1.4) !== Math.floor((left - dt) / 1.4)) out.sounds.push('push'); };
        if (w) { // it knows that somebody is there: it pushes until the wedge gives way
          knock(w.left);
          w.left -= dt;
          if (w.left > 0) return 'door';
          ctx.breakWedge(door);
        } else if (shut) { // and then until the lock does, where the rules let it
          knock(ctx.breaks - t.wait);
          if (t.wait < ctx.breaks) return 'door';
          ctx.breakDoor(door);
        }
        if (t.wait < spec.openDoor) return 'door';
        ctx.openDoor(door);
        out.sounds.push('door');
        t.door = null;
        t.wait = 0;
        continue;
      }
      const k = Math.min(1, left / Math.max(far, 1e-9));
      if (far > 0.01) t.yaw = turn(t.yaw, Math.atan2(x - t.x, z - t.z), dt * 7);
      t.x += (x - t.x) * k;
      t.z += (z - t.z) * k;
      for (const [px, pz, r] of spec.pillars || []) { // a round thing in the middle of a room: it goes round it, always on the same side
        const dx = t.x - px, dz = t.z - pz, off = Math.hypot(dx, dz);
        if (off < r && off > 1e-6) { const a = Math.atan2(dz, dx) + (r - off) * 0.5; t.x = px + Math.cos(a) * r; t.z = pz + Math.sin(a) * r; }
      }
      t.moved += far * k;
      left -= far * k;
      if (k >= 1) w.i += 1;
      else if (stopShort && w.i === w.points.length - 1 && far * (1 - k) < stopShort) w.i += 1; // the place of a sound is often a machine at the wall
    }
    const at = spaceAt(ctx.spaces, ctx.zone, t.x, 0, t.z);
    if (at) t.room = at;
    return w.i >= w.points.length ? 'there' : 'going';
  };
  if (t.mode === 'patrol') {
    if (!t.goal) patrol();
    if (t.pause > 0) t.pause -= dt;
    else { const r = walk(spec.speed.patrol); if (r === 'there') { t.pause = spec.pause; patrol(); } else if (r === 'barred' || r === 'nowhere') patrol(); }
  } else if (t.mode === 'listen') {
    t.heard = (t.heard || 0) + dt;
    t.wait += dt;
    t.yaw = turn(t.yaw, Math.atan2(t.goal.at[0] - t.x, t.goal.at[1] - t.z), dt * 4);
    if (t.wait > spec.listen) go('search', t.goal.room, t.goal.at);
  } else if (t.mode === 'search') {
    if (t.look > 0) { t.look -= dt; t.yaw += dt * 1.3; if (t.look <= 0) { t.look = 0; t.mode = 'lost'; t.wait = 0; } } else {
      const r = walk(spec.speed.search, 0.8);
      if (r === 'there') t.look = spec.look; else if (r === 'barred' || r === 'nowhere') { t.mode = 'lost'; t.wait = 0; }
    }
  } else if (t.mode === 'chase') {
    t.look = 0;
    t.since = inView ? 0 : (t.since || 0) + dt;
    if (inView) walk(spec.speed.chase);
    else if (!player.hidden && player.room && t.since < spec.follow) { // a few seconds more on the heels
      t.goal = { room: player.room, at: [player.x, player.z] };
      t.way = null;
      const r = walk(spec.speed.chase);
      if (r === 'barred' || r === 'nowhere') { t.mode = 'lost'; t.wait = 0; out.sounds.push('lost'); }
    } else { t.mode = 'search'; t.way = null; out.sounds.push('lost'); } // looks where it saw the player last
  } else if (t.mode === 'lost') {
    t.wait += dt;
    t.yaw += dt * 0.8;
    if (t.wait > spec.confused) { t.alert = 0; patrol(); }
  }

  // --- how near is too near
  if (!player.hidden && t.calm <= 0 && (sameSpace || open) && dist([t.x, t.z], [player.x, player.z]) < (t.mode === 'chase' ? 0.95 : 0.6)) out.caught = true;
  // a hiding place does not help somebody who was seen going in
  if (player.hidden && player.sawHiding && dist([t.x, t.z], [player.x, player.z]) < 1.4) out.caught = true;
  return out;
}
