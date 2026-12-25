// The picture of the quarters has to agree with the plan the player walks on.
import { describe, expect, it } from 'vitest';
import { EPISODE as EP } from '../content/incident/episode1.js';
import { wallPieces } from '../world/quarters.js';

const doors = EP.doors.filter((d) => d.zone === 'quarters'), pieces = wallPieces(EP.plan, doors), y = EP.plan.floor.y;
const wallAt = (side, at, along, height) => pieces.some(([axis, line, a, b, lo, hi]) => axis === side && Math.abs(line - at) < 0.1 && along > a && along < b && height > lo && height < hi);

describe('walls of the quarters', () => {
  it('leave every door and passage free and close above it', () => {
    for (const d of [...doors, ...EP.passages]) {
      const [at, along] = d.side === 'x' ? [d.at[1], d.at[0]] : [d.at[0], d.at[1]];
      expect(wallAt(d.side, at, along, y + 1), d.id).toBe(false);
      if (doors.includes(d)) expect(wallAt(d.side, at, along, y + 2.3), d.id + ' above').toBe(true);
    }
  });
  it('are closed everywhere else', () => {
    for (const [axis, line, a, b] of EP.plan.walls) for (let t = a + 0.05; t < b; t += 0.1) {
      const door = doors.some((d) => d.side === axis && Math.abs((axis === 'x' ? d.at[1] : d.at[0]) - line) < 0.1 && Math.abs((axis === 'x' ? d.at[0] : d.at[1]) - t) < 0.6);
      if (!door) expect(wallAt(axis, line, t, y + 1), `${axis} ${line} ${t.toFixed(1)}`).toBe(true);
    }
  });
});
