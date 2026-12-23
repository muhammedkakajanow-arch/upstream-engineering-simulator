import { FIXED_DT, PARAMS, createState, step as stepModel, snapshot } from './sim/circulation.js';
import { createSession, dispatch, tick, view, STEPS } from './sim/flowLab.js';
import { createFreePlay, dispatchFreePlay, tickFreePlay, viewFreePlay, createModeState, selectMode, returnHome } from './sim/freePlay.js';
import { createRigScene } from './scene/rig.js';
import { HOTSPOTS } from './learn/equipmentCatalogue.js';
import { createHotspotState } from './learn/hotspots.js';
import { createHotspotLayer } from './ui/hotspotLayer.js';
import { createExplore } from './app/explore.js';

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
  scene = createRigScene($('scene'), { tracker });
  diag.sceneOk = true;
} catch (err) {
  diag.sceneError = String(err && err.message ? err.message : err);
  document.body.classList.add('no-scene');
}

// Equipment markers and the explorable site (presentation only). Markers appear once the rig is
// shown, in a mode, while no modal overlay is open. A failure in this layer switches it off and
// leaves the driller panel, the scene and the simulation running.
const hotspots = createHotspotState(HOTSPOTS);
const anchors = HOTSPOTS.map((h) => h.anchor);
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
      reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
    });
    if (/[?&]debug\b/.test(location.search)) window.__USE_APP = { scene, explore, hotspots };
  }
} catch (err) {
  hotspotLayer = null;
  explore = null;
  diag.hotspotError = String(err && err.message ? err.message : err);
}
// Loading (1e.1): the start buttons of the 3D site open as soon as the rig stands. Everything
// else (driller panel, Guided Lab, Free Play) works without the 3D scene.
const allow3d = (on) => { for (const el of document.querySelectorAll('[data-start]')) el.disabled = !on; };
allow3d(false);
diag.load = () => tracker.snapshot();
function load3d() {
  scene.load({ onInteractive: () => { if (explore) allow3d(true); if (!scene.lost) screen.close(); render(true); } })
    .then((ok) => { if (!ok && !scene.isReady()) screen.failed(); });
}
screen.on({ skip: () => { document.body.classList.toggle('no-scene', !scene || !scene.isReady()); screen.close(); }, retry: scene ? load3d : null });
if (scene) {
  let stuck = 0;
  scene.onContext((state) => {
    clearTimeout(stuck);
    if (state === 'lost') { screen.lost(); stuck = setTimeout(() => screen.stuck(), 9000); } else screen.restored(diag.interactiveMs !== undefined);
  });
  load3d();
} else screen.noGl();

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

$('steps').innerHTML = STEPS.map((s, i) => '<li data-i="' + i + '" title="' + s.title + '"><span>' + (i + 1) + '</span></li>').join('');
const stepDots = [...$('steps').children];
const bar = (el, frac) => (el.style.width = (Math.max(0, Math.min(1, frac)) * 100) + '%');
const maxFlow = PARAMS.spmMax * PARAMS.displacementGalPerStroke;
const fmt = (v, unit) => Number.isFinite(v) ? v + ' ' + unit : '—';

function getGuideAction(v) {
  if (v.stepId === 'baseline') return { act: 'confirm', label: 'I have checked the baseline', waiting: false };
  if (v.stepId === 'rampUp') return { act: 'continue', label: v.ready ? 'Continue' : 'Waiting for returns to catch up…', waiting: !v.ready };
  if (v.stepId === 'stop') return { act: 'continue', label: v.ready ? 'Continue' : v.model.pumpOn ? 'Stop the pump to continue' : 'Waiting for returns to decay…', waiting: !v.ready };
  return null;
}
const HINT = { start: 'start', stop: 'stop' };
let lastKey = '';

function render(force = false) {
  const mode = modes.current;
  let v;
  if (mode === 'guided') v = view(session);
  else if (mode === 'freePlay') v = viewFreePlay(freePlay);
  else if (mode === 'explore') v = viewFreePlay(siteModel);
  else v = { phase: 'home', stepId: 'home', model: snapshot(homeModel), feedback: null, completed: 0, summary: null };
  const m = v.model;
  const events = mode === 'freePlay' ? freePlay.model.events : mode === 'guided' ? session.model.events : homeModel.events;
  diag.step = mode === 'guided' ? v.stepId : mode;
  document.body.dataset.step = diag.step;

  $('status').textContent = m.pumpOn ? 'CIRCULATING' : m.spm > 0 ? 'STOPPING' : 'STOPPED';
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
  if (mode === 'freePlay') {
    $('stepTitle').textContent = 'Free Play — explore the controls';
    $('stepInstruction').textContent = 'Adjust the illustrative target with − / + SPM, start or stop the pump, and watch the indicators respond. Use Reset model to return to the stopped baseline.';
    $('stepExplanation').textContent = 'Free Play uses the same synthetic placeholder model as Guided Lab. It adds no field settings, validated hydraulics or operational instructions.';
  } else if (mode === 'guided') {
    $('stepTitle').textContent = v.phase === 'active' ? 'Step ' + v.stepNumber + ' of ' + v.stepCount + ' · ' + v.title : v.phase === 'complete' ? 'Activity complete' : 'Briefing';
    $('stepInstruction').textContent = v.instruction || '';
    $('stepExplanation').textContent = v.explanation || '';
  } else {
    $('stepTitle').textContent = 'Choose a mode';
    $('stepInstruction').textContent = '';
    $('stepExplanation').textContent = '';
  }
  $('feedback').textContent = v.feedback ? v.feedback.text : '';
  $('feedback').className = 'feedback ' + (v.feedback ? (v.feedback.ok ? 'ok' : 'bad') : '');
  const ga = mode === 'guided' ? getGuideAction(v) : null;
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
  $('log').innerHTML = events.slice(-4).reverse().map((e) => '<li>t=' + e.t + 's · ' + e.text + '</li>').join('');
  if (v.summary) {
    const s = v.summary;
    const rows = [
      ['Target pump rate', fmt(s.targetSpm, 'SPM')], ['Steady flow in', fmt(s.steadyFlowGpm, 'gpm')],
      ['Pump ramp to target', fmt(s.rampToTargetSec, 's')], ['Returns caught up after start', fmt(s.returnsCatchUpSec, 's')],
      ['Returns lag behind pump', fmt(s.returnsLagBehindPumpSec, 's')], ['Pump stopped after stop', fmt(s.pumpStopSec, 's')],
      ['Returns decayed after stop', fmt(s.returnsDecaySec, 's')], ['Pit dip while returns lagged', fmt(s.pitDipBbl, 'bbl')],
      ['Inputs rejected as out of order', String(s.rejectedInputs)],
    ];
    $('summaryBody').innerHTML = rows.map(([k, val]) => '<tr><th scope="row">' + k + '</th><td>' + val + '</td></tr>').join('');
  }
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
  acc += dt;
  while (acc >= FIXED_DT) {
    if (modes.current === 'guided') tick(session);
    else if (modes.current === 'freePlay') tickFreePlay(freePlay);
    else if (modes.current === 'explore') tickFreePlay(siteModel);
    else stepModel(homeModel);
    acc -= FIXED_DT;
  }
  const v = render();
  if (scene) {
    try {
      const strokes = modes.current === 'guided' ? session.model.strokes : modes.current === 'freePlay' ? freePlay.model.strokes : modes.current === 'explore' ? siteModel.model.strokes : homeModel.strokes;
      const drawn = scene.render({ ...v.model, strokesExact: strokes }, dt);
      if (drawn && hotspotLayer) updateHotspots(v.model, strokes, dt);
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
