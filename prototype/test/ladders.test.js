// The ladders somebody on foot can climb (ROADMAP 1h.5): they are where the models have them, there is a floor at both
// ends, and the body holds the rungs all the way.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { MODELS, OFFSHORE, readGlbTriangles } from '../tools/build_nav.mjs';
import { decodeNavGrid, floorAt } from '../src/nav/navGrid.js';
import { CLIMB, facing, ladderStands, limbs, startClimb } from '../src/nav/climb.js';
import { beginAt } from '../src/hands/points.js';
import { LADDERS, climbsRather, gateOpen, ladderNear, laddersOf } from '../src/nav/ladders.js';
import { createWalker, stepWalker } from '../src/nav/walker.js';
import { PLATFORM_AT } from '../src/scene/offshore/layout.js';
import { ownFigure } from '../src/scene/ownFigure.js';
import { ladderAct } from '../src/people/onLadder.js';

const nav = (f) => { const b = readFileSync(f); return decodeNavGrid(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)); };
const PLACES = {
  site: { grid: nav(MODELS + 'site_nav.bin'), model: MODELS + 'rig_main.glb' },
  jackup: { grid: nav(OFFSHORE + 'jackup_nav.bin'), model: OFFSHORE + 'jackup_main.glb' },
  platform: { grid: nav(OFFSHORE + 'platform_nav.bin'), model: OFFSHORE + 'platform_main.glb' },
};
const ALL = Object.keys(PLACES).flatMap((p) => laddersOf(p).map((l) => [p + ' ' + l.id, p, l]));
/** Stands at one end, climbs and gets off at the other; each step is given to `see`. */
function go(l, grid, end, see = () => {}, run = false) {
  const at = end === 'foot' ? l.stand : l.land, w = createWalker(at[0], end === 'foot' ? l.foot[1] : l.top, at[1], facing(l));
  const c = startClimb(w, l, end);
  let t = 0;
  for (; w.ride && t < 60; t += 1 / 30) { c.step({ forward: end === 'foot' ? 1 : -1, right: 0, run }, grid, 1 / 30); see(w, c); }
  return { w, c, t };
}

describe('ladders', () => {
  it.each(ALL)('%s has rungs where the hands and feet go', (name, place, l) => {
    const near = [];
    for (const m of readGlbTriangles(PLACES[place].model)) {
      for (let t = 0; t < m.tris.length; t += 3) {
        const x = m.tris[t] - l.foot[0], y = m.tris[t + 1], z = m.tris[t + 2] - l.foot[2], across = Math.abs(x * l.out[1] - z * l.out[0]), off = Math.abs(x * l.out[0] + z * l.out[1]);
        if (off < 0.03 && Math.abs(across - l.width / 2) < 0.03) near.push(y);
      }
    }
    for (let y = l.foot[1] + l.pitch; y <= l.foot[1] + l.rise + 1e-6; y += l.pitch) expect(near.some((h) => Math.abs(h - y) < 0.03), `${name}: rung at ${y.toFixed(2)}`).toBe(true);
    expect(Math.max(...near.filter((h) => h < l.end + 0.5)), name + ': end of the stiles').toBeCloseTo(l.end, 1);
  });
  it.each(ALL)('%s has a floor at both ends', (name, place, l) => expect(ladderStands(l, PLACES[place].grid)).toBe(true));
  it.each(ALL)('%s is climbed up and down again', (name, place, l) => {
    const { grid } = PLACES[place];
    const up = go(l, grid, 'foot'), down = go(l, grid, 'top');
    expect(up.c.end).toBe('top');
    expect(floorAt(grid, up.w.x, up.w.z, up.w.y, 0.05, 0.05)).not.toBeNull();
    expect(up.w.y).toBeCloseTo(l.top, 1);
    expect(down.c.end).toBe('foot');
    expect(down.w.y).toBeCloseTo(l.foot[1], 1);
    expect(up.c.rungs).toBeGreaterThanOrEqual(Math.floor(l.rise / l.pitch) - 1);
    // afterwards one walks as before, and does not fall off the landing
    for (let i = 0; i < 90; i++) stepWalker(up.w, { forward: -1, right: 0, run: false }, grid, 1 / 30);
    expect(up.w.y).toBeCloseTo(l.top, 1);
    expect(go(l, grid, 'foot', undefined, true).t).toBeLessThan(up.t);
  });
  it('the hands stay on the rungs and the body beside the ladder', () => {
    for (const [name, place, l] of ALL) {
      go(l, PLACES[place].grid, 'foot', (w, c) => {
        if (c.phase !== 'climb') return;
        const off = (w.x - l.foot[0]) * l.out[0] + (w.z - l.foot[2]) * l.out[1];
        expect(off, name).toBeCloseTo(CLIMB.gap, 2);
        for (const h of limbs(c).hands) if (h.free < 0.02 && !h.stile) { const k = (h.at[1] - l.foot[1]) / l.pitch; expect(Math.abs(k - Math.round(k)), name).toBeLessThan(0.03); }
      });
    }
  });
  it('is offered at its foot and at its head, and nowhere else', () => {
    const list = laddersOf('site'), l = list[0];
    expect(ladderNear(list, { x: l.stand[0], y: 0, z: l.stand[1], yaw: facing(l) })).toMatchObject({ end: 'foot' });
    expect(ladderNear(list, { x: l.stand[0], y: 0, z: l.stand[1], yaw: facing(l) + Math.PI })).toBeNull(); // one's back to it
    // the places of the mixing hopper are beside it: what one looks at counts, and work there does not take the ladder away
    for (const n of [0, 1, 2]) {
      const at = beginAt('hopper', n), near = ladderNear(list, at);
      expect(!near || !climbsRather(near, at, at.yaw), 'place ' + n).toBe(true);
    }
    for (const n of [1, 2]) { const here = { x: l.stand[0], y: 0, z: l.stand[1], yaw: facing(l) }; expect(climbsRather(ladderNear(list, here), here, beginAt('hopper', n).yaw)).toBe(true); }
    for (const turn of [0, 1.6, Math.PI]) expect(ladderNear(list, { x: l.land[0], y: l.top, z: l.land[1], yaw: facing(l) + turn })).toMatchObject({ end: 'top' });
    expect(ladderNear(list, { x: l.land[0] + 1.2, y: l.top, z: l.land[1], yaw: facing(l) })).toBeNull();
    expect(ladderNear(list, { x: l.land[0], y: 0, z: l.land[1], yaw: facing(l) })).toBeNull(); // below the deck
    expect(ladderNear(list, { x: 0, y: 0, z: 30, yaw: 0 })).toBeNull();
    expect(ladderNear([], { x: 0, y: 0, z: 0, yaw: 0 })).toBeNull();
  });
  it('stands with the platform in the sea', () => {
    const [a] = laddersOf('platform'), [b] = laddersOf('platform', PLATFORM_AT);
    expect(b.foot).toEqual(a.foot.map((v, i) => v + PLATFORM_AT[i]));
    expect([b.land[0] - a.land[0], b.stand[1] - a.stand[1], b.top - a.top, b.end - a.end].map((v) => +v.toFixed(6))).toEqual([PLATFORM_AT[0], PLATFORM_AT[2], PLATFORM_AT[1], PLATFORM_AT[1]]);
  });
  it('the gate is open while somebody passes it, and shut otherwise', () => {
    const [l] = laddersOf('site'), { grid } = PLACES.site, seen = { foot: [], top: [] };
    expect(LADDERS.site[0].gate).toBe(true);
    expect(gateOpen(null)).toBe(0);
    for (const end of ['foot', 'top']) {
      go(l, grid, end, (w, c) => {
        const k = gateOpen(w.ride), across = w.x > -26.3 && w.x < -25.55 && w.y > l.top - 0.4;
        seen[end].push(k);
        if (across && w.ride) expect(k, `${end} ${c.phase} ${c.t.toFixed(2)}`).toBeGreaterThan(0.6);
        if (c.phase === 'climb') expect(k).toBe(0);
      });
      expect(Math.max(...seen[end])).toBe(1);
    }
  });
});

describe('the own figure', () => {
  const [l] = laddersOf('platform', PLATFORM_AT), w = createWalker(l.stand[0], l.foot[1], l.stand[1], facing(l));
  it('is drawn from behind, and from its own eyes only while the hands are busy', () => {
    expect(ownFigure(null, { third: true })).toBeNull();
    expect(ownFigure(w, { third: false })).toBeNull();
    expect(ownFigure(w, { third: true, at: PLATFORM_AT })).toMatchObject({ own: false, act: null, y: l.foot[1] - PLATFORM_AT[1] });
    expect(ownFigure(w, { third: false, act: { pose: 'work', hands: [null, null], yaw: 1 } })).toMatchObject({ own: true, yaw: 1 });
  });
  it('holds the ladder in the frame of the platform', () => {
    const c = startClimb(w, l, 'foot'), { grid } = { grid: { ...PLACES.platform.grid, minX: PLACES.platform.grid.minX + PLATFORM_AT[0], minZ: PLACES.platform.grid.minZ + PLATFORM_AT[2] } };
    for (let i = 0; i < 90; i++) c.step({ forward: 1 }, grid, 1 / 30);
    expect(c.phase).toBe('climb');
    const me = ownFigure(w, { third: false, at: PLATFORM_AT }), act = ladderAct(c, PLATFORM_AT);
    expect(me.own).toBe(true);
    expect(me.moving).toBe(false);
    expect(act.feet).toHaveLength(2);
    for (const q of [...act.hands.map((h) => h.at), ...act.feet]) expect(Math.hypot(q[0] - LADDERS.platform[0].foot[0], q[2] - LADDERS.platform[0].foot[2])).toBeLessThan(0.45);
    expect(act.hands[0].at[1]).toBeGreaterThan(me.y + 1.1);
  });
});
