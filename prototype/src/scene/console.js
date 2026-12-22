// Screens in the driller's cabin (ROADMAP 1d.7): two pictures drawn on a canvas from the snapshot
// of the illustrative circulation model. They only show the model; nothing is computed here.
// ILLUSTRATIVE (Class C): not a real driller's display and no field values.
import * as THREE from 'three';
import { PARAMS } from '../sim/circulation.js';

const W = 640, H = 360;
export const TREND = { every: 0.5, keep: 120 }; // seconds of model time between points, points kept
const FAR = 16; // m: beyond this the pictures are not redrawn

/** Adds the snapshot to the trend. Returns true when a point was added. Starts again after a model reset. */
export function pushTrend(trend, m) {
  const last = trend[trend.length - 1];
  if (last && m.time < last.t) trend.length = 0;
  else if (last && m.time - last.t < TREND.every - 1e-6) return false;
  trend.push({ t: m.time, in: m.flowInGpm, out: m.flowOutGpm });
  if (trend.length > TREND.keep) trend.splice(0, trend.length - TREND.keep);
  return true;
}

export const pumpWord = (m) => (m.pumpOn ? 'РАБОТАЮТ' : m.spm > 0 ? 'ОСТАНАВЛИВАЮТСЯ' : 'ОСТАНОВЛЕНЫ');

const MAX_FLOW = PARAMS.spmMax * PARAMS.displacementGalPerStroke;
const MAX_SPP = PARAMS.sppCoefficient * MAX_FLOW ** 2;
const C = { bg: '#0b1620', line: '#24394a', text: '#e8f1f6', dim: '#8fa7b6', in: '#3fd0ff', out: '#ffb54a', ok: '#3ddc84', off: '#ff7a66' };

function page(g, title, state = null) {
  g.fillStyle = C.bg;
  g.fillRect(0, 0, W, H);
  g.textBaseline = 'alphabetic';
  g.textAlign = 'left';
  g.fillStyle = C.dim;
  g.font = '600 24px sans-serif';
  g.fillText(title, 24, 38);
  if (state) {
    g.textAlign = 'right';
    g.fillStyle = state.color;
    g.fillText(state.text, W - 24, 38);
    g.textAlign = 'left';
  }
  g.fillStyle = C.line;
  g.fillRect(24, 52, W - 48, 2);
  g.fillStyle = C.dim;
  g.font = '16px sans-serif';
  g.fillText('Учебная модель, условные значения (класс C)', 24, H - 14);
}
function value(g, x, y, name, v, unit, color = C.text, size = 62) {
  g.fillStyle = C.dim;
  g.font = '20px sans-serif';
  g.fillText(name, x, y);
  g.fillStyle = color;
  g.font = `700 ${size}px sans-serif`;
  g.fillText(v, x, y + size + 2);
  const w = g.measureText(v).width;
  g.fillStyle = C.dim;
  g.font = '18px sans-serif';
  g.fillText(unit, x + w + 8, y + size + 2);
}
function drawPumps(g, m) {
  page(g, 'БУРОВЫЕ НАСОСЫ', { text: pumpWord(m), color: m.pumpOn ? C.ok : C.off });
  value(g, 24, 86, 'Ход насоса', String(Math.round(m.spm)), 'ход/мин');
  value(g, 340, 86, 'Задано', String(m.targetSpm), 'ход/мин', C.in);
  value(g, 24, 196, 'Давление на стояке', String(Math.round(m.sppPsi)), 'psi', C.text, 52);
  g.fillStyle = C.line;
  g.fillRect(24, 276, W - 48, 22);
  g.fillStyle = C.in;
  g.fillRect(24, 276, (W - 48) * Math.min(1, m.sppPsi / MAX_SPP), 22);
}
function drawFlow(g, m, trend) {
  page(g, 'ЦИРКУЛЯЦИЯ');
  value(g, 24, 82, 'Подача', String(Math.round(m.flowInGpm)), 'гал/мин', C.in, 44);
  value(g, 236, 82, 'Возврат', String(Math.round(m.flowOutGpm)), 'гал/мин', C.out, 44);
  value(g, 448, 82, 'Ёмкость', m.pitBbl.toFixed(1), 'барр.', C.text, 44);
  const x0 = 24, x1 = W - 24, y0 = 316, y1 = 148;
  g.strokeStyle = C.line;
  g.lineWidth = 2;
  for (let k = 0; k <= 3; k++) { const y = y0 + ((y1 - y0) * k) / 3; g.beginPath(); g.moveTo(x0, y); g.lineTo(x1, y); g.stroke(); }
  g.lineWidth = 4;
  for (const key of ['in', 'out']) {
    g.strokeStyle = C[key];
    g.beginPath();
    trend.forEach((p, i) => {
      const x = x1 - ((trend.length - 1 - i) / (TREND.keep - 1)) * (x1 - x0), y = y0 + (y1 - y0) * Math.min(1, p[key] / MAX_FLOW);
      if (i) g.lineTo(x, y); else g.moveTo(x, y);
    });
    g.stroke();
  }
}

export function createConsole(screens) {
  const group = new THREE.Group();
  group.name = 'console';
  const trend = [];
  const list = screens.slice(0, 2).map((s, i) => {
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.generateMipmaps = false;
    map.minFilter = THREE.LinearFilter;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(...s.size), new THREE.MeshBasicMaterial({ map, toneMapped: false }));
    mesh.position.set(...s.pos);
    mesh.lookAt(s.pos[0] + s.normal[0], s.pos[1] + s.normal[1], s.pos[2] + s.normal[2]);
    group.add(mesh);
    return { g: canvas.getContext('2d'), map, draw: i ? drawFlow : drawPumps };
  });
  const at = new THREE.Vector3(...(screens[0] ? screens[0].pos : [0, 0, 0]));
  let drawn = '';
  function update(m, eye) {
    pushTrend(trend, m);
    if (!list.length || (drawn && eye.distanceTo(at) > FAR)) return;
    const key = [Math.floor(m.time / TREND.every), m.pumpOn, m.targetSpm].join('|');
    if (key === drawn) return;
    drawn = key;
    for (const s of list) { s.draw(s.g, m, trend); s.map.needsUpdate = true; }
  }
  return { group, update, trend };
}
