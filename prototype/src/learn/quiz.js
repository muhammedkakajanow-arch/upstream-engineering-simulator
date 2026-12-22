// ASSESS «Проверка знаний»: short self-check quiz about the rig and the mud circulation.
// Data and pure logic: no DOM, no three.js, no simulation values.
//
// It is a self-check, not a certification (RESULT_NOTE). Content class C: conceptual questions
// without numbers, limits or procedures. 'reason' questions are marked as teaching situations.
//
// Question kinds:
//   choice  four options, one right                          { options, key }
//   reason  teaching situation with four options, one right  { options, key }
//   order   put catalogue items in the right order           { items } in the right order
//   locate  tap the right equipment, no labels, no hints     { accept } catalogue ids
// `review` lists the catalogue ids worth reading again after a wrong answer.
//
// The state is a plain object changed in place, like the hotspot state.
import { HOTSPOTS } from './equipmentCatalogue.js';
import { shuffle, shuffleApart } from './rng.js';

export const TOPICS = {
  mud: 'Путь раствора',
  cleaning: 'Очистка раствора',
  hoist: 'Вышка и трубы',
  wellcontrol: 'Закрытие скважины и газ',
  power: 'Энергия',
  crew: 'Люди и роли',
};

export const KINDS = ['choice', 'order', 'locate', 'reason'];

export const RESULT_NOTE =
  'Это самопроверка для себя. Она не является экзаменом или аттестацией и не подтверждает квалификацию или допуск к работе.';

const SITUATION = 'Учебная ситуация. ';

export const QUESTIONS = [
  // --------------------------------------------------------------------------- choice
  {
    id: 'q-mud-purpose', kind: 'choice', topic: 'mud', review: ['hs-annulus', 'hs-bit'],
    prompt: 'Что из этого делает буровой раствор?',
    options: ['Выносит выбуренную породу на поверхность', 'Склеивает бурильные трубы между собой', 'Служит топливом для генераторов', 'Заменяет обсадные трубы'],
    key: 0,
    explain: 'Раствор поднимается от долота и несёт с собой породу. Ещё он охлаждает долото и сдерживает давление пластов.',
  },
  {
    id: 'q-pump-purpose', kind: 'choice', topic: 'mud', review: ['hs-mud-pump-1'],
    prompt: 'Что делает буровой насос?',
    options: ['Подаёт раствор под давлением в бурильную колонну', 'Выкачивает нефть из скважины', 'Поднимает трубы на буровую площадку', 'Отделяет газ от раствора'],
    key: 0,
    explain: 'Насос забирает раствор из ёмкостей и гонит его через стояк в колонну. Нефть при бурении он не добывает.',
  },
  {
    id: 'q-way-down', kind: 'choice', topic: 'mud', review: ['hs-drill-string', 'hs-annulus'],
    prompt: 'Как раствор попадает от верхнего привода к долоту?',
    options: ['Внутри бурильных труб', 'Снаружи труб, вдоль стенки скважины', 'По отдельному шлангу рядом с колонной', 'Через линию возврата'],
    key: 0,
    explain: 'Бурильные трубы полые. Вниз раствор идёт внутри них, а обратно поднимается снаружи.',
  },
  {
    id: 'q-way-up', kind: 'choice', topic: 'mud', review: ['hs-annulus', 'hs-flowline'],
    prompt: 'Где раствор поднимается обратно на поверхность?',
    options: ['Между колонной и стенкой скважины', 'Внутри бурильных труб', 'Внутри бурового рукава', 'Через стояк'],
    key: 0,
    explain: 'Это кольцевое пространство. Стояк, рукав и трубы ведут раствор в другую сторону — к долоту.',
  },
  {
    id: 'q-shaker-top', kind: 'choice', topic: 'cleaning', review: ['hs-shaker', 'hs-cuttings'],
    prompt: 'Что остаётся на сетках вибросита?',
    options: ['Кусочки выбуренной породы', 'Очищенный раствор', 'Дизельное топливо', 'Газ из скважины'],
    key: 0,
    explain: 'Раствор проходит сквозь сетки и стекает в ёмкость. Порода остаётся сверху и сползает в контейнер для шлама.',
  },
  {
    id: 'q-drawworks', kind: 'choice', topic: 'hoist', review: ['hs-drawworks', 'hs-crown-block'],
    prompt: 'Что поднимает и опускает верхний привод вместе с колонной?',
    options: ['Буровая лебёдка с талевым канатом', 'Буровой насос', 'Автомобильный кран', 'Станция управления превенторами'],
    key: 0,
    explain: 'Лебёдка наматывает канат. Он идёт через кронблок к талевому блоку, на котором висит верхний привод.',
  },
  {
    id: 'q-crown', kind: 'choice', topic: 'hoist', review: ['hs-crown-block'],
    prompt: 'Где находится кронблок?',
    options: ['На самом верху вышки', 'Под буровой площадкой', 'В кабине бурильщика', 'Внутри бурового насоса'],
    key: 0,
    explain: 'Кронблок стоит на вершине вышки. Его шкивы направляют талевый канат вниз, к талевому блоку.',
  },
  {
    id: 'q-casing', kind: 'choice', topic: 'hoist', review: ['hs-casing', 'hs-wellhead'],
    prompt: 'Зачем в скважину спускают обсадные трубы?',
    options: ['Чтобы закрепить стенки и отделить пласты друг от друга', 'Чтобы вращать долото', 'Чтобы хранить запас бурового раствора', 'Чтобы подвести к долоту электричество'],
    key: 0,
    explain: 'Обсадную колонну спускают в готовый участок скважины и закрепляют цементом. Вращает долото другая колонна — бурильная.',
  },
  {
    id: 'q-bop', kind: 'choice', topic: 'wellcontrol', review: ['hs-bop'],
    prompt: 'Для чего нужны превенторы?',
    options: ['Чтобы закрыть скважину, если в неё пошёл газ или нефть', 'Чтобы очищать раствор от песка', 'Чтобы вращать бурильную колонну', 'Чтобы хранить запас воды'],
    key: 0,
    explain: 'Превенторы стоят на устье. В обычной работе они открыты, а при опасности могут закрыть скважину.',
  },
  {
    id: 'q-gas-way', kind: 'choice', topic: 'wellcontrol', review: ['hs-gas-separator', 'hs-flare'],
    prompt: 'Куда уходит газ из газового сепаратора?',
    options: ['На факел', 'Обратно в бурильную колонну', 'В топливную ёмкость', 'В ёмкости с раствором'],
    key: 0,
    explain: 'Газ идёт по отдельной трубе на факел, где его сжигают. В ёмкости возвращается раствор, из которого газ уже вышел.',
  },
  {
    id: 'q-derrickman', kind: 'choice', topic: 'crew', review: ['hs-racking-board'],
    prompt: 'Кто работает на балконе вышки, когда поднимают трубы?',
    options: ['Верховой', 'Инженер по буровым растворам', 'Крановщик', 'Электромонтёр'],
    key: 0,
    explain: 'Верховой заводит верхние концы труб между пальцами магазина. Обычно это второй помощник бурильщика.',
  },
  {
    id: 'q-mud-engineer', kind: 'choice', topic: 'crew', review: ['hs-mixing-hopper', 'hs-chem-store'],
    prompt: 'Кто решает, какие добавки нужны буровому раствору?',
    options: ['Инженер по буровым растворам', 'Верховой', 'Машинист дизелей', 'Стропальщик'],
    key: 0,
    explain: 'Инженер по буровым растворам проверяет свойства раствора и назначает добавки. Порошки в воронку засыпает помощник бурильщика.',
  },
  // --------------------------------------------------------------------------- order
  {
    id: 'q-order-down', kind: 'order', topic: 'mud', review: ['hs-standpipe', 'hs-drill-string'],
    prompt: 'Расставьте путь раствора от хранения до дна скважины.',
    items: ['hs-mud-tanks', 'hs-mud-pump-1', 'hs-standpipe', 'hs-drill-string', 'hs-bit'],
    explain: 'Насос берёт раствор из ёмкостей и поднимает его по стояку. Дальше раствор идёт внутри колонны к долоту.',
  },
  {
    id: 'q-order-up', kind: 'order', topic: 'cleaning', review: ['hs-annulus', 'hs-flowline', 'hs-shaker'],
    prompt: 'Расставьте обратный путь раствора: от дна скважины до ёмкостей.',
    items: ['hs-bit', 'hs-annulus', 'hs-flowline', 'hs-shaker', 'hs-mud-tanks'],
    explain: 'Раствор поднимается по кольцевому пространству и стекает по линии возврата на вибросито. Очищенным он приходит в ёмкости.',
  },
  {
    id: 'q-order-gas', kind: 'order', topic: 'wellcontrol', review: ['hs-choke-manifold', 'hs-gas-separator'],
    prompt: 'Превенторы закрыты, из скважины выходит раствор с газом. Расставьте путь газа.',
    items: ['hs-bop', 'hs-choke-manifold', 'hs-gas-separator', 'hs-flare'],
    explain: 'Через боковой отвод поток уходит на блок дросселирования, потом в сепаратор. Там газ отделяется и идёт на факел.',
  },
  {
    id: 'q-order-power', kind: 'order', topic: 'power', review: ['hs-generators', 'hs-vfd-house'],
    prompt: 'Расставьте путь энергии: от топлива до бурового насоса.',
    items: ['hs-fuel-tank', 'hs-generators', 'hs-vfd-house', 'hs-mud-pump-1'],
    explain: 'Дизели сжигают топливо и вращают генераторы. Ток идёт на станцию частотных приводов, а от неё — к двигателю насоса.',
  },
  // --------------------------------------------------------------------------- locate
  {
    id: 'q-find-shaker', kind: 'locate', topic: 'cleaning', review: ['hs-shaker'],
    prompt: 'Покажите на модели оборудование, которое первым очищает раствор от породы.',
    accept: ['hs-shaker'],
    explain: 'Это вибросито. Оно стоит на крайней ёмкости, и к нему подходит линия возврата.',
  },
  {
    id: 'q-find-pump', kind: 'locate', topic: 'mud', review: ['hs-mud-pump-1'],
    prompt: 'Покажите на модели машину, которая создаёт давление раствора.',
    accept: ['hs-mud-pump-1', 'hs-mud-pump-2'],
    explain: 'Это буровой насос. На площадке их два, подходит любой.',
  },
  {
    id: 'q-find-bop', kind: 'locate', topic: 'wellcontrol', review: ['hs-bop'],
    prompt: 'Покажите на модели оборудование, которое закрывает скважину.',
    accept: ['hs-bop'],
    explain: 'Это блок превенторов. Он стоит на устье, под буровой площадкой. Станция с баллонами только подаёт ему масло под давлением.',
  },
  {
    id: 'q-find-drawworks', kind: 'locate', topic: 'hoist', review: ['hs-drawworks'],
    prompt: 'Покажите на модели машину, которая наматывает талевый канат.',
    accept: ['hs-drawworks'],
    explain: 'Это буровая лебёдка. Она стоит на буровой площадке рядом с кабиной бурильщика.',
  },
  {
    id: 'q-find-generators', kind: 'locate', topic: 'power', review: ['hs-generators'],
    prompt: 'Покажите на модели, где вырабатывают электроэнергию.',
    accept: ['hs-generators'],
    explain: 'Это контейнеры с дизель-генераторами. Соседний контейнер только распределяет электроэнергию.',
  },
  {
    id: 'q-find-cabin', kind: 'locate', topic: 'crew', review: ['hs-driller-cabin'],
    prompt: 'Покажите на модели рабочее место бурильщика.',
    accept: ['hs-driller-cabin'],
    explain: 'Это кабина на буровой площадке. Отсюда бурильщик управляет лебёдкой, верхним приводом и насосами.',
  },
  // --------------------------------------------------------------------------- reason
  {
    id: 'q-less-returns', kind: 'reason', topic: 'mud', review: ['hs-annulus', 'hs-flowline'],
    prompt: SITUATION + 'Насосы работают ровно, но из скважины возвращается меньше раствора, чем в неё уходит. Утечек на поверхности нет. Что это может означать?',
    options: ['Часть раствора уходит в породу', 'Вибросито слишком хорошо очищает раствор', 'Верхний привод вращается слишком быстро', 'Генераторы дают мало электроэнергии'],
    key: 0,
    explain: 'Раствор может уходить в трещины и поры породы. Буровики называют это поглощением.',
  },
  {
    id: 'q-check-first', kind: 'reason', topic: 'mud', review: ['hs-mud-tanks', 'hs-flowline', 'hs-standpipe'],
    prompt: SITUATION + 'Кажется, что раствора возвращается меньше, чем уходит. Какие показания помогут понять, так ли это?',
    options: ['Уровень в ёмкостях, подача насосов и поток на выходе', 'Запас топлива и нагрузка генераторов', 'Количество труб на стеллажах', 'Скорость ветра и погода'],
    key: 0,
    explain: 'Раствор ходит по кругу, поэтому сравнивают три места: сколько ушло, сколько вернулось и сколько осталось в ёмкостях. Если все три говорят об одном, раствор действительно теряется.',
  },
  {
    id: 'q-more-returns', kind: 'reason', topic: 'wellcontrol', review: ['hs-flowline', 'hs-bop'],
    prompt: SITUATION + 'Подача насосов не менялась, а раствора из скважины выходит больше, чем в неё подают. Что это может означать?',
    options: ['В скважину поступает газ, нефть или вода из пласта', 'Долото затупилось', 'Раствор стал чище после вибросита', 'Буровой рукав стал длиннее'],
    key: 0,
    explain: 'Лишний объём откуда-то берётся. Скорее всего, флюид из пласта вытесняет раствор наверх. Поэтому за выходом раствора следят постоянно.',
  },
  {
    id: 'q-weak-pump', kind: 'reason', topic: 'mud', review: ['hs-mud-pump-1', 'hs-standpipe'],
    prompt: SITUATION + 'Насос делает столько же ходов, что и раньше, но давление на стояке упало и раствора приходит меньше. Где вероятнее всего причина?',
    options: ['В самом насосе: клапаны или поршни пропускают раствор', 'В газовом сепараторе', 'На балконе верхового', 'В контейнерах для шлама'],
    key: 0,
    explain: 'Изношенные клапаны и поршни пропускают часть раствора назад. Насос работает как прежде, а подаёт меньше.',
  },
  {
    id: 'q-blocked-screens', kind: 'reason', topic: 'cleaning', review: ['hs-shaker', 'hs-cuttings'],
    prompt: SITUATION + 'Раствор не проходит вниз через вибросито, а стекает вместе с породой в контейнер. Что вероятнее всего случилось?',
    options: ['Сетки забились, и раствор не успевает пройти сквозь них', 'Закончилось дизельное топливо', 'Закрылись превенторы', 'Колонна стала слишком длинной'],
    key: 0,
    explain: 'Забитая сетка плохо пропускает раствор, и он уходит вместе с породой. Раствор теряется зря.',
  },
  {
    id: 'q-blackout', kind: 'reason', topic: 'power', review: ['hs-generators', 'hs-vfd-house', 'hs-fuel-tank'],
    prompt: SITUATION + 'На буровой сразу погас свет, остановились насосы и лебёдка. С какой части буровой логично начать поиск причины?',
    options: ['С энергоблока: генераторов и распределения тока', 'С буровых насосов', 'С буровой лебёдки', 'С вибросита'],
    key: 0,
    explain: 'Остановилось всё сразу, значит, причина общая. Все эти машины получают ток из одного места — от энергоблока.',
  },
];

const BY_ID = new Map(HOTSPOTS.map((h) => [h.id, h]));
const hasOptions = (q) => q.kind === 'choice' || q.kind === 'reason';

/** Checks the question bank; returns a list of problems (empty = valid). */
export function validateQuestions(bank = QUESTIONS, list = HOTSPOTS) {
  const errors = [];
  const byId = new Map(list.map((h) => [h.id, h]));
  const seen = new Set();
  for (const q of bank) {
    const at = q.id || '(no id)';
    if (!/^q-[a-z-]+$/.test(q.id || '')) errors.push(at + ': bad id');
    if (seen.has(q.id)) errors.push(at + ': duplicate id');
    seen.add(q.id);
    if (!KINDS.includes(q.kind)) errors.push(at + ': unknown kind ' + q.kind);
    if (!Object.prototype.hasOwnProperty.call(TOPICS, q.topic)) errors.push(at + ': unknown topic ' + q.topic);
    const texts = [['prompt', q.prompt], ['explain', q.explain], ...(q.options || []).map((o, i) => ['options[' + i + ']', o])];
    for (const [k, t] of texts) {
      if (typeof t !== 'string' || !t.trim()) errors.push(at + ': ' + k + ' is empty');
      else if (/\d|[A-Za-z№]|[А-ЯЁ]{2,}/.test(t)) errors.push(at + ': ' + k + ' cannot be shown and spoken as written');
    }
    if (!Array.isArray(q.review) || q.review.length === 0) errors.push(at + ': review is empty');
    for (const id of [...(q.review || []), ...(q.items || []), ...(q.accept || [])]) if (!byId.has(id)) errors.push(at + ': unknown item ' + id);
    if (hasOptions(q)) {
      const o = q.options || [];
      if (o.length !== 4) errors.push(at + ': needs four options');
      if (new Set(o.map((t) => String(t).toLowerCase())).size !== o.length) errors.push(at + ': options repeat');
      if (!Number.isInteger(q.key) || q.key < 0 || q.key >= o.length) errors.push(at + ': key is not an option');
    }
    if (q.kind === 'reason' && !String(q.prompt).startsWith(SITUATION)) errors.push(at + ': must be marked as a teaching situation');
    if (q.kind === 'order' && (!Array.isArray(q.items) || q.items.length < 3 || new Set(q.items).size !== q.items.length)) {
      errors.push(at + ': items must be three or more different ids');
    }
    if (q.kind === 'locate') {
      if (!Array.isArray(q.accept) || q.accept.length === 0) errors.push(at + ': accept is empty');
      else if (q.accept.some((id) => byId.get(id)?.underground)) errors.push(at + ': underground items cannot be tapped on the surface');
    }
  }
  return errors;
}

/** Picks n questions of one kind, taking topics that were used least so far. */
function pick(kind, n, used, rng) {
  const pool = shuffle(QUESTIONS.filter((q) => q.kind === kind), rng);
  const out = [];
  while (out.length < n && pool.length) {
    let best = 0;
    pool.forEach((q, i) => { if ((used[q.topic] || 0) < (used[pool[best].topic] || 0)) best = i; });
    const [q] = pool.splice(best, 1);
    used[q.topic] = (used[q.topic] || 0) + 1;
    out.push(q);
  }
  return out;
}

/** New quiz: a balanced mix of kinds and topics, about half of it 'choice'. */
export function createQuiz({ rng = Math.random, count = 10 } = {}) {
  const wanted = Number.isFinite(count) ? Math.floor(count) : 10;
  const n = Math.max(1, Math.min(wanted, QUESTIONS.length));
  const have = (kind) => QUESTIONS.filter((q) => q.kind === kind).length;
  const quota = {
    order: Math.min(have('order'), Math.round(n * 0.1)),
    locate: Math.min(have('locate'), Math.round(n * 0.2)),
    reason: Math.min(have('reason'), Math.round(n * 0.2)),
    choice: 0,
  };
  quota.choice = Math.min(have('choice'), n - quota.order - quota.locate - quota.reason);
  // a long quiz can run out of 'choice' questions: fill up from the other kinds
  for (let left = n - Object.values(quota).reduce((a, b) => a + b, 0); left > 0;) {
    for (const kind of ['reason', 'locate', 'order']) if (left > 0 && quota[kind] < have(kind)) { quota[kind] += 1; left -= 1; }
  }
  const used = {};
  const chosen = ['order', 'locate', 'reason', 'choice'].flatMap((kind) => pick(kind, quota[kind], used, rng));
  return {
    questions: shuffle(chosen, rng).map((q) => prepare(q, rng)),
    index: 0,
    done: false,
  };
}

/** One question as asked: options and cards are shuffled, the answer is still open. */
function prepare(q, rng) {
  const out = { q, answered: false, correct: false, given: null, options: null, cards: null };
  if (hasOptions(q)) out.options = shuffle(q.options.map((text, i) => ({ id: 'o' + i, text })), rng);
  if (q.kind === 'order') out.cards = shuffleApart(q.items, rng).map((id) => ({ id, label: BY_ID.get(id).label, title: BY_ID.get(id).title }));
  return out;
}

function isRight(q, given) {
  if (hasOptions(q)) return given === 'o' + q.key;
  if (q.kind === 'order') return Array.isArray(given) && given.length === q.items.length && q.items.every((id, i) => given[i] === id);
  return q.accept.includes(given);
}

/** Is this something the question can be answered with? (guards against stray taps) */
function isAnswer(cur, given) {
  if (cur.options) return cur.options.some((o) => o.id === given);
  if (cur.cards) return Array.isArray(given) && given.length === cur.cards.length && cur.cards.every((c) => given.includes(c.id));
  return BY_ID.has(given);
}

/** What the right answer is, for the screen after the answer. */
function solution(q) {
  if (hasOptions(q)) return { optionId: 'o' + q.key, text: q.options[q.key] };
  if (q.kind === 'order') return { items: [...q.items], text: q.items.map((id) => BY_ID.get(id).label).join(' → ') };
  return { items: [...q.accept], text: BY_ID.get(q.accept[0]).title };
}

/**
 * Answers the current question once. answer: option id ('choice', 'reason'), array of ids
 * ('order') or a catalogue id ('locate'). A second answer or a stray tap is ignored.
 * Returns { ok, correct, text, solution, ignored? }.
 */
export function answerQuiz(state, given) {
  const cur = state.questions[state.index];
  if (state.done || cur.answered || !isAnswer(cur, given)) return { ok: false, correct: false, ignored: true, text: '', solution: null };
  cur.answered = true;
  cur.given = given;
  cur.correct = isRight(cur.q, given);
  return { ok: true, correct: cur.correct, text: (cur.correct ? 'Верно. ' : 'Не совсем так. ') + cur.q.explain, solution: solution(cur.q) };
}

/** Goes on after an answer; the current question must be answered first. After the last one the quiz is done. */
export function nextQuestion(state) {
  if (state.done || !state.questions[state.index].answered) return state;
  if (state.index === state.questions.length - 1) state.done = true;
  else state.index += 1;
  return state;
}

/** Everything the screen needs for the current question. The solution appears only after the answer. */
export function quizView(state) {
  const cur = state.questions[state.index];
  const count = state.questions.length;
  return {
    index: state.index,
    count,
    done: state.done,
    progressText: state.index + 1 + ' из ' + count,
    question: {
      id: cur.q.id,
      kind: cur.q.kind,
      topic: cur.q.topic,
      topicTitle: TOPICS[cur.q.topic],
      prompt: cur.q.prompt,
      options: cur.options,
      cards: cur.cards,
    },
    answered: cur.answered,
    correct: cur.answered ? cur.correct : null,
    given: cur.given,
    feedback: cur.answered ? (cur.correct ? 'Верно. ' : 'Не совсем так. ') + cur.q.explain : '',
    solution: cur.answered ? solution(cur.q) : null,
    isLast: state.index === count - 1,
    note: RESULT_NOTE,
  };
}

/** Result by topic and the «что повторить» list. Unanswered questions count as not answered right. */
export function quizSummary(state) {
  const topics = new Map();
  const review = new Set();
  let correct = 0;
  for (const { q, correct: ok } of state.questions) {
    const t = topics.get(q.topic) || { topic: q.topic, title: TOPICS[q.topic], correct: 0, total: 0 };
    t.total += 1;
    if (ok) {
      t.correct += 1;
      correct += 1;
    } else q.review.forEach((id) => review.add(id));
    topics.set(q.topic, t);
  }
  const count = state.questions.length;
  const share = correct / count;
  return {
    correct,
    count,
    scoreText: 'Верных ответов: ' + correct + ' из ' + count,
    text: share === 1 ? 'Все ответы верные. Попробуйте ещё раз: вопросы будут другими.'
      : share >= 0.7 ? 'Хороший результат. Загляните в карточки из списка, чтобы закрыть пробелы.'
        : 'Есть что повторить. Откройте карточки из списка, пройдите экскурсию и попробуйте ещё раз.',
    byTopic: Object.keys(TOPICS).filter((k) => topics.has(k)).map((k) => topics.get(k)),
    review: [...review],
    note: RESULT_NOTE,
  };
}
