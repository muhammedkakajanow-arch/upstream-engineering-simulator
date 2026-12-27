// The small drawing of the preventers beside the board of their control unit (ROADMAP 1h.7c).
import { describe, expect, it } from 'vitest';
import { moduleById } from '../src/ops/index.js';
import { act, createTraining, trainingView, wait } from './opsPlayer.js';
import { stackOf } from '../src/ui/stackSide.js';
import { actionsOf, pointOf, wantedOf } from '../src/hands/points.js';

const shown = (t) => stackOf(trainingView(t).scene);
describe('the drawing of the preventers', () => {
  const closing = moduleById('closing');
  it('shows everything open around the pipe at the beginning, and each element where the lever sends it', () => {
    const t = createTraining(closing, 'dark', { seed: 1 }), a = shown(t);
    expect(a).toMatchObject({ pipe: true, annular: { state: 'open' }, ram_pipe: { state: 'open' }, ram_blind: { state: 'open' } });
    act(t, 'setAnnular', 1); wait(t, 1);
    expect(shown(t).annular.state).toBe('between');
    expect(shown(t).annular.edge).toBeLessThan(a.annular.edge);
    wait(t, 5);
    const b = shown(t);
    expect(b.annular.state).toBe('shut');
    expect(b.annular.edge).toBeGreaterThan(0); // around the pipe, not through it
    expect(b.ram_pipe).toEqual(a.ram_pipe);
  });
  it('lets the blind rams meet in the middle of an empty hole, while the hollows of the pipe rams leave a gap', () => {
    const t = createTraining(closing, 'practice', { seed: 1 });
    act(t, 'coverUp'); act(t, 'setBlindRams', 1); act(t, 'setPipeRams', 1); wait(t, 12);
    const s = shown(t);
    expect(s.pipe).toBe(false);
    expect(s.ram_blind).toEqual({ edge: 0, state: 'shut' });
    expect(s.ram_pipe.state).toBe('shut');
    expect(s.ram_pipe.edge).toBeGreaterThan(3);
  });
});
describe('its levers under the hands', () => {
  it('go straight to each of their places, from the left to the right', () => {
    const t = createTraining(moduleById('closing'), 'practice', { seed: 1 }), ways = () => actionsOf(pointOf('closing', 'lever_annular'), trainingView(t).controls).map((a) => [a.sign, a.arg]);
    expect(ways()).toEqual([['■', 0], ['▶', 1]]);
    act(t, 'setAnnular', 0);
    expect(ways()).toEqual([['◀', -1], ['▶', 1]]);
    act(t, 'setAnnular', 1);
    expect(ways()).toEqual([['◀', -1], ['■', 0]]);
    expect(wantedOf(actionsOf(pointOf('closing', 'lever_annular'), trainingView(t).controls), { cmd: 'setAnnular', arg: -1 })).toMatchObject({ arg: -1 });
  });
});
