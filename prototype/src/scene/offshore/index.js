// The offshore world for ../shell.js (ROADMAP Stage 1g). Fetched only when the learner chooses
// OFFSHORE. 1g.2: the sea with its horizon, buoys, the seabed and the view under water; 1g.3: the
// jack-up rig (./jackup.js). The production platform (1g.4), the supply vessel and the cranes (1g.5)
// follow.
// ILLUSTRATIVE (Class C) scenery; places and depths: ./layout.js.
import * as THREE from 'three';
import { SEA_LEVEL, SEABED, POSTS, HULL } from './layout.js';
import { createSea } from './sea.js';
import { createSeabed, seabedAt } from './seabed.js';
import { createSurroundings } from './buoys.js';
import { MAX_WAVE } from './waves.js';
import { createJackup } from './jackup.js';
import { planOf } from '../../core/loadPlan.js';
import { applyWorldFx, fxUniforms, setSea } from '../worldFx.js';

/** Is the point inside the outline [[x, z], ...]? */
function inside(outline, x, z) {
  let on = false;
  outline.forEach(([ax, az], i) => { const [bx, bz] = outline[(i + 1) % outline.length]; if ((az > z) !== (bz > z) && x < ax + ((z - az) / (bz - az)) * (bx - ax)) on = !on; });
  return on;
}
export const OFFSHORE_PLACE = {
  overview: { pos: [-44, 20, 76], target: [32, 6, 0] }, portrait: { pos: [-78, 34, 122], target: [34, 6, 0] },
  startWalk: { x: 47, y: 0, z: -26, yaw: 1.2 },
  reach: { minX: -160, maxX: 180, minZ: -160, maxZ: 160, minY: SEA_LEVEL, maxY: 60 }, floor: SEA_LEVEL, far: 420,
  shadow: { half: 76, x: 36, y: 0, z: 0 },
  heightAt: () => SEA_LEVEL + MAX_WAVE + 0.4,
  /** What a ray from o along d meets of the installation: a point on the main deck, or null. */
  deckAt(o, d) {
    if (d[1] > -0.02) return null;
    const t = -o[1] / d[1], x = o[0] + d[0] * t, z = o[2] + d[2] * t;
    return t > 0 && inside(HULL, x, z) ? [x, 0, z] : null;
  },
};
export const UNDERWATER_PLACE = {
  overview: { pos: [84, -50, 86], target: [28, -46, 26] }, portrait: { pos: [92, -50, 104], target: [32, -46, 42] },
  startWalk: OFFSHORE_PLACE.startWalk,
  reach: { minX: -110, maxX: 110, minZ: -110, maxZ: 110, minY: SEABED, maxY: SEA_LEVEL - 3 }, floor: SEABED + 0.5, far: 120,
  shadow: OFFSHORE_PLACE.shadow, ceiling: SEA_LEVEL - MAX_WAVE - 0.8, polar: Math.PI * 0.72,
  heightAt: seabedAt,
};

export function createOffshoreWorld(shell, { files, tracker }) {
  const { diag, surface, compile, reveal, tier, sky, scene, sun, hemi } = shell;
  const detail = tier.scenery;
  const { filesOf } = planOf('offshore');
  if (!tier.closeups.count) tracker.leaveOut(filesOf('equipment'));
  if (!tier.people) tracker.leaveOut(filesOf('extras'));
  let sea = null, bed = null, around = null, run = 0, shown = false, diving = false;
  const rig = createJackup(shell, { files });
  const got = new Map(); // files that arrived, kept for a retry of the rest
  const need = async (file) => { if (!got.has(file)) got.set(file, await files.bytes(file)); return got.get(file); };
  const all = async (list) => { const r = await Promise.allSettled(list.map(need)); const bad = r.find((x) => x.status === 'rejected'); if (bad) throw bad.reason; return r.map((x) => x.value); };
  const done = new Set(); // optional parts that are in place
  let rigBuilt = null;
  const water = { color: new THREE.Color(), near: 2, far: 112 }, light = new THREE.Color(), deep = new THREE.Color(), high = new THREE.Color();
  setSea(SEA_LEVEL);

  function build() {
    sea = createSea({ level: SEA_LEVEL, detail, sky: sky.uniforms, posts: POSTS });
    around = createSurroundings({ detail });
    bed = createSeabed({ applySet: shell.applySet, detail, pixelRatio: shell.renderer.getPixelRatio() });
    bed.group.add(around.below);
    for (const g of [around.group, bed.group]) g.traverse((o) => { if (o.isMesh) applyWorldFx(o.material); });
    bed.group.visible = false;
  }
  async function load() {
    const mine = ++run;
    try {
      const arriving = all(filesOf('rig'));
      arriving.catch(() => {}); // reported below; the sea is built meanwhile
      if (!sea) {
        await tracker.run('build-marine', async () => build());
        sea.group.visible = around.group.visible = false;
        surface.add(sea.group, around.group, bed.group);
      }
      const parts = await arriving;
      if (mine !== run) return false;
      rigBuilt = rigBuilt || tracker.run('build-rig', () => rig.build(parts));
      try { await rigBuilt; } catch (e) { rigBuilt = null; throw e; }
      for (const f of filesOf('rig')) got.delete(f);
      if (mine !== run) return false;
      if (!shown) {
        shell.refreshTime();
        await tracker.run('compile-marine', async () => { for (const g of [sea.group, around.group, rig.group]) await compile(g); });
        await tracker.run('first-picture', () => reveal([sea.group, around.group, rig.group], true));
        if (mine !== run) return false;
        shown = true;
        shell.arrive(tracker);
      }
    } catch (e) {
      diag.loadError = String((e && e.message) || e);
      diag.assets = 'error: ' + diag.loadError;
      return false;
    }
    shell.ready();
    const missing = new Set(tracker.snapshot().failed.map((f) => f.id));
    const one = async (id, job) => {
      if (done.has(id) && !missing.has(id)) return;
      try { await job(); done.add(id); } catch (e) { diag.optionalErrors = [...(diag.optionalErrors || []), String((e && e.message) || e)].slice(-8); }
    };
    await one('site', async () => {
      const parts = await all(filesOf('site'));
      if (mine !== run) return;
      await tracker.run('build-site', () => rig.furnish(parts));
      for (const f of filesOf('site')) got.delete(f);
    });
    if (mine !== run) return false;
    await Promise.all([
      one('env/sky_1k.hdr', () => shell.loadSky(files).then(() => { if (mine === run) sea.setSky(sky.uniforms.map.value); })),
      ...filesOf('textures').filter((f) => f.startsWith('textures/')).map((f) => one(f, () => files.picture(f.slice(9, -4)))),
    ]);
    if (mine !== run) return false;
    for (const f of filesOf('extras')) await one(f, () => rig.hero(f));
    // detailed machines last, one after the other
    if (tier.closeups.count > 0) for (const id of rig.machines) { if (mine !== run) return false; await one('machine ' + id, () => rig.equipment.load(id)); }
    if (mine !== run) return false;
    if (!done.has('bed')) { done.add('bed'); await compile(bed.group); } // so that the first dive does not wait for the graphics card
    if (mine !== run) return false;
    tracker.mark('complete', performance.now());
    diag.completeMs = Math.round(performance.now());
    diag.assets = 'ready';
    shell.redrawShadows();
    return true;
  }

  /** The water around the camera: brighter near the surface, darker and bluer below. */
  function tintWater() {
    const depth = THREE.MathUtils.clamp((SEA_LEVEL - shell.camera.position.y) / (SEA_LEVEL - SEABED), 0, 1);
    water.color.copy(high).lerp(deep, depth ** 0.8);
    scene.fog.color.copy(water.color);
    scene.background.copy(water.color);
  }
  function applyTime(s, under) {
    if (!sea) return;
    if (!under) hemi.intensity += 0.55 * s.stars; // nothing but the moon lights the open sea
    around.applyTime(s);
    rig.applyTime(s, under);
    if (diving && !under) {
      const day = Math.max(0.16, Math.min(1, (Math.max(0, s.sunDir[1]) * s.sunI) / 2.1));
      light.setRGB(0.55, 0.95, 1.0).multiplyScalar(day);
      high.setRGB(0.030, 0.205, 0.235).multiplyScalar(day);
      deep.setRGB(0.006, 0.058, 0.090).multiplyScalar(day);
      sky.mesh.visible = false;
      scene.background = scene.background && scene.background.isColor ? scene.background : new THREE.Color();
      scene.fog.near = water.near;
      scene.fog.far = water.far;
      scene.environmentIntensity = 0.1 * day;
      sun.color.setRGB(0.62, 0.95, 1);
      sun.intensity = 4.2 * day;
      hemi.color.setRGB(0.42, 0.86, 1);
      hemi.groundColor.setRGB(0.22, 0.36, 0.34);
      hemi.intensity = 2.6 * day;
      shell.renderer.toneMappingExposure = 1.05;
      bed.applyTime(light);
      tintWater();
    }
    sea.applyTime(s, diving);
  }
  function dive(on) {
    if (!shown || on === diving || shell.underground) return false;
    diving = on;
    bed.group.visible = on;
    rig.dive(on);
    fxUniforms.fxSea.value.y = on ? 1 : 0;
    if (!on) { sky.mesh.visible = true; scene.background = null; }
    shell.director.setPlace(on ? UNDERWATER_PLACE : OFFSHORE_PLACE);
    shell.refreshTime();
    shell.director.overview(0);
    shell.redrawShadows();
    return true;
  }

  return {
    get place() { return diving ? UNDERWATER_PLACE : OFFSHORE_PLACE; }, surfaces: ['paint', 'floor', 'grating', 'ground'],
    load, applyTime, dive, before: rig.before, resize: rig.resize,
    get diving() { return diving; }, get marks() { return diving ? around.marks : []; },
    after(view, dt, clock) {
      if (shell.underground) return;
      sea.update(clock);
      around.update(clock);
      rig.after(view, dt);
      if (diving) { bed.update(clock); tintWater(); sea.applyWater(water); }
    },
    stage(name) { if (name !== 'surface' && diving) dive(false); },
    dispose() { run += 1; if (diving) { diving = false; sky.mesh.visible = true; scene.background = null; } },
    areas: [], get people() { return rig.people; }, crewAt: rig.crewAt, get nav() { return rig.nav; }, get equipment() { return rig.equipment; },
    showFlow(on) { if (rig.flow) rig.flow.on = Boolean(on); },
  };
}
