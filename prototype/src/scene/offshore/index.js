// The offshore world for ../shell.js (ROADMAP Stage 1g). Fetched only when the learner chooses
// OFFSHORE. 1g.1 brings the way in and out and an open sea; the marine surroundings (1g.2), the
// jack-up rig (1g.3), the production platform (1g.4), the supply vessel and the cranes (1g.5) follow.
// ILLUSTRATIVE (Class C) scenery.
//
// Coordinates: metres, y up, y = 0 is the main deck of the jack-up rig, so that heights, light maps,
// dirt and the walking grid work as on land; the sea lies SEA_LEVEL below it.
import { createSea } from './sea.js';

export const SEA_LEVEL = -20;

export const OFFSHORE_PLACE = {
  overview: { pos: [92, 34, 118], target: [0, -6, 0] }, portrait: { pos: [96, 52, 150], target: [0, -8, 0] },
  startWalk: { x: 0, y: 0, z: 0, yaw: 0 },
  reach: { minX: -160, maxX: 160, minZ: -160, maxZ: 160, minY: SEA_LEVEL, maxY: 60 }, floor: SEA_LEVEL, far: 420,
  shadow: { half: 70, x: 0, y: 0, z: 0 },
  heightAt: () => SEA_LEVEL + 0.6,
};

export function createOffshoreWorld(shell, { files, tracker }) {
  const { diag, surface, compile, reveal, tier } = shell;
  let sea = null, run = 0, shown = false, sky = false;

  async function load() {
    const mine = ++run;
    try {
      if (!sea) {
        await tracker.run('build-marine', async () => { sea = createSea({ level: SEA_LEVEL, detail: tier.scenery }); });
        sea.group.visible = false;
        surface.add(sea.group);
        shell.refreshTime();
      }
      if (!shown) {
        await tracker.run('compile-marine', () => compile(sea.group));
        await tracker.run('first-picture', () => reveal([sea.group], true));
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
    if (!sky) await shell.loadSky(files).then(() => { sky = true; }).catch((e) => { diag.optionalErrors = [...(diag.optionalErrors || []), String((e && e.message) || e)].slice(-8); });
    tracker.mark('complete', performance.now());
    diag.assets = 'ready';
    return true;
  }

  return {
    place: OFFSHORE_PLACE, surfaces: [],
    load,
    after(view, dt, clock) { if (!shell.underground) sea.update(clock); },
    applyTime(s) { if (sea) sea.applyTime(s); },
    dispose() { run += 1; },
    nav: null,
  };
}
