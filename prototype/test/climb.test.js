// Climbing (ROADMAP, section OUTBREAK, D3.1): the opt-in movement on vertical ladders.
import { readFileSync, readdirSync } from 'node:fs';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { CLIMB, facing, ladderStands, limbs, makeLadder, startClimb } from '../src/nav/climb.js';
import { createCameraDirector } from '../src/nav/cameraDirector.js';
import { floorAt } from '../src/nav/navGrid.js';
import { WALK, createWalker, look, stepWalker } from '../src/nav/walker.js';

/** Two floors, 0 and 7 m, 8 x 8 m each, without a way on foot between them; hole: opening in the upper one. */
function twoFloors(hole = null) {
  const cell = 0.1, nx = 80, nz = 80, index = [], height = [];
  for (let c = 0; c < nx * nz; c++) {
    const x = -4 + ((c % nx) + 0.5) * cell, z = -4 + (Math.floor(c / nx) + 0.5) * cell;
    index.push(c); height.push(0);
    if (!hole || !(x > hole.x[0] && x < hole.x[1] && z > hole.z[0] && z < hole.z[1])) { index.push(c); height.push(700); }
  }
  const none = new Uint8Array((nx * nz) / 8);
  return { nx, nz, cell, minX: -4, minZ: -4, ground: none, open: none, index: Uint32Array.from(index), height: Int16Array.from(height) };
}
const HOLE = { x: [-0.45, 0.45], z: [-0.1, 0.85] };
const def = (more = {}) => makeLadder({ id: 'l', foot: [0, 0, 0], top: 7, out: [0, 1], tight: [7], ...more });
/** Goes on until the walker is on its feet again; look at every step. */
function climb(w, grid, input, { dt = 1 / 60, seconds = 30, each = () => {} } = {}) {
  for (let t = 0; t < seconds && w.ride; t += dt) { w.ride.step(input, grid, dt); each(w, t); }
  return !w.ride;
}
const canvas = () => { const e = new EventTarget(); return Object.assign(e, { style: {}, clientHeight: 800, clientWidth: 400, getRootNode: () => e, setPointerCapture() {}, releasePointerCapture() {} }); };

describe('climbing a ladder', () => {
  const grid = twoFloors(HOLE), l = def();

  it('a ladder is no floor: on foot nobody gets from one deck to the other', () => {
    const w = createWalker(0, 0, 2, 0);
    for (let i = 0; i < 600; i++) stepWalker(w, { forward: 1, run: true }, grid, 1 / 60);
    expect(w.y).toBe(0);
    expect(ladderStands(l, grid)).toBe(true);
  });
  it('goes from the lower to the upper floor and back, and ends on the grid', () => {
    const w = createWalker(0.3, 0, 0.9, 0.4);
    const c = startClimb(w, l, 'foot');
    expect(climb(w, grid, { forward: 1 })).toBe(true);
    expect([w.y, c.end]).toEqual([7, 'top']);
    expect(floorAt(grid, w.x, w.z, w.y, 0.05, 0.05)).toBe(7);
    expect(w.z).toBeLessThan(-0.4); // through the ladder's opening, on the far side of the hole
    const d = startClimb(w, l, 'top');
    expect(climb(w, grid, { forward: -1 })).toBe(true);
    expect([w.y, d.end]).toEqual([0, 'foot']);
    stepWalker(w, { forward: -1 }, grid, 0.3); // and walks on
    expect(w.moving).toBe(true);
  });
  it('stays on the climber\'s side: never through the rungs below the deck, never a jump', () => {
    for (const [end, forward] of [['foot', 1], ['top', -1]]) {
      const w = createWalker(...(end === 'foot' ? [0, 0, 0.8] : [0, 7, -0.7]), 0);
      startClimb(w, l, end);
      let last = [w.x, w.y, w.z];
      climb(w, grid, { forward }, { each(p) {
        expect(Math.hypot(p.x - last[0], p.y - last[1], p.z - last[2])).toBeLessThan(0.08);
        last = [p.x, p.y, p.z];
        if (p.y < 6.6 && p.y > 0.2) { expect(p.z).toBeGreaterThan(0.3); expect(p.z).toBeLessThan(0.5); expect(Math.abs(p.x)).toBeLessThan(0.05); } // inside the opening
      } });
    }
  });
  it('turns the body to the rungs and the view with it', () => {
    const w = createWalker(0, 7, -0.6, Math.PI); // looks at the hole
    const c = startClimb(w, l, 'top');
    while (c.phase === 'on') c.step({}, grid, 1 / 60);
    expect(Math.abs(Math.atan2(Math.sin(w.yaw - facing(l)), Math.cos(w.yaw - facing(l))))).toBeLessThan(0.01);
    look(w, 3, 0); // looks over the shoulder: the head does not turn all the way round
    c.step({}, grid, 1 / 60);
    expect(Math.abs(w.yaw - facing(l))).toBeLessThanOrEqual(CLIMB.look + 1e-6);
  });
  it('can be interrupted: stops, holds with both hands and both feet, goes on up or down', () => {
    const w = createWalker(0, 0, 0.8, 0), c = startClimb(w, l, 'foot');
    climb(w, grid, { forward: 1 }, { seconds: 3.3 });
    const y = w.y;
    climb(w, grid, { forward: 0 }, { seconds: 2 });
    expect(w.y - y).toBeGreaterThan(-0.4);
    expect(w.y - y).toBeLessThan(0.4);
    const rest = w.y;
    climb(w, grid, {}, { seconds: 5 });
    expect(w.y).toBe(rest);
    expect(w.moving).toBe(false);
    const b = limbs(c);
    for (const h of [...b.hands, ...b.feet]) { expect(h.free).toBeLessThan(0.02); expect(Math.abs(h.at[1] / l.pitch - Math.round(h.at[1] / l.pitch))).toBeLessThan(0.01); }
    climb(w, grid, { forward: -1 }, { seconds: 1 });
    expect(w.y).toBeLessThan(rest);
    expect(climb(w, grid, { forward: 1, run: true })).toBe(true);
    expect(w.y).toBe(7);
  });
  it('hands and feet take turns, hold a rung while the body rises and stay within reach', () => {
    const w = createWalker(0, 0, 0.8, 0), c = startClimb(w, l, 'foot');
    let both = 0, held = null;
    climb(w, grid, { forward: 1 }, { each() {
      if (c.phase !== 'climb') return;
      const { hands, feet } = limbs(c), free = [...hands, ...feet].filter((h) => h.free > 0.05);
      expect(free.length).toBeLessThanOrEqual(2); // one hand and the opposite foot
      if (free.length === 2) { expect([free.includes(hands[0]), free.includes(feet[1])]).toEqual([hands[0].free > 0.05, hands[0].free > 0.05]); both += 1; }
      for (const f of feet) expect(Math.abs(f.at[1] - w.y)).toBeLessThan(0.5);
      for (const h of hands) { expect(h.at[1] - w.y).toBeGreaterThan(h.stile ? 0.7 : 1.4); expect(Math.hypot(h.at[1] - w.y - 1.4, h.at[2] - w.z)).toBeLessThan(0.72); } // from the shoulder
      if (feet[0].free === 0 && held && held.free === 0 && Math.abs(held.at[1] - feet[0].at[1]) > 1e-6) throw new Error('a foot slid from rung to rung');
      held = feet[0];
    } });
    expect(both).toBeGreaterThan(100);
    expect(c.rungs).toBeGreaterThan(18);
  });
  it('works for ladders of other heights and directions, with a landing beside the ladder', () => {
    for (const [top, out, land] of [[2.6, [1, 0], null], [7, [-1, 0], null], [7, [0.6, -0.8], null], [7, [1, 0], [0.4, -1.0]]]) {
      const g = twoFloors(), h = g.height.map((v) => (v ? Math.round(top * 100) : 0));
      const k = makeLadder({ id: 'k', foot: [0, 0, 0], top, out, land }), w = createWalker(k.stand[0], 0, k.stand[1], 0), grid2 = { ...g, height: h };
      startClimb(w, k, 'foot');
      expect(climb(w, grid2, { forward: 1 })).toBe(true);
      expect(w.y).toBeCloseTo(top, 2);
      expect(Math.hypot(w.x - k.land[0], w.z - k.land[1])).toBeLessThan(0.05);
      startClimb(w, k, 'top');
      expect(climb(w, grid2, { forward: -1 })).toBe(true);
      expect(w.y).toBe(0);
    }
  });
  it('gives the same way for slow and fast pictures, and nobody is left hanging after a long one', () => {
    for (const dt of [1 / 120, 1 / 30, 0.4]) {
      const w = createWalker(0, 0, 0.8, 0);
      startClimb(w, l, 'foot');
      let t = 0;
      climb(w, grid, { forward: 1 }, { dt, each: (p, s) => { t = s; } });
      expect([dt, w.ride, w.y]).toEqual([dt, null, 7]);
      expect(Math.hypot(w.x - l.land[0], w.z - l.land[1])).toBeLessThan(0.05);
      expect(Math.abs(t - 8.6)).toBeLessThan(1.6);
    }
  });
  it('a hundred ways up and down leave nothing behind', () => {
    const w = createWalker(0, 0, 0.8, 0), keys = Object.keys(w).sort();
    for (let i = 0; i < 100; i++) {
      startClimb(w, l, 'foot'); climb(w, grid, { forward: 1, run: true });
      startClimb(w, l, 'top'); climb(w, grid, { forward: -1, run: true });
    }
    expect(w.y).toBe(0);
    expect(Object.keys(w).filter((k) => k !== 'ride').sort()).toEqual(keys);
    expect(w.eyeY).toBeCloseTo(WALK.eye, 1);
    expect(Object.values(w).every((v) => v === null || typeof v === 'boolean' || Number.isFinite(v))).toBe(true);
  });
});

describe('the camera on a ladder', () => {
  const grid = twoFloors(HOLE);
  const go = (third) => {
    const camera = new THREE.PerspectiveCamera(), d = createCameraDirector(camera, canvas());
    d.setGrid(grid);
    d.resize(400, 800);
    d.setThird(third);
    d.enterWalk({ x: 0, y: 0, z: 0.8, yaw: 0, faceItem: true });
    return { camera, d };
  };
  it('first person: it rises with the eyes, without a jump', () => {
    const { camera, d } = go(false);
    startClimb(d.walker, def(), 'foot');
    d.input.forward = 1;
    let last = null;
    for (let i = 0; i < 900 && d.walker.ride; i++) {
      d.update(1 / 60);
      expect(camera.position.y).toBeCloseTo(d.walker.eyeY, 6);
      if (last) expect(camera.position.distanceTo(last)).toBeLessThan(0.09);
      last = camera.position.clone();
    }
    expect(d.walker.y).toBe(7);
  });
  it('third person: it stays behind the climber and comes close in the opening', () => {
    const { camera, d } = go(true);
    startClimb(d.walker, def(), 'foot');
    d.input.forward = 1;
    let far = 0, near = 9;
    for (let i = 0; i < 900 && d.walker.ride; i++) {
      d.update(1 / 60);
      const w = d.walker, back = camera.position.z - w.z;
      if (w.y > 2 && w.y < 3.5) { far = Math.max(far, back); expect(back).toBeGreaterThan(1.4); }
      if (w.eyeY > 6.6 && w.eyeY < 7.6) near = Math.min(near, back);
    }
    expect(far).toBeLessThan(2.6);
    expect(near).toBeLessThan(0.9);
    for (let i = 0; i < 120; i++) d.update(1 / 60);
    expect(camera.position.distanceTo(new THREE.Vector3(d.walker.x, d.walker.eyeY, d.walker.z))).toBeGreaterThan(2);
  });
  it('entering a walk anew ends a climb', () => {
    const { d } = go(false);
    startClimb(d.walker, def(), 'foot');
    d.enterWalk({ x: 0, y: 7, z: -2, yaw: 0, faceItem: true });
    expect(d.walker.ride).toBeUndefined();
  });
});

describe('away from the ladders', () => {
  it('one walks as before: the walking code does not know climbing; only the explorer, the list of ladders and the own figure use it', () => {
    const src = new URL('../src/', import.meta.url).pathname;
    const files = readdirSync(src, { recursive: true }).map(String).filter((f) => f.endsWith('.js'));
    expect(files.filter((f) => /nav\/climb\.js|\/climb\.js'/.test(readFileSync(src + f, 'utf8')) && f !== 'nav/climb.js').sort()).toEqual(['app/explore.js', 'nav/ladders.js', 'people/onLadder.js']);
    const a = createWalker(-3, 0, 3, 0.3), b = createWalker(-3, 0, 3, 0.3), grid = twoFloors(), camera = new THREE.PerspectiveCamera(), d = createCameraDirector(camera, canvas());
    d.setGrid(grid);
    d.enterWalk({ x: -3, y: 0, z: 3, yaw: 0.3, faceItem: true });
    Object.assign(a, { x: d.walker.x, z: d.walker.z }); Object.assign(b, a);
    d.input.forward = 1;
    for (let i = 0; i < 200; i++) { d.update(1 / 60); stepWalker(a, { forward: 1, right: 0, run: false }, grid, 1 / 60); }
    expect([d.walker.x, d.walker.y, d.walker.z]).toEqual([a.x, a.y, a.z]);
  });
});
