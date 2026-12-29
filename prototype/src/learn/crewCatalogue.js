// The people on the site (ROADMAP 1b.4): who they are and what they do. Tapping a figure opens
// a short card. ILLUSTRATIVE (Class C): generic role descriptions without numbers, not a
// staffing plan, duty list or qualification requirement. The figures are visual only: they do
// not act on the simulation (virtual crew logic is ROADMAP Stage 5).
//
// place: [x, y, z] in scene metres, yaw in radians (0 = facing +z / south);
// anim: idle | work | signal | note | walk; route: way points [x, z] on the ground for 'walk'.
// cloth: linear RGB tint of the coveralls of the simple figure; look: the person of ../people/looks.json, act: what that
// person does close to the camera (../people/acts.js).
import { bindText, getLang, raw } from '../i18n/i18n.js';
import { textFaults } from './hotspots.js';

const ORANGE = [0.86, 0.23, 0.03];
const BLUE = [0.06, 0.14, 0.36];
const RED = [0.55, 0.05, 0.04];
const GREY = [0.3, 0.32, 0.35];
const GREEN = [0.07, 0.24, 0.13];

const ROLE_TEXTS = ['title', 'what', 'task'];
const ROLE_IDS = ['driller', 'assistant', 'derrickman', 'mudwatch', 'mudengineer', 'mechanic', 'electrician', 'slinger', 'welder', 'toolpusher', 'guard', 'offshift', 'operator', 'controlroom', 'platmechanic', 'instrument', 'shipmate', 'roustabout'];
const roleTexts = (role, obj = {}) => bindText(obj, 'crew.' + role, ROLE_TEXTS);

/** Role texts (locales/<lang>/crew.json), always in the selected language. */
export const ROLES = Object.fromEntries(ROLE_IDS.map((role) => [role, roleTexts(role)]));

export const CREW = [
  { id: 'crew-driller', role: 'driller', look: 'driller', act: 'wait', place: [-5.58, 7.07, 5.3], yaw: 1.6, anim: 'idle', cloth: RED },
  { id: 'crew-floor-1', role: 'assistant', look: 'floor1', act: 'slips', place: [1.55, 7, 1.45], yaw: -2.32, anim: 'work', cloth: ORANGE },
  { id: 'crew-floor-2', role: 'assistant', look: 'floor2', act: 'slips', place: [-1.5, 7, 1.5], yaw: 2.35, anim: 'work', cloth: ORANGE },
  { id: 'crew-derrickman', role: 'derrickman', look: 'derrick', act: 'note', place: [3.9, 34.04, 0.1], yaw: -1.57, anim: 'note', cloth: ORANGE },
  { id: 'crew-shaker', role: 'mudwatch', look: 'shaker', act: 'wait', place: [2.5, 2.77, 14.7], yaw: -1.75, anim: 'idle', cloth: ORANGE },
  { id: 'crew-mud-engineer', role: 'mudengineer', look: 'mudeng', act: 'note', place: [3.1, 2.77, 13.95], yaw: 0.6, anim: 'note', cloth: BLUE },
  { id: 'crew-mechanic', role: 'mechanic', look: 'mechanic', act: 'wrench', place: [-3.7, 0, 23.62], yaw: 3.14, anim: 'work', cloth: BLUE },
  { id: 'crew-helper', role: 'roustabout', look: 'helper1', act: 'wait', place: [-2.55, 0, 24.05], yaw: -2.1, anim: 'idle', cloth: ORANGE },
  { id: 'crew-electrician', role: 'electrician', look: 'electric', act: 'inspect', place: [-25.4, 0, 7.4], yaw: 3.14, anim: 'work', cloth: BLUE },
  { id: 'crew-slinger', role: 'slinger', look: 'slinger', act: 'signal', place: [27.0, 0, 8.4], yaw: 0.9, anim: 'signal', cloth: ORANGE },
  { id: 'crew-welder', role: 'welder', look: 'welder', act: 'weld', place: [-42.6, 0.09, 38.6], yaw: 3.0, anim: 'work', cloth: GREY },
  { id: 'crew-toolpusher', role: 'toolpusher', look: 'pusher', yaw: 0, anim: 'walk', cloth: RED, route: [[11.5, 32], [3, 29], [2.8, 20.6], [14.4, 20.4], [14.4, 27], [10.8, 28.5]] },
  { id: 'crew-guard', role: 'guard', look: 'guard', act: 'radio', place: [8.4, 0, 47.4], yaw: 0.5, anim: 'idle', cloth: GREY },
  { id: 'crew-camp-1', role: 'offshift', look: 'camp1', act: 'idle', place: [33.2, 0, 38.4], yaw: 2.2, anim: 'idle', cloth: GREEN },
  { id: 'crew-camp-2', role: 'offshift', look: 'camp2', yaw: 0, anim: 'walk', cloth: BLUE, route: [[47.5, 38.2], [28.5, 38.2], [20.5, 39.6], [28.5, 41.9], [47.5, 41.9]] },
  { id: 'crew-patrol', role: 'electrician', look: 'patrol', yaw: 0, anim: 'walk', cloth: ORANGE, route: [[-20.4, -9.5], [-20.4, 4.0], [-19.0, -3], [-17, -12]] },
];

/** The people on the jack-up rig (1g.3). Deck level y = 0; the same roles, so the same cards. */
export const CREW_OFFSHORE = [
  { id: 'of-crew-driller', role: 'driller', look: 'driller', act: 'wait', place: [-5.58, 7.07, 5.3], yaw: 1.6, anim: 'idle', cloth: RED },
  { id: 'of-crew-floor-1', role: 'assistant', look: 'floor1', act: 'slips', place: [1.55, 7, 1.45], yaw: -2.32, anim: 'work', cloth: ORANGE },
  { id: 'of-crew-floor-2', role: 'assistant', look: 'floor2', act: 'slips', place: [-1.5, 7, 1.5], yaw: 2.35, anim: 'work', cloth: ORANGE },
  { id: 'of-crew-shaker', role: 'mudwatch', look: 'shaker', act: 'wait', place: [2.9, 2.77, 13.9], yaw: -1.75, anim: 'idle', cloth: ORANGE },
  { id: 'of-crew-mud-engineer', role: 'mudengineer', look: 'mudeng', act: 'note', place: [28.6, -7, -8.4], yaw: -0.5, anim: 'note', cloth: BLUE },
  { id: 'of-crew-mechanic', role: 'mechanic', look: 'mechanic', act: 'wrench', place: [41, -7, 1.55], yaw: 3.14, anim: 'work', cloth: BLUE },
  { id: 'of-crew-helper', role: 'roustabout', look: 'helper1', act: 'wait', place: [42.15, -7, 1.95], yaw: -2.1, anim: 'idle', cloth: ORANGE },
  { id: 'of-crew-electrician', role: 'electrician', look: 'electric', act: 'note', place: [52.0, 0, 11.6], yaw: 0, anim: 'note', cloth: BLUE },
  { id: 'of-crew-slinger', role: 'slinger', look: 'slinger', act: 'signal', place: [36.4, 0, -22.6], yaw: 2.6, anim: 'signal', cloth: ORANGE },
  { id: 'of-crew-deck-1', role: 'slinger', look: 'deck1', act: 'inspect', place: [35.25, 0, -23.2], yaw: 2.9, anim: 'work', cloth: ORANGE },
  { id: 'of-crew-deck-2', role: 'roustabout', look: 'deck2', yaw: 0, anim: 'walk', cloth: ORANGE, route: [[37.4, 17.9], [56.2, 17.9], [56.2, 18.6], [37.4, 18.6]] },
  { id: 'of-crew-welder', role: 'welder', look: 'welder', act: 'weld', place: [33.5, 0, 18.3], yaw: 0, anim: 'work', cloth: GREY },
  { id: 'of-crew-toolpusher', role: 'toolpusher', look: 'pusher', yaw: 0, anim: 'walk', cloth: RED, route: [[58.5, -15.2], [58.5, -19], [54, -21], [51.5, -23.2], [47, -24.6], [44.2, -26.6], [43.8, -23.4], [50.2, -22.6], [50.2, -15.6]] },
];

/** The people on the production platform (1g.4), counted from the middle of its lower deck. */
export const CREW_PLATFORM = [
  { id: 'pf-crew-wells', role: 'operator', look: 'wells', act: 'panel', place: [-19.1, 0, 1.38], yaw: -1.57, anim: 'work', cloth: ORANGE },
  { id: 'pf-crew-separator', role: 'operator', look: 'separator', act: 'note', place: [-13.2, 7, 8.95], yaw: 3.14, anim: 'note', cloth: ORANGE },
  { id: 'pf-crew-round', role: 'operator', look: 'rounds', yaw: 0, anim: 'walk', cloth: ORANGE, route: [[-24, -14.2], [2, -14.2], [2.4, -13.4], [1.4, -13.2], [0.5, -13.85], [-23.4, -13.85], [-24.4, -13.4]] },
  { id: 'pf-crew-control-1', role: 'controlroom', look: 'control1', act: 'desk', place: [10.6, 7.03, -8.18], yaw: 3.14, anim: 'work', cloth: BLUE },
  { id: 'pf-crew-control-2', role: 'controlroom', look: 'control2', act: 'wait', place: [11.3, 7.03, -8.05], yaw: 3.14, anim: 'idle', cloth: BLUE },
  { id: 'pf-crew-mechanic', role: 'platmechanic', look: 'platmech', act: 'wrench', place: [-8.3, 7.3, -4.7], yaw: 2.5, anim: 'work', cloth: BLUE },
  { id: 'pf-crew-helper', role: 'roustabout', look: 'helper2', act: 'wait', place: [-7.5, 7, -3.8], yaw: -2.4, anim: 'idle', cloth: ORANGE },
  { id: 'pf-crew-instrument', role: 'instrument', look: 'instrument', act: 'note', place: [-11.4, 0, -10.2], yaw: 3.14, anim: 'note', cloth: GREY },
  { id: 'pf-crew-rigger-1', role: 'slinger', look: 'rigger1', act: 'signal', place: [-1.4, 14, 8.9], yaw: 1.9, anim: 'signal', cloth: ORANGE },
  { id: 'pf-crew-rigger-2', role: 'slinger', look: 'rigger2', act: 'inspect', place: [-4.4, 14, 7.4], yaw: 0.9, anim: 'work', cloth: ORANGE },
  { id: 'pf-crew-boats', role: 'instrument', look: 'boats', act: 'radio', place: [22.4, 0, 12.5], yaw: 0.3, anim: 'idle', cloth: GREEN },
];

/** On the supply vessel (1g.5), counted from amidships on its water line; the figures move with it. */
export const CREW_VESSEL = [
  { id: 'sv-crew-deck-1', role: 'slinger', look: 'sailor1', act: 'signal', place: [-12.4, 2.89, -4.8], yaw: 1.2, anim: 'signal', cloth: ORANGE },
  { id: 'sv-crew-deck-2', role: 'slinger', look: 'sailor2', act: 'idle', place: [-12.2, 2.89, 5.2], yaw: 1.7, anim: 'idle', cloth: ORANGE },
  { id: 'sv-crew-mate', role: 'shipmate', look: 'mate', act: 'note', place: [13.1, 14.1, 4.6], yaw: -1.57, anim: 'note', cloth: BLUE },
];

/** Card of one person: { id, title, what, task }, always in the selected language. */
export function crewCard(id) {
  const c = [...CREW, ...CREW_OFFSHORE, ...CREW_PLATFORM, ...CREW_VESSEL].find((k) => k.id === id);
  return c ? roleTexts(c.role, { id }) : null;
}

/** Checks the crew and the role texts of one language; returns a list of problems (empty = valid). */
export function validateCrew(list = CREW, lang = getLang()) {
  const errors = [];
  const seen = new Set();
  for (const c of list) {
    if (seen.has(c.id)) errors.push(c.id + ': duplicate id');
    seen.add(c.id);
    if (!ROLES[c.role]) errors.push(c.id + ': unknown role');
    if (c.anim === 'walk' ? !(Array.isArray(c.route) && c.route.length > 2) : !(Array.isArray(c.place) && c.place.length === 3)) errors.push(c.id + ': no place or route');
  }
  // the cards are also read aloud
  for (const role of ROLE_IDS) for (const f of ROLE_TEXTS) for (const fault of textFaults(raw('crew.' + role + '.' + f, lang), lang)) errors.push(role + ': ' + f + ' ' + fault);
  return errors;
}
