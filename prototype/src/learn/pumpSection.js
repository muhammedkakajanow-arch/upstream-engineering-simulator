// «Насос в разрезе» (ROADMAP 1d.8): content and motion of the cut-open mud pump. Data and pure
// functions: no DOM, no three.js, no simulation. ILLUSTRATIVE (Class C): one cylinder of a generic
// piston pump, proportions and lengths are chosen for the picture, the pace is slowed down.
// Nothing here calculates displacement, pressure or efficiency.

export const PUMP_NOTE = 'Схема (класс C): показан один цилиндр из трёх, размеры и скорость условные. Подача и давление здесь не рассчитываются.';

// drawing units, x towards the fluid end, origin at the crankshaft
export const PUMP = { crank: 0.95, rod: 3.5, pistonOffset: 2.75, chamberX0: 7.55, chamberX1: 9.35, bore: 0.62, valveX: 8.55, suctionY: -1.25, dischargeY: 1.25, lift: 0.26, manifoldY: 2.75 };

export const PUMP_PARTS = [
  { id: 'crank', name: 'Коленчатый вал', text: 'Двигатель вращает вал. Кривошип превращает вращение в движение вперёд и назад.' },
  { id: 'conrod', name: 'Шатун', text: 'Соединяет вал с крейцкопфом. Один его конец ходит по кругу, другой — по прямой.' },
  { id: 'crosshead', name: 'Крейцкопф', text: 'Скользит по направляющим и держит шток ровно, чтобы поршень не перекашивало.' },
  { id: 'piston', name: 'Поршень со штоком', text: 'Назад — засасывает раствор, вперёд — выталкивает. Резиновые манжеты прижимаются к втулке и не пускают раствор мимо.' },
  { id: 'liner', name: 'Цилиндровая втулка', text: 'Сменная гильза, в которой ходит поршень. Чем она шире, тем больше раствора насос подаёт за один ход.' },
  { id: 'suction', name: 'Всасывающий клапан', text: 'Открывается, когда поршень идёт назад, и впускает раствор снизу. Когда поршень давит, клапан закрыт.' },
  { id: 'discharge', name: 'Нагнетательный клапан', text: 'Открывается, когда поршень давит, и выпускает раствор вверх, в нагнетательную линию. При всасывании закрыт.' },
  { id: 'dampener', name: 'Компенсатор', text: 'За резиновой диафрагмой — сжатый газ. Он пружинит и сглаживает толчки давления.' },
];

export const STAGES = {
  suction: { title: 'Всасывание', text: 'Поршень идёт назад. Нижний клапан открыт, раствор входит в цилиндр. Верхний клапан закрыт.' },
  discharge: { title: 'Нагнетание', text: 'Поршень идёт вперёд. Нижний клапан закрыт, верхний открыт, раствор уходит в линию.' },
};
export const WORN = {
  title: 'Изношенный нагнетательный клапан',
  text: 'Клапан закрывается неплотно. При всасывании часть раствора возвращается из линии в цилиндр. Насос делает столько же ходов, а подаёт меньше.',
};
export const TRIPLEX = 'На насосе три таких цилиндра. Они работают по очереди, поэтому поток получается почти ровным.';

/** Positions for a crank angle a (radians; 0 = piston at the fluid end). */
export function pumpPose(a) {
  const P = PUMP;
  const cx = P.crank * Math.cos(a), cy = P.crank * Math.sin(a);
  const head = cx + Math.sqrt(P.rod * P.rod - cy * cy);
  const v = -P.crank * Math.sin(a) - (P.crank * P.crank * Math.sin(a) * Math.cos(a)) / Math.sqrt(P.rod * P.rod - cy * cy);
  const vmax = P.crank * 1.04;
  const open = (x) => { const k = Math.min(1, Math.max(0, x / (0.45 * vmax))); return k * k * (3 - 2 * k); };
  return { pin: [cx, cy], crosshead: head, piston: head + P.pistonOffset, stage: v <= 0 ? 'suction' : 'discharge', suctionLift: open(-v), dischargeLift: open(v), speed: v / vmax };
}

const mix = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t];
function along(pts, t) {
  const n = pts.length - 1;
  const k = Math.min(n - 1e-6, Math.max(0, t * n));
  return mix(pts[Math.floor(k)], pts[Math.floor(k) + 1], k - Math.floor(k));
}

/**
 * One mud particle for crank angle a. seed 0..1 spreads the particles. In the suction half they
 * run from the lower manifold into the cylinder, in the discharge half on to the outlet.
 * worn: some of them (kind 'leak') come back through the discharge valve during suction.
 */
export function pumpMud(a, seed, worn = false) {
  const P = PUMP;
  const TAU = Math.PI * 2;
  const c = (((a % TAU) + TAU) % TAU) / TAU; // 0..0.5 suction, 0.5..1 discharge
  const r1 = (seed * 7.13) % 1, r2 = (seed * 3.71) % 1, r3 = (seed * 5.39) % 1;
  const face = pumpPose(a).piston;
  const y = (r2 - 0.5) * 2 * (P.bore - 0.12), z = (r3 - 0.5) * 0.5;
  const rest = [face + 0.16 + r1 * (P.chamberX1 - 0.25 - face - 0.16), y, z];
  const spread = 0.55;
  const leak = worn && seed < 0.3;
  if (c < 0.5) {
    const t = Math.min(1, Math.max(0, (c / 0.5) * (1 + spread) - seed * spread));
    const path = leak ? [[P.valveX + 2.6, P.manifoldY, z], [P.valveX, P.manifoldY, z], [P.valveX + 0.34, P.dischargeY, z], rest]
      : [[P.valveX + (r1 - 0.5) * 2, -P.manifoldY, z], [P.valveX, -P.manifoldY + 0.2, z], [P.valveX + (r1 > 0.5 ? 0.34 : -0.34), P.suctionY, z], rest];
    return { pos: along(path, t), kind: leak ? 'leak' : 'in' };
  }
  const t = Math.min(1, Math.max(0, ((c - 0.5) / 0.5) * (1 + spread) - r1 * spread));
  return { pos: along([rest, [P.valveX + (r1 > 0.5 ? 0.34 : -0.34), P.dischargeY, z], [P.valveX + 0.2, P.manifoldY, z], [P.valveX + 3.4, P.manifoldY + (r2 - 0.5) * 0.5, z]], t), kind: 'out' };
}

export function validatePumpSection() {
  const errors = [];
  const ids = new Set();
  for (const p of PUMP_PARTS) {
    if (ids.has(p.id)) errors.push(p.id + ': duplicate');
    ids.add(p.id);
    if (!p.name || !p.text || /\d/.test(p.name + p.text)) errors.push(p.id + ': empty or has a digit');
  }
  for (const t of [...Object.values(STAGES), WORN]) if (/\d/.test(t.title + t.text)) errors.push(t.title + ': digit');
  return errors;
}
