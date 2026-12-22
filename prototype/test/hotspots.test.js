import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { HOTSPOTS, HOTSPOT_SCHEMA, CONTENT_CLASS, SYSTEMS, CLASS_NOTE } from '../src/learn/equipmentCatalogue.js';
import {
  validateCatalogue, catalogueInfo, createHotspotState, openHotspot, closeHotspot, tapHotspot,
  setHotspotsEnabled, hotspotView, placeOnScreen, declutter, PLACEMENT, LABEL_MAX,
} from '../src/learn/hotspots.js';
import { projectAnchors } from '../src/scene/rig.js';

const clone = () => HOTSPOTS.map((h) => ({ ...h, anchor: [...h.anchor] }));
const byId = (id) => HOTSPOTS.find((h) => h.id === id);

// Candidate records listed in USC-RIG-EQP-REG-001 §6.3–6.5 (Draft; "proposed pending approval").
const REGISTER_CANDIDATES = new Set([
  'EQ-LR-TOPDRIVE-001', 'EQ-LR-DRAWWORKS-001', 'EQ-LR-DRILLBIT-001', 'EQ-LR-STANDPIPE-001',
  'ASM-LR-DRILLSTRING-001', 'ASM-LR-BHA-001', 'EQ-LR-MUDTANK-001', 'EQ-LR-MUDPUMP-001',
  'EQ-LR-MUDPM-MOTOR-001', 'EQ-LR-MUDPM-VFD-001', 'EQ-LR-SUCTION-MAN-001', 'EQ-LR-DISCHARGE-MAN-001',
  'EQ-LR-SHAKER-001',
]);

describe('equipment hotspot catalogue (1c.1)', () => {
  it('is valid, versioned and labelled Class C', () => {
    expect(validateCatalogue(HOTSPOTS)).toEqual([]);
    expect(catalogueInfo()).toEqual({ schema: HOTSPOT_SCHEMA, class: 'C', count: HOTSPOTS.length });
    expect(CONTENT_CLASS).toBe('C');
    expect(CLASS_NOTE).toMatch(/класс C/);
    expect(HOTSPOTS.length).toBeGreaterThanOrEqual(12);
  });

  it('covers the surface part of the MVP mud-circulation chain with priority-1 markers', () => {
    // USC-RIG-EQP-REG-001 §23.5: tank → pump → standpipe → drillstring → … → return → shaker → tank
    for (const id of ['hs-mud-tanks', 'hs-mud-pump-1', 'hs-mud-pump-2', 'hs-standpipe', 'hs-top-drive',
      'hs-drill-string', 'hs-flowline', 'hs-shaker']) {
      expect(byId(id), id).toBeTruthy();
      expect(byId(id).priority, id).toBe(1);
    }
  });

  it('places every anchor on the rig site, above grade and below the crown', () => {
    // site pad: 96 m x 72 m centred at (-4, 4) (rig.js); crown at y = 47 m (rig_layout.json)
    for (const h of HOTSPOTS) {
      const [x, y, z] = h.anchor;
      expect(x, h.id).toBeGreaterThan(-52);
      expect(x, h.id).toBeLessThan(44);
      expect(z, h.id).toBeGreaterThan(-32);
      expect(z, h.id).toBeLessThan(40);
      expect(y, h.id).toBeGreaterThan(0.5);
      expect(y, h.id).toBeLessThan(47);
    }
  });

  it('points only at candidate records that exist in the equipment register, each at most once', () => {
    const used = HOTSPOTS.map((h) => h.registerCandidate).filter((r) => r !== null);
    for (const r of used) expect(REGISTER_CANDIDATES.has(r), r).toBe(true);
    expect(new Set(used).size).toBe(used.length);
  });

  it('rejects broken entries', () => {
    const dup = clone();
    dup[1].id = dup[0].id;
    expect(validateCatalogue(dup).join()).toMatch(/duplicate id/);

    const digit = clone();
    digit[0].purpose = 'Подаёт 500 галлонов в минуту.';
    expect(validateCatalogue(digit).join()).toMatch(/purpose contains a digit/);

    const english = clone();
    english[0].what = 'A steel tank.';
    expect(validateCatalogue(english).join()).toMatch(/what must be Russian text/);

    const bad = clone();
    bad[0].system = 'offshore';
    bad[1].priority = 3;
    bad[2].anchor = [0, NaN, 0];
    bad[3].label = 'Очень длинная подпись';
    bad[4].registerCandidate = 'MP-1';
    bad[5].id = 'Mud Pump';
    const text = validateCatalogue(bad).join('\n');
    expect(text).toMatch(/unknown system/);
    expect(text).toMatch(/priority must be 1 or 2/);
    expect(text).toMatch(/anchor must be/);
    expect(text).toMatch(new RegExp('label longer than ' + LABEL_MAX));
    expect(text).toMatch(/registerCandidate must be/);
    expect(text).toMatch(/id must match/);
    expect(validateCatalogue([])).toEqual(['catalogue must be a non-empty array']);
  });

  it('names a known system for every entry', () => {
    for (const h of HOTSPOTS) expect(SYSTEMS[h.system], h.id).toBeTruthy();
  });
});

describe('hotspot state', () => {
  it('opens, re-taps to close and counts each hotspot once as viewed', () => {
    const s = createHotspotState();
    expect(hotspotView(s)).toMatchObject({ enabled: true, open: null, viewed: 0, total: HOTSPOTS.length });
    expect(openHotspot(s, 'hs-shaker')).toEqual({ ok: true });
    const v = hotspotView(s);
    expect(v.open.id).toBe('hs-shaker');
    expect(v.system).toBe(SYSTEMS.mud);
    expect(tapHotspot(s, 'hs-mud-pump-1')).toEqual({ ok: true, open: 'hs-mud-pump-1' });
    expect(tapHotspot(s, 'hs-mud-pump-1')).toEqual({ ok: true, open: null });
    expect(tapHotspot(s, 'hs-shaker').open).toBe('hs-shaker');
    expect(hotspotView(s).viewed).toBe(2);
    expect(s.opens).toBe(3);
    expect(closeHotspot(s)).toBe(true);
    expect(closeHotspot(s)).toBe(false);
  });

  it('rejects unknown ids and leaves the open card unchanged', () => {
    const s = createHotspotState();
    openHotspot(s, 'hs-standpipe');
    expect(openHotspot(s, 'hs-nonexistent')).toEqual({ ok: false, reason: 'unknown' });
    expect(tapHotspot(s, 'MP-1')).toMatchObject({ ok: false, open: 'hs-standpipe' });
    expect(s.open).toBe('hs-standpipe');
  });

  it('hiding the markers closes the card and blocks opening until shown again', () => {
    const s = createHotspotState();
    openHotspot(s, 'hs-bop');
    expect(setHotspotsEnabled(s, false)).toBe(false);
    expect(s.open).toBe(null);
    expect(openHotspot(s, 'hs-bop')).toEqual({ ok: false, reason: 'disabled' });
    setHotspotsEnabled(s, true);
    expect(openHotspot(s, 'hs-bop').ok).toBe(true);
    expect(hotspotView(s).viewed).toBe(1);
  });
});

describe('hotspot screen placement', () => {
  const vp = { width: 1000, height: 500 };

  it('maps normalised device coordinates to CSS pixels', () => {
    expect(placeOnScreen({ x: 0, y: 0, z: 0.5, distance: 10, behind: false }, vp)).toMatchObject({ visible: true, left: 500, top: 250 });
    expect(placeOnScreen({ x: -1, y: 1, z: 0.5, distance: 10, behind: false }, vp)).toMatchObject({ visible: true, left: 0, top: 0 });
    expect(placeOnScreen({ x: 1, y: -1, z: 0.5, distance: 10, behind: false }, vp)).toMatchObject({ visible: true, left: 1000, top: 500 });
  });

  it('hides anchors behind the camera, beyond the far plane or off screen', () => {
    expect(placeOnScreen({ x: 0, y: 0, z: 0.5, distance: 10, behind: true }, vp).visible).toBe(false);
    expect(placeOnScreen({ x: 0, y: 0, z: 1.2, distance: 10, behind: false }, vp).visible).toBe(false);
    expect(placeOnScreen({ x: 1 + PLACEMENT.margin * 2, y: 0, z: 0.5, distance: 10, behind: false }, vp).visible).toBe(false);
    expect(placeOnScreen({ x: 0, y: -1.5, z: 0.5, distance: 10, behind: false }, vp).visible).toBe(false);
    expect(placeOnScreen({ x: NaN, y: 0, z: 0.5, distance: 10, behind: false }, vp).visible).toBe(false);
    expect(placeOnScreen(null, vp).visible).toBe(false);
  });

  it('hides markers whose centre lies under a UI panel', () => {
    const panel = { left: 600, top: 0, right: 1000, bottom: 500 };
    const p = (x) => ({ x, y: 0, z: 0.5, distance: 10, behind: false });
    expect(placeOnScreen(p(0.5), vp, PLACEMENT, [panel]).visible).toBe(false); // left = 750
    expect(placeOnScreen(p(0), vp, PLACEMENT, [panel]).visible).toBe(true); // left = 500
    expect(placeOnScreen(p(0.5), vp).visible).toBe(true);
  });

  it('fades and shrinks distant markers within fixed limits', () => {
    const near = placeOnScreen({ x: 0, y: 0, z: 0.5, distance: PLACEMENT.nearM - 1, behind: false }, vp);
    const far = placeOnScreen({ x: 0, y: 0, z: 0.5, distance: PLACEMENT.farM + 100, behind: false }, vp);
    const mid = placeOnScreen({ x: 0, y: 0, z: 0.5, distance: (PLACEMENT.nearM + PLACEMENT.farM) / 2, behind: false }, vp);
    expect(near).toMatchObject({ opacity: 1, scale: 1 });
    expect(far.opacity).toBeCloseTo(PLACEMENT.minOpacity, 10);
    expect(far.scale).toBeCloseTo(PLACEMENT.minScale, 10);
    expect(mid.opacity).toBeLessThan(1);
    expect(mid.opacity).toBeGreaterThan(far.opacity);
  });

  it('declutters overlapping markers by open card, priority, then distance', () => {
    const at = (id, priority, distance, left, top, visible = true) => ({ id, priority, distance, place: { visible, left, top } });
    const items = [
      at('a', 2, 10, 100, 100), // overlaps b, lower priority
      at('b', 1, 50, 110, 100),
      at('c', 1, 30, 300, 300), // overlaps d, nearer
      at('d', 1, 60, 305, 302),
      at('e', 2, 5, 600, 100), // alone
      at('f', 1, 5, 600, 100, false), // not on screen
    ];
    expect([...declutter(items, 34)].sort()).toEqual(['b', 'c', 'e']);
    expect([...declutter(items, 34, 'a')].sort()).toEqual(['a', 'c', 'e']);
    expect([...declutter(items, 5)].sort()).toEqual(['a', 'b', 'c', 'd', 'e']);
  });
});

describe('hotspot anchors in the default views', () => {
  // the scene's initial camera (rig.js): position (44, 24, 50) looking at (-3, 9, 4)
  function camera(aspect, fov, pullBack = 1) {
    const c = new THREE.PerspectiveCamera(fov, aspect, 0.3, 2000);
    const target = new THREE.Vector3(-3, 9, 4);
    c.position.set(44, 24, 50).sub(target).multiplyScalar(pullBack).add(target);
    c.lookAt(target);
    c.updateMatrixWorld();
    c.updateProjectionMatrix();
    return c;
  }
  const anchors = HOTSPOTS.map((h) => h.anchor);

  it('shows every marker on a desktop screen at the start (before decluttering)', () => {
    const p = projectAnchors(camera(1280 / 800, 45), anchors);
    const vp = { width: 1280, height: 800 };
    p.forEach((q, i) => expect(placeOnScreen(q, vp).visible, HOTSPOTS[i].id).toBe(true));
  });

  it('keeps the mud-circulation markers on a portrait phone screen at the start', () => {
    // rig.js on portrait screens: fov 62, camera pulled back 1.35x, view offset 20 % up
    const c = camera(412 / 915, 62, 1.35);
    c.setViewOffset(412, 915, 0, Math.round(915 * 0.2), 412, 915);
    c.updateProjectionMatrix();
    const p = projectAnchors(c, anchors);
    HOTSPOTS.forEach((h, i) => {
      if (h.priority === 1) expect(placeOnScreen(p[i], { width: 412, height: 915 }).visible, h.id).toBe(true);
    });
  });

  it('reports anchors behind the camera', () => {
    const c = new THREE.PerspectiveCamera(45, 1, 0.3, 2000);
    c.position.set(0, 10, 0);
    c.lookAt(0, 10, -10);
    c.updateMatrixWorld();
    const [front, back] = projectAnchors(c, [[0, 10, -20], [0, 10, 20]]);
    expect(front.behind).toBe(false);
    expect(front.distance).toBeCloseTo(20, 6);
    expect(Math.abs(front.x)).toBeLessThan(1e-9);
    expect(back.behind).toBe(true);
  });
});
