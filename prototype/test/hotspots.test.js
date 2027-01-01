import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import * as THREE from 'three';
import { HOTSPOTS, HOTSPOT_SCHEMA, CONTENT_CLASS, SYSTEMS, AREAS, AREA_HINTS, CLASS_NOTE, catalogueIn } from '../src/learn/equipmentCatalogue.js';
import {
  validateCatalogue, catalogueInfo, createHotspotState, openHotspot, closeHotspot, tapHotspot,
  setHotspotsEnabled, hotspotView, placeOnScreen, declutter, PLACEMENT, LABEL_MAX, SITE_LIMITS, ANCHOR_SLACK_M,
  cardTexts, spokenTitle, textFaults,
} from '../src/learn/hotspots.js';
import { projectAnchors } from '../src/scene/shell.js';
import { LANGS, DEFAULT_LANG, missing, setLang } from '../src/i18n/i18n.js';
import { LOCALES } from '../src/i18n/locales/index.js';
import { onProdPad } from '../src/scene/productionLayout.js';
import { onServicePad } from '../src/scene/interventionLayout.js';

const clone = () => structuredClone(HOTSPOTS);
const byId = (id) => HOTSPOTS.find((h) => h.id === id);
const select = (lang) => setLang(lang, { persist: false });

// What the texts of each language must look like, written here independently of the validator.
const TEXT = {
  en: {
    classC: /Class C/, notToScale: /not to scale/, mud: /mud/, gas: /gas/, where: /^Look .+\.$/,
    sentence: /^[A-Z].*\.$/, phrase: /^[A-Z].*[^.]$/, unspeakable: /\s{2}|[А-Яа-яЁё№]|[A-Z]{2,}|\bNo\./,
    pump: 'Mud pump number one', shaker: 'Shale shaker',
    foreign: 'Стальная ёмкость.', language: 'English', longLabel: 'A very long label',
    digits: ['Pumps 500 gallons per minute.', 'It takes 2 people.', 'It is 12 meters long.', 'Sends 30 liters'],
    abbreviation: 'Supplies power to the BOP.', mixed: 'A container с приводами.', badTitle: 'Mud pump No. 3',
    capitalSynonyms: ['Pump', 'mud pump'], badSynonyms: ['pump', 'насос'], synonymFault: /synonyms must be English words/,
  },
  ru: {
    classC: /класс C/, notToScale: /не в масштабе/, mud: /раствор/, gas: /газ/, where: /^Ищите .+\.$/,
    sentence: /^[А-ЯЁ].*\.$/, phrase: /^[А-ЯЁ].*[^.]$/, unspeakable: /\s{2}|[A-Za-z№]|[А-ЯЁ]{2,}/,
    pump: 'Буровой насос номер один', shaker: 'Вибросито',
    foreign: 'A steel tank.', language: 'Russian', longLabel: 'Очень длинная подпись',
    digits: ['Подаёт 500 галлонов в минуту.', 'Здесь работают 2 человека.', 'Длина 12 метров.', 'Подаёт 30 литров'],
    abbreviation: 'Питает ПВО.', mixed: 'Контейнер VFD.', badTitle: 'Насос № 3',
    capitalSynonyms: ['Насос', 'pump'], badSynonyms: ['насос'], synonymFault: /synonyms need Russian and English words/,
  },
};
afterEach(() => { select(DEFAULT_LANG); });

// The markers of item 1c.1. Their ids are stable and every one must stay in the catalogue.
const FIRST_IDS = ['hs-mud-tanks', 'hs-mud-pump-1', 'hs-mud-pump-2', 'hs-standpipe', 'hs-top-drive', 'hs-drill-string',
  'hs-flowline', 'hs-shaker', 'hs-mast', 'hs-drawworks', 'hs-drill-floor', 'hs-driller-cabin', 'hs-bop',
  'hs-bop-accumulator', 'hs-pipe-rack', 'hs-generators', 'hs-vfd-house'];
// Added for the living site (owner's direction of 22 Dec 2026).
const SITE_IDS = ['hs-crown-block', 'hs-racking-board', 'hs-doghouse', 'hs-mixing-hopper', 'hs-choke-manifold',
  'hs-gas-separator', 'hs-cuttings', 'hs-flare', 'hs-fuel-tank', 'hs-water-tank', 'hs-water-pit', 'hs-casing',
  'hs-crane', 'hs-workshop', 'hs-warehouse', 'hs-chem-store', 'hs-camp', 'hs-gate', 'hs-bit', 'hs-annulus',
  'hs-wellhead', 'hs-iron-roughneck', 'hs-hydrocyclones', 'hs-centrifuge'];
// The production area beside the site (1i): three producing wells and their gathering manifold.
const PRODUCTION_IDS = ['hs-prod-srp', 'hs-prod-esp', 'hs-prod-jet', 'hs-prod-manifold'];
// 1j: the units move with the job; their markers stand on the service pad or, at a well, on the production pad
const INTERVENTION_IDS = ['hs-int-area', 'hs-int-sl', 'hs-int-ct', 'hs-int-pump'];

// Candidate records listed in USC-RIG-EQP-REG-001 §6.3–6.5 (Draft; "proposed pending approval").
const REGISTER_CANDIDATES = new Set([
  'EQ-LR-TOPDRIVE-001', 'EQ-LR-DRAWWORKS-001', 'EQ-LR-DRILLBIT-001', 'EQ-LR-STANDPIPE-001',
  'ASM-LR-DRILLSTRING-001', 'ASM-LR-BHA-001', 'EQ-LR-MUDTANK-001', 'EQ-LR-MUDPUMP-001',
  'EQ-LR-MUDPM-MOTOR-001', 'EQ-LR-MUDPM-VFD-001', 'EQ-LR-SUCTION-MAN-001', 'EQ-LR-DISCHARGE-MAN-001',
  'EQ-LR-SHAKER-001',
]);

describe('equipment hotspot catalogue (1c.1)', () => {
  it('is versioned and labelled Class C', () => {
    expect(catalogueInfo()).toEqual({ schema: HOTSPOT_SCHEMA, class: 'C', count: HOTSPOTS.length });
    expect(CONTENT_CLASS).toBe('C');
    expect(HOTSPOT_SCHEMA).toBe('use.hotspots/2');
  });

  it('keeps every id of 1c.1 and has every place of the bigger site', () => {
    expect(HOTSPOTS.map((h) => h.id).sort()).toEqual([...FIRST_IDS, ...SITE_IDS, ...PRODUCTION_IDS, ...INTERVENTION_IDS].sort());
  });

  it('covers the surface part of the MVP mud-circulation chain with priority-1 markers', () => {
    // USC-RIG-EQP-REG-001 §23.5: tank → pump → standpipe → drillstring → … → return → shaker → tank
    for (const id of ['hs-mud-tanks', 'hs-mud-pump-1', 'hs-mud-pump-2', 'hs-standpipe', 'hs-top-drive',
      'hs-drill-string', 'hs-flowline', 'hs-shaker']) {
      expect(byId(id), id).toBeTruthy();
      expect(byId(id).priority, id).toBe(1);
    }
    // the part below ground exists only in the schematic view
    for (const id of ['hs-bit', 'hs-annulus']) expect(byId(id), id).toMatchObject({ priority: 1, underground: true, area: 'underground' });
    expect(HOTSPOTS.filter((h) => h.underground).map((h) => h.id).sort()).toEqual(['hs-annulus', 'hs-bit']);
  });

  it('places every surface anchor on the site or at the flare, above grade and not above the crown', () => {
    // site plan of 22 Dec 2026: pad x -60..60, z -44..52; the gate is in the berm at z 52 and only
    // the flare stands outside the pad; the crown platform is at y = 47 m (rig_layout.json) and
    // its sheaves reach about 50 m
    // the production pad of 1i lies west of the berm: x -147..-94 (src/scene/productionLayout.js)
    for (const h of HOTSPOTS.filter((i) => !i.underground)) {
      const [x, y, z] = h.anchor;
      if (PRODUCTION_IDS.includes(h.id)) {
        expect(onProdPad(x, z), h.id).toBe(true);
        expect(y, h.id).toBeGreaterThan(0.5);
        expect(y, h.id).toBeLessThan(10);
        continue;
      }
      if (INTERVENTION_IDS.includes(h.id)) {
        expect(onProdPad(x, z) || onServicePad(x, z), h.id).toBe(true);
        expect(y, h.id).toBeGreaterThan(0.5);
        expect(y, h.id).toBeLessThan(15); // above the injector head on its legs
        expect(h.bounds[0][1], h.id).toBe(0);
        continue;
      }
      expect(x, h.id).toBeGreaterThan(-60);
      expect(x, h.id).toBeLessThan(h.id === 'hs-flare' ? 115 : 60);
      expect(z, h.id).toBeGreaterThan(-44);
      expect(z, h.id).toBeLessThan(52);
      expect(y, h.id).toBeGreaterThan(0.5);
      expect(y, h.id).toBeLessThan(h.id === 'hs-crown-block' ? 52 : 47);
      // only the lined pit is dug into the ground
      expect(h.bounds[0][1], h.id).toBeGreaterThanOrEqual(h.id === 'hs-water-pit' ? SITE_LIMITS.surface.minBoundsY : 0);
    }
  });

  it('places the underground anchors inside the schematic subsurface view', () => {
    for (const h of HOTSPOTS.filter((i) => i.underground)) {
      const [lo, hi] = h.bounds;
      for (const [i, v] of h.anchor.entries()) {
        expect(v, h.id).toBeGreaterThanOrEqual(lo[i]);
        expect(v, h.id).toBeLessThanOrEqual(hi[i]);
      }
      expect(Math.max(...[lo[0], hi[0], lo[2], hi[2]].map(Math.abs)), h.id).toBeLessThanOrEqual(3);
      expect(lo[1], h.id).toBeGreaterThanOrEqual(-30);
      expect(hi[1], h.id).toBeLessThan(0);
    }
    expect(byId('hs-bit').bounds[1][1]).toBeLessThan(byId('hs-annulus').bounds[0][1]); // the bit is deeper
  });

  it('keeps the tap boxes apart, except for things that stand inside the mast', () => {
    const overlap = (a, b) => a[0].every((lo, i) => Math.min(a[1][i], b[1][i]) - Math.max(lo, b[0][i]) > 1e-6);
    const nested = [];
    HOTSPOTS.forEach((a, i) => HOTSPOTS.slice(i + 1).forEach((b) => {
      if (overlap(a.bounds, b.bounds)) nested.push([a.id, b.id].sort().join(' + '));
    }));
    // 1j: the coiled tubing unit rigged up on the jet pump well stands over the wellhead; below the injector a tap finds the well
    expect(nested.sort()).toEqual(['hs-drill-string + hs-mast', 'hs-int-ct + hs-prod-jet', 'hs-iron-roughneck + hs-mast', 'hs-mast + hs-racking-board', 'hs-mast + hs-standpipe', 'hs-mast + hs-top-drive']);
    // so a tap that picks the smallest box still reaches the thing inside
    const volume = ([lo, hi]) => lo.reduce((v, c, i) => v * (hi[i] - c), 1);
    for (const id of ['hs-drill-string', 'hs-iron-roughneck', 'hs-racking-board', 'hs-standpipe', 'hs-top-drive']) {
      expect(volume(byId(id).bounds), id).toBeLessThan(volume(byId('hs-mast').bounds));
    }
  });

  it('follows the flow direction in the links of the circulation path', () => {
    // each item names the next one downstream (USC-RIG-EQP-REG-001 §23.5, extended below ground)
    const loop = ['hs-mud-tanks', 'hs-mud-pump-1', 'hs-standpipe', 'hs-top-drive', 'hs-drill-string', 'hs-bit',
      'hs-annulus', 'hs-wellhead', 'hs-bop', 'hs-flowline', 'hs-shaker', 'hs-mud-tanks'];
    for (let i = 0; i + 1 < loop.length; i++) expect(byId(loop[i]).connects[0].to, loop[i]).toBe(loop[i + 1]);
    // gas path when the preventers are closed: BOP, choke manifold, gas separator, flare
    const gas = ['hs-bop', 'hs-choke-manifold', 'hs-gas-separator', 'hs-flare'];
    for (let i = 0; i + 1 < gas.length; i++) expect(byId(gas[i]).connects.map((c) => c.to), gas[i]).toContain(gas[i + 1]);
  });

  it('names a known system and area for every entry and uses all of them', () => {
    expect(Object.keys(AREAS)).toEqual(['rig', 'mud', 'wellcontrol', 'pipe', 'power', 'yard', 'camp', 'field', 'underground', 'production', 'intervention']);
    expect(Object.keys(AREA_HINTS)).toEqual(Object.keys(AREAS));
    for (const h of HOTSPOTS) { expect(SYSTEMS[h.system], h.id).toBeTruthy(); expect(AREAS[h.area], h.id).toBeTruthy(); }
    for (const key of Object.keys(SYSTEMS)) expect(HOTSPOTS.some((h) => h.system === key), key).toBe(true);
    for (const key of Object.keys(AREAS)) expect(HOTSPOTS.some((h) => h.area === key), key).toBe(true);
  });

  it('points only at candidate records that exist in the equipment register, each at most once', () => {
    const used = HOTSPOTS.map((h) => h.registerCandidate).filter((r) => r !== null);
    for (const r of used) expect(REGISTER_CANDIDATES.has(r), r).toBe(true);
    expect(new Set(used).size).toBe(used.length);
  });
});

describe.each(LANGS.map((l) => l.id))('catalogue texts in %s', (lang) => {
  const T = TEXT[lang];
  beforeEach(() => { select(lang); });

  it('are valid and complete, and every text in the file is in use', () => {
    missing.clear();
    expect(validateCatalogue(HOTSPOTS)).toEqual([]);
    expect(CLASS_NOTE).toMatch(T.classC);
    const file = LOCALES[lang].catalogue;
    expect(Object.keys(file).sort()).toEqual(['areaHints', 'areas', 'classNote', 'systems', ...HOTSPOTS.map((h) => h.id)].sort());
    expect(Object.keys(file.areas)).toEqual(Object.keys(AREAS));
    expect(Object.keys(file.systems)).toEqual(Object.keys(SYSTEMS));
    for (const h of HOTSPOTS) expect(Object.keys(file[h.id].connects), h.id).toEqual(h.connects.map((c) => c.to));
    expect([...missing]).toEqual([]);
  });

  it('say that the part below ground is a drawing not to scale, and where gas and mud go', () => {
    for (const id of ['hs-bit', 'hs-annulus', 'hs-drill-string']) expect(byId(id).what, id).toMatch(T.notToScale);
    // the separator gives gas to the flare and mud back to the tanks, never gas to the tanks
    const how = (to) => byId('hs-gas-separator').connects.find((c) => c.to === to).how;
    expect(how('hs-mud-tanks')).toMatch(T.mud);
    expect(how('hs-mud-tanks')).not.toMatch(T.gas);
    expect(how('hs-flare')).toMatch(T.gas);
  });

  it('give every area a name and a hint where to look', () => {
    for (const key of Object.keys(AREAS)) {
      expect(AREAS[key], key).toBeTruthy();
      expect(AREA_HINTS[key], key).toMatch(T.where);
      expect(textFaults(AREA_HINTS[key]), key).toEqual([]);
    }
  });

  it('are short whole sentences that can be read aloud', () => {
    for (const h of HOTSPOTS) {
      for (const [key, text] of cardTexts(h)) {
        expect(text, h.id + ' ' + key).toBe(text.trim());
        expect(text, h.id + ' ' + key).not.toMatch(T.unspeakable);
        expect(text.length, h.id + ' ' + key).toBeLessThanOrEqual(260);
        if (/^(what|purpose|who)$|\.text$/.test(key)) expect(text, h.id + ' ' + key).toMatch(T.sentence);
        if (/\.(name|how)$/.test(key)) expect(text, h.id + ' ' + key).toMatch(T.phrase);
      }
      expect(spokenTitle(h), h.id).not.toMatch(T.unspeakable);
      expect(spokenTitle(h), h.id).not.toMatch(/\d/);
      expect(h.label.length, h.id).toBeLessThanOrEqual({ en: 15, ru: 12 }[lang]);
    }
    expect(spokenTitle(byId('hs-mud-pump-1'))).toBe(T.pump);
    expect(spokenTitle(byId('hs-shaker'))).toBe(T.shaker);
  });

  it('name no brand, no standard and no certificate', () => {
    const all = HOTSPOTS.flatMap((h) => [h.title, h.label, ...h.synonyms, ...cardTexts(h).map(([, t]) => t)]).join(' ').toLowerCase();
    expect(all).not.toMatch(/koomey|hydril|shaffer|cameron|national|varco|brandt|cyberbase|уралмаш|бентек|гост|\bapi\b|\biso\b|iadc|сертификат|квалификац|аттестац|certif|qualif|accredit/);
  });

  it('give each entry search words of its own', () => {
    for (const h of HOTSPOTS) expect(h.synonyms.length, h.id).toBeGreaterThanOrEqual(5);
    const sets = HOTSPOTS.map((h) => [...h.synonyms].sort().join());
    expect(new Set(sets).size).toBe(HOTSPOTS.length);
  });

  it('are checked: broken entries are rejected', () => {
    const dup = clone();
    dup[1].id = dup[0].id;
    expect(validateCatalogue(dup).join()).toMatch(/duplicate id/);

    const digit = clone();
    digit[0].purpose = T.digits[0];
    expect(validateCatalogue(digit).join()).toMatch(/purpose contains a digit/);

    const foreign = clone();
    foreign[0].what = T.foreign;
    foreign[1].label = T.foreign.slice(0, 7);
    expect(validateCatalogue(foreign).join()).toMatch('what must be ' + T.language + ' text');
    expect(validateCatalogue(foreign).join()).toMatch('label must be ' + T.language + ' text');

    const bad = clone();
    bad[0].system = 'offshore';
    bad[1].priority = 4;
    bad[2].anchor = [0, NaN, 0];
    bad[3].label = T.longLabel;
    bad[4].registerCandidate = 'MP-1';
    bad[5].id = 'Mud Pump';
    const text = validateCatalogue(bad).join('\n');
    expect(text).toMatch(/unknown system/);
    expect(text).toMatch(/priority must be 1, 2 or 3/);
    expect(text).toMatch(/anchor must be/);
    expect(text).toMatch(new RegExp('label longer than ' + LABEL_MAX[lang]));
    expect(text).toMatch(/registerCandidate must be/);
    expect(text).toMatch(/id must match/);
    expect(validateCatalogue([])).toEqual(['catalogue must be a non-empty array']);
    expect(validateCatalogue([null]).join()).toMatch(/entry must be an object/);
  });

  // one deliberate fault per case: the validator must name exactly that fault
  const faults = [
    ['who missing', (h) => { delete h.who; }, /who is empty/],
    ['label missing', (h) => { h.label = ' '; }, /label is empty/],
    ['digit in who', (h) => { h.who = T.digits[1]; }, /who contains a digit/],
    ['digit in a part', (h) => { h.parts[0].text = T.digits[2]; }, /parts\[0\]\.text contains a digit/],
    ['digit in a link', (h) => { h.connects[0].how = T.digits[3]; }, /connects\[0\]\.how contains a digit/],
    ['abbreviation in a text', (h) => { h.purpose = T.abbreviation; }, /purpose cannot be spoken/],
    ['the other alphabet in a text', (h) => { h.what = T.mixed; }, /what cannot be spoken/],
    ['unspeakable spoken title', (h) => { h.say = T.badTitle; }, /say cannot be spoken/],
    ['title without a spoken form', (h) => { h.title = T.badTitle; delete h.say; }, /title needs a spoken variant/],
    ['too few parts', (h) => { h.parts = h.parts.slice(0, 1); }, /parts must have 2 to 5/],
    ['no parts', (h) => { delete h.parts; }, /parts must have 2 to 5/],
    ['no links', (h) => { h.connects = []; }, /connects must have 1 to 3/],
    ['link to nowhere', (h) => { h.connects[0].to = 'hs-nowhere'; }, /connects to unknown id hs-nowhere/],
    ['link to itself', (h) => { h.connects[0].to = h.id; }, /connects to itself/],
    ['the same link twice', (h) => { h.connects = [h.connects[0], h.connects[0]]; }, /connects twice/],
    ['no synonyms', (h) => { h.synonyms = []; }, /synonyms must be a list/],
    ['capital synonyms', (h) => { h.synonyms = T.capitalSynonyms; }, /synonyms must be lowercase/],
    ['synonyms of the wrong language', (h) => { h.synonyms = T.badSynonyms; }, T.synonymFault],
    ['unknown area', (h) => { h.area = 'sea'; }, /unknown area/],
    ['no bounds', (h) => { delete h.bounds; }, /bounds must be \[\[/],
    ['turned bounds', (h) => { h.bounds.reverse(); }, /bounds must be ordered/],
    ['anchor far from the box', (h) => { h.anchor[1] = h.bounds[1][1] + ANCHOR_SLACK_M + 0.1; }, /anchor is not in or near/],
    ['anchor off the site', (h) => { h.anchor[0] += 500; h.bounds[0][0] += 500; h.bounds[1][0] += 500; }, /outside the site limits/],
    ['surface item below grade', (h) => { h.bounds[0][1] = -9; }, /bounds are outside the height limits/],
    ['underground flag on a surface area', (h) => { h.underground = true; }, /belong to the area underground/],
  ];
  it.each(faults)('are checked: finds the fault: %s', (_name, breakIt, message) => {
    const list = clone();
    breakIt(list[1]);
    expect(validateCatalogue(list).join('\n')).toMatch(message);
  });

  it('do not let an underground item leave the subsurface view', () => {
    const list = clone();
    const bit = list.find((h) => h.id === 'hs-bit');
    bit.anchor = [0, 5, 0];
    bit.bounds = [[-3, 4, -3], [3, 6, 3]];
    expect(validateCatalogue(list).join('\n')).toMatch(/hs-bit: anchor is outside the site limits/);
  });
});

describe('catalogue languages', () => {
  it('follow the selected language in the same objects', () => {
    const shaker = byId('hs-shaker');
    const link = shaker.connects[0];
    const read = () => [shaker.title, shaker.label, shaker.what, shaker.parts[1].name, link.how, shaker.synonyms[0], SYSTEMS.mud, AREAS.mud, AREA_HINTS.mud, CLASS_NOTE];
    const en = read();
    select('ru');
    const ru = read();
    en.forEach((text, i) => expect(text, ru[i]).not.toBe(ru[i]));
    expect(ru.every((text) => /[А-Яа-яЁё]/.test(text))).toBe(true);
    select('en');
    expect(read()).toEqual(en);
  });

  it('can be read and checked without being selected', () => {
    for (const { id } of LANGS) {
      select(id);
      expect(structuredClone(catalogueIn(id))).toEqual(structuredClone(HOTSPOTS));
      for (const other of LANGS) expect(validateCatalogue(HOTSPOTS, other.id), other.id + ' while ' + id).toEqual([]);
    }
    // a list is checked by the rules of the language that is asked for, not of the selected one
    const errors = validateCatalogue(catalogueIn('en'), 'ru');
    expect(errors.filter((e) => /what must be Russian text/.test(e)).length).toBe(HOTSPOTS.length);
    expect(validateCatalogue(HOTSPOTS, 'xx')).toEqual(['no text rules for the language xx']);
  });

  it('use US spelling and sentence case in English', () => {
    for (const h of catalogueIn('en')) {
      const texts = [h.title, h.label, ...cardTexts(h).map(([, t]) => t)].join(' ');
      expect(texts, h.id).not.toMatch(/travelling|centre|\bgrey\b|colour|metre|litre|labelled|tyre|aluminium|organis|\bmould/i);
      for (const name of [h.title, h.label, ...h.parts.map((p) => p.name)]) expect(name.replace(/\(?\b(BOP|VFD)\b\)?|No\. \d/g, '').slice(1), h.id).not.toMatch(/[A-Z]/);
    }
  });

  it('find what an English speech engine reads badly', () => {
    for (const bad of ['Runs at high psi.', 'Pumps, tanks, etc. are here.', 'Pump & tank', 'Mud and/or water.', 'The VFDs are here.', 'Pump No. two.', 'Half full, i.e. low.']) expect(textFaults(bad, 'en'), bad).toEqual(['cannot be spoken as written']);
    for (const good of ["The driller's cabin.", 'Up through the V-door.', 'No pump is needed.', 'High-pressure pipe; it bends.']) expect(textFaults(good, 'en'), good).toEqual([]);
    expect(textFaults('', 'en')).toEqual(['is empty']);
    expect(textFaults('Насос 2', 'en')).toEqual(['must be English text', 'contains a digit']);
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
    select('ru');
    expect(hotspotView(s)).toMatchObject({ system: SYSTEMS.mud, open: { title: TEXT.ru.shaker } });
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
  // This view shows the rig itself. The camp, the yard and the flare lie outside it and are
  // reached by moving the camera, and underground markers belong to the subsurface view.
  const atRig = HOTSPOTS.filter((h) => FIRST_IDS.includes(h.id));
  const anchors = atRig.map((h) => h.anchor);

  it('shows every rig marker of 1c.1 on a desktop screen at the start (before decluttering)', () => {
    expect(atRig.length).toBe(17);
    const p = projectAnchors(camera(1280 / 800, 45), anchors);
    const vp = { width: 1280, height: 800 };
    p.forEach((q, i) => expect(placeOnScreen(q, vp).visible, atRig[i].id).toBe(true));
  });

  it('keeps the mud-circulation markers on a portrait phone screen at the start', () => {
    // rig.js on portrait screens: fov 62, camera pulled back 1.35x, view offset 20 % up
    const c = camera(412 / 915, 62, 1.35);
    c.setViewOffset(412, 915, 0, Math.round(915 * 0.2), 412, 915);
    c.updateProjectionMatrix();
    const p = projectAnchors(c, anchors);
    expect(atRig.filter((h) => h.priority === 1).length).toBe(HOTSPOTS.filter((h) => h.priority === 1 && !h.underground).length);
    atRig.forEach((h, i) => {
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
