// The third chapter: the place of the first one an hour before dawn, with the roof, the mast and the muster area. A pack like
// content/incident/index.js, fetched only when somebody plays here; rooms and light are those of the first chapter.
import { layered } from '../../engine/rules.js';
import { ITEMS as THERE } from '../incident/index.js';
import { EPISODE } from './episode.js';
import LOOKS from '../incident/looks.json';
import * as SOUND from './sound.js';

export { CUTS, DECKS, DECK_LAMPS, DECK_ROOMS, PUDDLES, SIGNS } from './deck.js';
export * from '../incident/papers.js';
export { HALLS, LAMPS, LATER, ROOMS } from '../incident/place.js';
export { AIR, BLANKET, BOARD, LANTERN, LIGHT, PLATES } from '../incident/index.js';
export { LOOKS, SOUND };
export const EPISODES = { signal: EPISODE };
export const WORDS = ['incident', 'signal'];
export const words = ({ incident, signal }) => ({ signal: layered(incident, signal) });
export const ITEMS = THERE.filter((i) => i.id.startsWith('battery'));
