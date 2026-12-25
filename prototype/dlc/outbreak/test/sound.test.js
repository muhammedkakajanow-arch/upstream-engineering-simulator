// What reaches the ear, the voices, and that every place and every event of the episode has its sound (ROADMAP D3.4a).
import { describe, expect, it } from 'vitest';
import { EPISODE as EP } from '../content/incident/episode1.js';
import { SURVIVAL } from '../content/incident/survival.js';
import * as SOUND from '../content/incident/sound.js';
import en from '../locales/en/incident.json';
import ru from '../locales/ru/incident.json';
import { createGame } from '../engine/game.js';
import { spaceAt } from '../engine/rules.js';
import { BEDS } from '../sound/index.js';
import { OPEN, farAway } from '../sound/hear.js';
import { createRecipes } from '../sound/recipes.js';
import { createScene } from '../sound/scene.js';
import { speech } from '../sound/voice.js';

const at = (zone, p, yaw = 0, more = {}) => { const s = createGame(EP, null).state; Object.assign(s, { zone, at: p, yaw, place: spaceAt(EP.spaces, zone, ...p) }); Object.assign(s.flags, more.flags); Object.assign(s.power, more.power); return s; };
const hits = (id, more, ear = { v: 1, pan: 0, cut: 16000 }) => { const list = []; createRecipes({ hit: (o, e) => list.push([o, e]), chance: () => 0.5 })[id](ear, more); return list; };
const NAMES = Object.keys(createRecipes({ hit() {}, chance: () => 0.5 }));
const spot = (id) => EP.spaces.find((p) => p.id === id), inRoom = (id, dx = 0) => { const p = spot(id); return [(p.x[0] + p.x[1]) / 2 + dx, p.zone === 'quarters' ? 8 : (p.y ? p.y[0] : 7) + 1, (p.z[0] + p.z[1]) / 2]; };

describe('what reaches the ear', () => {
  const air = createScene(EP, SOUND);
  it('comes from its side: left, right, in front and behind, whichever way one looks', () => {
    const p = [20.7, 7.03, 0];
    for (const [yaw, z, want] of [[0, -4, 'front'], [0, 4, 'behind'], [Math.PI / 2, -4, 'right'], [-Math.PI / 2, -4, 'left']]) {
      const e = air.ear(at('quarters', p, yaw), { at: [20.7, 8, z] }, 20);
      if (want === 'front') expect(Math.abs(e.side)).toBeLessThan(0.1);
      if (want === 'behind') expect(Math.abs(e.side)).toBeGreaterThan(3);
      if (want === 'right') expect([e.side < -1, e.pan > 0.6]).toEqual([true, true]);
      if (want === 'left') expect([e.side > 1, e.pan < -0.6]).toEqual([true, true]);
    }
  });
  it('gets weaker with the distance and ends at the reach', () => {
    const s = at('quarters', [20.7, 7.03, 12]), v = [10, 6, 2, -4, -10].map((z) => air.ear(s, { at: [20.7, 8, z] }, 20).v);
    for (let i = 1; i < v.length; i++) expect(v[i]).toBeLessThan(v[i - 1]);
    expect(v[4]).toBe(0);
  });
  it('is dull behind a shut door, and comes through an open one', () => {
    const s = at('quarters', [20.7, 7.03, 4]), from = { at: inRoom('mess') };
    s.doors['d-mess1'].state = 'closed'; if (s.doors['d-mess2']) s.doors['d-mess2'].state = 'closed';
    const shut = air.ear(s, from, 26);
    for (const d of ['d-mess1', 'd-mess2']) if (s.doors[d]) s.doors[d].state = 'open';
    const open = air.ear(s, from, 26), same = air.ear(s, { at: [20.7, 8, 1] }, 26);
    expect(shut.v).toBeLessThan(open.v * 0.75);
    expect(shut.cut).toBeLessThan(open.cut / 3);
    expect(open.cut).toBeLessThan(same.cut);
    expect(same.cut).toBe(OPEN);
  });
  it('through an open door the ear points to the door, not into the wall', () => {
    const s = at('quarters', [20.7, 7.03, 10], 0), d = EP.doors.find((x) => x.rooms && x.rooms.includes('lobby') && x.rooms.includes('mess'));
    for (const x of EP.doors) if (x.rooms && s.doors[x.id]) s.doors[x.id].state = x === d ? 'open' : 'closed';
    const e = air.ear(s, { at: inRoom('mess') }, 40);
    expect(Math.abs(e.side)).toBeLessThan(0.6); // the way leads north along the corridor, although the mess lies to the west
  });
  it('a room on deck keeps the machines out, a deck keeps out what is below', () => {
    const near = at('deck', [10.9, 7, -2.6]), control = at('deck', [10.3, 7, -5]), top = at('deck', [9.7, 14, 5.4]);
    control.doors['d-control'].state = 'closed';
    const diesel = { at: [9.7, 8, 5.4], place: 'process', zone: 'deck' };
    expect(air.ear(control, diesel, 34).v).toBeLessThan(air.ear(near, diesel, 34).v * 0.5);
    expect(air.ear(top, diesel, 34).cut).toBeLessThan(2500);
  });
});

describe('voices without words', () => {
  it('follow the text: one syllable for a vowel, a rest after a sentence, no word lost in either language', () => {
    const who = SOUND.VOICES.saar, a = speech('Ma ma ma', who), b = speech('Ma. Ma. Ma', who);
    expect(a.parts.length).toBe(3);
    expect(b.length).toBeGreaterThan(a.length + 0.5);
    for (const T of [en, ru]) for (const text of Object.values(T.say)) { const s = speech(text, who); expect([text, s.parts.length > 3]).toEqual([text, true]); }
    expect(speech('...', who)).toEqual({ length: 0, parts: [] });
  });
  it('are the same every time, never overlap, and stay within a voice', () => {
    for (const [id, who] of Object.entries(SOUND.VOICES)) for (const T of [en, ru]) for (const text of Object.values(T.say)) {
      const s = speech(text, who);
      expect(speech(text, who)).toEqual(s);
      for (let i = 1; i < s.parts.length; i++) expect(s.parts[i].t).toBeGreaterThanOrEqual(s.parts[i - 1].t + s.parts[i - 1].dur - 1e-9);
      for (const p of s.parts) expect([id, p.dur > 0.05, p.pitch > who.pitch * 0.6, p.pitch < who.pitch * 1.6]).toEqual([id, true, true, true]);
    }
  });
  it('a question goes up, a statement down; the one who is not well never changes the tone', () => {
    const last = (t, who) => speech(t, who).parts.at(-1).pitch;
    expect(last('Who is there?', SOUND.VOICES.saar)).toBeGreaterThan(last('Who is there.', SOUND.VOICES.saar));
    const rand = speech(en.talk.rand.knock, SOUND.VOICES.rand).parts.map((p) => p.pitch / SOUND.VOICES.rand.pitch);
    expect(Math.max(...rand)).toBeLessThanOrEqual(1);
  });
  it('everybody who speaks has one', () => {
    const by = new Set([...[EP, SURVIVAL].flatMap((e) => Object.values(e.talks)).flatMap((t) => Object.values(t.nodes).map((n) => n.by)), ...[...EP.events, ...SURVIVAL.events].flatMap((e) => (e.do || []).filter((d) => d.say).map((d) => d.by))]);
    for (const id of by) if (id !== 'self') expect([id, Boolean(SOUND.VOICES[id])]).toEqual([id, true]);
  });
});

describe('the sound of the place', () => {
  it('every place has a floor, a bed and an answer; every bed exists', () => {
    for (const p of EP.spaces) {
      const q = SOUND.PLACES[p.id];
      expect([p.id, Boolean(q), Boolean(SOUND.FLOORS.places[p.id])]).toEqual([p.id, true, true]);
      expect(Object.keys(q.levels).filter((b) => !BEDS.includes(b))).toEqual([]);
      expect(SOUND.FAR[q.far].length).toBeGreaterThan(2);
    }
    for (const m of SOUND.MACHINES) expect([m.bed, BEDS.includes(m.bed), spaceAt(EP.spaces, 'deck', ...m.at)]).toEqual([m.bed, true, m.place]);
  });
  it('every sound that the rules can ask for is there', () => {
    const asked = [...EP.spots, ...EP.events, ...SURVIVAL.spots, ...SURVIVAL.events].flatMap((e) => (e.do || []).filter((d) => d.sound).map((d) => d.sound));
    for (const id of [...asked, ...Object.values(SOUND.FAR).flat(), 'alarm', 'handle', 'door', 'chase', 'lost', 'listen', 'work', 'step', 'heavy', 'spray', 'broken', 'pant', 'hurt', 'hum', 'horn']) if (id !== 'fan') expect([id, NAMES.includes(id)]).toEqual([id, true]);
    for (const id of NAMES) for (const [o, e] of hits(id, id === 'step' ? { floor: 'wet', foot: 1 } : true)) expect([id, o.gain > 0, o.dur > 0, Boolean(o.freq || o.tone), e.v]).toEqual([id, true, true, true, 1]);
  });
  it('what matters can be heard from a phone, which gives nothing low', () => {
    for (const id of ['heavy', 'handle', 'door', 'chase', 'lost', 'listen', 'knock', 'cough', 'alarm', 'beat', 'blackout', 'bolt', 'hatch', 'spray', 'broken', 'pant', 'hurt', 'hum', 'horn']) expect([id, hits(id, true).some(([o]) => (o.tone || o.freq) >= 380)]).toEqual([id, true]);
  });
  it('steps sound like the floor', () => {
    const air = createScene(EP, SOUND);
    expect(air.floor(at('quarters', [20.7, 7.03, 4]))).toBe('vinyl');
    expect(air.floor(at('quarters', inRoom('mess').map((v, i) => (i === 1 ? 7.03 : v))))).toBe('tile');
    const dry = [-20, -15, -10, -5, 0, 5, 10].map((x) => [x, 7, 0]).find((p) => air.floor(at('deck', p)) !== 'wet');
    expect(air.floor(at('deck', dry))).toBe('plate');
    expect(air.floor(at('deck', [dry[0], 3.4, 0]))).toBe('grate'); // on the stairs
    const [x, y, z] = SOUND.FLOORS.wet[0];
    expect(air.floor(at('deck', [x, y, z]))).toBe('wet');
    expect(new Set(['plate', 'grate', 'vinyl', 'tile', 'concrete', 'wet'].map((f) => JSON.stringify(hits('step', { floor: f, foot: 1 })))).size).toBe(6);
  });
  it('without power the ventilation is silent and the alarm calls, and it stops with the power', () => {
    const run = (s, seconds) => { const air = createScene(EP, SOUND), out = { calls: 0, captions: 0, levels: null }; for (let t = 0; t < seconds; t += 0.05) { const n = air.now(s, t, 0.05); out.levels = n.levels; for (const [id, , first] of n.play) if (id === 'alarm') { out.calls += 1; if (first) out.captions += 1; } } return out; };
    const p = [20.7, 7.03, 4], on = run(at('quarters', p, 0, { power: { vent: true, light: true } }), 60), off = run(at('quarters', p, 0, { flags: { dark: true }, power: { vent: false, light: false } }), 60), back = run(at('quarters', p, 0, { flags: { dark: true, power: true }, power: { vent: true, light: false } }), 60);
    expect([on.calls, on.levels.vent > 0.05, off.levels.vent, off.levels.buzz]).toEqual([0, true, 0, 0]);
    expect(off.calls).toBeGreaterThan(8);
    expect(off.captions).toBeLessThan(off.calls / 3);
    expect([back.calls, back.levels.vent > 0.05, back.levels.buzz]).toEqual([0, true, 0]);
  });
  it('things far away come in the same row in every game, never close together, and never sound like a step or a door', () => {
    for (const list of Object.values(SOUND.FAR)) {
      expect(list.filter((id) => ['step', 'heavy', 'door', 'handle', 'knock', 'cough'].includes(id))).toEqual([]);
      for (let n = 0; n < 200; n++) { const f = farAway(list, n); expect(f).toEqual(farAway(list, n)); expect([list.includes(f.id), f.after >= 8, f.after <= 25, f.v > 0.3 && f.v < 0.9, Math.abs(f.pan) <= 0.8]).toEqual([true, true, true, true, true]); }
    }
  });
});
