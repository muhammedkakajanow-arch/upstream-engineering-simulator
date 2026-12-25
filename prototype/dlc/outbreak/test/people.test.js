// The figures (ROADMAP D3.2): who they are, how they walk, what they do. The pictures are looked at in the
// browser; here is what can be counted.
import { statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { EPISODE as EP } from '../content/incident/episode1.js';
import LOOKS from '../content/incident/looks.json';
import { OWN, limbs, makeLadder } from '../host.js';
import { actOf, actOfPerson, actOfThreat, climbing, lampHand, reaching, turnTo } from '../people/acting.js';
import { len, sub, unit } from '../people/math.js';
import { partsOf, readPeople, shapeOf } from '../people/model.js';
import { unpacked } from './files.js';
import { BONES, FLAT, createMotion, createRig, placeOf, solve, stepMotion } from '../people/motion.js';

const FILE = readPeople(unpacked('people.bin'));
const DT = 1 / 60, rigs = new Map(), rigOf = (id) => { if (!rigs.has(id)) rigs.set(id, createRig(FILE.jointsOf(id))); return rigs.get(id); };
const all = (m) => { solve(m); return Array.from(m.bones); };
/** Walks a figure along way(t) => { x, z, yaw } and calls see(m, t) after every step. */
function walk(id, way, seconds, see = () => {}, more = {}) {
  const m = createMotion(rigOf(id), { ...way(0), y: 0, seed: 0.4, pose: more.pose });
  for (let i = 1; i <= seconds * 60; i++) { stepMotion(m, DT, { y: 0, pose: 'idle', ...way(i * DT), ...more }); see(m, i * DT); }
  return m;
}
const straight = (v) => (t) => ({ x: 0, z: v * t, yaw: 0 }), round = (v, r) => (t) => ({ x: r * (1 - Math.cos((v * t) / r)), z: r * Math.sin((v * t) / r), yaw: (v * t) / r });

describe('who they are', () => {
  it('everybody of the 22 and the player has a face, a body and clothes of their own', () => {
    const ids = [...EP.crew.map((c) => c.id), 'player'];
    expect(ids).toHaveLength(23);
    expect([...LOOKS.map((l) => l.id)].sort()).toEqual([...ids].sort());
    const seen = new Set();
    for (const id of ids) {
      const look = LOOKS.find((l) => l.id === id), shape = shapeOf(FILE, id);
      expect(shape.every(Number.isFinite), id).toBe(true);
      expect(partsOf(look)).toEqual(expect.arrayContaining(['head', 'eyes', 'suit', 'hands', 'boots']));
      seen.add(JSON.stringify([look.suit, look.skin, look.hair, look.gear, look.beard, FILE.people.find((p) => p.id === id).mix]));
      let top = 0;
      for (const [name, first, count] of FILE.parts) if (name === 'head') for (let i = first; i < first + count; i++) top = Math.max(top, shape[i * 3 + 1]);
      expect(top, id).toBeGreaterThan(1.52);
      expect(top, id).toBeLessThan(2.0);
    }
    expect(seen.size).toBe(23);
  });
  it('the sizes in the plan of the loading are those of the files', () => {
    for (const f of Object.values(OWN)) expect([f.id, statSync(new URL('../assets/' + f.id, import.meta.url)).size]).toEqual([f.id, f.bytes]);
  });
  it('whom the episode shows has a look, and every pose it names exists', () => {
    for (const p of EP.people) for (const k of [p.pose, p.talk, p.hear, p.near && p.near.pose, ...Object.values(p.nodes || {})].filter(Boolean)) expect(FLAT, p.id + ' ' + k).toHaveProperty(k);
    for (const p of EP.people) for (const n of Object.keys(p.nodes || {})) expect(EP.talks[p.id].nodes, p.id + ' ' + n).toHaveProperty(n);
    for (const [id, m] of Object.entries(EP.movers)) {
      const modes = Object.values(m.modes), poses = [m.talk, m.hear, ...Object.values(m.nodes || {}), ...modes.flatMap((x) => [x.pose, x.ward, x.scared, x.alone && x.alone.pose, ...(x.round || []).map((r) => r.pose)])];
      for (const k of poses.filter(Boolean)) expect(FLAT, id + ' ' + k).toHaveProperty(k);
      for (const n of Object.keys(m.nodes || {})) expect(EP.talks[id].nodes, id + ' ' + n).toHaveProperty(n);
      for (const x of modes) for (const to of [x.then, x.left].filter(Boolean)) expect(m.modes, id + ' ' + to).toHaveProperty(to);
      expect(LOOKS.some((l) => l.id === id)).toBe(true);
    }
    expect(LOOKS.some((l) => l.id === EP.threat.figure)).toBe(true);
  });
});

describe('how they move', () => {
  it('a foot on the floor stays where it is, at every speed and in a curve', () => {
    for (const [id, way] of [['rand', straight(0.5)], ['saar', straight(1.3)], ['vild', straight(1.9)], ['player', straight(3.6)], ['kool', round(1.3, 1.2)], ['thiel', round(1.25, 3)]]) {
      const last = [null, null];
      let slid = 0, steps = 0;
      walk(id, way, 6, (m) => m.feet.forEach((f, i) => {
        if (!f.air && last[i]) slid = Math.max(slid, Math.hypot(f.x - last[i][0], f.z - last[i][1]));
        if (f.air && last[i]) steps++;
        last[i] = f.air ? null : [f.x, f.z];
      }));
      expect([id, slid]).toEqual([id, 0]);
      expect(steps, id).toBeGreaterThan(4);
    }
  });
  it('the legs carry the body: it neither floats nor sinks, and the feet reach the floor', () => {
    for (const v of [0, 0.6, 1.3, 1.9, 2.8, 3.6]) {
      let low = 9, high = 0, off = 0;
      walk('player', straight(v), 5, (m, t) => {
        if (t < 1) return;
        solve(m);
        const hips = placeOf(m, 'hips')[1];
        low = Math.min(low, hips);
        high = Math.max(high, hips);
        m.feet.forEach((f, i) => { if (!f.air && Math.abs(f.pitch) < 0.02) { const a = placeOf(m, i ? 'footR' : 'footL'); off = Math.max(off, Math.hypot(a[0] - f.x, a[2] - f.z), Math.abs(a[1] - rigOf('player').leg[i].ankle)); } });
      });
      expect([v, high - low < 0.1, low > rigOf('player').J[0][1] - 0.2]).toEqual([v, true, true]);
      expect(off, 'speed ' + v).toBeLessThan(0.03);
    }
  });
  it('all bones stay finite in every pose, and a change of pose is no jump', () => {
    for (const pose of Object.keys(FLAT)) {
      const m = createMotion(rigOf('novy'), { x: 0, y: 0, z: 0, yaw: 0.3, seed: 1 });
      for (let i = 0; i < 20; i++) stepMotion(m, DT, { x: 0, y: 0, z: 0, yaw: 0.3, pose: 'idle' });
      let before = all(m), jump = 0;
      for (let i = 0; i < 90; i++) {
        stepMotion(m, DT, { x: 0, y: 0, z: 0, yaw: 0.3, pose });
        const now = all(m);
        for (let k = 0; k < now.length; k++) jump = Math.max(jump, Math.abs(now[k] - before[k]));
        before = now;
      }
      expect([pose, before.every(Number.isFinite), jump < 0.28]).toEqual([pose, true, true]);
    }
  });
  it('the same steps give the same movement; two people never move alike', () => {
    const a = walk('rand', straight(1.1), 3), b = walk('rand', straight(1.1), 3);
    expect(all(a)).toEqual(all(b));
    const still = (seed) => { const m = createMotion(rigOf('rand'), { x: 0, y: 0, z: 0, yaw: 0, seed }); for (let i = 0; i < 200; i++) stepMotion(m, DT, { x: 0, y: 0, z: 0, yaw: 0 }); return all(m); };
    expect(still(0.3)).not.toEqual(still(1.1));
  });
  it('a hand goes where it is asked to, if the arm is long enough', () => {
    const m = createMotion(rigOf('player'), { x: 1, y: 0, z: 2, yaw: 0.4, seed: 0 }), at = [1 + Math.sin(0.4) * 0.4, 1.2, 2 + Math.cos(0.4) * 0.4], fingers = unit([Math.sin(0.4), 0.3, Math.cos(0.4)]);
    for (let i = 0; i < 90; i++) stepMotion(m, DT, { x: 1, y: 0, z: 2, yaw: 0.4, hands: [{ at, dir: fingers, thumb: [0, 1, 0] }, null] });
    solve(m);
    expect(len(sub(placeOf(m, 'handL'), at))).toBeLessThan(0.02);
    expect(len(sub(unit(sub(placeOf(m, 'fingL'), placeOf(m, 'handL'))), fingers))).toBeLessThan(0.05);
  });
});

describe('on a ladder', () => {
  it('hands close around the rungs and feet stand on them, all the way up', () => {
    const l = makeLadder(EP.ladders.find((x) => x.id === 'l-tower')), out = [l.out[0], 0, l.out[1]], yaw = Math.atan2(-out[0], -out[2]), rig = rigOf('player');
    for (let s = 0.4; s < l.rise - 0.4; s += 0.21) {
      const c = { ladder: l, s, rungs: 0 }, pose = limbs(c), want = climbing(pose, l, 1, (p) => p), at = { x: l.foot[0] + out[0] * 0.44 + want.lean[0], y: l.foot[1] + s, z: l.foot[2] + out[2] * 0.44 + want.lean[2] };
      const m = createMotion(rig, { ...at, yaw, seed: 0 });
      for (let i = 0; i < 40; i++) stepMotion(m, DT, { ...at, yaw, hands: want.hands, feet: want.feet });
      solve(m);
      pose.hands.forEach((h, i) => { const w = placeOf(m, i ? 'handR' : 'handL'); expect(len(sub(w, h.at)), 'hand at ' + s).toBeLessThan(0.135); });
      pose.feet.forEach((f, i) => { const a = placeOf(m, i ? 'footR' : 'footL'), sole = [a[0], a[1] - rig.leg[i].ankle, a[2]]; expect(len(sub(sole, f.at)), 'foot at ' + s).toBeLessThan(0.11); });
      const head = placeOf(m, 'head');
      expect((head[0] - l.foot[0]) * out[0] + (head[2] - l.foot[2]) * out[2]).toBeGreaterThan(0.18); // not through the ladder
    }
  });
});

describe('what they do', () => {
  const of = (id, n = 0) => EP.people.filter((p) => p.id === id)[n];
  it('somebody spoken to turns to the player, looks and speaks when it is their line', () => {
    const f = EP.movers.saar, eye = [f.at[0] + 1, 8.7, f.at[2] + 1], p = { at: f.at, yaw: f.yaw, pose: 'work' }, act = (now) => actOfPerson('saar', f, p, now);
    expect(act({ eye: [f.at[0], 8.7, f.at[2] + 9] })).toMatchObject({ pose: 'work', look: null, talk: false, yaw: f.yaw });
    const says = act({ eye, talk: { id: 'saar', node: 'x', by: 'saar' } }), hears = act({ eye, talk: { id: 'saar', node: 'x', by: 'self' } });
    expect(says).toMatchObject({ pose: 'talk', talk: true, look: eye });
    expect(says.yaw).toBeCloseTo(Math.PI / 4);
    expect(hears).toMatchObject({ pose: 'wait', talk: false, look: eye });
  });
  it('the electrician shows the sewn hand, and nobody looks through a wall', () => {
    const r = of('rand'), eye = [r.at[0], 8.7, r.at[2] + 2];
    for (const node of Object.keys(r.nodes)) expect(actOf(r, { eye, talk: { id: 'rand', node, by: 'rand' } }).pose).toBe('show');
    expect(actOf(of('rand', 1), { eye }).look).toBe(null);
  });
  it('the one in the corridor has a bearing for everything it can do and sees nobody who hides', () => {
    for (const mode of ['patrol', 'listen', 'search', 'chase', 'lost']) expect(FLAT).toHaveProperty(actOfThreat({ mode, x: 0, z: 0, yaw: 0, alert: 0 }).pose);
    const t = { mode: 'chase', x: 0, z: 0, yaw: 0, alert: 1 };
    expect(actOfThreat(t, { eye: [0, 8.7, 3] }).look).toEqual([0, 8.7, 3]);
    expect(actOfThreat(t, { eye: null }).look).toBe(null);
    expect(actOfThreat(t, { handle: [0, 8, 1] }).hands[1].at).toEqual([0, 8, 1]);
  });
  it('people turn, they do not jump round', () => {
    let yaw = 3;
    const first = turnTo(yaw, -3, DT);
    expect(Math.abs(first - yaw)).toBeLessThan(0.05);
    expect(first).toBeGreaterThan(yaw); // the short way
    for (let i = 0; i < 200; i++) yaw = turnTo(yaw, -3, DT);
    expect(Math.cos(yaw + 3)).toBeCloseTo(1, 3);
  });
  it('the lamp shines where the player looks, and a hand reaches no farther than the arm', () => {
    const view = unit([0.2, -0.3, 1]), h = lampHand([0, 1, 0], view, [0, 1, 0]);
    expect(Math.abs(h.dir[0] * h.thumb[0] + h.dir[1] * h.thumb[1] + h.dir[2] * h.thumb[2])).toBeLessThan(1e-6);
    expect(h.thumb[0] * view[0] + h.thumb[1] * view[1] + h.thumb[2] * view[2]).toBeGreaterThan(0.9);
    expect(len(sub(reaching([0, 1.4, 0], [0, 1.4, 5]).at, [0, 1.4, 0]))).toBeCloseTo(0.5);
    expect(BONES).toContain('handR');
  });
});
