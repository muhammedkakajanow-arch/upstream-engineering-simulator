// The only file of the game that imports files of the simulator. When the simulator changes, this is
// where the game is adapted (docs/SYNC.md); test/boundaries.test.js keeps it that way.
import { fetchAsset } from '../../src/core/fetchAsset.js';
export { createLoadTracker } from '../../src/core/loadTracker.js';
export { decodeNavGrid, floorAt } from '../../src/nav/navGrid.js';
export { limbs, makeLadder, startClimb } from '../../src/nav/climb.js';
// the world: the platform, its people and the sea, as the simulator builds them
export { createPlatform } from '../../src/scene/offshore/platform.js';
export { createSea } from '../../src/scene/offshore/sea.js';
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
};
/** The game's own files: the people (tools/people/build.py) and the light of the rooms (tools/place; of: the places they belong to) and the texts of the chapters (tools/words). Only the edition with the game has them. */
export const OWN = {
  buffer: { id: 'people.bin', packed: true, bytes: 302586, url: new URL('./assets/people.bin', import.meta.url).href },
  colour: { id: 'people_colour.webp', bytes: 82232, url: new URL('./assets/people_colour.webp', import.meta.url).href },
  relief: { id: 'people_relief.webp', bytes: 61070, url: new URL('./assets/people_relief.webp', import.meta.url).href },
  masks: { id: 'people_masks.webp', bytes: 100694, url: new URL('./assets/people_masks.webp', import.meta.url).href },
  light: { of: ['incident', 'signal'], id: 'place_light.webp', bytes: 188946, url: new URL('./assets/place_light.webp', import.meta.url).href },
  air: { of: ['incident', 'signal'], id: 'place_air.bin', packed: true, bytes: 77893, url: new URL('./assets/place_air.bin', import.meta.url).href },
  lightBelow: { of: 'below', id: 'below_light.webp', bytes: 104440, url: new URL('./assets/below_light.webp', import.meta.url).href },
  airBelow: { of: 'below', id: 'below_air.bin', packed: true, bytes: 36070, url: new URL('./assets/below_air.bin', import.meta.url).href },
  incident: { words: true, id: 'words_incident.bin', packed: true, bytes: 23844, url: new URL('./assets/words_incident.bin', import.meta.url).href },
  survival: { words: true, id: 'words_survival.bin', packed: true, bytes: 6958, url: new URL('./assets/words_survival.bin', import.meta.url).href },
  below: { words: true, id: 'words_below.bin', packed: true, bytes: 17284, url: new URL('./assets/words_below.bin', import.meta.url).href },
  signal: { words: true, id: 'words_signal.bin', packed: true, bytes: 20586, url: new URL('./assets/words_signal.bin', import.meta.url).href },
};
export const tasksOf = (stage, files) => files.map((f) => ({ id: f, stage, bytes: size(f) }));
/** pack: the place that is loaded; the light of the others stays where it is. */
export const ownTasks = (stage, pack) => Object.values(OWN).filter((f) => !f.words && (!f.of || [].concat(f.of).includes(pack))).map(({ id, bytes }) => ({ id, stage, bytes }));
/** Fetches one of them with the watchdog and the retries of the simulator. */
export const fetchOwn = (key, tracker) => tracker.run(OWN[key].id, async (onBytes, onRetry) => { const b = await fetchAsset(OWN[key].url, { onBytes, onRetry }); return OWN[key].packed ? unpack(b) : b; });
/** The data files are kept small with zlib; every browser the simulator is built for can open that by itself (Chrome 80 and later). */
export const unpack = (buffer) => new Response(new Blob([buffer]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer();
/** The texts of a chapter in all languages: { en: { … }, ru: { … } }. They come with its pack, before there is anything to show a progress of. */
export const fetchWords = async (key) => JSON.parse(await new Response(await unpack(await fetchAsset(OWN[key].url))).text());
