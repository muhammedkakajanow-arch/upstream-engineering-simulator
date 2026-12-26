import { describe, it, expect } from 'vitest';
import { QUALITY_TIERS } from '../src/core/quality.js';
import { PEOPLE, planOf } from '../src/core/loadPlan.js';
import { chooseCloseups, EQUIPMENT } from '../src/scene/equipment.js';
import { nearestLamps } from '../src/scene/worldFx.js';

const { filesOf } = planOf('onshore');

// ROADMAP 1f.2 and 1h.5: people with a skeleton, lamps near the viewer, tools on the drill floor.
const ORDER = ['high', 'medium', 'low', 'minimal'];

describe('close-up realism follows the picture quality', () => {
  it('every tier says what it can afford, never more than the tier above', () => {
    for (const [key, of] of [['people', (t) => t.people.count], ['reach', (t) => t.people.reach], ['lamps', (t) => t.lamps]]) {
      const v = ORDER.map((t) => of(QUALITY_TIERS[t]));
      expect(v.every(Number.isInteger), key).toBe(true);
      expect([...v].sort((a, b) => b - a), key).toEqual(v);
      expect(v[3], key).toBe(0); // software WebGL stays as light as before
    }
    expect(ORDER.map((t) => QUALITY_TIERS[t].beams)).toEqual([true, true, false, false]);
  });
  it('loads the people with a skeleton and the floor tools after the site itself', () => {
    for (const plan of [filesOf, planOf('offshore').filesOf]) expect(plan('extras')).toEqual(expect.arrayContaining(PEOPLE));
    expect(filesOf('equipment')).toContain('equipment/drill_floor.glb');
    for (const f of PEOPLE) expect([...filesOf('rig'), ...filesOf('site')]).not.toContain(f);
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
