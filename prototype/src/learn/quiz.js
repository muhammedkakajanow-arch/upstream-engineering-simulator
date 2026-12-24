// ASSESS, the self-check quiz about the rig and the mud circulation.
// Structure and pure logic: no DOM, no three.js, no simulation values. All texts are in
// src/i18n/locales/<lang>/quiz.json, a question under `questions.<id>`.
//
// It is a self-check, not a certification (RESULT_NOTE). Content class C: conceptual questions
// without numbers, limits or procedures. 'reason' questions are marked as teaching situations.
//
// Question kinds:
//   choice  four options, one right                          { key } = index in the options text list
//   reason  teaching situation with four options, one right  { key }
//   order   put catalogue items in the right order           { items } in the right order
//   locate  tap the right equipment, no labels, no hints     { accept } catalogue ids
// `review` lists the catalogue ids worth reading again after a wrong answer.
//
// The state is a plain object changed in place, like the hotspot state. It holds ids only, and the
// views build every sentence when they are called, so a running quiz survives a language change.
import { HOTSPOTS } from './equipmentCatalogue.js';
import { OFFSHORE_HOTSPOTS } from './offshoreCatalogue.js';
import { SEA_QUESTIONS, SEA_TOPICS } from './offshoreLearning.js';
import { shuffle, shuffleApart } from './rng.js';
import { unspeakable } from './speakable.js';
import { bindText, onLang, t } from '../i18n/i18n.js';

export const TOPICS = bindText({}, 'quiz.topics', ['mud', 'cleaning', 'hoist', 'wellcontrol', 'power', 'crew']);

export const KINDS = ['choice', 'order', 'locate', 'reason'];

/** Live binding: importers always see the note in the current language. */
export let RESULT_NOTE = t('quiz.note');
onLang(() => { RESULT_NOTE = t('quiz.note'); });

export const QUESTIONS = [
  // --------------------------------------------------------------------------- choice
  { id: 'q-mud-purpose', kind: 'choice', topic: 'mud', review: ['hs-annulus', 'hs-bit'], key: 0 },
  { id: 'q-pump-purpose', kind: 'choice', topic: 'mud', review: ['hs-mud-pump-1'], key: 0 },
  { id: 'q-way-down', kind: 'choice', topic: 'mud', review: ['hs-drill-string', 'hs-annulus'], key: 0 },
  { id: 'q-way-up', kind: 'choice', topic: 'mud', review: ['hs-annulus', 'hs-flowline'], key: 0 },
  { id: 'q-shaker-top', kind: 'choice', topic: 'cleaning', review: ['hs-shaker', 'hs-cuttings'], key: 0 },
  { id: 'q-drawworks', kind: 'choice', topic: 'hoist', review: ['hs-drawworks', 'hs-crown-block'], key: 0 },
  { id: 'q-crown', kind: 'choice', topic: 'hoist', review: ['hs-crown-block'], key: 0 },
  { id: 'q-casing', kind: 'choice', topic: 'hoist', review: ['hs-casing', 'hs-wellhead'], key: 0 },
  { id: 'q-bop', kind: 'choice', topic: 'wellcontrol', review: ['hs-bop'], key: 0 },
  { id: 'q-gas-way', kind: 'choice', topic: 'wellcontrol', review: ['hs-gas-separator', 'hs-flare'], key: 0 },
  { id: 'q-derrickman', kind: 'choice', topic: 'crew', review: ['hs-racking-board'], key: 0 },
  { id: 'q-mud-engineer', kind: 'choice', topic: 'crew', review: ['hs-mixing-hopper', 'hs-chem-store'], key: 0 },
  // --------------------------------------------------------------------------- order
  { id: 'q-order-down', kind: 'order', topic: 'mud', review: ['hs-standpipe', 'hs-drill-string'], items: ['hs-mud-tanks', 'hs-mud-pump-1', 'hs-standpipe', 'hs-drill-string', 'hs-bit'] },
  { id: 'q-order-up', kind: 'order', topic: 'cleaning', review: ['hs-annulus', 'hs-flowline', 'hs-shaker'], items: ['hs-bit', 'hs-annulus', 'hs-flowline', 'hs-shaker', 'hs-mud-tanks'] },
  { id: 'q-order-gas', kind: 'order', topic: 'wellcontrol', review: ['hs-choke-manifold', 'hs-gas-separator'], items: ['hs-bop', 'hs-choke-manifold', 'hs-gas-separator', 'hs-flare'] },
  { id: 'q-order-power', kind: 'order', topic: 'power', review: ['hs-generators', 'hs-vfd-house'], items: ['hs-fuel-tank', 'hs-generators', 'hs-vfd-house', 'hs-mud-pump-1'] },
  // --------------------------------------------------------------------------- locate
  { id: 'q-find-shaker', kind: 'locate', topic: 'cleaning', review: ['hs-shaker'], accept: ['hs-shaker'] },
  { id: 'q-find-pump', kind: 'locate', topic: 'mud', review: ['hs-mud-pump-1'], accept: ['hs-mud-pump-1', 'hs-mud-pump-2'] },
  { id: 'q-find-bop', kind: 'locate', topic: 'wellcontrol', review: ['hs-bop'], accept: ['hs-bop'] },
  { id: 'q-find-drawworks', kind: 'locate', topic: 'hoist', review: ['hs-drawworks'], accept: ['hs-drawworks'] },
  { id: 'q-find-generators', kind: 'locate', topic: 'power', review: ['hs-generators'], accept: ['hs-generators'] },
  { id: 'q-find-cabin', kind: 'locate', topic: 'crew', review: ['hs-driller-cabin'], accept: ['hs-driller-cabin'] },
  // --------------------------------------------------------------------------- reason
  { id: 'q-less-returns', kind: 'reason', topic: 'mud', review: ['hs-annulus', 'hs-flowline'], key: 0 },
  { id: 'q-check-first', kind: 'reason', topic: 'mud', review: ['hs-mud-tanks', 'hs-flowline', 'hs-standpipe'], key: 0 },
  { id: 'q-more-returns', kind: 'reason', topic: 'wellcontrol', review: ['hs-flowline', 'hs-bop'], key: 0 },
  { id: 'q-weak-pump', kind: 'reason', topic: 'mud', review: ['hs-mud-pump-1', 'hs-standpipe'], key: 0 },
  { id: 'q-blocked-screens', kind: 'reason', topic: 'cleaning', review: ['hs-shaker', 'hs-cuttings'], key: 0 },
  { id: 'q-blackout', kind: 'reason', topic: 'power', review: ['hs-generators', 'hs-vfd-house', 'hs-fuel-tank'], key: 0 },
].map((q) => bindText(q, 'quiz.questions.' + q.id, q.key === undefined ? ['prompt', 'explain'] : ['prompt', 'options', 'explain']));

/** The questions of each environment; the ids of questions, topics and items are different everywhere. */
export const BANKS = { onshore: QUESTIONS, offshore: SEA_QUESTIONS };
const topicTitle = (id) => TOPICS[id] || SEA_TOPICS[id];

const BY_ID = new Map([...HOTSPOTS, ...OFFSHORE_HOTSPOTS].map((h) => [h.id, h]));
const hasOptions = (q) => q.kind === 'choice' || q.kind === 'reason';
const OPTION_IDS = ['o0', 'o1', 'o2', 'o3']; // by position in the options text list
const optionText = (q, id) => q.options[OPTION_IDS.indexOf(id)];

/** Checks the question bank in the current language; returns a list of problems (empty = valid). */
export function validateQuestions(bank = QUESTIONS, list = HOTSPOTS, topics = TOPICS) {
  const errors = [];
  const byId = new Map(list.map((h) => [h.id, h]));
  const seen = new Set();
  for (const q of bank) {
    const at = q.id || '(no id)';
    if (!/^s?q-[a-z-]+$/.test(q.id || '')) errors.push(at + ': bad id');
    if (seen.has(q.id)) errors.push(at + ': duplicate id');
    seen.add(q.id);
    if (!KINDS.includes(q.kind)) errors.push(at + ': unknown kind ' + q.kind);
    if (!Object.prototype.hasOwnProperty.call(topics, q.topic)) errors.push(at + ': unknown topic ' + q.topic);
    const texts = [['prompt', q.prompt], ['explain', q.explain], ...(q.options || []).map((o, i) => ['options[' + i + ']', o])];
    for (const [k, text] of texts) {
      if (typeof text !== 'string' || !text.trim()) errors.push(at + ': ' + k + ' is empty');
      else if (unspeakable(text)) errors.push(at + ': ' + k + ' cannot be shown and spoken as written');
    }
    if (!Array.isArray(q.review) || q.review.length === 0) errors.push(at + ': review is empty');
    for (const id of [...(q.review || []), ...(q.items || []), ...(q.accept || [])]) if (!byId.has(id)) errors.push(at + ': unknown item ' + id);
    if (hasOptions(q)) {
      const o = q.options || [];
      if (o.length !== 4) errors.push(at + ': needs four options');
      if (new Set(o.map((x) => String(x).toLowerCase())).size !== o.length) errors.push(at + ': options repeat');
      if (!Number.isInteger(q.key) || q.key < 0 || q.key >= o.length) errors.push(at + ': key is not an option');
    }
    if (q.kind === 'reason' && !String(q.prompt).startsWith(t('quiz.situation') + ' ')) errors.push(at + ': must be marked as a teaching situation');
    if (q.kind === 'order' && (!Array.isArray(q.items) || q.items.length < 3 || new Set(q.items).size !== q.items.length)) {
      errors.push(at + ': items must be three or more different ids');
    }
    if (q.kind === 'locate') {
      if (!Array.isArray(q.accept) || q.accept.length === 0) errors.push(at + ': accept is empty');
      else if (q.accept.some((id) => byId.get(id)?.underground || byId.get(id)?.wet)) errors.push(at + ': underground items cannot be tapped on the surface');
    }
  }
  return errors;
}

/** Picks n questions of one kind, taking topics that were used least so far. */
function pick(bank, kind, n, used, rng) {
  const pool = shuffle(bank.filter((q) => q.kind === kind), rng);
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

/**
 * New quiz: a balanced mix of kinds and topics, about half of it 'choice'. missing: installations that
 * are not there yet, so nothing can be pointed out on them.
 */
export function createQuiz({ rng = Math.random, count = 10, environment = 'onshore', missing = [] } = {}) {
  const bank = BANKS[environment].filter((q) => q.kind !== 'locate' || !missing.includes(BY_ID.get(q.accept[0]).station));
  const wanted = Number.isFinite(count) ? Math.floor(count) : 10;
  const n = Math.max(1, Math.min(wanted, bank.length));
  const have = (kind) => bank.filter((q) => q.kind === kind).length;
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
  const chosen = ['order', 'locate', 'reason', 'choice'].flatMap((kind) => pick(bank, kind, quota[kind], used, rng));
  return {
    questions: shuffle(chosen, rng).map((q) => prepare(q, rng)),
    index: 0,
    done: false,
  };
}

/** One question as asked: ids of the options or cards in shuffled order, the answer is still open. */
function prepare(q, rng) {
  const out = { q, answered: false, correct: false, given: null, options: null, cards: null };
  if (hasOptions(q)) out.options = shuffle(OPTION_IDS, rng);
  if (q.kind === 'order') out.cards = shuffleApart(q.items, rng);
  return out;
}

function isRight(q, given) {
  if (hasOptions(q)) return given === 'o' + q.key;
  if (q.kind === 'order') return Array.isArray(given) && given.length === q.items.length && q.items.every((id, i) => given[i] === id);
  return q.accept.includes(given);
}

/** Is this something the question can be answered with? (guards against stray taps) */
function isAnswer(cur, given) {
  if (cur.options) return cur.options.includes(given);
  if (cur.cards) return Array.isArray(given) && given.length === cur.cards.length && cur.cards.every((id) => given.includes(id));
  return BY_ID.has(given);
}

const feedback = (cur) => t(cur.correct ? 'quiz.right' : 'quiz.wrong', { explain: cur.q.explain });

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
  return { ok: true, correct: cur.correct, text: feedback(cur), solution: solution(cur.q) };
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
    progressText: t('quiz.progress', { n: state.index + 1, count }),
    question: {
      id: cur.q.id,
      kind: cur.q.kind,
      topic: cur.q.topic,
      topicTitle: topicTitle(cur.q.topic),
      station: cur.q.kind === 'locate' ? BY_ID.get(cur.q.accept[0]).station || null : null, // the installation on which it is asked
      prompt: cur.q.prompt,
      options: cur.options && cur.options.map((id) => ({ id, text: optionText(cur.q, id) })),
      cards: cur.cards && cur.cards.map((id) => ({ id, label: BY_ID.get(id).label, title: BY_ID.get(id).title })),
    },
    answered: cur.answered,
    correct: cur.answered ? cur.correct : null,
    given: cur.given,
    feedback: cur.answered ? feedback(cur) : '',
    solution: cur.answered ? solution(cur.q) : null,
    isLast: state.index === count - 1,
    note: RESULT_NOTE,
  };
}

/** Result by topic and the list of cards to read again. Unanswered questions count as not answered right. */
export function quizSummary(state) {
  const topics = new Map();
  const review = new Set();
  let correct = 0;
  for (const { q, correct: ok } of state.questions) {
    const row = topics.get(q.topic) || { topic: q.topic, title: topicTitle(q.topic), correct: 0, total: 0 };
    row.total += 1;
    if (ok) {
      row.correct += 1;
      correct += 1;
    } else q.review.forEach((id) => review.add(id));
    topics.set(q.topic, row);
  }
  const count = state.questions.length;
  const share = correct / count;
  return {
    correct,
    count,
    scoreText: t('quiz.score', { correct, count }),
    text: t(share === 1 ? 'quiz.result.all' : share >= 0.7 ? 'quiz.result.good' : 'quiz.result.low'),
    byTopic: [...Object.keys(TOPICS), ...Object.keys(SEA_TOPICS)].filter((k) => topics.has(k)).map((k) => topics.get(k)),
    review: [...review],
    note: RESULT_NOTE,
  };
}
