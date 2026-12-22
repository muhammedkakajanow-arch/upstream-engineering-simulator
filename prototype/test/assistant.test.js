import { describe, it, expect } from 'vitest';
import { HOTSPOTS } from '../src/learn/equipmentCatalogue.js';
import { TOURS } from '../src/learn/tours.js';
import { CLUES } from '../src/learn/findGame.js';
import { parseRequest, INTENTS, REPLIES } from '../src/learn/assistant.js';

const byId = (id) => HOTSPOTS.find((h) => h.id === id);
const got = (text, context) => {
  const r = parseRequest(text, context);
  return [r.intent, r.itemId, r.value].filter(Boolean).join(' ');
};
const open = (id) => ({ openItem: id });

// [request, expected "intent itemId value", context]
const PHRASES = [
  // show
  ['Покажи лебёдку', 'show hs-drawworks'],
  ['где стоит насос', 'show hs-mud-pump-1'],
  ['Где находится ПВО?', 'show hs-bop'],
  ['лебёдка', 'show hs-drawworks'],
  ['найди вибросито', 'show hs-shaker'],
  ['отведи меня к факелу', 'show hs-flare'],
  ['как пройти к культбудке', 'show hs-doghouse'],
  ['открой карточку второго насоса', 'show hs-mud-pump-2'],
  ['Покажи, пожалуйста, где хранят химию', 'show hs-chem-store'],
  ['где измеряют давление', 'show hs-standpipe'],
  ['top drive', 'show hs-top-drive'],
  ['покажи его', 'show hs-bop', open('hs-bop')],
  // explain
  ['что такое долото?', 'explain hs-bit about'],
  ['Расскажи про верхний привод', 'explain hs-top-drive about'],
  ['расскажи о превенторах подробнее', 'explain hs-bop about'],
  ['что такое свеча', 'explain hs-racking-board about'],
  ['как работает насос', 'explain hs-mud-pump-1 about'],
  ['что это', 'explain hs-flare about', open('hs-flare')],
  ['зачем нужен стояк', 'explain hs-standpipe purpose'],
  ['Зачем он нужен?', 'explain hs-mast purpose', open('hs-mast')],
  ['а это зачем', 'explain hs-mast purpose', open('hs-mast')],
  ['для чего вибросито', 'explain hs-shaker purpose'],
  ['из чего состоит лебёдка', 'explain hs-drawworks parts'],
  ['как он устроен', 'explain hs-mud-pump-1 parts', open('hs-mud-pump-1')],
  ['с чем он соединён', 'explain hs-shaker connects', open('hs-shaker')],
  ['куда уходит газ из сепаратора', 'explain hs-gas-separator connects'],
  ['куда раствор идёт после стояка', 'explain hs-standpipe connects'],
  // who
  ['кто здесь работает', 'who hs-racking-board', open('hs-racking-board')],
  ['кто работает на вышке', 'who hs-mast'],
  ['кто такой верховой', 'who hs-racking-board'],
  ['кто управляет лебёдкой', 'who hs-drawworks'],
  ['кто такой помощник бурильщика', 'who hs-drill-floor'],
  ['кто проверяет раствор', 'who hs-mud-tanks'],
  // moving through a tour
  ['дальше', 'next', { inTour: true }],
  ['следующая остановка', 'next'],
  ['поехали дальше', 'next'],
  ['назад', 'prev'],
  ['вернись к предыдущей', 'prev'],
  ['стоп', 'stop'],
  ['хватит', 'stop'],
  ['закончи экскурсию', 'stop'],
  ['останови экскурсию', 'stop'],
  // tours
  ['начни экскурсию', 'tour site-tour'],
  ['проведи экскурсию по буровой', 'tour site-tour'],
  ['познакомь меня с буровой', 'tour site-tour'],
  ['путь раствора', 'tour mud-path'],
  ['покажи путь раствора', 'tour mud-path'],
  ['как движется раствор', 'tour mud-path'],
  ['куда идёт раствор', 'tour mud-path'],
  // games
  ['давай поиграем', 'find-game'],
  ['хочу сыграть в сложную игру', 'find-game normal'],
  ['лёгкая игра', 'find-game easy'],
  ['найди оборудование', 'find-game'],
  ['проверь меня', 'quiz'],
  ['Проверка знаний', 'quiz'],
  ['хочу пройти тест', 'quiz'],
  // views and settings
  ['хочу погулять', 'walk'],
  ['режим от первого лица', 'walk'],
  ['общий вид', 'overview'],
  ['покажи всю буровую', 'overview'],
  ['включи ночь', 'night'],
  ['сделай день', 'day'],
  ['выключи ночь', 'day'],
  ['включи звук', 'sound-on'],
  ['выключи звук', 'sound-off'],
  ['включи голос', 'voice-on'],
  ['замолчи', 'voice-off'],
  ['не говори', 'voice-off'],
  ['повтори', 'repeat'],
  ['ещё раз', 'repeat'],
  ['помощь', 'help'],
  ['что ты умеешь', 'help'],
  // found with a second, independent list of phrasings
  ['чем занимается верховой', 'who hs-racking-board'],
  ['а что делает бурильщик', 'who hs-driller-cabin'],
  ['кто за него отвечает', 'who hs-shaker', open('hs-shaker')],
  ['что делает эта штука', 'explain hs-shaker about', open('hs-shaker')],
  ['откуда берётся электричество', 'explain hs-generators about'],
  ['зачем нужен раствор', 'explain hs-mud-tanks purpose'],
  ['как раствор поднимается наверх', 'tour mud-path'],
  ['запусти экскурсию путь раствора', 'tour mud-path'],
  ['мне нужна кабина бурильщика', 'show hs-driller-cabin'],
  ['где живут рабочие', 'show hs-camp'],
  ['где газ сжигают', 'show hs-flare'],
  ['покажи под землёй', 'show hs-bit'],
  ['начни игру', 'find-game'],
  ['хватит играть', 'stop'],
  ['закрой карточку насоса', 'stop'],
  ['прогулка', 'walk'],
  ['верни вид сверху', 'overview'],
  ['сесть за пульт', 'console'],
  ['хочу потренироваться', 'console'],
  ['что такое пульт', 'explain hs-driller-cabin about'],
  ['сделай потише', 'sound-off'],
  ['музыку выключи', 'sound-off'],
  ['что я могу спросить', 'help'],
  ['ты кто', 'help', open('hs-shaker')],
  ['добрый день', 'unknown smalltalk'],
  ['спасибо', 'unknown smalltalk'],
  ['работает ли буровая ночью', 'unknown not-understood'],
  ['убери метки', 'unknown not-understood'],
  // honest refusals
  ['', 'unknown empty'],
  ['зачем он нужен', 'unknown no-item'],
  ['кто здесь работает', 'unknown no-item'],
  ['где самолёт', 'unknown no-item'],
  ['зачем нужен самолёт', 'unknown no-item', open('hs-mast')],
  ['какое давление в стояке?', 'unknown hs-standpipe numbers'],
  ['сколько весит лебёдка', 'unknown hs-drawworks numbers'],
  ['характеристики насоса', 'unknown hs-mud-pump-1 numbers'],
  ['как закрыть превентор', 'unknown hs-bop procedure'],
  ['что делать при выбросе', 'unknown procedure'],
  ['останови насос', 'unknown hs-mud-pump-1 control'],
  ['закрой превенторы', 'unknown hs-bop control'],
  ['какая сегодня погода', 'unknown not-understood'],
  ['абракадабра', 'unknown not-understood'],
];

describe('assistant: requests', () => {
  it.each(PHRASES)('«%s» → %s', (text, expected, context) => {
    expect(got(text, context)).toBe(expected);
  });

  it('is tested with every intent', () => {
    const seen = new Set(PHRASES.map(([, e]) => e.split(' ')[0]));
    expect([...seen].sort()).toEqual([...INTENTS].sort());
    expect(PHRASES.length).toBeGreaterThanOrEqual(40);
  });

  it('shows and explains every item by its name', () => {
    for (const h of HOTSPOTS) {
      const name = CLUES[h.id] ? CLUES[h.id].name.replace(/^Найдите /, '') : h.title.toLowerCase();
      const twin = h.id === 'hs-mud-pump-2' ? 'hs-mud-pump-2' : h.id;
      const asked = h.id === 'hs-mud-pump-2' ? 'второй буровой насос' : name;
      expect(got('покажи ' + asked), asked).toBe('show ' + twin);
      expect(got('расскажи про ' + asked), asked).toBe('explain ' + twin + ' about');
    }
  });
});

describe('assistant: replies', () => {
  it('answers only with the text of the catalogue', () => {
    const shaker = byId('hs-shaker');
    expect(parseRequest('что такое вибросито').reply).toBe('Вибросито. ' + shaker.what + ' ' + shaker.purpose);
    expect(parseRequest('зачем нужно вибросито').reply).toBe('Вибросито. ' + shaker.purpose);
    expect(parseRequest('кто работает на вибросите').reply).toBe('Вибросито. ' + shaker.who);
    expect(parseRequest('как устроено вибросито').reply).toBe('Вибросито. Основные части: приёмная коробка, сетки, вибраторы.');
    expect(parseRequest('с чем связано вибросито').reply).toBe('Вибросито. ' + shaker.connects.map((c) => c.how + '.').join(' '));
    expect(parseRequest('покажи первый насос').reply).toBe('Показываю: буровой насос номер один.');
  });

  it('is always a sentence that can be shown and spoken, with a valid id', () => {
    for (const [text, , context] of PHRASES) {
      const r = parseRequest(text, context);
      expect(INTENTS).toContain(r.intent);
      expect(r.reply, text).toMatch(/^[А-ЯЁ].*[.!?]$/);
      expect(r.reply, text).not.toMatch(/\d|[A-Za-z№]|[А-ЯЁ]{2,}|undefined|\s{2}/);
      if (r.itemId) expect(byId(r.itemId), text).toBeTruthy();
      if (r.intent === 'tour') expect(TOURS[r.value], text).toBeTruthy();
    }
  });

  it('says honestly what it cannot do and offers phrases that work', () => {
    expect(parseRequest('какое давление в стояке').reply).toContain(REPLIES.numbers);
    expect(parseRequest('как закрыть превентор').reply).toMatch(/не инструкция/);
    expect(parseRequest('включи насос').reply).toMatch(/панель бурильщика/);
    expect(parseRequest('спой песню').reply).toContain(REPLIES.notUnderstood);
    for (const [text, expected, context] of PHRASES.filter(([, e]) => /^(unknown|help)/.test(e))) {
      const r = parseRequest(text, context);
      expect(r.suggestions.length, text).toBeGreaterThanOrEqual(2);
      expect(r.suggestions.length, text).toBeLessThanOrEqual(3);
      for (const s of r.suggestions) expect(parseRequest(s).intent, expected + ': ' + s).not.toBe('unknown');
    }
  });

  it('repeats the last reply and knows when no tour is running', () => {
    expect(parseRequest('повтори', { lastReply: 'Показываю: вибросито.' }).reply).toBe('Показываю: вибросито.');
    expect(parseRequest('повтори').reply).toBe(REPLIES.nothingToRepeat);
    expect(parseRequest('дальше', { inTour: false })).toEqual({ intent: 'next', reply: REPLIES.noTour });
    expect(parseRequest('дальше', { inTour: true }).reply).toBe(REPLIES.next);
  });

  it('survives odd input', () => {
    for (const t of [null, undefined, 42, '!!!', '🙂', 'а', 'и'.repeat(500)]) expect(INTENTS).toContain(parseRequest(t, null).intent);
    expect(parseRequest('зачем он нужен', { openItem: 'hs-nowhere' }).value).toBe('no-item');
  });

  it('never calls the quiz an exam', () => {
    expect(parseRequest('экзамен').reply).toMatch(/самопроверка, а не экзамен/);
  });
});
