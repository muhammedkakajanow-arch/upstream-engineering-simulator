// Training module "Mixing hopper" (ROADMAP 1h.7g): how powder gets into the mud. A pump drives mud through a narrow
// nozzle under the hopper, and the fast jet pulls the powder down with it. ILLUSTRATIVE (Class C): two powders, sacks of one
// size, everything goes much faster than on a rig. No recipe, no density and no mixing rate of a real mud is shown; what
// goes in and how much is decided there by the mud engineer.
//
// The idea of the module: the jet does the work, the hand only lets the powder go at the pace of the jet. So the pump
// comes first and stops last, the gate is opened half, one sack follows the other, and nobody believes a sample that was
// taken before the tank is mixed.
import { clamp, keysOf, round, toward } from '../machine.js';

const P = Object.freeze({
  jet: 1.6, gate: 1.4, // seconds: the pump comes up to speed; the gate from shut to full
  sack: 0.3, room: 0.62, before: 1.7, pour: 1.9, away: 0.7, // a sack fills this share of the cone; up to here another one fits; lift, pour, put the empty one away
  flow: 0.086, block: 7.5, rinse: 6, hang: 0.55, // share of the cone per second at full gate; seconds of full gate until the throat is blocked, and until the jet has washed it free; so much clay at once hangs
  up: 7, down: 3, water: 10, wet: 0.25, // seconds for the cone to fill with mud from below, to empty, to fill with water; powder below this level turns to paste
  part: 0.1, spread: 5, thin: 0.013, // what one sack changes in the tank; seconds until the tank has mixed it in; what water takes away per second
  cup: 2.6, near: 0.045, fresh: 0.02, lump: 0.3, shake: 2,
});
const GATE = ['shut', 'half', 'full'];
const open = (s) => s.gate > 0.05;
const pulls = (s) => s.jet > 0.3 && !s.plugged;
const inCone = (s) => s.barite + s.clay;

function step(s, dt) {
  s.jet = toward(s.jet, s.pump ? 1 : 0, dt / P.jet);
  s.gate = toward(s.gate, s.gateStep / 2, dt / P.gate);
  s.shake = Math.max(0, s.shake - dt);
  // a sack on its way: lifted from the table, emptied over the grate, put away
  if (s.sack) {
    const was = s.sackTime;
    s.sackTime += dt;
    const share = clamp((s.sackTime - P.before) / P.pour, 0, 1) - clamp((was - P.before) / P.pour, 0, 1);
    s[s.sack] += share * P.sack;
    if (s.sackTime >= P.before + P.pour + P.away) { s.sack = null; s.sackTime = 0; }
  }
  // liquid in the cone: mud from below when the jet does not pull, or water from the hose
  const drains = open(s) && pulls(s);
  if (drains) s.up = Math.max(0, s.up - (dt / P.down) * s.gate);
  else if (open(s)) s.up += (dt / P.up) * s.gate;
  if (s.water) { if (drains) s.freshWater += P.thin * dt; else s.up += dt / P.water; }
  s.over = s.up > 1; // only while more comes
  if (s.over) { s.spilled += s.up - 1; s.up = 1; }
  if (open(s) && !drains && s.up > P.wet && inCone(s) > 0.02) { s.plugged = true; s.load = 1; } // powder that lies in liquid turns to paste and sinks into the throat
  // powder
  const can = drains && inCone(s) > 0 && s.up <= P.wet;
  if (can && !s.loose && s.clay > P.hang) s.hangs = true;
  if (inCone(s) < 0.02) { s.hangs = false; s.loose = false; }
  s.sinks = can && !s.hangs;
  if (s.sinks) {
    const all = inCone(s), go = Math.min(all, P.flow * s.gate * dt), b = (go * s.barite) / all, c = go - b;
    s.barite -= b; s.clay -= c;
    if (inCone(s) < 0.004) { s.barite = 0; s.clay = 0; }
    s.freshWeight += (b / P.sack) * P.part; s.freshBody += (c / P.sack) * P.part;
    if (s.gate > 0.75) s.lumps = Math.min(1, s.lumps + (c / P.sack) * P.lump);
  }
  // more than the jet can carry away heaps up in the throat; a shut gate lets the jet wash it free
  if (!s.plugged) s.load = clamp(s.load + (s.sinks && s.gate > 0.75 ? dt / P.block : -dt / P.rinse), 0, 1);
  else if (!open(s) && s.jet > 0.5) s.load = Math.max(0, s.load - dt / P.rinse);
  if (s.load >= 1) s.plugged = true;
  if (s.load <= 0) s.plugged = false;
  if (s.sinks) s.secret = false;
  // the tank
  const k = 1 - Math.exp(-dt / P.spread), w = s.freshWeight * k, b = s.freshBody * k, h = s.freshWater * k;
  s.freshWeight -= w; s.freshBody -= b; s.freshWater -= h;
  s.weight = (s.weight + w) * (1 - 1.3 * h); s.body = (s.body + b) * (1 - 0.7 * h);
  s.lumps = Math.max(0, s.lumps - dt * 0.004);
  s.added += w + b + h;
  if (s.cup > 0) {
    s.cup = Math.max(0, s.cup - dt);
    if (s.cup === 0) s.sample = { n: (s.sample ? s.sample.n : 0) + 1, weight: s.weight, body: s.body, mixed: s.cupMixed, at: s.added };
  }
}

const mixing = (s) => s.freshWeight + s.freshBody + s.freshWater > P.fresh;
const compare = (x, want, names) => (x < want - P.near ? names[0] : x > want + P.near ? names[2] : names[1]);
function view(s) {
  const q = s.sample, valid = Boolean(q && q.mixed && s.added - q.at < 0.012 && !mixing(s)), all = inCone(s);
  const left = (k) => Math.max(0, s.order[k] - s.poured[k]);
  return {
    worn: s.worn, pump: s.pump, jet: round(s.jet, 3), gateStep: s.gateStep, gateWord: GATE[s.gateStep], gate: round(s.gate, 3), gateStands: Math.abs(s.gate - s.gateStep / 2) < 0.02,
    pull: round(s.jet * (s.plugged ? 0 : 1 - 0.3 * s.gate), 3), pullPercent: round(100 * s.jet * (s.plugged ? 0 : 1 - 0.3 * s.gate)),
    cone: round(all, 3), conePercent: round(100 * Math.min(1, all)), clayShare: all > 0 ? round(s.clay / all, 2) : 0, room: all + (s.sack ? P.sack : 0) <= P.room, empty: all === 0 && !s.sack,
    powder: all === 0 ? 'none' : s.sinks ? 'sinks' : 'lies', sinks: s.sinks, hangs: s.hangs, plugged: s.plugged, load: round(s.load, 3), secret: s.secret,
    up: round(s.up, 3), inHopper: s.over ? 'over' : s.up > 0.05 ? 'some' : 'none', over: s.over, spilled: round(s.spilled, 3), water: s.water, shaking: s.shake > 0, shakes: s.shakes,
    sack: s.sack || 'none', sackTime: round(s.sackTime, 2), busy: Boolean(s.sack), barites: s.poured.barite, clays: s.poured.clay, leftBarite: left('barite'), leftClay: left('clay'), orderDone: s.poured.barite >= s.order.barite && s.poured.clay >= s.order.clay,
    mix: mixing(s) ? 'mixing' : 'even', lumps: s.lumps < 0.12 ? 'none' : s.lumps < 0.5 ? 'some' : 'many',
    cup: s.cup > 0, samples: q ? q.n : 0, sampled: valid, weight: !q ? 'unknown' : !q.mixed ? 'uneven' : compare(q.weight, s.wantWeight, ['light', 'right', 'heavy']), body: !q ? 'unknown' : !q.mixed ? 'uneven' : compare(q.body, s.wantBody, ['thin', 'right', 'thick']),
    result: !valid ? (q ? 'old' : 'unknown') : 'new',
  };
}

const pourOne = (kind) => ({
  when: (s) => (s.sack ? 'handsFull' : inCone(s) > P.room ? 'coneFull' : null),
  do: (s) => { s.sack = kind; s.sackTime = 0; s.poured[kind] += 1; s.loose = false; },
});
const machine = {
  id: 'hopper',
  initial: {
    worn: false, pump: false, jet: 0, gateStep: 0, gate: 0, shake: 0, shakes: 0, water: false, sack: null, sackTime: 0, poured: { barite: 0, clay: 0 }, order: { barite: 0, clay: 0 },
    barite: 0, clay: 0, up: 0, over: false, spilled: 0, sinks: false, hangs: false, loose: false, load: 0, plugged: false, secret: false,
    weight: 0.5, body: 0.5, wantWeight: 0.5, wantBody: 0.5, freshWeight: 0, freshBody: 0, freshWater: 0, lumps: 0, added: 0, cup: 0, cupMixed: false, sample: null,
  },
  commands: {
    wear: { when: (s) => (s.worn ? 'alreadyWorn' : null), do: (s) => { s.worn = true; } },
    pumpOn: { when: (s) => (s.pump ? 'running' : null), do: (s) => { s.pump = true; } },
    pumpOff: { when: (s) => (s.pump ? null : 'standing'), do: (s) => { s.pump = false; } },
    gateWider: { when: (s) => (s.gateStep >= 2 ? 'gateFull' : null), do: (s) => { s.gateStep += 1; } },
    gateNarrower: { when: (s) => (s.gateStep <= 0 ? 'gateShut' : null), do: (s) => { s.gateStep -= 1; } },
    pourBarite: pourOne('barite'), pourClay: pourOne('clay'),
    shake: { when: (s) => (s.shake > 0 ? 'shakesAlready' : null), do: (s) => { s.shake = P.shake; s.shakes += 1; if (s.hangs) { s.hangs = false; s.loose = true; } } },
    waterOn: { when: (s) => (s.water ? 'already' : null), do: (s) => { s.water = true; } },
    waterOff: { when: (s) => (s.water ? null : 'already'), do: (s) => { s.water = false; } },
    sample: { when: (s) => (s.cup > 0 ? 'cupBusy' : null), do: (s) => { s.cup = P.cup; s.cupMixed = !mixing(s); } },
  },
  step, view,
};

function effects(a, b) {
  const news = b.samples > a.samples, good = b.weight === 'right' && b.body === 'right', much = b.weight === 'heavy' || b.body === 'thick', loosens = a.hangs && !b.hangs && b.shakes > a.shakes;
  return keysOf([
    ['maskOn', b.worn && !a.worn], ['pumpStarts', b.pump && !a.pump], ['pumpStops', !b.pump && a.pump],
    ['gateOpens', b.gateStep > a.gateStep && a.gateStep === 0], ['gateWide', b.gateStep > a.gateStep && a.gateStep === 1], ['gateLess', b.gateStep < a.gateStep && b.gateStep === 1], ['gateShuts', b.gateStep < a.gateStep && b.gateStep === 0],
    ['bariteIn', b.barites > a.barites], ['clayIn', b.clays > a.clays], ['loosens', loosens], ['shakes', b.shakes > a.shakes && !loosens], ['waterRuns', b.water && !a.water], ['waterStops', !b.water && a.water], ['cupTaken', b.cup && !a.cup],
    ['tooEarly', news && b.weight === 'uneven'], ['asWanted', news && good], ['tooMuch', news && b.weight !== 'uneven' && much], ['tooLittle', news && b.weight !== 'uneven' && !much && !good],
    ['blocks', b.plugged && !a.plugged && b.up <= 0.05], ['paste', b.plugged && !a.plugged && b.up > 0.05], ['clears', !b.plugged && a.plugged], ['hangs', b.hangs && !a.hangs], ['lumps', b.lumps !== 'none' && a.lumps === 'none'],
    ['mudRises', b.up > 0.12 && a.up <= 0.12 && !b.water], ['runsOver', b.over && !a.over], ['drains', b.up <= 0.05 && a.up > 0.05], ['emptied', b.empty && !a.empty], ['spread', b.mix === 'even' && a.mix === 'mixing' && b.empty],
  ]);
}

const noJet = (v) => !v.pump || v.jet < 0.5;
const pourRule = (kind) => (v) => (!v.worn ? 'noMask' : noJet(v) ? 'pourNoJet' : kind && v.gateStep === 2 ? 'clayWide' : null);
const rules = {
  pourBarite: pourRule(false), pourClay: pourRule(true),
  gateWider: (v) => (noJet(v) ? 'openNoJet' : null),
  pumpOff: (v) => (v.gateStep > 0 || v.gate > 0.1 ? 'stopOpen' : v.plugged ? 'stopBlocked' : null),
  waterOn: (v) => (noJet(v) || v.gateStep === 0 || v.plugged ? 'waterNoWay' : null),
  sample: (v) => (v.mix === 'mixing' || !v.empty ? 'sampleEarly' : null),
};
const hints = {
  mask: { cmd: 'wear' }, pumpStands: { cmd: 'pumpOn' }, pumpSpeeds: { part: 'gauge' }, shutGate: { cmd: 'gateNarrower' }, rinses: { part: 'throat' }, openGate: { cmd: 'gateWider' }, lessGate: { cmd: 'gateNarrower' }, gateMoves: { part: 'gate' },
  shakeCone: { cmd: 'shake' }, mudSinks: { part: 'cone' }, pourBarite: { cmd: 'pourBarite' }, pourClay: { cmd: 'pourClay' }, sackBusy: {}, coneBusy: { part: 'cone' }, coneEmpties: { part: 'cone' }, tankMixes: { part: 'tank' }, takeSample: { cmd: 'sample' }, cupBusy: {},
  stopPump: { cmd: 'pumpOff' }, pumpSlows: {}, shutWater: { cmd: 'waterOff' },
};
const readyHelp = (v) => (!v.worn ? 'mask' : !v.pump ? 'pumpStands' : v.jet < 0.95 ? 'pumpSpeeds' : null);
const freeHelp = (v) => (v.plugged ? (v.gateStep > 0 ? 'shutGate' : 'rinses') : null);
/** The jet runs, the gate stands half open and the powder goes down. */
const wayHelp = (v) => readyHelp(v) || freeHelp(v) || (v.gateStep < 1 ? 'openGate' : v.gateStep > 1 ? 'lessGate' : !v.gateStands ? 'gateMoves' : v.up > 0.05 ? (v.water ? 'shutWater' : 'mudSinks') : v.hangs ? 'shakeCone' : null);
const pourHelp = (v) => wayHelp(v) || (v.orderDone ? null : v.busy ? 'sackBusy' : v.cone > P.room ? 'coneBusy' : v.leftBarite > 0 ? 'pourBarite' : 'pourClay');
const emptyHelp = (v) => pourHelp(v) || (v.busy ? 'sackBusy' : !v.empty ? 'coneEmpties' : null);
const shutHelp = (v) => (v.gateStep > 0 ? (v.empty && !v.plugged && !v.water ? 'shutGate' : v.water ? 'shutWater' : wayHelp(v) || 'coneEmpties') : v.pump ? (v.gateStands ? 'stopPump' : 'gateMoves') : v.jet > 0.05 ? 'pumpSlows' : null);
const sampleHelp = (v) => (v.water ? 'shutWater' : v.mix === 'mixing' ? 'tankMixes' : v.cup ? 'cupBusy' : v.sampled ? null : 'takeSample');
const RUNS = { worn: true, pump: true, jet: 1 }, HALF = { gateStep: 1, gate: 0.5 };
const CAUSES = ['pumpOff', 'gateShut', 'blocked', 'hangs'];

export const hopper = {
  id: 'hopper',
  items: ['hs-mixing-hopper'],
  parts: ['cone', 'gate', 'throat', 'pump', 'gauge', 'sacks', 'mask', 'shaker', 'water', 'cup', 'tank', 'panel'],
  machine, effects, rules, hints,
  controls: [
    { id: 'mask', kind: 'button', cmd: 'wear', field: 'worn', words: 'worn', once: true, part: 'mask' },
    { id: 'pump', kind: 'toggle', on: 'pumpOn', off: 'pumpOff', field: 'pump', words: 'motor', part: 'pump' },
    { id: 'gate', kind: 'stepper', row: true, down: 'gateNarrower', up: 'gateWider', field: 'gateWord', words: 'gate', part: 'gate' },
    { id: 'barite', kind: 'button', cmd: 'pourBarite', part: 'sacks' }, { id: 'clay', kind: 'button', cmd: 'pourClay', part: 'sacks' },
    { id: 'shake', kind: 'button', cmd: 'shake', part: 'shaker' },
    { id: 'water', kind: 'toggle', on: 'waterOn', off: 'waterOff', field: 'water', words: 'valve', part: 'water' },
    { id: 'sample', kind: 'button', cmd: 'sample', part: 'cup' },
  ],
  readouts: [
    { id: 'leftBarite' }, { id: 'leftClay' }, { id: 'pull', field: 'pullPercent', max: 100 }, { id: 'cone', field: 'conePercent', max: 100 }, { id: 'powder', words: 'powder' }, { id: 'inHopper', words: 'inHopper' },
    { id: 'mix', words: 'mix' }, { id: 'weight', words: 'weight' }, { id: 'body', words: 'body' }, { id: 'lumps', words: 'lumps' },
  ],
  /**
   * moves   gate 0 shut .. 1 full; draught 0..1 the needle of the gauge; pump 0..1 speed; shake, water, lamp_run, lamp_shake 0 | 1; mask 1 worn; cup 1 in use
   * effects barite, clay 0..1 share of the cone; up 0..1 liquid in the cone; over, sinks, hangs, plugged 0 | 1; load 0..1 heaped up in the throat;
   *         sack 'none' | 'barite' | 'clay' with time in s, and before, pour, away: how long its parts take; secret 1: the drawing does not show what is wrong
   */
  scene: (v) => ({
    moves: { gate: v.gate, draught: v.pull, pump: v.jet, shake: v.shaking ? 1 : 0, water: v.water ? 1 : 0, lamp_run: v.pump ? 1 : 0, lamp_shake: v.shaking ? 1 : 0, mask: v.worn ? 1 : 0, cup: v.cup ? 1 : 0 },
    effects: {
      barite: round(v.cone * (1 - v.clayShare), 3), clay: round(v.cone * v.clayShare, 3), up: v.up, over: v.over ? 1 : 0, sinks: v.sinks ? 1 : 0, hangs: v.hangs ? 1 : 0, plugged: v.plugged ? 1 : 0, load: v.load,
      sack: v.sack, time: v.sackTime, before: P.before, pour: P.pour, away: P.away, secret: v.secret ? 1 : 0, stir: v.mix === 'mixing' ? 1 : 0,
    },
  }),
  lessons: [
    {
      id: 'works', mode: 'learn', start: { order: { barite: 2, clay: 0 }, weight: 0.3 },
      steps: [
        { id: 'place' },
        { id: 'jet', part: 'throat', demo: [2, ['wear'], 1, ['pumpOn'], (v) => v.jet === 1, 4] },
        { id: 'gate', part: 'gate', demo: [1, ['gateWider'], 4] },
        { id: 'sack', part: 'sacks', demo: [1, ['pourBarite'], (v) => !v.busy, 1] },
        { id: 'pace', part: 'cone', demo: [1, ['pourBarite'], (v) => v.empty, 1] },
        { id: 'tank', part: 'tank', demo: [(v) => v.mix === 'even', 1, ['sample'], (v) => v.sampled, 3] },
        { id: 'end', part: 'gauge', demo: [1, ['gateNarrower'], (v) => v.gate === 0, 2, ['pumpOff'], (v) => v.jet === 0, 2] },
      ],
    },
    {
      id: 'heavier', mode: 'guided', start: { order: { barite: 3, clay: 0 }, weight: 0.2 },
      steps: [
        { id: 'mask', part: 'mask', goal: (v) => v.worn, help: () => 'mask' },
        { id: 'pump', part: 'gauge', goal: (v) => !readyHelp(v), help: readyHelp },
        { id: 'gate', part: 'gate', goal: (v) => !wayHelp(v), help: wayHelp },
        { id: 'sacks', part: 'sacks', goal: (v) => v.orderDone && !v.busy, help: (v) => pourHelp(v) || 'sackBusy' },
        { id: 'empty', part: 'cone', goal: (v) => v.orderDone && v.empty, help: emptyHelp },
        { id: 'sample', part: 'cup', goal: (v) => v.sampled && v.orderDone, help: (v) => emptyHelp(v) || sampleHelp(v) },
        { id: 'shut', part: 'gate', goal: (v) => v.gateStep === 0 && v.gateStands && v.empty, help: (v) => (v.gateStep > 0 ? shutHelp(v) : 'gateMoves') },
        { id: 'stop', part: 'pump', goal: (v) => !shutHelp(v), help: shutHelp },
      ],
    },
    {
      id: 'thicker', mode: 'guided', start: { ...RUNS, ...HALF, order: { barite: 0, clay: 3 }, poured: { barite: 0, clay: 2 }, clay: 0.6, hangs: true, body: 0.2 },
      steps: [
        { id: 'look', part: 'cone', goal: (v) => !v.hangs, help: () => 'shakeCone' },
        { id: 'wait', part: 'cone', goal: (v) => !wayHelp(v) && v.cone < 0.3, help: (v) => wayHelp(v) || 'coneBusy' },
        { id: 'last', part: 'sacks', goal: (v) => v.orderDone && v.empty, help: emptyHelp },
        { id: 'sample', part: 'cup', goal: (v) => v.sampled && v.orderDone, help: (v) => emptyHelp(v) || sampleHelp(v) },
        { id: 'end', part: 'pump', goal: (v) => !shutHelp(v), help: shutHelp },
      ],
    },
    {
      id: 'blocked', mode: 'guided', start: { ...RUNS, gateStep: 2, gate: 1, order: { barite: 3, clay: 0 }, poured: { barite: 3, clay: 0 }, barite: 0.5, plugged: true, load: 1, up: 0.12, weight: 0.33 },
      steps: [
        { id: 'shut', part: 'gate', goal: (v) => v.gateStep === 0 && v.gateStands, help: (v) => (v.gateStep > 0 ? 'shutGate' : 'gateMoves') },
        { id: 'rinse', part: 'gauge', goal: (v) => !v.plugged && !readyHelp(v), help: (v) => readyHelp(v) || freeHelp(v) || 'pumpSpeeds' },
        { id: 'half', part: 'gate', goal: (v) => !wayHelp(v), help: wayHelp },
        { id: 'rest', part: 'cone', goal: (v) => v.empty, help: emptyHelp },
        { id: 'end', part: 'pump', goal: (v) => !shutHelp(v), help: shutHelp },
      ],
    },
    { id: 'practice', mode: 'practice', start: { order: { barite: 1, clay: 1 }, weight: 0.4, body: 0.4 }, discover: ['blocks', 'clears', 'hangs', 'mudRises', 'runsOver', 'lumps', 'tooEarly', 'tooMuch'] },
    {
      id: 'stands', mode: 'assess',
      start(rng) {
        const cause = CAUSES[Math.floor(rng() * CAUSES.length)], kind = cause === 'hangs' ? 'clay' : 'barite', cone = cause === 'hangs' ? 0.6 : 0.4 + 0.02 * Math.floor(rng() * 6);
        return {
          ...RUNS, ...HALF, [kind]: cone, order: { barite: 0, clay: 0, [kind]: 2 }, poured: { barite: 0, clay: 0, [kind]: 2 }, weight: kind === 'barite' ? 0.3 : 0.5, body: kind === 'clay' ? 0.3 : 0.5, secret: true,
          ...{ pumpOff: { pump: false, jet: 0, up: 0.1 }, gateShut: { gateStep: 0, gate: 0 }, blocked: { plugged: true, load: 1, up: 0.1 }, hangs: { hangs: true } }[cause],
        };
      },
      question: { kind: 'one', options: CAUSES, truth: (s) => (!s.pump ? 'pumpOff' : s.gateStep === 0 ? 'gateShut' : s.plugged ? 'blocked' : 'hangs') },
      need: (v) => (v.plugged ? 2 : 1),
      criteria: [
        { id: 'cause', repeat: 'practice', test: ({ answered }) => answered.right },
        { id: 'through', repeat: 'blocked', test: ({ view: v }) => v.empty && v.pump && !v.plugged },
        { id: 'noSpill', repeat: 'blocked', test: ({ view: v }) => v.spilled === 0 },
        { id: 'noSpare', must: false, repeat: 'practice', test: ({ accepted, need }) => accepted <= need + 2 },
      ],
    },
    {
      id: 'order', mode: 'assess',
      start(rng) {
        const barite = Math.floor(rng() * 3), clay = barite === 0 ? 2 : 1 + Math.floor(rng() * (barite === 2 ? 1 : 2));
        return { order: { barite, clay }, weight: round(0.5 - barite * P.part, 2), body: round(0.5 - clay * P.part, 2) };
      },
      need: (v) => 6 + v.leftBarite + v.leftClay, // mask, pump, gate, sacks, sample, gate, pump
      criteria: [
        { id: 'mixed', repeat: 'heavier', test: ({ view: v }) => v.barites + v.clays > 0 && v.orderDone && v.weight === 'right' && v.body === 'right' },
        { id: 'checked', repeat: 'heavier', test: ({ view: v }) => v.sampled },
        { id: 'covered', repeat: 'heavier', test: ({ harm }) => !harm('noMask') },
        { id: 'clean', repeat: 'blocked', test: ({ view: v, harm, seen }) => v.spilled === 0 && !harm('stopOpen') && !harm('openNoJet') && !seen('blocks', 'paste', 'lumps') },
        { id: 'left', repeat: 'heavier', test: ({ view: v }) => !v.pump && v.gateStep === 0 && v.empty },
        { id: 'noSpare', must: false, repeat: 'practice', test: ({ accepted, need, refused }) => accepted <= need + 3 && refused() === 0 },
      ],
    },
  ],
};
