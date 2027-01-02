// Explorable site (ROADMAP 1b.5, 1c.2, 1c.3, 1d): equipment and crew cards, guided tours,
// «Найди оборудование», «Проверка знаний», search with the offline helper, walking on foot,
// time of day, sound and voice. This module connects learning logic (src/learn), the scene API
// (src/scene/rig.js) and the DOM. It never writes simulation state; the pump buttons go through
// the same command function as the driller panel.
import { h, icon } from '../ui/dom.js';
import { CLASS_NOTE } from '../learn/equipmentCatalogue.js';
import { allPlaces, contentOf, levelOf, onLevel } from '../learn/content.js';
import { createCompletion } from './completion.js';
import { createOperate } from './operate.js';
import { assemblyText } from '../learn/completions.js';
import { SCENARIO_KEYS } from '../scene/interventionLayout.js';
import { getEnvironment } from '../core/environments.js';
import { ENVIRONMENT_ICON, environmentSwitch } from '../ui/environmentSwitch.js';
import { openHotspot, closeHotspot, hotspotView, spokenTitle } from '../learn/hotspots.js';
import { createTour, tourOf, tourView, toursWith, nextStop, prevStop, goToStop, createOrderTask, submitOrder } from '../learn/tours.js';
import { createFindGame, answer, askHint, gameView, GAME_NOTE } from '../learn/findGame.js';
import { createQuiz, quizView, answerQuiz, nextQuestion, quizSummary, RESULT_NOTE } from '../learn/quiz.js';
import { searchCatalogue } from '../learn/search.js';
import { parseRequest, REPLIES } from '../learn/assistant.js';
import { endsLesson } from '../learn/coach.js';
import { createTalk, readButton } from './talk.js';
import { crewCard } from '../learn/crewCatalogue.js';
import { raw, t, setLang, getLang, LANGS } from '../i18n/i18n.js';
import { SPEEDS, statusText } from '../voice/voice.js';
import { CHOICES, storeChoice } from '../core/quality.js';
import { nextTime } from '../scene/timeOfDay.js';
import { fxUniforms } from '../scene/worldFx.js';
import { WELL_LABELS, WELL_VIEW } from '../scene/subsurface.js';
import { PUMP_ANCHORS } from '../scene/pumpSection.js';
import { PUMP_PARTS, STAGES, WORN, TRIPLEX, PUMP_NOTE } from '../learn/pumpSection.js';
import { createTrainingUi } from './training.js';
import { createGeologyUi } from './geology.js';
import { createSpeedCheck } from './speedCheck.js';
import { createReport } from './report.js';
import { createQuizMemory } from '../learn/report.js';
import { nearestFloor, floorAt, standBeside } from '../nav/navGrid.js';
import { startClimb } from '../nav/climb.js';
import { climbsRather, ladderNear } from '../nav/ladders.js';
import { createDoorHand } from './doorHand.js';
import { createLoadHand } from './loadHand.js';
import { createMeeting } from './meeting.js';
import { beginAt, machineNear } from '../hands/points.js';
import { CARRY, atCabinet } from '../hands/carry.js';
import { rayBox } from '../nav/picking.js';
import { ROOMS, VIEW_HINTS } from '../nav/views.js';
import { createVoice } from '../voice/voice.js';
import { createAmbience, loudness } from '../audio/ambience.js';

const $ = (id) => document.getElementById(id);
const localStore = () => { try { return window.localStorage; } catch (e) { return null; } };
const COLOR = { info: [0.1, 0.62, 0.95], good: [0.12, 0.85, 0.35], bad: [0.95, 0.2, 0.08] };

// which readouts of the illustrative model belong to which equipment
const PUMP_ROWS = [['rate', 'spm', 'spm'], ['flowIn', 'flowInGpm', 'gpm']]; // [text key, model field, unit key]
const LIVE = {
  'hs-mud-pump-1': { rows: PUMP_ROWS, pumps: true },
  'hs-mud-pump-2': { rows: PUMP_ROWS, pumps: true },
  'hs-standpipe': { rows: [['spp', 'sppPsi', 'psi']] },
  'hs-flowline': { rows: [['flowOut', 'flowOutGpm', 'gpm'], ['flowIn', 'flowInGpm', 'gpm']] },
  'hs-mud-tanks': { rows: [['pit', 'pitBbl', 'bbl']] },
};
const ui = (key, params) => t('ui.' + key, params);

export function createExplore({ scene, hotspots, layer, diag, getMode, setMode, goHome, command, usePlaces, reducedMotion = false }) {
  const canvas = $('scene');
  const sheet = $('sheet');
  const body = $('sheetBody');
  const actions = $('sheetActions');
  const kicker = $('sheetKicker');
  const director = scene ? scene.director : null;
  // the places of the present environment (src/learn/content.js); useEnvironment() changes them
  let content, byId, surface, deep, wet, solid;
  function useContent(first = false) {
    const all = contentOf(getEnvironment());
    content = { ...all, ...((all.stations || {})[scene && scene.station] || {}) }; // offshore: rig or platform
    byId = new Map(allPlaces(content).map((x) => [x.id, x])); // also those of the other installation
    surface = content.hotspots.filter((x) => !x.underground && !x.wet);
    wet = content.hotspots.filter((x) => x.wet);
    deep = content.hotspots.filter((x) => x.underground);
    solid = surface.filter((x) => !content.see.has(x.id)).map((x) => x.bounds); // boxes that hide other equipment from the camera
    if (!first) usePlaces(content.hotspots);
  }
  useContent(true);
  let soon = null; // a lesson that waits for its installation, which is still loading: { station, begin }
  /** Changes the installation; what was going on there has ended before. */
  function changeStation(id, how) {
    if (scene.diving) scene.dive(false);
    if (!scene.goTo(id, how)) return false;
    useContent();
    mapBase = null;
    return true;
  }
  /**
   * Runs `begin` on the installation of a place, at once or behind a short fade; false while that one is
   * still loading: the lesson then starts by itself as soon as it can, unless the visitor does something else.
   */
  function there(item, begin) {
    if (!elsewhere(item)) { begin(); return true; }
    if (!scene.stations[item.station]) { soon = { station: item.station, begin }; toast(ui('station.wait')); return false; }
    fade(() => { if (!elsewhere(item) || changeStation(item.station)) begin(); });
    return true;
  }
  const elsewhere = (item) => Boolean(scene && item.station && item.station !== scene.station);
  /** Where a place is: its area, and on which installation when there are several. */
  const whereIs = (item) => (item.station ? ui('station.' + item.station) + ' · ' : '') + content.areas[item.area];
  const S = { view: null, tour: null, game: null, quiz: null, order: null, crew: null, near: null, machine: null, hint: '', lastReply: '', model: null, live: [], redraw: null };
  const fly = (s) => (reducedMotion ? 0 : s);

  const voice = createVoice({ onChange: () => { syncButtons(); talk.refresh(); if (S.view === 'settings') openSettings(); }, onSpeaking: (on) => document.body.classList.toggle('speaking', on) });
  const talk = createTalk({ el: $('talk'), voice, ask: (text, how) => run(text, how), hints: () => hintsNow(), read: () => readAgain(), onToggle(on) { document.body.classList.toggle('talking', on); syncButtons(); } });
  const ambience = createAmbience();
  const doorHand = scene ? createDoorHand({ scene, ambience }) : null; // doors opened by hand
  const things = scene ? createLoadHand({ scene, ambience, say: (key) => toast(t('talk.msg.' + key)), taken: (d, waiting) => { if (waiting) meeting.seek(d); toast(t(waiting ? `talk.errand.${d.id}.who` : 'talk.msg.free')); }, given: (d, p) => meeting.given(d, p) }) : null; // what one lifts and carries
  // 1i: the down-hole completion of a production well, examined on a stage of its own; back to its card afterwards
  const completion = scene ? createCompletion({ scene, diag, onClose: () => { if (S.inspected) { const id = S.inspected; S.inspected = null; syncButtons(); openItem(id, { fly: false, speak: false }); } } }) : null;
  function openCompletion(item, key = item.inspect) {
    if (!completion || !key) return;
    voice.stop();
    closeHotspot(hotspots);
    mark(null);
    if (director.mode === 'walk') { director.leaveWalk(); afterWalk(); }
    hideSheet();
    S.inspected = item.id;
    completion.open(key);
  }
  // the inspection buttons of a card: one for a completion, one per assembly for the intervention units (1j)
  const inspectButtons = (item) => (!item.inspect || !completion || getMode() !== 'explore' ? []
    : Array.isArray(item.inspect) ? item.inspect.map((k, i) => btn(assemblyText(k, 'open'), () => openCompletion(item, k), i ? '' : 'main', 'eye'))
      : [btn(t('production.inspect.open'), () => openCompletion(item), 'main', 'eye')]);
  // ------------------------------------------------------------ the jobs of the well intervention units (1j)
  const interventionSite = () => (scene && scene.intervention && scene.intervention.site) || null;
  /** The markers of the units follow them to the well of the job (src/scene/intervention.js: anchors). */
  function syncJobMarkers() {
    const iv = interventionSite(), a = iv && iv.info.anchors;
    if (!a || !byId) return;
    for (const [id, key] of [['hs-int-area', 'area'], ['hs-int-sl', 'sl'], ['hs-int-ct', 'ct'], ['hs-int-pump', 'pump']]) {
      const it = byId.get(id);
      if (!it || !a[key]) continue;
      it.anchor.splice(0, 3, ...a[key].anchor);
      it.bounds[0].splice(0, 3, ...a[key].bounds[0]);
      it.bounds[1].splice(0, 3, ...a[key].bounds[1]);
    }
  }
  function jobsBlock() {
    const iv = interventionSite();
    if (!iv) return null;
    return h('div', { class: 'jobs' }, h('h3', {}, t('intervention.scenarios.title')), h('p', {}, t('intervention.scenarios.choose')),
      h('div', { class: 'links' }, SCENARIO_KEYS.map((k) => h('button', { type: 'button', class: 'link' + (iv.scenario === k ? ' on' : ''), 'aria-pressed': String(iv.scenario === k), data: { job: k }, onclick: () => chooseJob(k) },
        icon(iv.scenario === k ? 'target' : 'next'), h('span', {}, h('b', {}, t(`intervention.scenarios.${k}.name`)), t(`intervention.scenarios.${k}.text`))))),
      h('p', { class: 'note' }, t('intervention.scenarios.note')));
  }
  function chooseJob(k) {
    const iv = interventionSite();
    if (!iv || !iv.setScenario(k)) return;
    syncJobMarkers();
    diag.intervention = { ...(diag.intervention || {}), scenario: k, job: iv.job };
    scene.intervention.redraw();
    openItem('hs-int-area', { fly: false, speak: false });
  }
  const meeting = scene ? createMeeting({ scene, things, voice, sheet: { show: (...a) => show(...a), shown: () => S.view, close: () => closeSheet(), btn: (...a) => btn(...a), say: (text) => sayBtn(text), about: (id) => openCrew(id) } }) : null; // talking to the crew
  let training = null; // lessons on the machines (./training.js)
  let geology = null; // the ground below the rig (./geology.js)

  // ------------------------------------------------------------ sheet
  // again: draws the same view once more, after a change of language
  function show(view, label, parts, buttons = [], again = null) {
    S.view = view;
    S.redraw = again;
    if (view !== 'item') S.live = [];
    if (training && !view.startsWith('ops')) training.halt();
    if (geology && !view.startsWith('geo')) geology.halt();
    kicker.textContent = label || '';
    body.replaceChildren(...parts.flat(9).filter(Boolean));
    actions.replaceChildren(...buttons.filter(Boolean));
    actions.hidden = buttons.filter(Boolean).length === 0;
    sheet.hidden = false;
    sheet.dataset.view = view;
    body.scrollTop = 0;
    layout();
  }
  function hideSheet() {
    S.view = null;
    S.redraw = null;
    if (training) training.halt();
    if (geology) geology.halt();
    sheet.hidden = true;
    layout();
  }
  function closeSheet() {
    if (S.view === 'quiz' && S.quiz) return stopQuiz();
    if (S.view === 'tour' || S.view === 'order') return stopTour();
    if (S.view === 'ops') return training.onFoot ? training.closeDetails() : training.leave();
    if (String(S.view).startsWith('geo')) return geology.leave();
    voice.stop();
    closeHotspot(hotspots);
    S.crew = null;
    mark(null);
    const back = S.view === 'pump';
    hideSheet();
    if (back) { S.part = null; S.pumpStage = null; scene.markPumpPart(null); surfaceAgain((s) => { void s; lookAt(byId.get('hs-mud-pump-2'), null, 0); }); } else if (scene && scene.underground && !S.tour) surfaceAgain();
    layer.sync();
  }
  const btn = (text, onclick, cls = '', ic = null) => h('button', { type: 'button', class: 'act ' + cls, onclick }, ic ? icon(ic) : null, h('span', {}, text));
  /** «Read aloud» on a card; while something is being read the same button stops it. */
  function sayBtn(text) {
    if (!voice.canSpeak()) return null;
    const b = btn(ui('card.say'), () => (voice.speaking ? voice.stop() : voice.say(text())), 'read', 'sound');
    b.append(icon('stop'));
    return b;
  }
  const sec = (title, text) => (text ? [h('h3', {}, title), h('p', {}, text)] : null);

  // ------------------------------------------------------------ camera helpers
  function mark(item, color = 'info') {
    if (!scene) return;
    fxUniforms.fxSelColor.value.setRGB(...COLOR[color]);
    scene.highlight(item);
  }
  function fade(fn) {
    const f = $('fade');
    f.classList.add('on');
    setTimeout(() => { fn(); setTimeout(() => f.classList.remove('on'), 90); }, reducedMotion ? 0 : 260);
  }
  function surfaceAgain(then = null) {
    fade(() => { scene.setUnderground(false); if (then) then(0); else director.overview(0); });
  }
  function lookAt(item, focus = null, seconds = 1.6) {
    if (!scene || !item) return;
    if (item.underground) {
      const inWell = scene.stage === 'well';
      const go = () => { director.flyTo(item.id === 'hs-bit' ? { pos: [4.5, -25.4, 10.5], target: [0, -27.2, 0] } : { pos: [5.5, -12.5, 13], target: [0, -14.5, 0] }, fly(seconds)); };
      if (!inWell) fade(() => { scene.setUnderground(true); director.flyTo(WELL_VIEW, 0); go(); });
      else go();
      return;
    }
    if (Boolean(item.wet) !== Boolean(scene.diving)) { fade(() => { scene.dive(Boolean(item.wet)); syncButtons(); lookAt(item, focus, 0); }); return; }
    const frame = (s) => director.frame(item.bounds, {
      hint: focus ? null : VIEW_HINTS[item.id] || null, blockers: solid.filter((b) => b !== item.bounds), dist: focus ? focus.dist : null, target: focus ? focus.target : null, seconds: fly(s),
      elevations: content.flat.has(item.id) ? [0.6, 0.75] : undefined,
    });
    if (scene.underground) surfaceAgain(() => frame(0));
    else frame(seconds);
  }

  // ------------------------------------------------------------ cards
  function openItem(id, { fly: move = true, speak = true } = {}) {
    syncJobMarkers();
    const item = byId.get(id);
    if (!item) return;
    if (elsewhere(item)) { goTo(item.station, () => openItem(id, { fly: move, speak })); return; }
    if (!openHotspot(hotspots, id).ok) return;
    S.crew = null;
    S.live = [];
    const v = hotspotView(hotspots);
    const live = LIVE[id] && S.model ? liveBlock(LIVE[id]) : null;
    const listen = sayBtn(() => cardSpeech(item));
    show('item', whereIs(item), [
      h('h2', {}, item.title), live,
      sec(ui('card.what'), item.what), sec(ui('card.purpose'), item.purpose), sec(ui('card.who'), item.who),
      h('details', {}, h('summary', {}, ui('card.parts')), h('dl', {}, item.parts.map((p) => [h('dt', {}, p.name), h('dd', {}, p.text)]))),
      h('h3', {}, ui('card.links')),
      h('div', { class: 'links' }, item.connects.map((c) => h('button', { type: 'button', class: 'link', onclick: () => openItem(c.to) }, icon('next'), h('span', {}, h('b', {}, byId.get(c.to).title), c.how)))),
      onTours(id),
      item.jobs ? jobsBlock() : null,
      h('p', { class: 'note' }, CLASS_NOTE), h('p', { class: 'progress' }, ui('card.progress', { n: v.viewed, total: v.total })),
    ], [training && getMode() === 'explore' && training.canOperate(id) ? btn(ui('card.train'), () => training.openMenu(training.moduleFor(id).id, id), 'main', 'gear') : null, ...inspectButtons(item), btn(ui('card.show'), () => lookAt(item), (training && training.canOperate(id)) || item.inspect ? '' : 'main', 'target'), LIVE[id] && LIVE[id].pumps && getMode() === 'explore' ? btn(ui('card.inside'), () => openPump(), '', 'eye') : null, ROOMS[id] && getMode() === 'explore' ? btn(ui('card.enter'), () => goInside(id), '', 'walk') : null, listen, getMode() !== 'explore' || !content.rock[id] ? null : content.rock[id] === 'bit' ? btn(ui('card.rock'), () => geology.openDrill(), 'main', 'eye') : content.rock[id] === 'hole' ? btn(ui('card.hole'), () => geology.openHole(null, { zoom: 'whole' }), '', 'layers') : btn(ui('card.below'), () => geology.openBlock(content.rock[id]), '', 'eye'), canWalkTo(item) && !ROOMS[id] ? btn(ui('card.walk'), () => walkTo(item), '', 'walk') : null], () => openItem(id, { fly: false, speak: false }));
    if (S.live.length) updateLive();
    mark(item);
    layer.sync();
    if (move && getMode() === 'explore' && director.mode !== 'walk') lookAt(item);
    if (speak) voice.narrate(cardSpeech(item));
  }
  /** The guided tours that come past a place; they begin there. */
  function onTours(id) {
    const list = getMode() === 'explore' && !S.tour ? toursWith(id, content.tours) : [];
    return list.length ? [h('h3', {}, ui('card.tours')), h('div', { class: 'links' }, list.map(({ tour, index }) => h('button', { type: 'button', class: 'link', data: { tour: tour.id }, onclick: () => startTour(tour.id, index) },
      icon('next'), h('span', {}, h('b', {}, tour.title), ui('card.fromHere', { progress: t('tours.progress', { n: index + 1, count: tour.stops.length }) })))))] : null;
  }
  const cardSpeech = (item) => spokenTitle(item) + '. ' + item.what + ' ' + item.purpose;

  function liveBlock(def) {
    const box = h('div', { class: 'live' }, h('p', { class: 'live-t' }, ui('live.title')));
    for (const [name, key, unit] of def.rows) {
      const val = h('b', {}, '—');
      S.live.push({ key, val });
      box.append(h('div', { class: 'live-r' }, h('span', {}, ui('live.' + name)), h('span', {}, val, ' ' + ui('unit.' + unit))));
    }
    if (def.pumps && getMode() === 'explore') {
      const b = h('button', { type: 'button', class: 'act small', onclick: () => { command(S.model.pumpOn ? 'stop' : 'start'); } }, h('span', {}, ''));
      S.live.push({ button: b });
      box.append(b);
    }
    box.append(h('p', { class: 'live-n' }, ui('live.note')));
    return box;
  }
  function updateLive() {
    const m = S.model;
    if (!m) return;
    for (const l of S.live) {
      if (l.button) l.button.firstChild.textContent = t(m.pumpOn ? 'console.button.stop' : 'console.button.start');
      else { const v = m[l.key]; l.val.textContent = l.key === 'pitBbl' ? v.toFixed(1) : String(Math.round(v)); }
    }
  }

  function openCrew(id, speak = true) {
    const c = crewCard(id);
    if (!c) return;
    closeHotspot(hotspots);
    mark(null);
    S.crew = id;
    const speech = () => { const k = crewCard(id); return k.title + '. ' + k.what + ' ' + k.task; };
    show('crew', ui('crew.kicker'), [h('h2', {}, c.title), sec(ui('crew.what'), c.what), sec(ui('crew.task'), c.task), h('p', { class: 'note' }, ui('crew.note'))],
      [sayBtn(() => speech())], () => openCrew(id, false));
    layer.sync();
    if (speak) voice.narrate(speech());
  }

  // ------------------------------------------------------------ the pump cut open
  function openPump(first = true) {
    closeHotspot(hotspots);
    mark(null);
    if (director.mode === 'walk') { director.leaveWalk(); afterWalk(); }
    if (first) fade(() => { scene.setStage('pump'); framePump(0); });
    const run = scene.pumpRun;
    const stage = h('div', { class: 'live' }, h('p', { class: 'live-t' }), h('p', { style: 'margin:0' }));
    S.pumpStage = stage;
    S.pumpWas = '';
    const worn = h('p', { class: 'note', hidden: true }, h('b', {}, WORN.title + '. '), WORN.text);
    const list = h('div', { class: 'links' }, PUMP_PARTS.map((p) => h('button', { type: 'button', class: 'link', 'aria-pressed': 'false', data: { part: p.id }, onclick: () => pumpPart(p.id) }, h('span', {}, h('b', {}, p.name), p.text))));
    const wearBtn = btn(ui(run.worn ? 'pump.noWear' : 'pump.wear'), () => {
      run.worn = !run.worn;
      worn.hidden = !run.worn;
      wearBtn.lastChild.textContent = ui(run.worn ? 'pump.noWear' : 'pump.wear');
      pumpPart(run.worn ? 'discharge' : null);
      if (run.worn) { body.scrollTop = 0; voice.narrate(WORN.title + '. ' + WORN.text); }
    }, '', 'hint');
    const pauseBtn = btn(ui(run.speed ? 'pump.pause' : 'pump.run'), () => { run.speed = run.speed ? 0 : 1; pauseBtn.lastChild.textContent = ui(run.speed ? 'pump.pause' : 'pump.run'); });
    worn.hidden = !run.worn;
    show('pump', ui('pump.kicker'), [h('h2', {}, ui('pump.title')), stage, worn, h('p', {}, TRIPLEX), h('h3', {}, ui('pump.parts')), list, h('p', { class: 'note' }, PUMP_NOTE)],
      [btn(ui('pump.back'), () => closeSheet(), 'main', 'prev'), pauseBtn, wearBtn], () => openPump(false));
    pumpLabels.forEach((el, i) => { el.textContent = PUMP_PARTS[i].name; });
    layer.sync();
    syncButtons();
    if (first) voice.narrate(ui('pump.title') + '. ' + STAGES.suction.text + ' ' + STAGES.discharge.text + ' ' + TRIPLEX);
  }
  const framePump = (s) => director.frame(scene.PUMP_VIEW.bounds, { hint: scene.PUMP_VIEW.hint, seconds: s });
  function pumpPart(id) {
    S.part = S.part === id ? null : id;
    scene.markPumpPart(S.part);
    pumpLabels.forEach((el, i) => el.classList.toggle('on', PUMP_PARTS[i].id === S.part));
    for (const b of body.querySelectorAll('[data-part]')) { const on = b.dataset.part === S.part; b.setAttribute('aria-pressed', String(on)); if (on) b.scrollIntoView({ block: 'nearest' }); }
    const p = PUMP_PARTS.find((x) => x.id === S.part);
    if (p) voice.narrate(p.name + '. ' + p.text);
  }
  const pumpLabels = PUMP_PARTS.map((p) => { const el = h('button', { type: 'button', class: 'well-label tap', onclick: () => pumpPart(p.id) }, p.name); $('pumpLabels').append(el); return el; });
  const pumpPts = PUMP_PARTS.map((p) => PUMP_ANCHORS[p.id]);
  const pumpOut = [];
  const goalEl = $('goalLabel').firstChild, goalOut = [];
  function placeText(els, pts, out) {
    scene.project(pts, out);
    const top = $('topBar').getBoundingClientRect().bottom + 16;
    const { width, height } = scene.viewport;
    els.forEach((el, i) => {
      const p = out[i];
      const y = ((1 - p.y) / 2) * height;
      el.style.transform = `translate(${(((p.x + 1) / 2) * width).toFixed(1)}px,${y.toFixed(1)}px)`;
      el.style.visibility = p.behind || Math.abs(p.x) > 1.05 || y < top || p.y < -1.02 ? 'hidden' : '';
    });
  }

  // ------------------------------------------------------------ rooms and the driller's console
  function goInside(id, then = null) {
    const p = { ...ROOMS[id], ...(innerWidth < innerHeight ? ROOMS[id].portrait : null) };
    if (scene.underground) scene.setUnderground(false);
    if (scene.diving) scene.dive(false);
    S.tour = null;
    setThird(false);
    fade(() => { director.enterWalk({ faceItem: true, ...p }); if (director.walker && p.pitch) director.look(0, p.pitch); afterWalk(); if (then) then(); });
  }
  // ------------------------------------------------------------ tours
  function startTour(id, from = 0) {
    leaveActivities();
    enter();
    there(byId.get(tourOf(id).stops[from].item), () => {
      S.tour = goToStop(createTour(id), from);
      showStop();
    });
  }
  /** To the next stop or back; the tours at sea change between the two installations. */
  function turnStop(step) {
    const run = S.tour, was = run.index;
    step(run);
    const v = tourView(run);
    if (v.done) return endTour();
    if (!there(byId.get(v.stop.item), () => { if (S.tour === run) showStop(); })) { run.index = was; soon = null; }
    return undefined;
  }
  function showStop(still = false) {
    still = still === true; // also used as a click handler
    const v = tourView(S.tour);
    const { stop } = v;
    const item = byId.get(stop.item);
    openHotspot(hotspots, stop.item);
    show('tour', v.tour.title, [
      h('div', { class: 'bar-steps', role: 'progressbar', 'aria-valuenow': v.index + 1, 'aria-valuemax': v.count }, Array.from({ length: v.count }, (_, i) => h('i', { class: i < v.index ? 'done' : i === v.index ? 'now' : '' }))),
      v.isFirst ? h('p', { class: 'lead' }, v.tour.intro) : null,
      h('h2', {}, stop.title), h('p', {}, stop.text), stop.next ? h('p', { class: 'then' }, icon('next'), h('span', {}, stop.next)) : null,
      h('button', { type: 'button', class: 'link plain', onclick: () => { const t = S.tour; openItem(stop.item, { fly: false }); S.tour = t; actions.prepend(btn(ui('tour.return'), showStop, 'main', 'prev')); } }, h('span', {}, ui('tour.more', { title: item.title }))),
      item.underground ? h('p', { class: 'note' }, ui('tour.scale')) : null,
      h('p', { class: 'progress' }, ui('tour.class', { progress: v.progressText })),
    ], [
      btn(ui('tour.back'), () => turnStop(prevStop), v.isFirst ? 'off' : '', 'prev'),
      sayBtn(() => stopSpeech(stop)),
      btn(ui(v.isLast ? 'tour.finish' : 'tour.next'), advance, 'main', v.isLast ? 'check' : 'next'),
    ], () => showStop(true));
    if (v.isFirst) actions.firstChild.disabled = true;
    mark(item);
    if (!still) lookAt(item, stop.focus);
    layer.sync();
    if (!still) voice.narrate((v.isFirst ? v.tour.intro + ' ' : '') + stopSpeech(stop));
    syncButtons();
  }
  const stopSpeech = (s) => s.title + '. ' + (s.say || s.text) + ' ' + (s.next || '');
  const advance = () => turnStop(nextStop);
  function endTour() {
    mark(null);
    closeHotspot(hotspots);
    layer.sync();
    const id = S.tour.tourId;
    const tour = tourOf(id);
    const other = content.tours.find((x) => x !== id);
    const end = () => show('tour', tour.title, [h('h2', {}, ui('tour.done')), h('p', {}, tour.outro)], [
      tour.check ? btn(ui('tour.order'), () => startOrder(id), 'main', 'check') : btn(tourOf(other).title, () => startTour(other), 'main', 'next'),
      btn(ui('tour.free'), stopTour, '', 'map')], end);
    end();
    voice.narrate(tour.outro);
    if (scene.underground) surfaceAgain(); else if (scene.diving) fade(() => { scene.dive(false); syncButtons(); }); else director.overview(fly(1.8));
    syncButtons();
  }
  function stopTour() {
    S.tour = null;
    S.order = null;
    voice.stop();
    closeHotspot(hotspots);
    mark(null);
    hideSheet();
    if (scene.underground) surfaceAgain();
    layer.sync();
    syncButtons();
  }

  function orderCards(cards, picked, onChange, locked = false) {
    const wrap = h('div', { class: 'order' });
    const draw = () => wrap.replaceChildren(...cards.map((c) => {
      const n = picked.indexOf(c.id);
      return h('button', { type: 'button', class: 'pick' + (n >= 0 ? ' on' : ''), disabled: locked, onclick: () => { if (n >= 0) picked.splice(n, 1); else picked.push(c.id); draw(); onChange(); } }, h('i', {}, n >= 0 ? String(n + 1) : ''), h('span', {}, c.title));
    }));
    draw();
    return wrap;
  }
  function startOrder(tourId, task = createOrderTask(tourId), picked = []) {
    S.tour = null;
    S.order = task;
    const fb = h('p', { class: 'feedback', role: 'status' });
    const check = btn(ui('order.check'), () => {
      const r = submitOrder(task, picked);
      fb.className = 'feedback ' + (r.correct ? 'ok' : 'bad');
      fb.textContent = r.correct ? task.success : r.hintText;
      if (r.correct) { actions.replaceChildren(btn(ui('order.done'), stopTour, 'main', 'check')); } else { picked.length = Math.max(0, r.firstWrongIndex); again(); }
      voice.narrate(fb.textContent);
    }, 'main', 'check');
    const slot = h('div');
    const again = () => { slot.replaceChildren(orderCards(task.cards, picked, () => { check.disabled = picked.length !== task.cards.length; })); check.disabled = picked.length !== task.cards.length; };
    show('order', ui('order.kicker', { tour: tourOf(tourId).title }), [h('h2', {}, ui('order.title')), h('p', {}, task.prompt), slot, fb], [btn(ui('exit'), stopTour), check], () => startOrder(tourId, task, picked));
    again();
  }

  // ------------------------------------------------------------ find game
  function startGame(level = 'easy') {
    leaveActivities();
    enter();
    if (director.mode === 'walk') setWalk(false);
    if (scene.diving) scene.dive(false);
    S.game = createFindGame({ level, place: content.game });
    hideSheet();
    director.overview(fly(1.6));
    drawGame();
    syncButtons();
  }
  function drawGame(text = '', tone = '') {
    const v = gameView(S.game);
    if (v.done) return endGame(S.game);
    hud([h('p', { class: 'hud-k' }, ui('game.hud', { progress: v.progressText, points: v.points })), h('p', { class: 'hud-p' }, v.prompt), text || v.hintText ? h('p', { class: 'hud-f ' + tone, role: 'status' }, text || v.hintText) : null],
      [btn(ui('game.hint'), () => { const r = askHint(S.game); drawGame(r.text, 'hint'); }, '', 'hint'), btn(ui('exit'), () => { stopGame(); }, '', 'close')]);
    return undefined;
  }
  function gameTap(id) {
    const r = answer(S.game, id);
    if (r.ignored) return;
    const target = r.reveal ? byId.get(r.reveal) : byId.get(id);
    mark(target, r.ok ? 'good' : r.reveal ? 'info' : 'bad');
    if (r.reveal) lookAt(target);
    drawGame(r.text, r.ok ? 'ok' : 'bad');
    voice.narrate(r.text);
    clearTimeout(S.markT);
    S.markT = setTimeout(() => { if (S.game) mark(null); }, r.reveal ? 4200 : 1500);
  }
  function endGame(game) {
    const v = gameView(game);
    hud(null);
    S.game = null;
    show('game', ui('home.game'), [
      h('div', { class: 'stars', 'aria-label': ui('game.stars', { n: v.stars }) }, [1, 2, 3].map((n) => h('i', { class: n <= v.stars ? 'on' : '' }, icon('star', true)))),
      h('h2', {}, v.resultText), h('p', {}, ui('game.points', { n: v.points, max: v.maxPoints })),
      v.review.length ? [h('h3', {}, ui('game.review')), reviewLinks(v.review)] : null, h('p', { class: 'note' }, GAME_NOTE),
    ], [btn(ui('again'), () => startGame('easy'), v.stars < 3 ? 'main' : ''), btn(ui('game.harder'), () => startGame('normal'), v.stars === 3 ? 'main' : ''), btn(ui('close'), closeSheet)], () => endGame(game));
    mark(null);
    syncButtons();
  }
  function stopGame() { S.game = null; hud(null); mark(null); syncButtons(); }
  const reviewLinks = (ids) => h('div', { class: 'links' }, ids.map((id) => h('button', { type: 'button', class: 'link', onclick: () => openItem(id) }, icon('next'), h('span', {}, h('b', {}, byId.get(id).title)))));

  // ------------------------------------------------------------ quiz
  function startQuiz() {
    leaveActivities();
    enter();
    if (director.mode === 'walk') setWalk(false);
    if (scene.diving) scene.dive(false);
    const missing = Object.entries(scene.stations).filter(([, ready]) => !ready).map(([id]) => id);
    S.quiz = createQuiz({ environment: getEnvironment(), missing });
    director.overview(fly(1.4));
    drawQuiz();
    syncButtons();
  }
  function drawQuiz() {
    const v = quizView(S.quiz);
    if (v.done) return endQuiz();
    const q = v.question;
    if (q.kind === 'locate' && !v.answered) {
      hideSheet();
      if (q.station && q.station !== scene.station) { // it is asked on the other installation
        const run = S.quiz;
        hud(null);
        fade(() => { if (S.quiz === run && changeStation(q.station)) { syncButtons(); drawQuiz(); } });
        return undefined;
      }
      hud([h('p', { class: 'hud-k' }, ui('quiz.kicker', { progress: v.progressText })), h('p', { class: 'hud-p' }, q.prompt), h('p', { class: 'hud-f' }, ui('quiz.locate'))], [btn(ui('exit'), stopQuiz, '', 'close')]);
      director.overview(fly(1.4));
      return undefined;
    }
    hud(null);
    const parts = [h('h2', {}, q.prompt)];
    let main = null;
    if (q.options) {
      parts.push(h('div', { class: 'opts' }, q.options.map((o) => h('button', {
        type: 'button', disabled: v.answered, class: 'opt' + (v.answered ? (o.id === v.solution.optionId ? ' right' : o.id === v.given ? ' wrong' : '') : ''), onclick: () => { answerQuiz(S.quiz, o.id); after(); },
      }, o.text))));
    }
    if (q.cards) {
      const picked = v.answered ? [...v.given] : [];
      main = v.answered ? null : btn(ui('quiz.answer'), () => { answerQuiz(S.quiz, picked); after(); }, 'main', 'check');
      if (main) main.disabled = true;
      parts.push(h('p', {}, ui('quiz.order')), orderCards(q.cards, picked, () => { main.disabled = picked.length !== q.cards.length; }, v.answered));
      if (v.answered && !v.correct) parts.push(h('p', {}, ui('quiz.rightOrder', { text: v.solution.text })));
    }
    if (v.answered) parts.push(h('p', { class: 'feedback ' + (v.correct ? 'ok' : 'bad'), role: 'status' }, v.feedback));
    show('quiz', ui('quiz.kicker', { progress: v.progressText }), [...parts, h('p', { class: 'note' }, RESULT_NOTE)], v.answered ? [btn(ui(v.isLast ? 'quiz.result' : 'tour.next'), () => { nextQuestion(S.quiz); mark(null); drawQuiz(); }, 'main', 'next')] : [main], () => drawQuiz());
    return undefined;
  }
  function after() {
    const v = quizView(S.quiz);
    if (v.question.kind === 'locate') { const it = byId.get(v.solution.items[0]); mark(it, v.correct ? 'good' : 'info'); lookAt(it); }
    voice.narrate(v.feedback);
    drawQuiz();
  }
  const quizMemory = createQuizMemory(localStore());
  function endQuiz(quiz = S.quiz) {
    const s = quizSummary(quiz);
    if (S.quiz) quizMemory.record(getEnvironment(), s); // not again when only the language changes
    S.quiz = null;
    hud(null);
    show('summary', ui('quiz.summary'), [h('h2', {}, s.scoreText), h('p', {}, s.text), h('div', { class: 'topics' }, s.byTopic.map((x) => h('div', {}, h('span', {}, x.title), h('b', {}, ui('quiz.of', { n: x.correct, total: x.total }))))),
      s.review.length ? [h('h3', {}, ui('quiz.review')), reviewLinks(s.review)] : null, h('p', { class: 'note' }, s.note)], [btn(ui('again'), startQuiz, 'main'), btn(ui('report.title'), () => report.open()), btn(ui('close'), closeSheet)], () => endQuiz(quiz));
    syncButtons();
  }
  function stopQuiz() { S.quiz = null; hud(null); mark(null); hideSheet(); syncButtons(); }

  function leaveActivities() {
    soon = null;
    if (meeting) meeting.stop();
    if (things) things.stop();
    S.tour = S.game = S.quiz = S.order = S.crew = null;
    voice.stop();
    hud(null);
    mark(null);
    closeHotspot(hotspots);
    hideSheet();
    if (scene && scene.underground) { scene.setUnderground(false); director.overview(0); }
    layer.sync();
  }
  function hud(parts, buttons = []) {
    const el = $('taskHud');
    if (!parts) { el.hidden = true; el.replaceChildren(); layout(); return; }
    el.replaceChildren(h('div', {}, parts), h('div', { class: 'hud-a' }, buttons));
    el.hidden = false;
    layout();
  }

  // ------------------------------------------------------------ search and helper
  function openSearch(text = '') {
    if (S.quiz || S.game) return;
    const results = h('div', { class: 'links' });
    const reply = h('p', { class: 'reply', role: 'status' });
    const input = h('input', { type: 'search', id: 'askInput', autocomplete: 'off', enterkeyhint: 'search', placeholder: ui('ask.placeholder'), 'aria-label': ui('ask.label') });
    input.value = text;
    const list = (items) => results.replaceChildren(...items.map((it) => h('button', { type: 'button', class: 'link', onclick: () => openItem(it.id) }, icon('next'), h('span', {}, h('b', {}, it.title), whereIs(it)))));
    const refresh = () => { const q = input.value.trim(); list(q ? searchCatalogue(q, 6, undefined, { list: allPlaces(content), station: scene && scene.station }).map((r) => r.item) : content.hotspots.filter((x) => x.priority === 1)); };
    const ask = (text) => {
      const r = run(text);
      if (S.view === 'search') { reply.textContent = r.reply; refresh(); }
    };
    input.addEventListener('input', refresh);
    const mic = voice.canListen() ? h('button', { type: 'button', class: 'round', 'aria-label': ui('ask.mic'), onclick: async () => {
      voice.stop();
      reply.textContent = ui('ask.listening');
      try { const t = await voice.listen(); if (t) { input.value = t; ask(t); } else reply.textContent = ui('ask.silence'); } catch (e) { reply.textContent = ui(/not-allowed/.test(String(e)) ? 'ask.denied' : 'ask.unavailable'); }
    } }, icon('mic')) : null;
    show('search', ui('search'), [
      h('form', { class: 'ask', onsubmit: (e) => { e.preventDefault(); if (input.value.trim()) ask(input.value); } }, input, mic, h('button', { type: 'submit', class: 'round', 'aria-label': ui('ask.find') }, icon('search'))), reply, results,
      h('p', { class: 'note' }, ui('ask.note') + (mic ? ' ' + ui('ask.noteMic') : ''))], [], () => openSearch(input.value));
    refresh();
    if (matchMedia('(pointer: fine)').matches) input.focus();
  }
  /** What the helper knows about the present moment, in ready sentences (src/learn/coach.js). */
  function present() {
    const lesson = training.now();
    if (lesson) return lesson;
    const it = byId.get(hotspots.open) || null, near = S.near || null, place = content.search && scene.station ? REPLIES['about-' + scene.station] : ui('talk.place.onshore'), last = asText(voice.last);
    if (S.tour && !S.tour.done) return { lesson: false, screen: stopSpeech(tourView(S.tour).stop), task: ui('talk.taskTour') };
    if (it) return { lesson: false, screen: cardSpeech(it), task: ui('talk.taskItem') + (training.canOperate(it.id) ? ' ' + ui('talk.taskOperate') : '') };
    if (/^(geo|pump)/.test(S.view) && last) return { lesson: false, screen: last, task: ui('talk.task') };
    if (near) return { lesson: false, screen: ui('talk.near', { name: spokenTitle(near) }) + ' ' + near.what, task: ui('talk.taskItem') };
    return { lesson: false, screen: place, task: ui('talk.task') };
  }
  const asText = (x) => String((typeof x === 'function' ? x(voice.lang) : x) || '');
  function readAgain() { voice.say(voice.last || (training.running ? training.now().task : present().screen)); }
  function hintsNow() {
    const all = raw('ui.talk.hints');
    if (training.running) return all.lesson;
    if (S.tour && !S.tour.done) return all.tour;
    const id = hotspots.open || (S.near && S.near.id);
    return id ? [...all.item, ...(training.canOperate(id) ? [all.exercise] : [])] : all.place[getEnvironment()];
  }
  /** Carries out a request. aloud: it was spoken, so the answer is spoken too, even while reading aloud is off. */
  function run(text, { aloud = false } = {}) {
    const lesson = training.running, now = present();
    let r = parseRequest(text, { openItem: hotspots.open || (lesson ? training.item : S.near && S.near.id), now, inTour: Boolean(S.tour), lastReply: asText(voice.last) || S.lastReply, canOperate: training.canOperate, list: allPlaces(content), station: scene && scene.station, offers: content.offers, tours: content.asked });
    if (lesson && endsLesson(r.intent)) r = { intent: 'unknown', value: 'ends-lesson', reply: REPLIES.endsLesson, suggestions: [raw('assistant.commands.lesson').land[3]] }; // an exercise is never lost by a word
    S.lastReply = r.reply;
    r.brief = !lesson && !['answer', 'now', 'part', 'who', 'unknown', 'help', 'repeat', 'operate', 'exercises'].includes(r.intent) && !(r.intent === 'explain' && r.value !== 'about');
    if (!talk.open) toast(r.reply);
    const speak = () => (aloud ? voice.say(r.reply) : voice.narrate(r.reply));
    if (lesson) {
      if (r.intent === 'stop') { if (r.value === 'reading') { voice.stop(); return r; } training.leave(); speak(); syncButtons(); return r; }
      if (/^(next|prev)$/.test(r.intent) && r.value !== 'open') { training.go(r.intent === 'next'); return { ...r, reply: training.now().task }; }
      if (/^(next|prev|explain|who)$/.test(r.intent)) { speak(); return r; }
    }
    switch (r.intent) {
      case 'show': case 'explain': case 'who': if (r.itemId) openItem(r.itemId, { speak: false }); speak(); break;
      case 'next': if (S.tour) advance(); break;
      case 'prev': if (S.tour) turnStop(prevStop); break;
      case 'stop': leaveActivities(); break;
      case 'tour': startTour(r.value || content.tours[0]); break;
      case 'find-game': startGame(r.value || 'easy'); break;
      case 'quiz': startQuiz(); break;
      case 'walk': setWalk(true); break;
      case 'lang-en': case 'lang-ru': setLang(r.intent.slice(5)); break;
      case 'console': training.start('cabin', 'console', 'hs-driller-cabin'); break;
      case 'geology': if (r.value === 'bit') geology.openDrill(); else if (r.value === 'hole') geology.openHole(); else if (r.value === 'core') geology.openCore(); else if (r.value === 'block' || r.value === 'well') geology.openBlock(r.value === 'well' ? 'well' : 'rocks'); else geology.openShape(r.value); break;
      case 'operate': if (r.value === 'none') openItem(r.itemId, { speak: false }); else training.openMenu(training.moduleFor(r.itemId).id, r.itemId); speak(); break;
      case 'overview': setWalk(false); director.overview(fly(1.8)); break;
      case 'station': if (scene.stations[r.value]) goTo(r.value); else toast(ui('station.wait')); break;
      case 'dive': if (scene.diving !== (r.value === 'down')) dive(r.value === 'down'); break;
      case 'night': case 'day': setTime(r.intent); break;
      case 'exercises': training.openMenu(); speak(); break;
      case 'voice-slower': case 'voice-faster': { const ids = Object.keys(SPEEDS), i = ids.indexOf(voice.speed) + (r.intent === 'voice-faster' ? 1 : -1); voice.setSpeed(ids[Math.max(0, Math.min(ids.length - 1, i))]); speak(); break; }
      case 'sound-on': case 'sound-off': ambience.setEnabled(r.intent === 'sound-on'); break;
      case 'voice-on': case 'voice-off': voice.setEnabled(r.intent === 'voice-on'); break;
      default: speak();
    }
    syncButtons();
    return r;
  }

  // ------------------------------------------------------------ settings
  const voiceStatus = () => statusText(voice.status(), voice.voiceLang === 'auto' ? getLang() : voice.voiceLang);
  const choice = (label, options, value, pick) => [h('h3', {}, label), h('div', { class: 'seg', role: 'group', 'aria-label': label }, options.map(([id, text]) => h('button', { type: 'button', 'aria-pressed': String(id === value), data: { value: id }, onclick: () => { pick(id); if (S.view === 'settings') openSettings(); syncButtons(); } }, text)))];
  function openSettings() {
    if (S.quiz || S.game) return;
    const st = voiceStatus();
    show('settings', ui('settings'), [
      h('h2', {}, ui('set.title')),
      h('h3', {}, ui('env.label')), environmentSwitch(),
      choice(ui('set.language'), LANGS.map((l) => [l.id, l.name]), getLang(), setLang),
      choice(ui('set.voice'), [['on', ui('set.on')], ['off', ui('set.off')]], voice.enabled ? 'on' : 'off', (v) => voice.setEnabled(v === 'on')),
      h('p', { class: 'note' }, st.speak + ' ' + st.listen),
      choice(ui('set.voiceLang'), [['auto', ui('set.auto')], ...LANGS.map((l) => [l.id, l.name])], voice.voiceLang, (v) => voice.setVoiceLang(v)),
      choice(ui('set.speed'), Object.keys(SPEEDS).map((id) => [id, ui('set.speeds.' + id)]), voice.speed, (v) => { voice.setSpeed(v); }),
      h('div', { class: 'row' }, voice.canSpeak() ? btn(ui('set.sample'), () => voice.say(ui('set.sampleText')), '', 'sound') : null, btn(ui('set.commands'), () => { talk.show(); talk.list(); }, '', 'hint')),
      h('p', { class: 'note' }, ui('set.mic')),
      choice(ui('set.quality'), CHOICES.map((id) => [id, ui('set.q.' + id)]), S.quality || scene.quality.choice, (v) => { S.quality = v; }),
      h('p', { class: 'note' }, ui('set.qNow', { tier: ui('set.q.' + scene.quality.tier) }) + ' ' + ui('set.qNote')),
      S.quality && S.quality !== scene.quality.choice ? btn(ui('set.qApply'), () => { storeChoice(localStore(), S.quality); location.reload(); }, 'main', 'check') : null,
      btn(ui('speed.start'), () => speed.begin(), '', 'target'), h('p', { class: 'note' }, ui('speed.about')),
      choice(ui('set.sound'), [['on', ui('set.on')], ['off', ui('set.off')]], ambience.enabled ? 'on' : 'off', (v) => ambience.setEnabled(v === 'on')),
      h('h3', {}, ui('set.about')), h('p', { class: 'note' }, ui('set.aboutText')),
    ], [btn(ui('close'), closeSheet, 'main', 'check')], openSettings);
  }

  let toastT = 0;
  function toast(text) {
    const el = $('toast');
    el.textContent = text;
    el.hidden = !text;
    clearTimeout(toastT);
    toastT = setTimeout(() => { el.hidden = true; }, Math.min(7000, 2200 + text.length * 45));
  }

  // ------------------------------------------------------------ walking
  function canWalkTo(item) { return getMode() === 'explore' && !item.underground && !item.wet && scene && scene.nav && !content.noWalk.has(item.id); }
  function walkTo(item) {
    const b = item.bounds;
    const c = [(b[0][0] + b[1][0]) / 2, 0, (b[0][2] + b[1][2]) / 2];
    const { x: cx, z: cz } = director.controls.object.position;
    const n = standBeside(scene.nav, b, levelOf(content, item), [cx, cz]);
    if (!n) return;
    const best = { x: n[0], y: n[1], z: n[2] };
    if (scene.underground) scene.setUnderground(false);
    if (scene.diving) scene.dive(false);
    if (S.tour) S.tour = null;
    fade(() => { director.enterWalk({ faceItem: true, x: best.x, y: best.y, z: best.z, yaw: Math.atan2(-(c[0] - best.x), -(c[2] - best.z)) }); afterWalk(); });
  }
  function setWalk(on) {
    if (!director || (on && director.mode === 'walk') || (!on && director.mode !== 'walk')) return;
    if (!on && stations && stations.seated) stations.leave(true); // out of the cab first (1k)
    if (!on && training.onFoot) training.leave();
    if (on && scene.diving) scene.dive(false); // on foot one is on the deck
    if (on) {
      const open = S.tour || S.quiz || S.game ? null : byId.get(hotspots.open);
      if (open && canWalkTo(open)) { walkTo(open); return; }
      if (S.tour || S.quiz || S.game) leaveActivities();
      const t = director.controls.target;
      const near = director.controls.object.position.distanceTo(t) < 55;
      fade(() => { director.enterWalk(near && t.y < content.walkBelow ? { x: t.x, z: t.z, y: content.floorOf(t.y), yaw: Math.atan2(-(t.x - director.controls.object.position.x), -(t.z - director.controls.object.position.z)) } : { ...scene.place.startWalk }); afterWalk(); });
      toast(ui(touch ? 'walk.touch' : 'walk.keys'));
    } else { director.leaveWalk(); afterWalk(); }
  }
  function afterWalk() { document.body.classList.toggle('walking', director.mode === 'walk'); drawMap(true); syncButtons(); layout(); }

  // what stands in front of the walker
  function findNear() {
    const w = director.walker;
    const o = [w.x, w.eyeY, w.z];
    let best = null;
    for (const it of surface) {
      if (content.around.has(it.id) || !onLevel(content, it, w.y)) continue;
      const b = it.bounds;
      const p = o.map((v, i) => Math.min(Math.max(v, b[0][i]), b[1][i]));
      const d = Math.hypot(p[0] - o[0], (p[1] - o[1]) * 0.5, p[2] - o[2]);
      if (d > 7) continue;
      const dir = [p[0] - o[0], p[2] - o[2]];
      const l = Math.hypot(...dir) || 1;
      const facing = d < 0.6 ? 1 : (-Math.sin(w.yaw) * dir[0] - Math.cos(w.yaw) * dir[1]) / l;
      const aimed = rayBox(o, [-Math.sin(w.yaw) * Math.cos(w.pitch), Math.sin(w.pitch), -Math.cos(w.yaw) * Math.cos(w.pitch)], b) !== null;
      if (facing < 0.35) continue;
      const score = d - facing * 2 - (aimed ? 3 : 0);
      if (!best || score < best.score) best = { it, score };
    }
    return best ? best.it : null;
  }

  // ------------------------------------------------------------ input
  const touch = matchMedia('(pointer: coarse)').matches;
  let press = null;
  canvas.addEventListener('pointerdown', (e) => { press = { x: e.clientX, y: e.clientY, t: performance.now(), id: e.pointerId, moved: false, lx: e.clientX, ly: e.clientY }; });
  window.addEventListener('pointermove', (e) => {
    if (!press || e.pointerId !== press.id) return;
    if (Math.hypot(e.clientX - press.x, e.clientY - press.y) > 7) press.moved = true;
    if (director && director.mode === 'walk') { const k = 0.0052; director.look((press.lx - e.clientX) * k, (press.ly - e.clientY) * k); }
    press.lx = e.clientX;
    press.ly = e.clientY;
  });
  window.addEventListener('pointerup', (e) => {
    const p = press;
    if (!p || e.pointerId !== p.id) return;
    press = null;
    if (p.moved || performance.now() - p.t > 600 || e.target !== canvas) return;
    tap(e.clientX, e.clientY);
  });
  window.addEventListener('pointercancel', () => { press = null; });
  let lastTap = null;
  function tap(x, y) {
    if (!scene || !scene.isReady() || getMode() === 'home') return;
    const now = performance.now();
    const double = lastTap && now - lastTap.t < 340 && Math.hypot(x - lastTap.x, y - lastTap.y) < 28;
    lastTap = { t: now, x, y };
    if (scene.stage === 'pump') return;
    if (geology.running) { geology.tapAt(x, y); return; }
    if (training.running) { training.tapAt(x, y); return; }
    const r = scene.pick(x, y, scene.underground ? deep : scene.diving ? wet : surface);
    if (!r) return;
    if (S.game) { if (r.item) gameTap(r.item.id); return; }
    if (S.quiz) { if (r.item && quizView(S.quiz).question.kind === 'locate' && !quizView(S.quiz).answered) { answerQuiz(S.quiz, r.item.id); after(); } return; }
    if (double && director.mode !== 'walk' && !scene.underground) { director.moveFocus(r.ground || r.item.bounds[0].map((v, i) => (v + r.item.bounds[1][i]) / 2)); return; }
    if (S.tour) return;
    if (r.crew) openCrew(r.crew);
    else if (r.item) openItem(r.item.id);
  }
  function markerTap(id) {
    if (S.game) return gameTap(id);
    if (S.quiz) { answerQuiz(S.quiz, id); return after(); }
    if (hotspots.open === id && S.view === 'item') return closeSheet();
    const t = S.tour;
    openItem(id, { fly: getMode() === 'explore' });
    if (t && S.view === 'item') { S.tour = t; actions.prepend(btn(ui('tour.return'), showStop, 'main', 'prev')); }
    return undefined;
  }

  const keys = new Set();
  const KEY = { KeyW: 'f', ArrowUp: 'f', KeyS: 'b', ArrowDown: 'b', KeyA: 'l', KeyD: 'r', ArrowLeft: 'L', ArrowRight: 'R' };
  const typing = (e) => e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName);
  window.addEventListener('keydown', (e) => {
    if (typing(e)) { if (e.key === 'Escape') e.target.blur(); return; }
    if (getMode() === 'home' || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'Escape') { if (completion && completion.active) completion.close(); else if (talk.open) talk.close(); else if (!sheet.hidden) closeSheet(); else if (S.game) stopGame(); else if (S.quiz) stopQuiz(); else if (director && director.mode === 'walk') setWalk(false); return; }
    if (getMode() !== 'explore') return;
    if (KEY[e.code]) { keys.add(KEY[e.code]); e.preventDefault(); }
    if (e.key === 'Shift') keys.add('run');
    if (e.repeat) return;
    if (training.onFoot && training.hands.key && training.hands.key(e.code)) { e.preventDefault(); return; }
    if (e.code === 'KeyE') { if (training.onFoot) training.hands.best(); else if (S.near) openItem(S.near.id); }
    if (e.code === 'KeyG') { if (S.deed) pass(); else workByHand(); }
    if (e.code === 'KeyH') workByHand();
    if (e.code === 'KeyT' && !$('xTalk').hidden) { talk.toggle(); e.preventDefault(); }
    if (e.code === 'KeyN') setTime(nextTime(scene.time));
    if (e.code === 'KeyV') setThird(!director.third);
    if (e.code === 'KeyF') setWalk(director.mode !== 'walk');
    if (e.key === '+' || e.key === '=') director.zoom(0.7);
    if (e.key === '-') director.zoom(1.4);
  });
  window.addEventListener('keyup', (e) => { keys.delete(KEY[e.code]); if (e.key === 'Shift') keys.delete('run'); });
  window.addEventListener('blur', () => keys.clear());

  const stick = { el: $('stick'), knob: $('stickKnob'), id: null, x: 0, y: 0 };
  const stickMove = (e) => {
    const r = stick.el.getBoundingClientRect();
    const R = r.width / 2;
    let dx = (e.clientX - r.left - R) / (R * 0.8), dy = (e.clientY - r.top - R) / (R * 0.8);
    const l = Math.hypot(dx, dy);
    if (l > 1) { dx /= l; dy /= l; }
    stick.x = dx;
    stick.y = dy;
    stick.knob.style.transform = `translate(${dx * R * 0.55}px,${dy * R * 0.55}px)`;
  };
  stick.el.addEventListener('pointerdown', (e) => { stick.id = e.pointerId; stick.el.setPointerCapture(e.pointerId); stickMove(e); e.preventDefault(); });
  stick.el.addEventListener('pointermove', (e) => { if (e.pointerId === stick.id) stickMove(e); });
  const stickEnd = () => { stick.id = null; stick.x = stick.y = 0; stick.knob.style.transform = ''; };
  stick.el.addEventListener('pointerup', stickEnd);
  stick.el.addEventListener('pointercancel', stickEnd);

  // ------------------------------------------------------------ mini-map
  const map = $('miniMap');
  let mapBase = null;
  function drawMap(force) {
    if (!scene || !scene.nav || director.mode !== 'walk') return;
    const g = scene.nav;
    const c2 = map.getContext('2d');
    if (!mapBase) {
      const k = 4;
      const w = Math.floor(g.nx / k), hh = Math.floor(g.nz / k);
      map.width = w;
      map.height = hh;
      mapBase = c2.createImageData(w, hh);
      const { deckAt } = scene.place; // at sea: what is not part of the rig is water
      for (let j = 0; j < hh; j++) for (let i = 0; i < w; i++) {
        const c = j * k * g.nx + i * k;
        const open = g.open[c >> 3] & (1 << (c & 7));
        const x = g.minX + (i * k + 0.5) * g.cell, z = g.minZ + (j * k + 0.5) * g.cell;
        const water = deckAt && !deckAt([x, 1, z], [0, -1, 0]) && floorAt(g, x, z, 0, 99, 99) === null;
        mapBase.data.set(water ? [16, 66, 98, 235] : open || (deckAt && floorAt(g, x, z, 0, 99, 99) !== null) ? [58, 70, 84, 235] : [150, 172, 190, 255], (j * w + i) * 4);
      }
    }
    void force;
    c2.putImageData(mapBase, 0, 0);
    const w = director.walker;
    const px = ((w.x - g.minX) / (g.nx * g.cell)) * map.width, pz = ((w.z - g.minZ) / (g.nz * g.cell)) * map.height;
    const way = meeting.way;
    if (way) {
      const inset = (v, max) => Math.max(5, Math.min(max - 5, v)); // further away than the map: at its edge
      c2.fillStyle = '#ffb21e';
      c2.strokeStyle = '#06222e';
      c2.lineWidth = 1.5;
      c2.beginPath();
      c2.arc(inset(((way.at[0] - g.minX) / (g.nx * g.cell)) * map.width, map.width), inset(((way.at[2] - g.minZ) / (g.nz * g.cell)) * map.height, map.height), 5, 0, Math.PI * 2);
      c2.fill();
      c2.stroke();
    }
    c2.save();
    c2.translate(px, pz);
    c2.rotate(-w.yaw);
    c2.fillStyle = '#3fd0ff';
    c2.strokeStyle = '#06222e';
    c2.lineWidth = 1.5;
    c2.beginPath();
    c2.moveTo(0, -9);
    c2.lineTo(6.5, 7);
    c2.lineTo(0, 3.5);
    c2.lineTo(-6.5, 7);
    c2.closePath();
    c2.fill();
    c2.stroke();
    c2.restore();
  }
  map.addEventListener('click', (e) => {
    const r = map.getBoundingClientRect();
    const g = scene.nav;
    const x = g.minX + ((e.clientX - r.left) / r.width) * g.nx * g.cell, z = g.minZ + ((e.clientY - r.top) / r.height) * g.nz * g.cell;
    const n = nearestFloor(g, x, z, scene.place.mapHeight ? director.walker.eyeY - 1.68 : 0, 8);
    if (n) fade(() => director.enterWalk({ x: n[0], y: n[1], z: n[2], yaw: director.walker.yaw }));
  });

  // ------------------------------------------------------------ buttons
  function setTime(name) { scene.setTime(name); toast(ui('time.' + name)); syncButtons(); }
  function setThird(on) { director.setThird(on); syncButtons(); }
  const on = (id, fn) => $(id).addEventListener('click', fn);
  on('sheetClose', closeSheet);
  on('xHome', () => { talk.close(); goHome(); });
  on('xSearch', () => (S.view === 'search' ? closeSheet() : openSearch()));
  on('xSettings', () => (S.view === 'settings' ? closeSheet() : openSettings()));
  on('xEnv', () => (S.view === 'settings' ? closeSheet() : openSettings()));
  on('xTime', () => setTime(nextTime(scene.time)));
  on('xSound', () => { ambience.setEnabled(!ambience.enabled); syncButtons(); toast(ui(ambience.enabled ? 'sound.on' : 'sound.off')); });
  on('xTalk', () => talk.toggle());
  $('sheetRead').append(readButton(voice, readAgain));
  on('xMinus', () => director.zoom(1.45));
  on('xPlus', () => director.zoom(0.69));
  on('xAll', () => { if (geology.running) { geology.lookAgain(); return; } if (training.running) { training.lookAgain(); return; } if (S.view === 'pump') { framePump(fly(0.8)); return; } if (S.tour || S.view) closeSheet(); if (scene.underground) surfaceAgain(); else director.overview(fly(1.8)); });
  on('xDive', () => dive(!scene.diving));
  function dive(down) { leaveActivities(); if (director.mode === 'walk') { director.leaveWalk(); afterWalk(); } fade(() => { scene.dive(down); syncButtons(); toast(ui(down ? 'dive.note' : 'dive.up')); }); }
  on('xWalk', () => setWalk(director.mode !== 'walk'));
  // offshore there are two installations; the second one arrives a little later
  const stationBar = $('stationBar');
  function goTo(id, then = null) {
    if (!scene || id === scene.station) return;
    if (!scene.stations[id]) { toast(ui('station.wait')); return; }
    leaveActivities();
    if (then && director.mode === 'walk') { director.leaveWalk(); afterWalk(); }
    fade(() => { if (!changeStation(id)) return; syncButtons(); toast(ui('station.' + id)); if (then) then(); });
  }
  let stationsWere = '';
  function syncStations() {
    const list = Object.entries(scene.stations), hide = list.length < 2 || Boolean(S.game || S.quiz || S.order || /^(ops|geo)/.test(S.view));
    stationsWere = JSON.stringify([scene.station, scene.stations]);
    stationBar.hidden = hide;
    document.body.classList.toggle('has-stations', !hide);
    if (stationBar.children.length !== list.length) stationBar.replaceChildren(...list.map(([id]) => h('button', { type: 'button', data: { station: id }, onclick: () => goTo(id) }, icon(id === 'rig' ? 'jackup' : 'platform'), h('span'))));
    list.forEach(([id, ready], i) => {
      const b = stationBar.children[i];
      b.lastChild.textContent = ui('station.' + id);
      b.disabled = !ready;
      b.title = ready ? '' : ui('station.wait');
      b.setAttribute('aria-pressed', String(id === scene.station));
    });
  }
  on('xThird', () => setThird(!director.third));
  on('xNext', () => { if (S.tour) advance(); else if (content.tours.length) startTour(content.tours[0]); });
  on('xGeo', () => geology.openBlock());
  on('xInspect', () => { if (S.near) openItem(S.near.id); });
  on('xHands', () => workByHand());
  on('xPass', () => pass());
  /** Through the door or onto the ladder in front of the learner. */
  function pass() { const { deed } = S; if (!deed) return; if (deed.run !== climb) noOffers(); deed.run(); }
  /** Up or down the ladder in front of the learner (1h.5); from then on ../nav/climb.js moves the walker. */
  function climb() {
    const w = director.walker;
    if (!S.ladder || !w || w.ride) return;
    startClimb(w, S.ladder.ladder, S.ladder.end);
    S.ladder = S.way = S.deed = null;
    S.rung = 0;
    $('xPass').hidden = true;
    if (!S.climbed) { S.climbed = true; toast(ui(touch ? 'climb.touch' : 'climb.keys')); }
  }
  /** Nothing to do by hand here any more. */
  function noOffers() { S.near = S.machine = S.ladder = S.door = S.way = S.deed = null; $('xInspect').hidden = $('xHands').hidden = $('xPass').hidden = true; }
  function workByHand() { const m = S.machine; if (m) training.beginByHand(m.module, m.item); }
  for (const el of document.querySelectorAll('[data-start]')) el.addEventListener('click', () => {
    const w = el.dataset.start;
    if (w === 'explore') { leaveActivities(); enter(); director.overview(fly(2.2)); toast(ui(touch ? 'fly.touch' : 'fly.keys')); }
    if (tourOf(w)) startTour(w);
    if (w === 'game') startGame('easy');
    if (w === 'quiz') startQuiz();
    if (w === 'console') training.start('cabin', 'console', 'hs-driller-cabin');
    if (w === 'ops') training.openMenu();
    if (w === 'report') { leaveActivities(); enter(); report.open(); }
    if (w === 'lift') training.openMenu('crane');
    if (w === 'place') training.openMenu('jackup');
    if (['wells', 'separator', 'export', 'compressor', 'safety', 'muster', 'helideck'].includes(w)) training.openMenu(w);
    if (w === 'geology') geology.openBlock();
    if (w === 'bit') geology.openDrill();
    if (w === 'hole') geology.openHole();
  });

  function enter() {
    if (getMode() !== 'explore') setMode('explore');
    syncButtons();
    layout();
  }
  function setIcon(id, name) { const b = $(id); if (b.dataset.ico !== name) { b.dataset.ico = name; b.replaceChildren(icon(name), ...[...b.children].filter((c) => c.tagName === 'SPAN')); } }
  function syncButtons() {
    if (!scene) return;
    const walk = director.mode === 'walk';
    setIcon('xTime', { day: 'sun', sunset: 'dusk', night: 'moon' }[scene.time]);
    $('xTime').setAttribute('aria-label', ui('time.label', { name: ui('time.' + scene.time) }));
    setIcon('xSound', ambience.enabled ? 'sound' : 'mute');
    $('xSound').setAttribute('aria-pressed', String(ambience.enabled));
    setIcon('xTalk', voice.canListen() ? 'mic' : 'voice');
    $('xTalk').setAttribute('aria-pressed', String(talk.open));
    $('xTalk').hidden = !content.search || Boolean(S.game || S.quiz);
    if ($('xTalk').hidden) talk.close();
    $('sheetRead').hidden = !voice.canSpeak() || !/^(pump|order|quiz|ops|geo.*)$/.test(S.view);
    $('xEnv').lastChild.textContent = ui('env.' + getEnvironment());
    $('xEnv').setAttribute('aria-label', ui('env.label') + ': ' + ui('env.' + getEnvironment()));
    setIcon('xEnv', ENVIRONMENT_ICON[getEnvironment()]);
    $('xEnv').disabled = Boolean(S.game || S.quiz);
    $('xSearch').hidden = !content.search;
    $('xSearch').disabled = $('xSettings').disabled = Boolean(S.game || S.quiz);
    $('xWalk').lastChild.textContent = ui(walk ? 'walk.off' : 'walk.on');
    setIcon('xWalk', walk ? 'orbit' : 'walk');
    $('xThird').hidden = !walk;
    $('xThird').lastChild.textContent = ui(director.third ? 'walk.first' : 'walk.third');
    for (const id of ['xMinus', 'xPlus']) $(id).hidden = walk;
    $('xNext').hidden = walk || !content.tours.length || Boolean(S.game || S.quiz || S.order || /^(pump|ops|geo)/.test(S.view));
    $('xNext').lastChild.textContent = S.tour && !S.tour.done ? ui('tour.nextShort', { progress: tourView(S.tour).progressText }) : ui('tour.start');
    $('xWalk').hidden = !(scene.nav || walk) || Boolean(S.tour || S.game || S.quiz || S.order || /^(pump|ops|geo)/.test(S.view));
    $('xDive').hidden = !content.dive || walk || Boolean(S.game || S.quiz || S.order || /^(ops|geo)/.test(S.view));
    $('xDive').lastChild.textContent = ui(scene.diving ? 'dive.back' : 'dive.down');
    setIcon('xDive', scene.diving ? 'surface' : 'dive');
    $('dock').classList.toggle('six', ['xDive', 'xWalk', 'xNext'].every((id) => !$(id).hidden)); // three words beside the three icons
    syncStations();
    setIcon('xGeo', 'layers');
    $('xGeo').hidden = Boolean(training.onFoot || S.tour || S.game || S.quiz || S.order || scene.underground || /^(pump|ops|geo)/.test(S.view));
    const under = Boolean(geology && geology.running);
    $('xTime').disabled = under || scene.timeHeld; // held: an exercise keeps its own light
    $('xAll').lastChild.textContent = under ? t('geology.again') : ui('wholeSite');
    $('xAll').setAttribute('aria-label', $('xAll').lastChild.textContent);
    const g = $('hotspotLayer');
    g.classList.toggle('anon', Boolean(S.game || S.quiz));
    document.body.classList.toggle('in-task', Boolean(S.game || S.quiz));
    diag.explore = { view: S.view, tour: S.tour ? S.tour.tourId : null, walking: walk, time: scene.time, voice: voice.provider, canSpeak: voice.canSpeak() };
  }

  // markers per situation: without labels in the easy game, none in the harder game and the quiz
  layer.setFilter((item, p) => {
    if (!scene) return false;
    if (scene.underground) return scene.stage === 'well' && Boolean(item.underground) && !(geology && geology.running);
    if (item.underground || Boolean(item.wet) !== Boolean(scene.diving)) return false;
    if (S.quiz) return false;
    if (S.game) return S.game.level === 'easy' && item.priority < 3;
    if (S.tour) return item.id === hotspots.open;
    if (S.view === 'ops' || training.onFoot) return false;
    if (director.mode === 'walk') return p.distance < (item.priority === 1 ? 38 : 26) && onLevel(content, item, director.walker.y);
    return true;
  });

  // ------------------------------------------------------------ layout: free area for the camera
  function layout() {
    if (!director) return;
    const W = innerWidth, H = innerHeight;
    const rect = (el) => (el && !el.hidden && el.getClientRects().length ? el.getBoundingClientRect() : null);
    const panel = rect($('panel'));
    const sh = sheet.hidden ? null : sheet.getBoundingClientRect();
    const ex = document.body.dataset.step === 'explore';
    const dock = ex ? rect($('dock')) : null; // none while hidden (at the controls of a machine)
    const bar = rect(stationBar) || ($('underBar').hidden ? null : rect($('underBar').lastElementChild)), way = rect($('xGeo')), top = bar && ex ? bar.bottom : $('banner').getBoundingClientRect().bottom;
    const f = { left: 0, top, right: W, bottom: H };
    const controls = rect(document.querySelector('#opHud:not([hidden]):not([data-unit="pickup"]) .op-controls')); // the panel of a machine one sits at (the driver looks straight ahead)
    for (const r of [panel, sh, controls]) {
      if (!r) continue;
      if (r.width > W * 0.7) f.bottom = Math.min(f.bottom, r.top);
      else if (r.left > W * 0.4) f.right = Math.min(f.right, r.left);
      else f.left = Math.max(f.left, r.right);
    }
    if (dock && !sh) f.bottom = Math.min(f.bottom, dock.top);
    const aside = training.aside();
    if (aside) f.top = Math.max(f.top, aside.bottom);
    if (document.body.dataset.step === 'home') { // the start screen keeps the site visible beside its text
      if (W > 700) f.left = W * 0.46; else f.bottom = H * 0.42;
    }
    director.controls.autoRotate = document.body.dataset.step === 'home' && !reducedMotion;
    director.controls.autoRotateSpeed = 0.35;
    if (f.right - f.left < 120) { f.left = 0; f.right = W; }
    if (f.bottom - f.top < 120) f.bottom = f.top + 120;
    director.setFreeArea(f, reducedMotion);
    document.body.classList.toggle('sheet-open', Boolean(sh));
    document.documentElement.style.setProperty('--free-x', Math.round((f.left + f.right) / 2) + 'px');
    const hudR = rect($('taskHud'));
    layer.setBlockers([panel, sh, dock, hudR, ex ? $('topBar').getBoundingClientRect() : null, ex ? bar : null, ex ? way : null]);
  }
  window.addEventListener('resize', () => requestAnimationFrame(layout));

  training = createTrainingUi({
    scene, syncButtons, show, hud, toast, ambience, touch, walking: () => afterWalk(), layout, btn, voice, fade, goInside, enter, reducedMotion, storage: localStore(), openReport: () => report.open(),
    hide() { S.view = null; S.redraw = null; sheet.hidden = true; layout(); },
    prepare({ walking = false } = {}) { leaveActivities(); if (scene.loads) scene.loads.lay(); if (director.mode === 'walk' && !walking) { director.leaveWalk(); afterWalk(); } },
    /** A lesson that belongs to another installation (or above the water) begins there. */
    visit(station) { if (station && scene.station !== station) changeStation(station); if (scene.diving) scene.dive(false); },
    onLeave(itemId) { hideSheet(); layer.sync(); syncButtons(); const it = byId.get(itemId); if (it && director.mode !== 'walk') lookAt(it, null, 0.9); },
    openCutaway: () => openPump(),
    /** On foot the lines of the lesson carry the helper too: the bar above is hidden there. */
    hudButtons: () => [h('button', { type: 'button', class: 'round', 'aria-label': ui('talk.open'), data: { talk: '1' }, onclick: () => talk.toggle() }, icon(voice.canListen() ? 'mic' : 'voice')), voice.canSpeak() ? readButton(voice, readAgain) : null],
  });

  const report = createReport({ show, btn, toast, progress: training.progress, quiz: quizMemory, close: () => closeSheet(), openModule: (id) => training.openMenu(id), startQuiz: () => startQuiz() });
  geology = createGeologyUi({
    scene, syncButtons, show, layout, btn, voice, fade, enter, reducedMotion,
    prepare() { leaveActivities(); if (director.mode === 'walk') { director.leaveWalk(); afterWalk(); } },
    onLeave() { hideSheet(); surfaceAgain(); layer.sync(); syncButtons(); },
    atSea: () => getEnvironment() === 'offshore',
  });

  const stand = () => { if (director.mode === 'walk') { director.leaveWalk(); afterWalk(); } };
  const speed = scene && createSpeedCheck({
    scene, diag, show, btn, enter, close: () => { if (!sheet.hidden) closeSheet(); },
    goto: { // each returns true, or a function that tells when the view is there
      clear() { leaveActivities(); if (scene.diving) scene.dive(false); stand(); },
      overview() { director.overview(0); return true; },
      walk() { director.enterWalk({ ...scene.place.startWalk }); afterWalk(); return true; },
      dive() { scene.dive(true); return true; },
      platform() { return () => Boolean(scene.stations.platform) && (scene.station === 'platform' || (changeStation('platform') && Boolean(director.overview(0) || true))); },
      rocks() { geology.openBlock(); return () => scene.stage === 'geo'; },
    },
  });

  // static labels of the schematic well
  const wellEls = WELL_LABELS.map(([, , , key]) => { const el = h('span', { class: 'well-label' }, t('scene.well.' + key)); $('wellLabels').append(el); return el; });
  const wellPts = WELL_LABELS.map((l) => l.slice(0, 3));
  const wellOut = [];

  // depths beside the chain of the marker buoy or a leg of the platform (underwater view)
  let seaEls = [], seaPts = [], marksOf = null;
  const seaOut = [];
  function drawMarks() {
    marksOf = scene.station;
    seaPts = scene.marks.map((m) => m.at);
    seaEls = scene.marks.map((m) => h('span', { class: 'well-label' + (m.end ? ' end' : '') }, t('scene.sea.' + (m.end || 'depth'), { n: m.depth })));
    $('seaLabels').replaceChildren(...seaEls);
  }

  // 1k: the cabs and operator positions of the machines in the onshore field (./operate.js)
  const stations = scene && 'fieldOps' in scene ? createOperate({ scene, director, toast, fade, onChange: (id) => { if (id && director.third) setThird(false); noOffers(); layout(); } }) : null;
  let tick = 0;
  /** Every drawn frame. s: { model (snapshot), strokes, on } */
  function update(s, dt) {
    S.model = s.model;
    if (!scene) return;
    if (stations && scene.fieldOps && scene.fieldOps.site) stations.frame(dt);
    scene.showFlow(getMode() !== 'explore' || training.flow || Boolean(S.tour && /mud/.test(S.tour.tourId)));
    training.frame(dt);
    geology.frame(dt);
    const ex = getMode() === 'explore';
    const f = (keys.has('f') ? 1 : 0) - (keys.has('b') ? 1 : 0) - stick.y;
    const r = (keys.has('r') ? 1 : 0) - (keys.has('l') ? 1 : 0) + stick.x;
    const turn = (keys.has('L') ? 1 : 0) - (keys.has('R') ? 1 : 0);
    const run = keys.has('run') || Math.hypot(stick.x, stick.y) > 0.97;
    if (director.mode === 'walk') {
      const over = scene.crossing; // over the bridge to the other installation, without a break
      if (over) { leaveActivities(); if (changeStation(over, { onFoot: true })) { syncButtons(); toast(ui('station.' + over)); } }
      Object.assign(director.input, { forward: ex ? f : 0, right: ex ? r : 0, run });
      if (training.onFoot) training.hands.frame(dt, director.input);
      if (things) { things.frame(dt, director.input); meeting.frame(dt, director.input); }
      if (doorHand) doorHand.frame(dt, director.input, (!training.onFoot || !training.hands.busy) && !(things.busy || things.full));
      if (turn) director.look(turn * dt * 1.7, 0);
      const { ride } = director.walker;
      if (ride && ride.rungs !== S.rung) { S.rung = ride.rungs; ambience.hand('rung'); }
      Object.assign(director.pan, { forward: 0, right: 0 });
    } else Object.assign(director.pan, ex && !scene.underground ? { forward: f, right: r - turn, run } : { forward: 0, right: 0 });
    tick += dt;
    if (tick > 0.12) {
      tick = 0;
      if (JSON.stringify([scene.station, scene.stations]) !== stationsWere) syncStations();
      if (soon && scene.stations[soon.station]) { const { station, begin } = soon; soon = null; fade(() => { if (scene.station === station || changeStation(station)) begin(); }); }
      if (S.live.length) updateLive();
      if (director.mode === 'walk') {
        const w = director.walker, still = !w.ride && !(doorHand && doorHand.busy) && !(things && things.busy), n = still ? findNear() : null;
        const free = still && !training.running && !S.tour, d = free && doorHand ? doorHand.near(w) : null, machine = scene.hands && free && !d ? workNear(w) : null, at = scene.ladders && free && !d ? ladderNear(scene.ladders, w) : null;
        const work = things && things.held ? null : machine, l = at && (!work || (work.n !== undefined && climbsRather(at, w, beginAt(work.module, work.n).yaw))) ? at : null, m = l ? null : work;
        if ((m && m.item) !== (S.machine && S.machine.item)) { S.machine = m; $('xHands').hidden = !m; }
        S.ladder = l;
        S.door = d;
        // one button for what the hands or the feet can do here, the nearest wish first
        const calm = free && !S.game && !S.quiz && !training.onFoot, who = calm && !things.held ? meeting.near(w) : null, load = calm ? things.offer(w, { door: d, ladder: l, machine, talk: Boolean(who) }) : null;
        const seat = calm && !things.held && !d && !l && stations ? stations.near(w) : null; // a cab or an operator position (1k)
        const deed = d && !(load && things.full) ? { key: 'ui.door.open', run: () => doorHand.use(d) } : load ? { ...load, key: 'talk.' + load.key } : who ? { key: 'talk.talk', run: () => meeting.open(who) } : l ? { key: l.end === 'top' ? 'ui.climb.down' : 'ui.climb.up', run: climb } : seat ? { key: 'fieldops.enter.' + seat.id, run: () => stations.enter(seat.id) } : null, way = deed && deed.key;
        if (way !== S.way) { S.way = way; $('xPass').hidden = !way; if (way) $('xPass').lastChild.textContent = t(way); }
        S.deed = deed;
        if (n !== S.near) { S.near = n; $('xInspect').hidden = !n; if (n) $('xInspect').lastChild.textContent = n.label; }
        drawMap(false);
        heed();
      } else if (S.near || S.machine || S.deed) noOffers();
      const c = director.controls.object.position;
      if (scene.doors) for (const e of scene.doors.heard()) if (e.what === 'latch') ambience.hand('shut', loudness(Math.hypot(c.x - e.at[0], c.y - e.at[1], c.z - e.at[2]), 3));
      ambience.update({ pos: c.toArray(), strokes: s.strokes, stride: director.walker ? director.walker.stride : 0, walking: director.mode === 'walk' && director.walker.moving, underground: scene.underground || scene.diving, quiet: scene.doors ? scene.doors.quiet(c.x, c.y, c.z) : 0, sea: content.sea === undefined ? null : content.sea, machines: content.machines, rotor: scene.rotor });
    }
    for (const [box, on] of [['wellLabels', scene.stage === 'well' && !geology.running], ['pumpLabels', scene.stage === 'pump']]) if ($(box).hidden === on) $(box).hidden = !on;
    if ($('seaLabels').hidden === scene.diving || (scene.diving && marksOf !== scene.station)) { $('seaLabels').hidden = !scene.diving; drawMarks(); }
    if (scene.diving) placeText(seaEls, seaPts, seaOut);
    layer.setTexts(scene.diving ? seaEls : drawGoal() ? [goalEl] : []);
    if (scene.stage === 'well') placeText(wellEls, wellPts, wellOut);
    if (scene.stage === 'pump') {
      placeText(pumpLabels, pumpPts, pumpOut);
      const pose = scene.pumpRun.pose;
      if (pose && S.pumpStage && pose.stage !== S.pumpWas) { S.pumpWas = pose.stage; S.pumpStage.firstChild.textContent = ui('pump.now', { stage: STAGES[pose.stage].title.toLowerCase() }); S.pumpStage.lastChild.textContent = STAGES[pose.stage].text; }
    }
  }
  /** What somebody of the crew has asked the player to bring, or who is waiting for it: a word on the picture and a dot on the map. */
  function drawGoal() {
    const way = meeting && director.mode === 'walk' && !scene.underground ? meeting.way : null, w = director.walker;
    if ($('goalLabel').hidden === Boolean(way)) $('goalLabel').hidden = !way;
    if (!way) return false;
    const words = t('talk.goal', { what: way.person ? crewCard(way.person).title : t('talk.what.' + way.thing.kind), n: Math.round(Math.hypot(way.at[0] - w.x, way.at[2] - w.z)) });
    placeText([goalEl], [way.at], goalOut);
    // not in the picture: at its edge, with an arrow to the side where one has to turn
    let side = 0;
    if (goalEl.style.visibility === 'hidden') {
      const a = Math.atan2(-(way.at[0] - w.x), -(way.at[2] - w.z)) - w.yaw, r = Math.atan2(Math.sin(a), Math.cos(a)), { width, height } = scene.viewport;
      side = Math.abs(r) > 0.3 ? Math.sign(r) : 0; // 1: to the left
      const wide = goalEl.offsetWidth;
      goalEl.style.transform = `translate(${(side > 0 ? 48 : side < 0 ? width - wide + 32 : (width - wide) / 2 + 40).toFixed(1)}px,${(height * 0.42).toFixed(1)}px)`;
      goalEl.style.visibility = '';
    }
    const now = side > 0 ? '← ' + words : side < 0 ? words + ' →' : words;
    if (goalEl.textContent !== now) goalEl.textContent = now;
    goalEl.classList.toggle('aside', side !== 0);
    return true;
  }
  /** On foot: a vehicle that has to wait for the walker sounds its horn, and nobody stands below a load. */
  /** Where the hands could begin to work: a machine, or a cabinet with things to take. */
  function workNear(w) {
    const { carries, list } = scene.hands;
    if (carries && atCabinet(carries, w, CARRY[carries].near)) return { module: carries, item: CARRY[carries].item };
    return list ? machineNear(w.x, w.y, w.z, getEnvironment()) : null;
  }
  function heed() {
    const T = scene.traffic, w = director.walker;
    if (!T || !w) return;
    const v = T.waiting, load = T.bodies.above(w.x, w.y, w.z), now = load && training.onFoot ? '' : load ? 'walk.load' : v && v.seconds > 1.2 ? 'walk.car' : '';
    if (now && now !== S.heed) {
      toast(ui(now));
      if (!load) { const b = T.bodies.get(v.id); ambience.horn(Math.hypot(b.x - w.x, b.z - w.z)); }
    }
    S.heed = now;
  }
  /** Everything on the screen again, in the language that was just chosen. */
  function redraw() {
    voice.stop();
    $('toast').hidden = true;
    wellEls.forEach((el, i) => { el.textContent = t('scene.well.' + WELL_LABELS[i][3]); });
    pumpLabels.forEach((el, i) => { el.textContent = PUMP_PARTS[i].name; });
    if (scene) drawMarks();
    geology.drawBar();
    S.pumpWas = '';
    if (S.near) $('xInspect').lastChild.textContent = S.near.label;
    if (S.way) $('xPass').lastChild.textContent = t(S.way);
    const top = body.scrollTop, open = Boolean(body.querySelector('details[open]'));
    if (S.game) drawGame();
    else if (S.quiz) drawQuiz();
    else if (S.redraw) S.redraw();
    if (training.onFoot && !S.redraw) training.redrawHud();
    if (open && body.querySelector('details')) body.querySelector('details').open = true;
    body.scrollTop = top;
    syncButtons();
  }
  /** Another environment is chosen: its places, its map. The loading of the scene follows in main.js. */
  function useEnvironment() {
    reset();
    if (meeting) meeting.forget();
    useContent();
    mapBase = null;
    syncButtons();
  }
  function reset() {
    talk.close();
    leaveActivities();
    if (scene && scene.diving) scene.dive(false);
    if (director && director.mode === 'walk') { director.leaveWalk(); afterWalk(); }
    keys.clear();
    noOffers();
    S.near = S.machine = null;
  }

  for (const [id, name] of [['sheetClose', 'close'], ['xHome', 'menu'], ['xSearch', 'search'], ['xSettings', 'gear'], ['xMinus', 'minus'], ['xPlus', 'plus'], ['xAll', 'map'], ['xThird', 'person'], ['xNext', 'next'], ['xInspect', 'eye'], ['xHands', 'hand'], ['hotspotToggle', 'labels']]) setIcon(id, name);
  syncButtons();
  return { stations, completion, talk, useEnvironment, tick: (dt) => training.tick(dt), loop: () => training.loop(), update, reset, redraw, layout, markerTap, openItem, openCrew, openPump, training, geology, speed, goInside, startTour, startGame, startQuiz, setWalk, run, enter, syncButtons, voice, ambience, state: S };
}
