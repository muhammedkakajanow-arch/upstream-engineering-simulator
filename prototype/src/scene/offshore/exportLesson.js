// The export pumps and the oil meters of the production platform in the scene (ROADMAP 1h.7d3): shows what
// src/ops/modules/export.js says. While a lesson runs, rings show the way of the oil; outside a lesson the first pump works
// and the second one stands by. It reads the state and never changes it. Everything is counted like the platform.
// ILLUSTRATIVE (Class C): no flow is calculated here, and the shaft turns slowly enough to be seen.
import * as THREE from 'three';
import { moveValue } from '../equipment.js';
import { ringFlow } from '../ringFlow.js';
import { EMPTY, PUMPS, exporting } from '../../ops/modules/export.js';
import { PLATFORM_AT } from './layout.js';

export const MODELS = ['export_pump', 'pump_post', 'meter_skid', 'meter_panel'];
/** Models that stand once beside each pump. */
const EACH = ['export_pump', 'pump_post'];
/** Name of a part in the exercise -> anchor in one of the models. */
export const PART_AT = {
  suction: 'export_pump:suction', strainer: 'export_pump:strainer', in_gauge: 'export_pump:in', casing: 'export_pump:casing', vent: 'export_pump:vent', motor: 'export_pump:motor', out_gauge: 'export_pump:press',
  back: 'export_pump:back', check: 'export_pump:check', outlet: 'export_pump:outlet', heat_gauge: 'pump_post:heat', shake_gauge: 'pump_post:shake', line_gauge: 'meter_panel:line', meters: 'meter_skid:meters', selector: 'meter_panel:selector',
};
// cameras, counted like the platform and for the first pump; w, h: m that have to be seen. From these sides there is room below the main deck also as far back as a narrow screen needs
const WHOLE = { pos: [1.0, 3.1, -3.3], target: [-1.1, 0.95, -7.3], w: 5.2, h: 3.0 };
const near = (x, y, w, h, up = 1.75, out = 3.1, side = 0.35) => ({ pos: [x + side, y + up, -6.2 + out], target: [x, y, -6.2], w, h, pump: true });
const PANEL = { pos: [-9.58, 1.9, -9.2], target: [-9.6, 1.02, -10.38], w: 1.0, h: 0.6 }, METERS = { pos: [-11.1, 2.8, -6.6], target: [-9.75, 0.9, -11.6], w: 6.6, h: 2.6 };
const VIEWS = {
  suction: near(-1.9, 0.95, 2.6, 1.6), strainer: near(-1.8, 0.95, 2.2, 1.4), in_gauge: near(-1.6, 1.15, 1.7, 1.1), casing: near(-1.0, 0.95, 2.4, 1.5), vent: near(-1.1, 0.95, 1.7, 1.1), motor: near(-0.2, 0.9, 3.4, 1.7),
  out_gauge: near(-1.6, 1.55, 2.0, 1.2), back: near(-1.9, 1.4, 2.4, 1.5, 2.1, 2.9), check: near(-1.7, 1.45, 2.0, 1.3), outlet: near(-1.8, 1.35, 2.6, 1.7), heat_gauge: { pos: [0.46, 1.95, -4.2], target: [0.45, 1.05, -5.34], w: 0.8, h: 0.6, pump: true },
  line_gauge: PANEL, selector: PANEL, meters: METERS,
};
VIEWS.shake_gauge = VIEWS.heat_gauge;
const OIL = 0xc98a4a, AIR = 0xdfeaf2, STEP = -2.7;
/** Per pump: radius of the rings, colour, how much goes there. */
const PIPES = { in: [0.135, OIL, (e, n) => Math.max(0, e['flow' + n]) + e['back' + n] * 0.5], out: [0.11, OIL, (e, n) => Math.max(0, e['flow' + n])], back: [0.06, OIL, (e, n) => e['back' + n]], vent: [0.032, AIR, (e, n) => (e['vent' + n] > 0.4 && e['air' + n] > 0.02 && e['air' + n] < 1 ? 0.8 : 0)] };
/** Through the meters: what goes along each piece. */
export const waysOf = ({ moves: m, effects: e }) => {
  const row = m.row > 0.5, split = m.lineA + m.lineB || 1, a = row ? e.sent : (e.sent * m.lineA) / split, b = row ? 0 : (e.sent * m.lineB) / split;
  return { first: a, first_end: row ? 0 : a, second_begin: b, second: row ? e.sent : b, cross: row ? e.sent : 0 };
};

export function createExportLesson({ shell, platform }) {
  const { equipment } = platform, group = new THREE.Group(), { machine } = exporting, rest = exporting.scene(machine.view({ ...machine.initial, B: { ...machine.initial.B } }));
  /** The third pump is the reserve: everything on it is shut. */
  const reserve = exporting.scene(machine.view({ ...machine.initial, B: EMPTY }));
  const world = ([x, y, z], n = 0) => [x + PLATFORM_AT[0], y + PLATFORM_AT[1], z + PLATFORM_AT[2] + STEP * n];
  group.name = 'export-flow';
  /** As long as another lesson says so, the first pump works only so much (0..1): it slows down when the platform is stopped (./safetyLesson.js). */
  let lent = null;
  const partly = (k) => {
    const moves = { ...rest.moves }, effects = { ...rest.effects, sent: rest.effects.sent * k };
    for (const n of ['checkA', 'inA', 'pressA', 'meterA', 'meterB', 'line']) moves[n] *= k;
    for (const n of ['speedA', 'flowA', 'backA']) effects[n] *= k;
    if (k < 0.5) moves.lamp_runA = 0;
    return { moves, effects };
  };
  let state = null, running = null, body = null, pump = 1, before = null;
  const turned = [0, 0, 0], stand = {};
  const turnTo = (n, want, most) => (stand[n] = stand[n] === undefined ? want : stand[n] + Math.max(-most, Math.min(most, want - stand[n])));

  function build() {
    const one = equipment.info('export_pump').flow, skid = equipment.info('meter_skid').flow, rings = [];
    const add = (points, r, color, amount) => { const f = ringFlow({ points, r, color }); group.add(f.mesh); rings.push({ f, amount }); };
    PUMPS.forEach((n, i) => { for (const [id, [r, color, amount]] of Object.entries(PIPES)) add(one[id].map(([x, y, z]) => [x, y, z + STEP * i]), r, color, (s) => amount(s.effects, n)); });
    for (const id of Object.keys(skid)) add(skid[id], id === 'cross' ? 0.115 : 0.125, OIL, (s) => waysOf(s)[id]);
    body = { rings };
    platform.dry.add(group);
  }
  const put = (p, name, share) => { const m = p && p.moves[name]; if (m) equipment.set(m, m.kind === 'lamp' ? share : moveValue(m, share)); };
  /** Valves, needles, lamps, buttons and the shaft of one pump. */
  function onePump(i, n, s, dt) {
    const { moves: v, effects: e } = s, at = equipment.place('export_pump#' + i), post = equipment.place('pump_post#' + i);
    for (const k of ['suction', 'vent', 'outlet', 'back', 'check', 'in', 'press']) put(at, k, v[k + n]);
    for (const k of ['heat', 'shake', 'lamp_run', 'lamp_warn', 'lamp_trip']) put(post, k, v[k + n]);
    if (at && at.group.visible && e['speed' + n]) { turned[i] = (turned[i] + dt * 9 * e['speed' + n]) % (2 * Math.PI); equipment.set(at.moves.shaft, turned[i]); }
  }
  function machines(s, dt) {
    onePump(0, 'A', s, dt); onePump(1, 'B', s, dt); onePump(2, 'B', reserve, dt);
    const { moves: v } = s, skid = equipment.place('meter_skid#0'), panel = equipment.place('meter_panel#0'), split = 1 - v.row;
    for (const [n, share] of [['first_in', v.lineA], ['first_out', Math.min(v.lineA, split)], ['second_in', Math.min(v.lineB, split)], ['second_out', v.lineB], ['cross', v.row]]) put(skid, n, share);
    put(skid, 'read1', v.meterA); put(skid, 'read2', v.meterB);
    put(panel, 'meter1', v.meterA); put(panel, 'meter2', v.meterB); put(panel, 'line', v.line); put(panel, 'lamp_differ', v.lamp_differ);
    put(panel, 'lamp_first', v.lineA > 0.9 ? 1 : 0); put(panel, 'lamp_second', v.lineB > 0.9 ? 1 : 0);
    put(panel, 'selector', turnTo('selector', v.selector, dt * 1.6));
  }

  return {
    get running() { return running; },
    /** Asks for the models, also where the picture does without close-ups. */
    async load() { for (const id of MODELS) await equipment.load(id); if (!body) { build(); await shell.compile(group); } },
    set(s) {
      // the names on the machine stand at the pump somebody has just worked on
      if (before) PUMPS.forEach((n, i) => { if (['suction', 'vent', 'outlet', 'button'].some((k) => before[k + n] !== s.moves[k + n])) pump = i; });
      before = s.moves; state = s;
    },
    start(id) { running = id; pump = 1; before = null; equipment.pin([...EACH.flatMap((m) => [m + '#0', m + '#1']), 'meter_skid#0', 'meter_panel#0']); shell.redrawShadows(); },
    follow() {}, before() {},
    stop() { if (!running) return; running = state = before = null; equipment.pin([]); machines(rest, 1); shell.redrawShadows(); },
    /** What the pumps and the meters show now, for the screens of the control room (./wallScreens.js). */
    get shows() { return running && state ? state : lent === null ? rest : partly(lent); },
    lend(share) { lent = share; },
    /** Once a picture, whenever the visitor is on this platform. */
    update(dt) {
      const seen = [...EACH.flatMap((m) => [0, 1, 2].map((i) => m + '#' + i)), 'meter_skid#0', 'meter_panel#0'].some((k) => { const p = equipment.place(k); return p && p.group.visible; });
      group.visible = Boolean(running && body);
      if (!seen) return;
      const s = running && state ? state : lent === null ? rest : partly(lent);
      machines(s, dt);
      if (body) for (const { f, amount } of body.rings) f.set(running ? Math.min(1, amount(s)) : 0, dt);
    },
    anchor(part, of) {
      const [model, name] = (PART_AT[part] || ':').split(':'), info = model && equipment.info(model);
      return info && info.anchors[name] ? world(info.anchors[name], EACH.includes(model) ? (of ? PUMPS.indexOf(of) : pump) : 0) : null;
    },
    /** of: 'A' | 'B', the pump a step is about. */
    view(part, of) {
      if (part && !VIEWS[part]) return null;
      const { pump: own, ...v } = part ? VIEWS[part] : WHOLE, n = own ? Math.max(0, of ? PUMPS.indexOf(of) : pump) : 0;
      if (own) pump = n;
      return { ...v, pos: world(v.pos, n), target: world(v.target, n) };
    },
  };
}
