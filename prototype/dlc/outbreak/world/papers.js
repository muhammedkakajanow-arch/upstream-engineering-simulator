// What people have hung on the walls: the escape plan, notices, a menu, photographs, a calendar. One picture for
// all, drawn on the device in the language of the player; fiction, no rule of a real installation.
import * as THREE from 'three';
import { doorWidth } from '../engine/floor.js';
import { createShape } from './shapes.js';

/** id, size in metres, middle on the wall, side it looks to. The same picture may hang twice. */
const PAPERS = [
  ['plan', 0.6, 0.42, [21.735, 8.55, 1.58], 'x-'], ['quarantine', 0.24, 0.34, [19.665, 8.52, -4.52], 'x+'], ['mask', 0.2, 0.2, [19.665, 8.52, -4.84], 'x+'],
  ['board', 1.0, 0.64, [15.75, 8.55, 1.335], 'z-'], ['volt', 0.13, 0.12, [20.42, 8.45, -12.285], 'z+'],
  ['menu', 0.42, 0.56, [19.535, 8.62, 3.65], 'x-'], ['poster', 0.5, 0.7, [18.0, 8.6, 1.465], 'z+'],
  ['laundry', 0.24, 0.34, [14.685, 8.65, -7.35], 'x+'], ['calendar', 0.34, 0.44, [23.25, 8.6, -12.635], 'z+'], ['child', 0.3, 0.21, [25.35, 8.35, -12.635], 'z+'],
  ['waves', 0.62, 0.42, [26.815, 8.6, -3.95], 'x-'], ['sail', 0.5, 0.36, [26.815, 8.65, 1.78], 'x-'],
  ['photo1', 0.15, 0.11, [25.75, 8.32, 12.635], 'z-'], ['photo2', 0.11, 0.15, [26.0, 8.34, 12.635], 'z-'], ['photo3', 0.15, 0.11, [26.22, 8.28, 12.635], 'z-'],
];
const SIZE = 1024, INK = '#27323a';

/** plan: walls and floor, for the escape plan. */
export function createPapers({ plan, doors }) {
  const canvas = Object.assign(document.createElement('canvas'), { width: SIZE, height: SIZE }), texture = new THREE.CanvasTexture(canvas), at = {}, shape = createShape();
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  // rows of papers, the highest first
  for (let fit = 1, y = SIZE + 1; y > SIZE; fit *= 0.97) {
    let x = 4, high = 0;
    y = 4;
    for (const [id, w, h] of [...PAPERS].sort((a, b) => b[2] - a[2])) {
      const k = (Math.max(w, h) < 0.2 ? 900 : Math.max(w, h) < 0.4 ? 720 : 620) * fit, pw = Math.round(w * k), ph = Math.round(h * k);
      if (x + pw + 4 > SIZE) { x = 4; y += high + 6; high = 0; }
      at[id] = { x, y, w: pw, h: ph, fit };
      x += pw + 6;
      high = Math.max(high, ph);
    }
    y += high + 4;
  }
  for (const [id, w, h, p, side] of PAPERS) { const r = at[id]; shape.sign(p, w, h, side, [r.x / SIZE, 1 - (r.y + r.h) / SIZE, (r.x + r.w) / SIZE, 1 - r.y / SIZE]); }
  const mesh = new THREE.Mesh(shape.build(), new THREE.MeshStandardMaterial({ name: 'Outbreak_Papers', map: texture, roughness: 0.75 }));
  mesh.name = 'outbreak_papers';

  const g = canvas.getContext('2d'), font = (size, weight = 400) => { g.font = `${weight} ${size}px system-ui, Roboto, sans-serif`; };
  /** Writes text in lines not wider than w; returns the next line. */
  function write(text, x0, y0, w, size, { weight = 400, color = INK, center = false, gap = 1.28 } = {}) {
    g.fillStyle = color;
    g.textAlign = center ? 'center' : 'left';
    g.textBaseline = 'top';
    font(size, weight);
    let yy = y0;
    for (const part of String(text).split('\n')) {
      let line = '';
      for (const word of [...part.split(' '), null]) {
        const next = line ? line + ' ' + word : word;
        if (word === null || (line && g.measureText(next).width > w)) { g.fillText(line, center ? x0 + w / 2 : x0, yy, w); yy += size * gap; line = word; } else line = next;
      }
    }
    return yy;
  }
  const box = (color, a, b, w, h) => { g.fillStyle = color; g.fillRect(a, b, w, h); };
  const line = (color, wide, ...p) => { g.strokeStyle = color; g.lineWidth = wide; g.beginPath(); p.forEach(([a, b], i) => (i ? g.lineTo(a, b) : g.moveTo(a, b))); g.stroke(); };
  const disc = (color, a, b, r) => { g.fillStyle = color; g.beginPath(); g.arc(a, b, r, 0, 7); g.fill(); };
  const sheet = (w, h, color = '#e9e6da') => { box(color, 0, 0, w, h); box('rgba(90,80,50,.10)', 0, h * 0.5, w, 1); };
  const noise = (n) => { const v = Math.sin(n * 127.1) * 43758.5453; return v - Math.floor(v); };
  const people = (list, ground) => { for (const [px, s, c, hair] of list) { box(c, px - s * 0.34, ground - s * 1.1, s * 0.68, s * 1.2); disc('#c79a78', px, ground - s * 1.42, s * 0.3); disc(hair, px, ground - s * 1.56, s * 0.27); } };

  const DRAW = {
    plan(w, h, T, words) {
      sheet(w, h, '#f1f1ea');
      box('#0f6b3c', 0, 0, w, h * 0.13);
      write(T.plan, 8, h * 0.028, w - 16, h * 0.075, { weight: 700, color: '#fff' });
      // the floor turned by a quarter: north to the left
      const { x: X, z: Z } = plan.floor, k = Math.min((w - 24) / (Z[1] - Z[0]), (h * 0.74) / (X[1] - X[0])), p = (px, pz) => [w / 2 + (pz - (Z[0] + Z[1]) / 2) * k, h * 0.56 - (px - (X[0] + X[1]) / 2) * k];
      const c = (z0, z1, x0, x1, color) => { const [a, b] = p(x1, z0), [d, e] = p(x0, z1); box(color, a, b, d - a, e - b); };
      c(Z[0], Z[1], 19.6, 21.8, '#cfe6d6');
      c(-1.4, 1.4, X[0], 19.6, '#cfe6d6');
      for (const [axis, q, a, b] of plan.walls) line('#39444a', 2, axis === 'x' ? p(a, q) : p(q, a), axis === 'x' ? p(b, q) : p(q, b));
      for (const d of doors) { const u = doorWidth(d) / 2, [a, b] = d.at; line('#f1f1ea', 4, d.side === 'x' ? p(a - u, b) : p(a, b - u), d.side === 'x' ? p(a + u, b) : p(a, b + u)); }
      const names = { medical: [17.1, -3.7], drying: [17.1, -9.35], mess: [17.1, 4.9], store: [17.1, 10.55], cabin1: [24.3, -9.55], cabin2: [24.3, -3.3], cabin3: [24.3, 2.9], cabin4: [24.3, 9.35] };
      for (const [r, q] of Object.entries(names)) { const [a, b] = p(...q); write(words.place(r), a - 2.4 * k, b - 5, 4.8 * k, 11, { center: true }); }
      const arrow = (a, b) => { const [q, r] = [p(...a), p(...b)], t = Math.atan2(r[1] - q[1], r[0] - q[0]); line('#138a4c', 3.5, q, r); g.fillStyle = '#138a4c'; g.beginPath(); for (const [d, e] of [[4, 0], [-7, 6], [-7, -6]]) g.lineTo(r[0] + Math.cos(t) * d - Math.sin(t) * e, r[1] + Math.sin(t) * d + Math.cos(t) * e); g.fill(); };
      arrow([20.7, 3], [20.7, 12.2]); arrow([20.7, -11], [20.7, -1]); arrow([20.2, 0], [15.0, 0]);
      disc('#c4302b', ...p(21.3, 1.6), 6);
      disc('#c4302b', 16, h * 0.945, 5);
      write(T.here, 27, h * 0.912, w - 40, 12, { weight: 600 });
    },
    quarantine(w, h, T) {
      sheet(w, h, '#f0dc7c');
      box('#1c2226', 0, 0, w, h * 0.19);
      write(T.quarantine[0], 6, h * 0.05, w - 12, h * 0.085, { weight: 700, color: '#f0dc7c', center: true });
      write(T.quarantine[1], 12, h * 0.27, w - 24, h * 0.078, { weight: 600 });
      g.save(); g.rotate(-0.03); write(T.quarantine[2], 14, h * 0.86, w - 24, h * 0.07, { color: '#2b4a8c' }); g.restore();
    },
    mask(w, h) {
      box('#1f5fa8', 0, 0, w, h); disc('#fff', w / 2, h * 0.46, w * 0.27); box('#1f5fa8', w * 0.1, h * 0.62, w * 0.8, 3);
      g.fillStyle = '#bcd4ea'; g.beginPath(); g.moveTo(w * 0.27, h * 0.5); g.lineTo(w * 0.73, h * 0.5); g.lineTo(w * 0.66, h * 0.72); g.lineTo(w * 0.5, h * 0.79); g.lineTo(w * 0.34, h * 0.72); g.fill();
      line('#1f5fa8', 2, [w * 0.34, h * 0.58], [w * 0.66, h * 0.58]); line('#1f5fa8', 2, [w * 0.36, h * 0.65], [w * 0.64, h * 0.65]); box('#fff', w * 0.3, h * 0.88, w * 0.4, h * 0.04);
    },
    board(w, h, T) {
      box('#6b5236', 0, 0, w, h); box('#a98256', 10, 10, w - 20, h - 20);
      for (let i = 0; i < 900; i++) box(i % 2 ? 'rgba(70,45,20,.20)' : 'rgba(240,210,160,.16)', 10 + noise(i) * (w - 23), 10 + noise(i + 0.5) * (h - 23), 3, 2);
      const pin = (px, py, pw, ph, turn, color, fill) => { g.save(); g.translate(px, py); g.rotate(turn); box('rgba(30,15,0,.28)', 3, 4, pw, ph); box(color, 0, 0, pw, ph); fill(pw, ph); disc('#b8322a', pw / 2, 7, 4); g.restore(); };
      pin(28, 26, 170, 214, -0.02, '#efece0', (a) => { const n = write(T.boats[0], 10, 16, a - 20, 17, { weight: 700 }); write(T.boats[1], 10, n + 6, a - 20, 14); line('#b8322a', 3, [14, 60], [a - 12, 178]); });
      pin(222, 34, 150, 150, 0.03, '#f5e07a', (a) => write(T.blanket, 12, 18, a - 24, 17, { color: '#2b4a8c' }));
      pin(218, 208, 164, 118, -0.03, '#f7f5ee', (a, b) => { box('#8fb4c9', 8, 8, a - 16, b - 34); box('#33566b', 8, b - 52, a - 16, 26); people([[34, 17, '#c4622d', '#3a2a1c'], [62, 18, '#2c4a66', '#8a6a3c'], [90, 16, '#c4622d', '#1c1c1c'], [118, 18, '#3f5c4c', '#b9a58a'], [141, 16, '#c4622d', '#5a3a20']], b - 34); write(T.crew, 10, b - 22, a - 20, 12); });
      pin(404, 30, 186, 250, 0.015, '#efece0', (a) => {
        const n = write(T.watch, 10, 16, a - 20, 16, { weight: 700 });
        for (let i = 0; i < 7; i++) { write(String(i + 1), 12, n + 8 + i * 25, 20, 14, { weight: 600 }); line('#9aa0a0', 1, [10, n + 28 + i * 25], [a - 10, n + 28 + i * 25]); if (i < 6) { line('#2b4a8c', 2, [40, n + 18 + i * 25], [58 + noise(i) * 20, n + 12 + i * 25], [90 + noise(i + 3) * 40, n + 20 + i * 25]); if (i > 2) line('#b8322a', 2, [36, n + 17 + i * 25], [a - 20, n + 15 + i * 25]); } }
      });
    },
    volt(w, h) { g.clearRect(0, 0, w, h); box('#8c969b', 0, 0, w, h); g.fillStyle = '#f0c419'; g.beginPath(); g.moveTo(w / 2, 6); g.lineTo(w - 6, h - 8); g.lineTo(6, h - 8); g.closePath(); g.fill(); g.strokeStyle = '#1c2226'; g.lineWidth = 6; g.lineJoin = 'round'; g.stroke(); g.fillStyle = '#1c2226'; g.beginPath(); for (const [a, b] of [[0.56, 0.32], [0.38, 0.62], [0.49, 0.62], [0.43, 0.84], [0.63, 0.54], [0.52, 0.54]]) g.lineTo(w * a, h * b); g.fill(); },
    menu(w, h, T) {
      box('#7a5c38', 0, 0, w, h); box('#23302c', 9, 9, w - 18, h - 18);
      for (let i = 0; i < 26; i++) line('rgba(255,255,255,.035)', 9, [noise(i) * w, 20 + noise(i + 9) * (h - 40)], [noise(i + 4) * w, 20 + noise(i + 5) * (h - 40)]);
      const n = write(T.menu[0], 18, 24, w - 36, 25, { weight: 600, color: '#eef0e6', center: true });
      line('#d9dccd', 2, [40, n + 4], [w - 40, n + 2]);
      write(T.menu[1], 24, n + 20, w - 48, 20, { color: '#dfe3d4', gap: 1.5 });
      write(T.menu[2], 24, h - 66, w - 48, 18, { color: '#f0d078' });
    },
    poster(w, h, T) {
      const s = g.createLinearGradient(0, 0, 0, h * 0.75); s.addColorStop(0, '#1d3a55'); s.addColorStop(0.7, '#d98a4c'); s.addColorStop(1, '#f0c98a');
      g.fillStyle = s; g.fillRect(0, 0, w, h * 0.72); box('#16384a', 0, h * 0.68, w, h * 0.32); disc('#f6dfae', w * 0.7, h * 0.6, w * 0.09); box('#16384a', 0, h * 0.68, w, h * 0.12);
      const d = '#0e1a24';
      box(d, w * 0.2, h * 0.42, w * 0.55, h * 0.035); box(d, w * 0.24, h * 0.53, w * 0.48, h * 0.025); for (const a of [0.26, 0.4, 0.55, 0.68]) box(d, w * a, h * 0.42, w * 0.022, h * 0.3); box(d, w * 0.25, h * 0.33, w * 0.17, h * 0.1); line(d, 4, [w * 0.52, h * 0.42], [w * 0.56, h * 0.2], [w * 0.6, h * 0.42]); line(d, 3, [w * 0.7, h * 0.42], [w * 0.7, h * 0.3], [w * 0.88, h * 0.22]);
      write('MERIDIAN-7', 0, h * 0.79, w, h * 0.085, { weight: 700, color: '#f3e3c2', center: true }); write(T.poster, w * 0.06, h * 0.895, w * 0.88, h * 0.043, { color: '#d9c9a4', center: true });
    },
    laundry(w, h, T) { sheet(w, h); const n = write(T.laundry[0], 12, 14, w - 24, 19, { weight: 700 }); write(T.laundry[1], 12, n + 8, w - 24, 15); write(T.laundry[2], 12, h - 50, w - 24, 15, { color: '#2b4a8c' }); },
    calendar(w, h, T) {
      sheet(w, h, '#f4f3ec'); box('#6f93a8', 0, 0, w, h * 0.42); g.fillStyle = '#e8edf0'; g.beginPath(); g.moveTo(0, h * 0.42); g.lineTo(w * 0.3, h * 0.12); g.lineTo(w * 0.5, h * 0.32); g.lineTo(w * 0.72, h * 0.08); g.lineTo(w, h * 0.42); g.fill();
      write(T.month, 0, h * 0.44, w, h * 0.055, { weight: 700, center: true });
      for (let i = 0; i < 31; i++) { const a = w * 0.07 + (i % 7) * w * 0.128, b = h * 0.525 + Math.floor(i / 7) * h * 0.087; write(String(i + 1), a, b, 30, h * 0.043, { color: i % 7 > 4 ? '#b8322a' : INK }); if (i > 8 && i < 15) { line('#2b4a8c', 2.5, [a - 2, b - 1], [a + 17, b + 17]); line('#2b4a8c', 2.5, [a + 17, b - 1], [a - 2, b + 17]); } }
    },
    child(w, h) { sheet(w, h, '#f6f4ec'); disc('#f2b632', w * 0.84, h * 0.2, h * 0.1); for (let i = 0; i < 9; i++) line('#f2b632', 2, [w * 0.84 + Math.cos(i * 0.7) * h * 0.13, h * 0.2 + Math.sin(i * 0.7) * h * 0.13], [w * 0.84 + Math.cos(i * 0.7) * h * 0.18, h * 0.2 + Math.sin(i * 0.7) * h * 0.18]); for (let j = 0; j < 4; j++) line('#2f78c4', 3, ...Array.from({ length: 18 }, (_, i) => [(i * w) / 17, h * (0.72 + j * 0.07) + Math.sin(i * 1.5 + j) * 4])); line('#c4302b', 4, [w * 0.2, h * 0.6], [w * 0.26, h * 0.72], [w * 0.56, h * 0.72], [w * 0.62, h * 0.6], [w * 0.2, h * 0.6]); line('#333', 3, [w * 0.4, h * 0.6], [w * 0.4, h * 0.34]); disc('#e0a07a', w * 0.31, h * 0.48, h * 0.05); line('#c4302b', 3, [w * 0.31, h * 0.53], [w * 0.31, h * 0.6]); line('#e0a07a', 2, [w * 0.31, h * 0.55], [w * 0.24, h * 0.48]); },
    waves(w, h, T) {
      sheet(w, h, '#e6e4d6'); for (let i = 1; i < 16; i++) line('rgba(60,110,120,.35)', 1, [(i * w) / 16, 30], [(i * w) / 16, h - 14]); for (let i = 1; i < 9; i++) line('rgba(60,110,120,.35)', 1, [10, 30 + ((h - 44) * i) / 9], [w - 10, 30 + ((h - 44) * i) / 9]);
      write(T.waves, 12, 8, w - 24, 15, { weight: 700 });
      for (let k = 0; k < 2; k++) line(k ? '#a83a2c' : INK, 1.6, ...Array.from({ length: 170 }, (_, i) => { const u = i / 170, late = u > 0.45 ? 0.03 : 0, e = Math.exp(-9 * ((((u - (k ? late : 0)) * 7) % 1.75) - 0.6) ** 2); return [12 + u * (w - 24), h * (k ? 0.72 : 0.38) + Math.sin(i * 1.9) * e * 34]; }));
      g.strokeStyle = '#a83a2c'; g.lineWidth = 2; g.beginPath(); g.ellipse(w * 0.66, h * 0.55, 34, 92, 0, 0, 7); g.stroke(); write('?', w * 0.75, h * 0.2, 40, 34, { weight: 700, color: '#a83a2c' });
    },
    sail(w, h) { const s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, '#9fc6d8'); s.addColorStop(1, '#e9e2cc'); g.fillStyle = s; g.fillRect(0, 0, w, h); box('#2f6a86', 0, h * 0.68, w, h * 0.32); g.fillStyle = '#f4f1e6'; g.beginPath(); g.moveTo(w * 0.5, h * 0.12); g.lineTo(w * 0.5, h * 0.66); g.lineTo(w * 0.28, h * 0.66); g.fill(); g.fillStyle = '#c4622d'; g.beginPath(); g.moveTo(w * 0.52, h * 0.2); g.lineTo(w * 0.7, h * 0.66); g.lineTo(w * 0.52, h * 0.66); g.fill(); g.fillStyle = '#26333b'; g.beginPath(); g.moveTo(w * 0.24, h * 0.69); g.lineTo(w * 0.76, h * 0.69); g.lineTo(w * 0.68, h * 0.79); g.lineTo(w * 0.32, h * 0.79); g.fill(); },
    photo1(w, h) { box('#f7f5ee', 0, 0, w, h); box('#a9c6cf', 7, 7, w - 14, h * 0.5); box('#c9b27e', 7, h * 0.55, w - 14, h * 0.45 - 7); people([[w * 0.38, 21, '#8a3a4a', '#4a2a1a'], [w * 0.6, 24, '#3b5f86', '#2a2018']], h - 9); },
    photo2(w, h) { box('#f7f5ee', 0, 0, w, h); box('#4f6a4a', 7, 7, w - 14, h - 14); people([[w * 0.5, 30, '#d9d0b8', '#8a5a2c']], h - 9); },
    photo3(w, h) { box('#f7f5ee', 0, 0, w, h); box('#2b4254', 7, 7, w - 14, h - 14); box('#d9a45a', 7, h * 0.5, w - 14, 5); box('#101c26', w * 0.2, h * 0.36, w * 0.4, h * 0.16); },
  };
  return {
    mesh,
    /** words.paper: the texts of the episode for the walls. */
    draw(words) {
      for (const [id, r] of Object.entries(at)) { g.save(); g.beginPath(); g.rect(r.x, r.y, r.w, r.h); g.clip(); g.translate(r.x, r.y); g.scale(r.fit, r.fit); DRAW[id](r.w / r.fit, r.h / r.fit, words.paper, words); g.restore(); }
      texture.needsUpdate = true;
    },
  };
}
export { PAPERS };
