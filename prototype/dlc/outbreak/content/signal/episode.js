// Chapter 3, «The last signal». Data only: the rules are in engine/, the words in locales/*/signal.json.
// The place is that of the first chapter, an hour before dawn, with a mast to climb and a list to write. Conditions: engine/rules.js.
// Fiction: who the player is stays open here, and nothing in it is an instruction for real people, illness or machines.
import { EPISODE as E } from '../incident/episode1.js';
import { SURVIVAL } from '../incident/survival.js';
import { COPIES, CREW, MARKS } from './crew.js';
import { MAST } from './deck.js';

const ROOF = 19.4, Y = 7, SEA = -17.6;
/** Rooms. The first match counts. */
const spaces = [
  { id: 'mast', zone: 'deck', x: [15, 18.5], z: [8.4, 11.6], y: [25, 40] }, { id: 'helideck', zone: 'deck', x: [18.6, 42], z: [-13, 13], y: [21, 40] },
  { id: 'roof', zone: 'deck', x: [14, 27.6], z: [-15.2, 15.2], y: [18.4, 40] }, { id: 'muster', zone: 'deck', x: [17, 27.4], z: [2.5, 15.2], y: [-1.2, 6.2] },
  ...E.spaces,
];

/** The ladder beside the radio mast and the small platform it leads to. */
const ladders = [...E.ladders, { id: 'l-mast', zone: 'deck', own: true, foot: [16.5, ROOF, 8.95], top: MAST, end: MAST + 1.05, out: [0, -1], pitch: 7.1 / 23, land: [16.5, 9.85] }];
const floors = [...E.floors, { id: 'mast', zone: 'deck', y: MAST, x: [15.85, 17.45], z: [9.3, 10.9], seen: [15.85, 17.45, 9.3, 10.9], rails: [[[16.04, 9.34], [15.89, 9.34], [15.89, 10.86], [17.41, 10.86], [17.41, 9.34], [16.96, 9.34]]] }];

// ---- ways of the people
/** From the dome on the roof, and from the top deck, down to where people gather. */
const STAIRS = [[14.17, 14, 16.23], [13.57, 14, 16.82], [9.82, 11.47, 16.82], [8.48, 10.5, 16.82], [8.48, 10.5, 15.92], [13.57, Y, 15.92]];
const LOWER = [[13.57, Y, 16.82], [9.82, 4.47, 16.82], [8.48, 3.5, 16.82], [8.48, 3.5, 15.92], [11.92, 1.17, 15.92], [12.98, 0.19, 15.77], [13.57, 0, 15.77], [13.73, 0, 15.48], [13.73, 0, 15.02], [14.32, 0, 14.42], [17.02, 0, 14.42], [17.32, 0, 14.27], [17.92, 0, 14.27], [20.17, 0, 12.02]];
const FROM_ROOF = [[18.67, ROOF, -8.22], [18.67, ROOF, -9.28], [20.17, ROOF, -10.63], [22.13, ROOF, -12.57], [22.13, ROOF, -13.63], [20.17, 18.05, -13.63], [15.67, 14, -13.63], [14.48, 14, -13.63], [14.17, 14, -13.18], ...STAIRS, ...LOWER];
const FROM_LOBBY = [[13.42, Y, 0.02], [8.17, Y, 0.02], [6.38, Y, 1.82], [6.38, Y, 6.93], [4.57, Y, 8.72], [4.57, Y, 11.13], [10.13, Y, 11.13], [13.57, Y, 14.57], ...LOWER], FROM_FIRE = [[20.48, Y, 13.82], [15.07, Y, 13.82], [14.32, Y, 14.57], [14.32, Y, 16.07], ...LOWER];
/** From there to the rail above the jetty: whoever is not on the list and does not mind goes and stands there. */
const TO_RAIL = [[21.9, 0, 4.9], [21.9, 0, 2.5], [14.17, 0, 2.5], [7.27, 0, -4.03], [6.67, 0, -4.03], [6.52, 0, -4.33], [6.52, 0, -6.88], [5.17, 0, -8.22], [5.02, 0, -8.97], [5.02, 0, -13.9]];
const AT_RAIL = { tan: [3.9, 0, -13.9], perin: [2.8, 0, -13.9], novy: [1.7, 0, -13.9], ekdal: [0.6, 0, -13.9] };

const gone = { gone: true };
/** Where everybody stands at the muster: place, heading, pose. */
const MUSTER = {
  brandt: [[21.5, 0, 6.2], 0, 'wait'], idris: [[20.4, 0, 5.2], 3.14, 'work'], ilin: [[23.3, 0, 8.3], -0.9, 'wait'], novy: [[24.2, 0, 5.0], -0.8, 'still'], ekdal: [[22.6, 0, 4.4], 0.3, 'ward'], santos: [[20.0, 0, 7.6], 1.2, 'fear'],
  tarr: [[20.1, 0, 9.9], 1.9, 'idle'], aune: [[24.6, 0, 7.2], -1.5, 'ward'], havlik: [[24.5, 0, 8.8], -2.2, 'ill'], perin: [[25.1, 0, 4.4], -0.9, 'still'], tan: [[22.4, 0, 11.6], 3.0, 'still'], moe: [[21.4, 0, 10.4], 2.8, 'idle'], falk: [[22.6, 0, 9.8], 3.3, 'wait'],
  odell: [[21.3, 0, 8.5], 0.8, 'wait'], lund: [[22.0, 0, 7.6], -0.4, 'ill'], kool: [[22.9, 0, 6.4], -0.6, 'spent'], reis: [[19.6, 0, 6.3], 1.4, 'wait'], demir: [[23.3, 0, 10.35], -2.6, 'fear'],
};
/** Who still waits beside the boat when the player comes: the others are on board. */
const QUAY = { saar: [[-1.0, SEA, -13.7], -2.2], brandt: [[0.6, SEA, -14.6], -1.7], idris: [[2.0, SEA, -13.7], -1.6], vild: [[4.4, SEA, -14.6], -1.6] };
const quay = (id) => ({ quay: { pose: 'wait', yaw: QUAY[id][1], hears: 0.5 } });
/** The vessel is at the jetty this long after the list has been sent (s). */
const BERTH = { event: 'e-berth', after: 50 };
/** Somebody at the muster: gone until an event brings them, then there, and after the list has been sent on board or left behind. */
const person = (id, modes = {}, more = {}) => {
  const [at, yaw, pose] = MUSTER[id];
  return {
    zone: 'deck', at, yaw, start: 'gone', sees: 4, ...more,
    modes: { gone, muster: { pose, yaw, hears: 0.6 }, aboard: gone, left: { pose: COPIES.includes(id) ? 'still' : 'fear', yaw, hears: 0.4 }, ...(AT_RAIL[id] ? { rail: { path: [...TO_RAIL, AT_RAIL[id]], speed: 1.5, then: 'above' }, above: { pose: 'still', yaw: 3.14, hears: 0 } } : {}), ...(QUAY[id] ? quay(id) : {}), ...modes },
  };
};
const walk = (path, id, speed) => ({ path: [...path, MUSTER[id][0]], speed, then: 'muster' });
/** Out of the quarters behind the player, and then down by themselves. */
const follows = (id, speed, pace, prey) => ({
  follow: { follow: true, prey, pace, left: 'wait', exits: { 'w-out': [{ who: id, mode: 'out', zone: 'deck', to: [13.42, Y, 0.02] }], 'w-fire-out': [{ who: id, mode: 'aft', zone: 'deck', to: [20.48, Y, 13.82] }] } },
  wait: { pose: 'ward', scared: 'fear', hears: 0.8, prey }, out: walk(FROM_LOBBY, id, speed), aft: walk(FROM_FIRE, id, speed),
});
/** Up through the hatch from the emergency plant. */
const HATCH = [[20.48, 0, -0.43], [20.48, 0, 2.5], [21.9, 0, 3.4], [21.9, 0, 4.9]];
const taken = (id) => [{ flag: 'lost:' + id }, { sound: 'cough' }, { say: id + 'Lost', by: 'self' }];
const kool = SURVIVAL.movers.kool;

const movers = {
  saar: { ...E.movers.saar, modes: { ...E.movers.saar.modes, down: { path: [...SURVIVAL.movers.saar.modes.down.path.slice(0, -1), QUAY.saar[0]], speed: 2.7, then: 'quay' }, ...quay('saar') } },
  vild: { zone: 'deck', at: [11.0, 14, 14.0], yaw: -0.2, start: 'post', nodes: { hello: 'ward' }, sees: 12, modes: { post: { pose: 'wait', yaw: -0.2, hears: 0.6 }, aboard: gone, ...quay('vild') } },
  moe: person('moe', { roof: { pose: 'ward', yaw: 1.3, hears: 0.8 }, down: walk(FROM_ROOF, 'moe', 1.9) }, { at: [17.2, ROOF, -9.6], start: 'roof', yaw: 1.3 }),
  falk: person('falk', { roof: { pose: 'fear', yaw: 0.9, hears: 1 }, down: walk([[16.6, ROOF, -8.5], [17.3, ROOF, -9.0], [18.6, ROOF, -9.0], ...FROM_ROOF.slice(1)], 'falk', 1.8) }, { at: [16.4, ROOF, -7.6], start: 'roof', yaw: 0.9 }),
  tan: person('tan', { mast: { pose: 'still', yaw: -2.2, hears: 0 }, down: walk([[18.23, ROOF, 6.18], [18.6, ROOF, 5.4], [18.6, ROOF, -7.9], ...FROM_ROOF], 'tan', 1.6) }, { hear: 'still', talk: 'still' }),
  odell: person('odell', { in: { pose: 'wait', yaw: 1.57, hears: 0.4 }, ...follows('odell', 1.8, 2.4, false) }, { zone: 'quarters', at: [18.3, Y, -3.2], start: 'in', yaw: 1.57 }),
  lund: person('lund', { in: { pose: 'ill', yaw: 1.2, hears: 0.3 }, ...follows('lund', 1.4, 1.9, true) }, { zone: 'quarters', at: [17.4, Y, -4.6], start: 'in', yaw: 1.2, ill: 0.5, taken: taken('lund') }),
  kool: person('kool', { bed: { pose: 'bed', hears: 0 }, ...follows('kool', 1.3, 1.75, true) }, { zone: 'quarters', at: kool.at, yaw: kool.yaw, start: 'bed', lie: kool.lie, still: true, sees: 3, ill: 0.7, wear: kool.wear, taken: taken('kool') }),
  reis: person('reis', { cooks: { pose: 'work', yaw: -1.57, hears: 0.3 }, leaves: { path: [[16.9, Y, 6.6], [17.0, Y, 2.4], [17.0, Y, 0.6], [15.2, Y, 0]], speed: 1.7, then: 'door' }, door: gone, out: walk([...FROM_LOBBY, [20.75, 0, 9.5], [20.6, 0, 6.9]], 'reis', 1.9) }, { zone: 'quarters', at: [16.2, Y, 6.8], start: 'cooks', yaw: -1.57 }),
  tarr: person('tarr', { pumps: E.movers.tarr.modes.work, up: walk([[3.07, 0, -7.78], [3.07, 0, -1.18], [3.67, 0, -0.57], [15.82, 0, -0.57], [18.9, 0, 2.5], [21.9, 0, 2.5], [21.9, 0, 4.9], [20.95, 0, 5.7], [20.8, 0, 7.0]], 'tarr', 2.0) }),
  demir: person('demir', { up: walk([...HATCH, [21.38, 0, 8.13]], 'demir', 1.5) }), ilin: person('ilin', { up: walk([...HATCH, [21.38, 0, 8.13]], 'ilin', 1.4) }), ekdal: person('ekdal', { up: walk(HATCH, 'ekdal', 1.8) }),
  ...Object.fromEntries(['brandt', 'idris', 'novy', 'santos', 'aune', 'perin'].map((id) => [id, person(id)])), havlik: person('havlik', {}, { ill: 0.45 }),
};
/** People who only stand somewhere: Rand at the wall, and somebody on the boat, in blue, who already gave a name. */
const people = [
  { ...E.people.find((p) => p.id === 'rand' && p.when === 'letIn'), when: ['rand:in', '!in:jetty'] },
  { id: 'norden', of: 'player', zone: 'deck', at: [-0.45, 1.15, 0.18], afloat: true, yaw: 3.14, pose: 'hail', sees: 0, when: '!sent' },
  { id: 'norden', of: 'player', zone: 'deck', at: [-0.45, 1.15, 0.18], afloat: true, yaw: 3.14, pose: 'still', sees: 30, when: 'sent' },
];

const keep = (...ids) => ids.map((id) => E.spots.find((p) => p.id === id));
const at = (id) => MUSTER[id][0], here = (id) => ({ id: 's-' + id, zone: 'deck', at: [at(id)[0], 1.2, at(id)[2]], reach: 1.9, talk: id, person: id, when: `who:${id}=muster` });
const spots = [
  ...keep('s-saar', 's-cams', 's-save', 's-lines', 's-phone', 's-hood', 's-dryer', 's-battery1', 's-battery2', 'h-locker', 'h-counter', 'h-wardrobe', 'h-bunk'),
  { ...keep('s-board')[0], when: ['in:control', '!sent'] },
  { ...keep('s-radio')[0], talk: 'send', when: ['in:control', 'word'] },
  { id: 's-vild', zone: 'deck', at: [11.0, 15.2, 14.0], reach: 3, talk: 'vild', person: 'vild', when: 'who:vild=post' },
  // on the roof and up the mast
  { id: 's-moe', zone: 'deck', at: [17.2, ROOF + 1.2, -9.6], reach: 2.2, talk: 'moe', person: 'moe', when: { any: ['who:moe=roof', 'who:moe=muster'] } },
  { id: 's-falk', zone: 'deck', at: [16.4, ROOF + 1.2, -7.6], reach: 2.0, talk: 'falk', person: 'falk', when: { any: ['who:falk=roof', 'who:falk=muster'] } },
  { id: 's-feeder', zone: 'deck', at: [15.98, MAST + 0.8, 9.75], reach: 1.5, hold: 5, when: ['in:mast', '!fed', 'power:radio'], do: [{ flag: 'fed' }, { sound: 'line' }] },
  { id: 's-feeder0', zone: 'deck', at: [15.98, MAST + 0.8, 9.75], reach: 1.5, when: ['in:mast', '!fed', '!power:radio'], do: [{ say: 'dead', by: 'self' }, { flag: 'told:dead' }, { goal: 'toLines' }] },
  { id: 's-mast', zone: 'deck', at: [15.98, MAST + 1.25, 10.45], reach: 1.5, talk: 'boat', when: ['in:mast', 'fed'] },
  { id: 's-mastnote', zone: 'deck', at: [17.35, MAST + 1.05, 10.35], reach: 1.4, note: 'mast', when: 'in:mast' },
  { id: 's-tan', zone: 'deck', at: [18.2, ROOF + 1.2, 6.2], reach: 2.2, talk: 'tan', person: 'tan', when: { any: ['who:tan=mast', 'who:tan=muster'] } },
  { id: 's-ring', zone: 'deck', at: [14.38, 15.35, -12.55], reach: 1.9, talk: 'ring', when: ['ringing', '!answered'] },
  // in the quarters
  { ...keep('s-odell')[0], talk: 'knock', when: '!knocked' }, { id: 's-ruth', zone: 'quarters', at: [18.3, 8.2, -3.2], reach: 1.9, talk: 'odell', person: 'odell', when: ['knocked', { any: ['who:odell=in', 'who:odell=follow', 'who:odell=wait'] }] },
  { id: 's-lund', zone: 'quarters', at: [17.4, 8.2, -4.6], reach: 1.8, talk: 'lund', person: 'lund', when: ['knocked', { any: ['who:lund=in', 'who:lund=follow', 'who:lund=wait', 'who:lund=muster'] }] }, { ...keep('s-kool')[0], person: 'kool', when: { any: ['who:kool=bed', 'who:kool=follow', 'who:kool=wait', 'who:kool=muster'] } },
  { id: 's-reis', zone: 'quarters', at: [16.2, 8.2, 6.8], reach: 1.9, talk: 'reis', person: 'reis', when: { any: ['who:reis=cooks', 'who:reis=muster'] } },
  // where people gather
  ...['brandt', 'idris', 'ilin', 'novy', 'ekdal', 'santos', 'aune', 'havlik', 'perin', 'demir'].map(here), { ...here('tarr'), reach: 2.2, when: { any: ['who:tarr=pumps', 'who:tarr=muster'] } }, { ...here('odell'), id: 's-ruth2' },
  { id: 's-lifeboat', zone: 'deck', at: [22, 1.2, 14.2], reach: 2.4, talk: 'lifeboat', when: ['in:muster', 'sent', 'power:crane'] },
  { id: 's-boat', zone: 'deck', at: [-4.2, -16.4, -14.6], reach: 3.2, talk: 'quay', when: 'berthed' },
];

// ---- what happens by itself, once each, in this order
const LIST = ['saar', 'vild', ...Object.keys(MUSTER)], FULL = { atLeast: 3, of: ['rand', ...LIST].map((id) => `mark:${id}=cabin`) }, inside = 'zone:quarters';
const reached = (id) => ({ id: 'e-at-' + id, when: { any: [`who:${id}=out`, `who:${id}=aft`] }, do: [{ flag: 'here:' + id }, { checkpoint: true }] });
const events = [
  {
    id: 'e-start', do: [
      ...['heli', 'flood', 'radio', 'crane'].map((l) => ({ if: 'line:' + l, power: { [l]: true } })), { if: ['line:heli', 'line:flood', 'line:radio', 'line:crane'].map((l) => '!' + l), power: { heli: true, radio: true } }, { if: 'has:tag', item: 'tag23' },
      { if: [{ any: ['safe:ekdal', 'kept:ekdal'] }, '!stays:ekdal', '!lost:ekdal'], flag: 'ekdal:real' }, { if: ['!ekdal:real', '!barred'], flag: 'ekdal:copy' },
      ...['brandt', 'idris', 'aune', 'havlik', 'perin'].map((who) => ({ who, mode: 'muster' })), { if: '!stays:ilin', who: 'ilin', mode: 'muster' }, { if: '!stays:novy', who: 'novy', mode: 'muster' }, { if: { any: ['ekdal:real', 'ekdal:copy'] }, who: 'ekdal', mode: 'muster' }, { if: '!lost:santos', who: 'santos', mode: 'muster' },
      { if: 'safe:tarr', who: 'tarr', mode: 'muster' }, { if: '!safe:tarr', who: 'tarr', mode: 'pumps', to: [1.2, 0, -7.75] },
      { goal: 'toSaar' }, { say: 'start', by: 'saar' },
    ],
  },
  { id: 'e-word', when: 'word', do: [{ if: 'power:radio', goal: 'toMast' }, { if: '!power:radio', goal: 'toLines' }, { checkpoint: true }] },
  { id: 'e-vild', when: ['word', 'in:top'], after: 1, do: [{ say: 'vild', by: 'vild' }] },
  { id: 'e-line', when: ['word', 'power:radio', '!contact'], do: [{ goal: 'toMast' }] }, { id: 'e-dead', when: ['told:dead', 'power:radio', '!contact'], do: [{ goal: 'toMast' }] }, { id: 'e-dumb', when: ['told:dumb', 'power:radio'], do: [{ goal: 'toList' }] },
  { id: 'e-roof', when: ['in:roof', '!contact'], after: 1.5, do: [{ say: 'roof', by: 'self' }] },
  { id: 'e-mast', when: 'in:mast', after: 0.6, do: [{ say: 'mast', by: 'self' }] },
  { id: 'e-fed', when: 'fed', do: [{ say: 'fed', by: 'master' }] },
  { id: 'e-contact', when: 'contact', do: [{ goal: 'gather' }, { who: 'tan', mode: 'mast', zone: 'deck', to: [18.2, ROOF, 6.2] }, { checkpoint: true }] },
  { id: 'e-dawn', when: 'contact', after: 5, do: [{ say: 'dawn', by: 'self' }] },
  { id: 'e-tan', when: ['contact', '!in:mast', '!in:roof', '!in:helideck', 'who:tan=mast'], after: 1, do: [{ if: 'who:tan=mast', who: 'tan', mode: 'muster', to: at('tan') }] },
  { id: 'e-ring', when: ['contact', '!aloud', 'in:top'], after: 0.6, do: [{ flag: 'ringing' }, { sound: 'ring', at: [14.38, -12.55] }] },
  { id: 'e-ring2', when: ['ringing', '!answered', 'in:top'], after: 5, do: [{ sound: 'ring', at: [14.38, -12.55] }] },
  { id: 'e-inside', when: inside, after: 5, do: [{ threat: 'store', calm: 5 }, { say: 'inside', by: 'self' }] },
  { id: 'e-learnt', when: 'learnt', after: 1, do: [{ say: 'learnt', by: 'saar' }] },
  reached('odell'), reached('lund'), reached('kool'),
  { id: 'e-reis', when: 'who:reis=door', do: [{ flag: 'here:reis' }, { who: 'reis', mode: 'out', zone: 'deck', to: [13.42, Y, 0.02] }] },
  { id: 'e-muster', when: 'in:muster', after: 0.4, do: [
    { say: 'muster', by: 'brandt' }, { flag: 'seen:muster' }, { checkpoint: true },
  ] },
  ...['brandt', 'idris', 'ilin', 'aune', 'havlik', 'perin', 'novy', 'ekdal', 'santos', 'tan', 'tarr'].map((id) => ({ id: 'e-here-' + id, when: ['in:muster', `who:${id}=muster`], do: [{ flag: 'here:' + id }] })),
  { id: 'e-count', when: ['contact', 'seen:muster', 'here:odell'], after: 2, do: [{ goal: 'toList' }, { say: 'enough', by: 'saar' }] },
  {
    id: 'e-sent', when: 'sent', do: [
      { if: FULL, flag: 'full' },
      ...Object.keys(MUSTER).flatMap((id) => [{ if: `mark:${id}=aboard`, who: id, ...(QUAY[id] ? { mode: 'quay', to: QUAY[id][0] } : { mode: 'aboard' }) }, { if: `mark:${id}=cabin`, who: id, mode: 'aboard' }]),
      { if: 'mark:vild=aboard', who: 'vild', mode: 'quay', to: QUAY.vild[0] }, { if: 'mark:vild=cabin', who: 'vild', mode: 'aboard' },
      ...Object.keys(AT_RAIL).map((id) => ({ if: [`who:${id}=muster`, ...(id === 'ekdal' ? ['ekdal:copy'] : [])], who: id, mode: 'rail' })), ...Object.keys(MUSTER).map((id) => ({ if: `who:${id}=muster`, who: id, mode: 'left' })),
      { goal: 'toBoat' }, { checkpoint: true },
    ],
  },
  { id: 'e-sent2', when: 'sent', after: 2.5, do: [{ if: { any: ['mark:saar=aboard', 'mark:saar=cabin'] }, say: 'saarGoes', by: 'saar' }, { if: { any: ['mark:saar=aboard', 'mark:saar=cabin'] }, who: 'saar', mode: 'down' }, { if: ['!mark:saar=aboard', '!mark:saar=cabin'], say: 'saarStays', by: 'saar' }] },
  { id: 'e-rail', when: ['sent', 'in:lower', { any: Object.keys(AT_RAIL).flatMap((id) => [`who:${id}=rail`, `who:${id}=above`]) }], after: 3, do: [{ say: 'rail', by: 'self' }] },
  { id: BERTH.event, when: 'sent', after: BERTH.after, do: [{ flag: 'berthed' }] },
  { id: 'e-coming', when: ['sent', '!berthed', 'in:jetty'], after: 0.5, do: [{ if: '!berthed', say: 'coming', by: 'self' }] },
  { id: 'e-jetty', when: ['berthed', 'in:jetty'], after: 1, do: [{ say: 'jetty', by: 'master' }, { checkpoint: true }] },
];

/** Where to go; the first line that fits counts. */
const ON_JETTY = { when: 'in:jetty', at: [8.6, -17, -16] }, OUT = { when: inside, exits: ['w-out', 'w-fire-out'] }, HIGH = [{ when: 'in:mast', at: [16.5, MAST + 1.1, 8.95] }, { when: { any: ['in:roof', 'in:helideck'] }, at: [21.9, ROOF + 1, -13.2] }, { when: 'in:top', at: [14.2, 15, 16.0] }];
const LOW = { when: { any: ['in:lower', 'in:switchroom', 'in:muster'] }, at: [13.2, 0, 15] }, STEPS = { at: [13.6, 7.5, 15.4] }, MEDIC = [18.3, 8.2, -3.2];
const goals = {
  toSaar: [{ when: 'in:control', who: 'saar' }, { at: [9.0, 8.2, -3.2] }],
  toLines: [...HIGH, { when: 'in:switchroom', at: [11.0, 1.4, -7.6] }, { when: { any: ['in:lower', 'in:muster'] }, at: [8.6, 1, -4.3] }, OUT, ON_JETTY, STEPS],
  toMast: [{ when: 'in:mast', at: [15.98, MAST + 1.2, 10.2] }, { when: { any: ['in:roof', 'in:helideck'] }, at: [16.5, ROOF + 1.1, 8.7] }, { when: 'in:top', at: [15.9, 15.2, -13.8] }, OUT, LOW, ON_JETTY, STEPS],
  gather: [
    HIGH[0], { when: ['in:roof', 'who:moe=roof', { any: ['!told:wands', 'power:heli'] }], who: 'moe' }, { when: ['in:roof', 'who:falk=roof'], who: 'falk' }, ...HIGH.slice(1),
    { when: [inside, '!knocked'], at: [19.6, 8, -3.7] }, { when: [inside, 'who:odell=in'], at: MEDIC }, { when: [inside, 'who:odell=wait'], who: 'odell' }, OUT,
    { when: ['in:muster', '!met:brandt'], who: 'brandt' }, { when: ['in:muster', '!met:idris'], who: 'idris' }, ON_JETTY, { when: [{ any: ['!knocked', 'who:odell=in', 'who:odell=wait'] }, '!in:lower', '!in:muster', '!in:switchroom'], at: [14.0, 8, 0] }, { when: { any: ['in:lower', 'in:switchroom'] }, at: [21.5, 1.2, 6.2] }, LOW, STEPS,
  ],
  toList: [...HIGH, OUT, { when: 'in:control', at: [7.3, 8.5, -7.6] }, LOW, ON_JETTY, { at: [9.0, 8.2, -3.2] }],
  toBoat: [{ when: 'in:jetty', at: [-4.2, -16.4, -14.6] }, { when: { any: ['in:lower', 'in:switchroom', 'in:muster'] }, at: [7.8, 0.8, -16.6] }, ...HIGH, OUT, STEPS],
};

// ---- conversations: see content/incident/episode1.js
const go = { id: 'go' }, said = (by, options = [go], effects) => ({ by, ...(effects ? { do: effects } : {}), options });
/** Somebody who says one thing at first and another one afterwards. */
const brief = (id, more = {}, effects = []) => { // more: other nodes one can ask for: { node: { when, do } }
  const ask = Object.entries(more).map(([k, m]) => ({ id: k, to: k, ...(m.when ? { when: m.when } : {}) }));
  return { start: [{ when: 'met:' + id, node: 'again' }, { node: 'hello' }], nodes: { hello: said(id, [...ask, go], [{ flag: 'met:' + id }, ...effects]), again: said(id, [...ask, go]), ...Object.fromEntries(Object.entries(more).map(([k, m]) => [k, said(id, [go], m.do)])) } };
};
const wait = (id) => [{ id: 'wait', do: [{ who: id, mode: 'wait' }] }, go];
/** An end: what becomes of the player; the boat leaves with `boat`. */
const fate = (id, end = 'boat') => ({ id: 'yes', do: [{ flag: 'fate:' + id }, { end }] });
const WORDS = ['a', 'b', 'c'].map((w) => ({ id: w, to: [['right', [`value:word=${w}`, '!aloud']], ['late', `value:word=${w}`], ['wrong']] }));
const ASKED = [...WORDS, { id: 'nobody', to: 'nobody', when: 'note:mast' }, { id: 'stay', to: 'stay' }, go];
const check = (id) => ({ id, when: ['here:' + id, '!checked:' + id], to: COPIES.includes(id) ? 'late' : id === 'ekdal' ? [['late', 'ekdal:copy'], ['live']] : 'live', do: [{ flag: 'checked:' + id }] });
const CHECKS = ['tan', 'perin', 'novy', 'ekdal', 'aune'], USED = { atLeast: 2, of: CHECKS.map((id) => 'checked:' + id) };
const MORE = [{ id: 'more', to: [['empty', USED], ['again']] }];
/** Who is still down at the emergency plant and can be called up. Two with one name on one list: only one of them comes. */
const BELOW = [{ id: 'demir', to: 'demir', when: ['calm:demir', '!here:demir'] }, { id: 'ilin', to: 'ilin', when: ['stays:ilin', '!here:ilin'] }, { id: 'ekdal', to: 'ekdal', when: ['stays:ekdal', '!ekdal:copy', '!here:ekdal'] }];
const up = (id) => [{ flag: 'here:' + id }, { who: id, mode: 'up', to: HATCH[0] }];
const talks = {
  phone: E.talks.phone,
  saar: {
    start: [{ when: 'sent', node: 'after' }, { when: 'contact', node: 'back' }, { when: 'word', node: 'again' }, { node: 'hello' }],
    nodes: {
      hello: said('saar', [{ id: 'twice', to: 'twice' }, { id: 'learn', to: 'learn' }]),
      twice: said('saar', [{ id: 'learn', to: 'learn' }]),
      learn: said('saar', ['a', 'b', 'c'].map((w) => ({ id: w, to: 'word', do: [{ set: 'word', to: w }, { item: 'word' + w }] }))),
      word: said('saar', [go], [{ flag: 'word' }]),
      again: said('saar', [{ id: 'radio', to: 'radio', when: '!power:radio' }, go]), radio: said('saar'),
      back: said('saar', [{ id: 'list', to: 'list' }, { id: 'rang', to: 'rang', when: ['answered', '!told:rang'] }, { id: 'you', to: 'you', when: '!told:you' }, go]),
      list: said('saar', [{ id: 'rang', to: 'rang', when: ['answered', '!told:rang'] }, go]), rang: said('saar', [go], [{ flag: 'told:rang' }]), you: said('saar', [go], [{ flag: 'told:you' }]),
      after: said('saar'),
    },
  },
  vild: {
    start: [{ when: 'contact', node: 'late' }, { when: 'met:vild', node: 'again' }, { node: 'hello' }],
    nodes: { hello: said('vild', [{ id: 'roof', to: 'roof' }, go], [{ flag: 'met:vild' }]), roof: said('vild'), again: said('vild', [{ id: 'roof', to: 'roof' }, go]), late: said('vild', [{ id: 'perin', to: 'perin', when: ['power:flood', '!saw:perin'] }, go], [{ flag: 'met:vild' }]), perin: said('vild', [go], [{ flag: 'saw:perin' }]) },
  },
  boat: {
    start: [{ when: 'contact', node: 'again' }, { node: 'hello' }],
    nodes: {
      hello: said('master', [{ id: 'who', to: 'who' }, { id: 'me', to: 'who' }]),
      who: said('master', [{ id: 'aloud', to: 'aloud', do: [{ flag: 'aloud' }] }, { id: 'paper', to: 'paper' }]),
      aloud: said('master', [{ id: 'list', to: 'list' }]), paper: said('master', [{ id: 'list', to: 'list' }]),
      list: said('master', [go], [{ flag: 'contact' }]), again: said('master'),
    },
  },
  ring: { start: [{ node: 'hello' }], nodes: { hello: said('saar2', [{ id: 'say', to: 'thanks', do: [{ flag: 'aloud' }] }, { id: 'no', to: 'no' }, { id: 'who', to: 'who' }], [{ flag: 'answered' }]), who: said('saar2', [{ id: 'say', to: 'thanks', do: [{ flag: 'aloud' }] }, { id: 'no', to: 'no' }]), thanks: said('saar2'), no: said('saar2') } },
  tan: {
    start: [{ when: 'who:tan=muster', node: 'there' }, { node: 'hello' }],
    nodes: { hello: said('tan', [{ id: 'two', to: 'two' }, { id: 'down', to: 'down' }], [{ flag: 'met:tan' }, { flag: 'here:tan' }]), two: said('tan', [{ id: 'down', to: 'down' }]), down: said('tan', [go], [{ who: 'tan', mode: 'down' }]), there: said('tan', [go], [{ flag: 'met:tan' }]) },
  },
  moe: {
    start: [{ when: 'who:moe=muster', node: 'there' }, { when: '!contact', node: 'early' }, { when: 'told:wands', node: 'again' }, { node: 'hello' }],
    nodes: {
      early: said('moe'), hello: said('moe', [{ id: 'wands', to: 'wands' }]),
      wands: said('moe', [{ id: 'lit', to: 'comes', when: 'power:heli' }, { id: 'dark', to: 'stays', when: '!power:heli' }, go], [{ flag: 'told:wands' }, { note: 'helilog' }]),
      again: said('moe', [{ id: 'lit', to: 'comes', when: 'power:heli' }, { id: 'dark', to: 'stays', when: '!power:heli' }, go]), stays: said('moe'), comes: said('moe', [go], [{ flag: 'here:moe' }, { who: 'moe', mode: 'down' }]), there: said('moe'),
    },
  },
  falk: {
    start: [{ when: 'who:falk=muster', node: 'there' }, { when: '!contact', node: 'early' }, { node: 'hello' }],
    nodes: {
      early: said('falk', [{ id: 'dog', to: 'dog', when: '!real:falk' }, go]), hello: said('falk', [{ id: 'dog', to: 'dog', when: '!real:falk' }, { id: 'other', to: 'other' }, { id: 'come', to: 'comes' }]), dog: said('falk', [{ id: 'other', to: 'other' }, { id: 'come', to: 'comes', when: 'contact' }, go], [{ flag: 'real:falk' }]),
      other: said('falk', [{ id: 'come', to: 'comes', when: 'contact' }, go]), comes: said('falk', [go], [{ flag: 'here:falk' }, { who: 'falk', mode: 'down' }]), there: said('falk', [{ id: 'dog', to: 'dog', when: '!real:falk' }, go]),
    },
  },
  knock: { start: [{ node: 'hello' }], nodes: { hello: said('odell', [{ id: 'boat', to: 'boat' }, { id: 'code', to: 'opens' }, go]), boat: said('odell', [{ id: 'code', to: 'opens' }, go]), opens: said('odell', [go], [{ flag: 'knocked' }, { door: 'd-medical', open: true }]) } },
  odell: {
    start: [{ when: 'who:odell=muster', node: 'there' }, { when: 'who:odell=follow', node: 'along' }, { when: 'who:odell=wait', node: 'back' }, { node: 'hello' }],
    nodes: {
      hello: said('odell', [{ id: 'fever', to: 'fever', when: '!told:fever' }, { id: 'come', to: 'comes' }, go], [{ flag: 'told:mask' }]), fever: said('odell', [{ id: 'come', to: 'comes', when: '!who:odell=muster' }, go], [{ flag: 'told:fever' }]),
      comes: said('odell', [go], [{ who: 'odell', mode: 'follow' }, { who: 'lund', mode: 'follow' }]), along: said('odell', [{ id: 'fever', to: 'fever', when: '!told:fever' }, { id: 'wait', do: [{ who: 'odell', mode: 'wait' }, { if: 'who:lund=follow', who: 'lund', mode: 'wait' }] }, go]),
      back: said('odell', [{ id: 'come', do: [{ who: 'odell', mode: 'follow' }, { if: 'who:lund=wait', who: 'lund', mode: 'follow' }] }, go]), there: said('odell', [{ id: 'fever', to: 'fever', when: '!told:fever' }, go]),
    },
  },
  lund: brief('lund'),
  kool: {
    start: [{ when: 'who:kool=muster', node: 'there' }, { when: 'who:kool=follow', node: 'along' }, { when: 'who:kool=wait', node: 'back' }, { node: 'hello' }],
    nodes: { hello: said('kool', [{ id: 'up', to: 'up' }, go]), up: said('kool', [go], [{ who: 'kool', mode: 'follow', to: [24.6, Y, -10.6] }]), along: said('kool', wait('kool')), back: said('kool', [{ id: 'come', do: [{ who: 'kool', mode: 'follow' }] }, go]), there: said('kool') },
  },
  reis: { start: [{ when: 'who:reis=muster', node: 'there' }, { node: 'hello' }], nodes: { hello: said('reis', [{ id: 'plates', to: 'plates' }, { id: 'come', to: 'comes' }, go], [{ flag: 'met:reis' }]), plates: said('reis', [{ id: 'come', to: 'comes', when: '!who:reis=muster' }, go], [{ note: 'plates' }]), comes: said('reis', [go], [{ who: 'reis', mode: 'leaves' }]), there: said('reis', [{ id: 'plates', to: 'plates', when: '!note:plates' }, go]) } },
  brandt: {
    start: [{ when: 'met:brandt', node: 'again' }, { node: 'hello' }],
    nodes: { hello: said('brandt', [{ id: 'blue', to: 'blue' }, { id: 'who', to: 'who' }, go], [{ flag: 'met:brandt' }]), who: said('brandt', [{ id: 'blue', to: 'blue', when: '!told:blue' }, go]), blue: said('brandt', [go], [{ flag: 'told:blue' }]), again: said('brandt', [{ id: 'blue', to: 'blue', when: '!told:blue' }, go]) },
  },
  idris: {
    start: [{ when: USED, node: 'empty' }, { when: 'met:idris', node: 'again' }, { node: 'hello' }],
    nodes: {
      hello: said('idris', [{ id: 'check', to: 'whom' }, ...BELOW, go], [{ flag: 'met:idris' }]), again: said('idris', [{ id: 'check', to: 'whom' }, ...BELOW, go]),
      whom: said('idris', [...CHECKS.map(check), { id: 'none', to: 'again' }]), late: said('idris', MORE), live: said('idris', MORE), empty: said('idris', [...BELOW, go]),
      demir: said('idris', [go], up('demir')), ilin: said('idris', [go], up('ilin')), ekdal: said('idris', [go], [{ flag: 'ekdal:real' }, ...up('ekdal')]),
    },
  },
  ilin: brief('ilin'), novy: brief('novy', { hand: { when: '!saw:hand', do: [{ flag: 'saw:hand' }] } }), santos: brief('santos', {}, [{ note: 'drawing' }]), havlik: brief('havlik'), perin: brief('perin', { sleep: {} }), demir: brief('demir'),
  aune: brief('aune', { eats: { when: ['note:plates', '!told:aune'], do: [{ flag: 'told:aune' }] } }),
  tarr: { start: [{ when: 'who:tarr=pumps', node: 'pumps' }, { when: 'met:tarr', node: 'again' }, { node: 'hello' }], nodes: { pumps: said('tarr', [{ id: 'come', to: 'comes' }, go], [{ flag: 'met:tarr' }]), comes: said('tarr', [go], [{ flag: 'here:tarr' }, { who: 'tarr', mode: 'up' }]), hello: said('tarr', [go], [{ flag: 'met:tarr' }]), again: said('tarr') } },
  ekdal: { start: [{ when: 'ekdal:copy', node: 'copy' }, { node: 'hello' }], nodes: { hello: said('ekdal', [go], [{ flag: 'met:ekdal' }]), copy: said('ekdal2', [{ id: 'cap', to: 'cap' }, go], [{ flag: 'met:ekdal' }]), cap: said('ekdal2') } },
  send: {
    start: [{ when: 'sent', node: 'done' }, { when: '!contact', node: 'early' }, { when: '!power:radio', node: 'dead' }, { node: 'hello' }],
    nodes: { early: said('self'), dead: said('self', [go], [{ flag: 'told:dumb' }, { goal: 'toLines' }]), hello: said('master', [{ id: 'read', to: 'sure' }, { id: 'later' }]), sure: said('master', [{ id: 'yes', to: 'sent' }, { id: 'no' }]), sent: said('master', [go], [{ flag: 'sent' }]), done: said('master') },
  },
  quay: {
    start: [{ when: 'asked:word', node: 'back' }, { node: 'hello' }],
    nodes: {
      hello: said('master', ASKED, [{ flag: 'asked:word' }]), back: said('master', ASKED),
      right: said('master', [{ id: 'aboard', to: 'aboard' }, { id: 'cabin', to: 'cabin', when: '!full' }, { id: 'stay', to: 'remain' }]), late: said('master', [{ id: 'cabin', to: 'cabin', when: '!full' }, { id: 'left', to: 'left' }, { id: 'stay', to: 'remain' }]), wrong: said('master', [{ id: 'left', to: 'left' }, { id: 'stay', to: 'remain' }]),
      aboard: said('master', [fate('aboard')]), cabin: said('master', [fate('cabin')]), left: said('master', [fate('left')]),
      nobody: said('master', [fate('nobody'), { id: 'no', to: 'back' }]), stay: said('master', [fate('stayed'), { id: 'no', to: 'back' }]), remain: said('master', [fate('stayed')]),
    },
  },
  lifeboat: { start: [{ node: 'hello' }], nodes: { hello: said('self', [fate('lifeboat', 'launch'), { id: 'no' }]) } },
};

export const EPISODE = {
  ...E, id: 'signal-1', begins: 5 * 60 + 5, crew: CREW, marks: MARKS, unmarked: 'stays', limits: { cabin: 3 }, boat: [['waits', 'berthed'], ['comes', 'sent'], ['off']], berth: BERTH, dawn: 'contact',
  start: {
    zone: 'deck', at: [9.95, 7.03, -6.3], yaw: 0,
    state: { items: ['card'], flags: { dark: true, line: true, power: true, fireOpen: true, hatchOpen: true, 'met:saar': true }, power: { heli: false, flood: false, radio: false, crane: false, light: true, cams: true, vent: true, locks: false }, kit: { wedge: 1 }, torch: { on: true, charge: 1 }, goal: 'toSaar' },
  },
  spaces, ladders, floors, spots, people, movers, events, goals, talks, examine: ['tag23', 'worda', 'wordb', 'wordc'],
  lines: ['heli', 'flood', 'radio', 'crane'], choose: 2, rules: { once: true },
  caught: { ...E.caught, drops: [] }, lamps: [['hall']], mess: [[1]],
  tells: {
    fate: [...['aboard', 'cabin', 'left', 'stayed', 'nobody', 'lifeboat'].map((f) => [f, 'fate:' + f])],
    copies: [['none', 'fate:nobody'], ['many', { atLeast: 2, of: [...COPIES.map((id) => `mark:${id}=aboard`), ['mark:ekdal=aboard', 'ekdal:copy']] }], ['one', { any: [...COPIES.map((id) => `mark:${id}=aboard`), ['mark:ekdal=aboard', 'ekdal:copy']] }], ['none']],
    locked: [['none', 'fate:nobody'], ['empty', { any: [...COPIES.map((id) => `mark:${id}=cabin`), ['mark:ekdal=cabin', 'ekdal:copy']] }], ['none']], ill: [['none', 'fate:nobody'], ['loose', { any: ['mark:kool=aboard', 'mark:lund=aboard', 'mark:havlik=aboard'] }], ['none']],
    tag: [['yes', 'item:tag23'], ['no']],
  },
  /** Names under a heading at the end: which marks they have and which of them they should have (engine/game.js, finish). */
  lists: { aboard: { mark: ['aboard'], when: '!fate:nobody' }, cabins: { mark: ['cabin'], when: '!fate:nobody' }, copies: { mark: ['aboard', 'cabin'], proof: ['stays'], when: '!fate:nobody' }, behind: { mark: ['stays'], proof: ['aboard', 'cabin'], also: [...['odell', 'lund', 'kool', 'moe', 'falk', 'reis', 'tarr', 'demir'].map((id) => [id, ['!here:' + id, '!lost:' + id]]), ['ilin', ['stays:ilin', '!here:ilin']], ['ekdal', ['stays:ekdal', '!ekdal:real']]], when: '!fate:nobody' }, lost: { also: [['lund', 'lost:lund'], ['kool', 'lost:kool']] } },
  hands: [],
};
