// UI layer: wires DOM input to the pure Flow Response Lab session and renders
// its read-only view. No simulation or step logic lives here.
import './style.css';
import { FIXED_DT, PARAMS } from './sim/circulation.js';
import { createSession, dispatch, tick, view, STEPS } from './sim/flowLab.js';
import { createRigScene } from './scene/rig.js';

const session = createSession();
const $ = (id) => document.getElementById(id);

// Diagnostics read by the Android smoke test (no behavioural effect).
const diag = (window.__USE_DIAG = { sceneOk: false, sceneError: null, frames: 0, step: 'briefing' });

let scene = null;
try {
  scene = createRigScene($('scene'));
  diag.sceneOk = true;
} catch (err) {
  // Keep the activity usable without 3D (e.g. WebGL unavailable).
  diag.sceneError = String(err && err.message ? err.message : err);
  document.body.classList.add('no-scene');
}

function act(action) {
  dispatch(session, action);
  render(true);
}

for (const el of document.querySelectorAll('[data-act]')) {
  el.addEventListener('click', () => act(el.dataset.act));
}
$('guideAction').addEventListener('click', (e) => act(e.currentTarget.dataset.act));

// Step indicator.
$('steps').innerHTML = STEPS.map((s, i) => `<li data-i="${i}" title="${s.title}"><span>${i + 1}</span></li>`).join('');
const stepDots = [...$('steps').children];

const bar = (el, frac) => (el.style.width = `${Math.max(0, Math.min(1, frac)) * 100}%`);
const maxFlow = PARAMS.spmMax * PARAMS.displacementGalPerStroke;
const fmt = (v, unit) => (Number.isFinite(v) ? `${v} ${unit}` : '—');

function guideAction(v) {
  if (v.stepId === 'baseline') return { act: 'confirm', label: 'I have checked the baseline', waiting: false };
  if (v.stepId === 'rampUp') return { act: 'continue', label: v.ready ? 'Continue' : 'Waiting for returns to catch up…', waiting: !v.ready };
  if (v.stepId === 'stop') {
    const label = v.ready ? 'Continue' : v.model.pumpOn ? 'Stop the pump to continue' : 'Waiting for returns to decay…';
    return { act: 'continue', label, waiting: !v.ready };
  }
  return null;
}

const HINT = { start: 'start', stop: 'stop' };

let lastKey = '';
function render(force = false) {
  const v = view(session);
  const m = v.model;
  diag.step = v.stepId;
  document.body.dataset.step = v.stepId;

  // Gauges (every frame).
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

  // Guide (only when something visible changed).
  const key = `${v.phase}|${v.stepId}|${v.ready}|${m.pumpOn}|${session.model.events.length}|${v.feedback ? v.feedback.text + v.feedback.ok : ''}|${session.rejected}`;
  if (!force && key === lastKey) return v;
  const stepChanged = !lastKey.startsWith(`${v.phase}|${v.stepId}|`);
  lastKey = key;
  if (stepChanged) $('panel').scrollTop = 0; // show the new instruction first on small screens

  $('overlay').hidden = v.phase === 'active';
  $('briefing').hidden = v.phase !== 'briefing';
  $('complete').hidden = v.phase !== 'complete';
  $('restartBtn').hidden = v.phase !== 'active';

  stepDots.forEach((d, i) => {
    d.className = i < v.completed ? 'done' : v.phase === 'active' && i === v.stepNumber - 1 ? 'current' : '';
    d.setAttribute('aria-current', d.className === 'current' ? 'step' : 'false');
  });
  $('stepTitle').textContent = v.phase === 'active' ? `Step ${v.stepNumber} of ${v.stepCount} · ${v.title}` : v.phase === 'complete' ? 'Activity complete' : 'Briefing';
  $('stepInstruction').textContent = v.instruction || '';
  $('stepExplanation').textContent = v.explanation || '';

  const fb = $('feedback');
  fb.textContent = v.feedback ? v.feedback.text : '';
  fb.className = 'feedback ' + (v.feedback ? (v.feedback.ok ? 'ok' : 'bad') : '');

  const ga = guideAction(v);
  const btn = $('guideAction');
  btn.hidden = !ga;
  if (ga) {
    btn.textContent = ga.label;
    btn.dataset.act = ga.act;
    btn.classList.toggle('waiting', ga.waiting);
    btn.setAttribute('aria-disabled', String(ga.waiting));
  }
  for (const el of document.querySelectorAll('.controls [data-act]')) {
    el.classList.toggle('hint', v.phase === 'active' && el.dataset.act === HINT[v.stepId] && !(v.stepId === 'stop' && !m.pumpOn));
  }

  $('log').innerHTML = session.model.events.slice(-4).reverse().map((e) => `<li>t=${e.t}s · ${e.text}</li>`).join('');

  if (v.summary) {
    const s = v.summary;
    const rows = [
      ['Target pump rate', fmt(s.targetSpm, 'SPM')],
      ['Steady flow in', fmt(s.steadyFlowGpm, 'gpm')],
      ['Pump ramp to target', fmt(s.rampToTargetSec, 's')],
      ['Returns caught up after start', fmt(s.returnsCatchUpSec, 's')],
      ['Returns lag behind pump', fmt(s.returnsLagBehindPumpSec, 's')],
      ['Pump stopped after stop', fmt(s.pumpStopSec, 's')],
      ['Returns decayed after stop', fmt(s.returnsDecaySec, 's')],
      ['Pit dip while returns lagged', fmt(s.pitDipBbl, 'bbl')],
      ['Inputs rejected as out of order', String(s.rejectedInputs)],
    ];
    $('summaryBody').innerHTML = rows.map(([k, val]) => `<tr><th scope="row">${k}</th><td>${val}</td></tr>`).join('');
  }
  return v;
}

// Fixed-step simulation decoupled from frame rate (deterministic stepping).
let acc = 0;
let last = performance.now();
function frame(now) {
  const dt = Math.min((now - last) / 1000, 0.25);
  last = now;
  acc += dt;
  while (acc >= FIXED_DT) {
    tick(session);
    acc -= FIXED_DT;
  }
  const v = render();
  if (scene) {
    try {
      scene.render({ ...v.model, strokesExact: session.model.strokes }, dt);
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
