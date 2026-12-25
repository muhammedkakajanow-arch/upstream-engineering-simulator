// Everything that shines by itself in the rooms and on the decks: pictures of the screens, small lamps, beacons.
// All pictures are drawn here at the start and show nothing real: bars, lines and boxes. Fiction, Class C.
import * as THREE from 'three';

const W = 1024, H = 512, PW = 256, PH = 160, CELL = 32, COLS = 4;
/** Colours of the small lamps (sRGB) and how strong they shine. */
const LIGHTS = { green: ['#37e07a', 1.5], amber: ['#ffad2e', 1.5], red: ['#ff4a2e', 1.5], blue: ['#4aa8ff', 1.5], white: ['#fff1d8', 2.4], off: ['#1b2224', 1], beacon: ['#ff8a1c', 1] };
const NAMES = Object.keys(LIGHTS);

/** Where a picture or a colour is: [u0, v0, u1, v1]. */
export function rectOf(what) {
  if (typeof what === 'number') { const x = (what % COLS) * PW, y = Math.floor(what / COLS) * PH; return [(x + 1) / W, 1 - (y + PH - 1) / H, (x + PW - 1) / W, 1 - (y + 1) / H]; }
  const i = Math.max(0, NAMES.indexOf(what)), x = i * CELL + CELL / 2, y = PH * 2 + CELL / 2;
  return [x / W, 1 - y / H, x / W, 1 - y / H];
}

function paint(g) {
  const at = (n, draw) => { g.save(); g.translate((n % COLS) * PW, Math.floor(n / COLS) * PH); g.beginPath(); g.rect(0, 0, PW, PH); g.clip(); draw(); g.restore(); };
  const fill = (c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); }, line = (c, pts, w = 2) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); };
  const head = (c = '#1f4a5a') => { fill('#0a1419', 0, 0, PW, PH); fill(c, 0, 0, PW, 14); fill('#7fb4c4', 6, 5, 58, 4); fill('#7fb4c4', PW - 34, 5, 28, 4); };
  const noise = (k) => { const v = Math.sin(k * 127.1 + 311.7) * 43758.5; return v - Math.floor(v); };
  at(0, () => { head(); for (const [x, y, w, h, c] of [[24, 34, 40, 60, '#2f7f5e'], [92, 28, 26, 40, '#2f7f5e'], [92, 84, 26, 40, '#7a5a1e'], [150, 34, 54, 26, '#25606f'], [150, 82, 54, 40, '#6e2a22']]) { fill(c, x, y, w, h); g.strokeStyle = '#9fd0c4'; g.lineWidth = 1.5; g.strokeRect(x, y, w, h); } for (const p of [[[64, 48], [92, 48]], [[64, 80], [78, 80], [78, 104], [92, 104]], [[118, 48], [150, 48]], [[118, 104], [150, 104]], [[204, 46], [232, 46], [232, 140], [24, 140]]]) line('#58c79a', p, 3); });
  at(1, () => { head(); for (let i = 1; i < 6; i++) line('#17303a', [[8, 14 + i * 24], [248, 14 + i * 24]], 1); ['#53d08d', '#e0b040', '#5ab4e8'].forEach((c, k) => line(c, Array.from({ length: 41 }, (_, i) => [8 + i * 6, 50 + k * 34 + 12 * Math.sin(i * 0.4 + k) * noise(k + 3) + 7 * noise(i + k * 50) + (i > 30 ? (i - 30) * (k === 1 ? 2.6 : 0.4) : 0)]))); });
  at(2, () => { head(); for (let i = 0; i < 11; i++) { if (i % 2) fill('#0f2028', 4, 20 + i * 12.4, 248, 12); fill('#7fa6b0', 10, 24 + i * 12.4, 30 + 34 * noise(i), 4); fill('#c7d6d6', 100, 24 + i * 12.4, 24 + 20 * noise(i + 9), 4); fill([2, 7].includes(i) ? '#e05038' : '#53d08d', 180, 23 + i * 12.4, 8, 6); fill('#7fa6b0', 200, 24 + i * 12.4, 40 * noise(i + 30), 4); } });
  // two cameras that still send a picture, two that do not
  at(3, () => { fill('#0b0f10', 0, 0, PW, PH); for (const [x, y, dead] of [[2, 2], [130, 2, 1], [2, 82, 1], [130, 82]]) { const q = g.createLinearGradient(x, y, x, y + 76); q.addColorStop(0, dead ? '#15191a' : '#39443f'); q.addColorStop(1, dead ? '#101314' : '#77857a'); g.fillStyle = q; g.fillRect(x, y, 124, 76); if (dead) { line('#3b4446', [[x + 48, y + 26], [x + 76, y + 50]], 3); line('#3b4446', [[x + 76, y + 26], [x + 48, y + 50]], 3); } else { fill('#2a332f', x + 10, y + 16, 22, 48); fill('#2a332f', x + 92, y + 10, 24, 56); line('#a9b8a8', [[x + 50, y + 20], [x + 40, y + 76]], 1.5); line('#a9b8a8', [[x + 74, y + 20], [x + 88, y + 76]], 1.5); } fill('#d9e2d6', x + 5, y + 5, 30, 3); } });
  at(4, () => { fill('#04100c', 0, 0, PW, PH); g.strokeStyle = '#1d6b4a'; g.lineWidth = 1.2; for (const r of [20, 42, 64]) { g.beginPath(); g.arc(128, 80, r, 0, 7); g.stroke(); } line('#1d6b4a', [[128, 14], [128, 146]], 1); line('#1d6b4a', [[62, 80], [194, 80]], 1); line('#6dffb4', [[128, 80], [176, 38]], 2.5); fill('#6dffb4', 126, 78, 5, 5); fill('#6dffb4', 96, 52, 4, 4); fill('#3f9d74', 6, 8, 40, 4); fill('#3f9d74', 6, 18, 26, 4); });
  // no answer from the shore
  at(5, () => { head('#5a221b'); g.strokeStyle = '#e05038'; g.lineWidth = 5; for (const r of [14, 28, 42]) { g.beginPath(); g.arc(128, 112, r, -2.35, -0.8); g.stroke(); } fill('#e05038', 124, 108, 8, 8); line('#e05038', [[86, 60], [170, 126]], 6); fill('#8a5a50', 88, 136, 80, 5); });
  at(6, () => { head('#5a221b'); for (let i = 0; i < 10; i++) { const c = ['#e05038', '#e0b040', '#e05038', '#7fa6b0'][Math.floor(noise(i + 4) * 4)]; fill(i % 3 ? '#0a1419' : '#24110e', 4, 20 + i * 13.6, 248, 12); fill(c, 8, 24 + i * 13.6, 6, 6); fill(c, 22, 25 + i * 13.6, 60 + 90 * noise(i + 60), 4); fill('#7fa6b0', 206, 25 + i * 13.6, 38, 4); } });
  at(7, () => { fill('#0d1a22', 0, 0, PW, PH); fill('#17313d', 40, 26, 176, 108); fill('#2f7f9a', 40, 26, 176, 12); for (let i = 0; i < 5; i++) fill('#86b3c2', 52, 50 + i * 13, 60 + 70 * noise(i + 2), 4); fill('#53d08d', 150, 114, 52, 12); });
  NAMES.forEach((n, i) => fill(LIGHTS[n][0], i * CELL, PH * 2, CELL, CELL));
}

/** groups: lists of { at: four corners, what } from place/mesh.js. Beacons are a drawing of their own, because they turn. */
export function createScreens(list, name) {
  const canvas = Object.assign(document.createElement('canvas'), { width: W, height: H });
  paint(canvas.getContext('2d'));
  const texture = new THREE.CanvasTexture(canvas);
  Object.assign(texture, { colorSpace: THREE.SRGBColorSpace, anisotropy: 4 });
  const make = (quads, label) => {
    const pos = [], uv = [], col = [], index = [];
    for (const { at, what } of quads) {
      const k = pos.length / 3, [u0, v0, u1, v1] = rectOf(what), s = LIGHTS[what] ? LIGHTS[what][1] : 1.15;
      at.forEach((p) => { pos.push(...p); col.push(s, s, s); });
      uv.push(u0, v0, u1, v0, u1, v1, u0, v1);
      index.push(k, k + 1, k + 2, k, k + 2, k + 3);
    }
    const g = new THREE.BufferGeometry();
    for (const [n, a, size] of [['position', pos, 3], ['uv', uv, 2], ['color', col, 3]]) g.setAttribute(n, new THREE.Float32BufferAttribute(a, size));
    g.setIndex(index);
    if (pos.length) g.computeBoundingSphere();
    const mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ name: label, map: texture, vertexColors: true }));
    mesh.name = label;
    return mesh;
  };
  const beacons = list.filter((q) => q.what === 'beacon');
  return { screens: make(list.filter((q) => q.what !== 'beacon'), name), beacons: beacons.length ? make(beacons, name + '_beacons') : null };
}
