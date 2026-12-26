// How a figure moves (pure, deterministic; no three.js, no page). The feet stand still on the floor
// while the body passes over them, so nobody slides: a foot keeps its place in the world from the moment
// it lands until it lifts, whatever speed or turn the rules of the game give the body.
//
//   const rig = createRig(joints);                       // one for every body shape
//   const m = createMotion(rig, { x, y, z, yaw, seed });
//   stepMotion(m, dt, { x, y, z, yaw, pose, look, talk, hands, feet, face });
//   solve(m);  // m.bones: one matrix (16 numbers) for every bone, around the feet of the figure
import { NEUTRAL, POSES } from './poses.js';
import { ONE, about, across, add, aim, chain, clamp, cross, dot, len, mix, mix3, mul, qmul, qx, qy, qz, ramp, reach, slerp, sub, turn, unit, wrap } from './math.js';

export const BONES = ['hips', 'spine', 'chest', 'neck', 'head', 'jaw', 'eyeL', 'eyeR', 'lidL', 'lidR', 'browL', 'browR',
  ...['L', 'R'].flatMap((s) => ['clav', 'upper', 'fore', 'twist', 'hand', 'thumb', 'thumb2', 'fing', 'fing2'].map((b) => b + s)),
  ...['L', 'R'].flatMap((s) => ['thigh', 'shin', 'foot', 'toe'].map((b) => b + s))];
const at = Object.fromEntries(BONES.map((b, i) => [b, i]));
const PARENT = { spine: 'hips', chest: 'spine', neck: 'chest', head: 'neck', jaw: 'head', eyeL: 'head', eyeR: 'head', lidL: 'head', lidR: 'head', browL: 'head', browR: 'head' };
for (const s of ['L', 'R']) Object.assign(PARENT, { ['clav' + s]: 'chest', ['upper' + s]: 'clav' + s, ['fore' + s]: 'upper' + s, ['twist' + s]: 'fore' + s, ['hand' + s]: 'twist' + s, ['thumb' + s]: 'hand' + s, ['thumb2' + s]: 'thumb' + s, ['fing' + s]: 'hand' + s, ['fing2' + s]: 'fing' + s, ['thigh' + s]: 'hips', ['shin' + s]: 'thigh' + s, ['foot' + s]: 'shin' + s, ['toe' + s]: 'foot' + s });

const FORWARD = [0, 0, 1], UP = [0, 1, 0], SIDES = [['L', 1], ['R', -1]]; // the left side is +x, the figure looks to +z
export const HEEL = 0.062; // from the ankle back to the edge of the heel, m

/** Along the knuckles to the forefinger in the rest position of the mesh (measured on it); fingers close around it. */
const KNUCKLES = (sg) => [-0.39 * sg, 0.41, 0.82];

/** Lengths and rest directions of one body. joints: 3 numbers for every bone, metres. */
export function createRig(joints) {
  const J = BONES.map((_, i) => [joints[i * 3], joints[i * 3 + 1], joints[i * 3 + 2]]), of = (b) => J[at[b]];
  const span = (a, b) => len(sub(of(b), of(a)));
  return {
    J, of, height: of('head')[1],
    leg: SIDES.map(([s]) => ({ up: span('thigh' + s, 'shin' + s), low: span('shin' + s, 'foot' + s), d1: unit(sub(of('shin' + s), of('thigh' + s))), d2: unit(sub(of('foot' + s), of('shin' + s))), ankle: of('foot' + s)[1], ball: sub(of('toe' + s), of('foot' + s)) })),
    arm: SIDES.map(([s, sg]) => ({ up: span('upper' + s, 'fore' + s), low: span('fore' + s, 'hand' + s), d1: unit(sub(of('fore' + s), of('upper' + s))), d2: unit(sub(of('hand' + s), of('fore' + s))), fingers: unit(sub(of('fing' + s), of('hand' + s))), thumb: across(sub(of('fing' + s), of('hand' + s)), KNUCKLES(sg)) })),
    hip: of('thighL')[0],
  };
}

const flat = (p, out = {}, pre = '') => { for (const [k, v] of Object.entries(p)) if (typeof v === 'object') flat(v, out, pre + k + '.'); else out[pre + k] = v; return out; };
export const FLAT = Object.fromEntries(Object.entries(POSES).map(([k, p]) => [k, flat(p)]));

export function createMotion(rig, { x = 0, y = 0, z = 0, yaw = 0, seed = 0, pose = 'idle' } = {}) {
  const m = { rig, seed, t: seed * 7.13, x, y, z, yaw, v: 0, phase: 0, way: yaw, now: { ...(FLAT[pose] || FLAT.idle) }, look: [0, 0], eyes: [0, 0], talk: 0, stoop: 0, lack: [-1, -1], feet: [], bones: new Float32Array(BONES.length * 16), W: BONES.map(() => ONE), P: BONES.map(() => [0, 0, 0]), hands: [0, 0], held: [null, null], drop: 0, steps: 0 };
  m.feet = SIDES.map((_, i) => ({ ...neutral(m, i), air: 0, y, done: true, pitch: 0, from: null }));
  return m;
}
/** Where foot i stands when the body is at rest. */
function neutral(m, i, ahead = 0, wide = m.now.wide) {
  const s = SIDES[i][1], w = m.rig.hip * 0.98 + wide, c = Math.cos(m.yaw), n = Math.sin(m.yaw), a = ahead + (i ? -0.035 : 0.03);
  return { x: m.x + c * s * w + n * a, z: m.z - n * s * w + c * a, yaw: m.yaw + s * 0.10 };
}
const share = (v, limp = 0) => ({ duty: mix(0.62, 0.36, ramp(1.3, 3.6, v)), stride: (0.74 + 0.44 * v) * (1 - 0.22 * limp) }); // part of a stride on the floor, length of two steps

/**
 * want: { x, y, z, yaw, pose, look: [x, y, z] or null, talk, hands: [target, target], feet: the same } in the world.
 * stoop: true lets the body bend towards what the hands take hold of, as far as the arms are too short for it; bend: 0..1,
 * at least so far, for somebody who knows that it goes down to the floor.
 * ground(x, z, y): height of the floor there or null; with it every foot finds its own step of a stair.
 */
export function stepMotion(m, dt, want) {
  if (!(dt > 0)) return;
  const jump = Math.hypot(want.x - m.x, want.z - m.z) > 1.2 || Math.abs(want.y - m.y) > 1.2;
  const dx = want.x - m.x, dz = want.z - m.z, gone = Math.hypot(dx, dz);
  Object.assign(m, { x: want.x, z: want.z, yaw: want.yaw });
  m.t += dt;
  if (jump) { m.y = want.y; m.v = 0; m.feet.forEach((f, i) => Object.assign(f, neutral(m, i), { air: 0, y: m.y, done: true, pitch: 0 })); }
  m.y += (want.y - m.y) * (1 - Math.exp(-14 * dt));
  const v = jump ? 0 : gone / dt;
  m.v += (v - m.v) * (1 - Math.exp(-10 * dt));
  if (gone > 1e-5 && !jump) m.way = Math.atan2(dx, dz);
  const goal = FLAT[want.pose] || FLAT.idle, k = 1 - Math.exp(-dt * (want.quick || 5));
  for (const key in goal) m.now[key] += (goal[key] - m.now[key]) * k;
  // --- what it looks at: the eyes first, the head after them
  let to = [0, 0];
  if (want.look) {
    const e = m.P[at.head], d = [want.look[0] - m.x - e[0], want.look[1] - m.y - (e[1] || m.rig.height) - 0.08, want.look[2] - m.z - e[2]];
    const side = wrap(Math.atan2(d[0], d[2]) - m.yaw);
    if (Math.abs(side) < 2.3) to = [clamp(side, -1.25, 1.25), clamp(-Math.atan2(d[1], Math.hypot(d[0], d[2])), -0.6, 0.7)];
  }
  const kh = 1 - Math.exp(-dt * 4.5), ke = 1 - Math.exp(-dt * 16);
  for (let i = 0; i < 2; i++) { m.look[i] += (to[i] * 0.82 - m.look[i]) * kh; m.eyes[i] += (clamp(to[i] - m.look[i], -0.42, 0.42) - m.eyes[i]) * ke; }
  m.talk += ((want.talk ? 1 : 0) - m.talk) * (1 - Math.exp(-dt * 9));
  SIDES.forEach((_, i) => { const h = want.hands && want.hands[i]; if (h) m.held[i] = h; m.hands[i] += ((h ? 1 : 0) - m.hands[i]) * (1 - Math.exp(-dt * 10)); });
  const lack = want.stoop ? Math.max(-1, ...m.lack.filter((_, i) => want.hands && want.hands[i])) : -1;
  const was = m.stoop;
  m.stoop = lack === -1 ? m.stoop * Math.exp(-dt * 4) : clamp(m.stoop + clamp((lack + 0.02) * 16, -2.2, 2.2) * dt, 0, 1);
  if (want.bend && m.stoop < want.bend) m.stoop = Math.min(want.bend, m.stoop + 2.2 * dt + (was - m.stoop));
  m.fixed = want.feet || null;
  m.ground = want.ground || null;
  m.rest = want.rest || null; // { kind: 'lie' | 'sit', y: height of the hips }
  if (m.fixed || m.rest) { const ahead = m.rest && m.rest.kind === 'sit' ? 0.40 : 0; m.feet.forEach((f, i) => Object.assign(f, neutral(m, i, ahead), { air: 0, y: m.y, done: true, pitch: 0 })); m.phase = 0; return; }
  walk(m, dt, v);
}

const stand = (m, x, z) => { const y = m.ground ? m.ground(x, z, m.y) : null; return y === null || y === undefined || Math.abs(y - m.y) > 0.6 ? m.y : y; };

function walk(m, dt, v) {
  const limp = m.now.limp, { duty, stride } = share(m.v, limp), moving = v > 0.06, front = duty * stride * (0.42 - 0.09 * ramp(1.7, 3.4, m.v)), rear = duty * stride - front, hx = Math.sin(m.way), hz = Math.cos(m.way);
  if (moving && !m.walking) { // the foot that is further back goes first
    const back = m.feet.map((f) => (f.x - m.x) * hx + (f.z - m.z) * hz);
    m.phase = duty + (back[0] <= back[1] ? 0 : 0.5);
    m.feet.forEach((f) => { f.done = false; });
  }
  m.walking = moving;
  if (moving) m.phase = (m.phase + (v * dt) / stride) % 1;
  m.feet.forEach((f, i) => {
    const p = (m.phase + i * (0.5 + 0.05 * limp)) % 1, swing = p >= duty;
    if (moving) {
      if (!swing) f.done = false;
      if (swing && !f.done && !f.air) { f.air = 1e-3; f.from = { x: f.x, y: f.y, z: f.z, yaw: f.yaw, pitch: f.pitch }; }
    } else if (!f.air && !m.feet[1 - i].air) { // standing: a foot that is far from its place is set anew
      const n = neutral(m, i);
      if (Math.hypot(n.x - f.x, n.z - f.z) > 0.13 || Math.abs(wrap(n.yaw - f.yaw)) > 0.55) { f.air = 1e-3; f.from = { x: f.x, y: f.y, z: f.z, yaw: f.yaw, pitch: f.pitch }; }
    }
    if (f.air) {
      f.air = moving && swing ? Math.max(f.air, (p - duty) / (1 - duty)) : f.air + dt / 0.30;
      if (moving && !swing) f.air = 1;
      const n = neutral(m, i), left = moving ? (p < 0.5 ? -p : 1 - p) * stride + front : 0; // where the foot will land: it meets the floor when p comes round to 0
      const to = { x: n.x + hx * left, z: n.z + hz * left, yaw: n.yaw + (i ? 0 : 0.35 * limp) }, k = Math.min(1, f.air), e = k * k * (3 - 2 * k);
      f.x = mix(f.from.x, to.x, e); f.z = mix(f.from.z, to.z, e);
      f.yaw = f.from.yaw + wrap(to.yaw - f.from.yaw) * e;
      const high = (0.045 + 0.045 * m.v) * (i ? 1 : 1 - 0.92 * limp) * (moving ? 1 : 0.7); // the left foot drags
      f.lift = Math.sin(Math.PI * k) * high;
      f.pitch = mix(f.from.pitch, 0, Math.min(1, k * 1.5)) - (moving ? 0.26 * ramp(0.55, 1, k) * Math.min(1, m.v) * (1 - (i ? 0 : limp)) : 0) + (i ? 0 : 0.18 * limp * Math.sin(Math.PI * k));
      f.y = m.ground ? mix(f.from.y, stand(m, to.x, to.z), ramp(0, 0.75, k)) : m.y;
      if (k >= 1) { f.air = 0; f.done = true; f.lift = 0; m.steps += 1; }
    } else {
      const past = -((f.x - m.x) * hx + (f.z - m.z) * hz), u = clamp(past / Math.max(past > 0 ? rear : front, 0.1), -1.3, 1.3), go = Math.min(1, m.v / 0.9);
      const goal = moving ? go * (0.72 * ramp(0.30, 1.05, u) - 0.26 * ramp(-0.55, -1, u)) : 0;
      f.pitch += (goal - f.pitch) * (1 - Math.exp(-dt * (moving ? 40 : 10)));
      f.lift = 0;
      if (!m.ground) f.y = m.y; else if (!moving) f.y += (stand(m, f.x, f.z) - f.y) * (1 - Math.exp(-14 * dt));
    }
  });
}

/** From the state to one matrix for every bone. */
export function solve(m) {
  const { rig, now: n, t } = m, { J } = rig, W = m.W, P = m.P, s = Math.sin, go = Math.min(1, m.v / 1.2), run = ramp(1.9, 3.4, m.v);
  const get = (b) => W[at[b]], rest = (a, b) => sub(J[at[b]], J[at[a]]);
  const put = (b, q) => { const i = at[b], p = PARENT[b]; W[i] = q; if (p) P[i] = add(P[at[p]], turn(W[at[p]], rest(p, b))); return q; };
  const breath = s(t * (1.15 + 0.55 * n.breath)) * 0.012 * Math.sqrt(n.breath), idle = n.sway * (1 - go);
  const wave = 2 * Math.PI * (m.phase + 0.5 * (1 - share(m.v).duty)); // 0: the left foot is in the middle of its way
  const swing = Math.cos(wave), shiver = n.shiver * s(t * 41) * s(t * 13.7) * 0.012, lean = n.lean + 0.05 * go + 0.13 * run + m.stoop * 0.75, curl = n.curl + m.stoop * 0.42, crouch = n.crouch + m.stoop * m.stoop * 0.12;
  const shift = idle * (0.012 * s(t * 0.37 + m.seed) + 0.006 * s(t * 0.83)) + (m.fixed ? 0 : go * -0.018 * s(wave) * (1 - run));
  const yaw = qy(m.yaw), lying = m.rest && m.rest.kind === 'lie';

  // ---- pelvis, as high as the standing legs allow
  const hipYaw = -0.10 * go * swing + n.twist * 0.3, base = chain(yaw, qy(hipYaw), qz(-shift * 1.5 + n.side * 0.3), qx(lean * 0.45));
  const side = turn(yaw, [1, 0, 0]), fwd = turn(yaw, FORWARD);
  let p0 = add(add(mul(side, shift), mul(fwd, -lean * 0.10 - crouch * 0.14)), [0, J[0][1] - crouch - 0.012 - 0.05 * run, 0]), hipsQ = base;
  if (m.rest) {
    p0 = [0, m.rest.y - m.y, 0];
    hipsQ = lying ? chain(yaw, qx(-Math.PI / 2 + 0.08)) : chain(yaw, qx(-0.06));
  }
  const ankles = SIDES.map(([sd], i) => {
    const l = rig.leg[i], f = m.feet[i];
    if (m.fixed) { const q = m.fixed[i], fy = m.fixed.yaw; return { p: [q[0] - m.x, q[1] - m.y + l.ankle, q[2] - m.z], yaw: fy, q: chain(qy(fy), qx(0.12)), toe: ONE, free: true }; }
    const spin = qy(f.yaw), tilt = chain(spin, qx(f.pitch)), g = [f.x - m.x, f.y - m.y + (f.lift || 0), f.z - m.z];
    // the foot rolls over the ball (heel up) or over the heel (toes up)
    const pivot = f.pitch >= 0 ? [l.ball[0], 0.012 - l.ankle, l.ball[2]] : [0, -l.ankle, -HEEL];
    const p = add(add(g, [0, l.ankle, 0]), sub(turn(spin, pivot), turn(tilt, pivot)));
    return { p, yaw: f.yaw, q: tilt, toe: qx(-Math.max(0, f.pitch) * (f.air ? 0.3 : 1)), free: Boolean(f.air), sd };
  });
  if (!m.rest) {
    for (let pass = 0; pass < 2; pass++) {
      ankles.forEach((a, i) => {
        if (a.free && ankles.some((b, j) => !b.free || m.feet[j].air > m.feet[i].air)) return; // a foot in the air follows the body; in flight only the one that lands next counts
        const l = rig.leg[i], hip = add(p0, turn(hipsQ, rest('hips', 'thigh' + SIDES[i][0]))), dx = hip[0] - a.p[0], dz = hip[2] - a.p[2], most = (l.up + l.low) * (a.free ? 0.998 : 0.992);
        const top = a.p[1] + Math.sqrt(Math.max(0.05, most * most - dx * dx - dz * dz));
        if (hip[1] > top) p0 = add(p0, [0, top - hip[1], 0]);
      });
    }
    // smooth: the pelvis neither jumps when a foot lands nor when it lifts
    const want = J[0][1] - p0[1];
    m.drop += (want - m.drop) * (want > m.drop ? 0.55 : 0.16);
    p0[1] = J[0][1] - Math.max(want, m.drop);
  }
  P[0] = p0;
  W[0] = hipsQ;

  // ---- spine and head
  const twist = 0.14 * go * swing + n.twist + m.look[0] * 0.12;
  put('spine', chain(hipsQ, qy(twist * 0.4 - hipYaw * 0.5), qz(n.side * 0.4 + shift), qx(lean * 0.25 + curl * 0.45 + breath * 0.3)));
  const chest = put('chest', chain(get('spine'), qy(twist * 0.6 - hipYaw * 0.5), qz(n.side * 0.4 + shift * 0.8), qx(lean * 0.25 + curl * 0.55 - breath)));
  const nod = 0.045 * m.talk * s(t * 3.1) * s(t * 1.3 + 1), slow = idle * 0.05;
  const headQ = lying ? chain(hipsQ, qx(0.22 + n.pitch * 0.3 - m.look[1] * 0), qy(n.yaw + m.look[0] * 0.8)) : chain(yaw, qy(n.yaw + m.look[0] + slow * s(t * 0.31 + m.seed * 3)), qx(n.pitch + m.look[1] * 0.9 + nod + slow * 0.5 * s(t * 0.47 + 2) + 0.02 * go * Math.cos(wave * 2)), qz(n.roll + shiver + slow * 0.6 * s(t * 0.23)));
  put('neck', slerp(chest, headQ, 0.5));
  put('head', headQ);
  // ---- face
  const beat = t * 0.27 + m.seed, blink = Math.max(0, 1 - Math.abs(((beat % 1) - 0.5) * 3.7) / 0.085), wink = Math.max(0, 1 - Math.abs((((t * 0.113 + m.seed * 1.7) % 1) - 0.4) * 8.8) / 0.085);
  const lid = clamp(n.lid + Math.max(blink, wink) * (n.shiver < 0.5 ? 1 : 0.6) + m.eyes[1] * 0.3, -0.3, 1), dart = 0.035 * s(Math.floor(t * 1.7 + m.seed * 5) * 12.9);
  const mouth = clamp(n.jaw + m.talk * (0.16 + 0.16 * s(t * 19 + s(t * 5)) * s(t * 7.3)) + 0.02 * (n.breath > 2 ? 1 + s(t * 2.8) : 0), 0, 0.6);
  put('jaw', chain(headQ, qx(mouth * 0.42 - 0.035))); // at rest the lips are closed
  for (const [sd] of SIDES) {
    put('eye' + sd, chain(headQ, qy(m.eyes[0] + dart), qx(m.eyes[1])));
    put('lid' + sd, chain(headQ, qx(lid * 0.62)));
    put('brow' + sd, chain(headQ, qx(-n.brow * 0.05)));
  }
  // ---- arms
  SIDES.forEach(([sd, sg], i) => {
    const l = rig.arm[i], key = i ? 'right.' : 'left.', a = (k) => n[key + k];
    const move = go * n.swingArms * (i ? 1 : -1) * swing * mix(0.34, 0.62, run), noise = idle * 0.025 * s(t * 0.6 + i * 2 + m.seed), talk = n.gesture * (0.35 + 0.65 * m.talk);
    const wavy = talk * (0.22 * s(t * 1.9 + i * 1.3) * s(t * 0.7 + i) + 0.08 * s(t * 4.3 + i));
    put('clav' + sd, chain(chest, qz(sg * (n.shrug + breath * 0.9 + 0.02 * go)), qy(sg * -move * 0.12)));
    put('upper' + sd, ONE);
    const from = P[at['upper' + sd]], w = m.hands[i] * m.hands[i] * (3 - 2 * m.hands[i]);
    const sw = a('swing') + move + noise + wavy, ou = a('out') + 0.04 * go + talk * 0.05 * s(t * 1.1 + i), roll = a('roll'), el = Math.max(0.04, a('elbow') + (go * 0.12 + run * 0.95) * n.swingArms + Math.max(0, move) * 0.5 + wavy * 1.2 + shiver * 4);
    let d1 = turn(chest, [sg * s(ou), -Math.cos(ou) * Math.cos(sw), Math.cos(ou) * s(sw)]), bend = across(d1, turn(chest, turn(about([0, -1, 0], sg * roll), FORWARD)));
    let d2 = add(mul(d1, Math.cos(el)), mul(bend, s(el))), palm = a('palm') * sg;
    if (w > 0.001 && m.held[i]) { // the hand goes to a place in the world
      const h = m.held[i], to = [h.at[0] - m.x - from[0], h.at[1] - m.y - from[1], h.at[2] - m.z - from[2]];
      const hint = add(add([0, -1, 0], mul(side, sg * 0.55)), mul(fwd, -0.25)), r = reach(to, l.up, l.low, hint);
      m.lack[i] = to[1] < 0.05 ? len(to) - (l.up + l.low) * 0.99 : -1; // above zero: the arm is too short, and bending down helps
      d1 = unit(mix3(d1, r.first, w));
      d2 = unit(mix3(d2, r.second, w));
      bend = across(d1, add(d2, mul(bend, 1e-3)));
      palm = mix(palm, 0, w);
    }
    const upper = aim(l.d1, FORWARD, d1, bend), bend2 = across(d2, sub(bend, mul(d1, 0.6 * dot(bend, d2) + 0.02)));
    W[at['upper' + sd]] = upper;
    const fore = put('fore' + sd, aim(l.d2, FORWARD, d2, bend2));
    let hand = chain(about(d2, palm), fore);
    const across_ = turn(hand, [0, 0, 1]);
    hand = chain(about(across_, -sg * (a('wrist') + 0.08)), hand);
    if (w > 0.001 && m.held[i] && m.held[i].dir) hand = slerp(hand, aim(l.fingers, l.thumb, m.held[i].dir, m.held[i].thumb), w);
    put('twist' + sd, chain(about(d2, palm * 0.5), fore));
    put('hand' + sd, hand);
    const grip = clamp(mix(a('grip'), m.held[i] && m.held[i].grip !== undefined ? m.held[i].grip : a('grip'), w) + idle * 0.03 * s(t * 0.9 + i * 3), -0.2, 1);
    const f1 = put('fing' + sd, chain(hand, about(l.thumb, -sg * grip * 1.35)));
    put('fing2' + sd, chain(f1, about(l.thumb, -sg * grip * 1.6)));
    const th = put('thumb' + sd, chain(hand, about(unit([0.2 * sg, -0.75, 0.6]), sg * grip * 0.55)));
    put('thumb2' + sd, chain(th, about(unit([0.2 * sg, -0.75, 0.6]), sg * grip * 0.6)));
  });
  // ---- legs
  SIDES.forEach(([sd, sg], i) => {
    const l = rig.leg[i], a = ankles[i];
    put('thigh' + sd, ONE);
    if (m.rest) {
      const bent = lying ? [0.10 + 0.25 * i, 0.20 + 0.45 * i] : [1.45, 1.5], th = chain(hipsQ, qz(sg * (lying ? 0.03 : -0.04)), qx(-bent[0]));
      W[at['thigh' + sd]] = th;
      const sh = put('shin' + sd, chain(th, qx(bent[1])));
      put('toe' + sd, put('foot' + sd, chain(sh, qx(lying ? 0.45 : 0.06))));
      return;
    }
    const v = sub(a.p, P[at['thigh' + sd]]), fy = m.yaw + wrap(a.yaw - m.yaw) * 0.6 + sg * crouch * 0.5, knee = [s(fy), 0.12, Math.cos(fy)];
    const r = reach(v, l.up, l.low, knee);
    W[at['thigh' + sd]] = aim(l.d1, FORWARD, r.first, knee);
    put('shin' + sd, aim(l.d2, FORWARD, r.second, knee));
    put('foot' + sd, a.q);
    put('toe' + sd, chain(a.q, a.toe));
  });
  // ---- matrices: move the rest place to the origin, turn, move to the new place
  const M = m.bones;
  for (let i = 0; i < BONES.length; i++) {
    const [x, y, z, w] = W[i], j = J[i], p = P[i], o = i * 16;
    const m0 = 1 - 2 * (y * y + z * z), m1 = 2 * (x * y + z * w), m2 = 2 * (x * z - y * w), m4 = 2 * (x * y - z * w), m5 = 1 - 2 * (x * x + z * z), m6 = 2 * (y * z + x * w), m8 = 2 * (x * z + y * w), m9 = 2 * (y * z - x * w), m10 = 1 - 2 * (x * x + y * y);
    M[o] = m0; M[o + 1] = m1; M[o + 2] = m2; M[o + 3] = 0;
    M[o + 4] = m4; M[o + 5] = m5; M[o + 6] = m6; M[o + 7] = 0;
    M[o + 8] = m8; M[o + 9] = m9; M[o + 10] = m10; M[o + 11] = 0;
    M[o + 12] = p[0] - (m0 * j[0] + m4 * j[1] + m8 * j[2]); M[o + 13] = p[1] - (m1 * j[0] + m5 * j[1] + m9 * j[2]); M[o + 14] = p[2] - (m2 * j[0] + m6 * j[1] + m10 * j[2]); M[o + 15] = 1;
  }
  return m;
}
/** Place of a bone after solve(), in the world. */
export const placeOf = (m, bone) => add([m.x, m.y, m.z], m.P[at[bone]]);
export { UP, cross, qmul };
