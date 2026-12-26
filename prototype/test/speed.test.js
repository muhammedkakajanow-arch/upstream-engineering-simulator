// ROADMAP 1d.9: kept shadows, the careful step of resolution and the speed test.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { GOVERNOR, QUALITY_TIERS, TRIAL, createGovernor } from '../src/core/quality.js';
import { SPEED, SPEED_TRIALS, SPEED_VIEWS, createSampler, limits, screenRate, verdict, viewsFrom } from '../src/core/speedTest.js';
import { createCasterWatch } from '../src/scene/shadowCache.js';
import { placeLabels } from '../src/learn/hotspots.js';
import { t, setLang } from '../src/i18n/i18n.js';

describe('kept shadows: what moves and what stands still', () => {
  const build = () => {
    const root = new THREE.Group(), mesh = (name) => { const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial()); m.name = name; m.castShadow = true; root.add(m); return m; };
    const house = mesh('house'), truck = mesh('truck'), glass = mesh('glass');
    glass.castShadow = false;
    const crew = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial(), 3);
    crew.name = 'crew'; crew.castShadow = true; root.add(crew);
    const scan = (w, light) => { root.updateMatrixWorld(true); return w.scan(root, light); };
    return { root, house, truck, crew, scan };
  };
  const names = (l) => l.map((o) => o.name);
  it('draws everything once and then only what changed place', () => {
    const { truck, crew, scan } = build(), w = createCasterWatch(5);
    expect(scan(w)).toEqual({ fresh: true, moved: false });
    expect(names(w.still)).toEqual(['house', 'truck', 'crew']);
    expect(scan(w)).toEqual({ fresh: false, moved: false });
    truck.position.x = 2;
    expect(scan(w)).toEqual({ fresh: true, moved: true }); // its shadow has to leave the kept map
    expect([names(w.moving), names(w.still)]).toEqual([['truck'], ['house', 'crew']]);
    truck.position.x = 3;
    expect(scan(w)).toEqual({ fresh: false, moved: true });
    crew.setMatrixAt(1, new THREE.Matrix4().makeTranslation(1, 0, 0)); crew.instanceMatrix.needsUpdate = true;
    scan(w);
    expect(names(w.moving)).toEqual(['truck', 'crew']);
  });
  it('takes something that has come to rest back into the kept map', () => {
    const { truck, scan } = build(), w = createCasterWatch(3);
    scan(w); truck.position.x = 1; scan(w);
    const seen = []; for (let i = 0; i < 4; i++) seen.push(scan(w).fresh);
    expect(seen).toEqual([false, false, true, false]);
    expect(w.moving).toEqual([]);
  });
  it('sees hands that move while the person stays in place (1h.5)', () => {
    const { truck, scan } = build(), w = createCasterWatch(3);
    truck.userData.motion = 0;
    scan(w);
    expect(scan(w)).toEqual({ fresh: false, moved: false });
    truck.userData.motion = 1;
    expect(scan(w)).toEqual({ fresh: true, moved: true });
    truck.userData.motion = 2;
    expect(scan(w)).toEqual({ fresh: false, moved: true });
  });
  it('notices what appears, disappears or gets another shape, and a change of the light', () => {
    const { root, house, scan } = build(), w = createCasterWatch(5);
    scan(w, 'a');
    house.visible = false;
    expect(scan(w, 'a').fresh).toBe(true);
    house.visible = true;
    expect(scan(w, 'a').fresh).toBe(true);
    expect(scan(w, 'a').fresh).toBe(false);
    expect(scan(w, 'b').fresh).toBe(true);
    house.geometry = new THREE.BoxGeometry(2, 1, 1);
    expect(scan(w, 'b')).toEqual({ fresh: true, moved: true });
    root.visible = false;
    expect(scan(w, 'b').fresh).toBe(true);
    expect(w.still.length + w.moving.length).toBe(0);
    w.forget();
    expect(scan(w, 'b').fresh).toBe(true);
  });
});

describe('automatic quality: one careful step of resolution', () => {
  const run = (g, fps, seconds, where = 'a') => { const at = []; for (let s = 0; s < seconds; s += 0.05) if (g.step(typeof fps === 'function' ? fps(g) : fps, 0.05, where)) at.push(g.level); return at; };
  const make = (tier = 'medium') => createGovernor(QUALITY_TIERS[tier], { wish: TRIAL.wish });
  it('keeps the step when the picture gains from it and does not go back', () => {
    const g = make();
    expect(run(g, (x) => (x.now.pixelRatio < 1.5 ? 59 : 48), 120)).toEqual([1]);
    expect(g.now.pixelRatio).toBe(1.25);
  });
  it('takes the step back when it does not help, and leaves it at that', () => {
    const g = make();
    expect(run(g, 48, 120)).toEqual([1, 0]);
    expect(g.now.pixelRatio).toBe(1.5);
  });
  it('never makes the picture coarser than 1.25 for this reason', () => {
    const g = make('high');
    run(g, (x) => 40 + x.level * 4, 300);
    expect(g.now.pixelRatio).toBe(TRIAL.least);
  });
  it('does not touch a smooth picture and forgets a trial when the view changes', () => {
    const g = make();
    expect(run(g, 59, 120)).toEqual([]);
    expect(run(g, 48, TRIAL.after * 2 + 0.5)).toEqual([1]); // the first window still holds smooth seconds
    expect(g.trying).toBe(true);
    expect(run(g, 60, 0.05, 'b')).toEqual([0]);
    expect(g.trying).toBe(false);
  });
  it('still helps a device that cannot keep up at all', () => {
    const g = make();
    run(g, 15, 60);
    expect(g.exhausted).toBe(true);
    expect(g.level).toBe(g.levels - 1);
    expect(GOVERNOR.low).toBeLessThan(TRIAL.wish);
  });
});

describe('speed test', () => {
  const feed = (s, list) => { let done = false, n = 0; while (!done && n < 5000) { done = s.push(list[n % list.length], 5); n += 1; } return s.result(); };
  it('counts pictures per second, late pictures and the slowest ones', () => {
    expect(feed(createSampler(), [1 / 60])).toMatchObject({ fps: 60, late: 0, slow: 17, work: 5 });
    const uneven = feed(createSampler(), [1 / 60, 1 / 60, 1 / 30]);
    expect(uneven).toMatchObject({ fps: 45, late: 33, slow: 33 });
    expect(verdict(uneven)).toBe('fair');
  });
  it('does not take a page in the background for a slow picture', () => {
    const s = createSampler();
    for (let i = 0; i < 100; i++) s.push(1 / 60);
    s.push(0.25);
    expect(feed(s, [1 / 60]).fps).toBe(60);
    const never = createSampler();
    let n = 0; while (!never.push(0.25)) n += 1;
    expect(n).toBeLessThan(20);
    expect(never.result()).toBe(null);
  });
  it('reads the rate of the screen from the most regular view', () => {
    expect(screenRate([{ typical: 16.7 }, { typical: 33 }, null])).toBe(60);
    expect(screenRate([{ typical: 8.33 }])).toBe(120);
    expect(screenRate([{ typical: 21 }])).toBe(null);
    expect(screenRate([])).toBe(null);
  });
  it('says what held the overview back', () => {
    const at = (fps) => ({ fps });
    expect(limits(at(60), at(60), at(60))).toBe(null);
    expect(limits(at(48), at(58), at(49))).toBe('shadows');
    expect(limits(at(48), at(49), at(58))).toBe('pixels');
    expect(limits(at(40), at(50), at(50))).toBe('both');
    expect(limits(at(48), at(49), at(50))).toBe('other');
    expect(limits(at(48), at(49), null)).toBe(null); // not measured, so nothing is claimed
  });
  it('begins where the visitor is, covers both environments and has a name for everything in both languages', () => {
    expect(viewsFrom('offshore')[0].environment).toBe('offshore');
    expect(viewsFrom('offshore')).toHaveLength(SPEED_VIEWS.length);
    expect(SPEED.measure * (SPEED_VIEWS.length + SPEED_TRIALS.length)).toBeLessThan(60);
    for (const l of ['en', 'ru']) {
      setLang(l);
      for (const v of [...SPEED_VIEWS, ...SPEED_TRIALS]) expect(t('ui.speed.view.' + v.id)).not.toMatch(/^ui\./);
      for (const k of ['shadows', 'pixels', 'both', 'other']) expect(t('ui.speed.why.' + k)).not.toMatch(/^ui\./);
    }
    setLang('en');
  });
});

describe('names of markers', () => {
  it('stay away from other words on the picture', () => {
    const items = [{ id: 'a', priority: 1, distance: 10, labelW: 80, place: { left: 100, top: 100, visible: true } }];
    expect(placeLabels(items).has('a')).toBe(true);
    expect(placeLabels(items, null, 400, [{ left: 140, right: 220, top: 95, bottom: 118 }]).has('a')).toBe(false);
    expect(placeLabels(items, null, 400, [{ left: 140, right: 220, top: 125, bottom: 148 }]).has('a')).toBe(true);
  });
});
