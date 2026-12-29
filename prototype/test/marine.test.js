// The sea and what lies in it (ROADMAP 1g.2).
import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { WAVES, MAX_WAVE, WAVE_GLSL, displace, phasesAt, surfaceAt } from '../src/scene/offshore/waves.js';
import { createSea, rippleData, seaGeometry } from '../src/scene/offshore/sea.js';
import { seabedAt } from '../src/scene/offshore/seabed.js';
import { BUOYS, DEPTH_MARKS, HULL, PLATFORM_AT, SEABED, SEA_LEVEL, STANDS, WATER_DEPTH } from '../src/scene/offshore/layout.js';
import { OFFSHORE_PLACE, UNDERWATER_PLACE } from '../src/scene/offshore/index.js';
import { fxUniforms, patchWorldFxShader, setOther, setSea } from '../src/scene/worldFx.js';
import { CONTENT } from '../src/learn/content.js';
import { planOf } from '../src/core/loadPlan.js';

describe('waves', () => {
  it('are the same for the same time and place, and never higher than announced', () => {
    for (let i = 0; i < 400; i++) {
      const x = (i * 37) % 320 - 160, z = (i * 61) % 320 - 160, t = i * 1.7;
      const s = surfaceAt(x, z, t);
      expect(Math.abs(s.y)).toBeLessThanOrEqual(MAX_WAVE + 1e-9);
      expect(surfaceAt(x, z, t)).toEqual(s);
    }
    expect(MAX_WAVE).toBeLessThan(1.5);
  });
  it('what floats lies on the surface that is drawn', () => {
    for (let i = 0; i < 60; i++) {
      const rest = [i * 3.3 - 90, 40 - i * 2.1], t = i * 0.83;
      const [x, y, z] = displace(rest[0], rest[1], t);
      expect(surfaceAt(x, z, t).y).toBeCloseTo(y, 2);
    }
  });
  it('do not break: a crest never folds over', () => {
    expect(WAVES.reduce((s, w) => s + w.amp * Math.hypot(w.kx, w.kz), 0)).toBeLessThan(0.6);
  });
  it('the numbers for the graphics card stay small after hours', () => {
    for (const p of phasesAt(36000)) expect(Math.abs(p)).toBeLessThanOrEqual(2 * Math.PI);
    expect(WAVE_GLSL).toContain(`#define WAVES ${WAVES.length}`);
  });
});

describe('depth', () => {
  it('surface, seabed and marks fit together', () => {
    expect(SEABED).toBe(SEA_LEVEL - WATER_DEPTH);
    expect(DEPTH_MARKS[0]).toBe(0);
    expect(DEPTH_MARKS.at(-1)).toBe(WATER_DEPTH);
    for (let x = -160; x <= 160; x += 16) for (let z = -160; z <= 160; z += 16) expect(Math.abs(seabedAt(x, z) - SEABED)).toBeLessThan(1);
    expect(CONTENT.offshore.sea).toBe(SEA_LEVEL);
  });
  it('the camera stays above the crests, or between them and the seabed', () => {
    expect(OFFSHORE_PLACE.heightAt(0, 0)).toBeGreaterThan(SEA_LEVEL + MAX_WAVE);
    expect(UNDERWATER_PLACE.ceiling).toBeLessThan(SEA_LEVEL - MAX_WAVE);
    for (const v of [UNDERWATER_PLACE.overview, UNDERWATER_PLACE.portrait]) for (const p of [v.pos, v.target]) {
      expect(p[1]).toBeLessThan(UNDERWATER_PLACE.ceiling);
      expect(p[1]).toBeGreaterThan(SEABED + 2);
    }
    for (const [x, z] of BUOYS) expect(Math.hypot(x, z)).toBeGreaterThan(40);
  });
});

describe('the surface', () => {
  it('is one mesh that reaches the horizon and faces up', () => {
    const g = seaGeometry(34, 72), p = g.attributes.position, n = new THREE.Vector3(), v = [0, 1, 2].map(() => new THREE.Vector3());
    let far = 0;
    for (let i = 0; i < p.count; i++) far = Math.max(far, Math.hypot(p.getX(i), p.getZ(i)));
    expect(far).toBeGreaterThan(2000);
    for (let i = 0; i < g.index.count; i += 3) {
      v.forEach((a, k) => a.fromBufferAttribute(p, g.index.getX(i + k)));
      n.crossVectors(v[1].clone().sub(v[0]), v[2].clone().sub(v[0]));
      if (n.y <= 0) throw new Error('triangle ' + i / 3 + ' faces down');
    }
    expect(seaGeometry(96, 200).index.count / 3).toBeLessThan(45000);
  });
  it('the picture of the ripples repeats without a seam', () => {
    const n = 64, d = rippleData(n);
    let inside = 0, seam = 0;
    for (let j = 0; j < n; j++) { seam += Math.abs(d[(j * n + n - 1) * 4] - d[j * n * 4]); inside += Math.abs(d[(j * n + 31) * 4] - d[(j * n + 32) * 4]); }
    expect(seam).toBeLessThan(inside * 2.5 + n);
  });
});

describe('materials at sea', () => {
  const shader = () => ({ uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader });
  it('growth and depth belong to the offshore world only', () => {
    setSea(null);
    const land = shader();
    patchWorldFxShader(land);
    expect(land.fragmentShader).not.toContain('fxSea');
    setSea(SEA_LEVEL);
    const wet = shader(), bare = shader();
    patchWorldFxShader(wet);
    patchWorldFxShader(bare, { growth: false });
    expect(fxUniforms.fxSea.value.x).toBe(SEA_LEVEL);
    expect(wet.fragmentShader).toContain('fxGrow');
    expect(bare.fragmentShader).not.toContain('fxGrow');
    expect(bare.fragmentShader).toContain('fxSea.y');
    setSea(null);
  });
  it('the lamps of the other installation are asked for, never there by themselves', () => {
    setSea(SEA_LEVEL);
    const one = shader();
    patchWorldFxShader(one);
    expect(one.fragmentShader).not.toContain('fxOther');
    setSea(SEA_LEVEL, true);
    const two = shader();
    patchWorldFxShader(two);
    expect(two.fragmentShader).toContain('fxOther.z > 0.0');
    setOther([1, 2, 3, 4]);
    expect(fxUniforms.fxOther.value.toArray()).toEqual([1, 2, 3, 4]);
    setSea(null);
    expect(fxUniforms.fxOther.value.toArray()).toEqual([0, 0, 0, 0]);
  });
});

describe('what the water mirrors', () => {
  const sky = { map: { value: null }, haze: { value: new THREE.Color() }, sunDir: { value: new THREE.Vector3(0, 1, 0) }, sunColor: { value: new THREE.Color() } };
  const water = (detail, stands) => { const s = createSea({ level: SEA_LEVEL, detail, sky, stands }); return s.group.children[0].material.fragmentShader; };
  it('boxes that stand above the crests and where the installations are', () => {
    for (const { at, half, look } of STANDS) {
      expect(at[1] - half[1]).toBeGreaterThan(SEA_LEVEL + MAX_WAVE);
      expect(look).toHaveLength(4);
      for (const v of look) { expect(v).toBeGreaterThan(0); expect(v).toBeLessThan(1); }
    }
    const inside = (x, z) => STANDS.some(({ at, half }) => Math.abs(x - at[0]) <= half[0] && Math.abs(z - at[2]) <= half[2]);
    for (const [x, z] of HULL) expect(inside(x * 0.9 + 4, z * 0.9)).toBe(true);
    expect(inside(PLATFORM_AT[0], PLATFORM_AT[2])).toBe(true);
  });
  it('only where asked for, and never on the simplest water', () => {
    expect(water(1, STANDS)).toContain(`#define STANDS ${STANDS.length}`);
    expect(water(2, [])).toContain('#define STANDS 0');
    expect(water(0, STANDS)).toContain('#define STANDS 0');
  });
});

describe('files', () => {
  it('only the surfaces that are seen at sea are fetched: no pad, no containers, no concrete', () => {
    expect([...new Set(planOf('offshore').files.filter((f) => f.startsWith('textures/')).map((f) => f.slice(9).split('_')[0]))].sort()).toEqual(['floor', 'grating', 'ground', 'paint']);
  });
});
