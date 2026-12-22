// Guided tours (ROADMAP 1c.2 «Путь раствора» and «Знакомство с буровой») and the ordering
// exercise at the end of the mud path. Data and pure logic: no DOM, no three.js, no simulation.
//
// Stop: { id, item, title, text, say?, next, focus? }
//   item   catalogue id whose card, highlight and bounds belong to the stop
//   text   two or three short sentences; next: one sentence, where the mud (or we) go next
//   say    spoken variant of the title or text, only where the written one would sound wrong
//   focus  optional camera hint { target: [x, y, z], dist } in scene metres, for stops that look
//          at something other than the whole item (for example the suction line)
// Content class C: no numbers, no procedures. The texts can be spoken as written.
//
// The state is a plain object changed in place, like the hotspot state; every step function
// also returns it.
import { HOTSPOTS } from './equipmentCatalogue.js';
import { shuffleApart } from './rng.js';

export const TOUR_SCHEMA = 'use.tours/1';

export const TOURS = {
  'mud-path': {
    id: 'mud-path',
    title: 'Путь раствора',
    goal: 'После экскурсии вы сможете проследить путь бурового раствора по кругу и объяснить, что с ним происходит на каждом участке.',
    intro: 'Буровой раствор всё время ходит по кругу: с поверхности в скважину и обратно. Пройдём этот круг вместе с ним.',
    outro: 'Вы прошли весь круг. Проверьте себя: расставьте части пути по порядку.',
    loop: true,
    stops: [
      {
        id: 'mud-01-tanks', item: 'hs-mud-tanks', title: 'Ёмкости: начало пути',
        text: 'Буровой раствор хранят в этих ёмкостях. Перемешиватели не дают ему расслаиваться. Отсюда начинается его путь.',
        next: 'Дальше раствор идёт по широкой трубе к насосам.',
      },
      {
        id: 'mud-02-suction', item: 'hs-mud-tanks', title: 'Всасывающая линия',
        text: 'Эта труба ведёт от ёмкостей ко входу насосов. Она широкая, чтобы раствор подходил свободно и насосу его хватало.',
        next: 'Впереди буровой насос — сердце всей системы.',
        focus: { target: [-9.5, 0.6, 18.2], dist: 14 },
      },
      {
        id: 'mud-03-pump', item: 'hs-mud-pump-1', title: 'Буровой насос',
        text: 'Поршни набирают раствор и выталкивают его в линию под высоким давлением. Красный шар на выходе сглаживает толчки. Если насосы остановятся, остановится и весь круг.',
        next: 'По нагнетательной линии раствор идёт к вышке, к стояку.',
      },
      {
        id: 'mud-04-standpipe', item: 'hs-standpipe', title: 'Нагнетательная линия и стояк',
        text: 'Труба высокого давления проходит по земле и поднимается на буровую площадку. Дальше раствор идёт вверх по стояку, вдоль ноги вышки. Здесь измеряют его давление.',
        next: 'Наверху раствор переходит в гибкий рукав и попадает в верхний привод.',
        focus: { target: [-2.9, 14, -2.9], dist: 24 },
      },
      {
        id: 'mud-05-top-drive', item: 'hs-top-drive', title: 'Рукав и верхний привод',
        text: 'Верхний привод ходит вверх и вниз, и гибкий рукав изгибается вместе с ним. Через вертлюг раствор попадает внутрь вращающейся колонны.',
        next: 'Теперь раствор пойдёт внутри труб вниз.',
      },
      {
        id: 'mud-06-drill-string', item: 'hs-drill-string', title: 'Внутри бурильной колонны',
        text: 'Бурильные трубы полые. Раствор идёт внутри них вниз, до самого долота. В это же время колонна вращает долото.',
        next: 'Спускаемся под землю, к долоту.',
      },
      {
        id: 'mud-07-bit', item: 'hs-bit', title: 'Долото на забое',
        text: 'Мы на забое — так называют дно скважины. Раствор бьёт из насадок долота, охлаждает его и смывает разрушенную породу. Рисунок здесь условный, не в масштабе.',
        next: 'Отсюда раствор поворачивает наверх.',
      },
      {
        id: 'mud-08-annulus', item: 'hs-annulus', title: 'Кольцевое пространство',
        text: 'Вверх раствор идёт уже снаружи колонны, между трубами и стенкой скважины. Он несёт с собой кусочки породы. Если поток слишком слабый, порода начнёт оседать.',
        next: 'Раствор поднимается к устью и проходит через превенторы.',
      },
      {
        id: 'mud-09-bop', item: 'hs-bop', title: 'Превенторы',
        text: 'В обычной работе превенторы открыты, и раствор свободно идёт сквозь них. Они нужны на случай, если скважину придётся закрыть.',
        next: 'Над превенторами раствор уходит в наклонную трубу.',
      },
      {
        id: 'mud-10-flowline', item: 'hs-flowline', title: 'Линия возврата',
        text: 'По наклонной трубе раствор стекает сам, насос здесь не нужен. По этому потоку видно, сколько раствора вернулось из скважины.',
        next: 'Теперь раствор нужно очистить от породы.',
      },
      {
        id: 'mud-11-shaker', item: 'hs-shaker', title: 'Вибросито',
        text: 'Сетки вибросита быстро дрожат. Раствор проходит сквозь них, а крупные кусочки породы остаются сверху.',
        next: 'Порода уходит в сторону. Посмотрим, куда она попадает.',
      },
      {
        id: 'mud-12-cuttings', item: 'hs-cuttings', title: 'Порода уходит из круга',
        text: 'Порода сползает по лотку в контейнеры. Теперь её называют шламом. В скважину он больше не вернётся: его вывезут с площадки.',
        next: 'А очищенный раствор стекает обратно в ёмкости.',
      },
      {
        id: 'mud-13-tanks', item: 'hs-mud-tanks', title: 'Снова в ёмкостях',
        text: 'Раствор вернулся туда, откуда начал путь. Здесь проверяют его свойства и добавляют нужные материалы. Потом насосы снова отправят его в скважину.',
        next: 'Круг замкнулся, и всё начинается сначала.',
        focus: { target: [3, 2, 14], dist: 18 },
      },
    ],
    // Ordering exercise. hints[i] helps to find the item for place i without naming it.
    check: {
      prompt: 'Расставьте части пути раствора по порядку. Начните с места, где раствор хранят.',
      items: ['hs-mud-tanks', 'hs-mud-pump-1', 'hs-standpipe', 'hs-drill-string', 'hs-bit', 'hs-annulus', 'hs-flowline', 'hs-shaker'],
      hints: [
        'Путь начинается там, где раствор хранят и готовят.',
        'Раствор не потечёт в скважину сам. Подумайте, что создаёт давление.',
        'После насоса раствору нужно подняться вдоль вышки. Подумайте, по какой трубе.',
        'Сверху раствор уходит в скважину. Подумайте, внутри чего он идёт вниз.',
        'Подумайте, где раствор выходит из труб на самом дне скважины.',
        'Раствор поворачивает наверх. Подумайте, где он идёт снаружи труб.',
        'Раствор вышел из скважины. Подумайте, по какой трубе он стекает на очистку.',
        'Осталось отделить породу. Подумайте, где стоят дрожащие сетки.',
      ],
      success: 'Всё верно. После вибросита чистый раствор возвращается в ёмкости, и круг начинается снова.',
    },
  },

  'site-tour': {
    id: 'site-tour',
    title: 'Знакомство с буровой',
    goal: 'После экскурсии вы сможете назвать главные части буровой и показать, где они стоят.',
    intro: 'Пройдём по буровой от въезда до факела и посмотрим, что где стоит и зачем нужно.',
    outro: 'Вы обошли всю буровую. Теперь можно гулять свободно, пройти путь раствора или поиграть в поиск оборудования.',
    loop: false,
    stops: [
      {
        id: 'site-01-gate', item: 'hs-gate', title: 'Въезд на площадку',
        text: 'Мы у проходной. Здесь проверяют пропуска и отмечают всех, кто приехал. Всё вокруг — учебная модель, а не копия настоящей буровой.',
        next: 'Сначала заглянем туда, где живёт вахта.',
      },
      {
        id: 'site-02-camp', item: 'hs-camp', title: 'Вахтовый посёлок',
        text: 'Буровая работает днём и ночью, поэтому люди живут рядом с ней. В вагончиках спят, едят и отдыхают между сменами. Здесь же кабинет бурового мастера.',
        next: 'Теперь посмотрим, откуда на буровой берётся электричество.',
      },
      {
        id: 'site-03-generators', item: 'hs-generators', title: 'Дизель-генераторы',
        text: 'Дизели вращают генераторы, и буровая получает ток. От него работают насосы, лебёдка, верхний привод и освещение.',
        next: 'Сначала ток приходит в соседний контейнер.',
      },
      {
        id: 'site-04-vfd', item: 'hs-vfd-house', title: 'Станция частотных приводов',
        text: 'Здесь электроэнергию делят между машинами. Частотные приводы плавно меняют скорость двигателей.',
        next: 'Дальше начинается хозяйство бурового раствора.',
      },
      {
        id: 'site-05-tanks', item: 'hs-mud-tanks', title: 'Ёмкости с раствором',
        text: 'В этих ёмкостях хранят и готовят буровой раствор. Он выносит породу из скважины, охлаждает долото и сдерживает давление пластов.',
        next: 'Рядом стоят насосы, которые отправляют раствор в скважину.',
      },
      {
        id: 'site-06-pumps', item: 'hs-mud-pump-1', title: 'Буровые насосы',
        text: 'Два насоса подают раствор в скважину под высоким давлением. Они работают по одному или вместе. Весь круг раствора показан в экскурсии «Путь раствора».',
        next: 'Перейдём на другую сторону вышки, к трубам.',
        focus: { target: [-9, 1.5, 22], dist: 22 },
      },
      {
        id: 'site-07-pipes', item: 'hs-pipe-rack', title: 'Трубы и мостки',
        text: 'Бурильные трубы лежат на стеллажах и ждут своей очереди. По мосткам их подают наверх. Чем глубже скважина, тем длиннее колонна.',
        next: 'Поднимемся вслед за трубой на буровую площадку.',
      },
      {
        id: 'site-08-floor', item: 'hs-drill-floor', title: 'Буровая площадка',
        text: 'В центре — стол ротора, через него колонна уходит в скважину. Когда труба почти вся ушла вниз, вахта добавляет следующую. Это называют наращиванием.',
        next: 'Посмотрим, откуда управляют этой работой.',
      },
      {
        id: 'site-09-cabin', item: 'hs-driller-cabin', title: 'Кабина бурильщика',
        text: 'Отсюда бурильщик управляет лебёдкой, верхним приводом и насосами. Перед ним экраны с параметрами и окна на площадку.',
        next: 'Поднимем взгляд: прямо над нами вышка.',
      },
      {
        id: 'site-10-mast', item: 'hs-mast', title: 'Вышка',
        text: 'Вышка держит на себе всю колонну. Лебёдка тянет канат, и верхний привод поднимается или опускается. На высоком балконе работает верховой.',
        next: 'Теперь спустимся под площадку, к устью скважины.',
      },
      {
        id: 'site-11-bop', item: 'hs-bop', title: 'Превенторы на устье',
        text: 'Если в скважину пойдёт газ, нефть или вода из пласта, превенторы могут её закрыть. В этом приложении их работа не моделируется, мы только смотрим устройство.',
        next: 'От превенторов в сторону уходит отдельная линия. Пойдём вдоль неё.',
      },
      {
        id: 'site-12-choke', item: 'hs-choke-manifold', title: 'Блок дросселирования',
        text: 'Когда превенторы закрыты, поток из скважины идёт сюда. Дроссель сужает ему путь, и так управляют давлением в скважине.',
        next: 'Если в растворе есть газ, его нужно отделить.',
      },
      {
        id: 'site-13-separator', item: 'hs-gas-separator', title: 'Газовый сепаратор',
        text: 'В этом высоком сосуде газ поднимается вверх, а раствор стекает вниз. Раствор возвращается в ёмкости, а газ уходит по длинной трубе.',
        next: 'Проследим за газовой трубой до самого конца.',
      },
      {
        id: 'site-14-flare', item: 'hs-flare', title: 'Факел',
        text: 'Здесь газ сжигают в стороне от людей и техники. При обычном бурении факел, как правило, не горит. Пламя в приложении показано для наглядности.',
        next: 'Экскурсия закончена. Выберите, что посмотреть подробнее.',
      },
    ],
  },
};

/** Checks tour data against the catalogue; returns a list of problems (empty = valid). */
export function validateTours(tours = TOURS, list = HOTSPOTS) {
  const errors = [];
  const ids = new Set(list.map((h) => h.id));
  const stopIds = new Set();
  for (const [key, tour] of Object.entries(tours)) {
    if (tour.id !== key) errors.push(key + ': id does not match the key');
    for (const f of ['title', 'goal', 'intro', 'outro']) if (!tour[f]) errors.push(key + ': ' + f + ' is empty');
    for (const s of tour.stops) {
      const at = key + '/' + s.id;
      if (stopIds.has(s.id)) errors.push(at + ': duplicate stop id');
      stopIds.add(s.id);
      if (!ids.has(s.item)) errors.push(at + ': unknown item ' + s.item);
      for (const f of ['title', 'text', 'next']) {
        if (!s[f]) errors.push(at + ': ' + f + ' is empty');
        else if (/\d/.test(s[f])) errors.push(at + ': ' + f + ' contains a digit');
        else if (/[A-Za-z№]|[А-ЯЁ]{2,}/.test(s[f]) && !s.say) errors.push(at + ': ' + f + ' cannot be spoken as written');
      }
      if (s.focus && !(s.focus.target?.length === 3 && s.focus.target.every(Number.isFinite) && s.focus.dist > 0)) {
        errors.push(at + ': focus must be { target: [x, y, z], dist }');
      }
    }
    if (tour.loop && tour.stops[0].item !== tour.stops[tour.stops.length - 1].item) errors.push(key + ': the loop is not closed');
    if (tour.check) {
      const c = tour.check;
      if (new Set(c.items).size !== c.items.length) errors.push(key + ': check repeats an item');
      for (const id of c.items) if (!ids.has(id)) errors.push(key + ': check has unknown item ' + id);
      if (c.hints.length !== c.items.length) errors.push(key + ': check needs one hint per item');
    }
  }
  return errors;
}

// --------------------------------------------------------------------------- tour state
/** New tour at its first stop, or null for an unknown tour id. */
export function createTour(tourId) {
  if (!Object.prototype.hasOwnProperty.call(TOURS, tourId)) return null;
  return { tourId, index: 0, done: false, completed: false, visited: new Set([0]) };
}

/** done: the tour is over; completed: it is over because the last stop was passed. */
export function tourView(state) {
  const tour = TOURS[state.tourId];
  const count = tour.stops.length;
  return {
    tour,
    index: state.index,
    count,
    stop: tour.stops[state.index],
    isFirst: state.index === 0,
    isLast: state.index === count - 1,
    done: state.done,
    completed: state.completed,
    visited: state.visited.size,
    progressText: state.index + 1 + ' из ' + count,
  };
}

/** Next stop; on the last stop it finishes the tour. */
export function nextStop(state) {
  if (state.done) return state;
  if (state.index === TOURS[state.tourId].stops.length - 1) {
    state.done = true;
    state.completed = true;
    return state;
  }
  return goToStop(state, state.index + 1);
}

export function prevStop(state) {
  return goToStop(state, state.index - 1);
}

/** Jumps to a stop by index or stop id. Positions outside the tour and a finished tour change nothing. */
export function goToStop(state, where) {
  const { stops } = TOURS[state.tourId];
  const i = typeof where === 'string' ? stops.findIndex((s) => s.id === where) : where;
  if (state.done || !Number.isInteger(i) || i < 0 || i >= stops.length) return state;
  state.index = i;
  state.visited.add(i);
  return state;
}

/** Leaves the tour at any stop. */
export function endTour(state) {
  state.done = true;
  return state;
}

// ----------------------------------------------------------------------- ordering exercise
const LABELS = new Map(HOTSPOTS.map((h) => [h.id, h.label]));
const TITLES = new Map(HOTSPOTS.map((h) => [h.id, h.title]));

/** Shuffled cards for the check of a tour (tour object or id); null when the tour has no check. */
export function createOrderTask(tour, rng = Math.random) {
  const t = typeof tour === 'string' ? TOURS[tour] : tour;
  if (!t || !t.check) return null;
  const { prompt, items, hints, success } = t.check;
  const shuffled = shuffleApart(items, rng);
  return {
    tourId: t.id,
    prompt,
    items: shuffled, // ids in the order to show
    cards: shuffled.map((id) => ({ id, label: LABELS.get(id), title: TITLES.get(id) })),
    solution: [...items],
    hints: [...hints],
    success,
    attempts: 0,
    solved: false,
  };
}

/**
 * Checks an order (catalogue ids). The learner may try as often as needed; the first wrong
 * place gets a hint that does not name the answer. firstWrongIndex is -1 when all is correct.
 */
export function submitOrder(task, ids) {
  const given = Array.isArray(ids) ? ids : [];
  task.attempts += 1;
  const firstWrongIndex = task.solution.findIndex((id, i) => given[i] !== id);
  if (firstWrongIndex === -1 && given.length === task.solution.length) {
    task.solved = true;
    return { correct: true, firstWrongIndex: -1, hintText: task.success };
  }
  const at = firstWrongIndex === -1 ? task.solution.length : firstWrongIndex;
  const start = at === 0 ? 'Проверьте самое начало. ' : 'До этого места всё верно. ';
  return { correct: false, firstWrongIndex: at, hintText: start + (task.hints[at] || 'Здесь лишняя карточка.') };
}
