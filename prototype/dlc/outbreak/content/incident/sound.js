// What episode 1 sounds like (ROADMAP D3.4a). Data only: how it is worked out is in sound/. Metres from the middle of the platform.
// A loudness is a number, or a list [[number, condition], ...] of which the first line that holds counts (conditions: engine/rules.js).
import { PUDDLES } from './deck.js';

const LEVEL = { process: 7, lower: 0, jetty: -17.6, top: 14 };
/** What one walks on; between two decks it is a grating. */
export const FLOORS = {
  places: { jetty: 'grate', lower: 'plate', process: 'plate', top: 'plate', control: 'vinyl', switchroom: 'concrete', lobby: 'vinyl', corridor: 'vinyl', medical: 'vinyl', store: 'vinyl', drying: 'tile', mess: 'tile', cabin1: 'vinyl', cabin2: 'vinyl', cabin3: 'vinyl', cabin4: 'vinyl' },
  levels: [-17.6, 0, 7, 7.03, 0.03, 14],
  wet: PUDDLES.map(([deck, x, z, a, b]) => [x, LEVEL[deck], z, a, b]),
};
/** Rooms on deck and the door that belongs to each. */
export const LONE = { control: 'd-control', switchroom: 'd-switch' };

const LIT = [[0.011, 'power:light']], VENT = [[0.12, 'power:vent']];
const inside = (more = {}) => ({ levels: { wind: 0.022, sea: 0.012, vent: VENT, buzz: LIT, ...more }, room: { small: 0.3, hall: 0.05 }, far: 'inside' });
/** levels: what goes on all the time (sound/index.js, BEDS); room: how the place answers; far: the list of things far away. */
export const PLACES = {
  jetty: { levels: { wind: 0.17, rail: 0.05, sea: 0.34, surf: 0.17 }, room: { hall: 0.05 }, far: 'outside' },
  lower: { levels: { wind: 0.15, rail: 0.03, sea: 0.16, surf: 0.035, hum: 0.04 }, room: { hall: 0.3 }, far: 'outside' },
  process: { levels: { wind: 0.17, rail: 0.035, sea: 0.09, hum: 0.04 }, room: { hall: 0.26 }, far: 'outside' },
  top: { levels: { wind: 0.27, rail: 0.075, sea: 0.08 }, room: { hall: 0.06 }, far: 'outside' },
  control: { levels: { wind: 0.045, sea: 0.02, air: 0.12, screens: 0.02, hum: 0.02 }, room: { small: 0.22 }, far: 'inside' },
  switchroom: { levels: { wind: 0.02, sea: 0.02, hum: 0.2, buzz: 0.025, air: 0.07 }, room: { small: 0.3, hall: 0.1 }, far: 'inside' },
  corridor: { ...inside(), room: { small: 0.34, hall: 0.16 } }, lobby: { ...inside({ wind: 0.05 }), room: { small: 0.34, hall: 0.12 } },
  medical: inside(), store: inside(), drying: { ...inside(), room: { small: 0.42, hall: 0.12 } }, mess: { ...inside(), room: { small: 0.36, hall: 0.08 } },
  cabin1: inside(), cabin2: inside(), cabin3: inside(), cabin4: inside(),
};
/** Machines one walks up to: each makes its bed louder. */
export const MACHINES = [
  { bed: 'pumps', at: [0, 1, -8.9], place: 'lower', reach: 30, v: 0.5 }, { bed: 'pumps', at: [0.6, 8, 5.1], place: 'process', reach: 22, v: 0.42 },
  { bed: 'diesel', at: [9.7, 8, 5.4], place: 'process', reach: 34, v: 0.36 }, { bed: 'air', at: [-4.6, 8.4, -6], place: 'process', reach: 20, v: 0.3 }, { bed: 'air', at: [-17, 8.4, -6], place: 'process', reach: 20, v: 0.3 },
  { bed: 'hum', at: [12, 1.4, -8.4], place: 'switchroom', reach: 13, v: 0.28 },
];
/** Things far away. None of them sounds like a step or a door: those mean something. */
export const FAR = { outside: ['clank', 'creak', 'gust', 'pipe', 'thud', 'gust'], inside: ['creak', 'pipe', 'creak'], dark: ['creak', 'drip', 'pipe', 'drip', 'thud'] };
/** The alarm at the quarters while they have no power: four calls, then a rest. */
export const ALARM = { when: ['dark', '!power'], at: [14.4, 9.4, 1.05], place: 'process', reach: 46, calls: 4, every: 1.15, rest: 13 };

/** Voices: see sound/voice.js. by: how one hears somebody, the first line that holds; at: the place they speak from. */
export const VOICES = {
  master: { pitch: 94, span: 0.18, pace: 5.0, breath: 0.1, loud: 1.2, by: [['air', 'in:jetty'], ['radio']], at: [-5, -16, -17] }, // of the boat, in Survival
  dispatcher: { pitch: 124, span: 0.15, pace: 5.6, by: [['radio']] },
  saar: { pitch: 204, span: 0.2, pace: 5.3, by: [['air', 'in:control'], ['radio']] },
  odell: { pitch: 186, span: 0.12, pace: 4.5, breath: 0.2, by: [['door']], at: [19.0, 8.5, -3.7] },
  vild: { pitch: 112, span: 0.26, pace: 5.9, breath: 0.15, loud: 1.2, by: [['air']] },
  rand: { pitch: 108, span: 0, pace: 4.0, by: [['air']], at: [9.6, 8.6, -3.2] },
  tarr: { pitch: 102, span: 0.2, pace: 4.9, breath: 0.12, loud: 1.1, by: [['door', ['line', '!decided']], ['air']] },
  tan: { pitch: 212, span: 0.02, pace: 4.4, by: [['air']] },
  santos: { pitch: 138, span: 0.22, pace: 6.2, breath: 0.55, loud: 0.8, by: [['air']] },
  kool: { pitch: 98, span: 0.1, pace: 3.1, breath: 0.9, loud: 0.8, by: [['air']], at: [25.9, 7.9, -11.9] },
};
