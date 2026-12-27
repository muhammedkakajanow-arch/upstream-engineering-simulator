// The choke manifold from above as a plan (ROADMAP 1h.7c): three lines side by side with the numbers of their valves. Whoever
// stands in front of it sees only the nearest valves; the drawing shows how all of them stand and how far the mud gets.
// It only shows the state of the exercise. ILLUSTRATIVE (Class C), a plausible arrangement, not to scale.
import { createSide } from './side.js';

export const VIEW = { x: 0, top: 0, w: 150, h: 92 };
const ROW = { hand: 16, middle: 42, far: 68 }, IN = 12, OUT = 122;
/** What stands in each line, from the inlet to the chamber: [number of a valve or 'choke', place along the line]. */
const ALONG = { hand: [[1, 32], [2, 50], ['choke', 72], [3, 96]], middle: [[7, 32], [8, 50]], far: [[4, 32], [5, 50], ['choke', 72], [6, 96]] };
const FLARE = [9, 68, 138]; // the line to the flare leaves the chamber beside the remote line

/** State of every valve, of every piece of pipe and of the chokes (pure; exported for tests). A piece is 'flow' when mud goes
 *  through it, 'stands' when it is open to the inlet but ends at a shut valve, 'cut' when neither side reaches it. */
export function linesOf({ moves, effects }) {
  const valves = {}, pieces = {};
  for (let n = 1; n <= 9; n++) { const at = moves['valve_' + n]; valves[n] = at >= 1 ? 'open' : at <= 0 ? 'shut' : 'between'; }
  for (const [line, list] of Object.entries(ALONG)) {
    let reached = true;
    pieces[line] = [];
    for (const [n] of list) { if (n === 'choke') continue; pieces[line].push(reached ? 'stands' : 'cut'); if (valves[n] === 'shut') reached = false; }
    pieces[line].push(reached ? 'stands' : 'cut');
    if (reached) pieces[line] = pieces[line].map(() => 'flow');
  }
  const some = Object.values(pieces).some((l) => l[0] === 'flow');
  return { valves, pieces, out: some ? 'flow' : 'cut', flare: some && valves[9] !== 'shut' ? 'flow' : 'cut', chokes: { hand: moves.choke_hand, far: moves.position }, ways: { ...effects.ways } };
}

export function createManifoldSide({ label }) {
  const { el, svg, make, place } = createSide(VIEW, label);
  el.classList.add('lines');
  const line = (d) => make('path', { class: 'mud cut', d }, svg), pipes = {}, valves = {}, chokes = {};
  const inlet = line(`M1,${ROW.middle} H${IN}`), outlet = line(`M${OUT},${ROW.middle} H142`), tip = make('path', { class: 'tip', d: `M141,${ROW.middle - 5} L149,${ROW.middle} L141,${ROW.middle + 5} Z` }, svg);
  const flare = [line(`M${OUT},${FLARE[1]} H${FLARE[2] - 6}`), line(`M${FLARE[2]},${FLARE[1] + 6} V82`)];
  for (const [id, list] of Object.entries(ALONG)) {
    const at = [IN, ...list.filter(([n]) => n !== 'choke').map(([, x]) => x), OUT];
    pipes[id] = at.slice(1).map((x, k) => line(`M${at[k]},${ROW[id]} H${x}`));
  }
  for (const x of [IN, OUT]) make('path', { class: 'block', d: `M${x - 3.5},8 H${x + 3.5} V76 H${x - 3.5} Z` }, svg);
  make('path', { class: 'flame', d: 'M138,91 C131,90 131,85 136,80 C136,83 138,83 138,79 C144,84 145,90 138,91 Z' }, svg);
  for (const id of ['hand', 'far']) { // two wedges that close the line between them
    const g = make('g', { transform: `translate(72,${ROW[id]})` }, svg);
    make('path', { class: 'choke', d: 'M-9,-9 H9 V9 H-9 Z' }, g);
    chokes[id] = [-1, 1].map((s) => make('path', { class: 'wedge', d: 'M-7,0 L7,0 L0,7 Z' }, make('g', { transform: `scale(1,${s})` }, g)));
  }
  const all = [...Object.entries(ALONG).flatMap(([id, list]) => list.filter(([n]) => n !== 'choke').map(([n, x]) => [n, x, ROW[id]])), [FLARE[0], FLARE[2], FLARE[1]]];
  for (const [n, x, y] of all) {
    const g = make('g', { transform: `translate(${x},${y})` }, svg);
    const round = make('circle', { class: 'valve', r: 7.6 }, g), text = make('text', { class: 'number', y: 3.7 }, g);
    text.textContent = String(n);
    valves[n] = round;
  }
  return {
    el, place,
    update(scene) {
      const s = linesOf(scene), set = (e, name) => e.setAttribute('class', name);
      for (const [n, e] of Object.entries(valves)) set(e, 'valve ' + s.valves[n]);
      for (const [id, list] of Object.entries(pipes)) list.forEach((e, k) => set(e, 'mud ' + s.pieces[id][k]));
      set(inlet, 'mud ' + (s.out === 'flow' ? 'flow' : 'stands'));
      set(outlet, 'mud ' + s.out); set(tip, 'tip ' + s.out);
      for (const e of flare) set(e, 'mud ' + s.flare);
      for (const id of ['hand', 'far']) for (const e of chokes[id]) e.setAttribute('transform', `translate(0,${(0.6 + s.chokes[id] * 4).toFixed(2)})`);
    },
  };
}
