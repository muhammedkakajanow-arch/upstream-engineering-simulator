// Alarm and fire water in one drawing (ROADMAP 1h.7f): the detectors, the oil pump with its pipes and the way to the flare,
// the nozzles, the ring of fire water and its pump. In the 3D picture the control room, the oil pumps and the fire pump are
// never seen together. It only shows the state of the exercise. ILLUSTRATIVE (Class C), not to scale.
import { createSide } from './side.js';

export const VIEW = { x: 0, top: 0, w: 172, h: 104 };
const LAMPS = [36, 56, 76], NOZZLES = [30, 48, 66, 84], RAIL = 40, DECK = 92, FLOOR = [20, 96], RING = 142, FULL = 34;
const share = (x) => Math.max(0, Math.min(1, x || 0));

/** What the drawing shows (pure; exported for tests). */
export function safetyOf({ moves: m, effects: e }) {
  return {
    gas: [1, 2, 3].map((i) => m['lamp_gas' + i] > 0), flame: [1, 2, 3].map((i) => m['lamp_flame' + i] > 0), siren: m.lamp_siren > 0,
    oil: share(m.pressure * 1.2), turns: m.plant, runs: m.lamp_stop === 0, relief: m.vent > 0.5, flare: m.vent > 0.5 && m.pressure > 0.09,
    leak: e.leak > 0.03 && e.gas > 0.03, cloud: e.gas, fire: e.fire, pool: share(e.pool), water: m.water > 0.5, spray: e.spray, ring: share(m.ring * 1.2), low: m.lamp_call > 0, pump: m.lamp_pump > 0, speed: e.speed,
    heat: share(m.heat * 1.2), hot: m.heat * 120 >= 70,
  };
}

export function createSafetySide({ label }) {
  const { el, svg, make, place } = createSide(VIEW, label), lamp = (x, y, r = 5) => make('circle', { class: 'lamp', cx: x, cy: y, r }, svg);
  el.classList.add('safety');
  const FLAME = 'M0,6 C-5,3 -4.6,-1.4 -1.6,-4 C-1.4,-1.8 -0.4,-1.4 0.2,-1.8 C-0.4,-4.6 0.6,-6.6 2.6,-8 C2.4,-5 5.4,-2.6 5,1.4 C4.8,4 2.6,5.6 0,6 Z';
  // two rows of lamps: a cloud and a flame in front of them
  make('path', { class: 'sky', d: 'M10,14 a3.6,3.6 0 0 1 1,-7 a5,5 0 0 1 9,-1 a4,4 0 0 1 2.4,8 Z' }, svg);
  make('path', { class: 'blaze', d: FLAME, transform: 'translate(16,26.5) scale(.86)' }, svg);
  const gas = LAMPS.map((x) => lamp(x, 10)), flame = LAMPS.map((x) => lamp(x, 26));
  const horn = make('g', { class: 'horn', transform: 'translate(97,18)' }, svg);
  make('path', { class: 'body', d: 'M-5,-2.4 H-1 L5,-7 V7 L-1,2.4 H-5 Z' }, horn);
  make('path', { class: 'wave', d: 'M8,-3.6 A5,5 0 0 1 8,3.6 M10.8,-6.4 A9,9 0 0 1 10.8,6.4' }, horn);
  // nozzles with their water
  const feed = make('path', { class: 'mud', d: `M24,${RAIL} H${RING - 13}` }, svg), jets = NOZZLES.map((x) => make('path', { class: 'jet', d: `M${x},${RAIL + 5} l-6,17 M${x},${RAIL + 5} v18 M${x},${RAIL + 5} l6,17` }, svg));
  for (const x of NOZZLES) make('path', { class: 'seat', d: `M${x - 3},${RAIL + 3.4} h6` }, svg);
  const valve = make('path', { class: 'valve', d: 'M-5,-4 L5,4 V-4 L-5,4 Z', transform: `translate(110,${RAIL})` }, svg);
  // the oil pump in its pipe, the way to the flare
  const oilIn = make('path', { class: 'mud oil', d: 'M4,78 H34' }, svg), oilOut = make('path', { class: 'mud oil', d: 'M52,78 H96' }, svg), up = make('path', { class: 'mud thin', d: 'M96,78 H118 V70' }, svg), flare = make('path', { class: 'blaze', d: FLAME, transform: 'translate(118,60)' }, svg);
  const ring = make('circle', { class: 'shell', cx: 43, cy: 78, r: 9 }, svg), wheel = make('g', {}, svg);
  for (let k = 0; k < 3; k++) make('path', { class: 'spoke', d: 'M0,-2.4 V-6.4', transform: `rotate(${120 * k})` }, wheel);
  const cloud = make('ellipse', { class: 'haze', cx: 62, cy: 68, rx: 20, ry: 9 }, svg), drip = make('path', { class: 'spill', d: `M57,81 V${DECK - 1}` }, svg), pool = make('rect', { class: 'oil', x: FLOOR[0], y: DECK - 3, height: 3, width: 0 }, svg);
  make('path', { class: 'seat', d: `M${FLOOR[0] - 8},${DECK} H${FLOOR[1] + 12}` }, svg);
  const fires = [52, 64, 76].map((x) => make('path', { class: 'blaze', d: FLAME, transform: `translate(${x},${DECK - 6})` }, svg));
  // the ring of fire water with its pressure, and its pump
  const bar = make('rect', { class: 'choke', x: RING + 12, y: RAIL - FULL / 2, width: 7.4, height: FULL }, svg), amount = make('rect', { class: 'amount', x: RING + 13.6, width: 4.2, y: RAIL, height: 0 }, svg);
  const loop = make('rect', { class: 'mud', x: RING - 13, y: RAIL - 15, width: 20, height: 30, rx: 7 }, svg), rise = make('path', { class: 'mud', d: `M${RING - 3},${RAIL + 15} V69` }, svg);
  const pump = make('circle', { class: 'shell', cx: RING - 3, cy: 80, r: 10.6 }, svg), turning = make('g', {}, svg);
  for (let k = 0; k < 3; k++) make('path', { class: 'spoke', d: 'M0,-3 V-7.8', transform: `rotate(${120 * k})` }, turning);
  make('path', { class: 'drop', d: 'M0,-6 C3,-2 4.4,0.4 4.4,2.4 A4.4,4.4 0 0 1 -4.4,2.4 C-4.4,0.4 -3,-2 0,-6 Z', transform: `translate(${RING + 16},80)` }, svg);
  const set = (e, name, on) => e.setAttribute('class', name + (on ? ' on' : '')), size = (e, x, y, k) => { e.setAttribute('transform', `translate(${x},${y}) scale(${Math.max(0.01, k).toFixed(2)})`); e.style.display = k > 0.03 ? '' : 'none'; };
  let last = null, a = 0, b = 0;
  return {
    el, place,
    /** now: ms */
    update(scene, now = performance.now()) {
      const s = safetyOf(scene), dt = last === null ? 0 : Math.min(0.2, (now - last) / 1000), beat = 0.92 + 0.08 * Math.sin(now / 90);
      last = now;
      gas.forEach((e, i) => e.setAttribute('class', 'lamp' + (s.gas[i] ? ' warn' : ''))); flame.forEach((e, i) => e.setAttribute('class', 'lamp' + (s.flame[i] ? ' bad' : '')));
      set(horn, 'horn', s.siren);
      const wet = s.spray > 0.03;
      feed.setAttribute('class', 'mud' + (wet ? ' flow' : '')); for (const e of [loop, rise]) e.setAttribute('class', 'mud' + (wet ? ' flow' : ' stands'));
      for (const e of jets) { e.style.display = wet ? '' : 'none'; e.style.opacity = (0.35 + 0.65 * s.spray).toFixed(2); }
      valve.setAttribute('class', 'valve ' + (s.water ? 'open' : 'shut'));
      for (const e of [oilIn, oilOut]) e.style.opacity = (0.3 + 0.7 * s.oil).toFixed(2);
      up.setAttribute('class', 'mud thin' + (s.relief ? ' oil' : '')); size(flare, 118, 60, s.flare ? 0.9 * beat : 0);
      ring.setAttribute('class', 'shell ' + (s.hot ? 'bad' : s.runs ? 'good' : 'rest'));
      a = (a + 230 * dt * s.turns) % 360; b = (b + 260 * dt * s.speed) % 360;
      wheel.setAttribute('transform', `translate(43,78) rotate(${a.toFixed(1)})`); turning.setAttribute('transform', `translate(${RING - 3},80) rotate(${b.toFixed(1)})`);
      cloud.style.opacity = (0.6 * s.cloud * (s.fire > 0.05 ? 0 : 1)).toFixed(2); drip.style.display = s.leak ? '' : 'none'; pool.setAttribute('width', ((FLOOR[1] - FLOOR[0]) * s.pool).toFixed(1)); pool.setAttribute('x', (58 - (58 - FLOOR[0]) * s.pool).toFixed(1));
      fires.forEach((e, i) => size(e, [52, 64, 76][i], DECK - 2 - 7 * s.fire, s.fire * [1.5, 1.9, 1.3][i] * (0.92 + 0.08 * Math.sin(now / 80 + i * 2))));
      pump.setAttribute('class', 'shell ' + (s.pump ? 'good' : s.low ? 'bad' : 'rest'));
      const h = (FULL - 3) * s.ring; amount.setAttribute('height', h.toFixed(1)); amount.setAttribute('y', (RAIL + FULL / 2 - 1.5 - h).toFixed(1)); amount.setAttribute('class', 'amount' + (s.low ? ' bad' : ' water'));
      bar.setAttribute('class', 'choke');
    },
  };
}
