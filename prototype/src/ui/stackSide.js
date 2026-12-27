// The preventers cut open (ROADMAP 1h.7c): whoever works at their control unit stands too far off to see what the levers
// do. This small drawing beside the 3D picture shows it: from above the annular preventer, the pipe rams and the blind
// rams, each with the colour of its lamp. It only shows the state of the exercise. ILLUSTRATIVE (Class C), not to scale.
import { createSide } from './side.js';

export const VIEW = { x: -50, top: 118, w: 100, h: 120 };
const BORE = 10, PIPE = 4.4; // half the width of the hole and of the pipe

/** Where the inner edge of each element stands, and its state (pure; exported for tests). */
export function stackOf({ moves, effects }) {
  const pipe = effects.hole === 'pipe', from = BORE + 0.6, to = { annular: pipe ? PIPE : 0, ram_pipe: PIPE, ram_blind: 0 };
  const one = (id) => ({ edge: from + (to[id] - from) * moves[id], state: moves[id] >= 1 ? 'shut' : moves[id] <= 0 ? 'open' : 'between' });
  return { pipe, annular: one('annular'), ram_pipe: one('ram_pipe'), ram_blind: one('ram_blind') };
}

export function createStackSide({ label }) {
  const { el, svg, make, place } = createSide(VIEW, label);
  el.classList.add('stack');
  const up = make('g', { transform: 'scale(1,-1)' }, svg), sides = [-1, 1];
  const way = (c, d, parent = up) => make('path', { class: c, d }, parent);
  // the hole with the string in it, and the bodies around them: a dome, two blocks with their long bonnets, a spool below
  way('bore', `M${-BORE},4 H${BORE} V114 H${-BORE} Z`);
  const string = make('g', {}, up);
  way('rod', `M${-PIPE},0 H${PIPE} V118 H${-PIPE} Z`, string);
  const bodies = [`M${BORE},76 H27 V92 Q27,104 16,106 H${BORE} Z`, `M${BORE},46 H26 V48 H44 V68 H26 V70 H${BORE} Z`, `M${BORE},18 H26 V20 H44 V40 H26 V42 H${BORE} Z`, `M${BORE},4 H18 V14 H${BORE} Z`, `M${BORE},70 H20 V76 H${BORE} Z`, `M${BORE},42 H20 V46 H${BORE} Z`, `M${BORE},14 H15 V18 H${BORE} Z`];
  for (const s of sides) { const g = make('g', { transform: `scale(${s},1)` }, up); for (const d of bodies) way('body', d, g); }
  // the moving parts, each a pair that slides inwards; drawn from the inner edge at 0
  const shapes = { annular: 'M0,82 L3,80 H12 V99 H5 L0,95 Z', ram_pipe: 'M0,52 H24 V64 H0 Z M24,56.5 H30 V59.5 H24 Z', ram_blind: 'M0,24 H24 V36 H0 Z M24,28.5 H30 V31.5 H24 Z' };
  const parts = Object.fromEntries(Object.entries(shapes).map(([id, d]) => [id, sides.map((s) => { const g = make('g', { transform: `scale(${s},1)` }, up); return way('part', d, g); })]));
  return {
    el, place,
    update(scene) {
      const s = stackOf(scene);
      string.style.display = s.pipe ? '' : 'none';
      for (const [id, pair] of Object.entries(parts)) for (const p of pair) { p.setAttribute('transform', `translate(${s[id].edge.toFixed(2)},0)`); p.setAttribute('class', 'part ' + s[id].state); }
    },
  };
}
