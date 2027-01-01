// Furniture and equipment as parts that any level can use (ROADMAP D3.3, pure logic). Every part stands with the
// middle of its footprint at the origin, on the floor or on what it lies on, its front looks to +z.
// ILLUSTRATIVE (Class C) shapes: no real product, no dimension to build from. Fiction.
import { chance } from './mesh.js';
import { PLANT } from './plant.js';

const { sin, cos, PI, max, min, abs } = Math;
const STEEL = 0x9aa3a6, DARK = 0x2a3236, WHITE = 0xdcdcd4, WOOD = 0xa98a62, LIGHTWOOD = 0xc2a57c, RED = 0xa8281e, YELLOW = 0xd0a32c, GREEN = 0x2f7a55, BLUE = 0x3b5f86;
const smooth = (a, b, x) => { const t = max(0, min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Folds of cloth: a height around 0 for a place on the cloth in metres. */
const folds = (x, y, seed, k = 1) => (sin(x * 11 * k + seed * 3 + sin(y * 7 * k + seed) * 1.3) * 0.5 + sin(y * 17 * k - seed + sin(x * 9 * k) * 1.7) * 0.3 + sin((x + y) * 29 * k + seed * 5) * 0.2);

/** A cushion: w × h × d around its middle, thinner at the seams. */
function cushion(m, [x, y, z], w, h, d, color, seed = 1, layer = 'cloth') {
  const f = (s) => (u, v) => { const a = u * 2 - 1, b = v * 2 - 1, k = (1 - a ** 4) ** 0.5 * (1 - b ** 4) ** 0.5, c = 1 - 0.09 * (a * a * b * b); return [x + (a * w * c) / 2, y + s * (h / 2) * k * (1 + 0.16 * folds(u * w * 2, v * d * 2, seed)) + (s > 0 ? 0 : 0.15 * h * (1 - k)), z - (s * b * d * c) / 2]; };
  m.mark('cushion', { at: [x, y, z], w, h, d, seed, layer, color }, () => {
    m.sheet(12, 9, f(1), w, d, color, layer, { tint: (u, v) => 0.86 + 0.14 * smooth(0, 0.18, min(u, v, 1 - u, 1 - v)) });
    m.sheet(12, 9, f(-1), w, d, color, layer, { light: false });
  });
}
/** Cloth over a bed: from z0 to z1 across, hanging over the front edge. */
function duvet(m, x0, x1, z0, z1, y, color, { seed = 1, hang = 0.22, thick = 0.05, rough = 1, turn = 0 } = {}) {
  const W = x1 - x0, D = z1 - z0 + hang;
  m.mark('duvet', { x0, x1, z0, z1, y, hang, thick, rough, turn, seed, color }, () => m.sheet(26, 18, (q, v) => {
    const u = 1 - q, across = v * D, over = max(0, across - (z1 - z0)), k = smooth(0, 0.06, u) * smooth(0, 0.06, 1 - u), f = folds(u * W, across, seed) * 0.014 * rough;
    const e = turn ? turn * smooth(0.55, 1, u) * smooth(0.35, 0.9, v) : 0; // a corner thrown back
    return [x0 + W * u - e * 0.3 * W, y + thick * (0.35 + 0.65 * k) + f - over * 0.98 + (over > 0 ? 0.01 : 0) + e * 0.1, z0 + min(across, z1 - z0) + (over > 0 ? 0.02 + f * 1.6 + 0.012 * sin(u * 19 + seed) * (over / hang) : 0) - e * 0.25];
  }, W, D, color, 'cloth', { tint: (q, v) => 0.92 + 5 * folds((1 - q) * W, v * D, seed) * 0.014 * rough - 0.25 * smooth(0.8, 1, v) }));
}
/** Work clothes or a jacket on a hook: hangs from y down, front to +z. */
function hung(m, x, y, z, color, { long = 1.25, wide = 0.42, seed = 1, bands = true } = {}) {
  const legs = long > 1 ? 0.54 : 2, dark = (u, v) => 0.62 + 0.38 * smooth(0, 0.16, min(u, 1 - u)) - (v > legs ? 0.45 * (1 - smooth(0.01, 0.07, abs(u - 0.5))) : 0.12 * (1 - smooth(0, 0.02, abs(u - 0.5))));
  const f = (s) => (u, v) => { const a = u * 2 - 1, half = (wide / 2) * (0.3 + 0.62 * smooth(0, 0.12, v)) * (1 - 0.14 * smooth(0.3, 0.55, v) + 0.05 * sin(v * 9 + seed)), cleft = v > legs ? 0.05 * (1 - smooth(0, 0.16, abs(a))) * smooth(legs, legs + 0.08, v) : 0; return [x - a * half * s, y - v * long + 0.05 * (1 - abs(a)) * (1 - smooth(0, 0.1, v)), z + s * (0.03 + 0.085 * (1 - a * a) ** 0.6 * smooth(0, 0.12, v) - cleft) + folds(u * 0.6, v * long * 0.4, seed + s) * 0.026 * smooth(0.05, 0.3, v)]; };
  for (const s of [1, -1]) m.sheet(12, 16, f(s), wide, long, color, 'cloth', { light: s > 0, tint: (u, v) => dark(u, v) + folds(u * 0.6, v * long * 0.4, seed + s) * 0.3 });
  if (bands) for (const v of [0.42, 0.72]) { const g = f(1); m.sheet(12, 1, (u, w) => { const p = g(u, v + w * 0.04); return [p[0], p[1], p[2] + 0.004]; }, wide, 0.05, 0xc9cbb8, 'cloth', { light: false }); }
  // sleeves hang down at the sides
  for (const s of [1, -1]) {
    const w = wide * 0.44, drop = 0.6 + 0.03 * sin(seed + s), k = 0.02 * sin(seed * 2 + s * 1.4);
    m.tube([[x + s * w * 0.72, y - 0.12, z + 0.02], [x + s * (w + 0.025), y - 0.22, z + 0.03], [x + s * (w + 0.045 + k), y - 0.42, z + 0.045], [x + s * (w + 0.02), y - 0.06 - drop, z + 0.06]], 0.05, color, 'cloth', { sides: 8, bend: 0.06 });
    if (bands) m.tube([[x + s * (w + 0.044 + k), y - 0.43, z + 0.045], [x + s * (w + 0.038 + k), y - 0.475, z + 0.049]], 0.0525, 0xc9cbb8, 'cloth', { sides: 8, ends: false });
  }
  m.tube([[x, y + 0.02, z - 0.06], [x, y + 0.03, z], [x, y + 0.06, z + 0.02]], 0.006, STEEL, 'steel', { sides: 5 });
}
const boot = (m, x, z, turn, color = 0x2c2620, fall = null) => m.at(x, fall ? 0.05 : 0, z, turn, () => {
  m.box([-0.048, 0, -0.13], [0.048, 0.022, 0.15], 0x15130f, 'rubber', { r: 0.008 });
  m.sheet(9, 6, (u, v) => { const w = u * 2 * PI, k = v; const toe = max(0, cos(w)); return [sin(w) * (0.047 - 0.004 * k), 0.02 + k * (0.24 - 0.15 * toe ** 0.6 * (k > 0.35 ? 1 : 0)), -0.03 + cos(w) * (0.1 + 0.07 * toe - (toe > 0 ? 0.1 * smooth(0.3, 0.75, k) : 0))]; }, 0.4, 0.25, color, 'leather', { light: false, both: true });
}, fall);
const mug = (m, x, y, z, color = WHITE, turn = 0.6) => m.at(x, y, z, turn, () => m.turn(0, 0, [[0.026, 0], [0.036, 0.004], [0.038, 0.09], [0.034, 0.09], [0.032, 0.02], [0, 0.018]], color, 'plain', { sides: 12 }).tube([[0.036, 0.075, 0], [0.062, 0.068, 0], [0.062, 0.03, 0], [0.037, 0.02, 0]], 0.005, color, 'plain', { sides: 5, bend: 0.014 }));
const plates = (m, x, y, z, n, color = WHITE) => { for (let i = 0; i < n; i++) m.turn(x, z, [[0.05, y + i * 0.013], [0.1, y + 0.004 + i * 0.013], [0.122, y + 0.016 + i * 0.013], [0.118, y + 0.017 + i * 0.013], [0.08, y + 0.008 + i * 0.013], [0, y + 0.007 + i * 0.013]], color, 'plain', { sides: 16 }); };
const paper = (m, x, y, z, turn, color = 0xe2dfd2, w = 0.21, d = 0.297) => m.at(x, y, z, turn, () => m.quad([-w / 2, 0.002, d / 2], [w / 2, 0.003, d / 2], [w / 2, 0.002, -d / 2], [-w / 2, 0.004, -d / 2], color, 'card', { light: false }));
const bottle = (m, x, y, z, color = 0x9fb7bd, h = 0.22, r = 0.032) => m.turn(x, z, [[r * 0.8, y], [r, y + 0.01], [r, y + h * 0.62], [r * 0.4, y + h * 0.82], [r * 0.4, y + h * 0.95], [r * 0.48, y + h * 0.95], [r * 0.48, y + h], [0, y + h]], color, 'plain', { sides: 10 });
const can = (m, x, y, z, color, r = 0.05, h = 0.115) => m.turn(x, z, [[r, y], [r, y + h - 0.004], [r * 0.93, y + h], [0, y + h - 0.003]], color, 'steel', { sides: 10 });
const book = (m, x, y, z, turn, color, w = 0.14, h = 0.028, d = 0.21) => m.at(x, y, z, turn, () => m.box([-w / 2, 0, -d / 2], [w / 2, h, d / 2], color, 'card', { r: 0.003 }).box([-w / 2 + 0.006, 0.004, -d / 2 - 0.0005], [w / 2 + 0.0008, h - 0.004, d / 2 + 0.0005], 0xe0dac6, 'card'));
const feet = (m, w, d, h, r = 0.016, color = DARK) => { for (const x of [-w / 2, w / 2]) for (const z of [-d / 2, d / 2]) m.tube([[x, 0, z], [x, h, z]], r, color, 'paint', { sides: 7 }); };
const handle = (m, x, y, z, w = 0.12, upright = false) => m.tube(upright ? [[x, y - w / 2, z], [x, y - w / 2, z + 0.028], [x, y + w / 2, z + 0.028], [x, y + w / 2, z]] : [[x - w / 2, y, z], [x - w / 2, y, z + 0.028], [x + w / 2, y, z + 0.028], [x + w / 2, y, z]], 0.006, 0xb9bfc0, 'steel', { sides: 6, bend: 0.01, ends: false });
/** A front of doors or drawers: [[x0, x1, y0, y1, 'l' | 'r' | 'd'], ...]; l, r: side of the handle, d: drawer. */
const fronts = (m, z, list, color, layer = 'paint') => { for (const [x0, x1, y0, y1, k] of list) { m.box([x0 + 0.003, y0 + 0.003, z], [x1 - 0.003, y1 - 0.003, z + 0.018], color, layer, { r: 0.004, skip: 'z-', flip: layer === 'wood' }); if (k === 'd') handle(m, (x0 + x1) / 2, (y0 + y1) / 2 + 0.02, z + 0.018, 0.14); else if (k) handle(m, k === 'l' ? x0 + 0.05 : x1 - 0.05, y0 + (y1 - y0) * (y1 < 1.2 ? 0.8 : 0.5), z + 0.018, 0.13, true); } };

export const PARTS = {
  bench(m, { w = 1.4, d = 0.35, h = 0.45, color = LIGHTWOOD }) {
    for (let i = 0; i < 3; i++) m.box([-w / 2, h - 0.035, -d / 2 + i * (d / 3) + 0.006], [w / 2, h, -d / 2 + (i + 1) * (d / 3) - 0.006], color, 'wood', { r: 0.006 });
    for (const x of [-w / 2 + 0.15, w / 2 - 0.15]) m.tube([[x, 0.005, -d / 2 + 0.03], [x, h - 0.05, -d / 2 + 0.03], [x, h - 0.05, d / 2 - 0.03], [x, 0.005, d / 2 - 0.03]], 0.016, DARK, 'paint', { sides: 7, bend: 0.04 });
  },
  chair(m, { color = 0x44606b, layer = 'plain' }) {
    m.sheet(8, 12, (u, v) => { const x = (u - 0.5) * 0.42 * (1 - 0.12 * smooth(0.5, 1, v)), a = smooth(0.42, 0.58, v); const y = 0.44 + (v < 0.5 ? 0.02 * cos(v * 6.3) - 0.03 * (1 - (2 * u - 1) ** 2) : 0) + a * (v - 0.5) * 0.82, z = 0.2 - min(v, 0.5) * 0.8 - a * (v - 0.5) * 0.18 - 0.03 * a * (1 - (2 * u - 1) ** 2); return [x, y, z]; }, 0.42, 0.8, color, layer, { both: true, light: false });
    for (const s of [-1, 1]) m.tube([[s * 0.2, 0.01, 0.2], [s * 0.17, 0.42, 0.16], [s * 0.17, 0.42, -0.16], [s * 0.2, 0.01, -0.22]], 0.011, STEEL, 'steel', { sides: 7, bend: 0.03 });
    m.tube([[-0.17, 0.42, 0.1], [0.17, 0.42, 0.1]], 0.009, STEEL, 'steel', { sides: 6 }).tube([[-0.17, 0.42, -0.14], [0.17, 0.42, -0.14]], 0.009, STEEL, 'steel', { sides: 6 });
  },
  office(m, { color = 0x2f3a40 }) {
    for (let i = 0; i < 5; i++) { const a = (i / 5) * 2 * PI + 0.3; m.tube([[0, 0.09, 0], [sin(a) * 0.28, 0.06, cos(a) * 0.28]], [0.022, 0.014], DARK, 'plain', { sides: 6 }).turn(sin(a) * 0.28, cos(a) * 0.28, [[0, 0], [0.025, 0.004], [0.028, 0.028], [0.02, 0.055], [0, 0.056]], 0x15181a, 'rubber', { sides: 8 }); }
    m.tube([[0, 0.09, 0], [0, 0.42, 0]], 0.025, STEEL, 'steel', { sides: 9 });
    cushion(m, [0, 0.46, 0], 0.48, 0.1, 0.47, color, 2); cushion(m, [0, 0.46, 0], 0.46, 0.09, 0.46, color, 3);
    m.at(0, 0.82, -0.23, 0, () => m.at(0, 0, 0, 0, () => cushion(m, [0, 0, 0], 0.44, 0.09, 0.56, color, 4), [PI / 2 - 0.1, 0]));
    m.tube([[0, 0.44, -0.12], [0, 0.44, -0.27], [0, 0.75, -0.3]], 0.016, DARK, 'plain', { sides: 7, bend: 0.05 });
  },
  table(m, { w = 1.3, d = 0.7, h = 0.75, color = LIGHTWOOD, legs = DARK }) {
    m.box([-w / 2, h - 0.028, -d / 2], [w / 2, h, d / 2], color, 'wood', { r: 0.006, fine: 1.3 }).box([-w / 2 + 0.06, h - 0.075, -d / 2 + 0.06], [w / 2 - 0.06, h - 0.028, d / 2 - 0.06], legs, 'paint', { skip: 'y+' });
    feet(m, w - 0.14, d - 0.14, h - 0.04, 0.02, legs);
  },
  desk(m, { w = 1.6, d = 0.8, h = 0.75, color = LIGHTWOOD, drawers = 1 }) {
    m.box([-w / 2, h - 0.03, -d / 2], [w / 2, h, d / 2], color, 'wood', { r: 0.006, fine: 1.4 });
    const x = (w / 2 - 0.45) * drawers;
    m.box([-w / 2 + 0.01, 0, -d / 2 + 0.02], [-w / 2 + 0.035, h - 0.03, d / 2 - 0.04], color, 'wood').box([w / 2 - 0.035, 0, -d / 2 + 0.02], [w / 2 - 0.01, h - 0.03, d / 2 - 0.04], color, 'wood').box([-w / 2 + 0.035, 0.3, -d / 2 + 0.03], [w / 2 - 0.035, h - 0.03, -d / 2 + 0.045], color, 'wood');
    m.box([x + 0.01, 0.06, -d / 2 + 0.06], [x + 0.43, h - 0.03, d / 2 - 0.07], color, 'wood', { skip: 'y+' });
    fronts(m, d / 2 - 0.07, [[x + 0.01, x + 0.43, 0.07, 0.36, 'd'], [x + 0.01, x + 0.43, 0.36, 0.54, 'd'], [x + 0.01, x + 0.43, 0.54, h - 0.035, 'd']], 0xb3926a, 'wood');
  },
  /** A bed on a steel frame. made: 'neat', 'slept', 'bare' (somebody lies there: only sheet and pillow), 'none'; chest: drawers below. Head at -x. */
  bunk(m, { w = 1.9, d = 1.0, h = 0.5, made = 'slept', color = 0x54718c, seed = 1, chest = false, curtain = false, upper = false, room = 2.4, free = false }) {
    const y = h - 0.17, side = (yy) => {
      m.box([-w / 2, yy - 0.07, d / 2 - 0.03], [w / 2, yy + 0.05, d / 2], LIGHTWOOD, 'wood', { r: 0.006 });
      if (free) m.box([-w / 2, yy - 0.07, -d / 2 - 0.02], [w / 2, yy + 0.05, -d / 2 + 0.005], LIGHTWOOD, 'wood', { r: 0.006 });
      m.box([-w / 2 + 0.03, yy - 0.05, -d / 2], [w / 2 - 0.03, yy - 0.02, d / 2 - 0.03], DARK, 'paint', { skip: 'z-z+' });
      m.box([-w / 2 + 0.035, yy, -d / 2 + 0.01], [w / 2 - 0.035, yy + 0.17, d / 2 - 0.035], 0xcfcbbd, 'cloth', { r: 0.035, fine: 1.2 });
    }, tall = upper ? room - 0.45 : 0.95;
    side(y);
    m.box([-w / 2 - 0.0, 0, -d / 2], [-w / 2 + 0.03, tall, d / 2], LIGHTWOOD, 'wood', { r: 0.006 }).box([w / 2 - 0.03, 0, -d / 2], [w / 2, upper ? tall : 0.72, d / 2], LIGHTWOOD, 'wood', { r: 0.006 });
    if (chest) { m.box([-w / 2 + 0.03, 0.05, -d / 2 + 0.05], [w / 2 - 0.03, y - 0.07, d / 2 - 0.05], 0x9a7d58, 'wood', { skip: 'y+' }); fronts(m, d / 2 - 0.05, [[-w / 2 + 0.03, 0, 0.05, y - 0.07, 'd'], [0, w / 2 - 0.03, 0.05, y - 0.07, 'd']], 0xb3926a, 'wood'); }
    const bed = (top, k, s) => {
      if (k === 'none') return;
      if (k === 'folded') { cushion(m, [-w / 2 + 0.3, top + 0.05, 0], 0.42, 0.1, d - 0.34, 0xdedcd2, s); m.box([w / 2 - 0.62, top, -0.27], [w / 2 - 0.16, top + 0.05, 0.27], color, 'cloth', { r: 0.02 }).box([w / 2 - 0.615, top + 0.05, -0.268], [w / 2 - 0.165, top + 0.1, 0.268], color, 'cloth', { r: 0.02 }); return; }
      cushion(m, [-w / 2 + 0.3, top + 0.055, -0.02], 0.42, 0.13, d - 0.3, 0xdedcd2, s);
      if (k === 'neat') { duvet(m, -w / 2 + 0.55, w / 2 - 0.05, -d / 2 + 0.02, d / 2 - 0.04, top, color, { seed: s, hang: 0, thick: 0.02, rough: 0.15 }); m.box([w / 2 - 0.55, top + 0.03, -0.24], [w / 2 - 0.14, top + 0.1, 0.24], 0x7a4b3e, 'cloth', { r: 0.02 }); }
      if (k === 'slept') duvet(m, -w / 2 + 0.42, w / 2 - 0.05, -d / 2 + 0.02, d / 2 - 0.04, top, color, { seed: s, rough: 2.2, turn: 0.9, hang: 0.2 });
    };
    bed(h, made, seed);
    if (upper) {
      const top = 1.45;
      side(top);
      bed(top + 0.17, upper, seed + 4);
      for (const z of [d / 2 - 0.02]) m.tube([[-w / 2 + 0.05, top + 0.2, z], [-w / 2 + 0.05, top + 0.42, z], [w / 2 - 0.55, top + 0.42, z], [w / 2 - 0.55, top + 0.2, z]], 0.012, STEEL, 'steel', { sides: 7, bend: 0.05 });
      for (const x of [w / 2 - 0.42, w / 2 - 0.12]) m.tube([[x, 0.02, d / 2 + 0.05], [x, top + 0.45, d / 2 + 0.02]], 0.013, STEEL, 'steel', { sides: 7 });
      for (let i = 1; i < 6; i++) m.tube([[w / 2 - 0.42, i * 0.27, d / 2 + 0.048], [w / 2 - 0.12, i * 0.27, d / 2 + 0.048]], 0.011, STEEL, 'steel', { sides: 6 });
    }
    if (curtain) PARTS.curtain(m, { w: w * 0.34, h: 1.2, x: -w / 2 + 0.38, y: upper ? 0.35 : 0.6, z: d / 2 + 0.02, color: 0x6a7f6f, seed });
    // reading lamp and a socket at the head
    m.box([-w / 2 + 0.05, 1.02, -d / 2 + 0.0], [-w / 2 + 0.3, 1.09, -d / 2 + 0.06], WHITE, 'plain', { r: 0.012, skip: 'z-' });
  },
  curtain(m, { w = 1, h = 1.4, x = 0, y = 0, z = 0, color = 0x6a7f6f, seed = 1, waves = 7, thin = 1 }) {
    m.mark('curtain', { w, h, x, y, z, seed, waves, thin, color }, () => m.sheet(max(12, waves * 6), 5, (u, v) => [x + (u - 0.5) * w * (1 + 0.04 * v * sin(seed)), y + h * (1 - v), z + 0.028 * thin * sin(u * waves * 2 * PI + seed + 0.5 * sin(v * 2 + seed)) * (0.6 + 0.5 * v)], w, h, color, 'cloth', { both: true, tint: (u) => 0.72 + 0.28 * (0.5 + 0.5 * sin(u * waves * 2 * PI + seed)) }));
    m.tube([[x - w / 2 - 0.06, y + h + 0.012, z], [x + w / 2 + 0.06, y + h + 0.012, z]], 0.01, STEEL, 'steel', { sides: 6 });
  },
  wardrobe(m, { w = 1, d = 0.6, h = 2, color = LIGHTWOOD, ajar = 0 }) {
    m.box([-w / 2, 0.06, -d / 2], [w / 2, h, d / 2 - 0.02], color, 'wood', { r: 0.005, flip: true }).box([-w / 2 + 0.03, 0, -d / 2 + 0.03], [w / 2 - 0.03, 0.06, d / 2 - 0.05], DARK, 'rubber', { skip: 'y+y-' });
    const leaf = (x0, x1, k) => { fronts(m, 0, [[x0, x1, 0.07, h - 0.01, k]], 0xb3926a, 'wood'); for (let i = 0; i < 8; i++) m.box([x0 + 0.09, h - 0.5 + i * 0.04, 0.018], [x1 - 0.09, h - 0.485 + i * 0.04, 0.024], 0x7d6344, 'wood', { skip: 'z-' }); };
    m.at(0, 0, d / 2 - 0.02, 0, () => leaf(-w / 2, 0, 'r'));
    m.at(w / 2, 0, d / 2 - 0.02, ajar / (PI / 2), () => leaf(-w / 2, 0, 'l'));
  },
  /** Steel lockers; names: number of doors. */
  lockers(m, { w = 2, d = 0.5, h = 1.9, n = 4, color = 0x5d7f8b, ajar = -1 }) {
    m.box([-w / 2, 0.1, -d / 2], [w / 2, h, d / 2 - 0.02], color, 'paint', { r: 0.004 });
    feet(m, w - 0.1, d - 0.12, 0.1, 0.015);
    for (let i = 0; i < n; i++) {
      const x0 = -w / 2 + (w / n) * i, x1 = x0 + w / n, door = () => {
        m.box([x0 + 0.006, 0.115, 0], [x1 - 0.006, h - 0.015, 0.018], color, 'paint', { r: 0.004 });
        for (let k = 0; k < 5; k++) for (const y of [0.25, h - 0.32]) m.box([x0 + 0.12, y + k * 0.028, 0.018], [x1 - 0.12, y + 0.01 + k * 0.028, 0.0235], 0x31464e, 'paint', { skip: 'z-' });
        m.box([x1 - 0.09, 0.98, 0.018], [x1 - 0.06, 1.1, 0.034], STEEL, 'steel', { r: 0.004 }).box([x0 + 0.17, h - 0.44, 0.018], [x1 - 0.17, h - 0.4, 0.021], WHITE, 'plain', { skip: 'z-' });
      };
      if (i === ajar) m.at(x0, 0, d / 2 - 0.02, 0, () => m.at(0, 0, 0, -0.32, () => m.at(-x0, 0, 0, 0, door))); else m.at(0, 0, d / 2 - 0.02, 0, door);
    }
    for (let i = 0; i < 3; i++) { const x = -w / 2 + 0.3 + i * 0.62; if (i !== 1) m.box([x - 0.19, h, -0.17], [x + 0.19, h + 0.2 + i * 0.03, 0.14], 0xa98d63, 'card', { r: 0.004 }); }
  },
  /** Open shelving. fill: 'store', 'linen', 'mixed' or none; free: [from, to, level] stays empty (metres from the left). */
  shelf(m, { w = 2, d = 0.5, h = 1.9, levels = 4, fill = 'store', free = null, seed = 1, color = 0x8c979b }) {
    for (let i = 0; i <= levels; i++) { const y = i === levels ? h - 0.035 : 0.09 + ((h - 0.125) * i) / levels; m.box([-w / 2, y, -d / 2], [w / 2, y + 0.035, d / 2], color, 'paint', { r: 0.004, fine: 1.2 }); }
    for (const x of [-w / 2, ...(w > 2.2 ? [0] : []), w / 2]) for (const z of [-d / 2, d / 2]) m.box([x - 0.02, 0, z - 0.02], [x + 0.02, h + 0.01, z + 0.02], 0x59656a, 'paint', { r: 0.003 });
    if (!fill) return;
    for (let i = 0; i < levels; i++) {
      const y = 0.125 + ((h - 0.125) * i) / levels, room = (h - 0.125) / levels - 0.05;
      for (let x = -w / 2 + 0.06, k = 0; x < w / 2 - 0.2; k++) {
        const c = chance(seed * 31 + i * 7 + k), c2 = chance(seed * 17 + i * 13 + k * 3), left = w / 2 - 0.05 - x, inFree = free && i === free[2] && x + w / 2 < free[1] && x + w / 2 + 0.4 > free[0];
        if (inFree) { x = free[1] - w / 2 + 0.02; continue; }
        if (c < 0.13) { x += 0.22; continue; }
        if (fill === 'linen') { const n = 2 + Math.floor(c2 * 3); for (let q = 0; q < n && (q + 1) * 0.06 < room; q++) m.box([x, y + q * 0.06, -d / 2 + 0.06], [x + 0.32, y + q * 0.06 + 0.055, d / 2 - 0.05], [0xd6d3c6, 0x8fa3ad, 0xcfc4a8][(q + k) % 3], 'cloth', { r: 0.02 }); x += 0.37; } else if (c < 0.5) { // a carton
          const bw = min(left, 0.3 + c2 * 0.18), bh = min(room, 0.18 + c * 0.35);
          m.at(x + bw / 2, y, (c2 - 0.5) * 0.04, (c - 0.3) * 0.1, () => m.box([-bw / 2, 0, -d / 2 + 0.05], [bw / 2, bh, d / 2 - 0.05], [0xa98d63, 0x9c8058, 0xb39a72][k % 3], 'card', { r: 0.004 }).box([-0.025, bh, -d / 2 + 0.05], [0.025, bh + 0.001, d / 2 - 0.05], 0xc8b88e, 'plain', { skip: 'y-' }).box([-bw / 2 + 0.05, bh * 0.35, d / 2 - 0.05], [-bw / 2 + 0.16, bh * 0.7, d / 2 - 0.049], 0xdedacb, 'card', { skip: 'z-' }));
          x += bw + 0.04;
        } else if (c < 0.72) { // tins
          const n = min(4, Math.floor(left / 0.11)); for (let q = 0; q < n; q++) for (let r = 0; r < 2; r++) if (chance(q * 5 + r + k + i) > 0.15) can(m, x + 0.055 + q * 0.108, y + (chance(q + r * 3 + k) > 0.6 && room > 0.26 ? 0.116 : 0), d / 2 - 0.09 - r * 0.12, [0x9d3b2c, 0x3f7a55, 0xc9a63a, 0x44617c][(k + i + (seed % 3)) % 4]);
          for (let q = 0; q < n; q++) for (let r = 0; r < 2; r++) can(m, x + 0.055 + q * 0.108, y, d / 2 - 0.09 - r * 0.12, [0x9d3b2c, 0x3f7a55, 0xc9a63a, 0x44617c][(k + i + (seed % 3)) % 4]);
          x += n * 0.108 + 0.05;
        } else if (c < 0.88) { // a box of plastic with things in it
          const bw = min(left, 0.36); m.box([x, y, -d / 2 + 0.07], [x + bw, y + 0.02, d / 2 - 0.05], [BLUE, 0x7a8387, GREEN][k % 3], 'plain').box([x, y, d / 2 - 0.065], [x + bw, y + 0.16, d / 2 - 0.05], [BLUE, 0x7a8387, GREEN][k % 3], 'plain', { r: 0.005 }).box([x, y, -d / 2 + 0.07], [x + 0.015, y + 0.16, d / 2 - 0.065], [BLUE, 0x7a8387, GREEN][k % 3], 'plain').box([x + bw - 0.015, y, -d / 2 + 0.07], [x + bw, y + 0.16, d / 2 - 0.065], [BLUE, 0x7a8387, GREEN][k % 3], 'plain').box([x + 0.03, y + 0.02, -d / 2 + 0.09], [x + bw - 0.03, y + 0.1 + c2 * 0.05, d / 2 - 0.08], 0x5b5a50, 'cloth', { r: 0.03 });
          x += bw + 0.05;
        } else { for (let q = 0; q < 3 && x + 0.05 < w / 2 - 0.05; q++, x += 0.095) bottle(m, x + 0.05, y, d / 2 - 0.12, [0xb9c7c2, 0x6f8f9c, 0xc4b27a][q % 3], min(room, 0.27), 0.04); x += 0.03; }
      }
    }
  },
  counter(m, { w = 2, d = 0.65, h = 1, doors = 4, color = 0x8f9a9c, top = 'steel' }) {
    m.box([-w / 2, 0.08, -d / 2], [w / 2, h - 0.04, d / 2 - 0.03], color, 'paint', { skip: 'y+' }).box([-w / 2 + 0.02, 0, -d / 2], [w / 2 - 0.02, 0.08, d / 2 - 0.09], DARK, 'rubber', { skip: 'y+y-' });
    fronts(m, d / 2 - 0.03, Array.from({ length: doors }, (_, i) => [-w / 2 + (w / doors) * i, -w / 2 + (w / doors) * (i + 1), 0.09, h - 0.05, i % 2 ? 'l' : 'r']), color);
    m.box([-w / 2 - 0.015, h - 0.04, -d / 2], [w / 2 + 0.015, h, d / 2 + 0.01], top === 'steel' ? 0xb4bbbc : 0xd6d3c8, top === 'steel' ? 'steel' : 'plain', { r: 0.006, fine: 1.4 });
  },
  /** Glass and warm shelf over a servery counter. */
  servery(m, { w = 2, h = 1 }) {
    for (const x of [-w / 2 + 0.05, w / 2 - 0.05]) m.tube([[x, h, -0.12], [x, h + 0.42, -0.12], [x, h + 0.45, 0.16]], 0.011, STEEL, 'steel', { sides: 7, bend: 0.05 });
    m.box([-w / 2 + 0.02, h + 0.43, -0.2], [w / 2 - 0.02, h + 0.452, 0.18], 0xb9c0c0, 'steel', { r: 0.004 });
    for (let i = 0; i < 3; i++) { const x = -w / 2 + 0.12 + i * 0.36; m.box([x, h - 0.002, -0.24], [x + 0.32, h + 0.004, 0.2], 0x7d8587, 'steel', { r: 0.002 }).box([x + 0.02, h + 0.004, -0.22], [x + 0.3, h + 0.007, 0.18], [0x4a2f1d, 0x6b5a33, 0x39422a][i], 'grime', { skip: 'y-' }); if (i === 1) m.at(x + 0.16, h + 0.02, -0.02, 0.3, () => m.tube([[0, 0.0, 0.05], [0, 0.03, 0.2], [0, 0.05, 0.31]], 0.006, STEEL, 'steel', { sides: 5 }).turn(0, 0.02, [[0, 0], [0.035, 0.008], [0.04, 0.02], [0.036, 0.02], [0, 0.006]], STEEL, 'steel', { sides: 10 })); }
  },
  stove(m, { w = 1.4, d = 0.7, h = 0.9 }) {
    m.box([-w / 2, 0.1, -d / 2], [w / 2, h - 0.03, d / 2 - 0.03], 0xa4acad, 'steel', { r: 0.004 }).box([-w / 2, h - 0.03, -d / 2], [w / 2, h, d / 2], 0xa4acad, 'steel', { r: 0.006 });
    feet(m, w - 0.1, d - 0.14, 0.1, 0.02);
    for (const s of [0, 1]) {
      const x = -w / 2 + s * (w / 2);
      m.box([x + 0.03, 0.16, d / 2 - 0.03], [x + w / 2 - 0.03, 0.62, d / 2 - 0.005], 0x8d9698, 'steel', { r: 0.005 }).box([x + 0.12, 0.27, d / 2 - 0.005], [x + w / 2 - 0.12, 0.5, d / 2 - 0.003], 0x0d1113, 'plain', { skip: 'z-' });
      handle(m, x + w / 4, 0.57, d / 2 - 0.005, w / 2 - 0.2);
      for (let k = 0; k < 3; k++) m.at(x + 0.14 + k * 0.21, 0.76, d / 2 - 0.03, 0, () => m.tube([[0, 0, 0], [0, 0, 0.035]], 0.022, 0x15181a, 'plain', { sides: 10 }));
      for (const z of [-0.17, 0.14]) { m.box([x + 0.08, h, z - 0.14], [x + w / 2 - 0.08, h + 0.012, z + 0.14], 0x1a1d1f, 'paint', { r: 0.004 }); m.turn(x + w / 4, z, [[0.1, h + 0.012], [0.105, h + 0.02], [0.06, h + 0.022], [0, h + 0.018]], 0x26292b, 'steel', { sides: 14 }); }
    }
    m.box([-w / 2, h, -d / 2], [w / 2, h + 0.16, -d / 2 + 0.02], 0xa4acad, 'steel', { r: 0.004 });
    m.turn(-w / 4, 0.12, [[0.13, h + 0.022], [0.142, h + 0.03], [0.142, h + 0.21], [0.147, h + 0.215], [0.138, h + 0.212], [0.136, h + 0.06], [0, h + 0.055]], 0xaab1b2, 'steel', { sides: 18 }).tube([[-w / 4 - 0.14, h + 0.17, 0.12], [-w / 4 - 0.18, h + 0.17, 0.12]], 0.012, 0x15181a, 'plain', { sides: 6 }).tube([[-w / 4 + 0.14, h + 0.17, 0.12], [-w / 4 + 0.18, h + 0.17, 0.12]], 0.012, 0x15181a, 'plain', { sides: 6 });
    m.turn(w / 4, -0.16, [[0.1, h + 0.022], [0.13, h + 0.07], [0.126, h + 0.07], [0.1, h + 0.03], [0, h + 0.028]], 0x23272a, 'steel', { sides: 16 }).tube([[w / 4 + 0.12, h + 0.06, -0.16], [w / 4 + 0.22, h + 0.075, -0.05], [w / 4 + 0.3, h + 0.085, 0.03]], 0.01, 0x15181a, 'plain', { sides: 6 });
  },
  hood(m, { w = 1.4, d = 0.7, y = 1.7, h = 0.4, top = 2.5 }) {
    m.quad([-w / 2, y + 0.1, d / 2], [w / 2, y + 0.1, d / 2], [w / 2 - 0.25, y + h, 0], [-w / 2 + 0.25, y + h, 0], 0xb1b8b9, 'steel').quad([w / 2, y + 0.1, d / 2], [w / 2, y + 0.1, -d / 2], [w / 2 - 0.25, y + h, -d / 2], [w / 2 - 0.25, y + h, 0], 0xb1b8b9, 'steel').quad([-w / 2, y + 0.1, -d / 2], [-w / 2, y + 0.1, d / 2], [-w / 2 + 0.25, y + h, 0], [-w / 2 + 0.25, y + h, -d / 2], 0xb1b8b9, 'steel');
    m.box([-w / 2, y, d / 2 - 0.02], [w / 2, y + 0.1, d / 2], 0xb1b8b9, 'steel', { r: 0.004 }).box([-w / 2, y, -d / 2], [-w / 2 + 0.02, y + 0.1, d / 2 - 0.02], 0xb1b8b9, 'steel').box([w / 2 - 0.02, y, -d / 2], [w / 2, y + 0.1, d / 2 - 0.02], 0xb1b8b9, 'steel').box([-w / 2 + 0.02, y + 0.08, -d / 2], [w / 2 - 0.02, y + 0.09, d / 2 - 0.02], 0x5c6466, 'panel', { skip: 'y+' });
    m.box([-0.2, y + h - 0.02, -d / 2], [0.2, top, -0.02], 0xb1b8b9, 'steel');
    // ladles and pans on a rail
    m.tube([[-w / 2 + 0.1, y - 0.03, -d / 2 + 0.05], [w / 2 - 0.1, y - 0.03, -d / 2 + 0.05]], 0.007, STEEL, 'steel', { sides: 6 });
    for (let i = 0; i < 5; i++) { const x = -w / 2 + 0.25 + i * 0.22, l = 0.24 + 0.05 * (i % 2); m.tube([[x, y - 0.03, -d / 2 + 0.06], [x, y - 0.03 - l, -d / 2 + 0.05]], 0.005, STEEL, 'steel', { sides: 5 }); if (i % 2) m.box([x - 0.035, y - 0.1 - l, -d / 2 + 0.045], [x + 0.035, y - 0.03 - l, -d / 2 + 0.05], STEEL, 'steel'); else m.turn(x, -d / 2 + 0.075, [[0, y - 0.075 - l], [0.03, y - 0.06 - l], [0.036, y - 0.035 - l], [0.032, y - 0.035 - l], [0, y - 0.068 - l]], STEEL, 'steel', { sides: 9 }); }
  },
  fridge(m, { w = 0.7, d = 0.65, h = 1.95, color = 0xc3c8c6 }) {
    m.box([-w / 2, 0.08, -d / 2], [w / 2, h, d / 2 - 0.05], color, 'steel', { r: 0.006 }); feet(m, w - 0.12, d - 0.2, 0.08, 0.02);
    m.box([-w / 2 + 0.003, 0.1, d / 2 - 0.045], [w / 2 - 0.003, h - 0.12, d / 2], color, 'steel', { r: 0.01 }).box([-w / 2 + 0.003, h - 0.11, d / 2 - 0.05], [w / 2 - 0.003, h - 0.01, d / 2 - 0.01], 0x3a4348, 'plain', { r: 0.004 });
    m.tube([[w / 2 - 0.07, 0.85, d / 2], [w / 2 - 0.07, 0.85, d / 2 + 0.04], [w / 2 - 0.07, 1.35, d / 2 + 0.04], [w / 2 - 0.07, 1.35, d / 2]], 0.01, STEEL, 'steel', { sides: 7, bend: 0.02 });
    paper(m, 0, 0, 0, 0, 0xe2dfd2); m.at(-0.12, 1.4, d / 2 + 0.002, 0, () => m.quad([-0.1, 0, 0], [0.1, 0, 0], [0.1, 0.28, 0], [-0.1, 0.28, 0], 0xe6e2d3, 'card', { light: false }));
  },
  sink(m, { w = 0.55, d = 0.42, h = 0.86, mirror = true, color = 0xd9d9d3 }) {
    m.box([-w / 2, h - 0.15, -d / 2], [w / 2, h - 0.0, d / 2], color, 'plain', { r: 0.03, skip: 'y+' });
    m.sheet(12, 8, (u, v) => { const a = u * 2 - 1, b = v * 2 - 1, k = smooth(1, 0.72, max(abs(a), abs(b))); return [(a * w) / 2 * 0.97, h - 0.004 - 0.11 * k, (-b * d) / 2 * 0.97]; }, w, d, color, 'plain', { light: false });
    m.tube([[0, h - 0.01, -d / 2 + 0.05], [0, h + 0.14, -d / 2 + 0.05], [0, h + 0.14, -d / 2 + 0.17], [0, h + 0.1, -d / 2 + 0.17]], 0.011, 0xc3c9ca, 'steel', { sides: 8, bend: 0.04 }).tube([[0, h - 0.13, 0], [0, h - 0.36, 0], [0, h - 0.36, -d / 2]], 0.02, 0xbfc3c1, 'plain', { sides: 8, bend: 0.05 });
    if (mirror) m.box([-w / 2 + 0.02, h + 0.32, -d / 2], [w / 2 - 0.02, h + 0.95, -d / 2 + 0.015], 0x8fa0a6, 'steel', { r: 0.004, skip: 'z-' }).box([-w / 2, h + 0.27, -d / 2], [w / 2, h + 0.285, -d / 2 + 0.11], 0xbfc6c4, 'plain', { r: 0.004 });
    if (mirror) { mug(m, -0.17, h + 0.285, -d / 2 + 0.055, 0x7fa4a0); m.tube([[-0.18, h + 0.3, -d / 2 + 0.05], [-0.15, h + 0.44, -d / 2 + 0.03]], 0.004, 0xb23c34, 'plain', { sides: 5 }); bottle(m, 0.14, h + 0.285, -d / 2 + 0.055, 0xd9dcd2, 0.15, 0.025); }
  },
  dryer(m, { w = 1.2, d = 0.7, h = 1.5 }) {
    m.box([-w / 2, 0.06, -d / 2], [w / 2, h, d / 2 - 0.02], 0xc7cac5, 'paint', { r: 0.012 });
    m.at(0, 0.72, d / 2 - 0.02, 0, () => { m.at(0, 0, 0, 0, () => m.turn(0, 0, [[0.36, 0], [0.36, 0.03], [0.33, 0.045], [0.27, 0.045], [0.25, 0.02], [0, 0.02]], 0xaeb5b6, 'steel', { sides: 26 }), [PI / 2, 0]); m.at(0, 0, 0.022, 0, () => m.turn(0, 0, [[0.25, 0], [0, 0.012]], 0x12181b, 'plain', { sides: 24 }), [PI / 2, 0]); });
    m.box([0.3, 0.68, d / 2 + 0.02], [0.4, 0.76, d / 2 + 0.05], STEEL, 'steel', { r: 0.008 }).box([-w / 2 + 0.05, h - 0.27, d / 2 - 0.02], [w / 2 - 0.05, h - 0.06, d / 2 - 0.005], 0x3a4449, 'plain', { r: 0.004 });
    for (let i = 0; i < 4; i++) m.box([-w / 2 + 0.12 + i * 0.09, h - 0.19, d / 2 - 0.005], [-w / 2 + 0.17 + i * 0.09, h - 0.14, d / 2 + 0.006], [GREEN, WHITE, WHITE, RED][i], 'plain', { r: 0.004 });
    m.at(w / 2 - 0.2, h - 0.165, d / 2 - 0.005, 0, () => m.tube([[0, 0, 0], [0, 0, 0.03]], 0.032, WHITE, 'plain', { sides: 14 }));
  },
  washer(m, { w = 0.62, d = 0.62, h = 0.88 }) { PARTS.dryer(m, { w, d, h: h + 0.0 }); },
  rail(m, { w = 2, y = 0, clothes = 4, seed = 1 }) {
    m.box([-w / 2, y, -0.12], [w / 2, y + 0.07, -0.095], LIGHTWOOD, 'wood', { r: 0.005 });
    const C = [0xb5472a, 0x2c4a66, 0xc08a2e, 0x2c4a66, 0x8a3226, 0x3f5c4c];
    for (let i = 0; i < clothes; i++) { const k = chance(seed * 9 + i); hung(m, -w / 2 + ((i + 0.5) * w) / clothes, y - 0.02, 0.0, C[(i + seed) % C.length], { long: k > 0.35 ? 1.3 : 0.75, wide: 0.4 + k * 0.05, seed: seed + i * 1.7, bands: k > 0.25 }); }
  },
  boots(m, { n = 4, gap = 0.3, seed = 1 }) { for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * gap, k = chance(seed + i * 3) - 0.5; boot(m, x - 0.06, k * 0.06, k * 0.2, i % 2 ? 0x2c2620 : 0x3a2f22); if (i === 1 && seed % 2) boot(m, x + 0.08, 0.05, 0.7, 0x2c2620, [0, 1.5]); else boot(m, x + 0.06, k * 0.08 + 0.01, k * 0.3, i % 2 ? 0x2c2620 : 0x3a2f22); } },
  /** One pair of boots; turn it to the wall. */
  pair(m, { color = 0x2c2620 }) { boot(m, -0.065, 0, 0.03, color); boot(m, 0.065, 0, -0.02, color); },
  extinguisher(m, { bracket = true }) {
    m.turn(0, 0, [[0.06, 0], [0.074, 0.012], [0.076, 0.05], [0.076, 0.4], [0.06, 0.455], [0.028, 0.475], [0.028, 0.5], [0, 0.5]], RED, 'paint', { sides: 16 }).turn(0, 0, [[0.0768, 0.2], [0.0772, 0.205], [0.0772, 0.33], [0.0768, 0.335]], 0xe0ddcf, 'card', { sides: 16 });
    m.box([-0.02, 0.5, -0.03], [0.02, 0.54, 0.07], 0x1c2022, 'plain', { r: 0.006 }).tube([[0, 0.555, -0.02], [0, 0.565, 0.1]], 0.008, 0x1c2022, 'plain', { sides: 6 }).tube([[0.02, 0.515, 0.02], [0.1, 0.5, 0.02], [0.105, 0.3, 0.03], [0.098, 0.16, 0.03]], 0.01, 0x15181a, 'rubber', { sides: 7, bend: 0.05 }).tube([[0.098, 0.18, 0.03], [0.098, 0.06, 0.03]], [0.014, 0.022], 0x15181a, 'plain', { sides: 8 });
    if (bracket) m.box([-0.05, 0.1, -0.095], [0.05, 0.5, -0.077], STEEL, 'steel', { skip: 'z-' });
  },
  hose(m, {}) { // fire hose cabinet on a wall
    m.box([-0.35, 0, -0.06], [0.35, 0.75, 0.12], RED, 'paint', { r: 0.01, skip: 'z-' }).box([-0.26, 0.12, 0.12], [0.26, 0.63, 0.124], 0x5c1712, 'plain', { skip: 'z-' }).box([-0.27, 0.11, 0.12], [0.27, 0.125, 0.13], STEEL, 'steel').box([-0.27, 0.625, 0.12], [0.27, 0.64, 0.13], STEEL, 'steel').box([0.28, 0.34, 0.12], [0.31, 0.42, 0.14], STEEL, 'steel', { r: 0.005 });
    m.at(0, 0.375, 0.126, 0, () => m.at(0, 0, 0, 0, () => { for (let i = 0; i < 6; i++) m.turn(0, 0, [[0.212 - i * 0.028, 0], [0.206 - i * 0.028, 0.007], [0.192 - i * 0.028, 0.007], [0.186 - i * 0.028, 0]], i % 2 ? 0xa99a7c : 0xb5a688, 'cloth', { sides: 20 }); m.turn(0, 0, [[0.03, 0], [0.03, 0.012], [0, 0.012]], RED, 'paint', { sides: 12 }); }, [PI / 2, 0]));
  },
  cabinet(m, { w = 1.1, d = 0.35, h = 1.9 }) { // the lines of the platform end here
    m.box([-w / 2, 0.08, -d / 2], [w / 2, h, d / 2 - 0.02], 0x8f9a9c, 'paint', { r: 0.006 }).box([-w / 2 + 0.02, 0, -d / 2], [w / 2 - 0.02, 0.08, d / 2 - 0.05], DARK, 'rubber', { skip: 'y+y-' });
    for (const s of [0, 1]) { const x0 = -w / 2 + s * (w / 2); m.box([x0 + 0.006, 0.1, d / 2 - 0.02], [x0 + w / 2 - 0.006, h - 0.02, d / 2], 0xa3adae, 'paint', { r: 0.006 }); for (let k = 0; k < 9; k++) m.box([x0 + 0.1, 0.22 + k * 0.03, d / 2], [x0 + w / 2 - 0.1, 0.232 + k * 0.03, d / 2 + 0.006], 0x495457, 'paint', { skip: 'z-' }); m.box([s ? x0 + 0.03 : x0 + w / 2 - 0.06, 0.95, d / 2], [s ? x0 + 0.06 : x0 + w / 2 - 0.03, 1.13, d / 2 + 0.022], 0x1c2225, 'plain', { r: 0.005 }); }
    // the open bay of the module at the height of the hands
    m.box([-0.42, 1.22, d / 2], [-0.09, 1.52, d / 2 + 0.004], 0x15191b, 'plain', { skip: 'z-' });
    for (let i = 0; i < 5; i++) m.box([-0.405 + i * 0.062, 1.24, d / 2 + 0.004], [-0.355 + i * 0.062, 1.5, d / 2 + (i === 2 ? 0.006 : 0.022)], i === 2 ? 0x050607 : 0x3d5a4c, 'plain', { r: 0.003 });
    for (let i = 0; i < 4; i++) m.tube([[-0.25 + i * 0.17, h, -0.02], [-0.25 + i * 0.17, 2.5, -0.02]], 0.022, 0x596468, 'paint', { sides: 8, ends: false });
  },
  /** Cable tray and pipes along a wall under the ceiling, length along x. */
  run(m, { w = 2, pipes = [[0.05, 0.04, 0xa03428], [0.13, 0.03, 0x8f9a9c]], tray = true, cables = 5, seed = 1, valve = null }) {
    if (tray) { m.box([-w / 2, -0.012, 0.0], [w / 2, 0, 0.22], 0x9aa3a5, 'steel', { fine: 0.8 }).box([-w / 2, 0, 0], [w / 2, 0.05, 0.004], 0x9aa3a5, 'steel').box([-w / 2, 0, 0.216], [w / 2, 0.05, 0.22], 0x9aa3a5, 'steel'); for (let i = 0; i < cables; i++) { const z = 0.03 + (i * 0.17) / cables, k = chance(seed + i); m.tube(Array.from({ length: max(2, Math.round(w / 0.8) + 1) }, (_, j, n = max(2, Math.round(w / 0.8) + 1)) => [-w / 2 + (w * j) / (n - 1), 0.014 + 0.012 * chance(seed + i * 3 + j), z + 0.012 * (chance(seed + i * 7 + j) - 0.5)]), 0.007 + 0.006 * k, [0x15181a, 0x23282b, 0x6b2f22, 0x2d4152][i % 4], 'rubber', { sides: 5, ends: false }); } }
    let z = tray ? 0.27 : 0;
    for (const [gap, r, color] of pipes) {
      z += gap + r;
      m.tube([[-w / 2, 0.02, z], [w / 2, 0.02, z]], r, color, 'paint', { sides: 9, ends: false });
      for (let x = -w / 2 + 0.6; x < w / 2; x += 1.9) m.tube([[x - 0.03, 0.02, z], [x + 0.03, 0.02, z]], r + 0.008, STEEL, 'steel', { sides: 9 });
      if (valve !== null) m.at(valve, 0.02, z, 0, () => m.tube([[0, 0, 0], [0, -0.13, 0]], 0.012, STEEL, 'steel', { sides: 7 }).at(0, -0.13, 0, 0, () => { m.tube(Array.from({ length: 15 }, (_, i) => [0.075 * cos((i / 14) * 2 * PI), 0, 0.075 * sin((i / 14) * 2 * PI)]), 0.008, RED, 'paint', { sides: 6, ends: false }).tube([[-0.075, 0, 0], [0.075, 0, 0]], 0.005, RED, 'paint', { sides: 5 }).tube([[0, 0, -0.075], [0, 0, 0.075]], 0.005, RED, 'paint', { sides: 5 }); }));
      z += r;
    }
    for (let x = -w / 2 + 0.6; x < w / 2; x += 1.9) m.box([x - 0.02, -0.03, 0], [x + 0.02, -0.012, z + 0.02], 0x6d777a, 'steel');
  },
  handrail(m, { w = 1 }) {
    m.tube([[-w / 2, 0, 0], [-w / 2, 0, 0.07], [w / 2, 0, 0.07], [w / 2, 0, 0]], 0.019, LIGHTWOOD, 'wood', { sides: 9, bend: 0.05 });
    for (let x = -w / 2 + 0.25; x < w / 2 - 0.1; x += 0.9) m.tube([[x, -0.03, 0], [x, -0.03, 0.06], [x, -0.01, 0.07]], 0.008, STEEL, 'steel', { sides: 6, bend: 0.02 });
  },
  /** Frame of a ceiling lamp; the light itself is drawn by the stage. */
  lamp(m, { w = 1.4, d = 0.24 }) { m.box([-w / 2 - 0.03, -0.055, -d / 2 - 0.03], [w / 2 + 0.03, 0, -d / 2], WHITE, 'paint', { r: 0.008, skip: 'y+' }).box([-w / 2 - 0.03, -0.055, d / 2], [w / 2 + 0.03, 0, d / 2 + 0.03], WHITE, 'paint', { r: 0.008, skip: 'y+' }).box([-w / 2 - 0.03, -0.055, -d / 2], [-w / 2, 0, d / 2], WHITE, 'paint', { skip: 'y+' }).box([w / 2, -0.055, -d / 2], [w / 2 + 0.03, 0, d / 2], WHITE, 'paint', { skip: 'y+' }); },
  vent(m, { w = 0.45 }) { m.box([-w / 2, -0.02, -w / 2], [w / 2, 0, w / 2], 0xc3c7c1, 'paint', { r: 0.006, skip: 'y+' }); for (let i = 0; i < 7; i++) m.box([-w / 2 + 0.04, -0.028, -w / 2 + 0.05 + i * ((w - 0.1) / 7)], [w / 2 - 0.04, -0.019, -w / 2 + 0.05 + (i + 0.55) * ((w - 0.1) / 7)], 0x3b4346, 'paint', { skip: 'y+' }); },
  detector(m, {}) { m.turn(0, 0, [[0, -0.055], [0.03, -0.052], [0.045, -0.03], [0.055, -0.012], [0.055, 0]], 0xdad9d0, 'plain', { sides: 14 }); },
  sprinkler(m, {}) { m.tube([[0, 0, 0], [0, -0.04, 0]], 0.009, 0xb08c4a, 'steel', { sides: 6 }).turn(0, 0, [[0, -0.062], [0.022, -0.06], [0.02, -0.056], [0, -0.055]], 0xb08c4a, 'steel', { sides: 10 }); },
  dome(m, {}) { m.turn(0, 0, [[0, -0.09], [0.035, -0.08], [0.055, -0.05], [0.058, -0.03]], 0x0c0f11, 'plain', { sides: 14 }).turn(0, 0, [[0.058, -0.032], [0.07, -0.03], [0.072, 0]], WHITE, 'plain', { sides: 14 }); },
  speaker(m, {}) { m.box([-0.14, 0, -0.0], [0.14, 0.2, 0.09], WHITE, 'plain', { r: 0.012, skip: 'z-' }); for (let i = 0; i < 6; i++) m.box([-0.11, 0.03 + i * 0.024, 0.09], [0.11, 0.042 + i * 0.024, 0.093], 0x5c6568, 'plain', { skip: 'z-' }); },
  phone(m, {}) { m.box([-0.1, 0, 0], [0.1, 0.26, 0.05], 0x2f3a3f, 'plain', { r: 0.012, skip: 'z-' }).box([-0.085, 0.02, 0.05], [-0.03, 0.24, 0.085], 0x171c1f, 'plain', { r: 0.015 }).box([0.0, 0.05, 0.05], [0.08, 0.15, 0.054], 0xb9bfbd, 'plain', { skip: 'z-' }).tube([[-0.06, 0.02, 0.06], [-0.06, -0.12, 0.06], [-0.02, -0.17, 0.05], [0.02, -0.1, 0.04], [0.02, 0.0, 0.03]], 0.006, 0x111416, 'rubber', { sides: 5, bend: 0.03 }); },
  sanitizer(m, {}) { m.box([-0.06, 0, 0], [0.06, 0.26, 0.09], 0xd9dbd4, 'plain', { r: 0.012, skip: 'z-' }).box([-0.045, 0.02, 0.09], [0.045, 0.13, 0.094], 0x7fb0c0, 'plain', { skip: 'z-' }).tube([[0, -0.02, 0.05], [0, 0.0, 0.05]], 0.008, STEEL, 'steel', { sides: 6 }); },
  /** A flat board on a wall for a picture; the picture is drawn by the stage. */
  board(m, { w = 1, h = 0.7, color = 0x9a7d58, frame = 0x7d868a }) { m.box([-w / 2, -h / 2, 0], [w / 2, h / 2, 0.012], color, 'cloth', { skip: 'z-' }); for (const [a, b, c, d] of [[-w / 2 - 0.02, -h / 2 - 0.02, w / 2 + 0.02, -h / 2], [-w / 2 - 0.02, h / 2, w / 2 + 0.02, h / 2 + 0.02], [-w / 2 - 0.02, -h / 2, -w / 2, h / 2], [w / 2, -h / 2, w / 2 + 0.02, h / 2]]) m.box([a, b, 0], [c, d, 0.02], frame, 'steel', { r: 0.004, skip: 'z-' }); },
  window(m, { w = 0.9, h = 0.7, curtain = 0x7a8a78, seed = 1 }) {
    m.box([-w / 2, -h / 2, 0.002], [w / 2, h / 2, 0.006], 0x0a1218, 'plain', { skip: 'z-' });
    for (const [a, b, c, d] of [[-w / 2 - 0.05, -h / 2 - 0.05, w / 2 + 0.05, -h / 2], [-w / 2 - 0.05, h / 2, w / 2 + 0.05, h / 2 + 0.05], [-w / 2 - 0.05, -h / 2, -w / 2, h / 2], [w / 2, -h / 2, w / 2 + 0.05, h / 2]]) m.box([a, b, 0], [c, d, 0.03], 0xb9beb9, 'paint', { r: 0.006, skip: 'z-' });
    m.box([-w / 2 - 0.07, -h / 2 - 0.085, 0], [w / 2 + 0.07, -h / 2 - 0.05, 0.1], WHITE, 'plain', { r: 0.008, skip: 'z-' });
    if (curtain) { PARTS.curtain(m, { w: w * 0.36, h: h + 0.16, x: -w / 2 - 0.02 + w * 0.1, y: -h / 2 - 0.05, z: 0.08, color: curtain, seed, waves: 5 }); PARTS.curtain(m, { w: w * 0.24, h: h + 0.16, x: w / 2 - 0.0, y: -h / 2 - 0.05, z: 0.08, color: curtain, seed: seed + 2, waves: 4 }); }
  },
  /** Big sack; bag: with a knot, biohazard yellow or black. */
  bag(m, { color = 0x16191b, h = 0.55, r = 0.22, seed = 1 }) {
    m.sheet(18, 9, (u, v) => { const a = u * 2 * PI, k = v < 0.75 ? 1 - 0.35 * (v / 0.75 - 0.4) ** 2 : 1 - smooth(0.72, 0.92, v) * 0.86, f = 1 + 0.09 * sin(a * 5 + seed + v * 6) * smooth(0.1, 0.8, v) + 0.05 * sin(a * 9 - seed); return [sin(a) * r * k * f * (v < 0.02 ? 0.8 : 1), v * h, cos(a) * r * k * f * (v < 0.02 ? 0.8 : 1)]; }, 1.2, h, color, 'plain', { light: false, tint: (u, v) => 0.8 + 0.35 * sin(u * 31 + seed + v * 6) ** 2 });
  },
  sacks(m, { w = 1.2, d = 0.7, n = 3, color = 0xb9a987 }) {
    for (let i = 0; i < 3; i++) m.box([-w / 2, 0.02, -d / 2 + i * (d / 2 - 0.05)], [w / 2, 0.1, -d / 2 + 0.1 + i * (d / 2 - 0.05)], 0x94744e, 'wood', { r: 0.004 });
    for (let i = 0; i < 6; i++) m.box([-w / 2 + (i * (w - 0.12)) / 5, 0.1, -d / 2], [-w / 2 + 0.12 + (i * (w - 0.12)) / 5, 0.12, d / 2], 0xa8865c, 'wood', { r: 0.003 });
    for (let l = 0; l < n; l++) for (const s of [-1, 1]) if (l < n - 1 || s < 0) cushion(m, [s * (w / 4 - 0.01), 0.19 + l * 0.13, 0.02 * (l % 2)], w / 2 + 0.02, 0.17, d - 0.04, color, l * 2 + s, 'card');
  },
  trolley(m, { w = 0.8, d = 0.5, h = 0.9 }) {
    for (const y of [0.25, h - 0.08]) m.box([-w / 2, y, -d / 2], [w / 2, y + 0.02, d / 2], 0xa9b1b2, 'steel', { r: 0.004 }).box([-w / 2, y + 0.02, d / 2 - 0.01], [w / 2, y + 0.06, d / 2], 0xa9b1b2, 'steel').box([-w / 2, y + 0.02, -d / 2], [w / 2, y + 0.06, -d / 2 + 0.01], 0xa9b1b2, 'steel');
    for (const x of [-w / 2 + 0.02, w / 2 - 0.02]) { m.tube([[x, 0.1, -d / 2 + 0.02], [x, h, -d / 2 + 0.02], [x, h, d / 2 - 0.02], [x, 0.1, d / 2 - 0.02]], 0.011, STEEL, 'steel', { sides: 7, bend: 0.05 }); for (const z of [-d / 2 + 0.02, d / 2 - 0.02]) m.at(x, 0.05, z, 0, () => m.tube([[-0.013, 0, 0], [0.013, 0, 0]], 0.05, 0x1a1d1f, 'rubber', { sides: 12 })); }
  },
  freezer(m, { w = 1.1, d = 0.6, h = 0.88 }) { m.box([-w / 2, 0.05, -d / 2], [w / 2, h - 0.08, d / 2], 0xc9ccc8, 'paint', { r: 0.02 }).box([-w / 2 - 0.005, h - 0.075, -d / 2], [w / 2 + 0.005, h, d / 2 + 0.01], 0xd2d5d0, 'paint', { r: 0.02 }).box([-0.08, h - 0.06, d / 2 + 0.01], [0.08, h - 0.03, d / 2 + 0.035], 0x5f696c, 'plain', { r: 0.006 }).box([w / 2 - 0.3, 0.1, d / 2], [w / 2 - 0.06, 0.24, d / 2 + 0.004], 0x4a5457, 'panel', { skip: 'z-' }); },
  /** Screen on an arm or stand; the picture is drawn by the stage. */
  tv(m, { w = 0.95, h = 0.55 }) { m.box([-w / 2, -h / 2, 0.06], [w / 2, h / 2, 0.1], 0x0c0f11, 'plain', { r: 0.008 }).box([-0.12, -0.1, 0], [0.12, 0.1, 0.02], DARK, 'paint', { skip: 'z-' }).tube([[0, 0, 0.02], [0, 0, 0.06]], 0.03, DARK, 'paint', { sides: 8 }); },
  laptop(m, { color = 0x33393c }) { m.box([-0.17, 0, -0.12], [0.17, 0.018, 0.12], color, 'plain', { r: 0.005 }).box([-0.15, 0.018, -0.09], [0.15, 0.02, 0.03], 0x15181a, 'rubber', { skip: 'y-' }).at(0, 0.018, -0.12, 0, () => m.box([-0.17, 0, -0.008], [0.17, 0.23, 0.004], color, 'plain', { r: 0.003 }).box([-0.155, 0.015, 0.004], [0.155, 0.215, 0.005], 0x0a0d0f, 'plain', { skip: 'z-' }), [-0.28, 0]); },
  lampdesk(m, { color = 0x3b5f86 }) { m.turn(0, 0, [[0.075, 0], [0.08, 0.008], [0.07, 0.02], [0, 0.022]], color, 'paint', { sides: 14 }).tube([[0, 0.02, 0], [-0.05, 0.24, 0], [0.12, 0.4, 0.02]], 0.007, STEEL, 'steel', { sides: 6, bend: 0.02 }).at(0.14, 0.39, 0.02, 0, () => m.turn(0, 0, [[0.068, -0.08], [0.06, -0.05], [0.028, 0.0], [0.02, 0.03], [0, 0.032]], color, 'paint', { sides: 14 }).turn(0, 0, [[0.0, -0.05], [0.058, -0.052], [0.066, -0.08]], 0xd9d9cc, 'plain', { sides: 14 }), [0, 0.35]); },
  radio(m, { w = 0.42 }) { // receiver, headphones and a tape
    m.box([-w / 2, 0, -0.16], [w / 2, 0.17, 0.1], 0x3a4449, 'paint', { r: 0.006 }).box([-w / 2 + 0.03, 0.09, 0.1], [w / 2 - 0.16, 0.145, 0.104], 0x8a6a2a, 'plain', { skip: 'z-' });
    for (const [x, y, r] of [[w / 2 - 0.08, 0.11, 0.028], [w / 2 - 0.08, 0.045, 0.016], [-0.15, 0.045, 0.012], [-0.1, 0.045, 0.012], [-0.05, 0.045, 0.012]]) m.at(x, y, 0.1, 0, () => m.tube([[0, 0, 0], [0, 0, 0.02]], r, 0x14181a, 'plain', { sides: 12 }));
    m.tube(Array.from({ length: 11 }, (_, i) => [w / 2 + 0.16 + 0.085 * cos((i / 10) * PI), 0.03 + 0.012 * sin(i), 0.02 + 0.09 * sin((i / 10) * PI)]), 0.007, 0x171b1d, 'plain', { sides: 6 });
    for (const s of [-1, 1]) m.at(w / 2 + 0.16 + s * 0.085, 0.035, 0.02, 0, () => m.tube([[-0.016, 0, 0], [0.016, 0, 0]], 0.036, 0x101314, 'leather', { sides: 14 }));
  },
  tray(m, { plate = true, color = 0x8a5a3a, eaten = false }) {
    m.box([-0.21, 0, -0.15], [0.21, 0.008, 0.15], color, 'plain', { r: 0.003 }); for (const [a, b] of [[[-0.21, 0.008, 0.142], [0.21, 0.022, 0.15]], [[-0.21, 0.008, -0.15], [0.21, 0.022, -0.142]], [[-0.21, 0.008, -0.142], [-0.202, 0.022, 0.142]], [[0.202, 0.008, -0.142], [0.21, 0.022, 0.142]]]) m.box(a, b, color, 'plain');
    if (plate) { plates(m, -0.06, 0.008, 0, 1); mug(m, 0.13, 0.008, -0.07, 0xb7b9ae); m.tube([[0.09, 0.012, 0.12], [0.1, 0.014, -0.02]], 0.004, STEEL, 'steel', { sides: 5 }); if (!eaten) m.turn(-0.06, 0, [[0.07, 0.018], [0.06, 0.035], [0.03, 0.045], [0, 0.047]], 0x6d5a35, 'grime', { sides: 12 }); }
  },
  /** Food packed to take away: two boxes with a lid. */
  togo(m, { n = 2 }) { for (let i = 0; i < n; i++) m.at((i - (n - 1) / 2) * 0.24, 0, 0.01 * i, 0.06 * i, () => m.box([-0.1, 0, -0.08], [0.1, 0.055, 0.08], 0xcfc6ae, 'card', { r: 0.006 }).box([-0.104, 0.055, -0.084], [0.104, 0.066, 0.084], 0xd9d2bd, 'card', { r: 0.004 })); },
  plates(m, { n = 6 }) { plates(m, 0, 0, 0, n); },
  mug(m, { color = WHITE }) { mug(m, 0, 0, 0, color); },
  bottle(m, { color = 0x9fb7bd, h = 0.22, r = 0.032 }) { bottle(m, 0, 0, 0, color, h, r); },
  books(m, { n = 6, seed = 1 }) { let x = 0; for (let i = 0; i < n; i++) { const w = 0.02 + chance(seed + i) * 0.03, h = 0.17 + chance(seed * 3 + i) * 0.07; m.at(x + w / 2, 0, 0, 0, () => m.box([-w / 2, 0, -0.07], [w / 2, h, 0.07], [0x6d2f28, 0x2f4d63, 0x3f5c3f, 0x8c7a4f, 0x4b3a55, 0xb4aa92][Math.floor(chance(seed * 7 + i) * 6)], 'card', { r: 0.003 }), i === n - 1 ? [0, -0.2] : null); x += w + 0.003; } },
  pile(m, { n = 3, seed = 1 }) { let y = 0; for (let i = 0; i < n; i++) { const h = 0.02 + chance(seed + i) * 0.025; book(m, 0, y, 0, (chance(seed * 5 + i) - 0.5) * 0.5, [0x6d2f28, 0x2f4d63, 0x3f5c3f, 0x8c7a4f][Math.floor(chance(seed * 7 + i) * 4)], 0.15, h, 0.21); y += h; } },
  papers(m, { n = 5, seed = 1, spread = 0.3 }) { for (let i = 0; i < n; i++) paper(m, (chance(seed + i) - 0.5) * spread * 2, 0.0015 * i, (chance(seed * 3 + i) - 0.5) * spread * 2, chance(seed * 7 + i) * 4); },
  bin(m, { color = 0x59656a }) { m.turn(0, 0, [[0.1, 0], [0.105, 0.005], [0.135, 0.3], [0.142, 0.305], [0.135, 0.3], [0.128, 0.28], [0.1, 0.02], [0, 0.02]], color, 'plain', { sides: 16 }); for (let i = 0; i < 4; i++) m.at(sin(i * 2.1) * 0.05, 0.16 + i * 0.035, cos(i * 2.1) * 0.05, i, () => m.turn(0, 0, [[0, -0.035], [0.04, -0.01], [0.036, 0.02], [0, 0.036]], 0xdad7c9, 'card', { sides: 6 })); },
  duffel(m, { color = 0x35506b }) { m.sheet(16, 12, (u, v) => { const a = u * 2 * PI, k = (1 - (2 * v - 1) ** 6) ** 0.4; return [(v - 0.5) * 0.62, 0.14 + 0.14 * k * -cos(a) * (cos(a) > 0 ? 0.95 : 1) + 0.012 * sin(v * 20), 0.15 * k * sin(a)]; }, 0.9, 0.62, color, 'cloth', { light: false }); m.tube([[-0.14, 0.25, 0.06], [-0.1, 0.34, 0.03], [0.1, 0.34, 0.03], [0.14, 0.25, 0.06]], 0.011, 0x1b2226, 'cloth', { sides: 6, bend: 0.05 }); },
  towel(m, { color = 0x9fb0a6, w = 0.36, h = 0.6, seed = 1 }) { m.sheet(10, 10, (u, v) => [(u - 0.5) * w, -v * h, 0.03 + 0.018 * sin(u * 13 + seed) * (0.3 + v) + (v < 0.04 ? -0.02 : 0)], w, h, color, 'cloth', { both: true }); m.tube([[-w / 2 - 0.05, 0.008, 0], [-w / 2 - 0.05, 0.008, 0.03], [w / 2 + 0.05, 0.008, 0.03], [w / 2 + 0.05, 0.008, 0]], 0.007, STEEL, 'steel', { sides: 6, bend: 0.01 }); },
  helmet(m, { color = 0xd8d5ca }) { m.turn(0, 0, [[0.155, 0.0], [0.157, 0.008], [0.125, 0.02], [0.122, 0.06], [0.1, 0.115], [0.055, 0.145], [0, 0.152]], color, 'plain', { sides: 18 }).box([-0.09, 0.0, 0.11], [0.09, 0.008, 0.2], color, 'plain', { r: 0.003 }); },
  mat(m, { w = 1.2, d = 0.8, color = 0x24292b }) { m.box([-w / 2, 0, -d / 2], [w / 2, 0.012, d / 2], color, 'rubber', { r: 0.004, skip: 'y-', fine: 1.3 }); },
  // sick bay
  bed(m, { w = 2, d = 0.9, h = 0.62, seed = 1 }) { // head at -x
    m.box([-w / 2 + 0.05, h - 0.2, -d / 2 + 0.03], [w / 2 - 0.05, h - 0.15, d / 2 - 0.03], WHITE, 'paint', { r: 0.008 }).box([-w / 2 + 0.04, h - 0.15, -d / 2 + 0.02], [w / 2 - 0.04, h, d / 2 - 0.02], 0xd4d6d0, 'cloth', { r: 0.035, fine: 1.2 });
    for (const [x, t] of [[-w / 2, 1.05], [w / 2, 0.85]]) m.tube([[x, 0.08, -d / 2 + 0.03], [x, t, -d / 2 + 0.03], [x, t, d / 2 - 0.03], [x, 0.08, d / 2 - 0.03]], 0.017, STEEL, 'steel', { sides: 8, bend: 0.08 }).box([x - 0.012, 0.6, -d / 2 + 0.06], [x + 0.012, t - 0.08, d / 2 - 0.06], 0xc9d2cf, 'plain', { r: 0.008 });
    for (const z of [-d / 2, d / 2]) m.tube([[-0.45, h - 0.14, z], [-0.45, h + 0.2, z], [0.45, h + 0.2, z], [0.45, h - 0.14, z]], 0.011, STEEL, 'steel', { sides: 7, bend: 0.06 });
    cushion(m, [-w / 2 + 0.3, h + 0.05, 0], 0.4, 0.12, d - 0.25, 0xe0e0da, seed);
  },
  drip(m, {}) { for (let i = 0; i < 5; i++) { const a = (i / 5) * 2 * PI; m.tube([[0, 0.07, 0], [sin(a) * 0.24, 0.03, cos(a) * 0.24]], 0.01, STEEL, 'steel', { sides: 6 }); } m.tube([[0, 0.05, 0], [0, 1.95, 0]], 0.012, STEEL, 'steel', { sides: 8 }).tube([[-0.14, 1.9, 0], [0, 1.95, 0], [0.14, 1.9, 0]], 0.006, STEEL, 'steel', { sides: 5 }).box([0.09, 1.58, -0.02], [0.19, 1.87, 0.02], 0xc9d8da, 'plain', { r: 0.018 }).tube([[0.14, 1.58, 0], [0.14, 1.3, 0.02], [0.3, 0.9, 0.05], [0.5, 0.75, 0.1]], 0.004, 0xc9d8da, 'plain', { sides: 5, bend: 0.1 }); },
  medicine(m, { w = 1, d = 0.4, h = 1.8 }) {
    m.box([-w / 2, 0, -d / 2], [w / 2, 0.85, d / 2 - 0.02], WHITE, 'paint', { r: 0.005 }); fronts(m, d / 2 - 0.02, [[-w / 2, 0, 0.05, 0.84, 'r'], [0, w / 2, 0.05, 0.84, 'l']], 0xd2d6d0);
    m.box([-w / 2, 0.85, -d / 2], [-w / 2 + 0.02, h, d / 2 - 0.05], WHITE, 'paint').box([w / 2 - 0.02, 0.85, -d / 2], [w / 2, h, d / 2 - 0.05], WHITE, 'paint').box([-w / 2, h - 0.02, -d / 2], [w / 2, h, d / 2 - 0.05], WHITE, 'paint').box([-w / 2 + 0.02, 0.85, -d / 2], [w / 2 - 0.02, h - 0.02, -d / 2 + 0.01], 0xb9c4c0, 'paint');
    for (const y of [1.15, 1.45]) m.box([-w / 2 + 0.02, y, -d / 2 + 0.01], [w / 2 - 0.02, y + 0.012, d / 2 - 0.06], 0xc4d0cf, 'plain');
    for (let l = 0; l < 3; l++) for (let i = 0; i < 8; i++) { const k = chance(l * 9 + i), x = -w / 2 + 0.08 + i * 0.12, y = [0.85, 1.162, 1.462][l]; if (k < 0.3) m.box([x - 0.035, y, -0.06], [x + 0.035, y + 0.07 + k * 0.2, 0.02], [0xe0dfd6, 0x7fa9b8, 0xb9503f][i % 3], 'card', { r: 0.002 }); else if (k < 0.8) bottle(m, x, y, -0.02, [0x8a5a22, 0xdfe2dc, 0x7fa9b8][i % 3], 0.1 + k * 0.07, 0.024); }
  },
  lantern(m, {}) { m.turn(0, 0, [[0.07, 0], [0.075, 0.01], [0.07, 0.05], [0.05, 0.06], [0.05, 0.065]], 0x3f5c4c, 'plain', { sides: 14 }).turn(0, 0, [[0.05, 0.17], [0.06, 0.175], [0.055, 0.2], [0.02, 0.22], [0, 0.222]], 0x3f5c4c, 'plain', { sides: 14 }).turn(0, 0, [[0.045, 0.06], [0.047, 0.12], [0.045, 0.175]], 0xe8e2c8, 'plain', { sides: 14 }).tube([[-0.05, 0.19, 0], [-0.05, 0.28, 0], [0.05, 0.28, 0], [0.05, 0.19, 0]], 0.004, STEEL, 'steel', { sides: 5, bend: 0.03 }); },
  screen(m, { w = 1.6, h = 1.7, seed = 1 }) { for (const x of [-w / 2, 0, w / 2]) m.tube([[x, 0.04, 0], [x, h, 0]], 0.012, STEEL, 'steel', { sides: 7 }).tube([[x, 0.05, -0.2], [x, 0.05, 0.2]], 0.011, STEEL, 'steel', { sides: 6 }); for (const s of [-1, 1]) PARTS.curtain(m, { w: w / 2 - 0.05, h: h - 0.4, x: (s * w) / 4, y: 0.3, z: 0, color: 0xa9c0b8, seed: seed + s, waves: 5, thin: 0.5 }); },
  stretcher(m, { w = 1.9 }) { m.box([-w / 2, 0.02, -0.02], [w / 2, 0.44, 0.03], 0xc26a2c, 'cloth', { r: 0.02 }); for (const y of [0.0, 0.46]) m.tube([[-w / 2 - 0.12, y + 0.02, 0.005], [w / 2 + 0.12, y + 0.02, 0.005]], 0.018, 0x9aa3a6, 'steel', { sides: 8 }); for (const x of [-0.5, 0.1, 0.6]) m.box([x - 0.025, 0.01, 0.03], [x + 0.025, 0.45, 0.035], 0x1b2023, 'cloth', { skip: 'z-' }); },
  carton(m, { w = 0.4, d = 0.3, h = 0.28, open = false }) { const c = 0xa98d63; m.box([-w / 2, 0, -d / 2], [w / 2, h, d / 2], c, 'card', { r: 0.004, skip: open ? 'y+' : '' }); if (open) { m.quad([-w / 2 + 0.01, h - 0.08, d / 2 - 0.01], [w / 2 - 0.01, h - 0.08, d / 2 - 0.01], [w / 2 - 0.01, h - 0.08, -d / 2 + 0.01], [-w / 2 + 0.01, h - 0.08, -d / 2 + 0.01], 0x3b2f20, 'card', { light: false }); for (const [t, a] of [[0, 0.9], [2, 0.5], [1, 0.7], [3, 1.1]]) { const l = t % 2 ? d : w, o = t % 2 ? w / 2 : d / 2; m.at(0, h, 0, t, () => m.at(0, 0, o, 0, () => m.sheet(1, 1, (u, v) => [(u - 0.5) * l, v * 0.13 * cos(a), v * 0.13 * sin(a)], l, 0.13, c, 'card', { light: false, both: true }))); } } else m.box([-0.025, h, -d / 2], [0.025, h + 0.001, d / 2], 0xc8b88e, 'plain', { skip: 'y-' }); },
  coffee(m, {}) { m.box([-0.2, 0, -0.2], [0.2, 0.06, 0.2], 0x24292c, 'plain', { r: 0.01 }).box([-0.2, 0.06, -0.2], [0.2, 0.46, -0.03], 0x24292c, 'plain', { r: 0.01 }).box([-0.2, 0.34, -0.03], [0.2, 0.46, 0.18], 0x2c3235, 'plain', { r: 0.012 }).box([-0.05, 0.38, 0.18], [0.05, 0.43, 0.184], 0x6d7d6a, 'plain', { skip: 'z-' }); m.turn(0, 0.07, [[0.06, 0.06], [0.075, 0.07], [0.078, 0.15], [0.055, 0.2], [0.058, 0.22]], 0x2c1a10, 'plain', { sides: 14 }).tube([[0.075, 0.18, 0.07], [0.125, 0.175, 0.07], [0.12, 0.09, 0.07], [0.077, 0.085, 0.07]], 0.007, 0x15181a, 'plain', { sides: 6, bend: 0.02 }); },
  crate(m, { w = 0.55, d = 0.36, h = 0.28, color = BLUE, full = 0 }) { for (const [a, b] of [[[-w / 2, 0, -d / 2], [w / 2, 0.015, d / 2]], [[-w / 2, 0, d / 2 - 0.015], [w / 2, h, d / 2]], [[-w / 2, 0, -d / 2], [w / 2, h, -d / 2 + 0.015]], [[-w / 2, 0, -d / 2 + 0.015], [-w / 2 + 0.015, h, d / 2 - 0.015]], [[w / 2 - 0.015, 0, -d / 2 + 0.015], [w / 2, h, d / 2 - 0.015]]]) m.box(a, b, color, 'plain', { r: 0.004 }); if (full) for (let i = 0; i < 6; i++) bottle(m, -w / 2 + 0.09 + (i % 3) * 0.18, 0.015, -0.08 + (i > 2 ? 0.16 : 0), 0x8fb0b8, 0.3, 0.038); },
};
export { cushion, duvet, hung };

// Parts that stand on other parts or appear later.
Object.assign(PARTS, {
  /** Free tubes: [[points, radius, colour, surface], ...] in the measures of the plan. */
  tubes(m, { list = [] }) { for (const [points, r, color, layer] of list) m.tube(points, r, color, layer, { sides: 9 }); },
  stool(m, { w = 0.32, h = 0.45, color = LIGHTWOOD }) { m.box([-w / 2, h - 0.03, -w / 2], [w / 2, h, w / 2], color, 'wood', { r: 0.008 }); feet(m, w - 0.06, w - 0.06, h - 0.03, 0.014); },
  book(m, { color = 0x6d2f28 }) { m.box([-0.11, 0, -0.08], [0, 0.01, 0.08], 0xe0dac6, 'card', { r: 0.003 }).box([0, 0, -0.08], [0.11, 0.013, 0.08], 0xe0dac6, 'card', { r: 0.003 }).box([-0.116, 0, -0.085], [0.116, 0.003, 0.085], color, 'card').tube([[0.05, 0.02, 0.05], [0.14, 0.012, 0.1]], 0.0045, 0x1c2830, 'plain', { sides: 5 }); },
  basin(m, { w = 0.5, d = 0.38 }) {
    m.box([-w / 2, 0.0, -d / 2], [w / 2, 0.006, d / 2], 0x3f474a, 'steel', { r: 0.002, skip: 'y-' }).sheet(8, 6, (u, v) => { const a = u * 2 - 1, b = v * 2 - 1, k = smooth(1, 0.8, max(abs(a), abs(b))); return [(a * w * 0.47), 0.009 - 0.003 * k, -b * d * 0.46]; }, w, d, 0x5d6669, 'steel', { light: false });
    m.tube([[0, 0, -d / 2 - 0.04], [0, 0.24, -d / 2 - 0.04], [0, 0.24, -d / 2 + 0.14], [0, 0.19, -d / 2 + 0.14]], 0.012, 0xc3c9ca, 'steel', { sides: 8, bend: 0.05 });
  },
  mugs(m, { n = 4 }) { for (let i = 0; i < n; i++) mug(m, (i - n / 2) * 0.1, 0, 0.02 * (i % 2), [WHITE, 0x44606b, 0xb23c34, 0x3f7a55][i % 4], i * 0.9); },
  mask(m, {}) { m.sheet(8, 5, (u, v) => [(u - 0.5) * 0.17, 0.008 + 0.03 * sin(u * PI) * sin(v * PI), (0.5 - v) * 0.1 + 0.01 * sin(u * 9)], 0.17, 0.1, 0x8fb8c4, 'cloth', { light: false, both: true }); for (const s of [-1, 1]) m.tube([[s * 0.085, 0.006, -0.04], [s * 0.13, 0.004, -0.01], [s * 0.12, 0.004, 0.03], [s * 0.085, 0.006, 0.04]], 0.0016, WHITE, 'cloth', { sides: 4, bend: 0.02 }); },
  shards(m, {}) { for (let i = 0; i < 9; i++) { const a = chance(i * 3) * 6.28, r = 0.05 + chance(i * 5) * 0.4; m.at(sin(a) * r, 0.004, cos(a) * r, a, () => m.sheet(2, 1, (u, v) => [(u - 0.5) * 0.07, 0.012 * u * v, (0.5 - v) * 0.05 * (1 - 0.6 * u)], 0.07, 0.05, 0xdcdcd4, 'plain', { light: false, both: true })); } },
  /** The trace of a foot that is dragged: a thin dark strip on the floor, with a step next to it now and then. l: along z. */
  /** The washroom of a cabin: a closed box of white panels with a door; front at +z. */
  wetunit(m, { w = 1.4, d = 1.1, h = 2.34 }) {
    const c = 0xd3d6cf, z = d / 2, a = -0.33 + (w > 1.2 ? 0.2 : 0), b = a + 0.66;
    m.box([-w / 2, 0.06, -d / 2], [w / 2, h, z], c, 'paint', { r: 0.02, skip: 'y-' }).box([-w / 2 + 0.02, 0, -d / 2 + 0.02], [w / 2 - 0.02, 0.06, z - 0.02], DARK, 'rubber', { skip: 'y+y-' });
    for (const [x0, x1, y0, y1] of [[a - 0.045, a, 0.06, 2.06], [b, b + 0.045, 0.06, 2.06], [a - 0.045, b + 0.045, 2.02, 2.065]]) m.box([x0, y0, z], [x1, y1, z + 0.014], STEEL, 'steel', { r: 0.004, skip: 'z-' });
    m.box([a + 0.004, 0.09, z], [b - 0.004, 2.016, z + 0.01], 0xbfc8c6, 'paint', { r: 0.004, skip: 'z-' });
    for (let i = 0; i < 6; i++) m.box([a + 0.14, 0.18 + i * 0.036, z + 0.009], [b - 0.14, 0.2 + i * 0.036, z + 0.016], 0x6d777a, 'paint', { skip: 'z-' });
    handle(m, b - 0.07, 1.04, z + 0.01, 0.11); m.at(b - 0.07, 1.16, z + 0.01, 0, () => m.tube([[0, 0, 0], [0, 0, 0.012]], 0.018, STEEL, 'steel', { sides: 12 }));
    m.box([a + 0.2, 1.62, z + 0.009], [b - 0.2, 1.72, z + 0.013], 0x3d6f86, 'plain', { skip: 'z-' });
  },
  rug(m, { w = 1.9, d = 1.3, color = 0x5c322d, edge = 0x9c8b6e }) { m.box([-w / 2, 0, -d / 2], [w / 2, 0.009, d / 2], edge, 'cloth', { r: 0.004, skip: 'y-', fine: 1.2 }).quad([-w / 2 + 0.09, 0.0105, d / 2 - 0.09], [w / 2 - 0.09, 0.0105, d / 2 - 0.09], [w / 2 - 0.09, 0.0105, -d / 2 + 0.09], [-w / 2 + 0.09, 0.0105, -d / 2 + 0.09], color, 'cloth', { fine: 1.2 }); },
  armchair(m, { color = 0x5a4632 }) {
    for (const x of [-0.31, 0.31]) m.box([x - 0.07, 0.07, -0.36], [x + 0.07, 0.6, 0.33], color, 'leather', { r: 0.045, foot: 0.3 });
    m.box([-0.25, 0.1, -0.3], [0.25, 0.3, 0.3], color, 'leather', { r: 0.03, foot: 0.4 }).box([-0.235, 0.29, -0.2], [0.235, 0.43, 0.35], color, 'leather', { r: 0.055 }).at(0, 0.3, -0.31, 0, () => m.box([-0.25, 0, -0.07], [0.25, 0.56, 0.08], color, 'leather', { r: 0.06 }), [-0.16, 0]);
    for (const x of [-0.31, 0.31]) for (const z of [-0.28, 0.26]) m.tube([[x, 0, z], [x, 0.08, z]], 0.018, DARK, 'paint', { sides: 7 });
  },
  /** time: [hours, minutes] the hands stand at. */
  clock(m, { time = [11, 52] }) {
    const hand = (turn, r, w) => { const a = turn * Math.PI * 2, [x, z] = [Math.sin(a), -Math.cos(a)]; m.tube([[-x * 0.02, 0.028, -z * 0.02], [x * r, 0.028, z * r]], w, 0x15181a, 'plain', { sides: 4 }); };
    m.at(0, 0, 0, 0, () => {
      m.turn(0, 0, [[0.14, 0], [0.145, 0.015], [0.135, 0.03], [0.128, 0.022]], 0x2a3236, 'plain', { sides: 24 }).turn(0, 0, [[0.129, 0.023], [0, 0.0231]], 0xe9e6da, 'plain', { sides: 24 });
      for (let i = 0; i < 12; i++) { const a = (i * Math.PI) / 6, [x, z] = [Math.sin(a), -Math.cos(a)], r = i % 3 ? 0.108 : 0.098; m.tube([[x * r, 0.024, z * r], [x * 0.119, 0.024, z * 0.119]], i % 3 ? 0.002 : 0.0035, 0x2a3236, 'plain', { sides: 4 }); }
      hand((time[0] + time[1] / 60) / 12, 0.062, 0.0045);
      hand(time[1] / 60, 0.098, 0.003);
    }, [Math.PI / 2, 0]);
  },
  shelfboard(m, { w = 1.4, d = 0.22 }) { m.box([-w / 2, 0, 0], [w / 2, 0.022, d], WHITE, 'paint', { r: 0.005 }); for (const x of [-w / 2 + 0.12, w / 2 - 0.12]) m.box([x - 0.012, -0.12, 0], [x + 0.012, 0, 0.02], STEEL, 'steel').box([x - 0.008, -0.02, 0.02], [x + 0.008, 0, d - 0.04], STEEL, 'steel'); },
});
Object.assign(PARTS, PLANT);
