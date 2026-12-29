// The test separator of the production platform in the scene (ROADMAP 1h.7d): shows what src/ops/modules/separator.js
// says. While a lesson runs, the front of the vessel is taken away and one sees water, oil and the gas above them; outside
// a lesson gauges, valves and level glasses stand as they do in steady work. It reads the state and never changes it.
// Everything is counted like the platform. ILLUSTRATIVE (Class C): no flow is calculated here.
import * as THREE from 'three';
import { moveValue } from '../equipment.js';
import { ringFlow } from '../ringFlow.js';
import { separator } from '../../ops/modules/separator.js';
import { PLATFORM_AT } from './layout.js';

export const MODELS = ['test_separator', 'separator_panel'];
/** Name of a part in the exercise -> anchor in one of the two models. */
export const PART_AT = {
  vessel: 'test_separator:vessel', inlet: 'test_separator:inlet', weir: 'test_separator:weir', gas_space: 'test_separator:gas_space', gas_valve: 'test_separator:gas_valve', oil_valve: 'test_separator:oil_valve', water_valve: 'test_separator:water_valve',
  glass: 'test_separator:glass', oil_glass: 'test_separator:oil_glass', gauge: 'test_separator:gauge', meters: 'test_separator:meters', relief: 'test_separator:relief',
  well: 'separator_panel:well', choke: 'separator_panel:choke', panel: 'separator_panel:reset', stop: 'separator_panel:stop',
};
// cameras, counted like the platform; w, h: m that have to be seen
const WHOLE = { pos: [-21.0, 3.3, 0.6], target: [-21.75, 1.75, 6.8], w: 6.9, h: 3.1 }, PANEL = { pos: [-18.98, 1.95, 3.9], target: [-18.95, 1.02, 5.02], w: 1.12, h: 0.62 };
const VIEWS = {
  inlet: { pos: [-18.6, 2.9, 2.6], target: [-19.0, 1.7, 6.9], w: 3.0, h: 1.9 }, weir: { pos: [-22.0, 2.7, 3.4], target: [-22.9, 1.7, 6.8], w: 3.0, h: 1.8 },
  gas_valve: { pos: [-21.6, 3.5, 2.8], target: [-22.2, 2.5, 6.9], w: 3.4, h: 2.2 }, relief: { pos: [-19.6, 3.5, 3.6], target: [-20.2, 2.8, 6.9], w: 2.2, h: 1.4 }, gauge: { pos: [-20.4, 2.9, 4.0], target: [-20.8, 2.6, 6.9], w: 2.2, h: 1.4 },
  oil_valve: { pos: [-24.2, 2.4, 2.8], target: [-24.3, 1.2, 6.2], w: 2.9, h: 2.0 }, water_valve: { pos: [-20.9, 2.4, 2.8], target: [-21.3, 1.2, 6.2], w: 2.9, h: 2.0 }, meters: { pos: [-22.4, 2.5, 1.9], target: [-22.7, 1.2, 6.0], w: 5.2, h: 2.4 },
  glass: { pos: [-20.9, 2.4, 3.2], target: [-21.7, 1.7, 6.3], w: 2.6, h: 1.7 }, oil_glass: { pos: [-23.2, 2.4, 3.4], target: [-23.6, 1.7, 6.3], w: 2.4, h: 1.7 }, gas_space: { pos: [-21.0, 2.9, 2.8], target: [-21.8, 2.1, 6.8], w: 4.4, h: 1.8 }, vessel: WHOLE,
  well: PANEL, choke: PANEL, panel: PANEL, stop: PANEL,
};
const WATER = 0x2f7fa6, OIL = 0x3b2513, SURFACE = { water: 0x4a9cc2, oil: 0x5a3a1e };
const PIPES = { feed: [0.17, 0xc98a4a, (s) => s.effects.inflow * 2], gas: [0.12, 0xffd35a, (s) => s.moves.flow_gas], vent: [0.1, 0xffd35a, (s) => (s.moves.vent > 0.2 && s.effects.pressure > 0.02 ? Math.min(1, s.effects.pressure) : 0)], oil: [0.09, 0xc98a4a, (s) => s.moves.flow_oil], water: [0.09, 0x46c8ff, (s) => s.moves.flow_water] };
const DROPS = 72, LAMPS = ['ready', 'pressure', 'level', 'oil', 'water', 'stop', 'test'], POSITION = { auto: 0, shut: 1, half: 2, open: 3 };

/** Height of a share of the vessel, y in m. */
export const heightOf = ({ axis: [y], radius }, share) => y - radius + 2 * radius * share;

export function createSeparatorLesson({ shell, platform }) {
  const { equipment } = platform, group = new THREE.Group(), rest = separator.scene(separator.machine.view(separator.machine.initial));
  const world = ([x, y, z]) => [x + PLATFORM_AT[0], y + PLATFORM_AT[1], z + PLATFORM_AT[2]];
  group.name = 'separator-inside';
  let state = null, running = null, body = null, flow = null, now = null;

  function build() {
    flow = equipment.info('test_separator').flow;
    const { axis: [, zc], ends: [x0, x1], weir: [wx], glass, glassAt: [gz] } = flow, front = zc - 0.36;
    const paint = (color, opacity) => new THREE.MeshStandardMaterial({ color, roughness: 0.22, metalness: 0, transparent: opacity < 1, opacity, side: THREE.DoubleSide });
    const mats = { water: paint(WATER, 0.94), oil: paint(OIL, 0.97), chamber: paint(OIL, 0.97), waterTop: paint(SURFACE.water, 0.94), oilTop: paint(SURFACE.oil, 0.97), chamberTop: paint(SURFACE.oil, 0.97) };
    const unit = new THREE.PlaneGeometry(1, 1).rotateY(Math.PI).translate(0, 0.5, 0), flat = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0, 0.5);
    const add = (geometry, material) => { const m = new THREE.Mesh(geometry, material); m.frustumCulled = false; m.receiveShadow = true; group.add(m); return m; };
    /** One liquid between two ends of the vessel: the face where the vessel is cut, and its surface. */
    const layer = (name, a, b) => {
      const face = add(unit, mats[name]), top = add(flat, mats[name + 'Top']), w = Math.abs(b - a), x = (a + b) / 2;
      return (low, high) => {
        const yl = heightOf(flow, low), yh = heightOf(flow, high), up = yh - flow.axis[0], half = Math.sqrt(Math.max(0, flow.radius ** 2 - up ** 2)), z = Math.max(front, zc - half);
        face.visible = top.visible = high - low > 0.004;
        const foot = Math.max(yl, flow.axis[0] - Math.sqrt(flow.radius ** 2 - 0.36 ** 2)); // below, the vessel itself is in front
        face.position.set(x, Math.min(foot, yh), front); face.scale.set(w, Math.max(0.0001, yh - foot), 1);
        top.position.set(x, yh, z); top.scale.set(w, 1, Math.max(0.0001, zc + half - z));
      };
    };
    const strip = (name, x) => { const m = add(unit, mats[name]); m.position.set(x, 0, gz); return (low, high) => { const a = THREE.MathUtils.clamp(heightOf(flow, low), flow.glassAt[1], flow.glassAt[2]), b = THREE.MathUtils.clamp(heightOf(flow, high), flow.glassAt[1], flow.glassAt[2]); m.visible = b - a > 0.003; m.position.y = a; m.scale.set(0.058, Math.max(0.0001, b - a), 1); }; };
    const inside = [layer('water', x0, wx + 0.01), layer('oil', x0, wx + 0.01), layer('chamber', wx - 0.01, x1)], from = group.children.length;
    const glasses = [strip('water', glass.border), strip('oil', glass.border), strip('chamber', glass.oil)];
    const spill = add(new THREE.PlaneGeometry(1, 1).rotateY(-Math.PI / 2).translate(0, -0.5, 0), mats.oilTop);
    spill.position.set(wx - 0.03, flow.weir[1] + 0.015, zc);
    const drops = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ roughness: 0.3 }), DROPS), tint = new THREE.Color();
    drops.frustumCulled = false;
    for (let i = 0; i < DROPS; i++) drops.setColorAt(i, tint.setHex([0x7a5230, 0x6fc0e6, 0xb07a3c][i % 3]));
    group.add(drops);
    const rings = Object.entries(PIPES).map(([id, [r, color, amount]]) => { const f = ringFlow({ points: flow[id], r, color }); group.add(f.mesh); return { f, amount }; });
    body = { mats, inside, glasses, spill, drops, rings, only: [...group.children.slice(0, from), spill, drops] };
    platform.dry.add(group);
  }

  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), at = new THREE.Vector3(), size = new THREE.Vector3();
  /** Drops: what comes in and falls; water that sinks through the oil; oil that rises through the water. */
  function moveDrops(e, clock) {
    const [px, py] = flow.plate, front = flow.axis[1] - 0.385, yb = heightOf(flow, e.border), yl = heightOf(flow, e.level), low = heightOf(flow, 0.08), some = Math.min(1, e.inflow * 3);
    for (let i = 0; i < DROPS; i++) {
      const kind = i % 3, a = (i * 0.618) % 1, b = (i * 0.381 + 0.13) % 1, t = (clock * (kind ? 0.16 : 0.9) + a) % 1, r = 0.012 + 0.012 * b;
      let on = b < some, x, y, z = front - 0.004 * (i % 5);
      if (kind === 0) { x = px + 0.12 + 0.3 * b - 0.25 * t; y = py + 0.22 - 0.44 * a - 1.6 * t * t; on = on && y > yl; } else {
        x = px - 0.35 - 2.3 * a - 0.35 * t;
        y = kind === 1 ? yl + (yb - yl) * t : low + (yb - low) * t;
        on = on && yl - yb > 0.05 && yb - low > 0.05;
      }
      putDrop(i, x, y, z, on ? r : 0);
    }
    body.drops.instanceMatrix.needsUpdate = true;
  }
  const putDrop = (i, x, y, z, r) => body.drops.setMatrixAt(i, m4.compose(at.set(x, y, z), q, size.setScalar(Math.max(1e-5, r))));

  const stand = {}; // where the switches and the button are now: a hand takes them along, they do not jump
  const turnTo = (n, want, most) => (stand[n] = stand[n] === undefined ? want : stand[n] + Math.max(-most, Math.min(most, want - stand[n])));
  /** Valves, needles, knobs and lamps of both models. */
  function machines(s, dt = Infinity) {
    const { moves: v, effects: e } = s, sep = equipment.place('test_separator#0'), panel = equipment.place('separator_panel#0');
    const put = (p, name, share) => { if (p && p.moves[name]) equipment.set(p.moves[name], p.moves[name].kind === 'lamp' ? share : moveValue(p.moves[name], share)); };
    for (const n of ['inlet', 'gas', 'oil', 'water', 'vent']) put(sep, n, v[n]);
    put(sep, 'pressure', v.needle);
    for (const n of ['gas', 'oil', 'water']) { put(sep, 'flow_' + n, v['flow_' + n]); put(panel, n, turnTo(n, POSITION[e.modes[n]] / 3, dt * 1.6)); }
    put(panel, 'position', v.choke);
    put(panel, 'stop', turnTo('stop', v.button, dt * 12));
    for (const n of LAMPS) put(panel, 'lamp_' + n, v['lamp_' + n]);
    if (sep) for (const { obj } of sep.moves.cover.objs) obj.visible = !running;
  }

  return {
    get running() { return running; },
    /** What the panel shows, for the screens of the control room (./wallScreens.js). */
    get shows() { return running && state ? state : rest; },
    /** Asks for the two models, also where the picture does without close-ups. */
    async load() { for (const id of MODELS) await equipment.load(id); if (!body) { build(); await shell.compile(group); } },
    set(s) { state = s; },
    start(id) { running = id; now = null; equipment.pin(MODELS.map((m) => m + '#0')); shell.redrawShadows(); },
    follow() {}, before() {},
    stop() { if (!running) return; running = state = now = null; equipment.pin([]); machines(rest); shell.redrawShadows(); },
    /** Once a picture, whenever the visitor is on this platform. */
    update(dt, clock) {
      const there = equipment.place('test_separator#0');
      if (!there) return;
      if (!body) build();
      const s = running && state ? state : rest, shown = there.group.visible;
      group.visible = shown;
      if (!shown) return;
      machines(s, dt);
      // the model steps ten times a second: an even way in between
      const e = s.effects, k = now ? 1 - Math.exp(-8 * dt) : 1, g = now || (now = {});
      for (const n of ['border', 'level', 'chamber', 'inflow', 'over', 'mixed']) g[n] = g[n] === undefined ? e[n] : g[n] + (e[n] - g[n]) * k;
      const [water, oil, chamber] = body.glasses;
      water(0, g.border); oil(g.border, g.level); chamber(0, g.chamber);
      for (const m of body.only) m.visible = Boolean(running);
      for (const { f, amount } of body.rings) f.set(running ? amount(s) : 0, dt);
      body.mats.chamber.color.setHex(OIL).lerp(tone.setHex(WATER), g.mixed * 0.45);
      if (!running) return;
      const wave = 0.003 * g.inflow * Math.sin(clock * 5.1);
      body.inside[0](0, g.border + wave * 0.5); body.inside[1](g.border + wave * 0.5, Math.max(g.border, g.level + wave)); body.inside[2](0, g.chamber);
      const fall = flow.weir[1] - heightOf(flow, g.chamber);
      body.spill.visible = g.over > 0.05 && fall > 0.02;
      body.spill.scale.set(1, Math.max(0.001, fall), 0.4 + 0.9 * g.over);
      moveDrops(g, clock);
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
const tone = new THREE.Color();
