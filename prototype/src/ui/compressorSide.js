// The way of the gas through the compressor in one drawing (ROADMAP 1h.7h): vessel for the drops, machine cut open, cooler,
// the line back and the flare that burns what the machine leaves. In the 3D picture one never sees all of it together, and
// steel hides the wheels. It only shows the state of the exercise. ILLUSTRATIVE (Class C), not to scale.
import { createSide } from './side.js';

export const VIEW = { x: 0, top: 0, w: 172, h: 98 };
const VESSEL = { x: 14, w: 16, top: 34, low: 80 }, HIGH = 0.7, BACK = 88, BAR = 15, WHEELS = [61, 81], FANS = [133, 146], OIL = [51, 91], DIAL = [143, 60];
const share = (x) => Math.max(0, Math.min(1, x || 0));

/** What the drawing shows (pure; exported for tests). */
export function compressorOf({ moves: m, effects: e }) {
  const valve = (x) => (x >= 0.99 ? 'open' : x <= 0.01 ? 'shut' : 'between'), alarm = ['level', 'hot', 'oil', 'bearing', 'flow', 'stopped'].some((k) => m['lamp_' + k] > 0);
  return {
    inlet: valve(m.inlet), outlet: valve(m.outlet), drain: valve(m.drain), back: share(m.back), level: share(m.level), wet: m.level >= HIGH,
    enters: e.flow > 0.03, wrongWay: e.flow < -0.03, passes: e.sent + e.round > 0.03 && e.speed > 0.3, sent: e.sent > 0.03, round: e.round > 0.03, flare: share(e.flare), drops: e.drops > 0.05,
    speed: e.speed, fans: [e.fanA, e.fanB], lifted: share(m.check), oil: m.oil >= 0.5, hot: m.lamp_hot > 0, needle: -120 + 240 * share(m.flow), scarce: m.lamp_flow > 0,
    state: e.swings || m.lamp_stopped > 0 ? 'bad' : alarm ? 'warn' : m.lamp_run ? 'good' : 'rest',
  };
}

export function createCompressorSide({ label }) {
  const { el, svg, make, place } = createSide(VIEW, label), way = (d, extra = '') => ({ e: make('path', { class: 'mud cut' + extra, d }, svg), extra }), paint = (l, on, name = 'gas') => l.e.setAttribute('class', 'mud ' + (on ? name : 'cut') + l.extra);
  el.classList.add('compressor');
  const FLAME = 'M0,6 C-5,3 -4.6,-1.4 -1.6,-4 C-1.4,-1.8 -0.4,-1.4 0.2,-1.8 C-0.4,-4.6 0.6,-6.6 2.6,-8 C2.4,-5 5.4,-2.6 5,1.4 C4.8,4 2.6,5.6 0,6 Z';
  const { x, w, top, low } = VESSEL, mid = x + w / 2;
  const ways = {
    feed: way(`M1,44 H${x}`), flare: way('M7,44 V20', ' thin'), first: way(`M${mid},${top} V15 H40`), second: way('M40,15 H58 V48'), pressed: way('M84,48 V30 H97'), on: way('M97,30 H113'), cooled: way('M113,30 H126'),
    away: way('M157,30 H171'), join: way('M153,30 H157'), back: way(`M157,30 V${BACK} H36 V66 H${x + w}`, ' thin'), drain: way(`M${mid},${low} V96`, ' thin'),
  };
  const flame = make('path', { class: 'blaze', d: FLAME }, svg);
  // vessel for the drops, with a mark where the lamp comes
  make('rect', { class: 'plate', x, y: top, width: w, height: low - top, rx: 7 }, svg);
  const clip = make('clipPath', { id: 'compressor-vessel' }, make('defs', {}, svg));
  make('rect', { x, y: top, width: w, height: low - top, rx: 7 }, clip);
  const water = make('rect', { class: 'water', x, width: w, y: low, height: 0, 'clip-path': 'url(#compressor-vessel)' }, svg), vessel = make('rect', { class: 'shell', x, y: top, width: w, height: low - top, rx: 7 }, svg);
  make('path', { class: 'seat', d: `M${x + w - 5},${low - HIGH * (low - top)} h9` }, svg);
  // the machine: wheels in their casing, shaft and motor
  make('path', { class: 'shaft', d: 'M46,61 H106' }, svg);
  const casing = make('rect', { class: 'shell', x: 49, y: 48, width: 44, height: 26, rx: 5 }, svg), turning = (cx, cy, r, blades) => {
    make('circle', { class: 'inside', cx, cy, r }, svg);
    const g = make('g', {}, svg);
    for (let k = 0; k < blades; k++) make('path', { class: 'blade', d: `M0,${-0.24 * r} Q${0.5 * r},${-0.5 * r} ${0.32 * r},${-0.88 * r}`, transform: `rotate(${(360 / blades) * k})` }, g);
    make('circle', { class: 'hub', r: 0.26 * r }, g);
    return { g, cx, cy, at: 0 };
  };
  const wheels = WHEELS.map((cx) => turning(cx, 61, 9.4, 6));
  const motor = make('rect', { class: 'shell', x: 106, y: 53, width: 22, height: 16, rx: 3 }, svg);
  make('path', { class: 'sign', d: 'M118.4,55.6 L113.6,61.6 H117.4 L115.4,66.4 L120.4,60.2 H116.6 Z' }, svg);
  const drops = OIL.map((cx) => make('path', { class: 'drop', d: 'M0,-4.4 C2.6,-1 3.2,0.2 3.2,1.6 A3.2,3.2 0 0 1 -3.2,1.6 C-3.2,0.2 -2.6,-1 0,-4.4 Z', transform: `translate(${cx},80)` }, svg));
  // cooler with its two fans
  const cooler = make('rect', { class: 'shell', x: 126, y: 21, width: 27, height: 18, rx: 3 }, svg), fans = FANS.map((cx) => turning(cx, 30, 6, 4));
  // valves: before the machine, behind it, in the line back, below the vessel; the flap
  const spot = (cx, cy, r = 4.4) => make('circle', { class: 'valve shut', cx, cy, r }, svg), valves = { inlet: spot(40, 15), outlet: spot(113, 30), drain: spot(mid, 90, 3.4) };
  make('path', { class: 'seat', d: 'M97,25 V28.4 M97,31.6 V35' }, svg);
  const flap = make('path', { class: 'flap', d: 'M0,0 V7.4' }, svg);
  make('rect', { class: 'choke', x: 114, y: BACK - 4.6, width: BAR + 3, height: 9.2 }, svg);
  const bar = make('rect', { class: 'amount', x: 115.5, y: BACK - 3.1, height: 6.2, width: 0 }, svg);
  const g = make('g', { transform: `translate(${DIAL[0]},${DIAL[1]})` }, svg), dial = make('circle', { class: 'dial', r: 10 }, g), needle = make('path', { class: 'pointer', d: 'M0,1.8 V-7' }, g);
  let last = null;
  const turn = (o, speed) => { o.at = (o.at + speed) % 360; o.g.setAttribute('transform', `translate(${o.cx},${o.cy}) rotate(${o.at.toFixed(1)})`); };
  return {
    el, place,
    /** now: ms; the wheels turn as fast as one can follow. */
    update(scene, now = performance.now()) {
      const s = compressorOf(scene), dt = last === null ? 0 : Math.min(0.2, (now - last) / 1000), high = (low - top) * s.level;
      last = now;
      paint(ways.feed, true); paint(ways.flare, s.flare > 0.03); paint(ways.first, s.enters || s.wrongWay); paint(ways.second, s.enters || s.wrongWay); paint(ways.pressed, s.passes); paint(ways.on, s.passes);
      paint(ways.cooled, s.sent || s.round); paint(ways.join, s.sent || s.round); paint(ways.away, s.sent); paint(ways.back, s.round); paint(ways.drain, s.drops, 'water');
      flame.setAttribute('transform', `translate(7,${14 - 3 * s.flare}) scale(${(0.45 + 0.75 * s.flare).toFixed(2)})`);
      water.setAttribute('y', (low - high).toFixed(2)); water.setAttribute('height', high.toFixed(2)); vessel.setAttribute('class', 'shell' + (s.wet ? ' bad' : ''));
      casing.setAttribute('class', 'shell ' + s.state); motor.setAttribute('class', 'shell ' + (s.speed > 0.02 ? 'good' : 'rest')); cooler.setAttribute('class', 'shell' + (s.hot ? ' bad' : ''));
      for (const o of wheels) turn(o, 300 * dt * s.speed);
      fans.forEach((o, i) => turn(o, 240 * dt * s.fans[i]));
      for (const d of drops) d.setAttribute('class', 'drop' + (s.oil ? ' on' : s.speed > 0.05 ? ' bad' : ''));
      for (const k of ['inlet', 'outlet', 'drain']) valves[k].setAttribute('class', 'valve ' + s[k]);
      flap.setAttribute('transform', `translate(97,26.4) rotate(${(-62 * s.lifted).toFixed(1)})`);
      bar.setAttribute('width', (BAR * s.back).toFixed(2));
      needle.setAttribute('transform', `rotate(${s.needle.toFixed(1)})`); dial.setAttribute('class', 'dial' + (s.scarce ? ' warn' : ''));
    },
  };
}
