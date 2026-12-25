// What hangs on the walls of the machinery module. The tools and some pictures are those of the first level; fiction, no rule of a real installation.
import { pictures as above } from '../incident/papers.js';

const Y = -4.4;
/** id, size in metres, middle on the wall, side it looks to. */
export const PAPERS = [
  ['plan', 0.42, 0.6, [11.27, Y + 1.6, 1.32], 'x+'], ['volt', 0.13, 0.12, [11.268, Y + 1.5, -1.72], 'x+'],
  ['roster', 0.42, 0.56, [13.68, Y + 1.58, 4.512], 'z-'], ['shift', 0.32, 0.22, [14.2, Y + 1.72, 4.512], 'z-'], ['calls', 0.3, 0.26, [14.2, Y + 1.42, 4.512], 'z-'],
  ['coffee', 0.22, 0.3, [13.2, Y + 1.6, 0.668], 'z+'], ['calendar', 0.34, 0.44, [17.032, Y + 1.6, 3.98], 'x-'], ['child', 0.3, 0.21, [16.2, Y + 1.25, 4.532], 'z-'],
  ['weld', 0.24, 0.34, [10.72, Y + 1.7, 4.532], 'z-'], ['log', 0.21, 0.3, [9.95, Y + 1.32, 4.512], 'z-'], ['names', 0.82, 0.78, [12.9, Y + 1.45, -7.8], 'x+'],
];

/** t: the tools; what comes back draws one paper: (w, h, words of the walls, all words). */
export const pictures = (t) => {
  const { plan, doors, doorWidth, INK, sheet, write, line, box, disc, noise, people } = t, { calendar, child, volt } = above(t);
  /** Something written by hand that nobody can read from here. */
  const scrawl = (x0, x1, y, n, color = '#2b4a8c', wild = 5) => { for (let i = 0; i < n; i++) { const yy = y + i * 15, e = x1 - noise(i + y) * (x1 - x0) * 0.4; line(color, 1.6, ...Array.from({ length: 22 }, (_, k) => [x0 + ((e - x0) * k) / 21, yy + (noise(i * 31 + k + y) - 0.5) * wild])); } };
  return {
    calendar, child, volt,
    plan(w, h, T, words) {
      sheet(w, h, '#f1f1ea');
      box('#0f6b3c', 0, 0, w, h * 0.09);
      write(T.plan, 8, h * 0.02, w - 16, h * 0.05, { weight: 700, color: '#fff', center: true });
      // north is at the top, as on the walkways
      const { x: X, z: Z } = plan.floor, k = Math.min((w - 40) / (X[1] - X[0]), (h * 0.72) / (Z[1] - Z[0])), p = (px, pz) => [w / 2 + (px - (X[0] + X[1]) / 2) * k, h * 0.5 + (pz - (Z[0] + Z[1]) / 2) * k];
      const c = (x0, x1, z0, z1, color) => { const [a, b] = p(x0, z0), [d, e] = p(x1, z1); box(color, a, b, d - a, e - b); };
      c(11.2, 12.8, Z[0], 4.6, '#cfe6d6'); c(11.2, 12.8, 4.6, Z[1], '#cfe6d6');
      for (const [axis, q, a, b] of plan.walls) line('#39444a', 2, axis === 'x' ? p(a, q) : p(q, a), axis === 'x' ? p(b, q) : p(q, b));
      for (const d of doors) { const u = doorWidth(d) / 2, [a, b] = d.at; line('#f1f1ea', 4, d.side === 'x' ? p(a - u, b) : p(a, b - u), d.side === 'x' ? p(a + u, b) : p(a, b + u)); }
      for (const z of [Z[0], Z[1]]) line('#138a4c', 5, p(11.5, z), p(12.5, z));
      const names = { generator: [9.05, -5.6], electrical: [9.05, -1.1], workshop: [9.05, 2.3], tank: [14.95, -6.9], compressor: [14.95, -2.4], duty: [14.95, 2.3], pumps: [14.6, 6.2] };
      for (const [r, q] of Object.entries(names)) { const [a, b] = p(...q); write(words.place(r), a - 2 * k, b, 4 * k, 11, { center: true }); }
      for (const [z0, z1] of [[-1.5, -7.6], [3.6, 7.7]]) { const [a, b] = [p(12, z0), p(12, z1)], s = Math.sign(b[1] - a[1]); line('#138a4c', 3.5, a, b); line('#138a4c', 3.5, [b[0] - 6, b[1] - 8 * s], b, [b[0] + 6, b[1] - 8 * s]); }
      disc('#c4302b', ...p(11.6, 1.3), 6);
      disc('#c4302b', 16, h * 0.945, 5);
      write(T.here, 27, h * 0.93, w - 40, 12, { weight: 600 });
    },
    roster(w, h, T) {
      sheet(w, h); write(T.roster[0], 16, 16, w - 32, 24, { weight: 700 }); write(T.roster[2], w * 0.5, 24, w * 0.5 - 14, 13, { color: '#5a6468' });
      T.roster[1].split('\n').forEach((name, i) => {
        const y = 62 + i * 41; write(name, 16, y, w * 0.4, 18); line('#9aa0a0', 1, [12, y + 28], [w - 12, y + 28]);
        // a stroke for every hour; the fourth name has got one too many, twice
        for (let q = 0; q < (i === 3 ? 6 : 4); q++) line(q > 3 ? '#a83a2c' : '#2b4a8c', 2.4, [w * 0.52 + q * 17, y + 1 + noise(i * 7 + q) * 3], [w * 0.52 + q * 17 + 4, y + 20]);
      });
    },
    shift(w, h) {
      box('#f7f5ee', 0, 0, w, h); box('#8ba3a6', 7, 7, w - 14, h - 14); box('#5d6b66', 7, h * 0.72, w - 14, h * 0.28 - 7);
      people([[34, 20, '#c4622d', '#6a6a68'], [68, 21, '#2c4a66', '#3a2a1c'], [104, 18, '#c4622d', '#1c1c1c'], [138, 21, '#3f5c4c', '#8a6a3c'], [172, 20, '#c4622d', '#4a3a2a'], [204, 20, '#2c4a66', '#1c1c1c']], h - 14);
    },
    calls(w, h) { sheet(w, h, '#f5e07a'); scrawl(14, w - 14, 24, Math.floor((h - 34) / 15)); },
    coffee(w, h, T) { sheet(w, h, '#f7f5ee'); const n = write(T.coffee[0], 10, 12, w - 20, 26, { weight: 700, center: true }), m = write(T.coffee[1], 12, n + 6, w - 24, 15); write(T.coffee[2], 12, m + 12, w - 24, 16, { weight: 600, color: '#a83a2c' }); },
    weld(w, h, T) { sheet(w, h, '#f0dc7c'); box('#1c2226', 0, 0, w, h * 0.42); box('#0f2a1c', w * 0.3, h * 0.12, w * 0.4, h * 0.18); disc('#dff3ff', w * 0.5, h * 0.21, 7); const n = write(T.weld[0], 8, h * 0.47, w - 16, 19, { weight: 700, center: true }); write(T.weld[1], 14, n + 8, w - 28, 14, { center: true }); },
    log(w, h) { sheet(w, h, '#efece0'); box('#8a6a45', 0, 0, w, 12); scrawl(12, w - 10, 32, 7, INK, 9); line(INK, 1.6, [12, 150], [w - 20, 150]); line(INK, 1.6, [12, 165], [w - 46, 165]); },
    // the names in the dust of the lid: written with a wet finger, over and over
    names(w, h, T) {
      box('#7f867f', 0, 0, w, h); for (let i = 0; i < 700; i++) box(i % 2 ? 'rgba(40,46,44,.12)' : 'rgba(210,212,200,.10)', noise(i) * w, noise(i + 0.5) * h, 4, 3);
      T.roster[1].split('\n').forEach((name, i) => { const y = 24 + i * 58; for (let q = 0; q < 6; q++) write(name, 20 + noise(i * 9 + q) * 14, y + (noise(i * 5 + q) - 0.5) * 12, w * 0.6, 34, { color: 'rgba(38,46,45,.16)' }); write(name, 26, y, w * 0.6, 34, { weight: 600, color: 'rgba(28,36,36,.85)' }); });
      const y = 24 + 6 * 58; line('rgba(28,36,36,.85)', 3, [22, y], [w * 0.55, y], [w * 0.55, y + 48], [22, y + 48], [22, y]);
      for (let i = 0; i < 9; i++) { const x = 40 + noise(i + 3) * (w - 80), y0 = 60 + noise(i + 11) * h * 0.6; line('rgba(38,46,45,.25)', 2, [x, y0], [x + 1, y0 + 40 + noise(i) * 90]); }
    },
  };
};
