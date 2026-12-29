import { describe, it, expect } from 'vitest';
import { PARAMS, FIXED_DT, createState, applyCommand, step, snapshot } from '../src/sim/circulation.js';
import { createMachine, dispatch, restoreMachine, saveMachine, tick, viewOf } from '../src/ops/machine.js';
import { MODULES, moduleById, moduleFor, modulesOf } from '../src/ops/index.js';
import { HOTSPOTS } from '../src/learn/equipmentCatalogue.js';
import { contentOf } from '../src/learn/content.js';
import { LOADS, MARKS, HEIGHTS, EDGE } from '../src/ops/modules/crane.js';
import { PLACE, STANDING, TARGETS, WAYS, hullOf, legsOf, metersOf } from '../src/ops/modules/jackup.js';
import { LOCALES } from '../src/i18n/locales/index.js';
import { EMPTY, STANDS } from '../src/ops/modules/export.js';
import { BURNING } from '../src/ops/modules/safety.js';
import { TO_LEAVE, allThere } from '../src/ops/modules/muster.js';
import { DECK_SET, LANDED } from '../src/ops/modules/helideck.js';
import { seededRng } from '../src/learn/rng.js';

const make = (id, over) => createMachine(moduleById(id).machine, over);
const run = (m, seconds) => { for (let k = Math.round(seconds / FIXED_DT); k > 0; k--) tick(m); return m; };
/** Commands in order: 'name', ['name', arg] or a number of seconds to wait. All must be accepted. */
const play = (m, ...list) => {
  for (const x of list) {
    if (typeof x === 'number') run(m, x);
    else { const [cmd, arg] = [].concat(x); expect(dispatch(m, cmd, arg), `${m.id} ${cmd}`).toEqual({ ok: true, key: null }); }
  }
  return m;
};
const v = (m) => viewOf(m);
const LINE = { suction: 1, suctionCmd: 1, discharge: 1, dischargeCmd: 1, bleed: 0, bleedCmd: 0 };
const ON_LINE = { ...LINE, running: true, target: 60, spm: 60 };

describe('machine', () => {
  it('knows its commands and keeps the state when it refuses', () => {
    const m = make('mudPump');
    const before = JSON.stringify(m.s);
    expect(dispatch(m, 'fly')).toEqual({ ok: false, key: 'unknown' });
    expect(dispatch(m, 'toString')).toEqual({ ok: false, key: 'unknown' });
    expect(dispatch(m, 'stop')).toEqual({ ok: false, key: 'standing' });
    expect(JSON.stringify(m.s)).toBe(before);
    expect(m.log.map((e) => [e.cmd, e.ok, e.key])).toEqual([['fly', false, 'unknown'], ['toString', false, 'unknown'], ['stop', false, 'standing']]);
    expect(() => make('mudPump', { sucktion: 1 })).toThrow(/sucktion/);
  });
  it('is plain data that can be saved and restored', () => {
    const m = play(make('mudPump', ON_LINE), 5);
    expect(JSON.parse(JSON.stringify(m.s))).toEqual(m.s);
    const saved = saveMachine(m), view = v(m);
    play(m, 'stop', 5);
    expect(v(m)).not.toEqual(view);
    expect(v(restoreMachine(m, saved))).toEqual(view);
  });
  it('gives the same state for the same commands at the same steps', () => {
    for (const mod of MODULES) {
      const names = Object.keys(mod.machine.commands);
      const args = { lever: [-2, -1, 0, 1, 2], setCondition: ['healthy', 'airInSuction'], setAnomaly: ['none', 'influx'], setHole: ['pipe', 'empty'], choose: mod.id === 'jackup' ? Object.keys(TARGETS) : Object.keys(LOADS), ...Object.fromEntries(['slew', 'boom', 'hoist', 'tow', 'jack', 'reach', 'skid'].map((k) => [k, [-1, 0, 1]])) };
      const once = () => {
        const rng = seededRng(5), m = createMachine(mod.machine);
        for (let k = 0; k < 400; k++) { const c = names[Math.floor(rng() * names.length)]; dispatch(m, c, args[c] && args[c][Math.floor(rng() * args[c].length)]); run(m, rng() * 2); }
        return JSON.stringify(m);
      };
      expect(once(), mod.id).toBe(once());
    }
  });
});

describe('modules', () => {
  it('belong to entries of the catalogue and have unique ids', () => {
    const items = MODULES.flatMap((m) => m.items), offshore = [contentOf('offshore'), ...Object.values(contentOf('offshore').stations)].flatMap((s) => s.hotspots || []);
    for (const [environment, list] of [['onshore', HOTSPOTS], ['offshore', offshore]]) for (const m of modulesOf(environment)) for (const id of m.items) expect(list.some((h) => h.id === id), id).toBe(true);
    expect(modulesOf('onshore').length + modulesOf('offshore').length).toBe(MODULES.length);
    expect(modulesOf('offshore').map((m) => m.id)).toEqual(['jackup', 'crane', 'wells', 'separator', 'export', 'compressor', 'safety', 'muster', 'helideck']);
    expect(new Set(items).size).toBe(items.length);
    expect(moduleFor('hs-mud-pump-2').id).toBe('mudPump');
    expect(moduleFor('hs-bop-accumulator').id).toBe('closing');
    expect(moduleFor('hs-camp')).toBe(null);
    for (const m of MODULES) for (const list of [m.parts, m.controls.map((c) => c.id), m.readouts.map((r) => r.id), m.lessons.map((l) => l.id)]) expect(new Set(list).size, m.id).toBe(list.length);
  });
  it('point only at parts, fields and commands that exist', () => {
    for (const m of MODULES) {
      const view = viewOf(createMachine(m.machine)), cmds = m.machine.commands;
      for (const c of m.controls) {
        for (const x of [c.cmd, c.on, c.off, c.up, c.down].filter(Boolean)) expect(cmds[x], m.id + ' ' + x).toBeTruthy();
        if (c.field) expect(c.field in view, m.id + ' ' + c.field).toBe(true);
        if (c.part) expect(m.parts, m.id + ' ' + c.id).toContain(c.part);
      }
      for (const r of m.readouts) { expect((r.field || r.id) in view, m.id + ' ' + r.id).toBe(true); if (r.trend) expect(r.trend in view).toBe(true); }
      for (const x of Object.keys(m.rules)) expect(cmds[x], m.id + ' ' + x).toBeTruthy();
      for (const h of Object.values(m.hints)) { if (h.cmd) expect(cmds[h.cmd], h.cmd).toBeTruthy(); if (h.part) expect(m.parts, m.id).toContain(h.part); }
      for (const l of m.lessons) {
        for (const s of l.steps || []) if (s.part) expect(m.parts, m.id + ' ' + s.id).toContain(s.part);
        for (const id of l.controls || []) expect(m.controls.map((c) => c.id)).toContain(id);
        for (const c of l.criteria || []) if (c.repeat) expect(m.lessons.map((x) => x.id), m.id + ' ' + c.id).toContain(c.repeat);
      }
    }
  });
  it('do not show the hidden cause in the view', () => {
    const states = { mudPump: ['fault', 'wornDischargeValve'], circulation: ['anomaly', 'losses'], hopper: ['wantWeight', 0.7] };
    for (const [id, [field, value]] of Object.entries(states)) expect(v(make(id, { [field]: value })), id).toEqual(v(make(id)));
  });
});

describe('every reason to refuse', () => {
  const standing = { ...LINE, target: 60 };
  const open = { suction: 0, suctionCmd: 0, discharge: 0, dischargeCmd: 0, bleed: 1, bleedCmd: 1 }; // the state in which a pump may be opened
  const hook = { height: 0.5, seat: 0.5, connected: true, slips: false, slipsPos: 0, load: 1 };
  const HUNG = { height: 0.7, seat: 0, slips: true, slipsPos: 1, connected: false, load: 0 }, IN_ELEVATOR = { shut: true, shutPos: 1, holds: 'stand' };
  const HELD = { ...HUNG, ...IN_ELEVATOR, height: 0.95, stand: 'held', links: true, linksPos: 1 }, IN_JOINT = { ...HUNG, ...IN_ELEVATOR, height: 0.8933, seat: 0.8907, stand: 'stabbed' };
  const SLUNG = { slew: LOADS.box.slew, reach: LOADS.box.reach, height: LOADS.box.hook, slung: true }, HANGING = { ...SLUNG, at: 'hook', height: 0.4 };
  const table = {
    mudPump: {
      already: [{}, 'closeSuction'], running: [ON_LINE, 'start'], standing: [{}, 'stop'], highest: [{ target: PARAMS.spmMax }, 'rateUp'], lowest: [{ target: PARAMS.spmStep }, 'rateDown'],
      reliefShut: [{}, 'resetRelief'], reliefRunning: [{ ...ON_LINE, relief: true }, 'resetRelief'], stopFirst: [ON_LINE, 'inspectValve'], closeDischargeFirst: [{ ...standing, bleed: 1, bleedCmd: 1 }, 'inspectValve'], bleedFirst: [{ ...standing, discharge: 0, dischargeCmd: 0, psi: 300 }, 'inspectValve'],
      closeSuctionFirst: [{ ...standing, discharge: 0, dischargeCmd: 0, bleed: 1, bleedCmd: 1 }, 'inspectStrainer'], alreadyOpen: [{ ...open, inspected: { valve: 'good' } }, 'inspectValve'], lookFirst: [open, 'repairJoint'],
      alreadyNew: [{ ...open, inspected: { valve: 'good' }, renewed: { valve: true } }, 'repairValve'], unknown: [{}, 'setCondition', 'broken'],
    },
    circulation: {
      already: [{}, 'openValve'], running: [{ pumpOn: true }, 'start'], standing: [{}, 'stop'], highest: [{ targetSpm: PARAMS.spmMax }, 'spmUp'], lowest: [{ targetSpm: PARAMS.spmStep }, 'spmDown'],
      reliefShut: [{}, 'resetRelief'], reliefRunning: [{ relief: true, spm: 20 }, 'resetRelief'], reported: [{ reported: true }, 'report'], unknown: [{}, 'setAnomaly', 'rain'],
    },
    tanks: { already: [{}, 'openSuction1'], running: [{ pump: true }, 'startPump'], standing: [{}, 'stopPump'] },
    hopper: {
      already: [{}, 'waterOff'], alreadyWorn: [{ worn: true }, 'wear'], running: [{ pump: true }, 'pumpOn'], standing: [{}, 'pumpOff'], gateFull: [{ gateStep: 2 }, 'gateWider'], gateShut: [{}, 'gateNarrower'],
      handsFull: [{ sack: 'clay', sackTime: 1 }, 'pourBarite'], coneFull: [{ barite: 0.7 }, 'pourClay'], shakesAlready: [{ shake: 1 }, 'shake'], cupBusy: [{ cup: 1 }, 'sample'],
    },
    shaker: {
      running: [{ motor: true }, 'motorOn'], standing: [{}, 'motorOff'], feedFull: [{ feedCmd: 4 }, 'feedUp'], feedShut: [{}, 'feedDown'], tiltTop: [{ tiltCmd: 2 }, 'tiltUp'], tiltBottom: [{ tiltCmd: 0 }, 'tiltDown'],
      motorFirst: [{ amp: 0.4 }, 'fitFine'], feedFirst: [{ feedCmd: 1 }, 'fitFine'], sameScreen: [{}, 'fitCoarse'],
    },
    solids: {
      already: [{}, 'desanderOff'], widest: [{ apexCmd1: 2 }, 'desanderWider'], narrowest: [{ apexCmd2: 0 }, 'desilterNarrower'], pumpFirst: [{ pump1: true, head1: 1, plug1: 1 }, 'desanderClean'], conesFree: [{}, 'desilterClean'],
      isPacked: [{ packed: true, load: 0.5 }, 'bowlOn'], bowlSlow: [{ motor: true, bowl: 0.5 }, 'feedOn'], bowlTurns: [{ bowl: 0.3, load: 0.5 }, 'flush'], bowlEmpty: [{}, 'flush'],
    },
    hoist: {
      already: [{}, 'setBrake'], unknown: [{}, 'lever', 7], highest: [{ rpmTarget: 120 }, 'rpmUp'], lowest: [{ rpmTarget: 20 }, 'rpmDown'],
      connected: [hook, 'connect'], notConnected: [{}, 'disconnect'], blockMoves: [{ ...hook, v: 0.04 }, 'setSlips'], tooHigh: [{}, 'connect'], wouldDrop: [hook, 'disconnect'], turns: [{ ...hook, rpm: 30 }, 'setSlips'],
      weightOnHook: [{ ...hook, slips: true, load: 0.7 }, 'disconnect'], slipsOut: [hook, 'pullSlips'], pullNotConnected: [{}, 'pullSlips'], weightInSlips: [{ connected: true }, 'pullSlips'],
      rotateNotConnected: [{}, 'startRotation'], rotateInSlips: [{ connected: true }, 'startRotation'],
    },
    bop: { already: [{}, 'openAnnular'], unknown: [{}, 'setHole', 'cable'], blindOnPipe: [{}, 'closeBlindRams'], ramsTooSmall: [{ hole: 'collar' }, 'closePipeRams'], closedNow: [{ annularCmd: 1 }, 'setHole', 'empty'], outOfService: [{ outOfService: 'annular' }, 'closeAnnular'] },
    closing: {
      already: [{}, 'setAnnular', -1], unknown: [{}, 'setPipeRams', 2], covered: [{}, 'setBlindRams', 1], blindOnPipe: [{ cover: false }, 'setBlindRams', 1], leverInWay: [{ cover: false, hole: 'empty', blindRamsLever: 0 }, 'coverDown'],
    },
    separator: {
      already: [{}, 'openWell'], held: [{ tripP: true, inletCmd: 0 }, 'openInlet'], widest: [{ choke: 4 }, 'chokeWider'], narrowest: [{ choke: 0 }, 'chokeNarrower'], unknown: [{}, 'setGas', 'slowly'], noFlow: [{ q: 0 }, 'testStart'],
      nothingHeld: [{}, 'reset'], buttonIn: [{ stopped: true, button: true }, 'reset'], causeThere: [{ tripP: true, p: 1.5 }, 'reset'],
    },
    export: {
      already: [{}, 'startA'], unknown: [{}, 'setMeter', 'third'], widest: [{}, 'widerA'], alreadyShut: [{}, 'narrowerB'], suctionShut: [{ B: EMPTY }, 'startB'], ventOpen: [{ B: { ...STANDS, ventCmd: 1, vent: 1 } }, 'startB'], underPressure: [{}, 'openVentA'],
      turnsBack: [{ fault: 'check', B: { ...STANDS, out: 3, outAt: 3, wide: 1, turn: -0.4 } }, 'startB'], tooHot: [{ B: { ...STANDS, heat: 0.95 } }, 'startB'],
    },
    safety: {
      already: [{}, 'sirenOff'], nothingRings: [{}, 'quiet'], stillDanger: [{ ...BURNING, siren: 1 }, 'sirenOff'], plantRuns: [{}, 'openVent'], stillBurns: [{ ...BURNING, water: 1 }, 'shutWater'], waterFlows: [{ run: 1, speed: 1, water: 1, waterAt: 1 }, 'stopPump'],
      nothingKept: [{}, 'reset'], stillAlarmed: [{ latched: 1, hole: 1, gas: 0.8 }, 'reset'], sirenFirst: [{ latched: 2, siren: 1 }, 'reset'],
    },
    muster: {
      already: [{}, 'tieOne'], unknown: [{}, 'report', 'nobody'], peopleLeave: [{ u: allThere() }, 'sound'], nobodyHere: [{}, 'count'], stillComing: [{ ...TO_LEAVE, counted: 0, u: allThere().map((u, i) => (i === 4 ? 0.5 : u)) }, 'count'],
      knownNow: [{ ...TO_LEAVE, waits: 1 }, 'report', 'all'], searchRuns: [{ ...TO_LEAVE, seeks: 1 }, 'report', 'all'], countFirst: [{ ...TO_LEAVE, counted: 0 }, 'report', 'all'], countAgain: [{ ...TO_LEAVE, heads: 8 }, 'report', 'all'],
      boatNotHome: [{ gripe1: 0, drop: 0.5 }, 'tieOne'], engineNeeded: [{ run: 1, inside: 1 }, 'engineOff'], noOrder: [TO_LEAVE, 'board'], hatchIsShut: [{ ...TO_LEAVE, order: 'leave', hatch: 1 }, 'board'], someoneInDoor: [{ boards: 1, inside: 0.4 }, 'shutHatch'],
      stayInside: [{ hatch: 1, inside: 1, drop: 0.3 }, 'openHatch'], gripeHolds: [{ gripe1: 0 }, 'lift'], winchPulls: [{ gripe1: 0, gripe2: 0, hoist: 1, drop: 0.5 }, 'lift'], swimsNow: [{ gripe1: 0, gripe2: 0, drop: 1 }, 'lift'],
      brakeLifted: [{ brake: 1, drop: 1 }, 'hoistOn'], hooksAreOpen: [{ hooks: 1, drop: 1 }, 'hoistOn'], boatHome: [{}, 'hoistOn'], peopleInside: [{ inside: 1, drop: 1 }, 'hoistOn'], boatHangs: [{ drop: 0.9 }, 'openHooks'],
      nobodyInside: [{ drop: 1 }, 'openHooks'], ropesGone: [{ hooks: 1, ahead: 1, drop: 1 }, 'shutHooks'], hooksHold: [{ drop: 1 }, 'goAhead'], engineStands: [{ drop: 1, hooks: 1 }, 'goAhead'],
    },
    helideck: {
      already: [{}, 'redOff'], unknown: [DECK_SET, 'wind', 'up'], craneRests: [{}, 'crane'], nothingThere: [{}, 'sweep'], comesNow: [{ ...DECK_SET, heli: 'comes', loose: 1 }, 'sweep'], leavesNow: [{ heli: 'goes', loose: 1 }, 'sweep'], heliInTheWay: [{ ...LANDED, loose: 1 }, 'sweep'],
      nobodyThere: [{}, 'clear'], windLater: [LANDED, 'wind', 'left'], tooLate: [{ heli: 'comes', way: 0.95 }, 'no'], waitRound: [{ heli: 'round' }, 'clear'], redShows: [{ ...DECK_SET, red: 1 }, 'clear'], windFirst: [DECK_SET, 'clear'], peopleWait: [LANDED, 'clear'],
      peopleOnDeck: [{ ...LANDED, outs: 1, out: 1, ins: 1, in: 0.5 }, 'clear'], wedgesLie: [{ ...LANDED, outs: 1, out: 1, ins: 1, in: 1, chocks: 1, wedge: 1 }, 'clear'], notHere: [DECK_SET, 'out'], waitSign: [LANDED, 'chocksOn'], peopleComeOut: [{ ...LANDED, stood: 9, outs: 1, out: 0.5 }, 'in'],
    },
    manifold: { already: [{}, 'open4'], narrowest: [{ handStep: 0 }, 'handNarrower'], widest: [{ farStep: 4 }, 'farWider'] },
    crane: {
      already: [{}, 'goSlow'], unknown: [{}, 'choose', 'whale'], slungNow: [SLUNG, 'choose', 'tank'], hookLow: [{ slew: 0.2, reach: 0.8, height: 0.06 }, 'choose', 'tank'], peopleNear: [{ ...SLUNG, crew: true, crewPos: 1 }, 'hoist', 1], loadStands: [SLUNG, 'slew', 1],
      standsStill: [{}, 'halt'], loadHangs: [HANGING, 'callIn'], craneMoves: [{ ...SLUNG, vh: 0.02 }, 'callIn'], hookHigh: [{}, 'callIn'], slingsTight: [{ ...SLUNG, height: LOADS.box.hook + 0.008 }, 'callIn'], nobodyThere: [{ ...SLUNG, slung: false }, 'attach'],
    },
    jackup: {
      unknown: [{}, 'choose', '3'], already: [{}, 'goSlow'], legsDown: [{ ext: 20 }, 'tow', -1], stillMoves: [{ vt: 0.4 }, 'jack', 1], endOfWay: [{}, 'jack', -1], nearFast: [{ away: PLACE.near, fast: true }, 'tow', -1],
      cantileverOut: [{ ...STANDING, reach: 5 }, 'jack', -1], waterIn: [{ ...STANDING, water: 0.5 }, 'jack', -1], untested: [{ away: 0, ext: 51.5, sunk: 0.9 }, 'jack', 1], raiseFirst: [{ away: 0, ext: 44 }, 'fill'], testedNow: [STANDING, 'fill'],
      lockedNow: [{ ...STANDING, reach: 16, locked: true }, 'reach', 1], hullLow: [{ away: 0, ext: 50 }, 'reach', 1], notInLine: [STANDING, 'lock'], standsStill: [{}, 'halt'],
    },
    connection: {
      openEnd: [HUNG, 'startPumps'], mudInString: [{ ...HUNG, height: 0, connected: true, pumps: true }, 'disconnect'], jointLoose: [IN_JOINT, 'connect'], wrenchAtPipe: [{ height: 0.12, seat: 0.1, slips: true, slipsPos: 1, wrench: true, wrenchPos: 1 }, 'pullSlips'],
      turnInElevator: [{ shut: true, shutPos: 1, holds: 'string' }, 'startRotation'], elevatorHolds: [{ shut: true, shutPos: 1, holds: 'string' }, 'linksOut'], pipeInWay: [{ shut: true, shutPos: 1, links: true, linksPos: 1 }, 'linksIn'], jointTooHigh: [{ ...HUNG, seat: 0.1, stub: 0.1 }, 'wrenchIn'], hitsJoint: [{ ...HELD, height: 0.86 }, 'linksIn'],
      notYet: [{ ...HUNG, height: 0.81, links: true, linksPos: 1, lean: 0.5 }, 'closeElevator'], standFalls: [HELD, 'openElevator'], needSlips: [{}, 'wrenchIn'], standSwings: [HELD, 'wrenchIn'], driveInWay: [{ ...HUNG, height: 0.05 }, 'wrenchIn'],
      wrenchWorks: [{ ...IN_JOINT, wrench: true, wrenchPos: 1, job: 'spin' }, 'wrenchOut'], wrenchNotThere: [IN_JOINT, 'spinIn'], tight: [{ ...IN_JOINT, stand: 'string', wrench: true, wrenchPos: 1, spin: 1, torque: 1 }, 'spinIn'], nothingThere: [{ ...HUNG, wrench: true, wrenchPos: 1 }, 'spinIn'],
      spunIn: [{ ...IN_JOINT, wrench: true, wrenchPos: 1, spin: 1 }, 'spinIn'], spinFirst: [{ ...IN_JOINT, wrench: true, wrenchPos: 1 }, 'tighten'],
    },
    cabin: { openEnd: [{}, 'start'], mudInString: [{ connected: true, sppPsi: 400, spm: 0 }, 'disconnect'] },
  };
  for (const [id, cases] of Object.entries(table)) {
    it(id, () => {
      for (const [key, [state, cmd, arg]] of Object.entries(cases)) {
        const m = make(id, state), before = JSON.stringify(m.s);
        expect(dispatch(m, cmd, arg), key).toEqual({ ok: false, key });
        expect(JSON.stringify(m.s), key).toBe(before);
      }
      // nothing is left without a case, and no text is left without a reason
      const texts = Object.keys(LOCALES.en.ops[id].reject || {});
      expect(Object.keys(cases).filter((k) => k !== 'already' && k !== 'unknown').sort()).toEqual(texts.sort());
    });
  }
});

describe('mud pump', () => {
  const ready = (o = {}) => run(make('mudPump', { ...ON_LINE, ...o }), 15);
  it('delivers what its strokes promise when it is in order', () => {
    const a = v(ready());
    expect(a.flow).toBe(60 * PARAMS.displacementGalPerStroke);
    expect(a).toMatchObject({ onLine: true, sound: 'even', pressureKind: 'steady', suctionKind: 'normal', knock: 0 });
    expect(a.psi).toBeGreaterThan(550);
    expect(v(ready({ target: 90 })).psi).toBeGreaterThan(2 * a.psi); // pressure rises faster than flow
  });
  it('runs empty and knocks without suction', () => {
    const a = v(run(make('mudPump', { ...ON_LINE, suction: 0, suctionCmd: 0 }), 8));
    expect(a).toMatchObject({ flow: 0, starved: true, sound: 'knocks', psi: 0, suctionKind: 'shut' });
  });
  it('opens the relief valve against a closed line, which stays open until it is reset with the pump standing', () => {
    const m = ready();
    play(m, 'closeDischarge', 6);
    expect(v(m)).toMatchObject({ relief: true, flow: 0 });
    expect(v(m).reliefFlow).toBeGreaterThan(0);
    expect(v(m).psi).toBeLessThan(100);
    play(m, 'openDischarge', 10);
    expect(v(m)).toMatchObject({ relief: true, flow: 0 });
    play(m, 'stop', 10, 'resetRelief', 'start', 15);
    expect(v(m)).toMatchObject({ relief: false, onLine: true });
  });
  it('sends the mud back to the tank through an open bleed valve', () => {
    const m = play(ready(), 'openBleed', 5);
    expect(v(m)).toMatchObject({ flow: 0, onLine: false });
    expect(v(m).bleedFlow).toBe(240);
    expect(v(m).psi).toBeLessThan(40);
  });
  it('keeps pressure locked in after a stop until it is bled off', () => {
    const m = play(ready(), 'stop', 30);
    expect(v(m)).toMatchObject({ locked: true, spm: 0, pressureKind: 'locked' });
    expect(v(m).psi).toBeGreaterThan(50);
    play(m, 'openBleed', 5);
    expect(v(m).psi).toBe(0);
  });
  it('keeps pressure in the standpipe behind a closed valve, and gets it back when the valve opens', () => {
    const m = play(ready(), 'stop', 10, 'closeDischarge', 3, 'openBleed', 5);
    expect(v(m)).toMatchObject({ psi: 0, locked: false });
    play(m, 'closeBleed', 3);
    expect(v(m).psi).toBe(0);
    play(m, 'openDischarge', 6);
    expect(v(m).psi).toBeGreaterThan(50); expect(v(m).locked).toBe(true);
    play(m, 'openBleed', 5, 'closeBleed', 5); // bled with the valve open: nothing is left behind
    expect(v(m).psi).toBe(0);
  });
  it('is opened only when it is stopped, shut off on both sides and bled off, whatever the order', () => {
    const steps = { stop: ['stop', 8], closeDischarge: ['closeDischarge', 3], openBleed: ['openBleed', 5], closeSuction: ['closeSuction', 3] };
    const first = { stop: 'stopFirst', closeDischarge: 'closeDischargeFirst', openBleed: 'bleedFirst', closeSuction: 'closeSuctionFirst' };
    for (const missing of Object.keys(steps)) {
      const m = play(ready(), ...Object.entries(steps).filter(([k]) => k !== missing).flatMap((x) => x[1]));
      for (const id of ['inspectValve', 'inspectStrainer', 'inspectJoint', 'repairValve']) expect(dispatch(m, id), missing).toEqual({ ok: false, key: first[missing] });
    }
    const m = play(ready(), ...steps.stop, ...steps.closeSuction, ...steps.openBleed, ...steps.closeDischarge);
    play(m, 'inspectValve', 'openDischarge', 3);
    expect(dispatch(m, 'repairValve')).toEqual({ ok: false, key: 'closeDischargeFirst' }); // the line-up counts until the end
  });
  it('is cured by the repair of the faulty part only', () => {
    const m = ready({ fault: 'blockedSuction' });
    expect(v(m).flow).toBeLessThan(180);
    play(m, 'stop', 8, 'closeDischarge', 3, 'openBleed', 5, 'closeSuction', 3, 'inspectValve', 'inspectStrainer');
    expect(v(m).inspected).toEqual({ valve: 'good', strainer: 'worn' });
    play(m, 'repairValve', 'repairStrainer', 'openSuction', 'openDischarge', 'closeBleed', 3, 'start', 15);
    expect(v(m)).toMatchObject({ onLine: true, sound: 'even', flow: 240 });
  });
  it('fills again at a low rate when only the suction is blocked', () => {
    const low = (fault) => v(ready({ fault, target: 30 }));
    expect(low('blockedSuction')).toMatchObject({ sound: 'even', flow: 120 });
    expect(low('wornDischargeValve').flow).toBeLessThan(100);
    expect(low('airInSuction').sound).toBe('uneven');
  });
  it('shows a leaking valve once per turn of the crankshaft', () => {
    const m = ready({ fault: 'wornDischargeValve', target: 30 });
    const psi = [];
    for (let k = 0; k < 40; k++) { tick(m); psi.push(v(m).psi); }
    const swing = (list) => (Math.max(...list) - Math.min(...list)) / Math.max(...list);
    expect(swing(psi)).toBeGreaterThan(0.15);
    for (let k = 0; k < 20; k++) expect(Math.abs(psi[k] - psi[k + 20])).toBeLessThan(3); // two seconds at thirty strokes
  });
});

describe('circulation', () => {
  it('answers exactly like the prototype model when nothing is wrong', () => {
    const a = createState(), b = make('circulation');
    const script = { 0: 'start', 200: 'spmUp', 260: 'spmUp', 500: 'spmDown', 700: 'stop' };
    for (let k = 0; k < 1000; k++) {
      if (script[k]) { applyCommand(a, script[k]); dispatch(b, script[k]); }
      step(a); tick(b);
      const { time, ...want } = snapshot(a);
      expect(v(b), 'step ' + k).toMatchObject(want);
    }
  });
  const steady = (anomaly) => run(make('circulation', { pumpOn: true, targetSpm: 60, spm: 60, anomaly, onset: 40 }), 75);
  it('shows each anomaly on the instruments', () => {
    const n = v(steady(null)), start = 400;
    expect(n).toMatchObject({ settled: true, pitTrend: 0, flowInGpm: 240 });
    const get = (id) => v(steady(id));
    expect(get('losses').flowOutGpm).toBeLessThan(0.7 * 240); expect(get('losses')).toMatchObject({ pitTrend: -1, sppPsi: n.sppPsi, flowInGpm: 240 });
    expect(get('influx').flowOutGpm).toBeGreaterThan(1.2 * 240); expect(get('influx')).toMatchObject({ pitTrend: 1, sppPsi: n.sppPsi });
    expect(get('washout').sppPsi).toBeLessThan(0.7 * n.sppPsi); expect(get('washout')).toMatchObject({ pitTrend: 0, flowOutGpm: 240 });
    expect(get('restriction').sppPsi).toBeGreaterThan(1.4 * n.sppPsi); expect(get('restriction')).toMatchObject({ pitTrend: 0, flowOutGpm: 240 });
    const p = get('pumpFault'); expect(p.spm).toBe(60); expect(p.flowInGpm).toBeLessThan(0.75 * 240); expect(Math.abs(p.flowOutGpm - p.flowInGpm)).toBeLessThan(4);
    expect(get('losses').pitBbl).toBeLessThan(start - 0.5);
  });
  it('goes on flowing with the pumps off only when fluid comes in', () => {
    for (const id of [null, 'losses', 'influx', 'washout', 'restriction', 'pumpFault']) {
      const m = play(steady(id), 'stop', 30);
      expect(v(m).restFlow, String(id)).toBe(id === 'influx');
      expect(v(m).flowOutGpm > 30).toBe(id === 'influx');
    }
  });
  it('loses mud over a shaker that stands and opens the relief valve against a closed standpipe', () => {
    const m = play(steady(null), 'shakerOff', 20);
    expect(v(m)).toMatchObject({ over: true, pitTrend: -1 });
    play(m, 'shakerOn', 5);
    expect(v(m)).toMatchObject({ over: false, pitTrend: 0 });
    play(m, 'closeValve', 8);
    expect(v(m)).toMatchObject({ relief: true, flowInGpm: 0 });
  });
});

describe('tanks', () => {
  const total = (m) => m.s.level[0] + m.s.level[1] + m.s.level[2];
  it('keep the mud: what is missing is in the well or on the floor', () => {
    const m = play(make('tanks'), 'startPump', 60, 'openSuction3', 'closeSuction1', 40, 'openSuction2', 30, 'stopPump', 60);
    expect(total(m) + m.s.spilled).toBeCloseTo(0.66 * 3, 2);
  });
  it('part when the tank that feeds the pump is cut off, and meet when it is connected', () => {
    const m = play(make('tanks', { eq: [0, 0], eqCmd: [0, 0], suction: [0, 0, 1], suctionCmd: [0, 0, 1], pump: true }), 60);
    expect(v(m).level1).toBeGreaterThan(v(m).level3 + 0.5);
    play(m, 20);
    expect(v(m)).toMatchObject({ spill: true, air: true, mud: 'air' });
    play(m, 'openEqualizer12', 'openEqualizer23', 60);
    expect(v(m)).toMatchObject({ even: true, spill: false, air: false, mud: 'good' });
    expect(v(m).level1).toBeGreaterThan(v(m).level3); // the mud needs a slope
  });
  it('leave the pump without mud when all suction valves are closed', () => {
    const m = play(make('tanks'), 'startPump', 10, 'closeSuction1', 3);
    expect(v(m)).toMatchObject({ starved: true, flow: 0 });
  });
  it('gather sediment without an agitator and lose it again', () => {
    const m = play(make('tanks'), 'startPump', 'stopAgitator1', 60);
    expect(v(m)).toMatchObject({ mud: 'thick' });
    expect(v(m).flow).toBeLessThan(240);
    expect(v(m).sediment2).toBe(0);
    play(m, 'startAgitator1', 60);
    expect(v(m)).toMatchObject({ mud: 'good', sediment1: 0 });
  });
});

describe('shaker', () => {
  const at = (o) => v(run(make('shaker', { motor: true, amp: 1, ...o }), 25));
  it('lets the pool grow with feed, with a fine screen, a lowered end and plugged openings', () => {
    const base = at({ feedCmd: 2 }).pool;
    expect(at({ feedCmd: 3 }).pool).toBeGreaterThan(base);
    expect(at({ feedCmd: 2, screen: 'fine' }).pool).toBeGreaterThan(base);
    expect(at({ feedCmd: 2, tiltCmd: 0 }).pool).toBeGreaterThan(base);
    expect(at({ feedCmd: 2, blind: 0.5 }).pool).toBeGreaterThan(base);
    expect(at({ feedCmd: 2, tiltCmd: 2 }).pool).toBeLessThan(base);
  });
  it('loses mud over the end and wets the cuttings when the pool is too long', () => {
    expect(at({ feedCmd: 4, screen: 'fine' })).toMatchObject({ over: true, wetness: 'soaked' });
    expect(at({ feedCmd: 2, screen: 'fine' })).toMatchObject({ over: false, wetness: 'dry' });
    expect(v(run(make('shaker', { feedCmd: 1 }), 20))).toMatchObject({ over: true, motor: false }); // it does not shake
  });
  it('plugs a fine screen sooner than a coarse one', () => {
    const long = (screen) => v(run(make('shaker', { motor: true, amp: 1, feedCmd: 2, screen }), 200)).covered;
    expect(long('fine')).toBeGreaterThan(2 * long('coarse'));
  });
});

describe('solids control', () => {
  const RUNS = { pump1: true, head1: 1, pump2: true, head2: 1, motor: true, bowl: 1, feed: true, sand: 0.1, silt: 0.1, fine: 0.2, load: 0.4 };
  const after = (over, seconds) => v(run(make('solids', { ...RUNS, ...over }), seconds));
  it('stays clean when everything runs, and each machine answers for its own solids', () => {
    expect(after({}, 200)).toMatchObject({ clean: true, tip1: 'spray', tip2: 'spray', trips: 0, plug1: 0, plug2: 0 });
    expect(after({ pump1: false, pump2: false, head1: 0, head2: 0 }, 120)).toMatchObject({ clean: false, tip1: 'none', tip2: 'none' });
    expect(after({ feed: false }, 200)).toMatchObject({ clean: false, tip1: 'spray', tip2: 'spray' });
    expect(after({ feed: false }, 200).fine).toBeGreaterThan(0.8);
    expect(after({ feed: false }, 200).sand).toBeLessThan(0.15);
  });
  it('ropes when the opening is too narrow for the load, wastes mud when it is too wide, and plugs in the end', () => {
    const at = (apex, sand) => after({ apexCmd1: apex, apex1: apex / 2, sand }, 1).tip1;
    expect([at(0, 0.9), at(1, 0.9), at(2, 0.9)]).toEqual(['rope', 'rope', 'spray']);
    expect([at(0, 0.1), at(1, 0.1), at(2, 0.1)]).toEqual(['spray', 'spray', 'wet']);
    expect(after({ apexCmd1: 0, apex1: 0, sand: 0.8 }, 60)).toMatchObject({ tip1: 'plugged', plug1: 1 });
  });
  it('makes the next machine pay for the one that stands', () => {
    expect(after({ pump1: false, head1: 0 }, 150)).toMatchObject({ tip2: 'plugged', feed: false, trips: 1 }); // sand plugs the small cones, then silt overloads the centrifuge
    expect(after({ apexCmd2: 1 }, 150)).toMatchObject({ tip2: 'spray', feed: true, trips: 0 });
  });
  it('needs its speed before the feed and an empty bowl before the stop', () => {
    const m = play(make('solids', { ...RUNS, motor: false, bowl: 0, feed: false, load: 0 }), 'bowlOn', 2);
    expect(dispatch(m, 'feedOn')).toEqual({ ok: false, key: 'bowlSlow' });
    play(m, 7, 'feedOn', 10, 'bowlOff', 10);
    expect(v(m)).toMatchObject({ packed: true, bowl: 0, feed: false });
    expect(dispatch(m, 'bowlOn')).toEqual({ ok: false, key: 'isPacked' });
    play(m, 'flush', 'bowlOn', 9, 'feedOn', 10, 'feedOff', 12, 'bowlOff', 10);
    expect(v(m)).toMatchObject({ packed: false, bowl: 0, load: 0 });
  });
  it('keeps every share between nothing and all, whatever is tried', () => {
    const names = Object.keys(moduleById('solids').machine.commands);
    for (let seed = 1; seed <= 60; seed++) {
      const rng = seededRng(seed * 17), m = make('solids');
      for (let k = 0; k < 120; k++) {
        dispatch(m, names[Math.floor(rng() * names.length)]); run(m, rng() * 6);
        for (const f of ['sand', 'silt', 'fine', 'head1', 'head2', 'apex1', 'apex2', 'plug1', 'plug2', 'bowl', 'load']) { expect(m.s[f], f).toBeGreaterThanOrEqual(0); expect(m.s[f], f).toBeLessThanOrEqual(1); }
        expect(m.s.feed && m.s.bowl < 0.8).toBe(false);
        expect(m.s.packed && m.s.motor).toBe(false);
      }
    }
  });
});

describe('closing unit', () => {
  const OFF = { electric: false, air: false }, all = (m) => ['annular', 'pipeRams', 'blindRams'].map((id) => v(m)[id]);
  it('fills its store, stops by itself, and starts again when something has moved', () => {
    const m = run(make('closing', { store: 0.3, line: 0.3 }), 1);
    expect(v(m)).toMatchObject({ runs: true, airRuns: true, pumps: 'run' });
    run(m, 40); expect(v(m)).toMatchObject({ store: 1, pumps: 'wait', ready: true });
    play(m, ['setAnnular', 1], 1.4); expect(v(m)).toMatchObject({ annularState: 'moving', runs: true });
    run(m, 25); expect(v(m)).toMatchObject({ annularState: 'closed', store: 1, pumps: 'wait', ready: false });
    play(m, ['setPipeRams', 1], 2.8); expect(v(m).runs).toBe(true); expect(v(m).airRuns).toBe(false); // a small use: the air pump may wait
  });
  it('closes what is needed without any pump, and stops halfway when the store is used up', () => {
    const m = play(make('closing', OFF), ['setAnnular', 1], 4); // the annular preventer takes the most
    const first = 1 - v(m).store;
    play(m, ['setPipeRams', 1], 4);
    expect(v(m)).toMatchObject({ annularState: 'closed', pipeRamsState: 'closed', pumps: 'off' });
    expect(first).toBeGreaterThan(2 * (1 - first - v(m).store));
    play(m, ['setAnnular', -1], 30, ['setPipeRams', -1], 30);
    expect(v(m)).toMatchObject({ weak: true }); expect(v(m)).toMatchObject({ annularState: 'open', pipeRamsState: 'halfway' });
    play(m, 'electricAuto', 40); expect(all(m)).toEqual([0, 0, 0]); // and goes on as soon as a pump runs
  });
  it('is nearly helpless with its bottles shut off, although the gauge shows a full store', () => {
    const m = make('closing', { ...OFF, bank: false, bankAt: 0 });
    expect(v(m).store).toBe(1); expect(v(m).ready).toBe(false);
    play(m, ['setAnnular', 1], 20);
    expect(v(m)).toMatchObject({ annularState: 'halfway', weak: true });
    play(m, 'bankOpen', 10); expect(v(m).annularState).toBe('closed');
  });
  it('holds nothing with a lever in the middle', () => {
    const m = play(make('closing'), ['setAnnular', 1], 1, ['setAnnular', 0], 0.1), at = v(m).annular;
    run(m, 20); expect(v(m)).toMatchObject({ annular: at, annularState: 'halfway' });
    expect(moduleById('closing').scene(v(m)).moves).toMatchObject({ on_annular: 0, lever_annular: 0.5, lamp_annular_open: 0, lamp_annular_shut: 0 });
  });
  it('shows a leak only through the pumps, and no more once the lever is in the middle', () => {
    const starts = (m, seconds) => { let n = 0, before = false; for (let k = 0; k < seconds * 5; k++) { run(m, 0.2); const now = v(m).runs; if (now && !before) n++; before = now; } return n; };
    const m = make('closing', { leak: 'annular' });
    expect(v(m)).toEqual(v(make('closing')));
    expect(starts(m, 40)).toBeGreaterThanOrEqual(3);
    play(m, ['setAnnular', 0], 20); expect(starts(m, 30)).toBe(0);
    expect(starts(make('closing'), 40)).toBe(0);
  });
  it('keeps every share between nothing and all, and the blind rams away from pipe, whatever is tried', () => {
    const { commands } = moduleById('closing').machine, names = Object.keys(commands);
    for (let seed = 1; seed <= 60; seed++) {
      const rng = seededRng(seed * 17), m = make('closing', seed % 2 ? {} : { hole: 'empty' });
      for (let k = 0; k < 120; k++) {
        dispatch(m, names[Math.floor(rng() * names.length)], Math.floor(rng() * 3) - 1); run(m, rng() * 4);
        for (const f of ['store', 'line', 'bankAt', 'annular', 'pipeRams', 'blindRams']) { expect(m.s[f], f).toBeGreaterThanOrEqual(0); expect(m.s[f], f).toBeLessThanOrEqual(1); }
        if (m.s.hole === 'pipe') expect(m.s.blindRams).toBe(0);
        if (m.s.cover) expect(m.s.blindRamsLever).toBe(-1);
      }
    }
  });
});

describe('choke manifold', () => {
  const OPEN = (...list) => Object.fromEntries([1, 2, 3, 4, 5, 6, 7, 8, 9].flatMap((n) => [['open' + n, list.includes(n)], ['at' + n, list.includes(n) ? 1 : 0]]));
  it('holds back more the narrower the choke is, and hardly moves the gauge behind it', () => {
    const at = [0, 1, 2, 3, 4].map((k) => v(run(make('manifold', { farStep: k, farAt: k }), 20)));
    for (let k = 1; k < 5; k++) expect(at[k].before).toBeLessThan(at[k - 1].before - 0.05);
    expect(at.map((x) => x.hold)).toEqual(['high', 'high', 'good', 'low', 'low']);
    for (const x of at) { expect(x.after).toBeCloseTo(0.1, 2); expect(x.out).toBeGreaterThan(0.95); }
  });
  it('gives the work from one choke to the other without a moment without a way out', () => {
    const m = run(make('manifold'), 5); let least = 1;
    for (const c of ['open3', 'open1', 'open2', 'shut5', 'shut4', 'shut6']) { play(m, c); for (let k = 0; k < 20; k++) { run(m, 0.2); least = Math.min(least, v(m).out); } }
    expect(v(m)).toMatchObject({ way: 'hand', ways: 1, hold: 'good' }); expect(least).toBeGreaterThan(0.6);
  });
  it('has the mud pile up when the old way shuts first, and lets it go again', () => {
    const m = play(make('manifold'), 'shut6', 6);
    expect(v(m)).toMatchObject({ way: 'none', end: true, out: 0 });
    play(m, 'open6', 12); expect(v(m)).toMatchObject({ way: 'far', hold: 'good' });
  });
  it('holds nothing back in the middle line, and counts a valve as open only when both of a line are', () => {
    const m = play(make('manifold'), 'open7', 5); expect(v(m)).toMatchObject({ way: 'far', hold: 'good' });
    play(m, 'open8', 10); expect(v(m)).toMatchObject({ way: 'several', hold: 'low' }); expect(v(m).before).toBeLessThan(0.2);
  });
  it('keeps what is wrong with a choke out of sight: only the gauges tell', () => {
    const well = make('manifold'), worn = make('manifold', { washed: 'far' }), stuck = make('manifold', { plugged: 'far', plug: 1 });
    expect(v(worn)).toEqual(v(well)); expect(v(stuck)).toEqual(v(well));
    expect(v(run(worn, 20)).hold).toBe('low'); expect(v(run(stuck, 20))).toMatchObject({ hold: 'high', odd: true });
    play(stuck, 'farWider', 'farWider', 30); expect(v(stuck).before).toBeGreaterThan(0.7); // opening it does not help
    expect(v(run(make('manifold', { plugs: true }), 20)).odd).toBe(false); expect(v(run(make('manifold', { plugs: true }), 50)).odd).toBe(true);
  });
  it('keeps every share between nothing and all, whatever is tried', () => {
    const names = Object.keys(moduleById('manifold').machine.commands);
    for (let seed = 1; seed <= 60; seed++) {
      const rng = seededRng(seed * 13), m = make('manifold', seed % 3 ? {} : { ...OPEN(7, 8), plugs: true });
      for (let k = 0; k < 120; k++) {
        dispatch(m, names[Math.floor(rng() * names.length)]); run(m, rng() * 4);
        for (const f of ['p', 'after', 'plug', 'at1', 'at9']) { expect(m.s[f], f).toBeGreaterThanOrEqual(0); expect(m.s[f], f).toBeLessThanOrEqual(1); }
        expect(Number.isFinite(m.s.out)).toBe(true);
      }
    }
  });
});

describe('hoist', () => {
  it('moves smoothly, coasts to a stop and is halted before the ends by itself', () => {
    const m = make('hoist', { height: 0.3 });
    play(m, ['lever', 2], 3); expect(v(m).height).toBe(0.3); // the brake holds
    play(m, ['lever', 0], 'releaseBrake', 1, ['lever', 2]);
    let last = 0, most = 0;
    for (let k = 0; k < 150; k++) { tick(m); most = Math.max(most, Math.abs(m.s.v - last)); last = m.s.v; }
    expect(most).toBeLessThan(0.012); // no jump of the speed
    expect(v(m)).toMatchObject({ block: 'still', limit: 'crown' });
    expect(m.s.height).toBeGreaterThan(0.95); expect(m.s.height).toBeLessThanOrEqual(0.97);
    play(m, ['lever', -2], 15);
    expect(v(m)).toMatchObject({ block: 'still', limit: 'pipe', atPipe: true });
  });
  it('passes the weight from the slips to the hook and back', () => {
    const m = make('hoist', { height: 0.1, seat: 0.1, brake: false, brakePos: 0 });
    play(m, 'connect'); expect(v(m).load).toBe(0);
    play(m, ['lever', 1], 1.5, ['lever', 0], 2);
    expect(v(m).load).toBe(1);
    play(m, 'pullSlips', 'startRotation', 4); expect(v(m)).toMatchObject({ rpm: 40, load: 1, slips: false });
    play(m, 'stopRotation', 4, 'setSlips', ['lever', -1], 4, ['lever', 0], 1);
    expect(v(m)).toMatchObject({ load: 0, limit: null, block: 'still' });
    play(m, 'disconnect', ['lever', 1], 5, ['lever', 0], 2, 'setBrake');
    expect(v(m).clear).toBeGreaterThan(0.1);
  });
  it('never leaves the string without a support', () => {
    const rng = seededRng(9), m = make('hoist'), names = Object.keys(moduleById('hoist').machine.commands);
    for (let k = 0; k < 4000; k++) {
      dispatch(m, names[Math.floor(rng() * names.length)], Math.floor(rng() * 5) - 2); run(m, rng());
      expect(m.s.slips || m.s.connected).toBe(true);
      expect(m.s.height).toBeGreaterThanOrEqual(0); expect(m.s.height).toBeLessThanOrEqual(0.971);
    }
  });
});

describe('preventers', () => {
  it('are tight only around what they are made for', () => {
    const tight = (hole, cmd) => { const m = make('bop', { hole }); const r = dispatch(m, cmd); run(m, 5); return r.ok && v(m).tight; };
    expect(['pipe', 'collar', 'empty'].map((h) => tight(h, 'closeAnnular'))).toEqual([true, true, true]);
    expect(['pipe', 'collar', 'empty'].map((h) => tight(h, 'closePipeRams'))).toEqual([true, false, false]);
    expect(['pipe', 'collar', 'empty'].map((h) => tight(h, 'closeBlindRams'))).toEqual([false, false, true]);
    expect(v(play(make('bop', { hole: 'empty' }), 'closePipeRams', 5)).well).toBe('gap');
    expect(v(play(make('bop'), 'closePipeRams', 5)).well).toBe('around'); // the inside of the pipe is another matter
    expect(v(play(make('bop', { hole: 'empty' }), 'closeBlindRams', 5)).well).toBe('tight');
    const half = play(make('bop'), 'closeAnnular', 1);
    expect(v(half).tight).toBe(false); // not before it has closed
  });
});

describe('cabin', () => {
  const hook = { height: 0.5, seat: 0.5, connected: true, slips: false, slipsPos: 0, load: 1, brake: false, brakePos: 0 };
  it('sets the string down on settled cuttings without circulation, and on the bottom after it', () => {
    const dry = play(make('cabin', hook), ['lever', -1], 15);
    expect(v(dry)).toMatchObject({ limit: 'cuttings', clean: false }); expect(v(dry).load).toBeLessThan(1);
    const high = v(dry).height;
    play(dry, ['lever', 0], 'start', 40);
    expect(v(dry)).toMatchObject({ clean: true, load: 1 });
    play(dry, ['lever', -1], 8);
    expect(v(dry).limit).toBe('bottom'); expect(v(dry).height).toBeLessThan(high);
  });
  it('contains both models unchanged', () => {
    const c = play(make('cabin', hook), 'start', 20), a = play(make('circulation'), 'start', 20);
    expect(v(c)).toMatchObject({ flowInGpm: v(a).flowInGpm, flowOutGpm: v(a).flowOutGpm, sppPsi: v(a).sppPsi, pitBbl: v(a).pitBbl });
  });
});

describe('crane', () => {
  const over = (id, o = {}) => ({ load: id, loadSlew: LOADS[id].slew, loadReach: LOADS[id].reach, slew: LOADS[id].slew, reach: LOADS[id].reach, ...o });
  const hanging = (id, o = {}) => over(id, { at: 'hook', slung: true, height: 0.5, ...o });
  const above = { slew: MARKS.slew, reach: MARKS.reach };
  /** Highest value of a field while time goes on. */
  const most = (m, seconds, f) => { let best = 0; for (let k = seconds / FIXED_DT; k > 0; k--) { tick(m); best = Math.max(best, f(v(m))); } return best; };
  const swing = (x) => Math.hypot(x.swingT, x.swingR);

  it('stops by itself exactly in line with the load and with the marks, but only in slow speed', () => {
    for (const id of Object.keys(LOADS)) {
      const m = make('crane', { ...over(id), slew: 0.4, reach: 0.4 });
      play(m, ['slew', -1], 40);
      expect(v(m)).toMatchObject({ slew: LOADS[id].slew, slewLever: 0, caught: 1 });
      play(m, ['boom', Math.sign(LOADS[id].reach - 0.4)], 30);
      expect(v(m)).toMatchObject({ reach: LOADS[id].reach, boomLever: 0, place: 'load', caught: 2, still: true });
    }
    const m = play(make('crane', hanging('box', { height: 1, slew: 0.7, reach: 0.5 })), ['slew', 1], ['boom', -1], 40);
    expect(v(m)).toMatchObject({ ...above, place: 'marks', still: true });
    const quick = play(make('crane', { ...over('box'), slew: 0.4, reach: 0.4, fast: true }), ['slew', -1], 40);
    expect(v(quick)).toMatchObject({ slew: 0, limit: 'end', caught: 0 }); // on to the end of the way
  });
  it('lets the hook swing: more after a fast start and stop, and calm again after a while', () => {
    const slow = make('crane', { slew: 0.4 }), fast = make('crane', { slew: 0.4, fast: true });
    const a = most(play(slow, ['slew', 1]), 6, swing), b = most(play(fast, ['slew', 1]), 6, swing);
    expect(b).toBeGreaterThan(2 * a);
    play(fast, 'halt');
    expect(most(fast, 4, swing)).toBeGreaterThan(b); // an abrupt stop is the worst
    expect(v(fast)).toMatchObject({ slewLever: 0, halts: 1 });
    expect(v(run(fast, 40)).swing).toBe('calm');
  });
  it('gives the load over to the hook and back to a deck, step by step', () => {
    const m = make('crane', over('tank', { height: LOADS.tank.hook, slung: true }));
    play(m, ['hoist', 1], 1);
    const taut = v(m);
    expect(taut.at).toBe('vessel');
    expect(taut.share).toBeGreaterThan(0);
    expect(taut.share).toBeLessThan(1);
    expect(v(run(m, 5))).toMatchObject({ at: 'hook', share: 1, slanted: 0, swing: 'calm' });
    const low = make('crane', hanging('tank', { ...above, height: 0.85 }));
    play(low, ['hoist', -1]);
    let was = 1;
    for (let k = 0; k < 400 && v(low).hoistLever; k++) { tick(low); expect(v(low).share).toBeLessThanOrEqual(was); was = v(low).share; }
    expect(v(low)).toMatchObject({ at: 'platform', share: 0, down: true, landings: 1, hard: 0, rough: 0 });
    play(low, 'callIn', 7, 'detach', 'sendAway', 7, ['hoist', 1], 5);
    expect(v(low)).toMatchObject({ slung: false, at: 'platform', loadSlew: MARKS.slew });
  });
  it('sets a load down hard in fast speed, and at a slant when it swings', () => {
    const hard = play(make('crane', hanging('box', { ...above, height: 0.85, fast: true })), ['hoist', -1], 6);
    expect(v(hard)).toMatchObject({ at: 'platform', hard: 1, rough: 0 });
    const rough = play(make('crane', hanging('box', { ...above, height: LOADS.box.land + 0.03, swingT: 0.9 })), ['hoist', -1], 3);
    expect(v(rough)).toMatchObject({ at: 'platform', hard: 0, rough: 1 });
  });
  it('pulls the load sideways when the hook does not hang above it', () => {
    const m = play(make('crane', over('box', { height: LOADS.box.hook, reach: LOADS.box.reach - 0.05, slung: true })), ['hoist', 1], 4);
    expect(v(m)).toMatchObject({ at: 'hook', slanted: 1 });
    expect(swing(v(m))).toBeGreaterThan(0.2);
  });
  it('does not go on where the hook or the load would hit something, and lowers only above a free place', () => {
    const cross = play(make('crane', hanging('box', { height: 0.6, slew: 0.5, reach: 0.4 })), ['slew', 1], 25);
    expect(cross.s.slew).toBeLessThan(EDGE);
    expect(v(cross).limit).toBe('low');
    play(cross, ['hoist', 1], 30);
    expect(v(cross).slew).toBeGreaterThan(EDGE); // high enough: it goes on by itself, the lever was still set
    const sea = play(make('crane', hanging('box', { slew: 0.5, reach: 0.5 })), ['hoist', -1], 60);
    expect(v(sea)).toMatchObject({ limit: 'noPlace', at: 'hook' });
    expect(v(sea).height).toBeCloseTo(HEIGHTS.cargo, 2);
    const deck = play(make('crane', hanging('box', { height: 0.99, slew: 0.8, reach: 0.5 })), ['hoist', -1], 30);
    expect(v(deck).height).toBeGreaterThan(HEIGHTS.rails - 0.001);
    const top = play(make('crane', { height: 0.9 }), ['hoist', 1], 20);
    expect(v(top)).toMatchObject({ height: 1, hoistLever: 0 });
  });
  it('keeps every value inside its range whatever is done', () => {
    const rng = seededRng(77), m = make('crane'), cmds = moduleById('crane').machine.commands, args = { choose: Object.keys(LOADS), slew: [-1, 0, 1], boom: [-1, 0, 1], hoist: [-1, 0, 1] };
    for (let k = 0; k < 6000; k++) {
      const c = Object.keys(cmds)[Math.floor(rng() * Object.keys(cmds).length)];
      dispatch(m, c, args[c] && args[c][Math.floor(rng() * args[c].length)]);
      run(m, rng() * 2);
      const x = v(m);
      for (const f of ['slew', 'reach', 'height', 'share', 'crewPos']) expect(x[f] >= 0 && x[f] <= 1, `${f} ${x[f]}`).toBe(true);
      expect(swing(x)).toBeLessThan(6);
      if (x.at === 'hook') expect(x.slung).toBe(true);
      if (x.crewPos > 0) expect(Math.abs(m.s.vs) + Math.abs(m.s.vr) + Math.abs(m.s.vh), 'nothing moves beside people').toBeLessThan(1e-9);
      if (!x.place) expect(x.height, 'never between the rails or the cargo').toBeGreaterThan((m.s.slew < EDGE ? HEIGHTS.cargo : HEIGHTS.rails) - 1e-3);
    }
  });
});

describe('jackup', () => {
  const low = { away: 0, ext: PLACE.legs + PLACE.dry + PLACE.low - 1.5, sunk: PLACE.sink[0] }; // a little above the sea, not tested yet
  it('floats until the feet carry it, then the hull climbs instead of the legs', () => {
    const m = make('jackup', { away: 0 });
    expect([v(m).floats, v(m).hull, v(m).feet]).toEqual([true, PLACE.afloat, 'up']);
    play(m, ['jack', 1], 20);
    expect(v(m)).toMatchObject({ hull: PLACE.afloat, feet: 'hang', load: 0 });
    const legs = v(m).legs;
    play(m, 40);
    expect(v(m)).toMatchObject({ hit: 'feetDown', touches: true, still: true, hull: PLACE.afloat });
    expect(v(m).legs).toBeLessThan(legs);
    play(m, ['jack', 1], 30);
    expect(v(m)).toMatchObject({ hit: 'lowGap', clear: true, loadPercent: 100, feet: 'carry', tested: false });
    expect(v(m).gap).toBeCloseTo(PLACE.low, 1);
  });
  it('lets the feet settle under the ballast, and the hull goes down with them', () => {
    const m = make('jackup', low), before = hullOf(m.s), legs = legsOf(m.s);
    play(m, 'fill', 4);
    expect(v(m).tested).toBe(false);
    play(m, 8);
    expect(v(m)).toMatchObject({ tested: true, feet: 'firm', full: true });
    expect(before - hullOf(m.s)).toBeCloseTo(PLACE.sink[1], 5);
    expect(legs - legsOf(m.s)).toBeCloseTo(PLACE.sink[1], 5); // legs and hull are one piece while nothing is jacked
    play(m, 'drain', 8);
    expect(v(m)).toMatchObject({ dry: true, tested: true, settled: PLACE.sink[0] + PLACE.sink[1] }); // the ground does not come back
    play(m, ['jack', 1], 30);
    expect(v(m)).toMatchObject({ atWork: true, hull: 0, legs: 0, hit: 'atWork' });
  });
  it('forgets the test when the feet leave the ground', () => {
    const m = play(make('jackup', STANDING), 'goFast', ['jack', -1], 40);
    expect(v(m)).toMatchObject({ hit: 'floats', floats: true, tested: true });
    play(m, ['jack', -1], 3);
    expect(v(m)).toMatchObject({ tested: false, settled: 0, hull: PLACE.afloat });
    play(m, 30);
    expect(v(m)).toMatchObject({ legsUp: true, hit: 'legsUp' });
  });
  it('stops by itself in line with the slot in slow speed, and runs past it in fast speed', () => {
    for (const [slot, { x, side }] of Object.entries(TARGETS)) {
      const m = play(make('jackup', { ...STANDING, slot }), ['reach', 1], 60);
      expect(v(m)).toMatchObject({ along: 0, still: true, hit: 'reachLine' });
      expect(v(m).reach).toBe(PLACE.package - x);
      if (side) { expect(v(m).inLine).toBe(false); play(m, ['skid', 1], 25); expect(v(m)).toMatchObject({ across: 0, hit: 'sideLine' }); }
      expect(v(m).inLine, slot).toBe(true);
      play(m, 'lock', 5);
      expect(v(m)).toMatchObject({ locked: true, bopSet: true, line: 'locked' });
    }
    expect(v(play(make('jackup', { ...STANDING, slot: '2', fast: true }), ['reach', 1], 40))).toMatchObject({ hit: 'reachEnd', reach: PLACE.reach, inLine: false });
  });
  it('keeps every value inside its range whatever is done', () => {
    const rng = seededRng(78), m = make('jackup'), cmds = moduleById('jackup').machine.commands, args = { choose: Object.keys(TARGETS), tow: [-1, 0, 1], jack: [-1, 0, 1], reach: [-1, 0, 1], skid: [-1, 0, 1] };
    const was = { settled: 0, away: PLACE.far, legsUp: true };
    let worked = 0;
    for (let k = 0; k < 9000; k++) {
      const c = Object.keys(cmds)[Math.floor(rng() * Object.keys(cmds).length)];
      if (c !== 'halt' || rng() < 0.2) dispatch(m, c, args[c] && args[c][Math.floor(rng() * args[c].length)]);
      run(m, rng() * 6);
      const x = v(m), moves = moduleById('jackup').scene(x).moves, back = metersOf(moves);
      for (const [name, share] of Object.entries(moves)) expect(share >= 0 && share <= 1, `${name} ${share}`).toBe(true);
      expect(Math.abs(back.hull - x.hull) + Math.abs(back.legs - x.legs) + Math.abs(back.away - x.away), 'the scene shows the same').toBeLessThan(0.01);
      if (x.reach > 0 || x.side > 0) expect(x.hull, 'the cantilever is out only high above the platform').toBeCloseTo(0, 1);
      if (x.away !== was.away) expect(x.legsUp || was.legsUp, 'the rig is moved only with its legs up').toBe(true);
      if (x.water > 0) expect(x.load, 'ballast only while the legs carry').toBe(1);
      if (x.locked) expect(x.inLine).toBe(true);
      if (x.ext > PLACE.touch) expect(x.settled).toBeGreaterThanOrEqual(was.settled - 1e-9);
      Object.assign(was, { settled: x.ext > PLACE.touch ? x.settled : 0, away: x.away, legsUp: x.legsUp });
      if (x.atWork) worked += 1;
    }
    expect(worked).toBeGreaterThan(20);
    expect(WAYS.hull).toBe(-PLACE.afloat);
  });
});
