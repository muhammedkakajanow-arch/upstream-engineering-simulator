// The gas compressor of the production platform in the scene (ROADMAP 1h.7h): shows what src/ops/modules/compressor.js says:
// valves, gauges, the alarm lamps on the panel, the turning shafts, the fans of the first cooler and the way of the gas.
// Outside a lesson the first machine works and the second one stands by. It reads the state and never changes it. Everything
// is counted like the platform. ILLUSTRATIVE (Class C): no flow is calculated here, and the shafts turn slowly enough to be seen.
import * as THREE from 'three';
import { moveValue } from '../equipment.js';
import { ringFlow } from '../ringFlow.js';
import { STANDS, TILES, compressor } from '../../ops/modules/compressor.js';
import { PLATFORM_AT } from './layout.js';

export const MODELS = ['compressor', 'compressor_panel', 'cooler_fans'];
/** Name of a part in the exercise -> anchor in one of the models. */
export const PART_AT = {
  scrubber: 'compressor:scrubber', level: 'compressor:level', drain: 'compressor:drain', inlet: 'compressor:inlet', motor: 'compressor:motor', casing: 'compressor:casing', oil: 'compressor:oil', back: 'compressor:back', check: 'compressor:check', outlet: 'compressor:outlet',
  oil_gauge: 'compressor_panel:oil', heat_gauge: 'compressor_panel:heat', shake_gauge: 'compressor_panel:shake', in_gauge: 'compressor_panel:in', out_gauge: 'compressor_panel:out', flow_gauge: 'compressor_panel:flow', gas_gauge: 'compressor_panel:gas', tiles: 'compressor_panel:tiles', cooler: 'cooler_fans:fan_b',
};
// cameras, counted like the platform; w, h: m that have to be seen
const WHOLE = { pos: [-9.6, 11.2, -14.0], target: [-15.6, 8.9, -6.6], w: 9.6, h: 4.0 }; // past the leg and the braces in front of the machine
const PANEL = { pos: [-14.65, 8.98, -9.92], target: [-14.65, 8.08, -8.9], w: 1.42, h: 0.8 };
const near = (x, y, z, w, h, side = 0.5, up = 1.0, out = 3.6) => ({ pos: [x + side, y + up, z - out], target: [x, y, z], w, h });
export const VIEWS = {
  scrubber: near(-11.7, 9.0, -6.6, 3.4, 3.2, 0.4, 0.9, 4.6), level: { pos: [-13.4, 9.8, -9.8], target: [-11.9, 8.9, -6.7], w: 2.0, h: 1.7 }, drain: near(-11.2, 8.0, -7.2, 1.9, 1.5, 0.3, 0.9, 2.6),
  inlet: { pos: [-10.9, 11.0, -9.6], target: [-15.0, 10.1, -6.2], w: 3.0, h: 2.2 }, motor: { pos: [-22.0, 9.9, -10.4], target: [-18.4, 8.3, -6.3], w: 4.2, h: 2.2 }, casing: near(-15.0, 8.7, -6.4, 4.0, 2.2, 2.3, 1.2, 4.0),
  oil: { pos: [-14.9, 9.0, -10.5], target: [-17.4, 8.1, -7.2], w: 2.4, h: 1.6 }, back: near(-12.3, 9.6, -7.2, 2.6, 1.9), check: { pos: [-16.0, 11.0, -9.7], target: [-13.9, 9.85, -7.0], w: 2.4, h: 1.8 }, outlet: { pos: [-16.0, 11.0, -9.7], target: [-13.9, 9.85, -7.3], w: 2.4, h: 1.8 },
  cooler: { pos: [-8.6, 22.0, -13.0], target: [-12.4, 18.0, -7.8], w: 5.6, h: 4.0 },
  oil_gauge: PANEL, heat_gauge: PANEL, shake_gauge: PANEL, in_gauge: PANEL, out_gauge: PANEL, flow_gauge: PANEL, gas_gauge: PANEL, tiles: PANEL,
};
const GAS = 0xffd35a, WATER = 0x59c5f2;
/** Per way: radius of the rings, colour, how much goes there. The gas swings before the machine, for behind it a flap shuts. */
const WAYS = {
  in: [0.155, GAS, (e) => Math.max(0, e.flow)], swing: [0.155, GAS, (e) => Math.max(0, -e.flow)], out: [0.145, GAS, (e) => e.sent + e.round], back: [0.1, GAS, (e) => e.round], drain: [0.035, WATER, (e) => e.drops],
};
const NEEDLES = ['in', 'out', 'flow', 'gas', 'heat', 'shake', 'oil'], SWITCHES = ['pump', 'inlet', 'outlet', 'fan'];
/** How a lamp of the alarm panel is lit: new ones flash, those somebody has seen stay on. */
export const lampAt = (v, clock) => (v >= 1 ? (clock % 0.7 < 0.35 ? 1 : 0) : v > 0 ? 1 : 0);

export function createCompressorLesson({ shell, platform }) {
  const { equipment } = platform, group = new THREE.Group(), { machine } = compressor, rest = compressor.scene(machine.view(machine.initial));
  /** The second machine is the reserve and stands still. */
  const reserve = compressor.scene(machine.view({ ...machine.initial, ...STANDS, inlet: 0, inAt: 0 }));
  const world = ([x, y, z]) => [x + PLATFORM_AT[0], y + PLATFORM_AT[1], z + PLATFORM_AT[2]];
  group.name = 'compressor-flow';
  let state = null, running = null, body = null;
  const turned = { shaft: 0, fast: 0, pump: 0, a: 0, b: 0 }, stand = {};
  const turnTo = (n, want, most) => (stand[n] = stand[n] === undefined ? want : stand[n] + Math.max(-most, Math.min(most, want - stand[n])));

  function build() {
    const { flow } = equipment.info('compressor'), ways = { ...flow, swing: [...flow.in].reverse() };
    body = { rings: Object.entries(WAYS).map(([id, [r, color, amount]]) => { const f = ringFlow({ points: ways[id], r, color }); group.add(f.mesh); return { f, amount }; }) };
    platform.dry.add(group);
  }
  const put = (p, name, share) => { const m = p && p.moves[name]; if (m) equipment.set(m, m.kind === 'lamp' ? share : moveValue(m, share)); };
  const spin = (p, name, key, speed, dt) => { if (p && p.group.visible && speed) { turned[key] = (turned[key] + dt * speed) % (2 * Math.PI); equipment.set(p.moves[name], turned[key]); } };
  /** Valves and gauges at one machine; the shafts of the first one turn. */
  function onePlace(i, { moves: v, effects: e }, dt) {
    const p = equipment.place('compressor#' + i);
    for (const k of ['inlet', 'outlet', 'back', 'check', 'level']) put(p, k, v[k]);
    put(p, 'oil_local', v.oil); put(p, 'press_in', v.in); put(p, 'press_out', v.out);
    put(p, 'auto', i ? 0 : turnTo('auto', v.auto, dt * 2)); put(p, 'drain', i ? 0 : v.drain);
    if (i) return;
    spin(p, 'shaft', 'shaft', 7 * e.speed, dt); spin(p, 'fast', 'fast', 15 * e.speed, dt); spin(p, 'pump', 'pump', 8 * v.oilButton, dt);
  }
  function machines(s, dt, clock) {
    const { moves: v, effects: e } = s, panel = equipment.place('compressor_panel#0'), fans = equipment.place('cooler_fans#0');
    onePlace(0, s, dt); onePlace(1, reserve, dt);
    for (const k of NEEDLES) put(panel, k, v[k]);
    for (const k of TILES) { put(panel, 'lamp_' + k, lampAt(v['lamp_' + k], clock)); put(panel, 'first_' + k, v['first_' + k]); }
    const on = { pump: v.oilButton, inlet: v.inletSwitch, outlet: v.outletSwitch, fan: v.fanButton };
    for (const k of SWITCHES) put(panel, k, turnTo(k, on[k], dt * 5));
    put(panel, 'back', turnTo('back', v.backStep, dt * 2.5));
    for (const k of ['lamp_run', 'lamp_oil_run', 'lamp_fan', 'lamp_reset']) put(panel, k, v[k]);
    for (const k of ['inlet', 'outlet']) put(panel, 'lamp_' + k, v[k] > 0.95 ? 1 : 0);
    spin(fans, 'fan_a', 'a', 5 * e.fanA, dt); spin(fans, 'fan_b', 'b', 5 * e.fanB, dt);
  }

  return {
    get running() { return running; },
    /** What the machine shows now, for the screens of the control room (./wallScreens.js). */
    get shows() { return running && state ? state : rest; },
    /** Asks for the models, also where the picture does without close-ups. */
    async load() { for (const id of MODELS) await equipment.load(id); if (!body) { build(); await shell.compile(group); } },
    set(s) { state = s; },
    start(id) { running = id; equipment.pin(MODELS.map((m) => m + '#0')); shell.redrawShadows(); },
    follow() {}, before() {},
    stop() { if (!running) return; running = state = null; equipment.pin([]); machines(rest, 1, 0); shell.redrawShadows(); },
    /** Once a picture, whenever the visitor is on this platform, after ./safetyLesson.js: gas that finds no way on feeds the flare as well. */
    update(dt, clock) {
      const s = running && state ? state : rest;
      platform.blaze = Math.max(platform.blaze || 0, s.effects.flare);
      group.visible = Boolean(running && body);
      if (['compressor#0', 'compressor#1', 'compressor_panel#0', 'cooler_fans#0'].some((k) => { const p = equipment.place(k); return p && p.group.visible; })) machines(s, dt, clock);
      if (body) for (const { f, amount } of body.rings) f.set(running ? Math.min(1, amount(s.effects)) : 0, dt);
    },
    anchor(part) {
      const [model, name] = (PART_AT[part] || ':').split(':'), info = model && equipment.info(model);
      return info && info.anchors[name] ? world(info.anchors[name]) : null;
    },
    view(part) {
      if (part && !VIEWS[part]) return null;
      const v = part ? VIEWS[part] : WHOLE;
      return { ...v, pos: world(v.pos), target: world(v.target) };
    },
  };
}
