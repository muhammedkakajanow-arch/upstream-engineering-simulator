import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { MODELS, START, buildSiteNav, sourceDigest } from '../tools/build_nav.mjs';
import { buildNavGrid, encodeNavGrid, decodeNavGrid, floorAt, nearestFloor, openGround } from '../src/nav/navGrid.js';
import * as THREE from 'three';
import { createCameraDirector, groundBehind } from '../src/nav/cameraDirector.js';
import { createWalker, stepWalker, look, freeRun, openHeading, WALK } from '../src/nav/walker.js';
import { rayBox, pickItem, frameBox, overlapShare } from '../src/nav/picking.js';
import { VIEW_HINTS } from '../src/nav/views.js';
import { OFFSHORE_HOTSPOTS } from '../src/learn/offshoreCatalogue.js';
import { HOTSPOTS } from '../src/learn/equipmentCatalogue.js';
import { CREW, CREW_OFFSHORE, CREW_PLATFORM, CREW_VESSEL, ROLES, crewCard, validateCrew } from '../src/learn/crewCatalogue.js';
import { LANGS, DEFAULT_LANG, setLang } from '../src/i18n/i18n.js';
import { LOCALES } from '../src/i18n/locales/index.js';
import { routePoint } from '../src/scene/crew.js';
import { PAD_LOOP, wheelTracks } from '../src/scene/vehicles.js';

const buf = readFileSync(MODELS + 'site_nav.bin');
const nav = decodeNavGrid(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));

// a box as 12 triangles
function box(x0, y0, z0, x1, y1, z1) {
  const v = [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]];
  const f = [[0, 1, 2], [0, 2, 3], [4, 6, 5], [4, 7, 6], [0, 5, 1], [0, 4, 5], [1, 6, 2], [1, 5, 6], [2, 7, 3], [2, 6, 7], [3, 4, 0], [3, 7, 4]];
  return f.flatMap((t) => t.flatMap((i) => v[i]));
}
const small = (tris, extra = {}) => buildNavGrid(tris, { minX: 0, maxX: 12, minZ: 0, maxZ: 12, start: [1.5, 1.5], ...extra });

describe('navigation grid', () => {
  it('climbs stairs, blocks walls and needs headroom', () => {
    const tris = [];
    for (let i = 0; i < 6; i++) tris.push(...box(4 + i * 0.3, 0, 4, 9, (i + 1) * 0.2, 7)); // stairs up to a 1.2 m deck
    tris.push(...box(0, 0, 9, 12, 3, 9.3)); // wall across the site
    tris.push(...box(9.5, 1.2, 1, 11.5, 1.4, 3)); // low shelf: no headroom below
    const g = small(tris);
    expect(nearestFloor(g, 7.5, 5.5, 1.2, 0.5, 0.1)[1]).toBeCloseTo(1.2, 2);
    expect(floorAt(g, 5, 10.5, 0)).toBe(null); // behind the wall: free, but cut off
    expect(openGround(g, 5, 10.5)).toBe(false);
    expect(floorAt(g, 2, 8.9, 0)).toBe(null); // open ground, but no room for a body
    expect(openGround(g, 2, 8.9)).toBe(true);
    expect(floorAt(g, 10.5, 2, 0)).toBe(null);
    expect(openGround(g, 6, 9.15)).toBe(false);
  });
  it('does not reach a deck without stairs', () => {
    const g = small(box(5, 0, 5, 9, 1.1, 9));
    expect(floorAt(g, 7, 7, 1.1)).toBe(null);
    expect(floorAt(g, 2, 2, 0)).toBe(0);
  });
  it('survives encoding and rejects damaged files', () => {
    const g = small(box(5, 0, 5, 9, 0.3, 9));
    const e = encodeNavGrid(g);
    const d = decodeNavGrid(e);
    expect([d.nx, d.nz, d.cell]).toEqual([g.nx, g.nz, g.cell]);
    expect([...d.index]).toEqual([...g.index]);
    expect([...d.height]).toEqual([...g.height]);
    expect([...d.open]).toEqual([...g.open]);
    expect(() => decodeNavGrid(e.slice(0, 60))).toThrow(/truncated/);
    expect(() => decodeNavGrid(new ArrayBuffer(80))).toThrow(/unknown/);
  });
});

describe('committed site navigation', () => {
  it('was built from the committed models (run node tools/build_nav.mjs after geometry changes)', () => {
    expect(JSON.parse(readFileSync(MODELS + 'site_nav.json', 'utf8')).digest).toBe(sourceDigest());
  });
  it('is reproducible', () => {
    expect(Buffer.from(encodeNavGrid(buildSiteNav())).equals(buf)).toBe(true);
  }, 30000);
  it.each([
    ['gate', 4, 44, 0], ['drill floor', 3.3, 3, 7], ['stair landing', 7.3, -12.8, 3.5], ['doghouse bridge', 2.5, -8.3, 7], ['tank deck', 4, 14, 2.77],
    ['well', 2, 2.4, 0], ['camp', 36.4, 40.1, 0.07], ['workshop', -42, 38, 0.09], ['generators', -29, -4.2, 0], ['between the pumps', -8.4, 22, 0], ['water pit', 38, -21, 0],
  ])('reaches the %s on foot from the gate', (_, x, z, y) => {
    expect(nearestFloor(nav, x, z, y, 1.2, 0.3)).not.toBe(null);
  });
  it('keeps the player out of solid equipment and out of the water pit', () => {
    for (const [x, z] of [[-29, 4.2], [-32, 1.4], [3, 14], [-14, 22], [38, -30], [-50, -38], [24, 35]]) expect(floorAt(nav, x, z, 0)).toBe(null);
  });
  it('lets a walker into the switch house and along the cabinets to its far end', () => {
    const w = createWalker(-33.8, 0, 8.2, 0); // facing the door
    for (let i = 0; i < 300 && w.z > 5.35; i++) stepWalker(w, { forward: 1, right: 0 }, nav, 1 / 30);
    expect(w.y).toBeCloseTo(0.2, 1);
    w.yaw = -Math.PI / 2;
    for (let i = 0; i < 400; i++) stepWalker(w, { forward: 1, right: 0 }, nav, 1 / 30);
    expect(w.x).toBeGreaterThan(-23.6); expect(w.x).toBeLessThan(-22.9); expect(w.y).toBeCloseTo(0.2, 1);
  });
  it('lets a walker climb from the ground to the drill floor through the open gate', () => {
    const w = createWalker(7.3, 0, -19.5, Math.PI); // facing +z
    for (let i = 0; i < 1200 && w.z < -7.2; i++) stepWalker(w, { forward: 1, right: 0 }, nav, 1 / 30);
    expect(w.y).toBeCloseTo(7, 1);
    look(w, Math.PI / 2 - (w.yaw - Math.PI), 0); // any heading; now steer to -x explicitly
    w.yaw = Math.PI / 2;
    for (let i = 0; i < 90; i++) stepWalker(w, { forward: 1, right: 0 }, nav, 1 / 30);
    expect(w.x).toBeLessThan(5.5);
    expect(w.y).toBeCloseTo(7, 1);
  });
});

describe('walker', () => {
  const free = small([]);
  it('moves where it looks, at walking or running speed', () => {
    const w = createWalker(6, 0, 9, 0);
    for (let i = 0; i < 60; i++) stepWalker(w, { forward: 1, right: 0 }, free, 1 / 60);
    expect(w.z).toBeLessThan(9 - WALK.speed * 0.85);
    expect(Math.abs(w.x - 6)).toBeLessThan(1e-6);
    const r = createWalker(2, 0, 6, 0);
    for (let i = 0; i < 60; i++) stepWalker(r, { forward: 0, right: 1, run: true }, free, 1 / 60);
    expect(r.x).toBeGreaterThan(2 + WALK.run * 0.85);
  });
  it('does not depend much on the frame rate and never leaves the grid', () => {
    const run = (dt) => { const w = createWalker(6, 0, 10, 0.4); for (let t = 0; t < 1.5 - 1e-9; t += dt) stepWalker(w, { forward: 1, right: 0 }, free, dt); return w; };
    const a = run(1 / 60), b = run(0.25);
    expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeLessThan(0.12);
    const w = createWalker(6, 0, 6, 0);
    for (let i = 0; i < 400; i++) stepWalker(w, { forward: 1, right: 0, run: true }, free, 0.05);
    expect(w.z).toBeGreaterThan(0);
  });
  it('slides along walls instead of sticking or passing through', () => {
    const g = small(box(0, 0, 3, 12, 3, 3.3));
    const w = createWalker(3, 0, 8, 0);
    const south = small(box(0, 0, 3, 12, 3, 3.3), { start: [3, 8] });
    w.yaw = -0.7;
    for (let i = 0; i < 200; i++) stepWalker(w, { forward: 1, right: 0 }, south, 1 / 30);
    expect(w.z).toBeGreaterThan(3.3);
    expect(w.x).toBeGreaterThan(6);
    expect(g.nx).toBe(80);
  });
  it('finds a heading with room to walk', () => {
    const g = small(box(0, 0, 3, 12, 3, 3.3), { start: [3, 8] });
    expect(freeRun(g, 6, 0, 4, 0)).toBeLessThan(1);
    const a = openHeading(g, 6, 0, 4, 0);
    expect(freeRun(g, 6, 0, 4, a)).toBeGreaterThanOrEqual(3.5);
  });
  it('limits the look angle', () => {
    const w = createWalker();
    look(w, 10, 9);
    expect(w.pitch).toBe(WALK.pitchMax);
    expect(Math.abs(w.yaw)).toBeLessThanOrEqual(Math.PI);
  });
});

describe('camera behind the shoulder', () => {
  const canvas = () => ({ style: {}, addEventListener() {}, removeEventListener() {}, setPointerCapture() {}, getRootNode: () => canvas(), clientWidth: 400, clientHeight: 700 });
  it('knows how high the steps behind the back are', () => {
    expect(groundBehind(nav, { x: 20, y: 0, z: 20 }, 0, 1, 3)).toBe(0);
    const [x, y, z] = nearestFloor(nav, 7.1, -14.6, 2, 2, 0.1), w = { x, y, z };
    expect(groundBehind(nav, w, 0, 1, 1.8)).toBeGreaterThan(w.y + 0.9);
  });
  it('stays above the steps all the way down the stair of the drill floor', () => {
    const camera = new THREE.PerspectiveCamera(), d = createCameraDirector(camera, canvas());
    d.setGrid(nav);
    d.clearAt = (x, y, z) => floorAt(nav, x, z, y - 1.4, 1.6, 9) !== null;
    d.setThird(true);
    expect(d.enterWalk({ x: 7.1, y: 5, z: -9.6, yaw: 0, faceItem: true })).toBe(true);
    d.input.forward = 1;
    let least = 9, far = 0;
    for (let i = 0; i < 260; i++) {
      d.update(1 / 60);
      const p = camera.position, under = floorAt(nav, p.x, p.z, p.y, 0.3, 9);
      if (under !== null) least = Math.min(least, p.y - under);
      far = Math.max(far, Math.hypot(p.x - d.walker.x, p.z - d.walker.z));
    }
    expect(d.walker.y).toBeLessThan(1);
    expect(least).toBeGreaterThan(0.3);
    expect(far).toBeGreaterThan(1.5);
  });
});

describe('camera behind somebody in a room', () => {
  const canvas = () => ({ style: {}, addEventListener() {}, removeEventListener() {}, setPointerCapture() {}, getRootNode: () => canvas(), clientWidth: 400, clientHeight: 700 });
  it("stays inside the driller's cabin, wherever one looks, and still shows more than the neck", () => {
    const camera = new THREE.PerspectiveCamera(), d = createCameraDirector(camera, canvas()), [room] = d.place.rooms;
    d.setGrid(nav);
    d.clearAt = (x, y, z) => floorAt(nav, x, z, y - 1.4, 1.6, 9) !== null;
    d.setThird(true);
    expect(d.enterWalk({ x: -4.46, y: 7.07, z: 4.57, yaw: 0, faceItem: true })).toBe(true);
    for (let yaw = -3; yaw < 3.1; yaw += 0.3) for (const pitch of [-0.9, -0.3, 0.2]) {
      Object.assign(d.walker, { yaw, pitch });
      for (let i = 0; i < 90; i++) d.update(1 / 60);
      const p = camera.position, w = d.walker;
      expect(p.x > room.x[0] && p.x < room.x[1] && p.z > room.z[0] && p.z < room.z[1] && p.y < room.y[1], `${yaw} ${pitch}: ${p.toArray()}`).toBe(true);
      if (Math.abs(yaw + Math.PI / 2) < 1) expect(Math.hypot(p.x - w.x, p.y - w.eyeY, p.z - w.z), `${yaw} ${pitch}`).toBeGreaterThan(0.8);
    }
  });
});

describe('picking and framing', () => {
  const by = (id) => HOTSPOTS.find((h) => h.id === id);
  const surface = HOTSPOTS.filter((h) => !h.underground);
  it('intersects boxes', () => {
    expect(rayBox([0, 0, -5], [0, 0, 1], [[-1, -1, -1], [1, 1, 1]])).toBeCloseTo(4);
    expect(rayBox([0, 3, -5], [0, 0, 1], [[-1, -1, -1], [1, 1, 1]])).toBe(null);
    expect(rayBox([0, 0, 0], [1, 0, 0], [[-1, -1, -1], [1, 1, 1]])).toBe(0);
  });
  it('prefers equipment nested in the mast over the mast itself', () => {
    const o = [30, 28, 0.2], d = [-1, 0, 0];
    expect(pickItem(surface, o, d).item.id).toBe('hs-top-drive');
    expect(pickItem(surface, [30, 20, 2.6], d).item.id).toBe('hs-mast');
  });
  it('a tap from the overview on a visible centre selects that equipment', () => {
    for (const id of ['hs-mud-pump-1', 'hs-camp', 'hs-water-pit', 'hs-workshop', 'hs-crane', 'hs-fuel-tank', 'hs-warehouse']) {
      const b = by(id).bounds;
      const c = [0, 1, 2].map((i) => (b[0][i] + b[1][i]) / 2);
      c[1] = b[1][1] - 0.2;
      const o = [c[0] + 6, 60, c[2] + 14];
      const v = c.map((x, i) => x - o[i]);
      const l = Math.hypot(...v);
      expect(pickItem(surface, o, v.map((x) => x / l)).item.id, id).toBe(id);
    }
    expect(pickItem(surface, [0, 50, 200], [0, 1, 0])).toBe(null);
  });
  it('frames every item from above ground at a sensible distance', () => {
    for (const h of surface) {
      const f = frameBox(h.bounds, { vfov: 0.78, hfov: 1.0, azimuth: 0.7, hint: VIEW_HINTS[h.id] || null });
      expect(f.pos.every(Number.isFinite), h.id).toBe(true);
      expect(f.pos[1], h.id).toBeGreaterThan(1.4);
      const d = Math.hypot(...f.pos.map((v, i) => v - f.target[i]));
      expect(d, h.id).toBeGreaterThan(4);
      expect(d, h.id).toBeLessThan(135);
    }
    for (const id of Object.keys(VIEW_HINTS)) expect(by(id) || OFFSHORE_HOTSPOTS.find((h) => h.id === id), id).toBeTruthy();
  });
  it('looks from a side that nothing blocks', () => {
    const target = [[-1, 0, -1], [1, 2, 1]];
    const wall = [[-6, 0, 3], [6, 12, 4]];
    const f = frameBox(target, { vfov: 0.8, hfov: 0.8, azimuth: 0, blockers: [wall] });
    const d = f.target.map((v, i) => v - f.pos[i]);
    const l = Math.hypot(...d);
    const t = rayBox(f.pos, d.map((v) => v / l), wall);
    expect(t === null || t > l).toBe(true);
    expect(overlapShare([[0, 0, 0], [1, 1, 1]], [[0, 0, 0], [2, 2, 2]])).toBe(1);
  });
});

describe('people and vehicles stay on free ground', () => {
  it('crew catalogue is valid and Class C', () => {
    expect(Object.keys(ROLES).length).toBeGreaterThan(8);
    const everyone = [...CREW, ...CREW_OFFSHORE, ...CREW_PLATFORM, ...CREW_VESSEL]; // no role without a person
    for (const role of Object.keys(ROLES)) expect(everyone.some((c) => c.role === role), role).toBe(true);
    for (const { id } of LANGS) {
      expect(validateCrew(CREW, id), id).toEqual([]);
      expect(Object.keys(LOCALES[id].crew), id).toEqual(Object.keys(ROLES));
    }
    expect(validateCrew([{ id: 'x', role: 'nobody', place: [0, 0, 0] }, { id: 'x', role: 'driller', anim: 'walk' }]).join()).toMatch(/unknown role.*duplicate id.*no place or route/);
  });
  it('a crew card follows the selected language', () => {
    setLang('en', { persist: false });
    const card = crewCard('crew-driller');
    expect(card).toEqual({ id: 'crew-driller', title: 'Driller', what: ROLES.driller.what, task: ROLES.driller.task });
    setLang('ru', { persist: false });
    expect([card.title, ROLES.driller.title]).toEqual(['Бурильщик', 'Бурильщик']);
    setLang(DEFAULT_LANG, { persist: false });
    expect(crewCard('crew-nobody')).toBe(null);
  });
  it('standing people are on a floor', () => {
    for (const c of CREW.filter((k) => k.place && k.id !== 'crew-derrickman')) expect(nearestFloor(nav, c.place[0], c.place[2], c.place[1], 0.6, 0.35), c.id).not.toBe(null);
  });
  it('walking routes never cross equipment', () => {
    for (const c of CREW.filter((k) => k.route)) {
      const len = routePoint(c.route, 0).length;
      for (let d = 0; d < len; d += 0.4) { const p = routePoint(c.route, d); expect(floorAt(nav, p.x, p.z, 0), `${c.id} at ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`).not.toBe(null); }
    }
  });
  it('the pad round of the pickup is clear over its full width', () => {
    expect(PAD_LOOP.length).toBeGreaterThan(8);
    for (const track of wheelTracks()) for (let i = 0; i < track.length; i += 4) expect(openGround(nav, track[i][0], track[i][1]) || floorAt(nav, track[i][0], track[i][1], 0.25, 0.4, 0.4) !== null, `${track[i][0].toFixed(1)}, ${track[i][1].toFixed(1)}`).toBe(true);
  });
  it('starts at the gate', () => { expect(floorAt(nav, START[0], START[1], 0)).toBe(0); });
});
