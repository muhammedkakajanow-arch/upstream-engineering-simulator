// The helideck from above (ROADMAP 1h.7f3): the deck with its circle and stair, where the wind goes, the red lights, the foam
// pipe, the helicopter and the people who come and go. It helps to see who may walk where. What has to be found by
// looking around is not in it: the crane, something loose, somebody who walks out, an empty place at the foam.
// It only shows the state of the exercise. ILLUSTRATIVE (Class C), not to scale.
import { createSide } from './side.js';
import { HELPER, NOSE, PAD, enterAt, fetchAt, flightAt, leaveAt, wedgeAt } from '../scene/offshore/deckPlaces.js';

export const VIEW = { x: 0, top: 0, w: 172, h: 92 };
const M = 3.45, MIDDLE = [102, 46], EDGE = 7, SOCK = [27, 66];
/** From the platform to the drawing: along the deck to the right, the right hand of whoever stands at the panel downward. */
export const at = (x, z) => [MIDDLE[0] + (x - PAD[0]) * M, MIDDLE[1] + (z - PAD[1]) * M];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/** What the drawing shows (pure; exported for tests). */
export function deckOf({ moves: m, effects: e }, clock = 0) {
  const q = flightAt(e, clock), w = e.sock, p = q && at(q.x, q.z), near = q ? clamp(1 - (q.y - 22) / 34, 0.45, 1) : 0;
  const three = [0, 1, 2], on = (k) => (k.inside ? null : at(k.x, k.z)), helper = e.fetch ? fetchAt(e.swept) : e.wedge > 0 ? wedgeAt(w, e.wedge, false) : { x: HELPER[0], z: HELPER[2] };
  return {
    heli: q && { x: clamp(p[0], EDGE, VIEW.w - EDGE), y: clamp(p[1], EDGE, VIEW.h - EDGE), far: p[0] < 0 || p[0] > VIEW.w || p[1] < 0 || p[1] > VIEW.h, turn: q.yaw, size: near, stands: e.heli === 4 },
    beacon: e.beacon > 0, sock: w, red: m.lamp_red > 0, foam: m.foam > 0.5, wedges: e.wedges > 0, helper: at(helper.x, helper.z),
    out: three.map((i) => (e.out > 0 ? on(leaveAt(w, i, e.out)) : null)), in: three.map((i) => on(enterAt(w, i, e.in))),
  };
}

export function createDeckSide({ label }) {
  const { el, svg, make, place } = createSide(VIEW, label), [cx, cy] = MIDDLE, R = 10.6 * M, put = (g, p) => { g.style.display = p ? '' : 'none'; if (p) g.setAttribute('transform', `translate(${p[0].toFixed(1)},${p[1].toFixed(1)})`); };
  el.classList.add('pad');
  make('rect', { class: 'sea', x: 0, y: 0, width: VIEW.w, height: VIEW.h }, svg);
  make('rect', { class: 'roof', x: 0, y: 0, width: at(18.4, 0)[0], height: VIEW.h }, svg);
  make('circle', { class: 'landing', cx, cy, r: R }, svg);
  make('circle', { class: 'ringed', cx, cy, r: R * 0.52 }, svg);
  make('path', { class: 'letter', d: `M${cx - 5},${cy - 6} v12 M${cx + 5},${cy - 6} v12 M${cx - 5},${cy} h10` }, svg);
  const [sx, sy] = at(15.75, -2.5), [ex, ey] = at(18.75, -1.5);
  make('rect', { class: 'steps', x: sx, y: sy, width: ex - sx, height: ey - sy }, svg);
  for (let k = 1; k < 5; k++) make('path', { class: 'lace', d: `M${(sx + ((ex - sx) * k) / 5).toFixed(1)},${sy} V${ey}` }, svg);
  const pipe = make('path', { class: 'pipe', d: `M${at(18.05, -4.6).join()} L${at(18.05, 2.75).join()}` }, svg);
  for (const z of [-4.6, 2.75]) make('path', { class: 'pipe on', d: `M${at(17.8, z).join()} h7` }, svg);
  const [px, py] = at(17.1, 0.15);
  make('circle', { class: 'you', cx: px, cy: py, r: 2.6 }, svg);
  const lights = [[18.86, -3.6], [18.86, 3.6], [38.17, -3.55], [38.17, 3.55]].map(([x, z]) => { const [a, b] = at(x, z); return make('circle', { class: 'lamp', cx: a, cy: b, r: 2.4 }, svg); });
  const sock = make('path', { class: 'sock', d: 'M0,-3.6 L17,-1.4 V1.4 L0,3.6 Z' }, svg);
  const heli = make('g', { class: 'flyer' }, svg);
  make('path', { class: 'body', d: 'M15,0 C14,4 8,5 2,4.4 L-8,1.4 H-26 V-1.4 H-8 L2,-4.4 C8,-5 14,-4 15,0 Z M-24,-4 h3 v8 h-3 Z' }, heli);
  make('circle', { class: 'rotor', r: 6.4 * M }, heli);
  const blades = make('path', { class: 'blades', d: `M${-6.4 * M},0 H${6.4 * M} M0,${-6.4 * M} V${6.4 * M}` }, heli), beacon = make('circle', { class: 'lamp', cx: -5, cy: 0, r: 2.6 }, heli);
  const wedges = make('path', { class: 'wedges', d: 'M-9,5.4 v4 M-2,5.4 v4 M-9,-5.4 v-4 M-2,-5.4 v-4' }, heli);
  const dot = (kind) => make('circle', { class: 'crewman ' + kind, r: 2.3 }, svg), helper = dot(''), out = [0, 1, 2].map(() => dot('guest')), going = [0, 1, 2].map(() => dot('leaves'));
  let last = null, a = 0;
  return {
    el, place,
    /** now: ms */
    update(scene, now = performance.now()) {
      const s = deckOf(scene, now / 1000), dt = last === null ? 0 : Math.min(0.2, (now - last) / 1000);
      last = now;
      a = (a + 520 * dt) % 360;
      sock.setAttribute('transform', `translate(${SOCK.join()}) rotate(${(-(NOSE[s.sock] + Math.PI) * 180) / Math.PI})`); // the tail away from the wind, the nose of the helicopter against it
      for (const l of lights) l.setAttribute('class', 'lamp' + (s.red ? ' on' : ''));
      pipe.setAttribute('class', 'pipe' + (s.foam ? ' full' : ''));
      heli.style.display = s.heli ? '' : 'none';
      if (s.heli) heli.setAttribute('transform', `translate(${s.heli.x.toFixed(1)},${s.heli.y.toFixed(1)}) rotate(${((-s.heli.turn * 180) / Math.PI).toFixed(1)}) scale(${(s.heli.far ? 0.3 : s.heli.size).toFixed(2)})`);
      blades.setAttribute('transform', `rotate(${a.toFixed(0)})`);
      beacon.setAttribute('class', 'lamp' + (s.beacon ? ' on' : ''));
      wedges.style.display = s.wedges ? '' : 'none';
      put(helper, s.helper);
      s.out.forEach((p, i) => put(out[i], p));
      s.in.forEach((p, i) => put(going[i], p));
    },
  };
}
