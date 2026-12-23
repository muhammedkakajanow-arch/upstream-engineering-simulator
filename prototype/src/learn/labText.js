// Texts of the driller's panel: guided lab, Free Play and the event log. The simulation in src/sim
// returns ids, keys and numbers and knows no language; the sentences are made here, in the current
// language, each time a function is called. Texts: src/i18n/locales/<lang>/lab.json.
// Presentation only: nothing here reads the clock or changes a model or a session.
import { STEPS } from '../sim/flowLab.js';
import { t } from '../i18n/i18n.js';

const TEXTS = ['title', 'instruction', 'explanation'];
const textsAt = (base) => Object.fromEntries(TEXTS.map((f) => [f, t(base + '.' + f)]));
const NO_TEXTS = { title: '', instruction: '', explanation: '' };

/** Sentence for a feedback object ({ ok, key, params? }) or an event ({ t, key, params? }); '' for none. */
export const labText = (entry) => (entry ? t('lab.' + entry.key, entry.params) : '');

/** Steps of the guided lab with their texts: [{ id, title, instruction, explanation }]. */
export const labSteps = () => STEPS.map(({ id }) => ({ id, ...textsAt('lab.steps.' + id) }));

/** The button under the instruction of the current step: { act, label, waiting }, or null. */
export function labAction(v) {
  if (v.phase !== 'active') return null;
  if (v.stepId === 'baseline') return { act: 'confirm', label: t('lab.button.confirm'), waiting: false };
  if (v.stepId !== 'rampUp' && v.stepId !== 'stop') return null;
  if (v.ready) return { act: 'continue', label: t('lab.button.continue'), waiting: false };
  const wait = v.stepId === 'rampUp' ? 'returnsRise' : v.model.pumpOn ? 'stopPump' : 'returnsDecay';
  return { act: 'continue', label: t('lab.waiting.' + wait), waiting: true };
}

/**
 * A view of the simulation with its texts added. v: view() of flowLab.js, viewFreePlay() of
 * freePlay.js, or an object with phase 'home'. Everything in v is kept; added or completed are
 *   heading                          line above the instruction, for example with the step number
 *   title, instruction, explanation  '' where the phase has none
 *   feedback.text                    sentence for the last input (feedback stays null without one)
 *   action                           see labAction()
 */
export function labView(v) {
  const base = v.phase === 'active' ? 'lab.steps.' + v.stepId : v.phase === 'freePlay' ? 'lab.freePlay' : null;
  const texts = base ? textsAt(base) : NO_TEXTS;
  let heading = texts.title;
  if (v.phase === 'active') heading = t('lab.heading.step', { n: v.stepNumber, count: v.stepCount, title: texts.title });
  else if (!base) heading = t('lab.heading.' + v.phase);
  return { ...v, ...texts, heading, feedback: v.feedback ? { ...v.feedback, text: labText(v.feedback) } : null, action: labAction(v) };
}

/** The last events as ready lines, the newest first. */
export const labLog = (events, count = 4) => events.slice(-count).reverse().map((e) => t('lab.logLine', { time: e.t, text: labText(e) }));

const SUMMARY = [
  ['targetSpm', 'spm'], ['steadyFlowGpm', 'gpm'], ['rampToTargetSec', 'sec'], ['returnsCatchUpSec', 'sec'], ['returnsLagBehindPumpSec', 'sec'],
  ['pumpStopSec', 'sec'], ['returnsDecaySec', 'sec'], ['pitDipBbl', 'bbl'], ['rejectedInputs', null],
];
/** Rows of the completion table for view().summary: [[name, value with unit]]; [] before the end. */
export const labSummary = (s) => (s ? SUMMARY.map(([k, unit]) => [t('lab.summary.' + k), !Number.isFinite(s[k]) ? '—' : unit ? t('lab.unit.' + unit, { v: s[k] }) : String(s[k])]) : []);
