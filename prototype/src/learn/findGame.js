// PRACTICE «Найди оборудование» (ROADMAP 1c.3): the learner gets a name or a function and taps
// the matching equipment on the model. Data and pure logic: no DOM, no three.js.
//
// Points and stars are game feedback only, never a competence result. No time pressure, and
// points once earned are never taken away. A miss first gives the area, then a stronger hint,
// then the answer is shown and the game moves on; shown items are listed for review at the end.
//
// The state is a plain object changed in place, like the hotspot state.
import { HOTSPOTS, AREA_HINTS } from './equipmentCatalogue.js';
import { spokenTitle } from './hotspots.js';
import { shuffle } from './rng.js';

/**
 * Task texts per catalogue id. name: prompt by name; clue: prompt by function (it must fit this
 * equipment only); hint: the stronger hint, a landmark near it; accept: ids that also count.
 * Underground items are left out: the game is played on the surface model.
 */
export const CLUES = {
  'hs-mud-tanks': {
    name: 'Найдите ёмкости бурового раствора',
    clue: 'Найдите место, где буровой раствор хранят и готовят для насосов',
    hint: 'Это длинный ряд серо-зелёных ёмкостей с настилом и перилами наверху.',
  },
  'hs-mud-pump-1': {
    name: 'Найдите буровой насос',
    clue: 'Найдите машину, которая под давлением подаёт раствор в скважину',
    hint: 'Таких машин две. Они синие, с красным шаром наверху, и стоят за ёмкостями, если смотреть от вышки.',
    accept: ['hs-mud-pump-2'],
  },
  'hs-standpipe': {
    name: 'Найдите стояк',
    clue: 'Найдите вертикальную трубу, по которой раствор поднимается вдоль вышки',
    hint: 'Она закреплена у ноги вышки и заканчивается наверху изгибом с гибким рукавом.',
  },
  'hs-top-drive': {
    name: 'Найдите верхний привод',
    clue: 'Найдите машину, которая вращает бурильную колонну',
    hint: 'Она красная и висит внутри вышки, прямо над колонной.',
  },
  'hs-drill-string': {
    name: 'Найдите бурильную колонну',
    clue: 'Найдите трубы, внутри которых раствор уходит вниз к долоту',
    hint: 'Это вертикальная труба в середине вышки: от верхнего привода до центра площадки.',
  },
  'hs-flowline': {
    name: 'Найдите линию возврата раствора',
    clue: 'Найдите трубу, по которой раствор сам стекает от скважины на очистку',
    hint: 'Она выходит из-под буровой площадки и с небольшим наклоном идёт к виброситу.',
  },
  'hs-shaker': {
    name: 'Найдите вибросито',
    clue: 'Найдите оборудование, которое отделяет выбуренную породу от раствора',
    hint: 'Оно стоит прямо на крайней ёмкости, там, где заканчивается наклонная труба.',
  },
  'hs-cuttings': {
    name: 'Найдите контейнеры для шлама',
    clue: 'Найдите место, куда попадает порода после вибросита',
    hint: 'Это открытые контейнеры на земле, рядом с ёмкостью, на которой стоит вибросито.',
  },
  'hs-mixing-hopper': {
    name: 'Найдите смесительную воронку',
    clue: 'Найдите место, где в раствор засыпают порошки',
    hint: 'Она небольшая и стоит на земле у дальнего торца ряда ёмкостей.',
  },
  'hs-water-tank': {
    name: 'Найдите ёмкость для воды',
    clue: 'Найдите резервуар, из которого воду добавляют в раствор',
    hint: 'Это синий лежачий резервуар рядом с белым топливным.',
  },
  'hs-water-pit': {
    name: 'Найдите амбар с технической водой',
    clue: 'Найдите котлован с большим запасом воды',
    hint: 'Он вырыт в земле у края площадки и огорожен.',
  },
  'hs-mast': {
    name: 'Найдите вышку',
    clue: 'Найдите конструкцию, на которой держится вся бурильная колонна',
    hint: 'Это самое высокое сооружение на площадке.',
  },
  'hs-crown-block': {
    name: 'Найдите кронблок',
    clue: 'Найдите неподвижные шкивы, через которые идёт талевый канат',
    hint: 'Посмотрите на самую вершину вышки.',
  },
  'hs-racking-board': {
    name: 'Найдите балкон верхового',
    clue: 'Найдите место на высоте, где верхние концы труб заводят между пальцами',
    hint: 'Это площадка с перилами на вышке, ниже её вершины.',
  },
  'hs-drawworks': {
    name: 'Найдите буровую лебёдку',
    clue: 'Найдите машину с барабаном, на который наматывают талевый канат',
    hint: 'Она стоит на буровой площадке сбоку от ротора, рядом с кабиной бурильщика.',
  },
  'hs-drill-floor': {
    name: 'Найдите буровую площадку с ротором',
    clue: 'Найдите место, где вахта свинчивает трубы и наращивает колонну',
    hint: 'Она поднята над землёй, а вышка стоит прямо на ней.',
  },
  'hs-driller-cabin': {
    name: 'Найдите кабину бурильщика',
    clue: 'Найдите место, откуда бурильщик управляет лебёдкой, приводом и насосами',
    hint: 'Это небольшое белое помещение с большими окнами на буровой площадке.',
  },
  'hs-doghouse': {
    name: 'Найдите культбудку',
    clue: 'Найдите домик, где вахта греется и ведёт журналы',
    hint: 'Он стоит на опорах на одном уровне с буровой площадкой.',
  },
  'hs-bop': {
    name: 'Найдите блок превенторов',
    clue: 'Найдите оборудование, которым закрывают скважину, если в неё пошёл газ',
    hint: 'Это крупная красная сборка на устье, прямо под буровой площадкой.',
  },
  'hs-wellhead': {
    name: 'Найдите устье скважины',
    clue: 'Найдите узел у самой земли, в котором закрепляют обсадные трубы',
    hint: 'Смотрите под превенторы, на уровень земли.',
  },
  'hs-bop-accumulator': {
    name: 'Найдите станцию управления превенторами',
    clue: 'Найдите оборудование, которое подаёт масло под давлением, чтобы закрыть превенторы',
    hint: 'Это ряды красных баллонов на земле недалеко от вышки.',
  },
  'hs-choke-manifold': {
    name: 'Найдите блок дросселирования',
    clue: 'Найдите оборудование, которое сдерживает поток из закрытой скважины',
    hint: 'Это низкая рама с трубами и задвижками рядом с высоким сепаратором.',
  },
  'hs-gas-separator': {
    name: 'Найдите газовый сепаратор',
    clue: 'Найдите оборудование, которое отделяет газ от раствора',
    hint: 'Это высокий вертикальный сосуд рядом с блоком дросселирования.',
  },
  'hs-flare': {
    name: 'Найдите факельную установку',
    clue: 'Найдите место, где сжигают газ',
    hint: 'Идите вдоль длинной газовой трубы от сепаратора до самого конца.',
  },
  'hs-pipe-rack': {
    name: 'Найдите стеллажи и приёмные мостки',
    clue: 'Найдите место, откуда бурильные трубы подают на буровую площадку',
    hint: 'От буровой площадки к ним спускается длинный наклонный настил.',
  },
  'hs-casing': {
    name: 'Найдите обсадные трубы',
    clue: 'Найдите трубы, которыми закрепляют стенки скважины',
    hint: 'Они заметно шире бурильных и лежат на отдельном стеллаже.',
  },
  'hs-crane': {
    name: 'Найдите автомобильный кран',
    clue: 'Найдите машину, которая разгружает трубы и тяжёлые грузы',
    hint: 'Ищите поднятую стрелу недалеко от стеллажей с трубами.',
  },
  'hs-generators': {
    name: 'Найдите дизель-генераторы',
    clue: 'Найдите оборудование, которое вырабатывает электроэнергию для буровой',
    hint: 'Это жёлтые контейнеры с выхлопными трубами на крыше.',
  },
  'hs-vfd-house': {
    name: 'Найдите станцию частотных приводов',
    clue: 'Найдите место, где плавно меняют скорость электродвигателей',
    hint: 'Это белый контейнер рядом с жёлтыми.',
  },
  'hs-fuel-tank': {
    name: 'Найдите топливную ёмкость',
    clue: 'Найдите резервуар с горючим для дизелей',
    hint: 'Это белый лежачий резервуар между контейнерами энергоблока и насосами.',
  },
  'hs-chem-store': {
    name: 'Найдите склад химреагентов',
    clue: 'Найдите место, где хранят материалы для приготовления раствора',
    hint: 'Это навес, под которым лежат мешки на поддонах.',
  },
  'hs-warehouse': {
    name: 'Найдите склад запчастей',
    clue: 'Найдите место, где хранят запасные части',
    hint: 'Это длинные контейнеры в дальнем углу площадки. Один стоит на другом.',
  },
  'hs-workshop': {
    name: 'Найдите ремонтную мастерскую',
    clue: 'Найдите место, где слесари чинят оборудование',
    hint: 'Это навес между двумя контейнерами.',
  },
  'hs-camp': {
    name: 'Найдите вахтовый посёлок',
    clue: 'Найдите место, где люди живут между сменами',
    hint: 'Это два ряда вагончиков с навесом между ними.',
  },
  'hs-gate': {
    name: 'Найдите въезд на площадку',
    clue: 'Найдите место, где проверяют пропуска',
    hint: 'Ищите шлагбаум и будку там, где дорога входит на площадку.',
  },
};

// share of tasks by function, and the least important priority that may be asked
export const LEVELS = {
  easy: { title: 'Лёгкий', count: 6, clueShare: 1 / 3, maxPriority: 2 },
  normal: { title: 'Обычный', count: 8, clueShare: 2 / 3, maxPriority: 3 },
};

export const MAX_MISSES = 3;
const POINTS = [3, 2, 1]; // by the number of misses; a hint asked for counts like one miss

export const GAME_NOTE = 'Это игра для знакомства с буровой. Баллы и звёзды не оценивают профессиональные знания.';

const STAR_TEXT = {
  3: 'Отлично! Вы хорошо ориентируетесь на буровой.',
  2: 'Хорошо! Почти всё нашли сами или с небольшой подсказкой.',
  1: 'Начало положено. Посмотрите карточки из списка и сыграйте ещё раз.',
};

const BY_ID = new Map(HOTSPOTS.map((h) => [h.id, h]));

/** Checks the task texts against the catalogue; returns a list of problems (empty = valid). */
export function validateClues(clues = CLUES, list = HOTSPOTS) {
  const errors = [];
  const byId = new Map(list.map((h) => [h.id, h]));
  const seen = new Set();
  for (const [id, c] of Object.entries(clues)) {
    const item = byId.get(id);
    if (!item) errors.push(id + ': not in the catalogue');
    else if (item.underground) errors.push(id + ': underground items cannot be found on the surface');
    for (const f of ['name', 'clue', 'hint']) {
      const t = c[f];
      if (typeof t !== 'string' || !t) errors.push(id + ': ' + f + ' is empty');
      else if (/\d|[A-Za-z№]|[А-ЯЁ]{2,}/.test(t)) errors.push(id + ': ' + f + ' cannot be shown and spoken as written');
      else if (seen.has(t)) errors.push(id + ': ' + f + ' repeats another text');
      seen.add(t);
    }
    for (const a of c.accept || []) if (!byId.has(a)) errors.push(id + ': accepts unknown id ' + a);
  }
  // every surface item is either a task of its own or an accepted twin of one
  const covered = new Set(Object.entries(clues).flatMap(([id, c]) => [id, ...(c.accept || [])]));
  for (const h of list) if (!h.underground && !covered.has(h.id)) errors.push(h.id + ': has no task text');
  return errors;
}

/** New game. Unknown levels fall back to 'easy'; count is limited to the tasks available. */
export function createFindGame({ level = 'easy', rng = Math.random, count } = {}) {
  const key = Object.prototype.hasOwnProperty.call(LEVELS, level) ? level : 'easy';
  const L = LEVELS[key];
  const pool = Object.keys(CLUES).filter((id) => BY_ID.get(id).priority <= L.maxPriority);
  const wanted = Number.isFinite(count) ? Math.floor(count) : L.count;
  const n = Math.max(1, Math.min(wanted, pool.length));
  const ids = shuffle(pool, rng).slice(0, n);
  const nClue = Math.round(n * L.clueShare);
  const kinds = shuffle(ids.map((_, i) => (i < nClue ? 'function' : 'name')), rng);
  return {
    level: key,
    tasks: ids.map((id, i) => ({
      item: id,
      kind: kinds[i],
      prompt: (kinds[i] === 'function' ? CLUES[id].clue : CLUES[id].name) + '.',
      accept: [id, ...(CLUES[id].accept || [])],
      misses: 0,
      hinted: false,
      points: 0,
      found: false,
    })),
    index: 0,
    points: 0,
    done: false,
  };
}

const areaHint = (task) => AREA_HINTS[BY_ID.get(task.item).area];
/** What the learner has been told about the current task so far ('' before the first hint). */
function hintsSoFar(task) {
  if (task.misses >= 2) return CLUES[task.item].hint;
  return task.misses === 1 || task.hinted ? areaHint(task) : '';
}

/** Hint on request: the area first, and the stronger hint once the area is already known. */
export function askHint(game) {
  if (game.done) return { text: '' };
  const task = game.tasks[game.index];
  const known = task.misses > 0 || task.hinted;
  task.hinted = true;
  return { text: known ? CLUES[task.item].hint : areaHint(task) };
}

function moveOn(game) {
  if (game.index === game.tasks.length - 1) game.done = true;
  else game.index += 1;
}

/**
 * One tap. usedHint: the UI showed a hint for this task (the game also remembers askHint()).
 * Returns { ok, points, text, reveal?, ignored? }: points = points earned by this tap;
 * reveal = id of the right item, given with the third miss, after which the next task starts.
 * A tap on nothing or on an unknown id is ignored and costs nothing.
 */
export function answer(game, itemId, { usedHint = false } = {}) {
  if (game.done) return { ok: false, points: 0, ignored: true, text: 'Игра закончена. Можно начать новую.' };
  if (!BY_ID.has(itemId)) return { ok: false, points: 0, ignored: true, text: 'Нажмите на оборудование или на его метку.' };
  const task = game.tasks[game.index];
  if (usedHint) task.hinted = true;
  if (task.accept.includes(itemId)) {
    task.found = true;
    task.points = POINTS[Math.min(POINTS.length - 1, Math.max(task.misses, task.hinted ? 1 : 0))];
    game.points += task.points;
    moveOn(game);
    return { ok: true, points: task.points, text: 'Верно! Это ' + lowerFirst(spokenTitle(BY_ID.get(itemId))) + '. ' + firstSentence(BY_ID.get(itemId).purpose) };
  }
  task.misses += 1;
  const tapped = 'Вы выбрали другое: ' + lowerFirst(spokenTitle(BY_ID.get(itemId))) + '. ';
  if (task.misses < MAX_MISSES) {
    return { ok: false, points: 0, text: tapped + (task.misses === 1 ? areaHint(task) : CLUES[task.item].hint) };
  }
  moveOn(game);
  return {
    ok: false,
    points: 0,
    reveal: task.item,
    text: 'Показываю ответ: ' + lowerFirst(spokenTitle(BY_ID.get(task.item))) + '. ' + firstSentence(BY_ID.get(task.item).purpose),
  };
}

/** Stars for a finished game: at least one, three for almost everything found at once. */
export function starsFor(points, maxPoints) {
  const share = maxPoints > 0 ? points / maxPoints : 0;
  if (share >= 0.85) return 3;
  return share >= 0.55 ? 2 : 1;
}

/** Everything the screen needs. stars, review and resultText are filled when the game is over. */
export function gameView(game) {
  const count = game.tasks.length;
  const task = game.tasks[game.index];
  const maxPoints = count * POINTS[0];
  const stars = game.done ? starsFor(game.points, maxPoints) : 0;
  return {
    level: game.level,
    levelTitle: LEVELS[game.level].title,
    index: game.index,
    count,
    done: game.done,
    prompt: game.done ? null : task.prompt,
    kind: game.done ? null : task.kind,
    misses: game.done ? 0 : task.misses,
    hintText: game.done ? '' : hintsSoFar(task),
    points: game.points,
    maxPoints,
    found: game.tasks.filter((t) => t.found).length,
    progressText: game.index + 1 + ' из ' + count,
    stars,
    resultText: game.done ? STAR_TEXT[stars] : '',
    // worth another look: shown by the game, or found only after two misses
    review: game.done ? game.tasks.filter((t) => !t.found || t.misses >= 2).map((t) => t.item) : [],
    note: GAME_NOTE,
  };
}

function lowerFirst(s) {
  return s.charAt(0).toLowerCase() + s.slice(1);
}

/** First sentence of a card text (the texts contain no abbreviations with a full stop). */
function firstSentence(s) {
  const m = s.match(/^.*?[.!?](?=\s|$)/);
  return m ? m[0] : s;
}
