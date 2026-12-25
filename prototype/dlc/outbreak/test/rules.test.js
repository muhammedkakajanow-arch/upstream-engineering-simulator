// Saves, the board and the words of the episode.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { createGame, newState, readSave } from '../engine/game.js';
import { holds, layered } from '../engine/rules.js';
import { EPISODE as EP } from '../content/incident/episode1.js';
import { SURVIVAL } from '../content/incident/survival.js';
import { EPISODE as BELOW } from '../content/below/episode.js';
import { EPISODE as SIGNAL } from '../content/signal/episode.js';
import { createPlayer, DT } from './play.js';
import { finish, untilPower } from './story.js';

const words = (lang, name = 'incident') => JSON.parse(readFileSync(new URL(`../locales/${lang}/${name}.json`, import.meta.url), 'utf8')), MODES = { investigation: EP, survival: SURVIVAL, below: BELOW, signal: SIGNAL };

describe('saves', () => {
  it('a game goes on from a save as if it had not been left', () => {
    const p = untilPower(['light', 'locks'], { all: true });
    const save = p.log.filter((e) => e.type === 'checkpoint').pop().save;
    const again = createPlayer(JSON.parse(JSON.stringify(save)));
    expect(again.game.state.items).toEqual(p.game.state.items);
    expect(again.game.state.flags.power).toBe(true);
    expect(finish(again, 'out', 'n23tag')).toMatchObject({ trace: true, electrician: 'out' });
  });
  it('anything odd counts as no save and starts from the beginning', () => {
    const good = newState(EP);
    expect(readSave(EP, good)).toMatchObject({ zone: 'deck' });
    for (const bad of [null, undefined, 5, 'x', [], {}, { ...good, format: 99 }, { ...good, episode: 'other' }, { ...good, at: [1, null, 2] }, { ...good, at: 'here' }, { ...good, doors: {} }, { ...good, power: { light: 1 } }, { ...good, flags: null }, { ...good, zone: 'moon' }, { ...good, t: 'late' }, { ...good, goal: 'toNowhere' }, { ...good, over: {} }]) {
      expect([JSON.stringify(bad), readSave(EP, bad)]).toEqual([JSON.stringify(bad), null]);
      expect(createGame(EP, bad).state.t).toBe(0);
    }
  });
  it('the state is plain data', () => {
    const s = untilPower(['light', 'locks']).game.state;
    expect(JSON.parse(JSON.stringify(s))).toEqual(s);
  });
});

describe('the board', () => {
  it('has 22 people, and marks count only where evidence supports them', () => {
    expect(EP.crew.length).toBe(EP.tags);
    const p = untilPower(['light', 'locks'], { all: true }), g = p.game;
    expect(g.mark('thiel', 'missing') && g.mark('rand', 'suspected') && g.mark('kool', 'healthy')).toBe(true);
    expect(g.mark('nobody', 'ill') || g.mark('kool', 'dead')).toBe(false);
    expect(g.facts('thiel')).toEqual(['thiel1', 'thiel2']);
    expect(finish(p, 'in', 'n23')).toMatchObject({ marked: 2, known: EP.crew.filter((c) => p.game.proofOf(c)).length });
  });
  it('the power board takes exactly two lines, and only after the lights went out', () => {
    const p = createPlayer();
    expect(p.game.setPower(['light', 'locks'])).toBe(false);
    p.game.state.flags.dark = true;
    for (const bad of [['light'], ['light', 'light'], ['light', 'locks', 'vent'], ['light', 'heat'], []]) expect(p.game.setPower(bad)).toBe(false);
    expect(p.game.setPower(['light', 'locks'])).toBe(true);
  });
});

describe('conditions', () => {
  it('ask for marks, chosen words and a number of things out of a list', () => {
    const s = newState(SIGNAL), three = { atLeast: 2, of: ['mark:tan=cabin', 'mark:novy=cabin', ['word', 'value:word=b']] };
    const see = () => [holds('mark:tan=cabin', s), holds('value:word=b', s), holds(three, s)];
    expect(see()).toEqual([false, false, false]);
    s.marks.tan = 'cabin';
    s.values.word = 'b';
    expect(see()).toEqual([true, true, false]);
    s.flags.word = true;
    expect(see()).toEqual([true, true, true]);
    s.marks.tan = 'aboard';
    expect([holds('mark:tan=cabin', s), holds('!mark:tan=cabin', s), holds(three, s)]).toEqual([false, true, false]);
  });
});

describe('texts', () => {
  for (const lang of ['en', 'ru']) for (const [mode, EP] of Object.entries(MODES)) it(`${lang}, ${mode}: everything the episode names has its words`, () => {
    const w = mode === 'investigation' ? words(lang) : layered(words(lang), words(lang, mode)), own = words(lang, mode === 'investigation' ? 'incident' : mode), missing = []; // own: what the mode itself brings
    const need = (o, ...path) => { if (path.reduce((v, k) => (v === undefined ? v : v[k]), o) === undefined) missing.push(path.join('.')); };
    const known = Object.fromEntries(['if', 'flag', 'set', 'item', 'take', 'goal', 'say', 'by', 'sound', 'at', 'reach', 'scene', 'power', 'door', 'open', 'threat', 'unless', 'calm', 'checkpoint', 'note', 'kit', 'n', 'trust', 'add', 'who', 'mode', 'to', 'zone', 'ring', 'hide', 'tip', 'end', 'heal'].map((k) => [k, 1])); // what engine/game.js can do
    function effects(list) {
      for (const d of list || []) {
        for (const k of Object.keys(d)) if (!known[k]) missing.push('effect ' + k);
        if (d.say) { need(w, 'say', d.say); need(w, 'who', d.by); }
        if (d.note) { need(w, 'note', d.note, 'title'); need(w, 'note', d.note, 'text'); }
        for (const i of [d.item, d.kit]) if (i) need(w, 'item', i, 'got');
        if (d.trust) { need(w, 'who', d.trust); if (!d.add) missing.push('trust ' + d.trust); }
        if (d.who && !(EP.movers[d.who] && EP.movers[d.who].modes[d.mode])) missing.push('mode ' + d.who + ' ' + d.mode);
        if (d.ring && !EP.phones[d.ring]) missing.push('phone ' + d.ring);
        if (d.hide && !EP.spots.some((s) => s.id === d.hide && s.hide)) missing.push('hide ' + d.hide);
      }
    }
    for (const s of EP.spaces) need(w, 'place', s.id);
    for (const g of Object.keys(EP.goals)) need(w, 'goal', g);
    for (const s of EP.spots) { need(w, 'do', s.label || s.id); if (s.why) need(w, 'refuse', s.why); if (s.person) need(w, 'who', s.person); effects(s.do); if (s.note) { need(w, 'note', s.note, 'title'); need(w, 'note', s.note, 'text'); } if (s.item) need(w, 'item', s.item, 'got'); for (const e of s.do || []) if (e.say) need(w, 'say', e.say); }
    for (const x of EP.ways) need(w, 'do', x.id);
    for (const c of EP.cams) need(w, 'cam', c.id);
    for (const i of EP.examine) need(w, 'item', i, 'look');
    for (const m of Object.values(EP.movers)) effects(m.taken);
    for (const e of EP.events) effects(e.do);
    for (const e of EP.events) for (const d of e.do) { if (d.say) { need(w, 'say', d.say); need(w, 'who', d.by); } if (d.goal) need(w, 'goal', d.goal); if (d.item) need(w, 'item', d.item, 'got'); }
    for (const c of EP.crew) { need(w, 'crew', c.id, 'name'); need(w, 'crew', c.id, 'job'); for (const f of c.facts || []) need(w, 'fact', f.id); }
    for (const m of EP.marks) need(w, 'mark', m);
    for (const l of EP.lines) { need(w, 'line', l, 'name'); need(w, 'line', l, 'gives'); }
    for (const [id, t] of Object.entries(EP.talks)) {
      const used = new Set();
      for (const node of Object.values(t.nodes)) { effects(node.do); for (const o of node.options) effects(o.do); }
      for (const [n, node] of Object.entries(t.nodes)) { need(w, 'talk', id, n); need(w, 'who', node.by); used.add(n); for (const o of node.options) { need(w, 'talk', id, n + '_' + o.id); used.add(n + '_' + o.id); for (const [to] of Array.isArray(o.to) ? o.to : o.to ? [[o.to]] : []) if (!t.nodes[to]) missing.push(id + ' leads to ' + to); } }
      for (const k of Object.keys(own.talk[id] || {})) if (!used.has(k)) missing.push('unused: talk.' + id + '.' + k);
      for (const s of t.start) if (!t.nodes[s.node]) missing.push(id + ' starts at ' + s.node);
    }
    expect(missing).toEqual([]);
  });
  it('every step takes part in the story: no option leads nowhere, every conversation ends', () => {
    for (const [id, t] of Object.values(MODES).flatMap((e) => Object.entries(e.talks))) for (const [n, node] of Object.entries(t.nodes)) expect([id, n, node.options.some((o) => !o.when)]).toEqual([id, n, true]);
  });
  it('a fixed step of the test is a fixed step of the game', () => { expect(DT).toBeLessThanOrEqual(0.1); });
});
