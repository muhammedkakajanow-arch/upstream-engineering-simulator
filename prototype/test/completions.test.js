// 1i: the down-hole completions of the production wells and their inspection view (src/learn/completions.js,
// src/scene/inspectView.js). Checks the generated models against the parts, texts and flow paths the view uses.
import { describe, it, expect, afterEach } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { ASSEMBLIES, COMPLETION_KEYS, CASING_MODES, explodeOffset, followerOf, nextCasing, partNames, partOfNode, partsOf, partText, sizeText, sourcesOf } from '../src/learn/completions.js';
import { orbitCamera } from '../src/scene/inspectView.js';
import { rodPumpPhase } from '../src/learn/lift.js';
import { LOCALES } from '../src/i18n/locales/index.js';
import { setLang, DEFAULT_LANG } from '../src/i18n/i18n.js';
import { HOTSPOTS } from '../src/learn/equipmentCatalogue.js';

const dir = (q) => new URL(`../public/assets3d/production/${q}/`, import.meta.url);
const json = (q, key) => JSON.parse(readFileSync(new URL(`${key}_completion.json`, dir(q)), 'utf8'));
afterEach(() => setLang(DEFAULT_LANG, { persist: false }));

describe('completion models', () => {
  for (const q of ['mobile', 'high']) for (const key of COMPLETION_KEYS) {
    it(`${q} ${key}: every part of the view is in the model, marked illustrative`, () => {
      expect(existsSync(new URL(`${key}_completion.glb`, dir(q)))).toBe(true);
      const d = json(q, key);
      expect(d.class).toMatch(/^C/);
      expect(d.note).toMatch(/illustrative/);
      expect(d.assembly).toBe(key);
      const ids = partsOf(key, d.moves);
      expect(ids).toEqual(ASSEMBLIES[key].parts); // nothing missing, nothing unknown
      for (const id of ids) expect(d.moves[id].nodes.length, id).toBeGreaterThan(0);
      for (const f of ASSEMBLIES[key].flows) expect(d.flow[f].length, f).toBeGreaterThan(1);
      for (const o of ASSEMBLIES[key].outer) expect(ids).toContain(o);
    });
  }
  it('the sucker rod pump moves its rods and plunger, the ESP turns its shafts and keeps one stage apart', () => {
    const srp = json('mobile', 'srp');
    expect(srp.strokeMoves).toEqual(expect.arrayContaining(['polished_rod', 'rod_string', 'plunger', 'travelling_valve']));
    expect(srp.strokeMoves).not.toContain('standing_valve'); // it stays in the barrel
    expect(srp.strokeMoves).not.toContain('pump_barrel');
    const esp = json('mobile', 'esp');
    expect(esp.spin).toEqual(expect.arrayContaining(['impellers', 'pump_shaft', 'rotor']));
    expect(esp.spin).not.toContain('diffusers'); // diffusers stand still
    expect(esp.solo).toEqual(['stage_diffuser', 'stage_impeller']);
  });
  it('the ESP is arranged from the top: pump, separator and intake, protector, motor, sensor', () => {
    const order = ['discharge_head', 'pump_housing', 'gas_separator', 'intake', 'protector', 'motor_housing', 'sensor'];
    // the order of the list is the order of the parts along the well
    const list = ASSEMBLIES.esp.parts;
    for (let i = 1; i < order.length; i++) expect(list.indexOf(order[i])).toBeGreaterThan(list.indexOf(order[i - 1]));
  });
  it('the jet pump: power fluid down the tubing to the nozzle, well fluid up from below, the mixture out to the annulus', () => {
    const d = json('mobile', 'jet');
    const z = d.zones;
    expect(z.nozzle[0]).toBeGreaterThanOrEqual(z.suction[1] - 1e-6); // nozzle above the suction chamber
    expect(z.throat[1]).toBeLessThanOrEqual(z.suction[0] + 1e-6); // throat below it
    expect(z.diffuser[1]).toBeLessThanOrEqual(z.throat[0] + 1e-6); // diffuser below the throat
    const power = d.flow.power, produced = d.flow.produced, mixed = d.flow.mixed;
    expect(power[0][1]).toBeGreaterThan(power.at(-1)[1]); // downwards
    expect(power.at(-1)[1]).toBeCloseTo(z.nozzle[0], 2); // ends at the nozzle exit
    expect(produced[0][1]).toBeLessThan(produced.at(-1)[1]); // upwards from below the packer
    expect(mixed.at(-1)[1]).toBeGreaterThan(0); // the mixture reaches the surface
    expect(Math.abs(mixed.at(-1)[0]) + Math.abs(mixed.at(-1)[2])).toBeGreaterThan(0.03); // in the annulus, not in the tubing
  });
});

describe('completion texts', () => {
  it('every part has a name, function, construction, connections, material and parameters in both languages', () => {
    for (const key of COMPLETION_KEYS) for (const id of ASSEMBLIES[key].parts) for (const lang of ['en', 'ru']) {
      const x = partText(key, id, lang);
      for (const f of ['name', 'fn', 'build', 'links', 'material', 'params']) expect(x[f], `${lang} ${key}.${id}.${f}`).toBeTruthy();
    }
    expect(Object.keys(LOCALES.en.production.srp.parts).sort()).toEqual([...ASSEMBLIES.srp.parts].sort());
    expect(Object.keys(LOCALES.en.production.esp.parts).sort()).toEqual([...ASSEMBLIES.esp.parts].sort());
    expect(Object.keys(LOCALES.en.production.jet.parts).sort()).toEqual([...ASSEMBLIES.jet.parts].sort());
  });
  it('shows the English and the Russian name together', () => {
    expect(partNames('esp', 'protector')).toEqual({ en: 'Protector (seal section)', ru: 'Гидрозащита' });
    expect(partNames('srp', 'plunger')).toEqual({ en: 'Plunger', ru: 'Плунжер' });
  });
  it('invents no figures: no digits in the texts of the parts, sizes only as model sizes', () => {
    for (const lang of ['en', 'ru']) for (const key of COMPLETION_KEYS) {
      const x = LOCALES[lang].production[key];
      const s = JSON.stringify([x.parts, x.principle, x.config]); // the titles name the wells (P-1 …): not a figure
      expect(s, lang + ' ' + key).not.toMatch(/\d/);
    }
    setLang('en', { persist: false });
    expect(sizeText([0.1778, 9.1, 0.1778])).toMatch(/In the model: outer diameter about 180 mm, drawn length 9\.1 m/);
    expect(sizeText([0.03, 0.2, 0.02])).toMatch(/about 30 mm, drawn length 0\.20 m/);
    expect(sizeText([0.03, 0.2, 0.02])).toMatch(/no verified dimension/);
    setLang('ru', { persist: false });
    expect(sizeText([0.03, 0.2, 0.02])).toMatch(/^В модели/);
  });
  it('has places for documents and drawings, empty while the project has none', () => {
    for (const key of COMPLETION_KEYS) for (const id of ASSEMBLIES[key].parts) expect(sourcesOf(key, id)).toEqual([]);
  });
  it('is opened from the cards of the three wells', () => {
    const wells = HOTSPOTS.filter((x) => typeof x.inspect === 'string');
    expect(wells.map((x) => [x.id, x.inspect])).toEqual([['hs-prod-srp', 'srp'], ['hs-prod-esp', 'esp'], ['hs-prod-jet', 'jet']]);
  });
});

describe('inspection view logic', () => {
  it('knows the part of a node and lets the gauge needles follow the wellhead', () => {
    expect(partOfNode('move_pump_barrel__Chrome')).toBe('pump_barrel');
    expect(partOfNode('static__Steel_Mill')).toBeNull();
    expect(followerOf('jet_tubing_gauge', { kind: 'needle' })).toBe('wellhead');
    expect(followerOf('nozzle', { kind: 'slide' })).toBe('nozzle');
  });
  it('spreads the exploded view along the axis of each part and puts it back', () => {
    const mv = { kind: 'slide', axis: [1, 0, 0], range: [0, 0.5] };
    expect(explodeOffset(mv, 0)).toEqual([0, 0, 0]);
    expect(explodeOffset(mv, 1)).toEqual([0.5, 0, 0]);
    expect(explodeOffset(mv, 1, 2)).toEqual([1, 0, 0]);
    expect(explodeOffset({ kind: 'spin', axis: [0, 1, 0], range: null }, 1)).toEqual([0, 0, 0]);
  });
  it('steps the casing through shown, transparent and hidden', () => {
    expect(CASING_MODES).toEqual(['shown', 'ghost', 'hidden']);
    expect(nextCasing('shown')).toBe('ghost');
    expect(nextCasing('ghost')).toBe('hidden');
    expect(nextCasing('hidden')).toBe('shown');
  });
  it('orbits the camera round its target at its distance', () => {
    const p = orbitCamera({ az: 0, el: 0, dist: 3, target: [1, 2, 3] });
    expect([p.x, p.y, p.z]).toEqual([1, 2, 6]);
    const q = orbitCamera({ az: Math.PI / 2, el: Math.PI / 2 - 1e-9, dist: 2, target: [0, 0, 0] });
    expect(q.y).toBeCloseTo(2, 6);
  });
  it('closes the valves of the rod pump in turn with the stroke', () => {
    const up = rodPumpPhase(0.25), down = rodPumpPhase(0.75);
    expect([up.up, up.travelling, up.standing]).toEqual([true, 0, 1]);
    expect([down.up, down.travelling, down.standing]).toEqual([false, 1, 0]);
  });
});

describe('the enlarged stage', () => {
  it('reports the diameter it has in the assembly', () => {
    setLang('en', { persist: false });
    expect(ASSEMBLIES.esp.enlarged).toEqual({ stage_diffuser: 2, stage_impeller: 2 });
    expect(sizeText([0.175, 0.1, 0.175], 2)).toMatch(/about 88 mm/);
  });
});
