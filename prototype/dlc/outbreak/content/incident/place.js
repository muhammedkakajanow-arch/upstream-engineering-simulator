// The rooms of the quarters as a real place (ROADMAP D3.3): surfaces, furniture, traces of six days without a line.
// Data for place/; the walking grid is made of content/incident/rooms.js, so what stands on the floor here has its
// box there. Metres, from the middle of the platform; heights count from the floor. Fiction, Class C shapes.
import { DECK_LAMPS, DECK_ROOMS } from './deck.js';
import { FLOOR } from './rooms.js';

const VINYL = [0x7a8a8c, 'vinyl'], WALL = [0xc9ccc2, 'paint'], CABIN = { floor: [0x8d7a63, 'vinyl'], wall: [0xcfcbbb, 'paint'], ceiling: 0xcfd0c8, foot: 0x4a3d30 };
const HALL = { floor: VINYL, wall: WALL, dado: [0x5f8088, 'paint', 1.0], ceiling: 0xc4c8c2 };
const room = (id, x, z, style, fill, more = {}) => ({ id, zone: 'quarters', x, z, style, fill, ...more });

/** Rooms that are one space for the eye; the lamps there are a kind of their own. The first one is where one is when in doubt. */
export const HALLS = ['corridor', 'lobby'];
/** Ceiling lamps: [x, z], along z; those with their own supply: [x, z, wall side they hang on]. */
export const LAMPS = {
  hall: [[20.7, -10.6], [20.7, -6.4], [20.7, -2.2], [20.7, 2.2], [20.7, 6.4], [20.7, 10.6], [16.6, 0]],
  rooms: [[17.1, -9.4, 1.9], [17.1, -3.7, 1.5], [17.1, 3.2, 1.1], [17.1, 6.8, 1.1], [17.1, 10.5, 1.8], [24.3, -9.6, 1.7], [24.3, -3.3, 1.7], [24.3, 2.9, 1.7], [24.3, 9.3, 1.7], ...DECK_LAMPS.rooms], // the third number: how strong
  emergency: [[14.75, 0.95, 'x-'], [21.45, 12.6, 'z+'], [19.85, -12.6, 'z-'], ...DECK_LAMPS.emergency],
};

/** put(kind, x, z, turn, options, height above the floor, tilt, mirrored) */
const lamp = (put, x, z, along = 1) => put('lamp', x, z, along, {}, FLOOR.height);
const ceiling = (put, list) => { for (const [kind, x, z] of list) put(kind, x, z, 0, {}, FLOOR.height); };

export const ROOMS = [
  room('lobby', [14.62, 19.6], [-1.4, 1.4], HALL, (put) => {
    lamp(put, 16.6, 0); ceiling(put, [['vent', 18.3, 0], ['sprinkler', 15.5, 0.5], ['detector', 17.6, -0.5], ['dome', 19.2, 0.9]]);
    put('mat', 15.55, 0, 1, { w: 1.5, d: 1.3 });
    put('bench', 16.1, -1.13, 0, { w: 1.4, d: 0.33 }); put('boots', 16.05, -1.14, 0, { n: 3, gap: 0.4, seed: 3 });
    put('shelfboard', 16.1, -1.34, 0, { w: 1.5 }, 1.7); put('rail', 16.1, -1.24, 0, { w: 1.5, clothes: 1, seed: 6 }, 1.62); put('helmet', 15.6, -1.2, 0, { color: 0xd8d5ca }, 1.74); put('helmet', 16.02, -1.2, 0, { color: 0xc9a63a }, 1.74); put('helmet', 16.62, -1.2, 0, { color: 0xd8d5ca }, 1.74);
    put('extinguisher', 14.9, 1.23, 2); put('hose', 18.55, 1.28, 2, {}, 0.75);
    put('stretcher', 18.2, -1.3, 0, {}, 0.55); put('duffel', 17.3, -1.12, 0, { color: 0x35506b }); put('sanitizer', 19.2, -1.34, 0, {}, 1.05); put('speaker', 14.68, 1.0, 1, {}, 2.1);
   
  }, { open: 'x+' }),

  room('corridor', [19.6, 21.8], [-12.7, 12.7], HALL, (put) => {
    for (const z of [-10.6, -6.4, -2.2, 2.2, 6.4, 10.6]) lamp(put, 20.7, z);
    ceiling(put, [['sprinkler', 20.7, -8.5], ['sprinkler', 20.7, -4.3], ['sprinkler', 20.7, 4.3], ['sprinkler', 20.7, 8.5], ['detector', 20.95, -0.2], ['detector', 20.95, 7.9], ['dome', 20.5, 11.9], ['dome', 20.5, -11.4]]);
    put('run', 19.66, 0, 1, { w: 25.2, seed: 3, valve: 3.2 }, 2.3); put('run', 21.74, 0, 3, { w: 25.2, tray: false, pipes: [[0.05, 0.045, 0xa03428], [0.05, 0.025, 0x6f8f9c]] }, 2.34);
    put('cabinet', 20.7, -12.475, 0, { w: 1.1, d: 0.35 });
    // handrails between the doors: long enough to hold on to when the ship of a building shakes
    for (const [x, turn, list] of [[19.66, 1, [[-10.2, -8.0], [-6.6, -5.6], [-3.0, -1.5], [1.5, 3.9], [7.4, 9.9], [11.4, 12.5]]], [21.74, 3, [[-12.4, -9.95], [-8.45, -5.35], [-3.85, -1.3], [1.3, 1.85], [3.35, 4.9], [6.3, 8.15], [9.65, 12.5]]]]) for (const [a, b] of list) put('handrail', x, (a + b) / 2, turn, { w: b - a - 0.12 }, 0.95);
    put('hose', 21.66, 5.6, 3, {}, 0.7); put('extinguisher', 19.76, -5.5, 1); put('extinguisher', 21.64, 12.45, 3);
    put('sanitizer', 19.66, -2.85, 1, {}, 1.1); put('phone', 21.74, -3.2, 3, {}, 1.25); put('speaker', 21.74, -10.6, 3, {}, 2.02); put('speaker', 21.74, 7.3, 3, {}, 2.02);
    // at the door of the sick bay: rubbish that nobody takes away, a box of masks, a tray
    put('bag', 19.88, -1.75, 1, { seed: 2, r: 0.19 }); put('bag', 19.87, -2.25, 0, { color: 0xb8921c, seed: 5, h: 0.48, r: 0.18 }); put('tray', 19.98, -4.62, 1, { eaten: true });
    put('trolley', 19.87, 4.85, 1, { w: 0.8, d: 0.36 }); put('tray', 19.87, 4.66, 0, { eaten: true }, 0.86); put('plates', 19.86, 5.08, 0, { n: 7 }, 0.86); put('tray', 19.87, 4.85, 1, { plate: false }, 0.28); put('mug', 19.8, 5.12, 0, { color: 0x7d3b30 }, 0.28);
    put('tray', 22.0 - 0.45, -8.4, 3, { color: 0x7a8387 }); // the food at the door of cabin 01
  }, { gaps: [['x-', -1.34, 1.34]] }),

  room('medical', [14.62, 19.6], [-6.0, -1.4], { floor: [0x9fb0a8, 'vinyl'], wall: [0xd4d8d0, 'paint'], dado: [0xa9c4bb, 'tile', 1.2], ceiling: 0xd2d5cf, foot: 0x5f716c }, (put) => {
    lamp(put, 17.1, -3.7); ceiling(put, [['vent', 15.6, -3.7], ['detector', 18.4, -3.2]]);
    put('bed', 15.78, -2.05, 0, { seed: 1 }); put('bed', 15.78, -5.35, 0, { seed: 2 }); put('drip', 15.0, -2.8, 0); put('drip', 15.0, -4.55, 0, {}, 0, null, true);
    put('screen', 16.0, -3.4, 0, { w: 1.9 }); put('medicine', 18.2, -1.68, 2, { w: 1.1, d: 0.4 }); put('trolley', 17.3, -5.6, 0, { w: 0.7, d: 0.45 }); put('bottle', 17.1, -5.6, 0, { h: 0.16, r: 0.03, color: 0x8a5a22 }, 0.86); put('carton', 17.42, -5.6, 0, { w: 0.24, d: 0.18, h: 0.1, open: true }, 0.86);
    put('sink', 19.33, -5.3, 3); put('lantern', 17.5, -2.9, 0); put('bag', 18.9, -2.1, 0, { color: 0xb8921c, seed: 4 });
  }),

  room('drying', [14.62, 19.6], [-12.7, -6.0], { floor: [0x86898a, 'tile'], wall: [0xbfc4be, 'paint'], dado: [0xaab7b6, 'tile', 1.35], ceiling: 0xb9beb9 }, (put) => {
    lamp(put, 17.1, -9.4); ceiling(put, [['vent', 17.1, -7.4], ['vent', 17.1, -11.3], ['sprinkler', 18.4, -9.4]]);
    put('lockers', 17.3, -12.35, 0, { w: 2.0, d: 0.5, n: 4, ajar: 3 });
    put('dryer', 15.05, -9.2, 1); put('washer', 15.02, -8.18, 1); put('rail', 17.0, -6.2, 2, { w: 2.0, clothes: 5, seed: 2 }, 1.8); put('boots', 17.0, -6.3, 2, { n: 6, gap: 0.33, seed: 5 });
    put('shelf', 15.075, -12.15, 1, { w: 0.9, d: 0.7, h: 1.0, levels: 2, fill: 'linen', seed: 2 }); put('helmet', 14.95, -12.4, 1, {}, 1.0);
    put('bench', 19.34, -9.1, 3, { w: 1.7, d: 0.33 }); put('towel', 19.54, -9.6, 3, { color: 0xb9ad96 }, 1.6); put('towel', 19.54, -9.05, 3, { color: 0x7d97a0, seed: 3 }, 1.6); put('pair', 19.35, -8.55, 3, {}); put('duffel', 19.3, -9.55, 3, { color: 0x4d5b3c }, 0.45);
    put('crate', 15.1, -11.0, 1, { color: 0x7a8387, h: 0.34 }); put('extinguisher', 19.44, -6.5, 3);
    put('tubes', 0, 0, 0, { list: [[[[14.95, 1.5, -9.2], [14.95, 2.5, -9.2]], 0.075, 0xb4bbbb, 'steel'], [[[14.72, 0.7, -8.0], [14.72, 2.5, -8.0]], 0.018, 0x9d6a46, 'steel'], [[[14.72, 0.7, -8.35], [14.72, 2.5, -8.35]], 0.018, 0x9d6a46, 'steel'], [[[14.72, 2.2, -12.6], [14.72, 2.2, -6.1]], 0.03, 0x8f9a9c, 'paint']] });
  }),

  room('mess', [14.62, 19.6], [1.4, 8.4], { floor: [0x9a8f7a, 'tile'], wall: [0xd3cfbd, 'paint'], dado: [0xb7a27c, 'wood', 1.0], ceiling: 0xcacbc3, foot: 0x4a3d30 }, (put) => {
    lamp(put, 17.1, 3.2); lamp(put, 17.1, 6.8); ceiling(put, [['vent', 16.2, 5.0], ['sprinkler', 18.0, 5.0], ['detector', 18.0, 2.4], ['dome', 19.2, 7.9]]);
    put('fridge', 15.02, 1.82, 1); put('counter', 15.025, 3.2, 1, { w: 2.0, d: 0.65, h: 1.0 }); put('servery', 15.025, 3.2, 1, { w: 2.0, h: 1.0 });
    put('togo', 15.1, 2.72, 1, { n: 1 }, 1.0); put('plates', 15.05, 3.95, 0, { n: 9 }, 1.0); put('papers', 15.22, 3.0, 1, { n: 1, spread: 0 }, 1.0);
    // kitchen side: sink, coffee, stove
    put('counter', 15.0, 5.35, 1, { w: 2.1, d: 0.6, h: 0.92, doors: 4 }); put('basin', 15.02, 5.0, 1, {}, 0.92); put('coffee', 14.98, 6.05, 1, {}, 0.92); put('mugs', 15.1, 5.68, 1, { n: 4 }, 0.92); put('bottle', 14.85, 4.5, 0, { color: 0x3f7a55, h: 0.27, r: 0.035 }, 0.92); put('bottle', 14.93, 4.42, 0, { color: 0xe2dfd2, h: 0.2, r: 0.04 }, 0.92); put('plates', 15.05, 4.72, 0, { n: 5 }, 0.92);
    put('stove', 15.05, 7.2, 1, { w: 1.4, d: 0.7, h: 0.9 }); put('hood', 15.05, 7.2, 1, { w: 1.4, d: 0.7, y: 1.7, h: 0.4, top: 2.5 });
    put('table', 16.0, 5.35, 1, { w: 1.3, d: 0.6, legs: 0x6d777a }); put('carton', 16.0, 5.0, 0, { w: 0.34, d: 0.26, h: 0.2, open: true }, 0.75); put('plates', 16.05, 5.65, 0, { n: 3 }, 0.75);
    put('counter', 16.7, 8.0, 2, { w: 1.4, d: 0.5, h: 1.0, doors: 3, color: 0xa98a62, top: 'plain' }); put('radio', 16.35, 8.05, 2, { w: 0.34 }, 1.0); put('books', 16.95, 8.12, 2, { n: 5, seed: 4 }, 1.0);
    // two tables of the crew: nine ate here, one plate was not touched
    for (const [z, k] of [[2.75, 0], [4.55, 1]]) { put('table', 19.18, z, 1, { w: 1.4, d: 0.7 }); put('chair', 18.77, z - 0.36, 1, {}); put('chair', k ? 18.72 : 18.78, z + 0.36, 1, { color: k ? 0x44606b : 0x8a5a3a }); }
    put('tray', 19.05, 2.45, 1, { eaten: true }, 0.75); put('tray', 19.12, 4.9, 1, {}, 0.75); put('mug', 19.3, 3.1, 0, { color: 0x44606b }, 0.75); put('bottle', 19.38, 2.8, 0, { color: 0xb23c34, h: 0.17, r: 0.028 }, 0.75); put('bottle', 19.38, 4.55, 0, { color: 0xb23c34, h: 0.17, r: 0.028 }, 0.75); put('tray', 19.1, 4.2, 1, { eaten: true, color: 0x7a8387 }, 0.75);
    put('tv', 18.5, 8.34, 2, {}, 1.75); put('clock', 16.7, 8.34, 2, {}, 1.95);  put('bin', 19.3, 5.62, 0); put('extinguisher', 18.95, 1.56, 0);
  }),

  room('store', [14.62, 19.6], [8.4, 12.7], { floor: [0x7c7f7c, 'vinyl'], wall: [0xb9bdb5, 'paint'], ceiling: 0xb4b9b3 }, (put) => {
    lamp(put, 17.1, 10.5); ceiling(put, [['vent', 18.4, 10.5], ['sprinkler', 16.0, 10.5]]);
    put('shelf', 14.975, 10.55, 1, { w: 3.7, d: 0.55, h: 1.9, free: [1.45, 2.15, 2], seed: 1 }); put('shelf', 17.4, 12.375, 2, { w: 2.4, d: 0.45, h: 1.9, seed: 3 });
    put('freezer', 16.35, 8.78, 0, { w: 1.1, d: 0.6 }); put('sacks', 17.75, 8.85, 0, { w: 1.2, d: 0.7 }); put('carton', 19.2, 12.3, 0, { open: true }); put('carton', 19.22, 11.88, 1, { w: 0.36, d: 0.3, h: 0.3 });
    put('crate', 18.75, 8.75, 0, { full: 1 }); put('crate', 18.75, 8.75, 0, { full: 1, color: 0x2f7a55 }, 0.3);
    put('run', 17.1, 12.64, 2, { w: 4.8, tray: false, pipes: [[0.03, 0.04, 0x8f9a9c]] }, 2.3);
  }),

  // Bram Kool, ill, and the second bunk that nobody uses any more
  room('cabin1', [21.8, 26.88], [-12.7, -6.4], CABIN, (put) => {
    lamp(put, 24.3, -9.6); ceiling(put, [['vent', 24.3, -7.4], ['detector', 23.2, -10.4]]);
    put('bunk', 25.75, -12.12, 0, { w: 2.1, d: 1.0, made: 'bare', seed: 1 }, 0, null, true); put('bunk', 25.85, -6.98, 2, { w: 1.9, d: 1.0, made: 'neat', color: 0x5d7a68, seed: 2, chest: true });
    put('desk', 26.45, -9.75, 3, { w: 1.1, d: 0.7, drawers: 1 }); put('chair', 25.62, -9.9, 1, { color: 0x6b4a34 }); put('window', 26.82, -9.75, 3, { seed: 1 }, 1.52);
    put('wardrobe', 22.14, -11.55, 1, { w: 1.0, d: 0.55 }); put('wetunit', 22.56, -7.01, 2);
    // what a sick person needs, brought by somebody
    put('stool', 24.4, -12.3, 0, {}); put('mug', 24.35, -12.25, 0, { color: 0x7fa4a0 }, 0.45); put('bottle', 24.48, -12.36, 0, { h: 0.24, r: 0.036 }, 0.45); put('bin', 24.42, -11.75, 0, { color: 0x3f6f8c }); put('carton', 24.3, -12.42, 0, { w: 0.09, d: 0.05, h: 0.03 }, 0.45);
    put('lampdesk', 26.6, -10.15, 3, { color: 0x3f5c4c }, 0.75); put('pile', 26.5, -9.4, 3, { n: 3, seed: 3 }, 0.75); put('papers', 26.35, -9.8, 3, { n: 3, spread: 0.08, seed: 5 }, 0.75); put('rail', 23.9, -12.52, 0, { w: 0.7, clothes: 2, seed: 4 }, 1.75);
    put('pair', 24.12, -11.75, 0, {}); put('rug', 24.0, -9.6, 1, { w: 2.0, d: 1.3, color: 0x3d4b43 }); put('duffel', 22.2, -10.7, 1, { color: 0x35506b });
  }),

  // Oskar Thiel, radio operator: the notebook, a receiver, tidy bed, everything at right angles but the paper
  room('cabin2', [21.8, 26.88], [-6.4, -0.2], CABIN, (put) => {
    lamp(put, 24.3, -3.3); ceiling(put, [['vent', 24.3, -5.2], ['detector', 23.0, -2.4]]);
    put('desk', 26.4, -5.5, 3, { w: 1.6, d: 0.8, drawers: -1 }); put('office', 25.55, -5.45, 1); put('window', 26.82, -5.5, 3, { seed: 3, curtain: 0x6b5a4a }, 1.55);
    put('radio', 26.5, -6.0, 3, {}, 0.75); put('lampdesk', 26.6, -4.95, 3, { color: 0x7d3b30 }, 0.75); put('book', 26.3, -5.5, 3, {}, 0.75); put('papers', 26.35, -5.2, 3, { n: 4, spread: 0.1, seed: 2 }, 0.75); put('mug', 26.2, -4.85, 0, { color: 0x44606b }, 0.75);
    put('bunk', 25.8, -0.825, 2, { w: 2.0, d: 1.05, made: 'neat', color: 0x54718c, seed: 3, free: false }); put('wardrobe', 24.05, -6.05, 0, { w: 1.0, d: 0.56 }); put('wetunit', 22.56, -5.79, 0); put('rail', 24.6, -0.38, 2, { w: 0.6, clothes: 1, seed: 1 }, 1.75);
    put('shelf', 26.62, -2.6, 3, { w: 1.2, d: 0.3, h: 0.35, levels: 1, fill: null }, 1.35); put('books', 26.6, -2.15, 3, { n: 9, seed: 2 }, 1.7); put('books', 26.62, -2.15, 3, { n: 7, seed: 8 }, 1.475); put('papers', 24.9, -4.6, 0, { n: 6, spread: 0.4, seed: 9 }); put('bin', 25.95, -4.45, 0); put('rug', 24.3, -3.0, 0, { w: 2.0, d: 1.35, color: 0x313f4f }); put('armchair', 22.26, -2.6, 1, { color: 0x4a4238 }); put('stool', 22.1, -1.95, 0); put('books', 22.12, -1.95, 1, { n: 3, seed: 3 }, 0.45); put('mug', 22.02, -1.95, 0, { color: 0x44606b }, 0.45); put('crate', 26.55, -3.3, 3, { color: 0x3a4449, full: 1 });
  }),

  // cabin 03: two of the shift, left in a hurry
  room('cabin3', [21.8, 26.88], [-0.2, 6.0], CABIN, (put) => {
    lamp(put, 24.3, 2.9); ceiling(put, [['vent', 24.3, 0.9], ['detector', 23.0, 4.0]]);
    put('shelf', 26.45, 0.6, 3, { w: 1.2, d: 0.7, h: 1.0, levels: 2, fill: 'linen', seed: 5 }); put('wardrobe', 26.35, 5.4, 3, { w: 1.0, d: 0.88, ajar: 0.35 }); put('bunk', 25.95, 2.7, 2, { w: 1.7, d: 1.0, made: 'slept', color: 0x7a5a3f, seed: 4, chest: false, free: true }); put('window', 26.82, 3.95, 3, { w: 0.7, seed: 5 }, 1.55);
    put('wetunit', 22.56, 5.39, 2); put('bench', 24.0, 5.72, 2, { w: 1.3, d: 0.33 }); put('towel', 24.2, 5.94, 2, { color: 0x9c5a3a, seed: 2 }, 1.55); put('duffel', 23.75, 5.7, 2, { color: 0x7d3b30 }, 0.45); put('rail', 24.95, 0.0, 0, { w: 0.9, clothes: 2, seed: 7 }, 1.8); put('pair', 25.0, 1.95, 1); put('pile', 26.6, 0.95, 3, { n: 4, seed: 6 }, 1.0); put('mug', 26.4, 1.05, 0, { color: 0xb23c34 }, 1.0); put('laptop', 25.4, 2.62, 1, {}, 0.56);
    put('rug', 24.0, 2.9, 0, { w: 1.7, d: 1.2, color: 0x53462d }); put('stool', 24.75, 3.35, 0); put('mug', 24.72, 3.3, 0, { color: 0xcfcab8 }, 0.45); put('crate', 26.55, 1.5, 3, { full: 1, color: 0x2f7a55 });
    put('boots', 23.9, 5.72, 2, { n: 2, gap: 0.5, seed: 4 });
  }),

  // Lena Falk's cabin, one name on the door and two beds that were slept in
  room('cabin4', [21.8, 26.88], [6.0, 12.7], CABIN, (put) => {
    lamp(put, 24.3, 9.3); ceiling(put, [['vent', 24.3, 7.3], ['detector', 23.0, 10.3]]);
    put('bunk', 25.85, 12.1, 2, { w: 1.9, d: 1.0, made: 'slept', color: 0x8a4a52, seed: 5 }); put('bunk', 25.85, 10.2, 2, { w: 1.9, d: 1.0, made: 'folded', color: 0x5a5f58, seed: 6, free: true });
    put('desk', 26.4, 7.25, 3, { w: 1.3, d: 0.8 }); put('chair', 25.55, 7.3, 3, { color: 0x6b4a34 }); put('window', 26.82, 7.25, 3, { seed: 2, curtain: 0x8a5a52 }, 1.55); put('wardrobe', 22.14, 10.75, 1, { w: 1.0, d: 0.55 }); put('wetunit', 22.56, 6.61, 0);
    put('books', 26.6, 6.75, 3, { n: 6, seed: 5 }, 0.75); put('mug', 26.25, 7.7, 0, { color: 0xd0a32c }, 0.75); put('laptop', 26.42, 7.25, 3, {}, 0.75); put('rail', 23.4, 12.52, 2, { w: 1.1, clothes: 3, seed: 6 }, 1.8); put('towel', 24.5, 6.06, 0, { color: 0xc4a07a, seed: 5 }, 1.5);
    put('rug', 24.1, 9.5, 1, { w: 2.1, d: 1.4 }); put('armchair', 26.3, 8.75, 3); put('stool', 22.35, 12.3, 0); put('lampdesk', 22.3, 12.35, 1, { color: 0x3f5c4c }, 0.45); put('books', 22.5, 12.25, 2, { n: 2, seed: 9 }, 0.45);
    put('pair', 25.2, 11.52, 0, { color: 0x3a2f22 }); put('pair', 25.62, 11.5, 2, {}); // the first pair looks to the wall, tag 23 is in it
  }),
  ...DECK_ROOMS,
];

/**
 * What changes later: when -> the flag that brings it. The light of the place does not know these things.
 * trails: from where to where something was dragged over the floor, [x, z, x, z].
 */
export const LATER = [
  { id: 'dark', when: 'dark', trails: [[20.75, -10.8, 20.75, -5.2], [19.4, 0.15, 16.4, 0.1]], rooms: {
    corridor: (put) => { put('chair', 21.2, 8.3, 1, {}, 0.2, [-1.45, 0.3]); put('papers', 20.9, 1.6, 0, { n: 14, spread: 0.7, seed: 12 }); put('mask', 20.5, -1.2, 0); put('mask', 21.1, -6.0, 1); },
    mess: (put) => { put('chair', 18.2, 6.05, 2, {}, 0.2, [1.5, 0.2]); put('shards', 17.6, 5.9, 0); put('papers', 17.4, 3.4, 0, { n: 7, spread: 0.6, seed: 4 }); },
    lobby: (put) => { put('helmet', 17.05, 0.75, 1, {}, 0.08, [2.7, 0.2]); },
  } },
  { id: 'line', when: 'line', trails: [[20.55, 6.4, 20.55, 0.0], [18.3, -10.6, 18.35, -7.2]], rooms: {
    corridor: (put) => { put('bag', 20.55, -3.2, 0, { seed: 7, h: 0.4, r: 0.26 }); },
  } },
];
