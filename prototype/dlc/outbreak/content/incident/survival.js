// Episode 1 as «Survival»: the same place, another night. The supply boat is back and cannot stay; four people have not
// come out. Data only, on top of episode1.js: the rules it adds are in engine/game.js (`rules`), the words in locales/*/survival.json.
// Nobody fights: one runs, shuts doors, wedges them, hides, leads people out. Fiction; every number is chosen for the game.
import { EPISODE as E } from './episode1.js';

const Y = E.plan.floor.y;
/** From the after end of the process deck down to the boat; from the pumps; from the desk; from the crane. */
const STAIRS = [[13.73, 7, 14.42], [13.73, 7, 16.67], [13.42, 7, 16.82], [8.48, 3.5, 16.82], [8.48, 3.5, 15.92], [11.92, 1.17, 15.92], [12.98, 0.19, 15.77], [13.57, 0, 15.77], [13.73, 0, 15.48], [13.73, 0, 12.77], [13.42, 0, 12.17], [7.73, 0, 6.47], [7.42, 0, 5.27], [7.42, 0, -2.23], [6.52, 0, -3.13], [6.52, 0, -6.88], [5.17, 0, -8.22], [5.02, 0, -8.97], [5.02, 0, -12.28], [7.42, 0, -14.53]];
const JETTY = [[7.42, 0, -16.18], [8.17, 0, -16.93], [10.27, -1.53, -16.93], [13.27, -4.4, -16.93], [13.42, -4.4, -16.63], [13.42, -4.4, -15.88], [11.32, -5.93, -15.88], [8.17, -8.8, -15.88], [8.17, -8.8, -16.77], [10.27, -10.33, -16.77], [13.42, -13.2, -16.77], [13.42, -13.2, -15.88], [11.32, -14.73, -15.88], [8.48, -17.6, -15.88], [7.42, -17.6, -14.68], [5.02, -17.6, -14.68], [4.42, -17.6, -14.23], [-3.23, -17.6, -14.23]];
const DOWN = [...STAIRS, ...JETTY];
const PUMPS = [[3.07, 0, -7.78], [3.07, 0, -13.18], [3.67, 0, -13.78], [6.52, 0, -13.78], [7.42, 0, -14.53], ...JETTY];
const DESK = [[9.95, 7.03, -7.2], [8.92, 7.03, -5.7], [8.32, 7.03, -4.78], [8.32, 7, -4.33], [8.48, 7, -0.13], [8.02, 7, 0.18], [6.38, 7, 1.82], [6.38, 7, 6.93], [4.57, 7, 8.72], [4.57, 7, 11.13], [10.13, 7, 11.13], ...DOWN];

const gone = { gone: true };
const { saar, vild, tarr, tan, santos } = E.movers, kool = E.people.find((p) => p.id === 'kool');
/** Out of the quarters, through the lobby or the fire door, and then down by themselves. */
const leaving = (id, speed) => ({
  exits: { 'w-out': [{ who: id, mode: 'out', zone: 'deck', to: [13.3, 7, -0.3] }], 'w-fire-out': [{ who: id, mode: 'aft', zone: 'deck', to: [20.5, 7, 13.82] }] },
  out: { path: [[13.3, 7, -0.3], ...santos.modes.out.path.slice(1), [12.82, 7, 13.52], [13.57, 7, 14.27], ...DOWN], speed, then: 'aboard' }, aft: { path: [[20.5, 7, 13.82], [14.32, 7, 13.82], ...DOWN], speed, then: 'aboard' },
});
const takes = (id) => [{ flag: 'lost:' + id }, { sound: 'cough' }, { say: id + 'Gone', by: 'self' }];
const follows = (id, speed, mode, modes) => { const { exits, out, aft } = leaving(id, speed); return { ...modes, follow: { follow: true, prey: true, left: 'wait', exits, ...mode }, out, aft, aboard: gone }; };

const movers = {
  saar: { ...saar, modes: { ...saar.modes, down: { path: DESK, speed: 2.7, then: 'aboard' }, aboard: gone } },
  vild: { ...vild, modes: { ...vild.modes, down: { path: [[9.67, 7, 10.67], ...DOWN], speed: 2.7, then: 'aboard' }, aboard: gone } },
  tarr: { ...tarr, at: [3.07, 0, -7.75], start: 'panic', nodes: { dark: 'fear', wrong: 'panic' }, modes: { panic: tarr.modes.panic, down: { path: PUMPS, speed: 2.6, then: 'aboard' }, aboard: gone } },
  santos: { ...santos, start: 'hide', taken: takes('santos'), modes: follows('santos', 2.6, {}, { hide: santos.modes.hide, wait: santos.modes.wait }) },
  // says again what one says, is in no hurry, hums; the one in the corridor walks past her
  tan: { ...tan, at: [25.0, Y, 8.0], yaw: 1.57, nodes: { come: 'still' }, modes: follows('tan', 1.9, { pace: 2.3, prey: false, hum: 8, steady: 'still' }, { stands: { ...tan.modes.stands, yaw: -1.2, alone: { beyond: 3, pose: 'wall', yaw: 1.57 } }, wait: { pose: 'still', hears: 0 } }) },
  // cannot get up before the medic has helped, and is slow afterwards
  kool: { zone: 'quarters', at: kool.at, yaw: kool.yaw, start: 'bed', lie: kool.lie, still: true, sees: 3, ill: 0.7, wear: kool.wear, taken: takes('kool'), modes: follows('kool', 1.7, { pace: 1.75 }, { bed: { pose: 'bed', hears: 0 }, wait: { pose: 'spent', scared: 'fear', hears: 0.6, prey: true } }) },
};

const keep = (...ids) => ids.map((id) => E.spots.find((p) => p.id === id));
/** Red bottles that hang in the rooms: spot, room, foot. */
const BOTTLES = [
  ['x-spray1', 'lobby', 14.9, 7, 1.23], ['x-spray2', 'mess', 18.95, 7, 1.56], ['x-spray3', 'corridor', 19.76, 7, -5.5], ['x-spray4', 'corridor', 21.64, 7, 12.45], ['x-spray5', 'drying', 19.44, 7, -6.5],
  ['x-spray6', 'control', 9.0, 7.03, -4.5], ['x-spray7', 'switchroom', 9.6, 0, -4.7],
];
const search = (id, act) => ({ ...E.spots.find((p) => p.id === id), do: act });
const spots = [
  { ...keep('s-saar')[0], talk: 'x-saar' }, { ...keep('s-vild')[0], talk: 'x-vild', when: 'who:vild=post' },
  { ...keep('s-tarr')[0], talk: 'x-tarr', when: 'who:tarr=panic' }, { ...keep('s-tan')[0], talk: 'x-tan' }, ...keep('s-santos'),
  { ...keep('s-kool')[0], talk: 'x-kool', person: 'kool' }, { ...keep('s-odell')[0], talk: 'x-odell' },
  { id: 'x-boat', zone: 'deck', at: [-4.2, -16.4, -14.6], reach: 3.2, talk: 'x-boat' },
  ...keep('s-cams', 's-lines', 's-hatch', 's-phone', 's-bolt', 's-hood', 's-dryer', 's-battery1', 's-battery2', 'h-locker', 'h-counter', 'h-wardrobe', 'h-bunk', 'h-medical'),
  // the red bottles of the rooms (content/incident/place.js, deck.js), one at a time; and a white box
  ...BOTTLES.map(([id, room, x, y, z]) => ({ id, zone: y < 7 || room === 'control' ? 'deck' : 'quarters', at: [x, y + 0.6, z], reach: 1.6, label: 'spray', once: true, when: ['in:' + room, '!kit:spray'], do: [{ kit: 'spray' }], takes: { room, at: [x, y, z] } })),
  { id: 'x-aid1', zone: 'deck', at: [7.5, 8.0, -9.5], reach: 1.7, label: 'aid', once: true, do: [{ heal: 1 }], shows: 'aid', y: 7.89 },
  search('q-coats', [{ kit: 'wedge' }]), search('q-lockers', [{ kit: 'wedge' }]), search('q-boxes', [{ item: 'battery' }]), search('q-freezer', [{ item: 'pills' }]),
  search('q-books', [{ kit: 'wedge' }]), search('q-bag3', [{ heal: 1 }]), search('q-wardrobe', [{ kit: 'spray' }]), search('q-toolbox', [{ kit: 'wedge', n: 2 }]),
];

const settled = (id) => ({ any: ['safe:' + id, 'lost:' + id] }), RESCUE = ['santos', 'tan', 'kool', 'tarr'];
const out = (id, by) => ({ id: 'x-' + id, when: { any: [`who:${id}=out`, `who:${id}=aft`, `who:${id}=down`] }, do: [{ flag: 'safe:' + id }, { say: 'x-' + id, by }, { checkpoint: true }] });
const events = [
  { id: 'x-start', do: [{ say: 'x-master', by: 'master' }, { threat: 'drying', calm: 5 }] },
  { id: 'x-start2', after: 1, do: [{ say: 'x-saar', by: 'saar' }, { checkpoint: true }] },
  { id: 'x-steps', when: 'zone:quarters', after: 5, do: [{ say: 'x-steps', by: 'self' }] },
  { id: 'x-breath', when: ['in:cabin3', 'who:santos=hide'], after: 1.5, do: [{ say: 'breath', by: 'self' }] },
  out('santos', 'vild'), out('tan', 'vild'), out('kool', 'vild'), out('tarr', 'master'),
  { id: 'x-half', when: 'left:300', do: [{ sound: 'horn' }, { say: 'x-half', by: 'master' }] },
  { id: 'x-faster', when: ['left:290', 'zone:quarters'], do: [{ say: 'x-faster', by: 'self' }] },
  { id: 'x-two', when: 'left:120', do: [{ sound: 'horn' }, { say: 'x-two', by: 'master' }, { who: 'saar', mode: 'down' }, { who: 'vild', mode: 'down' }] },
  { id: 'x-last', when: 'left:45', do: [{ sound: 'horn' }, { say: 'x-last', by: 'master' }] },
  { id: 'x-all', when: RESCUE.map(settled), after: 2, do: [{ say: 'x-all', by: 'saar' }, { if: 'who:saar=desk', who: 'saar', mode: 'down' }, { if: 'who:vild=post', who: 'vild', mode: 'down' }] },
];

// ---- where to go
const LADDER = { when: { any: ['in:lower', 'in:switchroom'] }, at: [13.2, 0, 15] }, FROM_JETTY = { when: 'in:jetty', at: [8.6, -17, -16] };
const inside = (...list) => [...list, LADDER, FROM_JETTY, { at: [14.0, 8, 0] }], EXIT = { when: 'zone:quarters', exits: ['w-out', 'w-fire-out'] };
const goals = {
  out: [EXIT, { at: [14.0, 8, 0] }],
  'p-santos': inside({ when: 'zone:quarters', who: 'santos' }), 'p-tan': inside({ when: 'zone:quarters', who: 'tan' }),
  'p-kool': inside({ when: ['zone:quarters', 'item:pills'], at: [19.6, 8, -3.7] }, { when: ['zone:quarters', 'asked:pills', '!item:dose'], at: [16.35, 7.9, 8.78] }, { when: ['zone:quarters', 'asked:dose', '!item:dose'], at: [19.6, 8, -3.7] }, { when: 'zone:quarters', who: 'kool' }),
  'p-tarr': [EXIT, { when: 'in:switchroom', at: [8.62, 1.1, -4.3] }, { when: 'in:lower', who: 'tarr' }, FROM_JETTY, { at: [13.6, 7.5, 15.4] }],
  boat: [EXIT, { when: 'in:switchroom', at: [8.62, 1.1, -4.3] }, { when: 'in:lower', at: [7.8, 0.8, -16.6] }, { when: 'in:jetty', at: [-4.2, -16.4, -14.6] }, { at: [13.6, 7.5, 15.4] }],
};

const wait = (id) => [{ id: 'wait', do: [{ who: id, mode: 'wait' }] }, { id: 'go' }];
const talks = {
  santos: E.talks.santos, phone: E.talks.phone,
  'x-saar': {
    start: [{ when: 'left:120', node: 'late' }, { when: 'met:x-saar', node: 'again' }, { node: 'hello' }],
    nodes: {
      hello: { by: 'saar', do: [{ flag: 'met:x-saar' }], options: [{ id: 'power', to: 'power' }, { id: 'you', to: 'you' }, { id: 'go' }] },
      power: { by: 'saar', do: [{ flag: 'told:power' }], options: [{ id: 'you', to: 'you' }, { id: 'go' }] }, you: { by: 'saar', options: [{ id: 'power', to: 'power', when: '!told:power' }, { id: 'go' }] },
      again: { by: 'saar', options: [{ id: 'power', to: 'power' }, { id: 'go' }] }, late: { by: 'saar', options: [{ id: 'go' }] },
    },
  },
  'x-vild': { start: [{ node: 'hello' }], nodes: { hello: { by: 'vild', options: [{ id: 'where', do: [{ tip: 'w-in', by: 'vild' }] }, { id: 'go' }] } } },
  'x-tarr': {
    start: [{ node: 'dark' }],
    nodes: {
      dark: { by: 'tarr', options: [{ id: 'hush', to: 'wrong' }, { id: 'boat', to: 'calm' }] }, wrong: { by: 'tarr', options: [{ id: 'boat', to: 'calm' }, { id: 'go' }] },
      calm: { by: 'tarr', do: [{ kit: 'wedge' }, { who: 'tarr', mode: 'down' }], options: [{ id: 'go' }] },
    },
  },
  'x-tan': {
    start: [{ when: 'who:tan=follow', node: 'along' }, { node: 'hello' }],
    nodes: {
      hello: { by: 'tan', options: [{ id: 'come', to: 'come' }, { id: 'falk', to: 'falk', when: '!asked:falk' }, { id: 'go' }] },
      falk: { by: 'tan', do: [{ flag: 'asked:falk' }], options: [{ id: 'come', to: 'come' }, { id: 'go' }] },
      come: { by: 'tan', do: [{ who: 'tan', mode: 'follow' }], options: [{ id: 'go' }] }, along: { by: 'tan', options: wait('tan') },
    },
  },
  'x-kool': {
    start: [{ when: 'who:kool=follow', node: 'along' }, { when: 'who:kool=wait', node: 'back' }, { when: 'item:dose', node: 'ready' }, { when: 'asked:dose', node: 'again' }, { node: 'hello' }],
    nodes: {
      hello: { by: 'kool', options: [{ id: 'how', to: 'how' }, { id: 'go' }] }, how: { by: 'kool', do: [{ flag: 'asked:dose' }], options: [{ id: 'go' }] }, again: { by: 'kool', options: [{ id: 'go' }] },
      ready: { by: 'kool', options: [{ id: 'up', to: 'up' }, { id: 'go' }] },
      up: { by: 'kool', do: [{ take: 'dose' }, { who: 'kool', mode: 'follow', to: [24.6, Y, -10.6] }], options: [{ id: 'go' }] },
      along: { by: 'kool', options: wait('kool') }, back: { by: 'kool', options: [{ id: 'come', do: [{ who: 'kool', mode: 'follow' }] }, { id: 'go' }] },
    },
  },
  'x-odell': {
    start: [{ when: 'safe:kool', node: 'last' }, { when: 'gave:dose', node: 'waits' }, { when: 'item:pills', node: 'give' }, { when: 'asked:pills', node: 'again' }, { node: 'hello' }],
    nodes: {
      hello: { by: 'odell', options: [{ id: 'kool', to: 'kool' }, { id: 'go' }] }, kool: { by: 'odell', do: [{ flag: 'asked:pills' }], options: [{ id: 'go' }] }, again: { by: 'odell', options: [{ id: 'go' }] },
      give: { by: 'odell', do: [{ take: 'pills' }, { item: 'dose' }, { flag: 'gave:dose' }, { flag: 'asked:dose' }, { checkpoint: true }], options: [{ id: 'go' }] },
      waits: { by: 'odell', options: [{ id: 'in', do: [{ flag: 'odellIn' }, { hide: 'h-medical' }], when: '!odellIn' }, { id: 'go' }] },
      last: { by: 'odell', do: [{ flag: 'told:odell' }], options: [{ id: 'sure', to: 'sure' }, { id: 'go' }] }, sure: { by: 'odell', options: [{ id: 'go' }] },
    },
  },
  'x-boat': {
    start: [{ when: RESCUE.map(settled), node: 'all' }, { node: 'hello' }],
    nodes: {
      hello: { by: 'master', options: [{ id: 'more' }, { id: 'leave', to: 'sure' }] }, sure: { by: 'master', options: [{ id: 'more' }, { id: 'yes', do: [{ end: 'boat' }] }] },
      all: { by: 'master', options: [{ id: 'leave', do: [{ end: 'boat' }] }, { id: 'more' }] },
    },
  },
};

export const SURVIVAL = {
  ...E, id: 'incident-1-survival', mode: 'survival', begins: 27 * 60 + 5, boat: true,
  start: { zone: 'deck', at: [9.95, 7.03, -6.3], yaw: 0, state: { items: ['card'], flags: { dark: true, 'met:saar': true }, power: { light: false, locks: false, vent: false, cams: false }, kit: { wedge: 1 }, torch: { on: true, charge: 1 }, goal: 'p-santos' } },
  spots, people: [], movers, events, goals, talks, examine: ['card', 'pills', 'dose'], telling: ['told:odell'],
  threat: { ...E.threat, speed: { patrol: 1.5, search: 2.3, chase: 4.2 }, openDoor: 1.6, listen: 1.6, look: 3.2, confused: 2.5, pause: 1.4, follow: 4 },
  caught: { ...E.caught, calm: 8 },
  /**
   * clock: seconds until the boat leaves; health: how often one tears loose; shake, spray: seconds it stands confused afterwards; wedge, breaks: seconds a wedge
   * and a locked door hold; hunt: every so many seconds it comes to where the player is; anger: how much faster it is at the end (0.25: a quarter);
   * breath: seconds of running (loaded: with a red bottle), of getting it back while walking or standing, again: how much it takes to run once more.
   */
  rules: { clock: 600, health: 3, shake: 5, spray: 7, wedge: 10, breaks: 16, hunt: 40, anger: 0.25, rescue: RESCUE, breath: { run: 8, loaded: 6, walk: 14, rest: 7, again: 0.35, reach: 5 } },
};
