import { afterEach, beforeEach, describe, it, expect } from 'vitest';
import { HOTSPOTS } from '../src/learn/equipmentCatalogue.js';
import { TOURS } from '../src/learn/tours.js';
import { CLUES } from '../src/learn/findGame.js';
import { parseRequest, INTENTS, REPLIES } from '../src/learn/assistant.js';
import { unspeakable } from '../src/learn/speakable.js';
import { DEFAULT_LANG, LANGS, missing, setLang } from '../src/i18n/i18n.js';

const byId = (id) => HOTSPOTS.find((h) => h.id === id);
const got = (text, context) => {
  const r = parseRequest(text, context);
  return [r.intent, r.itemId, r.value].filter(Boolean).join(' ');
};
const open = (id) => ({ openItem: id });

const use = (lang) => beforeEach(() => { setLang(lang, { persist: false }); });
afterEach(() => { setLang(DEFAULT_LANG, { persist: false }); });

// [request, expected "intent itemId value", context]
const PHRASES_RU = [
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
  ['покажи геологию', 'geology block'],
  ['какие породы под буровой', 'geology block'],
  ['что такое антиклиналь', 'geology anticline'],
  ['где ловушка нефти', 'geology trap'],
  ['покажи сброс', 'geology fault'],
  ['покажи угловое несогласие', 'geology unconformity'],
  ['покажи каротаж', 'geology well'],
  ['покажи керн', 'geology core'],
  ['как долото режет породу', 'geology bit'],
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
  ['зачем нужен раствор', 'answer mudWhy'], // since 1h.8 a prepared answer about the mud itself, with a way to the tanks
  ['что такое газонефтеводопроявление', 'answer kick'],
  ['откуда взялась нефть', 'answer oilOrigin'],
  ['зачем цементируют скважину', 'answer cement'],
  ['говори медленнее', 'voice-slower'],
  ['говори быстрее', 'voice-faster'],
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
  // training modes of the equipment
  ['потренироваться на насосе', 'operate hs-mud-pump-1'],
  ['запусти тренировку на вибросите', 'operate hs-shaker'],
  ['хочу поработать на лебёдке', 'operate hs-drawworks'],
  ['хочу научиться управлять верхним приводом', 'operate hs-top-drive'],
  ['учебный режим: блок превенторов', 'operate hs-bop'],
  ['можно мне самому запустить насос?', 'operate hs-mud-pump-1'],
  ['хочу потренироваться', 'operate hs-shaker', open('hs-shaker')],
  ['дай попробовать поуправлять им', 'operate hs-top-drive', open('hs-top-drive')],
  ['тренировка в кабине бурильщика', 'console'],
  ['начни упражнение', 'exercises'], // since 1h.8 the list of exercises; «сесть за пульт» still leads to the cabin
  ['хочу потренироваться на самолёте', 'unknown no-item'],
  ['закончи упражнение с насосом', 'stop'],
  // language
  ['переключи на английский', 'lang-en'],
  ['говори по-английски', 'lang-en'],
  ['говори по-русски', 'lang-ru'],
  ['на русском, пожалуйста', 'lang-ru'],
  ['я не понимаю по-русски', 'lang-en'],
  ['смени язык', 'lang-en'],
  // a greeting does not hide the request
  ['привет, покажи насос', 'show hs-mud-pump-1'],
  ['спасибо, хватит', 'stop'],
  ['помоги найти факел', 'show hs-flare'],
  ['кто сидит за пультом', 'who hs-driller-cabin'],
  ['попробовать насос', 'operate hs-mud-pump-1'],
  ['что это за красная штука', 'explain hs-bop about', open('hs-bop')],
  ['говори тише', 'voice-off'],
  ['включи свет', 'unknown not-understood'],
  ['расскажи про русскую буровую', 'tour site-tour'],
  ['что мне теперь делать', 'help'],
  ['что мне делать дальше', 'next'],
  ['что мне делать при выбросе', 'unknown procedure'],
  ['где я', 'overview'],
];

const PHRASES_EN = [
  // show
  ['Show me the drawworks', 'show hs-drawworks'],
  ['where is the pump', 'show hs-mud-pump-1'],
  ['Where is the BOP?', 'show hs-bop'],
  ["where's the B.O.P.", 'show hs-bop'],
  ['drawworks', 'show hs-drawworks'],
  ['draw works', 'show hs-drawworks'],
  ['find the shale shaker', 'show hs-shaker'],
  ['take me to the flare', 'show hs-flare'],
  ['how do I get to the doghouse', 'show hs-doghouse'],
  ['open the card of the second pump', 'show hs-mud-pump-2'],
  ['show me pump number two please', 'show hs-mud-pump-2'],
  ['Could you please show me where the chemicals are stored?', 'show hs-chem-store'],
  ['where is the pressure measured', 'show hs-standpipe'],
  ['top drive', 'show hs-top-drive'],
  ['TDS', 'show hs-top-drive'],
  ['show it to me', 'show hs-bop', open('hs-bop')],
  ['the travelling block', 'show hs-top-drive'],
  ['I want to see the crown block', 'show hs-crown-block'],
  ['I need the driller’s cabin', 'show hs-driller-cabin'],
  ['where do they burn the gas', 'show hs-flare'],
  ['where do the workers sleep', 'show hs-camp'],
  ['where does the crew eat', 'show hs-camp'],
  ["I can't find the choke manifold", 'show hs-choke-manifold'],
  ['which way to the camp', 'show hs-camp'],
  ['where do they store the pipe', 'show hs-pipe-rack'],
  ['where is the company man', 'show hs-camp'],
  ['show me the guard house', 'show hs-gate'],
  ['look for the spare parts', 'show hs-warehouse'],
  ['bring me to the choke manifold', 'show hs-choke-manifold'],
  ["let's go to the mud tanks", 'show hs-mud-tanks'],
  ['walk me to the wellhead', 'show hs-wellhead'],
  ['show me underground', 'show hs-bit'],
  ['where is the well', 'show hs-wellhead'],
  ['where does the crane stand', 'show hs-crane'],
  ['help me find the generators', 'show hs-generators'],
  ['switch to the second pump', 'show hs-mud-pump-2'],
  // explain
  ["what's a drill bit?", 'explain hs-bit about'],
  ['Tell me about the top drive', 'explain hs-top-drive about'],
  ['tell me more about the blowout preventers', 'explain hs-bop about'],
  ['what is a stand of pipe', 'explain hs-racking-board about'],
  ['what is an MGS', 'explain hs-gas-separator about'],
  ['how does the mud pump work', 'explain hs-mud-pump-1 about'],
  ['what is this', 'explain hs-flare about', open('hs-flare')],
  ['what does it do', 'explain hs-shaker about', open('hs-shaker')],
  ['explain the annulus', 'explain hs-annulus about'],
  ['what does the drawworks do', 'explain hs-drawworks about'],
  ['which one is the shale shaker', 'explain hs-shaker about'],
  ['where does the electricity come from', 'explain hs-generators connects'],
  ['what is well control', 'explain hs-bop about'],
  ['what is standpipe pressure', 'explain hs-standpipe about'],
  ['can I see inside the pump', 'explain hs-mud-pump-1 parts'],
  ['why do we need a standpipe', 'explain hs-standpipe purpose'],
  ["what's it for?", 'explain hs-mast purpose', open('hs-mast')],
  ['why is it needed', 'explain hs-mast purpose', open('hs-mast')],
  ['what is the shaker used for', 'explain hs-shaker purpose'],
  ['what is the purpose of the accumulator', 'explain hs-bop-accumulator purpose'],
  ["what's the point of a flare", 'explain hs-flare purpose'],
  ['why do you need drilling mud', 'answer mudWhy'], // since 1h.8 a prepared answer about the mud itself, with a way to the tanks
  ['what is a kick', 'answer kick'],
  ['how did the oil form', 'answer oilOrigin'],
  ['why do they cement the well', 'answer cement'],
  ['start the training exercise', 'exercises'],
  ['speak slower', 'voice-slower'],
  ['talk faster please', 'voice-faster'],
  ['what are the parts of the drawworks', 'explain hs-drawworks parts'],
  ['what are the main parts of a BOP', 'explain hs-bop parts'],
  ['what is it made of', 'explain hs-mud-pump-1 parts', open('hs-mud-pump-1')],
  ["what's inside the pump", 'explain hs-mud-pump-1 parts'],
  ['what is it connected to', 'explain hs-shaker connects', open('hs-shaker')],
  ['where does the gas go from the separator', 'explain hs-gas-separator connects'],
  ['where does the mud go after the standpipe', 'explain hs-standpipe connects'],
  // who
  ['who works here', 'who hs-racking-board', open('hs-racking-board')],
  ['who works on the mast', 'who hs-mast'],
  ['who is the derrickhand', 'who hs-racking-board'],
  ['who controls the drawworks', 'who hs-drawworks'],
  ['what does a roughneck do', 'who hs-drill-floor'],
  ['who checks the mud', 'who hs-mud-tanks'],
  ['how does the driller control the pump', 'who hs-mud-pump-1'],
  ['tell me about the mud engineer', 'who hs-chem-store'],
  ["what is the driller's job", 'who hs-driller-cabin'],
  ["who's responsible for it", 'who hs-shaker', open('hs-shaker')],
  ['who sits at the console', 'who hs-driller-cabin'],
  // moving through a tour
  ['next', 'next', { inTour: true }],
  ['next stop please', 'next'],
  ['go on', 'next'],
  ['continue', 'next'],
  ['skip this stop', 'next'],
  ["ok let's keep going", 'next'],
  ['back', 'prev'],
  ['go back to the previous stop', 'prev'],
  ['stop', 'stop'],
  ["that's enough", 'stop'],
  ['end the tour', 'stop'],
  ['stop the tour please', 'stop'],
  ["I'm done", 'stop'],
  ['exit', 'stop'],
  ['close the pump card', 'stop'],
  ['quit the game', 'stop'],
  // tours
  ['start the tour', 'tour site-tour'],
  ['give me a tour of the rig', 'tour site-tour'],
  ['show me around', 'tour site-tour'],
  ['tell me about the rig', 'tour site-tour'],
  ['Get to know the rig', 'tour site-tour'],
  ['follow the mud', 'tour mud-path'],
  ['start the mud tour', 'tour mud-path'],
  ['show me the path of the mud', 'tour mud-path'],
  ['how does the mud circulate', 'tour mud-path'],
  ['where does the mud go', 'tour mud-path'],
  ['how does the mud get back to the surface', 'tour mud-path'],
  // games
  ["let's play a game", 'find-game'],
  ['I want to play a hard game', 'find-game normal'],
  ['easy game please', 'find-game easy'],
  ['find the equipment', 'find-game'],
  ['test me', 'quiz'],
  ['check my knowledge', 'quiz'],
  ['I want to take the quiz', 'quiz'],
  ['self-check', 'quiz'],
  // training modes of the equipment, the console
  ['start the pump training', 'operate hs-mud-pump-1'],
  ['I want to operate the shaker', 'operate hs-shaker'],
  ['let me try the top drive', 'operate hs-top-drive'],
  ['practice on the drawworks', 'operate hs-drawworks'],
  ['teach me how to operate the pump', 'operate hs-mud-pump-1'],
  ['open the training mode for the BOP', 'operate hs-bop'],
  ['can I run the second pump myself?', 'operate hs-mud-pump-2'],
  ['let me operate it', 'operate hs-shaker', open('hs-shaker')],
  ['start training', 'operate hs-mud-pump-1', open('hs-mud-pump-1')],
  ['can I control the drawworks', 'operate hs-drawworks'],
  ['let me drive', 'console'],
  ['how can I practice on the pump', 'operate hs-mud-pump-1'],
  ['let me have a go at the pump', 'operate hs-mud-pump-1'],
  ['let me try it', 'unknown no-item'],
  ['practice on the helicopter', 'unknown no-item'],
  ['stop the pump training', 'stop'],
  ['sit at the console', 'console'],
  ['take the controls', 'console'],
  ['I want to practice', 'console'],
  ['practice drilling', 'console'],
  ["take me inside the driller's cabin", 'console'],
  ['what is the console', 'explain hs-driller-cabin about'],
  // views and settings
  ['I want to walk around', 'walk'],
  ['first-person mode', 'walk'],
  ['go for a walk', 'walk'],
  ['show me the geology', 'geology block'],
  ['what rocks are under the rig', 'geology block'],
  ['show the cross-section', 'geology block'],
  ['what is an anticline', 'geology anticline'],
  ['show me the oil trap', 'geology trap'],
  ['show me the normal fault', 'geology fault'],
  ['show the well logs', 'geology well'],
  ['show me the core', 'geology core'],
  ['how does the bit cut the rock', 'geology bit'],
  ['show the whole rig', 'overview'],
  ['zoom out', 'overview'],
  ['top view', 'overview'],
  ['show me the rig', 'overview'],
  ['switch to night', 'night'],
  ['how do I switch to night mode', 'night'],
  ['make it dark', 'night'],
  ['make it day', 'day'],
  ["it's too dark", 'day'],
  ['turn off the night mode', 'day'],
  ['turn the sound on', 'sound-on'],
  ['unmute', 'sound-on'],
  ['turn off the sound', 'sound-off'],
  ['mute', 'sound-off'],
  ['turn the volume down', 'sound-off'],
  ['no music', 'sound-off'],
  ['read it aloud', 'voice-on'],
  ['turn on the voice', 'voice-on'],
  ['stop talking', 'voice-off'],
  ["don't speak", 'voice-off'],
  ['be quiet', 'voice-off'],
  ['repeat that', 'repeat'],
  ['say that again please', 'repeat'],
  ['once more', 'repeat'],
  ["I didn't understand", 'repeat'],
  ['help', 'help'],
  ['what can you do', 'help'],
  ['what can I ask', 'help'],
  ['who are you', 'help', open('hs-shaker')],
  ['how do I use this app', 'help'],
  ['what should I do now', 'help'],
  // language
  ['switch to Russian', 'lang-ru'],
  ['speak Russian please', 'lang-ru'],
  ['change the language to English', 'lang-en'],
  ['in English please', 'lang-en'],
  ["I don't speak English", 'lang-ru'],
  ['change the language', 'lang-ru'],
  // small talk, and a greeting that does not hide the request
  ['good morning', 'unknown smalltalk'],
  ['hello there', 'unknown smalltalk'],
  ['thank you very much', 'unknown smalltalk'],
  ['hi, how are you?', 'unknown smalltalk'],
  ['hello, show me the pump', 'show hs-mud-pump-1'],
  ["thanks, that's enough", 'stop'],
  // honest refusals
  ['', 'unknown empty'],
  ['why is it needed', 'unknown no-item'],
  ['who works here', 'unknown no-item'],
  ['where is the airplane', 'unknown no-item'],
  ['why do we need an airplane', 'unknown no-item', open('hs-mast')],
  ['what is that man doing', 'unknown no-item'],
  ['who is the assistant driller', 'unknown no-item'],
  ['what time is it', 'unknown no-item'],
  ['what is the pressure in the standpipe?', 'unknown hs-standpipe numbers'],
  ['how much does the drawworks weigh', 'unknown hs-drawworks numbers'],
  ['how tall is the mast', 'unknown hs-mast numbers'],
  ['pump specifications', 'unknown hs-mud-pump-1 numbers'],
  ['how do I close the blowout preventer', 'unknown hs-bop procedure'],
  ['how to change the shaker screens', 'unknown hs-shaker procedure'],
  ['what should I do if the well kicks', 'unknown hs-wellhead procedure'],
  ['stop the pump', 'unknown hs-mud-pump-1 control'],
  ['please turn on the pump', 'unknown hs-mud-pump-1 control'],
  ['close the BOP', 'unknown hs-bop control'],
  ['open the choke', 'unknown hs-choke-manifold control'],
  ['does the rig work at night', 'unknown not-understood'],
  ['hide the labels', 'unknown not-understood'],
  ['sing a song', 'unknown not-understood'],
  ['abracadabra', 'unknown not-understood'],
];

const PHRASES = { ru: PHRASES_RU, en: PHRASES_EN };
const other = (lang) => (lang === 'en' ? 'ru' : 'en');
const NAME = { ru: /^Найдите /, en: /^Find (a |the )?/ };
const ASK = { ru: ['покажи ', 'расскажи про ', 'учебный режим: '], en: ['show me the ', 'tell me about the ', 'training mode: '] };
const PUMP_2 = { ru: 'второй буровой насос', en: 'second mud pump' };

describe.each(LANGS.map((l) => l.id))('assistant: requests, %s', (lang) => {
  use(lang);

  it.each(PHRASES[lang])('«%s» → %s', (text, expected, context) => {
    expect(got(text, context)).toBe(expected);
  });

  it('is tested with every intent', () => {
    const seen = new Set(PHRASES[lang].map(([, e]) => e.split(' ')[0]));
    expect([...seen].sort()).toEqual(INTENTS.filter((i) => !['station', 'dive', 'now', 'part'].includes(i)).sort()); // the first two: offshoreHelper.test.js, the others: coach.test.js
    expect(PHRASES[lang].length).toBeGreaterThanOrEqual(120);
  });

  it('understands the same requests while the application is in the other language', () => {
    setLang(other(lang), { persist: false });
    for (const [text, expected, context] of PHRASES[lang]) {
      if (/смени язык|change the language$/.test(text)) continue; // "the other language" depends on the selected one
      const r = parseRequest(text, context);
      expect([r.intent, r.itemId, r.value].filter(Boolean).join(' '), text).toBe(expected);
      // the answer comes in the selected language, or in the one just asked for
      expect(unspeakable(r.reply, r.intent === 'lang-' + lang ? lang : other(lang)), text + ' → ' + r.reply).toBe(false);
    }
  });

  it('shows, explains and opens the training of every item by its name', () => {
    for (const h of HOTSPOTS) {
      const name = CLUES[h.id] ? CLUES[h.id].name.replace(NAME[lang], '') : h.title.toLowerCase();
      const asked = h.id === 'hs-mud-pump-2' ? PUMP_2[lang] : name;
      expect(got(ASK[lang][0] + asked), asked).toBe('show ' + h.id);
      expect(got(ASK[lang][1] + asked), asked).toBe('explain ' + h.id + ' about');
      expect(got(ASK[lang][2] + asked), asked).toBe(h.id === 'hs-driller-cabin' ? 'console' : 'operate ' + h.id);
    }
  });

  it('is always a sentence that can be shown and spoken, with a valid id', () => {
    for (const [text, , context] of PHRASES[lang]) {
      const r = parseRequest(text, context);
      const spoken = r.intent === 'lang-' + other(lang) ? other(lang) : lang;
      expect(INTENTS).toContain(r.intent);
      expect(r.reply, text).toMatch(spoken === 'ru' ? /^[А-ЯЁ].*[.!?]$/ : /^[A-Z].*[.!?]$/);
      expect(unspeakable(r.reply, spoken), text + ' → ' + r.reply).toBe(false);
      expect(r.reply, text).not.toMatch(/undefined|assistant\.|\{|\s{2}/);
      if (r.itemId) expect(byId(r.itemId), text).toBeTruthy();
      if (r.intent === 'tour') expect(TOURS[r.value], text).toBeTruthy();
    }
    expect([...missing]).toEqual([]);
  });

  it('offers phrases that work, for every item too', () => {
    const answers = PHRASES[lang].filter(([, e]) => /^(unknown|help)/.test(e)).map(([text, , context]) => parseRequest(text, context));
    const refused = { ru: ['сколько весит ', 'останови '], en: ['how heavy is the ', 'stop the '] }[lang];
    for (const h of HOTSPOTS) {
      if (h.id === 'hs-mud-pump-2') continue;
      const name = CLUES[h.id] ? CLUES[h.id].name.replace(NAME[lang], '') : h.title.toLowerCase();
      for (const ask of refused) {
        const r = parseRequest(ask + name);
        expect([r.intent, r.itemId], ask + name).toEqual(['unknown', h.id]);
        for (const s of r.suggestions) if (!parseRequest(s).itemId) expect([h.id, parseRequest(s).intent], s).toEqual(['hs-driller-cabin', 'console']); else expect(parseRequest(s).itemId, s).toBe(h.id);
        answers.push(r);
      }
    }
    for (const r of answers) {
      expect(r.suggestions.length).toBeGreaterThanOrEqual(2);
      expect(r.suggestions.length).toBeLessThanOrEqual(3);
      for (const s of r.suggestions) expect(parseRequest(s).intent, s).not.toBe('unknown');
      if (r.value !== 'empty') expect(r.reply).toContain(r.suggestions[0]);
    }
  });

  it('survives odd input', () => {
    for (const t of [null, undefined, 42, '!!!', '🙂', 'а', 'a', 'и'.repeat(500), 'w'.repeat(500), 'the '.repeat(200), '2', 'x']) expect(INTENTS).toContain(parseRequest(t, null).intent);
  });

  it('opens the card when an item has no training mode', () => {
    const canOperate = (id) => id === 'hs-mud-pump-1';
    const ask = { ru: 'хочу потренироваться на ', en: 'let me practice on the ' }[lang];
    expect(parseRequest(ask + { ru: 'насосе', en: 'pump' }[lang], { canOperate })).toMatchObject({ intent: 'operate', itemId: 'hs-mud-pump-1' });
    expect(parseRequest(ask + { ru: 'насосе', en: 'pump' }[lang], { canOperate }).value).toBeUndefined();
    expect(parseRequest(ask + { ru: 'факеле', en: 'flare' }[lang], { canOperate })).toEqual({ intent: 'operate', itemId: 'hs-flare', value: 'none', reply: REPLIES.noTraining });
    // and does not suggest one
    expect(parseRequest({ ru: 'закрой превентор', en: 'close the BOP' }[lang], { canOperate }).suggestions.map((s) => parseRequest(s).intent)).toEqual(['show', 'explain']);
    expect(parseRequest({ ru: 'закрой превентор', en: 'close the BOP' }[lang]).suggestions.map((s) => parseRequest(s).intent)).toEqual(['operate', 'explain']);
  });
});

describe('assistant: both languages in one request', () => {
  it.each([
    ['покажи top drive', 'show hs-top-drive'],
    ['что такое BOP', 'explain hs-bop about'],
    ['show me the вибросито', 'show hs-shaker'],
    ['переключи на English', 'lang-en'],
    ['switch to русский', 'lang-ru'],
  ])('«%s» → %s', (text, expected) => {
    for (const { id } of LANGS) { setLang(id, { persist: false }); expect(got(text), id).toBe(expected); }
  });

  it('answers a change of language in the new language', () => {
    expect(parseRequest('switch to Russian').reply).toBe('Теперь приложение на русском языке.');
    setLang('ru', { persist: false });
    expect(parseRequest('переключи на английский').reply).toBe('The application is in English now.');
    expect(parseRequest('смени язык').intent).toBe('lang-en');
    expect(parseRequest('change the language').intent).toBe('lang-en');
  });

  it('answers in the selected language with the same facts', () => {
    const shaker = byId('hs-shaker');
    expect(parseRequest('что такое вибросито').reply).toBe('Shale shaker. ' + shaker.what + ' ' + shaker.purpose);
    setLang('ru', { persist: false });
    expect(parseRequest('what is a shale shaker').reply).toBe('Вибросито. ' + shaker.what + ' ' + shaker.purpose);
  });
});

describe('assistant: replies in Russian', () => {
  use('ru');
  it('answers only with the text of the catalogue', () => {
    const shaker = byId('hs-shaker');
    expect(parseRequest('что такое вибросито').reply).toBe('Вибросито. ' + shaker.what + ' ' + shaker.purpose);
    expect(parseRequest('зачем нужно вибросито').reply).toBe('Вибросито. ' + shaker.purpose);
    expect(parseRequest('кто работает на вибросите').reply).toBe('Вибросито. ' + shaker.who);
    expect(parseRequest('как устроено вибросито').reply).toBe('Вибросито. Основные части: приёмная коробка, сетки, вибраторы.');
    expect(parseRequest('с чем связано вибросито').reply).toBe('Вибросито. ' + shaker.connects.map((c) => c.how + '.').join(' '));
    expect(parseRequest('покажи первый насос').reply).toBe('Показываю: буровой насос номер один.');
  });

  it('says honestly what it cannot do', () => {
    expect(parseRequest('какое давление в стояке').reply).toContain(REPLIES.numbers);
    expect(parseRequest('как закрыть превентор').reply).toMatch(/не инструкция/);
    expect(parseRequest('включи насос').reply).toMatch(/панель бурильщика/);
    expect(parseRequest('включи насос').reply).toMatch(/учебный режим/);
    expect(parseRequest('спой песню').reply).toContain(REPLIES.notUnderstood);
  });

  it('repeats the last reply and knows when no tour is running', () => {
    expect(parseRequest('повтори', { lastReply: 'Показываю: вибросито.' }).reply).toBe('Показываю: вибросито.');
    expect(parseRequest('повтори').reply).toBe(REPLIES.nothingToRepeat);
    expect(parseRequest('дальше', { inTour: false })).toEqual({ intent: 'next', reply: REPLIES.noTour });
    expect(parseRequest('дальше', { inTour: true }).reply).toBe(REPLIES.next);
    expect(parseRequest('зачем он нужен', { openItem: 'hs-nowhere' }).value).toBe('no-item');
  });

  it('never calls the quiz an exam', () => {
    expect(parseRequest('экзамен').reply).toMatch(/самопроверка, а не экзамен/);
  });
});

describe('assistant: replies in English', () => {
  use('en');
  it('answers only with the text of the catalogue', () => {
    const shaker = byId('hs-shaker');
    expect(parseRequest('what is a shale shaker').reply).toBe('Shale shaker. ' + shaker.what + ' ' + shaker.purpose);
    expect(parseRequest('why do we need a shale shaker').reply).toBe('Shale shaker. ' + shaker.purpose);
    expect(parseRequest('who works at the shaker').reply).toBe('Shale shaker. ' + shaker.who);
    expect(parseRequest('what is the shaker made of').reply).toBe('Shale shaker. Main parts: header box, screens, vibrators.');
    expect(parseRequest('what is the shaker connected to').reply).toBe('Shale shaker. ' + shaker.connects.map((c) => c.how + '.').join(' '));
    expect(parseRequest('show me the first pump').reply).toBe('Showing: mud pump number one.');
  });

  it('says honestly what it cannot do', () => {
    expect(parseRequest('what is the pressure in the standpipe').reply).toContain(REPLIES.numbers);
    expect(parseRequest('how do I close the BOP').reply).toMatch(/not an instruction/);
    expect(parseRequest('start the pump').reply).toMatch(/driller's panel/);
    expect(parseRequest('start the pump').reply).toMatch(/training mode/);
    expect(parseRequest('sing a song').reply).toContain(REPLIES.notUnderstood);
  });

  it('repeats the last reply and knows when no tour is running', () => {
    expect(parseRequest('repeat', { lastReply: 'Showing: shale shaker.' }).reply).toBe('Showing: shale shaker.');
    expect(parseRequest('repeat').reply).toBe(REPLIES.nothingToRepeat);
    expect(parseRequest('next', { inTour: false })).toEqual({ intent: 'next', reply: REPLIES.noTour });
    expect(parseRequest('next', { inTour: true }).reply).toBe(REPLIES.next);
    expect(parseRequest('what is it for', { openItem: 'hs-nowhere' }).value).toBe('no-item');
  });

  it('never calls the quiz an exam', () => {
    expect(parseRequest('exam').reply).toMatch(/self-check, not an exam/);
  });
});
