import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { safety, SAFETY, NEAR, away, BURNING } from '../src/ops/modules/safety.js';
import { exporting } from '../src/ops/modules/export.js';
import { separator } from '../src/ops/modules/separator.js';
import { compressor } from '../src/ops/modules/compressor.js';
import { wells } from '../src/ops/modules/wells.js';
import { createMachine, dispatch, tick, viewOf } from '../src/ops/machine.js';
import { seededRng } from '../src/learn/rng.js';
import { safetyOf } from '../src/ui/safetySide.js';
import { LEAK, MODELS, PART_AT, POOL, VIEWS } from '../src/scene/offshore/safetyLesson.js';
import { PLACES, alarmsOf } from '../src/scene/offshore/wallScreens.js';
import { SAFETY_PARTS } from '../src/scene/opsBinding.js';
import { ON_PLATFORM } from '../src/scene/equipment.js';
import { has, setLang } from '../src/i18n/i18n.js';
import { readGlb } from './glb.js';

// Alarm, shutdown and fire water at the export pumps (ROADMAP 1h.7f). ILLUSTRATIVE (Class C): shares of a scale, no engineering values.
const make = (state = {}) => { const m = createMachine(safety.machine); Object.assign(m.s, state); return m; };
const run = (m, seconds, each) => { for (let k = 0; k < Math.round(seconds * 10); k++) { tick(m); if (each) each(viewOf(m)); } return m; };
const v = (m) => viewOf(m), give = (m, cmd) => expect(dispatch(m, cmd), cmd).toMatchObject({ ok: true }), no = (m, cmd, key) => expect(dispatch(m, cmd), cmd).toMatchObject({ ok: false, key });

describe('alarm and fire water', () => {
  it('stays quiet when nothing happens', () => {
    const a = v(run(make(), 120));
    expect(a).toMatchObject({ votes: 0, buzzer: false, siren: false, plantOn: true, waterOpen: false, pumpOn: false, alarm: 'none', plant: 'works', pump: 'waits' }); expect(a.pressurePercent).toBe(100); expect(a.ringPercent).toBe(100);
  });
  it('believes two detectors and only warns with one', () => {
    const one = v(run(make({ hole: 0.8, shares: away(1) }), 40)); expect(one).toMatchObject({ votesGas: 1, buzzer: true, siren: false, plantOn: true, alarm: 'one' });
    const two = v(run(make({ hole: 1, shares: NEAR }), 12)); expect(two).toMatchObject({ believed: true, siren: true, plantOn: false }); expect(two.waterOpen).toBe(false); // water only when flames are seen
  });
  it('opens the water by itself when flames are seen, and the pump follows the pressure', () => {
    const m = make({ ...BURNING }), low = []; run(m, 12, (x) => low.push(x.ringPercent));
    expect(v(m)).toMatchObject({ waterOpen: true, waterAuto: true, pumpOn: true, pumpAuto: true, siren: true, plantOn: false }); expect(Math.min(...low)).toBeLessThan(100 * SAFETY.low); expect(v(m).ringPercent).toBeGreaterThan(80);
  });
  it('without its pump the ring stays low, until somebody starts it', () => {
    const m = run(make({ ...BURNING, fault: 'pump' }), 20); expect(v(m)).toMatchObject({ pumpOn: false, ringLow: true }); give(m, 'startPump'); run(m, 8); expect(v(m)).toMatchObject({ pumpOn: true, ringLow: false });
  });
  it('burns as long as oil comes, water or not, and dies when the pipes are empty', () => {
    const fed = make({ ...BURNING }); run(fed, 60); expect(v(fed).burning).toBe(true); expect(v(fed).relieved).toBe(false);
    give(fed, 'openVent'); run(fed, 60); expect(v(fed)).toMatchObject({ burning: false, relieved: true, votes: 0 });
  });
  it('sends to the flare what was left in the pipes, and then the flame is as small as before', () => {
    const flare = (m) => safety.scene(v(m)).effects.flare, m = make(), high = []; expect(flare(m)).toBe(0);
    give(m, 'stopPlant'); give(m, 'openVent'); run(m, 40, () => high.push(flare(m))); expect(Math.max(...high)).toBeGreaterThan(0.3); expect(flare(m)).toBeLessThan(0.12);
  });
  it('is less hot beside the fire with water than without', () => {
    const dry = v(run(make({ ...BURNING, fault: 'water' }), 25)), wet = v(run(make({ ...BURNING }), 25)); expect(dry.waterOpen).toBe(false); expect(dry.heat).toBeGreaterThan(wet.heat + 15);
  });
  it('refuses what would be wrong and says why', () => {
    const m = run(make({ ...BURNING }), 10); no(m, 'shutWater', 'stillBurns'); no(m, 'stopPump', 'waterFlows'); no(m, 'sirenOff', 'stillDanger'); no(m, 'reset', 'stillAlarmed');
    no(make(), 'openVent', 'plantRuns'); no(make(), 'quiet', 'nothingRings');
  });
  it('keeps every number in its range for random hands, and never tells the cause', () => {
    const names = Object.keys(safety.machine.commands);
    for (let seed = 1; seed <= 40; seed++) {
      const rng = seededRng(seed * 31), m = make(seed % 4 === 0 ? { plan: 'rounds' } : seed % 4 === 1 ? { ...BURNING, fault: ['pump', 'water', null][seed % 3] } : seed % 4 === 2 ? { fault: 'dirt' } : { plan: 'fire' });
      for (let k = 0; k < 60; k++) {
        dispatch(m, names[Math.floor(rng() * names.length)]); run(m, rng() * 6);
        const x = v(m), { moves, effects } = safety.scene(x);
        for (const [n, y] of [...Object.entries(moves), ...Object.entries(effects)]) expect(y >= 0 && y <= 1.0001, `${n} ${y}`).toBe(true);
        expect(JSON.stringify(x)).not.toMatch(/fault|dirt|plan"/);
      }
    }
  });
});

describe('alarm and fire water on the screen', () => {
  const info = Object.fromEntries(MODELS.map((m) => [m, JSON.parse(readFileSync(new URL(`../public/assets3d/equipment/${m}.json`, import.meta.url), 'utf8'))]));
  it('has a place in the models for every part of the exercise, and a camera', () => {
    expect(ON_PLATFORM).toEqual(expect.arrayContaining(MODELS)); expect(SAFETY_PARTS).toEqual(safety.parts); expect(Object.keys(PART_AT).sort()).toEqual([...safety.parts].sort()); expect(Object.keys(VIEWS).sort()).toEqual([...safety.parts].sort());
    for (const [part, at] of Object.entries(PART_AT)) if (typeof at === 'string') { const [m, a] = at.split(':'); expect(Object.keys(info[m].anchors), part).toContain(a); }
  });
  it('moves only what the models have', () => {
    const moves = Object.keys(safety.scene(v(make())).moves), known = new Set(MODELS.flatMap((m) => Object.keys(info[m].moves)));
    for (const n of moves) if (n !== 'plant') expect(known.has(n), n).toBe(true);
    for (const n of Object.keys(info.safety_panel.moves).filter((x) => info.safety_panel.moves[x].kind !== 'slide')) expect(moves, n).toContain(n); // no lamp and no needle there without a meaning
  });
  it('burns where the oil runs out, under the nozzles', () => {
    expect(Math.hypot(LEAK[0] - POOL[0], LEAK[2] - POOL[2])).toBeLessThan(1.5); expect(info.deluge.flow.nozzles.some(([x, y, z]) => Math.hypot(x - POOL[0], z - POOL[2]) < 2.2 && y > 4)).toBe(true);
  });
  it('draws the way of the oil and of the water', () => {
    const at = (m) => safetyOf(safety.scene(v(m))); let m = make(); expect(at(m)).toMatchObject({ runs: true, siren: false, leak: false, water: false, fire: 0, spray: 0, relief: false, low: false });
    m = run(make({ hole: 1, shares: NEAR }), 6); expect(at(m).leak).toBe(true); expect(at(m).cloud).toBeGreaterThan(0.2);
    m = run(make({ ...BURNING }), 14); expect(at(m)).toMatchObject({ runs: false, siren: true, water: true, pump: true, low: false }); expect(at(m).spray).toBeGreaterThan(0.6); expect(at(m).flame[0]).toBe(true);
    give(m, 'openVent'); run(m, 2); expect(at(m)).toMatchObject({ relief: true, flare: true }); run(m, 40); expect(at(m).flare).toBe(false); // nothing left to burn there
  });
});

describe('screens of the control room', () => {
  const scenes = (a = safety.machine.initial, p = exporting.machine.initial, s = separator.machine.initial, c = compressor.machine.initial, w = wells.machine.initial) => ({ wells: wells.scene(wells.machine.view(w)), gas: compressor.scene(compressor.machine.view(c)), alarm: safety.scene(safety.machine.view(a)), pumps: exporting.scene(exporting.machine.view(p)), plant: separator.scene(separator.machine.view(s)) });
  const keys = (x) => alarmsOf(x).map((q) => q.key);
  it('have nothing to report while everything works', () => { expect(keys(scenes())).toEqual([]); });
  it('name what has to be looked at, the most serious first', () => {
    const m = run(make({ ...BURNING, fault: 'pump' }), 15), list = keys(scenes(m.s)); expect(list[0]).toBe('flame'); for (const k of ['siren', 'stopped', 'ringLow', 'water']) expect(list).toContain(k); expect(list).not.toContain('firePump');
    const now = scenes(); now.pumps = { ...now.pumps, moves: { ...now.pumps.moves, lamp_tripA: 1, lamp_differ: 1 } }; expect(keys(now)).toEqual(['pumpTrip', 'metersDiffer']);
    const gas = (moves) => { const x = scenes(); x.gas = { ...x.gas, moves: { ...x.gas.moves, ...moves } }; return keys(x); };
    const well = (moves) => { const x = scenes(); x.wells = { ...x.wells, moves: { ...x.wells.moves, ...moves } }; return keys(x); };
    expect(well({ lamp_cold: 1 })).toEqual(['wellWarn']); expect(well({ lamp_high: 1, lamp_reset: 1 })).toEqual(['wellTrip']);
    expect(gas({ lamp_hot: 1 })).toEqual(['compressorWarn']); expect(gas({ lamp_hot: 1, lamp_reset: 1 })).toEqual(['compressorTrip']);
  });
  it('have words in both languages for all of it', () => {
    const src = readFileSync(new URL('../src/scene/offshore/wallScreens.js', import.meta.url), 'utf8'), used = [...src.matchAll(/T\('(\w+)'\)/g)].map((x) => x[1]);
    for (const l of ['en', 'ru']) { setLang(l); for (const k of [...used, 'flame', 'gas', 'siren', 'stopped', 'ringLow', 'separatorStop', 'separatorPressure', 'separatorLevel', 'pumpTrip', 'pumpWarn', 'compressorTrip', 'compressorWarn', 'wellTrip', 'wellWarn', 'metersDiffer', 'kept', 'water', 'firePump', 'relief', 'pumpsStopped', 'first', 'second', 'lastMinute']) expect(has('scene.room.' + k), l + ' ' + k).toBe(true); }
    setLang('en');
  });
  it('lie on the dark screens of the room, not in the air and not behind them', () => {
    const { nodes, rows } = readGlb('offshore/platform_main.glb'), dark = [];
    for (const n of nodes) { const pts = n.points(); for (const t of rows(n.prim.indices).map((r) => pts[r[0]]).reduce((o, p, i) => { if (i % 3 === 0) o.push([]); o[o.length - 1].push(p); return o; }, [])) { const c = [0, 1, 2].map((k) => (t[0][k] + t[1][k] + t[2][k]) / 3); if (c[0] > 8 && c[0] < 13.4 && c[1] > 7.6 && c[1] < 9.8 && c[2] > -13 && c[2] < -5) dark.push(t); } }
    /** Distance from a point in a direction to the first surface of the room. */
    const hit = (o, axis, sign) => { let best = Infinity; for (const t of dark) { const [a, b] = [0, 1, 2].filter((k) => k !== axis), d = (t[0][axis] - o[axis]) * sign; if (Math.max(Math.abs(t[1][axis] - t[0][axis]), Math.abs(t[2][axis] - t[0][axis])) > 1e-3 || d < -0.05) continue;
      const s = (p, q) => (q[a] - p[a]) * (o[b] - p[b]) - (q[b] - p[b]) * (o[a] - p[a]), w = [s(t[0], t[1]), s(t[1], t[2]), s(t[2], t[0])]; if (w.every((x) => x >= 0) || w.every((x) => x <= 0)) best = Math.min(best, d); } return best; };
    for (const { x, y, z } of PLACES.wall) for (const q of z) for (const h of y) { const d = hit([x, h + (h === y[0] ? 0.02 : -0.02), q + (q === z[0] ? 0.02 : -0.02)], 0, 1); expect(d, `wall ${q} ${h}`).toBeGreaterThan(0); expect(d, `wall ${q} ${h}`).toBeLessThan(0.03); }
    for (const { x, y, z } of PLACES.desks) for (const q of x) for (const h of y) { const d = hit([q + (q === x[0] ? 0.02 : -0.02), h + (h === y[0] ? 0.02 : -0.02), z], 2, -1); expect(d, `desk ${q} ${h} ${z}`).toBeGreaterThan(0); expect(d, `desk ${q} ${h} ${z}`).toBeLessThan(0.03); }
  });
});
