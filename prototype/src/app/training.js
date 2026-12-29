// Working with the equipment (ROADMAP 1e.5): the screen of the training lessons in src/ops. The
// lesson logic decides everything; this module shows `trainingView()`, sends the learner's actions to
// it and hands `sceneOf()` to the 3D machines. Controls are updated in place, so that a button never
// disappears under the finger. ILLUSTRATIVE (Class C); results are a self-check.
import { h, icon } from '../ui/dom.js';
import { has, t } from '../i18n/i18n.js';
import { modulesOf, moduleById, moduleFor, moduleView } from '../ops/index.js';
import { getEnvironment } from '../core/environments.js';
import { act, advance, answer, back, createTraining, handIn, replay, sceneOf, tickTraining, trainingView } from '../ops/training.js';
import { createProgress } from '../ops/progress.js';
import { OPS_VIEWS } from '../scene/opsBinding.js';
import { createJackupSide } from '../ui/jackupSide.js';
import { createStackSide } from '../ui/stackSide.js';
import { createManifoldSide } from '../ui/manifoldSide.js';
import { createSeparatorSide } from '../ui/separatorSide.js';
import { createHopperSide } from '../ui/hopperSide.js';
import { createPumpsSide } from '../ui/pumpsSide.js';
import { createCompressorSide } from '../ui/compressorSide.js';
import { createWellSide } from '../ui/wellSide.js';
import { createPowerSide } from '../ui/powerSide.js';
import { createSafetySide } from '../ui/safetySide.js';
import { createBoatSide } from '../ui/boatSide.js';
import { createDeckSide } from '../ui/deckSide.js';
import { HANDS } from '../hands/points.js';
import { CARRY } from '../hands/carry.js';
import { createByHand } from './byHand.js';
import { createCarried } from './carried.js';
import { lessonNow, lessonSpeech } from '../learn/coach.js';
import { soundsSince } from '../audio/machineSounds.js';

const tr = (key, p) => t('ui.train.' + key, p);
const DRAW_EVERY = 0.12; // s between two updates of the text part

/** Id of a label: the part, and which one it is of several machines of a kind. */
const labelId = (part, of) => (of ? part + '@' + of : part);
/** Which control a tap on a part means: a switch before a stepper, never a hidden choice. */
export function controlForPart(controls, id) {
  const mine = controls.filter((c) => labelId(c.part, c.of) === id && c.enabled);
  return mine.find((c) => c.kind === 'toggle') || mine.find((c) => c.kind === 'button') || mine[0] || null;
}
/** The instruments beside a step: of several machines of a kind those of the one it is about. */
export const readoutsFor = (v) => v.readouts.filter((r) => !r.of || !v.step || !v.step.of || r.of === v.step.of);
/** Parts that get a label in the 3D view: everything one can operate, and the part the step is about. Of several machines of a kind only the one the step is about. */
export function labelParts(v) {
  const names = new Map(), focus = v.focus && labelId(v.focus, v.focusOf);
  for (const c of v.controls) if (c.part && c.enabled !== false && !(c.of && v.focusOf && c.of !== v.focusOf) && !names.has(labelId(c.part, c.of))) names.set(labelId(c.part, c.of), c);
  if (focus && !names.has(focus)) names.set(focus, null);
  return names;
}
/**
 * Side of the text of every label: 'right', 'left', 'below' (only for the part of the step, when the sides have no room) or 'none' (only the dot). A text never covers a dot
 * or another text; the part of the step and the part touched last keep theirs, and a side that still fits is kept, so
 * that labels do not jump while the camera moves.
 */
export const shiftBelow = (q, right) => Math.min(Math.max(q.x, 8 + q.w / 2), right - 8 - q.w / 2) - q.x; // a text below its dot stays on the screen
export function placeTexts(items, right, covers = []) {
  const box = (q, side) => (side === 'below' ? { l: q.x + shiftBelow(q, right) - 4 - q.w / 2, r: q.x + shiftBelow(q, right) + 4 + q.w / 2, t: q.y + 13, b: q.y + 41 } : side === 'left' ? { l: q.x - 18 - q.w, r: q.x - 12, t: q.y - 13, b: q.y + 13 } : { l: q.x + 12, r: q.x + 18 + q.w, t: q.y - 13, b: q.y + 13 });
  const hit = (a, b) => a.l < b.r && a.r > b.l && a.t < b.b && a.b > b.t;
  const dots = items.map((q) => ({ l: q.x - 9, r: q.x + 9, t: q.y - 9, b: q.y + 9 }));
  const texts = [], out = items.map(() => 'none');
  items.map((q, i) => i).sort((a, b) => Number(items[b].focus) - Number(items[a].focus)).forEach((i) => {
    const q = items[i];
    const inside = (r) => r.l >= 4 && r.r <= right - 4 && !covers.some((c) => c && hit(r, c)); // covers: what lies in front of the picture
    const order = [...(q.was === 'left' ? ['left', 'right'] : ['right', 'left']), ...(q.focus ? ['below'] : [])];
    const fits = order.filter((s) => inside(box(q, s)));
    const side = fits.find((s) => { const r = box(q, s); return !texts.some((x) => hit(r, x)) && !dots.some((d, k) => k !== i && hit(r, d)); }) || (q.focus ? fits[0] || 'right' : 'none');
    out[i] = side;
    if (side !== 'none') texts.push(box(q, side));
  });
  return out;
}
/** Snapshot for the site around a lesson that has a mud loop of its own (circulation, cabin). */
export function loopSnapshot(v, strokes) {
  const m = v.machine;
  return { time: v.time, pumpOn: Boolean(m.pumpOn), targetSpm: m.targetSpm, spm: m.spm, flowInGpm: m.flowInGpm, flowOutGpm: m.flowOutGpm, sppPsi: m.sppPsi, pitBbl: m.pitBbl, strokes: Math.floor(strokes), strokesExact: strokes };
}

export function createTrainingUi({ scene, syncButtons, show, hide, hud, toast, ambience, touch, walking, layout, btn, voice, hudButtons = () => [], fade, goInside, enter, prepare, visit = () => {}, onLeave, openCutaway, openReport, reducedMotion, storage }) {
  const $ = (id) => document.getElementById(id);
  const director = scene.director;
  const progress = createProgress(storage);
  const R = { run: null, module: null, item: null, lesson: null, view: null, els: null, since: 0, strokes: 0, camera: null, speech: {}, wrong: null, recorded: false, token: 0, touched: null, labels: new Map(), points: [], out: [], side: null, foot: false, byHand: false };
  /** Work on foot: at a machine whose controls the hands can reach, while there are ways to walk. */
  const machineOf = (moduleId, itemId) => (CARRY[moduleId] ? (scene.hands && scene.hands.carries === moduleId ? 0 : -1) : HANDS[moduleId] && scene.hands && scene.hands.list && scene.nav ? Math.max(0, HANDS[moduleId].machines.findIndex((m) => m.item === itemId)) : -1);
  const forHands = { scene, ambience, touch, act: (cmd, arg) => doAct(cmd, arg), view: () => R.view, walking, say: toast, travel: fade, speak: (text) => voice.narrate(text),
    wanted() { const hint = R.view && R.view.mode === 'guided' && R.run.helpKey ? R.module.hints[R.run.helpKey] : null; return hint && hint.cmd ? hint : null; } };
  const atMachine = createByHand(forHands), carried = createCarried(forHands); // hands on the machine itself, or on things one takes along
  let hands = atMachine;
  const fly = (s) => (reducedMotion ? 0 : s);
  const stars = (n) => h('span', { class: 'mini-stars', 'aria-label': tr('stars', { n }) }, [1, 2, 3].map((k) => h('i', { class: k <= n ? 'on' : '' }, icon('star', true))));

  // ------------------------------------------------------------ choosing a lesson
  function openMenu(moduleId = null, itemId = null) {
    halt();
    prepare();
    enter();
    R.item = itemId;
    const module = moduleId && moduleById(moduleId);
    setTimeout(syncButtons, 0);
    if (!module) {
      show('ops-menu', tr('kicker'), [h('h2', {}, tr('title')), h('p', { class: 'lead' }, tr('text')),
        h('div', { class: 'links' }, modulesOf(getEnvironment()).map((m) => { const v = moduleView(m), s = progress.summary(m); return h('button', { type: 'button', class: 'link', data: { module: m.id }, onclick: () => openMenu(m.id) }, icon('next'), h('span', {}, h('b', {}, v.title), v.purpose, h('small', {}, tr('doneOf', { n: s.done, total: s.count })))); })),
        h('p', { class: 'note' }, t('ops.common.note') + ' ' + t('ops.common.selfCheck'))], [btn(t('ui.report.title'), openReport, '', 'check')], () => openMenu());
      return;
    }
    const v = moduleView(module), canHands = machineOf(module.id, itemId || module.items[0]) >= 0;
    const how = canHands ? [h('h3', {}, tr('how')), h('div', { class: 'seg', role: 'group', 'aria-label': tr('how') }, [[false, 'onScreen'], [true, 'byHand']].map(([k, name]) => h('button', { type: 'button', 'aria-pressed': String(R.byHand === k), data: { how: name }, onclick: () => { R.byHand = k; openMenu(module.id, R.item); } }, tr(name)))), R.byHand ? h('p', { class: 'note' }, tr((HANDS[module.id] || {}).desk ? 'deskNote' : 'byHandNote')) : null] : null;
    show('ops-menu', tr('kicker'), [h('h2', {}, v.title), h('p', { class: 'lead' }, v.purpose), how,
      h('div', { class: 'links lessons' }, v.lessons.map((l) => { const p = progress.get(module.id, l.id); return h('button', { type: 'button', class: 'link', data: { lesson: l.id }, onclick: () => start(module.id, l.id, R.item) }, h('span', {}, h('em', { class: 'mode ' + l.mode }, l.modeName), h('b', {}, l.title), ['guided', 'assess'].includes(l.mode) ? stars(p.stars) : p.done ? h('small', {}, tr('seen')) : null)); })),
      module.id === 'mudPump' ? h('button', { type: 'button', class: 'link plain', onclick: () => openCutaway() }, h('span', {}, tr('cutaway'))) : null,
      h('p', { class: 'note' }, v.note)],
    modulesOf(getEnvironment()).length > 1 ? [btn(tr('allMachines'), () => openMenu(), '', 'prev')] : [], () => openMenu(module.id, R.item));
  }

  // ------------------------------------------------------------ running a lesson
  async function start(moduleId, lessonId, itemId = null, seed = null) {
    const module = moduleById(moduleId), own = module.lessons.find((l) => l.id === lessonId), n = R.byHand && own.mode !== 'learn' && !own.seat ? machineOf(moduleId, itemId || module.items[0]) : -1, foot = n >= 0; // seat: one sits in the boat, the buttons are on the screen
    halt();
    prepare({ walking: foot });
    enter();
    const def = OPS_VIEWS[moduleId];
    const mine = ++R.token;
    Object.assign(R, { module, lesson: lessonId, item: itemId || module.items[0], recorded: false, speech: {}, wrong: null, camera: null, strokes: 0, since: 0, touched: null, heard: 0, foot });
    show('ops', module && t('ops.' + moduleId + '.title'), [h('p', { class: 'reply', role: 'status' }, tr('loading'))], [btn(tr('leave'), leave, '', 'close')], () => {});
    syncButtons();
    let missing = false;
    try { await scene.ops.load(def.models, moduleId); } catch (e) { missing = true; }
    if (foot && CARRY[moduleId] && !missing) try { await scene.hands.load(); } catch (e) { R.foot = false; toast(tr('loadFailed')); } // then the buttons on the screen remain
    if (mine !== R.token) return; // left meanwhile
    if (missing && def.whole) { // without its machine there is nothing to operate
      show('ops', t('ops.' + moduleId + '.title'), [h('p', { class: 'reply', role: 'status' }, tr('notThere'))], [btn(tr('leave'), leave, '', 'close'), btn(t('boot.retry'), () => start(moduleId, lessonId, itemId, seed), 'main', 'orbit')], () => {});
      return;
    }
    if (missing) R.foot = false; // no controls to take hold of: the buttons on the screen remain
    const run = createTraining(module, lessonId, { byHand: R.foot, seed: seed === null ? Math.floor(Math.random() * 1e9) : seed });
    const begin = () => {
      if (mine !== R.token) return;
      R.run = run;
      R.view = trainingView(run);
      visit(def.station);
      scene.ops.set(sceneOf(run));
      scene.ops.start(moduleId, R.item, R.foot);
      if (R.foot) { hide(); hands = CARRY[moduleId] ? carried : atMachine; hands.start(moduleId, n); } else { if (director.mode === 'walk' && foot) prepare(); build(missing); }
      syncButtons();
      drawSide(def.side);
      draw(true);
      if (def.room && !R.foot) goInside(def.room); else look((def.follow || def.begin) && R.view.step ? R.view.step.part : null, 0, R.view.step && R.view.step.of);
      document.body.classList.toggle('at-console', Boolean(def.room && !R.foot));
      layout();
    };
    fade(begin);
  }
  /** of: which of several machines of one kind the step is about. */
  function look(part, seconds = 1.4, of = null) {
    if (!R.module || OPS_VIEWS[R.module.id].room || director.mode === 'walk') return;
    const own = part && scene.ops.view(R.module.id, part, of), v = own || scene.ops.view(R.module.id, null);
    const key = (own ? part + (of || '') : 'all') + (v && v.bounds ? JSON.stringify(v.bounds) : '');
    if (!v || key === R.camera) return;
    scene.ops.follow(Boolean(OPS_VIEWS[R.module.id].follow && v.pos && (v.ride || !own)));
    R.camera = key;
    if (v.bounds) director.frame(v.bounds, { hint: v.hint, seconds: fly(seconds) }); else director.flyFit(v, fly(seconds));
  }
  /** A drawing beside the 3D picture for what the picture cannot show; a tap makes it larger. */
  const drawings = { jackup: createJackupSide, stack: createStackSide, manifold: createManifoldSide, separator: createSeparatorSide, pumps: createPumpsSide, compressor: createCompressorSide, wells: createWellSide, power: createPowerSide, safety: createSafetySide, boat: createBoatSide, pad: createDeckSide, hopper: createHopperSide };
  function drawSide(kind) {
    if (R.side) { R.side.el.remove(); R.side = null; }
    if (!kind) return;
    R.side = drawings[kind]({ label: () => tr('side.' + kind) });
    R.side.update(sceneOf(R.run));
    $('opsLabels').after(R.side.el);
  }
  /** Ends the lesson without touching the sheet. */
  function halt() {
    R.token += 1;
    if (!R.run) return;
    R.run = null;
    R.view = null;
    R.els = null;
    for (const el of R.labels.values()) el.remove();
    R.labels.clear();
    $('opsLabels').hidden = true;
    hands.stop();
    if (R.foot) { R.foot = false; hud(null); }
    drawSide(null);
    document.body.classList.remove('at-console');
    scene.ops.stop();
    voice.stop();
  }
  function leave() { const was = R.item; halt(); onLeave(was); }

  const doAct = (cmd, arg) => { if (!R.run) return null; const r = act(R.run, cmd, arg); draw(true); return r; };
  /** On foot the text of the lesson is a few lines; everything else opens on request. */
  const details = () => { build(false); draw(true); syncButtons(); };
  function closeDetails() { R.els = null; hide(); R.hud = ''; draw(true); syncButtons(); }
  function drawHud(v) {
    const f = v.feedback && v.feedback.text, warn = f && (!v.feedback.ok || v.feedback.kind === 'mistake'), last = v.comments[0];
    const said = warn ? f : v.help || (last && last.text) || v.task || '', bare = (s) => s.replace(/[.!]$/, '');
    const line = v.step && bare(said) === bare(v.step.title) ? '' : said, num = (id) => v.readouts.find((r) => r.id === id);
    const key = JSON.stringify([v.title, v.step && v.step.title, line, warn, v.phase, v.can.handIn, v.question && v.question.open]);
    if (key !== R.hud) {
      R.hud = key;
      R.nums = h('p', { class: 'hud-n' });
      hud([h('p', { class: 'hud-k' }, v.modeName + (v.step ? ' · ' + tr('stepOf', { n: v.step.index + 1, total: v.step.count }) : '')), h('p', { class: 'hud-p' }, v.step ? v.step.title : v.title), line ? h('p', { class: 'hud-f' + (warn ? ' bad' : ''), role: 'status' }, line) : null, R.nums],
        [btn(tr(v.question && v.question.open ? 'toAnswer' : 'more'), details, v.question && v.question.open ? 'main' : '', 'search'), v.can.handIn && !v.question ? btn(tr('handIn'), () => { handIn(R.run); draw(true); }, 'main', 'check') : null, btn(tr('leave'), leave, '', 'close'), ...hudButtons()].filter(Boolean));
    }
    R.nums.textContent = (OPS_VIEWS[v.module].hud || []).map(num).filter(Boolean).map((r) => r.name + ': ' + r.text).join(' · ');
  }

  function build(missing) {
    const e = { bar: h('div', { class: 'bar-steps' }), main: h('div'), help: h('div', { role: 'status', 'aria-live': 'polite' }), ask: h('div'), controls: h('div', { class: 'ops-controls' }), readouts: h('div', { class: 'ops-read' }), events: h('div'), ctl: new Map(), read: new Map(), keys: {} };
    const parts = () => [e.bar, missing ? h('p', { class: 'note' }, tr('loadFailed')) : null, e.main, e.help, e.ask, e.controls, e.readouts, e.events, h('p', { class: 'note' }, R.view.note)];
    R.els = e;
    show('ops', t('ops.' + R.module.id + '.title') + ' · ' + R.view.modeName, parts(), [h('span')], () => { e.keys = {}; e.ctl.clear(); e.read.clear(); e.controls.replaceChildren(); e.readouts.replaceChildren(); R.view = trainingView(R.run); build(missing); draw(true); });
  }
  const section = (name, key, make) => { const e = R.els; const k = JSON.stringify(key); if (e.keys[name] === k) return false; e.keys[name] = k; e[name].replaceChildren(...make().flat(9).filter(Boolean)); return true; };

  function draw(force = false) {
    if (!R.run || (!R.els && !R.foot)) return;
    void force;
    const v = (R.view = trainingView(R.run));
    hear(v);
    if (R.foot) {
      if (v.phase === 'done' && !R.recorded && !R.els) details(); // the result, and what comes next
      if (!R.run) return;
      if (R.els) hud(null); else { drawHud(v); tell(v); return; }
    }
    const e = R.els;
    section('bar', [v.steps.map((s) => s.state), v.round], () => (v.round ? Array.from({ length: v.round.count }, (_, i) => h('i', { class: i < v.round.index || v.phase === 'done' ? 'done' : i === v.round.index ? 'now' : '' })) : v.steps.map((s) => h('i', { class: s.state }))));
    e.bar.hidden = !v.steps.length && !v.round;
    const stepNew = section('main', [v.phase, v.step && [v.step.id, v.step.title], v.learned, v.task, v.round && v.round.index, v.verdict, v.result, Boolean(v.result && v.mode === 'practice')], () => mainBlock(v));
    section('help', [v.help, v.feedback, v.step && v.step.hold && v.step.hold.done > 0], () => [
      v.feedback && !v.feedback.ok ? h('p', { class: 'feedback bad' }, v.feedback.text) : null,
      v.feedback && v.feedback.ok && v.feedback.kind === 'mistake' ? h('p', { class: 'feedback bad' }, v.feedback.text) : null,
      v.help ? h('p', { class: 'then' }, icon('next'), h('span', {}, v.help)) : null,
      v.step && v.step.hold && v.step.hold.done > 0 ? (e.hold = h('div', { class: 'hold' }, h('i'))) : null]);
    if (e.hold && v.step && v.step.hold) e.hold.firstChild.style.width = Math.round((v.step.hold.done / v.step.hold.need) * 100) + '%';
    section('ask', [v.question], () => (v.question ? [h('h3', {}, v.question.text), h('div', { class: 'opts' }, v.question.options.map((o) => h('button', { type: 'button', class: 'opt' + (o.picked ? ' picked' : ''), 'aria-pressed': String(Boolean(o.picked)), disabled: !v.question.open, data: { option: o.id }, onclick: () => { answer(R.run, o.id); draw(true); } }, o.name)))] : []));
    drawControls(v);
    drawReadouts(v);
    section('events', [v.comments.slice(0, 3).map((c) => c.id), v.discover && v.discover.items.map((i) => i.found)], () => [
      v.discover ? [h('h3', {}, tr('findOut') + ' · ' + tr('found', { n: v.discover.found, total: v.discover.count })), h('ul', { class: 'finds' }, v.discover.items.map((i) => h('li', { class: i.found ? 'on' : '' }, icon(i.found ? 'check' : 'search'), h('span', {}, i.text))))] : null,
      v.comments.length ? [h('h3', {}, tr('events')), v.comments.slice(0, 3).map((c) => h('p', { class: 'event' + (c.warn ? ' warn' : '') }, c.text))] : null]);
    drawActions(v);
    if (stepNew) {
      $('sheetBody').scrollTop = 0;
      layout(); // first how much of the screen is free, then how far away the camera has to be
      if (v.step) look(v.step.part, 1.4, v.step.of);
    }
    tell(v);
  }
  /** What the machine lets one hear; from the driller's cabin it sounds farther off. */
  function hear(v) {
    const last = v.comments[0] ? v.comments[0].id : 0;
    if (last > R.heard) for (const s of soundsSince(R.heard, v.comments, v.module, R.module.textFrom)) ambience.machine(s, R.foot ? 0.5 : 1);
    R.heard = last;
  }
  /** What a voice reads now, and the result for the list of lessons. */
  function tell(v) {
    const s = R.speech = lessonSpeech(v, R.speech);
    if (s.text && (s.urgent || !voice.speaking)) voice.narrate(s.text);
    if (v.feedback && v.feedback.text && (!v.feedback.ok || v.feedback.kind === 'mistake')) R.wrong = v.feedback.text;
    if (v.result && !R.recorded) { R.recorded = true; progress.record(v.module, v.lesson, v.result); }
  }

  function mainBlock(v) {
    const learned = v.learned.length ? h('p', { class: 'feedback ok' }, v.learned.map((l) => l.text).join(' ')) : null;
    if (v.phase === 'done') {
      return [learned, h('h2', {}, v.title), v.result && v.result.stars !== null ? h('div', { class: 'stars' }, [1, 2, 3].map((n) => h('i', { class: n <= v.result.stars ? 'on' : '' }, icon('star', true)))) : null,
        h('p', {}, v.mode === 'assess' && v.result ? t('ops.common.' + (v.result.passed ? 'passed' : 'failed')) : v.outro),
        v.result && v.result.criteria && v.result.criteria.length ? h('ul', { class: 'criteria' }, v.result.criteria.map((c) => h('li', { class: c.ok ? 'ok' : 'bad' }, icon(c.ok ? 'check' : 'close'), h('span', {}, h('b', {}, c.name), c.ok ? null : c.why)))) : null,
        v.result && v.result.repeat && v.result.repeat.length ? [h('h3', {}, tr('repeat')), h('div', { class: 'links' }, v.result.repeat.map((r) => h('button', { type: 'button', class: 'link', onclick: () => start(v.module, r.lesson, R.item) }, icon('next'), h('span', {}, r.title))))] : null,
        v.result && v.result.note ? h('p', { class: 'note' }, v.result.note) : null];
    }
    const verdict = v.verdict ? h('p', { class: 'feedback ' + (v.verdict.right ? 'ok' : 'bad') }, h('b', {}, v.verdict.title + '. '), v.verdict.text) : null;
    if (v.step) return [learned, v.step.index === 0 && v.intro ? h('p', { class: 'lead' }, v.intro) : null, h('h2', {}, v.step.title), h('p', {}, v.step.text)];
    return [h('h2', {}, v.title), v.round ? h('h3', {}, tr('round', { n: v.round.index + 1, total: v.round.count })) : null, v.mode === 'assess' && v.round && v.round.index > 0 ? null : v.mode === 'assess' && v.intro ? h('p', { class: 'lead' }, v.intro) : null, h('p', {}, v.task), verdict];
  }

  // ------------------------------------------------------------ controls: built once, then updated
  function drawControls(v) {
    const e = R.els;
    if (R.foot) v = { ...v, controls: v.controls.filter((c) => !CARRY[v.module] && !HANDS[v.module].points.some((p) => p.control === c.id || (p.cmd && c.actions.some((a) => a.cmd === p.cmd)))) }; // those are worked at the machine
    e.controls.hidden = !v.can.act && v.mode !== 'learn' ? true : v.controls.length === 0 || v.mode === 'learn';
    if (e.controls.hidden) return;
    const ids = v.controls.map((c) => c.id).join();
    if (e.keys.ctl !== ids) {
      e.keys.ctl = ids;
      e.ctl.clear();
      e.controls.replaceChildren(...v.controls.map((c) => makeControl(c)));
      e.controls.classList.toggle('many', v.controls.some(small));
    }
    e.controls.classList.toggle('large-first', Boolean(v.step) && !v.controls.some((c) => small(c) && c.part === v.step.part)); // the step is about one of the few large controls
    for (const c of v.controls) { const x = e.ctl.get(c.id); x.update(c); x.el.classList.toggle('now', Boolean(v.step) && c.part === v.step.part); }
  }
  const small = (c) => (R.module.controls.find((x) => x.id === c.id) || {}).small;
  const single = (el, get) => el.addEventListener('click', () => { const a = get(); if (a) doAct(a.cmd, a.arg); });
  function makeControl(c) {
    const name = h('span', { class: 'n' }), val = h('b'), box = h('div', { class: 'ctl ' + c.kind + (c.row ? ' row' : '') + (c.tight ? ' tight' : '') + (small(c) ? ' small' : ''), data: { control: c.id } });
    let now = c;
    let update;
    if (c.kind === 'toggle' || c.kind === 'button') {
      const b = h('button', { type: 'button', class: 'act' }, h('span'));
      single(b, () => now.actions[0]);
      box.append(h('div', { class: 'ctl-t' }, name, val), b);
      update = () => { b.firstChild.textContent = now.actions[0] ? now.actions[0].label : ''; if (c.kind === 'toggle' || now.dot) { box.classList.toggle('is-on', now.dot ? now.dot === 'good' : Boolean(now.value)); box.classList.toggle('is-rest', now.dot === 'rest'); } };
    } else if (c.kind === 'stepper') {
      const less = h('button', { type: 'button', class: 'act' }, h('span', {}, '−')), more = h('button', { type: 'button', class: 'act' }, h('span', {}, '+'));
      single(less, () => now.actions[0]);
      single(more, () => now.actions[1]);
      box.append(name, h('div', { class: 'ctl-s' }, less, val, more));
      update = () => { less.setAttribute('aria-label', now.actions[0].label); more.setAttribute('aria-label', now.actions[1].label); };
    } else { // lever and select: one button per position
      const list = c.actions.map((a, i) => { const b = h('button', { type: 'button', class: 'act' }, h('span')); single(b, () => now.actions[i]); return b; });
      box.append(name, h('div', { class: 'ctl-p' }, list));
      update = () => list.forEach((b, i) => { const a = now.actions[i]; b.firstChild.textContent = a.label; b.setAttribute('aria-pressed', String(a.active)); });
    }
    const entry = { el: box, update(next) { now = next; name.textContent = next.name; val.textContent = next.valueText || ''; box.classList.toggle('hint', Boolean(next.highlight)); update(); } };
    R.els.ctl.set(c.id, entry);
    return box;
  }
  function drawReadouts(v) {
    const e = R.els;
    const reads = readoutsFor(v);
    e.readouts.hidden = reads.length === 0;
    const ids = reads.map((r) => r.id + r.kind + (r.before !== null)).join();
    if (e.keys.rd !== ids) {
      e.keys.rd = ids;
      e.read.clear();
      e.readouts.replaceChildren(...reads.map((r) => {
        const name = h('span'), val = h('b'), bar = r.share !== null ? h('i', { class: 'share' }, h('i')) : null, before = r.before !== null ? h('small') : null;
        e.read.set(r.id, { name, val, bar, before });
        return h('div', { class: 'rd', data: { readout: r.id } }, name, val, bar, before);
      }));
    }
    for (const r of reads) {
      const x = e.read.get(r.id);
      x.name.textContent = r.name;
      x.val.textContent = r.text;
      if (x.bar) x.bar.firstChild.style.width = Math.round(Math.max(0, Math.min(1, r.share)) * 100) + '%';
      if (x.before) x.before.textContent = tr('before', { v: r.before });
    }
  }
  function drawActions(v) {
    const e = R.els;
    const key = JSON.stringify([v.phase, v.can.next, v.can.back, v.can.replay, v.can.handIn, v.step && v.step.index === v.step.count - 1, Boolean(v.result), tr('next')]);
    if (e.keys.actions === key) return;
    e.keys.actions = key;
    const out = [R.foot && v.phase !== 'done' ? btn(tr('toMachine'), closeDetails, 'main', 'hand') : null, btn(tr(v.phase === 'done' || v.result ? 'lessons' : 'leave'), v.phase === 'done' || v.result ? () => openMenu(v.module, R.item) : leave, '', v.phase === 'done' || v.result ? 'prev' : 'close')];
    if (v.can.back) out.push(btn(tr('back'), () => { back(R.run); draw(true); }, '', 'prev'));
    if (v.can.replay) out.push(btn(tr('replay'), () => { replay(R.run); draw(true); }, '', 'orbit'));
    if (v.can.next) out.push(btn(tr(v.mode === 'learn' && v.step && v.step.index === v.step.count - 1 ? 'finish' : 'next'), () => { advance(R.run); draw(true); }, 'main', 'next'));
    if (v.can.handIn) out.push(btn(tr('handIn'), () => { handIn(R.run); draw(true); }, 'main', 'check'));
    if (v.phase === 'done') {
      out.push(btn(tr('again'), () => start(v.module, v.lesson, R.item), '', 'orbit'));
      const all = R.module.lessons, next = all[all.findIndex((l) => l.id === v.lesson) + 1];
      if (next && (!v.result || v.result.passed !== false)) out.push(btn(tr('nextLesson'), () => start(v.module, next.id, R.item), 'main', 'next'));
    }
    $('sheetActions').replaceChildren(...out.filter(Boolean));
    $('sheetActions').hidden = false;
  }

  // ------------------------------------------------------------ labels on the machine
  function placeLabels() {
    const box = $('opsLabels');
    const v = R.view;
    const parts = R.foot ? hands.labels() : labelParts(v);
    const ids = [];
    let focus = v.focus && labelId(v.focus, v.focusOf);
    R.points.length = 0;
    if (R.foot) { focus = null; for (const [id, p] of parts) { ids.push([id, p]); R.points.push(p.at); if (p.focus) focus = id; } }
    else for (const [id, c] of parts) { const a = scene.ops.anchor(v.module, ...id.split('@')); if (a) { ids.push([id, c]); R.points.push(a); } }
    for (const [id, el] of R.labels) if (!ids.some(([x]) => x === id)) { el.remove(); R.labels.delete(id); }
    scene.project(R.points, R.out);
    const { width, height } = scene.viewport;
    const top = $('topBar').getBoundingClientRect().bottom + 6;
    // labels stay in the part of the screen that no panel covers
    const sheet = $('sheet').getBoundingClientRect(), dock = $('dock').getBoundingClientRect();
    const wide = sheet.width < width * 0.7;
    const right = wide && sheet.left > width * 0.3 ? sheet.left : width;
    const bottom = Math.min(wide ? height : sheet.top, dock.height ? dock.top : height);
    const boxOf = (id) => { const b = $(id).getBoundingClientRect(); return b.width ? { l: b.left, t: b.top, r: b.right, b: b.bottom } : null; };
    const text = R.foot ? boxOf('taskHud') : null, talk = R.foot ? null : boxOf('xTalk'), edge = talk && talk.b > top && talk.l < right ? talk.l + 2 : right; // on a narrow screen the microphone has a place of its own below the bar
    if (R.side) R.side.el.hidden = Boolean(R.foot && width <= 700 && hands.spot && hands.spot.clear);
    const cover = R.side && !R.side.el.hidden ? R.side.place((text && text.r > edge - 170 ? text.b + 2 : top) + 4, bottom - 8, OPS_VIEWS[v.module].sideRight || (R.foot && hands.left) ? edge : null) : R.foot ? boxOf('handBar') : null;
    const under = (x, y) => [cover, text].some((q) => q && x > q.l - 10 && x < q.r + 10 && y > q.t - 10 && y < q.b + 10);
    box.hidden = false; // before the texts are measured: a hidden one has no width
    const items = ids.map((x, i) => {
      const [id, c] = x, p = R.out[i];
      let el = R.labels.get(id);
      if (!el) {
        el = h('button', { type: 'button', class: 'part', data: { part: id }, onclick: (e) => tapLabel(e, id) }, h('i'), h('span'));
        R.labels.set(id, el);
        box.append(el);
      }
      const px = ((p.x + 1) / 2) * width, py = ((1 - p.y) / 2) * height;
      const name = partText(v, id, c);
      if (el.lastChild.textContent !== name) { el.lastChild.textContent = name; el.w = 0; }
      if (!el.w) { el.classList.remove('bare'); el.w = el.lastChild.offsetWidth || name.length * 7; }
      const off = p.behind || px < 4 || px > right - 4 || py < top || py > bottom - 4 || under(px, py);
      el.style.visibility = off ? 'hidden' : '';
      return { id, c, el, x: px, y: py, off };
    }).filter((q) => !q.off);
    const sides = placeTexts(items.map((q) => ({ x: q.x, y: q.y, w: q.el.w, focus: q.id === focus || q.id === R.touched, was: q.el.side })), right, [cover, talk]);
    items.forEach((q, i) => {
      const { el } = q;
      el.side = sides[i];
      el.classList.toggle('bare', sides[i] === 'none');
      el.classList.toggle('left', sides[i] === 'left');
      el.classList.toggle('below', sides[i] === 'below');
      el.style.setProperty('--shift', sides[i] === 'below' ? shiftBelow({ x: q.x, w: el.w }, right).toFixed(1) + 'px' : '0px');
      el.classList.toggle('focus', q.id === focus);
      el.classList.toggle('works', R.foot || Boolean(q.c));
      el.style.transform = `translate(${q.x.toFixed(1)}px,${q.y.toFixed(1)}px)`;
    });
  }
  function partText(v, id, c) {
    if (R.foot) return c.text;
    const [part] = id.split('@'), key = ['ops.' + v.module + '.parts.' + part + '.name', ...(R.module.textFrom || []).map((m) => 'ops.' + m + '.parts.' + part + '.name')].find((k) => has(k));
    const name = c && c.of ? c.name : key ? t(key) : part; // of two pumps each control says which one it belongs to
    return c && c.kind === 'toggle' && c.valueText ? name + ' · ' + c.valueText : name;
  }
  function tapPart(id) {
    const v = R.view;
    if (!v) return;
    if (R.foot) { R.touched = id; hands.use(id); return; }
    R.touched = id; // its text stays readable where the dots are too close for all texts
    const c = v.can.act ? controlForPart(v.controls, id) : null;
    if (c && (c.kind === 'toggle' || c.kind === 'button')) { doAct(c.actions[0].cmd, c.actions[0].arg); return; }
    const entry = c && R.els.ctl.get(c.id);
    if (entry) { entry.el.scrollIntoView({ block: 'nearest', behavior: reducedMotion ? 'auto' : 'smooth' }); entry.el.classList.add('ping'); setTimeout(() => entry.el.classList.remove('ping'), 900); }
  }
  /** Dots stand close together on a phone and their touch areas overlap: the nearest dot counts. */
  function tapLabel(e, id) { if (e.detail === 0 || (e.target.closest && e.target.closest('span')) || !tapAt(e.clientX, e.clientY)) tapPart(id); }
  /** A tap on the machine itself: the nearest part within a finger's width. */
  function tapAt(x, y) {
    let best = null;
    for (const [id, el] of R.labels) {
      if (el.style.visibility === 'hidden') continue;
      const m = /translate\(([-\d.]+)px, ?([-\d.]+)px\)/.exec(el.style.transform);
      if (!m) continue;
      const d = Math.hypot(Number(m[1]) - x, Number(m[2]) - y);
      if (d < 44 && (!best || d < best.d)) best = { id, d };
    }
    if (best) tapPart(best.id);
    return Boolean(best);
  }

  return {
    openMenu, start, leave, halt, tapAt, act: doAct, progress, moduleFor,
    canOperate: (itemId) => Boolean(moduleFor(itemId)),
    get running() { return Boolean(R.run); },
    get training() { return R.run; },
    get view() { return R.view; },
    get item() { return R.item; },
    /** What is going on, for the helper (src/learn/coach.js); null when no lesson runs. */
    now: () => (R.run ? lessonNow(R.view, { wrong: R.wrong, textFrom: R.module.textFrom }) : null),
    /** The same as the buttons «next» and «back» of the lesson; false when that is not possible now. */
    go(forward) { if (!R.run || !R.view.can[forward ? 'next' : 'back']) return false; (forward ? advance : back)(R.run); draw(true); return true; },
    /** What the drawing covers of a narrow screen when the picture is to begin below it, or null. */
    aside: () => (R.side && !R.foot && innerWidth <= 700 && OPS_VIEWS[R.module.id].sideTop && R.side.el.getAttribute('aria-expanded') !== 'true' ? R.side.el.getBoundingClientRect() : null),
    /** The learner stands at the machine. */
    get onFoot() { return Boolean(R.foot && R.run); }, get hands() { return hands; }, closeDetails,
    /** The few lines on the screen again, after a change of language. */
    redrawHud() { R.hud = ''; draw(true); },
    /** Free practice at the machine the visitor stands in front of. */
    beginByHand(moduleId, itemId) { R.byHand = true; return start(moduleId, moduleById(moduleId).lessons.find((l) => l.mode === 'practice').id, itemId); },
    get flow() { return Boolean(R.run && OPS_VIEWS[R.module.id].flow); },
    lookAgain() { R.camera = null; look(R.view && R.view.step ? R.view.step.part : null, 1.4, R.view && R.view.step && R.view.step.of); },
    /** One fixed step of the model; called from the loop that drives every other model. */
    tick(dt) { if (R.run) { tickTraining(R.run); const m = R.run.view; if (m && m.spm) R.strokes += (m.spm / 60) * dt; } },
    /** Snapshot that replaces the one of the site while a lesson has its own mud loop, or null. */
    loop() { return R.run && OPS_VIEWS[R.module.id].flow && R.run.view && R.run.view.sppPsi !== undefined ? loopSnapshot({ machine: R.run.view, time: R.run.n / 10 }, R.strokes) : null; },
    /** Every drawn frame. */
    frame(dt) {
      if (!R.run) return;
      const shown = sceneOf(R.run);
      scene.ops.set(shown);
      if (R.side) R.side.update(shown);
      void dt; // frames may be skipped on slow devices: the clock decides
      const now = performance.now() / 1000;
      if (now - R.since >= DRAW_EVERY) { R.since = now; draw(); if (R.foot && R.run) hands.drawBar(); }
      if (R.run && R.view) placeLabels();
    },
  };
}
