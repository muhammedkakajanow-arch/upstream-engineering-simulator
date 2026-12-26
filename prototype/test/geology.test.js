import { afterEach, describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { BLOCK, INTERVALS, TRACKS, UNITS, WELL } from '../src/geo/model.js';
import { SHAPES, keepApart, levelOf, quizOptions } from '../src/app/geology.js';
import { ATLAS } from '../src/scene/geology/rocks.js';
import { GEO_REACH, GEO_TIERS } from '../src/scene/geology/index.js';
import * as THREE from 'three';
import { BLOCK_VIEWS, M } from '../src/scene/geology/blockView.js';
import { SEA_VIEWS, WATER, createSeaPlace } from '../src/scene/geology/sea.js';
import { WATER_DEPTH } from '../src/scene/offshore/layout.js';
import { CONTENT, allPlaces } from '../src/learn/content.js';
import { ON_DEMAND, planOf } from '../src/core/loadPlan.js';
import { QUALITY_TIERS } from '../src/core/quality.js';
import { INTENTS, parseRequest } from '../src/learn/assistant.js';
import { seededRng } from '../src/learn/rng.js';
import { DEFAULT_LANG, LANGS, has, missing, raw, setLang, t } from '../src/i18n/i18n.js';

afterEach(() => setLang(DEFAULT_LANG, { persist: false }));
const file = (p) => readFileSync(fileURLToPath(new URL('../public/assets3d/' + p, import.meta.url)));

describe('texts of the ground below the rig', () => {
  it.each(LANGS.map((l) => l.id))('describe every rock, structure and curve (%s)', (lang) => {
    setLang(lang, { persist: false });
    missing.clear();
    for (const u of UNITS) for (const f of ['name', 'short', 'what', 'see', 'fluid', 'role', 'bit', 'cuttings', 'log']) expect(t(`geology.units.${u.id}.${f}`).length, u.id + f).toBeGreaterThan(3);
    for (const s of SHAPES) for (const f of ['name', 'short', 'what', 'see', 'oil']) t(`geology.shapes.${s}.${f}`);
    for (const k of TRACKS) { t(`geology.tracks.${k}.name`); t(`geology.tracks.${k}.text`); }
    for (const v of [0, 0.2, 0.5, 0.9]) t('geology.level.' + levelOf(v));
    expect([...missing]).toEqual([]);
  });
  it('call the logs, samples and speeds what they are: drawn, not measured', () => {
    for (const { id } of LANGS) {
      const all = ['note', 'well.logsNote', 'core.note', 'drill.speedNote', 'drill.whyText', 'card.scaleNote'].map((k) => t('geology.' + k, null, id)).join(' ');
      expect(all).toMatch(id === 'en' ? /Class C.*Real logs are measured.*no drilling rate.*Not calculated.*no measured values/ : /Класс C.*Настоящий каротаж измеряют.*Не рассчитываются.*не измеренные/);
    }
  });
  it('give no value with a unit of rock physics', () => {
    for (const { id } of LANGS) expect(readFileSync(fileURLToPath(new URL(`../src/i18n/locales/${id}/geology.json`, import.meta.url)), 'utf8')).not.toMatch(/\d\s*(°?API|g\/c|г\/см|МПа|MPa|psi|мД|mD|ohm|Ом|%|м\/ч|m\/h)/);
  });
});

describe('panel logic', () => {
  it('hides labels that would cover each other, the first one wins', () => {
    const q = (x, y, ok = true) => ({ x, y, w: 80, ok });
    expect(keepApart([q(0, 0), q(10, 10), q(0, 40), q(100, 5), q(0, 80, false)])).toEqual([true, false, true, true, false]);
  });
  it('asks with four different rocks, one of them right', () => {
    const rng = seededRng(7);
    for (let k = 0; k < INTERVALS.length; k++) { const o = quizOptions(k, rng); expect(new Set(o).size).toBe(4); expect(o).toContain(k); }
  });
  it('is reached by a request', () => {
    expect(INTENTS).toContain('geology');
    expect(parseRequest('show me the anticline').value).toBe('anticline');
    for (const s of SHAPES) expect(parseRequest('show me the ' + t(`geology.shapes.${s}.name`)).value, s).toBe(s);
  });
});

describe('pictures and models', () => {
  it('have a place in the picture for every rock', () => {
    expect(ATLAS.cols * ATLAS.rows).toBe(UNITS.length);
  });
  it('are defined for every quality level and lighter on weaker ones', () => {
    expect(Object.keys(GEO_TIERS)).toEqual(Object.keys(QUALITY_TIERS));
    const list = Object.values(GEO_TIERS);
    for (let i = 1; i < list.length; i++) { expect(list[i].chips).toBeLessThan(list[i - 1].chips); expect(list[i].cells[0]).toBeLessThan(list[i - 1].cells[0]); expect(list[i].tile).toBeLessThanOrEqual(list[i - 1].tile); }
    expect(Object.keys(GEO_REACH)).toEqual(['geo', 'bit', 'core', 'well']);
  });
  it('are not part of the start', () => {
    for (const id of ['onshore', 'offshore']) for (const f of ON_DEMAND) expect(planOf(id).files).not.toContain(f);
    expect(ON_DEMAND.reduce((s, f) => s + file(f).length, 0)).toBeLessThan(4e6);
  });
  it.each(['bit_pdc', 'bit_cone'])('%s is one model with few materials and turning cones where they belong', (name) => {
    const buf = file(`geology/${name}.glb`), json = JSON.parse(buf.subarray(20, 20 + buf.readUInt32LE(12)).toString());
    expect(json.materials.length).toBeLessThanOrEqual(8);
    const tris = json.meshes.flatMap((m) => m.primitives).reduce((s, p) => s + json.accessors[p.indices].count / 3, 0);
    expect(tris).toBeLessThan(45000);
    expect(json.nodes.filter((n) => /^move_cone\d/.test(n.name)).length > 0).toBe(name === 'bit_cone');
  });
});

describe('the same block below the sea', () => {
  const place = createSeaPlace(), [water] = place.extras;
  const M4 = new THREE.Matrix4(), at = new THREE.Vector3(), size = new THREE.Vector3(), q = new THREE.Quaternion();
  const boxes = Array.from({ length: place.top.count }, (_, i) => { place.top.getMatrixAt(i, M4); M4.decompose(at, q, size); return { p: at.clone().add(new THREE.Vector3(place.at[0] / M, 0, -place.at[1] / M)), s: size.clone() }; });

  it('has only texts that take the place of others, in both languages', () => {
    const keys = (o, base = '') => Object.entries(o).flatMap(([k, v]) => (typeof v === 'string' ? [base + k] : keys(v, base + k + '.')));
    const own = ['water', 'well.datum']; // nothing like it on land
    for (const { id } of LANGS) for (const k of keys(raw('geology.sea', id))) {
      expect(has('geology.' + k, id), k).toBe(!own.includes(k));
      if (!own.includes(k)) expect(t('geology.sea.' + k, null, id), k).not.toBe(t('geology.' + k, null, id));
    }
    for (const { id } of LANGS) expect(t('geology.sea.note', null, id)).toMatch(id === 'en' ? /Class C.*no field data.*Water.*far too large/ : /Класс C.*не являются промысловыми данными.*Вода.*сильно увеличены/);
  });
  it('is covered with water from the cut to the back, until the first bed is taken off', () => {
    const front = () => water.position.z + water.scale.z / 2, back = () => water.position.z - water.scale.z / 2;
    for (const cut of [0, 200, 640]) {
      place.shape(cut, 0);
      expect(front()).toBeCloseTo(-cut / M, 1);
      expect(back()).toBeCloseTo(-BLOCK.y1 / M, 6);
      expect(water.visible).toBe(true);
    }
    expect([water.position.y - water.scale.y / 2, water.scale.y]).toEqual([0, WATER]);
    place.shape(0, 0.2);
    expect(water.material.uniforms.amount.value).toBeLessThan(1);
    place.shape(0, 1);
    expect(water.visible).toBe(false);
  });
  it('carries installations that stand on the seabed, reach above the water and stay on the block', () => {
    for (const { p } of boxes) {
      expect(p.x).toBeGreaterThan(BLOCK.x0 / M);
      expect(p.x).toBeLessThan(BLOCK.x1 / M + 0.01);
      expect(p.z).toBeGreaterThan(-BLOCK.y1 / M);
      expect(p.y).toBeGreaterThan(-0.3);
    }
    const pipe = boxes.find(({ p, s: z }) => Math.abs(p.x - WELL.x / M) < 1e-6 && Math.abs(p.z) < 1e-6 && z.y > WATER);
    expect(pipe, 'a pipe leads from the well through the water').toBeTruthy();
    expect(pipe.p.y - pipe.s.y / 2).toBeCloseTo(0, 6);
    expect(WATER / WATER_DEPTH, 'drawn larger than the rock').toBeGreaterThan(1 / M);
    for (let x = BLOCK.x0; x <= BLOCK.x1; x += 40) for (let y = 0; y <= BLOCK.y1; y += 60) expect(Math.abs(place.relief(x, y))).toBeLessThan(8);
  });
  it('is seen from places that exist on land too, and is opened from cards of its own environment', () => {
    for (const id of Object.keys(SEA_VIEWS)) expect(BLOCK_VIEWS[id]).toBeTruthy();
    for (const c of Object.values(CONTENT)) for (const id of Object.keys(c.rock)) expect(allPlaces(c).some((h) => h.id === id), id).toBe(true);
    expect(CONTENT.offshore.offers).toContain('geology');
  });
});
