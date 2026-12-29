import { t } from '../src/i18n/i18n.js';
import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { readFileSync } from 'node:fs';
import { joinFarParts } from '../src/scene/farParts.js';
import { generateWeatherData, markFaces, plateParts, weatherRuleFor, patchWeatherShader, applyWeathering } from '../src/scene/weathering.js';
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

  it('knows big flat faces from small ones (1h.9c)', () => {
    const wall = markFaces(new THREE.BoxGeometry(6, 3, 0.1)), n = wall.attributes.normal, f = wall.attributes.wxFace;
    for (let i = 0; i < f.count; i++) {
      const front = Math.abs(n.getZ(i)) > 0.9;
      expect(f.getX(i) > 0.42, front ? 'the wall' : 'its edge').toBe(front); // 0.42: from here on joints are drawn in full
    }
    const rail = markFaces(new THREE.CylinderGeometry(0.03, 0.03, 6, 8)).attributes.wxFace;
    for (let i = 0; i < rail.count; i++) expect(rail.getX(i)).toBeLessThan(0.02);
    expect(markFaces(new THREE.BoxGeometry(6, 3, 0.1).toNonIndexed()).attributes.wxFace.count).toBe(36);
  });

  it('plates and panels are drawn only where a part asks for them', () => {
    const tex = new THREE.Texture(), make = (name, plate) => { const m = new THREE.MeshStandardMaterial({ name }); if (plate) m.userData.plate = plate; return [applyWeathering(m, tex), m]; };
    const keys = [0, 1, 2].map((k) => make('Paint_VC', k)[1].customProgramCacheKey());
    expect(new Set(keys).size).toBe(3);
    expect(make('Paint_VC', 0)[1].defines.WX_PLATE).toBeUndefined();
    expect(make('Paint_VC', 1)[1].defines.WX_PLATE).toBe(1);
    expect(make('Room_VC', 0)[0]).toBe(false); // clean rooms stay clean
    expect(make('Room_VC', 2)[0]).toBe(true);
  });

  it('parts that are joined later stay alike, or they could not be joined', () => {
    const white = new THREE.MeshStandardMaterial({ name: 'Paint_White' }), root = new THREE.Group();
    for (const n of ['static', 'far_pump1', 'cover_switch_house']) { const m = new THREE.Mesh(new THREE.BoxGeometry(3, 3, 3), white); m.name = n + '__Paint_White'; root.add(m); }
    plateParts(root, { static: 2, far: 2, cover: 2 });
    expect(new Set(root.children.map((o) => o.material)).size).toBe(1);
    expect(root.children[0].material).not.toBe(white);
    joinFarParts(root);
    expect(root.children.map((o) => o.name)).toEqual(['joined__Paint_White']);
    // every part of a loader that is joined later is named
    const parts = readFileSync(new URL('../src/scene/rig.js', import.meta.url), 'utf8').match(/plates: \{([^}]*)\}/)[1];
    for (const n of ['static', 'far', 'cover']) expect(parts).toContain(n + ': 2');
  });

  it('wear lies on top of the colours of a model where the light is worked out, and stays as it was elsewhere', () => {
    const shader = { vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader };
    patchWeatherShader(shader);
    const f = shader.fragmentShader, old = f.indexOf('#ifndef FX_INDOOR'), colours = f.indexOf('#include <color_fragment>'), now = f.indexOf('#ifdef FX_INDOOR', colours);
    expect(old).toBeGreaterThan(f.indexOf('#include <map_fragment>'));
    expect(old).toBeLessThan(colours);
    expect(now).toBeGreaterThan(colours);
    expect(now).toBeLessThan(f.indexOf('#include <alphamap_fragment>'));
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
