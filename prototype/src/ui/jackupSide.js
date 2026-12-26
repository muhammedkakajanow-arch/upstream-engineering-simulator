// The jack-up rig drawn from the side (ROADMAP 1h.3b): the sea hides the legs, their feet and the seabed, and
// from a distance nobody sees whether the well centre stands over the slot. Beside the 3D picture this small
// drawing shows both: the rig between seabed and derrick, and the slots from above with the well centre as a
// cross. To scale with our own scene; ILLUSTRATIVE (Class C). It only shows the state of the exercise.
import { metersOf, PLACE, TARGETS } from '../ops/modules/jackup.js';

const NS = 'http://www.w3.org/2000/svg';
export const VIEW = { x: -24, top: 96, w: 146, h: 172 }; // m
const SEA = -20, BED = -70, LEG_TOP = 44.5, PLAN = { x: -7, y: 74, k: 3.4 }; // middle of the slots seen from above, and how much larger they are drawn
const SLOTS = [0, -3, -6].flatMap((x) => [-3, 0, 3].map((z) => [x, z]));

/** What the drawing shows for a state, in metres (pure; exported for tests). */
export function sideOf({ moves, effects }) {
  const m = metersOf(moves), t = TARGETS[effects.slot], x = m.away + PLACE.package - m.reach;
  return {
    hull: [m.away, m.hull], legs: [m.away, m.legs], package: [x, m.hull], water: effects.water, slot: [t.x, -t.side],
    cross: [Math.min(11, x), -m.side], far: x > 11, line: effects.inLine, stands: effects.set > 0.5, feet: BED + m.legs, floats: effects.load <= 0,
  };
}

export function createJackupSide({ label }) {
  const el = document.createElement('button');
  el.type = 'button';
  el.className = 'ops-side';
  el.setAttribute('aria-expanded', 'false');
  const make = (name, attrs, parent) => { const e = document.createElementNS(NS, name); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); if (parent) parent.append(e); return e; };
  const svg = make('svg', { viewBox: `${VIEW.x} ${-VIEW.top} ${VIEW.w} ${VIEW.h}`, 'aria-hidden': 'true' });
  const up = make('g', { transform: 'scale(1,-1)' }, svg), box = (g, c, x0, y0, x1, y1) => make('rect', { class: c, x: x0, y: y0, width: x1 - x0, height: y1 - y0 }, g), way = (g, c, d) => make('path', { class: c, d }, g);
  box(up, 'bed', VIEW.x, -76, VIEW.x + VIEW.w, BED);
  // the wellhead platform with its finished wells
  way(up, 'steel', `M-15,-10.6 L-17,${BED} M4,-10.6 L6.5,${BED} M-15.4,-24 L5,-42 M4.6,-24 L-16.2,-42 M-15.4,-24 H4.6 M-16.2,-42 H5.4`);
  way(up, 'deck', 'M-16,-5 H5.6 M-16,-10.6 H5.6 M-15,-10.6 V-5 M4.6,-10.6 V-5');
  way(up, 'well', `M-3,-7 V${BED - 6} M-6,-7 V${BED - 6}`);
  const target = way(up, 'goal', ''), done = way(up, 'pipe', '');
  const legs = make('g', {}, up);
  for (const x of [22, 54]) {
    way(legs, 'leg', `M${x - 4.5},${BED} V${LEG_TOP} M${x + 4.5},${BED} V${LEG_TOP}`);
    let d = `M${x - 4.5},${BED}`;
    for (let y = BED, side = 1; y < LEG_TOP - 5; y += 9.5, side = -side) d += ` L${x + 4.5 * side},${Math.min(LEG_TOP, y + 9.5)}`;
    way(legs, 'lace', d);
    way(legs, 'foot', `M${x - 7},${BED} L${x - 5},${BED + 3.5} H${x + 5} L${x + 7},${BED} L${x},${BED - 2} Z`);
  }
  const hull = make('g', {}, up);
  way(hull, 'hull', 'M10,-8 H76 L80,-3 V0 H10 Z');
  const water = box(hull, 'tank', 12, -7.4, 74, -7.4);
  way(hull, 'house', 'M62,0 V13 H78 V0 Z M16,0 V9 H28 V0 Z M48,0 V9 H60 V0 Z');
  const pack = make('g', {}, up);
  way(pack, 'beam', 'M-9,0.8 H30 V6.6 H-9 Z');
  way(pack, 'derrick', 'M-7,7 L-1.4,48 H1.4 L7,7 Z M-5.6,17 H5.6 M-4.3,27 H4.3 M-2.9,37 H2.9 M-7,7 L5.6,17 L-4.3,27 L2.9,37 L-1.4,48');
  const centre = way(pack, 'centre', 'M0,46 V-3');
  box(up, 'sea', VIEW.x, -76, VIEW.x + VIEW.w, SEA);
  way(up, 'surface', `M${VIEW.x},${SEA} H${VIEW.x + VIEW.w}`);
  // the slots from above, much larger
  const plan = make('g', { class: 'plan', transform: `translate(${PLAN.x},${-PLAN.y}) scale(${PLAN.k})` }, svg);
  make('rect', { class: 'mat', x: -4.9, y: -4.9, width: 9.8, height: 9.8, rx: 0.7 }, plan);
  const free = Object.values(TARGETS).map((t) => [t.x, -t.side].join());
  const dots = SLOTS.map(([x, z]) => make('circle', { cx: x + 3, cy: z, r: 0.95, class: free.includes([x, z].join()) ? 'free' : 'taken' }, plan));
  const cross = make('g', { class: 'cross' }, plan);
  make('path', { d: 'M-1.7,0 H1.7 M0,-1.7 V1.7' }, cross);
  el.append(svg);
  el.addEventListener('click', () => { const on = el.getAttribute('aria-expanded') !== 'true'; el.setAttribute('aria-expanded', String(on)); });
  return {
    el,
    /** Puts the drawing between two heights of the screen, px, as large as fits; gives back what it covers: { l, r, t, b }. */
    place(top, bottom) {
      el.style.top = Math.round(top) + 'px';
      el.style.maxWidth = Math.max(90, Math.round((bottom - top - 10) * VIEW.w / VIEW.h + 10)) + 'px';
      const r = el.getBoundingClientRect();
      return { l: r.left, r: r.right, t: r.top, b: r.bottom };
    },
    update(scene) {
      const s = sideOf(scene), at = ([x, y]) => `translate(${x.toFixed(2)},${y.toFixed(2)})`;
      el.setAttribute('aria-label', label());
      legs.setAttribute('transform', at(s.legs));
      hull.setAttribute('transform', at(s.hull));
      pack.setAttribute('transform', at(s.package));
      water.setAttribute('height', (s.water * 6.6).toFixed(2));
      target.setAttribute('d', `M${s.slot[0]},-5 V${BED}`);
      done.setAttribute('d', s.stands ? `M${s.slot[0]},7 V${BED - 6}` : '');
      dots.forEach((d, i) => d.classList.toggle('on', SLOTS[i].join() === s.slot.join()));
      cross.setAttribute('transform', `translate(${(Math.min(4.6, s.cross[0] + 3)).toFixed(2)},${s.cross[1].toFixed(2)})`);
      cross.classList.toggle('far', s.cross[0] + 3 > 4.6);
      el.classList.toggle('good', Boolean(s.line));
      centre.classList.toggle('on', Boolean(s.line));
    },
  };
}
