// The way of the oil from the rock to the two headers in one drawing (ROADMAP 1h.7i): the valve deep below the seabed, the tree with
// its valves, the choke with a gauge on each side, the oil that holds the valves open, and the ways to production and to the test. In
// the 3D picture the well is under the deck and the manifold ten steps away. It only shows the state of the exercise.
// ILLUSTRATIVE (Class C), not to scale: a real well is some thousand times deeper than wide.
import { createSide } from './side.js';

export const VIEW = { x: 0, top: 0, w: 172, h: 98 };
const WELL = 32, LINE = 33, SEA = 66, BED = 76, TEE = 116, MAIN = 137, TEST = 159, CHOKE = 78, BAR = 13, OIL = { x: 5, top: 12, h: 26 }, WARM = { x: 101, top: 45, h: 24 };
const DIALS = { before: [60, 13], after: [98, 13] };
const share = (x) => Math.max(0, Math.min(1, x || 0));

/** What the drawing shows (pure; exported for tests). */
export function wellOf({ moves: m, effects: e }) {
  const valve = (x) => (x >= 0.99 ? 'open' : x <= 0.01 ? 'shut' : 'between');
  return {
    deep: valve(m.deep), master: valve(m.master), wing: valve(m.wing), main: valve(m.main), test: valve(m.test), choke: share(m.choke),
    flows: e.flow > 0.02, toMain: e.toMain > 0.02, toTest: e.toTest > 0.02, before: -120 + 240 * share(e.before), after: -120 + 240 * share(e.after), alarm: m.lamp_high > 0 || m.lamp_low > 0,
    warm: share(e.warm), cold: m.lamp_cold > 0, narrowed: e.narrowed > 0, inject: e.inject > 0, oil: share(m.oil), holds: m.oil > 0.42, oilLow: m.lamp_oil > 0, stopped: e.holds > 0,
  };
}

export function createWellSide({ label }) {
  const { el, svg, make, place } = createSide(VIEW, label), way = (d, extra = '') => ({ e: make('path', { class: 'mud cut' + extra, d }, svg), extra }), paint = (l, on, name = 'oil') => l.e.setAttribute('class', 'mud ' + (on ? name : 'cut') + l.extra);
  el.classList.add('wells');
  // sea, seabed, rock with oil
  make('rect', { class: 'sea', x: 0, y: SEA, width: 60, height: BED - SEA }, svg);
  make('path', { class: 'surface', d: `M0,${SEA} H60` }, svg);
  make('rect', { class: 'bed', x: 0, y: BED, width: 60, height: 98 - BED }, svg);
  make('rect', { class: 'oil', x: 0, y: 92, width: 60, height: 6 }, svg);
  make('path', { class: 'casing', d: `M${WELL - 5},94 V44 M${WELL + 5},94 V44` }, svg);
  // oil that holds the valves open: from its tank to each valve
  const holds = make('path', { class: 'vent', d: `M9,18 H18 V84 H${WELL - 5} M18,54 H${WELL - 5} M9,18 H50 V28` }, svg);
  make('rect', { class: 'choke', x: OIL.x - 1.6, y: OIL.top - 1.6, width: 9.2, height: OIL.h + 3.2 }, svg);
  const oil = make('rect', { class: 'amount', x: OIL.x, width: 6, y: OIL.top + OIL.h, height: 0 }, svg);
  // the way of the oil
  const ways = { well: way(`M${WELL},94 V${LINE} H${CHOKE - 9}`), on: way(`M${CHOKE + 9},${LINE} H${TEE}`), main: way(`M${TEE},${LINE} H${MAIN}`), test: way(`M${TEE},${LINE} V13 H${TEST}`), header: way(`M${MAIN},${LINE} V78`, ' thick'), small: way(`M${TEST},13 V78`) };
  // cap of the tree: here a wire can go down
  make('path', { class: 'shaft', d: `M${WELL},${LINE - 2} V23` }, svg);
  // where the oil goes: production and test separator
  const vessels = [[MAIN, 21, 13], [TEST, 14, 9]].map(([x, w, h]) => make('rect', { class: 'shell', x: x - w / 2, y: 79, width: w, height: h, rx: h / 2 }, svg));
  // choke: a narrow place, and how far it is open
  const shape = make('path', { class: 'body', d: `M${CHOKE - 9},${LINE - 6} L${CHOKE - 2},${LINE - 2} H${CHOKE + 2} L${CHOKE + 9},${LINE - 6} V${LINE + 6} L${CHOKE + 2},${LINE + 2} H${CHOKE - 2} L${CHOKE - 9},${LINE + 6} Z` }, svg);
  const ice = make('path', { class: 'ice', d: [0, 60, 120].map((a) => { const x = 5.4 * Math.cos((a * Math.PI) / 180), y = 5.4 * Math.sin((a * Math.PI) / 180); return `M${(CHOKE - x).toFixed(1)},${(LINE - y).toFixed(1)} L${(CHOKE + x).toFixed(1)},${(LINE + y).toFixed(1)}`; }).join(' ') }, svg);
  make('rect', { class: 'choke', x: CHOKE - BAR / 2 - 1.5, y: 44, width: BAR + 3, height: 8 }, svg);
  const bar = make('rect', { class: 'amount', x: CHOKE - BAR / 2, y: 45.5, height: 5, width: 0 }, svg);
  // what is pumped in against ice
  const drip = way(`M59,54 V${LINE + 3}`, ' thin'), drop = make('path', { class: 'drop', d: 'M0,-5 C3,-1 3.6,0.2 3.6,1.8 A3.6,3.6 0 0 1 -3.6,1.8 C-3.6,0.2 -3,-1 0,-5 Z', transform: 'translate(59,59)' }, svg);
  // warmth behind the choke
  make('rect', { class: 'choke', x: WARM.x - 1.5, y: WARM.top - 1.5, width: 7, height: WARM.h + 3, rx: 3 }, svg);
  const warm = make('rect', { class: 'amount', x: WARM.x, width: 4, y: WARM.top + WARM.h, height: 0 }, svg);
  make('path', { class: 'seat', d: `M${WARM.x + 7},${WARM.top + WARM.h * 0.55} h4` }, svg);
  const dials = Object.fromEntries(Object.entries(DIALS).map(([k, [x, y]]) => {
    make('path', { class: 'shaft fine', d: `M${x},${y + 9} V${LINE - 2}` }, svg);
    const g = make('g', { transform: `translate(${x},${y})` }, svg);
    return [k, { face: make('circle', { class: 'dial', r: 9.4 }, g), needle: make('path', { class: 'pointer', d: 'M0,1.8 V-6.6' }, g) }];
  }));
  const spot = (cx, cy) => make('circle', { class: 'valve shut', cx, cy, r: 4.6 }, svg), valves = { deep: spot(WELL, 84), master: spot(WELL, 54), wing: spot(47, LINE), main: spot(126, LINE), test: spot(126, 13) };
  const fill = (e, box, part) => { const h = box.h * part; e.setAttribute('y', (box.top + box.h - h).toFixed(2)); e.setAttribute('height', h.toFixed(2)); };
  return {
    el, place,
    update(scene) {
      const s = wellOf(scene);
      for (const k of ['deep', 'master', 'wing', 'main', 'test']) valves[k].setAttribute('class', 'valve ' + s[k]);
      paint(ways.well, s.flows); paint(ways.on, s.flows); paint(ways.main, s.toMain); paint(ways.test, s.toTest); paint(ways.header, s.toMain); paint(ways.small, s.toTest); paint(drip, s.inject, 'water');
      vessels[0].setAttribute('class', 'shell ' + (s.toMain ? 'good' : 'rest')); vessels[1].setAttribute('class', 'shell ' + (s.toTest ? 'good' : 'rest'));
      holds.setAttribute('class', 'vent' + (s.holds ? ' on' : ''));
      fill(oil, OIL, s.oil); oil.setAttribute('class', 'amount' + (s.oilLow ? ' bad' : ''));
      fill(warm, WARM, s.warm); warm.setAttribute('class', 'amount ' + (s.cold ? 'water' : 'warn'));
      bar.setAttribute('width', (BAR * s.choke).toFixed(2));
      shape.setAttribute('class', 'body' + (s.narrowed ? ' bad' : '')); ice.setAttribute('visibility', s.narrowed ? 'visible' : 'hidden');
      drop.setAttribute('visibility', s.inject ? 'visible' : 'hidden');
      for (const k of ['before', 'after']) dials[k].needle.setAttribute('transform', `rotate(${s[k].toFixed(1)})`);
      dials.after.face.setAttribute('class', 'dial' + (s.alarm ? ' warn' : ''));
    },
  };
}
