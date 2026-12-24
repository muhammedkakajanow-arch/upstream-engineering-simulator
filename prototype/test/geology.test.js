import { afterEach, describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { INTERVALS, TRACKS, UNITS } from '../src/geo/model.js';
import { SHAPES, keepApart, levelOf, quizOptions } from '../src/app/geology.js';
import { ATLAS } from '../src/scene/geology/rocks.js';
import { GEO_REACH, GEO_TIERS } from '../src/scene/geology/index.js';
import { ON_DEMAND, planOf } from '../src/core/loadPlan.js';
import { QUALITY_TIERS } from '../src/core/quality.js';
import { INTENTS, parseRequest } from '../src/learn/assistant.js';
import { seededRng } from '../src/learn/rng.js';
import { DEFAULT_LANG, LANGS, missing, setLang, t } from '../src/i18n/i18n.js';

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
    expect(Object.keys(GEO_REACH)).toEqual(['geo', 'bit', 'core']);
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
