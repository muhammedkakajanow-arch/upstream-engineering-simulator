// Runs one lesson on one machine (ROADMAP 1e.5). Pure logic; the screen and the 3D scene are written
// on top of it and only read what it returns. ILLUSTRATIVE (Class C); the results are a self-check of
// the learner and no assessment of competence (that is Stage 5).
//
// ---- How to use it -----------------------------------------------------------------------------
//   import { moduleFor } from './index.js';
//   import { createTraining, act, advance, back, answer, handIn, tickTraining, trainingView, sceneOf } from './training.js';
//
//   const module = moduleFor('hs-mud-pump-1');                      // module.lessons: [{ id, mode }]
//   const t = createTraining(module, 'bringOnLine', { seed: 7 });    // same seed, same lesson
//   every 0.1 s of model time (FIXED_DT):   tickTraining(t);
//   a button with v.controls[i].actions[j]: act(t, action.cmd, action.arg);
//   the button Next (v.can.next):           advance(t);      Back (v.can.back): back(t);
//   an option of v.question:                answer(t, option.id);
//   the button Hand in (v.can.handIn):      handIn(t);
//   after any of them, and about ten times a second:         const v = trainingView(t);  draw(v);
//   every frame:                            const { moves, effects } = sceneOf(t);   ease the 3D parts to them
//   when v.result appears:                  progress.record(module.id, t.lesson, v.result);
//
// ---- What trainingView(t) returns ----------------------------------------------------------------
// All texts are ready sentences in the selected language, made at the moment of the call. t holds ids,
// keys and numbers only: a language change in the middle of a lesson needs nothing but a new view.
// {
//   module, lesson, mode, modeName,  ids; mode: 'learn' | 'guided' | 'practice' | 'assess'; modeName: text
//   phase,                           'run' | 'done'
//   time,                            seconds of model time in this lesson
//   title, intro, outro, note,       note: "Illustrative (Class C) ..." - keep it on the screen
//   task,                            assess and practice: what to do now; otherwise null
//   step,                            learn and guided: { id, index, count, title, text, part, hold }; null after the end
//                                    hold: { done, need } seconds while a state has to be kept, or null
//   steps: [{ id, title, state, why }],     state: 'done' | 'now' | 'todo'; why: what the step showed (when done)
//   learned: [{ id, title, text }],  guided: what the steps finished by the last action have shown
//   help,                            guided: one sentence, what is missing now; null when nothing is
//   hint: { level, part, control },  level 0: only `help`; 1: also point at the part; 2: also mark the control
//   focus,                           id of the part to look at (anchor of the 3D model) or null
//   focusOf,                         which of several machines of a kind that part belongs to ('A', 'B'), or null
//   feedback: { ok, kind, key, text },      answer to the last action, or null. kind: 'mistake' (it was carried out, or
//                                    refused, and is unwise here: text says why) | 'rejected'
//   comments: [{ id, time, key, text, warn }],   guided and practice: what the machine did, the newest first
//   discover: { found, count, items: [{ id, text, found }] },   practice: things to find out; otherwise null
//   controls: [{ id, kind, row (name beside short buttons), name, part, value, valueText, enabled, highlight, actions: [{ cmd, arg, label, active }] }],
//                                    kind: 'button' | 'toggle' | 'stepper' | 'lever' | 'select'. valueText: the present state in
//                                    words, show it beside the button (null: none). A toggle offers the one
//                                    action that makes sense now, a stepper two (less, more), a lever and a select one per
//                                    position (active: the present one). They are never dead: a refused action explains itself
//   readouts: [{ id, name, kind, value, unit, text, share, trend, before }],   kind: 'number' | 'word'
//                                    text: value with unit; share: 0..1 of the scale or null; trend: -1, 0, 1 or null;
//                                    before: text at the start of the lesson (diagnosis by comparison) or null
//   question: { kind, text, options: [{ id, name, picked }], open },       assess; kind 'one': a tap is final;
//                                    'many': taps switch the marks, handIn() is final. null without a question
//   verdict: { right, title, text }, result of the last answer, or null
//   round: { index, count },         lessons with several situations, otherwise null
//   can: { act, next, back, replay, handIn },
//   mistakes, refused,               numbers
//   result: { passed, stars, criteria: [{ id, name, ok, must, why }], repeat: [{ lesson, title }], note },   null until the end
//                                    stars: 0..3; null in learn and practice, which are not rated. A practice goes on after its
//                                    result (everything on the list was found); note: what the self-check does not mean
//   say: { id, text },               what a voice should read now; read again when id changes
//   machine,                         plain values of the instruments (module.machine.view)
//   scene: { moves, effects },       see `scene` of the module
// }
// Example, guided lesson of the mud pump after the first valve:
//   { module: 'mudPump', lesson: 'bringOnLine', mode: 'guided', phase: 'run', time: 4.2, title: 'Bring the pump on line',
//     step: { id: 'way', index: 1, count: 5, title: 'Give the mud a way out', text: '...', part: 'discharge_valve', hold: null },
//     help: 'The discharge line valve is closed. Open it.', hint: { level: 0, part: null, control: null },
//     controls: [{ id: 'suction', kind: 'toggle', name: 'Suction line valve', part: 'suction_valve', value: true, valueText: 'open',
//                  enabled: true, highlight: false, actions: [{ cmd: 'closeSuction', label: 'Close the suction line valve', active: false }] }, ...],
//     readouts: [{ id: 'psi', name: 'Discharge pressure', kind: 'number', value: 0, unit: 'psi', text: '0 psi', share: 0, trend: null, before: null }, ...],
//     scene: { moves: { suction_valve: 1, ... }, effects: { reliefFlow: 0, ... } }, ... }
//
// ---- A module (src/ops/modules/*.js) -------------------------------------------------------------
// { id, items, parts, machine (see machine.js), controls (hands: true: only for somebody who stands at the machine), readouts, effects(prev, next), rules, hints, scene(view), lessons, textFrom? }
//   effects   compares two views and returns the keys of notable changes; every accepted command causes one
//   rules     { cmd: (view, arg) => key or null }: unwise actions in the present state; the key is a text in `wrong`
//   hints     { helpKey: { cmd, arg, part } }: what to do about a help sentence; without cmd: wait
// Lessons: { id, mode, start: overrides or (rng) => overrides, warm: seconds, controls?: ids, ... } and
//   learn     steps: [{ id, part, demo: [[cmd, arg] | seconds | (view) => bool] }], pauses? (after a demonstration the machine stands still, however long somebody reads)
//   guided    steps: [{ id, part, goal(view, ctx), hold?, help(view, ctx) -> key, wrong?, mem?(view), why? }]
//   practice  discover: [effect keys]
//   assess    criteria: [{ id, must, repeat, test(ctx) }], question?, rounds?, need?(view), end?(view, ctx)
// Texts: `ops.<module id>` in src/i18n/locales; a key with a dot is a complete key of another namespace.
import { seededRng } from '../learn/rng.js';
import { getLang, has, langInfo, t as tr } from '../i18n/i18n.js';
import { FIXED_DT, createMachine, dispatch, restoreMachine, saveMachine, tick, viewOf } from './machine.js';

export const MODES = ['learn', 'guided', 'practice', 'assess'];
const DEMO_LIMIT = 90; // s: a demonstration that waits for a state goes on after this time
const KEEP_COMMENTS = 24;
const HINT_AFTER = [15, 30]; // s without progress before the hints get clearer
const seconds = (n) => Math.round(n * FIXED_DT * 10) / 10;

// ---------------------------------------------------------------------------------------- creation
/** byHand: the learner stands at the machine; controls that only exist there (hands: true) come along. */
export function createTraining(module, lessonId, { seed = 1, byHand = false } = {}) {
  const lesson = module.lessons.find((l) => l.id === lessonId);
  if (!lesson) throw new Error(`${module.id}: no lesson ${lessonId}`);
  const rng = seededRng(seed);
  const rounds = lesson.rounds ? lesson.rounds(rng) : null;
  const t = {
    module: module.id, lesson: lesson.id, mode: lesson.mode, seed, byHand, n: 0, phase: 'run',
    index: 0, hold: 0, idle: 0, helpKey: null, stepMistakes: 0, mem: null, solved: [], fresh: [],
    mistakes: 0, refused: 0, refusedKeys: {}, harm: {}, seen: {}, feedback: null, comments: [], commentId: 0, found: [],
    demo: null, saved: [], demoRejected: [],
    truth: null, answered: null, picked: [], rounds: rounds && rounds.map((r) => ({ id: r.id, state: r.state, right: null, picked: [] })), round: 0, shown: false,
    result: null, machine: null, view: null, start: null, stepView: null,
  };
  Object.defineProperty(t, 'def', { value: { module, lesson } });
  const start = rounds ? rounds[0].state : typeof lesson.start === 'function' ? lesson.start(rng) : lesson.start || {};
  setMachine(t, start);
  if (lesson.steps) beginStep(t);
  return t;
}

function setMachine(t, overrides) {
  const { module, lesson } = t.def;
  t.machine = createMachine(module.machine, overrides);
  for (let k = Math.round((lesson.warm || 0) / FIXED_DT); k > 0; k--) tick(t.machine);
  t.machine.n = 0;
  t.view = viewOf(t.machine);
  t.start = t.view;
  if (lesson.question && lesson.question.truth) t.truth = lesson.question.truth(t.machine.s);
}

function beginStep(t) {
  const step = t.def.lesson.steps[t.index];
  Object.assign(t, { hold: 0, idle: 0, helpKey: null, stepMistakes: 0, mem: step && step.mem ? step.mem(t.view) : null, stepView: t.view });
  if (!step || t.mode !== 'learn') return;
  t.saved[t.index] = saveMachine(t.machine);
  t.demo = step.demo && step.demo.length ? { at: 0, ticks: 0 } : null;
}

const guidedContext = (t) => ({ mem: t.mem, start: t.stepView, mistakes: t.stepMistakes });

// ----------------------------------------------------------------------------------------- actions
const reply = (t, ok, kind, key, group) => { t.feedback = { ok, kind, key, group }; return { ok, key, mistake: kind === 'mistake' }; };

/** Controls of this lesson. */
function lessonControls(t) {
  const { module, lesson } = t.def;
  return module.controls.filter((c) => (c.hands ? t.byHand : lesson.controls ? lesson.controls.includes(c.id) : !c.modes || c.modes.includes(t.mode)));
}
const commandsOf = (c) => [c.cmd, c.on, c.off, c.down, c.up].filter(Boolean);

/** One action of the learner. Returns { ok, key, mistake }; the sentence for it is feedback.text of the view. */
export function act(t, cmd, arg) {
  if (t.mode === 'learn') return reply(t, false, 'rejected', 'watchOnly', 'reject');
  if (t.phase === 'done' && t.mode === 'assess') return reply(t, false, 'rejected', 'finished', 'reject');
  if (!lessonControls(t).some((c) => commandsOf(c).includes(cmd))) return reply(t, false, 'rejected', 'notHere', 'reject');
  const wrong = unwise(t, cmd, arg);
  const r = dispatch(t.machine, cmd, arg);
  if (!r.ok) {
    t.refused += 1;
    t.refusedKeys[r.key] = (t.refusedKeys[r.key] || 0) + 1;
    if (wrong && t.mode === 'guided') countMistake(t);
    return reply(t, false, wrong && t.mode === 'guided' ? 'mistake' : 'rejected', r.key, 'reject');
  }
  t.fresh = [];
  if (wrong) {
    t.harm[wrong] = (t.harm[wrong] || 0) + 1;
    if (t.mode === 'guided') countMistake(t);
  }
  notice(t, viewOf(t.machine), Boolean(wrong));
  if (wrong && t.mode !== 'assess') return reply(t, true, 'mistake', wrong, 'wrong');
  t.feedback = null;
  return { ok: true, key: null, mistake: false };
}

function countMistake(t) { if (t.phase === 'run') { t.mistakes += 1; t.stepMistakes += 1; } }

/** Key of the rule that the action breaks in the present state, or null. Rules of the step come first. */
function unwise(t, cmd, arg) {
  const { module, lesson } = t.def;
  const step = t.mode === 'guided' && t.phase === 'run' ? lesson.steps[t.index] : null;
  for (const rules of [step && step.wrong, module.rules]) {
    const rule = rules && rules[cmd];
    const key = typeof rule === 'function' ? rule(t.view, arg, guidedContext(t)) : rule;
    if (key) return key;
  }
  return null;
}

/** Takes over a new view of the machine and records what has changed notably. */
function notice(t, next, warn = false) {
  const keys = t.def.module.effects(t.view, next);
  t.view = next;
  for (const key of keys) {
    t.seen[key] = (t.seen[key] || 0) + 1;
    if (t.mode === 'guided' || t.mode === 'practice') {
      t.comments.push({ id: ++t.commentId, n: t.n, key, ...(warn && { warn }) });
      if (t.comments.length > KEEP_COMMENTS) t.comments.shift();
    }
    const list = t.def.lesson.discover;
    if (list && list.includes(key) && !t.found.includes(key)) {
      t.found.push(key);
      if (t.found.length === list.length) t.result = { passed: true, stars: null, criteria: [], repeat: [] };
    }
  }
}

/** Learn: the next step (a running demonstration is brought to its end first). Situations: the next one. */
export function advance(t) {
  if (t.mode === 'assess' && t.shown) return nextRound(t);
  if (t.mode !== 'learn') return reply(t, false, 'rejected', t.mode === 'guided' ? 'doIt' : 'notHere', 'reject');
  if (t.phase === 'done') return reply(t, false, 'rejected', 'finished', 'reject');
  while (t.demo) { runDemo(t); step(t); }
  t.solved.push(t.def.lesson.steps[t.index].id);
  t.index += 1;
  t.feedback = null;
  if (t.index >= t.def.lesson.steps.length) finish(t, { passed: true, stars: null, criteria: [], repeat: [] });
  else beginStep(t);
  return { ok: true, key: null };
}

/** Learn: one step back, with the machine as it was at the beginning of that step. */
export function back(t) {
  if (t.mode !== 'learn' || t.index === 0) return reply(t, false, 'rejected', 'notHere', 'reject');
  t.index -= 1;
  t.solved.pop();
  t.phase = 'run';
  t.result = null;
  return replay(t);
}

/** Learn: the demonstration of this step again. */
export function replay(t) {
  if (t.mode !== 'learn' || t.phase === 'done') return reply(t, false, 'rejected', 'notHere', 'reject');
  restoreMachine(t.machine, t.saved[t.index]);
  t.view = viewOf(t.machine);
  t.feedback = null;
  beginStep(t);
  return { ok: true, key: null };
}

/** Names a cause (final) or switches the mark of an option (question of the kind 'many'). */
export function answer(t, id) {
  const q = t.def.lesson.question;
  if (!q || t.phase === 'done' || !q.options.includes(id)) return reply(t, false, 'rejected', 'notHere', 'reject');
  if (q.kind === 'many') {
    if (t.shown) return reply(t, false, 'rejected', 'answered', 'reject');
    t.picked = t.picked.includes(id) ? t.picked.filter((x) => x !== id) : [...t.picked, id];
    t.feedback = null;
    return { ok: true, key: null };
  }
  if (t.answered) return reply(t, false, 'rejected', 'answered', 'reject');
  t.answered = { id, right: id === t.truth, ready: q.ready ? q.ready(t.machine.s) : true, n: t.n };
  t.feedback = null;
  return { ok: true, key: null };
}

/** The learner is ready: the situation or the whole task is evaluated. */
export function handIn(t) {
  const { lesson, module } = t.def;
  if (t.mode !== 'assess' || t.shown) return reply(t, false, 'rejected', 'notHere', 'reject');
  if (t.phase === 'done') return reply(t, false, 'rejected', 'finished', 'reject');
  if (t.rounds) {
    const r = t.rounds[t.round];
    const right = lesson.question.rightSet(t.machine.s);
    r.picked = [...t.picked].sort();
    r.right = r.picked.length === right.length && right.every((x) => r.picked.includes(x));
    t.shown = true; // now the model shows what fits
    for (const cmd of module.showAnswer ? module.showAnswer(right) : []) dispatch(t.machine, cmd);
    t.feedback = null;
    return { ok: true, key: null };
  }
  if (lesson.question && !t.answered) return reply(t, false, 'rejected', 'nameFirst', 'reject');
  evaluate(t);
  return { ok: true, key: null };
}

function nextRound(t) {
  t.round += 1;
  t.shown = false;
  t.picked = [];
  t.feedback = null;
  if (t.round >= t.rounds.length) { t.round = t.rounds.length - 1; evaluate(t); } // the end condition: every situation is answered
  else setMachine(t, t.rounds[t.round].state);
  return { ok: true, key: null };
}

/** What the criteria of an assessment can look at. */
export function assessContext(t) {
  const total = (o) => Object.values(o).reduce((a, b) => a + b, 0);
  const aside = t.def.module.controls.filter((c) => c.hands).flatMap(commandsOf); // a flap in front of a button is no action of its own
  return {
    view: t.view, start: t.start, state: t.machine.s, log: t.machine.log, seconds: seconds(t.n),
    seen: (...keys) => keys.some((k) => t.seen[k]),
    harm: (key) => (key ? t.harm[key] || 0 : total(t.harm)),
    refused: (key) => (key ? t.refusedKeys[key] || 0 : t.refused),
    accepted: t.machine.log.filter((e) => e.ok && !aside.includes(e.cmd)).length,
    need: t.def.lesson.need ? t.def.lesson.need(t.start) : 0,
    truth: t.truth, answered: t.answered, rounds: t.rounds,
  };
}

function evaluate(t) {
  const ctx = assessContext(t);
  const criteria = t.def.lesson.criteria.map((c) => ({ id: c.id, must: c.must !== false, ok: Boolean(c.test(ctx)) }));
  const passed = criteria.every((c) => c.ok || !c.must);
  const missed = criteria.filter((c) => !c.ok).length;
  const failed = criteria.filter((c) => !c.ok).map((c) => t.def.lesson.criteria.find((x) => x.id === c.id).repeat);
  finish(t, { passed, stars: passed ? Math.max(1, 3 - missed) : 0, criteria, repeat: [...new Set(failed.filter(Boolean))] });
}

function finish(t, result) { t.phase = 'done'; t.result = result; t.demo = null; }

// -------------------------------------------------------------------------------------------- time
function step(t) { tick(t.machine); t.n += 1; notice(t, viewOf(t.machine)); }

function runDemo(t) {
  const list = t.def.lesson.steps[t.index].demo;
  for (; t.demo && t.demo.at < list.length; t.demo.at++, t.demo.ticks = 0) {
    const d = list[t.demo.at];
    if (Array.isArray(d)) {
      const r = dispatch(t.machine, d[0], d[1]);
      if (!r.ok) t.demoRejected.push([t.index, d[0], r.key]); // an error of the author; the tests expect none
      notice(t, viewOf(t.machine));
    } else {
      const over = t.demo.ticks * FIXED_DT >= DEMO_LIMIT;
      if (!over && !(typeof d === 'number' ? t.demo.ticks * FIXED_DT >= d - 1e-9 : d(t.view))) { t.demo.ticks += 1; return; }
    }
  }
  t.demo = null;
}

/** One fixed step of the machine and of the lesson. Call it FIXED_DT seconds of model time apart. */
export function tickTraining(t) {
  if (t.mode === 'learn' && t.def.lesson.pauses && !t.demo) return t;
  if (t.demo) runDemo(t);
  step(t);
  if (t.phase === 'done') return t;
  const { lesson } = t.def;
  if (t.mode === 'guided') watchStep(t, lesson);
  else if (t.mode === 'assess' && lesson.end && lesson.end(t.view, assessContext(t))) evaluate(t);
  return t;
}

function watchStep(t, lesson) {
  const s = lesson.steps[t.index];
  const ctx = guidedContext(t);
  if (s.goal(t.view, ctx)) {
    t.hold += FIXED_DT;
    Object.assign(t, { helpKey: null, idle: 0 });
    if (t.hold + 1e-9 < (s.hold || 0)) return;
    t.solved.push(s.id);
    t.fresh.push(s.id);
    t.index += 1;
    if (t.index >= lesson.steps.length) finish(t, { passed: true, stars: t.mistakes === 0 ? 3 : t.mistakes <= 2 ? 2 : 1, criteria: [], repeat: [] });
    beginStep(t); // at once: an action right after the change must count
    return;
  }
  t.hold = 0;
  const key = s.help(t.view, ctx) || null;
  t.idle = key === t.helpKey ? t.idle + FIXED_DT : 0;
  t.helpKey = key;
}

// -------------------------------------------------------------------------------------------- views
/** Key of a text of the module, of a module it borrows from, or of the common part. */
const keys = new Map(); // both languages have the same keys, so the place of a text is looked up once
function keyFor(module, key) {
  const id = module.id + ':' + key;
  if (!keys.has(id)) {
    const place = [module.id, ...(module.textFrom || []), 'common'].find((x) => has(`ops.${x}.${key}`));
    keys.set(id, `ops.${place || module.id}.${key}`);
  }
  return keys.get(id);
}
const absolute = (group, key) => (group === 'help' && key.includes('.') ? key : null);
const text = (t, group, key) => tr(absolute(group, key) || keyFor(t.def.module, group + '.' + key));
/** What a command of a module is called on its button. */
export const partName = (module, id) => tr(keyFor(module, `parts.${id}.name`));
export const commandName = (module, cmd) => tr(keyFor(module, 'controls.' + cmd));
const optional = (module, key) => { const k = keyFor(module, key); return has(k) ? tr(k) : null; };
const lessonKey = (t, rest) => `ops.${t.module}.lessons.${t.lesson}.${rest}`;
const lessonText = (t, rest) => { const k = lessonKey(t, rest); return has(k) ? tr(k) : null; };

function stepText(t, s, field) {
  if (s.textKey) return has(s.textKey + '.' + field) ? tr(s.textKey + '.' + field) : null;
  return lessonText(t, `steps.${s.id}.${field}`);
}

const formats = new Map(); // making a formatter is slow, and the view is built ten times a second
function number(v, digits) {
  const id = getLang() + digits;
  if (!formats.has(id)) formats.set(id, new Intl.NumberFormat(langInfo(getLang()).bcp47, { useGrouping: false, minimumFractionDigits: digits, maximumFractionDigits: digits }));
  return formats.get(id).format(v);
}

function readoutText(module, r, value) {
  if (r.words) return tr(keyFor(module, `states.${r.words}.${value}`));
  const unit = optional(module, `readouts.${r.id}.unit`);
  return number(value, r.digits || 0) + (unit ? '\u00a0' + unit : '');
}

function readoutsView(t) {
  const { module, lesson } = t.def;
  return module.readouts.filter((r) => !lesson.readouts || lesson.readouts.includes(r.id)).map((r) => {
    const value = t.view[r.field || r.id];
    return {
      id: r.id, of: r.of || null, name: tr(keyFor(module, `readouts.${r.id}.name`)), kind: r.words ? 'word' : 'number', value,
      unit: r.words ? null : optional(module, `readouts.${r.id}.unit`), text: readoutText(module, r, value),
      share: r.max ? Math.min(1, Math.max(0, value / r.max)) : null, trend: r.trend ? t.view[r.trend] : null,
      before: lesson.compare ? readoutText(module, r, t.start[r.field || r.id]) : null,
    };
  });
}

function controlsView(t, hint) {
  const { module } = t.def;
  const label = (cmd) => tr(keyFor(module, 'controls.' + cmd));
  const enabled = t.mode !== 'learn' && !(t.mode === 'assess' && t.phase === 'done');
  return lessonControls(t).map((c) => {
    const value = c.field ? t.view[c.field] : null;
    const option = (key) => tr(keyFor(module, `options.${c.id}.${key}`));
    let actions = [], valueText = null;
    const word = (x) => tr(keyFor(module, `states.${c.words}.${typeof x === 'boolean' ? (x ? 'on' : 'off') : x}`));
    if (c.kind === 'button') {
      actions = [{ cmd: c.cmd, label: label(c.cmd), active: false }];
      if (c.field) valueText = word(value);
    }
    else if (c.kind === 'toggle') {
      const cmd = value ? c.off : c.on;
      actions = [{ cmd, label: label(cmd), active: false }];
      valueText = word(Boolean(value));
    } else if (c.kind === 'stepper') {
      actions = [c.down, c.up].map((cmd) => ({ cmd, label: label(cmd), active: false }));
      const r = c.readout && module.readouts.find((x) => x.id === c.readout);
      valueText = c.words ? word(value) : readoutText(module, r || { id: c.id }, value);
    } else {
      actions = c.positions.map((p) => ({ cmd: c.cmd, arg: p.arg, label: option(p.id), active: p.arg === value }));
      const now = c.positions.find((p) => p.arg === value);
      valueText = now ? option(now.id) : null;
    }
    return { id: c.id, kind: c.kind, once: Boolean(c.once), row: Boolean(c.row), tight: Boolean(c.tight), dot: c.dot ? c.dot(t.view) : null, name: tr(keyFor(module, 'names.' + c.id)), part: c.part || null, of: c.of || null, value, valueText, enabled, highlight: hint.control === c.id, actions };
  });
}

function hintView(t, key) {
  const h = key && t.def.module.hints[key];
  if (!h || !h.cmd) return { level: 0, part: null, control: null };
  const level = Math.min(2, Math.max(t.stepMistakes, t.idle >= HINT_AFTER[1] ? 2 : t.idle >= HINT_AFTER[0] ? 1 : 0));
  const control = lessonControls(t).find((c) => commandsOf(c).includes(h.cmd));
  return { level, part: level >= 1 ? h.part || (control && control.part) || null : null, control: level >= 2 && control ? control.id : null };
}
/** Which of several machines of a kind the help is about: 'A', 'B' or undefined. */
const hintOf = (t, key) => { const h = key && t.def.module.hints[key], c = h && h.cmd && t.def.module.controls.find((x) => commandsOf(x).includes(h.cmd)); return c ? c.of : undefined; };

function resultView(t) {
  if (!t.result) return null;
  const { module } = t.def;
  return {
    passed: t.result.passed, stars: t.result.stars,
    criteria: t.result.criteria.map((c) => ({ ...c, name: tr(keyFor(module, `criteria.${c.id}.name`)), why: tr(keyFor(module, `criteria.${c.id}.why`)) })),
    repeat: t.result.repeat.map((id) => ({ lesson: id, title: tr(`ops.${module.id}.lessons.${id}.title`) })),
    note: t.mode === 'assess' ? tr('ops.common.selfCheck') : null,
  };
}

function questionView(t) {
  const q = t.def.lesson.question;
  if (!q) return null;
  const open = t.phase === 'run' && !t.answered && !t.shown;
  return {
    kind: q.kind || 'one', text: lessonText(t, 'question'), open,
    options: q.options.map((id) => ({ id, name: text(t, 'faults', id + '.name'), picked: q.kind === 'many' ? t.picked.includes(id) : Boolean(t.answered && t.answered.id === id) })),
  };
}

function verdictView(t) {
  if (t.rounds) {
    if (!t.shown) return null;
    const r = t.rounds[t.round];
    return { right: r.right, title: tr(`ops.common.verdict.${r.right ? 'right' : 'wrong'}`), text: text(t, 'rounds', r.id + '.why') };
  }
  if (!t.answered) return null;
  return { right: t.answered.right, title: tr(`ops.common.verdict.${t.answered.right ? 'right' : 'cause'}`, { name: text(t, 'faults', t.truth + '.name') }), text: text(t, 'faults', t.truth + '.explain') };
}

/** Positions and effects for the 3D model: { moves, effects }. Values change in fixed steps; ease the parts to them. */
export const sceneOf = (t) => t.def.module.scene(t.view);

export function trainingView(t) {
  const { module, lesson } = t.def;
  const steps = lesson.steps || [];
  const now = t.phase === 'run' ? steps[t.index] : null;
  const guided = t.mode === 'guided';
  const reached = guided && now ? now.goal(t.view, guidedContext(t)) : false;
  const helpKey = guided && now && !reached ? now.help(t.view, guidedContext(t)) || null : null;
  const hint = hintView(t, helpKey);
  const title = lessonText(t, 'title');
  const result = resultView(t);
  const verdict = verdictView(t);
  let task = null;
  if (t.mode === 'practice') task = lessonText(t, 'intro');
  else if (t.mode === 'assess' && t.phase === 'run') task = t.rounds ? text(t, 'rounds', t.rounds[t.round].id + '.text') : lessonText(t, t.answered ? 'after' : 'task') || lessonText(t, 'task');
  const step = now ? { id: now.id, index: t.index, count: steps.length, title: stepText(t, now, 'title'), text: stepText(t, now, 'text'), part: now.part || null, of: now.of || null, hold: now.hold ? { done: Math.min(now.hold, seconds(t.hold / FIXED_DT)), need: now.hold } : null } : null;
  let say = { id: 'task', text: task };
  if (step) say = { id: 'step:' + step.id, text: step.text };
  else if (t.phase === 'done' || (t.mode === 'practice' && t.result)) say = { id: 'end', text: t.mode === 'assess' ? tr(`ops.common.${t.result.passed ? 'passed' : 'failed'}`) : lessonText(t, 'outro') };
  else if (verdict) say = { id: 'verdict:' + t.round, text: verdict.text };
  else if (t.rounds) say.id = 'round:' + t.round;
  return {
    module: t.module, lesson: t.lesson, mode: t.mode, modeName: tr('ops.common.modes.' + t.mode), phase: t.phase, time: seconds(t.n),
    title, intro: lessonText(t, 'intro'), outro: lessonText(t, 'outro'), note: tr(keyFor(module, 'note')), task,
    step,
    steps: steps.map((s, i) => ({ id: s.id, title: stepText(t, s, 'title'), state: i < t.index || t.phase === 'done' ? 'done' : i === t.index ? 'now' : 'todo', why: i < t.index ? stepText(t, s, 'why') : null })),
    learned: t.fresh.map((id) => { const s = steps.find((x) => x.id === id); return { id, title: stepText(t, s, 'title'), text: stepText(t, s, 'why') }; }),
    help: helpKey ? text(t, 'help', helpKey) : reached && now.hold ? tr('ops.common.holding') : null, hint,
    focus: hint.part || (now && now.part) || null, focusOf: (hint.part && hintOf(t, helpKey)) || (now && now.of) || null,
    feedback: t.feedback ? { ok: t.feedback.ok, kind: t.feedback.kind, key: t.feedback.key, text: text(t, t.feedback.group, t.feedback.key) } : null,
    comments: [...t.comments].reverse().map((c) => ({ id: c.id, time: seconds(c.n), key: c.key, text: text(t, 'effects', c.key), warn: Boolean(c.warn) })),
    discover: lesson.discover ? { found: t.found.length, count: lesson.discover.length, items: lesson.discover.map((id) => ({ id, text: text(t, 'discover', id), found: t.found.includes(id) })) } : null,
    controls: controlsView(t, hint), readouts: readoutsView(t),
    question: questionView(t), verdict, round: t.rounds ? { index: t.round, count: t.rounds.length } : null,
    can: {
      act: t.mode !== 'learn' && !(t.mode === 'assess' && t.phase === 'done') && lessonControls(t).length > 0,
      next: (t.mode === 'learn' && t.phase === 'run') || (t.shown && t.phase === 'run'), back: t.mode === 'learn' && t.index > 0, replay: t.mode === 'learn' && t.phase === 'run' && Boolean(now && now.demo && now.demo.length),
      handIn: t.mode === 'assess' && t.phase === 'run' && !t.shown && Boolean(t.rounds || !lesson.question || t.answered),
    },
    mistakes: t.mistakes, refused: t.refused, result, say,
    machine: { ...t.view }, scene: sceneOf(t),
  };
}
