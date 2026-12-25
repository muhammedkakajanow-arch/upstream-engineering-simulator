// Two stretches of the episode that several tests walk through.
import { expect } from 'vitest';
import { createPlayer } from './play.js';

/** From the boat landing to the moment the power is chosen. all: also looks at everything on the way. */
export function untilPower(power, { all = false } = {}) {
  const p = createPlayer(), g = p.game;
  p.tick();
  if (all) { expect(p.goUse('s-vild')).toBe('used'); p.talk(['who']); }
  expect(p.goUse('s-saar')).toBe('used');
  p.talk(['people', 'ill', 'line', 'part', 'ok']);
  p.tick();
  if (all) for (const id of ['s-board', 's-log', 's-save']) expect([id, p.goUse(id)]).toEqual([id, 'used']);
  expect(p.goUse('w-in')).toBe('used');
  if (all) for (const id of ['s-portions', 's-odell', 'd-cabin2', 's-diary', 's-kool', 'd-cabin4', 's-bunks', 's-boot']) { expect([id, p.goUse(id)]).toEqual([id, 'used']); p.talk(['who', 'rand', 'count', 'go']); }
  expect(p.goUse('d-store')).toBe('used');
  expect(p.goUse('s-part')).toBe('used');
  p.tick();
  expect(Object.values(g.state.power)).toEqual([false, false, false, false]);
  expect(p.goUse('s-bolt')).toBe('used');
  expect(p.goUse('w-fire-out')).toBe('used');
  expect(p.goUse('d-switch')).toBe('used');
  expect(p.goUse('s-lines')).toBe('used');
  expect(g.setPower(power)).toBe(true);
  p.wait(1);
  return p;
}
export function finish(p, choice, count) {
  expect(p.repairLine()).toBeGreaterThan(0);
  expect(p.goUse('w-out', { gait: 'quiet' })).toBe('used');
  expect(p.goUse('s-rand')).toBe('used');
  p.talk(['hand', 'press', 'decide', choice, 'go']);
  p.wait(1);
  expect(p.goUse('s-radio')).toBe('used');
  p.talk(['tell', count, 'end']);
  return p.game.state.over;
}
