import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { MODULES } from '../src/ops/index.js';
import { createTraining, tickTraining, trainingView, act } from '../src/ops/training.js';
import { OPS_VIEWS, FLOWS, blockHeight, blockY, partOf, BLOCK_LOW, BLOCK_HIGH, CRANE_PARTS, JACKUP_PARTS, SEPARATOR_PARTS, EXPORT_PARTS, COMPRESSOR_PARTS, WELL_PARTS, SAFETY_PARTS, MUSTER_PARTS, HELIDECK_PARTS } from '../src/scene/opsBinding.js';
import { EQUIPMENT } from '../src/scene/equipment.js';
import { controlForPart, labelParts, loopSnapshot, placeTexts, readoutsFor, shiftBelow } from '../src/app/training.js';
import { DESK } from '../src/scene/console.js';

const info = Object.fromEntries(EQUIPMENT.map((id) => [id, JSON.parse(readFileSync(new URL(`../public/assets3d/equipment/${id}.json`, import.meta.url), 'utf8'))]));
const layout = JSON.parse(readFileSync(new URL('../public/assets3d/models/rig_layout.json', import.meta.url), 'utf8'));

describe('lessons on the machines: binding', () => {
  it('knows a view for every module and only models that exist', () => {
    expect(Object.keys(OPS_VIEWS).sort()).toEqual(MODULES.map((m) => m.id).sort());
    for (const v of Object.values(OPS_VIEWS)) for (const m of v.models) expect(EQUIPMENT).toContain(m);
  });
  it('puts every anchor on a model or at a finite place', () => {
    for (const [id, v] of Object.entries(OPS_VIEWS)) {
      for (const part of Object.keys(v.parts)) {
        const p = partOf(id, part);
        if (!p || !p.at) continue;
        if (Array.isArray(p.at)) { expect(p.at.every(Number.isFinite), id + ' ' + part).toBe(true); continue; }
        const [model, name] = p.at.split(':');
        if (model === 'crane') { expect(CRANE_PARTS, part).toContain(name); continue; } // src/scene/offshore/craneLesson.js knows its place
        if (model === 'separator') { expect(SEPARATOR_PARTS, part).toContain(name); continue; } // src/scene/offshore/separatorLesson.js
        if (model === 'export') { expect(EXPORT_PARTS, part).toContain(name); continue; } // src/scene/offshore/exportLesson.js
        if (model === 'wells') { expect(WELL_PARTS, part).toContain(name); continue; } // src/scene/offshore/wellLesson.js
        if (model === 'compressor') { expect(COMPRESSOR_PARTS, part).toContain(name); continue; } // src/scene/offshore/compressorLesson.js
        if (model === 'safety') { expect(SAFETY_PARTS, part).toContain(name); continue; } // src/scene/offshore/safetyLesson.js
        if (model === 'muster') { expect(MUSTER_PARTS, part).toContain(name); continue; } // src/scene/offshore/musterLesson.js
        if (model === 'helideck') { expect(HELIDECK_PARTS, part).toContain(name); continue; } // src/scene/offshore/deckLesson.js
        if (model === 'jackup') { expect(JACKUP_PARTS, part).toContain(name); continue; } // src/scene/offshore/jackupLesson.js
        if (model === 'desk') { expect(Object.keys(DESK), part).toContain(name); continue; }
        for (const n of name.includes('*') ? ['a', 'b'].map((k) => name.replace('*', k)) : [name]) expect(Object.keys(info[model].anchors), id + ' ' + part).toContain(n);
      }
      for (const part of Object.values(v.parts)) if (part && part.view && part.view.model) expect(EQUIPMENT).toContain(part.view.model);
    }
  });
  it('names only parts of the module, and every part that can be operated has a place', () => {
    for (const m of MODULES) {
      for (const part of Object.keys(OPS_VIEWS[m.id].parts)) expect(m.parts, m.id).toContain(part);
      const inRoom = OPS_VIEWS[m.id].room; // in the cabin only what stands in it or behind its window
      for (const l of m.lessons) for (const c of trainingView(createTraining(m, l.id, { seed: 2 })).controls) if (c.part && !inRoom) expect(partOf(m.id, c.part), `${m.id} ${c.part}`).toBeTruthy();
    }
  });
  it('drives moves that the models have', () => {
    const src = readFileSync(new URL('../src/scene/opsView.js', import.meta.url), 'utf8');
    for (const n of ['suction_valve', 'discharge_valve', 'bleed_valve', 'relief_reset', 'needle', 'sheave', 'rod1', 'rod2', 'rod3']) { expect(info.mud_pump.moves[n], n).toBeTruthy(); }
    for (const n of ['agitator1', 'agitator2a', 'agitator2b', 'agitator3a', 'agitator3b', 'level1', 'level2', 'level3', 'equalizer12', 'equalizer23', 'tank1_suction', 'tank2_suction', 'tank3_suction']) { expect(info.tank_fittings.moves[n], n).toBeTruthy(); }
    for (const n of ['ram_pipe_l', 'ram_pipe_r', 'ram_blind_l', 'ram_blind_r', 'pipe']) expect(info.bop_cut.moves[n], n).toBeTruthy();
    for (const n of info.bop_cut.groups.annular) expect(info.bop_cut.moves[n], n).toBeTruthy();
    // pipe handling (1h.7a): every name that the picture turns or shifts exists in its model
    const handling = src.slice(src.indexOf('function pipeHandling'), src.indexOf('Two engines with their local gauges')), used = { top: 'top_drive', floor: 'drill_floor', box: 'pipe_panel' };
    for (const [short, model] of Object.entries(used)) {
      const names = [...handling.matchAll(new RegExp(`(?:part|put|move)\\(${short}, '([a-z_]+)'( \\+ k)?`, 'g'))];
      expect(names.length, model).toBeGreaterThan(0);
      for (const [, name, many] of names) for (const n of many ? [1, 2, 3].map((k) => name + k) : [name]) expect(info[model].moves[n], `${model} ${n}`).toBeTruthy();
    }
    for (const n of ['links', 'elevator', 'roughneck', 'lamp_there', 'lamp_tight', 'lamp_stand', 'spin', 'tighten']) expect(info.pipe_panel.moves[n], n).toBeTruthy();
    for (const n of ['slip1', 'slip2', 'slip3']) expect(info.drill_floor.moves[n], n).toBeTruthy();
    // the panels at the tanks and at the shaker (1h.7b2): their gauges, lamps and knobs, in a lesson and outside
    const drive = readFileSync(new URL('../src/scene/machineDrive.js', import.meta.url), 'utf8');
    for (const [model, block] of [['pit_panel', src.slice(src.indexOf("place('pit_panel')"), src.indexOf("place('pit_panel')") + 700)], ['shaker_panel', src.slice(src.indexOf("const box = place('shaker_panel')"), src.indexOf('takeScreen(box, fx, dt);'))]]) {
      const at = drive.indexOf(`case '${model}'`), outside = drive.slice(at, drive.indexOf('break;', at));
      const names = [...block.matchAll(/part\(box, '([a-z_]+)'( \+ n)?/g), ...outside.matchAll(/put\('([a-z_]+)'( \+ n)?/g)];
      expect(names.length, model).toBeGreaterThan(8);
      for (const [, name, many] of names) for (const n of many ? [1, 2, 3].map((k) => name + k) : [name]) expect(info[model].moves[n], `${model} ${n}`).toBeTruthy();
    }
    for (const n of Object.keys(trainingView(createTraining(MODULES.find((m) => m.id === 'closing'), 'practice')).scene.moves)) if (!/^(annular|ram_)/.test(n)) { expect(info.accumulator.moves[n], n).toBeTruthy(); expect(src, n).toContain(`'${n}'`); } // 1h.7c; the preventers themselves are in the drawing beside it
    for (const n of Object.keys(trainingView(createTraining(MODULES.find((m) => m.id === 'manifold'), 'practice')).scene.moves)) expect(n === 'position' ? info.choke_panel.moves[n] : info.choke_manifold.moves[n], n).toBeTruthy(); // 1h.7c2
    for (let n = 1; n <= 9; n++) expect(info.choke_manifold.moves['flag_' + n], 'flag ' + n).toBeTruthy();
    for (const n of ['before', 'lamp_end', 'narrower', 'wider']) expect(info.choke_panel.moves[n], n).toBeTruthy();
    for (const n of ['screen_fine', 'screen_coarse']) expect(info.shaker_panel.moves[n], n).toBeTruthy();
    // the switch house (1h.7e): every move of the lesson has its needle, knob or lamp; outside a lesson too
    const power = trainingView(createTraining(MODULES.find((m) => m.id === 'power'), 'practice')).scene.moves, show = src.slice(src.indexOf('function showPower'), src.indexOf('Every frame. s:'));
    for (const n of Object.keys(power)) { const base = n.replace(/[AB]$/, ''), two = base !== n; expect(info.switchboard.moves[two ? `${base}_${n.endsWith('A') ? 'a' : 'b'}` : n], n).toBeTruthy(); expect(show, n).toContain(`'${base}'`); }
    for (const n of ['mud', 'lamp_top', 'lamp_lights', 'start_a', 'stop_a', 'start_b', 'stop_b']) expect(info.switchboard.moves[n], n).toBeTruthy();
    for (const n of ['fan', 'belt', 'shaft', 'heat', 'speed', 'lamp_run', 'lamp_trip', 'lid']) expect(info.genset.moves[n], n).toBeTruthy();
    const quiet = drive.slice(drive.indexOf("case 'switchboard'"), drive.indexOf("case 'shaker_panel'"));
    for (const n of Object.keys(info.switchboard.moves).filter((k) => !/^(start|stop)_/.test(k))) expect(quiet, n).toContain(`'${n.replace(/_[ab]$/, '')}'`);
    expect(src).toContain("'sp_valve_a'");
    expect(info.standpipe_manifold.moves.sp_valve_a && info.shale_shaker.moves.deck && info.shale_shaker.moves.tilt && info.shale_shaker.moves.feed_gate && info.drawworks.moves.brake).toBeTruthy();
  });
  it('keeps the block between the rig floor and the crown', () => {
    expect(blockY(0)).toBe(BLOCK_LOW);
    expect(blockHeight(blockY(0.37))).toBeCloseTo(0.37);
    expect(BLOCK_LOW).toBeGreaterThan(layout.floorY + 1);
    expect(BLOCK_HIGH + info.top_drive.bounds[1][1]).toBeLessThan(layout.crownY);
    expect(blockHeight(-5)).toBe(0);
    expect(blockHeight(500)).toBe(1);
  });
  it('draws the mud rings along real lines', () => {
    for (const f of Object.values(FLOWS)) { expect(f.points.length).toBeGreaterThan(1); expect(f.r).toBeGreaterThan(0.05); }
  });
});

describe('lessons on the machines: screen', () => {
  const pump = MODULES.find((m) => m.id === 'mudPump');
  it('a tap on a part means its switch before its rate', () => {
    const v = trainingView(createTraining(pump, 'practice', { seed: 1 }));
    expect(controlForPart(v.controls, 'motor').id).toBe('pump');
    expect(controlForPart(v.controls, 'suction_valve').kind).toBe('toggle');
    expect(controlForPart(v.controls, 'nothing')).toBe(null);
  });
  it('labels everything that can be operated and what the step is about', () => {
    const v = trainingView(createTraining(pump, 'works', { seed: 1 }));
    expect(labelParts(v).has(v.focus)).toBe(true);
    const g = trainingView(createTraining(pump, 'bringOnLine', { seed: 1 }));
    for (const c of g.controls) expect(labelParts(g).has(c.part)).toBe(true);
  });
  it('keeps two pumps of a kind apart: a tap on the second one works the second one', () => {
    const module = MODULES.find((m) => m.id === 'export'), all = trainingView(createTraining(module, 'practice', { seed: 1 })), ids = [...labelParts(all).keys()];
    for (const n of ['A', 'B']) for (const p of ['suction', 'vent', 'motor', 'outlet']) { expect(ids).toContain(`${p}@${n}`); expect(controlForPart(all.controls, `${p}@${n}`).id.endsWith(n), p + n).toBe(true); }
    expect(controlForPart(all.controls, 'selector').id).toBe('meter');
    const step = trainingView(createTraining(module, 'start', { seed: 1 })); // about the second pump
    expect(step).toMatchObject({ focus: 'suction', focusOf: 'B' }); expect([...labelParts(step).keys()].filter((k) => k.endsWith('@A'))).toEqual([]); expect(labelParts(step).has('suction@B')).toBe(true);
    expect(readoutsFor(all)).toHaveLength(module.readouts.length); expect(readoutsFor(step).map((r) => r.id)).toEqual(['meterA', 'meterB', 'line', 'stateB', 'inB', 'pressB', 'heatB', 'shakeB']);
  });
  it('puts the text of a label where it covers no other marker', () => {
    const q = (x, y, w, o = {}) => ({ x, y, w, focus: false, was: undefined, ...o });
    expect(placeTexts([q(100, 100, 120)], 800)).toEqual(['right']);
    expect(placeTexts([q(100, 100, 120), q(160, 104, 60)], 800)).toEqual(['none', 'right']); // no room on the left either
    expect(placeTexts([q(300, 100, 120), q(360, 104, 60)], 800)).toEqual(['left', 'right']);
    expect(placeTexts([q(760, 100, 120)], 800)).toEqual(['left']); // the panel begins at 800
    expect(placeTexts([q(300, 100, 120, { was: 'left' })], 800)).toEqual(['left']); // stays where it was
    expect(placeTexts([q(300, 100, 120, { was: 'left' })], 800, [null, { l: 0, r: 200, t: 60, b: 220 }])).toEqual(['right']); // something lies in front on the left
    expect(placeTexts([q(190, 100, 175, { focus: true })], 390, [null, { l: 285, r: 380, t: 60, b: 220 }])).toEqual(['below']); // narrow screen, a drawing on the right
    expect(placeTexts([q(330, 100, 170, { focus: true })], 390, [null, { l: 0, r: 200, t: 60, b: 105 }])).toEqual(['below']); expect(shiftBelow(q(330, 100, 170), 390)).toBe(-33); expect(shiftBelow(q(190, 100, 175), 390)).toBe(0); // at the edge it moves inwards
    expect(placeTexts([q(190, 100, 175)], 390, [null, { l: 285, r: 380, t: 60, b: 220 }])).toEqual(['none']);
    expect(placeTexts([q(300, 100, 40), q(330, 100, 400, { focus: true })], 700)[1]).not.toBe('none'); // the part of the step or touched last keeps its text
  });
  it('gives the site a complete snapshot from the loop of a lesson', () => {
    const m = MODULES.find((x) => x.id === 'circulation');
    const t = createTraining(m, 'practice', { seed: 1 });
    act(t, 'start');
    for (let i = 0; i < 400; i++) tickTraining(t);
    const s = loopSnapshot(trainingView(t), 12.5);
    for (const k of ['time', 'targetSpm', 'spm', 'flowInGpm', 'flowOutGpm', 'sppPsi', 'pitBbl', 'strokes', 'strokesExact']) expect(Number.isFinite(s[k]), k).toBe(true);
    expect(s.pumpOn).toBe(true);
    expect(s.flowInGpm).toBeGreaterThan(0);
  });
  it('gives the shaker numbers, not words', () => {
    const m = MODULES.find((x) => x.id === 'shaker');
    const t = createTraining(m, 'practice', { seed: 1 });
    act(t, 'startMotor');
    for (let i = 0; i < 5; i++) act(t, 'feedUp');
    for (let i = 0; i < 300; i++) { tickTraining(t); for (const [k, v] of Object.entries(m.scene(t.view).effects)) if (k !== 'screen') expect(Number.isFinite(v), k).toBe(true); }
  });
});
