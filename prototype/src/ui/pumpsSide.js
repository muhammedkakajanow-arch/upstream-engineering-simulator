// Both export pumps cut open and the two meters behind them (ROADMAP 1h.7d3): what is inside a pump, which way it turns,
// where the oil goes. The 3D picture shows steel only. It only shows the state of the exercise. ILLUSTRATIVE (Class C),
// not to scale.
import { createSide } from './side.js';

export const VIEW = { x: 0, top: 0, w: 172, h: 98 };
const ROW = { A: 26, B: 72 }, CX = 46, R = 13, OUT_X = 112, BAR = 12, FLAP = 74, METER = { A: 32, B: 64 }, METER_X = 141, END = 164;
const up = (y) => y - 9; // where the oil leaves the casing
const share = (x) => Math.max(0, Math.min(1, x));

/** What the drawing shows (pure; exported for tests). */
export function pumpsOf({ moves: m, effects: e }) {
  const pump = (n) => {
    const flow = e['flow' + n];
    return {
      suction: m['suction' + n] >= 1 ? 'open' : m['suction' + n] <= 0 ? 'shut' : 'between', vent: m['vent' + n] > 0.5, air: share(e['air' + n]), speed: e['speed' + n], outlet: m['outlet' + n],
      lifted: share(m['check' + n]), fed: m['suction' + n] > 0.05, pushes: flow > 0.05, back: e['back' + n] > 0.1, wrongWay: flow < -0.02 || e['speed' + n] < -0.05,
      state: m['lamp_trip' + n] ? 'bad' : m['lamp_warn' + n] ? 'warn' : m['button' + n] ? 'good' : 'rest',
    };
  };
  const row = m.row > 0.5, flows = e.sent > 0.05;
  return {
    A: pump('A'), B: pump('B'), sent: flows, differ: m.lamp_differ > 0,
    lines: { A: flows && m.lineA > 0.05, cross: flows && row, B: flows && (row || m.lineB > 0.05), endA: flows && !row && m.lineA > 0.05, startB: flows && !row && m.lineB > 0.05 },
    needles: { A: -120 + 240 * m.meterA, B: -120 + 240 * m.meterB },
  };
}

export function createPumpsSide({ label }) {
  const { el, svg, make, place } = createSide(VIEW, label), defs = make('defs', {}, svg), arc = (r, a, b) => { const p = (t) => `${(Math.sin(t * Math.PI / 180) * r).toFixed(2)},${(-Math.cos(t * Math.PI / 180) * r).toFixed(2)}`; return `M${p(a)} A${r},${r} 0 1 1 ${p(b)}`; };
  el.classList.add('pumps');
  const line = (d, extra = '') => ({ e: make('path', { class: 'mud cut' + extra, d }, svg), extra }), paint = (l, on, name = 'oil') => l.e.setAttribute('class', 'mud ' + (on ? name : 'cut') + l.extra);
  const feed = line(`M7,${ROW.A} V${ROW.B}`), sent = line(`M${END},${METER.A} V${METER.B} M${END - 2},48 H171`), joined = line(`M${OUT_X},${up(ROW.A)} V${METER.B}`);
  const ways = {
    A: line(`M${OUT_X},${METER.A} H${METER_X + 14}`), endA: line(`M${METER_X + 14},${METER.A} H${END}`), startB: line(`M${OUT_X},${METER.B} H${OUT_X + 11}`), B: line(`M${OUT_X + 11},${METER.B} H${END}`),
    cross: line(`M${METER_X + 14},${METER.A} V48 H${OUT_X + 11} V${METER.B}`, ' thin'),
  };
  const pumps = Object.fromEntries(Object.entries(ROW).map(([n, y]) => {
    const u = up(y), clip = make('clipPath', { id: 'pump-' + n }, defs);
    make('circle', { cx: CX, cy: y, r: R }, clip);
    const p = { in: line(`M7,${y} H${CX - R + 1}`), out: line(`M${CX + 8},${u} H${FLAP}`), after: line(`M${FLAP},${u} H${OUT_X}`), back: line(`M${CX + 20},${u} V${y + 17} H27 V${y}`, ' thin') };
    const g = make('g', { 'clip-path': `url(#pump-${n})` }, svg);
    make('rect', { class: 'inside', x: CX - R, y: y - R, width: 2 * R, height: 2 * R }, g);
    p.oil = make('rect', { class: 'oil', x: CX - R, width: 2 * R, y: y + R, height: 0 }, g);
    p.wheel = make('g', {}, svg);
    for (let k = 0; k < 5; k++) make('path', { class: 'blade', d: 'M0,-2.6 Q4.6,-5 3.4,-9.6', transform: `rotate(${72 * k})` }, p.wheel);
    make('circle', { class: 'hub', r: 2.9 }, p.wheel);
    p.shell = make('circle', { class: 'shell', cx: CX, cy: y, r: R }, svg);
    p.vent = make('path', { class: 'vent', d: `M${CX - 5},${y - 12.4} V${y - 19}` }, svg);
    p.valve = make('circle', { class: 'valve shut', cx: 18, cy: y, r: 4.4 }, svg);
    make('path', { class: 'seat', d: `M${FLAP},${u - 5} V${u - 1.6} M${FLAP},${u + 1.6} V${u + 5}` }, svg);
    p.flap = make('path', { class: 'flap', d: 'M0,0 V7.4' }, svg);
    make('rect', { class: 'choke', x: 91, y: u - BAR / 2, width: 9.4, height: BAR }, svg);
    p.bar = make('rect', { class: 'amount', x: 92.4, width: 6.6, y: u, height: 0 }, svg);
    make('text', { class: 'sign', x: CX - 24, y: y - 9 }, svg).textContent = n === 'A' ? 'I' : 'II';
    return [n, p];
  }));
  const meters = Object.fromEntries(Object.entries(METER).map(([n, y]) => {
    const g = make('g', { transform: `translate(${METER_X},${y})` }, svg), ring = make('circle', { class: 'dial', r: 9.4 }, g);
    make('path', { class: 'scale fine', d: arc(7.2, -120, 120) }, g);
    return [n, { ring, needle: make('path', { class: 'pointer', d: 'M0,1.6 V-6.6' }, g) }];
  }));
  const at = { A: 0, B: 0 };
  let last = null;
  return {
    el, place,
    /** now: ms; the wheels turn as fast as one can follow. */
    update(scene, now = performance.now()) {
      const s = pumpsOf(scene), dt = last === null ? 0 : Math.min(0.2, (now - last) / 1000);
      last = now;
      paint(feed, true); paint(sent, s.sent); paint(joined, s.sent || s.A.pushes || s.B.pushes);
      for (const [n, l] of Object.entries(ways)) paint(l, s.lines[n]);
      for (const [n, p] of Object.entries(pumps)) {
        const u = s[n], y = ROW[n], top = y - R + 2 * R * u.air;
        paint(p.in, u.fed); paint(p.out, u.pushes || u.back || u.wrongWay); paint(p.after, u.pushes || u.wrongWay); paint(p.back, u.back);
        p.oil.setAttribute('y', top.toFixed(2)); p.oil.setAttribute('height', Math.max(0, y + R - top).toFixed(2));
        at[n] = (at[n] + 260 * dt * u.speed) % 360;
        p.wheel.setAttribute('transform', `translate(${CX},${y}) rotate(${at[n].toFixed(1)})`);
        p.shell.setAttribute('class', 'shell ' + (u.wrongWay ? 'bad' : u.state));
        p.vent.setAttribute('class', 'vent' + (u.vent ? ' on' : ''));
        p.valve.setAttribute('class', 'valve ' + u.suction);
        p.flap.setAttribute('transform', `translate(${FLAP},${up(y) - 3.6}) rotate(${(-62 * (u.wrongWay ? 0.35 : u.lifted)).toFixed(1)})`);
        p.flap.setAttribute('class', 'flap' + (u.wrongWay ? ' bad' : ''));
        const h = (BAR - 2.8) * share(u.outlet);
        p.bar.setAttribute('height', h.toFixed(2)); p.bar.setAttribute('y', (up(y) + BAR / 2 - 1.4 - h).toFixed(2));
      }
      for (const [n, m] of Object.entries(meters)) { m.needle.setAttribute('transform', `rotate(${s.needles[n].toFixed(1)})`); m.ring.setAttribute('class', 'dial' + (s.differ ? ' warn' : '')); }
    },
  };
}
