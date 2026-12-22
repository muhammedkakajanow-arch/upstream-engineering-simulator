// «За пультом»: a short practice at the console of the driller's cabin (ROADMAP 1d.7). Pure logic:
// it watches snapshots of the illustrative circulation model and never changes the model. The
// learner's buttons go through the normal command path.
// ILLUSTRATIVE (Class C): general cause and effect, not an operating procedure.

export const CONSOLE_NOTE = 'Это упражнение на учебной модели (класс C), а не порядок работы на настоящей буровой.';
const NEAR = 0.03; // two flows count as equal within this share of the larger one (illustrative)

const running = (m) => m.pumpOn && Math.abs(m.spm - m.targetSpm) < 0.5;
const settled = (m) => running(m) && m.flowInGpm > 0 && Math.abs(m.flowOutGpm - m.flowInGpm) <= NEAR * m.flowInGpm;
const NEED_PUMPS = 'Насосы остановлены. Запустите их, чтобы продолжить.';
const NEED_RATE = 'Задан нулевой ход. Прибавьте ход насоса.';

/** done(m, mem): step finished; help(m, mem): what is missing now, or null. mem is set when a step starts. */
export const CONSOLE_STEPS = [
  {
    id: 'steady', title: 'Дождитесь ровной работы',
    text: 'Посмотрите на правый экран. Голубая линия — подача насосов, оранжевая — возврат из скважины. Дождитесь, пока они сойдутся.',
    why: 'Когда линии совпадают, из скважины выходит столько же раствора, сколько в неё закачивают.',
    help: (m, mem) => (!m.pumpOn ? NEED_PUMPS : m.targetSpm === 0 ? NEED_RATE : m.targetSpm > mem.room ? 'Ход уже почти наибольший. Убавьте его: дальше его нужно будет прибавлять.' : null),
    done: (m, mem) => settled(m) && m.targetSpm <= mem.room,
  },
  {
    id: 'raise', title: 'Прибавьте ход насоса',
    text: 'Нажмите «+» два раза и смотрите на левый экран: сначала растёт ход, за ним давление на стояке.',
    why: 'Чем больше раствора идёт по тем же трубам, тем больше сопротивление. Поэтому давление растёт быстрее, чем подача.',
    help: (m, mem) => (!m.pumpOn ? NEED_PUMPS : m.targetSpm < mem.need ? 'Прибавьте ещё.' : 'Насос набирает ход…'),
    done: (m, mem) => running(m) && m.targetSpm >= mem.need,
  },
  {
    id: 'lag', title: 'Найдите запаздывание',
    text: 'Подача уже выросла, а возврат отстаёт. Дождитесь, пока оранжевая линия догонит голубую.',
    why: 'Возврат отвечает не сразу. Пока он отстаёт, раствора в ёмкости немного меньше. Это обычная картина после изменения хода, а не поломка.',
    help: (m) => (!m.pumpOn ? NEED_PUMPS : m.targetSpm === 0 ? NEED_RATE : null),
    done: settled,
  },
  {
    id: 'stop', title: 'Остановите насосы',
    text: 'Нажмите «Остановить насосы» и смотрите, что исчезнет первым: давление или возврат.',
    why: 'Насосы остановились, и давление пропало вместе с подачей. А раствор из скважины ещё идёт.',
    help: (m) => (m.pumpOn ? 'Насосы ещё работают.' : 'Насосы сбавляют ход…'),
    done: (m) => !m.pumpOn && m.spm === 0,
  },
  {
    id: 'drain', title: 'Дождитесь, пока возврат стихнет',
    text: 'Насосы стоят. Следите за оранжевой линией: она опускается постепенно.',
    why: 'Возврат после остановки должен затихать. В этой модели он затихает всегда. На настоящей буровой возврат, который не прекращается, — повод сразу насторожиться.',
    help: (m) => (m.pumpOn ? 'Насосы снова работают. Остановите их, чтобы увидеть, как стихает возврат.' : null),
    done: (m, mem) => !m.pumpOn && m.spm === 0 && m.flowOutGpm <= NEAR * mem.max,
  },
];

export function createConsoleTask(spmMax, spmStep, maxFlow) {
  return { index: 0, mem: null, spmMax, spmStep, maxFlow, solved: [], done: false };
}

// need: two steps up from where the step began; room: highest setting that leaves two steps
const begin = (task, m) => ({ need: Math.min(task.spmMax, m.targetSpm + 2 * task.spmStep), room: task.spmMax - 2 * task.spmStep, max: task.maxFlow });

/** Feed every snapshot. Returns the finished step once, otherwise null. */
export function watchConsole(task, m) {
  if (task.done) return null;
  const step = CONSOLE_STEPS[task.index];
  if (!task.mem) task.mem = begin(task, m);
  if (!step.done(m, task.mem)) return null;
  task.solved.push(step.id);
  task.index += 1;
  task.done = task.index >= CONSOLE_STEPS.length;
  task.mem = begin(task, m); // at once: a button pressed right after the change must count
  return step;
}

export function consoleView(task, m) {
  const step = task.done ? null : CONSOLE_STEPS[task.index];
  const last = task.solved.length ? CONSOLE_STEPS[task.solved.length - 1] : null;
  const count = CONSOLE_STEPS.length;
  return {
    done: task.done, index: task.index, count, step,
    help: step && task.mem ? step.help(m, task.mem) : null,
    learned: last ? last.why : null,
    progressText: task.done ? 'Готово' : `Шаг ${task.index + 1} из ${count}`,
  };
}
