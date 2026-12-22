// Equipment hotspots for ROADMAP 1c.1 (interactive learning layer, presentation only).
//
// Plain data: one entry per marker on the 3D rig. Tapping a marker opens a short card
// "what it is / what it is for". Items 1c.2 (mud-path tour) and 1c.3 (find-the-equipment
// game) are meant to reuse these stable ids.
//
// Content class: ILLUSTRATIVE (Class C). The texts are short, generic teaching descriptions
// of what each kind of equipment is for. They contain no ratings, sizes, limits or other
// numbers (test/hotspots.test.js enforces this), describe no specific manufacturer's design
// and are not operating instructions or field procedures.
//
// anchor: marker position in scene coordinates (three.js, metres, y up), placed on or just
//   above the geometry built by tools/blender/build_rig.py. Positions are illustrative.
// priority: 1 = equipment on the mud-circulation path of the MVP, 2 = other rig equipment.
//   When two markers overlap on screen the lower number (then the nearer one) stays visible.
// registerCandidate: the matching CANDIDATE record in USC-RIG-EQP-REG-001 (Land Rig Equipment
//   Configuration & System Interface Register, Draft; all its IDs are "proposed pending
//   approval"), or null where that register has no one-to-one candidate record. This is a
//   traceability pointer only, not an approved equipment tag.

export const HOTSPOT_SCHEMA = 'use.hotspots/1';
export const CONTENT_CLASS = 'C';

export const SYSTEMS = {
  mud: 'Циркуляция раствора',
  hoist: 'Спуско-подъём и вращение',
  pipe: 'Работа с трубами',
  control: 'Управление',
  wellcontrol: 'Противовыбросовое оборудование',
  power: 'Энергоснабжение',
};

export const CLASS_NOTE =
  'Иллюстративно (класс C): упрощённое учебное описание. Не характеристики реального оборудования и не инструкция по эксплуатации.';

export const HOTSPOTS = [
  // ---------------------------------------------------------------- mud circulation (priority 1)
  {
    id: 'hs-mud-tanks', system: 'mud', priority: 1, anchor: [-8.75, 3.6, 14.0], registerCandidate: null,
    label: 'Ёмкости',
    title: 'Ёмкости бурового раствора',
    what: 'Стальные открытые ёмкости, в которых хранится и готовится буровой раствор. Перемешиватели на крышке не дают твёрдым частицам оседать.',
    purpose: 'Отсюда насосы забирают раствор, и сюда же он возвращается из скважины после очистки. По уровню в ёмкостях следят за объёмом раствора в системе.',
  },
  {
    id: 'hs-mud-pump-1', system: 'mud', priority: 1, anchor: [-14.0, 3.2, 22.0], registerCandidate: 'EQ-LR-MUDPUMP-001',
    label: 'Насос 1',
    title: 'Буровой насос № 1',
    what: 'Поршневой насос высокого давления с электродвигателем. В модели показан трёхцилиндровый насос (триплекс).',
    purpose: 'Забирает раствор из ёмкостей и под давлением подаёт его по нагнетательной линии и стояку в бурильную колонну. На этой буровой два насоса: они работают по одному или вместе.',
  },
  {
    id: 'hs-mud-pump-2', system: 'mud', priority: 1, anchor: [-4.0, 3.2, 22.0], registerCandidate: null,
    label: 'Насос 2',
    title: 'Буровой насос № 2',
    what: 'Второй поршневой насос высокого давления той же конструкции, что и первый.',
    purpose: 'Подаёт раствор в ту же нагнетательную линию. Второй насос позволяет увеличить подачу или продолжать циркуляцию, пока первый обслуживают.',
  },
  {
    id: 'hs-standpipe', system: 'mud', priority: 1, anchor: [-2.95, 20.0, -2.95], registerCandidate: 'EQ-LR-STANDPIPE-001',
    label: 'Стояк',
    title: 'Стояк и буровой рукав',
    what: 'Вертикальная труба высокого давления вдоль вышки. Вверху к ней подсоединён гибкий буровой рукав, идущий к верхнему приводу.',
    purpose: 'Поднимает раствор от насосов до верхнего привода. На линии стояка измеряют давление нагнетания — один из главных параметров, за которыми следит бурильщик.',
  },
  {
    id: 'hs-top-drive', system: 'hoist', priority: 1, anchor: [0.0, 27.2, 0.0], registerCandidate: 'EQ-LR-TOPDRIVE-001',
    label: 'Верх. привод',
    title: 'Верхний привод',
    what: 'Двигатель с редуктором, подвешенный на талевом блоке. Он движется вверх и вниз по направляющим внутри вышки.',
    purpose: 'Вращает бурильную колонну и пропускает раствор из бурового рукава внутрь труб. Вместе с лебёдкой поднимает и опускает колонну.',
  },
  {
    id: 'hs-drill-string', system: 'mud', priority: 1, anchor: [0.0, 12.0, 0.0], registerCandidate: 'ASM-LR-DRILLSTRING-001',
    label: 'Колонна',
    title: 'Бурильная колонна',
    what: 'Свинченные между собой бурильные трубы; внизу — утяжелённые трубы и долото. Часть колонны под землёй в прототипе не показана.',
    purpose: 'Передаёт вращение и нагрузку на долото. Внутри колонны раствор идёт вниз к долоту, а обратно поднимается по кольцевому пространству между колонной и стенкой скважины, вынося выбуренную породу.',
  },
  {
    id: 'hs-flowline', system: 'mud', priority: 1, anchor: [0.3, 5.4, 6.5], registerCandidate: null,
    label: 'Возврат',
    title: 'Линия возврата раствора',
    what: 'Наклонная труба от верха устьевого оборудования под буровой площадкой к виброситу.',
    purpose: 'По ней раствор, поднявшийся из скважины, самотёком уходит на очистку. Поток в этой линии — «расход на выходе»; его сравнивают с подачей насосов.',
  },
  {
    id: 'hs-shaker', system: 'mud', priority: 1, anchor: [0.5, 4.9, 14.1], registerCandidate: 'EQ-LR-SHAKER-001',
    label: 'Вибросито',
    title: 'Вибросито',
    what: 'Вибрирующие сетки, через которые проходит раствор, вернувшийся из скважины.',
    purpose: 'Отделяет выбуренную породу (шлам) от раствора — это первая ступень очистки. Очищенный раствор стекает в ёмкости.',
  },
  // ------------------------------------------------------------------- other equipment (priority 2)
  {
    id: 'hs-mast', system: 'hoist', priority: 2, anchor: [0.0, 32.0, 0.0], registerCandidate: null,
    label: 'Вышка',
    title: 'Вышка (мачта)',
    what: 'Решётчатая стальная конструкция над буровой площадкой. Наверху — кронблок со шкивами для талевого каната, ниже — балкон верхового рабочего.',
    purpose: 'Держит талевую систему, верхний привод и поднятые из скважины свечи бурильных труб.',
  },
  {
    id: 'hs-drawworks', system: 'hoist', priority: 2, anchor: [-4.6, 8.6, 0.0], registerCandidate: 'EQ-LR-DRAWWORKS-001',
    label: 'Лебёдка',
    title: 'Буровая лебёдка',
    what: 'Барабан с талевым канатом, приводные электродвигатели и тормоз, установленные на буровой площадке.',
    purpose: 'Наматывая или сматывая канат, поднимает и опускает верхний привод вместе с бурильной колонной. Канат идёт от барабана через кронблок к талевому блоку.',
  },
  {
    id: 'hs-drill-floor', system: 'pipe', priority: 2, anchor: [1.6, 7.5, 1.6], registerCandidate: null,
    label: 'Площадка',
    title: 'Буровая площадка и ротор',
    what: 'Рабочая площадка бригады, поднятая над землёй на основании. В её центре — стол ротора с отверстием, через которое колонна уходит в скважину.',
    purpose: 'Здесь свинчивают и развинчивают трубы и удерживают колонну в клиньях при наращивании. При верхнем приводе ротор служит в основном опорой для клиньев.',
  },
  {
    id: 'hs-driller-cabin', system: 'control', priority: 2, anchor: [-4.75, 9.4, 4.6], registerCandidate: null,
    label: 'Кабина',
    title: 'Кабина бурильщика',
    what: 'Закрытое рабочее место бурильщика на буровой площадке с пультом управления и экранами.',
    purpose: 'Отсюда бурильщик управляет лебёдкой, верхним приводом и насосами и следит за параметрами. Панель управления в этом приложении — упрощённый учебный аналог такого пульта.',
  },
  {
    id: 'hs-bop', system: 'wellcontrol', priority: 2, anchor: [0.0, 3.4, 1.4], registerCandidate: null,
    label: 'ПВО',
    title: 'Противовыбросовый превентор (ПВО)',
    what: 'Набор плашечных превенторов и универсальный превентор над ним, установленные на устье скважины под буровой площадкой.',
    purpose: 'Позволяет быстро загерметизировать скважину, если в неё начал поступать пластовый флюид. В этом прототипе управление ПВО не моделируется.',
  },
  {
    id: 'hs-bop-accumulator', system: 'wellcontrol', priority: 2, anchor: [12.0, 2.6, -10.0], registerCandidate: null,
    label: 'Аккумулятор',
    title: 'Станция управления превентором',
    what: 'Блок гидроаккумуляторов (красные баллоны) с насосами и распределителями.',
    purpose: 'Хранит гидравлическую энергию под давлением, чтобы закрыть превенторы даже при остановленных насосах станции. В прототипе не моделируется.',
  },
  {
    id: 'hs-pipe-rack', system: 'pipe', priority: 2, anchor: [25.0, 2.3, 0.0], registerCandidate: null,
    label: 'Мостки',
    title: 'Стеллажи и приёмные мостки',
    what: 'Стеллажи с уложенными бурильными трубами и мостки, ведущие к буровой площадке через V-образный проём вышки.',
    purpose: 'Здесь хранят трубы и подают их на буровую площадку, когда колонну наращивают.',
  },
  {
    id: 'hs-generators', system: 'power', priority: 2, anchor: [-29.0, 3.6, -2.3], registerCandidate: null,
    label: 'Генераторы',
    title: 'Дизель-генераторы',
    what: 'Контейнеры с дизельными двигателями и генераторами переменного тока.',
    purpose: 'Вырабатывают электроэнергию для всей буровой: насосов, лебёдки, верхнего привода и освещения.',
  },
  {
    id: 'hs-vfd-house', system: 'power', priority: 2, anchor: [-29.0, 3.6, 5.1], registerCandidate: null,
    label: 'ЧРП',
    title: 'Станция частотных приводов',
    what: 'Контейнер со шкафами частотно-регулируемых приводов (ЧРП, англ. VFD) и распределительным оборудованием.',
    purpose: 'Распределяет электроэнергию от генераторов и плавно регулирует частоту вращения двигателей насосов, лебёдки и верхнего привода. Кабели идут отсюда по кабельным лоткам.',
  },
];
