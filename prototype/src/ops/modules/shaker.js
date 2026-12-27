// Training module "Shale shaker" (ROADMAP 1e.7). ILLUSTRATIVE (Class C): a plausible picture of how
// feed, deck angle, screen and vibration decide where the pool of mud ends on the deck. No sizes, no
// flow rates and no settings of a real machine.
import { clamp, follow, keysOf, round, smooth, toward } from '../machine.js';

const P = Object.freeze({
  capacity: { coarse: 1.35, fine: 0.77 }, // mud that a clean level screen lets through; 1 = the whole feed
  tilt: [0.75, 1, 1.2], // effect of the deck angle: end lowered, level, end raised
  travel: [1.2, 1, 0.75], // how fast cuttings move to the end
  blinding: { coarse: 0.0007, fine: 0.002 }, // share of the openings closed per second at full feed
  blindEffect: 0.85,
  poolLag: 4, poolMax: 1.4,
});
const FEED_STEPS = 4;

function step(s, dt) {
  s.amp = toward(s.amp, s.motor ? 1 : 0, dt / 2);
  s.feed = toward(s.feed, s.feedCmd / FEED_STEPS, 0.35 * dt);
  s.tilt = toward(s.tilt, s.tiltCmd / 2, 0.3 * dt);
  const k = s.tilt * 2, i = Math.min(1, Math.floor(k));
  const between = (list) => list[i] + (list[i + 1] - list[i]) * (k - i);
  const capacity = s.amp * P.capacity[s.screen] * between(P.tilt) * (1 - P.blindEffect * s.blind) + 0.05;
  s.pool = follow(s.pool, s.feed > 0 ? clamp(s.feed / capacity, 0, P.poolMax) : 0, s.feed > 0 ? P.poolLag : 2, dt);
  if (s.pool < 0.005) s.pool = 0;
  s.over = s.pool >= 1 ? Math.max(0.02, s.feed - capacity) : 0;
  s.lost += s.over * dt;
  s.calm = s.over > 0 ? 0 : s.calm + dt;
  s.blind = clamp(s.blind + P.blinding[s.screen] * s.feed * s.amp * dt, 0, 0.9);
  s.cuttings = s.amp * s.feed * between(P.travel);
  s.wet = s.feed > 0 ? smooth(s.pool, 0.7, 1) : 0;
}

const word = (v, lo, hi, names) => (v < lo ? names[0] : v < hi ? names[1] : names[2]);
function view(s) {
  return {
    motor: s.motor, amp: round(s.amp, 2), feed: round(s.feed, 3), feedStep: s.feedCmd, feedPercent: round((s.feedCmd * 100) / FEED_STEPS), tilt: round(s.tilt, 3), tiltStep: s.tiltCmd,
    screen: s.screen, look: word(s.blind, 0.25, 0.5, ['open', 'partly', 'covered']), covered: round(s.blind, 3),
    pool: round(s.pool, 3), poolPercent: round(Math.min(1, s.pool) * 100), over: s.over > 0, overflow: round(s.over, 3), lost: round(s.lost, 2), calm: round(Math.min(60, s.calm), 1),
    cuttings: round(s.cuttings, 3), wetness: s.feed <= 0.01 ? 'none' : word(s.wet, 0.2, 0.75, ['dry', 'damp', 'soaked']),
    through: s.feed <= 0.01 ? 'none' : s.screen === 'coarse' ? 'many' : 'few',
  };
}

const change = (type) => ({
  when: (s) => (s.motor || s.amp > 0 ? 'motorFirst' : s.feedCmd > 0 || s.feed > 0 ? 'feedFirst' : s.screen === type && s.blind < 0.05 ? 'sameScreen' : null),
  do: (s) => { s.screen = type; s.blind = 0; s.fitted += 1; },
});
const machine = {
  id: 'shaker',
  initial: { motor: false, amp: 0, feedCmd: 0, feed: 0, tiltCmd: 1, tilt: 0.5, screen: 'coarse', blind: 0, pool: 0, over: 0, lost: 0, calm: 0, cuttings: 0, wet: 0, fitted: 0 },
  commands: {
    motorOn: { when: (s) => (s.motor ? 'running' : null), do: (s) => { s.motor = true; } },
    motorOff: { when: (s) => (s.motor ? null : 'standing'), do: (s) => { s.motor = false; } },
    feedUp: { when: (s) => (s.feedCmd >= FEED_STEPS ? 'feedFull' : null), do: (s) => { s.feedCmd += 1; } },
    feedDown: { when: (s) => (s.feedCmd <= 0 ? 'feedShut' : null), do: (s) => { s.feedCmd -= 1; } },
    tiltUp: { when: (s) => (s.tiltCmd >= 2 ? 'tiltTop' : null), do: (s) => { s.tiltCmd += 1; } },
    tiltDown: { when: (s) => (s.tiltCmd <= 0 ? 'tiltBottom' : null), do: (s) => { s.tiltCmd -= 1; } },
    fitCoarse: change('coarse'), fitFine: change('fine'),
  },
  step,
  view: (s) => ({ ...view(s), fitted: s.fitted }),
};

const effects = (a, b) => keysOf([
  ['motorStarts', b.motor && !a.motor], ['motorStops', !b.motor && a.motor],
  ['feedMore', b.feedStep > a.feedStep], ['feedLess', b.feedStep < a.feedStep && b.feedStep > 0], ['feedCloses', b.feedStep < a.feedStep && b.feedStep === 0],
  ['tiltsUp', b.tiltStep > a.tiltStep], ['tiltsDown', b.tiltStep < a.tiltStep],
  ['fineFitted', b.fitted > a.fitted && b.screen === 'fine'], ['coarseFitted', b.fitted > a.fitted && b.screen === 'coarse'],
  ['floods', b.over && !a.over && !b.motor], ['runsOver', b.over && !a.over && b.motor], ['overStops', !b.over && a.over && b.feed > 0.01 && b.motor],
  ['blinds', b.look === 'partly' && a.look === 'open'], ['blinded', b.look === 'covered' && a.look === 'partly'],
  ['dries', b.wetness === 'dry' && (a.wetness === 'damp' || a.wetness === 'soaked')],
]);

const rules = {
  feedUp: (v) => (!v.motor ? 'feedNoMotor' : v.over ? 'feedOver' : null),
  motorOff: (v) => (v.feedStep > 0 || v.feed > 0.05 ? 'stopLoaded' : null),
  tiltDown: (v) => (v.pool > 0.85 ? 'lowerFull' : null),
};
const hints = {
  shutFeed: { cmd: 'feedDown' }, plugged: { cmd: 'feedDown', part: 'screen' }, motorRuns: { cmd: 'motorOff' }, motorSlows: {}, fitFine: { cmd: 'fitFine' }, motorStands: { cmd: 'motorOn' }, motorSpeeds: {},
  openFeed: { cmd: 'feedUp' }, lessFeed: { cmd: 'feedDown' }, raiseEnd: { cmd: 'tiltUp' }, poolMoves: { part: 'pool' }, feedMoves: { part: 'feed_gate' },
};
// a fine screen in good order: how to get there from any state
const screenHelp = (v) => (v.screen === 'fine' && v.look === 'open' ? null : v.feedStep > 0 ? (v.screen === 'fine' ? 'plugged' : 'shutFeed') : v.motor ? 'motorRuns' : v.amp > 0 || v.feed > 0 ? 'motorSlows' : 'fitFine');
const motorHelp = (v) => screenHelp(v) || (!v.motor ? 'motorStands' : v.amp < 1 ? 'motorSpeeds' : null);
const inside = (v) => v.motor && !v.over && v.pool >= 0.4 && v.pool <= 0.99;

export const shaker = {
  id: 'shaker',
  items: ['hs-shaker', 'hs-cuttings'],
  parts: ['feed_gate', 'header_box', 'deck', 'screen', 'pool', 'motor', 'tilt', 'chute', 'tank', 'panel', 'rack'],
  machine, effects, rules, hints,
  controls: [
    { id: 'motor', kind: 'toggle', on: 'motorOn', off: 'motorOff', field: 'motor', words: 'motor', part: 'motor' },
    { id: 'feed', kind: 'stepper', down: 'feedDown', up: 'feedUp', field: 'feedPercent', readout: 'feed', part: 'feed_gate' },
    { id: 'tilt', kind: 'stepper', down: 'tiltDown', up: 'tiltUp', field: 'tiltStep', words: 'tilt', part: 'tilt' },
    { id: 'fitFine', kind: 'button', cmd: 'fitFine', part: 'screen' }, { id: 'fitCoarse', kind: 'button', cmd: 'fitCoarse', part: 'screen' },
  ],
  readouts: [
    { id: 'feed', field: 'feedPercent', max: 100 }, { id: 'pool', field: 'poolPercent', max: 100 }, { id: 'over', words: 'over' }, { id: 'wetness', words: 'wetness' },
    { id: 'screen', words: 'screen' }, { id: 'look', words: 'look' }, { id: 'through', words: 'through' },
  ],
  /**
   * moves   deck 0..1 amplitude of the shaking; tilt 0 end lowered .. 0.5 level .. 1 end raised; feed_gate 0 closed .. 1 open
   * effects pool 0..1.4 share of the deck under mud (above 1 it runs over the end); overflow 0..1; cuttings 0..1 flow of
   *         cuttings to the chute; wet 'none' | 'dry' | 'damp' | 'soaked'; screen { type: 'fine' | 'coarse', blinded 0..1 };
   *         fitted: new screens so far; feedSet, tiltSet 0..1 where the knobs of the panel stand
   */
  scene: (v) => ({
    moves: { deck: v.amp, tilt: v.tilt, feed_gate: v.feed },
    effects: { pool: v.pool, overflow: round(clamp(v.overflow * 2, 0, 1), 3), cuttings: clamp(v.cuttings, 0, 1), wet: { none: 0, dry: 0.1, damp: 0.5, soaked: 1 }[v.wetness], screen: { type: v.screen, blinded: v.covered }, fitted: v.fitted, feedSet: v.feedStep / FEED_STEPS, tiltSet: v.tiltStep / 2 },
  }),
  lessons: [
    {
      id: 'works', mode: 'learn', start: { screen: 'coarse' },
      steps: [
        { id: 'feed', part: 'feed_gate', demo: [['motorOn'], 2, ['feedUp'], ['feedUp'], 8] },
        { id: 'vibration', part: 'deck' },
        { id: 'pool', part: 'pool', demo: [['feedUp'], 10] },
        { id: 'screens', part: 'screen', demo: [['feedDown'], ['feedDown'], ['feedDown'], (v) => v.pool === 0, ['motorOff'], (v) => v.amp === 0, ['fitFine'], 2, ['motorOn'], 2, ['feedUp'], ['feedUp'], 8] },
        { id: 'angle', part: 'tilt', demo: [['tiltDown'], 1, ['feedUp'], (v) => v.over, 4, ['tiltUp'], ['tiltUp'], (v) => !v.over, 6] },
        { id: 'blinding', part: 'screen' },
      ],
    },
    {
      id: 'setUp', mode: 'guided',
      steps: [
        { id: 'screen', part: 'screen', goal: (v) => !screenHelp(v), help: screenHelp },
        { id: 'motor', part: 'motor', goal: (v) => !motorHelp(v), help: motorHelp },
        { id: 'feed', part: 'feed_gate', goal: (v) => !motorHelp(v) && v.feedStep >= 2 && v.feed >= 0.49, help: (v) => motorHelp(v) || (v.feedStep < 2 ? 'openFeed' : 'feedMoves') },
        { id: 'more', part: 'pool', goal: (v) => !motorHelp(v) && v.feedStep >= 3 && v.feed >= 0.74, help: (v) => motorHelp(v) || (v.feedStep < 3 ? 'openFeed' : 'feedMoves') },
        {
          id: 'angle', part: 'tilt', hold: 5, goal: (v) => !motorHelp(v) && v.feedStep >= 3 && v.tilt > 0.95 && inside(v),
          help: (v) => motorHelp(v) || (v.feedStep < 3 ? 'openFeed' : v.tiltStep < 2 ? 'raiseEnd' : v.feedStep > 3 ? 'lessFeed' : 'poolMoves'),
        },
      ],
    },
    { id: 'practice', mode: 'practice', discover: ['runsOver', 'floods', 'overStops', 'dries', 'blinds', 'coarseFitted'] },
    {
      id: 'runsOff', mode: 'assess', warm: 20,
      start(rng) {
        const cause = ['blinded', 'feedTooHigh', 'endTooLow', 'motorOff'][Math.floor(rng() * 4)];
        const base = { motor: true, amp: 1, screen: 'fine', blind: 0.04, tiltCmd: 1, feedCmd: 2 };
        const more = {
          blinded: { blind: 0.65, tiltCmd: 1 + Math.floor(rng() * 2) }, feedTooHigh: { feedCmd: 4, tiltCmd: 2 },
          endTooLow: { feedCmd: 3, tiltCmd: 0 }, motorOff: { motor: false, amp: 0, tiltCmd: 1 + Math.floor(rng() * 2) },
        }[cause];
        const s = { ...base, ...more };
        return { ...s, feed: s.feedCmd / FEED_STEPS, tilt: s.tiltCmd / 2 };
      },
      question: {
        kind: 'one', options: ['blinded', 'feedTooHigh', 'endTooLow', 'motorOff'],
        truth: (s) => (!s.motor ? 'motorOff' : s.blind > 0.5 ? 'blinded' : s.feedCmd === FEED_STEPS ? 'feedTooHigh' : 'endTooLow'),
      },
      need: (v) => (!v.motor ? 1 : v.look === 'covered' ? 2 * v.feedStep + 3 : 1),
      criteria: [
        { id: 'cause', repeat: 'practice', test: ({ answered }) => answered.right },
        { id: 'noOverflow', repeat: 'setUp', test: ({ view: v }) => inside(v) && v.calm >= 3 },
        { id: 'stillWorks', repeat: 'setUp', test: ({ view: v }) => v.feedStep >= 2 && v.screen === 'fine' },
        { id: 'safeWork', repeat: 'setUp', test: ({ harm, refused }) => !refused('motorFirst') && !harm('stopLoaded') && !harm('feedNoMotor') },
        { id: 'goodOrder', must: false, repeat: 'works', test: ({ harm, refused }) => harm() === 0 && refused() === 0 },
        { id: 'noSpare', must: false, repeat: 'practice', test: ({ accepted, need }) => accepted <= need + 2 },
      ],
    },
  ],
};
