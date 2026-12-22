// The people on the site (ROADMAP 1b.4): who they are and what they do. Tapping a figure opens
// a short card. ILLUSTRATIVE (Class C): generic role descriptions without numbers, not a
// staffing plan, duty list or qualification requirement. The figures are visual only: they do
// not act on the simulation (virtual crew logic is ROADMAP Stage 5).
//
// place: [x, y, z] in scene metres, yaw in radians (0 = facing +z / south);
// anim: idle | work | signal | note | walk; route: way points [x, z] on the ground for 'walk'.
// cloth: linear RGB tint of the coveralls.

const ORANGE = [0.86, 0.23, 0.03];
const BLUE = [0.06, 0.14, 0.36];
const RED = [0.55, 0.05, 0.04];
const GREY = [0.3, 0.32, 0.35];
const GREEN = [0.07, 0.24, 0.13];

export const ROLES = {
  driller: { title: 'Бурильщик', what: 'Старший на буровой площадке. Управляет лебёдкой, верхним приводом и насосами.', task: 'Следит за параметрами на экранах и командует своей вахтой. Это роль, которую вы пробуете в учебном тренажёре.' },
  assistant: { title: 'Помощник бурильщика', what: 'Работает у ротора: принимает трубы, ставит их на место, свинчивает и развинчивает.', task: 'Помогает бурильщику при наращивании колонны и держит площадку в порядке.' },
  derrickman: { title: 'Верховой рабочий', what: 'Работает высоко на балконе вышки.', task: 'Направляет верхние концы труб, когда колонну поднимают или спускают, и заводит их за пальцы балкона.' },
  mudwatch: { title: 'Помощник бурильщика у очистки', what: 'Следит за виброситом и ёмкостями.', task: 'Смотрит, сколько породы выносит раствор и не меняется ли уровень в ёмкостях, и сразу сообщает бурильщику.' },
  mudengineer: { title: 'Инженер по буровым растворам', what: 'Отвечает за свойства раствора.', task: 'Берёт пробы, проверяет раствор и решает, что в него добавить.' },
  mechanic: { title: 'Слесарь по обслуживанию буровых', what: 'Обслуживает насосы и другое механическое оборудование.', task: 'Осматривает насосы, меняет изношенные детали и слушает, как работают машины.' },
  electrician: { title: 'Электромонтёр', what: 'Обслуживает генераторы, приводы и кабели.', task: 'Следит, чтобы на буровую без перебоев приходила электроэнергия.' },
  slinger: { title: 'Стропальщик', what: 'Работает вместе с машинистом крана.', task: 'Крепит груз и подаёт крановщику сигналы руками.' },
  welder: { title: 'Сварщик', what: 'Работает в мастерской.', task: 'Ремонтирует металлические детали и крепления.' },
  toolpusher: { title: 'Буровой мастер', what: 'Руководит работой всей буровой бригады.', task: 'Обходит площадку, проверяет, как идёт работа, и решает, что делать дальше.' },
  guard: { title: 'Охранник', what: 'Дежурит у въезда.', task: 'Пропускает людей и машины на площадку и знает, кто сейчас на объекте.' },
  offshift: { title: 'Рабочий вахты', what: 'Живёт в вагончике на время вахты.', task: 'Сейчас у него отдых. Скоро он сменит товарища на буровой.' },
};

export const CREW = [
  { id: 'crew-driller', role: 'driller', place: [-5.35, 7.07, 5.72], yaw: 1.75, anim: 'idle', cloth: RED },
  { id: 'crew-floor-1', role: 'assistant', place: [1.55, 7, 1.45], yaw: -2.32, anim: 'work', cloth: ORANGE },
  { id: 'crew-floor-2', role: 'assistant', place: [-1.5, 7, 1.5], yaw: 2.35, anim: 'work', cloth: ORANGE },
  { id: 'crew-derrickman', role: 'derrickman', place: [3.9, 34.04, 0.1], yaw: -1.57, anim: 'note', cloth: ORANGE },
  { id: 'crew-shaker', role: 'mudwatch', place: [2.5, 2.77, 14.7], yaw: -1.75, anim: 'idle', cloth: ORANGE },
  { id: 'crew-mud-engineer', role: 'mudengineer', place: [5.0, 2.77, 13.7], yaw: 0.4, anim: 'note', cloth: BLUE },
  { id: 'crew-mechanic', role: 'mechanic', place: [-3.7, 0, 24.35], yaw: 3.14, anim: 'work', cloth: BLUE },
  { id: 'crew-electrician', role: 'electrician', place: [-25.4, 0, 7.4], yaw: 3.14, anim: 'work', cloth: BLUE },
  { id: 'crew-slinger', role: 'slinger', place: [27.0, 0, 8.4], yaw: 0.9, anim: 'signal', cloth: ORANGE },
  { id: 'crew-welder', role: 'welder', place: [-42.6, 0.09, 38.6], yaw: 3.0, anim: 'work', cloth: GREY },
  { id: 'crew-toolpusher', role: 'toolpusher', yaw: 0, anim: 'walk', cloth: RED, route: [[11.5, 32], [3, 29], [2.8, 20.6], [14.4, 20.4], [14.4, 27], [10.8, 28.5]] },
  { id: 'crew-guard', role: 'guard', place: [8.4, 0, 47.4], yaw: 0.5, anim: 'idle', cloth: GREY },
  { id: 'crew-camp-1', role: 'offshift', place: [33.2, 0, 38.4], yaw: 2.2, anim: 'idle', cloth: GREEN },
  { id: 'crew-camp-2', role: 'offshift', yaw: 0, anim: 'walk', cloth: BLUE, route: [[47.5, 38.2], [28.5, 38.2], [20.5, 39.6], [28.5, 41.9], [47.5, 41.9]] },
  { id: 'crew-patrol', role: 'electrician', yaw: 0, anim: 'walk', cloth: ORANGE, route: [[-20.4, -9.5], [-20.4, 4.0], [-19.0, -3], [-17, -12]] },
];

export function crewCard(id) {
  const c = CREW.find((k) => k.id === id);
  return c ? { id, ...ROLES[c.role] } : null;
}

export function validateCrew(list = CREW) {
  const errors = [];
  const seen = new Set();
  for (const c of list) {
    if (seen.has(c.id)) errors.push(c.id + ': duplicate id');
    seen.add(c.id);
    if (!ROLES[c.role]) errors.push(c.id + ': unknown role');
    if (c.anim === 'walk' ? !(Array.isArray(c.route) && c.route.length > 2) : !(Array.isArray(c.place) && c.place.length === 3)) errors.push(c.id + ': no place or route');
  }
  for (const [k, r] of Object.entries(ROLES)) for (const f of ['title', 'what', 'task']) if (!r[f] || /\d/.test(r[f])) errors.push(k + ': ' + f + ' is empty or has a digit');
  return errors;
}
