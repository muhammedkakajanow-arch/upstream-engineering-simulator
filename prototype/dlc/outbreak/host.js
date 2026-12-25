// The only file of the game that imports files of the simulator. When the simulator changes, this is
// where the game is adapted (docs/SYNC.md); test/boundaries.test.js keeps it that way.
export { createLoadTracker } from '../../src/core/loadTracker.js';
export { decodeNavGrid, floorAt } from '../../src/nav/navGrid.js';
export { limbs, makeLadder, startClimb } from '../../src/nav/climb.js';
// the world: the platform, its people and the sea, as the simulator builds them
export { createPlatform } from '../../src/scene/offshore/platform.js';
export { createSea } from '../../src/scene/offshore/sea.js';
export { createCrew } from '../../src/scene/crew.js';
export { PLATFORM_AT, PLATFORM_AREA, PLATFORM_POSTS, SEA_LEVEL } from '../../src/scene/offshore/layout.js';
export { applyWorldFx, clearPools, createPoolTexture, fxUniforms, setSea } from '../../src/scene/worldFx.js';
import { planOf } from '../../src/core/loadPlan.js';

const plan = planOf('offshore');
const size = (f) => plan.tasks.find((t) => t.id === f).bytes;
/** Files of the simulator that the game needs before the first picture and those that may come later. */
export const FILES = {
  kits: ['offshore/offshore_kit.glb', 'models/detail_kit.glb', 'models/crew.glb'],
  platform: plan.filesOf('platform'),
  later: ['env/sky_1k.hdr', ...plan.filesOf('textures').filter((f) => /\/(paint|floor|grating)_/.test(f))],
  figure: 'models/crew_hero.glb',
};
export const tasksOf = (stage, files) => files.map((f) => ({ id: f, stage, bytes: size(f) }));
