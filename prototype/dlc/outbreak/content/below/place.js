// The rooms of the machinery module (level 2): surfaces, machines, traces of six people who have shut themselves in.
// Data for place/; the walking grid is made of rooms.js, so what stands on the floor here has its box there.
// Metres, from the middle of the platform; heights count from the floor. Fiction, ILLUSTRATIVE (Class C) shapes.
import { FLOOR } from './rooms.js';

const STEEL = { floor: [0x5c6663, 'paint'], wall: [0xaab0a6, 'paint'], ceiling: 0x959b95, above: 'paint', foot: 0x2c3539, dirt: 0.9, wet: 0.3 };
const TRUNK = { floor: [0x59625f, 'paint'], wall: [0xb4b9ae, 'paint'], dado: [0x5d7d72, 'paint', 1.1], ceiling: 0x9ba19b, above: 'paint', dirt: 0.95, wet: 0.5 };
const room = (id, x, z, style, fill, more = {}) => ({ id, zone: 'quarters', x, z, style, fill, ...more });

export const HALLS = ['trunk'];
/** Ceiling lamps: [x, z, how strong]; those with their own supply: [x, z, wall side they hang on]. */
export const LAMPS = {
  hall: [[12.0, -6.6], [12.0, -2.4], [12.0, 1.8]],
  rooms: [[8.6, -6.9, 1.4], [8.6, -4.2, 1.4], [9.4, -0.9, 1.7], [9.0, 2.7, 1.7], [15.2, -6.7, 1.6], [14.4, -3.4, 1.3], [14.4, -0.9, 1.3], [14.6, 2.6, 1.7], [9.0, 6.4, 1.3], [12.0, 6.4, 1.3], [15.0, 6.4, 1.3]],
  emergency: [[12.66, -7.9, 'x+'], [11.34, 0.0, 'x-'], [12.66, 4.3, 'x+'], [6.96, -5.2, 'x-'], [14.0, 4.54, 'z+'], [16.9, 0.66, 'z-'], [7.04, 6.6, 'x-'], [14.9, 8.34, 'z+'], [16.96, -5.5, 'x+'], [10.4, 4.54, 'z+']],
};
const lamp = (put, id) => { const r = ROOMS.find((q) => q.id === id); for (const [x, z] of [...LAMPS.hall, ...LAMPS.rooms]) if (x > r.x[0] && x < r.x[1] && z > r.z[0] && z < r.z[1]) put('lamp', x, z, 1, {}, FLOOR.height); };
const ceiling = (put, list) => { for (const [kind, x, z] of list) put(kind, x, z, 0, {}, FLOOR.height); };
/** One pipe or some, from point to point. */
const pipes = (put, list) => put('tubes', 0, 0, 0, { list });

export const ROOMS = [
  room('trunk', [11.2, 12.8], [-8.4, 4.6], TRUNK, (put) => {
    lamp(put, 'trunk'); ceiling(put, [['detector', 12.0, -4.4], ['sprinkler', 12.0, 0.0], ['sprinkler', 12.0, -7.6]]);
    put('run', 11.27, -1.9, 1, { w: 12.8, seed: 5, cables: 6, valve: -3.0 }, 2.42); put('run', 12.73, -1.9, 3, { w: 12.8, tray: false, pipes: [[0.05, 0.05, 0x3f6f8a], [0.05, 0.035, 0xa03428], [0.04, 0.025, 0x8f6b3a]] }, 2.42);
    put('hatchdoor', 12.0, -8.34, 0); put('firebox', 12.58, -4.0, 3, { w: 0.7 }); put('drums', 11.57, -7.3, 1, { n: 1, seed: 3, colors: [0x7a4a2c] }); put('extinguisher', 11.38, 4.34, 1);
    put('phone', 12.73, 1.25, 3, {}, 1.35); put('speaker', 11.27, -3.6, 1, {}, 2.0); put('junction', 11.27, 0.85, 1, { w: 0.4, h: 0.5, up: 0.7 }, 1.3); put('junction', 12.73, -0.7, 3, { w: 0.35, h: 0.42, up: 0.8, lamp: 'off' }, 1.3);
    put('mat', 12.0, -7.6, 0, { w: 1.1, d: 0.9 }); put('jacket', 11.7, -2.9, 0.8, { color: 0x35506b, seed: 4 }); put('tools', 12.45, -5.2, 0.4, { seed: 3 }); put('mug', 12.62, 3.62, 0, { color: 0xb23c34 }); put('tape', 12.0, -7.9, 0, { w: 1.4, torn: 0.55 }, 1.2);
  }),

  room('generator', [6.9, 11.2], [-8.4, -2.4], STEEL, (put) => {
    lamp(put, 'generator'); ceiling(put, [['sprinkler', 10.2, -4.6], ['detector', 10.2, -6.8], ['vent', 10.4, -3.2]]);
    put('genset', 8.6, -5.9, 1); put('exhaust', 8.6, -6.9, 0, { h: 0.95, run: 1.36 }, 1.36); put('louver', 6.96, -6.9, 1, { w: 1.6, h: 1.1 }, 1.2); put('louver', 6.96, -4.6, 1, { w: 1.2, h: 0.8 }, 1.5);
    put('cubicle', 10.4, -7.94, 0, { kind: 3, w: 0.95, d: 0.74, h: 2.0, seed: 8 });
    put('receiver', 7.32, -2.95, 1, { r: 0.33, h: 1.7, color: 0x8c8468 }); pipes(put, [[[[7.32, 0.3, -3.28], [7.32, 0.3, -4.7], [8.2, 0.3, -4.7]], 0.03, 0x8f6b3a, 'paint'], [[[10.9, 2.3, -2.5], [8.84, 2.3, -2.5], [8.84, 2.3, -4.95], [8.84, 1.2, -4.95]], 0.035, 0x5c7f93, 'paint']]);
    put('batteries', 10.88, -3.55, 3, { w: 1.5 }); put('extinguisher', 10.98, -4.7, 3); put('toolbox', 9.75, -4.4, 1.9, {}); put('worklamp', 10.72, -6.35, 3.4, {}); put('drums', 9.55, -7.95, 0, { n: 1, colors: [0x35604c] }); put('bucket', 7.35, -4.2, 0, {});
    put('cone', 9.6, -3.0, 0); put('board', 11.12, -7.3, 3, { w: 0.7, h: 0.5, color: 0x8d8a78 }, 1.5); put('papers', 11.09, -7.3, 0, { n: 3, spread: 0.12, seed: 9 }, 1.5, [0, Math.PI / 2]); put('jacket', 7.45, -7.95, 0.2, { color: 0x4a4f3a, seed: 8 });
  }),

  room('electrical', [6.9, 11.2], [-2.4, 0.6], STEEL, (put) => {
    lamp(put, 'electrical'); ceiling(put, [['detector', 9.4, 0.2]]);
    [0, 2, 1].forEach((kind, i) => put('cubicle', 7.37, -1.84 + 0.92 * i, 1, { kind, seed: i + 11 })); put('lines', 7.79, -0.92, 1, {}, 1.0); put('mat', 8.25, -0.9, 1, { w: 2.7, d: 0.75 });
    put('ladderway', 7.4, -0.9, 1, { w: 2.8, drop: 0.2 }, 2.45); put('ladderway', 9.4, 0.3, 0, { w: 3.4, drop: 0.2, cables: 5, seed: 5 }, 2.45);
    put('cabledrum', 8.65, 0.25, 0, { r: 0.3, w: 0.34 }); put('steps', 10.7, 0.08, 1, {}); put('junction', 9.7, 0.53, 2, { up: 0.7 }, 1.3); put('junction', 10.25, 0.53, 2, { w: 0.35, h: 0.42, up: 0.8, lamp: 'amber' }, 1.3); put('lantern', 8.2, 0.2, 0); put('mug', 9.2, 0.35, 0, {}); put('extinguisher', 10.98, -0.1, 3);
  }),

  room('workshop', [6.9, 11.2], [0.6, 4.6], { ...STEEL, floor: [0x666a62, 'paint'], wall: [0xb9b8a8, 'paint'] }, (put) => {
    lamp(put, 'workshop'); ceiling(put, [['vent', 10.4, 2.7], ['detector', 9.6, 3.6]]);
    put('workbench', 7.31, 2.4, 1, { w: 2.35, d: 0.66 }); put('tools', 7.3, 1.75, 1, { seed: 4 }, 0.88); put('lampdesk', 7.15, 3.35, 1, { color: 0x7d3b30 }, 0.88); put('toolbox', 7.25, 3.0, 1.1, {}, 0.88); put('weldmask', 7.45, 1.35, 1.3, {}, 0.88);
    put('shelf', 8.5, 0.88, 0, { w: 1.2, d: 0.42, h: 1.9, fill: 'store', seed: 9 }); put('lockers', 10.2, 0.92, 0, { w: 1.2, n: 3 }); put('cylinders', 7.5, 4.32, 2, { n: 3 }); put('hosecoil', 8.05, 3.95, 0.4, {});
    // a screen against the light of the arc
    put('board', 9.95, 4.53, 2, { w: 1.0, h: 1.35, color: 0x5b2f22 }, 0.95); put('medicine', 10.94, 3.5, 3, { w: 0.6, d: 0.36 }); put('bin', 8.9, 4.2, 0); put('cone', 10.95, 1.45, 0); put('jacket', 9.6, 3.1, 1.4, { color: 0x7a4a2c, seed: 6 }); put('crate', 7.2, 1.0, 0, { w: 0.4, d: 0.3, h: 0.24, full: 1 });
  }),

  room('tank', [12.8, 17.1], [-8.4, -5.0], { ...STEEL, floor: [0x4f5856, 'paint'], wet: 0.6 }, (put) => {
    lamp(put, 'tank'); ceiling(put, [['sprinkler', 13.8, -6.7], ['detector', 15.2, -5.6]]);
    put('tank', 15.6, -6.75, 0, { w: 2.5, r: 0.72 }); put('drums', 16.71, -5.42, 1, { n: 1, colors: [0x7a4a2c] }); put('bucket', 13.25, -5.25, 0, {}); put('mop', 13.05, -5.3, 1, {}); put('phone', 13.6, -8.33, 0, {}, 1.35);
    pipes(put, [[[[14.0, 2.2, -8.28], [17.0, 2.2, -8.28]], 0.05, 0x8f6b3a, 'paint'], [[[14.35, 0.2, -5.9], [14.35, 0.2, -5.12], [12.9, 0.2, -5.12]], 0.035, 0x8f6b3a, 'paint']]); put('valve', 14.35, -5.3, 2, { r: 0.12, h: 0.8, color: 0x8f6b3a });
    put('board', 12.88, -7.8, 1, { w: 0.9, h: 0.86, color: 0x8b928c, frame: 0x5a625f }, 1.45); // the lid of an old cabinet, grey with dust
  }),

  room('compressor', [12.8, 17.1], [-5.0, 0.6], STEEL, (put) => {
    lamp(put, 'compressor'); ceiling(put, [['sprinkler', 14.0, -4.4], ['detector', 14.0, -2.2], ['vent', 16.2, -2.9]]);
    put('compressor', 16.18, -4.2, 2); put('compressor', 16.18, -2.65, 2, { color: 0x7d8468 }); put('receiver', 16.6, -1.1, 3, {});
    // the bottle with the starting air
    put('valve', 15.62, 0.33, 3, { r: 0.15, h: 1.15, color: 0x5c7f93 }); pipes(put, [[[[16.6, 2.0, -0.74], [16.6, 2.3, -0.74], [16.6, 2.3, 0.33], [15.62, 2.3, 0.33], [15.62, 1.1, 0.33]], 0.03, 0x5c7f93, 'paint'], [[[15.62, 0.4, 0.33], [15.1, 0.4, 0.33], [15.1, 0.4, 0.6]], 0.0301, 0x5c7f93, 'paint']]); put('junction', 16.2, 0.53, 2, { up: 0.7, lamp: 'off' }, 1.25);
    put('crate', 13.25, -4.6, 0, { w: 0.6, d: 0.5, h: 0.5, full: 1, color: 0x3b5f86 }); put('phone', 12.87, -3.4, 1, {}, 1.35); put('drums', 13.2, 0.2, 0, { n: 1, seed: 6, colors: [0x3b5f86] }); put('tools', 15.0, -3.4, 0.9, { seed: 7 }); put('rail', 12.99, -4.0, 1, { w: 0.6, clothes: 1, seed: 4 }, 1.7);
  }),

  room('duty', [12.8, 17.1], [0.6, 4.6], { floor: [0x6f665a, 'vinyl'], wall: [0xc2c0b0, 'paint'], ceiling: 0xb9bcb4, foot: 0x3a3330, dirt: 0.7 }, (put) => {
    lamp(put, 'duty'); ceiling(put, [['vent', 16.2, 1.6], ['detector', 13.8, 2.0]]);
    // the table with the telephone, the tape recorder and the list of the hours
    put('table', 15.25, 2.8, 1, { w: 1.4, d: 0.95 }); put('phone', 15.1, 3.2, 2, {}, 0.78, [-1.45, 0]); put('laptopon', 15.42, 2.75, 1, { picture: 7 }, 0.75); put('radio', 15.38, 2.42, 1, { w: 0.34 }, 0.75); put('papers', 15.02, 2.6, 1, { n: 5, spread: 0.16, seed: 14 }, 0.75); put('mug', 14.95, 2.2, 0, { color: 0x44606b }, 0.75); put('lantern', 15.5, 3.35, 0, {}, 0.75);
    put('chair', 14.45, 3.15, 1); put('chair', 16.05, 2.5, 3);
    put('bunk', 15.9, 4.0, 2, { seed: 4 }); put('counter', 13.56, 0.9, 0, { w: 1.28, d: 0.46, h: 0.92, doors: 3, color: 0x6d7c80 }); put('coffee', 13.2, 0.86, 0, {}, 0.92); put('mugs', 13.75, 0.9, 0, { n: 4, seed: 4 }, 0.92); put('togo', 13.98, 0.86, 0, { n: 1 }, 0.92);
    put('board', 13.95, 4.53, 2, { w: 1.3, h: 0.85, color: 0x8d8a78 }, 1.55); put('clock', 14.6, 0.67, 0, { time: [2, 0] }, 2.33); put('bin', 13.15, 4.3, 0); put('rail', 16.92, 2.9, 3, { w: 0.9, clothes: 3, seed: 8 }, 1.72); put('helmet', 16.9, 2.75, 0, {}, 1.8); put('duffel', 16.76, 1.35, 1, { color: 0x4a4f3a }); put('bottle', 14.72, 3.6, 0, { h: 0.24 }); put('extinguisher', 12.98, 1.75, 1); put('towel', 16.98, 1.75, 3, {}, 1.35);
  }),

  room('pumps', [6.9, 17.1], [4.6, 8.4], { ...STEEL, floor: [0x4d5a5c, 'paint'], wet: 0.85, dirt: 1 }, (put) => {
    lamp(put, 'pumps'); ceiling(put, [['sprinkler', 10.0, 7.4], ['sprinkler', 14.2, 7.4], ['detector', 12.0, 5.2]]);
    for (const x of [11.0, 13.0]) put('caisson', x, 6.2, x > 12 ? 0 : 2, { r: 0.42, h: FLOOR.height - 0.02 });
    put('pump', 7.85, 7.45, 0, { up: 2.4 }); put('pump', 15.75, 7.45, 2, { up: 2.4, color: 0x7a4a3c });
    pipes(put, [[[[7.0, 2.4, 7.45], [17.0, 2.4, 7.45]], 0.08, 0x3f6f8a, 'paint'], [[[7.0, 2.1, 8.2], [11.0, 2.1, 8.2]], 0.05, 0xa03428, 'paint'], [[[13.2, 2.1, 8.2], [17.0, 2.1, 8.2]], 0.05, 0xa03428, 'paint']]);
    put('hatchdoor', 12.0, 8.34, 2); put('crate', 16.45, 5.1, 0, { w: 1.0, d: 0.7, h: 0.6, full: 1, color: 0x35604c }); put('crate', 16.5, 5.1, 0.06, { w: 0.9, d: 0.62, h: 0.5, color: 0x7a4a2c }, 0.62); put('drums', 7.32, 5.35, 1, { n: 2, seed: 9, colors: [0x3b5f86, 0x35604c] });
    put('valve', 10.0, 7.95, 2, { h: 1.0 }); put('valve', 14.2, 7.95, 2, { h: 1.0, color: 0x8f5a3a }); put('hosecoil', 9.4, 5.3, 0.3, {}); put('bucket', 14.4, 5.0, 0, {}); put('mop', 14.65, 4.75, 0, {}); put('phone', 10.15, 4.67, 0, {}, 1.35); put('mat', 12.0, 7.7, 0, { w: 1.1, d: 0.8 }); put('lifebuoy', 13.6, 8.33, 2, {}, 1.4); put('board', 15.2, 4.67, 0, { w: 0.6, h: 0.42, color: 0xd9d6cb }, 1.55);
  }),
];

/** What comes later than the light of the place was worked out: no light of its own. trails: wet steps from point to point. */
export const LATER = [
  { id: 'met', when: 'met:brandt', trails: [[12.0, -7.8, 12.0, 4.2]], rooms: {} },
  { id: 'barred', when: 'barred', trails: [], rooms: { trunk: (put) => put('tubes', 0, 0, 0, { list: [[[[12.7, 1.05, -7.42], [12.7, 1.05, -5.98]], 0.028, 0xd0a32c, 'paint']] }) } },
];
