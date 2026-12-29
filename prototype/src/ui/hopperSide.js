// The mixing hopper cut open (ROADMAP 1h.7g): powder in the cone, the gate below it, the jet that pulls it down, the pipe
// back into the tank. The 3D picture shows only the opening. While the learner has to find out what is wrong, the inside
// stays hidden. It only shows the state of the exercise. ILLUSTRATIVE (Class C), not to scale.
import { createSide } from './side.js';

export const VIEW = { x: 0, top: 0, w: 150, h: 104 };
const M = 62, RIM = 12, EDGE = 28, FOOT = 58, WIDE = 28, NECK = 6, PIPE = 74;
const clamp = (v) => Math.max(0, Math.min(1, v));
/** Half the inside of the hopper at a height of the drawing. */
const half = (y) => (y <= EDGE ? WIDE : NECK + (WIDE - NECK) * clamp((FOOT - y) / (FOOT - EDGE)));

/** What the drawing shows (pure; exported for tests). Heights in the drawing; null: nothing of it. */
export function hopperOf({ moves, effects: e }) {
  const share = e.barite + e.clay, hidden = e.secret > 0;
  return {
    hidden, powder: hidden || share < 0.005 ? null : FOOT - (FOOT - EDGE + 6) * clamp(share) ** 0.5, tone: share > 0 ? e.clay / share : 0,
    liquid: hidden || e.up < 0.02 ? null : FOOT - (FOOT - RIM) * clamp(e.up), over: !hidden && e.over > 0,
    falls: !hidden && e.sinks > 0, hangs: !hidden && e.hangs > 0, plugged: !hidden && e.plugged > 0, heap: hidden || e.plugged ? 0 : clamp(e.load),
    gate: hidden ? null : clamp(moves.gate), jet: moves.pump > 0.15, pulls: !hidden && moves.draught > 0.35, mixes: e.stir > 0, water: moves.water > 0,
  };
}

export function createHopperSide({ label }) {
  const { el, svg, make, place } = createSide(VIEW, label), id = 'hopper-inside';
  el.classList.add('hopper');
  const inside = `M${M - WIDE},${RIM - 4} V${EDGE} L${M - NECK},${FOOT} V${FOOT + 12} H${M + NECK} V${FOOT} L${M + WIDE},${EDGE} V${RIM - 4} Z`;
  make('path', { d: inside }, make('clipPath', { id }, make('defs', {}, svg)));
  // tank with the way out to the pump and the way back
  const tank = { x: 112, y: 36, w: 34, h: 60 }, level = 46;
  make('rect', { class: 'mudtank', x: tank.x, y: level, width: tank.w, height: tank.y + tank.h - level }, svg);
  const swirl = make('path', { class: 'swirl', d: `M${tank.x + 7},${level + 15} q5,-6 10,0 t10,0 M${tank.x + 7},${level + 30} q5,-6 10,0 t10,0` }, svg);
  const lines = [make('path', { class: 'mud', d: `M${tank.x},90 H16 V${PIPE + 6}` }, svg), make('path', { class: 'mud', d: `M22,${PIPE} H46` }, svg), make('path', { class: 'mud', d: `M${M + 16},${PIPE} H${tank.x + 4}` }, svg)];
  make('path', { class: 'shell', d: `M${tank.x},${tank.y} V${tank.y + tank.h} H${tank.x + tank.w} V${tank.y}` }, svg);
  const pump = make('circle', { class: 'valve', cx: 16, cy: PIPE, r: 8 }, svg);
  make('path', { class: 'blade', d: `M13,${PIPE - 4} L20,${PIPE} L13,${PIPE + 4} Z` }, svg);
  // body with the nozzle and its jet
  make('path', { class: 'bodywork', d: `M46,${PIPE - 8} H${M + 8} L${M + 18},${PIPE - 4} V${PIPE + 4} L${M + 8},${PIPE + 8} H46 Z` }, svg);
  const jet = make('path', { class: 'jet', d: `M46,${PIPE - 4} L54,${PIPE - 1.6} V${PIPE + 1.6} L46,${PIPE + 4} Z M55,${PIPE} H${M + 17}` }, svg);
  const g = make('g', { 'clip-path': `url(#${id})` }, svg);
  const powder = make('path', { class: 'powder', d: '' }, g), hollow = make('path', { class: 'hollow', d: '' }, g), stream = make('rect', { class: 'powder', x: M - 3.4, y: FOOT - 1, width: 6.8, height: 14 }, g), liquid = make('rect', { class: 'mudtank', x: M - WIDE, width: 2 * WIDE, y: FOOT, height: 0 }, g);
  const plug = make('path', { class: 'plug', d: `M${M - NECK},${FOOT + 3} q${NECK},-4 ${2 * NECK},0 L${M + NECK + 2},${PIPE + 3} q${-NECK - 2},4 ${-2 * NECK - 4},0 Z` }, svg), heap = make('path', { class: 'powder', d: '' }, svg);
  make('path', { class: 'shell', d: `M${M - WIDE},${RIM - 4} V${EDGE} L${M - NECK},${FOOT} V${PIPE - 8} M${M + NECK},${PIPE - 8} V${FOOT} L${M + WIDE},${EDGE} V${RIM - 4}` }, svg);
  const gate = make('rect', { class: 'part', x: M - NECK - 1, width: 2 * NECK + 2, y: FOOT + 1, height: 3.4 }, svg);
  const spill = make('path', { class: 'spill', d: `M${M - WIDE - 3},${RIM - 3} V54 M${M + WIDE + 3},${RIM - 3} V54` }, svg), water = make('path', { class: 'jet', d: `M${M - WIDE - 6},4 H${M - WIDE + 7} V${EDGE + 4}` }, svg);
  const arrow = make('path', { class: 'pull', d: `M${M},${FOOT - 20} V${FOOT - 8} M${M - 4},${FOOT - 12} L${M},${FOOT - 7} L${M + 4},${FOOT - 12}` }, svg);
  const cover = make('path', { class: 'cover', d: inside }, svg), ask = make('text', { class: 'sign ask', x: M, y: 38 }, svg);
  ask.textContent = '?';
  const show = (e, on) => e.setAttribute('visibility', on ? 'visible' : 'hidden');
  return {
    el, place,
    update(scene) {
      const s = hopperOf(scene), top = s.powder;
      show(powder, top !== null);
      if (top !== null) {
        const w = half(top), dip = s.falls ? 5 : -1.5;
        powder.setAttribute('d', `M${M - w - 1},${top.toFixed(1)} Q${M},${(top + 2 * dip).toFixed(1)} ${M + w + 1},${top.toFixed(1)} V${FOOT + 1} H${M - w - 1} Z`);
        powder.setAttribute('class', 'powder' + (s.tone > 0.5 ? ' clay' : ''));
      }
      show(hollow, s.hangs);
      if (s.hangs) hollow.setAttribute('d', `M${M - 14},${FOOT + 2} Q${M},${Math.max(top + 6, FOOT - 24).toFixed(1)} ${M + 14},${FOOT + 2} Z`);
      show(stream, s.falls);
      stream.setAttribute('class', 'powder' + (s.tone > 0.5 ? ' clay' : ''));
      show(liquid, s.liquid !== null);
      if (s.liquid !== null) { liquid.setAttribute('y', s.liquid.toFixed(1)); liquid.setAttribute('height', (FOOT + 12 - s.liquid).toFixed(1)); }
      show(plug, s.plugged);
      show(heap, s.heap > 0.05);
      heap.setAttribute('d', `M${M - 10},${PIPE + 7.4} Q${M},${(PIPE + 7.4 - 24 * s.heap).toFixed(1)} ${M + 10},${PIPE + 7.4} Z`);
      show(gate, s.gate !== null);
      gate.setAttribute('x', (M - NECK - 1 - (2 * NECK + 2) * (s.gate || 0)).toFixed(1));
      gate.setAttribute('class', 'part ' + (s.gate > 0.05 ? 'open' : 'shut'));
      show(jet, s.jet); show(arrow, s.pulls); show(spill, s.over); show(water, s.water); show(swirl, s.mixes); show(cover, s.hidden); show(ask, s.hidden);
      pump.setAttribute('class', 'valve ' + (s.jet ? 'open' : 'shut'));
      for (const l of lines) l.setAttribute('class', 'mud ' + (s.jet ? 'flow' : 'stands'));
    },
  };
}
