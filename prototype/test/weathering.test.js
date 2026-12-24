import { t } from '../src/i18n/i18n.js';
import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { generateWeatherData, weatherRuleFor, patchWeatherShader, applyWeathering } from '../src/scene/weathering.js';
import { STAINS, STRIPES, PLATES, atlasLayout, buildPlateGeometry } from '../src/scene/markings.js';
import { QUALITY_TIERS } from '../src/core/quality.js';

describe('material weathering (ROADMAP 1b.2)', () => {
  it('generates the same RGBA mask for the same seed, using a wide range in every channel', () => {
    const a = generateWeatherData(64, 5);
    expect(a.length).toBe(64 * 64 * 4);
    expect(Buffer.from(a).equals(Buffer.from(generateWeatherData(64, 5)))).toBe(true);
    expect(Buffer.from(a).equals(Buffer.from(generateWeatherData(64, 6)))).toBe(false);
    for (let c = 0; c < 4; c++) {
      let lo = 255;
      let hi = 0;
      for (let i = c; i < a.length; i += 4) {
        lo = Math.min(lo, a[i]);
        hi = Math.max(hi, a[i]);
      }
      expect(hi - lo, `channel ${c}`).toBeGreaterThan(80);
    }
  });

  it('weathers painted and steel surfaces, and leaves glass, lamps, chrome, rubber and wire clean', () => {
    for (const n of ['Paint_Yellow', 'Paint_Green', 'Paint_Blue', 'Container_White', 'Line_Return', 'Floor_Plate', 'Grating', 'Concrete']) {
      const amt = weatherRuleFor(n);
      expect(amt, n).toHaveLength(4);
      for (const v of amt) expect(v >= 0 && v <= 1).toBe(true);
    }
    for (const n of ['Glass', 'Lamp', 'Chrome', 'Rubber', 'Wire', 'Steel_Bare', 'Wood', '', undefined]) {
      expect(weatherRuleFor(n), String(n)).toBe(null);
    }
  });

  it('patches the standard shader of the installed three.js version', () => {
    const shader = { vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader };
    patchWeatherShader(shader);
    expect(shader.vertexShader).toContain('vWxPos = wxP.xyz;');
    expect(shader.fragmentShader).toContain('uniform sampler2D wxMap;');
    for (const s of ['wxRust', 'roughnessFactor = clamp(', 'metalnessFactor *= 1.0 - max(wxRust']) {
      expect(shader.fragmentShader).toContain(s);
    }
    expect(() => patchWeatherShader({ vertexShader: 'void main(){}', fragmentShader: 'void main(){}' })).toThrow(/chunk not found/);
  });

  it('keeps the pattern on moving parts in object space, and skips clean materials', () => {
    const tex = new THREE.Texture();
    const moving = new THREE.MeshStandardMaterial({ name: 'Paint_Red' });
    expect(applyWeathering(moving, tex, { local: true })).toBe(true);
    expect(moving.defines.WX_LOCAL).toBe('');
    const fixed = new THREE.MeshStandardMaterial({ name: 'Paint_Red' });
    applyWeathering(fixed, tex);
    expect(fixed.defines.WX_LOCAL).toBeUndefined();
    expect(fixed.customProgramCacheKey()).not.toBe(moving.customProgramCacheKey());
    expect(applyWeathering(new THREE.MeshStandardMaterial({ name: 'Glass' }), tex)).toBe(false);
  });

  it('is on for the GPU tiers high and medium only', () => {
    expect(QUALITY_TIERS.high.weathering).toBe(true);
    expect(QUALITY_TIERS.medium.weathering).toBe(true);
    expect(QUALITY_TIERS.low.weathering).toBe(false);
    expect(QUALITY_TIERS.minimal.weathering).toBe(false);
  });
});

describe('markings: stains, stripes, plates (ROADMAP 1b.2)', () => {
  it('keeps every marking on the site, on the ground, the drill floor or a wall', () => {
    for (const [x, y, z, sx, sz] of STAINS) {
      expect(Math.abs(x) <= 48 && Math.abs(z) <= 36).toBe(true);
      expect((y > 0.02 && y < 0.05) || (y > 7 && y < 7.02), `stain y=${y}`).toBe(true);
      expect(sx).toBeGreaterThan(0.5);
      expect(sz).toBeGreaterThan(0.5);
    }
    for (const [x, y, z, length, width] of STRIPES) {
      expect(Math.abs(x) <= 48 && Math.abs(z) <= 36).toBe(true);
      expect((y > 0.02 && y < 0.05) || (y > 7 && y < 7.02), `stripe y=${y}`).toBe(true);
      expect(length).toBeGreaterThan(width);
    }
  });

  it('gives every plate a stable unique id, a text and its own atlas cell', () => {
    const ids = PLATES.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const p of PLATES) {
      expect(p.id).toMatch(/^(tag|sign)_[a-z0-9_]+$/);
      for (const l of ['en', 'ru']) expect(p.text || t('scene.sign.' + p.key, null, l), p.id).toMatch(p.style === 'tag' ? /^[A-Z]+(-\d)?$/ : l === 'ru' ? /^[А-Я ]+$/ : /^[A-Z ]+$/);
      expect(p.w).toBeGreaterThan(0);
      expect(p.pos[1] - p.h / 2).toBeGreaterThan(0);
    }
    const cells = atlasLayout();
    const used = Object.values(cells).map((c) => c.join(','));
    expect(new Set(used).size).toBe(used.length);
    for (const [col, row] of Object.values(cells)) {
      expect(col).toBeLessThan(4);
      expect(row).toBeLessThan(7);
    }
  });

  it('merges all plates, posts and stripes into one indexed geometry with UVs inside the atlas', () => {
    const g = buildPlateGeometry();
    const n = g.attributes.position.count;
    expect(n % 4).toBe(0);
    expect(g.index.count).toBe((n / 4) * 6);
    expect(Math.max(...g.index.array)).toBe(n - 1);
    for (const v of g.attributes.uv.array) expect(v >= 0 && v <= 1).toBe(true);
    for (const v of g.attributes.position.array) expect(Number.isFinite(v)).toBe(true);
  });
});
