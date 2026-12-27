// Training module "Tanks and manifold" (ROADMAP 1e.6): three tanks in a row, their suction valves,
// equalizer valves and agitators. ILLUSTRATIVE (Class C). Levels are shares of a full tank and change
// many times faster than on a rig, so that a lesson takes minutes. All mud from the well comes back into
// the first tank, under the shaker; the pump draws from the tanks whose suction valves are open.
import { PARAMS } from '../../sim/circulation.js';
import { clamp, follow, keysOf, round, toward } from '../machine.js';

const N = [0, 1, 2];
const P = Object.freeze({
  valveTravel: 1.5,
  draw: 0.008, // share of a tank that the running pump takes per second
  equalize: 0.25, // share per second and per unit of level difference
  low: 0.06, // below this level a tank gives air instead of mud
  settleUp: 0.012, settleDown: 0.03, // sediment without and with a running agitator, share per second
  even: 0.12, // levels count as even within this difference
  flowGpm: 60 * PARAMS.displacementGalPerStroke, // shown for the constant pump rate of this module
  tankBbl: PARAMS.initialPitBbl / 2, // three tanks at two thirds make the volume of the prototype model
});
const EQ = ['12', '23'];

function step(s, dt) {
  for (const i of N) {
    s.suction[i] = toward(s.suction[i], s.suctionCmd[i], dt / P.valveTravel);
    s.speed[i] = toward(s.speed[i], s.agitator[i] ? 1 : 0, dt / 2);
    s.settled[i] = clamp(s.settled[i] + (s.speed[i] > 0.5 ? -P.settleDown : P.settleUp) * dt, 0, 1);
  }
  // the tanks with an open suction valve share the draw by their level
  const give = N.map((i) => (s.suction[i] >= 0.5 && s.level[i] > P.low ? s.suction[i] * s.level[i] : 0));
  const sum = give[0] + give[1] + give[2];
  const opened = N.filter((i) => s.suction[i] >= 0.5);
  const thick = Math.max(0, ...opened.map((i) => (s.settled[i] - 0.5) * 0.8)); // sediment narrows the way out of the tank
  const air = opened.some((i) => s.level[i] <= P.low) ? 0.5 : 1; // an empty tank on the line lets air in
  s.air = s.pump && air < 1;
  const want = s.pump && sum > 0 ? P.draw * (1 - thick) * air : 0;
  s.flow = toward(s.flow, want, (P.draw / 2) * dt);
  if (sum === 0) s.flow = 0;
  s.back = follow(s.back, s.flow, PARAMS.returnLagSec, dt);
  for (const i of N) if (sum > 0) s.level[i] -= (s.flow * dt * give[i]) / sum;
  s.level[0] += s.back * dt;
  EQ.forEach((_, k) => {
    s.eq[k] = toward(s.eq[k], s.eqCmd[k], dt / P.valveTravel);
    const q = P.equalize * s.eq[k] * (s.level[k] - s.level[k + 1]) * dt;
    s.level[k] -= q; s.level[k + 1] += q;
  });
  s.spill = false;
  for (const i of N) {
    if (s.level[i] > 1) { s.spilled += s.level[i] - 1; s.level[i] = 1; s.spill = true; }
    s.level[i] = Math.max(0, s.level[i]);
  }
}

function view(s) {
  const spread = Math.max(...s.level) - Math.min(...s.level);
  const v = {
    pump: s.pump, flow: round((s.flow / P.draw) * P.flowGpm), back: round((s.back / P.draw) * P.flowGpm),
    starved: s.pump && s.suction.every((x, i) => x < 0.5 || s.level[i] <= P.low), air: s.air,
    spread: round(spread, 3), even: spread <= P.even, spill: s.spill, spilled: round(s.spilled * P.tankBbl, 1),
    total: round((s.level[0] + s.level[1] + s.level[2]) * P.tankBbl),
    mud: s.pump && s.air ? 'air' : s.pump && s.flow > 0 ? (N.some((i) => s.suction[i] >= 0.5 && s.settled[i] > 0.5) ? 'thick' : 'good') : 'none',
  };
  for (const i of N) {
    const n = i + 1;
    v['suction' + n] = round(s.suction[i], 3); v['suctionOpen' + n] = s.suctionCmd[i] === 1; v['level' + n] = round(s.level[i], 4); v['percent' + n] = round(s.level[i] * 100);
    v['agitator' + n] = s.agitator[i]; v['speed' + n] = round(s.speed[i], 2); v['settled' + n] = round(s.settled[i], 3); v['sediment' + n] = round(s.settled[i] * 100);
  }
  EQ.forEach((k, i) => { v['eq' + k] = round(s.eq[i], 3); v['eqOpen' + k] = s.eqCmd[i] === 1; });
  return v;
}

const pair = (on, off, get, set) => ({ [on]: { when: (s) => (get(s) ? 'already' : null), do: (s) => set(s, true) }, [off]: { when: (s) => (get(s) ? null : 'already'), do: (s) => set(s, false) } });
const machine = {
  id: 'tanks',
  initial: {
    level: [0.66, 0.66, 0.66], suction: [1, 0, 0], suctionCmd: [1, 0, 0], eq: [1, 1], eqCmd: [1, 1], agitator: [true, true, true], speed: [1, 1, 1], settled: [0, 0, 0],
    pump: false, flow: 0, back: 0, air: false, spill: false, spilled: 0,
  },
  commands: Object.assign({
    startPump: { when: (s) => (s.pump ? 'running' : null), do: (s) => { s.pump = true; } },
    stopPump: { when: (s) => (s.pump ? null : 'standing'), do: (s) => { s.pump = false; } },
  },
  ...N.map((i) => pair('openSuction' + (i + 1), 'closeSuction' + (i + 1), (s) => s.suctionCmd[i] === 1, (s, on) => { s.suctionCmd[i] = on ? 1 : 0; })),
  ...EQ.map((k, i) => pair('openEqualizer' + k, 'closeEqualizer' + k, (s) => s.eqCmd[i] === 1, (s, on) => { s.eqCmd[i] = on ? 1 : 0; })),
  ...N.map((i) => pair('startAgitator' + (i + 1), 'stopAgitator' + (i + 1), (s) => s.agitator[i], (s, on) => { s.agitator[i] = on; }))),
  step, view,
};

const some = (test) => [1, 2, 3].some(test);
const others = (v, n) => some((k) => k !== n && v['suctionOpen' + k]);
function effects(a, b) {
  const on = (f, list = [1, 2, 3]) => list.some((n) => b[f + n] && !a[f + n]);
  const off = (f, list = [1, 2, 3]) => list.some((n) => !b[f + n] && a[f + n]);
  return keysOf([
    ['pumpStarts', b.pump && !a.pump], ['pumpStops', !b.pump && a.pump],
    ['suctionOpens', on('suctionOpen')], ['suctionCloses', off('suctionOpen')],
    ['equalizerOpens', on('eqOpen', EQ)], ['equalizerCloses', off('eqOpen', EQ)],
    ['agitatorStarts', on('agitator')], ['agitatorStops', off('agitator')],
    ['starved', b.starved && !a.starved && !b.air], ['sucksAir', b.air && !a.air],
    ['levelsPart', b.spread >= 0.2 && a.spread < 0.2], ['levelsMeet', b.even && !a.even],
    ['spills', b.spill && !a.spill], ['settles', some((n) => b['settled' + n] >= 0.25 && a['settled' + n] < 0.25)], ['clears', some((n) => b['settled' + n] <= 0.05 && a['settled' + n] > 0.05)],
    ['thick', b.mud === 'thick' && a.mud !== 'thick'],
  ]);
}

const rules = {
  startPump: (v) => (!some((n) => v['suctionOpen' + n]) ? 'startNoSuction' : null),
  closeEqualizer12: (v) => (v.pump && (v.suctionOpen2 || v.suctionOpen3) ? 'cutOff' : null),
  closeEqualizer23: (v) => (v.pump && v.suctionOpen3 ? 'cutOff' : null),
};
for (const n of [1, 2, 3]) {
  rules['closeSuction' + n] = (v) => (v.pump && !others(v, n) ? 'lastSuction' : null);
  rules['openSuction' + n] = (v) => (v['level' + n] < 0.12 ? 'emptyTank' : null);
  rules['stopAgitator' + n] = () => 'stopAgitator';
}
const hints = {
  pumpStands: { cmd: 'startPump' }, agitator1: { cmd: 'startAgitator1' }, agitator2: { cmd: 'startAgitator2' }, agitator3: { cmd: 'startAgitator3' },
  open3: { cmd: 'openSuction3' }, close1: { cmd: 'closeSuction1' }, close2: { cmd: 'closeSuction2' }, valveMoves: {},
  equalizer12: { cmd: 'openEqualizer12' }, equalizer23: { cmd: 'openEqualizer23' }, waitLevels: { part: 'tank3' }, waitSediment: { part: 'agitator3' },
};
const stirHelp = (v) => (!v.agitator1 ? 'agitator1' : !v.agitator2 ? 'agitator2' : !v.agitator3 ? 'agitator3' : null);
const drawHelp = (v) => (!v.suctionOpen3 ? 'open3' : v.suction3 < 0.95 ? 'valveMoves' : v.suctionOpen1 ? 'close1' : v.suctionOpen2 ? 'close2' : v.suction1 + v.suction2 > 0.05 ? 'valveMoves' : !v.pump ? 'pumpStands' : null);
const joinHelp = (v) => (!v.eqOpen12 ? 'equalizer12' : !v.eqOpen23 ? 'equalizer23' : v.eq12 + v.eq23 < 1.9 ? 'valveMoves' : null);
const only3 = (v) => !drawHelp(v);

const tankControls = [1, 2, 3].flatMap((n) => [
  { id: 'suction' + n, kind: 'toggle', on: 'openSuction' + n, off: 'closeSuction' + n, field: 'suctionOpen' + n, words: 'valve', part: `tank${n}_suction` },
  { id: 'agitator' + n, kind: 'toggle', on: 'startAgitator' + n, off: 'stopAgitator' + n, field: 'agitator' + n, words: 'motor', part: 'agitator' + n },
]);

export const tanks = {
  id: 'tanks',
  items: ['hs-mud-tanks', 'hs-mixing-hopper'],
  parts: ['tank1', 'tank2', 'tank3', 'tank1_suction', 'tank2_suction', 'tank3_suction', 'equalizer12', 'equalizer23', 'agitator1', 'agitator2', 'agitator3', 'return', 'suction_line', 'panel'],
  machine, effects, rules, hints,
  controls: [
    ...tankControls,
    ...EQ.map((k) => ({ id: 'equalizer' + k, kind: 'toggle', on: 'openEqualizer' + k, off: 'closeEqualizer' + k, field: 'eqOpen' + k, words: 'valve', part: 'equalizer' + k })),
    { id: 'pump', kind: 'toggle', on: 'startPump', off: 'stopPump', field: 'pump', words: 'motor', part: 'suction_line' },
  ],
  readouts: [
    ...[1, 2, 3].map((n) => ({ id: 'level' + n, field: 'percent' + n, max: 100 })),
    { id: 'total', max: 3 * P.tankBbl }, { id: 'flow', max: P.flowGpm * 1.25 }, { id: 'mud', words: 'mud' },
    ...[1, 2, 3].map((n) => ({ id: 'sediment' + n, field: 'sediment' + n, max: 100 })),
  ],
  /**
   * moves   tank1_suction .. tank3_suction, equalizer12, equalizer23 0 closed .. 1 open; agitator1 .. agitator3 0..1 of full speed
   * effects level1 .. level3 0..1 of a full tank; sediment1 .. sediment3 0..1; returnFlow, draw 0..1; spill, air, pump 0 | 1
   */
  scene(v) {
    const moves = { equalizer12: v.eq12, equalizer23: v.eq23 };
    const out = { returnFlow: round(v.back / P.flowGpm, 3), draw: round(v.flow / P.flowGpm, 3), spill: v.spill ? 1 : 0, air: v.air ? 1 : 0, pump: v.pump ? 1 : 0 };
    for (const n of [1, 2, 3]) {
      moves[`tank${n}_suction`] = v['suction' + n]; moves['agitator' + n] = v['speed' + n];
      out['level' + n] = v['level' + n]; out['sediment' + n] = v['settled' + n];
    }
    return { moves, effects: out };
  },
  lessons: [
    {
      id: 'works', mode: 'learn', start: { level: [0.7, 0.7, 0.7], eq: [0, 0], eqCmd: [0, 0] },
      steps: [
        { id: 'row', part: 'tank2' },
        { id: 'return', part: 'return', demo: [['startPump'], 8] },
        { id: 'suction', part: 'tank3_suction', demo: [['openSuction3'], 2, ['closeSuction1'], 20] },
        { id: 'equalizer', part: 'equalizer12', demo: [['openEqualizer12'], ['openEqualizer23'], (v) => v.even, 6] },
        { id: 'agitator', part: 'agitator2', demo: [['stopAgitator2'], (v) => v.settled2 > 0.3, ['startAgitator2'], 6] },
        { id: 'watch', part: 'tank1' },
      ],
    },
    {
      id: 'drawThree', mode: 'guided', warm: 6,
      start: { level: [0.75, 0.62, 0.55], eq: [0, 0], eqCmd: [0, 0], agitator: [true, true, false], speed: [1, 1, 0], settled: [0, 0, 0.35], pump: true, flow: P.draw, back: P.draw },
      steps: [
        { id: 'stir', part: 'agitator3', goal: (v) => !stirHelp(v), help: stirHelp },
        { id: 'open', part: 'tank3_suction', goal: (v) => v.suction3 > 0.95, help: (v) => (v.suctionOpen3 ? 'valveMoves' : 'open3') },
        { id: 'close', part: 'tank1_suction', goal: only3, help: drawHelp },
        { id: 'join', part: 'equalizer12', goal: (v) => !joinHelp(v), help: joinHelp },
        {
          id: 'even', part: 'tank3', hold: 5, goal: (v) => v.even && only3(v) && !joinHelp(v) && !stirHelp(v) && v.settled3 < 0.15,
          help: (v) => stirHelp(v) || drawHelp(v) || joinHelp(v) || (v.even ? 'waitSediment' : 'waitLevels'),
        },
      ],
    },
    { id: 'practice', mode: 'practice', start: { eq: [0, 0], eqCmd: [0, 0] }, discover: ['starved', 'levelsPart', 'sucksAir', 'levelsMeet', 'settles', 'spills'] },
    {
      id: 'lineUp', mode: 'assess',
      start(rng) {
        const flip = (p) => (rng() < p ? 1 : 0);
        let suction = [0, 0, 1], eq = [1, 1];
        while (suction.join('') === '001' || suction.join('') === '000') suction = [flip(0.5), flip(0.5), flip(0.5)];
        while (eq[0] && eq[1]) eq = [flip(0.5), flip(0.5)];
        const agitator = N.map(() => rng() < 0.6);
        return {
          level: N.map(() => 0.5 + 0.05 * Math.floor(rng() * 6)), suction, suctionCmd: suction, eq, eqCmd: eq, agitator, speed: agitator.map((x) => (x ? 1 : 0)),
          settled: agitator.map((x) => (x ? 0 : 0.2)), pump: true, flow: P.draw, back: P.draw,
        };
      },
      need: (v) => (v.suctionOpen3 ? 0 : 1) + (v.suctionOpen1 ? 1 : 0) + (v.suctionOpen2 ? 1 : 0) + (v.eqOpen12 ? 0 : 1) + (v.eqOpen23 ? 0 : 1) + [1, 2, 3].filter((n) => !v['agitator' + n]).length,
      criteria: [
        { id: 'source', repeat: 'drawThree', test: ({ view: v }) => only3(v) && v.flow > 0 },
        { id: 'even', repeat: 'drawThree', test: ({ view: v }) => v.even && !joinHelp(v) },
        { id: 'stirred', repeat: 'works', test: ({ view: v }) => !stirHelp(v) },
        { id: 'neverStarved', repeat: 'practice', test: ({ seen, view: v }) => !seen('starved', 'sucksAir', 'pumpStops') && !v.starved },
        { id: 'noSpill', must: false, repeat: 'practice', test: ({ view: v, harm }) => v.spilled === 0 && harm() === 0 },
        { id: 'noSpare', must: false, repeat: 'practice', test: ({ accepted, need, refused }) => accepted <= need + 2 && refused() === 0 },
      ],
    },
  ],
};
