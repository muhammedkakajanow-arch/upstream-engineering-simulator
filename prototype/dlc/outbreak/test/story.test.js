// Episode 1 played through without a screen, to both outcomes.
import { describe, expect, it } from 'vitest';
import { EPISODE as EP } from '../content/incident/episode1.js';
import { finish, untilPower } from './story.js';

const PAIRS = EP.lines.flatMap((a, i) => EP.lines.slice(i + 1).map((b) => [a, b]));

describe('the episode can be played to its end', () => {
  it('with any two of the four power lines', () => {
    for (const pair of PAIRS) expect([pair, finish(untilPower(pair), 'in', 'n23')]).toEqual([pair, expect.objectContaining({ electrician: 'in', count: '23' })]);
  });
  it('to both outcomes, and the hidden trace counts only for those who found it', () => {
    const a = finish(untilPower(['light', 'locks'], { all: true }), 'out', 'n23tag'), b = finish(untilPower(['vent', 'cams']), 'in', 'n22');
    expect(a).toMatchObject({ electrician: 'out', count: '23tag', trace: true });
    expect(b).toMatchObject({ electrician: 'in', count: '22', trace: false });
  });
  it('the same actions always give the same course', () => {
    const run = () => { const p = untilPower(['light', 'vent'], { all: true }); finish(p, 'out', 'n23'); return JSON.stringify([p.log, p.game.state]); };
    expect(run()).toBe(run());
  });
  it('the shore does not hear about tag 23 from somebody without it', () => {
    const p = untilPower(['light', 'locks']);
    p.repairLine(); p.goUse('w-out', { gait: 'quiet' }); p.goUse('s-rand'); p.talk(['decide', 'in', 'go']); p.wait(1); p.goUse('s-radio');
    p.game.choose('tell');
    expect(p.game.options()).toEqual(['n22', 'n23', 'unknown']);
  });
});
