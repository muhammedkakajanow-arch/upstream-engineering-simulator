// The frame of the campaign: chapters with places, saves and results of their own, and what one hands on to the next.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import * as LEVELS from '../content/levels.js';
import { carryOf, isOpen, nextUp, partOf, withPart } from '../engine/campaign.js';
import { createGame, newState, readSave } from '../engine/game.js';
import { holds, pick } from '../engine/rules.js';
import enUi from '../locales/en/ui.json';
import ruUi from '../locales/ru/ui.json';
import { textsOf } from './files.js';

const { PACKS, WAYS, wayOf } = LEVELS;
const packs = Object.fromEntries(await Promise.all(Object.entries(PACKS).map(async ([id, get]) => [id, await get()])));
// a campaign with a second and a third chapter, whatever the game has at the moment
const TWO = [{ id: 'one', store: '', chapter: 1 }, { id: 'side', store: 'side' }, { id: 'two', store: 'two', chapter: 2, after: 'one', hand: (r) => (r.electrician === 'in' ? ['was:in'] : ['was:out']) }, { id: 'three', store: 'three', chapter: 3, after: 'two', hand: () => [] }];
const tick = (g) => g.step(1 / 20, { at: [...g.state.at], yaw: g.state.yaw, moving: '', quiet: false, hold: false });
const open = (all) => TWO.filter((w) => isOpen(all, TWO, w)).map((w) => w.id);

describe('the ways to play', () => {
  it('have places, episodes and words in both languages', () => {
    expect(new Set(WAYS.map((w) => w.id)).size).toBe(WAYS.length);
    expect(new Set(WAYS.map((w) => w.store)).size).toBe(WAYS.length);
    expect(WAYS.filter((w) => w.chapter).map((w) => w.chapter)).toEqual(WAYS.filter((w) => w.chapter).map((w, i) => i + 1));
    for (const w of WAYS) {
      const p = packs[w.pack], TEXTS = textsOf(p);
      for (const [ui, T] of [[enUi, TEXTS.en[w.id]], [ruUi, TEXTS.ru[w.id]]]) { expect(T.title.length, w.id).toBeGreaterThan(3); for (const k of ['name', 'lead']) expect(ui.modes[w.id][k].length, w.id).toBeGreaterThan(3); }
      expect(p.EPISODES[w.id].plan, w.id).toBeTruthy();
      if (w.after) expect(WAYS.find((x) => x.id === w.after).chapter).toBe(w.chapter - 1);
    }
    expect(wayOf('investigation').store).toBe(''); // where the saves of the first version are
  });
  it('are played in a place that has everything the stage asks for', () => {
    for (const [id, p] of Object.entries(packs)) {
      for (const k of ['ROOMS', 'LAMPS', 'LATER', 'HALLS', 'DECKS', 'DECK_ROOMS', 'DECK_LAMPS', 'CUTS', 'PUDDLES', 'SIGNS', 'PLATES', 'PAPERS', 'pictures', 'ITEMS', 'LOOKS', 'SOUND', 'LIGHT', 'AIR']) expect([id, k, k in p]).toEqual([id, k, true]);
      for (const r of p.HALLS) expect(p.ROOMS.some((x) => x.id === r), r).toBe(true);
      for (const ep of Object.values(p.EPISODES)) {
        expect(ep.caught.drops, ep.id).toBeInstanceOf(Array);
        const s = createGame(ep).state;
        expect(['all', 'hall', 'none']).toContain(pick(ep.lamps, s));
        expect(typeof pick(ep.mess, s)).toBe('number');
        for (const t of p.ITEMS) expect(typeof holds(t.when, s)).toBe('boolean');
      }
    }
  });
});

describe('what is kept', () => {
  it('begins with the first chapter; every other one opens after a result, also after one of an older version', () => {
    expect(open(null)).toEqual(['one', 'side']);
    expect(open({ sound: false, save: { t: 1 } })).toEqual(['one', 'side']);
    expect(open({ best: { electrician: 'in', count: '23' } })).toEqual(['one', 'side', 'two']);
    expect(open({ best: {}, two: { best: {} } })).toEqual(['one', 'side', 'two', 'three']);
  });
  it('is separate: playing one chapter never touches another, nor the settings', () => {
    let all = { sound: false, behind: true, save: { a: 1 }, best: { count: '23' }, side: { save: { b: 1 } } };
    all = withPart(all, TWO[2], { save: { c: 1 } });
    all = withPart(all, TWO[0], { save: null });
    all = withPart(all, TWO[2], { save: null, best: { d: 1 } });
    expect(all).toEqual({ sound: false, behind: true, save: null, best: { count: '23' }, side: { save: { b: 1 } }, two: { save: null, best: { d: 1 } } });
    expect(partOf(all, TWO[3])).toEqual({});
    expect(partOf(null, TWO[0])).toEqual({});
  });
  it('says which place stands ready: a save first, otherwise the latest chapter', () => {
    const at = (all) => nextUp(TWO, { open: (w) => isOpen(all, TWO, w), saved: (w) => Boolean(partOf(all, w).save) }).id;
    expect(at(null)).toBe('one');
    expect(at({ best: {} })).toBe('two');
    expect(at({ best: {}, save: { a: 1 } })).toBe('one');
    expect(at({ best: {}, save: { a: 1 }, two: { save: { a: 1 } } })).toBe('two');
  });
});

describe('what one chapter hands on', () => {
  const EP = packs.incident.EPISODES.investigation;
  it('is there in a new game, and a save keeps what it had', () => {
    const all = { best: { electrician: 'in' } }, carry = carryOf(all, TWO, TWO[2]), g = createGame(EP, null, carry);
    expect(carry).toEqual(['was:in']);
    expect(holds('was:in', g.state)).toBe(true);
    const saved = JSON.parse(JSON.stringify(g.state));
    expect(createGame(EP, saved, ['was:out']).state.flags).toEqual({ 'was:in': true });
    expect(newState({ ...EP, start: { ...EP.start, state: { flags: { dark: true } } } }, carry).flags).toEqual({ dark: true, 'was:in': true });
    expect(carryOf({}, TWO, TWO[2])).toEqual(['was:out']); // nothing known about it: it still begins
    expect(carryOf(all, TWO, TWO[0])).toEqual([]);
  });
  it('the marks of the player go along to the next list, as far as somebody is on it', () => {
    const g = createGame(EP);
    g.mark('novy', 'suspected');
    g.mark('saar', 'healthy');
    const end = createGame({ ...EP, events: [{ id: 'z', when: [], do: [{ end: true }] }] }, g.state);
    tick(end);
    const r = end.state.over;
    expect([r.marks, r.found]).toEqual([{ novy: 'suspected', saar: 'healthy' }, []]);
    const carry = wayOf('below').hand({ ...r, count: '23' }), s = newState(packs.below.EPISODES.below, [...carry, 'mark:brandt=king']);
    expect(s.marks).toEqual({ novy: 'suspected' });
    expect(Object.keys(s.flags).some((f) => f.startsWith('mark:'))).toBe(false);
    expect(s.flags['count:23']).toBe(true);
    expect(wayOf('below').hand({ electrician: 'out', count: '22' })).toEqual(['rand:out', 'count:22']); // a result of an older version
  });
  it('and the saves of the first version are saves of the first chapter', () => {
    const { saves } = JSON.parse(readFileSync(new URL('./saves/d2.json', import.meta.url), 'utf8'));
    for (const s of saves) expect(readSave(packs[wayOf('investigation').pack].EPISODES.investigation, partOf({ save: s }, wayOf('investigation')).save)).toBeTruthy();
  });
  it('an episode can say in data how it ended', () => {
    const ep = { ...EP, tells: { rand: [['in', 'letIn'], ['out']] }, hands: ['met:saar', 'nobody'], events: [{ id: 'z', when: [], do: [{ end: true }] }], start: { ...EP.start, state: { flags: { 'met:saar': true } } } }, g = createGame(ep);
    tick(g);
    expect(g.state.over).toMatchObject({ chapter: ep.id, is: { rand: 'out' }, hands: ['met:saar'] });
  });
});

describe('conditions and effects of the frame', () => {
  const EP = packs.incident.EPISODES.investigation;
  it('know where the one who walks about is, what is used up and what lies around', () => {
    const g = createGame({ ...EP, events: [{ id: 'z', when: 'away', do: [{ threat: false }] }] }), s = g.state;
    expect(holds('threat:store', s)).toBe(false);
    Object.assign(s.threat, { mode: 'patrol', room: 'store' });
    expect(holds('threat:store', s)).toBe(true);
    s.flags.away = true;
    tick(g);
    expect(g.state.threat.mode).toBe('away');
    expect([holds('done:s-battery1', s), holds('lies:part', s)]).toEqual([false, false]);
    s.done.push('s-battery1');
    s.dropped.part = { zone: 'quarters', at: [0, 0, 0] };
    expect([holds('done:s-battery1', s), holds('lies:part', s)]).toEqual([true, true]);
  });
});
