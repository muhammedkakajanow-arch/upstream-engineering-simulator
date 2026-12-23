import { describe, it, expect } from 'vitest';
import { PARAMS, FIXED_DT, createState, applyCommand, step, snapshot } from '../src/sim/circulation.js';
import { createMachine, dispatch, restoreMachine, saveMachine, tick, viewOf } from '../src/ops/machine.js';
import { MODULES, moduleById, moduleFor } from '../src/ops/index.js';
import { HOTSPOTS } from '../src/learn/equipmentCatalogue.js';
import { LOCALES } from '../src/i18n/locales/index.js';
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
      const args = { lever: [-2, -1, 0, 1, 2], setCondition: ['healthy', 'airInSuction'], setAnomaly: ['none', 'influx'], setHole: ['pipe', 'empty'] };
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
    const ids = new Set(HOTSPOTS.map((h) => h.id)), items = MODULES.flatMap((m) => m.items);
    for (const id of items) expect(ids.has(id), id).toBe(true);
    expect(new Set(items).size).toBe(items.length);
    expect(moduleFor('hs-mud-pump-2').id).toBe('mudPump');
    expect(moduleFor('hs-bop-accumulator').id).toBe('bop');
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
    const states = { mudPump: ['fault', 'wornDischargeValve'], circulation: ['anomaly', 'losses'] };
    for (const [id, [field, value]] of Object.entries(states)) expect(v(make(id, { [field]: value })), id).toEqual(v(make(id)));
  });
});

describe('every reason to refuse', () => {
  const standing = { ...LINE, target: 60 };
  const open = { suction: 0, suctionCmd: 0, discharge: 0, dischargeCmd: 0, bleed: 1, bleedCmd: 1 }; // the state in which a pump may be opened
  const hook = { height: 0.5, seat: 0.5, connected: true, slips: false, slipsPos: 0, load: 1 };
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
    shaker: {
      running: [{ motor: true }, 'motorOn'], standing: [{}, 'motorOff'], feedFull: [{ feedCmd: 4 }, 'feedUp'], feedShut: [{}, 'feedDown'], tiltTop: [{ tiltCmd: 2 }, 'tiltUp'], tiltBottom: [{ tiltCmd: 0 }, 'tiltDown'],
      motorFirst: [{ amp: 0.4 }, 'fitFine'], feedFirst: [{ feedCmd: 1 }, 'fitFine'], sameScreen: [{}, 'fitCoarse'],
    },
    hoist: {
      already: [{}, 'setBrake'], unknown: [{}, 'lever', 7], highest: [{ rpmTarget: 120 }, 'rpmUp'], lowest: [{ rpmTarget: 20 }, 'rpmDown'],
      connected: [hook, 'connect'], notConnected: [{}, 'disconnect'], blockMoves: [{ ...hook, v: 0.04 }, 'setSlips'], tooHigh: [{}, 'connect'], wouldDrop: [hook, 'disconnect'], turns: [{ ...hook, rpm: 30 }, 'setSlips'],
      weightOnHook: [{ ...hook, slips: true, load: 0.7 }, 'disconnect'], slipsOut: [hook, 'pullSlips'], pullNotConnected: [{}, 'pullSlips'], weightInSlips: [{ connected: true }, 'pullSlips'],
      rotateNotConnected: [{}, 'startRotation'], rotateInSlips: [{ connected: true }, 'startRotation'],
    },
    bop: { already: [{}, 'openAnnular'], unknown: [{}, 'setHole', 'cable'], blindOnPipe: [{}, 'closeBlindRams'], ramsTooSmall: [{ hole: 'collar' }, 'closePipeRams'], closedNow: [{ annularCmd: 1 }, 'setHole', 'empty'], outOfService: [{ outOfService: 'annular' }, 'closeAnnular'] },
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
