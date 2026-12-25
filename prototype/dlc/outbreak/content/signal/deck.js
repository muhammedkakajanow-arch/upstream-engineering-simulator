// What lies around outside in the third chapter: the platform of the first one, and what it needs on the roof, on the mast
// and where people gather. Data only, in the form of content/incident/deck.js. ILLUSTRATIVE (Class C), fiction.
import { DECKS as BEFORE, PUDDLES as WET, SIGNS as LIT } from '../incident/deck.js';

const ORANGE = 0xc4622d, GREY = 0x8f9a9c;
/** Height of the platform beside the mast. */
export const MAST = 26.5;
export const DECKS = [
  ...BEFORE,
  { id: 'roof', y: 19.4, fill: (put) => {
    // two people have spent the night beside the dome
    put('mat', 17.05, -8.5, 1, { w: 1.7, d: 0.7, color: 0x5f7080 }); put('togo', 16.6, -7.3, 0.3, { n: 2, free: true }); put('book', 17.55, -8.95, 0.5, { color: 0xb8481c, free: true }, 0.02); put('mug', 17.4, -7.0, 0, { free: true }); put('jacket', 16.75, -8.1, 1, { color: ORANGE, seed: 3, free: true });
    put('toolbox', 17.55, 8.75, 0.3, {}); put('cone', 15.35, 8.2, 0);
    put('tubes', 0, 0, 0, { free: true, list: [[[[15.76, 0.0, 9.4], [15.76, 7.9, 9.4]], 0.022, 0x24292c, 'paint'], [[[15.76, 0.03, 9.4], [15.3, 0.03, 7.4], [15.3, 0.03, 2.6]], 0.022, 0x24292c, 'paint']] });
  } },
  { id: 'mast', y: MAST, fill: (put) => {
    put('junction', 15.75, 9.86, 1, { w: 0.42, h: 0.55, up: 0.5, lamp: 'off', free: true }, 0.95); put('phone', 15.93, 10.42, 1, { free: true }, 1.1); put('board', 17.37, 10.35, 3, { w: 0.22, h: 0.3, color: 0xe6e2d5, free: true }, 0.9); put('worklamp', 17.1, 10.7, 3.6, { free: true });
    // brackets to the pole, and the feeder that hangs loose
    put('tubes', 0, 0, 0, { free: true, list: [[[[15.6, -0.1, 9.4], [15.9, -0.1, 9.4]], 0.045, GREY, 'paint'], [[[15.6, -1.5, 9.4], [17.3, -0.12, 9.4]], 0.035, GREY, 'paint'], [[[15.6, -1.5, 9.4], [16.6, -0.12, 10.9]], 0.035, GREY, 'paint'], [[[15.7, 1.7, 9.5], [15.84, 1.55, 9.7], [15.95, 1.1, 9.62], [15.98, 0.75, 9.72]], 0.018, 0x24292c, 'paint'], [[[15.98, 0.76, 9.72], [15.985, 0.68, 9.722]], 0.028, 0xb08c4a, 'steel']] });
  } },
  { id: 'wall', y: 14.0, fill: (put) => { put('hoodphone', 14.39, -12.55, 3, { free: true }, 1.15); } },
  { id: 'muster', y: 0.0, fill: (put) => {
    put('table', 20.4, 4.3, 0, { w: 1.4, d: 0.7 }); put('radio', 20.15, 4.3, 2, { w: 0.4, free: true }, 0.75); put('lantern', 20.9, 4.2, 0, { free: true }, 0.75); put('mugs', 20.65, 4.45, 0, { n: 3, free: true }, 0.75);
    put('drums', 25.9, 6.3, 0, { n: 2, seed: 9, colors: [0x35604c, 0x7a4a2c] }); put('crate', 24.2, 8.0, 0.2, { color: 0x3b5f86 }); put('duffel', 23.6, 5.6, 0.6, { color: 0x35506b }); put('duffel', 22.9, 8.8, 1.2, { color: 0x6d4b35 }); put('bag', 19.0, 7.6, 0, { color: 0xb8921c, seed: 4 });
    put('jacket', 24.2, 8.0, 1, { color: ORANGE, seed: 5, free: true }, 0.3); put('worklamp', 19.0, 4.6, 0.8, {}); put('tape', 21.4, 13.0, 0, { w: 2.2, free: true }, 1.0);
  } },
];
export const PUDDLES = [...WET, ['roof', 18.2, -2.4, 0.5, 1.4], ['roof', 17.8, 3.2, 0.6, 1.2], ['muster', 21.8, 7.6, 1.5, 0.9], ['muster', 24.0, 10.2, 0.8, 0.6]];
export const SIGNS = [...LIT, ['muster', 19.6, 2.5, 3.2, 1.7, 'z+']];
export { CUTS, DECK_LAMPS, DECK_ROOMS } from '../incident/deck.js';
