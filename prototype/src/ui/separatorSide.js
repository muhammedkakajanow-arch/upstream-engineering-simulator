// The test separator cut lengthwise (ROADMAP 1h.7d): all three levels, the valves that hold them and the pressure at one
// glance, for the 3D picture often shows a panel or a single valve only. It lies the same way round as the vessel seen
// from the front. It only shows the state of the exercise. ILLUSTRATIVE (Class C), not to scale.
import { createSide } from './side.js';

export const VIEW = { x: 0, top: 0, w: 150, h: 92 };
const BODY = { x: 12, y: 24, w: 118, h: 44 }, WEIR = 92, WEIR_TOP = 0.55, BAR = 15;
/** Lines out of the vessel: x where they leave it, up or down, the way they go. */
const LINES = { gas: { x: 110, up: true, d: 'M110,25 V11 H143' }, water: { x: 72, d: 'M72,67 V83 H52' }, oil: { x: 110, d: 'M110,67 V83 H143' } };
const DIAL = { x: 40, y: 20, r: 13 };
const yOf = (share) => BODY.y + BODY.h * (1 - Math.max(0, Math.min(1, share)));

/** What the drawing shows (pure; exported for tests): heights in the drawing, shares of the valves, angle of the needle. */
export function sectionOf({ moves, effects }) {
  const e = effects;
  return {
    water: yOf(e.border), oil: yOf(e.level), chamber: yOf(e.chamber), over: e.over > 0, mixed: e.mixed > 0,
    gasTint: Math.min(0.85, 0.1 + 0.32 * e.pressure), needle: -90 + 180 * moves.needle,
    valves: { gas: moves.gas, oil: moves.oil, water: moves.water }, flows: { gas: moves.flow_gas > 0.02, oil: moves.flow_oil > 0.02, water: moves.flow_water > 0.02, inlet: e.inflow > 0.03 },
    hand: { gas: e.modes.gas !== 'auto', oil: e.modes.oil !== 'auto', water: e.modes.water !== 'auto' },
    inlet: moves.inlet >= 1 ? 'open' : moves.inlet <= 0 ? 'shut' : 'between', held: moves.lamp_ready < 1, high: moves.lamp_pressure > 0,
  };
}

export function createSeparatorSide({ label }) {
  const { el, svg, make, place } = createSide(VIEW, label);
  el.classList.add('vessel');
  const id = 'sep-body', clip = make('clipPath', { id }, make('defs', {}, svg));
  make('rect', { x: BODY.x, y: BODY.y, width: BODY.w, height: BODY.h, rx: 15 }, clip);
  const lines = Object.fromEntries(Object.entries(LINES).map(([n, l]) => [n, make('path', { class: 'mud cut', d: l.d }, svg)])), inlet = make('path', { class: 'mud cut', d: 'M0,40 H13' }, svg);
  const g = make('g', { 'clip-path': `url(#${id})` }, svg), rect = (cls, x, w) => make('rect', { class: cls, x, width: w, y: BODY.y, height: 0 }, g);
  const gas = make('rect', { class: 'gas', x: BODY.x, y: BODY.y, width: BODY.w, height: BODY.h }, g);
  const oil = rect('oil', BODY.x, WEIR - BODY.x), water = rect('water', BODY.x, WEIR - BODY.x), chamber = rect('oil', WEIR, BODY.x + BODY.w - WEIR);
  const spill = make('path', { class: 'spill', d: '' }, g);
  make('path', { class: 'weir', d: `M${WEIR},${BODY.y + BODY.h} V${yOf(WEIR_TOP)}` }, g);
  const body = make('rect', { class: 'shell', x: BODY.x, y: BODY.y, width: BODY.w, height: BODY.h, rx: 15 }, svg);
  const gate = make('circle', { class: 'valve open', cx: 5, cy: 40, r: 4.6 }, svg);
  const bars = Object.fromEntries(Object.entries(LINES).map(([n, l]) => {
    const y = l.up ? 3.5 : 75.5, x = n === 'water' ? 57 : 127;
    make('rect', { class: 'choke', x: x - 5, y, width: 10, height: BAR }, svg);
    return [n, { e: make('rect', { class: 'amount', x: x - 3.6, width: 7.2, y: y + BAR - 1.4, height: 0 }, svg), foot: y + BAR - 1.4, hand: make('circle', { class: 'byhand', cx: x + 9, cy: y + 3, r: 2.4 }, svg) }];
  }));
  const dial = make('g', { transform: `translate(${DIAL.x},${DIAL.y})` }, svg), arc = (a, b, r) => { const p = (t) => `${(-Math.cos(t * Math.PI) * r).toFixed(2)},${(-Math.sin(t * Math.PI) * r).toFixed(2)}`; return `M${p(a)} A${r},${r} 0 0 1 ${p(b)}`; };
  make('path', { class: 'plate', d: `M-15.5,2 V0 A15.5,15.5 0 0 1 15.5,0 V2 Z` }, dial);
  make('path', { class: 'scale', d: arc(0, 1, DIAL.r) }, dial);
  make('path', { class: 'scale good', d: arc(0.4, 0.62, DIAL.r) }, dial);
  make('path', { class: 'scale bad', d: arc(0.8, 1, DIAL.r) }, dial);
  const needle = make('path', { class: 'pointer', d: 'M0,0 V-11' }, dial);
  const fill = (e, top, foot = BODY.y + BODY.h) => { e.setAttribute('y', top.toFixed(2)); e.setAttribute('height', Math.max(0, foot - top).toFixed(2)); };
  return {
    el, place,
    update(scene) {
      const s = sectionOf(scene), set = (e, name) => e.setAttribute('class', name);
      fill(oil, s.oil); fill(water, s.water); fill(chamber, s.chamber);
      set(chamber, s.mixed ? 'oil mixed' : 'oil');
      gas.setAttribute('opacity', s.gasTint.toFixed(2));
      spill.setAttribute('d', s.over ? `M${WEIR},${yOf(WEIR_TOP)} H${WEIR + 2.5} V${Math.max(s.chamber, yOf(WEIR_TOP)).toFixed(2)}` : '');
      set(body, 'shell' + (s.held ? ' held' : ''));
      set(gate, 'valve ' + s.inlet);
      set(inlet, 'mud ' + (s.flows.inlet ? 'flow' : 'cut'));
      for (const n of Object.keys(LINES)) {
        set(lines[n], 'mud ' + (s.flows[n] ? n : 'cut'));
        const h = (BAR - 2.8) * s.valves[n];
        bars[n].e.setAttribute('height', h.toFixed(2)); bars[n].e.setAttribute('y', (bars[n].foot - h).toFixed(2));
        bars[n].hand.setAttribute('visibility', s.hand[n] ? 'visible' : 'hidden');
      }
      needle.setAttribute('transform', `rotate(${s.needle.toFixed(1)})`);
      set(needle, 'pointer' + (s.high ? ' bad' : ''));
    },
  };
}
