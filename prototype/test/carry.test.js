// Things that are taken along and used (ROADMAP 1h.4): the control unit of the crane and the radio. The hands reach
// them where they hang, hold them where they are worn, and every command of the crane belongs to one of the two.
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { PEOPLE } from '../src/core/loadPlan.js';
import { CARRY, SPOTS, WORN, atCabinet, atStrap, beginJob, createKit, gripOn, kitHands, onBody, onRadio, pressing, speaking, stepKit, thingFor, unitHands } from '../src/hands/carry.js';
import { tipOf } from '../src/hands/grip.js';
import { add, len, mul, sub } from '../src/people/math.js';
import { palm, placed } from '../src/people/acts.js';
import { readPeople } from '../src/people/model.js';
import { createMotion, createRig, placeOf, solve, stepMotion } from '../src/people/motion.js';
import { moduleById } from '../src/ops/index.js';
import { LOADS } from '../src/ops/modules/crane.js';
import { PLATFORM_AT } from '../src/scene/offshore/layout.js';
import { floorAt, decodeNavGrid } from '../src/nav/navGrid.js';
import { has, setLang, t } from '../src/i18n/i18n.js';
import { ASSETS, readGlb } from './glb.js';

const packed = inflateSync(readFileSync(ASSETS + PEOPLE[0])), FILE = readPeople(packed.buffer.slice(packed.byteOffset, packed.byteOffset + packed.byteLength));
const RIG = createRig(FILE.jointsOf('player')), DT = 1 / 60;
/** Points of the parts of a model: the corners and the middle of every face. */
function points(file, re) {
  const g = readGlb(`equipment/${file}.glb`);
  return g.nodes.filter((n) => re.test(n.id)).flatMap((n) => {
    const p = n.points(), at = g.rows(n.prim.indices).map((r) => p[r[0]]), out = [...p];
    for (let i = 0; i + 2 < at.length; i += 3) out.push(mul(add(add(at[i], at[i + 1]), at[i + 2]), 1 / 3));
    return out;
  });
}
const nearest = (pts, q) => pts.reduce((d, x) => Math.min(d, len(sub(x, q))), Infinity);
/** Middle of what a closed hand holds. */
const held = (h, i) => add(add(h.at, mul(h.dir, 0.085)), mul(palm(i, h.dir, h.thumb), 0.03));
const crane = moduleById('crane'), C = CARRY.crane, inWorld = (p) => add(p, PLATFORM_AT);
/** A person at a place reaches for targets in the world; how far the hands are from them in the end. */
function reach(at, hands, look) {
  const m = createMotion(RIG, { ...at, seed: 0.3 });
  for (let i = 0; i < 110; i++) { stepMotion(m, DT, { ...at, pose: 'work', stoop: true, hands, look }); solve(m); }
  return hands.map((h, i) => (h ? len(sub(placeOf(m, i ? 'handR' : 'handL'), h.at)) : 0));
}

describe('the two things and the crane', () => {
  it('share all commands of the crane, and no command belongs to both', () => {
    expect([...C.unit, ...C.radio].sort()).toEqual(Object.keys(crane.machine.commands).sort());
    for (const cmd of C.unit) expect(thingFor('crane', cmd)).toBe('unit');
    for (const cmd of C.radio) expect(thingFor('crane', cmd)).toBe('radio');
    expect(thingFor('crane', 'start')).toBe(null);
    for (const h of Object.values(crane.hints)) if (h.cmd) expect(thingFor('crane', h.cmd)).toBeTruthy();
  });
  it('have a lever on the unit for every lever of the crane', () => {
    const v = crane.machine.view({ ...crane.machine.initial });
    for (const [id, field] of Object.entries(C.levers)) { expect(crane.controls.find((c) => c.id === id && c.kind === 'lever').field).toBe(field); expect(v).toHaveProperty(field); }
    expect(crane.items).toContain(C.item);
  });
  it('say everything in both languages', () => {
    for (const l of ['en', 'ru']) {
      setLang(l, { persist: false });
      for (const cmd of C.radio) expect(has('ui.hands.phrases.' + cmd), `${l} ${cmd}`).toBe(true);
      for (const load of Object.keys(LOADS)) expect(t('ui.hands.phrases.choose', { name: t('ops.crane.states.load.' + load) })).not.toMatch(/[{}]/);
    }
    setLang('en', { persist: false });
  });
});

describe('the cabinet on the platform', () => {
  const cabinet = inWorld(C.cabinet), nav = readFileSync(ASSETS + 'offshore/platform_nav.bin'), grid = decodeNavGrid(nav.buffer.slice(nav.byteOffset, nav.byteOffset + nav.byteLength));
  it('stands on the deck, and there is room in front of it', () => {
    const local = sub([C.begin.x, C.begin.y, C.begin.z], PLATFORM_AT);
    for (const [dx, dz] of [[0, 0], [-0.4, 0], [0.4, 0], [0, -0.8], [-1.2, 0.3], [1.2, 0.3]]) expect(floorAt(grid, local[0] + dx, local[2] + dz, local[1])).toBeCloseTo(C.cabinet[1], 1);
    expect(C.begin.x).toBeCloseTo(cabinet[0], 5);
    expect(cabinet[2] - C.begin.z).toBeGreaterThan(0.55);
    expect(atCabinet('crane', C.begin)).toBe(true);
    expect(atCabinet('crane', { ...C.begin, x: C.begin.x + 2 })).toBe(false);
    // whoever is led to the rail can put the things back from there, also when he stops a little further on
    for (const [dx, dz] of [[0.2, 0.2], [-0.2, 0.2], [0.2, -0.2]]) expect(atCabinet('crane', { ...C.outlook, x: C.outlook.x + dx, z: C.outlook.z + dz })).toBe(true);
    expect(atCabinet('crane', { ...C.begin, y: C.begin.y + 3 })).toBe(false);
  });
  it('holds both where the hands of somebody in front of it get to', () => {
    const me = { x: C.begin.x, y: C.begin.y, z: C.begin.z, yaw: 0 }, unit = add(cabinet, C.unitAt), radio = add(cabinet, C.radioAt);
    const hands = [0, 1].map((i) => gripOn(i, [0, 0, 0], (p, d) => (d ? p : add(unit, p))));
    for (const d of reach(me, hands, unit)) expect(d).toBeLessThan(0.03);
    const one = onRadio(radio, [0, 0, 1]);
    expect(nearest(points('crane_station', /^move_radio$/).map(inWorld), held(one, 1))).toBeLessThan(0.035);
    expect(reach(me, [null, one], radio)[1]).toBeLessThan(0.03);
  });
});

describe('hands on what is worn', () => {
  const unit = points('crane_unit', /^static$/).map((p) => onBody(p)), me = { x: 0, y: 0, z: 0, yaw: 0 };
  it('hold the unit at its ends and get there', () => {
    for (const levers of [{}, { slew: 1, boom: 1 }, { slew: -1, hoist: -1 }]) for (const lever of ['boom', 'hoist']) {
      const hands = unitHands(levers, lever);
      hands.forEach((h, i) => expect(nearest(unit, held(h, i))).toBeLessThan(0.05));
      for (const d of reach(me, hands, onBody([0, 0, 0]))) expect(d).toBeLessThan(0.03);
    }
  });
  it('press the button that is meant', () => {
    for (const id of ['stop', 'speed']) {
      const h = pressing(id), tip = add(h.at, tipOf(1, h.dir, h.thumb));
      expect(len(sub(tip, onBody(SPOTS[id])))).toBeLessThan(1e-6);
      const own = nearest(points('crane_unit', new RegExp(`^move_${id}$`)).map((p) => onBody(p)), tip);
      expect(own, id).toBeLessThan(0.025);
      for (const other of ['slew', 'boom', 'hoist']) expect(nearest(points('crane_unit', new RegExp(`^move_${other}$`)).map((p) => onBody(p)), tip)).toBeGreaterThan(own);
      expect(reach(me, [null, h], tip)[1]).toBeLessThan(0.03);
    }
  });
  it('find the radio on the strap and bring it to the mouth', () => {
    expect(nearest(points('crane_unit', /^move_radio$/).map((p) => onBody(p)), held(atStrap(), 1))).toBeLessThan(0.035);
    expect(reach(me, [null, atStrap()], onBody(SPOTS.strap))[1]).toBeLessThan(0.03);
    expect(reach(me, [null, speaking(1)], null)[1]).toBeLessThan(0.03);
    expect(speaking(1).at[1]).toBeGreaterThan(1.4);
    expect(speaking(0).at[1]).toBeLessThan(1.25);
  });
  it('are the same hands in every direction the person faces', () => {
    const h = placed({ hands: unitHands({}, 'boom') }, [3, 14, -2], 1.2, 1).hands, m = [3, 14, -2];
    for (const q of h) expect(len(sub(q.at, add(m, [0, WORN.at[1], 0])))).toBeLessThan(0.6);
  });
});

describe('taking, using, putting back', () => {
  /** Runs a job to its end: the events, the places of the hands in order, and the time it took. */
  function run(k, job) {
    const events = [], places = [];
    expect(beginJob(k, job)).toBe(true);
    let s = 0;
    for (; k.job && s < 9; s += DT) { const o = stepKit(k, DT); events.push(...o.events); if (o.hands && places[places.length - 1] !== o.hands) places.push(o.hands); }
    return { events, places, s };
  }
  it('goes from the cabinet to the person and back, one thing after the other', () => {
    const k = createKit();
    expect(run(k, { kind: 'take', thing: 'unit' })).toMatchObject({ events: ['took', 'done'], places: ['unit'] });
    expect([k.unit, k.radio]).toEqual([true, 'home']);
    expect(run(k, { kind: 'take', thing: 'radio' })).toMatchObject({ events: ['took', 'done'], places: ['radio', 'strap'] });
    expect([k.unit, k.radio]).toEqual([true, 'strap']);
    expect(run(k, { kind: 'back' })).toMatchObject({ events: ['put', 'put', 'done'], places: ['strap', 'radio', 'unit'] });
    expect([k.unit, k.radio]).toEqual([false, 'home']);
  });
  it('the radio works without the unit; taken later, the unit gets the radio on its strap', () => {
    const k = createKit();
    run(k, { kind: 'take', thing: 'radio' });
    expect(k.radio).toBe('hand');
    expect(run(k, { kind: 'speak', cmd: 'callIn' })).toMatchObject({ events: ['sent', 'done'], places: ['mouth', 'low'] });
    expect(k.radio).toBe('hand');
    run(k, { kind: 'take', thing: 'unit' });
    expect([k.unit, k.radio]).toEqual([true, 'strap']);
    const said = run(k, { kind: 'speak', cmd: 'attach' });
    expect(said).toMatchObject({ events: ['sent', 'done'], places: ['strap', 'mouth', 'strap'] });
    expect(k.radio).toBe('strap');
    expect(said.s).toBeLessThan(3.5);
  });
  it('refuses what cannot be: without the thing, twice, or while the hands are busy', () => {
    const k = createKit();
    for (const job of [{ kind: 'back' }, { kind: 'speak', cmd: 'callIn' }, { kind: 'press', id: 'stop', cmd: 'halt' }]) expect(beginJob(k, job)).toBe(false);
    expect(beginJob(k, { kind: 'take', thing: 'unit' })).toBe(true);
    expect(beginJob(k, { kind: 'take', thing: 'radio' })).toBe(false);
    while (k.job) stepKit(k, DT);
    expect(beginJob(k, { kind: 'take', thing: 'unit' })).toBe(false);
    expect(run(k, { kind: 'press', id: 'stop', cmd: 'halt' })).toMatchObject({ events: ['sent', 'done'], places: ['stop'] });
  });
  it('one long picture ends a job just as many short ones do', () => {
    const k = createKit();
    beginJob(k, { kind: 'take', thing: 'unit' });
    expect(stepKit(k, 5).events).toEqual(['took', 'done']);
    expect(k.unit).toBe(true);
    expect(stepKit(k, 1)).toEqual({ hands: null, events: [], job: null });
  });
  it('gives both hands a place in every phase, and none when nothing is taken', () => {
    const k = createKit(), grips = () => [null, null], see = (what) => kitHands(k, what, { levers: {}, lever: 'hoist', grips });
    expect(see(null)).toEqual({ hands: null, local: null });
    k.unit = true;
    k.radio = 'strap';
    for (const what of [null, 'strap', 'mouth', 'stop', 'speed']) expect(see(what).local.every(Boolean), String(what)).toBe(true);
    expect(see('unit').local).toBe(null); // both hands go with the unit
    expect(see('radio').local[0]).toBeTruthy();
  });
});
