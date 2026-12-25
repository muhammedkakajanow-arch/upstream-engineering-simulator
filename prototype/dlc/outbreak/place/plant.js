// Parts of the places where people work (ROADMAP D3.3b, pure logic): desks with screens, switchgear, stores on deck.
// The same rules as in parts.js: middle of the footprint at the origin, front to +z. ILLUSTRATIVE (Class C) shapes: no
// real product, no rating, nothing to operate from. Fiction. Pictures of the screens: world/screens.js.
import { chance } from './mesh.js';

const { sin, cos, PI, max, min, abs, round } = Math;
const STEEL = 0x9aa3a6, DARK = 0x2a3236, WHITE = 0xdcdcd4, RED = 0xa8281e, YELLOW = 0xd0a32c, GREEN = 0x2f7a55, BLUE = 0x3b5f86, RUST = 0x7a4a2c, GREY = 0x8f9a9c;
const ring = (n, f) => Array.from({ length: n + 1 }, (_, i) => f((i / n) * 2 * PI));
const lie = [PI / 2, 0]; // a body turned around y lies down, its lid looks to +z
const light = (m, x, y, z, what, r = 0.012) => m.box([x - r - 0.004, y - r - 0.004, z], [x + r + 0.004, y + r + 0.004, z + 0.006], DARK, 'plain', { skip: 'z-' }).glow([x - r, y - r, z + 0.0075], [x + r, y - r, z + 0.0075], [x + r, y + r, z + 0.0075], [x - r, y + r, z + 0.0075], what);
const screen = (m, x, y, z, turn, w, h, pic, tilt = -0.08) => m.at(x, y, z, turn, () => m.box([-w / 2 - 0.012, -h / 2 - 0.012, -0.03], [w / 2 + 0.012, h / 2 + 0.012, 0], 0x14181a, 'plain', { r: 0.006 }).glow([-w / 2, -h / 2, 0.002], [w / 2, -h / 2, 0.002], [w / 2, h / 2, 0.002], [-w / 2, h / 2, 0.002], pic), [tilt, 0]);
const plate = (m, x, y, z, w = 0.14, h = 0.05, color = WHITE) => m.box([x - w / 2, y - h / 2, z], [x + w / 2, y + h / 2, z + 0.003], color, 'plain', { skip: 'z-' });
/** A yellow triangle with a dark bolt: careful, voltage. */
const danger = (m, x, y, z, s = 0.09) => { const T = (k, d, c) => m.quad([x - s * k, y - s * 0.6 * k, z + d], [x + s * k, y - s * 0.6 * k, z + d], [x + 0.001, y + s * 1.1 * k, z + d], [x - 0.001, y + s * 1.1 * k, z + d], c, 'plain', { light: false }); T(1, 0.002, 0x17191a); T(0.82, 0.003, YELLOW); m.quad([x - s * 0.12, y - s * 0.38, z + 0.004], [x + s * 0.05, y - s * 0.1, z + 0.004], [x + s * 0.14, y + s * 0.5, z + 0.004], [x - s * 0.16, y + s * 0.02, z + 0.004], 0x17191a, 'plain', { light: false }); };
const gauge = (m, x, y, z, r, a) => m.at(x, y, z, 0, () => m.turn(0, 0, [[r * 1.12, 0], [r * 1.12, 0.018], [r, 0.02], [r * 0.96, 0.012], [0, 0.012]], DARK, 'plain', { sides: 18 }).turn(0, 0, [[r * 0.95, 0.0125], [0, 0.0126]], 0xe9e6da, 'plain', { sides: 18 }).at(0, 0.014, 0, 0, () => m.box([-0.003, 0, -r * 0.8], [0.003, 0.002, r * 0.12], RED, 'plain', { skip: 'y-' }), [0, 0]), [PI / 2, a]);
const wheel = (m, r, color = RED) => { m.tube(ring(16, (a) => [r * cos(a), r * sin(a), 0]), r * 0.09, color, 'paint', { sides: 7, ends: false }); for (let i = 0; i < 4; i++) m.tube([[0, 0, 0], [r * cos((i * PI) / 2 + 0.4), r * sin((i * PI) / 2 + 0.4), 0]], r * 0.055, color, 'paint', { sides: 6 }); m.tube([[0, 0, -0.03], [0, 0, 0.02]], r * 0.17, STEEL, 'steel', { sides: 8 }); };
const coil = (m, r, thick, turns, color, layer = 'cloth') => { for (let i = 0; i < turns; i++) m.tube(ring(20, (a) => [(r + 0.02 * chance(i)) * cos(a) + 0.01 * chance(i * 3), thick + i * thick * 1.7 + 0.006 * sin(a * 3 + i), (r + 0.02 * chance(i + 5)) * sin(a)]), thick, color, layer, { sides: 7, ends: false }); };

export const PLANT = {
  // ---- control room
  /** Desk for several people with two screens each; pictures: numbers of the screens from left to right. */
  console(m, { w = 4, d = 0.84, seats = 3, pictures = [0, 1, 2, 0, 4, 1], color = 0x9d8b70 }) {
    m.box([-w / 2, 0.735, -d / 2], [w / 2, 0.775, d / 2], color, 'wood', { r: 0.012 }).box([-w / 2, 0.775, -d / 2], [w / 2, 0.86, -d / 2 + 0.05], 0x3a4448, 'paint', { r: 0.006, skip: 'y-' });
    m.box([-w / 2 + 0.05, 0.08, -d / 2 + 0.03], [w / 2 - 0.05, 0.735, -d / 2 + 0.05], 0x4a565b, 'paint');
    for (let i = 0; i <= seats; i++) { const x = -w / 2 + 0.04 + ((w - 0.08) * i) / seats; m.box([x - 0.025, 0, -d / 2 + 0.03], [x + 0.025, 0.735, d / 2 - 0.05], 0x3f4a4f, 'paint', { r: 0.006, foot: 0.25 }); }
    for (let i = 0; i < seats; i++) {
      const x = -w / 2 + (w * (i + 0.5)) / seats;
      for (const s of [-1, 1]) {
        const k = i * 2 + (s > 0 ? 1 : 0), X = x + s * 0.29;
        m.box([X - 0.1, 0.775, -0.26], [X + 0.1, 0.787, -0.08], DARK, 'plain', { r: 0.005, skip: 'y-' }).box([X - 0.022, 0.787, -0.2], [X + 0.022, 1.0, -0.17], DARK, 'plain');
        screen(m, X, 1.05, -0.13, -s * 0.13, 0.5, 0.3, pictures[k % pictures.length]);
      }
      m.at(x + 0.02 * (i - 1), 0.776, 0.15, 0.03 * (i - 1), () => { m.box([-0.22, 0, -0.07], [0.22, 0.016, 0.07], 0x1d2326, 'plain', { r: 0.005, skip: 'y-' }); for (let r = 0; r < 4; r++) m.box([-0.207, 0.016, -0.06 + r * 0.03], [0.207, 0.021, -0.036 + r * 0.03], 0x39434a, 'plain', { skip: 'y-' }); });
      m.at(x + 0.33, 0.776, 0.16, 0.1, () => m.box([-0.028, 0, -0.045], [0.028, 0.03, 0.045], 0x1d2326, 'plain', { r: 0.012, skip: 'y-' }));
      m.tube([[x - 0.29, 0.79, -0.22], [x - 0.1, 0.782, -0.3], [x + 0.29, 0.79, -0.22]], 0.006, 0x15181a, 'rubber', { sides: 5, bend: 0.05 });
    }
  },
  /** A large screen on a wall. */
  display(m, { w = 1.45, h = 0.9, picture = 0 }) { m.box([-w / 2 + 0.2, -h / 2 + 0.2, 0], [w / 2 - 0.2, h / 2 - 0.2, 0.04], DARK, 'steel', { skip: 'z-' }); screen(m, 0, 0, 0.075, 0, w, h, picture, 0); },
  /** Box with keys and lamps on a desk: what the operator reaches without looking. */
  keys(m, { w = 0.5, n = 8, seed = 1 }) {
    m.at(0, 0.0, 0, 0, () => { m.box([-w / 2, 0, -0.1], [w / 2, 0.05, 0.1], 0x55636a, 'paint', { r: 0.008, skip: 'y-' }); for (let i = 0; i < n; i++) for (const r of [0, 1]) { const x = -w / 2 + (w * (i + 0.5)) / n, on = chance(seed + i * 3 + r) > 0.72; m.box([x - 0.018, 0.05, -0.065 + r * 0.075], [x + 0.018, 0.058, -0.02 + r * 0.075], on ? [0.5, 0.5, 0.46] : [0.12, 0.13, 0.13], 'plain', { r: 0.003, skip: 'y-' }); if (on) m.glow([x - 0.014, 0.0585, -0.024 + r * 0.075], [x + 0.014, 0.0585, -0.024 + r * 0.075], [x + 0.014, 0.0585, -0.061 + r * 0.075], [x - 0.014, 0.0585, -0.061 + r * 0.075], ['green', 'amber', 'red'][round(chance(seed * 5 + i) * 2)]); } }, [0.12, 0]);
  },
  binders(m, { n = 9, seed = 1, h = 0.32 }) { let x = 0; for (let i = 0; i < n; i++) { const w = 0.05 + 0.03 * chance(seed + i), c = [0x2f4a63, 0x7a2f28, 0x2f3a3f, 0x35604c, 0xb9b3a2][round(chance(seed * 3 + i) * 4)]; m.box([x, 0, -0.14], [x + w - 0.004, h, 0.12], c, 'card', { r: 0.004 }).box([x + 0.01, h * 0.55, 0.12], [x + w - 0.014, h * 0.85, 0.1215], 0xe5e1d4, 'card', { skip: 'z-' }); x += w; } },
  laptopon(m, { picture = 7 }) { m.box([-0.17, 0, -0.12], [0.17, 0.018, 0.12], 0x33393c, 'plain', { r: 0.005 }).box([-0.15, 0.018, -0.09], [0.15, 0.021, 0.03], 0x171b1d, 'plain', { skip: 'y-' }); screen(m, 0, 0.125, -0.145, 0, 0.32, 0.2, picture, -0.25); },
  headset(m, {}) { m.tube(ring(12, (a) => [0.075 * cos(a / 2), 0.012 + 0.0 * a, -0.08 * sin(a / 2)]), 0.006, DARK, 'plain', { sides: 6 }); for (const s of [-1, 1]) m.turn(s * 0.075, 0.01, [[0.032, 0], [0.036, 0.012], [0.03, 0.03], [0, 0.03]], 0x1d2326, 'leather', { sides: 12 }); m.tube([[0.075, 0.015, 0.03], [0.05, 0.02, 0.09], [0.01, 0.02, 0.1]], 0.004, DARK, 'plain', { sides: 5 }); },
  /** The frame around the board with the tags; the tags themselves are drawn by the game. */
  tagframe(m, { w = 1.8, h = 1.16 }) { m.box([-w / 2, -h / 2, 0], [w / 2, h / 2, 0.035], 0x8d979b, 'steel', { r: 0.006, skip: 'z-' }).box([-w / 2 + 0.05, -h / 2 - 0.05, 0], [w / 2 - 0.05, -h / 2, 0.07], 0x79848a, 'steel', { r: 0.004 }); },

  // ---- electrical
  /** One cubicle of a switchboard. kind 0: meters, 1: drawers with handles, 2: grille and display, 3: a plain front for something that hangs on it. */
  cubicle(m, { w = 0.9, h = 2.1, d = 0.8, kind = 0, seed = 1, open = 0, color = 0xa5aaa4 }) {
    const z = d / 2;
    m.box([-w / 2 + 0.02, 0, -z + 0.04], [w / 2 - 0.02, 0.1, z - 0.04], DARK, 'paint', { skip: 'y+y-' });
    if (open) m.box([-w / 2 + 0.002, 0.1, -z], [-w / 2 + 0.03, h, z], color, 'paint').box([w / 2 - 0.03, 0.1, -z], [w / 2 - 0.002, h, z], color, 'paint').box([-w / 2 + 0.03, 0.1, -z], [w / 2 - 0.03, h, -z + 0.03], 0x7c837f, 'steel').box([-w / 2, h - 0.03, -z], [w / 2, h, z], color, 'paint');
    else m.box([-w / 2 + 0.002, 0.1, -z], [w / 2 - 0.002, h, z - 0.02], color, 'paint', { r: 0.004 });
    const front = () => {
      if (kind === 1) {
        for (let i = 0; i < 4; i++) { const y0 = 0.14 + i * 0.47; m.box([-w / 2 + 0.03, y0, 0], [w / 2 - 0.03, y0 + 0.44, 0.02], 0xb4b8b1, 'paint', { r: 0.006 }); m.at(-w * 0.2, y0 + 0.24, 0.02, 0, () => m.turn(0, 0, [[0.045, 0], [0.045, 0.012], [0.04, 0.016], [0, 0.016]], DARK, 'plain', { sides: 16 }).at(0, 0.016, 0, 0, () => m.box([-0.011, 0, -0.04], [0.011, 0.022, 0.04], chance(seed + i) > 0.3 ? RED : 0x20272a, 'plain', { r: 0.004 }), [0, chance(seed + i) > 0.3 ? 0 : 0]), [PI / 2, 0]); for (let k = 0; k < 2; k++) light(m, w * 0.1 + k * 0.08, y0 + 0.31, 0.02, chance(seed * 3 + i + k) > 0.5 ? (k ? 'green' : 'white') : 'off'); plate(m, w * 0.16, y0 + 0.15, 0.02); m.tube([[w * 0.34, y0 + 0.12, 0.02], [w * 0.34, y0 + 0.12, 0.05], [w * 0.34, y0 + 0.32, 0.05], [w * 0.34, y0 + 0.32, 0.02]], 0.008, STEEL, 'steel', { sides: 6 }); }
        return;
      }
      m.box([-w / 2 + 0.02, 0.12, 0], [w / 2 - 0.02, h - 0.04, 0.02], 0xb4b8b1, 'paint', { r: 0.008 });
      plate(m, 0, h - 0.14, 0.02, 0.42, 0.07, 0x2c4452);
      if (kind === 3) { for (let i = 0; i < 8; i++) m.box([-0.24, 0.24 + i * 0.035, 0.02], [0.24, 0.256 + i * 0.035, 0.028], 0x59646a, 'paint', { skip: 'z-' }); return; }
      if (kind === 0) { for (let i = 0; i < 3; i++) gauge(m, -0.2 + i * 0.2, h - 0.36, 0.02, 0.07, 0.5 * (chance(seed + i) - 0.5)); for (let i = 0; i < 6; i++) light(m, -0.25 + i * 0.1, h - 0.54, 0.02, ['green', 'off', 'amber', 'green', 'off', 'red'][(i + seed) % 6]); danger(m, 0, 1.12, 0.02, 0.1); for (let i = 0; i < 8; i++) m.box([-0.24, 0.24 + i * 0.035, 0.02], [0.24, 0.256 + i * 0.035, 0.028], 0x59646a, 'paint', { skip: 'z-' }); }
      else { m.box([-0.2, h - 0.48, 0.02], [0.2, h - 0.26, 0.03], DARK, 'plain', { r: 0.004 }).glow([-0.17, h - 0.45, 0.032], [0.17, h - 0.45, 0.032], [0.17, h - 0.29, 0.032], [-0.17, h - 0.29, 0.032], 1); for (let i = 0; i < 18; i++) m.box([-0.3, 0.3 + i * 0.045, 0.02], [0.3, 0.32 + i * 0.045, 0.03], 0x59646a, 'paint', { skip: 'z-' }); danger(m, -0.26, h - 0.66, 0.02, 0.07); }
      m.box([w / 2 - 0.12, 1.0, 0.02], [w / 2 - 0.08, 1.24, 0.045], 0x1c2225, 'plain', { r: 0.006 });
    };
    if (!open) { m.at(0, 0, z - 0.02, 0, front); return; }
    // open: bars of copper, breakers, and a leaf that stands out into the room
    for (let i = 0; i < 3; i++) m.box([-0.2 + i * 0.17, 0.3, -z + 0.08], [-0.16 + i * 0.17, h - 0.1, -z + 0.095], 0xa8683c, 'steel');
    for (let r = 0; r < 3; r++) { m.box([-w / 2 + 0.06, 0.55 + r * 0.45, -z + 0.14], [w / 2 - 0.06, 0.58 + r * 0.45, -z + 0.18], STEEL, 'steel'); for (let i = 0; i < 6; i++) if (!(r === 1 && i === 3)) m.box([-0.33 + i * 0.11, 0.5 + r * 0.45, -z + 0.18], [-0.24 + i * 0.11, 0.66 + r * 0.45, -z + 0.27], chance(i + r * 7) > 0.8 ? 0x59646a : 0x1f2629, 'plain', { r: 0.004 }); }
    for (let i = 0; i < 7; i++) m.tube([[-0.3 + i * 0.1, 0.1, -z + 0.2], [-0.3 + i * 0.1 + 0.03 * sin(i * 2), 0.32, -z + 0.24], [-0.3 + i * 0.1, 0.5, -z + 0.22]], 0.009, [0x6b2f22, 0x23282b, 0x2f4a63][i % 3], 'rubber', { sides: 5, ends: false });
    m.at(-w / 2 + 0.01, 0, z, -open, () => m.at(w / 2, 0, 0, 0, front));
  },
  /** The four lines of the platform, side by side: the panel of the second puzzle hangs here. */
  lines(m, { w = 0.62, h = 0.86 }) {
    m.box([-w / 2, 0, 0], [w / 2, h, 0.09], 0x34434b, 'paint', { r: 0.008, skip: 'z-' }).box([-w / 2 + 0.03, 0.03, 0.09], [w / 2 - 0.03, h - 0.03, 0.095], 0x26333a, 'plain', { skip: 'z-' });
    for (let i = 0; i < 4; i++) { const x = -0.2 + i * 0.133; m.box([x - 0.045, 0.24, 0.095], [x + 0.045, 0.5, 0.13], 0x1a2226, 'plain', { r: 0.006 }).box([x - 0.02, 0.32, 0.13], [x + 0.02, 0.46, 0.165], [YELLOW, 0x3f9b62, 0x3a8fae, RED][i], 'plain', { r: 0.006 }); light(m, x, 0.58, 0.095, ['amber', 'green', 'blue', 'red'][i], 0.016); plate(m, x, 0.18, 0.095, 0.09, 0.05); }
    plate(m, 0, 0.72, 0.095, 0.44, 0.09, 0xd9d4c4); for (let i = 0; i < 4; i++) m.tube([[-0.2 + i * 0.133, h, 0.045], [-0.2 + i * 0.133, h + 0.5, 0.045]], 0.016, 0x59646a, 'paint', { sides: 7, ends: false });
  },
  /** Distribution box on a wall with pipes going up. */
  junction(m, { w = 0.4, h = 0.55, d = 0.16, pipes = 3, up = 1.0, color = GREY, lamp = 'green' }) { m.box([-w / 2, 0, 0], [w / 2, h, d], color, 'paint', { r: 0.01, skip: 'z-' }).box([-w / 2 + 0.02, 0.02, d], [w / 2 - 0.02, h - 0.02, d + 0.012], 0xa3adae, 'paint', { r: 0.005, skip: 'z-' }); danger(m, 0, h * 0.55, d + 0.012, min(0.07, w * 0.2)); if (lamp) light(m, w * 0.3, h * 0.86, d + 0.012, lamp); for (let i = 0; i < pipes; i++) { const x = ((i + 0.5) / pipes - 0.5) * w * 0.8; m.tube([[x, h - 0.01, d / 2], [x, h + up, d / 2]], 0.014, 0x6d777a, 'paint', { sides: 7, ends: false }); m.tube([[x, h, d / 2], [x, h + 0.03, d / 2]], 0.022, STEEL, 'steel', { sides: 8 }); } },
  /** Ladder of steel for cables, hanging from the ceiling, along x. */
  ladderway(m, { w = 4, d = 0.4, drop = 0.5, cables = 8, seed = 1 }) {
    for (const z of [-d / 2, d / 2]) m.box([-w / 2, 0, z - 0.012], [w / 2, 0.08, z + 0.012], STEEL, 'steel');
    for (let x = -w / 2 + 0.15; x < w / 2; x += 0.3) m.box([x - 0.015, 0, -d / 2], [x + 0.015, 0.02, d / 2], STEEL, 'steel');
    for (let x = -w / 2 + 0.4; x < w / 2; x += 1.6) for (const z of [-d / 2, d / 2]) m.tube([[x, 0.05, z], [x, drop, z]], 0.007, 0x79848a, 'steel', { sides: 5, ends: false });
    const n = max(3, round(w / 0.7));
    for (let i = 0; i < cables; i++) m.tube(Array.from({ length: n + 1 }, (_, j) => [-w / 2 + (w * j) / n, 0.035 + 0.02 * chance(seed + i * 3 + j), -d / 2 + 0.04 + ((d - 0.08) * (i + 0.5)) / cables + 0.03 * (chance(seed + i * 7 + j) - 0.5)]), 0.011 + 0.01 * chance(seed + i), [0x17191a, 0x23282b, 0x6b2f22, 0x17191a, 0x31475a][i % 5], 'rubber', { sides: 6, ends: false });
  },
  /** Batteries of the emergency supply on a stand. */
  batteries(m, { w = 1.6, d = 0.5, rows = 2 }) { for (let r = 0; r < rows; r++) { const y = 0.16 + r * 0.55; m.box([-w / 2, y - 0.04, -d / 2], [w / 2, y, d / 2], 0x4a565b, 'paint'); const n = round(w / 0.2); for (let i = 0; i < n; i++) { const x = -w / 2 + 0.1 + i * 0.2; m.box([x - 0.085, y, -d / 2 + 0.05], [x + 0.085, y + 0.3, d / 2 - 0.05], 0x5a6a74, 'plain', { r: 0.008, skip: 'y-' }).box([x - 0.085, y + 0.3, -d / 2 + 0.06], [x + 0.085, y + 0.315, d / 2 - 0.06], 0x20272a, 'plain'); for (const s of [-1, 1]) m.turn(x, s * 0.1, [[0.016, y + 0.315], [0.016, y + 0.34], [0, y + 0.341]], s > 0 ? RED : 0x23282b, 'plain', { sides: 8 }); if (i) m.tube([[x - 0.2, y + 0.335, 0.1], [x - 0.1, y + 0.37, 0], [x, y + 0.335, -0.1]], 0.008, 0x17191a, 'rubber', { sides: 5, bend: 0.03 }); } } for (const x of [-w / 2 + 0.03, w / 2 - 0.03]) for (const z of [-d / 2 + 0.03, d / 2 - 0.03]) m.box([x - 0.02, 0, z - 0.02], [x + 0.02, 0.16 + (rows - 1) * 0.55, z + 0.02], 0x4a565b, 'paint'); },

  // ---- tools and stores
  toolbox(m, { color = RED, open = true }) { m.box([-0.25, 0, -0.11], [0.25, 0.2, 0.11], color, 'paint', { r: 0.008 }); if (open) { m.box([-0.23, 0.2, -0.09], [0.23, 0.203, 0.09], 0x15181a, 'plain').at(0, 0.2, -0.11, 0, () => m.box([-0.25, 0, -0.02], [0.25, 0.2, 0], color, 'paint', { r: 0.005 }), [-0.5, 0]); for (let i = 0; i < 5; i++) m.tube([[-0.18 + i * 0.08, 0.21, -0.05 + 0.03 * chance(i)], [-0.14 + i * 0.08, 0.235, 0.07]], 0.009, i % 2 ? STEEL : YELLOW, 'steel', { sides: 6 }); } else m.tube([[-0.1, 0.2, 0], [-0.1, 0.27, 0], [0.1, 0.27, 0], [0.1, 0.2, 0]], 0.01, DARK, 'plain', { sides: 7, bend: 0.03 }); },
  /** Tools left where they were used. */
  tools(m, { seed = 1 }) { m.at(-0.12, 0.012, 0.03, 0.4, () => m.box([-0.11, 0, -0.012], [0.09, 0.008, 0.012], STEEL, 'steel', { r: 0.003 }).box([0.08, 0, -0.026], [0.12, 0.009, 0.026], STEEL, 'steel', { r: 0.004 })); m.at(0.1, 0.0, -0.05, 1.2 + seed, () => m.tube([[-0.05, 0.015, 0], [0.04, 0.015, 0]], 0.014, YELLOW, 'plain', { sides: 8 }).tube([[0.04, 0.015, 0], [0.16, 0.01, 0]], 0.004, STEEL, 'steel', { sides: 6 })); m.at(0.02, 0.0, 0.13, 0.2, () => m.tube(ring(14, (a) => [0.05 * cos(a), 0.012, 0.05 * sin(a)]), 0.012, 0x1c2225, 'plain', { sides: 6, ends: false })); },
  /** Oil drums. */
  drums(m, { n = 3, seed = 1, colors = [BLUE, 0x35604c, RUST] }) { for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * 0.64, z = 0.1 * (chance(seed + i) - 0.5), c = colors[i % colors.length]; m.turn(x, z, [[0.28, 0], [0.292, 0.012], [0.285, 0.03], [0.285, 0.28], [0.298, 0.295], [0.285, 0.31], [0.285, 0.58], [0.298, 0.595], [0.285, 0.61], [0.285, 0.86], [0.294, 0.88], [0.28, 0.885], [0.275, 0.865], [0, 0.865]], c, 'paint', { sides: 20 }).turn(x + 0.14, z + 0.1, [[0.035, 0.865], [0.035, 0.885], [0, 0.887]], STEEL, 'steel', { sides: 10 }); } },
  /** Gas cylinders in a rack with a chain. */
  cylinders(m, { n = 4 }) { const w = n * 0.28; for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * 0.27; m.turn(x, 0, [[0.11, 0.04], [0.115, 0.06], [0.115, 1.25], [0.09, 1.38], [0.035, 1.45], [0.035, 1.5]], [0x5b6f7a, 0x4a4f52, 0x7a2f28, 0x5b6f7a][i % 4], 'paint', { sides: 16 }).turn(x, 0, [[0.05, 1.47], [0.055, 1.5], [0.055, 1.6], [0.04, 1.63], [0, 1.635]], YELLOW, 'paint', { sides: 12 }); } for (const y of [0.45, 1.05]) m.box([-w / 2, y, -0.17], [w / 2, y + 0.05, -0.13], GREY, 'paint').tube([[-w / 2, y + 0.03, -0.13], [-w / 2, y + 0.02, 0.12], [0, y - 0.02, 0.135], [w / 2, y + 0.02, 0.12], [w / 2, y + 0.03, -0.13]], 0.009, STEEL, 'steel', { sides: 5, bend: 0.05 }); for (const x of [-w / 2, w / 2]) m.box([x - 0.025, 0, -0.18], [x + 0.025, 1.2, -0.12], GREY, 'paint'); m.box([-w / 2, 0, -0.18], [w / 2, 0.04, 0.16], GREY, 'steel'); },
  pallet(m, { w = 1.2, d = 0.8, load = null, seed = 1 }) {
    for (let i = 0; i < 7; i++) m.box([-w / 2 + (i * (w - 0.1)) / 6, 0.115, -d / 2], [-w / 2 + (i * (w - 0.1)) / 6 + 0.1, 0.14, d / 2], 0x9c8360, 'wood', { flip: true });
    for (const z of [-d / 2 + 0.05, 0, d / 2 - 0.05]) m.box([-w / 2, 0, z - 0.045], [w / 2, 0.022, z + 0.045], 0x8c7452, 'wood').box([-w / 2, 0.022, z - 0.04], [w / 2, 0.115, z + 0.04], 0x7d6748, 'wood');
    if (load === 'cartons') for (let l = 0; l < 3; l++) for (let i = 0; i < 6; i++) { if (l === 2 && i > 3) continue; const x = -0.4 + (i % 3) * 0.39, z = i < 3 ? -0.19 : 0.19; m.box([x - 0.185, 0.142 + l * 0.27, z - 0.18], [x + 0.185, 0.408 + l * 0.27, z + 0.18], [0.4 + 0.08 * chance(seed + i + l * 7), 0.27 + 0.05 * chance(i + l), 0.14], 'card', { r: 0.004 }); }
    if (load === 'sacks') for (let l = 0; l < 3; l++) for (const s of [-1, 1]) m.sheet(12, 10, (u, v) => { const a = u * 2 - 1, b = v * 2 - 1, k = (1 - a ** 6) ** 0.5 * (1 - b ** 6) ** 0.5; return [s * 0.29 + a * 0.28, 0.14 + l * 0.17 + 0.19 * k, -b * 0.36]; }, 0.56, 0.72, 0xb3a88c, 'cloth', { light: false });
  },
  /** A cover of cloth over something: w × d × h, its rim moves in the wind. */
  tarp(m, { w = 1.3, d = 0.9, h = 0.9, color = 0x3f5f78, seed = 1 }) {
    m.sway((x, y, z) => (y < h * 0.45 ? (1 - y / (h * 0.45)) * 0.9 : 0) * (0.4 + 0.6 * chance(round(x * 3) + round(z * 3) * 5)), () => m.sheet(30, 26, (u, v) => {
      const a = (u * 2 - 1) * (w / 2 + h * 0.92), b = (v * 2 - 1) * (d / 2 + h * 0.92), ox = max(0, abs(a) - w / 2), oz = max(0, abs(b) - d / 2), drop = max(ox, oz), f = 0.03 * sin(a * 13 + seed) * sin(b * 11 + seed * 2);
      const px = min(abs(a), w / 2 + 0.03 + drop * 0.05) + (oz > ox ? min(ox, 0.03) : 0), pz = min(abs(b), d / 2 + 0.03 + drop * 0.05);
      return [Math.sign(a) * (px + (ox > 0 ? 0.035 * sin(b * 9 + seed) * (drop / h) + 0.03 * (drop / h) : 0)), max(0.02, h - drop) + (drop ? 0 : f * 0.6 - 0.02 * cos(a * 5) * cos(b * 5)), -Math.sign(b) * (pz + (oz > 0 ? 0.035 * sin(a * 9 + seed) * (drop / h) + 0.03 * (drop / h) : 0))];
    }, w + 2 * h, d + 2 * h, color, 'cloth', { light: false, both: true, tint: (u, v) => 0.86 + 0.14 * sin(u * 31 + v * 17) }));
    m.tube(ring(24, (t) => [(w / 2 + 0.06) * max(-1, min(1, 1.35 * cos(t))), h * 0.42, (d / 2 + 0.06) * max(-1, min(1, 1.35 * sin(t)))]), 0.008, 0xd8c08a, 'cloth', { sides: 5, ends: false });
  },
  /** Cable or hose on a drum of wood, standing on its rim. */
  cabledrum(m, { r = 0.5, w = 0.5, color = 0x9c8360 }) { m.at(0, r, 0, 0, () => { for (const s of [-1, 1]) m.turn(0, 0, s > 0 ? [[0, w / 2 + 0.03], [r, w / 2 + 0.03], [r, w / 2], [0, w / 2]].reverse() : [[0, -w / 2 - 0.03], [r, -w / 2 - 0.03], [r, -w / 2], [0, -w / 2]], color, 'wood', { sides: 26 }); for (let i = 0; i < 9; i++) m.tube(ring(20, (a) => [r * 0.72 * cos(a), -w / 2 + 0.03 + (i * (w - 0.06)) / 8, r * 0.72 * sin(a)]), w / 17, i % 4 === 1 ? 0x2b3033 : 0x17191a, 'rubber', { sides: 6, ends: false }); }, [PI / 2, 0]); for (const s of [-1, 1]) m.box([s * 0.2 - 0.05, 0, -w / 2], [s * 0.2 + 0.05, 0.06, w / 2], 0x7d6748, 'wood'); },
  rope(m, { r = 0.24, turns = 5, color = 0xc3ab7c }) { coil(m, r, 0.018, turns, color); m.tube([[r, 0.02, 0], [r + 0.12, 0.018, 0.16], [r + 0.02, 0.018, 0.36], [r + 0.16, 0.018, 0.5]], 0.018, color, 'cloth', { sides: 7, bend: 0.08 }); },
  hosecoil(m, { r = 0.28, turns = 4, color = 0x7a2f28 }) { coil(m, r, 0.026, turns, color, 'rubber'); m.tube([[r, 0.03, 0], [r + 0.3, 0.026, 0.1], [r + 0.5, 0.026, -0.2], [r + 0.9, 0.026, -0.1]], 0.026, color, 'rubber', { sides: 8, bend: 0.12 }); },
  bucket(m, { color = 0x3f6f8c, water = true }) { m.turn(0, 0, [[0.1, 0], [0.105, 0.005], [0.14, 0.27], [0.147, 0.275], [0.14, 0.28], [0.133, 0.265], [0.128, 0.19]], color, 'plain', { sides: 18 }).tube(ring(10, (a) => [0.142 * cos(a / 2), 0.27 - 0.0 * a, 0.142 * sin(a / 2)]), 0.004, STEEL, 'steel', { sides: 5 }); if (water) m.turn(0, 0, [[0.129, 0.19], [0, 0.19]], 0x1c2a30, 'plain', { sides: 18 }); },
  mop(m, { h = 1.35 }) { m.tube([[0, 0.12, 0.02], [0, h, 0.3]], 0.012, 0xb98f5a, 'wood', { sides: 7 }); for (let i = 0; i < 16; i++) { const a = (i / 16) * 2 * PI; m.tube([[0, 0.13, 0.02], [0.05 * cos(a), 0.09, 0.02 + 0.05 * sin(a)], [0.11 * cos(a), 0.012, 0.02 + 0.11 * sin(a)]], 0.009, 0xb9b5a5, 'cloth', { sides: 4 }); } },
  steps(m, { h = 1.7 }) { for (const s of [-1, 1]) { m.tube([[s * 0.22, 0, 0.42], [s * 0.17, h, 0.02]], 0.02, YELLOW, 'paint', { sides: 6 }); m.tube([[s * 0.24, 0, -0.42], [s * 0.18, h, -0.02]], 0.017, STEEL, 'steel', { sides: 6 }); } for (let i = 1; i < 6; i++) { const y = (h * i) / 6, z = 0.42 - 0.4 * (i / 6); m.box([-0.21, y - 0.012, z - 0.045], [0.21, y + 0.012, z + 0.045], STEEL, 'steel', { r: 0.004 }); } m.box([-0.19, h - 0.01, -0.1], [0.19, h + 0.02, 0.1], DARK, 'plain', { r: 0.006 }); },
  handcart(m, { color = BLUE }) { m.box([-0.55, 0.2, -0.33], [0.55, 0.24, 0.33], color, 'paint', { r: 0.008 }); for (const x of [-0.42, 0.42]) for (const z of [-0.24, 0.24]) m.at(x, 0.09, z, 0, () => m.turn(0, 0, [[0, -0.02], [0.085, -0.02], [0.09, 0], [0.085, 0.02], [0, 0.02]], 0x17191a, 'rubber', { sides: 14 }), lie); m.tube([[-0.55, 0.24, -0.26], [-0.62, 0.98, -0.26], [-0.62, 0.98, 0.26], [-0.55, 0.24, 0.26]], 0.017, STEEL, 'steel', { sides: 8, bend: 0.08 }); },
  workbench(m, { w = 1.6, d = 0.65 }) { m.box([-w / 2, 0.82, -d / 2], [w / 2, 0.88, d / 2], 0x7d6748, 'wood', { r: 0.008 }); for (const x of [-w / 2 + 0.05, w / 2 - 0.05]) for (const z of [-d / 2 + 0.05, d / 2 - 0.05]) m.box([x - 0.03, 0, z - 0.03], [x + 0.03, 0.82, z + 0.03], 0x4a565b, 'paint'); m.box([-w / 2 + 0.05, 0.25, -d / 2 + 0.05], [w / 2 - 0.05, 0.28, d / 2 - 0.05], 0x59646a, 'steel'); m.at(-w / 2 + 0.25, 0.88, d / 2 - 0.12, 0, () => m.box([-0.06, 0, -0.1], [0.06, 0.06, 0.08], 0x2f4a63, 'paint', { r: 0.008 }).box([-0.08, 0.06, -0.06], [0.08, 0.16, -0.02], 0x2f4a63, 'paint', { r: 0.005 }).box([-0.08, 0.06, 0.03], [0.08, 0.16, 0.07], 0x2f4a63, 'paint', { r: 0.005 }).tube([[0, 0.08, 0.06], [0, 0.08, 0.17]], 0.012, STEEL, 'steel', { sides: 7 }).tube([[-0.09, 0.08, 0.17], [0.09, 0.08, 0.17]], 0.006, STEEL, 'steel', { sides: 6 })); },

  // ---- out on deck
  lifebuoy(m, { color = 0xc4521f }) { m.box([-0.32, -0.36, 0], [0.32, 0.36, 0.02], WHITE, 'paint', { r: 0.006, skip: 'z-' }); for (let k = 0; k < 8; k++) m.tube(Array.from({ length: 5 }, (_, i) => { const a = ((k + i / 4) / 8) * 2 * PI; return [0.24 * cos(a), 0.24 * sin(a), 0.08]; }), 0.055, k % 2 ? WHITE : color, 'cloth', { sides: 9, ends: false }); m.tube(ring(20, (a) => [0.305 * cos(a), 0.305 * sin(a) - 0.02 * abs(sin(a * 2)), 0.08]), 0.006, 0xd8c08a, 'cloth', { sides: 5, ends: false }); },
  /** Tape across a way: from the origin to [w, up, 0], red and white, moving in the wind. torn: how much of it is left. */
  tape(m, { w = 2, up = 0, sag = 0.12, torn = 1, seed = 1 }) {
    m.sway((x) => (torn < 1 ? min(1, x / (w * torn)) ** 1.5 : sin(min(1, max(0, x / w)) * PI)), () => { for (const both of [1, -1]) m.sheet(round(w * 7), 1, (u, v) => { const s = both > 0 ? u : 1 - u, k = s * torn, fall = torn < 1 ? 0.9 * s * s : 0; return [k * w * (torn < 1 ? 1 - 0.25 * s : 1), up * k - sag * sin(k * PI) - fall + (v - 0.5) * 0.075, 0.02 * sin(k * 17 + seed) + (v - 0.5) * 0.04 * sin(k * 9 + seed)]; }, w * torn, 0.075, 0xe0ddd2, 'plain', { light: false, tint: (u) => (round((both > 0 ? u : 1 - u) * w * torn * 4.5) % 2 ? 1 : 0.99) }); });
    for (let i = 0; i * 0.44 < w * torn; i++) { const a = (i * 0.44 + 0.02) / w, b = min(torn, (i * 0.44 + 0.22) / w); m.sway((x) => (torn < 1 ? min(1, x / (w * torn)) ** 1.5 : sin(min(1, max(0, x / w)) * PI)), () => { for (const f of [1, -1]) m.sheet(3, 1, (u, v) => { const k = a + (b - a) * (f > 0 ? u : 1 - u), s = k / torn, fall = torn < 1 ? 0.9 * s * s : 0; return [k * w * (torn < 1 ? 1 - 0.25 * s : 1), up * k - sag * sin(k * PI) - fall + (v - 0.5) * 0.076, 0.02 * sin(k * 17 + seed) + (v - 0.5) * 0.04 * sin(k * 9 + seed) + f * 0.002]; }, 0.2, 0.075, 0xb02a20, 'plain', { light: false }); }); }
  },
  post(m, { h = 1.0, color = RED }) { m.turn(0, 0, [[0.17, 0], [0.18, 0.02], [0.13, 0.05], [0.03, 0.07]], DARK, 'rubber', { sides: 14 }).tube([[0, 0.05, 0], [0, h, 0]], 0.02, color, 'paint', { sides: 8 }).tube([[0, h * 0.55, 0], [0, h * 0.72, 0]], 0.0205, WHITE, 'paint', { sides: 8, ends: false }); },
  cone(m, {}) { m.box([-0.17, 0, -0.17], [0.17, 0.03, 0.17], 0x1c2225, 'rubber', { r: 0.01 }).turn(0, 0, [[0.13, 0.03], [0.085, 0.22]], 0xc4521f, 'plain', { sides: 16 }).turn(0, 0, [[0.085, 0.22], [0.06, 0.34]], WHITE, 'plain', { sides: 16 }).turn(0, 0, [[0.06, 0.34], [0.028, 0.5], [0, 0.505]], 0xc4521f, 'plain', { sides: 16 }); },
  /** Lamp on three legs, for work at night. on: it shines. */
  worklamp(m, { h = 1.6, on = false }) { for (let i = 0; i < 3; i++) { const a = (i / 3) * 2 * PI + 0.5; m.tube([[0, h * 0.62, 0], [0.42 * sin(a), 0, 0.42 * cos(a)]], 0.013, DARK, 'paint', { sides: 6 }); } m.tube([[0, h * 0.5, 0], [0, h, 0]], 0.015, STEEL, 'steel', { sides: 7 }); m.at(0, h, 0, 0, () => { m.box([-0.16, -0.02, -0.05], [0.16, 0.2, 0.04], YELLOW, 'plain', { r: 0.012 }); if (on) m.glow([-0.135, 0.005, 0.042], [0.135, 0.005, 0.042], [0.135, 0.175, 0.042], [-0.135, 0.175, 0.042], 'white'); else m.box([-0.135, 0.005, 0.04], [0.135, 0.175, 0.043], 0x55605f, 'steel', { skip: 'z-' }); }, [0.15, 0]); },
  beacon(m, { what = 'beacon' }) { m.box([-0.09, 0, 0], [0.09, 0.05, 0.16], DARK, 'plain', { r: 0.006, skip: 'z-' }).turn(0, 0.08, [[0.062, 0.05], [0.062, 0.06], [0.055, 0.17], [0.03, 0.19], [0, 0.192]], 0x5a2a10, 'plain', { sides: 14 }); for (const [a, b] of [[[-0.05, 0.142], [0.05, 0.142]], [[0.062, 0.13], [0.062, 0.03]], [[-0.062, 0.03], [-0.062, 0.13]]]) m.glow([a[0], 0.065, a[1]], [b[0], 0.065, b[1]], [b[0] * 0.85, 0.165, b[1]], [a[0] * 0.85, 0.165, a[1]], what); },
  valve(m, { r = 0.16, h = 0.9, pipe = 0.055, color = 0x4f6f63 }) { m.tube([[0, 0, 0], [0, h, 0]], pipe, color, 'paint', { sides: 12, ends: false }).turn(0, 0, [[pipe * 2, h * 0.45], [pipe * 2, h * 0.45 + 0.03]], color, 'paint', { sides: 14 }).box([-0.09, h * 0.52, -0.09], [0.09, h * 0.74, 0.09], color, 'paint', { r: 0.02 }).tube([[0, h * 0.63, 0.09], [0, h * 0.63, 0.24]], 0.016, STEEL, 'steel', { sides: 7 }).at(0, h * 0.63, 0.24, 0, () => wheel(m, r)); },
  wheel(m, { r = 0.16, color = RED }) { wheel(m, r, color); },
  /** Box with a red front for hoses or extinguishers, for outside. */
  firebox(m, { w = 0.7, h = 0.9, d = 0.28 }) { m.box([-w / 2, 0, -d / 2], [w / 2, h, d / 2 - 0.01], RED, 'paint', { r: 0.012 }).box([-w / 2 + 0.03, 0.03, d / 2 - 0.01], [w / 2 - 0.03, h - 0.03, d / 2], 0xb5362a, 'paint', { r: 0.006 }).box([-w / 2 + 0.1, h * 0.45, d / 2], [w / 2 - 0.1, h * 0.82, d / 2 + 0.004], 0xd9d6cb, 'plain', { skip: 'z-' }).box([w / 2 - 0.1, h * 0.3, d / 2], [w / 2 - 0.06, h * 0.42, d / 2 + 0.03], DARK, 'plain', { r: 0.005 }); },
  /** Big waste box with a lid that does not close any more. */
  skip(m, { w = 1.1, d = 0.7, h = 0.95, color = 0x35604c }) { m.box([-w / 2, 0.12, -d / 2], [w / 2, h, d / 2], color, 'paint', { r: 0.02, foot: 0.3 }).box([-w / 2 - 0.03, h - 0.06, -d / 2 - 0.03], [w / 2 + 0.03, h, d / 2 + 0.03], color, 'paint', { r: 0.012 }).at(0, h + 0.02, -d / 2, 0, () => m.box([-w / 2 - 0.02, 0, 0], [w / 2 + 0.02, 0.03, d + 0.02], 0x2b3033, 'plain', { r: 0.012 }), [-0.16, 0]); for (const x of [-w / 2 + 0.12, w / 2 - 0.12]) for (const z of [-d / 2 + 0.1, d / 2 - 0.1]) m.at(x, 0.065, z, 1, () => m.turn(0, 0, [[0, -0.02], [0.06, -0.02], [0.065, 0], [0.06, 0.02], [0, 0.02]], 0x17191a, 'rubber', { sides: 12 }), lie); },
  fender(m, { h = 1.1, r = 0.24 }) { m.turn(0, 0, [[0.05, 0], [r * 0.8, 0.07], [r, 0.2], [r, h - 0.2], [r * 0.8, h - 0.07], [0.05, h]], 0x1c2023, 'rubber', { sides: 18 }).tube([[0, h, 0], [0, h + 0.4, -0.05]], 0.016, 0xc3ab7c, 'cloth', { sides: 6 }); },
  suitcase(m, { color = 0x5a2f33 }) { m.box([-0.32, 0.03, -0.12], [0.32, 0.47, 0.12], color, 'plain', { r: 0.035 }); for (const y of [0.13, 0.25, 0.37]) m.box([-0.3, y - 0.008, 0.12], [0.3, y + 0.008, 0.126], color, 'plain', { skip: 'z-' }); m.tube([[-0.08, 0.47, 0], [-0.08, 0.52, 0], [0.08, 0.52, 0], [0.08, 0.47, 0]], 0.01, DARK, 'plain', { sides: 7, bend: 0.02 }); for (const x of [-0.26, 0.26]) m.box([x - 0.02, 0, -0.09], [x + 0.02, 0.05, 0.09], 0x17191a, 'rubber', { r: 0.01 }); },
  jacket(m, { color = 0xc4521f, seed = 1 }) { m.sheet(18, 14, (u, v) => { const a = u * 2 - 1, b = v * 2 - 1, k = max(0, 1 - (a * a * a * a + b * b * b * b)); return [a * 0.36 * (0.85 + 0.15 * sin(v * 7 + seed)), 0.012 + 0.085 * k * (0.45 + 0.55 * sin(u * 9 + seed + sin(v * 6)) ** 2), -b * 0.27 * (0.85 + 0.15 * cos(u * 8 + seed))]; }, 0.72, 0.54, color, 'cloth', { light: false, tint: (u, v) => (abs(v - 0.55) < 0.05 ? 1.5 : 0.7 + 0.3 * sin(u * 9 + seed + sin(v * 6)) ** 2) }); },
};

/** Machines and steelwork of the module under the deck (level 2). The shapes are free ones: nothing here is a real machine. */
Object.assign(PLANT, {
  /** Engine and generator on one frame, along x: the engine to the left, the coupling, the generator, the radiator at the right end. */
  genset(m, { w = 3.6, d = 1.1, color = 0x4c6b62 }) {
    const x0 = -w / 2, x1 = w / 2, E = x0 + w * 0.56, z = d / 2;
    for (const s of [-1, 1]) m.box([x0, 0.06, s * (z - 0.1) - 0.07], [x1, 0.24, s * (z - 0.1) + 0.07], 0x2f383b, 'paint', { r: 0.008 });
    for (let i = 0; i < 5; i++) m.box([x0 + 0.1 + (i * (w - 0.3)) / 4, 0, -z], [x0 + 0.22 + (i * (w - 0.3)) / 4, 0.08, z], 0x2f383b, 'paint');
    // block, sump, two rows of covers in a V, the pipes between them
    m.box([x0 + 0.12, 0.24, -0.3], [E, 0.42, 0.3], 0x3a4a46, 'paint', { r: 0.02 }).box([x0 + 0.08, 0.42, -0.4], [E, 1.02, 0.4], color, 'paint', { r: 0.03, foot: 0.25 });
    for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const x = x0 + 0.24 + i * 0.29; m.at(x, 1.02, s * 0.24, 0, () => m.box([-0.125, 0, -0.17], [0.125, 0.22, 0.17], color, 'paint', { r: 0.02 }).box([-0.105, 0.22, -0.14], [0.105, 0.26, 0.14], 0x8d979a, 'steel', { r: 0.01 }), [s * 0.42, 0]); m.tube([[x, 0.72, s * 0.4], [x, 0.72, s * 0.47]], 0.075, 0x2f3d39, 'paint', { sides: 12 }); m.tube([[x, 1.17, s * 0.42], [x, 1.32, s * 0.5], [x, 1.42, s * 0.34]], 0.032, RUST, 'grime', { sides: 7, bend: 0.05 }); }
    m.tube([[x0 + 0.1, 1.44, 0.3], [E + 0.02, 1.44, 0.3]], 0.07, RUST, 'grime', { sides: 10 }).tube([[x0 + 0.1, 1.44, -0.3], [E + 0.02, 1.44, -0.3]], 0.07, RUST, 'grime', { sides: 10 });
    m.box([x0 + 0.3, 1.2, -0.12], [E - 0.2, 1.34, 0.12], 0x6d787b, 'steel', { r: 0.03 });
    // front of the engine: wheels and belt, filters beside it
    for (const [y, q, r] of [[0.55, 0, 0.17], [0.92, 0.12, 0.09], [0.86, -0.18, 0.11]]) m.at(x0 + 0.06, y, q, 3, () => m.turn(0, 0, [[r, 0], [r, 0.05], [r * 0.4, 0.055], [0, 0.055]], 0x23292b, 'steel', { sides: 18 }), lie);
    for (let i = 0; i < 3; i++) m.turn(x0 + 0.5 + i * 0.2, 0.52, [[0.06, 0.46], [0.065, 0.5], [0.065, 0.72], [0.05, 0.75], [0, 0.755]], [0xb9b3a2, 0x9d3b2c, 0xb9b3a2][i], 'plain', { sides: 14 });
    // coupling and generator
    m.at(E, 0.76, 0, 1, () => m.turn(0, 0, [[0.36, 0], [0.4, 0.03], [0.4, 0.14], [0.45, 0.18], [0.45, w * 0.3], [0.4, w * 0.32], [0.28, w * 0.335], [0, w * 0.335]], 0x59686c, 'paint', { sides: 24 }), lie);
    m.box([E + 0.3, 1.18, -0.24], [E + w * 0.27, 1.5, 0.24], 0x59686c, 'paint', { r: 0.015 }).box([E + 0.36, 1.22, 0.24], [E + w * 0.25, 1.46, 0.246], 0x6b7a7e, 'paint'); danger(m, E + w * 0.15, 1.31, 0.247, 0.06);
    for (let i = 0; i < 9; i++) m.box([E + 0.36 + i * 0.075, 0.42, 0.42], [E + 0.385 + i * 0.075, 0.78, 0.455], 0x3a4548, 'paint');
    // radiator with its guard
    m.box([x1 - 0.16, 0.24, -z + 0.02], [x1 - 0.02, 1.62, z - 0.02], 0x3a4548, 'paint', { r: 0.012 }); for (let i = 0; i < 12; i++) m.box([x1 - 0.02, 0.34 + i * 0.1, -z + 0.08], [x1 - 0.008, 0.37 + i * 0.1, z - 0.08], 0x8d979a, 'steel');
    m.tube([[x0 + 0.4, 1.5, 0], [x1 - 0.3, 1.58, 0], [x1 - 0.12, 1.5, 0]], 0.045, 0x20272a, 'rubber', { sides: 9, bend: 0.06 });
  },
  /** Pipe for the fumes with its cloth of insulation, from the engine up and out through the wall. */
  exhaust(m, { h = 1.1, run = 1.0 }) { m.tube([[0, 0, 0], [0, h, 0], [0, h, -run]], 0.13, 0x9b9484, 'cloth', { sides: 14, bend: 0.16 }); for (const y of [0.12, h * 0.5]) m.tube([[0, y, 0], [0, y + 0.03, 0]], 0.142, STEEL, 'steel', { sides: 14 }); for (const z of [-run * 0.45, -run * 0.85]) m.tube([[0, h, z], [0, h, z - 0.03]], 0.142, STEEL, 'steel', { sides: 14 }); },
  /** Upright vessel for air, on a ring of steel. */
  receiver(m, { r = 0.36, h = 2.0, color = 0x5c7f93 }) {
    m.turn(0, 0, [[r * 0.8, 0], [r * 0.8, 0.22], [r * 0.6, 0.23]], 0x39464b, 'paint', { sides: 20 }).turn(0, 0, [[0.05, 0.16], [r * 0.7, 0.24], [r, 0.42], [r, h - 0.24], [r * 0.72, h - 0.07], [0.06, h]], color, 'paint', { sides: 24 });
    m.box([-0.08, 1.05, r - 0.01], [0.08, 1.16, r + 0.012], WHITE, 'plain'); m.tube([[0, h - 0.02, 0], [0, h + 0.14, 0], [0, h + 0.14, -0.26]], 0.03, STEEL, 'steel', { sides: 8, bend: 0.04 }); gauge(m, 0, 1.42, r, 0.075, 0.9);
  },
  /** Compressor: a block with two heads, motor and belt guard. */
  compressor(m, { color = 0x6b7f8a }) {
    m.box([-0.8, 0.04, -0.42], [0.8, 0.18, 0.42], 0x2f383b, 'paint', { r: 0.01 }).box([-0.72, 0.18, -0.26], [-0.12, 0.66, 0.26], color, 'paint', { r: 0.03 });
    for (const x of [-0.58, -0.26]) { m.turn(x, 0, [[0.12, 0.64], [0.12, 1.08], [0.14, 1.1], [0.14, 1.2], [0, 1.22]], color, 'paint', { sides: 14 }); for (let i = 0; i < 6; i++) m.turn(x, 0, [[0.12, 0.7 + i * 0.06], [0.175, 0.705 + i * 0.06], [0.175, 0.72 + i * 0.06], [0.12, 0.725 + i * 0.06]], 0x8a9599, 'steel', { sides: 14 }); }
    m.tube([[-0.58, 1.22, 0], [-0.58, 1.38, 0], [-0.26, 1.38, 0], [-0.26, 1.22, 0]], 0.026, 0xa06a3c, 'steel', { sides: 8, bend: 0.06 });
    m.at(0.16, 0.42, 0, 1, () => m.turn(0, 0, [[0, 0], [0.2, 0], [0.22, 0.02], [0.22, 0.5], [0.18, 0.55], [0, 0.55]], 0x3b5f86, 'paint', { sides: 20 }), lie); for (let i = 0; i < 7; i++) m.at(0.24, 0.42, 0, 0, () => m.box([0, 0.2, -0.012 - 0.0], [0.4, 0.245, 0.012], 0x3b5f86, 'paint'), [i * 0.45 - 1.35, 0]);
    m.box([-0.1, 0.18, -0.36], [0.12, 0.92, 0.36], YELLOW, 'paint', { r: 0.04 }); for (let i = 0; i < 6; i++) m.box([0.12, 0.3 + i * 0.09, -0.26], [0.126, 0.33 + i * 0.09, 0.26], 0x23292b, 'plain');
    gauge(m, -0.42, 0.52, 0.262, 0.05, -0.6);
  },
  /** Pump and motor on a frame, along x, with flanged pipes that go up. */
  pump(m, { color = 0x3f6f8a, up = 1.7 }) {
    m.box([-0.82, 0.02, -0.3], [0.82, 0.16, 0.3], 0x2f383b, 'paint', { r: 0.01 });
    m.at(-0.5, 0.48, -0.16, 0, () => m.turn(0, 0, [[0.05, -0.02], [0.26, 0], [0.3, 0.05], [0.3, 0.24], [0.26, 0.29], [0.05, 0.31]], color, 'paint', { sides: 22 }), lie).box([-0.6, 0.16, -0.12], [-0.4, 0.3, 0.12], color, 'paint');
    m.tube([[-0.2, 0.48, 0], [0.02, 0.48, 0]], 0.045, STEEL, 'steel', { sides: 10 }).box([-0.17, 0.3, -0.14], [-0.02, 0.62, 0.14], YELLOW, 'paint', { r: 0.03 });
    m.at(0.02, 0.48, 0, 1, () => m.turn(0, 0, [[0, 0], [0.2, 0], [0.235, 0.03], [0.235, 0.62], [0.19, 0.7], [0, 0.7]], 0x55666c, 'paint', { sides: 20 }), lie).box([0.2, 0.16, -0.17], [0.6, 0.28, 0.17], 0x55666c, 'paint').box([0.26, 0.68, -0.1], [0.52, 0.84, 0.1], 0x55666c, 'paint', { r: 0.01 });
    const P = (x, z) => { m.tube([[x, 0.66, z], [x, up, z]], 0.07, color, 'paint', { sides: 12, ends: false }); for (const y of [0.82, 1.24]) m.turn(x, z, [[0.07, y], [0.125, y], [0.125, y + 0.05], [0.07, y + 0.05]], STEEL, 'steel', { sides: 14 }); };
    P(-0.5, 0);
  },
  /** The round pipe that reaches down into the sea, and the head of the pump in it. */
  caisson(m, { r = 0.42, h = 2.7 }) {
    m.turn(0, 0, [[r + 0.06, 0], [r + 0.06, 0.06], [r, 0.07], [r, 1.0], [r + 0.08, 1.01], [r + 0.08, 1.08], [0.3, 1.09]], 0x7f8f5a, 'paint', { sides: 26 }); for (let i = 0; i < 12; i++) { const a = (i / 12) * 2 * PI; m.turn((r + 0.045) * cos(a), (r + 0.045) * sin(a), [[0.018, 1.08], [0.018, 1.12], [0, 1.12]], STEEL, 'steel', { sides: 6 }); }
    m.turn(0, 0, [[0.2, 1.08], [0.2, 1.3], [0.25, 1.32], [0.25, 1.94], [0.2, 2.0], [0, 2.02]], 0x3f6f8a, 'paint', { sides: 22 }); m.tube([[0.2, 1.2, 0], [0.62, 1.2, 0], [0.62, h, 0]], 0.085, 0x3f6f8a, 'paint', { sides: 12, bend: 0.12 }).box([-0.1, 1.45, 0.24], [0.1, 1.62, 0.33], 0x55666c, 'paint', { r: 0.01 });
  },
  /** A tank that lies on two saddles, along x, with a glass for its level. */
  tank(m, { w = 2.5, r = 0.75, color = 0x8c8468 }) {
    const y = r + 0.42; m.at(-w / 2, y, 0, 1, () => m.turn(0, 0, [[0.05, -0.04], [r * 0.7, 0.02], [r, 0.2], [r, w - 0.2], [r * 0.7, w - 0.02], [0.05, w + 0.04]], color, 'paint', { sides: 30 }), lie);
    for (const x of [-w * 0.3, w * 0.3]) m.box([x - 0.08, 0, -r * 0.8], [x + 0.08, 0.62, r * 0.8], 0x39464b, 'paint', { r: 0.01 });
    m.tube([[-w * 0.38, y - r * 0.6, r * 0.82], [-w * 0.38, y - r * 0.6, r + 0.08], [-w * 0.38, y + r * 0.5, r + 0.08], [-w * 0.38, y + r * 0.5, r * 0.86]], 0.014, 0xb9d2c4, 'plain', { sides: 7, bend: 0.03 });
    m.turn(0, 0, [[0.2, y + r - 0.03], [0.2, y + r + 0.07], [0.25, y + r + 0.07], [0.25, y + r + 0.11], [0, y + r + 0.12]], STEEL, 'steel', { sides: 18 }); plate(m, 0.1, y + 0.1, r + 0.004, 0.5, 0.16, 0xd9d2bd);
    m.tube([[w * 0.32, y - r, 0], [w * 0.32, 0.2, 0], [w * 0.32, 0.2, r + 0.1], [w * 0.32, 0.9, r + 0.1]], 0.04, 0x8f6b3a, 'paint', { sides: 9, bend: 0.08 });
  },
  /** Door of steel that keeps water out, with levers all round and a wheel; stands in its frame on a wall, both sides alike. */
  hatchdoor(m, { w = 1.05, h = 2.05, color = 0x6f7f84, thick = 0.05 }) {
    m.box([-w / 2 - 0.1, 0, 0], [-w / 2, h + 0.1, 0.07], 0x55636a, 'paint', { r: 0.008 }).box([w / 2, 0, 0], [w / 2 + 0.1, h + 0.1, 0.07], 0x55636a, 'paint', { r: 0.008 }).box([-w / 2, h, 0], [w / 2, h + 0.1, 0.07], 0x55636a, 'paint', { r: 0.008 }).box([-w / 2, 0, 0], [w / 2, 0.1, 0.09], 0x55636a, 'paint', { r: 0.008 });
    m.box([-w / 2 + 0.01, 0.11, 0.0], [w / 2 - 0.01, h - 0.01, thick], color, 'paint', { r: 0.02, foot: 0.3 }).box([-w / 2 + 0.16, 0.3, thick], [w / 2 - 0.16, 0.36, thick + 0.03], color, 'paint').box([-w / 2 + 0.16, 1.02, thick], [w / 2 - 0.16, 1.08, thick + 0.03], color, 'paint');
    for (const s of [-1, 1]) for (const y of [0.4, 1.05, 1.7]) m.at(s * (w / 2 - 0.02), y, thick + 0.02, 0, () => m.box([-0.1, -0.018, 0], [0.1, 0.018, 0.028], 0x9aa3a6, 'steel', { r: 0.006 }), [0, 0.5 * s]);
    m.at(0, 1.38, thick + 0.1, 0, () => wheel(m, 0.17, 0x9c2f24));
  },
  /** Outside of the module: sheets with ribs, its frame, the hangers to the deck above. */
  shell(m, { x = [-5.16, 5.16], z = [-8.46, 8.46], h = 2.86, color = 0x8b9396, up = 1.4 }) {
    const [x0, x1] = x, [z0, z1] = z;
    m.box([x0, -0.12, z0], [x1, h, z1], color, 'paint', { foot: 0.35 });
    const rib = (p, q) => m.box(p, q, 0x7b8487, 'paint', { skip: 'y-y+' });
    for (let i = 0; i <= Math.round((z1 - z0) / 0.42); i++) { const q = z0 + 0.05 + i * ((z1 - z0 - 0.1) / Math.round((z1 - z0) / 0.42)); rib([x1, -0.1, q - 0.04], [x1 + 0.045, h - 0.05, q + 0.04]); rib([x0 - 0.045, -0.1, q - 0.04], [x0, h - 0.05, q + 0.04]); }
    for (let i = 0; i <= Math.round((x1 - x0) / 0.42); i++) { const q = x0 + 0.05 + i * ((x1 - x0 - 0.1) / Math.round((x1 - x0) / 0.42)); if (abs(q + 0.0) < 0.75) continue; rib([q - 0.04, -0.1, z1], [q + 0.04, h - 0.05, z1 + 0.045]); rib([q - 0.04, -0.1, z0 - 0.045], [q + 0.04, h - 0.05, z0]); }
    for (const [a, b] of [[x0 - 0.06, z0 - 0.06], [x1 - 0.1, z0 - 0.06], [x0 - 0.06, z1 - 0.1], [x1 - 0.1, z1 - 0.1]]) m.box([a, -0.3, b], [a + 0.16, h + up, b + 0.16], YELLOW, 'paint', { r: 0.01 });
    for (const q of [z0 * 0.5, 0, z1 * 0.5]) for (const s of [x0 - 0.06, x1 - 0.1]) m.box([s, -0.3, q - 0.08], [s + 0.16, h + up, q + 0.08], YELLOW, 'paint');
    for (const s of [x0, x1 - 0.3]) m.box([s, -0.36, z0], [s + 0.3, -0.12, z1], 0x39464b, 'paint'); for (let i = 0; i < 7; i++) m.box([x0, -0.34, z0 + 0.4 + (i * (z1 - z0 - 1)) / 6], [x1, -0.14, z0 + 0.6 + (i * (z1 - z0 - 1)) / 6], 0x39464b, 'paint');
  },
  /** Grille for air in the wall of the module. */
  louver(m, { w = 1.4, h = 1.0 }) { m.box([-w / 2, 0, 0], [w / 2, h, 0.03], 0x2b3336, 'paint'); const n = round(h / 0.09); for (let i = 0; i < n; i++) m.at(0, 0.05 + (i * (h - 0.06)) / n, 0.03, 0, () => m.box([-w / 2 + 0.03, 0, 0], [w / 2 - 0.03, 0.075, 0.01], 0x89939a, 'paint'), [0.5, 0]); for (const s of [-1, 1]) m.box([s * (w / 2) - 0.03, -0.03, 0], [s * (w / 2) + 0.03, h + 0.03, 0.08], 0x7b8487, 'paint'); },
  /** Telephone against the wind: a hood with the handset in it. */
  hoodphone(m) { m.box([-0.26, 0.0, 0], [0.26, 0.62, 0.02], YELLOW, 'paint').box([-0.28, 0, 0], [-0.26, 0.62, 0.3], YELLOW, 'paint').box([0.26, 0, 0], [0.28, 0.62, 0.3], YELLOW, 'paint').box([-0.28, 0.62, 0], [0.28, 0.64, 0.32], YELLOW, 'paint').box([-0.12, 0.12, 0.02], [0.12, 0.46, 0.12], 0x23292b, 'plain', { r: 0.012 }).tube([[-0.05, 0.4, 0.15], [-0.05, 0.2, 0.15]], 0.022, 0x15181a, 'plain', { sides: 9 }); for (let i = 0; i < 9; i++) m.box([0.02 + (i % 3) * 0.03, 0.28 - ((i / 3) | 0) * 0.035, 0.12], [0.04 + (i % 3) * 0.03, 0.3 - ((i / 3) | 0) * 0.035, 0.126], 0xb9b3a2, 'plain'); light(m, 0.07, 0.38, 0.12, 'green', 0.01); },
  /** Mask of a welder, thrown down. */
  weldmask(m) { m.sheet(12, 10, (u, v) => { const a = (u - 0.5) * 2.4; return [0.12 * sin(a), v * 0.3, 0.12 * cos(a) - 0.05 * (v - 0.5) ** 2]; }, 0.28, 0.3, 0x23292b, 'plain', { light: false, both: true }).box([-0.055, 0.17, 0.112], [0.055, 0.215, 0.122], 0x0f2a1c, 'plain'); },
});
