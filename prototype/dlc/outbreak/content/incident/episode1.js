// Episode 1, «Twenty-two tags». Data only: the rules are in engine/, the words in locales/*/incident.json.
// Metres, counted from the middle of the lower deck of the platform. Conditions: engine/rules.js.
// Fiction. Nothing here says what the illness is; that belongs to a later episode.
import { CREW, MARKS } from './crew.js';
import { BOXES, FLOOR as PLAN, WALLS } from './rooms.js';

const FLOOR = PLAN.y;
/** Rooms. open: rooms with the same word are one space for the eye. The first match counts. */
const spaces = [
  { id: 'switchroom', zone: 'deck', x: [8.1, 17.5], z: [-13.6, -4.3], y: [-0.6, 3.4] },
  { id: 'control', zone: 'deck', x: [7.2, 12.8], z: [-13.5, -4.35], y: [6.4, 9.8] },
  { id: 'jetty', zone: 'deck', x: [-60, 60], z: [-60, 60], y: [-30, -1.2] },
  { id: 'lower', zone: 'deck', x: [-60, 60], z: [-60, 60], y: [-1.2, 6.2] },
  { id: 'process', zone: 'deck', x: [-60, 60], z: [-60, 60], y: [6.2, 13] },
  { id: 'top', zone: 'deck', x: [-60, 60], z: [-60, 60], y: [13, 60] },
  { id: 'lobby', zone: 'quarters', x: [14.7, 19.65], z: [-1.3, 1.3], open: 'hall' },
  { id: 'corridor', zone: 'quarters', x: [19.65, 21.75], z: [-12.6, 12.6], open: 'hall' },
  { id: 'medical', zone: 'quarters', x: [14.7, 19.55], z: [-5.9, -1.5] },
  { id: 'drying', zone: 'quarters', x: [14.7, 19.55], z: [-12.6, -6.1] },
  { id: 'mess', zone: 'quarters', x: [14.7, 19.55], z: [1.5, 8.3] },
  { id: 'store', zone: 'quarters', x: [14.7, 19.55], z: [8.5, 12.6] },
  { id: 'cabin1', zone: 'quarters', x: [21.85, 26.8], z: [-12.6, -6.5] },
  { id: 'cabin2', zone: 'quarters', x: [21.85, 26.8], z: [-6.3, -0.3] },
  { id: 'cabin3', zone: 'quarters', x: [21.85, 26.8], z: [-0.1, 5.9] },
  { id: 'cabin4', zone: 'quarters', x: [21.85, 26.8], z: [6.1, 12.6] },
];

/** Doors. at: middle of the opening; side: the wall runs along x or z. lock: card, bolt (opens from `from` only), never. */
const doors = [
  { id: 'd-switch', zone: 'deck', at: [8.62, -4.35], y: 0, side: 'x', w: 1.3, lock: 'card', card: 'card' },
  { id: 'd-control', zone: 'deck', at: [8.12, -4.2], y: 7, side: 'x', w: 1.2, lock: 'never', open: true, leaf: 'saar' },
  { id: 'd-mess1', zone: 'quarters', at: [17.0, 1.4], side: 'x', rooms: ['lobby', 'mess'], open: true },
  { id: 'd-mess2', zone: 'quarters', at: [19.6, 6.6], side: 'z', rooms: ['mess', 'corridor'] },
  { id: 'd-store', zone: 'quarters', at: [19.6, 10.6], side: 'z', rooms: ['store', 'corridor'], lock: 'card', card: 'card' },
  { id: 'd-medical', zone: 'quarters', at: [19.6, -3.7], side: 'z', rooms: ['medical', 'corridor'], lock: 'never' },
  { id: 'd-dry1', zone: 'quarters', at: [19.6, -7.3], side: 'z', rooms: ['drying', 'corridor'] },
  { id: 'd-dry2', zone: 'quarters', at: [19.6, -10.9], side: 'z', rooms: ['drying', 'corridor'] },
  { id: 'd-cabin1', zone: 'quarters', at: [21.8, -9.2], side: 'z', swing: 1, rooms: ['cabin1', 'corridor'], open: true },
  { id: 'd-cabin2', zone: 'quarters', at: [21.8, -4.6], side: 'z', swing: 1, rooms: ['cabin2', 'corridor'] },
  { id: 'd-wash', zone: 'quarters', at: [23.2, -0.2], side: 'x', plain: true, rooms: ['cabin2', 'cabin3'] },
  { id: 'd-cabin3', zone: 'quarters', at: [21.8, 2.6], side: 'z', swing: 1, rooms: ['cabin3', 'corridor'] },
  { id: 'd-cabin4', zone: 'quarters', at: [21.8, 8.9], side: 'z', swing: 1, rooms: ['cabin4', 'corridor'], lock: 'card', card: 'card' },
];
const passages = [{ id: 'p-lobby', zone: 'quarters', at: [19.65, 0], side: 'z', rooms: ['lobby', 'corridor'] }];

/** Ways between the zones. side: the wall runs along x (nothing said) or z; to: where one stands afterwards; yaw 0 looks to -z, positive turns left. */
const ways = [
  { id: 'w-in', zone: 'deck', at: [14.0, 7, 0], side: 'z', reach: 1.7, to: { zone: 'quarters', at: [15.5, FLOOR, 0], yaw: -1.57 } },
  { id: 'w-out', zone: 'quarters', at: [14.75, FLOOR, 0], side: 'z', reach: 1.5, to: { zone: 'deck', at: [13.4, 7, 0], yaw: 1.57 } },
  { id: 'w-fire-out', zone: 'quarters', at: [20.7, FLOOR, 12.55], reach: 1.6, opens: 'fireOpen', to: { zone: 'deck', at: [20.7, 7, 13.8], yaw: 1.57 } },
  { id: 'w-fire-in', zone: 'deck', at: [20.7, 7, 13.35], reach: 1.6, needs: 'fireOpen', to: { zone: 'quarters', at: [20.7, FLOOR, 11.8], yaw: 0 } },
];

/**
 * Vertical ladders (src/nav/climb.js). foot: middle of the ladder on the lower floor, top: height of the upper
 * floor, out: side of the climber, end: upper end of the stiles, land: where one stands above. needs: the flag that
 * opens the hatch at its top. rungs: height up to which the ladder has rungs; clear: the platform's ladder has rungs
 * where one steps through above the landing, the game takes them out. The first two are the platform's own ladders, the third belongs to the game.
 */
const ladders = [
  { id: 'l-crane', zone: 'deck', foot: [2.92, 14, 12.4], top: 20.08, end: 21.8, rungs: 21.8, out: [1, 0], land: [3.25, 13.3] },
  { id: 'l-tower', zone: 'deck', foot: [-21.2, 14, -6.429], top: 21.4, end: 22.4, out: [0, 1], clear: true, turn: 1.5 },
  { id: 'l-hatch', zone: 'deck', foot: [10.2, 0, -1.9], top: 7, end: 8, out: [0, 1], pitch: 7 / 22, needs: 'hatchOpen', hatch: { wide: 0.9, deep: 0.9 }, tight: [7] },
];
/** Floors that only a ladder leads to. */
const floors = [
  { id: 'crane', zone: 'deck', y: 20.08, x: [2.25, 4.3], z: [12.85, 14.75] },
  { id: 'tower', zone: 'deck', y: 21.4, at: [-21.2, -8.2], ring: [0.78, 1.66] },
];

/** Things one can use. do: effects (engine/game.js). hold: seconds of work with the button pressed. */
const spots = [
  // people
  { id: 's-vild', zone: 'deck', at: [9.2, 8.2, 10.6], reach: 5.5, talk: 'vild', person: 'vild' },
  { id: 's-saar', zone: 'deck', at: [9.95, 8.2, -8.2], reach: 2.3, talk: 'saar', person: 'saar', when: 'in:control' },
  { id: 's-tarr', zone: 'deck', at: [1.2, 1.2, -7.75], reach: 2.3, talk: 'tarr', person: 'tarr' },
  { id: 's-tan', zone: 'quarters', at: [15.95, 8.2, 1.98], reach: 2.1, talk: 'tan', person: 'tan' },
  { id: 's-santos', zone: 'quarters', at: [25.45, 8.0, 1.55], reach: 1.9, talk: 'santos', person: 'santos', },
  { id: 's-odell', zone: 'quarters', at: [19.75, 8.4, -3.7], reach: 1.5, talk: 'odell', door: 'd-medical' },
  { id: 's-kool', zone: 'quarters', at: [25.6, 7.8, -11.4], reach: 2.4, talk: 'kool', when: 'in:cabin1' },
  { id: 's-rand', zone: 'deck', at: [9.6, 8.2, -3.2], reach: 2.6, talk: 'rand', person: 'rand', when: ['line', '!decided'] },
  // control room
  { id: 's-board', zone: 'deck', at: [7.3, 8.5, -7.6], reach: 1.8, panel: 'board', when: 'in:control' },
  { id: 's-log', zone: 'deck', at: [12.5, 7.9, -6.4], reach: 1.7, note: 'log', when: 'in:control' },
  { id: 's-cams', zone: 'deck', at: [12.95, 8.75, -10.7], reach: 1.9, panel: 'cams', when: ['in:control', 'met:saar'], needs: 'power:cams', why: 'nocams' },
  { id: 'q-binders', zone: 'deck', at: [7.25, 8.05, -11.75], reach: 1.5, hold: 2.5, search: true, noise: 2.5, when: ['in:control', 'met:saar'], do: [{ note: 'boats' }] },
  { id: 's-save', zone: 'deck', at: [7.4, 8.0, -10.4], reach: 1.8, save: true, when: ['in:control', 'met:saar'] },
  { id: 's-radio', zone: 'deck', at: [12.6, 8.0, -8.95], reach: 1.9, talk: 'call', when: ['in:control', 'line', 'decided'] },
  // switch room
  { id: 's-lines', zone: 'deck', at: [11.4, 1.45, -7.9], reach: 2.2, panel: 'power', when: ['in:switchroom', 'dark'] },
  { id: 's-paper', zone: 'deck', at: [15.1, 1.5, -7.9], reach: 1.9, note: 'paper', when: 'in:switchroom' },
  { id: 'q-toolbox', zone: 'deck', at: [13.35, 0.35, -7.35], reach: 1.7, hold: 2.5, search: true, noise: 4, when: 'in:switchroom', do: [{ kit: 'wedge' }] },
  { id: 's-hatch', zone: 'deck', at: [10.62, 1.3, -1.9], reach: 1.7, when: '!hatchOpen', do: [{ flag: 'hatchOpen' }, { sound: 'hatch' }] },
  // up the ladders
  { id: 's-watch', zone: 'deck', at: [2.6, 20.6, 14.4], reach: 1.8, note: 'watch' },
  { id: 's-battery3', zone: 'deck', at: [-20.35, 21.7, -9.1], reach: 1.6, item: 'battery' },
  // quarters
  { id: 's-portions', zone: 'quarters', at: [15.2, 8.3, 3.0], reach: 1.7, note: 'portions', when: 'in:mess' },
  { id: 's-diary', zone: 'quarters', at: [26.3, 7.9, -5.5], reach: 1.8, note: 'diary', when: 'in:cabin2' },
  { id: 's-bunks', zone: 'quarters', at: [26.0, 7.8, 11.4], reach: 2.0, note: 'bunks', when: 'in:cabin4' },
  { id: 's-boot', zone: 'quarters', at: [25.2, 7.3, 11.45], reach: 1.5, item: 'tag23', when: ['in:cabin4', 'note:bunks'] },
  { id: 's-battery1', zone: 'quarters', at: [26.3, 7.9, 0.5], reach: 1.7, item: 'battery', when: 'in:cabin3' },
  { id: 's-battery2', zone: 'quarters', at: [15.2, 7.9, -12.0], reach: 1.7, item: 'battery', when: 'in:drying' },
  { id: 's-part', zone: 'quarters', at: [15.3, 8.1, 10.6], reach: 1.8, item: 'part', when: ['in:store', 'met:saar', '!line'] },
  { id: 's-bolt', zone: 'quarters', at: [20.7, 8.0, 12.5], reach: 1.6, when: ['in:corridor', '!fireOpen'], do: [{ flag: 'fireOpen' }, { sound: 'bolt', reach: 9 }] },
  { id: 's-cabinet', zone: 'quarters', at: [20.7, 8.3, -12.5], reach: 1.5, hold: 6, when: ['in:corridor', 'item:part', 'power'], noise: 7, do: [{ take: 'part' }, { flag: 'line' }, { sound: 'line', reach: 5 }] },
  { id: 's-cabinet0', zone: 'quarters', at: [20.7, 8.3, -12.5], reach: 1.5, when: ['in:corridor', '!line', { any: ['!item:part', '!power'] }], do: [{ say: 'cabinet', by: 'self' }] },
  { id: 's-phone', zone: 'quarters', at: [21.7, 8.3, -3.2], reach: 1.4, talk: 'phone', when: ['in:corridor', 'power', 'power:cams', '!rings'] },
  // things one can search: the button is held, and it is not without a sound
  { id: 'q-coats', zone: 'quarters', at: [16.1, 8.4, -1.25], reach: 1.4, hold: 2.5, search: true, noise: 2.5, when: 'in:lobby', do: [{ note: 'letter' }] },
  { id: 'q-lockers', zone: 'quarters', at: [16.5, 8.2, -12.3], reach: 1.3, hold: 3, search: true, noise: 4.5, when: 'in:drying', do: [{ kit: 'wedge' }] },
  { id: 'q-boxes', zone: 'quarters', at: [16.0, 7.95, 5.0], reach: 1.5, hold: 2, search: true, noise: 2.5, when: 'in:mess', do: [{ note: 'boxes' }] },
  { id: 'q-freezer', zone: 'quarters', at: [16.35, 7.9, 8.78], reach: 1.5, hold: 3, search: true, noise: 4.5, when: 'in:store', do: [{ item: 'pills' }] },
  { id: 'q-bag', zone: 'quarters', at: [19.9, 7.4, -2.0], reach: 1.35, hold: 2.5, search: true, noise: 3.5, when: 'in:corridor', do: [{ note: 'masks' }] },
  { id: 'q-books', zone: 'quarters', at: [26.55, 8.6, -2.3], reach: 1.6, hold: 2.5, search: true, noise: 2.5, when: 'in:cabin2', do: [{ note: 'voices' }] },
  { id: 'q-bag3', zone: 'quarters', at: [23.75, 7.6, 5.6], reach: 1.6, hold: 2.5, search: true, noise: 2.5, when: 'in:cabin3', do: [{ note: 'sketches' }] },
  { id: 'q-wardrobe', zone: 'quarters', at: [22.3, 8.2, 10.75], reach: 1.5, hold: 3, search: true, noise: 4, when: 'in:cabin4', do: [{ note: 'coverall' }] },
  { id: 's-hood', zone: 'quarters', at: [15.2, 8.4, 7.2], reach: 1.7, fan: { reach: 30, seconds: 14 }, when: ['in:mess', 'power:vent'] },
  { id: 's-dryer', zone: 'quarters', at: [15.1, 8.4, -9.2], reach: 1.7, fan: { reach: 30, seconds: 14 }, when: ['in:drying', 'power:vent'] },
  // hiding places
  { id: 'h-locker', zone: 'quarters', at: [17.2, 8.0, -12.35], reach: 1.4, hide: true, when: 'in:drying' },
  { id: 'h-counter', zone: 'quarters', at: [16.6, 7.5, 8.0], reach: 1.4, hide: true, when: 'in:mess' },
  { id: 'h-wardrobe', zone: 'quarters', at: [26.4, 8.0, 5.4], reach: 1.5, hide: true, when: 'in:cabin3' },
  { id: 'h-bunk', zone: 'quarters', at: [25.6, 7.4, -1.0], reach: 1.5, hide: true, when: 'in:cabin2' },
  { id: 'h-medical', zone: 'quarters', at: [18.9, 8.2, -3.7], reach: 1, hide: true, behind: true, when: 'hidden:h-medical' }, // only the medic opens it
];

/**
 * People one sees. yaw 0 looks to +z. pose, talk, hear, nodes, near: what they do (people/poses.js, people/acting.js);
 * sees: how near the player has to be for a look; still: does not turn round; lie: height of the bed; ill 0..1;
 * wear: other things than usual; cut: the sewn hand. Somebody without an entry is only heard.
 */
const people = [
  { id: 'rand', zone: 'deck', at: [9.6, 7, -3.2], yaw: 0.5, pose: 'still', talk: 'still', nodes: { hand: 'show', hand2: 'show' }, sees: 9, ill: 0.35, cut: true, when: ['line', '!decided'] },
  { id: 'rand', zone: 'deck', at: [11.9, 7.03, -12.3], yaw: 3.14, pose: 'wall', blind: true, still: true, ill: 0.5, when: 'letIn' }, // with the face to the wall
  { id: 'thiel', zone: 'quarters', at: [21.2, 7, -5.9], yaw: 1.57, pose: 'wall', blind: true, still: true, when: ['watch:north', '!dark', '!cam:north'] }, // only the camera has seen it
  { id: 'kool', zone: 'quarters', at: [25.88, 7, -12.08], yaw: -1.5708, pose: 'bed', talk: 'bed', still: true, lie: 7.62, sees: 3, ill: 0.8, wear: { glove: null } },
];

/**
 * People with a mind of their own (engine/people.js): modes say what they can do, start is how the episode finds them.
 * talk, hear, nodes, sees, ill, wear as above. taken: what follows when the one in the corridor gets hold of them.
 */
const UP = [[3.07, 0, -7.75], [3.07, 0, -1.18], [3.67, 0, -0.57], [5.17, 0, -0.57], [6.23, 0, 0.47], [6.23, 0, 3.47], [6.52, 0, 3.77], [6.52, 0, 6.93], [12.52, 0, 12.92], [12.52, 0, 13.38], [13.73, 0, 14.57], [13.73, 0, 15.63], [13.3, 0, 15.77], [8.92, 3.5, 15.77], [8.48, 3.5, 15.92], [8.48, 3.5, 16.82], [8.8, 3.5, 16.82], [13.13, 7, 16.82], [13.57, 7, 16.82], [13.57, 7, 14.57], [12.38, 7, 14.27], [7.73, 7, 14.27], [4.57, 7, 11.13], [4.57, 7, 3.63], [6.38, 7, 1.82], [8.6, 7, -0.13], [8.6, 7, -3.4], [8.15, 7, -3.9], [8.15, 7.03, -5.2], [10.4, 7.03, -5.25], [10.9, 7.03, -5.7]];
const movers = {
  saar: {
    zone: 'deck', at: [9.95, 7.03, -8.2], yaw: 3.14, start: 'desk', hear: 'wait', sees: 2.6,
    modes: {
      desk: { round: [{ at: [9.95, 7.03, -8.2], yaw: 3.14, pose: 'work', stay: 34 }, { at: [9.95, 7.03, -7.2], stay: 0 }, { at: [8.2, 7.03, -7.3], yaw: -1.57, pose: 'idle', stay: 9 }, { at: [8.2, 7.03, -12.2], yaw: -1.57, pose: 'wait', stay: 7 }, { at: [8.2, 7.03, -7.2], stay: 0 }, { at: [9.95, 7.03, -7.2], stay: 0 }], speed: 1.1, hears: 0.5 },
      door: { path: [[9.95, 7.03, -7.2], [8.9, 7.03, -5.7]], speed: 1.7, then: 'listen' }, listen: { pose: 'wait', yaw: -0.48, hears: 0 },
      apart: { path: [[8.9, 7.03, -5.9], [9.6, 7.03, -5.5]], speed: 2.2, then: 'far' }, far: { pose: 'fear', yaw: 2.82, hears: 0 },
      back: { path: [[8.9, 7.03, -5.9], [9.95, 7.03, -7.2], [9.95, 7.03, -8.2]], speed: 1.2, then: 'desk' },
    },
  },
  vild: { zone: 'deck', at: [9.2, 7, 10.6], yaw: 1.4, start: 'post', nodes: { near: 'ward' }, sees: 14, modes: { post: { keep: 4.4, home: 2.42, track: [[6.8, 7, 10.9], [9.2, 7, 10.6], [12.4, 7, 11.2]], speed: 1.6, pose: 'wait', hears: 0.6 } } },
  tarr: {
    zone: 'deck', at: [1.2, 0, -7.75], yaw: 0, start: 'work', nodes: { dark: 'fear', wrong: 'panic' }, sees: 4,
    modes: {
      work: { round: [{ at: [1.2, 0, -7.75], yaw: 0, pose: 'work', stay: 16 }, { at: [3.1, 0, -7.75], yaw: 0.6, pose: 'idle', stay: 5 }, { at: [3.1, 0, -10.2], stay: 0 }, { at: [1.2, 0, -10.2], yaw: 0, pose: 'work', stay: 14 }, { at: [3.1, 0, -10.2], stay: 0 }, { at: [3.1, 0, -7.75], stay: 0 }], speed: 1.15, hears: 0.7 },
      panic: { pose: 'fear', scared: 'panic', hears: 1.2 }, stays: { path: [[3.1, 0, -7.75], [1.2, 0, -7.75]], speed: 1.2, then: 'keeps' }, keeps: { pose: 'work', yaw: 0 },
      up: { path: UP, speed: 2.3, then: 'safe' }, safe: { pose: 'spent', yaw: 3.14, hears: 0.4 },
    },
  },
  tan: { zone: 'quarters', at: [15.95, 7, 1.98], yaw: 3.14, start: 'stands', sees: 9, talk: 'still', hear: 'still', modes: { stands: { pose: 'still', yaw: 0.9, hears: 0, alone: { beyond: 3.6, pose: 'wall', yaw: 3.14 } }, gone: { gone: true } } },
  santos: {
    zone: 'quarters', at: [25.45, 7, 1.55], yaw: -1.2, start: 'gone', hear: 'fear', nodes: { hide: 'hide', no: 'hide', stay: 'hide' }, sees: 6,
    taken: [{ flag: 'lost:santos' }, { sound: 'cough' }, { say: 'santosGone', by: 'self' }],
    modes: {
      gone: { gone: true }, hide: { pose: 'hide', low: true, scared: 'hide', hears: 1 }, wait: { pose: 'fear', scared: 'panic', hears: 1, prey: true },
      follow: { follow: true, prey: true, left: 'wait', exits: { 'w-out': [{ who: 'santos', mode: 'out', zone: 'deck', to: [13.3, 7, -0.3] }], 'w-fire-out': [{ who: 'santos', mode: 'aft', zone: 'deck', to: [20.5, 7, 13.82] }] } },
      out: { path: [[13.3, 7, -0.3], [8.4, 7, -0.2], [6.38, 7, 1.82], [6.38, 7, 4.97], [12.07, 7, 4.97], [12.98, 7, 5.88], [12.98, 7, 11.2], [12.82, 7, 11.42], [12.82, 7, 12.6]], speed: 2.4, then: 'deck' },
      aft: { path: [[20.5, 7, 13.82], [13.73, 7, 13.82], [12.82, 7, 12.92], [12.82, 7, 12.6]], speed: 2.4, then: 'deck' }, deck: { pose: 'spent', yaw: -2.4, hears: 0.5 },
    },
  },
};
/** Domes of the cameras: where they hang, where they look; phones: the bells that can be rung from the control room, beside each of them. */
const cams = [
  { id: 'north', at: [20.5, 9.34, -11.4], look: [20.85, 7.5, -4.4] }, { id: 'south', at: [20.5, 9.34, 11.9], look: [20.8, 7.5, 5.0] },
  { id: 'lobby', at: [19.2, 9.34, 0.9], look: [15.9, 7.5, -0.3] }, { id: 'mess', at: [19.2, 9.34, 7.9], look: [16.6, 7.6, 3.6] },
];
const phones = { north: [20.7, -11.0], south: [20.7, 11.0], lobby: [16.6, 0], mess: [17.1, 5.5] };

/** What happens by itself, once each, in this order. after: seconds between the condition and the effects. */
const events = [
  { id: 'e-start', do: [{ goal: 'toControl' }, { say: 'dispatcher1', by: 'dispatcher' }, { scene: 'boat' }] },
  { id: 'e-boat', after: 14, do: [{ say: 'dispatcher2', by: 'dispatcher' }] },
  { id: 'e-lower', when: 'in:lower', do: [{ say: 'quiet', by: 'self' }] },
  { id: 'e-process', when: 'in:process', after: 2, do: [{ sound: 'cough', at: [15.5, 0] }, { say: 'cough', by: 'self' }] },
  { id: 'e-met', when: 'met:saar', do: [{ item: 'card' }, { goal: 'toStore' }, { checkpoint: true }] },
  { id: 'e-quarters', when: 'zone:quarters', do: [{ say: 'smell', by: 'self' }] },
  { id: 'e-dark', when: 'item:part', do: [{ power: { light: false, locks: false, vent: false, cams: false } }, { flag: 'dark' }, { sound: 'blackout' }, { goal: 'toSwitch' }] },
  { id: 'e-dark2', when: 'dark', after: 4, do: [{ say: 'saarDark', by: 'saar' }] },
  { id: 'e-steps', when: 'dark', after: 16, do: [{ threat: 'drying', calm: 10 }] },
  { id: 'e-steps2', when: ['dark', 'zone:quarters'], after: 20, do: [{ say: 'steps', by: 'self' }] },
  { id: 'e-power', when: 'power', do: [{ goal: 'toCabinet' }, { threat: 'drying', calm: 6, unless: true }, { checkpoint: true }] },
  { id: 'e-power2', when: 'power', after: 3, do: [{ say: 'saarPower', by: 'saar' }] },
  { id: 'e-hatch', when: ['power', '!hatchOpen', { any: ['in:switchroom', 'in:lower'] }], after: 14, do: [{ say: 'saarHatch', by: 'saar' }] },
  { id: 'e-line', when: 'line', do: [{ goal: 'toRadio' }, { door: 'd-control', open: false }, { checkpoint: true }] },
  { id: 'e-line2', when: 'line', after: 3, do: [{ say: 'saarLine', by: 'saar' }] },
  { id: 'e-decided', when: 'decided', do: [{ door: 'd-control', open: true }, { goal: 'toCall' }, { checkpoint: true }] },
  { id: 'e-knock', when: ['shutOut', 'in:control'], after: 5, do: [{ sound: 'knock', at: [8.1, -4] }, { say: 'knock', by: 'self' }] },
  { id: 'e-stands', when: ['letIn', 'in:control'], after: 5, do: [{ say: 'stands', by: 'saar' }] },
  // the others
  { id: 'e-cams', when: ['met:saar', 'in:control'], after: 9, do: [{ say: 'saarCams', by: 'saar' }] },
  { id: 'e-ghost', when: ['watch:north', '!dark'], after: 3.4, do: [{ sound: 'static' }, { flag: 'cam:north' }] },
  { id: 'e-ghost2', when: ['cam:north', 'in:control'], after: 2.5, do: [{ say: 'saarGhost', by: 'saar' }] },
  { id: 'e-tan', when: 'dark', do: [{ who: 'tan', mode: 'gone' }] },
  { id: 'e-tarr', when: 'dark', do: [{ who: 'tarr', mode: 'panic' }] },
  { id: 'e-santos', when: 'dark', do: [{ who: 'santos', mode: 'hide' }] },
  { id: 'e-breath', when: ['in:cabin3', 'who:santos=hide'], after: 1.5, do: [{ say: 'breath', by: 'self' }] },
  { id: 'e-tarr2', when: 'who:tarr=safe', do: [{ flag: 'safe:tarr' }, { say: 'saarTarr', by: 'saar' }] },
  { id: 'e-santos2', when: 'who:santos=deck', do: [{ flag: 'safe:santos' }, { say: 'vildSantos', by: 'vild' }] },
  { id: 'e-tip', when: ['power', 'in:process', 'trust:vild'], after: 2.5, do: [{ tip: 'w-in', by: 'vild' }] },
  { id: 'e-saar', when: ['line', '!decided'], do: [{ who: 'saar', mode: 'door' }] },
  { id: 'e-saar2', when: 'letIn', do: [{ who: 'saar', mode: 'apart' }] },
  { id: 'e-saar3', when: 'shutOut', do: [{ who: 'saar', mode: 'back' }] },
];

/** Where to go; the first line that fits counts. */
const goals = {
  toControl: [{ when: 'in:jetty', at: [8.6, -17, -16] }, { when: 'in:lower', at: [13.2, 0, 15] }, { when: 'zone:quarters', way: 'w-out' }, { at: [9.95, 8, -8.2] }],
  toStore: [{ when: 'zone:quarters', at: [19.6, 8, 10.6] }, { when: 'in:lower', at: [13.2, 0, 15] }, { when: 'in:jetty', at: [8.6, -17, -16] }, { at: [14.0, 8, 0] }],
  toSwitch: [{ when: 'in:switchroom', at: [11.0, 1.4, -7.6] }, { when: 'in:lower', at: [8.6, 1, -4.3] }, { when: 'zone:quarters', at: [20.7, 8, 12.5] }, { when: 'in:jetty', at: [8.6, -17, -16] }, { at: [13.6, 7.5, 15.4] }],
  toCabinet: [{ when: ['zone:quarters', '!item:part'], dropped: 'part' }, { when: 'zone:quarters', at: [20.7, 8.3, -12.5] }, { when: 'in:switchroom', at: [8.62, 1.1, -4.3] }, { when: 'in:lower', at: [10.2, 1.1, -1.9] }, { when: 'in:jetty', at: [8.6, -17, -16] }, { at: [14.0, 8, 0] }],
  toRadio: [{ when: 'zone:quarters', at: [14.8, 8, 0] }, { when: { any: ['in:lower', 'in:switchroom'] }, at: [13.2, 0, 15] }, { when: 'in:jetty', at: [8.6, -17, -16] }, { at: [9.0, 8.2, -3.2] }],
  toCall: [{ when: 'zone:quarters', at: [14.8, 8, 0] }, { when: { any: ['in:lower', 'in:switchroom'] }, at: [13.2, 0, 15] }, { when: 'in:jetty', at: [8.6, -17, -16] }, { at: [11.9, 8.1, -9.6] }],
};

/**
 * Conversations. nodes: { by, do, options: [{ id, to, when, do }] }; the text of a node is talk.<conversation>.<node>,
 * of an option talk.<conversation>.<node>_<option>. start: the first node whose condition holds.
 */
const talks = {
  vild: {
    start: [{ when: 'safe:santos', node: 'santos' }, { when: 'met:vild', node: 'again' }, { node: 'stay' }],
    nodes: {
      stay: { by: 'vild', do: [{ flag: 'met:vild' }], options: [{ id: 'who', to: 'who' }, { id: 'near', to: 'near' }] },
      who: { by: 'vild', options: [{ id: 'eyes', to: 'eyes', when: '!trust:vild' }, { id: 'go' }] },
      near: { by: 'vild', do: [{ if: '!pushed:vild', trust: 'vild', add: -1 }, { flag: 'pushed:vild' }], options: [{ id: 'who', to: 'who' }, { id: 'go' }] },
      again: { by: 'vild', options: [{ id: 'eyes', to: 'eyes', when: '!trust:vild' }, { id: 'where', to: 'where', when: ['power', 'trust:vild', '!line'] }, { id: 'go' }] },
      eyes: { by: 'vild', do: [{ if: '!eyes:vild', trust: 'vild', add: 1 }, { flag: 'eyes:vild' }], options: [{ id: 'go' }] },
      where: { by: 'vild', do: [{ tip: 'w-in', by: 'vild' }], options: [{ id: 'go' }] },
      santos: { by: 'vild', options: [{ id: 'where', to: 'where', when: ['power', 'trust:vild', '!line'] }, { id: 'go' }] },
    },
  },
  saar: {
    start: [{ when: 'decided', node: 'call' }, { when: 'line', node: 'line' }, { when: 'power', node: 'wait' }, { when: 'dark', node: 'dark' }, { when: 'met:saar', node: 'again' }, { node: 'hello' }],
    nodes: {
      hello: { by: 'saar', options: [{ id: 'line', to: 'line1' }, { id: 'people', to: 'people' }] },
      people: { by: 'saar', options: [{ id: 'ill', to: 'ill' }, { id: 'line', to: 'line1' }] },
      ill: { by: 'saar', options: [{ id: 'line', to: 'line1' }] },
      line1: { by: 'saar', options: [{ id: 'part', to: 'card' }] },
      card: { by: 'saar', do: [{ flag: 'met:saar' }], options: [{ id: 'ok' }] },
      again: { by: 'saar', options: [{ id: 'who', to: 'ill2' }, { id: 'cams', to: 'cams' }, { id: 'go' }] }, cams: { by: 'saar', options: [{ id: 'go' }] }, ill2: { by: 'saar', options: [{ id: 'go' }] },
      dark: { by: 'saar', options: [{ id: 'go' }] }, wait: { by: 'saar', options: [{ id: 'go' }] }, line: { by: 'saar', options: [{ id: 'go' }] }, call: { by: 'saar', options: [{ id: 'go' }] },
    },
  },
  odell: {
    start: [{ when: 'line', node: 'late' }, { when: 'dark', node: 'dark' }, { when: 'met:odell', node: 'more' }, { node: 'hello' }],
    nodes: {
      hello: { by: 'odell', do: [{ flag: 'met:odell' }], options: [{ id: 'who', to: 'who' }, { id: 'open', to: 'open' }] },
      who: { by: 'odell', options: [{ id: 'rand', to: 'rand' }, { id: 'count', to: 'count' }, { id: 'need', to: 'need', when: ['!item:pills', '!helped'] }, { id: 'go' }] },
      open: { by: 'odell', options: [{ id: 'who', to: 'who' }, { id: 'go' }] },
      rand: { by: 'odell', do: [{ flag: 'med:rand' }], options: [{ id: 'count', to: 'count' }, { id: 'go' }] },
      count: { by: 'odell', do: [{ flag: 'med:count' }], options: [{ id: 'rand', to: 'rand', when: '!med:rand' }, { id: 'go' }] },
      more: { by: 'odell', options: [{ id: 'give', to: 'give', when: 'item:pills' }, { id: 'rand', to: 'rand', when: '!med:rand' }, { id: 'count', to: 'count', when: '!med:count' }, { id: 'need', to: 'need', when: ['!item:pills', '!helped'] }, { id: 'go' }] },
      need: { by: 'odell', do: [{ flag: 'asked:pills' }], options: [{ id: 'go' }] },
      give: { by: 'odell', do: [{ take: 'pills' }, { flag: 'helped' }, { trust: 'odell', add: 1 }], options: [{ id: 'go' }] },
      dark: { by: 'odell', options: [{ id: 'in', do: [{ flag: 'odellIn' }, { hide: 'h-medical' }], when: ['trust:odell', '!odellIn'] }, { id: 'give', to: 'give', when: 'item:pills' }, { id: 'rand', to: 'rand', when: '!med:rand' }, { id: 'go' }] },
      late: { by: 'odell', options: [{ id: 'in', do: [{ flag: 'odellIn' }, { hide: 'h-medical' }], when: ['trust:odell', '!odellIn'] }, { id: 'give', to: 'give', when: 'item:pills' }, { id: 'rand', to: 'rand', when: '!med:rand' }, { id: 'go' }] },
    },
  },
  kool: {
    start: [{ when: 'dark', node: 'dark' }, { when: 'met:kool', node: 'again' }, { node: 'hello' }],
    nodes: {
      hello: { by: 'kool', do: [{ flag: 'met:kool' }], options: [{ id: 'who', to: 'who' }, { id: 'go' }] },
      who: { by: 'kool', do: [{ flag: 'silent' }], options: [{ id: 'go' }] }, again: { by: 'kool', options: [{ id: 'who', to: 'who', when: '!silent' }, { id: 'go' }] }, dark: { by: 'kool', options: [{ id: 'go' }] },
    },
  },
  rand: {
    start: [{ node: 'knock' }],
    nodes: {
      knock: { by: 'rand', options: [{ id: 'hand', to: 'hand' }, { id: 'where', to: 'where' }, { id: 'song', to: 'song', when: ['told:song', '!asked:song'] }, { id: 'debt', to: 'debt', when: ['safe:tarr', '!asked:debt'] }, { id: 'decide', to: 'decide' }] },
      song: { by: 'rand', do: [{ flag: 'asked:song' }], options: [{ id: 'more', to: 'knock' }, { id: 'decide', to: 'decide' }] },
      debt: { by: 'tarr', options: [{ id: 'ask', to: 'owe' }] },
      owe: { by: 'rand', do: [{ flag: 'asked:debt' }], options: [{ id: 'more', to: 'knock' }, { id: 'decide', to: 'decide' }] },
      hand: { by: 'rand', options: [{ id: 'press', to: 'hand2', when: { any: ['med:rand', 'note:log'] } }, { id: 'where', to: 'where', when: '!askedWhere' }, { id: 'decide', to: 'decide' }] },
      hand2: { by: 'rand', do: [{ flag: 'askedHand' }], options: [{ id: 'where', to: 'where', when: '!askedWhere' }, { id: 'decide', to: 'decide' }] },
      where: { by: 'rand', do: [{ flag: 'askedWhere' }], options: [{ id: 'hand', to: 'hand', when: '!askedHand' }, { id: 'decide', to: 'decide' }] },
      decide: { by: 'saar', options: [{ id: 'in', to: 'in' }, { id: 'out', to: 'out' }, { id: 'more', to: 'knock' }] },
      in: { by: 'saar', do: [{ flag: 'letIn' }, { flag: 'decided' }], options: [{ id: 'go' }] },
      out: { by: 'rand', do: [{ flag: 'shutOut' }, { flag: 'decided' }], options: [{ id: 'go' }] },
    },
  },
  tarr: {
    start: [{ when: 'who:tarr=safe', node: 'safe' }, { when: 'who:tarr=up', node: 'going' }, { when: 'calm:tarr', node: 'stayed' }, { when: 'dark', node: 'dark' }, { when: 'met:tarr', node: 'again' }, { node: 'hello' }],
    nodes: {
      hello: { by: 'tarr', do: [{ flag: 'met:tarr' }], options: [{ id: 'who', to: 'who' }, { id: 'sleep', to: 'sleep' }, { id: 'go' }] },
      who: { by: 'tarr', do: [{ flag: 'saw:coverall' }], options: [{ id: 'sleep', to: 'sleep', when: '!wedge:tarr' }, { id: 'go' }] },
      sleep: { by: 'tarr', do: [{ if: '!wedge:tarr', kit: 'wedge' }, { flag: 'wedge:tarr' }], options: [{ id: 'who', to: 'who', when: '!saw:coverall' }, { id: 'go' }] },
      again: { by: 'tarr', options: [{ id: 'who', to: 'who', when: '!saw:coverall' }, { id: 'sleep', to: 'sleep', when: '!wedge:tarr' }, { id: 'go' }] },
      dark: { by: 'tarr', do: [{ flag: 'met:tarr' }], options: [{ id: 'hush', to: 'wrong' }, { id: 'name', to: 'calm' }] },
      wrong: { by: 'tarr', do: [{ if: '!hushed:tarr', trust: 'tarr', add: -1 }, { flag: 'hushed:tarr' }], options: [{ id: 'name', to: 'calm' }, { id: 'go' }] },
      calm: { by: 'tarr', options: [{ id: 'up', to: 'leaves', when: '!line' }, { id: 'stay', to: 'stays' }] },
      leaves: { by: 'tarr', do: [{ flag: 'calm:tarr' }, { trust: 'tarr', add: 1 }, { who: 'tarr', mode: 'up' }], options: [{ id: 'go' }] },
      stays: { by: 'tarr', do: [{ flag: 'calm:tarr' }, { who: 'tarr', mode: 'stays' }, { if: '!wedge:tarr', kit: 'wedge' }, { flag: 'wedge:tarr' }], options: [{ id: 'go' }] },
      stayed: { by: 'tarr', options: [{ id: 'go' }] }, going: { by: 'tarr', options: [{ id: 'go' }] }, safe: { by: 'tarr', options: [{ id: 'go' }] },
    },
  },
  // says again what one has said
  tan: {
    start: [{ when: 'met:tan', node: 'again' }, { node: 'hello' }],
    nodes: {
      hello: { by: 'tan', do: [{ flag: 'met:tan' }], options: [{ id: 'alone', to: 'alone' }, { id: 'falk', to: 'falk' }, { id: 'go' }] },
      alone: { by: 'tan', options: [{ id: 'said', to: 'said' }, { id: 'falk', to: 'falk', when: '!asked:falk' }, { id: 'go' }] },
      said: { by: 'tan', do: [{ flag: 'echo:tan' }], options: [{ id: 'falk', to: 'falk', when: '!asked:falk' }, { id: 'go' }] },
      falk: { by: 'tan', do: [{ flag: 'asked:falk' }], options: [{ id: 'alone', to: 'alone', when: '!echo:tan' }, { id: 'go' }] },
      again: { by: 'tan', options: [{ id: 'alone', to: 'alone', when: '!echo:tan' }, { id: 'go' }] },
    },
  },
  santos: {
    start: [{ when: 'zone:deck', node: 'deck' }, { when: 'who:santos=follow', node: 'along' }, { when: 'who:santos=wait', node: 'back' }, { when: 'calm:santos', node: 'back' }, { node: 'hide' }],
    nodes: {
      hide: { by: 'santos', do: [{ flag: 'met:santos' }], options: [{ id: 'name', to: 'calm' }, { id: 'loud', to: 'no' }, { id: 'go' }] },
      no: { by: 'santos', do: [{ if: '!pushed:santos', trust: 'santos', add: -1 }, { flag: 'pushed:santos' }, { sound: 'sob', at: [25.45, 1.55], reach: 10 }], options: [{ id: 'name', to: 'calm' }, { id: 'go' }] },
      calm: { by: 'santos', do: [{ flag: 'calm:santos' }], options: [{ id: 'come', to: 'come' }, { id: 'stay', to: 'stay' }] },
      come: { by: 'santos', do: [{ if: '!led:santos', trust: 'santos', add: 1 }, { flag: 'led:santos' }, { who: 'santos', mode: 'follow' }], options: [{ id: 'go' }] },
      stay: { by: 'santos', options: [{ id: 'go' }] },
      along: { by: 'santos', options: [{ id: 'wait', do: [{ who: 'santos', mode: 'wait' }] }, { id: 'go' }] },
      back: { by: 'santos', options: [{ id: 'come', to: 'come' }, { id: 'go' }] },
      deck: { by: 'santos', options: [{ id: 'toivo', to: 'toivo', when: '!told:song' }, { id: 'go' }] },
      toivo: { by: 'santos', do: [{ flag: 'told:song' }], options: [{ id: 'go' }] },
    },
  },
  // the wall telephone: with power on the cameras Irina sees the corridor and can ring somewhere else
  phone: {
    start: [{ node: 'hello' }],
    nodes: { hello: { by: 'saar', options: [{ id: 'north', do: [{ ring: 'north' }] }, { id: 'south', do: [{ ring: 'south' }] }, { id: 'mess', do: [{ ring: 'mess' }] }, { id: 'go' }] } },
  },
  call: {
    start: [{ node: 'hello' }],
    nodes: {
      hello: { by: 'dispatcher', options: [{ id: 'tell', to: 'count' }] },
      count: { by: 'dispatcher', options: [{ id: 'n22', to: 'n22', do: [{ set: 'count', to: '22' }] }, { id: 'n23', to: 'n23', do: [{ set: 'count', to: '23' }] }, { id: 'n23tag', to: 'n23tag', when: 'item:tag23', do: [{ set: 'count', to: '23tag' }] }, { id: 'unknown', to: 'unknown', do: [{ set: 'count', to: 'unknown' }] }] },
      n22: { by: 'dispatcher', options: [{ id: 'end', do: [{ end: true }] }] }, n23: { by: 'dispatcher', options: [{ id: 'end', do: [{ end: true }] }] },
      n23tag: { by: 'dispatcher', options: [{ id: 'end', do: [{ end: true }] }] }, unknown: { by: 'dispatcher', options: [{ id: 'end', do: [{ end: true }] }] },
    },
  },
};

/** The one in the corridor: senses in metres, speeds in m/s (a walk of the player is 2.6, a run 5.6). */
const threat = {
  zone: 'quarters', figure: 'thiel', round: ['cabin1', 'drying', 'corridor', 'mess', 'store', 'cabin4', 'lobby', 'cabin3', 'cabin2'],
  posts: [{ room: 'corridor', at: [20.7, -11.2] }, { room: 'corridor', at: [20.7, 11] }, { room: 'drying', at: [17.1, -9.4] }, { room: 'cabin1', at: [24, -9.5] }, { room: 'mess', at: [17.1, 5] }, { room: 'cabin3', at: [24, 2.9] }],
  speed: { patrol: 1.25, search: 1.9, chase: 3.9 },
  sight: { dark: 3.2, light: 5.5, torch: 5, quiet: 0.8, behind: 1.3 },
  doorDamping: 4, masking: 0.45, openDoor: 2.6, giveUp: 4, listen: 2.4, look: 4.5, confused: 3, pause: 2.2, follow: 3,
};

export const EPISODE = {
  id: 'incident-1', begins: 23 * 60 + 40, crew: CREW, marks: MARKS, tags: 22,
  start: { zone: 'deck', at: [-3.6, -17.6, -14], yaw: -1.57 },
  plan: { floor: PLAN, walls: WALLS, boxes: BOXES },
  spaces, doors, passages, ways, ladders, floors, spots, people, movers, cams, phones, events, goals, talks, threat, examine: ['tag23', 'part', 'card', 'pills'],
  lines: ['light', 'locks', 'vent', 'cams'], choose: 2,
  noise: { walk: 6.5, run: 15, quiet: 1.6, door: 7, stride: 0.75 },
  torch: { minutes: 7, battery: 0.6, floor: 0.06 },
  caught: { wake: { zone: 'quarters', at: [15.6, FLOOR, 0], yaw: 1.57 }, minutes: 12, calm: 16, limit: 3, drops: ['part'] },
  lamps: [['all', '!dark'], ['hall', 'power:light'], ['none']], mess: [[1, 'line'], [0.6, 'dark'], [0]],
};
