// The quarters and the control room: everything that belongs to the first chapter and to Survival, which is played in the
// same place. A place is a pack like this one (content/levels.js); world/ builds it, index.js of the game chooses it.
import { layered } from '../../engine/rules.js';
import { EPISODE } from './episode1.js';
import { SURVIVAL } from './survival.js';
import LOOKS from './looks.json';
import * as SOUND from './sound.js';
import enEp from '../../locales/en/incident.json';
import ruEp from '../../locales/ru/incident.json';
import enSv from '../../locales/en/survival.json';
import ruSv from '../../locales/ru/survival.json';

export * from './deck.js';
export * from './papers.js';
export { HALLS, LAMPS, LATER, ROOMS } from './place.js';
export { LOOKS, SOUND };
/** The ways this place is played. */
export const EPISODES = { investigation: EPISODE, survival: SURVIVAL };
export const TEXTS = { en: { investigation: enEp, survival: layered(enEp, enSv) }, ru: { investigation: ruEp, survival: layered(ruEp, ruSv) } };
/** Names of its light files in host.js. */
export const LIGHT = 'light', AIR = 'air';
/** The room whose window glows although the power is gone. */
export const LANTERN = 'medical';
/** Signs besides those at the doors: [word, at [x, height above the floor, z], width, height, side it looks to, does it shine]. */
export const PLATES = [
  ['cabinet', [20.7, 1.72, -12.27], 0.8, 0.1, 'z+'], ['left', [21.715, 1.72, 0], 2.2, 0.275, 'x-'], ['right', [21.715, 1.42, 0], 2.2, 0.275, 'x-'],
  ['exit', [14.695, 2.26, 0], 0.9, 0.115, 'x+', true], ['fire', [20.7, 2.26, 12.625], 1.0, 0.125, 'z-', true],
];
/** The board with the tags in the control room. */
export const BOARD = [7.03, 8.55, -7.6];
/** Who lies under a blanket and where. */
export const BLANKET = { who: 'kool', x: [24.735, 26.12], z: [-12.58, -11.6], y: 7.5 };
/** Things that can be taken: see createItems (world/props.js). */
export const ITEMS = [
  { id: 'part', look: 'part', zone: 'quarters', at: [15.1, 8.012, 10.85], turn: [0, 1.75, 0], when: ['!item:part', '!lies:part', '!dark'] },
  { id: 'battery1', look: 'battery', zone: 'quarters', at: [26.35, 8.0, 0.5], when: '!done:s-battery1' }, { id: 'battery2', look: 'battery', zone: 'quarters', at: [15.1, 8.0, -12.05], when: '!done:s-battery2' },
  { id: 'tag23', look: 'tag', zone: 'quarters', at: [25.135, 7.265, 11.48], turn: [0.25, 0, 1.4], when: ['note:bunks', '!item:tag23'] }, // it sticks out of a boot
];
