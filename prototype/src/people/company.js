// What the crew does together (ROADMAP 1h.5): two who stand side by side talk to each other now and then, a helper hands
// the mechanic another spanner, somebody on a round stops to look or to speak, somebody carries a box from one place to
// another. Pure logic on the figures of ../scene/crew.js: it only says where they turn, what the hands do and who speaks;
// ./acts.js makes a pose of it, ../nav/traffic.js lets them walk. Nothing here touches a machine or the simulation.
// ILLUSTRATIVE (Class C): movements for a believable picture, no work instruction and no duty list.
import { PERSON } from '../nav/bodies.js';
import { routePoint } from '../nav/traffic.js';
import { bothHands, carriedAt, carryHands, createCarrying, put, stepCarrying, take } from '../hands/loads.js';
import { turnTo } from './acts.js';
import { add, mul, sub, unit } from './math.js';

const { PI } = Math, EAST = PI / 2, WEST = -PI / 2, SOUTH = 0, NORTH = PI; // yaw of a figure: 0 looks to +z
/**
 * Places in the frame of the crew (../learn/crewCatalogue.js).
 * things: what belongs to the crew and is not offered to the player; talks: { a, b, work, talk } seconds between two talks and of one;
 * passes: a works, b stands at the box and hands over what is needed; rounds: where somebody on a round stops:
 * { at, yaw, act, seconds }, with sets: puts down what is carried meanwhile; { at, with, seconds } speaks to somebody;
 * { at, yaw, moves: thing } puts it down there, or takes it from there on the next round;
 * aside: who steps back while a machine moves where they stand, along `way`, and then looks at it.
 */
export const COMPANY = {
  site: {
    things: [{ id: 'crew-tools', kind: 'tools', at: [-2.08, 0, 24.6], yaw: 0.7 }, { id: 'crew-kit', kind: 'toolbox', at: [-20.4, 0, -6], yaw: 0 }],
    talks: [{ a: 'crew-shaker', b: 'crew-mud-engineer', work: 21, talk: 17 }],
    passes: [{ a: 'crew-mechanic', b: 'crew-helper', box: 'crew-tools', work: 19 }],
    rounds: [
      { who: 'crew-toolpusher', stops: [{ at: [2.85, 22.6], yaw: WEST, act: 'note', seconds: 9 }, { at: [14.4, 23.5], yaw: EAST, act: 'radio', seconds: 11 }] },
      { who: 'crew-patrol', holds: 'crew-kit', stops: [{ at: [-19.7, 0.4], yaw: WEST, act: 'inspect', seconds: 13, sets: true }] },
      { who: 'crew-camp-2', stops: [{ at: [34.6, 38.2], with: 'crew-camp-1', seconds: 16 }] },
    ],
    aside: [{ who: 'crew-floor-1', way: [[1.15, 2.3], [0.8, 3.75]], look: [-0.7, 8.4, -0.7] }, { who: 'crew-floor-2', way: [[-0.35, 1.9], [-0.35, 2.8], [-0.75, 3.75]], look: [-0.7, 8.4, -0.7] }],
  },
  jackup: {
    things: [{ id: 'deck-tools', kind: 'tools', at: [42.65, -7, 2.46], yaw: 0.78 }, { id: 'deck-box', kind: 'parts', at: [38.1, 0, 17.34], yaw: 0 }],
    talks: [{ a: 'of-crew-slinger', b: 'of-crew-deck-1', work: 24, talk: 15 }],
    passes: [{ a: 'of-crew-mechanic', b: 'of-crew-helper', box: 'deck-tools', work: 17 }],
    rounds: [
      { who: 'of-crew-deck-2', stops: [{ at: [38.1, 17.9], yaw: NORTH, moves: 'deck-box' }, { at: [55.4, 17.9], yaw: NORTH, moves: 'deck-box' }] },
      { who: 'of-crew-toolpusher', stops: [{ at: [58.5, -17.2], yaw: EAST, act: 'radio', seconds: 11 }, { at: [50.2, -18.6], yaw: WEST, act: 'note', seconds: 9 }] },
    ],
  },
  platform: {
    things: [{ id: 'deck2-tools', kind: 'tools', at: [-7.0, 7, -3.29], yaw: 0.78 }],
    talks: [{ a: 'pf-crew-control-1', b: 'pf-crew-control-2', work: 26, talk: 18 }],
    passes: [{ a: 'pf-crew-mechanic', b: 'pf-crew-helper', box: 'deck2-tools', work: 20 }],
    rounds: [{ who: 'pf-crew-round', stops: [{ at: [-17.5, -14.2], yaw: SOUTH, act: 'note', seconds: 9 }, { at: [-5, -14.2], yaw: SOUTH, act: 'inspect', seconds: 13 }, { at: [-12, -13.85], yaw: NORTH, act: 'radio', seconds: 11 }] }],
  },
};
/** The things of a crew as ../hands/loads.js wants them, in the world. */
export const crewThings = (place, origin = [0, 0, 0]) => COMPANY[place].things.map((d) => ({ ...d, place, homePlace: place, home: add(d.at, origin), at: add(d.at, origin), homeYaw: d.yaw, crew: true }));

/** Seconds of each part of handing over a tool, after the work. */
export const PASS = { turn: 1.5, give: 1.0, swap: 0.45, part: 0.7, search: 4.6, back: 1.2, give2: 1.0, swap2: 0.45, end: 0.9 };
const STAND = 0.56, SLIP = 0.2; // m: from the feet to the middle of a box; from one grip on the spanner to the other
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const towards = (p, q) => Math.atan2(q[0] - p.pos.x, q[2] - p.pos.z);
const place = (p) => [p.pos.x, p.pos.y, p.pos.z];
/** The point after s metres of a way that is not closed. */
function along(way, s) {
  let left = Math.max(0, s);
  for (let i = 1; i < way.length; i++) {
    const [a, b] = [way[i - 1], way[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (left <= l || i === way.length - 1) { const k = Math.min(1, left / l); return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]; }
    left -= l;
  }
  return way[0];
}
/** Between 0 and 1, the same for the same number: no chance, and yet not a beat. */
const some = (n) => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };

/** Two hands on one spanner in the middle between two people: [who gives, who takes], each { at, dir, thumb, grip }, for the right hands. */
export function handsOnTool(from, to, height = 1.1) {
  const way = unit(sub(to, from)), mid = add(mul(add(from, to), 0.5), [0, height, 0]), shaft = unit(add(mul([way[0], 0, way[2]], 0.75), [0, 0.66, 0]));
  const out = unit(sub([way[0], 0, way[2]], mul(shaft, way[0] * shaft[0] + way[2] * shaft[2]))), bar = sub(mid, mul(shaft, SLIP / 2));
  const hold = (grip, dir) => { // wrist of a right hand whose fingers close around the bar there
    const n = [shaft[1] * dir[2] - shaft[2] * dir[1], shaft[2] * dir[0] - shaft[0] * dir[2], shaft[0] * dir[1] - shaft[1] * dir[0]];
    return { at: sub(sub(grip, mul(dir, 0.085)), mul(n, 0.03)), dir, thumb: shaft, grip: 0.95 };
  };
  return [hold(bar, out), hold(add(bar, mul(shaft, SLIP)), mul(out, -1))];
}

/** Who of the two speaks: turns of a few seconds with a short rest between them. S: { n, left, who } of the talk. */
function takeTurns(S, dt) {
  S.left -= dt;
  if (S.left > 0) return;
  S.n += 1;
  if (S.who === null) { S.who = some(S.n * 3.3) < 0.75 ? 1 - S.last : S.last; S.last = S.who; S.left = 1.8 + 3.2 * some(S.n); } else { S.who = null; S.left = 0.3 + 0.5 * some(S.n + 0.5); }
}
const talk = (n) => ({ n, left: 0.6, who: null, last: n % 2 });

/**
 * people, bodies, origin: of createTraffic(); things: crewThings(); floor(x, z, y): height of the floor in the world or null.
 * step(dt) before the people walk, settle() after it.
 */
export function createCompany({ plan, people, bodies = null, origin = [0, 0], things = [], floor = null }) {
  const of = (id) => { const p = people.find((q) => q.id === id); if (!p) throw new Error('company: nobody called ' + id); return p; };
  const box = (id) => { const d = things.find((q) => q.id === id); if (!d) throw new Error('company: no thing called ' + id); return d; };
  const [ox, oz] = origin, local = (h) => h && { ...h, at: [h.at[0] - ox, h.at[1], h.at[2] - oz] };
  const figure = (p) => ({ x: p.pos.x + ox, y: p.pos.y, z: p.pos.z + oz, yaw: p.yaw, size: p.size || 1 });
  const pairs = [...plan.talks.map((d) => ({ ...d, kind: 'talk' })), ...plan.passes.map((d) => ({ ...d, kind: 'pass', thing: box(d.box) }))].map((d, i) => {
    const a = of(d.a), b = of(d.b);
    for (const p of [a, b]) p.base = p.yaw;
    return { ...d, a, b, t: some(i + 1) * d.work * 0.7, on: false, says: talk(i * 40), spoken: 0 };
  });
  const rounds = plan.rounds.map((d, i) => {
    const p = of(d.who), { length } = routePoint(p.route, 0);
    const stops = d.stops.map((s) => { let best = 0, near = Infinity; for (let l = 0; l < length; l += 0.05) { const q = routePoint(p.route, l), m = Math.hypot(q.x - s.at[0], q.z - s.at[1]); if (m < near) { near = m; best = l; } } return { ...s, dist: best }; }).sort((x, y) => x.dist - y.dist);
    const r = { p, stops, length, carrying: createCarrying(), stay: null, says: talk(900 + i * 40), passed: p.dist };
    if (d.holds) r.carrying.held = box(d.holds);
    return r;
  });

  const asides = (plan.aside || []).map((d) => {
    const p = of(d.who), way = [[p.pos.x, p.pos.z], ...d.way];
    return { ...d, p, way, yaw: p.yaw, at: 0, busy: false, length: way.reduce((l, q, i) => (i ? l + Math.hypot(q[0] - way[i - 1][0], q[1] - way[i - 1][1]) : 0), 0) };
  });
  let clear = false, away = false;

  const home = (p, dt) => { p.yaw = turnTo(p.yaw, p.base, dt, 2.6); if (Math.abs(wrap(p.base - p.yaw)) < 0.02) p.yaw = p.base; };
  const face = (p, q, dt) => { if (p.act !== 'desk') p.yaw = turnTo(p.yaw, towards(p, place(q)), dt, 2.6); };
  /** Two look at each other; one of them speaks. */
  function converse(S, a, b, dt) {
    takeTurns(S, dt);
    [a, b].forEach((p, i) => { const q = i ? a : b; p.duty = { kind: 'talk', speaks: S.who === i, hears: S.who === 1 - i, look: [q.pos.x, q.pos.y + 1.56 * (q.size || 1), q.pos.z] }; });
  }

  function stepTalk(P, dt) {
    const { a, b } = P;
    P.t += dt;
    if (P.on ? P.t > P.talk : P.t > P.work) { P.on = !P.on; P.t = 0; }
    if (!P.on) { a.duty = b.duty = null; home(a, dt); home(b, dt); return; }
    face(a, b, dt);
    face(b, a, dt);
    converse(P.says, a, b, P.t < 1 ? 0 : dt);
  }

  /** a gives the spanner back, b finds another one in the box and hands it over. */
  function stepPass(P, dt) {
    const { a, b, thing } = P, L = PASS;
    P.t += dt;
    let t = P.t - P.work;
    if (t < 0) { a.duty = null; b.duty = { kind: 'watch', look: [a.pos.x + Math.sin(a.base) * 0.5, a.pos.y + 1.05, a.pos.z + Math.cos(a.base) * 0.5] }; home(a, dt); home(b, dt); return; }
    const part = Object.keys(L).find((k) => { if (t < L[k]) return true; t -= L[k]; return false; });
    if (!part) { P.t = 0; a.duty = b.duty = null; return; }
    const eyes = (q) => [q.pos.x, q.pos.y + 1.56 * (q.size || 1), q.pos.z], has = (p, on, more = {}) => ({ kind: 'pass', look: eyes(p === a ? b : a), tools: on ? ['wrench'] : [], ...more });
    const at = [thing.at[0] - ox, thing.at[1], thing.at[2] - oz], tool = handsOnTool(place(a), place(b)), mid = mul(add(tool[0].at, tool[1].at), 0.5), back = handsOnTool(place(b), place(a));
    if (part !== 'search') { face(b, a, dt); } else b.yaw = turnTo(b.yaw, Math.atan2(at[0] - b.pos.x, at[2] - b.pos.z), dt, 2.6);
    if (part === 'end') home(a, dt); else face(a, b, dt);
    const right = (h) => [null, h], loose = (h) => ({ ...h, grip: 0.3 }), slip = (k) => -SLIP * (1 - Math.min(1, k));
    if (part === 'turn') { a.duty = has(a, true, { speaks: t > 0.4 }); b.duty = has(b, false); }
    if (part === 'give') { a.duty = has(a, true, { hands: right(tool[0]), look: mid, busy: true }); b.duty = has(b, false, { hands: t > 0.25 ? right(loose(tool[1])) : null, look: mid, busy: true }); }
    if (part === 'swap') { a.duty = has(a, false, { hands: right(loose(tool[0])), look: mid, busy: true }); b.duty = has(b, true, { hands: right(tool[1]), slip: -SLIP, look: mid, busy: true }); }
    if (part === 'part') { a.duty = has(a, false, { speaks: true }); b.duty = has(b, true, { slip: slip(t / 0.5) }); }
    if (part === 'search') { // down to the box: one goes in, another comes out
      const k = t / L.search, low = k > 0.16 && k < 0.8, over = add(at, [0.05 * Math.sin(t * 5), 0.24 + 0.03 * Math.sin(t * 7), 0.04 * Math.cos(t * 4)]);
      a.duty = { kind: 'watch', look: at };
      b.duty = { kind: 'pass', pose: low ? 'squat' : 'idle', look: at, tools: k < 0.38 || k > 0.6 ? ['wrench'] : [], hands: low ? right({ at: over, dir: unit([at[0] - b.pos.x, -1.1, at[2] - b.pos.z]), thumb: unit([-(at[2] - b.pos.z), 0.2, at[0] - b.pos.x]), grip: 0.6 }) : null, busy: true };
    }
    if (part === 'back') { a.duty = has(a, false); b.duty = has(b, true, { speaks: true }); }
    if (part === 'give2') { b.duty = has(b, true, { hands: right(back[0]), look: mid, busy: true }); a.duty = has(a, false, { hands: t > 0.25 ? right(loose(back[1])) : null, look: mid, busy: true }); }
    if (part === 'swap2') { b.duty = has(b, false, { hands: right(loose(back[0])), look: mid, busy: true }); a.duty = has(a, true, { hands: right(back[1]), slip: -SLIP, look: mid, busy: true }); }
    if (part === 'end') { a.duty = has(a, true, { slip: slip(t / 0.5) }); b.duty = has(b, false); home(b, dt); }
  }

  /** One of the two is spoken to by the player: both back to where they began. */
  function rest(P, dt) {
    P.t = 0;
    P.on = false;
    for (const p of [P.a, P.b]) { p.duty = null; if (!p.heed) home(p, dt); }
  }

  // ------------------------------------------------------------ on a round
  const free = (p, x, z) => { const y = floor ? floor(x + ox, z + oz, p.pos.y) : p.pos.y; return y !== null && !(bodies && bodies.hit(x + ox, y, z + oz, PERSON.r - 0.04, PERSON.h, p.id)); };
  /** Where a box goes that somebody puts down in front of the feet, in the world; null: something stands there. */
  function spotAt(p, yaw, d) {
    const x = p.pos.x + ox + Math.sin(yaw) * STAND, z = p.pos.z + oz + Math.cos(yaw) * STAND, y = floor ? floor(x, z, p.pos.y) : p.pos.y;
    if (y === null || Math.abs(y - p.pos.y) > 0.12 || (bodies && bodies.hit(x, y, z, 0.24, 0.3, p.id))) return null;
    return { at: [x, y, z], yaw: wrap(yaw + (bothHands(d) ? 0 : EAST)) };
  }
  /** The next thing to do at this stop, or null: the round goes on. */
  function next(r) {
    const { p, carrying: C, stay } = r, { stop } = stay;
    if (stay.did === 0) {
      if (stop.moves) {
        const d = box(stop.moves);
        if (C.held === d) { const spot = spotAt(p, stop.yaw, d); return spot ? { put: spot } : null; }
        return !C.held && Math.hypot(d.at[0] - ox - p.pos.x, d.at[2] - oz - p.pos.z) < 0.95 ? { take: d } : null;
      }
      const spot = stop.sets && C.held && spotAt(p, stop.yaw, C.held);
      if (spot) return { put: spot };
    }
    if (stay.did <= 1 && !stay.acted) { stay.acted = true; if (stop.act || stop.with) return { act: stop.act || 'talk', seconds: stop.seconds }; }
    if (stay.set && !C.held) { const d = stay.set; stay.set = null; return { take: d }; }
    return null;
  }
  function stepRound(r, dt) {
    const { p, carrying: C, length } = r;
    if (p.heed) { if (p.duty && p.duty.kind === 'talk') p.duty = null; return; } // the player speaks to this person: everything else waits
    if (!r.stay) {
      const at = r.passed;
      r.passed = p.dist;
      const lap = (l, s) => Math.floor((l - s.dist) / length + 1e-6), stop = r.stops.find((s) => lap(p.dist, s) > lap(at, s)); // how often it was passed by then
      if (!stop) return;
      if (stop.with && (of(stop.with).heed || Math.hypot(of(stop.with).pos.x - p.pos.x, of(stop.with).pos.z - p.pos.z) > 2.2)) return;
      r.stay = { stop, t: 0, did: 0, acted: false, set: null, now: null, late: 0, yaw: stop.yaw };
      p.stay = true;
    }
    const { stay } = r, { stop } = stay, mate = stop.with ? of(stop.with) : null, thing = stop.moves && box(stop.moves);
    const done = () => { stay.now = null; stay.off = true; p.duty = null; if (mate && !mate.heed) { mate.duty = null; r.homing = mate; } };
    if (stay.off) { // round again to where the way goes on
      const q = routePoint(p.route, p.dist + 1.3), yaw = towards(p, [q.x, 0, q.z]);
      p.yaw = turnTo(p.yaw, yaw, dt, 3);
      if (Math.abs(wrap(yaw - p.yaw)) < 0.25) { r.stay = null; p.stay = false; r.passed = p.dist; }
      return;
    }
    if (mate && mate.heed) { done(); return; } // the player speaks to the other one
    if (stay.now) { step(stay.now); return; }
    // first to the place, and round to what is to be done
    let yaw = mate ? towards(p, place(mate)) : stop.yaw, to = stop.at;
    if (thing && C.held !== thing) { const g = [thing.at[0] - ox, thing.at[2] - oz], far = Math.hypot(g[0] - p.pos.x, g[1] - p.pos.z); if (far > 1.3) { done(); return; } to = [g[0] - Math.sin(stop.yaw) * STAND, g[1] - Math.cos(stop.yaw) * STAND]; }
    const dx = to[0] - p.pos.x, dz = to[1] - p.pos.z, far = Math.hypot(dx, dz), go = Math.min(far, 0.6 * dt), x = p.pos.x + (dx / (far || 1)) * go, z = p.pos.z + (dz / (far || 1)) * go;
    stay.late += dt;
    if (far > 0.03 && far < 1 && stay.late < 3 && free(p, x, z)) { p.pos.x = x; p.pos.z = z; p.stride += go; }
    p.yaw = turnTo(p.yaw, yaw, dt, 3);
    p.duty = { kind: 'stand' };
    if (mate) { p.duty = { kind: 'talk', look: [mate.pos.x, mate.pos.y + 1.56, mate.pos.z] }; mate.base ??= mate.yaw; face(mate, p, dt); mate.duty = { kind: 'talk', look: [p.pos.x, p.pos.y + 1.56, p.pos.z] }; }
    if ((far > 0.03 && far < 1 && stay.late < 3) || Math.abs(wrap(yaw - p.yaw)) > 0.06) return;
    begin();

    function begin() {
      const job = next(r);
      if (!job) { done(); return; }
      stay.now = { ...job, t: 0 };
      if (job.put) { stay.set = stop.sets ? C.held : null; put(C, job.put); }
      if (job.take) take(C, job.take);
      stay.did += 1;
    }
    function step(job) {
      job.t += dt;
      if (job.act) {
        if (mate) { face(p, mate, dt); face(mate, p, dt); converse(r.says, p, mate, dt); } else p.duty = { kind: 'act', name: job.act, t: job.t };
        if (job.t < job.seconds) return;
        stay.now = null;
        begin();
        return;
      }
      const out = stepCarrying(C, dt, figure(p), p.stride), d = job.put ? stay.set || thing : job.take;
      if (out) p.duty = { kind: 'lift', pose: out.k > 0.5 ? 'lift' : bothHands(d) ? 'loadBoth' : 'load', hands: out.hands.map(local), bend: out.bend, look: [d.at[0] - ox, d.at[1], d.at[2] - oz], busy: true };
      if (C.job) return;
      stay.now = null;
      begin();
    }
  }

  /** Out of the way of a machine, and back to work when it is done. */
  function stepAside(A, dt) {
    const { p, way } = A, end = clear ? A.length : 0;
    if (A.at === end && !A.busy) return;
    A.busy = true;
    if (p.heed) { p.anim = 'idle'; return; }
    if (A.at === end) { // there: look at the machine, or on with the work
      const yaw = clear ? Math.atan2(A.look[0] - p.pos.x, A.look[2] - p.pos.z) : A.yaw;
      p.yaw = turnTo(p.yaw, yaw, dt, 3);
      p.anim = 'idle';
      p.duty = clear ? { kind: 'watch', look: A.look } : null;
      if (Math.abs(wrap(yaw - p.yaw)) < 0.03) { A.busy = false; if (!clear) p.anim = p.home; }
      return;
    }
    p.duty = null;
    const go = Math.min(dt, Math.abs(end - A.at)), s = A.at + (clear ? go : -go), q = along(way, s), from = along(way, s - 0.01), to = along(way, s + 0.01);
    const yaw = clear ? Math.atan2(to[0] - from[0], to[1] - from[1]) : Math.atan2(from[0] - to[0], from[1] - to[1]);
    p.yaw = turnTo(p.yaw, yaw, dt, 4);
    if (Math.abs(wrap(yaw - p.yaw)) > 0.9 || !free(p, ...q)) { p.anim = 'idle'; return; } // first round, or somebody is in the way
    A.at = s;
    p.anim = 'walk';
    [p.pos.x, p.pos.z] = q;
    p.stride += go;
    p.dist += go;
    const b = bodies && bodies.get(p.id);
    if (b) Object.assign(b, { x: q[0] + ox, z: q[1] + oz });
  }

  return {
    pairs, rounds, things, asides,
    /** While a machine moves where somebody stands: true lets them step back, false lets them return. */
    standClear(on) { clear = Boolean(on); },
    /** Somebody else leads the people (a lesson): everything waits where it is, and nobody has a duty of ours meanwhile. */
    set away(on) { away = Boolean(on); for (const { a, b } of pairs) a.duty = b.duty = null; }, get away() { return away; },
    /** dt: s; before the people walk. */
    step(dt) {
      if (away) return;
      const n = Math.max(1, Math.ceil(dt / 0.05)), d = Math.min(dt, 0.5) / n;
      for (let i = 0; i < n; i++) {
        for (const P of pairs) { if (P.a.heed || P.b.heed) rest(P, d); else if (P.kind === 'talk') stepTalk(P, d); else stepPass(P, d); }
        for (const A of asides) stepAside(A, d);
        for (const r of rounds) { if (r.homing) { const m = r.homing; if (m.heed || m.duty) r.homing = null; else { home(m, d); if (m.yaw === m.base) r.homing = null; } } stepRound(r, d); }
      }
    },
    /** After the people have walked: what is carried goes along with them. */
    settle() {
      for (const { p, carrying: C } of rounds) {
        const d = C.held;
        if (!C.job && d) Object.assign(d, carriedAt(d, figure(p), p.stride));
        p.hold = d && !C.job ? { both: bothHands(d), hands: carryHands(d, p.stride) } : null;
        p.pace = d ? 0.82 : 1;
      }
      for (const q of things) q.up = rounds.some((r) => r.carrying.held === q); // off the floor, in somebody's hands
    },
  };
}
