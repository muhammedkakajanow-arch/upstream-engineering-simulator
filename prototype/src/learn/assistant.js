// Offline helper for typed or spoken requests («Покажи лебёдку», «Зачем он нужен?», «Дальше»).
// Rule-based and pure: no network, no DOM, no simulation. It never invents an answer: facts come
// only from the equipment catalogue, everything else gets an honest "I do not know".
//
// parseRequest(text, context) -> { intent, itemId?, value?, reply, suggestions? }
//   intent     one of INTENTS; the caller performs the action, the helper only names it
//   itemId     catalogue id for show, explain, who (and for a refused question about an item)
//   value      explain: 'about' | 'purpose' | 'parts' | 'connects'; tour: tour id;
//              find-game: 'easy' | 'normal' when the level was named; unknown: the reason
//              ('empty' | 'no-item' | 'numbers' | 'procedure' | 'control' | 'smalltalk' | 'not-understood')
//   reply      ready Russian text to show and to speak
//   suggestions  two or three phrases that do work (intent 'unknown' and 'help')
// context: { openItem?: catalogue id of the open card, inTour?: boolean, lastReply?: string }
import { HOTSPOTS } from './equipmentCatalogue.js';
import { spokenTitle } from './hotspots.js';
import { CLUES } from './findGame.js';
import { searchCatalogue, tokenize } from './search.js';

export const INTENTS = ['show', 'explain', 'who', 'next', 'prev', 'stop', 'tour', 'find-game', 'quiz', 'walk', 'console', 'overview',
  'night', 'day', 'sound-on', 'sound-off', 'voice-on', 'voice-off', 'repeat', 'help', 'unknown'];

export const REPLIES = {
  next: 'Идём дальше.',
  prev: 'Возвращаемся назад.',
  noTour: 'Сейчас экскурсия не идёт. Скажите «экскурсия», и мы начнём.',
  stop: 'Хорошо, останавливаемся.',
  'mud-path': 'Начинаем экскурсию «Путь раствора».',
  'site-tour': 'Начинаем экскурсию «Знакомство с буровой».',
  'find-game': 'Начинаем игру «Найди оборудование».',
  quiz: 'Начинаем проверку знаний. Это самопроверка, а не экзамен.',
  walk: 'Включаю прогулку. Идите, куда хотите.',
  console: 'Садимся за пульт. Экраны показывают учебную модель.',
  overview: 'Показываю буровую целиком.',
  night: 'Включаю ночь.',
  day: 'Включаю день.',
  'sound-on': 'Включаю звук.',
  'sound-off': 'Выключаю звук.',
  'voice-on': 'Включаю голос.',
  'voice-off': 'Выключаю голос.',
  nothingToRepeat: 'Повторять пока нечего. Спросите меня о любом оборудовании.',
  help: 'Я показываю оборудование, рассказываю, зачем оно нужно и кто с ним работает, веду экскурсии и запускаю игру и проверку знаний.',
  hello: 'Здравствуйте! Спросите меня о буровой.',
  thanks: 'Пожалуйста! Спрашивайте ещё.',
  empty: 'Я вас не расслышал. Скажите ещё раз или напишите.',
  noItem: 'О каком оборудовании рассказать? Назовите его или откройте карточку.',
  noSuchItem: 'Такого оборудования на модели я не нашёл. Попробуйте назвать его по-другому.',
  numbers: 'Чисел и характеристик я не называю: в этой учебной модели нет проверенных данных о реальном оборудовании.',
  procedure: 'Порядок действий я не подсказываю: это учебная модель, а не инструкция. На настоящей буровой работают по утверждённым правилам.',
  control: 'Управлять оборудованием через меня нельзя. Для этого есть панель бурильщика.',
  notUnderstood: 'Я не понял вопрос. Я знаю только оборудование этой буровой.',
};

const HELP_SUGGESTIONS = ['Покажи буровой насос', 'Начни экскурсию «Путь раствора»', 'Проверь мои знания'];
const DEFAULT_SUGGESTIONS = ['Покажи буровую лебёдку', 'Что такое превентор?', 'Начни экскурсию'];

const BY_ID = new Map(HOTSPOTS.map((h) => [h.id, h]));
const lowerFirst = (s) => s.charAt(0).toLowerCase() + s.slice(1);

// Words of a request that do not name equipment, by their beginnings (after ё → е).
const COMMAND_STEMS = ['покаж', 'найд', 'найт', 'откро', 'перейд', 'перейт', 'отвед', 'подойд', 'посмотр', 'увид', 'расскаж', 'рассказ', 'объясн', 'опиш',
  'напомн', 'нужн', 'нужен', 'назначен', 'работа', 'устро', 'состо', 'занима', 'находи', 'располож', 'называ', 'делае', 'делаю', 'служ', 'знач', 'связан', 'соедин',
  'подключ', 'отвеча', 'следит', 'следят', 'обслужива', 'управля', 'пожалуйст', 'подробн', 'интересн', 'пройти', 'дойти', 'попасть', 'попада', 'использ',
  'включ', 'выключ', 'отключ', 'запуст', 'останов', 'карточк'];
const COMMAND_WORDS = new Set(['что', 'чего', 'чем', 'чему', 'кто', 'кем', 'кого', 'где', 'куда', 'откуда', 'как', 'какой', 'какая', 'какое', 'какие', 'какую',
  'зачем', 'почему', 'для', 'такое', 'такой', 'такая', 'такие', 'это', 'этот', 'эта', 'эту', 'эти', 'этого', 'этой', 'этим', 'он', 'она', 'оно', 'они', 'его', 'ее',
  'их', 'ему', 'ей', 'им', 'ним', 'ней', 'нем', 'них', 'него', 'нее', 'здесь', 'тут', 'там', 'туда', 'сюда', 'мне', 'нам', 'я', 'ты', 'вы', 'мы', 'про', 'о', 'об', 'обо', 'на', 'в',
  'во', 'с', 'со', 'из', 'к', 'ко', 'у', 'от', 'по', 'под', 'при', 'над', 'за', 'и', 'а', 'но', 'ну', 'бы', 'ли', 'же', 'есть', 'стоит', 'стоят', 'лежит', 'лежат', 'дай', 'давай', 'давайте', 'хочу',
  'хотел', 'хотела', 'идет', 'идут', 'идти', 'течет', 'дальше', 'далее', 'потом', 'после', 'еще', 'раз', 'вообще', 'вот', 'все', 'всё', 'не', 'нет', 'да', 'теперь', 'сейчас', 'будет', 'штука',
  'можно', 'можешь', 'меня', 'тебя', 'себя', 'часть', 'части', 'частей', 'сам', 'сама', 'само']);

// Rig crew, by the beginnings of the words: a story about them is the card's «Кто работает».
const ROLE_STEMS = ['бурильщик', 'помощник', 'помбур', 'верхово', 'мастер', 'супервайз', 'слесар', 'электрик', 'электромонт', 'инженер', 'крановщик', 'стропальщик',
  'сварщик', 'машинист', 'дизелист', 'охранник', 'геолог', 'кладовщик'];

const isCommand = (t) => COMMAND_WORDS.has(t) || COMMAND_STEMS.some((s) => t.startsWith(s));

/** The equipment named in the request, or null. */
function namedItem(tokens) {
  const subject = tokens.filter((t) => !isCommand(t));
  // «буровая» alone is the whole rig, not one of the many things called «буровой»
  const telling = subject.filter((t) => !t.startsWith('буров'));
  if (!telling.length || (telling.length < subject.length && !searchCatalogue(telling.join(' '), 1).length)) return { item: null, subject };
  let [best] = searchCatalogue(subject.join(' '), 1, 0.5);
  if (!best) {
    // «куда идёт РАСТВОР после стояка»: the mud is what moves, the other word names the equipment
    const rest = subject.filter((t) => !t.startsWith('раствор'));
    if (rest.length < subject.length) [best] = searchCatalogue(rest.join(' '), 1, 0.5);
  }
  // «ВЪЕЗД на площадку»: two places are named, the first word is the one that is meant
  if (!best) [best] = searchCatalogue(subject[0], 1, 0.9);
  return { item: best ? best.item : null, subject };
}

/** Name in the accusative, the case that fits both «покажи …» and «расскажи про …». */
const accusative = (h) => (CLUES[h.id] ? CLUES[h.id].name.replace(/^Найдите /, '') : lowerFirst(h.title));

const aboutText = (h) => spokenTitle(h) + '. ' + h.what + ' ' + h.purpose;
const sentence = (s) => s.charAt(0).toUpperCase() + s.slice(1) + '.';

function explain(item, value) {
  const title = spokenTitle(item) + '. ';
  const reply = {
    about: () => aboutText(item),
    purpose: () => title + item.purpose,
    parts: () => title + 'Основные части: ' + item.parts.map((p) => lowerFirst(p.name)).join(', ') + '.',
    connects: () => title + item.connects.map((c) => sentence(c.how)).join(' '),
  }[value]();
  return { intent: 'explain', itemId: item.id, value, reply };
}

function unknown(value, reply, item = null) {
  const out = { intent: 'unknown', value, reply, suggestions: DEFAULT_SUGGESTIONS };
  if (item) {
    out.itemId = item.id;
    out.suggestions = ['Покажи ' + accusative(item), 'Расскажи про ' + accusative(item)];
  }
  // the phrases that do work are part of the answer, so they are also heard
  out.reply = reply + ' Можно спросить так: «' + out.suggestions.slice(0, 2).join('» или «') + '».';
  return out;
}

export function parseRequest(text, context = {}) {
  const tokens = tokenize(text);
  if (!tokens.length) return { intent: 'unknown', value: 'empty', reply: REPLIES.empty, suggestions: DEFAULT_SUGGESTIONS };
  const line = ' ' + tokens.join(' ') + ' ';
  const has = (...stems) => tokens.some((t) => stems.some((s) => t.startsWith(s)));
  const word = (...words) => tokens.some((t) => words.includes(t));
  const phrase = (...list) => list.some((p) => line.includes(' ' + p));
  const simple = (intent, reply = REPLIES[intent], value) => (value === undefined ? { intent, reply } : { intent, value, reply });

  const { item: named, subject } = namedItem(tokens);
  const open = BY_ID.get(context && context.openItem) || null;
  const item = named || (subject.length ? null : open);
  const asks = word('что', 'чего', 'чем', 'зачем', 'почему', 'кто', 'где', 'как', 'какой', 'какая', 'какое', 'какие', 'куда', 'откуда', 'сколько', 'ли');
  const noItem = () => unknown('no-item', subject.length ? REPLIES.noSuchItem : REPLIES.noItem);

  // ---- application commands
  if (has('привет', 'здравств') || phrase('добрый день', 'добрый вечер', 'доброе утро')) return unknown('smalltalk', REPLIES.hello);
  if (has('спасибо', 'благодар')) return unknown('smalltalk', REPLIES.thanks);
  if (has('повтор') || phrase('еще раз') || has('расслышал')) return simple('repeat', (context && context.lastReply) || REPLIES.nothingToRepeat);
  const off = has('выключ', 'отключ', 'убер', 'убав', 'хватит', 'прекрат', 'замолч', 'помолч', 'молч') || word('без', 'не', 'стоп', 'выруби');
  if (has('голос', 'озвуч', 'говори', 'замолч', 'помолч', 'молчи') || word('вслух')) return simple(off ? 'voice-off' : 'voice-on');
  const quieter = has('тишин') || word('тихо', 'тише', 'потише');
  if (has('звук', 'музык') || quieter) return simple(off || quieter ? 'sound-off' : 'sound-on');

  const quit = has('хватит', 'прекрат', 'остановись', 'остановит', 'останови', 'законч', 'заверш', 'выйти', 'выйд', 'отмен', 'закро', 'достаточно')
    || word('стоп');
  const aboutTour = has('экскурс', 'маршрут') || word('тур', 'тура', 'туре');
  const aboutGame = has('игра', 'игру', 'игры', 'поигра', 'сыгра');
  const aboutWalk = has('прогул', 'погуля', 'гуля', 'пешком', 'пройтись', 'походить', 'побродить') || phrase('от первого лица');
  if (quit && (aboutTour || aboutGame || aboutWalk || has('карточк') || (!named && !asks))) return simple('stop');

  if (!asks && !named) {
    const night = has('ноч', 'стемн') || word('темно');
    const day = word('день', 'дня', 'днем', 'утро', 'светло') || has('дневн');
    if (night || day) return simple(day !== off ? 'day' : 'night');
  }
  if (has('викторин', 'экзам', 'квиз', 'опрос') || word('тест', 'тесты', 'тестирование') || (has('провер') && (word('меня', 'себя') || has('знан')))) return simple('quiz');
  if (aboutGame || (has('найди', 'поиск', 'искать') && subject.length > 0 && subject.every((t) => t.startsWith('оборудован')))) {
    const value = has('легк', 'прост') ? 'easy' : has('обычн', 'сложн', 'трудн') ? 'normal' : undefined;
    return simple('find-game', REPLIES['find-game'], value);
  }

  // ---- tours
  const mudTalk = has('раствор', 'циркуляц');
  const moves = has('путь', 'круг', 'движ', 'циркул', 'проход', 'поднима') || word('идет', 'течет', 'ходит');
  const mudOnly = subject.every((t) => ['раствор', 'буров', 'путь', 'круг', 'движ', 'циркул', 'ходит', 'проход', 'поднима', 'наверх', 'вниз'].some((s) => t.startsWith(s)));
  if (aboutTour || has('проведи', 'провести', 'познаком') || phrase('знакомство с')) {
    const id = mudTalk ? 'mud-path' : 'site-tour';
    return simple('tour', REPLIES[id], id);
  }
  if (mudTalk && moves && mudOnly) return simple('tour', REPLIES['mud-path'], 'mud-path');

  // ---- questions that must not be answered with a guess
  const quantity = has('давлен', 'расход', 'мощност', 'диаметр', 'глубин', 'длин', 'высот', 'скорост', 'температур', 'размер', 'объем', 'нагрузк', 'плотност')
    || word('вес', 'весит');
  if (word('сколько') || has('характеристик') || (quantity && word('какой', 'какая', 'какое', 'какие', 'каков', 'какова'))) return unknown('numbers', REPLIES.numbers, named);
  const act = has('закрыть', 'открыть', 'запустить', 'включить', 'выключить', 'остановить', 'заглушить', 'чинить', 'починить', 'ремонтировать', 'управлять',
    'потушить', 'менять', 'заменить', 'собрать', 'разобрать', 'настроить', 'регулировать', 'поднять', 'опустить', 'бурить', 'приготовить');
  if (phrase('что делать', 'порядок действий', 'техника безопасности', 'правила безопасности') || has('инструкц') || (act && word('как'))) {
    return unknown('procedure', REPLIES.procedure, named);
  }
  if (named && (has('запусти', 'включи', 'выключи', 'останови', 'подними', 'опусти', 'закрой') || (word('открой') && named.system === 'wellcontrol'))) {
    return unknown('control', REPLIES.control, named);
  }

  // ---- views, then moving through a tour, then help
  if (aboutWalk) return simple('walk');
  if (phrase('за пульт', 'за пультом') || has('тренир', 'потренир', 'упражнен') || (!asks && has('внутрь') && named && named.id === 'hs-driller-cabin')) return simple('console');
  const wholeRig = subject.length > 0 && subject.every((t) => t.startsWith('буров'));
  if (phrase('общий вид', 'общий план', 'вид сверху', 'всю буровую', 'всю площадку', 'вся буровая') || word('сверху', 'целиком', 'издалека', 'отдали')
    || has('обзор') || (wholeRig && has('покаж'))) return simple('overview');
  const step = (intent) => simple(intent, context && context.inTour === false ? REPLIES.noTour : REPLIES[intent]);
  if (!named && !mudTalk) {
    if (word('дальше', 'далее', 'вперед', 'поехали') || has('следующ', 'продолж')) return step('next');
    if (word('назад', 'обратно') || has('предыдущ', 'верни', 'верну', 'вернем')) return step('prev');
  }
  if (word('помощь', 'помощи') || has('помоги', 'справк', 'команды', 'умеешь', 'можешь', 'спросить') || phrase('что можно', 'кто ты', 'ты кто', 'что ты')) {
    return { intent: 'help', reply: REPLIES.help + ' Например, скажите: «' + HELP_SUGGESTIONS[0] + '».', suggestions: HELP_SUGGESTIONS };
  }

  // ---- questions about equipment and the people who work with it
  const wantsShow = word('где') || has('покаж', 'найд', 'найти', 'открой', 'перейд', 'отвед', 'подойд', 'посмотр', 'увид') || phrase('как пройти', 'как дойти', 'как попасть');
  const wantsStory = word('что', 'чем') || has('расскаж', 'рассказ', 'объясн', 'опиш', 'подробн', 'напомн') || (has('работает') && !word('ли'));
  const aboutPerson = Boolean(named) && ROLE_STEMS.some((s) => subject[0].startsWith(s));
  if (word('кто', 'кем', 'кого') || has('професси', 'должност') || (aboutPerson && wantsStory)) {
    return item ? { intent: 'who', itemId: item.id, reply: spokenTitle(item) + '. ' + item.who } : noItem();
  }
  const flows = has('уход', 'поступа', 'попада', 'подает', 'переда') || word('идет', 'идут', 'течет');
  if (item && (has('связан', 'соедин', 'подключ') || (word('куда', 'откуда') && flows))) return explain(item, 'connects');
  if (word('зачем', 'почему') || phrase('для чего') || has('назначен')) return item ? explain(item, 'purpose') : noItem();
  if (phrase('из чего', 'из каких') || has('устро', 'состо') || (word('части', 'частей') && item)) return item ? explain(item, 'parts') : noItem();
  if (wantsShow && item) return { intent: 'show', itemId: item.id, reply: 'Показываю: ' + lowerFirst(spokenTitle(item)) + '.' };
  if (wantsStory && wholeRig) return simple('tour', REPLIES['site-tour'], 'site-tour');
  if (item && (wantsStory || (named && asks))) return explain(item, 'about');
  if (wantsShow || wantsStory) return noItem();
  // only a name: show it
  if (named) return { intent: 'show', itemId: named.id, reply: 'Показываю: ' + lowerFirst(spokenTitle(named)) + '.' };
  return unknown('not-understood', REPLIES.notUnderstood);
}
