// The rules of one episode (pure logic, deterministic): the same episode and the same actions always
// give the same course. No picture, no page, no clock of the browser, no chance.
//
// createGame(episode, saved) -> game. The screen calls step(dt, input) in fixed steps and reads
// game.state; what happened in between comes from drain() as a list of events. The state is plain data,
// so a save is its copy.
//   input: { x, y, z, moving: '' | 'walk' | 'run', quiet, hold }   where the player stands and does
//          climb                                              true while the player is on a ladder
//   events: say, note, item, sound, goal, talk, panel, zone, doors, climb, power, caught, rewind, checkpoint, end, ...
import { hindrance, holds, spaceAt } from './rules.js';
import { linksOf, middle } from './graph.js';
import { createThreat, stepThreat } from './threat.js';

export const FORMAT = 1;
const copy = (v) => JSON.parse(JSON.stringify(v));

export function newState(ep) {
  return {
    format: FORMAT, episode: ep.id, t: 0, minutes: 0,
    zone: ep.start.zone, place: null, at: [...ep.start.at], yaw: ep.start.yaw,
    flags: {}, items: [], notes: [], marks: {}, values: {}, dropped: {},
    doors: Object.fromEntries(ep.doors.map((d) => [d.id, { state: d.open ? 'open' : 'closed', free: false }])),
    power: Object.fromEntries(ep.lines.map((l) => [l, true])),
    torch: { on: false, charge: 1 }, hidden: null, seenHiding: false, fan: null,
    threat: createThreat(), contacts: 0, allContacts: 0, rewinds: 0, entries: 0,
    goal: null, done: [], waiting: {}, talk: null, over: null,
  };
}

/** A save that this version can go on from, or null. Anything odd counts as no save. */
export function readSave(ep, save) {
  try {
    const s = copy(save), fresh = newState(ep);
    if (!s || s.format !== FORMAT || s.episode !== ep.id || s.over) return null;
    for (const k of Object.keys(fresh)) {
      if (s[k] === undefined || (fresh[k] !== null && s[k] === null)) return null;
      if (fresh[k] !== null && (Array.isArray(fresh[k]) !== Array.isArray(s[k]) || typeof fresh[k] !== typeof s[k])) return null;
    }
    if (!ep.spaces.some((p) => p.zone === s.zone) || s.at.length !== 3 || !s.at.every(Number.isFinite)) return null;
    if (ep.doors.some((d) => !s.doors[d.id]) || ep.lines.some((l) => typeof s.power[l] !== 'boolean') || !Number.isFinite(s.t)) return null;
    if (s.goal !== null && !ep.goals[s.goal]) return null;
    s.talk = null;
    s.hidden = null;
    return s;
  } catch (e) { return null; }
}

export function createGame(ep, saved = null) {
  let s = (saved && readSave(ep, saved)) || newState(ep);
  let out = [], stride = 0, held = 0, last = [...s.at], lastSeen = 99;
  let ladder = null, ground = [...s.at]; // the ladder the player is on; where the player last stood on a floor
  let checkpoint = copy(s);
  const noises = [];
  const links = linksOf(ep, ep.threat.zone);
  const door = (id) => ep.doors.find((d) => d.id === id), way = (id) => ep.ways.find((w) => w.id === id);
  const emit = (type, more = {}) => out.push({ type, ...more });
  const room = (id) => ep.spaces.find((p) => p.id === id);
  const placeNow = () => { s.place = spaceAt(ep.spaces, s.zone, ...s.at); };
  const noise = (reach, at = [s.at[0], s.at[2]], kind = 'step') => {
    if (s.zone !== ep.threat.zone) return;
    const r = spaceAt(ep.spaces, s.zone, at[0], s.at[1], at[1]);
    if (r) noises.push({ x: at[0], z: at[1], room: r, reach, kind });
  };
  function save() {
    checkpoint = copy({ ...s, talk: null, hidden: null, contacts: 0, at: ladder ? ground : s.at }); // nobody wakes up on a ladder
    emit('checkpoint', { save: copy(checkpoint) });
  }
  /** The one in the corridor starts at a point of a room. */
  function startThreat(roomId, calm, at = middle(room(roomId))) {
    s.threat = { ...createThreat(), mode: 'patrol', x: at[0], z: at[1], room: roomId, stop: Math.max(0, ep.threat.round.indexOf(roomId)), calm, pause: 1 };
  }
  /** Starts it again far from where the player comes in. */
  function farThreat(calm) {
    if (s.threat.mode === 'away') return;
    const d = (p) => Math.hypot(p.at[0] - s.at[0], p.at[1] - s.at[2]);
    // a room behind a closed door would lock it in while the locks have power
    const free = ep.threat.posts.filter((p) => !s.power.locks || links.some((l) => l.rooms.includes(p.room) && (!l.door || s.doors[l.door].state === 'open')));
    const far = free.sort((a, b) => d(b) - d(a)).slice(0, 3), post = far[s.entries % far.length]; // not always the same one
    s.entries += 1;
    startThreat(post.room, calm, post.at);
  }
  function setDoor(id, open) {
    if ((s.doors[id].state === 'open') === open) return;
    s.doors[id].state = open ? 'open' : 'closed';
    emit('doors', { id, open });
  }

  // ---------------------------------------------------------------- effects of the episode data
  function apply(list = []) {
    for (const e of list) {
      if (e.flag) { if (!s.flags[e.flag]) { s.flags[e.flag] = true; emit('flag', { id: e.flag }); } }
      if (e.set) s.values[e.set] = e.to;
      if (e.item && !s.items.includes(e.item)) { s.items.push(e.item); emit('item', { id: e.item }); }
      if (e.take) s.items = s.items.filter((i) => i !== e.take);
      if (e.goal) { s.goal = e.goal; emit('goal', { id: e.goal }); }
      if (e.say) emit('say', { id: e.say, by: e.by });
      if (e.sound) { emit('sound', { id: e.sound, at: e.at || null }); if (e.reach) noise(e.reach, undefined, 'work'); }
      if (e.scene) emit('scene', { id: e.scene });
      if (e.power) { s.power = { ...s.power, ...e.power }; s.fan = null; emit('power', { power: { ...s.power } }); }
      if (e.door) setDoor(e.door, e.open);
      if (e.threat && !(e.unless && s.threat.mode !== 'away')) startThreat(e.threat, e.calm || 0);
      if (e.checkpoint) save();
      if (e.end) finish();
    }
  }
  function finish() {
    const known = ep.crew.filter((c) => c.proof);
    s.over = {
      electrician: s.flags.letIn ? 'in' : 'out', count: s.values.count || 'unknown', trace: s.items.includes('tag23'),
      marked: known.filter((c) => s.marks[c.id] === c.proof).length, known: known.length,
      contacts: s.allContacts, rewinds: s.rewinds, minutes: Math.round(s.minutes + s.t / 60), notes: s.notes.length,
    };
    s.talk = null;
    emit('end', { result: { ...s.over } });
  }
  function runEvents() {
    for (const e of ep.events) {
      if (s.done.includes(e.id)) continue;
      if (s.waiting[e.id] === undefined) { if (!holds(e.when, s)) continue; s.waiting[e.id] = s.t + (e.after || 0); }
      if (s.t + 1e-9 < s.waiting[e.id]) continue;
      delete s.waiting[e.id];
      s.done.push(e.id);
      apply(e.do);
    }
  }

  // ---------------------------------------------------------------- what can be used from here
  /** The thing within reach that the player looks at: { id, kind, ... } or null. */
  function target() {
    if (s.over || s.talk || ladder) return null;
    if (s.hidden) return { id: s.hidden, kind: 'leave' };
    let best = null;
    const near = (id, kind, at, reach, more = {}) => {
      const dx = at[0] - s.at[0], dz = at[2] - s.at[2], flat = Math.hypot(dx, dz), d = Math.hypot(flat, (at[1] - (s.at[1] + 1.1)) * 0.6);
      if (d > reach) return;
      const facing = flat < 0.45 ? 1 : (-Math.sin(s.yaw) * dx - Math.cos(s.yaw) * dz) / flat; // yaw 0 looks to -z
      if (facing < (kind === 'door' ? 0.5 : 0.25)) return;
      const score = d / reach + (1 - facing) * 1.2 + (kind === 'door' ? 0.12 : 0);
      if (!best || score < best.score) best = { id, kind, score, ...more };
    };
    for (const p of ep.spots) if (p.zone === s.zone && !(p.item && (s.items.includes(p.item) && p.item !== 'battery')) && !s.done.includes(p.id) && holds(p.when, s)) near(p.id, p.hide ? 'hide' : p.talk ? 'talk' : p.note ? 'note' : p.panel ? 'panel' : p.save ? 'save' : p.item ? 'item' : p.fan ? 'fan' : p.hold ? 'work' : 'use', p.at, p.reach);
    for (const [item, p] of Object.entries(s.dropped)) if (p.zone === s.zone) near('drop:' + item, 'item', p.at, 1.8);
    for (const w of ep.ways) if (w.zone === s.zone && (!w.opens || s.flags[w.opens])) near(w.id, 'way', w.at, w.reach, { locked: Boolean(w.needs && !s.flags[w.needs]) });
    for (const d of ep.doors) if (d.zone === s.zone && (d.lock !== 'never')) near(d.id, 'door', [d.at[0], (d.y === undefined ? 7 : d.y) + 1.1, d.at[1]], 1.7, { open: s.doors[d.id].state === 'open', locked: s.doors[d.id].state !== 'open' && hindrance(d, s) !== null });
    for (const l of ep.ladders) {
      if (l.zone !== s.zone) continue;
      const shut = Boolean(l.needs && !s.flags[l.needs]);
      if (!shut) near(l.id, 'ladder', [l.foot[0], l.foot[1] + 1.1, l.foot[2]], 1.45, { end: 'foot' });
      near(l.id, 'ladder', [l.foot[0], l.top + 1.1, l.foot[2]], 1.45, { end: 'top', locked: shut });
    }
    return best;
  }
  /** Uses the thing in front of the player. Returns what was used, or null. */
  function use() {
    const t = target();
    if (!t) return null;
    if (t.kind === 'leave') { s.hidden = null; s.seenHiding = false; emit('hide', { id: null }); return t; }
    if (t.kind === 'door') {
      const def = door(t.id), d = s.doors[t.id];
      if (d.state === 'open') {
        // nobody is shut into the door leaf
        const inTheWay = (x, z) => Math.abs(x - def.at[0]) < (def.side === 'x' ? 0.8 : 0.5) && Math.abs(z - def.at[1]) < (def.side === 'x' ? 0.5 : 0.8);
        if (inTheWay(s.at[0], s.at[2]) || (s.threat.mode !== 'away' && s.zone === ep.threat.zone && inTheWay(s.threat.x, s.threat.z))) { emit('refused', { id: t.id, why: 'doorway' }); return t; }
        setDoor(t.id, false);
      } else {
        const why = hindrance(def, s);
        if (why) { emit('refused', { id: t.id, why }); return t; }
        d.free = true;
        setDoor(t.id, true);
      }
      noise(ep.noise.door, [def.at[0] + (s.at[0] - def.at[0]) * 0.4, def.at[1] + (s.at[2] - def.at[1]) * 0.4], 'door');
      return t;
    }
    if (t.kind === 'ladder') {
      if (t.locked) emit('refused', { id: t.id, why: 'hatch' }); else { ladder = { id: t.id, up: false, wait: 0 }; ground = [...s.at]; emit('climb', { id: t.id, end: t.end }); }
      return t;
    }
    if (t.kind === 'way') { const w = way(t.id); if (t.locked) emit('refused', { id: t.id, why: 'bolt' }); else go(w.to); return t; }
    if (t.id.startsWith('drop:')) { const item = t.id.slice(5); delete s.dropped[item]; apply([{ item }]); return t; }
    const p = ep.spots.find((x) => x.id === t.id);
    if (p.hide) {
      s.hidden = p.id;
      s.seenHiding = s.threat.mode === 'chase' && lastSeen < 1.5;
      s.torch.on = false;
      emit('hide', { id: p.id });
    } else if (p.talk) openTalk(p.talk);
    else if (p.note) { if (!s.notes.includes(p.note)) s.notes.push(p.note); emit('note', { id: p.note }); } else if (p.panel) emit('panel', { id: p.panel });
    else if (p.save) { save(); emit('saved'); } else if (p.fan) { s.fan = { id: p.id, until: s.t + p.fan.seconds, reach: p.fan.reach }; emit('sound', { id: 'fan', at: [p.at[0], p.at[2]] }); } else if (p.item === 'battery') {
      s.done.push(p.id);
      s.torch.charge = Math.min(1, s.torch.charge + ep.torch.battery);
      emit('item', { id: 'battery' });
    } else if (p.item) { apply([{ item: p.item }]); apply(p.do); } else if (!p.hold) apply(p.do);
    return t;
  }
  function go(to) {
    s.zone = to.zone;
    s.at = [...to.at];
    s.yaw = to.yaw;
    last = [...s.at];
    s.hidden = null;
    ladder = null;
    placeNow();
    if (s.zone === ep.threat.zone) farThreat(3);
    emit('zone', { zone: s.zone, at: [...s.at], yaw: s.yaw });
  }

  // ---------------------------------------------------------------- conversations
  function openTalk(id) {
    const node = ep.talks[id].start.find((x) => holds(x.when, s)).node;
    s.talk = { id, node: null };
    showNode(node);
  }
  function showNode(node) {
    const def = ep.talks[s.talk.id].nodes[node];
    s.talk.node = node;
    apply(def.do);
    if (s.talk) emit('talk', { id: s.talk.id, node, by: def.by, options: options() });
  }
  const options = () => (s.talk ? ep.talks[s.talk.id].nodes[s.talk.node].options.filter((o) => holds(o.when, s)).map((o) => o.id) : []);
  function choose(id) {
    if (!s.talk || !options().includes(id)) return false;
    const o = ep.talks[s.talk.id].nodes[s.talk.node].options.find((x) => x.id === id);
    apply(o.do);
    if (s.over) return true;
    if (o.to) showNode(o.to); else { s.talk = null; emit('talk', { id: null }); }
    return true;
  }

  // ---------------------------------------------------------------- one step
  function caught() {
    s.contacts += 1;
    s.allContacts += 1;
    s.flags.contact = true;
    if (s.contacts >= ep.caught.limit) {
      const rewinds = s.rewinds + 1, all = s.allContacts;
      s = copy(checkpoint);
      ladder = null;
      Object.assign(s, { rewinds, allContacts: all });
      s.flags.contact = true;
      last = [...s.at];
      placeNow();
      if (s.zone === ep.threat.zone) farThreat(ep.caught.calm);
      emit('rewind', { zone: s.zone, at: [...s.at], yaw: s.yaw });
      return;
    }
    // it costs time, and what one carries for the task lies where it happened
    let lost = null;
    for (const item of ['part']) if (s.items.includes(item)) { s.items = s.items.filter((i) => i !== item); s.dropped[item] = { zone: s.zone, at: [s.at[0], s.at[1] + 0.3, s.at[2]] }; lost = item; }
    s.minutes += ep.caught.minutes;
    s.torch.charge = Math.max(ep.torch.floor, s.torch.charge - 0.2);
    s.torch.on = false;
    const w = ep.caught.wake;
    s.zone = w.zone;
    s.at = [...w.at];
    s.yaw = w.yaw;
    s.hidden = null;
    ladder = null;
    last = [...s.at];
    placeNow();
    farThreat(ep.caught.calm);
    emit('caught', { contacts: s.contacts, lost, zone: s.zone, at: [...s.at], yaw: s.yaw });
  }
  function step(dt, input = {}) {
    if (s.over || s.talk) return; // the story waits while people talk
    s.t += dt;
    if (!s.hidden && input.x !== undefined) { s.at = [input.x, input.y, input.z]; if (input.yaw !== undefined) s.yaw = input.yaw; }
    if (ladder) { if (input.climb) ladder.up = true; else if (ladder.up || (ladder.wait += dt) > 1) ladder = null; } // the screen moves the player; it is over when it says so
    if (!ladder) ground = [...s.at];
    placeNow();
    // steps
    const went = Math.hypot(s.at[0] - last[0], s.at[2] - last[2]);
    last = [...s.at];
    if (went > 0.01 && went < 3 && input.moving) {
      stride += went;
      if (stride >= ep.noise.stride) { stride = 0; noise(input.quiet ? ep.noise.quiet : input.moving === 'run' ? ep.noise.run : ep.noise.walk); }
    }
    // torch: it never goes out completely
    if (s.torch.on) s.torch.charge = Math.max(ep.torch.floor, s.torch.charge - dt / (ep.torch.minutes * 60));
    // work that needs the button held
    const t = target(), spot = t && t.kind === 'work' && ep.spots.find((p) => p.id === t.id);
    if (spot && input.hold) {
      const before = Math.floor(held);
      held += dt;
      if (Math.floor(held) !== before) { noise(spot.noise || 3, undefined, 'work'); emit('sound', { id: 'work' }); }
      if (held >= spot.hold - 1e-9) { held = 0; s.done.push(spot.id); apply(spot.do); }
    } else held = Math.max(0, held - dt * 2);
    if (s.fan) { if (s.t >= s.fan.until || !s.power.vent) s.fan = null; else { const p = ep.spots.find((x) => x.id === s.fan.id); noise(s.fan.reach, [p.at[0], p.at[2]], 'fan'); } }
    runEvents();
    if (s.over) return;
    // the threat: only where the player is
    lastSeen += dt;
    if (s.zone === ep.threat.zone && s.threat.mode !== 'away') {
      const hide = s.hidden && ep.spots.find((p) => p.id === s.hidden);
      const r = stepThreat(s.threat, dt, {
        spec: ep.threat, spaces: ep.spaces, zone: s.zone, links, doors: s.doors, power: s.power, noises,
        player: { x: hide ? hide.at[0] : s.at[0], z: hide ? hide.at[2] : s.at[2], room: s.place, hidden: Boolean(s.hidden), sawHiding: s.seenHiding, torch: s.torch.on, quiet: Boolean(input.quiet) || !input.moving },
        openDoor: (id) => { s.doors[id].free = true; setDoor(id, true); },
      });
      if (r.seen) lastSeen = 0;
      if (!s.hidden) s.seenHiding = false;
      for (const id of r.sounds) emit('threat', { id });
      if (r.caught) caught();
    }
    noises.length = 0;
  }

  placeNow();
  if (saved && s.zone === ep.threat.zone) farThreat(8);
  return {
    get state() { return s; }, get ladder() { return ladder && ladder.id; }, episode: ep, step, use, target, choose, options,
    get progress() { const t = target(), p = t && t.kind === 'work' && ep.spots.find((x) => x.id === t.id); return p ? Math.min(1, held / p.hold) : 0; },
    drain() { const r = out; out = []; return r; },
    torch(on = !s.torch.on) { if (!s.hidden && !s.over) s.torch.on = on; return s.torch.on; },
    mark(person, mark) { if (!ep.crew.some((c) => c.id === person) || (mark && !ep.marks.includes(mark))) return false; if (mark) s.marks[person] = mark; else delete s.marks[person]; return true; },
    /** The power board: exactly ep.choose lines; false when that is not so. */
    setPower(list) {
      if (!s.flags.dark || new Set(list).size !== ep.choose || !list.every((l) => ep.lines.includes(l))) return false;
      apply([{ power: Object.fromEntries(ep.lines.map((l) => [l, list.includes(l)])) }, { flag: 'power' }, { sound: 'switch' }]);
      return true;
    },
    facts: (id) => (ep.crew.find((c) => c.id === id).facts || []).filter((f) => holds(f.when, s)).map((f) => f.id),
    /** Where the present task leads: { zone, at } or null. */
    guide() {
      const list = ep.goals[s.goal];
      if (!list || s.over) return null;
      const g = list.find((x) => holds(x.when, s));
      if (g.dropped) return s.dropped[g.dropped] ? { at: s.dropped[g.dropped].at } : null;
      return { at: g.way ? way(g.way).at : g.at };
    },
  };
}
