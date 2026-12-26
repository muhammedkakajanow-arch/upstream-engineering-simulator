// Screens in the driller's cabin (ROADMAP 1d.7): two pictures drawn on a canvas from the snapshot
// of the illustrative circulation model. They only show the model; nothing is computed here.
// ILLUSTRATIVE (Class C): not a real driller's display and no field values.
import * as THREE from 'three';
import { PARAMS } from '../sim/circulation.js';
import { t, getLang } from '../i18n/i18n.js';
import { drawBrand } from '../ui/brand.js';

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

const T = (k) => t('scene.screen.' + k);
export const pumpWord = (m) => T(m.pumpOn ? 'on' : m.spm > 0 ? 'stopping' : 'off');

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
  g.fillText(T('note'), 24, H - 14);
  drawBrand(g, W - 24, H - 14, 18, C.dim);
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
  page(g, T('pumps'), { text: pumpWord(m), color: m.pumpOn ? C.ok : C.off });
  value(g, 24, 86, T('rate'), String(Math.round(m.spm)), T('spm'));
  value(g, 340, 86, T('set'), String(m.targetSpm), T('spm'), C.in);
  value(g, 24, 196, T('spp'), String(Math.round(m.sppPsi)), T('psi'), C.text, 52);
  g.fillStyle = C.line;
  g.fillRect(24, 276, W - 48, 22);
  g.fillStyle = C.in;
  g.fillRect(24, 276, (W - 48) * Math.min(1, m.sppPsi / MAX_SPP), 22);
}
function drawFlow(g, m, trend) {
  page(g, T('flow'));
  value(g, 24, 82, T('in'), String(Math.round(m.flowInGpm)), T('gpm'), C.in, 44);
  value(g, 236, 82, T('out'), String(Math.round(m.flowOutGpm)), T('gpm'), C.out, 44);
  value(g, 448, 82, T('pit'), m.pitBbl.toFixed(1), T('bbl'), C.text, 44);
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

// The control panel on the desk, simple, for the distance and until its close-up model is there
// (equipment/driller_desk). Places as in that model: [z of the control, height above the desk]. It follows the
// state of the site or of a running lesson.
export const DESK = { pump: { z: 4.11, y: 0.09 }, brake: { z: 4.345, y: 0.26 }, slips: { z: 4.495, y: 0.1 }, connection: { z: 4.645, y: 0.1 }, lever: { z: 4.775, y: 0.29 }, rotation: { z: 4.96, y: 0.09 } };
const DESK_X = -4.08, LEVER_X = -3.98;
function createDesk(deskY) {
  const group = new THREE.Group();
  const paint = (color, roughness = 0.6) => new THREE.MeshStandardMaterial({ color, roughness }), grey = paint(0x8d939a), dark = paint(0x1b1d20, 0.75), red = paint(0xb3261e, 0.5);
  const add = (parent, g, m, x, y, z) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); parent.add(o); return o; };
  const panel = new THREE.Group();
  panel.position.set(-4.01, deskY + 0.03, 4.57);
  panel.rotation.z = 0.174;
  group.add(panel);
  add(panel, new THREE.BoxGeometry(0.33, 0.06, 1.31), grey, 0, 0, 0);
  for (const z of [-0.425, 0, 0.425]) add(panel, new THREE.BoxGeometry(0.26, 0.004, 0.37), dark, 0, 0.032, z);
  add(group, new THREE.BoxGeometry(0.1, 0.11, 0.42), grey, -3.97, deskY + 0.055, 5.535);
  const lamp = () => new THREE.MeshStandardMaterial({ color: 0x1f8a3d, roughness: 0.4, emissive: 0x1f8a3d, emissiveIntensity: 0 });
  const lamps = { pump: lamp(), rotation: lamp() };
  for (const id of ['pump', 'rotation']) {
    add(group, new THREE.CylinderGeometry(0.021, 0.021, 0.04, 12), lamps[id], DESK_X, deskY + 0.06, DESK[id].z - 0.09);
    add(group, new THREE.CylinderGeometry(0.026, 0.026, 0.05, 12), red, DESK_X, deskY + 0.06, DESK[id].z);
  }
  const arms = {};
  for (const id of ['lever', 'brake']) {
    const arm = new THREE.Group();
    arm.position.set(LEVER_X, deskY + 0.08, DESK[id].z);
    add(arm, new THREE.CylinderGeometry(0.009, 0.009, 0.15, 8), dark, 0, 0.075, 0);
    if (id === 'lever') add(arm, new THREE.CylinderGeometry(0.02, 0.018, 0.11, 10), dark, 0, 0.13, 0);
    else add(arm, new THREE.CylinderGeometry(0.0155, 0.0155, 0.124, 10), red, 0, 0.15, 0).rotation.x = Math.PI / 2;
    group.add(arm);
    arms[id] = arm;
  }
  const now = { lever: 0, brake: 0, rotation: 0, pump: 0 };
  return {
    group,
    anchor: (id) => [id === 'lever' || id === 'brake' ? LEVER_X : DESK_X, deskY + DESK[id].y, DESK[id].z],
    /** lever -1 (down) .. 1 (up); brake, rotation, pump 0 .. 1 */
    set(s, dt) {
      const k = 1 - Math.exp(-12 * dt);
      for (const id of Object.keys(now)) now[id] += ((s[id] || 0) - now[id]) * k;
      arms.lever.rotation.z = now.lever * 0.5; // pulled towards the person: the block goes up
      arms.brake.rotation.z = 0.4 - now.brake * 0.8;
      for (const id of ['pump', 'rotation']) lamps[id].emissiveIntensity = now[id] * 1.3;
    },
  };
}

export function createConsole(screens, deskY = 7.77) {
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
    const key = [Math.floor(m.time / TREND.every), m.pumpOn, m.targetSpm, getLang()].join('|');
    if (key === drawn) return;
    drawn = key;
    for (const s of list) { s.draw(s.g, m, trend); s.map.needsUpdate = true; }
  }
  const desk = createDesk(deskY);
  group.add(desk.group);
  return { group, update, trend, desk };
}
