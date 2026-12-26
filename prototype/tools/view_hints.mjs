// Finds from where each place at sea is seen best (ROADMAP 1g.6a) and writes src/nav/offshoreViews.json:
// az, el: direction of the camera, max: the farthest place from which nothing stands in between (m).
// Lines of sight are tried against the committed models. Run after a change of a place or of a model:
//     npx vite-node tools/view_hints.mjs [id of one place]
// test/offshorePlaces.test.js fails when a view no longer shows its place.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { collectJackup, collectPlatform, collectWellhead, readGlbTriangles, OFFSHORE } from './build_nav.mjs';
import { createRayScene, seen, surfacePoints } from './ray_scene.mjs';
import { PLATFORM_HOTSPOTS, RIG_HOTSPOTS } from '../src/learn/offshoreCatalogue.js';
import { PLATFORM_AT, SEABED, SEA_LEVEL, VESSEL_AT } from '../src/scene/offshore/layout.js';
import { frameBox } from '../src/nav/picking.js';

export const VIEWS = fileURLToPath(new URL('../src/nav/offshoreViews.json', import.meta.url));
/** Visible angles of the free part of the screen beside or above a card: phone upright, desktop. */
export const SCREENS = [{ vfov: 0.56, hfov: 0.52 }, { vfov: 0.72, hfov: 0.92 }];

const moved = (tris, [x, y, z]) => tris.map((v, i) => v + [x, y, z][i % 3]);
export function stationTriangles(station) {
  const parts = station === 'rig' ? [collectJackup(), collectWellhead()]
    : [moved(collectPlatform(), PLATFORM_AT), ...readGlbTriangles(OFFSHORE + 'vessel_main.glb').map((m) => moved(m.tris, VESSEL_AT))];
  const all = new Float32Array(parts.reduce((s, p) => s + p.length, 0));
  let o = 0;
  for (const p of parts) { all.set(p, o); o += p.length; }
  return all;
}
export const LISTS = { rig: RIG_HOTSPOTS, platform: PLATFORM_HOTSPOTS };
export const lowOf = (item) => (item.wet ? SEABED + 0.5 : SEA_LEVEL);
/** The camera of one screen for a place with a hint, as explore.js asks for it. */
export const poseOf = (item, hint, screen) => frameBox(item.bounds, { ...screen, hint, low: lowOf(item) });
/** Is there room for the camera: nothing nearer than half a metre around it? */
const roomy = (scene, [x, y, z]) => [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].every((d) => !scene.blocked(x, y, z, ...d, 0.5, 0));

export function findViews(station, only = null) {
  const tris = stationTriangles(station), scene = createRayScene(tris), out = {};
  for (const item of LISTS[station]) {
    if (only && item.id !== only) continue;
    const points = surfacePoints(tris, item.bounds, 160);
    if (!points.length) { console.log(item.id, 'NOTHING IN THE BOX'); continue; }
    let best = null;
    for (const max of item.wet ? [40, 30, 22] : [0, 60, 40, 28, 20, 14, 10, 7]) { // farther away the water hides everything
      for (const el of item.wet ? [-0.12, 0.05, 0.2, 0.4] : [0.06, 0.14, 0.24, 0.36, 0.5, 0.7]) for (let k = 0; k < 24; k++) {
        const az = (k * Math.PI) / 12, hint = { az: Number(az.toFixed(2)), el, ...(max ? { max } : {}) };
        const poses = SCREENS.map((s) => poseOf(item, hint, s));
        if (max && poses.every((p) => p.dist < max)) continue; // the same as without a limit
        if (item.wet && poses.some((p) => p.pos[1] > SEA_LEVEL - 3)) continue;
        if (!poses.every((p) => roomy(scene, p.pos))) continue;
        const part = Math.min(...poses.map((p) => seen(scene, points, p.pos)));
        // the whole thing in the picture is worth more than a part of it seen from nearby
        const cut = max ? Math.min(1, max / Math.min(...SCREENS.map((s) => poseOf(item, { az, el }, s).dist))) : 1;
        const value = part * (0.45 + 0.55 * cut) * (1 - 0.75 * Math.max(0, el - 0.3) - 0.3 * Math.max(0, 0.2 - el)); // from a natural height
        if (!best || value > best.value) best = { value, part, hint };
      }
    }
    out[item.id] = best.hint;
    console.log(item.id.padEnd(24), 'seen', best.part.toFixed(2), JSON.stringify(best.hint));
  }
  return out;
}

if (!process.env.VITEST) {
  const only = process.argv.find((a) => a.startsWith('hs-')) || null;
  const views = { ...(only ? JSON.parse(readFileSync(VIEWS, 'utf8')) : {}), ...findViews('rig', only), ...findViews('platform', only) };
  writeFileSync(VIEWS, '{\n' + Object.entries(views).map(([id, h]) => ` "${id}": ${JSON.stringify(h)}`).join(',\n') + '\n}\n');
}
