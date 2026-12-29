// Daylight worked out before (ROADMAP 1h.9): the blocks fit the models, say what one would expect, and stay away from the game.
import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { existsSync, readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { daylightAt, eyesAt, readDaylight, writeDaylight, STEPS } from '../src/scene/daylight.js';
import { applyWorldFx, daylightHere, fxUniforms, setDaylight, stepDaylight, useDaylight } from '../src/scene/worldFx.js';
import { planOf } from '../src/core/loadPlan.js';
import { QUALITY_TIERS } from '../src/core/quality.js';
import { createTracer, lampsOf, lightLayer, recipeOf, RECIPES, roomLamps, smooth, spread } from '../tools/build_light.mjs';
import { lightDigest } from '../tools/build_nav.mjs';

const FILES = { site: 'models/site_light.bin', jackup: 'offshore/jackup_light.bin', platform: 'offshore/platform_light.bin' };
const read = (f) => readFileSync(new URL('../public/assets3d/' + f, import.meta.url));
const block = (place) => { const b = inflateSync(read(FILES[place])); return readDaylight(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };
const blocks = Object.fromEntries(Object.keys(FILES).map((p) => [p, Object.assign(block(p), { at: [0, 0, 0] })]));
const at = (place, ...p) => daylightAt(blocks[place], ...p);

/** Triangles of a box seen from outside. */
const boxOf = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).toNonIndexed().translate(x, y, z).attributes.position.array;
const join = (...parts) => Float32Array.from(parts.flatMap((p) => [...p]));

describe('the blocks of the three installations', () => {
  it('were worked out from the models as they are now (else: node tools/build_light.mjs <place>)', () => {
    const recipes = JSON.parse(readFileSync(RECIPES, 'utf8'));
    for (const place of Object.keys(FILES)) expect(recipes[place], place).toEqual(recipeOf(place, lightDigest(place)));
  });
  it('are loaded with the environment they belong to, after the start, and stay small', () => {
    expect(planOf('onshore').filesOf('textures')).toContain(FILES.site);
    for (const f of [FILES.jackup, FILES.platform]) expect(planOf('offshore').filesOf('textures')).toContain(f);
    for (const f of Object.values(FILES)) expect(existsSync(new URL('../public/assets3d/' + f, import.meta.url))).toBe(true);
    expect(Object.values(FILES).reduce((s, f) => s + read(f).length, 0)).toBeLessThan(500e3);
  });
  it('are open to the sky outside, darker under a deck, and lit by lamps in rooms', () => {
    expect(at('site', 20, 1.7, 25)).toMatchObject({ lamps: 0, room: 0 });
    expect(at('site', 20, 1.7, 25).up).toBeGreaterThan(0.85);
    expect(at('site', 0, 3, 0).up).toBeLessThan(0.6); // under the drill floor
    expect(at('jackup', 40, 1.7, 22).up).toBeGreaterThan(0.7);
    const hull = at('jackup', 30, -3, 2), cellar = at('jackup', -8, -8.5, 0);
    expect(hull.up).toBeLessThan(0.15);
    expect(hull.lamps).toBeGreaterThan(0.1);
    expect(hull.room).toBeGreaterThan(0.9);
    expect(cellar.up).toBeLessThan(hull.up + 0.4);
    expect(cellar.room).toBeLessThan(0.1); // a deck without walls
    expect(at('platform', 10, 9, -8).room).toBeGreaterThan(0.9); // the control room
    expect(at('platform', -10, 1.7, 1).up).toBeLessThan(0.35);
    expect(at('platform', -10, 1.7, 1).room).toBeLessThan(0.1);
  });
  it('end somewhere: beyond them everything is in the open', () => {
    expect(at('platform', 500, 0, 0)).toEqual({ up: 1, side: 1, lamps: 0, room: 0 });
  });
});

describe('eyes that get used to the shade', () => {
  const open = [20, 1.7, 25];
  it('open where it is dark, not outside, and not at night', () => {
    expect(eyesAt(blocks.site, open)).toBeCloseTo(1, 1);
    const deck = eyesAt(blocks.platform, [-10, 1.7, 1]);
    expect(deck).toBeGreaterThan(1.05);
    expect(deck).toBeLessThanOrEqual(1.5);
    expect(eyesAt(blocks.platform, [-10, 1.7, 1], 1)).toBe(1);
  });
  it('open wider when the electric light goes out in a room', () => {
    const room = [30, -3, 2];
    expect(eyesAt(blocks.jackup, room, 0, 0)).toBeGreaterThan(eyesAt(blocks.jackup, room, 0, 1));
  });
});

describe('the tool', () => {
  const grid = { nx: 10, ny: 6, nz: 10, x0: -3, y0: 0, z0: -3, cell: 0.6 };
  it('writes and reads the same numbers', () => {
    const n = 4 * 3 * 2, rows = [0, 1, 2, 3].map((k) => Uint8Array.from({ length: n }, (_, q) => (q * 7 + k * 3) % (STEPS + 1)));
    const d = readDaylight(writeDaylight({ nx: 4, ny: 3, nz: 2, min: [1, 2, 3], cell: 0.5 }, rows));
    expect([d.nx, d.ny, d.nz, d.min, d.cell]).toEqual([4, 3, 2, [1, 2, 3], 0.5]);
    for (let q = 0; q < n; q++) for (let k = 0; k < 4; k++) expect(Math.round((d.data[q * 4 + k] / 255) * STEPS)).toBe(rows[k][q]);
    expect(() => readDaylight(new ArrayBuffer(64))).toThrow(/not such a file/);
  });
  it('sees less of the sky under a roof than beside it', () => {
    const solid = createTracer(join(boxOf(40, 0.2, 40, 0, -0.1, 0), boxOf(4, 0.2, 4, 0, 2.6, 0))), layer = lightLayer({ solid }, grid, 1), cell = (i, k) => layer[(k * grid.nx + i) * 5];
    expect(cell(4, 4)).toBeLessThan(cell(0, 0) * 0.6);
  });
  it('finds the lamps of rooms and lets no light through a wall', () => {
    const room = join(boxOf(8, 0.2, 8, 0, -0.1, 0), boxOf(8, 0.2, 8, 0, 3.1, 0), boxOf(0.1, 3, 8, 4, 1.5, 0), boxOf(0.1, 3, 8, -4, 1.5, 0), boxOf(8, 3, 0.1, 0, 1.5, 4), boxOf(8, 3, 0.1, 0, 1.5, -4), boxOf(0.1, 3, 8, 0, 1.5, 0));
    const solid = createTracer(room), lamps = roomLamps(lampsOf(boxOf(1.2, 0.05, 0.3, -1.5, 2.9, 0)), solid);
    expect(lamps.length).toBe(1);
    expect(lamps[0].open).toBeLessThan(0.05);
    const all = new Float32Array(grid.nx * grid.ny * grid.nz * 5), size = grid.nx * grid.nz * 5;
    for (let j = 0; j < grid.ny; j++) all.set(lightLayer({ solid, lamps }, grid, j), j * size);
    spread(smooth(all, grid), grid);
    const lampAt = (i, j, k) => all[((j * grid.nz + k) * grid.nx + i) * 5 + 2];
    expect(lampAt(2, 2, 5)).toBeGreaterThan(0.1);
    expect(lampAt(7, 2, 5)).toBe(0);
  });
});

describe('the picture', () => {
  const shader = () => ({ uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader });
  const patched = () => { const m = new THREE.MeshStandardMaterial(), s = shader(); applyWorldFx(m); m.onBeforeCompile(s, null); return { s, key: m.customProgramCacheKey() }; };
  it('reads the block on the two better tiers only, and never in the game, which does not ask for it', () => {
    expect(['high', 'medium', 'low', 'minimal'].map((t) => QUALITY_TIERS[t].daylight)).toEqual([true, true, false, false]);
    const plain = patched();
    expect(plain.s.fragmentShader).not.toContain('fxSky');
    useDaylight(true);
    const lit = patched();
    useDaylight(false);
    expect(lit.s.fragmentShader).toContain('sampler3D fxSky');
    expect(lit.s.uniforms.fxSky).toBe(fxUniforms.fxSky);
    expect(lit.key).not.toBe(plain.key);
  });
  it('fades in after loading, changes with the place, and is given back when the world is left', () => {
    const freed = [], make = (n) => ({ ...blocks[n], at: n === 'platform' ? [-70, 0, 9] : [0, 0, 0], texture: { dispose: () => freed.push(n) } }), a = make('jackup'), b = make('platform');
    useDaylight(true);
    setDaylight(a);
    expect(fxUniforms.fxSkyAmt.value).toBe(0);
    for (let i = 0; i < 20; i++) stepDaylight(0.1, 1);
    expect(fxUniforms.fxSkyAmt.value).toBe(1);
    setDaylight(b);
    expect(daylightHere()).toBe(b);
    expect(fxUniforms.fxSkyMin.value.x).toBeCloseTo(b.min[0] - 70, 5);
    useDaylight(false);
    expect(freed.sort()).toEqual(['jackup', 'platform']);
    expect([daylightHere(), fxUniforms.fxSky.value, fxUniforms.fxSkyAmt.value]).toEqual([null, null, 0]);
  });
});
