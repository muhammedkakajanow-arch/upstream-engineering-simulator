// The field machines of 1k: the generated models (tools/blender/build_field_ops.py) and the logic and layout that
// move them must agree, both quality tiers must carry the same moving parts, and every control, gauge, warning,
// refusal and step of the five units must have its text in every language.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { CRANE_GEO, CRANE_LOADS } from '../src/ops/units/crane.js';
import { WORKOVER_GEO } from '../src/ops/units/workover.js';
import { ctuUnit, slicklineUnit, pickupUnit, craneUnit, workoverUnit } from '../src/ops/units/index.js';
import { createOperator, enter, press, readout, stepOperator } from '../src/ops/operate.js';
import { CONTAINER_AT, CRANE_AT, FIELD_YARD, LIGHT_TOWER_AT, LOADS_AT, SET_DOWN, STATIONS, STATION_ORDER, PICKUP_START, WORKOVER_AT, toWorld } from '../src/scene/fieldOpsLayout.js';
import { FIELD_OPS_MODELS } from '../src/scene/fieldOps.js';
import { PROD_PAD, SPUR_POLES } from '../src/scene/productionLayout.js';
import { SERVICE_PAD } from '../src/scene/interventionLayout.js';
import { LOCALES } from '../src/i18n/locales/index.js';
import { raw } from '../src/i18n/i18n.js';

const loads = CRANE_LOADS.map((l) => ({ ...l, x: LOADS_AT[l.id][0], y: 0, z: LOADS_AT[l.id][1], yaw: 0 }));
const UNITS = { pickup: pickupUnit, crane: craneUnit({ base: { x: CRANE_AT[0], z: CRANE_AT[1], yaw: CRANE_AT[2] }, loads }), slickline: slicklineUnit, ctu: ctuUnit, workover: workoverUnit };
const json = (q, m) => JSON.parse(readFileSync(new URL(`../public/assets3d/fieldops/${q}/${m}.json`, import.meta.url), 'utf8'));
const near = (a, b, d = 0.06) => a.forEach((x, i) => expect(Math.abs(x - b[i]), `${a} vs ${b}`).toBeLessThan(d));

describe('field machine models', () => {
  for (const q of ['high', 'mobile']) {
    it(`${q}: the crane model is the crane of the logic`, () => {
      const o = json(q, 'fo_crane').operate;
      for (const k of ['axis', 'deck', 'boom', 'tele', 'head', 'jackLift', 'padDrop']) expect(o[k], k).toBeCloseTo(CRANE_GEO[k], 6);
      near(o.foot, CRANE_GEO.foot, 1e-6);
      near(o.cab, CRANE_GEO.cab, 1e-6);
      near(o.beams.flat(), CRANE_GEO.beams.flat(), 1e-6);
    });
    it(`${q}: the workover rig model is the rig of the logic`, () => {
      const o = json(q, 'fo_workover').operate;
      near(o.pivot, WORKOVER_GEO.pivot, 1e-6);
      for (const k of ['raised', 'upper', 'hang', 'floor', 'latch', 'blockLen', 'jackLift', 'padDrop', 'joint']) expect(o[k], k).toBeCloseTo(WORKOVER_GEO[k], 6);
      expect(o.crown).toBeCloseTo(WORKOVER_GEO.lower, 6);
      near(o.station, WORKOVER_GEO.station, 1e-6);
      expect(json(q, 'fo_wo_floor').operate.floor).toBeCloseTo(WORKOVER_GEO.floor, 6);
    });
    it(`${q}: the yard stands where the layout puts it`, () => {
      const y = json(q, 'fo_yard').yard;
      expect(y.bounds).toEqual(FIELD_YARD);
      near(y.crane, CRANE_AT, 1e-6);
      for (const l of CRANE_LOADS) near(y.loads[l.id], LOADS_AT[l.id], 1e-6);
      near(y.setDown, SET_DOWN, 1e-6);
      near(y.container, CONTAINER_AT, 1e-6);
      near(y.lightTower, LIGHT_TOWER_AT, 1e-6);
    });
    it(`${q}: the seats and doors of the layout are those of the models`, () => {
      const p = json(q, 'fo_pickup').operate;
      near(p.eye, STATIONS.pickup.eye, 1e-6);
      near(p.door, STATIONS.pickup.door, 0.1);
      near(json(q, 'fo_workover').operate.station, STATIONS.workover.eye, 1e-6);
      near(json(q, 'fo_workover').operate.door, STATIONS.workover.door, 0.1);
      near(json(q, 'fo_crane').operate.door, STATIONS.crane.door, 0.1);
    });
  }
  it('both tiers carry the same moving parts', () => {
    for (const m of FIELD_OPS_MODELS) {
      const a = json('high', m), b = json('mobile', m);
      expect(Object.keys(b.moves).sort(), m).toEqual(Object.keys(a.moves).sort());
    }
  });
});

describe('field machine layout', () => {
  it('keeps the yard off the pads and away from the power line', () => {
    for (const pad of [PROD_PAD, SERVICE_PAD]) expect(FIELD_YARD.minZ > pad.maxZ || FIELD_YARD.maxZ < pad.minZ || FIELD_YARD.minX > pad.maxX || FIELD_YARD.maxX < pad.minX).toBe(true);
    for (const [x, z] of SPUR_POLES) expect(x > FIELD_YARD.maxX + 4 || x < FIELD_YARD.minX - 4 || z > FIELD_YARD.maxZ + 4 || z < FIELD_YARD.minZ - 4, `${x},${z}`).toBe(true);
  });
  it('spots the workover rig with its floor over the ESP well and the carrier on the pad', () => {
    const [x, z] = toWorld([WORKOVER_AT[0], WORKOVER_AT[2]], WORKOVER_AT[3], -0.9, 0);
    expect(Math.hypot(x - -132, z - 8)).toBeLessThan(0.01);
    const front = toWorld([WORKOVER_AT[0], WORKOVER_AT[2]], WORKOVER_AT[3], 13, 0);
    expect(front[0]).toBeGreaterThan(PROD_PAD.minX);
    expect(front[0]).toBeLessThan(PROD_PAD.maxX);
  });
  it('starts the pickup on the rig pad facing the gate', () => {
    expect(Math.cos(PICKUP_START[2])).toBeCloseTo(0, 6);
    expect(-Math.sin(PICKUP_START[2])).toBeGreaterThan(0); // towards +z, the gate
  });
  it('has a station for each unit', () => {
    expect(STATION_ORDER.sort()).toEqual(Object.keys(STATIONS).sort());
    expect(STATION_ORDER.every((id) => UNITS[id])).toBe(true);
  });
});

describe('field machine texts', () => {
  const need = (k) => { for (const id of Object.keys(LOCALES)) expect(typeof raw('fieldops.' + k, id), id + ': fieldops.' + k).toBe('string'); };
  it('name every control, gauge, step and warning', () => {
    for (const id of STATION_ORDER) {
      const u = UNITS[id];
      need('names.' + id);
      need('enter.' + id);
      for (const c of u.controls) { need(`controls.${id}.${c.id}`); need('groups.' + c.group); }
      for (const g of u.gauges) { need(`gauges.${id}.${g.id}`); if (g.unit) need('units.' + g.unit); }
      for (const s of u.steps) need(`steps.${id}.${s.id}`);
    }
    for (const s of ['idle', 'entering', 'ready', 'operating', 'paused', 'estop', 'exiting']) need('state.' + s);
  });
  it('explain every refusal and warning the units can give', () => {
    const src = ['crane', 'ctu', 'slickline', 'pickup', 'workover'].map((f) => readFileSync(new URL(`../src/ops/units/${f}.js`, import.meta.url), 'utf8')).join('\n');
    const refusals = new Set([...src.matchAll(/\? '([a-z_]+)'/g)].map((m) => m[1]));
    for (const k of refusals) need('reject.' + k);
    const frame = readFileSync(new URL('../src/ops/operate.js', import.meta.url), 'utf8') + readFileSync(new URL('../src/ops/machine.js', import.meta.url), 'utf8');
    for (const m of frame.matchAll(/key: '([a-z_]+)'/g)) need('reject.' + m[1]);
    const warned = new Set([...src.matchAll(/\['([a-z_]+)', /g)].map((m) => m[1]));
    for (const k of warned) need('warnings.' + k);
  });
  it('the units give only refusals that have a text (a run of every control of every unit)', () => {
    for (const id of STATION_ORDER) {
      const op = createOperator(UNITS[id]);
      enter(op);
      stepOperator(op, 1);
      for (const c of UNITS[id].controls) {
        const r = press(op, c.id);
        if (r && !r.ok && r.key) need('reject.' + r.key);
        stepOperator(op, 0.1);
      }
      for (const w of readout(op).warnings) need('warnings.' + w);
    }
  });
});
