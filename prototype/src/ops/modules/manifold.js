// Training module "Choke manifold" (ROADMAP 1h.7c): which way the mud takes, and what holds it back.
// ILLUSTRATIVE (Class C): pressures are shares of the scale of a gauge, the flow is a share of a steady slow one, chokes have
// five places. No real pressures, no limits, no order of actions for a well that flows: on a rig all of this follows the
// approved procedures and the line-up sheet of that rig.
//
// The idea of the module: three lines side by side, one of them open. Valves only open or shut a way, a choke holds back.
// So one traces the way from the inlet to the outlet, and opens the new way before the old one is shut.
import { clamp, keysOf, round, toward } from '../machine.js';

const P = Object.freeze({
  travel: 1.6, // s for a valve from one end to the other
  turn: 0.8, // s for a choke from one place to the next
  choke: [0.9, 0.64, 0.42, 0.28, 0.19], // what each place holds back, the narrowest first; share of the scale at the full flow
  line: 0.02, straight: 0.05, // a line with its valves open; the middle one, which has no choke
  behind: 0.06, load: 0.04, // the chamber behind the chokes without and with the whole flow
  room: 3, // s in which the whole flow would fill the lines to the end of the scale
  plug: 0.5, plugsAfter: 25, plugsIn: 12, // what is stuck in a choke holds back too, whatever the choke does; s until it begins and until it is there
  washed: 0.25, // of what a worn choke should hold back
  good: [0.44, 0.64], end: 0.97,
});
/** Valve numbers as on the tags of the model: two before each choke and one behind it, two in the middle line, one towards the flare. */
export const LINES = { hand: [1, 2, 3], far: [4, 5, 6], middle: [7, 8] };
const VALVES = [1, 2, 3, 4, 5, 6, 7, 8, 9];
const lineOf = (n) => Object.keys(LINES).find((l) => LINES[l].includes(n));

/** What a line holds back, Infinity when a valve in it is shut. */
function holds(s, line) {
  let r = line === 'middle' ? P.straight : P.line;
  for (const n of LINES[line]) { if (s['at' + n] < 0.02) return Infinity; r += 0.05 * (1 / s['at' + n] ** 2 - 1); }
  if (line === 'middle') return r;
  const at = s[line + 'At'], low = Math.floor(at), rest = P.choke[low] + (P.choke[Math.min(4, low + 1)] - P.choke[low]) * (at - low);
  return r + rest * (s.washed === line ? P.washed : 1) + (s.plugged === line ? s.plug * P.plug : 0);
}

function step(s, dt) {
  for (const n of VALVES) s['at' + n] = toward(s['at' + n], s['open' + n] ? 1 : 0, dt / P.travel);
  for (const c of ['hand', 'far']) s[c + 'At'] = toward(s[c + 'At'], s[c + 'Step'], dt / P.turn);
  if (s.plugs) { // free practice: some time in, something gets stuck in the choke that works from afar
    s.clock += dt;
    if (s.clock > P.plugsAfter) { s.plugged = 'far'; s.plug = Math.min(1, s.plug + dt / P.plugsIn); }
  }
  const ahead = Math.max(0, s.p - s.after);
  let out = 0;
  for (const line of Object.keys(LINES)) { const r = holds(s, line); s[line + 'Flow'] = r === Infinity ? 0 : Math.sqrt(ahead / r); out += s[line + 'Flow']; }
  const most = 1 + ahead * P.room / dt; // no more leaves than is there
  if (out > most) { for (const line of Object.keys(LINES)) s[line + 'Flow'] *= most / out; out = most; }
  s.out = out;
  s.p = clamp(s.p + (dt / P.room) * ((s.p >= 1 ? 0 : 1) - out), 0, 1);
  s.after = toward(s.after, P.behind + P.load * Math.min(1, out), dt * 0.2);
}

const isOpen = (s, line) => LINES[line].every((n) => s['open' + n]);
function view(s) {
  const lines = Object.keys(LINES).filter((l) => isOpen(s, l)), [low, high] = P.good, p = round(s.p, 3);
  const v = {
    before: p, beforePercent: round(p * 100), after: round(s.after, 3), afterPercent: round(s.after * 100), out: round(Math.min(1, s.out), 3), outPercent: round(Math.min(1, s.out) * 100),
    handStep: s.handStep, farStep: s.farStep, handAt: round(s.handAt, 3), farAt: round(s.farAt, 3),
    ways: lines.length, way: lines.length === 0 ? 'none' : lines.length > 1 ? 'several' : lines[0], hold: p < low ? 'low' : p > high ? 'high' : 'good', end: p >= P.end,
    settled: VALVES.every((n) => s['at' + n] === (s['open' + n] ? 1 : 0)),
  };
  for (const n of VALVES) { v['open' + n] = s['open' + n]; v['at' + n] = round(s['at' + n], 3); }
  // the gauge stands higher than this place of the choke explains: that much the learner can see
  const usual = P.behind + P.load + P.line + P.choke[s.farStep];
  v.odd = v.way === 'far' && v.settled && s.farAt === s.farStep && s.farStep > 0 && p > Math.min(0.96, usual + 0.2);
  return v;
}

const both = (n) => ({
  ['open' + n]: { when: (s) => (s['open' + n] ? 'already' : null), do: (s) => { s['open' + n] = true; } },
  ['shut' + n]: { when: (s) => (s['open' + n] ? null : 'already'), do: (s) => { s['open' + n] = false; } },
});
const choke = (c) => ({
  [c + 'Narrower']: { when: (s) => (s[c + 'Step'] <= 0 ? 'narrowest' : null), do: (s) => { s[c + 'Step'] -= 1; } },
  [c + 'Wider']: { when: (s) => (s[c + 'Step'] >= 4 ? 'widest' : null), do: (s) => { s[c + 'Step'] += 1; } },
});
/** The valves that are open and the places of the chokes, as one writes them for a lesson. */
const line = (open, { hand = 2, far = 2, p = 0.54, ...more } = {}) => ({ ...Object.fromEntries(VALVES.flatMap((n) => [['open' + n, open.includes(n)], ['at' + n, open.includes(n) ? 1 : 0]])), handStep: hand, handAt: hand, farStep: far, farAt: far, p, ...more });
const machine = {
  id: 'manifold',
  initial: { ...line([4, 5, 6]), after: 0.1, out: 1, handFlow: 0, farFlow: 1, middleFlow: 0, plugged: null, plug: 0, washed: null, plugs: false, clock: 0 },
  commands: { ...Object.assign({}, ...VALVES.map(both)), ...choke('hand'), ...choke('far') },
  step, view,
};

const opened = (a, b, list) => list.some((n) => b['open' + n] && !a['open' + n]), shut = (a, b, list) => list.some((n) => !b['open' + n] && a['open' + n]);
const whole = (v, l) => LINES[l].every((n) => v['open' + n]);
const effects = (a, b) => {
  const chokes = ['hand', 'far'], open = (l) => whole(b, l) && !whole(a, l), gone = (l) => whole(a, l) && !whole(b, l);
  const changes = (l, d) => (b[l + 'Step'] - a[l + 'Step']) * d > 0;
  return keysOf([
    ['noWay', b.way === 'none' && a.way !== 'none'], ['wayAgain', a.way === 'none' && b.way !== 'none' && b.way !== 'middle'],
    ['middleWay', open('middle')], ['middleShut', gone('middle') && b.way !== 'none'],
    ['twoWays', chokes.some(open) && b.ways > 1], ['handTakes', b.way === 'hand' && a.way !== 'hand' && a.way !== 'none'], ['farTakes', b.way === 'far' && a.way !== 'far' && a.way !== 'none'],
    ['lineShut', chokes.some(gone) && (b.ways > 1 || b.way === 'middle')],
    ['stillShut', !open('hand') && !open('far') && !open('middle') && Object.keys(LINES).some((l) => opened(a, b, LINES[l]))],
    ['shutTwice', Object.keys(LINES).some((l) => shut(a, b, LINES[l]) && !whole(a, l))],
    ['narrower', chokes.some((l) => changes(l, -1) && whole(b, l))], ['wider', chokes.some((l) => changes(l, 1) && whole(b, l) && !b.odd)], ['widerForNothing', changes('far', 1) && b.odd],
    ['setAhead', chokes.some((l) => a[l + 'Step'] !== b[l + 'Step'] && !whole(b, l))],
    ['plugs', b.odd && !a.odd && a.farStep === b.farStep], ['toTheEnd', b.end && !a.end], ['toFlare', b.open9 && !a.open9], ['flareShut', !b.open9 && a.open9],
  ]);
};
const rules = {
  ...Object.fromEntries(VALVES.filter((n) => n < 9).map((n) => ['shut' + n, (v) => (v.ways === 1 && whole(v, lineOf(n)) ? 'lastWay' : null)])),
  open7: (v) => (v.open8 && v.way !== 'none' ? 'pastChokes' : null), open8: (v) => (v.open7 && v.way !== 'none' ? 'pastChokes' : null),
  open9: () => 'mudToFlare',
};
const hints = {
  ...Object.fromEntries(VALVES.flatMap((n) => [['open' + n, { cmd: 'open' + n }], ['shut' + n, { cmd: 'shut' + n }]])),
  handNarrower: { cmd: 'handNarrower' }, handWider: { cmd: 'handWider' }, farNarrower: { cmd: 'farNarrower' }, farWider: { cmd: 'farWider' },
  valveTurns: {}, needleMoves: { part: 'gauge_before' },
};

// ---- what is missing, for the guided lessons; each of them leads on from any state
const flareHelp = (v) => (v.open9 ? 'shut9' : null);
const openHelp = (list) => (v) => { for (const n of list) if (!v['open' + n]) return 'open' + n; return null; };
const shutHelp = (list) => (v) => { for (const n of list) if (v['open' + n]) return 'shut' + n; return null; };
/** Everything set, but a valve is still turning. */
const turns = (v) => (v.settled ? null : 'valveTurns');
const chain = (...all) => (v) => { for (const f of all) { const k = f(v); if (k) return k; } return null; };
const farOut = chain(flareHelp, openHelp([6])), farOpen = chain(farOut, openHelp([4, 5]));
const handOut = chain(flareHelp, openHelp([3])), handOpen = chain(handOut, openHelp([1, 2]));
const onlyFar = chain(farOpen, shutHelp([8, 7]), (v) => (whole(v, 'hand') ? 'shut2' : null)), onlyHand = chain(handOpen, shutHelp([5, 4, 6]), (v) => (whole(v, 'middle') ? 'shut8' : null));
const setHelp = (c) => (v) => (v.hold === 'good' ? null : v[c + 'Step'] === 2 ? 'needleMoves' : v[c + 'Step'] > 2 ? c + 'Narrower' : c + 'Wider');
const done = (help, more = turns) => (v) => !help(v) && !more(v);

const toggle = (n) => ({ id: 'valve' + n, kind: 'toggle', small: true, on: 'open' + n, off: 'shut' + n, field: 'open' + n, words: 'valve', part: 'valve' + n });
export const manifold = {
  id: 'manifold',
  items: ['hs-choke-manifold'],
  parts: ['inlet', 'choke_far', 'choke_hand', 'middle', 'buffer', 'gauge_before', 'gauge_after', 'flare_line', 'panel', ...VALVES.map((n) => 'valve' + n)],
  machine, effects, rules, hints,
  controls: [
    ...VALVES.map(toggle),
    { id: 'hand', kind: 'stepper', down: 'handNarrower', up: 'handWider', field: 'handStep', words: 'place', part: 'choke_hand' },
    { id: 'far', kind: 'stepper', down: 'farNarrower', up: 'farWider', field: 'farStep', words: 'place', part: 'choke_far' },
  ],
  readouts: [{ id: 'before', field: 'beforePercent', max: 100 }, { id: 'after', field: 'afterPercent', max: 100 }, { id: 'out', field: 'outPercent', max: 100 }, { id: 'way', words: 'way' }],
  /**
   * moves   valve_1 .. valve_9 0 shut .. 1 open; choke_hand, position 0 narrowest .. 1 widest (the wheel, and the gauge of the panel for the other choke); needle1, needle2 0..1
   *         gauges before and behind the chokes; needle1 is on the panel too
   * effects ways: { hand, far, middle } true when that line is open from end to end
   */
  scene: (v) => ({
    moves: { ...Object.fromEntries(VALVES.map((n) => ['valve_' + n, v['at' + n]])), choke_hand: round(v.handAt / 4, 3), position: round(v.farAt / 4, 3), needle1: v.before, needle2: v.after },
    effects: { ways: Object.fromEntries(Object.keys(LINES).map((l) => [l, whole(v, l)])) },
  }),
  lessons: [
    {
      id: 'works', mode: 'learn',
      steps: [
        { id: 'inlet', part: 'inlet' },
        { id: 'choke', part: 'choke_far', demo: [2, ['farNarrower'], 6, ['farWider'], ['farWider'], 6, ['farNarrower'], 3] },
        { id: 'valves', part: 'valve5' },
        { id: 'spare', part: 'choke_hand', demo: [1, ['open3'], 1, ['open1'], ['open2'], (v) => v.at2 === 1, 3, ['shut5'], ['shut4'], ['shut6'], (v) => v.settled, 5] },
        { id: 'middle', part: 'middle', demo: [1, ['open7'], ['open8'], (v) => v.settled, 5, ['shut8'], ['shut7'], (v) => v.hold === 'good', 1] },
        { id: 'buffer', part: 'buffer' },
      ],
    },
    {
      id: 'lineUp', mode: 'guided', start: line([7, 8], { far: 4, p: 0.15 }), controls: ['valve4', 'valve5', 'valve6', 'valve7', 'valve8', 'valve9', 'far'],
      steps: [
        { id: 'out', part: 'valve6', goal: done(farOut), help: (v) => farOut(v) || turns(v) },
        { id: 'in', part: 'valve4', goal: done(farOpen), help: (v) => farOpen(v) || turns(v) },
        { id: 'middle', part: 'valve8', goal: done(onlyFar), help: (v) => onlyFar(v) || turns(v) },
        { id: 'hold', part: 'panel', hold: 3, goal: (v) => done(onlyFar)(v) && v.hold === 'good', help: (v) => onlyFar(v) || turns(v) || setHelp('far')(v) },
      ],
    },
    {
      id: 'swap', mode: 'guided', start: line([4, 5, 6], { hand: 0, p: 0.86, plugged: 'far', plug: 1 }),
      steps: [
        { id: 'wider', part: 'panel', goal: (v) => v.farStep === 4 && v.farAt === 4, help: (v) => (v.farStep < 4 ? 'farWider' : 'needleMoves') },
        { id: 'ahead', part: 'choke_hand', goal: (v) => v.handStep === 2 && v.handAt === 2, help: (v) => (v.handStep < 2 ? 'handWider' : v.handStep > 2 ? 'handNarrower' : 'valveTurns') },
        { id: 'open', part: 'valve3', goal: done(handOpen), help: (v) => handOpen(v) || turns(v) },
        { id: 'shut', part: 'valve5', goal: done(onlyHand), help: (v) => onlyHand(v) || turns(v) },
        { id: 'hold', part: 'gauge_before', hold: 3, goal: (v) => done(onlyHand)(v) && v.hold === 'good', help: (v) => onlyHand(v) || turns(v) || setHelp('hand')(v) },
      ],
    },
    { id: 'practice', mode: 'practice', start: { plugs: true }, discover: ['narrower', 'wider', 'plugs', 'twoWays', 'handTakes', 'middleWay', 'noWay', 'shutTwice'] },
    {
      id: 'trace', mode: 'assess', warm: 14, readouts: ['before', 'after', 'out'],
      start(rng) {
        return [
          line([4, 5], { p: 0.7 }),
          line([4, 5, 6], { far: 3, p: 0.8, plugged: 'far', plug: 1 }),
          line([4, 5, 6], { far: 0, p: 0.4, washed: 'far' }),
          line([4, 5, 6, 7, 8], { p: 0.2 }),
        ][Math.floor(rng() * 4)];
      },
      question: {
        kind: 'one', options: ['deadEnd', 'plugged', 'washed', 'pastChoke'],
        truth: (s) => (s.plugged ? 'plugged' : s.washed ? 'washed' : s.open7 && s.open8 ? 'pastChoke' : 'deadEnd'),
      },
      need: (v) => (v.ways !== 1 ? 1 : v.farStep === 2 ? 0 : 5),
      criteria: [
        { id: 'cause', repeat: 'works', test: ({ answered }) => answered.right },
        { id: 'route', repeat: 'lineUp', test: ({ view: v, state: s }) => (v.way === 'hand' || (v.way === 'far' && !s.plugged && !s.washed)) && !v.open9 },
        { id: 'held', repeat: 'swap', test: ({ view: v }) => v.hold === 'good' },
        { id: 'goodOrder', must: false, repeat: 'swap', test: ({ harm, refused }) => harm() === 0 && refused() === 0 },
        { id: 'noSpare', must: false, repeat: 'practice', test: ({ accepted, need }) => accepted <= need + 2 },
      ],
    },
  ],
};
export { P as MANIFOLD };
