// The plan drawing beside the choke manifold (ROADMAP 1h.7c2): how the valves stand and how far the mud gets.
import { describe, expect, it } from 'vitest';
import { moduleById } from '../src/ops/index.js';
import { LINES } from '../src/ops/modules/manifold.js';
import { linesOf } from '../src/ui/manifoldSide.js';
import { act, createTraining, trainingView, wait } from './opsPlayer.js';

const shown = (t) => linesOf(trainingView(t).scene);
describe('the drawing of the three lines', () => {
  const manifold = moduleById('manifold');
  it('shows the mud in the one line that is open, and nothing behind a shut valve', () => {
    const s = shown(createTraining(manifold, 'practice', { seed: 1 }));
    for (const n of LINES.far) expect(s.valves[n]).toBe('open');
    for (const n of [...LINES.hand, ...LINES.middle, 9]) expect(s.valves[n]).toBe('shut');
    expect(s.pieces.far.every((p) => p === 'flow')).toBe(true);
    expect(s.pieces.hand[0]).toBe('stands'); // open to the inlet as far as the first valve
    expect(s.pieces.hand.slice(1).every((p) => p === 'cut')).toBe(true);
    expect(s).toMatchObject({ out: 'flow', flare: 'cut' });
  });
  it('lets the mud into a line only when all its valves are open', () => {
    const t = createTraining(manifold, 'practice', { seed: 1 });
    act(t, 'open1'); wait(t, 0.3);
    expect(shown(t).valves[1]).toBe('between');
    act(t, 'open2'); wait(t, 4);
    expect(shown(t).pieces.hand).toEqual(['stands', 'stands', 'stands', 'cut']);
    act(t, 'open3'); wait(t, 4);
    expect(shown(t).pieces.hand.every((p) => p === 'flow')).toBe(true);
  });
  it('has no way out when the last line is shut, and shows the flare line when its valve is open', () => {
    const t = createTraining(manifold, 'practice', { seed: 1 });
    act(t, 'open9'); wait(t, 4);
    expect(shown(t).flare).toBe('flow');
    act(t, 'shut6'); wait(t, 4);
    expect(shown(t)).toMatchObject({ out: 'cut', flare: 'cut', valves: { 6: 'shut' } });
    expect(shown(t).pieces.far).toEqual(['stands', 'stands', 'stands', 'cut']);
  });
});
