import './style.css';
import { createState, applyCommand, step, snapshot, FIXED_DT, PARAMS } from './sim/circulation.js';
import { createRigScene } from './scene/rig.js';

const state = createState();
const $ = (id) => document.getElementById(id);

const scene = createRigScene($('scene'));

for (const btn of document.querySelectorAll('[data-cmd]')) {
  btn.addEventListener('click', () => applyCommand(state, btn.dataset.cmd));
}

const bar = (el, frac) => (el.style.width = `${Math.max(0, Math.min(1, frac)) * 100}%`);

function updatePanel(v) {
  $('status').textContent = v.pumpOn ? 'CIRCULATING' : v.spm > 0 ? 'STOPPING' : 'STOPPED';
  $('status').className = 'status ' + (v.pumpOn ? 'on' : 'off');
  $('target').textContent = v.targetSpm;
  $('spm').textContent = v.spm.toFixed(0);
  $('flowIn').textContent = v.flowInGpm;
  $('flowOut').textContent = v.flowOutGpm;
  $('spp').textContent = v.sppPsi;
  $('pit').textContent = v.pitBbl.toFixed(1);
  $('strokes').textContent = v.strokes;
  $('time').textContent = v.time.toFixed(1);
  bar($('spmBar'), v.spm / PARAMS.spmMax);
  bar($('flowInBar'), v.flowInGpm / (PARAMS.spmMax * PARAMS.displacementGalPerStroke));
  bar($('flowOutBar'), v.flowOutGpm / (PARAMS.spmMax * PARAMS.displacementGalPerStroke));
  bar($('sppBar'), v.sppPsi / 3000);
  $('log').innerHTML = state.events.slice(-4).reverse().map((e) => `<li>t=${e.t}s · ${e.text}</li>`).join('');
}

// Fixed-step simulation decoupled from frame rate (deterministic stepping).
let acc = 0;
let last = performance.now();
function frame(now) {
  const dt = Math.min((now - last) / 1000, 0.25);
  last = now;
  acc += dt;
  while (acc >= FIXED_DT) {
    step(state);
    acc -= FIXED_DT;
  }
  const v = snapshot(state);
  updatePanel(v);
  scene.render({ ...v, strokesExact: state.strokes }, dt);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
