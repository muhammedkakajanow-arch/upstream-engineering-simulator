import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { QUALITY_TIERS } from '../src/core/quality.js';
import { planOf } from '../src/core/loadPlan.js';
import { bendOf, nearestPeople, poseWorker } from '../src/scene/crew.js';
import { chooseCloseups, EQUIPMENT } from '../src/scene/equipment.js';
import { nearestLamps } from '../src/scene/worldFx.js';

const { filesOf } = planOf('onshore');

// ROADMAP 1f.2: detailed people, lamps near the viewer, tools on the drill floor.
const MODELS = fileURLToPath(new URL('../public/assets3d/models/', import.meta.url));
function readDoc(file) {
  const buf = readFileSync(MODELS + file);
  return { doc: JSON.parse(buf.subarray(20, 20 + buf.readUInt32LE(12)).toString('utf8')), kb: buf.length / 1024 };
}
const ORDER = ['high', 'medium', 'low', 'minimal'];

describe('close-up realism follows the picture quality', () => {
  it('every tier says what it can afford, never more than the tier above', () => {
    for (const key of ['people', 'lamps']) {
      const v = ORDER.map((t) => QUALITY_TIERS[t][key]);
      expect(v.every(Number.isInteger), key).toBe(true);
      expect([...v].sort((a, b) => b - a), key).toEqual(v);
      expect(v[3], key).toBe(0); // software WebGL stays as light as before
    }
    expect(ORDER.map((t) => QUALITY_TIERS[t].beams)).toEqual([true, true, false, false]);
  });
  it('loads the detailed figure and the floor tools after the site itself', () => {
    expect(filesOf('extras')).toContain('models/crew_hero.glb');
    expect(filesOf('equipment')).toContain('equipment/drill_floor.glb');
    expect(filesOf('rig')).not.toContain('models/crew_hero.glb');
  });
});

describe('detailed worker (crew_hero.glb)', () => {
  const hero = readDoc('crew_hero.glb'), simple = readDoc('crew.glb');
  const parts = (d) => Object.fromEntries(d.doc.nodes.map((n) => [n.name, n.translation.map((v) => +v.toFixed(3))]));
  it('has the parts and pivots of the simple figure, so one animation drives both', () => {
    const a = parts(simple), b = parts(hero);
    expect(Object.keys(b).sort()).toEqual(Object.keys(a).sort());
    for (const k of Object.keys(a)) a[k].forEach((v, i) => expect(b[k][i], k).toBeCloseTo(v, 2));
  });
  it('stays inside its budget', () => {
    const tris = hero.doc.meshes.reduce((s, m) => s + hero.doc.accessors[m.primitives[0].indices].count / 3, 0);
    expect(tris).toBeGreaterThan(8000);
    expect(tris).toBeLessThanOrEqual(16000);
    expect(hero.kb).toBeLessThan(400);
  });
  it('is as tall as the simple figure and stands on the ground', () => {
    const extent = (d) => {
      let lo = Infinity, hi = -Infinity;
      for (const n of d.doc.nodes) { const a = d.doc.accessors[d.doc.meshes[n.mesh].primitives[0].attributes.POSITION]; lo = Math.min(lo, a.min[1] + n.translation[1]); hi = Math.max(hi, a.max[1] + n.translation[1]); }
      return [lo, hi];
    };
    const [lo, hi] = extent(hero), [lo0, hi0] = extent(simple);
    expect(Math.abs(lo - lo0)).toBeLessThan(0.01);
    expect(Math.abs(hi - hi0)).toBeLessThan(0.03);
  });
  it('bends elbows forwards and knees backwards, in every pose', () => {
    for (const anim of ['idle', 'walk', 'work', 'note', 'signal']) {
      for (let t = 0; t < 6; t += 0.37) {
        const [torso, aL, aR, lL, lR] = bendOf(poseWorker(anim, t, 0.3, t * 1.15), anim === 'walk');
        expect(torso).toBe(0);
        for (const e of [aL, aR]) { expect(e, anim).toBeLessThanOrEqual(0.05); expect(e, anim).toBeGreaterThan(-1.2); }
        for (const k of [lL, lR]) { expect(k, anim).toBeGreaterThanOrEqual(0); expect(k, anim).toBeLessThan(1.2); }
      }
    }
  });
  it('is given to the nearest people only', () => {
    const at = (x, y = 0, z = 0) => ({ pos: { x, y, z } });
    const list = [at(30), at(5), at(2), at(9), at(3, 30)];
    expect(nearestPeople(list, { x: 0, y: 1.7, z: 0 }, 2)).toEqual([2, 1]);
    expect(nearestPeople(list, { x: 0, y: 1.7, z: 0 }, 9)).toEqual([2, 1, 3]);
    expect(nearestPeople(list, { x: 0, y: 1.7, z: 0 }, 0)).toEqual([]);
  });
});

describe('light near the viewer', () => {
  const lamps = [[0, 5, 0], [10, 5, 0], [100, 5, 0], [3, 5, 0]].map((pos) => ({ pos, level: 'low' }));
  it('picks the nearest lamps within reach', () => {
    const pick = nearestLamps(lamps, [0, 5, 0], 2, 40);
    expect(pick.map((i) => lamps[i].pos[0])).toEqual([0, 3]);
  });
});

describe('tools on the drill floor', () => {
  it('are a close-up set of their own and take no machine its place', () => {
    expect(EQUIPMENT).toContain('drill_floor');
    const items = [{ key: 'floor#0', dist: 1, free: true }, { key: 'a#0', dist: 2 }, { key: 'b#0', dist: 3 }, { key: 'c#0', dist: 4 }];
    expect(chooseCloseups(items, { count: 2, dist: 20 }).sort()).toEqual(['a#0', 'b#0', 'floor#0']);
  });
});
