import { readFileSync } from 'node:fs';
import { describe, it, expect, afterEach, vi } from 'vitest';
import { MODULES, moduleById, modulesOf } from '../src/ops/index.js';
import { back, replay, sceneOf } from '../src/ops/training.js';
import { PROGRESS_KEY, createProgress } from '../src/ops/progress.js';
import { CONSOLE_STEPS } from '../src/learn/consoleTask.js';
import { fitting } from '../src/ops/modules/bop.js';
import { LOADS, MARKS } from '../src/ops/modules/crane.js';
import { seededRng } from '../src/learn/rng.js';
import { LOCALES } from '../src/i18n/locales/index.js';
import { setLang, t as tr } from '../src/i18n/i18n.js';
import { act, advance, answer, createTraining, followHelp, handIn, offered, tickTraining, trainingView, until, wait } from './opsPlayer.js';

vi.setConfig({ testTimeout: 60000 }); // hundreds of seeded runs; slow machines need time
afterEach(() => setLang('en', { persist: false }));
const lesson = (id, l, seed = 1) => createTraining(moduleById(id), l, { seed });
const ok = (t, ...cmds) => { for (const c of cmds) { const [cmd, arg] = [].concat(c); expect(act(t, cmd, arg), `${t.lesson} ${cmd}`).toMatchObject({ ok: true }); } };
const read = (t) => Object.fromEntries(trainingView(t).readouts.map((r) => [r.id, r]));
const allLessons = (mode) => MODULES.flatMap((m) => m.lessons.filter((l) => l.mode === mode).map((l) => [m.id, l.id]));
const SEEDS = Array.from({ length: 200 }, (_, i) => i + 1);

describe('learn', () => {
  it.each(allLessons('learn'))('%s / %s runs through with every demonstration', (id, l) => {
    const t = lesson(id, l);
    while (t.phase === 'run') {
      const v = trainingView(t);
      expect(v.step.text.length).toBeGreaterThan(20);
      expect(v.can).toMatchObject({ next: true, act: false, handIn: false });
      const from = t.n;
      while (t.demo && t.n - from < 600) tickTraining(t); // a demonstration is over within a minute
      expect(t.demo, v.step.id).toBe(null);
      expect(advance(t).ok).toBe(true);
    }
    expect(t.demoRejected).toEqual([]);
    expect(trainingView(t)).toMatchObject({ phase: 'done', step: null, result: { passed: true, stars: null } });
    expect(advance(t)).toMatchObject({ ok: false, key: 'finished' });
  });
  it('gives the same machine whether the learner waits for a demonstration or hurries on', () => {
    for (const [id, l] of allLessons('learn')) {
      const slow = lesson(id, l), fast = lesson(id, l);
      for (let k = 0; k < 3; k++) { while (slow.demo) tickTraining(slow); advance(slow); advance(fast); }
      expect(sceneOf(fast), id).toEqual(sceneOf(slow));
    }
  });
  it('goes back and repeats, and the machine goes back with it', () => {
    const t = lesson('mudPump', 'works');
    expect(back(t).ok).toBe(false);
    advance(t); advance(t);
    const scene = sceneOf(t);
    wait(t, 10); advance(t); wait(t, 5);
    expect(back(t).ok).toBe(true);
    expect(trainingView(t).step.id).toBe('drive');
    expect(sceneOf(t)).toEqual(scene);
    wait(t, 8);
    expect(replay(t).ok).toBe(true);
    expect(sceneOf(t)).toEqual(scene);
  });
  it('shows and does not let anybody interfere', () => {
    const t = lesson('mudPump', 'works');
    expect(act(t, 'stop')).toMatchObject({ ok: false, key: 'watchOnly' });
    expect(trainingView(t).feedback.text).toBe(tr('ops.common.reject.watchOnly'));
    expect(trainingView(t).controls.every((c) => !c.enabled)).toBe(true);
  });
});

describe('guided', () => {
  it.each(allLessons('guided'))('%s / %s is finished by doing what the help says', (id, l) => {
    const t = lesson(id, l);
    expect(followHelp(t)).toBe(true);
    const v = trainingView(t);
    expect(v).toMatchObject({ mistakes: 0, step: null, help: null, result: { passed: true, stars: 3 } });
    expect(v.steps.every((s) => s.state === 'done' && s.why)).toBe(true);
  });
  it.each(allLessons('guided'))('%s / %s can still be finished from any state a learner gets into', (id, l) => {
    for (let seed = 1; seed <= 12; seed++) {
      const rng = seededRng(seed * 131), t = lesson(id, l, seed);
      for (let k = 0; k < 25 && t.phase === 'run'; k++) { const o = offered(t), a = o[Math.floor(rng() * o.length)]; act(t, a.cmd, a.arg); wait(t, rng() * 5); }
      expect(followHelp(t), 'seed ' + seed + ' step ' + t.index + ' ' + t.helpKey).toBe(true);
    }
  });
  it('has no dead end, however quickly or slowly the help is followed', () => {
    const stuck = [];
    for (const [id, l] of allLessons('guided')) {
      for (const gap of [1, 2, 5, 9, 14, 21, 31, 36, 41, 44, 53]) { // tenths of a second between two actions
        if (l === 'stand' && gap > 36) continue; // the hook hoists on until somebody stops it: so late it misses the height every time
        const t = lesson(id, l);
        for (let last = 0; t.phase === 'run' && t.n < 6000;) {
          tickTraining(t);
          const h = t.helpKey && t.def.module.hints[t.helpKey];
          if (h && h.cmd && t.n - last >= gap) { act(t, h.cmd, h.arg); last = t.n; }
        }
        if (t.phase !== 'done') stuck.push([id, l, gap, t.index, t.helpKey].join(' '));
      }
    }
    expect(stuck).toEqual([]);
  });
  it('accepts the steps in another order', () => {
    const t = lesson('mudPump', 'bringOnLine');
    ok(t, 'openDischarge', 'closeBleed'); wait(t, 3);
    expect(trainingView(t).step.id).toBe('fill'); // still missing, and the help says so
    expect(trainingView(t).help).toBe(tr('ops.mudPump.help.suctionShut'));
    ok(t, 'openSuction'); wait(t, 3);
    const v = trainingView(t);
    expect(v.step.id).toBe('start');
    expect(v.learned.map((s) => s.id)).toEqual(['fill', 'way', 'noBleed']); // each of them is explained
    expect(v.mistakes).toBe(0);
  });
  it('carries out a mistake, shows the consequence, explains it and leads out of it', () => {
    const t = lesson('mudPump', 'bringOnLine');
    ok(t, 'openSuction', 'closeBleed'); wait(t, 2);
    expect(act(t, 'start')).toEqual({ ok: true, key: 'startNoWay', mistake: true });
    expect(trainingView(t).feedback).toMatchObject({ kind: 'mistake', text: tr('ops.mudPump.wrong.startNoWay') });
    wait(t, 12);
    const v = trainingView(t);
    expect(v.comments.map((c) => c.key)).toEqual(expect.arrayContaining(['climbs', 'reliefOpens']));
    expect(v.scene.moves.relief).toBe(1);
    expect(v.help).toBe(tr('ops.mudPump.help.reliefRunning'));
    expect(followHelp(t)).toBe(true);
    expect(trainingView(t).result.stars).toBe(2);
  });
  it('explains the unwise actions of every module', () => {
    const cases = [
      ['mudPump', 'bringOnLine', [], 'start', 'startNoSuction'], ['mudPump', 'bringOnLine', ['openSuction', 'closeBleed', 3], 'start', 'startNoWay'], ['mudPump', 'stopBleed', [], 'closeSuction', 'starve'], ['mudPump', 'stopBleed', [], 'closeDischarge', 'deadEnd'], ['mudPump', 'stopBleed', [], 'openBleed', 'bleedRunning'],
      ['mudPump', 'stopBleed', ['closeDischarge', 8, 'stop', 8, 'openDischarge', 3], 'start', 'startReliefOpen'],
      ['circulation', 'settle', [], 'start', 'startNoWay'], ['circulation', 'settle', ['openValve', 3], 'start', 'startNoShaker'], ['circulation', 'settle', ['openValve', 'shakerOn', 'start', 15], 'closeValve', 'deadEnd'],
      ['circulation', 'settle', ['openValve', 'shakerOn', 'start', 15], 'shakerOff', 'shakerNeeded'], ['circulation', 'settle', ['openValve', 'shakerOn', 'start', 9, 'closeValve', 12, 'stop', 9, 'openValve', 3], 'start', 'startReliefOpen'],
      ['tanks', 'drawThree', [], 'closeSuction1', 'lastSuction'], ['tanks', 'drawThree', ['openSuction3', 'openEqualizer12', 3], 'closeEqualizer12', 'cutOff'], ['tanks', 'drawThree', [], 'stopAgitator1', 'stopAgitator'],
      ['tanks', 'drawThree', ['openSuction3', 'closeSuction1', 75, 'openSuction1', 'closeSuction3', 1], 'openSuction3', 'emptyTank'], ['tanks', 'drawThree', ['stopPump', 'closeSuction1', 3], 'startPump', 'startNoSuction'],
      ['hopper', 'heavier', [], 'pourBarite', 'noMask'], ['hopper', 'heavier', ['wear'], 'pourBarite', 'pourNoJet'], ['hopper', 'heavier', ['wear', 'pumpOn', 2, 'gateWider', 'gateWider', 2], 'pourClay', 'clayWide'], ['hopper', 'heavier', [], 'gateWider', 'openNoJet'],
      ['hopper', 'heavier', ['wear', 'pumpOn', 3, 'gateWider', 2], 'pumpOff', 'stopOpen'], ['hopper', 'blocked', ['gateNarrower', 'gateNarrower', 2], 'pumpOff', 'stopBlocked'], ['hopper', 'heavier', [], 'waterOn', 'waterNoWay'], ['hopper', 'heavier', ['wear', 'pumpOn', 3, 'gateWider', 'pourBarite', 4], 'sample', 'sampleEarly'],
      ['shaker', 'setUp', [], 'feedUp', 'feedNoMotor'], ['shaker', 'setUp', ['fitFine', 'motorOn', 'feedUp', 'feedUp', 5], 'motorOff', 'stopLoaded'],
      ['shaker', 'setUp', ['fitFine', 'motorOn', 'feedUp', 'feedUp', 'feedUp', 20], 'tiltDown', 'lowerFull'], ['shaker', 'setUp', ['fitFine', 'motorOn', 'tiltDown', 'feedUp', 'feedUp', 'feedUp', 20], 'feedUp', 'feedOver'],
      ['solids', 'chain', [], 'desilterOn', 'sandFirst'], ['solids', 'stop', [], 'desanderOff', 'stopOrder'], ['solids', 'chain', ['bowlOn', 9], 'feedOn', 'siltFirst'], ['solids', 'stop', ['feedOff', 1], 'bowlOff', 'stopFull'],
      ['separator', 'start', ['openInlet'], 'openWell', 'noWayForGas'], ['separator', 'start', [['setGas', 'auto']], 'openWell', 'wellAgainstInlet'], ['separator', 'measure', [], 'closeInlet', 'wellFirst'], ['separator', 'measure', [], ['setGas', 'shut'], 'gasShut'], ['separator', 'measure', ['chokeWider', 1], 'testStart', 'testTooEarly'],
      ['separator', 'stop', [['setGas', 'shut'], 13], 'chokeWider', 'widerWhileHigh'], ['separator', 'stop', [['setOil', 'open'], 9], ['setOil', 'half'], 'oilTooLow'], ['separator', 'stop', [['setWater', 'open'], 20], ['setWater', 'half'], 'waterTooLow'],
      ['export', 'start', ['openSuctionB', 4], 'startB', 'startWithAir'], ['export', 'change', ['widerB', 'widerB', 2], 'startB', 'startAgainstOpen'], ['export', 'change', [], 'shutSuctionA', 'suctionWhileRuns'], ['export', 'change', [], 'stopA', 'flowWillBreak'],
      ['export', 'change', ['startB', 4, 'widerB', 1, 'widerB', 1, 'widerB', 4], 'stopA', 'stopWithOpen'], ['export', 'change', [], 'widerB', 'openBeforeStart'],
      ['compressor', 'start', ['oilOn', 3], 'start', 'startNotOpen'], ['compressor', 'after', ['ack', 'openDrain', 9, 'shutDrain', 1, 'reset'], 'start', 'startAgainstOpen'], ['compressor', 'start', [], 'openOutlet', 'openBeforeStart'], ['compressor', 'stop', ['backMore', 2], 'backLess', null],
      ['compressor', 'stop', [], 'stop', 'stopLoaded'], ['compressor', 'stop', ['backMore'], 'shutOutlet', 'noWayOn'], ['compressor', 'stop', [], 'shutInlet', 'inletWhileTurns'], ['compressor', 'stop', [], 'oilOff', 'oilWhileTurns'],
      ['compressor', 'stop', ['backMore', 'backMore', 'backMore', 2, 'shutOutlet', 3], 'backLess', 'tooLittle'], ['compressor', 'after', ['ack', 'openDrain', 8], 'shutDrain', null], ['compressor', 'after', ['ack', 'openDrain', 8, 'shutDrain', 1], 'openDrain', 'drainForNothing'],
      ['wells', 'start', ['pumpOn', 4, 'openDeep', 3, 'openMaster', 3], 'openWing', 'noWay'], ['wells', 'start', ['pumpOn', 4, 'openMain', 2, 'chokeWider', 'chokeWider', 1], 'openWing', 'tooWide'], ['wells', 'start', ['pumpOn', 4, 'openMain', 2, 'openDeep', 3, 'openMaster', 3, 'chokeWider', 1], 'openWing', 'coldChoke'],
      ['wells', 'start', ['pumpOn', 4, 'openMain', 'openDeep', 3, 'injectOn', 'chokeWider', 'openWing', 2], 'openMaster', 'masterIntoFlow'], ['wells', 'start', ['pumpOn', 4, 'openMain', 'openMaster', 3, 'injectOn', 'chokeWider', 'openWing', 2], 'openDeep', 'deepIntoFlow'],
      ['wells', 'start', ['pumpOn', 4, 'openMain', 'openDeep', 3, 'openMaster', 3, 'injectOn', 'chokeWider', 'openWing', 4], 'injectOff', 'stillCold'], ['wells', 'after', [], 'chokeWider', 'widerWhileHigh'], ['wells', 'stop', [], 'shutDeep', 'deepAgainstFlow'], ['wells', 'stop', [], 'shutMaster', 'masterAgainstFlow'],
      ['wells', 'stop', [], 'shutMain', 'lastWay'], ['wells', 'stop', [], 'pumpOff', 'heldByOil'],
      ['power', 'join', ['startB', 6], 'closeB', 'closeOutOfStep'], ['power', 'join', ['pumpsDown', 'pumpsDown', 'topOff', 'startB', 8.5], 'closeB', 'closeTooSlow'], ['power', 'join', [], 'openA', 'lastOne'], ['power', 'join', [], 'lightsOff', 'lightsNeeded'],
      ['power', 'leave', [], 'openA', 'openUnderLoad'], ['power', 'leave', ['slowerA', 'slowerA', 'slowerA', 2, 'openA', 1], 'stopA', 'stopHot'], ['power', 'dark', ['startA', 8, 'closeA', 1], 'topOn', 'lightsFirst'],
      ['safety', 'leak', [], 'stopPlant', 'needlessStop'], ['safety', 'test', [], 'openWater', 'waterWithoutFire'], ['safety', 'fire', ['quiet', 'openVent', 1], 'shutVent', 'ventTooEarly'],
      ['muster', 'names', [20, 'count'], ['report', 'missing'], 'tagsOpen'], ['muster', 'count', [20, 'count'], ['report', 'all'], 'wrongReport'], ['muster', 'leave', [3], 'shutHatch', 'peopleOutside'],
      ['muster', 'leave', [3, 'freeOne', 'freeTwo', 'engineOn', 'board', 17], 'lift', 'hatchOpen'], ['muster', 'leave', [3, 'freeOne', 'freeTwo', 'board', 17, 'shutHatch', 2], 'lift', 'engineFirst'],
      ['helideck', 'ready', [['wind', 'right'], 'redOff'], 'clear', 'craneMoves'], ['helideck', 'ready', [['wind', 'right'], 'redOff', 'crane'], 'clear', 'thingLies'], ['helideck', 'ready', [['wind', 'right'], 'redOff', 'crane', 'sweep', 8], 'clear', 'someoneThere'],
      ['helideck', 'ready', [['wind', 'right'], 'redOff', 'crane', 'sweep', 16], 'clear', 'nobodyAtFoam'], ['helideck', 'ready', [['wind', 'right'], 'redOff', 'crane', 'sweep', 'posts', 16], 'clear', 'foamIsShut'], ['helideck', 'ready', [], ['wind', 'left'], 'windWrong'],
      ['helideck', 'people', [5], 'out', 'wedgesFirst'], ['helideck', 'people', [5, 'chocksOn', 10, 'out', 1], 'chocksOff', 'peopleNear'],
      ['closing', 'dark', [], 'bankShut', 'shutAway'], ['closing', 'dark', [], 'coverUp', 'coverForNothing'],
      ['manifold', 'swap', [], 'shut5', 'lastWay'], ['manifold', 'swap', [], 'open9', 'mudToFlare'], ['manifold', 'swap', ['open7'], 'open8', 'pastChokes'],
      ['hoist', 'raiseLower', [['lever', 1]], 'releaseBrake', 'releaseLever'], ['hoist', 'raiseLower', ['releaseBrake', ['lever', 1], 2], 'setBrake', 'brakeMoving'], ['hoist', 'raiseLower', ['releaseBrake', ['lever', 1], 18], ['lever', 2], 'fastAtTop'],
      ['crane', 'carry', [['hoist', 1], 5], ['slew', 1], 'crossLow'], ['crane', 'carry', ['goFast'], ['hoist', 1], 'liftFast'], ['crane', 'carry', [['hoist', 1], 5, ['hoist', 0], 'goFast', 1], ['hoist', -1], 'lowerFast'],
      ['crane', 'carry', [['hoist', 1], 5, ['hoist', 0], 'goFast', 1, ['slew', 1], 1.1, 'halt', 0.4, 'goSlow'], ['hoist', -1], 'lowerSwinging'],
      ['jackup', 'stand', [], ['jack', 1], 'lowerFar'], ['jackup', 'stand', [['tow', -1], 25, ['jack', 1], 45, ['jack', 1], 10, 'fill', 4], 'drain', 'drainEarly'], ['jackup', 'over', ['goFast'], ['reach', 1], null], ['jackup', 'over', ['goFast', ['reach', 1], 9.5, ['reach', 0], 1.5], ['reach', 1], 'passFast'],
      ['connection', 'hang', ['stopRotation', 'stopPumps', 5], 'startRotation', 'turnDry'],
      ['connection', 'stand', ['releaseBrake', 1, ['lever', 1], 3, ['lever', 0], 1, 'linksOut', 6, 'closeElevator', 1, ['lever', 1], 3.5, ['lever', 0], 1, 'linksIn', 3], ['lever', -2], 'stabFast'],
      ['cabin', 'combine', [], ['lever', -1], 'lowerDry'], ['cabin', 'combine', ['start', 15], ['lever', -1], 'lowerNoTurn'], ['cabin', 'combine', [], 'startRotation', 'turnDry'],
      ['cabin', 'combine', ['start', 15, 'startRotation', 4], ['lever', -2], 'lowerFast'], ['cabin', 'combine', ['start', 25, 'startRotation', 4, 'releaseBrake', ['lever', -1], 2], 'stop', 'stopWhileLowering'],
    ];
    const got = {};
    for (const [id, l, before, cmd, key] of cases) {
      const t = lesson(id, l);
      for (const x of before) if (typeof x === 'number') wait(t, x); else act(t, ...[].concat(x));
      const n = t.mistakes, r = act(t, ...[].concat(cmd));
      if (!key) { expect(r, id + ' ' + cmd).toMatchObject({ ok: true, key: null, mistake: false }); continue; } // the same action is right here
      expect(r, `${id} ${key}`).toMatchObject({ ok: true, key, mistake: true });
      expect(t.mistakes, `${id} ${key}`).toBe(n + 1);
      expect(trainingView(t).feedback.text).toBe(tr(`ops.${id}.wrong.${key}`));
      (got[id] = got[id] || new Set()).add(key);
    }
    for (const m of MODULES) expect([...(got[m.id] || [])].sort(), m.id).toEqual(Object.keys(LOCALES.en.ops[m.id].wrong || {}).sort());
  });
  it('gets clearer when nothing goes on', () => {
    const t = lesson('mudPump', 'bringOnLine');
    wait(t, 1); expect(trainingView(t).hint).toEqual({ level: 0, part: null, control: null });
    wait(t, 16); expect(trainingView(t).hint).toEqual({ level: 1, part: 'suction_valve', control: null });
    wait(t, 16);
    const v = trainingView(t);
    expect(v.hint).toEqual({ level: 2, part: 'suction_valve', control: 'suction' });
    expect(v.controls.filter((c) => c.highlight).map((c) => c.id)).toEqual(['suction']);
  });
  it('runs the older console exercise with the same steps', () => {
    const t = lesson('cabin', 'console');
    expect(trainingView(t).steps.map((s) => s.title)).toEqual(CONSOLE_STEPS.map((s) => s.title));
    expect(trainingView(t).step.text).toBe(CONSOLE_STEPS[0].text);
    expect(trainingView(t).help).toBe(tr('console.help.pumpsOff'));
    expect(trainingView(t).controls.find((c) => c.id === 'pumps').actions[0].label).toBe(tr('console.button.start'));
    ok(t, 'start');
    expect(trainingView(t).controls.find((c) => c.id === 'pumps').actions[0].label).toBe(tr('console.button.stop')); // as the text calls it
    expect(until(t, () => t.index === 1)).toBe(true);
    ok(t, 'spmUp', 'spmUp'); expect(until(t, () => t.index === 3)).toBe(true);
    ok(t, 'stop'); expect(until(t, () => t.phase === 'done')).toBe(true);
    expect(trainingView(t).steps.map((s) => s.why)).toEqual(CONSOLE_STEPS.map((s) => s.why));
  });
});

describe('practice', () => {
  // what a curious learner does to find everything on the list
  const curious = {
    mudPump: [['setCondition', 'blockedSuction'], 'openSuction', 'openDischarge', 'rateUp', 'rateUp', 'rateUp', 'rateUp', 3, 'start', 8, 'rateDown', 'rateDown', 'rateDown', 'rateDown', 5, 'closeBleed', 5, 'closeSuction', 4, 'openSuction', ['setCondition', 'wornDischargeValve'], 6, 'stop', 5, 'start', 5, 'closeDischarge', 12],
    circulation: ['start', 25, 'stop', 25, 'start', 'shakerOff', 25, 'shakerOn', ['setAnomaly', 'influx'], 20, 'stop', 20, 'start', 'closeValve', 12],
    tanks: ['startPump', 5, 'openSuction3', 2, 'closeSuction1', 'stopAgitator2', 40, 'openEqualizer12', 'openEqualizer23', 30, 'closeEqualizer12', 'closeEqualizer23', 110, 'closeSuction3', 3],
    hopper: ['wear', 'pumpOn', 2, 'gateWider', 'gateWider', 2, 'pourBarite', 4.5, 'pourBarite', 4.5, 'pourBarite', 15, 'gateNarrower', 'gateNarrower', 10, 'gateWider', 30, 'gateNarrower', 1, 'pourClay', 4.5, 'pourClay', 5, 'gateWider', 4,
      'shake', 3, 'gateWider', 20, 'pourBarite', 4.6, 'sample', 30, 'sample', 4],
    shaker: ['fitFine', 'feedUp', 15, 'motorOn', 10, 'feedDown', 'tiltDown', 'feedUp', 'feedUp', 'feedUp', 20, 'tiltUp', 'tiltUp', 20, 180, 'motorOff', 8, 'feedDown', 'feedDown', 'feedDown', 8, 'fitCoarse'],
    solids: ['desilterOn', 'bowlOn', 9, 'feedOn', 20, 'desanderOn', 55, 'feedOn', 3, 'bowlOff', 10, 'flush', 'desanderOff', 'desilterOff', 4, 'desanderClean', 'desilterClean', 'desanderWider', 'desilterWider', 'desanderOn', 45, 'desilterOn', 45, 'bowlOn', 9, 'feedOn', 45],
    hoist: [['lever', 1], 1, ['lever', 0], 'releaseBrake', 1, ['lever', 1], 4, 'setBrake', 1, ['lever', 0], 'releaseBrake', 1, ['lever', 2], 14, ['lever', -2], 14, ['lever', 0], 1, 'connect', ['lever', 1], 5, ['lever', 0]],
    bop: ['closeAnnular', 3, 'openAnnular', 3, 'closePipeRams', 3, 'openPipeRams', 3, ['setHole', 'collar'], 'closeAnnular', 3, 'openAnnular', 3, ['setHole', 'empty'], 'closePipeRams', 3, 'openPipeRams', 3, 'closeBlindRams', 3, 'openBlindRams', 3, 'closeAnnular', 3],
    closing: ['coverUp', ['setAnnular', 1], 4, ['setPipeRams', 1], 3, ['setBlindRams', 1], 4, ['setAnnular', 0], 40, 'electricOff', 'airOff', 'bankShut', ['setAnnular', -1], 12],
    separator: ['testStart', 3, ['setGas', 'shut'], 25, ['setGas', 'auto'], 20, 'reset', 'openInlet', 30, ['setOil', 'open'], 15, 'reset', ['setOil', 'auto'], 40, ['setWater', 'open'], 30, 'reset', ['setWater', 'auto'], 40, ['setWater', 'shut'], 70, ['setWater', 'auto'], 60, ['setOil', 'shut'], 90, 'closeWell', ['setGas', 'open'], 60],
    wells: ['openTest', 2, 'shutMain', 5, 'openMain', 2, 'shutTest', 2, 'shutWing', 30, 'chokeNarrower', 'chokeNarrower', 1, 'openWing', 12, 'injectOn', 10, 'shutMain', 12, 'openMain', 6, 'reset', 'openMaster', 3, 'stop', 14, 'release', 'reset', 'openDeep', 3, 'pumpOff', 90],
    export: ['openSuctionB', 5, 'startB', 12, 'openVentB', 5, 'shutVentB', 12, 'startB', 6, 'widerB', 1, 'widerB', 1, 'widerB', 6, ['setMeter', 'compare'], 8, 'stopA', 4, 'narrowerA', 'narrowerA', 'narrowerA', 3, 'shutSuctionB', 12],
    compressor: ['fanOn', 40, 'shutOutlet', 12, 'ack', 5, 'reset', 'openDrain', 10, 'shutDrain', 8, 'start', 14, 'openOutlet', 2, 'oilOff', 6],
    power: ['startB', 8, 'closeB', 6, 'slowerA', 'slowerA', 'slowerA', 4, 'fasterB', 'fasterB', 8, 'pumpsUp', 5, 'fasterA', 'fasterA', 'fasterA', 1, 'closeA', 13, 'slowerA', 'fasterB', 10, 'openA', 3, 'closeA', 2],
    safety: [ // a leak that a single detector sees; one that catches fire; a fire without the pump
      17, 'quiet', 'sirenOn', 'stopPlant', 'openVent', 16, 'sirenOff', 'reset', 4, 22, 'quiet', 'openVent', 34, 'shutWater', 2, 'stopPump', 'sirenOff', 'reset', 4,
      36, 'quiet', 'openVent', 'startPump', 20],
    muster: [ // a forgotten tag; somebody missing; a visitor; then the empty boat
      'sound', 17, 'count', 'call', 'count', ['report', 'all'], 20, 'sound', 17, 'count', ['report', 'missing'], 18, 'count', ['report', 'all'], 20, 'sound', 18, 'count', ['report', 'extra'], 20,
      'freeOne', 'freeTwo', 'lift', 4, 'letGo', 2, 'lift', 14, 'letGo', 'hoistOn', 22],
    helideck: [3, 'crane', 'sweep', 16, 'posts', 8, 'foamOpen', ['wind', 'left'], 'clear', 5, 'no', 11, 'clear', 17, 5, 'chocksOn', 10, 'out', 16, 'in', 16, 'chocksOff', 10, 'clear', 13],
    manifold: ['farNarrower', 4, 'farWider', 40, 'open3', 'open1', 'open2', 3, 'shut5', 'shut4', 3, 'open7', 'open8', 3, 'shut8', 'shut2', 3],
    crane: ['goFast', ['slew', 1], 6, ['slew', 0], 20, 'goSlow', ['slew', -1], 50, ['boom', 1], 14, ['boom', 1], 2.2, ['boom', 0], 1, ['hoist', -1], 28, 'callIn', 7, 'attach', 'sendAway', 7, ['hoist', 1], 4, ['slew', 1], 63, ['hoist', -1], 8, ['hoist', 1], 8, ['boom', -1], 30, ['hoist', -1], 45],
    jackup: ['goFast', ['tow', -1], 12, 'goSlow', ['tow', -1], 16, ['jack', 1], 42, ['jack', 1], 9, 'fill', 9, 'drain', 6, ['jack', -1], 14, ['jack', 1], 20, ['reach', 1], 39],
    connection: ['closeElevator', 'releaseBrake', 1, ['lever', -1], 25, ['lever', 0], 1, 'openElevator', ['lever', 1], 19.7, ['lever', 0], 1, 'linksOut', 6, ['lever', 1], 1.5, ['lever', 0], 1, ['lever', -1], 1.5, ['lever', 0], 5, 'closeElevator',
      ['lever', 1], 4, ['lever', 0], 1, 'linksIn', 3, ['lever', -2], 3, ['lever', 1], 1.2, ['lever', -1], 3, ['lever', 0], 1, 'wrenchIn', 5, ['lever', 1], 2, ['lever', 0], 'spinIn', 6, 'tighten', 5],
    cabin: ['releaseBrake', 1, ['lever', -1], 15, ['lever', 1], 3, ['lever', 0], 'start', 40, ['lever', -1], 14, ['lever', 2], 20],
  };
  it.each(MODULES.map((m) => [m.id]))('%s: everything on the list can be found', (id) => {
    const t = lesson(id, 'practice');
    for (const x of curious[id]) if (typeof x === 'number') wait(t, x); else ok(t, [x].flat().length > 1 ? x : [x].flat()[0]);
    const v = trainingView(t);
    expect(v.discover.items.filter((x) => !x.found).map((x) => x.id)).toEqual([]);
    expect(v.result).toMatchObject({ passed: true, stars: null });
    expect(v.phase).toBe('run'); // and practice goes on
  });
  it('answers every accepted action with a comment', () => {
    for (const m of MODULES) {
      const rng = seededRng(21), t = lesson(m.id, 'practice');
      for (let k = 0; k < 250; k++) {
        const o = offered(t), a = o[Math.floor(rng() * o.length)], n = t.commentId, r = act(t, a.cmd, a.arg);
        if (r.ok) expect(t.commentId, `${m.id} ${a.cmd}`).toBeGreaterThan(n);
        else expect(trainingView(t).feedback.text.length, `${m.id} ${r.key}`).toBeGreaterThan(10);
        wait(t, rng() * 4);
      }
    }
  });
});

// ------------------------------------------------------------------------------------- assessments
// The players below read only what the screen shows: trainingView().
const solve = {
  'mudPump/onLine'(t) {
    const v = t.view;
    if (v.relief) ok(t, 'resetRelief');
    if (!v.suctionOpen) ok(t, 'openSuction');
    if (!v.dischargeOpen) ok(t, 'openDischarge');
    if (v.bleedOpen) ok(t, 'closeBleed');
    wait(t, 2); ok(t, 'start'); until(t, (x) => x.steady && x.psi > 0); wait(t, 2); handIn(t);
  },
  'mudPump/whatIsWrong'(t) {
    const r = read(t);
    const id = r.suctionKind.value === 'low' ? 'blockedSuction' : r.suctionKind.value === 'jumps' ? 'airInSuction' : 'wornDischargeValve';
    expect(r.flow.value).toBeLessThan(0.93 * r.strokesFlow.value);
    answer(t, id);
    ok(t, 'stop'); until(t, (x) => x.spm === 0);
    ok(t, 'closeDischarge', 'openBleed'); until(t, (x) => x.psi === 0 && x.bleed === 1); ok(t, 'closeSuction'); wait(t, 2);
    const part = { blockedSuction: 'Strainer', airInSuction: 'Joint', wornDischargeValve: 'Valve' }[id];
    ok(t, 'inspect' + part, 'repair' + part, 'openSuction', 'openDischarge', 'closeBleed'); wait(t, 2);
    ok(t, 'start'); until(t, (x) => x.steady); wait(t, 2); handIn(t);
  },
  'circulation/whatChanged'(t) {
    const num = (s) => Number(s.replace(/[^\d.]/g, ''));
    let id = null;
    for (let s = 0; s < 80 && !id; s++) {
      wait(t, 1);
      const r = read(t), d = (k) => (r[k].value - num(r[k].before)) / num(r[k].before);
      if (Math.abs(d('sppPsi')) < 0.15 && Math.abs(d('flowOutGpm')) < 0.12 && Math.abs(d('flowInGpm')) < 0.12) continue;
      wait(t, 9);
      const q = read(t), e = (k) => (q[k].value - num(q[k].before)) / num(q[k].before);
      if (e('flowInGpm') < -0.05) id = 'pumpFault';
      else if (q.pitBbl.trend !== 0 && Math.abs(e('flowOutGpm')) > 0.05) id = e('flowOutGpm') > 0 ? 'influx' : 'losses';
      else id = e('sppPsi') > 0 ? 'restriction' : 'washout';
    }
    answer(t, id);
    if (id === 'influx') ok(t, 'stop');
    ok(t, 'report'); wait(t, 1); handIn(t);
  },
  'tanks/lineUp'(t) {
    const v = t.view;
    if (!v.suctionOpen3) { ok(t, 'openSuction3'); wait(t, 2); }
    for (const n of [1, 2]) if (v['suctionOpen' + n]) ok(t, 'closeSuction' + n);
    for (const k of ['12', '23']) if (!v['eqOpen' + k]) ok(t, 'openEqualizer' + k);
    for (const n of [1, 2, 3]) if (!v['agitator' + n]) ok(t, 'startAgitator' + n);
    until(t, (x) => x.even); wait(t, 10); handIn(t);
  },
  'solids/dirty'(t) {
    const r = read(t), c = Object.fromEntries(trainingView(t).controls.map((x) => [x.id, x.value]));
    answer(t, !c.desander ? 'desanderStands' : r.tip1.value === 'rope' ? 'tipNarrow' : r.tip2.value === 'plugged' ? 'conesPlugged' : 'feedStands');
    if (!c.desander) ok(t, 'desanderOn');
    if (r.tip1.value === 'rope') ok(t, 'desanderWider');
    if (r.tip2.value === 'plugged') { ok(t, 'desilterOff'); wait(t, 4); ok(t, 'desilterClean', 'desilterOn'); }
    if (!c.bowl) ok(t, 'bowlOn');
    if (!t.view.feed) { expect(until(t, (v) => v.bowl >= 0.9)).toBe(true); ok(t, 'feedOn'); }
    expect(until(t, (v) => v.clean && v.calm >= 3, 200)).toBe(true);
    handIn(t);
  },
  'separator/drift'(t) {
    // gauges, levels, meters and the choke, as the screen shows them after a moment
    const c = Object.fromEntries(trainingView(t).controls.map((x) => [x.id, x.value])), r = read(t);
    const id = c.choke === 4 ? 'wellBringsMore' : r.pressure.value > 115 ? 'gasSticks' : r.border.value > 40 ? 'floatSticks' : 'oilSticks';
    answer(t, id);
    ok(t, { wellBringsMore: 'chokeNarrower', gasSticks: ['setGas', 'open'], floatSticks: ['setWater', 'half'], oilSticks: ['setOil', 'half'] }[id]);
    if (id === 'wellBringsMore') ok(t, 'chokeNarrower');
    if (id === 'gasSticks') { until(t, (v) => v.pressure < 1.15); }
    until(t, (v) => v.fine >= 3.5, 200); handIn(t);
  },
  'export/drift'(t) {
    const r = read(t), id = r.stateB.value === 'backwards' ? 'check' : r.inA.value < 75 ? 'strainer' : r.heatA.value > 75 ? 'bearing' : 'meter';
    if (id === 'meter') expect(r.line.value).toBeGreaterThan(97); // the pipeline knows better than the meter
    answer(t, id);
    if (id === 'meter') ok(t, ['setMeter', 'second']);
    if (id === 'check') ok(t, 'narrowerB', 'narrowerB', 'narrowerB');
    if (id === 'strainer' || id === 'bearing') {
      ok(t, 'startB'); until(t, (v) => v.speedB > 0.95);
      for (let k = 0; k < 3; k++) { ok(t, 'widerB'); wait(t, 1); }
      expect(until(t, (v) => v.both, 30)).toBe(true);
      for (let k = 0; k < 3; k++) { ok(t, 'narrowerA'); wait(t, 1); }
      until(t, (v) => v.outAtA === 0); ok(t, 'stopA');
    }
    expect(until(t, (v) => v.fine >= 3.5, 60), id).toBe(true); handIn(t);
  },
  'compressor/drift'(t) {
    const r = read(t), id = r.heat.value >= 75 ? 'bearing' : r.gas.value >= 70 ? 'fan' : r.level.value >= 70 ? 'drain' : 'less';
    if (id === 'less') expect(r.flow.value).toBeLessThan(60);
    expect(r.first.value).toBe({ bearing: 'bearing', fan: 'hot', drain: 'level', less: 'flow' }[id]);
    answer(t, id);
    if (id === 'less') ok(t, 'backMore');
    if (id === 'fan') ok(t, 'fanOn');
    if (id === 'drain') { ok(t, 'openDrain'); until(t, (v) => v.level < 25); ok(t, 'shutDrain'); }
    if (id === 'bearing') { for (let k = 0; k < 3; k++) { ok(t, 'backMore'); wait(t, 1); } wait(t, 2); ok(t, 'shutOutlet'); wait(t, 2); ok(t, 'stop'); expect(until(t, (v) => v.stands, 60)).toBe(true); } else expect(until(t, (v) => v.fine >= 3.5, 60), id).toBe(true);
    handIn(t);
  },
  'wells/drift'(t) {
    const r = read(t), id = r.after.value >= 45 ? 'valve' : r.after.value <= 28 ? 'hole' : r.before.value >= 76 ? 'plug' : 'worn'; // usual: 70 and 34
    if (id === 'worn') { expect(r.before.value).toBeLessThan(66); expect(r.after.value).toBeGreaterThan(34); }
    answer(t, id);
    if (id === 'plug') ok(t, 'injectOn');
    if (id === 'worn') ok(t, 'chokeNarrower');
    if (id === 'valve') { ok(t, 'openTest'); wait(t, 2); ok(t, 'shutMain'); }
    if (id === 'hole') { ok(t, 'shutWing'); wait(t, 2); expect(t.view.flows).toBe(false); } else expect(until(t, (v) => v.fine >= 3.5, 60), id).toBe(true);
    handIn(t);
  },
  'power/drift'(t) {
    const r = read(t), id = r.leak.value > 50 ? 'earth' : r.driveHeat.value > 70 ? 'fan' : r.freq.value < 95 ? 'fuel' : 'cool';
    if (id === 'cool') expect(r.heatA.value).toBeGreaterThan(85);
    answer(t, id);
    if (id === 'earth') ok(t, 'topOff'); else if (id === 'fan') ok(t, 'pumpsDown'); else {
      ok(t, 'startB'); wait(t, 9);
      for (let k = 0; k < 6 && t.view.turns === 'fast'; k++) { ok(t, 'slowerB'); wait(t, 5); }
      expect(until(t, (v) => v.turns === 'right' && v.top12, 60)).toBe(true); ok(t, 'closeB'); wait(t, 3);
      for (let k = 0; k < 6 && t.view.loadA - t.view.loadB > 10; k++) { ok(t, 'fasterB'); wait(t, 2); }
    }
    expect(until(t, (v) => v.fine >= 3.5, 60), id).toBe(true); handIn(t);
  },
  'safety/watch'(t) {
    const r = read(t), burns = r.alarm.value === 'fire', id = burns ? (r.ring.value < 75 ? 'pump' : 'water') : r.pressure.value < 95 ? 'leak' : 'dirt';
    if (id === 'dirt') expect(r.gas2.value).toBeGreaterThan(40);
    answer(t, id); ok(t, 'quiet');
    if (id === 'pump') ok(t, 'startPump');
    if (id === 'water') ok(t, 'openWater');
    if (id === 'leak') ok(t, 'sirenOn', 'stopPlant');
    if (id !== 'dirt') ok(t, 'openVent');
    expect(until(t, (v) => v.fine >= 2.5, 90), id).toBe(true); handIn(t);
  },
  'muster/watch'(t) {
    expect(until(t, (v) => v.gathered, 40)).toBe(true); ok(t, 'count');
    const { tagsCounted: tags, headsCounted: heads, names } = t.view, id = heads > tags ? (tags < names ? 'tag' : 'visitor') : tags < names ? 'person' : 'all';
    answer(t, id); if (id === 'tag') ok(t, 'call', 'count');
    ok(t, ['report', { person: 'missing', visitor: 'extra' }[id] || 'all']); handIn(t);
  },
  'muster/alone'(t) {
    expect(until(t, (v) => v.leave, 20)).toBe(true); for (const [k, c] of [['gripe1', 'freeOne'], ['gripe2', 'freeTwo']]) if (t.view[k]) ok(t, c); if (!t.view.engineOn) ok(t, 'engineOn'); ok(t, 'board'); expect(until(t, (v) => v.aboard, 30)).toBe(true);
    ok(t, 'shutHatch', 'lift'); expect(until(t, (v) => v.afloat, 40)).toBe(true); ok(t, 'openHooks', 'goAhead'); expect(until(t, (v) => v.clear, 60)).toBe(true);
  },
  'helideck/watch'(t) {
    const v = t.view, id = v.crane ? 'crane' : v.loose ? 'thing' : v.post < 1 ? 'crew' : 'none';
    answer(t, id); if (id !== 'none') ok(t, { crane: 'crane', thing: 'sweep', crew: 'posts' }[id]); expect(until(t, (x) => x.deckClear && x.ready, 20)).toBe(true);
    ok(t, ['wind', v.wind], 'redOff', 'clear'); expect(until(t, (x) => x.stands, 20)).toBe(true); handIn(t);
  },
  'helideck/alone'(t) {
    if (t.view.red) ok(t, 'redOff'); expect(until(t, (v) => v.sign, 20)).toBe(true); ok(t, 'chocksOn'); expect(until(t, (v) => v.chocked, 20)).toBe(true); ok(t, 'out'); expect(until(t, (v) => v.allOut, 20)).toBe(true);
    ok(t, 'in'); expect(until(t, (v) => v.allIn, 20)).toBe(true); ok(t, 'chocksOff'); expect(until(t, (v) => v.free, 20)).toBe(true); ok(t, 'clear'); expect(until(t, (v) => v.flights > 0, 20)).toBe(true);
  },
  'manifold/trace'(t) {
    const on = (n) => t.view['open' + n], left = t.view.out, high = t.view.before; // what the wheels and the gauges show
    if (on(7) && on(8)) { answer(t, 'pastChoke'); ok(t, 'shut8'); } else if (!on(6)) { answer(t, 'deadEnd'); ok(t, 'open6'); } else {
      answer(t, high > 0.6 && left > 0 ? 'plugged' : 'washed');
      for (const c of ['open3', 'open1', 'open2']) ok(t, c);
      until(t, (v) => v.settled);
      for (const c of ['shut5', 'shut6']) ok(t, c);
    }
    until(t, (v) => v.settled && v.hold === 'good'); wait(t, 6);
    handIn(t);
  },
  'closing/check'(t) {
    const c = Object.fromEntries(trainingView(t).controls.map((x) => [x.id, x.value]));
    const id = !c.bank ? 'bottlesShut' : !c.electric ? 'pumpsOff' : [c.annular, c.pipeRams].includes(0) ? 'leverMiddle' : 'leaks';
    if (id === 'leaks') { let sinks = false, starts = false; for (let k = 0; k < 60; k++) { const before = t.view.store; wait(t, 0.5); sinks = sinks || t.view.store < before; starts = starts || t.view.runs; } expect(sinks && starts).toBe(true); }
    answer(t, id);
    if (!c.bank) ok(t, 'bankOpen');
    if (!c.electric) ok(t, 'electricAuto', 'airAuto');
    if (c.annular === 0) ok(t, ['setAnnular', -1]);
    if (c.pipeRams === 0) ok(t, ['setPipeRams', -1]);
    if (id !== 'leaks') expect(until(t, (v) => v.ready, 60)).toBe(true);
    handIn(t);
  },
  'hopper/stands'(t) {
    const v = () => t.view, cause = !v().pump ? 'pumpOff' : v().gateStep === 0 ? 'gateShut' : v().pull < 0.1 ? 'blocked' : 'hangs'; // what the lamp, the handle and the gauge show
    answer(t, cause);
    if (cause === 'pumpOff') ok(t, 'pumpOn');
    if (cause === 'gateShut') ok(t, 'gateWider');
    if (cause === 'hangs') ok(t, 'shake');
    if (cause === 'blocked') { ok(t, 'gateNarrower'); expect(until(t, (x) => x.pull > 0.5)).toBe(true); ok(t, 'gateWider'); }
    expect(until(t, (x) => x.empty)).toBe(true);
    handIn(t);
  },
  'hopper/order'(t) {
    ok(t, 'wear', 'pumpOn'); wait(t, 2); ok(t, 'gateWider'); wait(t, 1);
    for (const [cmd, left] of [['pourBarite', 'leftBarite'], ['pourClay', 'leftClay']]) while (t.view[left] > 0) { expect(until(t, (x) => !x.busy && x.cone < 0.25)).toBe(true); ok(t, cmd); wait(t, 0.1); }
    expect(until(t, (x) => x.empty && x.mix === 'even')).toBe(true);
    ok(t, 'sample'); wait(t, 3); ok(t, 'gateNarrower'); wait(t, 2); ok(t, 'pumpOff');
    handIn(t);
  },
  'shaker/runsOff'(t) {
    const r = read(t), c = Object.fromEntries(trainingView(t).controls.map((x) => [x.id, x.value]));
    const id = !c.motor ? 'motorOff' : r.look.value === 'covered' ? 'blinded' : c.tilt === 0 ? 'endTooLow' : 'feedTooHigh';
    answer(t, id);
    if (id === 'motorOff') ok(t, 'motorOn');
    if (id === 'endTooLow') ok(t, 'tiltUp');
    if (id === 'feedTooHigh') ok(t, 'feedDown');
    if (id === 'blinded') { ok(t, 'feedDown', 'feedDown'); until(t, (x) => x.feed === 0); ok(t, 'motorOff'); until(t, (x) => x.amp === 0); ok(t, 'fitFine', 'motorOn', 'feedUp', 'feedUp'); }
    until(t, (x) => !x.over && x.pool > 0.4 && x.calm > 6); handIn(t);
  },
  'hoist/hangOff'(t) {
    if (t.view.lever !== 0) ok(t, ['lever', 0]);
    ok(t, 'stopRotation'); until(t, (x) => x.rpm === 0 && x.block === 'still' && Math.abs(x.v) < 0.001);
    ok(t, 'setSlips'); if (t.view.brake) ok(t, 'releaseBrake'); wait(t, 1);
    ok(t, ['lever', -1]); until(t, (x) => x.load === 0); ok(t, ['lever', 0], 'disconnect', ['lever', 1]); until(t, (x) => x.clear > 0.1); ok(t, ['lever', 0]); until(t, (x) => x.block === 'still'); wait(t, 0.5); ok(t, 'setBrake'); handIn(t);
  },
  'crane/deliver'(t) {
    const go = (cmd, arg, test) => { if (test(t.view)) return; ok(t, [cmd, arg]); until(t, (x) => test(x), 120); if (t.view[cmd + 'Lever']) ok(t, [cmd, 0]); };
    const still = () => until(t, (x) => x.still && x.swing === 'calm', 90);
    const { wanted } = t.view, goal = (place) => (v) => v.place === place && v.still;
    if (t.view.fast) ok(t, 'goSlow');
    if (t.view.load !== wanted) ok(t, ['choose', wanted]);
    const to = (place) => {
      const own = place === 'marks' ? MARKS : LOADS[wanted], line = (k, x) => (v) => Math.abs(v[k] - x) < 1e-6;
      go('slew', Math.sign(own.slew - t.view.slew), line('slew', own.slew));
      go('boom', Math.sign(own.reach - t.view.reach), line('reach', own.reach));
      expect(until(t, goal(place)), place).toBe(true);
    };
    to('load');
    go('hoist', -1, (v) => v.down && v.still);
    ok(t, 'callIn'); until(t, (x) => x.crewHere); ok(t, 'attach', 'sendAway'); until(t, (x) => x.crewAway);
    go('hoist', 1, (v) => v.at === 'hook' && v.overRails); still();
    to('marks'); still();
    go('hoist', -1, (v) => v.at === 'platform' && v.share === 0 && v.still);
    ok(t, 'callIn'); until(t, (x) => x.crewHere); ok(t, 'detach', 'sendAway'); until(t, (x) => x.crewAway);
    go('hoist', 1, (v) => v.overRails); still(); handIn(t);
  },
  'jackup/drill'(t) {
    const go = (cmd, arg, test, field) => { if (test(t.view)) return; ok(t, [cmd, arg]); expect(until(t, (v) => test(v) && v.still, 120), `${cmd} ${arg}`).toBe(true); if (t.view[field]) ok(t, [cmd, 0]); };
    if (t.view.fast) ok(t, 'goSlow');
    const { wanted } = t.view;
    if (t.view.slot !== wanted) ok(t, ['choose', wanted]);
    go('tow', -1, (v) => v.atPlace, 'towLever');
    go('jack', 1, (v) => v.touches, 'jackLever');
    go('jack', 1, (v) => v.low, 'jackLever');
    ok(t, 'fill'); until(t, (v) => v.tested); ok(t, 'drain'); until(t, (v) => v.dry);
    go('jack', 1, (v) => v.atWork, 'jackLever');
    go('reach', 1, (v) => v.along === 0, 'reachLever');
    go('skid', 1, (v) => v.across === 0, 'sideLever');
    ok(t, 'lock'); until(t, (v) => v.bopSet); handIn(t);
  },
  'connection/whole'(t) {
    const block = (arg, test) => { ok(t, ['lever', arg]); expect(until(t, test), 'block ' + arg).toBe(true); ok(t, ['lever', 0]); expect(until(t, (v) => v.block === 'still')).toBe(true); wait(t, 0.5); };
    ok(t, 'stopRotation'); until(t, (v) => v.rpm === 0); ok(t, 'stopPumps'); until(t, (v) => v.dry);
    ok(t, 'releaseBrake'); wait(t, 1); block(-1, (v) => v.limit === 'floor' && v.block === 'still');
    ok(t, 'setSlips'); wait(t, 1.5); block(-1, (v) => v.load === 0); ok(t, 'disconnect');
    block(1, (v) => v.place === 'board'); ok(t, 'linksOut'); until(t, (v) => v.standWord === 'leaned'); ok(t, 'closeElevator'); wait(t, 1);
    block(1, (v) => v.place === 'clear'); ok(t, 'linksIn'); until(t, (v) => v.linksPos === 0); block(-1, (v) => v.stand === 'stabbed');
    ok(t, 'wrenchIn'); until(t, (v) => v.wrenchPos === 1); ok(t, 'spinIn'); until(t, (v) => v.joint === 'spun'); ok(t, 'tighten'); until(t, (v) => v.joint === 'tight'); ok(t, 'wrenchOut'); until(t, (v) => v.wrenchPos === 0);
    ok(t, 'connect'); block(1, (v) => v.load >= 0.98); ok(t, 'pullSlips'); wait(t, 1.5);
    ok(t, 'openElevator', 'startPumps'); wait(t, 2); ok(t, 'startRotation'); until(t, (v) => v.atRpm); handIn(t);
  },
  'bop/whatCloses'(t) {
    while (t.phase === 'run') {
      for (const id of fitting({ hole: read(t).hole.value, outOfService: trainingView(t).scene.effects.outOfService })) answer(t, id);
      handIn(t); expect(trainingView(t).verdict.right).toBe(true); wait(t, 4); advance(t);
    }
  },
};

describe('assess', () => {
  it.each(allLessons('assess'))('%s / %s can be solved with three stars for 200 seeds', (id, l) => {
    const truths = new Set();
    for (const seed of SEEDS) {
      const t = lesson(id, l, seed);
      expect(trainingView(t)).toMatchObject({ result: null, help: null, comments: [], hint: { level: 0 } });
      solve[id + '/' + l](t);
      expect(t.result, id + ' ' + seed + ' ' + JSON.stringify(t.result && t.result.criteria.filter((c) => !c.ok))).toMatchObject({ passed: true, stars: 3 });
      truths.add(t.truth || (t.rounds ? t.rounds.map((r) => r.id).join() : JSON.stringify(t.start)));
    }
    expect(truths.size).toBeGreaterThan(2); // the seeds really differ
  });
  it.each(allLessons('assess'))('%s / %s cannot be passed by clicking everything', (id, l) => {
    const m = moduleById(id), q = m.lessons.find((x) => x.id === l).question;
    for (const seed of SEEDS) {
      const t = lesson(id, l, seed), rng = seededRng(seed);
      // every control in turn, twice, with a pause that depends on the seed; then the first options and hand in
      for (let round = 0; round < 2; round++) for (const c of trainingView(t).controls) for (const a of trainingView(t).controls.find((x) => x.id === c.id).actions) { act(t, a.cmd, a.arg); wait(t, 0.5 + rng() * 2.5); }
      if (t.rounds) while (t.phase === 'run') { for (const o of q.options) answer(t, o); handIn(t); advance(t); }
      else { if (q) for (const o of q.options) answer(t, o); wait(t, 10); handIn(t); }
      expect(t.phase, 'seed ' + seed).toBe('done');
      expect(t.result.passed, `${id} seed ${seed}`).toBe(false);
      expect(t.result.stars).toBe(0);
      expect(trainingView(t).result.repeat.length).toBeGreaterThan(0);
    }
  });
  it('is passed by a random player only by rare luck', () => {
    let passed = 0, runs = 0;
    for (const [id, l] of allLessons('assess')) for (let seed = 1; seed <= 25; seed++) {
      const t = lesson(id, l, seed), rng = seededRng(seed * 977), any = (list) => list[Math.floor(rng() * list.length)], q = t.def.lesson.question;
      for (let k = 0; k < 20; k++) { const o = offered(t); if (o.length) { const a = any(o); act(t, a.cmd, a.arg); } wait(t, rng() * 4); }
      if (t.rounds) while (t.phase === 'run') { for (const o of q.options) if (rng() < 0.5) answer(t, o); handIn(t); advance(t); }
      else { if (q) answer(t, any(q.options)); wait(t, 5); handIn(t); }
      runs++; if (t.result.passed) passed++;
    }
    expect(passed / runs).toBeLessThan(0.04);
  });
  it('counts only the first answer, and only then asks for the repair', () => {
    const t = lesson('mudPump', 'whatIsWrong', 4);
    expect(handIn(t)).toMatchObject({ ok: false, key: 'nameFirst' });
    expect(trainingView(t).can.handIn).toBe(false);
    const wrong = t.def.lesson.question.options.find((o) => o !== t.truth);
    expect(answer(t, wrong).ok).toBe(true);
    expect(answer(t, t.truth)).toMatchObject({ ok: false, key: 'answered' });
    const v = trainingView(t);
    expect(v.question).toMatchObject({ open: false });
    expect(v.verdict.right).toBe(false);
    expect(v.verdict.text).toBe(tr(`ops.mudPump.faults.${t.truth}.explain`));
    expect(v.task).toBe(tr('ops.mudPump.lessons.whatIsWrong.after'));
    handIn(t);
    expect(act(t, 'stop')).toMatchObject({ ok: false, key: 'finished' });
    const r = trainingView(t).result;
    expect(r).toMatchObject({ passed: false, stars: 0 });
    expect(r.criteria.find((c) => c.id === 'cause')).toMatchObject({ ok: false, must: true });
    expect(r.repeat.map((x) => x.lesson)).toContain('practice');
  });
  it('does not accept a guess before anything has changed', () => {
    for (let seed = 1; seed <= 10; seed++) {
      const t = lesson('circulation', 'whatChanged', seed);
      answer(t, t.truth); act(t, 'stop'); act(t, 'report'); handIn(t);
      expect(t.result.passed).toBe(false);
      expect(t.result.criteria.filter((c) => !c.ok).map((c) => c.id)).toEqual(['waited']);
    }
  });
  it('does not accept a cure that gives up the work, and no attempt to open a pump under pressure', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const s = lesson('shaker', 'runsOff', seed);
      answer(s, s.truth);
      while (s.view.feedStep > 0) act(s, 'feedDown');
      wait(s, 20); handIn(s);
      expect(s.result.criteria.find((c) => c.id === 'stillWorks').ok).toBe(false);
      const p = lesson('mudPump', 'whatIsWrong', seed);
      act(p, 'inspectValve');
      solve['mudPump/whatIsWrong'](p);
      expect(p.result).toMatchObject({ passed: false, stars: 0 });
    }
  });
  it('fails whoever tries to open the pump while it is still connected to the standpipe, on every seed', () => {
    for (const seed of SEEDS) {
      const t = lesson('mudPump', 'whatIsWrong', seed);
      answer(t, t.truth);
      ok(t, 'stop'); until(t, (x) => x.spm === 0);
      ok(t, 'openBleed'); until(t, (x) => x.psi === 0 && x.bleed === 1); ok(t, 'closeSuction'); wait(t, 2);
      const part = { blockedSuction: 'Strainer', airInSuction: 'Joint', wornDischargeValve: 'Valve' }[t.truth];
      expect(act(t, 'inspect' + part)).toMatchObject({ ok: false, key: 'closeDischargeFirst' });
      expect(trainingView(t).feedback.text).toBe(tr('ops.mudPump.reject.closeDischargeFirst'));
      ok(t, 'closeDischarge'); wait(t, 2); // put right afterwards and repaired: too late for this try
      ok(t, 'inspect' + part, 'repair' + part, 'openSuction', 'openDischarge', 'closeBleed'); wait(t, 2); ok(t, 'start'); until(t, (x) => x.steady); wait(t, 2); handIn(t);
      expect(t.result.passed, 'seed ' + seed).toBe(false);
      expect(t.result.criteria.filter((c) => c.must && !c.ok).map((c) => c.id)).toEqual(['safeOpening']);
      expect(t.result.repeat).toContain('stopBleed');
    }
  });
  it('leaves the pump ready to be opened at the end of the guided stop', () => {
    const t = lesson('mudPump', 'stopBleed');
    expect(followHelp(t)).toBe(true);
    expect(t.view).toMatchObject({ dischargeOpen: false, suctionOpen: false, bleedOpen: true, psi: 0, spm: 0 });
    const m = t.machine; // the conditions of the lesson are those of the machine
    expect(m.def.commands.inspectValve.when(m.s)).toBe(null);
    ok(t, 'closeBleed'); wait(t, 3); ok(t, 'openDischarge'); wait(t, 3); // what the closing text warns of
    expect(trainingView(t).comments.map((c) => c.key)).toContain('pressureBack');
  });
  it('hides the cause: the first screen is the same for every fault that has not shown yet', () => {
    const first = (seed) => { const v = trainingView(lesson('circulation', 'whatChanged', seed)); return JSON.stringify([v.readouts, v.scene, v.machine]); };
    const by = {};
    for (const seed of SEEDS) { const t = lesson('circulation', 'whatChanged', seed); const k = t.start.targetSpm; (by[k] = by[k] || new Set()).add(first(seed)); }
    for (const set of Object.values(by)) expect(set.size).toBe(1);
  });
});

describe('faults on the instruments', () => {
  // every pair differs clearly in at least one readout, at every rate of the control that is used
  const signature = (t) => { const out = {}; for (let k = 0; k < 40; k++) { tickTraining(t); for (const r of trainingView(t).readouts) { const o = out[r.id] = out[r.id] || { min: Infinity, max: -Infinity, words: new Set(), max0: 0 }; if (r.kind === 'number') { o.min = Math.min(o.min, r.value); o.max = Math.max(o.max, r.value); } else o.words.add(r.value); } } return out; };
  const differ = (a, b) => Object.keys(a).filter((k) => (a[k].words.size ? [...a[k].words].join() !== [...b[k].words].join() : a[k].min > 1.12 * b[k].max || b[k].min > 1.12 * a[k].max));
  it('separates the faults of the pump', () => {
    const at = (condition) => { const t = lesson('mudPump', 'practice'); act(t, 'setCondition', condition); ok(t, 'openSuction', 'openDischarge', 'closeBleed', 'rateUp', 'rateUp', 'rateUp'); wait(t, 2); ok(t, 'start'); wait(t, 12); return signature(t); };
    const all = Object.fromEntries(['healthy', 'wornDischargeValve', 'blockedSuction', 'airInSuction'].map((c) => [c, at(c)]));
    for (const a of Object.keys(all)) for (const b of Object.keys(all)) if (a !== b) expect(differ(all[a], all[b]).length, a + ' ' + b).toBeGreaterThan(a === 'healthy' || b === 'healthy' ? 1 : 2);
  });
  it('separates the anomalies of the loop', () => {
    const at = (x) => { const t = lesson('circulation', 'practice'); ok(t, 'start'); wait(t, 25); if (x !== 'none') ok(t, ['setAnomaly', x]); wait(t, 40); const v = trainingView(t); return { ...signature(t), trend: { words: new Set([String(v.readouts.find((r) => r.id === 'pitBbl').trend)]) } }; };
    const all = Object.fromEntries(['none', 'losses', 'influx', 'washout', 'restriction', 'pumpFault'].map((c) => [c, at(c)]));
    for (const a of Object.keys(all)) for (const b of Object.keys(all)) if (a !== b) expect(differ(all[a], all[b]).length, a + ' ' + b).toBeGreaterThan(0);
  });
});

describe('training in general', () => {
  it('is deterministic for a seed and holds ids only', () => {
    for (const [id, l] of [['mudPump', 'whatIsWrong'], ['tanks', 'lineUp'], ['bop', 'whatCloses']]) {
      const go = () => { const t = lesson(id, l, 17); solve[id + '/' + l](t); return JSON.stringify(t); };
      const a = go();
      setLang('ru', { persist: false });
      expect(go()).toBe(a); // the language is not part of the state
      expect(a).not.toMatch(/[А-Яа-яЁё]/);
      setLang('en', { persist: false });
    }
  });
  it('changes all texts with the language in the middle of a lesson', () => {
    const t = lesson('mudPump', 'bringOnLine');
    act(t, 'start'); wait(t, 6);
    const texts = () => { const v = trainingView(t); return [v.title, v.intro, v.note, v.modeName, v.step.title, v.step.text, v.help, v.feedback.text, v.say.text, ...v.comments.map((c) => c.text), ...v.controls.flatMap((c) => [c.name, ...c.actions.map((a) => a.label)]), ...v.readouts.map((r) => r.name)]; };
    for (const x of texts()) expect(x).toMatch(/^[^А-Яа-яЁё]+$/);
    setLang('ru', { persist: false });
    for (const x of texts()) expect(x).toMatch(/[А-Яа-яЁё]/);
  });
  it('refuses what does not belong to the lesson', () => {
    const t = lesson('mudPump', 'bringOnLine');
    expect(act(t, 'setCondition', 'airInSuction')).toMatchObject({ ok: false, key: 'notHere' });
    expect(act(t, 'nonsense')).toMatchObject({ ok: false, key: 'notHere' });
    expect(advance(t)).toMatchObject({ ok: false, key: 'doIt' });
    expect(answer(t, 'x')).toMatchObject({ ok: false, key: 'notHere' });
    expect(handIn(t)).toMatchObject({ ok: false, key: 'notHere' });
    expect(() => lesson('mudPump', 'nope')).toThrow(/nope/);
  });
});

describe('progress', () => {
  const box = (start = {}) => ({ data: start, getItem(k) { return this.data[k] ?? null; }, setItem(k, v) { this.data[k] = v; } });
  it('keeps the best result and counts the tries', () => {
    const s = box(), p = createProgress(s);
    expect(p.get('mudPump', 'onLine')).toEqual({ done: false, stars: 0, tries: 0 });
    p.record('mudPump', 'onLine', { passed: true, stars: 2 });
    p.record('mudPump', 'onLine', { passed: false, stars: 0 });
    p.record('mudPump', 'works', { passed: true, stars: null });
    p.record('mudPump', 'practice', null);
    const again = createProgress(s);
    expect(again.get('mudPump', 'onLine')).toEqual({ done: true, stars: 2, tries: 2 });
    expect(again.get('mudPump', 'works')).toEqual({ done: true, stars: 0, tries: 1 });
    expect(again.get('mudPump', 'practice')).toEqual({ done: false, stars: 0, tries: 1 });
    expect(again.summary(moduleById('mudPump'))).toEqual({ done: 2, count: moduleById('mudPump').lessons.length, stars: 2 });
    again.clear();
    expect(createProgress(s).get('mudPump', 'onLine').tries).toBe(0);
  });
  it('works without storage and with damaged data', () => {
    const broken = { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); } };
    for (const s of [null, broken, box({ [PROGRESS_KEY]: '{oops' }), box({ [PROGRESS_KEY]: '{"version":99,"lessons":{"a/b":{"stars":3}}}' })]) {
      const p = createProgress(s);
      expect(p.get('a', 'b')).toEqual({ done: false, stars: 0, tries: 0 });
      expect(p.record('a', 'b', { passed: true, stars: 3 })).toEqual({ done: true, stars: 3, tries: 1 });
    }
    expect(createProgress(box({ [PROGRESS_KEY]: '{"version":1,"lessons":{"a/b":{"stars":99,"done":"yes","tries":-4},"c/d":null}}' })).get('a', 'b')).toEqual({ done: false, stars: 3, tries: 0 });
  });
});

describe('the smoke test on the Android emulator', () => {
  it('expects as many machines and lessons as there are', () => { // it runs on GitHub only, long after a machine was added
    const java = readFileSync(new URL('../android/app/src/androidTest/java/io/github/upstreamsim/prototype/AppSmokeTest.java', import.meta.url), 'utf8');
    const waits = (what) => Number(new RegExp(`querySelectorAll\\('\\[${what}\\]'\\)\\.length", (\\d+),`).exec(java)[1]);
    expect(waits('data-module')).toBe(modulesOf('onshore').length);
    expect(Number(/"machines not listed[^,]*, (\d+)L/.exec(java)[1])).toBe(modulesOf('onshore').length);
    expect(waits('data-lesson')).toBe(moduleById('mudPump').lessons.length);
  });
});
