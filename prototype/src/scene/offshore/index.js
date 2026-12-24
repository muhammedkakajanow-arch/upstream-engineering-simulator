// The offshore world for ../shell.js (ROADMAP Stage 1g). Fetched only when the learner chooses
// OFFSHORE. 1g.2: the sea with its horizon, buoys, the seabed and the view under water; the jack-up
// rig (1g.3), the production platform (1g.4), the supply vessel and the cranes (1g.5) follow.
// ILLUSTRATIVE (Class C) scenery; places and depths: ./layout.js.
import * as THREE from 'three';
import { SEA_LEVEL, SEABED } from './layout.js';
import { createSea } from './sea.js';
import { createSeabed, seabedAt } from './seabed.js';
import { createSurroundings } from './buoys.js';
import { MAX_WAVE } from './waves.js';
import { applyWorldFx, fxUniforms, setSea } from '../worldFx.js';

export const OFFSHORE_PLACE = {
  overview: { pos: [92, 34, 118], target: [0, -6, 0] }, portrait: { pos: [96, 52, 150], target: [0, -8, 0] },
  startWalk: { x: 0, y: 0, z: 0, yaw: 0 },
  reach: { minX: -160, maxX: 160, minZ: -160, maxZ: 160, minY: SEA_LEVEL, maxY: 60 }, floor: SEA_LEVEL, far: 420,
  shadow: { half: 70, x: 0, y: 0, z: 0 },
  heightAt: () => SEA_LEVEL + MAX_WAVE + 0.4,
};
export const UNDERWATER_PLACE = {
  overview: { pos: [66, -52, 74], target: [18, -45, 12] }, portrait: { pos: [84, -50, 92], target: [38, -45, 32] },
  startWalk: OFFSHORE_PLACE.startWalk,
  reach: { minX: -110, maxX: 110, minZ: -110, maxZ: 110, minY: SEABED, maxY: SEA_LEVEL - 3 }, floor: SEABED + 0.5, far: 120,
  shadow: OFFSHORE_PLACE.shadow, ceiling: SEA_LEVEL - MAX_WAVE - 0.8, polar: Math.PI * 0.72,
  heightAt: seabedAt,
};

export function createOffshoreWorld(shell, { files, tracker }) {
  const { diag, surface, compile, reveal, tier, sky, scene, sun, hemi } = shell;
  const detail = tier.scenery;
  let sea = null, bed = null, around = null, run = 0, shown = false, extras = false, diving = false;
  const water = { color: new THREE.Color(), near: 2, far: 112 }, light = new THREE.Color(), deep = new THREE.Color(), high = new THREE.Color();
  setSea(SEA_LEVEL);

  function build() {
    sea = createSea({ level: SEA_LEVEL, detail, sky: sky.uniforms });
    around = createSurroundings({ detail });
    bed = createSeabed({ applySet: shell.applySet, detail, pixelRatio: shell.renderer.getPixelRatio() });
    bed.group.add(around.below);
    for (const g of [around.group, bed.group]) g.traverse((o) => { if (o.isMesh) applyWorldFx(o.material); });
    bed.group.visible = false;
  }
  async function load() {
    const mine = ++run;
    try {
      if (!sea) {
        await tracker.run('build-marine', async () => build());
        sea.group.visible = around.group.visible = false;
        surface.add(sea.group, around.group, bed.group);
        shell.refreshTime();
      }
      if (!shown) {
        await tracker.run('compile-marine', async () => { await compile(sea.group); await compile(around.group); });
        await tracker.run('first-picture', () => reveal([sea.group, around.group], true));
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
    if (!extras) {
      extras = true;
      const optional = (p) => p.catch((e) => { extras = false; diag.optionalErrors = [...(diag.optionalErrors || []), String((e && e.message) || e)].slice(-8); });
      await Promise.all([optional(shell.loadSky(files).then(() => { if (mine === run) sea.setSky(sky.uniforms.map.value); })), ...['diff', 'nor', 'arm'].map((k) => optional(files.picture('ground_' + k)))]);
      if (mine !== run) return false;
      await compile(bed.group); // so that the first dive does not wait for the graphics card
    }
    if (mine !== run) return false;
    tracker.mark('complete', performance.now());
    diag.assets = 'ready';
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
    fxUniforms.fxSea.value.y = on ? 1 : 0;
    if (!on) { sky.mesh.visible = true; scene.background = null; }
    shell.director.setPlace(on ? UNDERWATER_PLACE : OFFSHORE_PLACE);
    shell.refreshTime();
    shell.director.overview(0);
    shell.redrawShadows();
    return true;
  }

  return {
    get place() { return diving ? UNDERWATER_PLACE : OFFSHORE_PLACE; }, surfaces: ['ground'],
    load, applyTime, dive,
    get diving() { return diving; }, get marks() { return diving ? around.marks : []; },
    after(view, dt, clock) {
      if (shell.underground) return;
      sea.update(clock);
      around.update(clock);
      if (diving) { bed.update(clock); tintWater(); sea.applyWater(water); }
    },
    stage(name) { if (name !== 'surface' && diving) dive(false); },
    dispose() { run += 1; if (diving) { diving = false; sky.mesh.visible = true; scene.background = null; } },
    nav: null,
  };
}
