import { FIXED_DT, PARAMS, createState, step as stepModel, snapshot } from './sim/circulation.js';
import { createSession, dispatch, tick, view } from './sim/flowLab.js';
import { createFreePlay, dispatchFreePlay, tickFreePlay, viewFreePlay, createModeState, selectMode, returnHome } from './sim/freePlay.js';
import { labLog, labSteps, labSummary, labView } from './learn/labText.js';
import { getLang, missing, onLang, setLang, t } from './i18n/i18n.js';
import { languageSwitch } from './ui/loadScreen.js';
import { createScene } from './scene/shell.js';
import { contentOf } from './learn/content.js';
import { createHotspotState, useCatalogue } from './learn/hotspots.js';
import { createLoadTracker } from './core/loadTracker.js';
import { planOf } from './core/loadPlan.js';
import { getEnvironment, onEnvironment, setEnvironment } from './core/environments.js';
import { environmentSwitch } from './ui/environmentSwitch.js';
import { createHotspotLayer } from './ui/hotspotLayer.js';
import { createExplore } from './app/explore.js';
import { ADDONS } from './core/addons.js';
import { createAddons, createAddonStore } from './app/addons.js';

/** Starts the application; called once by boot.js. tracker and screen belong to the loading screen. */
export function start({ tracker, screen }) {
let session = createSession();
let freePlay = createFreePlay();
let siteModel = createFreePlay(); // illustrative circulation shown while exploring the site
const modes = createModeState();
const homeModel = createState();
const $ = (id) => document.getElementById(id);
const diag = (window.__USE_DIAG = { sceneOk: false, sceneError: null, frames: 0, step: 'home' });

let scene = null;
try {
  scene = createScene($('scene'));
  diag.sceneOk = true;
} catch (err) {
  diag.sceneError = String(err && err.message ? err.message : err);
  document.body.classList.add('no-scene');
}

// Equipment markers and the explorable site (presentation only). Markers appear once the rig is
// shown, in a mode, while no modal overlay is open. A failure in this layer switches it off and
// leaves the driller panel, the scene and the simulation running.
const hotspots = createHotspotState(contentOf(getEnvironment()).hotspots);
let anchors = hotspots.list.map((h) => h.anchor);
const projected = [];
let overlayOpen = true;
let hotspotLayer = null;
let explore = null;
try {
  hotspotLayer = createHotspotLayer({
    state: hotspots,
    onTap: (id) => { if (explore) explore.markerTap(id); },
    onChange: (v) => { diag.hotspots = { total: v.total, enabled: v.enabled, open: v.open, viewed: v.viewed, shown: diag.hotspots ? diag.hotspots.shown : 0 }; },
  });
  if (scene) {
    explore = createExplore({
      scene, hotspots, layer: hotspotLayer, diag, getMode: () => modes.current, setMode: startMode, goHome,
      command: (action) => { dispatchFreePlay(siteModel, action); render(true); },
      usePlaces,
      reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
    });
    if (/[?&]debug\b/.test(location.search)) window.__USE_APP = { scene, explore, hotspots, i18n: { t, setLang, getLang, missing }, environment: { get: getEnvironment, set: setEnvironment } };
  }
} catch (err) {
  hotspotLayer = null;
  explore = null;
  diag.hotspotError = String(err && err.message ? err.message : err);
}
// Loading (1e.1): the start buttons of the 3D site open as soon as the rig stands. Everything
// else (driller panel, Guided Lab, Free Play) works without the 3D scene.
const allow3d = (on) => { for (const el of document.querySelectorAll('[data-start], [data-addon]')) el.disabled = !on; };
allow3d(false);
diag.load = () => tracker.snapshot();
function load3d() {
  const id = getEnvironment();
  scene.load({ environment: id, tracker, onInteractive: () => { if (explore) allow3d(true); if (!scene.lost) screen.close(); render(true); } })
    .then((ok) => { if (ok === false && id === getEnvironment() && !scene.isReady()) screen.failed(); });
}
/** The places that can be explored now, with their markers; offshore every installation has its own (1g.5b). */
function usePlaces(list) {
  useCatalogue(hotspots, list);
  anchors = list.map((h) => h.anchor);
  if (hotspotLayer) hotspotLayer.rebuild();
}
/** Loads the chosen environment behind the loading screen. */
function toEnvironment(id) {
  const plan = planOf(id);
  tracker = createLoadTracker(plan.stages, plan.tasks);
  tracker.done('app'); // the application itself is here already
  document.body.classList.remove('no-scene');
  allow3d(false);
  screen.begin(tracker, id);
  load3d();
}
// Another environment (1g.1): one application, one scene at a time. The language, the progress of
// the lessons, the picture quality and the mode stay as they are; only the world is exchanged,
// behind the same loading screen, with the same retry and ways out.
onEnvironment((id) => {
  document.body.dataset.environment = id;
  if (modes.current !== 'explore' && modes.current !== 'home') goHome();
  if (explore) explore.useEnvironment(); else usePlaces(contentOf(id).hotspots);
  if (scene) toEnvironment(id);
  render(true);
});
document.body.dataset.environment = getEnvironment();
screen.on({ skip: () => { document.body.classList.toggle('no-scene', !scene || !scene.isReady()); screen.close(); }, retry: scene ? load3d : null, other: () => setEnvironment('onshore') });
if (scene) {
  let stuck = 0;
  scene.onContext((state) => {
    clearTimeout(stuck);
    if (state === 'lost') { screen.lost(); stuck = setTimeout(() => screen.stuck(), 9000); } else screen.restored(scene.isReady());
  });
  load3d();
} else screen.noGl();

// Optional add-ons (src/core/addons.js): none in the normal build. While one runs, the page of the
// simulator is hidden and its models stand still; afterwards the environment is loaded again.
const addonRoot = document.createElement('div');
addonRoot.className = 'addon-root';
let addonNote = null, timeBefore = 'day'; // addonNote: the add-on that failed
const addons = createAddons({
  list: scene ? ADDONS : [],
  makeHost: (item, { exit, fail }) => ({
    root: addonRoot, exit, fail, scene, store: createAddonStore(item.id), lang: getLang, onLang,
    reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
  }),
  onOpen() {
    goHome();
    addonNote = null;
    timeBefore = scene.time;
    document.body.classList.add('addon-open');
    document.body.append(addonRoot);
  },
  onClose(item, error) {
    const wasOpen = addonRoot.isConnected;
    addonRoot.replaceChildren();
    addonRoot.remove();
    document.body.classList.remove('addon-open');
    if (error) { addonNote = item; diag.addonError = item.id + ': ' + String((error && error.message) || error); }
    if (wasOpen) {
      scene.setTime(timeBefore, 0);
      if (scene.environment !== getEnvironment()) { if (explore) explore.useEnvironment(); toEnvironment(getEnvironment()); }
      if (explore) explore.layout();
    }
    drawAddons();
    render(true);
  },
});
function drawAddons() {
  $('homeAddons').hidden = !addons.list.length;
  $('homeAddons').replaceChildren(...addons.list.flatMap((a) => {
    const b = document.createElement('button'), name = document.createElement('b'), about = document.createElement('span');
    Object.assign(b, { type: 'button', className: 'mode-alt', onclick: () => addons.open(a.id) });
    b.dataset.addon = a.id;
    b.disabled = !scene || !scene.isReady();
    name.textContent = a.title[getLang()];
    about.textContent = addonNote === a ? t('ui.addonFailed') : a.about[getLang()];
    b.append(name, ' ', about);
    return [b];
  }));
}
if (window.__USE_APP) window.__USE_APP.addons = addons;
if (addons.list.length) {
  drawAddons();
  onLang(drawAddons);
}

function startMode(nextMode) {
  if (!selectMode(modes, nextMode)) return;
  if (nextMode === 'guided') session = createSession();
  if (nextMode === 'freePlay') freePlay = createFreePlay();
  if (nextMode === 'explore') { siteModel = createFreePlay(); dispatchFreePlay(siteModel, 'start'); } // the site is alive when you enter
  else if (explore) explore.reset();
  render(true);
  if (nextMode !== 'explore' && explore) scene.director.overview(0);
}
function goHome() {
  returnHome(modes);
  if (explore) { explore.reset(); scene.director.overview(1.6); }
  session = createSession();
  freePlay = createFreePlay();
  render(true);
}
function act(action) {
  if (modes.current === 'guided') dispatch(session, action);
  else if (modes.current === 'freePlay') dispatchFreePlay(freePlay, action);
  render(true);
}
for (const el of document.querySelectorAll('[data-act]')) el.addEventListener('click', () => act(el.dataset.act));
for (const el of document.querySelectorAll('[data-mode]')) el.addEventListener('click', () => startMode(el.dataset.mode));
$('guideAction').addEventListener('click', (e) => act(e.currentTarget.dataset.act));
$('homeBtn').addEventListener('click', goHome);
$('overlayHomeBtn').addEventListener('click', goHome);

// Everything below the notice starts where it really ends: one line in English, often two in Russian (1d.9).
const fitBanner = () => {
  const el = $('banner'), top = parseFloat(getComputedStyle(el).paddingTop) - 6; // the part under the status bar
  document.documentElement.style.setProperty('--banner-h', Math.max(24, Math.round(el.offsetHeight - (top > 0 ? top : 0))) + 'px');
};
fitBanner();
if (typeof ResizeObserver === 'function') new ResizeObserver(() => { fitBanner(); if (explore) explore.layout(); }).observe($('banner'));

// Input diagnostics for the Android smoke test: did a tap reach the page, and on which element?
// Passive capture listeners only record; they never change or block input handling.
const inputStamp = (e) => {
  const t = e.target && e.target.closest ? e.target.closest('[id]') : null;
  return { id: t ? t.id : null, atMs: Math.round(performance.now()), frame: diag.frames };
};
document.addEventListener('pointerdown', (e) => { diag.lastPointerDown = inputStamp(e); }, { capture: true, passive: true });
document.addEventListener('click', (e) => { diag.lastClick = inputStamp(e); }, { capture: true, passive: true });
// pointerup / pointercancel / contextmenu tell a long press (no click) apart from a lost event
for (const [type, key] of [['pointerup', 'lastPointerUp'], ['pointercancel', 'lastPointerCancel'], ['contextmenu', 'lastContextMenu']]) {
  document.addEventListener(type, (e) => { diag[key] = inputStamp(e); }, { capture: true, passive: true });
}

$('steps').innerHTML = labSteps().map((s, i) => '<li data-i="' + i + '"><span>' + (i + 1) + '</span></li>').join('');
const stepDots = [...$('steps').children];
const nameSteps = () => labSteps().forEach((s, i) => { stepDots[i].title = s.title; });
nameSteps();
$('homeLang').replaceChildren(languageSwitch());
$('homeEnv').replaceChildren(environmentSwitch());
onLang(() => { nameSteps(); render(true); if (explore) explore.redraw(); });
const bar = (el, frac) => (el.style.width = (Math.max(0, Math.min(1, frac)) * 100) + '%');
const maxFlow = PARAMS.spmMax * PARAMS.displacementGalPerStroke;
const HINT = { start: 'start', stop: 'stop' };
let lastKey = '';

function render(force = false) {
  const mode = modes.current;
  let v;
  if (mode === 'guided') v = view(session);
  else if (mode === 'freePlay') v = viewFreePlay(freePlay);
  else if (mode === 'explore') v = viewFreePlay(siteModel);
  else v = { phase: 'home', stepId: 'home', model: snapshot(homeModel), feedback: null, completed: 0, summary: null };
  v = labView(v); // adds heading, title, instruction, explanation, feedback.text and action
  const m = v.model;
  const events = mode === 'freePlay' ? freePlay.model.events : mode === 'guided' ? session.model.events : homeModel.events;
  diag.step = mode === 'guided' ? v.stepId : mode;
  document.body.dataset.step = diag.step;

  $('status').textContent = t('ui.status.' + (m.pumpOn ? 'on' : m.spm > 0 ? 'stopping' : 'off'));
  $('status').className = 'status ' + (m.pumpOn ? 'on' : 'off');
  $('target').textContent = m.targetSpm;
  $('spm').textContent = m.spm.toFixed(0);
  $('flowIn').textContent = m.flowInGpm;
  $('flowOut').textContent = m.flowOutGpm;
  $('spp').textContent = m.sppPsi;
  $('pit').textContent = m.pitBbl.toFixed(1);
  $('strokes').textContent = m.strokes;
  $('time').textContent = m.time.toFixed(1);
  bar($('spmBar'), m.spm / PARAMS.spmMax);
  bar($('flowInBar'), m.flowInGpm / maxFlow);
  bar($('flowOutBar'), m.flowOutGpm / maxFlow);
  bar($('sppBar'), m.sppPsi / 3000);

  const key = [mode, v.phase, v.stepId, v.ready, m.pumpOn, events.length, v.feedback ? v.feedback.text + v.feedback.ok : ''].join('|');
  if (!force && key === lastKey) return v;
  const stepChanged = !lastKey.startsWith(mode + '|' + v.phase + '|' + v.stepId + '|');
  lastKey = key;
  if (stepChanged && mode !== 'home') $('panel').scrollTop = 0;

  overlayOpen = mode === 'home' || (mode === 'guided' && v.phase !== 'active');
  $('overlay').hidden = !overlayOpen;
  $('home').hidden = mode !== 'home';
  $('briefing').hidden = !(mode === 'guided' && v.phase === 'briefing');
  $('complete').hidden = !(mode === 'guided' && v.phase === 'complete');
  $('panel').hidden = mode === 'home' || mode === 'explore';
  $('homeBtn').hidden = mode === 'home';
  $('overlayHomeBtn').hidden = mode === 'home';
  $('restartBtn').hidden = !(mode === 'guided' && v.phase === 'active');
  $('freeResetBtn').hidden = mode !== 'freePlay';
  $('steps').hidden = mode !== 'guided';
  $('why').hidden = mode !== 'guided';

  stepDots.forEach((d, i) => {
    d.className = i < (v.completed || 0) ? 'done' : mode === 'guided' && v.phase === 'active' && i === v.stepNumber - 1 ? 'current' : '';
    d.setAttribute('aria-current', d.className === 'current' ? 'step' : 'false');
  });
  $('stepTitle').textContent = v.heading;
  $('stepInstruction').textContent = v.instruction;
  $('stepExplanation').textContent = v.explanation;
  $('feedback').textContent = v.feedback ? v.feedback.text : '';
  $('feedback').className = 'feedback ' + (v.feedback ? (v.feedback.ok ? 'ok' : 'bad') : '');
  const ga = v.action;
  const button = $('guideAction');
  button.hidden = !ga;
  if (ga) {
    button.textContent = ga.label;
    button.dataset.act = ga.act;
    button.classList.toggle('waiting', ga.waiting);
    button.setAttribute('aria-disabled', String(ga.waiting));
  }
  for (const el of document.querySelectorAll('.controls [data-act]')) {
    const hint = mode === 'guided' && v.phase === 'active' && el.dataset.act === HINT[v.stepId] && !(v.stepId === 'stop' && !m.pumpOn);
    el.classList.toggle('hint', hint);
  }
  const row = (tag, parts) => { const el = document.createElement(tag); el.append(...parts); return el; };
  $('log').replaceChildren(...labLog(events).map((line) => row('li', [line])));
  if (v.summary) $('summaryBody').replaceChildren(...labSummary(v.summary).map(([k, val]) => row('tr', [row('th', [k]), row('td', [val])])));
  if (explore) { explore.layout(); explore.syncButtons(); }
  return v;
}

// Hotspot markers follow the camera of the frame just drawn. A failure here only switches the
// markers off; it never stops the render loop or the simulation.
function updateHotspots(model, strokes, dt) {
  try {
    if (explore) explore.update({ model, strokes }, dt);
    const on = !overlayOpen && modes.current !== 'home' && scene.isReady();
    const shown = hotspotLayer.update(scene.project(anchors, projected), scene.viewport, on);
    if (diag.hotspots) diag.hotspots.shown = shown;
  } catch (err) {
    diag.hotspotError = String(err && err.message ? err.message : err);
    try { hotspotLayer.update([], scene.viewport, false); } catch (e2) { /* layer stays as it is */ }
    hotspotLayer = null;
  }
}

let acc = 0;
let last = performance.now();
function frame(now) {
  // UI-thread stall diagnostics (read by the Android smoke test): longest gap between frames.
  const gap = now - last;
  if (gap > (diag.maxFrameGapMs || 0)) {
    diag.maxFrameGapMs = Math.round(gap);
    // when the longest stall ended (ms since page start) and what the app was doing
    diag.maxFrameGapAt = { atMs: Math.round(now), step: diag.step, assets: diag.assets };
  }
  if (gap > 2000) {
    diag.stalls = (diag.stalls || 0) + 1;
    // every stall over 2 s (last 6): when it ended, how long it was, what the app was doing
    const log = diag.stallLog || (diag.stallLog = []);
    log.push({ atMs: Math.round(now), gapMs: Math.round(gap), step: diag.step, assets: diag.assets });
    if (log.length > 6) log.shift();
  }
  const dt = Math.min(gap / 1000, 0.25);
  last = now;
  if (addons.active) {
    addons.run(dt, () => { if (scene) scene.render({ ...snapshot(homeModel), strokesExact: homeModel.strokes }, dt); });
    diag.frames += 1;
    requestAnimationFrame(frame);
    return;
  }
  acc += dt;
  while (acc >= FIXED_DT) {
    if (modes.current === 'guided') tick(session);
    else if (modes.current === 'freePlay') tickFreePlay(freePlay);
    else if (modes.current === 'explore') { tickFreePlay(siteModel); if (explore) explore.tick(FIXED_DT); }
    else stepModel(homeModel);
    acc -= FIXED_DT;
  }
  const v = render();
  if (scene) {
    try {
      const strokes = modes.current === 'guided' ? session.model.strokes : modes.current === 'freePlay' ? freePlay.model.strokes : modes.current === 'explore' ? siteModel.model.strokes : homeModel.strokes;
      // a lesson with a mud loop of its own (circulation, driller's cabin) drives the site while it runs
      const loop = modes.current === 'explore' && explore ? explore.loop() : null;
      // 1i: while a completion is examined it is drawn in place of the world; the simulation runs on
      if (explore && explore.completion && explore.completion.active) explore.completion.render(dt);
      else {
        const drawn = scene.render(loop || { ...v.model, strokesExact: strokes }, dt);
        if (drawn && hotspotLayer) updateHotspots(v.model, strokes, dt);
      }
    } catch (err) {
      diag.sceneOk = false;
      diag.sceneError = String(err && err.message ? err.message : err);
      scene = null;
    }
  }
  diag.frames += 1;
  requestAnimationFrame(frame);
}
render(true);
requestAnimationFrame(frame);
}
