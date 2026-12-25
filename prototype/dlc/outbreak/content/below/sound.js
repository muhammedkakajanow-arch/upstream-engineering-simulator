// What the second chapter sounds like. Data only, in the form of content/incident/sound.js.
import { FAR as ABOVE, PLACES as OLD, VOICES as THERE } from '../incident/sound.js';
import { PUDDLES } from './deck.js';

const LEVEL = { lower: 0, jetty: -17.6, hatchway: 0 };
export const FLOORS = {
  places: { under: 'grate', valve: 'grate', jetty: 'grate', lower: 'plate', process: 'plate', trunk: 'plate', generator: 'plate', electrical: 'plate', workshop: 'plate', tank: 'plate', compressor: 'plate', pumps: 'plate', duty: 'vinyl' },
  levels: [-17.6, -10, -4.4, 0, 7],
  wet: PUDDLES.map(([deck, x, z, a, b]) => [x, LEVEL[deck], z, a, b]),
};
export const LONE = {};

const VENT = [[0.12, 'power:vent']], LIT = [[0.011, 'power:light']];
/** The diesel is heard in the whole module once it runs, most of all next to it. */
const inside = (diesel, more = {}, room = {}) => ({ levels: { sea: 0.022, wind: 0.012, vent: VENT, buzz: LIT, diesel: [[diesel, 'running']], ...more }, room: { small: 0.34, hall: 0.12, ...room }, far: 'inside' });
export const PLACES = {
  jetty: OLD.jetty, lower: OLD.lower, process: OLD.process,
  under: { levels: { wind: 0.2, rail: 0.045, sea: 0.27, surf: 0.07 }, room: { hall: 0.34 }, far: 'outside' },
  valve: { levels: { wind: 0.22, rail: 0.05, sea: 0.33, surf: 0.13 }, room: { hall: 0.2 }, far: 'outside' },
  trunk: inside(0.09, {}, { small: 0.36, hall: 0.2 }), generator: inside(0.34, { hum: 0.03 }), electrical: inside(0.15, { hum: [[0.12, 'running'], [0.02]] }),
  workshop: inside(0.1), tank: inside(0.09, {}, { hall: 0.24 }), compressor: inside(0.07, { air: [[0.05, 'air'], [0.02]] }), duty: { ...inside(0.045, { screens: 0.012 }), room: { small: 0.24 } },
  pumps: inside(0.08, { sea: 0.06, surf: 0.02 }, { hall: 0.3 }),
};
/** Machines on deck: those of the first level that go on running. */
export const MACHINES = [{ bed: 'pumps', at: [0, 1, -8.9], place: 'lower', reach: 30, v: 0.5 }];
export const FAR = ABOVE;

/** Voices: see sound/voice.js. The copy has the voice of Ekdal, but hardly any melody and no breath. */
export const VOICES = {
  saar: THERE.saar,
  brandt: { pitch: 98, span: 0.14, pace: 4.6, breath: 0.12, loud: 1.1, by: [['door', '!zone:quarters'], ['air']], at: [10.9, -3.0, -8.5] },
  idris: { pitch: 208, span: 0.2, pace: 5.4, by: [['radio', '!in:duty'], ['air']] },
  ilin: { pitch: 116, span: 0.18, pace: 4.3, breath: 0.25, by: [['air']] },
  novy: { pitch: 126, span: 0.05, pace: 4.5, by: [['air']] },
  ekdal: { pitch: 109, span: 0.26, pace: 5.6, breath: 0.3, loud: 1.1, by: [['air']] },
  demir: { pitch: 132, span: 0.16, pace: 4.8, breath: 0.6, loud: 0.7, by: [['air']] },
  copy: { pitch: 109, span: 0.03, pace: 4.2, breath: 0, by: [['door']], at: [12.8, -3.0, -6.7] },
};
