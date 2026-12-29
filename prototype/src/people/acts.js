// What a worker does at a moment (pure): from the kind of work and the time to a pose, to places for the hands
// and to something to look at. The figures only play it; nothing here touches a machine or the simulation.
// ILLUSTRATIVE (Class C): movements for a believable picture, no work instruction and no standard hand signal.
import { across, add, clamp, cross, len, mul, sub, unit } from './math.js';

/** The side of the hand that holds: right 1, left 0; f: from the wrist to the fingers, t: to the thumb. */
export const palm = (i, f, t) => (i ? cross(t, f) : cross(f, t));
/** Wrist for a hand around a bar at `bar` (middle of the grip); the bar runs along the thumb. */
export function holding(i, bar, fingers, thumb, grip = 1, gap = 0.03) {
  const dir = unit(fingers), side = across(dir, thumb);
  return { at: sub(sub(bar, mul(dir, 0.085)), mul(palm(i, dir, side), gap)), dir, thumb: side, grip };
}
/** Where a hand goes that reaches for something: not further than the arm is long. */
export function reaching(shoulder, at, far = 0.5) {
  const d = sub(at, shoulder), l = len(d), u = unit(d);
  return { at: add(shoulder, mul(u, Math.min(far, Math.max(0.2, l - 0.1)))), dir: u, thumb: [0, 1, 0], grip: 0.25 };
}
/** Heading that follows a wish without haste; a person turns, a figure on a plate would jump. */
export function turnTo(yaw, want, dt, rate = 2.6) { const d = Math.atan2(Math.sin(want - yaw), Math.cos(want - yaw)); return yaw + clamp(d * (1 - Math.exp(-dt * 5)), -rate * dt, rate * dt); }

const { sin, cos, PI } = Math;
/** Which part of a round of works is on: [[seconds, name], ...] -> { name, k: 0..1 in it, n: which round }. */
export function partOf(t, parts) {
  const all = parts.reduce((s, p) => s + p[0], 0), n = Math.floor(t / all);
  let u = t - n * all;
  for (const [s, name] of parts) { if (u < s) return { name, k: u / s, n }; u -= s; }
  return { name: parts[0][1], k: 0, n };
}
/** 0 → 1 → 0 with rests at both ends. */
const press = (u) => { const w = (u % 1 + 1) % 1; return w < 0.3 ? 0 : w < 0.45 ? (w - 0.3) / 0.15 : w < 0.7 ? 1 : w < 0.85 ? 1 - (w - 0.7) / 0.15 : 0; };
const smooth = (k) => k * k * (3 - 2 * k);
const FWD = [0, 0, 1], UP = [0, 1, 0], LEFT = [1, 0, 0], RIGHT = [-1, 0, 0];

// Places from the person: x to the left hand, y up, z ahead, for somebody 1.8 m tall. t: seconds, s: own number.
// seat: height of what somebody sits on.
export const ACTS = {
  idle(t, s) {
    const p = partOf(t + s * 11, [[13, 'idle'], [9, 'hips'], [7, 'idle'], [11, 'wait']]);
    return { pose: p.name, look: [2.2 * sin(Math.floor(t / 4.3 + s) * 2.4), 1.5, 4] };
  },
  wait(t, s) { const p = partOf(t + s * 9, [[17, 'wait'], [6, 'idle']]); return { pose: p.name, look: [2 * sin(Math.floor(t / 5.1 + s) * 1.9), 1.5, 4] }; },
  // heavy things low at the rotary table: take, lift, set, step back and look
  slips(t, s) {
    const p = partOf(t + s * 7, [[16, 'pull'], [7, 'rest']]);
    if (p.name === 'rest') return { pose: 'hips', look: [0, 5.5, 2.5] };
    const h = 0.13 * smooth(press(p.k * 3)), hand = (i) => holding(i, [i ? -0.16 : 0.16, 0.77 + h, 0.50 - h * 0.35], [0, -0.75, 0.65], i ? LEFT : RIGHT, 0.95);
    return { pose: 'bend', hands: [hand(0), hand(1)], look: [0, 0.6, 0.8], moves: true };
  },
  // a spanner on a nut: the right hand swings it, the left one leans on the machine
  wrench(t, s) {
    const p = partOf(t + s * 5, [[15, 'turn'], [5, 'look']]), nut = [0.02, 1.05, 0.49];
    const a = p.name === 'turn' ? -0.30 + 0.75 * smooth(press(p.k * 6)) : -0.25, d = [-cos(a), sin(a), -0.12], bar = add(nut, mul(unit(d), 0.24));
    return { pose: 'work', hands: [holding(0, [0.24, 1.12, 0.50], [0, 0.2, 1], RIGHT, 0.35), holding(1, bar, [0, -0.3, 0.95], mul(d, -1), 1)], look: p.name === 'turn' ? nut : [0.4, 1.35, 1.0], tools: ['wrench'], moves: p.name === 'turn' };
  },
  // buttons and terminals of a panel, one after the other
  panel(t, s) {
    const u = t / 2.4 + s * 3, n = Math.floor(u), k = press(u - n), at = [-0.16 + 0.13 * ((n * 7) % 4) / 1.5, 1.22 + 0.09 * ((n * 5) % 3), 0.46 + 0.05 * k];
    return { pose: 'work', hands: [null, { at: add(at, [-0.02, -0.03, -0.17]), dir: unit([0.10, 0.10, 1]), thumb: [0.6, 0.8, 0], grip: 0.3 }], look: at, moves: true };
  },
  // sits at a desk of a control room and types
  desk(t, s) {
    const types = press(t / 11 + s) < 0.7, q = (i) => ({ at: [(i ? -0.12 : 0.12) + 0.025 * sin(t * 0.9 + i * 2 + s), 0.835 + (types ? 0.007 * sin(t * 11 + i * 1.7) : 0), 0.43], dir: unit([i ? 0.15 : -0.15, -0.16, 1]), thumb: i ? LEFT : RIGHT, grip: 0.3 });
    return { pose: 'sit', seat: 0.51, hands: [q(0), q(1)], look: press(t / 6 + s) > 0.4 ? [0.05, 0.85, 0.7] : [0.3 * sin(Math.floor(t / 8 + s) * 3.1), 1.12, 1.0], moves: types };
  },
  // a clipboard in the left hand, a pen in the right one
  note(t, s) {
    const p = partOf(t + s * 13, [[9, 'write'], [6, 'look']]), pen = p.name === 'write';
    const f = unit([-0.55, 0.32, 0.78]), left = { at: [0.19, 1.11, 0.20], dir: f, thumb: across(f, [0.8, 0.25, 0.55]), grip: 0.42 };
    const r = pen ? { at: [-0.055 + 0.02 * sin(t * 0.7) + 0.004 * sin(t * 15), 1.285 + 0.004 * sin(t * 19), 0.225], dir: unit([0.42, -0.42, 0.5]), thumb: unit([0.5, 0.75, -0.1]), grip: 0.72 } : { at: [-0.17, 1.10, 0.27], dir: unit([0.4, 0.1, 0.9]), thumb: UP, grip: 0.7 };
    return { pose: 'note', hands: [left, r], look: pen ? [0.02, 1.2, 0.33] : [1.6 * sin(Math.floor(t / 7 + s) * 2.1), 1.7, 4], tools: ['board', 'pen'], moves: pen };
  },
  // leads a crane with the arm (no standard signal)
  signal(t, s) {
    const p = partOf(t + s * 5, [[10, 'turn'], [5, 'wait']]), a = t * 3.4;
    if (p.name === 'wait') return { pose: 'guide', look: [0.6, 6, 7] };
    return { pose: 'guide', hands: [null, { at: [-0.31 + 0.07 * cos(a), 1.84, 0.17 + 0.07 * sin(a)], dir: unit([0.12 * cos(a), 1, 0.12 * sin(a)]), thumb: LEFT, grip: 0.55 }], look: [0.6, 6, 7], moves: true };
  },
  // a hand torch along a seam
  weld(t, s) {
    const x = 0.11 * sin(t * 0.21 + s), on = press(t / 13 + s) > 0.02 || (t / 13 + s) % 1 > 0.7;
    return { pose: 'work', hands: [holding(0, [0.20, 0.99, 0.42], [-0.2, -0.3, 0.9], RIGHT, 0.6), holding(1, [-0.09 + x, 1.06, 0.40], [0.5, -0.45, 0.75], unit([0.35, -0.6, 0.72]), 0.9)], look: [0, 0.95, 0.6], tools: ['torch', ...(on ? ['spark'] : [])], moves: true };
  },
  // speaks into a hand radio now and then
  radio(t, s) {
    const p = partOf(t + s * 6, [[8, 'speak'], [6, 'listen'], [12, 'low']]);
    if (p.name === 'low') return { pose: 'idle', look: [2 * sin(Math.floor(t / 4.7 + s) * 1.7), 1.5, 5], tools: ['radio'] };
    const y = p.name === 'speak' ? 0 : 0.035;
    return { pose: 'idle', hands: [null, holding(1, [-0.075, 1.515 + y, 0.17], [0.5, 0.1, -0.35], UP, 0.8)], look: [1.2, 1.7, 5], talk: p.name === 'speak', tools: ['radio'], moves: true };
  },
  // looks something over and points at it
  inspect(t, s) {
    const p = partOf(t + s * 8, [[7, 'squat'], [6, 'point'], [6, 'hips']]);
    if (p.name === 'squat') return { pose: 'squat', look: [0.3 * sin(t * 0.7), 0.5, 1.0] };
    if (p.name === 'hips') return { pose: 'hips', look: [0.5, 1.2, 2] };
    return { pose: 'idle', hands: [null, { at: [-0.22, 1.28, 0.42], dir: unit([0.1, 0.02, 1]), thumb: unit([0.5, 0.85, 0]), grip: 0.45 }], look: [0, 1.25, 2], moves: true };
  },
  // sits on the bench of the lifeboat, the hands on the knees
  aboard(t, s) {
    const q = (i) => ({ at: [i ? -0.15 : 0.15, 0.63, 0.36], dir: unit([i ? 0.08 : -0.08, -0.22, 1]), thumb: i ? LEFT : RIGHT, grip: 0.35 });
    return { pose: 'sit', seat: 0.445, hands: [q(0), q(1)], look: [0.9 * sin(Math.floor(t / 3.7 + s) * 2.3), 1.15, 1.6] };
  },
  walk() { return { pose: 'idle' }; },
};
/** Spoken to by the player (./heed.js): what is in the hands stays there, the work rests. */
function heeding(p, t, s) {
  const { kind, speaks } = p.heed, own = p.act && ACTS[p.act] ? ACTS[p.act](t, s) : {}, tools = (own.tools || []).filter((n) => n !== 'spark');
  if (own.seat) return { ...own, talk: speaks };
  if (kind === 'check') return { pose: 'squat', look: [0.12 * sin(t * 1.7), 0.18, 0.8], tools };
  return { pose: kind === 'face' && speaks ? 'talk' : 'idle', look: [0, 1.55, 1.6], talk: speaks, tools, moves: speaks };
}

/** What ./company.js wants of somebody right now: local places as above, or places where the person stands (there). */
function together(p, t, s) {
  const d = p.duty, own = p.act && ACTS[p.act] ? ACTS[p.act](t, s) : {}, tools = (own.tools || []).filter((n) => n !== 'spark');
  if (d.kind === 'talk') {
    const nod = d.hears && (t * 0.31 + s) % 1 < 0.2 ? 0.16 * Math.max(0, sin(t * 7.5)) : 0, look = [d.look[0], d.look[1] - nod, d.look[2]];
    if (own.seat) return { there: { look }, act: { ...own, talk: d.speaks, look: null } };
    return { there: { look }, act: { pose: d.speaks ? 'talk' : tools.length ? 'idle' : s % 1 < 0.5 ? 'wait' : 'hips', talk: d.speaks, tools, moves: d.speaks } };
  }
  if (d.kind === 'act') return { there: {}, act: (ACTS[d.name] || ACTS.idle)(d.t, 0) };
  if (d.kind === 'watch') return { there: { look: d.look }, act: { pose: s % 1 < 0.5 ? 'hips' : 'wait' } };
  if (d.kind === 'pass' || d.kind === 'lift') return { there: { look: d.look, hands: d.hands || null }, act: { pose: d.pose || (d.speaks ? 'talk' : 'idle'), talk: d.speaks, tools: d.tools || [], slip: d.slip || 0, bend: d.bend || 0, stoop: d.kind === 'lift', moves: true } };
  return { there: {}, act: { pose: 'idle' } };
}

/** What the older words for a figure mean here; a lesson that leads somebody uses them. */
export const ACT_OF = { idle: 'idle', work: 'inspect', signal: 'signal', note: 'note', walk: 'walk' };
export const TOOLS = { wrench: 'handR', board: 'handL', pen: 'handR', torch: 'handR', spark: 'handR', radio: 'handR' };

/** Turns what an act says from the person into the place where the person stands. at: [x, y, z]; size: height of the person / 1.8. */
export function placed(act, at, yaw, size = 1) {
  const c = cos(yaw), n = sin(yaw), turn = (v) => [v[0] * c + v[2] * n, v[1], -v[0] * n + v[2] * c], put = (v) => add(at, turn(mul(v, size)));
  return { ...act, look: act.look ? put(act.look) : null, hands: act.hands ? act.hands.map((h) => h && { ...h, at: put(h.at), dir: turn(h.dir), thumb: turn(h.thumb) }) : null };
}
/**
 * p: figure of ../scene/crew.js { act, home, anim, go }, t: seconds, seed; eye: place of the player's eyes or null.
 * Somebody who stands near and is not busy looks at the player; who works glances over now and then.
 */
export function actOf(p, t, seed, at, yaw, eye = null, size = 1) {
  const load = p.hold && !(p.duty && p.duty.kind === 'lift') ? p.hold : null, held = (a) => (load ? { ...a, pose: load.both ? 'loadBoth' : 'load', hands: load.hands } : a); // the box stays in the hands, whatever else there is
  if (p.duty && !p.heed) {
    const { act, there } = together(p, t, seed), mine = placed(held(act), at, yaw, size);
    return { ...mine, look: there.look || mine.look, hands: load ? mine.hands : there.hands || mine.hands };
  }
  const walks = p.route ? p.go > 0.06 : p.anim === 'walk', name = walks ? 'walk' : p.anim === p.home && p.act ? p.act : ACT_OF[p.anim] || 'idle';
  const act = placed(held(p.heed ? heeding(p, t, seed) : (ACTS[name] || ACTS.idle)(t, seed)), at, yaw, size);
  if (!eye) return act;
  if (p.heed) return p.heed.kind === 'face' ? { ...act, look: eye } : act;
  const d = [eye[0] - at[0], eye[1] - at[1], eye[2] - at[2]], far = Math.hypot(d[0], d[2]), side = Math.abs(Math.atan2(Math.sin(Math.atan2(d[0], d[2]) - yaw), Math.cos(Math.atan2(d[0], d[2]) - yaw)));
  if (Math.abs(d[1]) < 2.6 && far < 4.5 && side < 1.7 && (!act.moves || (t * 0.13 + seed) % 1 < 0.28)) return { ...act, look: eye };
  return act;
}
