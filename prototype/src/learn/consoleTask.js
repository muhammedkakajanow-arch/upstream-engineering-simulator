// A short practice at the console of the driller's cabin (ROADMAP 1d.7). Pure logic:
// it watches snapshots of the illustrative circulation model and never changes the model. The
// learner's buttons go through the normal command path.
// ILLUSTRATIVE (Class C): general cause and effect, not an operating procedure.
// Texts: src/i18n/locales/<lang>/console.json. The state holds ids and numbers only, and
// consoleView() builds the sentences, so a running exercise survives a language change.
import { bindText, onLang, t } from '../i18n/i18n.js';

/** Live binding: importers always see the note in the current language. */
export let CONSOLE_NOTE = t('console.note');
onLang(() => { CONSOLE_NOTE = t('console.note'); });
const NEAR = 0.03; // two flows count as equal within this share of the larger one (illustrative)

const running = (m) => m.pumpOn && Math.abs(m.spm - m.targetSpm) < 0.5;
const settled = (m) => running(m) && m.flowInGpm > 0 && Math.abs(m.flowOutGpm - m.flowInGpm) <= NEAR * m.flowInGpm;

/**
 * done(m, mem): step finished; help(m, mem): what is missing now, as a key of `console.help`, or
 * null. mem is set when a step starts. title, text and why are live texts.
 */
export const CONSOLE_STEPS = [
  {
    id: 'steady',
    help: (m, mem) => (!m.pumpOn ? 'pumpsOff' : m.targetSpm === 0 ? 'zeroRate' : m.targetSpm > mem.room ? 'noRoom' : null),
    done: (m, mem) => settled(m) && m.targetSpm <= mem.room,
  },
  {
    id: 'raise',
    help: (m, mem) => (!m.pumpOn ? 'pumpsOff' : m.targetSpm < mem.need ? 'raiseMore' : 'speedingUp'),
    done: (m, mem) => running(m) && m.targetSpm >= mem.need,
  },
  {
    id: 'lag',
    help: (m) => (!m.pumpOn ? 'pumpsOff' : m.targetSpm === 0 ? 'zeroRate' : null),
    done: settled,
  },
  {
    id: 'stop',
    help: (m) => (m.pumpOn ? 'pumpsOn' : 'slowingDown'),
    done: (m) => !m.pumpOn && m.spm === 0,
  },
  {
    id: 'drain',
    help: (m) => (m.pumpOn ? 'pumpsOnAgain' : null),
    done: (m, mem) => !m.pumpOn && m.spm === 0 && m.flowOutGpm <= NEAR * mem.max,
  },
].map((s) => bindText(s, 'console.steps.' + s.id, ['title', 'text', 'why']));

export function createConsoleTask(spmMax, spmStep, maxFlow) {
  return { index: 0, mem: null, spmMax, spmStep, maxFlow, solved: [], done: false };
}

// need: two steps up from where the step began; room: highest setting that leaves two steps.
// Also used by the cabin module of src/ops, which runs the same steps.
export const beginConsoleStep = (task, m) => ({ need: Math.min(task.spmMax, m.targetSpm + 2 * task.spmStep), room: task.spmMax - 2 * task.spmStep, max: task.maxFlow });

/** Feed every snapshot. Returns the finished step once, otherwise null. */
export function watchConsole(task, m) {
  if (task.done) return null;
  const step = CONSOLE_STEPS[task.index];
  if (!task.mem) task.mem = beginConsoleStep(task, m);
  if (!step.done(m, task.mem)) return null;
  task.solved.push(step.id);
  task.index += 1;
  task.done = task.index >= CONSOLE_STEPS.length;
  task.mem = beginConsoleStep(task, m); // at once: a button pressed right after the change must count
  return step;
}

export function consoleView(task, m) {
  const step = task.done ? null : CONSOLE_STEPS[task.index];
  const last = task.solved.length ? CONSOLE_STEPS[task.solved.length - 1] : null;
  const count = CONSOLE_STEPS.length;
  const help = step && task.mem ? step.help(m, task.mem) : null;
  return {
    done: task.done, index: task.index, count, step,
    help: help ? t('console.help.' + help) : null,
    learned: last ? last.why : null,
    progressText: task.done ? t('console.done') : t('console.progress', { n: task.index + 1, count }),
  };
}
