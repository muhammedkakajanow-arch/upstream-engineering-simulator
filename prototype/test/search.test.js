import { describe, it, expect } from 'vitest';
import { HOTSPOTS } from '../src/learn/equipmentCatalogue.js';
import { searchCatalogue, normalizeText, stem, editDistance, wordScore, queryTokens } from '../src/learn/search.js';

const first = (q) => searchCatalogue(q)[0]?.id;
const ids = (q, n) => searchCatalogue(q, n).map((r) => r.id);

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

describe('search: queries', () => {
  const cases = [
    ['насос', 'hs-mud-pump-1'], ['насосам', 'hs-mud-pump-1'], ['второй насос', 'hs-mud-pump-2'], ['буровой насос номер два', 'hs-mud-pump-2'],
    ['вышк', 'hs-mast'], ['мачта', 'hs-mast'], ['превентор', 'hs-bop'], ['ПВО', 'hs-bop'], ['bop', 'hs-bop'],
    ['где сито', 'hs-shaker'], ['вибро-сито', 'hs-shaker'], ['mud pump', 'hs-mud-pump-1'], ['лебедка', 'hs-drawworks'], ['лебёдку', 'hs-drawworks'],
    ['лебётка', 'hs-drawworks'], ['бурильшик', 'hs-driller-cabin'], ['верховой', 'hs-racking-board'], ['полати', 'hs-racking-board'],
    ['СВП', 'hs-top-drive'], ['вертлюг', 'hs-top-drive'], ['обсадные трубы', 'hs-casing'], ['бурильные трубы', 'hs-drill-string'],
    ['где хранят трубы', 'hs-pipe-rack'], ['вода', 'hs-water-tank'], ['котлован', 'hs-water-pit'], ['факил', 'hs-flare'], ['электричество', 'hs-generators'],
    ['солярка', 'hs-fuel-tank'], ['стояк', 'hs-standpipe'], ['шланг', 'hs-standpipe'], ['долото', 'hs-bit'], ['затруб', 'hs-annulus'],
    ['монифольд', 'hs-choke-manifold'], ['штуцер', 'hs-choke-manifold'], ['сепоратор', 'hs-gas-separator'], ['культбудка', 'hs-doghouse'],
    ['автокран', 'hs-crane'], ['запчасти', 'hs-warehouse'], ['барит', 'hs-chem-store'], ['гидроворонка', 'hs-mixing-hopper'], ['шлам', 'hs-cuttings'],
    ['проходная', 'hs-gate'], ['столовая', 'hs-camp'], ['сварка', 'hs-workshop'], ['устье', 'hs-wellhead'], ['красные баллоны', 'hs-bop-accumulator'],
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
