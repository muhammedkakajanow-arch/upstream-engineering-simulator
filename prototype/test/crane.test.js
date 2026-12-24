// The lifting exercise beside the platform (ROADMAP 1g.5b): the shares of the training module lead to the
// real places of our own scene, and nobody and nothing stands in the way. ILLUSTRATIVE (Class C);
// nothing here checks a real crane, a load or a lifting plan.
import { afterEach, describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { OFFSHORE, readGlbTriangles } from '../tools/build_nav.mjs';
import { LOADS, MARKS, HEIGHTS, EDGE, SCALE } from '../src/ops/modules/crane.js';
import { CRANE } from '../src/scene/offshore/lifting.js';
import { cranePoints, around } from '../src/scene/offshore/cranePose.js';
import { TEAM, TIMBER, craneFor, hookAt, slingHeight, swayOf, teamOnDeck, turnFor, wayOf } from '../src/scene/offshore/liftPlaces.js';
import { LANDING, PLATFORM_AT, VESSEL_AT } from '../src/scene/offshore/layout.js';
import { OFFSHORE_AREAS, OFFSHORE_HOTSPOTS, OFFSHORE_LIMITS, OFFSHORE_SYSTEMS, PLATFORM_HOTSPOTS, RIG_HOTSPOTS } from '../src/learn/offshoreCatalogue.js';
import { HOTSPOTS } from '../src/learn/equipmentCatalogue.js';
import { validateCatalogue } from '../src/learn/hotspots.js';
import { LOCALES } from '../src/i18n/locales/index.js';
import { LANGS, setLang } from '../src/i18n/i18n.js';

const json = (f) => JSON.parse(readFileSync(OFFSHORE + f, 'utf8'));
const vessel = json('vessel_layout.json'), platform = json('platform_layout.json'), crane = platform.cranes[CRANE];
const toPlatform = ([x, y, z]) => [x + VESSEL_AT[0] - PLATFORM_AT[0], y + VESSEL_AT[1], z + VESSEL_AT[2] - PLATFORM_AT[2]];
const names = Object.keys(LOADS), sizeOf = (n) => vessel.loads['load_' + n].size, placeOf = (n) => toPlatform(vessel.loads['load_' + n].at);
const flat = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);
const upOf = (n) => sizeOf(n)[1] + slingHeight(sizeOf(n));
afterEach(() => setLang('en', { persist: false }));

describe('the places of the lifting exercise', () => {
  it('has the three loads of the vessel, and the hook in line with a load hangs above its middle', () => {
    expect(Object.keys(vessel.loads).sort()).toEqual(names.map((n) => 'load_' + n).sort());
    for (const n of names) {
      const h = hookAt(crane, LOADS[n].slew, LOADS[n].reach, LOADS[n].hook), p = placeOf(n);
      expect(flat(h, p), n).toBeLessThan(0.05);
      expect(h[1] - p[1] - upOf(n), n + ': the slings just reach').toBeCloseTo(0, 1);
    }
  });
  it('sets every load down in the middle of the marks', () => {
    for (const n of names) {
      const h = hookAt(crane, MARKS.slew, MARKS.reach, LOADS[n].land);
      expect(flat(h, LANDING), n).toBeLessThan(0.05);
      expect(h[1] - LANDING[1] - TIMBER - upOf(n), n).toBeCloseTo(0, 1);
      const [l, , w] = sizeOf(n); // turned by a quarter there
      expect(w).toBeLessThan(4);
      expect(l).toBeLessThan(7.2);
    }
  });
  it('can be reached by the crane everywhere, without the hook block in the boom', () => {
    for (let i = 0; i <= 20; i++) for (let j = 0; j <= 20; j++) for (const k of [0, 0.5, 1]) {
      const at = hookAt(crane, i / 20, j / 20, k), p = craneFor(crane, i / 20, j / 20, k);
      expect(p, at.join()).not.toBe(null);
      expect(p.rope).toBeGreaterThan(1);
      cranePoints(crane, p).hook.forEach((v, q) => expect(v).toBeCloseTo(at[q], 5));
    }
  });
  it('goes up, across and down, and never lower than the rails near the platform', () => {
    const main = readGlbTriangles(OFFSHORE + 'platform_main.glb');
    let rail = 0;
    for (const m of main) if (/rail/i.test(m.name)) for (let i = 1; i < m.tris.length; i += 3) if (m.tris[i] > LANDING[1] && m.tris[i] < LANDING[1] + 1.6) rail = Math.max(rail, m.tris[i]);
    if (!rail) rail = LANDING[1] + 1.2;
    for (const n of names) {
      const way = wayOf(crane, n);
      expect(flat(way[0], way[1])).toBeLessThan(0.01);
      expect(flat(way.at(-1), way.at(-2))).toBeLessThan(0.01);
      for (const p of way.slice(1, -1)) expect(p[1] - upOf(n), n).toBeGreaterThan(rail);
      expect(hookAt(crane, EDGE, 0.5, HEIGHTS.rails)[1] - upOf(n), n + ' at the lowest height the model lets through').toBeGreaterThan(rail);
    }
  });
  it('turns the load only on its way and swings along it and outwards', () => {
    expect([turnFor(0), turnFor(0.2), turnFor(MARKS.slew), turnFor(1)]).toEqual([0, 0, 1, 1]);
    const a = hookAt(crane, 0.5, 0.5, 0.5), step = (s, r) => { const b = hookAt(crane, 0.5 + s, 0.5 + r, 0.5); return [b[0] - a[0], b[2] - a[2]]; };
    const dot = (p, q) => p[0] * q[0] + p[1] * q[1];
    expect(dot(swayOf(0.5, 1, 0), step(0.001, 0))).toBeGreaterThan(0.9 * Math.hypot(...step(0.001, 0)));
    expect(dot(swayOf(0.5, 0, 1), step(0, 0.001))).toBeGreaterThan(0.99 * Math.hypot(...step(0, 0.001)));
    expect(SCALE.near).toBeGreaterThan(Math.hypot(...around(crane, 0, crane.foot[0], 0).map((v, i) => (i === 1 ? 0 : v - crane.pedestal[i])))); // the hook never comes to the house
  });
});

describe('the people of the lifting exercise', () => {
  const outside = ([x, z], [px, , pz], [l, , w]) => Math.max(Math.abs(x - px) - l / 2, Math.abs(z - pz) - w / 2);
  it('work beside the load and wait well away from every load and from each other', () => {
    for (const n of names) {
      const ways = TEAM[n];
      expect(ways.length).toBe(2);
      for (const [wait, work] of ways) {
        expect(outside(work, vessel.loads['load_' + n].at, sizeOf(n)), n).toBeGreaterThan(0.3);
        expect(outside(work, vessel.loads['load_' + n].at, sizeOf(n)), n).toBeLessThan(1.2);
        for (const m of names) expect(outside(wait, vessel.loads['load_' + m].at, sizeOf(m)), `${n} ${m}`).toBeGreaterThan(0.5);
        expect(outside(wait, vessel.loads['load_' + n].at, sizeOf(n)), n).toBeGreaterThan(1.8);
        expect(Math.hypot(wait[0] - work[0], wait[1] - work[1]) / 6, 'm/s').toBeLessThan(1.8); // P.walk
      }
      expect(Math.hypot(ways[0][0][0] - ways[1][0][0], ways[0][0][1] - ways[1][0][1])).toBeGreaterThan(0.8);
    }
  });
  it('wait outside the marks on the platform', () => {
    for (const n of names) {
      const [l, , w] = sizeOf(n);
      for (const [wait, work] of teamOnDeck(w / 2)) {
        expect(outside(wait, LANDING, [4, 0, 7.2]), n).toBeGreaterThan(1.5);
        expect(outside(work, LANDING, [w, 0, l]), n).toBeGreaterThan(0.3);
        expect(outside(work, LANDING, [w, 0, l]), n).toBeLessThan(1.2);
      }
    }
  });
});

describe('the catalogue at sea', () => {
  it('follows the rules of the land catalogue in both languages', () => {
    for (const { id } of LANGS) {
      setLang(id, { persist: false });
      // each installation alone, so that no link leads across the water, and both together
      for (const list of [RIG_HOTSPOTS, PLATFORM_HOTSPOTS, OFFSHORE_HOTSPOTS]) expect(validateCatalogue(list, id, { limits: OFFSHORE_LIMITS, systems: OFFSHORE_SYSTEMS, areas: OFFSHORE_AREAS })).toEqual([]);
      const file = LOCALES[id].offshore;
      expect(Object.keys(file).sort()).toEqual(['areas', 'systems', ...OFFSHORE_HOTSPOTS.map((h) => h.id)].sort());
      for (const h of OFFSHORE_HOTSPOTS) { expect(Object.keys(file[h.id].connects), h.id).toEqual(h.connects.map((c) => c.to)); expect(h.synonyms.length, h.id).toBeGreaterThanOrEqual(5); }
    }
    for (const h of OFFSHORE_HOTSPOTS) expect(HOTSPOTS.some((x) => x.id === h.id), 'an id belongs to one environment').toBe(false);
  });
});
