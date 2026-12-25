// What lies under the lower deck (level 2): the module from outside, what hangs on it, the small platform with the valve.
// Data for place/, heights count from the floor of each place, metres from the middle of the platform. Fiction, Class C shapes.
import { DECKS as ABOVE, PUDDLES as WET } from '../incident/deck.js';

/** Nothing of the platform is cut away for this level. */
export const CUTS = [];
/** Outside. The lower deck is that of the first level: the same night, two hours later. */
export const DECKS = [
  ...ABOVE.filter((d) => d.id === 'lower' || d.id === 'jetty'),
  { id: 'hatchway', y: 0.0, fill: (put) => {
    put('cone', 21.5, -1.2, 0); put('cone', 19.4, -3.1, 0); put('worklamp', 21.7, -3.2, 3.3, {}); put('toolbox', 21.55, -2.2, 1.2, {}); put('lifebuoy', 22.9, -0.4, 3, { free: true }, 1.2); put('rope', 19.2, -1.3, 0, { free: true });
    // the stairs up are blocked: whoever did it did not want to meet anybody on them
    put('drums', 13.62, 14.72, 0, { n: 2, seed: 5, colors: [0x7a4a2c, 0x35604c] }); put('tape', 13.62, 14.35, 0, { w: 1.5, free: true }, 1.05);
  } },
  { id: 'under', y: -4.4, fill: (put) => {
    put('shell', 12.0, 0, 0, { free: true }); put('hatchdoor', 12.0, -8.46, 2, { free: true }); put('hatchdoor', 12.0, 8.46, 0, { free: true });
    put('hoodphone', 10.9, -8.5, 2, { free: true }, 1.15); put('hoodphone', 13.15, 8.5, 0, { free: true }, 1.15); put('beacon', 13.3, -8.5, 2, { free: true }, 2.2); put('beacon', 10.8, 8.5, 0, { free: true }, 2.2);
    put('louver', 17.2, -6.4, 1, { w: 1.8, h: 1.2, free: true }, 1.0); put('louver', 17.2, 6.2, 1, { w: 1.4, h: 1.0, free: true }, 1.0);
    // pipes along the wall towards the valve and out to the leg
    put('tubes', 0, 0, 0, { free: true, list: [[[[17.32, 0.5, -8.0], [17.32, 0.5, 8.9], [14.0, 0.5, 9.2], [14.0, -0.6, 9.2], [14.0, -5.5, 11.9]], 0.05, 0x8f6b3a, 'paint'], [[[17.36, 0.75, -8.0], [17.36, 0.75, 8.2]], 0.04, 0x5c7f93, 'paint'], [[[17.42, 2.1, -8.2], [17.42, 2.1, 8.3]], 0.06, 0x3f6f8a, 'paint']] });
    put('firebox', 18.35, -10.75, 0); put('jacket', 16.9, 10.75, 0.5, { color: 0x35506b, seed: 7, free: true }); put('togo', 17.2, 10.7, 0, { n: 1, free: true }); put('rope', 11.0, 10.6, 0, { r: 0.26, free: true }); put('bucket', 10.4, -10.6, 0, {});
  } },
  { id: 'valve', y: -10.0, fill: (put) => {
    put('valve', 13.9, 12.55, 2, { r: 0.05, h: 1.25, pipe: 0.08, color: 0x8f6b3a }); put('tubes', 0, 0, 0, { free: true, list: [[[[13.9, 1.2, 12.55], [13.9, 1.6, 12.4], [14.0, 2.2, 11.9]], 0.05, 0x8f6b3a, 'paint'], [[[13.9, 0.05, 12.55], [13.9, -0.3, 12.55], [12.2, -0.3, 13.4], [9.0, -0.3, 13.4]], 0.08, 0x8f6b3a, 'paint']] });
    put('board', 16.5, 12.0, 3, { w: 0.16, h: 0.22, color: 0xd0a32c, free: true }, 0.95); put('lifebuoy', 16.5, 12.75, 3, { free: true }, 0.9); put('mug', 15.9, 12.9, 0, { free: true });
  } },
];
export const PUDDLES = WET.filter(([deck]) => deck === 'lower' || deck === 'jetty').concat([['hatchway', 20.6, -0.4, 1.3, 0.7], ['hatchway', 18.7, 1.4, 1.0, 0.8]]);
/** Lit signs outside: [place, x, y, z, width, side it looks to]. */
export const SIGNS = [['module', 12.0, -1.86, -8.58, 1.7, 'z-'], ['module', 12.0, -1.86, 8.58, 1.7, 'z+']];
/** Rooms on deck: none here has a light of its own. */
export const DECK_ROOMS = [], DECK_LAMPS = { rooms: [], emergency: [] };
