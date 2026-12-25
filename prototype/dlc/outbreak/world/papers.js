// What people have hung on the walls: one picture for all of it, drawn on the device in the language of the player.
// What hangs where and what it shows belongs to the level (papers.js there).
import * as THREE from 'three';
import { doorWidth } from '../engine/floor.js';
import { createShape } from './shapes.js';

const SIZE = 1024, INK = '#27323a';

/** plan: walls and floor, for the escape plan. PAPERS: [id, width, height (m), middle on the wall, side it looks to]; pictures(tools) -> how each is drawn (papers.js of the level). */
export function createPapers({ plan, doors, content: { PAPERS, pictures } }) {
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

  const DRAW = pictures({ g, plan, doors, doorWidth, INK, sheet, write, line, box, disc, noise, people });
  return {
    mesh,
    /** words.paper: the texts of the episode for the walls. */
    draw(words) {
      for (const [id, r] of Object.entries(at)) { g.save(); g.beginPath(); g.rect(r.x, r.y, r.w, r.h); g.clip(); g.translate(r.x, r.y); g.scale(r.fit, r.fit); DRAW[id](r.w / r.fit, r.h / r.fit, words.paper, words); g.restore(); }
      texture.needsUpdate = true;
    },
  };
}
