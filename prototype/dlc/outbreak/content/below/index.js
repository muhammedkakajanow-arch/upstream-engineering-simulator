// The machinery module under the lower deck: everything that belongs to the second chapter. A pack like content/incident/index.js,
// fetched only when somebody plays here.
import { layered } from '../../engine/rules.js';
import { EPISODE } from './episode.js';
import LOOKS from '../incident/looks.json';
import * as SOUND from './sound.js';
import enEp from '../../locales/en/incident.json';
import ruEp from '../../locales/ru/incident.json';
import enBelow from '../../locales/en/below.json';
import ruBelow from '../../locales/ru/below.json';

export * from './deck.js';
export * from './papers.js';
export { HALLS, LAMPS, LATER, ROOMS } from './place.js';
export { LOOKS, SOUND };
export const EPISODES = { below: EPISODE };
export const TEXTS = { en: { below: layered(enEp, enBelow) }, ru: { below: layered(ruEp, ruBelow) } };
export const LIGHT = 'lightBelow', AIR = 'airBelow';
/** The window that glows although the power is gone: the shift has lanterns. */
export const LANTERN = 'duty';
export const PLATES = [['exit', [12.0, 2.38, -8.33], 0.9, 0.115, 'z+', true], ['exit', [12.0, 2.38, 8.33], 0.9, 0.115, 'z-', true], ['exit', [12.0, 2.38, 4.535], 0.9, 0.115, 'z-', true]];
const F = EPISODE.plan.floor.y;
export const ITEMS = [
  { id: 'wheel', look: 'wheel', zone: 'quarters', at: [7.42, F + 0.9, 2.55], turn: [0, 0.4, 0], when: ['!item:wheel', '!lies:wheel', '!fuel'] },
  { id: 'battery1', look: 'battery', zone: 'quarters', at: [13.25, F + 0.52, -4.6], when: '!done:s-battery1' }, { id: 'battery2', look: 'battery', zone: 'quarters', at: [16.45, F + 1.14, 5.15], when: '!done:s-battery2' },
];
