// Search and helper at sea (ROADMAP 1g.6a, tours and tasks 1g.6b): the catalogue of both installations, the same rules as on land.
import { afterEach, describe, it, expect } from 'vitest';
import { HOTSPOTS } from '../src/learn/equipmentCatalogue.js';
import { OFFSHORE_HOTSPOTS, RIG_HOTSPOTS, PLATFORM_HOTSPOTS } from '../src/learn/offshoreCatalogue.js';
import { searchCatalogue } from '../src/learn/search.js';
import { parseRequest, INTENTS } from '../src/learn/assistant.js';
import { unspeakable } from '../src/learn/speakable.js';
import { CONTENT } from '../src/learn/content.js';
import { DEFAULT_LANG, LANGS, missing, setLang } from '../src/i18n/i18n.js';

afterEach(() => { setLang(DEFAULT_LANG, { persist: false }); });
const ctx = (station, more = {}) => ({ list: OFFSHORE_HOTSPOTS, station, offers: CONTENT.offshore.offers, tours: CONTENT.offshore.asked, canOperate: (id) => id === 'hs-pedestal-crane', ...more });
const ids = (q, station, n = 6) => searchCatalogue(q, n, undefined, { list: OFFSHORE_HOTSPOTS, station }).map((r) => r.id);
const got = (text, station, more) => { const r = parseRequest(text, ctx(station, more)); return [r.intent, r.itemId, r.value].filter(Boolean).join(' '); };

describe('search at sea', () => {
  it('finds every place by its title, label and synonyms, in both languages', () => {
    for (const { id: lang } of LANGS) {
      setLang(lang, { persist: false });
      for (const h of OFFSHORE_HOTSPOTS) {
        const about = lang + ' ' + h.id + ' ';
        expect(ids(h.title, h.station)[0], about + h.title).toBe(h.id);
        expect(ids(h.label, h.station, 3), about + h.label).toContain(h.id);
        for (const s of h.synonyms) expect(ids(s, h.station, 8), about + s).toContain(h.id);
      }
    }
  }, 20000);
  it('puts what stands on the installation of the visitor first', () => {
    for (const [q, rig, platform] of [['helideck', 'hs-ju-helideck', 'hs-pf-helideck'], ['lifeboats', 'hs-ju-lifeboats', 'hs-pf-lifeboats'], ['control room', 'hs-ju-control', 'hs-pf-control'], ['жилой блок', 'hs-ju-quarters', 'hs-pf-quarters'], ['кран', 'hs-ju-crane', 'hs-pedestal-crane']]) {
      for (const [here, first, second] of [['rig', rig, platform], ['platform', platform, rig]]) { expect(ids(q, here)[0], q).toBe(first); expect(ids(q, here, 3), q).toContain(second); }
    }
    expect(ids('separators', 'rig')[0], 'what is only on the other one is still found').toBe('hs-pf-separators');
    expect(ids('derrick', 'platform')[0]).toBe('hs-ju-derrick');
  });
  it('knows nothing of the land rig, and the land rig nothing of the sea', () => {
    for (const q of ['pump', 'насос', 'crane', 'flare']) {
      expect(ids(q, 'rig').every((id) => OFFSHORE_HOTSPOTS.some((h) => h.id === id)), q).toBe(true);
      expect(searchCatalogue(q).every((r) => HOTSPOTS.includes(r.item)), q).toBe(true);
    }
    expect(searchCatalogue('helideck')).toEqual([]);
  });
});

const PHRASES = {
  en: [
    ['Show me the jacking system', 'show hs-ju-jacking'], ['where are the lifeboats', 'show hs-ju-lifeboats'], ['what is a christmas tree?', 'explain hs-pf-wells about'], ['what does a separator do', 'explain hs-ju-separator about'], ['what does a separator do', 'explain hs-pf-separators about', 'platform'], ['show me the crane on the platform', 'show hs-pedestal-crane'], ['the helideck of the rig', 'show hs-ju-helideck', 'platform'],
    ['why does the platform need a flare', 'explain hs-pf-flare purpose'], ['who works in the control room', 'who hs-ju-control'], ['what are the spud cans made of', 'explain hs-ju-spudcans parts'], ['what is a jack-up', 'overview'], ['what is a jack-up', 'station rig', 'platform'], ['what is a production platform', 'station platform'],
    ['go to the platform', 'station platform'], ['show me the production platform', 'station platform'], ['show me the rig', 'overview'], ['overview', 'overview'],
    ['take me under water', 'dive down'], ['dive', 'dive down'], ['back to the surface', 'dive up'], ['show the legs under water', 'show hs-ju-legs'],
    ['start the tour', 'tour sea-tour'], ['take me on a tour of the platform', 'tour oil-path'], ['follow the mud', 'tour sea-mud'], ['where does the mud go', 'tour sea-mud'], ['follow the oil and gas', 'tour oil-path'], ['follow the gas', 'tour oil-path'], ['where does the oil go', 'tour oil-path'], ['which way does the gas go', 'tour oil-path'],
    ['play the game', 'find-game'], ['play an easy game', 'find-game easy'], ['test my knowledge', 'quiz'], ['show me the geology', 'geology block'], ['what is below the seabed', 'geology block'], ['which rock is under the sea floor', 'geology block'], ['show me the oil trap', 'geology trap'], ['what does the bit cut in the rock', 'geology bit'], ['show me the seabed', 'show hs-ju-seabed'], ['how do the legs stand on the seabed', 'explain hs-ju-legs about'], ['sit at the console', 'unknown not-here'],
    ['practice on the platform crane', 'operate hs-pedestal-crane'], ['how heavy is the hull', 'unknown hs-ju-hull numbers'], ['how do I start the compressor', 'unknown hs-pf-compressors procedure'], ['stop the export pumps', 'unknown hs-pf-export-pumps control'],
    ['walk', 'walk'], ['switch to night', 'night'], ['help', 'help'], ['hello', 'unknown smalltalk'], ['sing a song', 'unknown not-understood'],
  ],
  ru: [
    ['Покажи подъёмное устройство', 'show hs-ju-jacking'], ['где шлюпки', 'show hs-ju-lifeboats'], ['что такое фонтанная арматура?', 'explain hs-pf-wells about'], ['зачем нужен сепаратор', 'explain hs-pf-separators purpose', 'platform'], ['расскажи про подъёмное устройство', 'explain hs-ju-jacking about'], ['как устроено подъёмное устройство', 'explain hs-ju-jacking parts'], ['покажи кран платформы', 'show hs-pedestal-crane'], ['что такое платформа', 'station platform'],
    ['кто работает в операторной', 'who hs-pf-control'], ['из чего состоят опорные башмаки', 'explain hs-ju-spudcans parts'],
    ['перейди на платформу', 'station platform'], ['покажи добывающую платформу', 'station platform'], ['на буровую', 'overview'], ['покажи буровую', 'overview'], ['обзор', 'overview'],
    ['под воду', 'dive down'], ['нырни', 'dive down'], ['на поверхность', 'dive up'],
    ['начни экскурсию', 'tour sea-tour'], ['экскурсия по платформе', 'tour oil-path'], ['путь раствора', 'tour sea-mud'], ['куда идёт раствор', 'tour sea-mud'], ['путь нефти и газа', 'tour oil-path'], ['куда идёт нефть', 'tour oil-path'], ['путь газа', 'tour oil-path'],
    ['давай поиграем', 'find-game'], ['лёгкая игра', 'find-game easy'], ['проверь мои знания', 'quiz'], ['покажи породы', 'geology block'], ['что под морским дном', 'geology block'], ['покажи породы под дном', 'geology block'], ['покажи ловушку нефти', 'geology trap'], ['как долото режет породу', 'geology bit'], ['покажи морское дно', 'show hs-ju-seabed'], ['что под водой', 'dive down'], ['за пульт', 'unknown not-here'],
    ['хочу поуправлять краном платформы', 'operate hs-pedestal-crane'], ['сколько весит корпус', 'unknown hs-ju-hull numbers'], ['как запустить компрессор', 'unknown hs-pf-compressors procedure'], ['останови насосы откачки', 'unknown hs-pf-export-pumps control'],
    ['прогулка', 'walk'], ['включи ночь', 'night'], ['помощь', 'help'], ['привет', 'unknown smalltalk'], ['спой песню', 'unknown not-understood'],
  ],
};
describe.each(LANGS.map((l) => l.id))('helper at sea, %s', (lang) => {
  const use = () => setLang(lang, { persist: false });
  it.each(PHRASES[lang])('«%s» → %s', (text, expected, station = 'rig') => { use(); expect(got(text, station)).toBe(expected); });

  it('shows and explains every place by its name', () => {
    use();
    const ask = { en: ['show me ', 'tell me about '], ru: ['покажи ', 'расскажи про '] }[lang];
    for (const h of OFFSHORE_HOTSPOTS) {
      expect(got(ask[0] + h.ask, h.station), h.ask).toBe('show ' + h.id);
      expect(got(ask[1] + h.ask, h.station), h.ask).toBe('explain ' + h.id + ' about');
    }
  });
  it('answers in whole sentences and suggests only what works', () => {
    use();
    const answers = PHRASES[lang].map(([text, , station = 'rig']) => [text, parseRequest(text, ctx(station)), station]);
    for (const h of OFFSHORE_HOTSPOTS) { const text = { en: 'how heavy is ', ru: 'сколько весит ' }[lang] + h.ask; const r = parseRequest(text, ctx(h.station)); expect([r.intent, r.itemId], text).toEqual(['unknown', h.id]); answers.push([text, r, h.station]); }
    for (const [text, r, station] of answers) {
      expect(INTENTS).toContain(r.intent);
      expect(r.reply, text).toMatch(lang === 'ru' ? /^[А-ЯЁ].*[.!?]$/ : /^[A-Z].*[.!?]$/);
      expect(r.reply, text).not.toMatch(/undefined|assistant\.|\{|\s{2}/);
      expect(unspeakable(r.reply, lang), text + ' → ' + r.reply).toBe(false);
      for (const s of r.suggestions || []) expect(parseRequest(s, ctx(station)).intent, text + ' → ' + s).not.toBe('unknown');
    }
    expect([...missing]).toEqual([]);
  });
});
