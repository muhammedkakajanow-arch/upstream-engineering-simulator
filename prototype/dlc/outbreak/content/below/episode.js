// Chapter 2, «Below the deck». Data only: the rules are in engine/, the words in locales/*/below.json.
// Metres, counted from the middle of the lower deck of the platform. Conditions: engine/rules.js.
// Fiction: where the seventh voice comes from is not said here, and nothing in it is an instruction for a real machine.
import { CREW, MARKS } from './crew.js';
import { BOXES, FLOOR as PLAN, WALLS } from './rooms.js';

const F = PLAN.y, V = -10;
/** Rooms. The first match counts. */
const spaces = [
  { id: 'under', zone: 'deck', x: [9.4, 22], z: [-12, 12], y: [-6.5, -1.2] },
  { id: 'valve', zone: 'deck', x: [12, 17.4], z: [10.4, 14], y: [-12, -6.5] },
  { id: 'jetty', zone: 'deck', x: [-60, 60], z: [-60, 60], y: [-30, -1.2] },
  { id: 'lower', zone: 'deck', x: [-60, 60], z: [-60, 60], y: [-1.2, 6.2] },
  { id: 'process', zone: 'deck', x: [-60, 60], z: [-60, 60], y: [6.2, 60] },
  { id: 'trunk', zone: 'quarters', x: [11.2, 12.8], z: [-8.4, 4.6] },
  { id: 'generator', zone: 'quarters', x: [6.9, 11.2], z: [-8.4, -2.4] },
  { id: 'electrical', zone: 'quarters', x: [6.9, 11.2], z: [-2.4, 0.6] },
  { id: 'workshop', zone: 'quarters', x: [6.9, 11.2], z: [0.6, 4.6] },
  { id: 'tank', zone: 'quarters', x: [12.8, 17.1], z: [-8.4, -5.0] },
  { id: 'compressor', zone: 'quarters', x: [12.8, 17.1], z: [-5.0, 0.6] },
  { id: 'duty', zone: 'quarters', x: [12.8, 17.1], z: [0.6, 4.6] },
  { id: 'pumps', zone: 'quarters', x: [6.9, 17.1], z: [4.6, 8.4] },
];

/**
 * Doors. at: middle of the opening; side: the wall runs along x or z. lock: bolt (opens from `from` only), never.
 * holds: while this is so, the one in the passage never gets through; shut: while this is so, nobody opens it; closer: it falls shut after that many seconds.
 */
const doors = [
  { id: 'd-switch', zone: 'deck', at: [8.62, -4.35], y: 0, side: 'x', w: 1.3, lock: 'never' },
  { id: 'd-control', zone: 'deck', at: [8.12, -4.2], y: 7, side: 'x', w: 1.2, lock: 'never' },
  { id: 'd-gen', zone: 'quarters', y: F, at: [11.2, -5.2], side: 'z', rooms: ['generator', 'trunk'] },
  { id: 'd-elec', zone: 'quarters', y: F, at: [11.2, -0.9], side: 'z', rooms: ['electrical', 'trunk'] },
  { id: 'd-shop', zone: 'quarters', y: F, at: [11.2, 2.6], side: 'z', rooms: ['workshop', 'trunk'], open: true },
  { id: 'd-tank', zone: 'quarters', y: F, at: [12.8, -6.7], side: 'z', swing: 1, rooms: ['tank', 'trunk'], closer: 3.5, holds: 'barred', shut: 'barred' },
  { id: 'd-comp', zone: 'quarters', y: F, at: [12.8, -2.2], side: 'z', swing: 1, rooms: ['compressor', 'trunk'] },
  { id: 'd-duty', zone: 'quarters', y: F, at: [12.8, 2.6], side: 'z', swing: 1, rooms: ['duty', 'trunk'], lock: 'bolt', from: 'duty', closer: 3, holds: true },
  { id: 'd-pump', zone: 'quarters', y: F, at: [12.0, 4.6], side: 'x', rooms: ['pumps', 'trunk'] },
  { id: 'd-genel', zone: 'quarters', y: F, at: [9.9, -2.4], side: 'x', swing: -1, rooms: ['generator', 'electrical'] },
  { id: 'd-shoppump', zone: 'quarters', y: F, at: [9.0, 4.6], side: 'x', rooms: ['workshop', 'pumps'] },
  { id: 'd-compduty', zone: 'quarters', y: F, at: [14.75, 0.6], side: 'x', swing: -1, rooms: ['compressor', 'duty'], lock: 'bolt', from: 'duty', closer: 3, holds: true },
];

/** Ways between the zones. side: the wall runs along x (nothing said) or z; to: where one stands afterwards; yaw 0 looks to -z, positive turns left. */
const ways = [
  { id: 'w-north', zone: 'deck', at: [12.0, F, -8.4], reach: 1.6, needs: 'northOpen', to: { zone: 'quarters', at: [12.4, F, -7.6], yaw: 3.1 } },
  { id: 'w-north-out', zone: 'quarters', at: [12.0, F, -8.35], reach: 1.5, to: { zone: 'deck', at: [12.0, F, -9.8], yaw: 0 } },
  { id: 'w-south', zone: 'deck', at: [12.0, F, 8.4], reach: 1.6, needs: 'southOpen', to: { zone: 'quarters', at: [12.0, F, 7.5], yaw: 0 } },
  { id: 'w-south-out', zone: 'quarters', at: [12.0, F, 8.35], reach: 1.5, opens: 'southOpen', to: { zone: 'deck', at: [12.0, F, 9.8], yaw: 3.14 } },
];

/** Vertical ladders (src/nav/climb.js): see content/incident/episode1.js. own: the game builds it; its hatch stands open from the start. */
const ladders = [
  { id: 'l-hatch', zone: 'deck', foot: [20.5, F, -1.6], top: 0, end: 1, out: [0, 1], pitch: 4.4 / 14, hatch: { wide: 0.9, deep: 0.9 }, tight: [0] },
  { id: 'l-valve', zone: 'deck', own: true, foot: [14.6, V, 11.35], top: F, end: F + 1.05, out: [0, 1], pitch: 5.6 / 18, land: [14.6, 10.5] },
];
/**
 * Floors that belong to the game. x, z: where one walks (two that belong together overlap); seen: the grating that is drawn;
 * rails: lines of points; hang: the bars it hangs on, up to the height `up`.
 */
const floors = [
  { id: 'north', zone: 'deck', y: F, x: [10, 20], z: [-11, -9.5], seen: [10, 20, -11, -9.5], up: -0.5, hang: [[12.0, -10.95], [18.0, -10.95], [18.0, -9.55], [10.05, -9.55]],
    rails: [[[11.3, -8.5], [11.3, -9.46], [10.04, -9.46], [10.04, -10.96], [19.96, -10.96], [19.96, -2.5], [21.16, -2.5], [21.16, 0.26], [19.96, 0.26], [19.96, 10.96], [15.06, 10.96]], [[12.7, -8.5], [12.7, -9.54], [18.64, -9.54], [18.64, 9.54], [12.7, 9.54], [12.7, 8.5]], [[14.14, 10.96], [10.04, 10.96], [10.04, 9.46], [11.3, 9.46], [11.3, 8.5]]] },
  { id: 'north-porch', zone: 'deck', y: F, x: [11.3, 12.7], z: [-10.6, -8.4], seen: [11.3, 12.7, -9.5, -8.52] },
  { id: 'east', zone: 'deck', y: F, x: [18.6, 20], z: [-11, 11], seen: [18.6, 20, -9.5, 9.5], up: -0.5, hang: [[18.65, 0], [21.15, 0], [19.95, -8.9], [19.95, 8.9]] },
  { id: 'bay', zone: 'deck', y: F, x: [19.2, 21.2], z: [-2.54, 0.3], seen: [20, 21.2, -2.54, 0.3] },
  { id: 'south', zone: 'deck', y: F, x: [10, 20], z: [9.5, 11], seen: [10, 20, 9.5, 11], up: -0.5, hang: [[12.0, 10.95], [18.0, 10.95], [18.0, 9.55], [10.05, 9.55]] },
  { id: 'south-porch', zone: 'deck', y: F, x: [11.3, 12.7], z: [8.4, 10.6], seen: [11.3, 12.7, 8.52, 9.5] },
  { id: 'valve', zone: 'deck', y: V, x: [12.6, 16.6], z: [11, 13.2], seen: [12.6, 16.6, 11, 13.2], up: F - 0.1, hang: [[12.65, 11.05], [16.55, 11.05]],
    rails: [[[14.14, 11.04], [12.64, 11.04], [12.64, 13.16], [16.56, 13.16], [16.56, 11.04], [15.06, 11.04]]] },
  { id: 'valve-corner', zone: 'deck', y: V, x: [12.6, 13.4], z: [12.4, 13.2], seen: [12.6, 12.7, 13.1, 13.2], up: -0.5, hang: [[12.65, 13.15], [16.55, 13.15]] },
];

/** Things one can use. do: effects (engine/game.js). hold: seconds of work with the button pressed. */
const spots = [
  // outside
  { id: 's-hood', zone: 'deck', at: [10.95, F + 1.4, -8.6], reach: 1.8, talk: 'hood', when: '!northOpen' },
  { id: 's-ekdal', zone: 'deck', at: [16.4, F + 1.2, 10.2], reach: 2.3, talk: 'ekdal', person: 'ekdal' },
  { id: 's-valve', zone: 'deck', at: [13.9, V + 1.2, 12.5], reach: 1.8, hold: 5, noise: 5, when: ['in:valve', 'item:wheel', '!fuel'], do: [{ take: 'wheel' }, { flag: 'fuel' }, { sound: 'hatch' }] },
  { id: 's-valve0', zone: 'deck', at: [13.9, V + 1.2, 12.5], reach: 1.8, when: ['in:valve', '!item:wheel', '!fuel'], do: [{ say: 'valve', by: 'self' }] },
  { id: 's-tag', zone: 'deck', at: [16.4, V + 1.0, 12.0], reach: 1.6, note: 'valvetag', when: 'in:valve' },
  // the room of the shift
  { id: 's-knock', zone: 'quarters', at: [12.75, F + 1.3, 2.6], reach: 1.75, hold: 1.5, noise: 8, when: ['in:trunk', '!met:brandt'], do: [{ door: 'd-duty', open: true }, { flag: 'knocked' }] },
  { id: 's-brandt', zone: 'quarters', at: [13.75, F + 1.2, 1.75], reach: 2.0, talk: 'brandt', person: 'brandt', when: 'in:duty' },
  { id: 's-idris', zone: 'quarters', at: [14.4, F + 1.2, 2.45], reach: 1.8, talk: 'idris', person: 'idris', when: 'in:duty' },
  { id: 's-ilin', zone: 'quarters', at: [16.35, F + 1.2, 1.95], reach: 1.8, talk: 'ilin', person: 'ilin', when: 'in:duty' },
  { id: 's-novy', zone: 'quarters', at: [14.3, F + 1.2, 4.05], reach: 1.8, talk: 'novy', person: 'novy', when: 'in:duty' },
  { id: 's-list', zone: 'quarters', at: [13.6, F + 1.5, 4.5], reach: 1.6, panel: 'board', when: ['in:duty', 'met:brandt'] },
  { id: 's-hours', zone: 'quarters', at: [15.15, F + 0.9, 2.2], reach: 1.6, note: 'hours', when: ['in:duty', 'met:brandt'] },
  { id: 'q-bin', zone: 'quarters', at: [13.15, F + 0.35, 4.3], reach: 1.4, hold: 2, search: true, noise: 2.5, when: ['in:duty', 'met:brandt'], do: [{ note: 'bandage' }] },
  // the passage
  { id: 's-phone', zone: 'quarters', at: [12.7, F + 1.35, 1.25], reach: 1.4, talk: 'phone', when: ['in:trunk', 'told:bell', '!barred', '!rings'] },
  { id: 's-bar', zone: 'quarters', at: [12.74, F + 1.15, -6.7], reach: 1.6, when: ['in:trunk', 'threat:tank', 'door:d-tank=closed', '!barred'], do: [{ flag: 'barred' }, { sound: 'bolt', reach: 3 }] },
  { id: 's-behind', zone: 'quarters', at: [12.74, F + 1.3, -6.7], reach: 1.5, talk: 'copy', when: ['in:trunk', 'barred'] },
  // the work
  { id: 's-wheel', zone: 'quarters', at: [7.45, F + 0.95, 2.55], reach: 1.8, item: 'wheel', when: ['in:workshop', '!fuel'] },
  { id: 's-south', zone: 'quarters', at: [12.0, F + 1.1, 8.3], reach: 1.6, when: ['in:pumps', '!southOpen'], do: [{ flag: 'southOpen' }, { sound: 'bolt', reach: 9 }] },
  { id: 's-air', zone: 'quarters', at: [15.62, F + 1.15, 0.3], reach: 1.6, hold: 6, noise: 11, when: ['in:compressor', '!air'], do: [{ flag: 'air' }, { sound: 'hiss' }] },
  { id: 's-demir', zone: 'quarters', at: [7.4, F + 1.0, -7.9], reach: 1.8, talk: 'demir', person: 'demir', when: 'in:generator' },
  { id: 's-start', zone: 'quarters', at: [10.4, F + 1.3, -7.6], reach: 1.6, hold: 8, noise: 9, when: ['in:generator', '!running', '!calm:demir'], needs: ['fuel', 'air'], why: 'gauges', do: [{ flag: 'running' }] },
  { id: 's-start2', zone: 'quarters', at: [10.4, F + 1.3, -7.6], reach: 1.6, hold: 4, noise: 6, when: ['in:generator', '!running', 'calm:demir'], needs: ['fuel', 'air'], why: 'gauges', do: [{ flag: 'running' }] },
  { id: 's-lines', zone: 'quarters', at: [7.75, F + 1.35, -0.9], reach: 1.9, panel: 'power', when: ['in:electrical', 'running', '!power'] },
  { id: 's-lines0', zone: 'quarters', at: [7.75, F + 1.35, -0.9], reach: 1.7, when: ['in:electrical', '!running'], do: [{ say: 'panel', by: 'self' }] },
  // things one can find
  { id: 's-burn', zone: 'quarters', at: [9.95, F + 1.3, 4.45], reach: 1.5, note: 'burn', when: 'in:workshop' },
  { id: 'q-medicine', zone: 'quarters', at: [10.9, F + 1.3, 3.5], reach: 1.5, hold: 2.5, search: true, noise: 3.5, when: 'in:workshop', do: [{ item: 'drops' }] },
  { id: 'q-shelf', zone: 'quarters', at: [8.5, F + 1.2, 1.0], reach: 1.5, hold: 2.5, search: true, noise: 4, when: 'in:workshop', do: [{ kit: 'wedge' }] },
  { id: 's-wall', zone: 'quarters', at: [13.0, F + 1.45, -7.8], reach: 1.6, note: 'wall', when: 'in:tank' },
  { id: 's-battery1', zone: 'quarters', at: [13.25, F + 0.7, -4.6], reach: 1.6, item: 'battery', when: 'in:compressor' },
  { id: 's-battery2', zone: 'quarters', at: [16.4, F + 1.2, 5.3], reach: 1.7, item: 'battery', when: 'in:pumps' },
  // hiding places
  { id: 'h-lockers', zone: 'quarters', at: [10.2, F + 1.0, 1.0], reach: 1.4, hide: true, when: 'in:workshop' },
  { id: 'h-genset', zone: 'quarters', at: [7.45, F + 0.6, -5.4], reach: 1.2, hide: true, when: 'in:generator' },
  { id: 'h-drum', zone: 'quarters', at: [8.65, F + 0.6, 0.25], reach: 1.3, hide: true, when: 'in:electrical' },
  { id: 'h-caisson', zone: 'quarters', at: [12.0, F + 0.7, 6.2], reach: 0.9, hide: true, when: 'in:pumps' },
];

/** People one sees: see content/incident/episode1.js. */
const people = [
  { id: 'ilin', zone: 'quarters', at: [16.35, F, 1.95], yaw: 1.57, pose: 'wall', talk: 'still', blind: true, still: true, when: '!given:drops' }, // the light hurts
  { id: 'ilin', zone: 'quarters', at: [16.35, F, 1.95], yaw: -1.2, pose: 'wait', talk: 'talk', when: 'given:drops' },
  { id: 'novy', zone: 'quarters', at: [14.3, F, 4.05], yaw: 2.9, pose: 'still', talk: 'talk', nodes: { hand: 'show' }, sees: 7, wear: { glove: '#7a5a3a' } },
];
/** People with a mind of their own (engine/people.js). */
const movers = {
  brandt: { zone: 'quarters', at: [13.75, F, 1.75], yaw: -0.9, start: 'door', hear: 'wait', nodes: { hello: 'ward' }, sees: 4, modes: { door: { pose: 'wait', yaw: -0.9, hears: 1.2 } } },
  idris: { zone: 'quarters', at: [14.4, F, 2.45], yaw: 1.57, start: 'desk', hear: 'wait', sees: 3, modes: { desk: { round: [{ at: [14.4, F, 2.45], yaw: 1.57, pose: 'work', stay: 26 }, { at: [14.4, F, 2.45], yaw: 0.7, pose: 'hark', stay: 6 }], speed: 1.0, hears: 0.8 } } },
  ekdal: {
    zone: 'deck', at: [16.4, F, 10.25], yaw: 3.14, start: 'cold', hear: 'fear', sees: 9, taken: [{ flag: 'lost:ekdal' }, { sound: 'cough' }, { say: 'ekdalLost', by: 'self' }],
    modes: {
      cold: { round: [{ at: [16.4, F, 10.25], yaw: 3.14, pose: 'ward', stay: 11 }, { at: [18.9, F, 10.25], yaw: 0.6, pose: 'ward', stay: 5 }], speed: 1.1, mind: 4.5, hears: 0.8 },
      wait: { pose: 'fear', scared: 'panic', hears: 1, prey: true },
      follow: { follow: true, prey: true, left: 'wait', exits: {
        'w-south': [{ who: 'ekdal', mode: 'follow', zone: 'quarters', to: [12.3, F, 7.75] }], 'w-south-out': [{ who: 'ekdal', mode: 'follow', zone: 'deck', to: [12.2, F, 9.3] }],
        'w-north': [{ who: 'ekdal', mode: 'follow', zone: 'quarters', to: [12.3, F, -7.75] }], 'w-north-out': [{ who: 'ekdal', mode: 'follow', zone: 'deck', to: [12.2, F, -9.3] }],
      } },
      home: { path: [[13.6, F, 2.6], [14.5, F, 1.55], [15.5, F, 1.25]], speed: 1.3, then: 'sits' }, sits: { pose: 'spent', yaw: -0.5, hears: 0.4 },
      away: { path: [[14.0, F, 1.7], [14.75, F, 1.35], [14.75, F, -0.3], [14.5, F, -1.3]], speed: 1.4, then: 'kept' }, kept: { pose: 'wait', yaw: 0.2, hears: 0.8 },
    },
  },
  demir: {
    zone: 'quarters', at: [7.4, F, -7.9], yaw: 0.4, start: 'hide', hear: 'fear', nodes: { hide: 'hide', no: 'hide' }, sees: 5,
    modes: {
      hide: { pose: 'hide', low: true, scared: 'hide', hears: 1 }, comes: { path: [[7.42, F, -7.9], [7.42, F, -3.75], [9.6, F, -3.75], [9.65, F, -6.95]], speed: 1.7, then: 'ready' },
      ready: { pose: 'work', yaw: 2.7, hears: 0.7 },
    },
  },
};
/** Telephones that can be rung from the room of the shift. */
const phones = { tank: [13.7, -7.95], pumps: [10.15, 5.1], generator: [10.6, -6.6] };

const inside = '!zone:deck';
/** What happens by itself, once each, in this order. after: seconds between the condition and the effects. */
const events = [
  { id: 'e-start', do: [{ goal: 'toHatch' }, { say: 'saar1', by: 'saar' }, { if: 'has:tag', item: 'tag23' }] },
  { id: 'e-start2', after: 11, do: [{ say: 'saar2', by: 'saar' }] },
  { id: 'e-hatch', when: 'in:under', after: 1, do: [{ say: 'under', by: 'self' }, { goal: 'toNorth' }, { checkpoint: true }] },
  { id: 'e-cough', when: ['in:under', '!met:ekdal'], after: 7, do: [{ sound: 'cough', at: [16.4, 10.2] }, { say: 'south', by: 'self' }] },
  { id: 'e-north', when: 'northOpen', do: [{ sound: 'bolt' }, { goal: 'toDuty' }] },
  { id: 'e-trunk', when: 'in:trunk', after: 1, do: [{ say: 'trunk', by: 'self' }] },
  { id: 'e-met', when: 'met:brandt', do: [{ goal: 'toWheel' }, { checkpoint: true }] },
  { id: 'e-knock', when: ['met:brandt', 'in:duty'], after: 5, do: [{ sound: 'knock', at: [12.7, 2.6] }, { say: 'copy1', by: 'copy' }] },
  { id: 'e-threat', when: ['met:brandt', 'in:duty'], after: 7, do: [{ threat: 'tank', calm: 14 }] },
  { id: 'e-walks', when: ['met:brandt', '!in:duty', inside], after: 6, do: [{ say: 'walks', by: 'idris' }] },
  { id: 'e-wheel', when: 'item:wheel', do: [{ if: '!fuel', goal: 'toValve' }] },
  { id: 'e-south', when: 'southOpen', do: [{ checkpoint: true }] },
  { id: 'e-fuel', when: 'fuel', do: [{ say: 'fuel', by: 'self' }, { if: '!air', goal: 'toAir' }, { if: 'air', goal: 'toStart' }, { checkpoint: true }] },
  { id: 'e-air', when: 'air', do: [{ say: 'air', by: 'self' }, { if: 'fuel', goal: 'toStart' }, { if: ['!fuel', 'item:wheel'], goal: 'toValve' }, { checkpoint: true }] },
  { id: 'e-running', when: 'running', do: [{ sound: 'engine' }, { power: { light: true, vent: true } }, { goal: 'toLines' }, { checkpoint: true }] },
  { id: 'e-running2', when: 'running', after: 4, do: [{ say: 'light', by: 'idris' }] },
  { id: 'e-power', when: 'power', do: [{ goal: 'toBrandt' }, { if: 'power:heli', flag: 'line:heli' }, { if: 'power:flood', flag: 'line:flood' }, { if: 'power:radio', flag: 'line:radio' }, { if: 'power:crane', flag: 'line:crane' }, { checkpoint: true }] },
  { id: 'e-power2', when: 'power', after: 3, do: [{ say: 'saar3', by: 'saar' }] },
  { id: 'e-barred', when: 'barred', do: [{ threat: false }, { checkpoint: true }] },
  { id: 'e-barred2', when: 'barred', after: 1.6, do: [{ sound: 'push', at: [12.8, -6.7] }, { say: 'copy2', by: 'copy' }] },
  { id: 'e-barred3', when: ['barred', 'in:trunk'], after: 14, do: [{ say: 'copy3', by: 'copy' }] },
  { id: 'e-safe', when: { any: ['safe:ekdal', 'kept:ekdal'] }, do: [{ checkpoint: true }] },
];

/** Where to go; the first line that fits counts. */
const HATCH = [20.5, 1.1, -1.6], STAIRS = [8.6, -17, -16], DOWN = [14.6, F + 1.1, 11.35];
/** To a place in the module, from wherever one is. */
const into = (at) => [{ when: 'zone:quarters', at }, { when: 'in:lower', at: HATCH }, { when: 'in:valve', at: [14.6, V + 1.1, 11.35] }, { when: 'in:jetty', at: STAIRS }, { when: 'southOpen', way: 'w-south' }, { when: 'northOpen', way: 'w-north' }, { at: [10.95, F + 1.4, -8.6] }];
const goals = {
  toHatch: [{ when: 'in:jetty', at: STAIRS }, { at: HATCH }],
  toNorth: into([12.8, F + 1.1, 2.6]),
  toDuty: into([12.8, F + 1.1, 2.6]),
  toWheel: into([7.45, F + 1, 2.55]),
  toValve: [{ when: ['!item:wheel', '!lies:wheel'], at: [7.45, F + 1, 2.55] }, { when: '!item:wheel', dropped: 'wheel' }, { when: ['zone:quarters', '!southOpen'], at: [12.0, F + 1.1, 8.3] }, { when: 'zone:quarters', way: 'w-south-out' }, { when: 'in:valve', at: [13.9, V + 1.2, 12.5] }, { when: 'in:lower', at: HATCH }, { when: 'in:jetty', at: STAIRS }, { at: DOWN }],
  toAir: into([15.62, F + 1.15, 0.3]),
  toStart: into([10.4, F + 1.3, -7.6]),
  toLines: into([7.75, F + 1.35, -0.9]),
  toBrandt: into([13.75, F + 1.2, 1.75]),
};

/** Conversations: see content/incident/episode1.js. */
const go = { id: 'go' };
const talks = {
  hood: {
    start: [{ node: 'hello' }],
    nodes: {
      hello: { by: 'brandt', options: [{ id: 'c22', to: 'good' }, { id: 'c23', to: 'bad' }, { id: 'tag', to: 'tag', when: 'item:tag23' }, { id: 'not', to: 'honest' }] },
      good: { by: 'brandt', do: [{ flag: 'northOpen' }, { trust: 'brandt', add: 1 }], options: [go] },
      tag: { by: 'brandt', do: [{ flag: 'northOpen' }, { flag: 'told:tag' }, { trust: 'brandt', add: 1 }], options: [go] },
      honest: { by: 'brandt', do: [{ flag: 'northOpen' }], options: [go] },
      bad: { by: 'brandt', options: [{ id: 'cold', to: 'angry' }, { id: 'back', to: 'stay' }] },
      angry: { by: 'brandt', do: [{ flag: 'northOpen' }], options: [go] }, stay: { by: 'brandt', do: [{ flag: 'northOpen' }], options: [go] },
    },
  },
  brandt: {
    start: [{ when: ['who:ekdal=follow', 'in:duty'], node: 'two' }, { when: 'power', node: 'final' }, { when: 'running', node: 'lines' }, { when: 'met:brandt', node: 'again' }, { node: 'hello' }],
    nodes: {
      hello: { by: 'brandt', do: [{ door: 'd-duty', open: false }], options: [{ id: 'two', to: 'twins' }, { id: 'diesel', to: 'diesel' }] },
      twins: { by: 'brandt', options: [{ id: 'which', to: 'which' }, { id: 'diesel', to: 'diesel' }] },
      which: { by: 'brandt', options: [{ id: 'diesel', to: 'diesel' }] },
      diesel: { by: 'brandt', do: [{ flag: 'met:brandt' }], options: [{ id: 'how', to: 'stay' }, { id: 'ok' }] },
      stay: { by: 'brandt', options: [{ id: 'ok' }] },
      again: { by: 'brandt', options: [{ id: 'ill', to: 'ill' }, { id: 'boat', to: 'boat', when: ['trust:brandt', '!secret:boat'] }, go] },
      ill: { by: 'brandt', options: [{ id: 'boat', to: 'boat', when: ['trust:brandt', '!secret:boat'] }, go] },
      boat: { by: 'brandt', do: [{ flag: 'secret:boat' }], options: [go] },
      lines: { by: 'brandt', options: [{ id: 'boat', to: 'boat', when: ['trust:brandt', '!secret:boat'] }, go] },
      two: { by: 'brandt', options: [{ id: 'tag', to: 'in', when: 'note:valvetag' }, { id: 'tape', to: 'in', when: 'heard:tape' }, { id: 'word', to: 'in', when: 'trust:brandt' }, { id: 'leave', to: 'kept' }] },
      in: { by: 'brandt', do: [{ flag: 'safe:ekdal' }, { who: 'ekdal', mode: 'home' }], options: [go] },
      kept: { by: 'brandt', do: [{ flag: 'kept:ekdal' }, { door: 'd-compduty', open: true }, { who: 'ekdal', mode: 'away' }], options: [go] },
      final: { by: 'brandt', options: [{ id: 'novy', to: 'novy' }, { id: 'ilin', to: 'ilin' }, { id: 'ekdal', to: 'ekdal', when: 'safe:ekdal' }, { id: 'none', to: 'none' }, { id: 'boat', to: 'boat', when: ['trust:brandt', '!secret:boat'] }, { id: 'later' }] },
      novy: { by: 'novy', options: [{ id: 'yes', do: [{ flag: 'stays:novy' }, { end: 'up' }] }, { id: 'no', to: 'final' }] },
      ilin: { by: 'ilin', options: [{ id: 'yes', do: [{ flag: 'stays:ilin' }, { end: 'up' }] }, { id: 'no', to: 'final' }] },
      ekdal: { by: 'ekdal', options: [{ id: 'yes', do: [{ flag: 'stays:ekdal' }, { end: 'up' }] }, { id: 'no', to: 'final' }] },
      none: { by: 'brandt', options: [{ id: 'yes', do: [{ end: 'up' }] }, { id: 'no', to: 'final' }] },
    },
  },
  idris: {
    start: [{ when: 'running', node: 'lit' }, { when: 'met:idris', node: 'again' }, { when: 'met:brandt', node: 'hello' }, { node: 'busy' }],
    nodes: {
      busy: { by: 'idris', options: [go] },
      hello: { by: 'idris', do: [{ flag: 'met:idris' }], options: [{ id: 'tape', to: 'tape' }, { id: 'bell', to: 'bell' }, go] },
      tape: { by: 'idris', do: [{ flag: 'heard:tape' }], options: [{ id: 'bell', to: 'bell', when: '!told:bell' }, go] },
      bell: { by: 'idris', do: [{ flag: 'told:bell' }], options: [{ id: 'tape', to: 'tape', when: '!heard:tape' }, go] },
      again: { by: 'idris', options: [{ id: 'tape', to: 'tape', when: '!heard:tape' }, { id: 'bell', to: 'bell', when: '!barred' }, go] },
      lit: { by: 'idris', options: [{ id: 'tape', to: 'tape', when: '!heard:tape' }, { id: 'bell', to: 'bell', when: ['!told:bell', '!barred'] }, go] },
    },
  },
  phone: {
    start: [{ node: 'where' }],
    nodes: {
      where: { by: 'idris', options: [{ id: 'tank', to: 'rings', do: [{ ring: 'tank' }] }, { id: 'pumps', to: 'rings', do: [{ ring: 'pumps' }] }, { id: 'gen', to: 'rings', do: [{ ring: 'generator' }] }, go] },
      rings: { by: 'idris', options: [go] },
    },
  },
  ilin: {
    start: [{ when: 'given:drops', node: 'thanks' }, { when: 'met:ilin', node: 'again' }, { node: 'hello' }],
    nodes: {
      hello: { by: 'ilin', do: [{ flag: 'met:ilin' }], options: [{ id: 'eyes', to: 'eyes' }, { id: 'give', to: 'give', when: 'item:drops' }, go] },
      eyes: { by: 'ilin', do: [{ flag: 'told:drops' }], options: [{ id: 'give', to: 'give', when: 'item:drops' }, go] },
      again: { by: 'ilin', options: [{ id: 'eyes', to: 'eyes', when: '!told:drops' }, { id: 'give', to: 'give', when: 'item:drops' }, go] },
      give: { by: 'ilin', do: [{ take: 'drops' }, { flag: 'given:drops' }, { trust: 'ilin', add: 1 }], options: [go] },
      thanks: { by: 'ilin', options: [go] },
    },
  },
  novy: {
    start: [{ when: 'met:novy', node: 'again' }, { node: 'hello' }],
    nodes: {
      hello: { by: 'novy', do: [{ flag: 'met:novy' }], options: [{ id: 'c22', to: 'c22' }, { id: 'c23', to: 'c23' }, { id: 'hand', to: 'hand', when: { any: ['note:burn', 'note:bandage', 'given:drops'] } }, go] },
      c22: { by: 'novy', options: [{ id: 'hand', to: 'hand', when: { any: ['note:burn', 'note:bandage', 'given:drops'] } }, go] },
      c23: { by: 'novy', do: [{ flag: 'told:23' }], options: [{ id: 'hand', to: 'hand', when: { any: ['note:burn', 'note:bandage', 'given:drops'] } }, go] },
      hand: { by: 'novy', do: [{ flag: 'saw:hand' }], options: [go] },
      again: { by: 'novy', options: [{ id: 'hand', to: 'hand', when: ['!saw:hand', { any: ['note:burn', 'note:bandage', 'given:drops'] }] }, go] },
    },
  },
  ekdal: {
    start: [{ when: 'safe:ekdal', node: 'safe' }, { when: 'kept:ekdal', node: 'kept' }, { when: 'who:ekdal=follow', node: 'along' }, { when: 'who:ekdal=wait', node: 'back' }, { when: 'met:ekdal', node: 'again' }, { node: 'hello' }],
    nodes: {
      hello: { by: 'ekdal', do: [{ flag: 'met:ekdal' }], options: [{ id: 'inside', to: 'inside' }, { id: 'proof', to: 'proof' }, { id: 'come', to: 'come', when: 'southOpen' }, go] },
      inside: { by: 'ekdal', options: [{ id: 'proof', to: 'proof' }, { id: 'come', to: 'come', when: 'southOpen' }, go] },
      proof: { by: 'ekdal', do: [{ flag: 'told:valve' }], options: [{ id: 'come', to: 'come', when: 'southOpen' }, go] },
      again: { by: 'ekdal', options: [{ id: 'proof', to: 'proof', when: '!told:valve' }, { id: 'come', to: 'come', when: 'southOpen' }, go] },
      come: { by: 'ekdal', do: [{ if: '!led:ekdal', trust: 'ekdal', add: 1 }, { flag: 'led:ekdal' }, { who: 'ekdal', mode: 'follow' }], options: [go] },
      along: { by: 'ekdal', options: [{ id: 'wait', do: [{ who: 'ekdal', mode: 'wait' }] }, go] },
      back: { by: 'ekdal', options: [{ id: 'come', to: 'come' }, go] },
      safe: { by: 'ekdal', options: [go] }, kept: { by: 'ekdal', options: [go] },
    },
  },
  demir: {
    start: [{ when: 'running', node: 'runs' }, { when: 'calm:demir', node: 'ready' }, { node: 'hide' }],
    nodes: {
      hide: { by: 'demir', do: [{ flag: 'met:demir' }], options: [{ id: 'number', to: 'calm' }, { id: 'loud', to: 'no' }, go] },
      no: { by: 'demir', do: [{ if: '!pushed:demir', trust: 'demir', add: -1 }, { flag: 'pushed:demir' }, { sound: 'sob', at: [7.4, -7.9], reach: 10 }], options: [{ id: 'number', to: 'calm' }, go] },
      calm: { by: 'demir', do: [{ flag: 'calm:demir' }, { trust: 'demir', add: 1 }, { who: 'demir', mode: 'comes' }], options: [go] },
      ready: { by: 'demir', options: [go] }, runs: { by: 'demir', options: [go] },
    },
  },
  // answers through the door
  copy: {
    start: [{ when: 'asked:copy', node: 'again' }, { node: 'hello' }],
    nodes: {
      hello: { by: 'copy', options: [{ id: 'who', to: 'who' }, { id: 'count', to: 'count' }, go] },
      who: { by: 'copy', do: [{ flag: 'asked:copy' }], options: [{ id: 'count', to: 'count' }, go] },
      count: { by: 'copy', do: [{ flag: 'asked:copy' }], options: [{ id: 'who', to: 'who' }, go] },
      again: { by: 'copy', options: [{ id: 'who', to: 'who' }, go] },
    },
  },
};

/** The one in the passage looks like Ekdal, in the coverall of the mechanic. ill: how much the skin shows; it shows nothing. */
const threat = {
  zone: 'quarters', figure: 'ekdal', wear: { suit: { colour: '#1d2b40', second: '#5d6468', bands: 1 } }, ill: 0,
  round: ['trunk', 'pumps', 'workshop', 'electrical', 'generator', 'trunk', 'compressor', 'tank'],
  posts: [{ room: 'tank', at: [14.0, -7.9] }, { room: 'compressor', at: [14.3, -2.6] }, { room: 'generator', at: [10.0, -4.9] }, { room: 'pumps', at: [9.4, 5.5] }, { room: 'pumps', at: [14.3, 5.6] }, { room: 'trunk', at: [12.0, -7.0] }],
  pillars: [[11, 6.2, 0.75], [13, 6.2, 0.75]], // the caissons
  speed: { patrol: 1.2, search: 1.9, chase: 3.8 },
  sight: { dark: 3.0, light: 5.5, torch: 5, quiet: 0.8, behind: 1.3 },
  doorDamping: 4, masking: 0.45, openDoor: 2.4, giveUp: 3.5, listen: 2.4, look: 5, confused: 3, pause: 2.6, follow: 3,
};

export const EPISODE = {
  id: 'below-1', begins: 3 * 60 + 5, crew: CREW, marks: MARKS, tags: 22,
  start: { zone: 'deck', at: [6.8, 0, 2.6], yaw: -1.57, state: { flags: { dark: true }, power: { heli: false, flood: false, radio: false, crane: false, light: false, vent: false }, torch: { on: true, charge: 0.85 } } },
  plan: { floor: PLAN, walls: WALLS, boxes: BOXES },
  spaces, doors, passages: [], ways, ladders, floors, spots, people, movers, cams: [], phones, events, goals, talks, threat, examine: ['tag23', 'wheel', 'drops'],
  lines: ['heli', 'flood', 'radio', 'crane'], choose: 2,
  noise: { walk: 6.5, run: 15, quiet: 1.6, door: 7, stride: 0.75 },
  torch: { minutes: 8, battery: 0.6, floor: 0.06 },
  caught: { wake: { zone: 'quarters', at: [13.5, F, 3.3], yaw: -1.2 }, minutes: 12, calm: 16, limit: 3, drops: ['wheel'] },
  lamps: [['all', 'power:light'], ['none']], mess: [[1]],
  /** What the end tells about, and what the next chapter gets to know (engine/game.js, finish). */
  tells: {
    stays: [['novy', 'stays:novy'], ['ilin', 'stays:ilin'], ['ekdal', 'stays:ekdal'], ['none']],
    ekdal: [['in', 'safe:ekdal'], ['kept', 'kept:ekdal'], ['lost', 'lost:ekdal'], ['met', 'met:ekdal'], ['out']],
    demir: [['calm', 'calm:demir'], ['alone']], copy: [['barred', 'barred'], ['free']],
    radio: [['on', 'power:radio'], ['off']], heli: [['on', 'power:heli'], ['off']],
  },
  hands: ['stays:novy', 'stays:ilin', 'stays:ekdal', 'safe:ekdal', 'kept:ekdal', 'lost:ekdal', 'calm:demir', 'barred', 'line:heli', 'line:flood', 'line:radio', 'line:crane', 'secret:boat', 'told:tag', 'told:23', 'saw:hand', 'given:drops', 'count:22', 'count:23', 'has:tag', 'rand:in', 'rand:out', 'safe:tarr', 'safe:santos', 'lost:santos'],
};
