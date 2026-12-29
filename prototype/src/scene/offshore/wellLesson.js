// The first well of the production platform in the scene (ROADMAP 1h.7i): shows what src/ops/modules/wells.js says: the valves of
// the Christmas tree with the scales that tell how far they are open, the choke, the gauges, the two valves at the manifold, the
// panel and the way of the oil. The other five wells work on with open valves, in a lesson and outside one. It reads the state
// and never changes it. Everything is counted like the platform. ILLUSTRATIVE (Class C): no flow is calculated here.
import * as THREE from 'three';
import { moveValue } from '../equipment.js';
import { ringFlow } from '../ringFlow.js';
import { LAMPS, wells } from '../../ops/modules/wells.js';
import { PLATFORM_AT } from './layout.js';

export const MODELS = ['well_panel', 'well_tree', 'well_manifold'];
/** Name of a part in the exercise -> anchor in one of the models. */
export const PART_AT = {
  deep: 'well_tree:deep', master: 'well_tree:master', wing: 'well_tree:wing', choke: 'well_tree:choke', hand: 'well_tree:hand', before_gauge: 'well_tree:before', after_gauge: 'well_tree:after', warm_gauge: 'well_tree:warm', inject: 'well_tree:inject', line: 'well_manifold:line',
  main: 'well_manifold:main', test: 'well_manifold:test', pump: 'well_panel:pump', oil_gauge: 'well_panel:oil', lamps: 'well_panel:lamps', stop: 'well_panel:stop',
};
// cameras, counted like the platform; w, h: m that have to be seen
const WHOLE = { pos: [-19.6, 4.0, 4.4], target: [-13.2, 1.1, 0.5], w: 5.6, h: 3.4 }; // over the panel: free also from as far back as a phone needs
const PANEL = { pos: [-18.35, 1.78, 0], target: [-19.64, 1.38, 0], w: 1.5, h: 0.82 };
const TREE = { pos: [-12.4, 2.5, 5.9], target: [-15.0, 1.25, 2.05], w: 2.4, h: 2.5 };
const CLOSE = { pos: [-13.35, 2.35, 4.35], target: [-15.0, 1.6, 2.4], w: 1.5, h: 1.2 };
const BRANCH = { pos: [-7.0, 3.6, 4.2], target: [-3.5, 1.6, 0.9], w: 3.4, h: 2.2 };
export const VIEWS = {
  deep: { pos: [-13.0, 2.1, 4.6], target: [-15.0, 0.55, 1.9], w: 2.0, h: 1.8 }, master: { pos: [-17.3, 2.5, 4.4], target: [-15.3, 1.2, 1.8], w: 1.8, h: 1.7 }, wing: { pos: [-13.1, 2.9, 4.5], target: [-15.0, 1.75, 2.1], w: 1.7, h: 1.7 },
  choke: CLOSE, hand: { pos: [-12.8, 1.9, 3.7], target: [-14.7, 1.3, 1.9], w: 1.9, h: 1.9 }, before_gauge: { pos: [-15.9, 2.3, 4.5], target: [-15.2, 1.65, 2.0], w: 1.3, h: 1.0 }, after_gauge: CLOSE, warm_gauge: CLOSE, inject: CLOSE,
  line: { pos: [-8.4, 3.2, 5.2], target: [-5.2, 1.3, 1.2], w: 3.6, h: 2.2 }, main: BRANCH, test: BRANCH, pump: PANEL, oil_gauge: PANEL, lamps: PANEL, stop: PANEL,
};
const OIL = 0xc98a4a, WATER = 0x59c5f2;
/** Per way: radius of the rings and how much goes there. */
const WAYS = { well: [0.115, (e) => e.flow], main: [0.12, (e) => e.toMain], test: [0.1, (e) => e.toTest] };
const VALVES = ['deep', 'master', 'wing', 'main', 'test'], SWITCHES = [...VALVES, 'pump', 'inject'], GAUGES = ['oil', 'before', 'after', 'warm'];

export function createWellLesson({ shell, platform }) {
  const { equipment } = platform, group = new THREE.Group(), { machine } = wells, rest = wells.scene(machine.view(machine.initial));
  const world = ([x, y, z]) => [x + PLATFORM_AT[0], y + PLATFORM_AT[1], z + PLATFORM_AT[2]];
  group.name = 'well-flow';
  let state = null, running = null, rings = null;
  const stand = {}; // where switches and button are now: a hand takes them along, they do not jump
  const turnTo = (n, want, most) => (stand[n] = stand[n] === undefined ? want : stand[n] + Math.max(-most, Math.min(most, want - stand[n])));

  function build() {
    const { flow } = equipment.info('well_manifold');
    rings = Object.entries(WAYS).map(([id, [r, amount]]) => { const f = ringFlow({ points: flow[id], r, color: OIL }); group.add(f.mesh); return { f, amount }; });
    const [x, y, z] = equipment.info('well_tree').anchors.inject, drip = ringFlow({ points: [[x + 0.25, y, z], [x, y, z], [-15.0, y, z]], r: 0.018, color: WATER });
    group.add(drip.mesh);
    rings.push({ f: drip, amount: (e) => e.inject });
    platform.dry.add(group);
  }
  const put = (p, name, share) => { const m = p && p.moves[name]; if (m) equipment.set(m, m.kind === 'lamp' ? share : moveValue(m, share)); };
  function tree(i, { moves: v }) {
    const p = equipment.place('well_tree#' + i);
    for (const k of ['master', 'wing', 'before', 'after', 'warm']) put(p, k, v[k]);
    put(p, 'choke', v.choke); put(p, 'choke_mark', v.choke);
  }
  function machines({ moves: v }, dt) {
    const panel = equipment.place('well_panel#0'), ways = equipment.place('well_manifold#0');
    tree(0, { moves: v });
    for (let i = 1; i < 6; i++) tree(i, rest);
    for (const k of ['main', 'test']) put(ways, k, v[k]);
    for (const k of GAUGES) put(panel, k, v[k]);
    for (const k of LAMPS) put(panel, 'lamp_' + k, v['lamp_' + k]);
    for (const k of ['lamp_ready', 'lamp_reset']) put(panel, k, v[k]);
    for (const k of SWITCHES) put(panel, k, turnTo(k, v[k + 'Switch'], dt * 5));
    for (const k of VALVES) put(panel, 'lamp_' + k, v[k] > 0.95 ? 1 : 0);
    put(panel, 'lamp_run', v.pumpSwitch); put(panel, 'lamp_inject', v.injectSwitch);
    put(panel, 'stop', turnTo('stop', v.button, dt * 12));
  }
  const SHOWN = ['well_panel#0', 'well_manifold#0', ...Array.from({ length: 6 }, (_, i) => 'well_tree#' + i)];

  return {
    get running() { return running; },
    /** What the well shows now, for the screens of the control room (./wallScreens.js). */
    get shows() { return running && state ? state : rest; },
    /** Asks for the models, also where the picture does without close-ups. */
    async load() { for (const id of MODELS) await equipment.load(id); if (!rings) { build(); await shell.compile(group); } },
    set(s) { state = s; },
    start(id) { running = id; equipment.pin(MODELS.map((m) => m + '#0')); shell.redrawShadows(); },
    follow() {}, before() {},
    stop() { if (!running) return; running = state = null; equipment.pin([]); machines(rest, 1); shell.redrawShadows(); },
    /** Once a picture, whenever the visitor is on this platform. */
    update(dt) {
      const s = running && state ? state : rest;
      group.visible = Boolean(running && rings);
      if (SHOWN.some((k) => { const p = equipment.place(k); return p && p.group.visible; })) machines(s, dt);
      if (rings) for (const { f, amount } of rings) f.set(running ? Math.min(1, amount(s.effects)) : 0, dt);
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
