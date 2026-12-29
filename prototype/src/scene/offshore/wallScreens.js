// The screens of the control room on the production platform (ROADMAP 1h.7f): four pictures on the wall, parts of them on the
// monitors of the desks. They show what the separator, the export pumps, the gas compressor, the first well and the alarm panel show at this moment, in a lesson
// or at rest; nothing is computed here. One canvas, one mesh, one draw call; redrawn only for somebody in the room and when
// something has changed. ILLUSTRATIVE (Class C): no real display, all values are shares of a scale.
import * as THREE from 'three';
import { t, getLang } from '../../i18n/i18n.js';
import { drawBrand } from '../../ui/brand.js';

const W = 512, H = 459, FAR = 16; // px of one picture; m: beyond this nothing is redrawn
export const TREND = { every: 1, keep: 60 }; // seconds between points, points kept
// places, counted like the platform (tools/blender/build_platform.py, control room): just in front of the dark screens there
const WALL = Array.from({ length: 4 }, (_, k) => ({ page: k, x: 13.024, y: [8.1, 9.4], z: [-12.45 + 1.58 * k, -11.0 + 1.58 * k] }));
const DESKS = [-9.0, -11.4].flatMap((z, row) => [0, 1, 2].flatMap((k) => [-0.3, 0.3].map((d, j) => ({ page: (k * 2 + j + row) % 4, x: [9.3 + 1.3 * k + d - 0.24, 9.3 + 1.3 * k + d + 0.24], y: [7.95, 8.24], z: z - 0.162 }))));
export const PLACES = { wall: WALL, desks: DESKS };
const T = (k) => t('scene.room.' + k);
const C = { bg: '#0b1620', box: '#122331', line: '#35505f', text: '#e8f1f6', dim: '#8fa7b6', ok: '#3ddc84', warn: '#ffc24a', bad: '#ff5d52', water: '#59c5f2', oil: '#c98a4a', gas: '#ffd35a' };
const share = (x) => Math.max(0, Math.min(1, x || 0));

/** What has to be looked at, the most serious first: [{ key, level: 'bad' | 'warn' | 'ok' }] (pure; exported for tests). */
export function alarmsOf({ plant, pumps, gas, wells, alarm }) {
  const s = plant.moves, w = wells.moves, p = pumps.moves, c = gas.moves, a = alarm.moves, any = (m, name) => [1, 2, 3].some((i) => m[name + i] > 0), one = (n) => ['A', 'B'].some((k) => p[n + k] > 0);
  return [
    [any(a, 'lamp_flame'), 'flame', 'bad'], [any(a, 'lamp_gas'), 'gas', 'bad'], [a.lamp_siren, 'siren', 'bad'], [a.lamp_stop, 'stopped', 'bad'], [a.ring < 0.62, 'ringLow', 'bad'],
    [s.lamp_stop, 'separatorStop', 'bad'], [s.lamp_pressure, 'separatorPressure', 'bad'], [s.lamp_level || s.lamp_oil || s.lamp_water, 'separatorLevel', 'bad'], [one('lamp_trip'), 'pumpTrip', 'bad'], [c.lamp_reset, 'compressorTrip', 'bad'], [w.lamp_reset, 'wellTrip', 'bad'], [one('lamp_warn'), 'pumpWarn', 'warn'], [!c.lamp_reset && ['level', 'hot', 'oil', 'bearing', 'flow'].some((k) => c['lamp_' + k] > 0), 'compressorWarn', 'warn'], [!w.lamp_reset && ['high', 'low', 'oil', 'cold'].some((k) => w['lamp_' + k] > 0), 'wellWarn', 'warn'], [p.lamp_differ, 'metersDiffer', 'warn'],
    [a.lamp_reset && !any(a, 'lamp_gas') && !any(a, 'lamp_flame'), 'kept', 'warn'], [a.lamp_water, 'water', 'ok'], [a.lamp_pump, 'firePump', 'ok'], [a.lamp_vent, 'relief', 'ok'],
  ].filter(([on]) => on).map(([, key, level]) => ({ key, level }));
}

function pageOf(g, title) {
  g.fillStyle = C.bg; g.fillRect(0, 0, W, H);
  g.textBaseline = 'alphabetic'; g.textAlign = 'left';
  g.fillStyle = C.dim; g.font = '600 24px sans-serif'; g.fillText(title, 18, 36);
  g.fillStyle = C.line; g.fillRect(18, 48, W - 36, 2);
  g.fillStyle = C.dim; g.font = '14px sans-serif'; g.fillText(T('note'), 18, H - 12);
  drawBrand(g, W - 18, H - 12, 16, C.dim);
}
/** Text that never leaves its place. */
function words(g, text, x, y, size, color, max, align = 'left', weight = 400) {
  g.textAlign = align; g.fillStyle = color;
  let s = size;
  do { g.font = `${weight} ${s}px sans-serif`; s -= 1; } while (s > 9 && g.measureText(text).width > max);
  g.fillText(text, x, y);
  g.textAlign = 'left';
}
function bar(g, x, y, w, h, v, color) { g.fillStyle = C.line; g.fillRect(x, y, w, h); g.fillStyle = color; g.fillRect(x, y, w * share(v), h); }
function box(g, x, y, w, h, color = C.line) { g.fillStyle = C.box; g.fillRect(x, y, w, h); g.strokeStyle = color; g.lineWidth = 2.5; g.strokeRect(x, y, w, h); }
const lamp = (g, x, y, r, color) => { g.beginPath(); g.arc(x, y, r, 0, 2 * Math.PI); g.fillStyle = color; g.fill(); };
function line(g, points, color, w = 4) { g.strokeStyle = color; g.lineWidth = w; g.beginPath(); points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); }

const DRAW = [
  /** From the wells to the pipeline. */
  function overview(g, { plant, pumps, gas, wells }) {
    pageOf(g, T('platform'));
    const s = plant.moves, e = plant.effects, p = pumps.moves, q = pumps.effects, off = s.lamp_stop > 0;
    line(g, [[74, 178], [104, 178]], s.well > 0 ? C.oil : C.line); line(g, [[210, 100], [210, 74], [306, 74]], s.flow_gas > 0.02 ? C.gas : C.line); line(g, [[412, 74], [488, 74]], gas.effects.sent > 0.02 ? C.gas : C.line);
    line(g, [[236, 220], [236, 262], [272, 262]], s.flow_oil > 0.02 ? C.oil : C.line); line(g, [[150, 220], [150, 384], [488, 384]], s.flow_water > 0.02 ? C.water : C.line);
    box(g, 18, 128, 56, 100, wells.moves.lamp_reset || !(s.well > 0) ? C.bad : C.ok); words(g, T('wells'), 46, 184, 17, C.text, 50, 'center');
    box(g, 104, 100, 190, 120, off || s.lamp_pressure ? C.bad : C.ok);
    g.fillStyle = C.water; g.fillRect(107, 217 - 112 * share(e.border), 128, 112 * share(e.border));
    g.fillStyle = C.oil; g.fillRect(107, 217 - 112 * share(e.level), 128, 112 * share(e.level - e.border)); g.fillRect(240, 217 - 112 * share(e.chamber), 51, 112 * share(e.chamber));
    words(g, T('separator'), 199, 122, 17, C.text, 180, 'center');
    box(g, 306, 54, 106, 40, gas.moves.lamp_reset ? C.bad : gas.moves.lamp_run ? C.ok : C.line); words(g, T('compressor'), 359, 80, 16, gas.moves.lamp_run ? C.ok : C.dim, 98, 'center');
    words(g, T('gasOut'), 488, 66, 16, C.dim, 72, 'right'); words(g, T('waterOut'), 488, 376, 16, C.dim, 240, 'right');
    ['A', 'B', 'C'].forEach((n, i) => {
      const x = 272 + 74 * i, run = n !== 'C' && p['lamp_run' + n] > 0, bad = n !== 'C' && p['lamp_trip' + n] > 0;
      box(g, x, 236, 62, 52, bad ? C.bad : run ? C.ok : C.line); words(g, ['I', 'II', 'III'][i], x + 31, 268, 20, run ? C.ok : C.dim, 50, 'center', 700);
    });
    words(g, T('pumps'), 379, 226, 17, C.text, 220, 'center');
    line(g, [[272 + 105, 288], [272 + 105, 326], [488, 326]], q.sent > 0.02 ? C.oil : C.line); words(g, T('ashore'), 488, 318, 16, C.dim, 100, 'right');
    words(g, `${Math.round(100 * share(q.sent))} %`, 384, 352, 22, C.text, 100, 'left', 700);
    words(g, T('pressure'), 18, 410, 16, C.dim, 190); bar(g, 210, 398, 278, 14, s.needle, s.needle > 0.6 ? C.warn : C.ok);
  },
  /** Detectors, alarm, fire water. */
  function fireAndGas(g, { alarm }) {
    const a = alarm.moves;
    pageOf(g, T('fireGas'));
    for (let i = 1; i <= 3; i++) {
      const x = 160 + 118 * (i - 1), gas = a['lamp_gas' + i] > 0, flame = a['lamp_flame' + i] > 0;
      words(g, ['I', 'II', 'III'][i - 1], x + 48, 82, 20, C.dim, 60, 'center', 700);
      box(g, x, 94, 96, 46, gas ? C.gas : C.line); lamp(g, x + 48, 117, 13, gas ? C.gas : '#24394a');
      box(g, x, 154, 96, 46, flame ? C.bad : C.line); lamp(g, x + 48, 177, 13, flame ? C.bad : '#24394a');
    }
    words(g, T('gas'), 18, 123, 18, C.text, 134); words(g, T('flame'), 18, 183, 18, C.text, 134);
    const rows = [['siren', a.lamp_siren, C.bad], ['pumpsStopped', a.lamp_stop, C.bad], ['relief', a.lamp_vent, C.warn], ['water', a.lamp_water, C.water], ['firePump', a.lamp_pump, C.ok]];
    rows.forEach(([key, on, color], i) => { const x = 18 + 240 * (i % 2), y = 226 + 46 * Math.floor(i / 2); lamp(g, x + 11, y + 11, 10, on ? color : '#24394a'); words(g, T(key), x + 32, y + 18, 18, on ? C.text : C.dim, 196); });
    words(g, T('oilPressure'), 18, 386, 16, C.dim, 190); bar(g, 216, 374, 272, 14, a.pressure, C.oil);
    words(g, T('ring'), 18, 414, 16, C.dim, 190); bar(g, 216, 402, 272, 14, a.ring, a.ring < 0.62 ? C.bad : C.water);
  },
  /** The oil that has gone ashore, through both meters. */
  function metering(g, { pumps }, trend) {
    pageOf(g, T('metering'));
    const p = pumps.moves, x0 = 18, x1 = W - 18, y0 = 408, y1 = 196;
    [['first', p.meterA, C.oil], ['second', p.meterB, C.water]].forEach(([key, v, color], i) => { words(g, T(key), 18 + 240 * i, 82, 18, C.dim, 220); words(g, `${Math.round(150 * share(v))} %`, 18 + 240 * i, 128, 44, color, 220, 'left', 700); });
    words(g, T(p.lamp_differ ? 'metersDiffer' : 'lastMinute'), 18, 168, 18, p.lamp_differ ? C.warn : C.dim, W - 36);
    for (let k = 0; k <= 3; k++) line(g, [[x0, y0 + ((y1 - y0) * k) / 3], [x1, y0 + ((y1 - y0) * k) / 3]], C.line, 1.5);
    for (const [key, color] of [['a', C.oil], ['b', C.water]]) if (trend.length > 1) line(g, trend.map((v, i) => [x1 - ((trend.length - 1 - i) / (TREND.keep - 1)) * (x1 - x0), y0 + (y1 - y0) * share(v[key])]), color, 3.5);
  },
  /** What somebody has to look at. */
  function alarms(g, now) {
    const list = alarmsOf(now), colors = { bad: C.bad, warn: C.warn, ok: C.water };
    pageOf(g, T('alarms'));
    if (!list.length) { lamp(g, 34, 92, 12, C.ok); words(g, T('none'), 58, 99, 22, C.text, 420); return; }
    list.slice(0, 8).forEach(({ key, level }, i) => { const y = 68 + 43 * i; g.fillStyle = C.box; g.fillRect(18, y, W - 36, 36); g.fillStyle = colors[level]; g.fillRect(18, y, 9, 36); words(g, T(key), 40, y + 25, 20, level === 'bad' ? C.text : C.dim, W - 70, 'left', level === 'bad' ? 600 : 400); });
  },
];

/** parent: the group of the platform; at: where the platform stands in the world; fine: false for a smaller picture. */
export function createWallScreens({ parent, at, fine = true }) {
  const k = fine ? 1 : 0.5, canvas = document.createElement('canvas');
  canvas.width = 2 * W * k; canvas.height = 2 * H * k;
  const map = new THREE.CanvasTexture(canvas), g = canvas.getContext('2d');
  map.colorSpace = THREE.SRGBColorSpace; map.generateMipmaps = false; map.minFilter = THREE.LinearFilter;
  const pos = [], uv = [], index = [];
  /** corners from the lower left one, seen by the reader, against the clock; low: from which share of its height the picture is shown. */
  const quad = (page, corners, low = 0) => {
    const n = pos.length / 3, u = (page % 2) / 2, v = page < 2 ? 0.5 : 0;
    corners.forEach((c) => pos.push(...c));
    for (const [a, b] of [[0, low], [1, low], [1, 1], [0, 1]]) uv.push(u + a / 2, v + b / 2);
    index.push(n, n + 1, n + 2, n, n + 2, n + 3);
  };
  for (const { page, x, y, z } of WALL) quad(page, [[x, y[0], z[0]], [x, y[0], z[1]], [x, y[1], z[1]], [x, y[1], z[0]]]); // read by somebody who looks towards +x
  for (const { page, x, y, z } of DESKS) quad(page, [[x[0], y[0], z], [x[1], y[0], z], [x[1], y[1], z], [x[0], y[1], z]], 0.33);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ map, toneMapped: false }));
  mesh.name = 'wall-screens';
  parent.add(mesh);
  const middle = new THREE.Vector3(at[0] + 10.6, at[1] + 8.6, at[2] - 9.3), trend = [];
  let drawn = '', next = 0;
  return {
    mesh, trend,
    /** now: { plant, pumps, gas, wells, alarm }, the scenes of the five; clock: s. */
    update(now, eye, clock) {
      if (clock < next && clock > next - 2 * TREND.every && drawn) return; // looks twice a second
      next = clock + TREND.every / 2;
      const last = trend[trend.length - 1];
      if (!last || Math.abs(clock - last.t) >= TREND.every) { trend.push({ t: clock, a: now.pumps.moves.meterA, b: now.pumps.moves.meterB }); if (trend.length > TREND.keep) trend.shift(); }
      if (drawn && eye.distanceTo(middle) > FAR) return;
      const key = JSON.stringify([now.plant, now.pumps, now.gas, now.wells.moves, now.alarm.moves, getLang(), trend.length && trend.some((v) => v.a !== trend[0].a || v.b !== trend[0].b) ? clock : trend.length], (_, v) => (typeof v === 'number' ? Math.round(v * 100) : v));
      if (key === drawn) return;
      drawn = key;
      DRAW.forEach((draw, i) => { g.setTransform(k, 0, 0, k, (i % 2) * W * k, Math.floor(i / 2) * H * k); g.save(); g.beginPath(); g.rect(0, 0, W, H); g.clip(); draw(g, now, trend); g.restore(); });
      map.needsUpdate = true;
    },
  };
}
