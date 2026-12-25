// The rules of one episode (pure logic, deterministic): the same episode and the same actions always
// give the same course. No picture, no page, no clock of the browser, no chance.
//
// createGame(episode, saved) -> game. The screen calls step(dt, input) in fixed steps and reads
// game.state; what happened in between comes from drain() as a list of events. The state is plain data,
// so a save is its copy.
//   input: { x, y, z, moving: '' | 'walk' | 'run', quiet, hold }   where the player stands and does
//          climb                                              true while the player is on a ladder
//   ep.rules (none: everything stays as it is): how another mode plays the same place, see content/incident/survival.js
//   events: say, note, item, sound, goal, talk, panel, zone, doors, wedge, spray, watch, trust, tip, climb, power, caught, hurt, winded, rewind, checkpoint, end, ...
import { hindrance, holds, pick, spaceAt } from './rules.js';
import { linksOf, middle } from './graph.js';
import { createThreat, stepThreat } from './threat.js';
import { createPerson, enter, stepPerson } from './people.js';

export const FORMAT = 1;
const copy = (v) => JSON.parse(JSON.stringify(v));
/** What came later than the first saves: a save without it goes on with the values of a new game. */
const LATER = ['kit', 'wedges', 'trust', 'people', 'lure', 'watch', 'breath', 'winded', 'health', 'aim', 'left', 'hunt'];

export function newState(ep, carry = []) {
  const R = ep.rules || {}, first = ep.start.state || {}, given = carry.filter((f) => !f.startsWith('mark:'));
  // 'mark:id=mark': what the player wrote down about somebody in an earlier chapter
  const marks = Object.fromEntries(carry.filter((f) => f.startsWith('mark:')).map((f) => f.slice(5).split('=')).filter(([id, m]) => ep.crew.some((c) => c.id === id) && ep.marks.includes(m)));
  return {
    format: FORMAT, episode: ep.id, t: 0, minutes: 0,
    zone: ep.start.zone, place: null, at: [...ep.start.at], yaw: ep.start.yaw,
    flags: Object.fromEntries(given.map((f) => [f, true])), items: [], notes: [], marks, values: {}, dropped: {},
    doors: Object.fromEntries(ep.doors.map((d) => [d.id, { state: d.open ? 'open' : 'closed', free: false }])),
    power: Object.fromEntries(ep.lines.map((l) => [l, true])),
    torch: { on: false, charge: 1 }, hidden: null, seenHiding: false, fan: null,
    threat: createThreat(), contacts: 0, allContacts: 0, rewinds: 0, entries: 0,
    goal: null, done: [], waiting: {}, talk: null, over: null,
    kit: {}, wedges: {}, trust: {}, people: Object.fromEntries(Object.entries(ep.movers || {}).map(([id, d]) => [id, createPerson(d)])), lure: null, watch: null,
    breath: 1, winded: false, health: R.health || 0, aim: null, left: R.clock || null, hunt: 0, ...copy(first), ...(first.flags ? { flags: { ...copy(first.flags), ...Object.fromEntries(given.map((f) => [f, true])) } } : {}),
  };
}

/** A save that this version can go on from, or null. Anything odd counts as no save. */
export function readSave(ep, save) {
  try {
    const s = copy(save), fresh = newState(ep);
    if (!s || s.format !== FORMAT || s.episode !== ep.id || s.over) return null;
    for (const k of LATER) if (s[k] === undefined) s[k] = fresh[k];
    for (const k of Object.keys(fresh)) {
      if (s[k] === undefined || (fresh[k] !== null && s[k] === null)) return null;
      if (fresh[k] !== null && (Array.isArray(fresh[k]) !== Array.isArray(s[k]) || typeof fresh[k] !== typeof s[k])) return null;
    }
    if (!ep.spaces.some((p) => p.zone === s.zone) || s.at.length !== 3 || !s.at.every(Number.isFinite)) return null;
    if (ep.doors.some((d) => !s.doors[d.id]) || ep.lines.some((l) => typeof s.power[l] !== 'boolean') || !Number.isFinite(s.t)) return null;
    if (s.goal !== null && !ep.goals[s.goal]) return null;
    for (const [id, p] of Object.entries(fresh.people)) { const q = s.people[id]; if (!q || !ep.movers[id].modes[q.mode] || !Array.isArray(q.at) || !q.at.every(Number.isFinite)) s.people[id] = p; }
    s.talk = s.hidden = s.fan = s.watch = null;
    return s;
  } catch (e) { return null; }
}

/** carry: what an earlier chapter hands on, as flags; only a new game takes it, a save has it already. */
export function createGame(ep, saved = null, carry = []) {
  let s = (saved && readSave(ep, saved)) || newState(ep, carry);
  let out = [], stride = 0, held = 0, last = [...s.at], lastSeen = 99;
  let ladder = null, ground = [...s.at]; // the ladder the player is on; where the player last stood on a floor
  let checkpoint = copy(s), asked = -99;
  const noises = [], loud = [], rules = ep.rules || {};
  const closing = {}; // doors that fall shut by themselves: how long nobody has been in the opening
  let trails = {}; // the last steps of the player, for everybody who follows
  const links = linksOf(ep, ep.threat.zone);
  const door = (id) => ep.doors.find((d) => d.id === id), way = (id) => ep.ways.find((w) => w.id === id);
  const emit = (type, more = {}) => out.push({ type, ...more });
  const room = (id) => ep.spaces.find((p) => p.id === id);
  const placeNow = () => { s.place = spaceAt(ep.spaces, s.zone, ...s.at); };
  const noise = (reach, at = [s.at[0], s.at[2]], kind = 'step', zone = s.zone) => {
    const y = zone === s.zone ? s.at[1] : ep.plan.floor.y;
    loud.push({ zone, at: [at[0], y, at[1]], reach });
    if (zone !== ep.threat.zone) return;
    const r = spaceAt(ep.spaces, zone, at[0], y, at[1]);
    if (r) noises.push({ x: at[0], z: at[1], room: r, reach, kind });
  };
  function save() {
    checkpoint = copy({ ...s, talk: null, hidden: null, watch: null, contacts: 0, at: ladder ? ground : s.at }); // nobody wakes up on a ladder
    emit('checkpoint', { save: copy(checkpoint) });
  }
  /** The one in the corridor starts at a point of a room. */
  function startThreat(roomId, calm, at = middle(room(roomId))) {
    s.threat = { ...createThreat(), mode: 'patrol', x: at[0], z: at[1], room: roomId, stop: Math.max(0, ep.threat.round.indexOf(roomId)), calm, pause: 1 };
  }
  /** A place for it far from where the player comes in. */
  function farPost(from = s.at) {
    const d = (p) => Math.hypot(p.at[0] - from[0], p.at[1] - from[2]);
    // a room behind a closed door would lock it in while the locks have power
    const free = ep.threat.posts.filter((p) => !s.power.locks || links.some((l) => l.rooms.includes(p.room) && (!l.door || s.doors[l.door].state === 'open')));
    const far = free.sort((a, b) => d(b) - d(a)).slice(0, 3);
    return far[s.entries % far.length]; // not always the same one
  }
  /** Starts it again there, or where a sound has called it or somebody has seen it a moment ago. */
  function farThreat(calm) {
    if (s.threat.mode === 'away') return;
    const l = s.lure, near = l && l.until > s.t && Math.hypot(l.at[0] - s.at[0], l.at[1] - s.at[2]) > 4.5, post = near ? l : farPost();
    s.lure = null;
    s.entries += 1;
    startThreat(post.room, calm, post.at);
  }
  function setDoor(id, open) {
    if ((s.doors[id].state === 'open') === open) return;
    s.doors[id].state = open ? 'open' : 'closed';
    emit('doors', { id, open });
  }
  // ---- wedges under doors: they hold where the locks have no power, for a while
  const sideOf = (d, at = s.at) => Math.sign(d.side === 'x' ? at[2] - d.at[1] : at[0] - d.at[0]) || 1;
  const wedgeable = (d) => Boolean(d.rooms) && d.lock !== 'never' && s.doors[d.id].state === 'closed' && !s.wedges[d.id];
  function unwedge(id, broken = false) {
    delete s.wedges[id];
    if (!broken) s.kit.wedge = (s.kit.wedge || 0) + 1;
    emit('wedge', { id, on: false, broken });
  }
  /** def.holds: while this is so, the one that walks about never comes through this door, not even when it stands open. */
  const keepsOut = (d) => d.holds === true || (d.holds !== undefined && holds(d.holds, s));
  /** A door with a closer (def.closer: seconds) falls shut once nobody stands in it and nobody who follows is still on the other side. */
  function closers(dt) {
    for (const d of ep.doors) {
      if (!d.closer || s.doors[d.id].state !== 'open' || s.doors[d.id].broken) { delete closing[d.id]; continue; }
      const near = (x, z, r = 0.95) => Math.hypot(x - d.at[0], z - d.at[1]) < r, here = s.zone === d.zone;
      const busy = (here && near(s.at[0], s.at[2], 0.7)) || (s.threat.mode !== 'away' && ep.threat.zone === d.zone && !keepsOut(d) && near(s.threat.x, s.threat.z))
        || Object.entries(s.people).some(([id, p]) => p.zone === d.zone && (near(p.at[0], p.at[2]) || (here && mover(id).modes[p.mode].follow && near(p.at[0], p.at[2], 5) && sideOf(d, p.at) !== sideOf(d))));
      closing[d.id] = busy ? 0 : (closing[d.id] || 0) + dt;
      if (closing[d.id] >= d.closer) setDoor(d.id, false);
    }
  }
  // ---- people who walk
  const mover = (id) => ep.movers && ep.movers[id];
  const friend = () => Object.entries(s.people).filter(([id, p]) => p.zone === ep.threat.zone && mover(id).modes[p.mode].prey)
    .map((e) => ({ e, far: Math.hypot(e[1].at[0] - s.threat.x, e[1].at[2] - s.threat.z) })).sort((a, b) => a.far - b.far).map((x) => x.e)[0] || null;
  const rescue = () => rules.rescue || [];
  const open_ = (id) => !s.flags['safe:' + id] && !s.flags['lost:' + id];
  /** A bell somewhere in the quarters: whoever hears it goes there. */
  function ring(id) {
    const at = ep.phones[id], known = Boolean(rules.once && s.flags['rang:' + id]); // where the rules say so, it has learnt: the same bell does not call it twice
    if (!at || s.fan) return false;
    s.fan = { id: 'ring', until: s.t + 9, reach: known ? 0 : 40, at: [...at], tick: 0 };
    if (rules.once) apply([{ flag: known ? 'learnt' : 'rang:' + id }]);
    if (!known) s.lure = { room: spaceAt(ep.spaces, ep.threat.zone, at[0], ep.plan.floor.y, at[1]), at: [...at], until: s.t + 45 };
    return true;
  }

  // ---------------------------------------------------------------- effects of the episode data
  function apply(list = []) {
    for (const e of list) {
      if (e.if !== undefined && !holds(e.if, s)) continue;
      if (e.flag) { if (!s.flags[e.flag]) { s.flags[e.flag] = true; emit('flag', { id: e.flag }); } }
      if (e.set) s.values[e.set] = e.to;
      if (e.item === 'battery') { s.torch.charge = Math.min(1, s.torch.charge + ep.torch.battery); emit('item', { id: 'battery' }); } else if (e.item && !s.items.includes(e.item)) { s.items.push(e.item); emit('item', { id: e.item }); }
      if (e.take) s.items = s.items.filter((i) => i !== e.take);
      if (e.goal) { s.goal = e.goal; emit('goal', { id: e.goal }); }
      if (e.say) emit('say', { id: e.say, by: e.by });
      if (e.sound) { emit('sound', { id: e.sound, at: e.at || null }); if (e.reach) noise(e.reach, undefined, 'work'); }
      if (e.scene) emit('scene', { id: e.scene });
      if (e.power) { s.power = { ...s.power, ...e.power }; s.fan = null; emit('power', { power: { ...s.power } }); }
      if (e.door) { if (e.open) s.doors[e.door].free = true; setDoor(e.door, e.open); } // whoever has been let in once finds it open
      if (e.threat === false) s.threat = createThreat(); else if (e.threat && !(e.unless && s.threat.mode !== 'away')) startThreat(e.threat, e.calm || 0);
      if (e.checkpoint) save();
      if (e.note) { if (!s.notes.includes(e.note)) s.notes.push(e.note); emit('note', { id: e.note }); }
      if (e.kit) { s.kit[e.kit] = (s.kit[e.kit] || 0) + (e.n || 1); emit('item', { id: e.kit }); }
      if (e.trust) { s.trust[e.trust] = (s.trust[e.trust] || 0) + e.add; emit('trust', { id: e.trust, more: e.add > 0 }); }
      if (e.who) { const p = s.people[e.who]; if (e.to) Object.assign(p, { zone: e.zone || p.zone, at: [...e.to] }); enter(p, mover(e.who), e.mode); if (mover(e.who).modes[e.mode].follow) trails[e.who] = []; }
      if (e.ring) ring(e.ring);
      if (e.hide) hideIn(e.hide);
      if (e.tip && s.threat.mode !== 'away') { const w = way(e.tip).to, post = farPost(w.at); s.lure = { room: post.room, at: [...post.at], until: s.t + 90 }; emit('tip', { by: e.by, room: post.room }); }
      if (e.heal) heal(e.heal);
      if (e.end) finish(e.end);
    }
  }
  /** Whom the board shows: people of whom the player knows that they are there. */
  const crewNow = () => ep.crew.filter((c) => holds(c.when, s));
  /** The mark that the evidence supports; it may depend on what happened. */
  const proofOf = (c) => (Array.isArray(c.proof) ? c.proof.find((x) => holds(x.when, s)).is : c.proof);
  /** Something to dress a wound with: at once, or kept for the next time. */
  function heal(n) {
    if (s.health < rules.health) { s.health = Math.min(rules.health, s.health + n); emit('heal', { health: s.health }); } else { s.kit.aid = (s.kit.aid || 0) + n; emit('item', { id: 'aid' }); }
  }
  /** The end of a night that is about getting people away. how: 'boat' or 'late'. */
  function finishRescue(how) {
    const is = (k) => rescue().filter((id) => s.flags[k + id]);
    s.over = {
      mode: ep.mode, how, saved: is('safe:'), lost: is('lost:'), left: rescue().filter(open_), all: rescue().length, late: Math.round(s.left || 0),
      health: s.health, contacts: s.allContacts, rewinds: s.rewinds, minutes: Math.round(s.minutes + s.t / 60), flags: (ep.telling || []).filter((f) => s.flags[f]),
    };
    s.talk = null;
    emit('end', { result: copy(s.over) });
  }
  function finish(how) {
    if (rules.rescue) { finishRescue(how); return; }
    const known = crewNow().filter((c) => c.proof && proofOf(c)), markOf = (c) => s.marks[c.id] || ep.unmarked;
    s.over = {
      ...(ep.tells ? { chapter: ep.id, is: Object.fromEntries(Object.entries(ep.tells).map(([k, list]) => [k, pick(list, s)])), hands: Object.keys(s.flags).filter((f) => ep.hands.includes(f)) } : {}),
      // names under a heading: whoever has one of these marks and, as things really are, should have one of those; `also`: people who were never on the list
      ...(ep.lists ? { how, lists: Object.fromEntries(Object.entries(ep.lists).map(([k, l]) => [k, holds(l.when, s) ? [...crewNow().filter((c) => l.mark && l.mark.includes(markOf(c)) && (!l.proof || l.proof.includes(proofOf(c)))).map((c) => c.id), ...(l.also || []).filter(([, when]) => holds(when, s)).map(([id]) => id)] : []])) } : {}),
      electrician: s.flags.letIn ? 'in' : 'out', count: s.values.count || 'unknown', trace: s.items.includes('tag23'),
      marked: known.filter((c) => markOf(c) === proofOf(c)).length, known: known.length,
      contacts: s.allContacts, rewinds: s.rewinds, minutes: Math.round(s.minutes + s.t / 60), notes: s.notes.length, marks: { ...s.marks }, found: [...s.notes],
      saved: Object.keys(s.people).filter((id) => s.flags['safe:' + id]), lost: Object.keys(s.people).filter((id) => s.flags['lost:' + id]), alone: Object.keys(s.people).filter((id) => s.people[id].mode === 'hide'), trust: { ...s.trust },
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
    if (s.over || s.talk || ladder || s.watch) return null;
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
    const spotAt = (p) => { const q = p.person && s.people[p.person]; return q ? (q.zone === s.zone && !(mover(p.person).modes[q.mode].gone) ? [q.at[0], q.at[1] + 1.2, q.at[2]] : null) : p.zone === s.zone ? p.at : null; };
    for (const p of ep.spots) if (spotAt(p) && !(p.item && (s.items.includes(p.item) && p.item !== 'battery')) && !s.done.includes(p.id) && holds(p.when, s)) near(p.id, p.hide ? 'hide' : p.talk ? 'talk' : p.note ? 'note' : p.panel ? 'panel' : p.save ? 'save' : p.item ? 'item' : p.fan ? 'fan' : p.hold ? 'work' : 'use', spotAt(p), p.reach, { search: Boolean(p.search), locked: Boolean(p.needs && !holds(p.needs, s)) });
    for (const [item, p] of Object.entries(s.dropped)) if (p.zone === s.zone) near('drop:' + item, 'item', p.at, 1.8);
    for (const w of ep.ways) if (w.zone === s.zone && (!w.opens || s.flags[w.opens])) near(w.id, 'way', w.at, w.reach, { locked: Boolean(w.needs && !s.flags[w.needs]) });
    for (const d of ep.doors) if (d.zone === s.zone && (d.lock !== 'never') && !s.doors[d.id].broken) near(d.id, 'door', [d.at[0], (d.y === undefined ? 7 : d.y) + 1.1, d.at[1]], 1.7, { open: s.doors[d.id].state === 'open', locked: s.doors[d.id].state !== 'open' && (hindrance(d, s) !== null || Boolean(s.wedges[d.id] && s.wedges[d.id].side !== sideOf(d))), wedged: Boolean(s.wedges[d.id] && s.wedges[d.id].side === sideOf(d)), alt: s.kit.wedge > 0 && wedgeable(d) ? 'wedge' : null });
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
        if (inTheWay(s.at[0], s.at[2]) || Object.values(s.people).some((p) => p.zone === s.zone && Math.abs(p.at[1] - s.at[1]) < 1 && inTheWay(p.at[0], p.at[2])) || (s.threat.mode !== 'away' && s.zone === ep.threat.zone && inTheWay(s.threat.x, s.threat.z))) { emit('refused', { id: t.id, why: 'doorway' }); return t; }
        setDoor(t.id, false);
      } else {
        if (t.wedged) { unwedge(t.id); noise(2.5, undefined, 'work'); return t; }
        const why = s.wedges[t.id] ? 'wedge' : hindrance(def, s);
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
    if (t.kind === 'way') { const w = way(t.id); if (t.locked) emit('refused', { id: t.id, why: 'bolt' }); else if (rules.rescue && w.zone === ep.threat.zone && slow() && !(s.t - asked < 6)) { asked = s.t; emit('refused', { id: t.id, why: 'behind' }); } else go(w.to, w.id); return t; }
    if (t.id.startsWith('drop:')) { const item = t.id.slice(5); delete s.dropped[item]; apply([{ item }]); return t; }
    const p = ep.spots.find((x) => x.id === t.id);
    if (t.locked) emit('refused', { id: t.id, why: p.why });
    else if (p.once) { s.done.push(p.id); apply(p.do); }
    else if (p.hide) hideIn(p.id);
    else if (p.talk) openTalk(p.talk);
    else if (p.note) { if (!s.notes.includes(p.note)) s.notes.push(p.note); emit('note', { id: p.note }); } else if (p.panel) emit('panel', { id: p.panel });
    else if (p.save) { save(); emit('saved'); } else if (p.fan) { s.fan = { id: p.id, until: s.t + p.fan.seconds, reach: p.fan.reach, at: [p.at[0], p.at[2]] }; emit('sound', { id: 'fan', at: [p.at[0], p.at[2]] }); } else if (p.item === 'battery') {
      s.done.push(p.id);
      s.torch.charge = Math.min(1, s.torch.charge + ep.torch.battery);
      emit('item', { id: 'battery' });
    } else if (p.item) { apply([{ item: p.item }]); apply(p.do); } else if (!p.hold) apply(p.do);
    return t;
  }
  function hideIn(id) {
    s.hidden = id;
    s.seenHiding = !ep.spots.find((p) => p.id === id).behind && s.threat.mode === 'chase' && lastSeen < 1.5; // behind: a locked door in between
    s.torch.on = false;
    s.talk = null;
    emit('talk', { id: null });
    emit('hide', { id });
  }
  /** Looks at something one carries more closely. */
  function examine(id) {
    if (!s.items.includes(id) || !ep.examine.includes(id)) return false;
    apply([{ flag: 'seen:' + id }]);
    return true;
  }
  /** The second thing one can do with what is in front of one: a wedge under a door. */
  function useAlt() {
    const t = second();
    if (t && t.alt === 'spray') { spray(); return t; }
    if (!t || t.alt !== 'wedge') return null;
    s.kit.wedge -= 1;
    s.wedges[t.id] = { side: sideOf(door(t.id)), left: rules.wedge || 14 };
    emit('wedge', { id: t.id, on: true });
    noise(3, undefined, 'work');
    return t;
  }
  /** The one in the corridor is near and in front: a cloud of powder takes its sight for a moment. No weapon, nobody is hurt. */
  function canSpray() {
    const t = s.threat;
    if (!(s.kit.spray > 0) || t.mode === 'away' || t.calm > 0 || s.zone !== ep.threat.zone || s.hidden || s.talk || s.over || s.watch) return false;
    const dx = t.x - s.at[0], dz = t.z - s.at[2], d = Math.hypot(dx, dz), a = room(t.room), b = room(s.place);
    return d < 5.5 && (-Math.sin(s.yaw) * dx - Math.cos(s.yaw) * dz) / Math.max(d, 0.01) > 0.2 && Boolean(a && b) && (a === b || Boolean(a.open && a.open === b.open) || links.some((l) => l.rooms.includes(a.id) && l.rooms.includes(b.id) && (!l.door || s.doors[l.door].state === 'open')));
  }
  function spray() {
    s.kit.spray -= 1;
    Object.assign(s.threat, { mode: 'lost', wait: ep.threat.confused - rules.spray, calm: rules.spray, alert: 0, way: null, door: null, look: 0 });
    emit('spray', { from: [...s.at], to: [s.threat.x, s.threat.z] });
  }
  /** The second button: { id, alt: 'wedge' | 'spray' } or null. */
  function second() { if (canSpray()) return { id: 'spray', alt: 'spray' }; const t = target(); return t && t.alt ? t : null; }
  /** Somebody who comes along is still too far away to go through the door together: said once, the second time one goes. */
  const slow = () => Object.entries(s.people).some(([id, p]) => p.zone === s.zone && mover(id).modes[p.mode].follow && Math.hypot(p.at[0] - s.at[0], p.at[2] - s.at[2]) >= 6);
  /** Whoever walks with the player comes along if near enough, or stays behind and waits. */
  function company(wayId = null) {
    for (const [id, p] of Object.entries(s.people)) {
      const def = mover(id), m = def.modes[p.mode];
      if (!m.follow) continue;
      const out = wayId && m.exits && m.exits[wayId];
      if (out && p.zone === s.zone && Math.hypot(p.at[0] - s.at[0], p.at[2] - s.at[2]) < 6) apply(out); else enter(p, def, m.left);
    }
    trails = {};
  }
  function go(to, wayId) {
    company(wayId);
    s.zone = to.zone;
    s.at = [...to.at];
    s.yaw = to.yaw;
    last = [...s.at];
    s.hidden = null;
    ladder = null;
    placeNow();
    if (s.zone === ep.threat.zone) { farThreat(3); if (rules.hunt) s.hunt = Math.max(s.hunt, s.t + rules.hunt / 2); }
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
    if (!s.talk) return true; // an effect has ended it
    const to = Array.isArray(o.to) ? pick(o.to, s) : o.to; // [[node, condition], ...]: the first that holds
    if (to) showNode(to); else { s.talk = null; emit('talk', { id: null }); }
    return true;
  }

  // ---------------------------------------------------------------- one step
  /** Got hold of, where the rules count wounds: one tears loose, a little weaker; at the end of the strength it goes on from the last save. */
  function hurt() {
    s.health -= 1;
    if (s.health > 0 && s.kit.aid > 0) { s.kit.aid -= 1; s.health += 1; emit('item', { id: 'aidUsed' }); }
    if (s.health <= 0) return false;
    Object.assign(s.threat, { mode: 'lost', wait: ep.threat.confused - rules.shake, calm: rules.shake, alert: 0, way: null, door: null });
    Object.assign(s, { breath: 1, winded: false });
    for (const [id, p] of Object.entries(s.people)) { const m = mover(id).modes[p.mode]; if (m.follow) enter(p, mover(id), m.left); }
    trails = {};
    emit('hurt', { health: s.health });
    return true;
  }
  function caught() {
    s.contacts += 1;
    s.allContacts += 1;
    s.flags.contact = true;
    if (rules.health && hurt()) return;
    if (rules.health || s.contacts >= ep.caught.limit) {
      const rewinds = s.rewinds + 1, all = s.allContacts;
      s = copy(checkpoint);
      ladder = null;
      Object.assign(s, { rewinds, allContacts: all, health: rules.health ? Math.max(2, s.health) : s.health });
      trails = {};
      for (const [id, p] of Object.entries(s.people)) if (mover(id).modes[p.mode].follow) p.at = [...s.at];
      s.flags.contact = true;
      last = [...s.at];
      placeNow();
      if (s.zone === ep.threat.zone) farThreat(ep.caught.calm);
      emit('rewind', { zone: s.zone, at: [...s.at], yaw: s.yaw });
      return;
    }
    company();
    // it costs time, and what one carries for the task lies where it happened
    let lost = null;
    for (const item of ep.caught.drops) if (s.items.includes(item)) { s.items = s.items.filter((i) => i !== item); s.dropped[item] = { zone: s.zone, at: [s.at[0], s.at[1] + 0.3, s.at[2]] }; lost = item; }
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
  /** The one in the corridor has got hold of somebody else. */
  function taken(id) {
    enter(s.people[id], mover(id), 'gone');
    Object.assign(s.threat, { mode: 'lost', wait: 0, calm: 16, alert: 0 });
    apply(mover(id).taken);
  }
  function step(dt, input = {}) {
    if (s.over || s.talk) return; // the story waits while people talk
    s.t += dt;
    if (rules.clock) { s.left = Math.max(0, rules.clock - s.t); if (s.left <= 0) { finish('late'); return; } }
    if (s.watch) { if (!s.power.cams) watch(null); input = {}; }
    if (!s.hidden && input.x !== undefined) { s.at = [input.x, input.y, input.z]; if (input.yaw !== undefined) s.yaw = input.yaw; }
    if (ladder) { if (input.climb) ladder.up = true; else if (ladder.up || (ladder.wait += dt) > 1) ladder = null; } // the screen moves the player; it is over when it says so
    if (!ladder) ground = [...s.at];
    placeNow();
    // steps
    const went = Math.hypot(s.at[0] - last[0], s.at[2] - last[2]);
    for (const [id, p] of Object.entries(s.people)) if (mover(id).modes[p.mode].follow) {
      const trail = trails[id] || (trails[id] = []), end = trail[trail.length - 1];
      if (!end || Math.hypot(s.at[0] - end[0], s.at[2] - end[2]) > 0.3) { trail.push([...s.at]); if (trail.length > 400) trail.shift(); }
    }
    if (rules.breath) {
      const b = rules.breath, runs = input.moving === 'run' && went > 0.01;
      s.breath = Math.max(0, Math.min(1, s.breath + dt * (runs ? -1 / (s.kit.spray > 0 ? b.loaded : b.run) : 1 / (input.moving ? b.walk : b.rest))));
      if (s.breath <= 0 && !s.winded) { s.winded = true; emit('winded'); noise(b.reach, undefined, 'voice'); } else if (s.winded && s.breath > b.again) s.winded = false;
    }
    last = [...s.at];
    if (went > 0.01 && went < 3 && input.moving) {
      stride += went;
      if (stride >= ep.noise.stride) { stride = 0; noise(input.quiet ? ep.noise.quiet : input.moving === 'run' ? ep.noise.run : ep.noise.walk); }
    }
    // torch: it never goes out completely
    if (s.torch.on) s.torch.charge = Math.max(ep.torch.floor, s.torch.charge - dt / (ep.torch.minutes * 60));
    // work that needs the button held
    const t = target(), spot = t && t.kind === 'work' && !t.locked && ep.spots.find((p) => p.id === t.id);
    if (spot && input.hold) {
      const before = Math.floor(held);
      held += dt;
      if (Math.floor(held) !== before) { noise(spot.noise || 3, undefined, 'work'); emit('sound', { id: spot.search ? 'rummage' : 'work' }); }
      if (held >= spot.hold - 1e-9) { held = 0; s.done.push(spot.id); apply(spot.do); }
    } else held = Math.max(0, held - dt * 2);
    if (s.fan) {
      const bell = s.fan.id === 'ring';
      if (s.t >= s.fan.until || (!bell && !s.power.vent)) s.fan = null;
      else { if (s.fan.reach) noise(s.fan.reach, s.fan.at, 'fan', ep.threat.zone); if (bell && s.t >= (s.fan.tick || 0)) { s.fan.tick = s.t + 2.2; emit('sound', { id: 'ring', at: s.fan.at }); } }
    }
    runEvents();
    if (s.over) return;
    // people with a mind of their own
    let behind = 0;
    const run = input.moving === 'run', player = { zone: s.zone, at: s.at, quiet: Boolean(input.quiet), hidden: Boolean(s.hidden), run };
    for (const [id, p] of Object.entries(s.people)) {
      const def = mover(id), near = p.zone === ep.threat.zone && s.threat.mode !== 'away' ? Math.hypot(s.threat.x - p.at[0], s.threat.z - p.at[2]) : 99;
      const said = stepPerson(p, def, dt, {
        player, loud, trail: def.modes[p.mode].follow ? trails[id] || [] : [], gap: def.modes[p.mode].follow ? def.modes[p.mode].gap || 1.15 + 0.95 * behind++ : 0, threat: near, chased: s.threat.mode === 'chase', trusts: (s.trust[id] || 0) > 0,
        blocked: (a, b) => { // a shut door between two steps: they open it, unless there is a wedge under it
          const d = ep.doors.find((x) => x.zone === p.zone && s.doors[x.id].state === 'closed' && Math.abs((x.y === undefined ? 7 : x.y) - a[1]) < 1 && Math.hypot(x.at[0] - a[0], x.at[1] - a[2]) < 1 && sideOf(x, a) !== sideOf(x, b));
          if (!d) return false;
          if (s.wedges[d.id] || d.lock) return true;
          setDoor(d.id, true);
          return false;
        },
      });
      for (const n of said) { emit('sound', { id: n.id, at: [p.at[0], p.at[2]] }); noise(n.reach, [p.at[0], p.at[2]], 'voice', p.zone); }
    }
    loud.length = 0;
    if (rules.rescue) follow();
    closers(dt);
    // the threat: only where the player is, or where a camera shows it
    lastSeen += dt;
    if ((s.zone === ep.threat.zone || s.watch) && s.threat.mode !== 'away') {
      const other = friend();
      // where the rules want it, it does not only walk its round: from time to time it knows where to look
      if (rules.hunt && s.zone === ep.threat.zone && !s.hidden && s.threat.mode === 'patrol' && s.t >= s.hunt) { s.hunt = s.t + rules.hunt; noises.push({ x: s.at[0], z: s.at[2], room: s.place, reach: 90, kind: 'scent' }); }
      const hide = s.hidden && ep.spots.find((p) => p.id === s.hidden);
      let prey = { x: hide ? hide.at[0] : s.at[0], z: hide ? hide.at[2] : s.at[2], room: s.place, hidden: Boolean(s.hidden), sawHiding: s.seenHiding, torch: s.torch.on, quiet: Boolean(input.quiet) || !input.moving }, taker = null;
      if (s.watch) prey = { x: 1e3, z: 1e3, room: null, hidden: true, sawHiding: false, torch: false, quiet: true }; // the player is somewhere else
      if (other) { const [id, p] = other, far = (q) => Math.hypot(q.x - s.threat.x, q.z - s.threat.z), q = { x: p.at[0], z: p.at[2], room: spaceAt(ep.spaces, p.zone, ...p.at), hidden: Boolean(s.hidden) && Math.hypot(p.at[0] - s.at[0], p.at[2] - s.at[2]) < 3.2, // hides where the player hides
         sawHiding: false, torch: false, quiet: p.low }; if (!q.hidden && (prey.hidden || far(q) < far(prey))) { prey = q; taker = id; } }
      const r = stepThreat(s.threat, dt, {
        spec: ep.threat, spaces: ep.spaces, zone: ep.threat.zone, links, doors: s.doors, power: s.power, wedges: s.wedges, noises, player: prey,
        openDoor: (id) => { s.doors[id].free = true; setDoor(id, true); }, breakWedge: (id) => unwedge(id, true), fast: (id) => keepsOut(door(id)),
        anger: rules.anger ? 1 + rules.anger * (s.t / rules.clock) : 1, breaks: rules.breaks, breakDoor: (id) => { s.doors[id].broken = true; emit('broken', { id }); },
      });
      if (r.seen) lastSeen = 0;
      if (!s.hidden) s.seenHiding = false;
      for (const id of r.sounds) emit('threat', { id });
      if (r.caught) { if (taker) taken(taker); else caught(); }
    }
    noises.length = 0;
  }

  /** Where the task leads in a night that is about people: out with whoever comes along, or to the one the player looks for. */
  function follow() {
    const along = Object.entries(s.people).some(([id, p]) => p.zone === s.zone && mover(id).modes[p.mode].follow), rest = rescue().filter(open_);
    if (!s.aim || !rest.includes(s.aim)) s.aim = rest[0] || null;
    const goal = along ? 'out' : s.aim ? 'p-' + s.aim : 'boat';
    if (goal !== s.goal) { s.goal = goal; emit('goal', { id: goal }); }
  }

  /** A camera on the screen of the control room, or none. The time goes on meanwhile. */
  function watch(id) {
    if (id && (!s.power.cams || !ep.cams.some((c) => c.id === id) || s.over)) return false;
    if (s.watch !== id) {
      const t = s.threat; // what the camera has shown is still so a moment later
      if (!id && t.mode !== 'away' && !(s.fan && s.fan.id === 'ring')) s.lure = { room: t.room, at: [t.x, t.z], until: s.t + 40 };
      s.watch = id;
      emit('watch', { id });
    }
    return true;
  }

  for (const [id, p] of Object.entries(s.people)) if (mover(id).modes[p.mode].follow) p.at = [...s.at]; // whoever came along stands next to the player
  placeNow();
  if (saved && s.zone === ep.threat.zone) farThreat(8);
  return {
    get state() { return s; }, get ladder() { return ladder && ladder.id; }, episode: ep, step, use, useAlt, second, target, choose, options, examine, watch, proofOf,
    /** Whom the player looks for next. */
    aim(id) { if (!rescue().filter(open_).includes(id)) return false; s.aim = id; follow(); return true; },
    /** Rings the bell under the camera that is on the screen. */
    ring() { return Boolean(s.watch) && ring(s.watch); },
    /** Where a spot is now: people walk about. */
    where(id) { const p = ep.spots.find((x) => x.id === id), q = p && p.person && s.people[p.person]; return q ? [q.at[0], q.at[1] + 1.2, q.at[2]] : p ? p.at : null; },
    get progress() { const t = target(), p = t && t.kind === 'work' && ep.spots.find((x) => x.id === t.id); return p ? Math.min(1, held / p.hold) : 0; },
    drain() { const r = out; out = []; return r; },
    torch(on = !s.torch.on) { if (!s.hidden && !s.over) s.torch.on = on; return s.torch.on; },
    crew: crewNow,
    /** As many people have this mark as there is room for (ep.limits). */
    full(mark, person = null) { const most = ep.limits && ep.limits[mark]; return Boolean(most) && Object.entries(s.marks).filter(([id, m]) => m === mark && id !== person).length >= most; },
    mark(person, mark) { if (!crewNow().some((c) => c.id === person) || (mark && (!ep.marks.includes(mark) || this.full(mark, person)))) return false; if (mark) s.marks[person] = mark; else delete s.marks[person]; return true; },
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
      if (g.who) return { at: [s.people[g.who].at[0], s.people[g.who].at[1] + 1.1, s.people[g.who].at[2]] };
      if (g.exits) { const far = (w) => Math.hypot(w.at[0] - s.at[0], w.at[2] - s.at[2]); return { at: g.exits.map(way).filter((w) => !w.opens || s.flags[w.opens]).sort((a, b) => far(a) - far(b))[0].at }; }
      return { at: g.way ? way(g.way).at : g.at };
    },
  };
}
