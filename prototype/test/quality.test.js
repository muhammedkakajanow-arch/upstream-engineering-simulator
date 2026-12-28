import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { readFileSync } from 'node:fs';
import { QUALITY_TIERS, CHOICES, GOVERNOR, createGovernor, lowerTier, pickTier, storeChoice, storeLearned, storedChoice, storedLearned } from '../src/core/quality.js';
import { joinFarParts, visibleIndex } from '../src/scene/farParts.js';
import { boxDistance, chooseCloseups, moveValue, EQUIPMENT } from '../src/scene/equipment.js';
import { patchGroundShader } from '../src/scene/terrain.js';
import { createLoadTracker } from '../src/core/loadTracker.js';
import { planOf } from '../src/core/loadPlan.js';

const { filesOf } = planOf('onshore');
const memory = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) }; };
const PHONE = { userAgent: 'Mozilla/5.0 (Linux; Android 14) Mobile', screenW: 412, screenH: 915 };

describe('picture quality: choice', () => {
  it('follows the user before the device', () => {
    expect(pickTier({ ...PHONE, choice: 'high' })).toBe('high');
    expect(pickTier({ choice: 'low', screenW: 1920, screenH: 1080 })).toBe('low');
    expect(pickTier({ ...PHONE, choice: 'auto' })).toBe('medium');
    expect(pickTier({ ...PHONE, softwareGL: true, choice: 'auto' })).toBe('minimal');
  });
  it('Auto remembers a device that could not keep up, and only downwards', () => {
    expect(pickTier({ ...PHONE, learned: 'low' })).toBe('low');
    expect(pickTier({ screenW: 1920, screenH: 1080, learned: 'medium' })).toBe('medium');
    expect(pickTier({ ...PHONE, learned: 'medium' })).toBe('medium');
    expect(['high', 'medium', 'low', 'minimal'].map(lowerTier)).toEqual(['medium', 'low', null, null]);
  });
  it('is stored, survives rubbish and blocked storage, and Auto starts afresh', () => {
    const s = memory();
    expect(storedChoice(s)).toBe('auto');
    for (const c of CHOICES) { expect(storeChoice(s, c)).toBe(true); expect(storedChoice(s)).toBe(c); }
    expect(storeChoice(s, 'ultra')).toBe(false);
    storeLearned(s, 'low');
    expect(storedLearned(s)).toBe('low');
    storeChoice(s, 'auto');
    expect(storedLearned(s)).toBe(null);
    s.setItem('use.quality', '{}');
    expect(storedChoice(s)).toBe('auto');
    const blocked = { getItem() { throw new Error('no'); }, setItem() { throw new Error('no'); }, removeItem() { throw new Error('no'); } };
    expect(storedChoice(blocked)).toBe('auto');
    expect(() => storeChoice(blocked, 'low')).not.toThrow();
    expect(storedChoice(null)).toBe('auto');
  });
  it('gives weaker tiers less to do', () => {
    const order = ['high', 'medium', 'low', 'minimal'].map((k) => QUALITY_TIERS[k]);
    for (let i = 1; i < order.length; i++) for (const k of ['pixelRatio', 'shadowMap', 'particles', 'puffs', 'scenery']) expect(order[i][k], k).toBeLessThanOrEqual(order[i - 1][k]);
    for (let i = 1; i < order.length; i++) expect(order[i].closeups.count).toBeLessThan(order[i - 1].closeups.count);
    expect(order.map((t) => t.ao)).toEqual([true, false, false, false]);
  });
});

describe('picture quality: governor', () => {
  const run = (g, fps, seconds) => { let n = 0; for (let t = 0; t < seconds; t += 0.05) if (g.step(fps, 0.05)) n += 1; return n; };
  it('lowers the load in steps while the picture is not smooth and then reports it', () => {
    const g = createGovernor(QUALITY_TIERS.medium);
    expect(g.now.pixelRatio).toBe(1.5);
    expect(run(g, 15, GOVERNOR.dropAfter + 0.2)).toBe(1);
    expect(g.now.pixelRatio).toBe(1.25);
    run(g, 15, 60);
    expect(g.level).toBe(g.levels - 1);
    expect(g.now).toEqual({ pixelRatio: 1, closeups: 0, shadow: 6 });
    expect(g.exhausted).toBe(true);
  });
  it('leaves a smooth picture alone and a short hiccup unpunished', () => {
    const g = createGovernor(QUALITY_TIERS.high);
    run(g, 60, 120);
    run(g, 12, GOVERNOR.dropAfter - 0.5);
    run(g, 45, 60);
    expect(g.level).toBe(0);
  });
  it('steps back up once, not again and again', () => {
    const g = createGovernor(QUALITY_TIERS.medium);
    run(g, 15, 5);
    expect(g.level).toBe(1);
    run(g, 60, 30);
    expect(g.level).toBe(0);
    run(g, 15, 5);
    run(g, 60, 90);
    expect(g.level).toBe(1);
  });
  it('does nothing when the user chose the quality', () => {
    const g = createGovernor(QUALITY_TIERS.high, { enabled: false });
    expect(run(g, 5, 60)).toBe(0);
    expect(g.now.pixelRatio).toBe(2);
  });
});

describe('simple machines step aside', () => {
  const box = (name, material, x) => { const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1).translate(x, 0, 0), material); m.name = name; return m; };
  const build = () => {
    const blue = Object.assign(new THREE.MeshStandardMaterial(), { name: 'Blue' }), red = Object.assign(new THREE.MeshStandardMaterial(), { name: 'Red' });
    const root = new THREE.Group();
    root.add(box('static__Blue', blue, 0), box('far_pump1__Blue', blue, 5), box('far_pump2__Blue', blue, 9), box('far_pump1__Red', red, 5), box('pump1_rod1__Red', red, 6), box('static__Lone', Object.assign(new THREE.MeshStandardMaterial(), { name: 'Lone' }), 0));
    return root;
  };
  it('joins fixed parts per material without losing triangles', () => {
    const root = build();
    const far = joinFarParts(root);
    const names = root.children.map((c) => c.name).sort();
    expect(names).toEqual(['joined__Blue', 'joined__Red', 'pump1_rod1__Red', 'static__Lone']);
    expect(root.children.find((c) => c.name === 'joined__Blue').geometry.index.count).toBe(3 * 36);
    expect(far.stats).toEqual({ meshesBefore: 6, joined: 2 });
  });
  it('hides one machine completely, leaves the others and brings it back', () => {
    const root = build();
    const far = joinFarParts(root);
    const get = (n) => root.children.find((c) => c.name === n);
    expect(far.hide(['far_pump1', 'pump1_rod1'])).toBe(true);
    const g = get('joined__Blue').geometry;
    const xs = [...g.index.array].map((i) => g.attributes.position.getX(i));
    expect(xs.some((x) => x > 4 && x < 6)).toBe(false);
    expect(xs.some((x) => x > 8)).toBe(true);
    expect(get('joined__Red').visible).toBe(false);
    expect(get('pump1_rod1__Red').visible).toBe(false);
    expect(far.hide(['pump1_rod1', 'far_pump1'])).toBe(false);
    far.hide([]);
    expect(get('joined__Red').visible && get('pump1_rod1__Red').visible).toBe(true);
    expect(get('joined__Blue').geometry.index.count).toBe(108);
  });
  it('leaves every part where it was when the whole installation stands somewhere else', () => {
    const box = (root) => { root.updateWorldMatrix(true, true); return new THREE.Box3().setFromObject(root); };
    const away = () => { const place = new THREE.Group(), root = build(); place.position.set(-70, 0, 9); place.add(root); return root; };
    const root = away(), before = box(away());
    joinFarParts(root);
    expect(box(root)).toEqual(before);
  });
  it('keeps the order of the triangles that stay', () => {
    expect([...visibleIndex(new Uint16Array([0, 1, 2, 3, 4, 5]), [{ group: 'a', start: 0, count: 3 }, { group: 'b', start: 3, count: 3 }], new Set(['a']))]).toEqual([3, 4, 5]);
  });
});

describe('detailed machines', () => {
  it('are chosen by distance and budget, without flicker, and a pinned one always stays', () => {
    const list = [{ key: 'a', dist: 5 }, { key: 'b', dist: 9 }, { key: 'c', dist: 12 }, { key: 'd', dist: 400, pinned: true }];
    expect(chooseCloseups(list, { count: 2, dist: 20 })).toEqual(['d', 'a']);
    expect(chooseCloseups(list.slice(0, 3), { count: 2, dist: 10 })).toEqual(['a', 'b']);
    expect(chooseCloseups([{ key: 'a', dist: 21, shown: true }, { key: 'b', dist: 21 }], { count: 5, dist: 20 })).toEqual(['a']);
    expect(chooseCloseups(list, { count: 0, dist: 0 })).toEqual(['d']);
  });
  it('measures the distance to the box, not to its middle', () => {
    const b = [[-30, 0, 0], [6, 3, 4]];
    expect(boxDistance([-20, 1, 2], b)).toBe(0);
    expect(boxDistance([9, 1, 8], b)).toBe(5);
    expect(boxDistance([0, 30, 2], [[-1, 0, 0], [1, 3, 4]], 20)).toBeCloseTo(7);
  });
  it('turn values of the model into positions inside the range', () => {
    expect(moveValue({ range: [-1.5, 0] }, 1)).toBe(0);
    expect(moveValue({ range: [-1.5, 0] }, 0)).toBe(-1.5);
    expect(moveValue({ range: [0, 2] }, 7)).toBe(2);
    expect(moveValue({ range: null }, 12.5)).toBe(12.5);
  });
  it('are all in the loading plan', () => {
    for (const id of EQUIPMENT) for (const e of ['.glb', '.json']) expect(filesOf('equipment')).toContain('equipment/' + id + e);
    expect(filesOf('equipment')).toHaveLength(EQUIPMENT.length * 2);
  });
  it('that a device does not need are left out of the progress and can come back', () => {
    const t = createLoadTracker([{ id: 'a', required: true }, { id: 'e', required: false }], [{ id: 'f', stage: 'a', bytes: 10 }, { id: 'g', stage: 'e', bytes: 90 }]);
    t.leaveOut(['g']);
    t.start('f');
    t.done('f');
    expect(t.snapshot()).toMatchObject({ complete: true, share: 1, files: 1, totalBytes: 10 });
    t.start('g');
    expect(t.snapshot()).toMatchObject({ complete: false, files: 2, totalBytes: 100 });
  });
  it('are driven only through moves that their description knows', () => {
    const rig = readFileSync(new URL('../src/scene/rig.js', import.meta.url), 'utf8');
    const body = rig.slice(rig.indexOf('function driveEquipment'), rig.indexOf('let blockPhase'));
    for (const block of body.split("case '").slice(1)) {
      const id = block.split("'")[0];
      const info = JSON.parse(readFileSync(new URL(`../public/assets3d/equipment/${id}.json`, import.meta.url), 'utf8'));
      for (const [, name] of block.matchAll(/put\('([a-z_0-9]+)'/g)) if (name !== 'rod') expect(Object.keys(info.moves), id).toContain(name);
    }
  });
});

describe('ground', () => {
  it('patches the picture lookup and complains when three.js changed', () => {
    const sh = { fragmentShader: 'a #include <map_fragment> b' };
    patchGroundShader(sh);
    expect(sh.fragmentShader).toContain('gdMix');
    expect(() => patchGroundShader({ fragmentShader: 'x' })).toThrow();
  });
});
