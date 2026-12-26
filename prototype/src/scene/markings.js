// Ground / deck stains, hazard stripes, tag plates and warning signs (ROADMAP 1b.2).
//
// All textures are drawn in code on a canvas (no third-party assets). Signs, plates and
// stripes share ONE atlas texture and ONE merged mesh; stains are ONE InstancedMesh.
// Presentation only and ILLUSTRATIVE (Class C): the signs follow no safety-sign standard,
// the tag names are not an equipment numbering system, and nothing here carries meaning
// for operations.
import * as THREE from 'three';
import { t, onLang } from '../i18n/i18n.js';
import { drawBrand } from '../ui/brand.js';

// flat stains: [x, y, z, size_x, size_z, yaw] in metres (y = surface height + small lift)
export const STAINS = [
  // around the mud pumps (fluid end and belt side)
  [-9.4, 0.03, 22.4, 2.2, 1.7, 0.4], [-13.2, 0.03, 24.9, 2.6, 1.4, 2.1], [0.9, 0.03, 21.6, 1.8, 2.3, 1.1], [-3.4, 0.03, 25.0, 2.0, 1.5, 0.2],
  // suction header, shaker side, mixing hopper
  [-10.5, 0.03, 17.3, 2.8, 1.3, 0.1], [1.4, 0.03, 16.7, 2.4, 1.8, 2.6], [-27.4, 0.03, 15.0, 2.2, 1.6, 0.9],
  // generator houses and fuel lines
  [-21.9, 0.03, -3.8, 1.6, 2.4, 0.3], [-21.9, 0.03, 0.6, 1.3, 1.8, 1.7], [-34.4, 0.03, 16.9, 2.4, 2.0, 0.5], [-35.0, 0.03, 4.0, 1.4, 2.6, 0.1],
  // cellar / BOP area, BOP control unit, light tower trailer
  [1.0, 0.03, 1.1, 2.6, 2.2, 0.7], [-1.3, 0.03, -0.9, 1.8, 1.6, 2.3], [12.6, 0.03, -8.6, 1.9, 1.4, 1.2], [15.4, 0.03, 13.4, 1.5, 1.2, 0.8],
  // drill floor: rotary table, drawworks, mousehole
  [0.5, 7.006, 0.9, 2.2, 1.9, 0.6], [-0.9, 7.007, -0.7, 1.6, 2.0, 2.0], [-2.6, 7.006, 1.9, 1.5, 1.2, 0.3], [1.7, 7.007, -1.7, 1.1, 1.1, 1.4],
];

// yellow / black stripes painted on a surface: [x, y, z, length, width, yaw]
export const STRIPES = [
  [5.95, 7.009, 0.0, 2.6, 0.18, Math.PI / 2], // drill-floor edge at the V-door
  [0.0, 7.009, 1.2, 2.55, 0.14, 0], [0.0, 7.009, -1.2, 2.55, 0.14, 0], // around the rotary table
  [1.2, 7.009, 0.0, 2.25, 0.14, Math.PI / 2], [-1.2, 7.009, 0.0, 2.25, 0.14, Math.PI / 2],
  [13.2, 0.035, 14.5, 1.2, 0.2, Math.PI / 2], // foot of the tank stair
  [7.3, 0.035, -18.25, 1.2, 0.2, 0], // foot of the drill-floor stair
];

// upright plates: pos = centre of the face, yaw turns the face normal from +Z about +Y
export const PLATES = [
  { id: 'tag_mp1', text: 'MP-1', pos: [-15.55, 1.35, 23.47], yaw: 0, w: 0.75, h: 0.28, style: 'tag' },
  { id: 'tag_mp2', text: 'MP-2', pos: [-5.55, 1.35, 23.47], yaw: 0, w: 0.75, h: 0.28, style: 'tag' },
  { id: 'tag_mt1', text: 'MT-1', pos: [4.0, 1.9, 15.62], yaw: 0, w: 1.0, h: 0.38, style: 'tag' },
  { id: 'tag_mt2', text: 'MT-2', pos: [-7.75, 1.9, 15.62], yaw: 0, w: 1.0, h: 0.38, style: 'tag' },
  { id: 'tag_mt3', text: 'MT-3', pos: [-19.5, 1.9, 15.62], yaw: 0, w: 1.0, h: 0.38, style: 'tag' },
  { id: 'tag_gen1', text: 'GEN-1', pos: [-22.84, 2.5, -6.0], yaw: Math.PI / 2, w: 0.9, h: 0.32, style: 'tag' },
  { id: 'tag_gen2', text: 'GEN-2', pos: [-22.84, 2.5, -2.3], yaw: Math.PI / 2, w: 0.9, h: 0.32, style: 'tag' },
  { id: 'tag_gen3', text: 'GEN-3', pos: [-22.84, 2.5, 1.4], yaw: Math.PI / 2, w: 0.9, h: 0.32, style: 'tag' },
  { id: 'tag_vfd', text: 'VFD', pos: [-22.84, 2.5, 5.1], yaw: Math.PI / 2, w: 0.9, h: 0.32, style: 'tag' },
  { id: 'sign_pressure', key: 'pressure', pos: [-0.8, 1.45, 24.6], yaw: 0, w: 1.3, h: 0.7, style: 'warning', post: true },
  { id: 'sign_nosmoking', key: 'nosmoking', pos: [-23.8, 1.45, 20.2], yaw: Math.PI / 2, w: 1.1, h: 0.7, style: 'prohibit', post: true },
  { id: 'sign_helmet', key: 'helmet', pos: [5.6, 1.45, -18.5], yaw: Math.PI, w: 1.2, h: 0.7, style: 'mandatory', post: true },
  // whose training site this is: beside the entrance, read by those who come in (1h.10)
  { id: 'sign_site', key: 'site', pos: [11.6, 1.85, 53.9], yaw: 0, w: 2.6, h: 1.46, style: 'company', post: true },
];

/** The signs that stand on a post, as something one cannot walk through (../nav/bodies.js). */
export const signPosts = () => PLATES.filter((p) => p.post).map((p) => ({ x: p.pos[0], y: 0, z: p.pos[2], hx: p.w / 2, hz: 0.06, yaw: p.yaw, h: p.pos[1] + p.h / 2 }));

const ATLAS = 1024;
const CELL_W = 256;
const CELL_H = 144;
const COLS = ATLAS / CELL_W;
const STYLE = {
  tag: { bg: '#e8e6de', fg: '#14181d', band: null },
  warning: { bg: '#f2c318', fg: '#14181d', band: '#14181d' },
  prohibit: { bg: '#f4f2ec', fg: '#a5161c', band: '#a5161c' },
  mandatory: { bg: '#1f5ea8', fg: '#ffffff', band: '#ffffff' },
  company: { bg: '#143246', fg: '#ffffff', band: null },
};

/** Atlas cell [col, row] per plate, then one cell for stripes and one plain grey for posts. */
export function atlasLayout(plates = PLATES) {
  const cells = {};
  [...plates.map((p) => p.id), 'stripe', 'post'].forEach((id, i) => {
    cells[id] = [i % COLS, Math.floor(i / COLS)];
  });
  return cells;
}

// UV rectangle [u0, v0, u1, v1] of a cell (canvas textures are flipped in y), inset by 2 px
function cellUv([col, row]) {
  const e = 2;
  return [(col * CELL_W + e) / ATLAS, 1 - ((row + 1) * CELL_H - e) / ATLAS, ((col + 1) * CELL_W - e) / ATLAS, 1 - (row * CELL_H + e) / ATLAS];
}

/** The name in plain letters, below it what the place is. */
function drawCompany(g, p, x, y) {
  g.fillStyle = '#3fd0ff';
  g.fillRect(x, y + CELL_H - 12, CELL_W, 12);
  drawBrand(g, x + CELL_W - 24, y + 68, 38, '#ffffff');
  g.fillStyle = '#c9dbe6';
  g.textAlign = 'right';
  g.textBaseline = 'alphabetic';
  g.font = '600 22px sans-serif';
  g.fillText(t('scene.sign.' + p.key), x + CELL_W - 24, y + 104);
}
function drawAtlas(canvas, plates, cells) {
  const g = canvas.getContext('2d');
  for (const p of plates) {
    const [col, row] = cells[p.id];
    const x = col * CELL_W;
    const y = row * CELL_H;
    const s = STYLE[p.style];
    g.fillStyle = s.bg;
    g.fillRect(x, y, CELL_W, CELL_H);
    if (s.band) {
      g.strokeStyle = s.band;
      g.lineWidth = 10;
      g.strokeRect(x + 9, y + 9, CELL_W - 18, CELL_H - 18);
    }
    if (p.style === 'company') { drawCompany(g, p, x, y); continue; }
    g.fillStyle = s.fg;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const words = p.style === 'tag' ? [p.text] : t('scene.sign.' + p.key).split(' ');
    const lines = words.length > 2 ? [words.slice(0, -1).join(' '), words[words.length - 1]] : words;
    let size = lines.length > 1 ? 40 : 76;
    g.font = `bold ${size}px sans-serif`;
    const widest = Math.max(...lines.map((l) => g.measureText(l).width));
    if (widest > CELL_W - 40) size = Math.floor((size * (CELL_W - 40)) / widest);
    g.font = `bold ${size}px sans-serif`;
    lines.forEach((l, i) => g.fillText(l, x + CELL_W / 2, y + CELL_H / 2 + (i - (lines.length - 1) / 2) * size * 1.15));
  }
  const [sc, sr] = cells.stripe;
  const sx = sc * CELL_W;
  const sy = sr * CELL_H;
  g.save();
  g.beginPath();
  g.rect(sx, sy, CELL_W, CELL_H);
  g.clip();
  g.fillStyle = '#d9a514';
  g.fillRect(sx, sy, CELL_W, CELL_H);
  g.fillStyle = '#1b1c1e';
  for (let k = -CELL_H; k < CELL_W + CELL_H; k += 64) {
    g.beginPath();
    g.moveTo(sx + k, sy);
    g.lineTo(sx + k + 32, sy);
    g.lineTo(sx + k + 32 - CELL_H, sy + CELL_H);
    g.lineTo(sx + k - CELL_H, sy + CELL_H);
    g.fill();
  }
  g.restore();
  const [pc, pr] = cells.post;
  g.fillStyle = '#6e737a';
  g.fillRect(pc * CELL_W, pr * CELL_H, CELL_W, CELL_H);
}

function quad(out, matrix, w, h, uv) {
  const g = new THREE.PlaneGeometry(w, h);
  g.applyMatrix4(matrix);
  const [u0, v0, u1, v1] = uv;
  g.attributes.uv.array.set([u0, v1, u1, v1, u0, v0, u1, v0]);
  const base = out.position.length / 3;
  out.position.push(...g.attributes.position.array);
  out.normal.push(...g.attributes.normal.array);
  out.uv.push(...g.attributes.uv.array);
  out.index.push(...Array.from(g.index.array, (i) => i + base));
  g.dispose();
}

/** One merged geometry for all plates, sign backs, posts and stripes. */
export function buildPlateGeometry(plates = PLATES, stripes = STRIPES) {
  const cells = atlasLayout(plates);
  const out = { position: [], normal: [], uv: [], index: [] };
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const one = new THREE.Vector3(1, 1, 1);
  const up = new THREE.Vector3(0, 1, 0);
  const at = (pos, yaw, offset) => {
    q.setFromAxisAngle(up, yaw);
    const p = new THREE.Vector3(...pos);
    if (offset) p.add(new THREE.Vector3(...offset).applyQuaternion(q));
    return m.compose(p, q, one);
  };
  for (const p of plates) {
    quad(out, at(p.pos, p.yaw), p.w, p.h, cellUv(cells[p.id]));
    quad(out, at(p.pos, p.yaw + Math.PI), p.w, p.h, cellUv(cells.post)); // grey back
    if (p.post) {
      const height = p.pos[1] - p.h / 2;
      for (const turn of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
        const centre = new THREE.Vector3(0, 0, -0.035).applyAxisAngle(up, p.yaw).add(new THREE.Vector3(p.pos[0], height / 2, p.pos[2]));
        q.setFromAxisAngle(up, p.yaw + turn);
        centre.add(new THREE.Vector3(0, 0, 0.03).applyQuaternion(q));
        quad(out, m.compose(centre, q, one), 0.06, height, cellUv(cells.post));
      }
    }
  }
  const flat = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);
  for (const [x, y, z, length, width, yaw] of stripes) {
    q.setFromAxisAngle(up, yaw).multiply(flat);
    const uv = cellUv(cells.stripe);
    const repeat = Math.max(1, Math.round(length / 0.7));
    for (let i = 0; i < repeat; i++) {
      const c = new THREE.Vector3((i + 0.5) * (length / repeat) - length / 2, 0, 0).applyAxisAngle(up, yaw).add(new THREE.Vector3(x, y, z));
      quad(out, m.compose(c, q, one), length / repeat, width, uv);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(out.position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(out.normal, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(out.uv, 2));
  geometry.setIndex(out.index);
  return geometry;
}

// a soft irregular blot: overlapping radial gradients from a fixed sequence
function drawStain(canvas) {
  const n = canvas.width;
  const g = canvas.getContext('2d');
  let seed = 7;
  const rand = () => {
    seed = (seed * 48271) % 2147483647;
    return seed / 2147483647;
  };
  for (let i = 0; i < 90; i++) {
    const big = i < 14;
    const ang = rand() * Math.PI * 2;
    const rad = (big ? rand() * 0.18 : 0.14 + rand() * 0.28) * n;
    const x = n / 2 + Math.cos(ang) * rad;
    const y = n / 2 + Math.sin(ang) * rad;
    const r = (big ? 0.1 + rand() * 0.14 : 0.012 + rand() * 0.04) * n;
    const grad = g.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, `rgba(20,15,10,${big ? 0.5 : 0.7})`);
    grad.addColorStop(1, 'rgba(20,15,10,0)');
    g.fillStyle = grad;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  }
}

/** Build the two marking meshes (needs a DOM canvas). */
export function createMarkings({ anisotropy = 1 } = {}) {
  const group = new THREE.Group();
  group.name = 'markings';
  const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
  const texture = (c) => {
    const tx = new THREE.CanvasTexture(c);
    tx.colorSpace = THREE.SRGBColorSpace;
    tx.anisotropy = anisotropy;
    return tx;
  };

  const atlas = canvas(ATLAS, ATLAS);
  drawAtlas(atlas, PLATES, atlasLayout(PLATES));
  const plates = new THREE.Mesh(buildPlateGeometry(), new THREE.MeshStandardMaterial({
    name: 'Markings', map: texture(atlas), roughness: 0.7, metalness: 0.0, polygonOffset: true, polygonOffsetFactor: -2,
  }));
  plates.receiveShadow = true;
  const dispose = onLang(() => { drawAtlas(atlas, PLATES, atlasLayout(PLATES)); plates.material.map.needsUpdate = true; });

  const blot = canvas(256, 256);
  drawStain(blot);
  const stains = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({
    name: 'Stains', map: texture(blot), transparent: true, opacity: 0.85, depthWrite: false, roughness: 0.35, metalness: 0.0,
    polygonOffset: true, polygonOffsetFactor: -1,
  }), STAINS.length);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  STAINS.forEach(([x, y, z, sx, sz, yaw], i) => {
    q.setFromAxisAngle(up, yaw);
    stains.setMatrixAt(i, m.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(sx, 1, sz)));
  });
  stains.instanceMatrix.needsUpdate = true;
  stains.computeBoundingSphere();
  stains.receiveShadow = true;

  group.add(plates, stains);
  return { group, dispose, stats: { plates: PLATES.length, stripes: STRIPES.length, stains: STAINS.length, drawCalls: 2 } };
}
