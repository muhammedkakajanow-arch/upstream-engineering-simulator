// The wellhead platform beside the jack-up rig (ROADMAP 1h.3): a small steel platform with nine well
// slots. The rig stands on its own legs next to it, reaches over it with the cantilever and drills
// through the hatch of one slot; the oil of the finished wells goes over the bridge to the production
// platform. Geometry: tools/blender/build_wellhead.py; it counts from the axis of the drilled well.
// It belongs to the rig: same walking grid, same lamps. ILLUSTRATIVE (Class C): a platform of our own.
import * as THREE from 'three';
import { buildInstancedDetails } from '../details.js';
import { applyWorldFx } from '../worldFx.js';
import { createGlow } from '../effects.js';
import { BRIDGE, WELLHEAD, WELLHEAD_DECKS } from './layout.js';

const CLOSE = 48; // m from which rails, valves and trees are drawn

export function createWellhead(shell, { files }) {
  const { tier, upgradeMaterials, compile, reveal, camera } = shell;
  const group = new THREE.Group(), dry = new THREE.Group(), wet = new THREE.Group(), near = new THREE.Group(), bridge = new THREE.Group();
  group.name = 'wellhead';
  bridge.name = 'bridge';
  bridge.visible = false;
  dry.add(near, bridge);
  group.add(dry, wet);
  const text = (buf) => JSON.parse(new TextDecoder().decode(buf));
  let layout = null, glow = null, lamps = [], under = false, plans = null;
  const gangway = []; // the stair to the hull of the rig
  const posts = []; // its rail posts, which are drawn together with those of the decks: { mesh, at, matrix }
  let stair = true;
  /** Posts on the flight; those of the railing at its foot stand on the deck. */
  const onStair = ([x, y, z]) => { const [x0, x1, z0] = layout.gangway, top = WELLHEAD_DECKS[1]; return x > x0 - 0.2 && x < x1 + 0.7 && Math.abs(z - z0) < 0.68 && y > top - 0.01; };

  /** The platform itself: it stands before the first picture, because the walking grid of the rig leads over it. */
  async function build([main, lay]) {
    const { scene } = await files.model('offshore/wellhead_main.glb', main);
    layout = text(lay);
    upgradeMaterials(scene, { plates: { decks: 1 } });
    dry.add(scene);
    for (const o of [...scene.children]) {
      if (/^(jacket|conductors)(__|$)/.test(o.name)) group.add(o); // from the decks into the water
      else if (/^piles(__|$)/.test(o.name)) wet.add(o);
      else if (/^gangway(__|$)/.test(o.name)) gangway.push(o);
      else if (/^gear(__|$)/.test(o.name) && !tier.scenery) near.add(o);
    }
    wet.visible = false;
    const warm = [1, 0.82, 0.55], glows = [];
    const lamp = (p, gain, size, color = warm) => { lamps.push({ pos: p, level: 'low', gain }); glows.push({ pos: p, size, color }); };
    for (const p of layout.wallLamps) lamp(p, 1.2, 1.0);
    for (const p of layout.lowLamps) lamp(p, 0.7, 0.8);
    for (const p of layout.lamps) glows.push({ pos: p, size: 1.4, color: [1, 0.62, 0.16], kind: 1 });
    for (const p of layout.bridgeLamps) lamps.push({ pos: p, level: 'low', gain: 0.8 });
    glow = createGlow(glows);
    dry.add(glow.mesh);
    group.traverse((o) => { if (o.isMesh && o.material.isMeshStandardMaterial) applyWorldFx(o.material); });
  }
  async function add(o) {
    o.visible = false;
    o.traverse((m) => { if (m.isMesh && m.material.isMeshStandardMaterial) applyWorldFx(m.material); });
    near.add(o);
    await compile(o);
    await reveal([o]);
  }
  return {
    group, build,
    /** Rail posts and lamps, and the bridge, not shown yet; detail: the kit that the rig has loaded. plan: where the trees will stand. */
    async furnish(detail, fit, plan, over) {
      plans = text(plan);
      const { scene } = await files.model('offshore/wellhead_bridge.glb', over);
      upgradeMaterials(scene);
      scene.traverse((o) => { if (o.isMesh && o.material.isMeshStandardMaterial) applyWorldFx(o.material); });
      bridge.add(scene);
      await compile(bridge);
      const places = text(fit), parts = buildInstancedDetails(detail, places), at = places.kits.rail_post.instances.flatMap((p, i) => (onStair(p) ? [i] : []));
      for (const mesh of parts.group.children) for (const i of at) { const matrix = new THREE.Matrix4(); mesh.getMatrixAt(i, matrix); posts.push({ mesh, at: i, matrix }); }
      if (!stair) this.gangway(false);
      await add(parts.group);
      return parts.stats;
    },
    /** The trees of the finished wells and the bridge come with the production platform; kit: of that platform. */
    async link(kit) {
      if (plans) await add(buildInstancedDetails(kit, plans).group);
      await reveal([bridge]);
    },
    get lamps() { return lamps; }, get linked() { return bridge.visible; },
    /** The stair is only there while the rig stands beside it. */
    gangway(on) {
      stair = on;
      for (const o of gangway) o.visible = on;
      for (const { mesh, at, matrix } of posts) { mesh.setMatrixAt(at, on ? matrix : NOWHERE); mesh.instanceMatrix.needsUpdate = true; }
    },
    show(isUnder) { under = isUnder; dry.visible = !under; wet.visible = under; },
    applyTime(s) { if (glow) glow.uniforms.night.value = s.lamps; },
    resize(h) { if (glow) glow.uniforms.scale.value = h; },
    after(clock) {
      if (!glow || under) return;
      glow.uniforms.time.value = clock;
      const p = camera.position, dx = Math.max(WELLHEAD.minX - p.x, p.x - WELLHEAD.maxX, 0), dz = Math.max(WELLHEAD.minZ - p.z, p.z - WELLHEAD.maxZ, 0);
      near.visible = Math.hypot(dx, dz, Math.max(0, p.y)) < CLOSE;
    },
    /** What stops a walker at the foot of the stair to the bridge until it leads somewhere. */
    barrier: { kind: 'thing', x: -7.7, y: WELLHEAD_DECKS[1], z: BRIDGE.z, hx: 0.2, hz: 0.8, yaw: 0, h: 1.4 },
  };
}const NOWHERE = new THREE.Matrix4().makeScale(0, 0, 0);


