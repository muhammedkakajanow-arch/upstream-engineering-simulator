// What the third chapter sounds like. Data only, in the form of content/incident/sound.js.
import { FLOORS as OLD, LONE, MACHINES, FAR, PLACES as BEFORE, VOICES as THERE } from '../incident/sound.js';

export { FAR, LONE, MACHINES };
export const FLOORS = { places: { ...OLD.places, roof: 'plate', mast: 'grate', helideck: 'plate', muster: 'plate' }, levels: [...OLD.levels, 19.4, 21.9, 26.5], wet: OLD.wet };
const high = (wind, rail, sea) => ({ levels: { wind, rail, sea }, room: { hall: 0.04 }, far: 'outside' });
export const PLACES = { ...BEFORE, muster: BEFORE.lower, roof: high(0.3, 0.06, 0.06), helideck: high(0.32, 0.05, 0.05), mast: high(0.4, 0.14, 0.04) };

const air = [['air']];
/** Copies speak with hardly any melody and without a breath; a fever is heard as well. */
export const VOICES = {
  master: { pitch: 94, span: 0.18, pace: 5.0, breath: 0.1, loud: 1.2, by: [['air', 'in:jetty'], ['radio']], at: [-5, -16, -17] },
  saar: { ...THERE.saar, by: [['air', { any: ['in:control', 'in:jetty'] }], ['radio']] }, saar2: { pitch: 204, span: 0.02, pace: 4.3, by: [['radio']] },
  norden: { pitch: 120, span: 0.03, pace: 4.4, by: air, at: [-5, -16, -17] },
  vild: { ...THERE.vild, by: air }, rand: { ...THERE.rand, at: [11.9, 8.6, -12.3] }, tan: { ...THERE.tan, by: air }, tarr: { ...THERE.tarr, by: air }, santos: { ...THERE.santos, breath: 0.3, by: air }, kool: { ...THERE.kool, at: undefined, by: air },
  odell: { ...THERE.odell, by: [['door', '!knocked'], ['air']] }, lund: { pitch: 196, span: 0.12, pace: 3.9, breath: 0.7, loud: 0.8, by: air },
  moe: { pitch: 128, span: 0.24, pace: 6.0, breath: 0.5, by: air }, falk: { pitch: 226, span: 0.24, pace: 5.2, breath: 0.2, by: air }, reis: { pitch: 106, span: 0.24, pace: 5.8, loud: 1.1, by: air },
  aune: { pitch: 118, span: 0.04, pace: 4.6, breath: 1, loud: 0.6, by: air }, havlik: { pitch: 104, span: 0.16, pace: 4.0, breath: 0.8, by: air }, perin: { pitch: 122, span: 0.03, pace: 4.3, by: air },
  brandt: { pitch: 98, span: 0.14, pace: 4.6, breath: 0.12, loud: 1.1, by: air }, idris: { pitch: 208, span: 0.2, pace: 5.4, by: air }, ilin: { pitch: 116, span: 0.18, pace: 4.3, breath: 0.25, by: air }, novy: { pitch: 126, span: 0.05, pace: 4.5, by: air },
  ekdal: { pitch: 109, span: 0.26, pace: 5.6, breath: 0.3, loud: 1.1, by: air }, ekdal2: { pitch: 109, span: 0.03, pace: 4.2, by: air }, demir: { pitch: 132, span: 0.16, pace: 4.8, breath: 0.3, loud: 0.9, by: air },
};
