// Alarm and fire water around the export pumps of the production platform in the scene (ROADMAP 1h.7f): shows what
// src/ops/modules/safety.js says: the panel in the control room, the detectors with their lamps, the siren, the leak with
// its fire, the water and the fire pump. Outside a lesson everything is quiet and the ring of fire water is full. It reads
// the state and never changes it. Everything is counted like the platform. ILLUSTRATIVE (Class C): no flow and no fire is
// calculated here; the light haze stands for gas that nobody could see.
import * as THREE from 'three';
import { createSmoke } from '../effects.js';
import { moveValue } from '../equipment.js';
import { createPoolFire } from '../poolFire.js';
import { ringFlow } from '../ringFlow.js';
import { createSpray } from '../spray.js';
import { safety } from '../../ops/modules/safety.js';
import { PLATFORM_AT } from './layout.js';

export const MODELS = ['safety_panel', 'fire_pump_panel', 'fire_pump', 'deluge'];
/** Name of a part in the exercise -> anchor in one of the models, or a place of the platform. */
export const PART_AT = {
  gas_heads: 'deluge:gas', flame_heads: 'deluge:flame', panel: 'safety_panel:lamps', siren: 'safety_panel:siren', stop: 'safety_panel:stop', vent: 'safety_panel:vent', line_gauge: 'safety_panel:pressure', ring_gauge: 'safety_panel:ring',
  nozzles: 'deluge:nozzles', water_valve: 'deluge:valve', pump: 'fire_pump:engine', pump_panel: 'fire_pump_panel:ring', screens: [13.0, 9.65, -9.3],
};
/** Where the oil runs out: at the outlet of the first pump; and where it lies on the deck. */
export const LEAK = [-1.15, 1.2, -6.06], POOL = [-0.95, 0.02, -5.0];
// cameras, counted like the platform; w, h: m that have to be seen
const WHOLE = { pos: [0.46, 3.0, 0.13], target: [-0.6, 1.7, -5.9], w: 6.2, h: 3.0 }; // over the first pump, below the deck above: free of pipes also from as far back as a phone needs
const PANEL = { pos: [8.9, 8.75, -10.45], target: [7.03, 8.4, -10.45], w: 1.45, h: 0.95 };
export const VIEWS = {
  gas_heads: { pos: [-2.86, 3.5, -5.45], target: [1.4, 1.3, -7.0], w: 5.0, h: 2.2 }, flame_heads: { pos: [0.53, 3.74, -1.97], target: [2.6, 2.7, -6.4], w: 5.0, h: 2.4 },
  panel: PANEL, siren: PANEL, stop: PANEL, vent: PANEL, line_gauge: PANEL, ring_gauge: PANEL,
  nozzles: WHOLE, water_valve: { pos: [2.35, 1.95, 0.1], target: [2.55, 1.15, 2.4], w: 1.6, h: 1.0 },
  pump: { pos: [9.9, 2.5, -0.26], target: [10.1, 0.9, 4.5], w: 5.0, h: 1.8 }, pump_panel: { pos: [9.5, 1.95, 1.9], target: [9.45, 1.14, 3.46], w: 0.8, h: 0.75 },
  screens: { pos: [7.9, 9.3, -9.4], target: [13.0, 8.7, -9.4], w: 6.5, h: 1.6 },
};
const WATER = 0x59c5f2;
/** How the pool looks: a round edge that is not quite round. */
function poolShape() {
  const shape = new THREE.Shape(Array.from({ length: 72 }, (_, k) => { const a = (k / 72) * 2 * Math.PI, r = 1 + 0.13 * Math.sin(3 * a + 1) + 0.05 * Math.sin(5 * a); return new THREE.Vector2(Math.cos(a) * r * 1.25, Math.sin(a) * r); }));
  return new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2);
}

export function createSafetyLesson({ shell, platform, pumping }) {
  const { equipment } = platform, group = new THREE.Group(), rest = safety.scene(safety.machine.view(safety.machine.initial));
  const world = ([x, y, z]) => [x + PLATFORM_AT[0], y + PLATFORM_AT[1], z + PLATFORM_AT[2]];
  group.name = 'alarm-and-fire';
  let state = null, running = null, body = null, angle = 0;
  const stand = {}, turnTo = (n, want, most) => (stand[n] = stand[n] === undefined ? want : stand[n] + Math.max(-most, Math.min(most, want - stand[n])));

  function build() {
    const { flow } = equipment.info('deluge'), pump = equipment.info('fire_pump').flow, rings = [];
    const add = (points, r, amount) => { const f = ringFlow({ points, r, color: WATER }); group.add(f.mesh); rings.push({ f, amount }); };
    add(pump.out, 0.145, (e) => e.spray * e.speed); add(flow.ring, 0.145, (e) => e.spray); add(flow.down, 0.098, (e) => e.spray);
    for (const row of flow.rows) add(row, 0.060, (e) => e.spray);
    const spray = createSpray([...flow.nozzles.map((pos) => ({ pos, dir: [0, -3.2, 0], spread: 1.5, floor: 0.05, kind: 0, color: 0xd6ecf7 })), ...[0.05, 0.16, 0.3].map((spread, k) => ({ pos: LEAK, dir: [0.12 + 0.05 * k, 0.8 + 0.1 * k, 1.4 + 0.1 * k], spread, floor: 0.03, kind: 1, color: 0x2a1c10, size: 0.016 }))], 40);
    const fire = createPoolFire([POOL[0], 0.03, POOL[2]], [[0, 0, 2.3, 3.3], [0.75, -0.55, 1.9, 2.6], [-0.85, -0.35, 1.9, 2.8], [0.35, 0.6, 1.7, 2.0], [-0.55, 0.65, 1.5, 1.7], [0.1, -0.95, 1.8, 3.0]].map(([x, z, w, h], k) => ({ x, z, w, h, phase: 0.37 + k * 1.31 })));
    const puffs = Math.max(6, shell.tier.puffs), up = (p, y) => world([p[0], y, p[2]]);
    const smoke = createSmoke([[0, 0, 2.3], [0.6, -0.4, 1.9], [-0.6, -0.3, 2.0]].map(([x, z, y], k) => ({ pos: up([POOL[0] + x, 0, POOL[2] + z], y), size: 0.95, rise: 0.60 + 0.07 * k })), puffs), haze = createSmoke([{ pos: up(LEAK, 0.9), size: 0.55, rise: 0.20 }, { pos: up(LEAK, 0.5), size: 0.6, rise: 0.12 }], puffs);
    smoke.uniforms.color.value.setRGB(0.035, 0.033, 0.032); smoke.uniforms.wind.value.set(0.7, 0, -0.35);
    haze.uniforms.color.value.setRGB(0.80, 0.86, 0.72); haze.uniforms.opacity.value = 0.16; haze.uniforms.wind.value.set(0.55, 0, -0.45);
    const flat = (color, extra) => new THREE.Mesh(poolShape(), new THREE.MeshStandardMaterial({ color, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, ...extra }));
    const pool = flat(0x120c07, { roughness: 0.16, metalness: 0.0, opacity: 0.94 }), wet = flat(0x0d1418, { roughness: 0.12, opacity: 0.0 });
    pool.position.set(...POOL); wet.position.set(-0.4, 0.012, -8.3); wet.scale.set(3.4, 1, 5.2);
    // the light of the fire on the deck: no lamp, only a glow painted on it
    const glow = new THREE.Mesh(new THREE.CircleGeometry(1, 32).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
      uniforms: { power: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -3,
      vertexShader: 'varying vec2 vP; void main() { vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform float power; varying vec2 vP; void main() { float d = 1.0 - min(1.0, length(vP)); gl_FragColor = vec4(vec3(1.0, 0.42, 0.10) * d * d * power, 1.0); }',
    }));
    glow.position.set(POOL[0], 0.03, POOL[2]); glow.scale.setScalar(4.2);
    group.add(wet, pool, glow, spray.mesh, fire.mesh);
    shell.surface.add(smoke.mesh, haze.mesh); // these two count in the world, as their shader does
    for (const o of [wet, pool, glow, smoke.mesh, haze.mesh]) o.visible = false;
    wet.renderOrder = 1; pool.renderOrder = 2; glow.renderOrder = 3;
    body = { rings, spray, fire, smoke, haze, pool, wet, glow };
    platform.dry.add(group);
  }
  const put = (p, name, share) => { const m = p && p.moves[name]; if (m) equipment.set(m, m.kind === 'lamp' ? share : moveValue(m, share)); };
  /** Needles, lamps, switches, the lever of the water valve and the shaft of the fire pump. */
  function machines({ moves: v, effects: e }, dt, clock) {
    const panel = equipment.place('safety_panel#0'), post = equipment.place('fire_pump_panel#0'), pump = equipment.place('fire_pump#0'), pipes = equipment.place('deluge#0');
    for (const k of ['pressure', 'ring', 'heat', 'lamp_pump', 'lamp_buzzer', 'lamp_siren', 'lamp_stop', 'lamp_vent', 'lamp_water', 'lamp_reset']) put(panel, k, v[k]);
    for (const k of ['vent', 'water']) put(panel, k, turnTo(k, v['lamp_' + k], dt * 5));
    for (let i = 1; i <= 3; i++) for (const p of [panel, pipes]) { put(p, 'lamp_gas' + i, v['lamp_gas' + i]); put(p, 'lamp_flame' + i, v['lamp_flame' + i]); }
    put(post, 'ring', v.ring); put(post, 'lamp_run', v.lamp_run); put(post, 'lamp_call', v.lamp_call);
    put(pump, 'press', v.ring); put(pipes, 'press', v.ring); put(pipes, 'valve', turnTo('valve', v.water, dt * 1.6));
    put(pipes, 'lamp_beacon', e.siren && clock % 1.1 < 0.55 ? 1 : 0);
    if (pump && pump.group.visible && e.speed) { angle = (angle + dt * 9 * e.speed) % (2 * Math.PI); equipment.set(pump.moves.shaft, angle); }
  }
  function visuals(e, dt, clock) {
    const { rings, spray, fire, smoke, haze, pool, wet, glow } = body, here = running && !shell.underground;
    for (const { f, amount } of rings) f.set(here ? Math.min(1, amount(e)) : 0, dt);
    spray.set(here ? e.spray : 0, here && e.leak ? Math.min(1, e.leak * 1.3) : 0, clock);
    const day = Math.min(1, 0.28 + shell.sun.intensity / 3); // these pictures know no lamps
    spray.uniforms.light.value = day; haze.uniforms.color.value.setRGB(0.80 * day, 0.86 * day, 0.72 * day);
    fire.set(here ? e.fire : 0, clock);
    smoke.mesh.visible = here && e.fire > 0.03; haze.mesh.visible = here && e.gas > 0.03;
    smoke.uniforms.time.value = haze.uniforms.time.value = clock;
    if (smoke.mesh.visible) smoke.uniforms.opacity.value = 0.55 * Math.min(1, e.fire * 1.4);
    if (haze.mesh.visible) haze.uniforms.opacity.value = 0.17 * Math.min(1, e.gas * 1.3);
    pool.visible = here && e.pool > 0.01; pool.scale.setScalar(Math.max(0.05, Math.sqrt(Math.min(1, e.pool * 1.6)) * 1.15));
    wet.visible = here && (e.wet > 0.02 || wet.material.opacity > 0.02);
    wet.material.opacity += ((here ? 0.5 * e.wet : 0) - wet.material.opacity) * Math.min(1, dt * 0.7);
    glow.visible = here && e.fire > 0.03; glow.material.uniforms.power.value = e.fire * (1.1 - 0.75 * day) * (0.55 + 0.08 * Math.sin(clock * 11) + 0.06 * Math.sin(clock * 17.3));
  }

  return {
    get running() { return running; },
    /** What the panel shows now, for the screens on the wall (./wallScreens.js). */
    get shows() { return running && state ? state : rest; },
    /** Asks for the models, also where the picture does without close-ups. */
    async load() { for (const id of MODELS) await equipment.load(id); if (!body) { build(); await shell.compile(group); await shell.compile(body.smoke.mesh); } },
    set(s) { state = s; },
    start(id) { running = id; equipment.pin([...MODELS.map((m) => m + '#0'), 'export_pump#0']); shell.redrawShadows(); },
    follow() {}, before() {},
    stop() { if (!running) return; running = state = null; pumping.lend(null); platform.blaze = 0; equipment.pin([]); visuals(rest.effects, 1, 0); machines(rest, 1, 0); shell.redrawShadows(); },
    /** Once a picture, whenever the visitor is on this platform. */
    update(dt, clock) {
      const s = running && state ? state : rest;
      pumping.lend(running ? s.moves.plant : null);
      platform.blaze = s.effects.flare;
      if (MODELS.some((m) => { const p = equipment.place(m + '#0'); return p && p.group.visible; })) machines(s, dt, clock);
      if (body && (running || body.wet.visible)) visuals(s.effects, dt, clock);
    },
    anchor(part) {
      const at = PART_AT[part];
      if (Array.isArray(at)) return world(at);
      const [model, name] = (at || ':').split(':'), info = model && equipment.info(model);
      return info && info.anchors[name] ? world(info.anchors[name]) : null;
    },
    view(part) {
      if (part && !VIEWS[part]) return null;
      const v = part ? VIEWS[part] : WHOLE;
      return { ...v, pos: world(v.pos), target: world(v.target) };
    },
  };
}
