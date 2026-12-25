// The places on the decks (ROADMAP D3.3b): control room and switch room as rooms with a light of their own, and what
// lies around outside. Data for place/. Heights count from the floor of each place, metres from the middle of the
// platform. What stands on a floor here is taken out of the walking grid by itself (solids). Fiction, Class C shapes.

const ceiling = (put, y, list) => { for (const [kind, x, z] of list) put(kind, x, z, 0, {}, y); };
const CONTROL = { y: 7.025, height: 2.9 }, SWITCH = { y: 0.025, height: 3.3 };

/** Lamps of these rooms; the last word names the room, because one lies above the other. */
export const DECK_LAMPS = {
  rooms: [[8.6, -6.6, 1.25, 'control'], [11.6, -6.6, 1.25, 'control'], [8.6, -10.9, 1.25, 'control'], [11.6, -10.9, 1.25, 'control'], [9.6, -6.4, 1.6, 'switchroom'], [12.0, -6.4, 0.5, 'switchroom'], [14.2, -6.4, 1.6, 'switchroom']],
  emergency: [[9.1, -4.425, 'z+', 'control'], [10.0, -4.625, 'z+', 'switchroom']],
};

/** gaps: the doorways and windows that the platform has there: [side, from, to, low, high]. */
export const DECK_ROOMS = [
  { id: 'control', zone: 'deck', floor: CONTROL, x: [6.925, 13.175], z: [-13.375, -4.425], gaps: [['z+', 7.4, 8.6, 0, 2.2], ['z+', 9.6, 12.6, 1.03, 2.32], ['z-', 8.0, 12.2, 1.03, 2.32]],
    style: { floor: [0x5a666b, 'vinyl'], wall: [0xc4c9c3, 'paint'], ceiling: 0xc4c8c2, foot: 0x2c3539, dirt: 0.55 },
    fill: (put) => {
      for (const [x, z] of DECK_LAMPS.rooms.filter((l) => l[3] === 'control')) put('lamp', x, z, 1, {}, 2.9);
      ceiling(put, 2.9, [['vent', 10.1, -8.8], ['vent', 7.7, -8.8], ['detector', 10.1, -6.0], ['sprinkler', 10.1, -11.6], ['dome', 7.5, -12.8]]);
      put('mat', 8.0, -5.0, 0, { w: 1.2, d: 0.8 });
      // two rows of desks towards the sea; the second one has been empty for days
      put('console', 10.6, -9.0, 0, { pictures: [0, 1, 2, 0, 4, 1] }); put('console', 10.6, -11.4, 0, { pictures: [6, 3, 1, 5, 2, 6] });
      put('office', 9.15, -8.05, 2.35); put('office', 10.74, -8.0, 1.75); put('office', 11.98, -8.05, 2.1); put('office', 9.3, -10.45, 1.6); put('office', 10.7, -10.4, 2.7); put('office', 12.02, -10.5, 2.0);
      put('mug', 9.72, -8.86, 0, { color: 0xb23c34 }, 0.776); put('mug', 9.95, -9.12, 0, {}, 0.776); put('papers', 10.0, -8.76, 0, { n: 3, spread: 0.07, seed: 6 }, 0.776); put('keys', 10.98, -8.72, 0, { w: 0.3, n: 5, seed: 4 }, 0.776); put('tray', 8.82, -8.76, 1, { eaten: true }, 0.776); put('bottle', 12.42, -8.75, 0, { color: 0x8a5a22 }, 0.776);
      put('keys', 9.95, -11.2, 0, { w: 0.36, n: 6, seed: 9 }, 0.776); put('books', 11.1, -11.1, 0, { n: 3, seed: 2 }, 0.776); put('mugs', 12.4, -11.2, 0, { n: 3 }, 0.776);
      // the radio at the end of the desk
      put('counter', 12.87, -9.0, 0, { w: 0.48, d: 0.78, h: 0.78, doors: 1, color: 0x59666b, top: 'plain' }); put('radio', 12.87, -9.05, 0, { w: 0.42 }, 0.78); put('headset', 12.86, -8.74, 0.3, {}, 0.78);
      for (const [z, p] of [[-12.2, 0], [-10.7, 3], [-7.55, 2]]) put('display', 13.115, z, 3, { w: 1.4, h: 0.86, picture: p }, 1.72);
      put('phone', 13.115, -8.45, 3, {}, 1.3); put('speaker', 13.115, -5.7, 3, {}, 2.3);
      // the log
      put('desk', 12.74, -6.4, 3, { w: 1.3, d: 0.7, drawers: 1 }); put('book', 12.64, -6.4, 3, { color: 0x3a4d68 }, 0.75); put('lampdesk', 12.88, -5.9, 3, {}, 0.75); put('mug', 12.7, -6.86, 0, { color: 0x44606b }, 0.75); put('binders', 12.95, -6.72, 3, { n: 3, seed: 7 }, 0.75);
      put('rail', 13.08, -5.12, 3, { w: 0.9, clothes: 2, seed: 4 }, 1.75); put('boots', 12.95, -5.1, 3, { n: 2, gap: 0.4, seed: 8 });
      // the board, below it what belongs to it
      put('tagframe', 6.99, -7.6, 1, {}, 1.525); put('counter', 7.22, -7.6, 1, { w: 1.9, d: 0.44, h: 0.78, doors: 4, color: 0x6d7c80, top: 'plain' }); put('papers', 7.24, -7.2, 1, { n: 4, spread: 0.12, seed: 3 }, 0.78); put('mug', 7.2, -8.2, 0, { color: 0xd0a32c }, 0.78);
      // the terminal where one writes down where one is
      put('desk', 7.31, -10.4, 1, { w: 1.1, d: 0.62, drawers: -1 }); put('laptopon', 7.24, -10.4, 1, {}, 0.75); put('mug', 7.3, -10.02, 0, {}, 0.75);
      put('counter', 7.22, -12.35, 1, { w: 1.7, d: 0.46, h: 0.92, doors: 4, color: 0x6d7c80, top: 'plain' }); put('binders', 7.2, -11.62, 1, { n: 8, seed: 3 }, 0.92); put('coffee', 7.2, -12.85, 1, {}, 0.92); put('mugs', 7.3, -12.5, 1, { n: 3 }, 0.92); put('binders', 7.1, -11.9, 1, { n: 6, seed: 12 }, 1.7); put('shelfboard', 7.0, -12.1, 1, { w: 1.1 }, 1.68);
      // Saar does not leave this room any more: a sleeping bag, food for later
      put('jacket', 8.7, -12.85, 0.4, { color: 0x35506b, seed: 3 }); put('duffel', 9.5, -13.05, 0, { color: 0x4a4f3a }); put('togo', 10.4, -13.12, 0, { n: 3 }); put('bottle', 10.85, -13.05, 0, { h: 0.24 }); put('bottle', 10.98, -13.1, 0, { h: 0.24 }); put('bin', 12.8, -13.0, 0);
      put('extinguisher', 9.0, -4.5, 2); put('clock', 11.1, -4.5, 2, {}, 2.6); put('sanitizer', 8.85, -4.49, 2, {}, 1.1); put('bench', 11.1, -4.72, 2, { w: 1.7, d: 0.36 }); put('helmet', 10.6, -4.72, 0, {}, 0.45); put('helmet', 10.95, -4.7, 1, { color: 0xc9a63a }, 0.45);
    } },
  { id: 'switchroom', zone: 'deck', floor: SWITCH, x: [7.025, 17.175], z: [-8.95, -4.625], gaps: [['z+', 8.0, 9.2, 0, 2.2]],
    style: { floor: [0x59615f, 'paint'], wall: [0xb4b9b1, 'paint'], ceiling: 0x9da39e, above: 'paint', foot: 0x2c3539, dirt: 0.9, wet: 0.35 },
    fill: (put) => {
      for (const [x, z] of DECK_LAMPS.rooms.filter((l) => l[3] === 'switchroom')) put('lamp', x, z, 1, {}, 3.3);
      const kinds = [0, 1, 1, 3, 0, 1, 2, 1, 0];
      kinds.forEach((kind, i) => put('cubicle', 8.65 + 0.92 * i, -8.45, 0, { kind, seed: i + 2, open: i === 6 ? 0.92 : 0 }));
      put('lines', 11.41, -8.05, 0, {}, 1.0);
      put('mat', 12.1, -7.45, 0, { w: 8.3, d: 0.8 });
      put('ladderway', 12.1, -8.3, 0, { w: 9.6, drop: 0.66 }, 2.62); put('ladderway', 12.1, -5.35, 0, { w: 9.6, drop: 0.56, cables: 5, seed: 4 }, 2.72); put('ladderway', 16.6, -7.0, 1, { w: 3.6, drop: 0.45, cables: 6, seed: 8 }, 2.83);
      // the note on the fourth cubicle from the right, tools where the electrician left them
      put('board', 15.09, -8.015, 0, { w: 0.24, h: 0.34 }, 1.5); put('papers', 15.09, -7.99, 0, { n: 1, spread: 0 }, 1.5, [Math.PI / 2, 0]);
      put('toolbox', 13.35, -7.35, 1.3, {}); put('tools', 13.75, -7.0, 0.6, {}); put('lantern', 13.2, -6.85, 0); put('carton', 14.95, -7.65, 0.2, { w: 0.34, d: 0.26, h: 0.2, open: true });
      put('batteries', 16.82, -6.95, 3, { w: 1.6 }); put('workbench', 16.76, -5.42, 3, { w: 1.3, d: 0.6 }); put('tools', 16.7, -5.6, 3, { seed: 2 }, 0.88); put('lampdesk', 16.95, -5.0, 3, { color: 0x7d3b30 }, 0.88); put('mug', 16.62, -5.05, 0, {}, 0.88);
      put('board', 14.6, -4.69, 2, { w: 1.5, h: 0.85, color: 0x8d8a78 }, 1.6); put('papers', 14.6, -4.71, 0, { n: 5, spread: 0.32, seed: 21 }, 1.6, [-Math.PI / 2, 0]);
      put('extinguisher', 9.6, -4.7, 2); put('junction', 10.6, -4.69, 2, { up: 1.2 }, 1.1); put('junction', 11.25, -4.69, 2, { w: 0.5, h: 0.7, up: 1.0, lamp: 'off' }, 1.05); put('junction', 12.05, -4.69, 2, { w: 0.35, h: 0.42, up: 1.3, pipes: 2, lamp: 'amber' }, 1.15); put('junction', 7.09, -6.3, 1, { w: 0.55, h: 0.75, up: 1.4 }, 1.0);
      put('cabledrum', 15.7, -5.1, 0, { r: 0.34, w: 0.36 }); put('steps', 12.75, -5.15, 1, {}); put('bucket', 10.35, -6.0, 0, {}); put('mop', 7.35, -8.0, 1, {}); put('rail', 7.1, -5.15, 1, { w: 0.7, clothes: 1, seed: 9 }, 1.75);
    } },
];

/** What the platform itself has inside these two rooms goes, in the game's own copy: everything between the walls. */
export const CUTS = [[[6.972, 7.004, -13.328], [13.128, 10.396, -4.472]], [[7.072, 0.004, -13.328], [17.128, 3.496, -4.672]]];

/** Outside. id, y: the deck; free: nobody bumps into it. what: colours of lights, see world/screens.js. */
export const DECKS = [
  { id: 'process', y: 7.0, fill: (put) => {
    // in front of the quarters: whoever left had to go fast, and somebody has shut the way since
    put('lifebuoy', 14.36, -2.7, 3, { free: true }, 1.5); put('firebox', 14.2, -1.72, 3); put('beacon', 14.38, 1.05, 3, { free: true }, 2.35); put('tape', 14.3, -0.78, 3, { w: 1.6, torn: 0.62, free: true }, 1.25);
    put('suitcase', 13.3, -2.5, 0.4, {}); put('suitcase', 13.05, -3.05, 1, { color: 0x2f4a63 }, 0.14, [-Math.PI / 2, 0]); put('duffel', 13.75, -2.95, 1, { color: 0x6b4a34 }); put('jacket', 12.75, 1.55, 0.7, { free: true });
    put('skip', 13.95, 3.1, 3, {}); put('bag', 13.15, 2.95, 0, { seed: 3, h: 0.5 }); put('bag', 13.25, 3.5, 0, { seed: 6, h: 0.42, color: 0xb8921c }); put('boots', 14.2, 1.55, 3, { n: 3, gap: 0.3, seed: 2 });
    // the middle of the deck: stores for the shift that never came
    put('pallet', 6.0, -2.6, 0, { load: 'cartons' }); put('tarp', 6.0, -2.6, 0, { w: 1.22, d: 0.82, h: 0.98 }); put('pallet', 6.1, -0.9, 1, { load: 'sacks', seed: 3 }); put('handcart', 7.7, -1.1, 1.2, {}); put('cone', 11.35, -2.6, 0); put('cone', 11.4, -1.1, 0);
    put('drums', 5.2, 9.9, 1, { n: 3 }); put('worklamp', 8.0, 12.6, 2.4, {}); put('toolbox', 10.7, 12.9, 0.3, {}); put('rope', 6.4, 12.7, 0, { free: true }); put('cylinders', 13.95, 9.9, 3, { n: 4 }); put('cabledrum', 13.6, 12.2, 0.4, { r: 0.45 });
    put('bench', 13.98, 6.3, 3, { w: 1.6 }); put('mug', 13.95, 6.0, 0, { free: true }, 0.45); put('jacket', 13.95, 6.65, 1, { color: 0x35506b, seed: 2, free: true }, 0.44);
    // west of the fire wall
    put('hosecoil', -1.4, -1.6, 0.3, { free: true }); put('bucket', -3.2, 0.3, 0, {}); put('mop', -3.5, 0.2, 0.7, { free: true }); put('drums', 2.4, 0.4, 0, { n: 2, seed: 4, colors: [0x7a4a2c, 0x3b5f86] }); put('cone', -10.4, -2.2, 0); put('tools', -6.2, 1.4, 0, { free: true }); put('jacket', -8.4, -0.6, 2.2, { color: 0xc9a63a, seed: 5, free: true });
    // the fire exit behind the quarters
    put('lifebuoy', 19.3, 12.86, 0, { free: true }, 1.45); put('beacon', 21.55, 12.86, 0, { free: true }, 2.35); put('cone', 22.4, 13.6, 0); put('firebox', 18.2, 13.0, 0);
  } },
  { id: 'lower', y: 0.0, fill: (put) => {
    put('beacon', 9.75, -4.5, 0, { free: true }, 2.4); put('firebox', 10.75, -4.36, 0); put('drums', 5.2, -2.4, 1, { n: 2, colors: [0x35604c, 0x7a4a2c] }); put('pallet', 5.6, 4.4, 0, { load: 'sacks' }); put('cabledrum', 5.3, 1.2, 0.3, {}); put('handcart', 9.4, 0.7, 0.2, { color: 0x7a2f28 });
    put('workbench', 4.95, 9.6, 1, { w: 1.6 }); put('tools', 5.0, 9.3, 1, { free: true }, 0.88); put('toolbox', 5.0, 10.0, 1, { free: true }, 0.88); put('lifebuoy', 12.6, 12.0, 2, { free: true }, 1.4); put('hosecoil', 7.4, 6.2, 0, { free: true }); put('cone', 12.0, 13.4, 0); put('bucket', 6.9, -3.6, 0, {}); put('rope', 6.0, 12.8, 1, { free: true });
  } },
  { id: 'jetty', y: -17.6, fill: (put) => {
    put('rope', -2.3, -14.6, 0, { free: true }); put('rope', 5.1, -13.0, 1.4, { r: 0.3, free: true }); put('duffel', -4.35, -14.6, 0.5, { color: 0x35506b }); put('fender', 1.4, -12.85, 0, {}); put('fender', 2.1, -12.8, 0.4, {}); put('crate', 4.0, -14.75, 0.2, { full: 1, color: 0x3b5f86 }); put('cone', 7.3, -12.95, 0);
  } },
  { id: 'top', y: 14.0, fill: (put) => {
    put('toolbox', 4.5, 11.6, 0.4, {}); put('worklamp', 5.2, 12.5, 3.2, {}); put('cylinders', 5.8, 9.4, 1, { n: 3 }); put('hosecoil', -18.6, -7.2, 0.6, { free: true }); put('cone', -19.7, -4.8, 0); put('tarp', 7.2, 11.9, 0, { w: 1.1, d: 0.8, h: 0.75, color: 0x5b6a4a, seed: 4 });
  } },
];

/** Water that the last rain left: [deck, x, z, half length, half width]. */
export const PUDDLES = [
  ['process', 11.7, -0.4, 1.7, 1.0], ['process', 8.8, -2.9, 1.3, 0.7], ['process', 12.4, 4.9, 0.9, 1.6], ['process', 7.0, 8.3, 1.6, 1.1], ['process', 11.4, 10.6, 1.1, 0.8], ['process', 0.6, 0.5, 1.9, 0.8], ['process', -4.6, -1.7, 1.3, 1.0], ['process', -10.8, 0.6, 2.0, 1.0], ['process', 20.4, 14.0, 1.6, 0.6],
  ['lower', 9.4, -3.3, 1.2, 0.6], ['lower', 7.2, 1.7, 1.6, 1.0], ['lower', 8.6, 11.6, 1.8, 1.1], ['lower', 12.2, 14.0, 1.4, 0.6], ['jetty', 0.6, -14.2, 1.8, 0.7], ['jetty', 5.9, -14.0, 1.0, 0.8], ['jetty', -3.0, -13.2, 0.8, 0.5], ['top', 4.4, 10.4, 1.4, 0.9], ['top', -18.4, -5.6, 1.6, 0.9],
];

/** Lit signs outside: [place, x, y, z, width, side it looks to]. */
export const SIGNS = [['quarters', 14.36, 9.95, 0, 1.7, 'x-'], ['control', 8.0, 9.52, -4.27, 1.5, 'z+'], ['switchroom', 8.6, 2.5, -4.47, 1.5, 'z+'], ['quarters', 20.7, 9.95, 12.86, 1.7, 'z+']];
