// The lines from two generators over the bar to the drives (ROADMAP 1h.7e), with the needle for joining: which switch is
// closed, who gives how much, who takes it. In the 3D picture engines and cabinets are never seen together. It only shows
// the state of the exercise. ILLUSTRATIVE (Class C), not to scale.
import { createSide } from './side.js';

export const VIEW = { x: 0, top: 0, w: 172, h: 98 };
const BAR_Y = 50, GEN = { A: 28, B: 76 }, GEN_Y = 16, R = 11.5, DIAL = { x: 134, y: 22, r: 18 }, LOADS = { pumps: 32, top: 86, lights: 140 }, FULL = 26;
const share = (x) => Math.max(0, Math.min(1, x));

/** What the drawing shows (pure; exported for tests). */
export function linesOf({ moves: m, effects: e }) {
  const set = (n) => ({
    turns: e['speed' + n], alive: e['speed' + n] > 0.8, closed: m['switch' + n] > 0.5, amount: share(e['give' + n] / 1.1), back: e['give' + n] < -0.02 && m['switch' + n] > 0.5,
    state: m['lamp_trip' + n] ? 'bad' : m['lamp_warn' + n] ? 'warn' : m['lamp_run' + n] ? 'good' : 'rest',
  });
  const live = m.lamp_live > 0, comes = live && ['A', 'B'].some((n) => m['lamp_run' + n] && !m['lamp_on' + n]);
  return {
    A: set('A'), B: set('B'), live, comes, angle: 360 * m.scope, step: m.lamp_step > 0,
    pumps: { on: live && e.mud > 0.02, amount: share(e.mud), state: m.lamp_hot ? 'bad' : m.lamp_hold ? 'warn' : 'good' }, top: { on: live && e.topAt > 0.02, amount: share(e.topAt), state: m.lamp_leak ? 'bad' : m.lamp_hold ? 'warn' : 'good' },
    lights: { on: m.lamp_light > 0, amount: m.lamp_light > 0 ? 1 : 0, state: 'good' },
  };
}

export function createPowerSide({ label }) {
  const { el, svg, make, place } = createSide(VIEW, label);
  el.classList.add('power');
  const arc = (r, a, b) => { const p = (t) => `${(Math.sin(t * Math.PI / 180) * r).toFixed(2)},${(-Math.cos(t * Math.PI / 180) * r).toFixed(2)}`; return `M${p(a)} A${r},${r} 0 0 1 ${p(b)}`; };
  const sets = Object.fromEntries(Object.entries(GEN).map(([n, x]) => {
    const s = { up: make('path', { class: 'wire', d: `M${x},${GEN_Y + R} V${BAR_Y - 17}` }, svg), down: make('path', { class: 'wire', d: `M${x},${BAR_Y - 7} V${BAR_Y}` }, svg) };
    s.lever = make('path', { class: 'wire', d: 'M0,0 V-10.4' }, svg);
    for (const y of [BAR_Y - 17, BAR_Y - 7]) make('circle', { class: 'joint', cx: x, cy: y, r: 1.7 }, svg);
    s.ring = make('circle', { class: 'shell', cx: x, cy: GEN_Y, r: R }, svg);
    s.wheel = make('g', {}, svg);
    for (let k = 0; k < 3; k++) make('path', { class: 'spoke', d: 'M0,-3.4 V-8.6', transform: `rotate(${120 * k})` }, s.wheel);
    make('text', { class: 'sign', x: x - 18, y: GEN_Y + 3.2 }, svg).textContent = n === 'A' ? 'I' : 'II';
    make('rect', { class: 'choke', x: x + 14.6, y: GEN_Y - FULL / 2 + 1, width: 6.4, height: FULL }, svg);
    s.bar = make('rect', { class: 'amount', x: x + 16, width: 3.6, y: GEN_Y, height: 0 }, svg);
    return [n, s];
  }));
  const bar = make('path', { class: 'wire thick', d: `M10,${BAR_Y} H162` }, svg);
  // the needle: right is too fast, left too slow; the switch may close at the top
  const g = make('g', { transform: `translate(${DIAL.x},${DIAL.y})` }, svg), ring = make('circle', { class: 'dial', r: DIAL.r }, g);
  make('path', { class: 'scale good', d: arc(DIAL.r - 4, -32, 32) }, g);
  make('path', { class: 'spoke', d: `${arc(DIAL.r - 4, 95, 135)} M${DIAL.r - 6.4},4 l1.4,-4 l3.2,2.8` }, g);
  const needle = make('path', { class: 'pointer', d: `M0,3 V${-(DIAL.r - 3.4)}` }, g);
  const signs = {
    pumps: 'M-4.6,4.4 V-4.4 M0,4.4 V-4.4 M4.6,4.4 V-4.4 M-6.4,0 H6.4', // three pistons
    top: 'M-5,-2 A5,5 0 1 1 -3,4 M-3,4 l-3,-1 M-3,4 l0.6,-3.2', lights: 'M-4,1.6 A4.6,4.6 0 1 1 4,1.6 L2.4,5 H-2.4 Z',
  };
  const takes = Object.fromEntries(Object.entries(LOADS).map(([n, x]) => {
    const t = { line: make('path', { class: 'wire', d: `M${x},${BAR_Y} V68` }, svg), ring: make('circle', { class: 'shell', cx: x, cy: 79, r: 10.6 }, svg) };
    make('path', { class: 'spoke', d: signs[n], transform: `translate(${x},79)` }, svg);
    make('rect', { class: 'choke', x: x + 14, y: 67.5, width: 6.4, height: 23 }, svg);
    t.bar = make('rect', { class: 'amount', x: x + 15.4, width: 3.6, y: 90, height: 0 }, svg);
    return [n, t];
  }));
  const fill = (rect, bottom, full, v) => { const h = (full - 2.8) * v; rect.setAttribute('height', h.toFixed(2)); rect.setAttribute('y', (bottom - 1.4 - h).toFixed(2)); }, wire = (e, on, extra = '') => e.setAttribute('class', 'wire' + extra + (on ? ' live' : ''));
  const at = { A: 0, B: 0 };
  let last = null, angle = null;
  return {
    el, place,
    /** now: ms; the generators turn as fast as one can follow. */
    update(scene, now = performance.now()) {
      const s = linesOf(scene), dt = last === null ? 0 : Math.min(0.2, (now - last) / 1000);
      last = now;
      for (const [n, q] of Object.entries(sets)) {
        const u = s[n], x = GEN[n];
        wire(q.up, u.alive); wire(q.down, s.live); wire(q.lever, u.closed && s.live);
        q.lever.setAttribute('transform', `translate(${x},${BAR_Y - 7}) rotate(${u.closed ? 0 : 34})`);
        q.ring.setAttribute('class', 'shell ' + u.state);
        at[n] = (at[n] + 230 * dt * u.turns) % 360;
        q.wheel.setAttribute('transform', `translate(${x},${GEN_Y}) rotate(${at[n].toFixed(1)})`);
        fill(q.bar, GEN_Y + FULL / 2 + 1, FULL, u.back ? 0.12 : u.amount); q.bar.setAttribute('class', 'amount' + (u.back ? ' bad' : u.amount > 0.93 ? ' warn' : ''));
      }
      wire(bar, s.live, ' thick');
      if (angle === null) angle = s.angle;
      angle += (((s.angle - angle) % 360 + 540) % 360 - 180) * (1 - Math.exp(-12 * dt)); // the short way round
      needle.setAttribute('transform', `rotate(${angle.toFixed(1)})`); needle.setAttribute('class', 'pointer' + (s.comes ? '' : ' off'));
      ring.setAttribute('class', 'dial' + (s.step ? ' good' : ''));
      for (const [n, q] of Object.entries(takes)) { const u = s[n]; wire(q.line, u.on); q.ring.setAttribute('class', 'shell ' + (u.on ? u.state : u.state === 'bad' ? 'bad' : 'rest')); fill(q.bar, 90.5, 23, u.amount); q.bar.setAttribute('class', 'amount' + (u.state === 'good' ? '' : ' ' + u.state)); }
    },
  };
}
