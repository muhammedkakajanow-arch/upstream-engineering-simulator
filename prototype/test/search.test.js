import { afterEach, beforeEach, describe, it, expect } from 'vitest';
import { HOTSPOTS } from '../src/learn/equipmentCatalogue.js';
import { searchCatalogue, normalizeText, stem, editDistance, wordScore, queryTokens, tokenize } from '../src/learn/search.js';
import { DEFAULT_LANG, LANGS, setLang } from '../src/i18n/i18n.js';

const first = (q) => searchCatalogue(q)[0]?.id;
const ids = (q, n) => searchCatalogue(q, n).map((r) => r.id);

const use = (lang) => beforeEach(() => { setLang(lang, { persist: false }); });
afterEach(() => { setLang(DEFAULT_LANG, { persist: false }); });

describe('search: text handling', () => {
  it('normalises case, ё, hyphens and punctuation', () => {
    expect(normalizeText('  Буровая ЛЕБЁДКА?! ')).toBe('буровая лебедка');
    expect(normalizeText('дизель-генератор № 1')).toBe('дизель генератор 1');
    expect(normalizeText(null)).toBe('');
  });

  it('brings case forms together', () => {
    for (const [a, b] of [['насос', 'насосами'], ['лебедка', 'лебедкой'], ['вышка', 'вышку'], ['емкость', 'емкостями'], ['долото', 'долотом'], ['сито', 'сита']]) {
      expect(stem(a), a + ' ' + b).toBe(stem(b));
    }
    expect(stem('газ')).toBe('газ');
    expect(stem('pumps')).toBe('pump');
  });

  it('measures typing errors, including swapped neighbours', () => {
    expect(editDistance('насос', 'насос')).toBe(0);
    expect(editDistance('насос', 'насоз')).toBe(1);
    expect(editDistance('насос', 'нассо')).toBe(1);
    expect(editDistance('насос', 'вышка')).toBe(3);
  });

  it('does not forgive errors in short words', () => {
    expect(wordScore('бак', 'бар')).toBe(0);
    expect(wordScore('кран', 'краб')).toBe(0);
    expect(wordScore('насоз', 'насос')).toBeGreaterThan(0.4);
  });

  it('ignores words that only ask', () => {
    expect(queryTokens('покажи мне, где стоит насос')).toEqual(['насос']);
    expect(queryTokens('где')).toEqual([]);
  });
});

describe('search: English text handling', () => {
  it('drops apostrophes and joins words that belong together', () => {
    expect(normalizeText("The Driller's cabin?!")).toBe('the drillers cabin');
    expect(normalizeText('driller’s')).toBe('drillers');
    expect(tokenize('Draw works, B.O.P. and V F D')).toEqual(['drawworks', 'bop', 'and', 'vfd']);
    expect(tokenize('MP2')).toEqual(['mp', '2']);
  });

  it('brings plurals and verb forms together', () => {
    for (const [a, b] of [['shaker', 'shakers'], ['pit', 'pits'], ['supply', 'supplies'], ['bush', 'bushes'], ['choke', 'chokes'], ['drill', 'drilling'], ['drill', 'drilled'],
      ['pump', 'pumping'], ['mix', 'mixing'], ['store', 'stored'], ['sleep', 'sleeping'], ['live', 'living'], ['run', 'running'], ['valve', 'valves']]) {
      expect(stem(a), a + ' ' + b).toBe(stem(b));
    }
    for (const w of ['drawworks', 'casing', 'gas', 'string', 'drillstring', 'class', 'annulus', 'bus']) expect(stem(w), w).toBe(w);
    expect(stem('casings')).toBe('casing');
  });

  it('reads UK spelling as US spelling', () => {
    for (const [uk, us] of [['travelling', 'traveling'], ['centre', 'center'], ['centres', 'centers'], ['grey', 'gray'], ['colour', 'color'], ['refuelling', 'refueling'], ['pressurised', 'pressurized'], ['mould', 'mold']]) {
      expect(tokenize(uk), uk).toEqual([us]);
    }
    expect(tokenize('drilling controlled sour hour more')).toEqual(['drilling', 'controlled', 'sour', 'hour', 'more']);
  });

  it('forgives errors in long words only', () => {
    expect(wordScore('shkaer', 'shaker')).toBeGreaterThan(0.4);
    expect(wordScore('seperator', 'separator')).toBeGreaterThan(0.4);
    for (const [a, b] of [['stock', 'stack'], ['plane', 'plant'], ['mask', 'mast'], ['car', 'carriage'], ['war', 'warehouse']]) expect(wordScore(a, b, false), a + ' ' + b).toBe(0);
    expect(wordScore('car', 'carriage')).toBeGreaterThan(0.4); // an unfinished word in the search field
    expect(wordScore('кот', 'kot')).toBe(0);
  });

  it('ignores words that only ask', () => {
    expect(queryTokens('Please show me where the shale shaker is')).toEqual(['shale', 'shaker']);
    expect(queryTokens('where is the')).toEqual([]);
  });
});

describe('search: English queries', () => {
  use('en');
  const cases = [
    ['pump', 'hs-mud-pump-1'], ['mud pumps', 'hs-mud-pump-1'], ['triplex', 'hs-mud-pump-1'], ['mudpump', 'hs-mud-pump-1'], ['second pump', 'hs-mud-pump-2'], ['mud pump number two', 'hs-mud-pump-2'], ['MP-2', 'hs-mud-pump-2'],
    ['mast', 'hs-mast'], ['derrick', 'hs-mast'], ['derick', 'hs-mast'], ['BOP', 'hs-bop'], ['B.O.P.', 'hs-bop'], ['preventor', 'hs-bop'], ['shear rams', 'hs-bop'],
    ['where is the shaker', 'hs-shaker'], ['shakers', 'hs-shaker'], ['shkaer', 'hs-shaker'], ['screens', 'hs-shaker'], ['desander', 'hs-hydrocyclones'], ['desilters', 'hs-hydrocyclones'], ['cones', 'hs-hydrocyclones'], ['centrifuge', 'hs-centrifuge'], ['centrifuje', 'hs-centrifuge'], ['drawworks', 'hs-drawworks'], ['draw works', 'hs-drawworks'], ['drawwork', 'hs-drawworks'],
    ['derrickman', 'hs-racking-board'], ['monkey board', 'hs-racking-board'], ['TDS', 'hs-top-drive'], ['swivel', 'hs-top-drive'], ['travelling block', 'hs-top-drive'], ['traveling block', 'hs-top-drive'],
    ['drill pipe', 'hs-drill-string'], ['drill collars', 'hs-drill-string'], ['casing', 'hs-casing'], ['where is the pipe kept', 'hs-pipe-rack'], ['V-door', 'hs-pipe-rack'], ['water', 'hs-water-tank'], ['pond', 'hs-water-pit'],
    ['flair', 'hs-flare'], ['electricity', 'hs-generators'], ['genset', 'hs-generators'], ['fuel', 'hs-fuel-tank'], ['SPP', 'hs-standpipe'], ['kelly hose', 'hs-standpipe'], ['drill bit', 'hs-bit'], ['annular space', 'hs-annulus'],
    ['manifoild', 'hs-choke-manifold'], ['MGS', 'hs-gas-separator'], ['poor boy degasser', 'hs-gas-separator'], ['seperator', 'hs-gas-separator'], ['dog house', 'hs-doghouse'], ['crane', 'hs-crane'], ['spare parts', 'hs-warehouse'],
    ['barite', 'hs-chem-store'], ['mud hopper', 'hs-mixing-hopper'], ['cuttings', 'hs-cuttings'], ['main gate', 'hs-gate'], ['mess hall', 'hs-camp'], ['toolpusher', 'hs-camp'], ['welding', 'hs-workshop'], ['wellhead', 'hs-wellhead'],
    ['pumpjack', 'hs-prod-srp'], ['sucker rod pump', 'hs-prod-srp'], ['electric submersible pump', 'hs-prod-esp'], ['ESP', 'hs-prod-esp'], ['jet pump', 'hs-prod-jet'], ['power fluid', 'hs-prod-jet'], ['gathering manifold', 'hs-prod-manifold'], ['pipeline', 'hs-prod-manifold'],
    ['service pad', 'hs-int-area'], ['well intervention', 'hs-int-area'], ['slickline', 'hs-int-sl'], ['lubricator', 'hs-int-sl'], ['coiled tubing', 'hs-int-ct'], ['injector head', 'hs-int-ct'], ['pump truck', 'hs-int-pump'], ['treating iron', 'hs-int-pump'],
    ['well centre', 'hs-wellhead'], ['red bottles', 'hs-bop-accumulator'], ['VFD', 'hs-vfd-house'], ['crown', 'hs-crown-block'], ['rotary table', 'hs-drill-floor'], ['slips', 'hs-drill-floor'], ['iron roughneck', 'hs-iron-roughneck'], ['power tongs', 'hs-iron-roughneck'], ['roughneck', 'hs-drill-floor'], ['return line', 'hs-flowline'],
    ['mud pits', 'hs-mud-tanks'], ['tanks', 'hs-mud-tanks'], ["driller's chair", 'hs-driller-cabin'],
  ];
  it.each(cases)('%s → %s', (q, id) => {
    expect(first(q)).toBe(id);
  });

  it('covers every item with at least one of these queries', () => {
    expect(new Set(cases.map(([, id]) => id)).size).toBe(HOTSPOTS.length);
  });

  it('returns both pumps for "pump" and both water places for "water"', () => {
    expect(ids('pump', 2)).toEqual(['hs-mud-pump-1', 'hs-mud-pump-2']);
    expect(ids('water', 2)).toEqual(['hs-water-tank', 'hs-water-pit']);
  });

  it('finds an unfinished word while the learner is typing', () => {
    for (const [q, id] of [['shak', 'hs-shaker'], ['draww', 'hs-drawworks'], ['gen', 'hs-generators'], ['cra', 'hs-crane'], ['stand', 'hs-standpipe']]) expect(ids(q, 3), q).toContain(id);
  });

  it('gives nothing for everyday words', () => {
    for (const q of ['', 'the', 'where is it', 'xyz', 'airplane', 'weather', 'money', 'coffee', 'music', 'stock', 'thanks', 'settings', '12']) expect(searchCatalogue(q), q).toEqual([]);
  });
});

describe('search: both languages', () => {
  it('finds every item in either language, whatever language is selected', () => {
    for (const { id: selected } of LANGS) for (const { id: typed } of LANGS) {
      setLang(typed, { persist: false });
      const words = HOTSPOTS.map((h) => [h.id, h.title, h.label, h.synonyms]);
      setLang(selected, { persist: false });
      for (const [id, title, label, synonyms] of words) {
        const about = selected + ' ' + typed + ' ' + id + ' ';
        expect(first(title), about + title).toBe(id);
        if (id !== 'hs-mud-pump-2') expect(ids(label, 2), about + label).toContain(id);
        for (const s of synonyms) expect(ids(s, 6), about + s).toContain(id);
      }
    }
  }, 20000);

  it('counts the other language a little less', () => {
    const [en, ru] = ['drawworks', 'лебедка'].map((q) => searchCatalogue(q)[0].score);
    expect(en).toBeGreaterThan(ru);
    expect(ru).toBeGreaterThan(0.85);
    setLang('ru', { persist: false });
    expect(searchCatalogue('лебедка')[0].score).toBeGreaterThan(searchCatalogue('drum')[0].score);
  });

  it('returns the live catalogue item', () => {
    const { item } = searchCatalogue('вибросито')[0];
    expect(item.title).toBe('Shale shaker');
    setLang('ru', { persist: false });
    expect(item.title).toBe('Вибросито');
  });
});

describe('search: Russian queries', () => {
  use('ru');
  const cases = [
    ['насос', 'hs-mud-pump-1'], ['насосам', 'hs-mud-pump-1'], ['второй насос', 'hs-mud-pump-2'], ['буровой насос номер два', 'hs-mud-pump-2'],
    ['вышк', 'hs-mast'], ['мачта', 'hs-mast'], ['превентор', 'hs-bop'], ['ПВО', 'hs-bop'], ['bop', 'hs-bop'],
    ['где сито', 'hs-shaker'], ['вибро-сито', 'hs-shaker'], ['пескоотделитель', 'hs-hydrocyclones'], ['илоотделитель', 'hs-hydrocyclones'], ['гидроциклоны', 'hs-hydrocyclones'], ['центрифуга', 'hs-centrifuge'], ['где центрифуга', 'hs-centrifuge'], ['mud pump', 'hs-mud-pump-1'], ['лебедка', 'hs-drawworks'], ['лебёдку', 'hs-drawworks'],
    ['буровой ключ', 'hs-iron-roughneck'], ['автоматический ключ', 'hs-iron-roughneck'], ['клинья', 'hs-drill-floor'], ['лебётка', 'hs-drawworks'], ['бурильшик', 'hs-driller-cabin'], ['верховой', 'hs-racking-board'], ['полати', 'hs-racking-board'],
    ['СВП', 'hs-top-drive'], ['вертлюг', 'hs-top-drive'], ['обсадные трубы', 'hs-casing'], ['бурильные трубы', 'hs-drill-string'],
    ['где хранят трубы', 'hs-pipe-rack'], ['вода', 'hs-water-tank'], ['котлован', 'hs-water-pit'], ['факил', 'hs-flare'], ['электричество', 'hs-generators'],
    ['солярка', 'hs-fuel-tank'], ['стояк', 'hs-standpipe'], ['шланг', 'hs-standpipe'], ['долото', 'hs-bit'], ['затруб', 'hs-annulus'],
    ['монифольд', 'hs-choke-manifold'], ['штуцер', 'hs-choke-manifold'], ['сепоратор', 'hs-gas-separator'], ['культбудка', 'hs-doghouse'],
    ['автокран', 'hs-crane'], ['запчасти', 'hs-warehouse'], ['барит', 'hs-chem-store'], ['гидроворонка', 'hs-mixing-hopper'], ['шлам', 'hs-cuttings'],
    ['проходная', 'hs-gate'], ['столовая', 'hs-camp'], ['сварка', 'hs-workshop'], ['устье', 'hs-wellhead'],
    ['станок-качалка', 'hs-prod-srp'], ['ШГН', 'hs-prod-srp'], ['ЭЦН', 'hs-prod-esp'], ['погружной насос', 'hs-prod-esp'], ['струйный насос', 'hs-prod-jet'], ['гребёнка', 'hs-prod-manifold'], ['трубопровод', 'hs-prod-manifold'], ['красные баллоны', 'hs-bop-accumulator'],
    ['площадка сервиса', 'hs-int-area'], ['канатные работы', 'hs-int-sl'], ['лубрикатор', 'hs-int-sl'], ['ГНКТ', 'hs-int-ct'], ['колтюбинг', 'hs-int-ct'], ['насосный агрегат', 'hs-int-pump'],
    ['частотник', 'hs-vfd-house'], ['кронблок', 'hs-crown-block'], ['ротор', 'hs-drill-floor'], ['желоб', 'hs-flowline'], ['емкости', 'hs-mud-tanks'],
  ];
  it.each(cases)('%s → %s', (q, id) => {
    expect(first(q)).toBe(id);
  });

  it('covers every item with at least one of these queries', () => {
    expect(new Set(cases.map(([, id]) => id)).size).toBe(HOTSPOTS.length);
  });

  it('finds every item by its own label, title and synonyms', () => {
    for (const h of HOTSPOTS) {
      expect(first(h.title), h.title).toBe(h.id);
      if (h.id !== 'hs-mud-pump-2') expect(ids(h.label, 2), h.label).toContain(h.id);
      for (const s of h.synonyms) expect(ids(s, 6), h.id + ' ' + s).toContain(h.id);
    }
  });

  it('returns both pumps for «насос» and both water places for «вода»', () => {
    expect(ids('насос', 2)).toEqual(['hs-mud-pump-1', 'hs-mud-pump-2']);
    expect(ids('вода', 2)).toEqual(['hs-water-tank', 'hs-water-pit']);
  });

  it('gives nothing for empty or foreign queries', () => {
    for (const q of ['', '   ', null, undefined, '?!', 'где', 'xyz', 'самолёт', 'погода завтра', '12']) expect(searchCatalogue(q), String(q)).toEqual([]);
  });

  it('keeps to the limit and returns sorted scores with the item', () => {
    const r = searchCatalogue('труба', 3);
    expect(r.length).toBe(3);
    expect(r.every((x, i) => i === 0 || r[i - 1].score >= x.score)).toBe(true);
    expect(r[0].item).toBe(HOTSPOTS.find((h) => h.id === r[0].id));
    expect(searchCatalogue('труба', 0)).toEqual([]);
  });
});
